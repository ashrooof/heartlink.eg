/* ==========================================================================
   HeartLink Pro Full-Screen Visual Click-to-Edit Studio (Canva-Level)
   - Clean 100% Viewport Canvas (Zero duplicated side form!)
   - Sleek Floating Top Bar: Auto-Save Indicator, Undo/Redo (40 steps),
     Clean Preview Toggle, Global Settings Drawer (⚙️) & Confirm CTA
   - Smart Contextual Canvas Actions: Direct contenteditable + Color/Size/Align,
     Cloudinary Direct Upload with In-Place Progress Overlay, Exact-Style Cloning,
     Card/Section Reordering (⬆️⬇️), Deletion & Restore
   - 100% Persistent in Firebase (studio_gifts/$slug) & Auto-Save Draft (localStorage)
     with strict XSS & CSS sanitization + Dynamic Packages & Over-Limit Alert
   ========================================================================== */
(function (global, document) {
  "use strict";

  var MAX_UNDO = 40;
  var HARD_MAX_EXTRA_PHOTOS = 30;
  var HARD_MAX_EXTRA_VIDEOS = 10;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function copyText(text) {
    var val = String(text || "");
    if (!val) return Promise.resolve(false);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(val).then(function () { return true; }).catch(function () { return false; });
    }
    try {
      var ta = document.createElement("textarea");
      ta.value = val;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      return Promise.resolve(Boolean(ok));
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function createEmptyDomState() {
    return {
      clones: [],
      textEdits: {},
      styleEdits: {},
      orderMoves: [],
      imageEdits: {},
      videoEdits: {},
      audioEdits: {},
      audioTitle: "",
      audioDeleted: false,
      extraPhotos: [],
      extraVideos: [],
      deletedIds: [],
      customDate: "",
      customDateLabel: "",
      customColors: { accent: "", bg: "" },
      vipSections: { showCounter: true, showEnvelope: true, showPromises: true, showQr: true }
    };
  }

  function initDynamicGiftStudio() {
    var root = document.getElementById("hl-gift-studio-root");
    if (!root || !global.HeartLinkStudioConfig || !global.HeartLinkUsersFirebase) {
      return;
    }

    var cfg = global.HeartLinkStudioConfig;
    var mediaApi = global.HeartLinkStudioMedia;
    var db;
    var auth;

    try {
      db = global.HeartLinkUsersFirebase.getDatabase();
      auth = global.HeartLinkUsersFirebase.getAuth();
      cfg.syncServerTime(db);
    } catch (err) {
      console.warn("[HeartLink Studio] Secondary Firebase unavailable:", err);
      return;
    }

    var state = {
      packageId: "featured",
      templateId: cfg.TEMPLATES[0].id,
      slugRaw: "",
      slugCheckedValue: "",
      slugState: "idle",
      customerName: "",
      password: "",
      editMode: true,
      isFullscreen: false,
      userExitedFullscreen: false,
      settingsOpen: false,
      selectedId: "",
      schema: null,
      cloneDescriptors: [],
      domState: createEmptyDomState(),
      undoStack: [],
      redoStack: [],
      cloneSeq: 0,
      extraSeq: 0,
      activeUploads: 0,
      pendingUploadTarget: null,
      isSubmitting: false,
      lastCreatedGift: null
    };

    var slugCheckTimer = null;
    var slugCheckSeq = 0;
    var successCountdownInterval = null;
    var loadedIframeFile = "";
    var lastStyleUndoKey = "";
    var lastStyleUndoTs = 0;

    /* Auto-Save Draft (localStorage — Debounced 1000ms, ZERO Base64!) */
    var DRAFT_STORAGE_KEY = "heartlink_studio_draft";
    var DRAFT_DEBOUNCE_MS = 1000;
    var DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
    var draftDebounceTimer = null;
    var pendingSavedDraft = null;
    var isDraftPromptActive = false;
    var isRestoringDraft = false;

    var ui = {
      /* Launch Card (shown only when user explicitly exits full-screen) */
      launchCard: root.querySelector("#hl-studio-launch-card"),
      launchTitle: root.querySelector("#hl-launch-template-title"),
      launchMeta: root.querySelector("#hl-launch-package-meta"),
      enterFsBtn: root.querySelector("#hl-studio-enter-fs"),
      launchSettingsBtn: root.querySelector("#hl-studio-launch-settings"),

      /* Full-Screen Workspace & Floating Top Bar */
      workspace: root.querySelector("#hl-studio-workspace"),
      exitFsBtn: root.querySelector("#hl-studio-exit-fs"),
      autosavePill: root.querySelector("#hl-studio-autosave-pill"),
      autosaveText: root.querySelector("#hl-studio-autosave-text"),
      undoBtn: root.querySelector("#hl-dyn-undo-btn"),
      undoCount: root.querySelector("#hl-dyn-undo-count"),
      redoBtn: root.querySelector("#hl-dyn-redo-btn"),
      redoCount: root.querySelector("#hl-dyn-redo-count"),
      deletedToggle: root.querySelector("#hl-dyn-deleted-toggle"),
      deletedCount: root.querySelector("#hl-dyn-deleted-count"),
      deletedDrawer: root.querySelector("#hl-dyn-deleted-drawer"),
      modeToggle: root.querySelector("#hl-dyn-mode-toggle"),
      settingsBtn: root.querySelector("#hl-studio-settings-btn"),
      settingsOverlimitDot: root.querySelector("#hl-settings-overlimit-dot"),
      submitBtn: root.querySelector("#hl-studio-submit-btn"),

      /* Floating Notices */
      draftBanner: root.querySelector("#hl-studio-draft-banner"),
      draftMeta: root.querySelector("#hl-studio-draft-meta"),
      draftRestoreBtn: root.querySelector("#hl-studio-draft-restore"),
      draftDiscardBtn: root.querySelector("#hl-studio-draft-discard"),
      floatingOverlimit: root.querySelector("#hl-studio-floating-overlimit"),
      floatingOverlimitText: root.querySelector("#hl-floating-overlimit-text"),
      floatingOverlimitUpgrade: root.querySelector("#hl-floating-overlimit-upgrade"),
      uploadError: root.querySelector("#hl-dyn-upload-error"),
      submitError: root.querySelector("#hl-studio-submit-error"),

      /* Live 100% Viewport Template Canvas */
      liveIframe: root.querySelector("#hl-studio-live-iframe"),

      /* Hidden Cloudinary File Pickers */
      fileImage: root.querySelector("#hl-dyn-file-image"),
      fileVideo: root.querySelector("#hl-dyn-file-video"),
      fileAudio: root.querySelector("#hl-dyn-file-audio"),

      /* Settings Drawer (Global Gift Settings ONLY) */
      settingsBackdrop: root.querySelector("#hl-studio-settings-backdrop"),
      settingsDrawer: root.querySelector("#hl-studio-settings-drawer"),
      settingsCloseBtn: root.querySelector("#hl-studio-settings-close"),
      settingsSlugSection: root.querySelector("#hl-settings-slug-section"),
      settingsPackagesSection: root.querySelector("#hl-settings-packages-section"),
      identityBar: root.querySelector("#hl-studio-identity-bar"),
      slugBox: root.querySelector("#hl-slug-box"),
      slugInput: root.querySelector("#hl-studio-slug"),
      slugStatus: root.querySelector("#hl-slug-status"),
      customerName: root.querySelector("#hl-studio-customer-name"),
      password: root.querySelector("#hl-studio-password"),

      /* Global Audio & Counter Date inside Settings Drawer */
      audioStatus: root.querySelector("#hl-studio-audio-status"),
      audioDeleteBtn: root.querySelector("#hl-studio-audio-delete-btn"),
      audioTitle: root.querySelector("#hl-studio-audio-title"),
      audioUploadBtn: root.querySelector("#hl-studio-audio-upload-btn"),
      uploadProgress: root.querySelector("#hl-dyn-upload-progress"),
      counterField: root.querySelector("#hl-studio-counter-field"),
      counterDate: root.querySelector("#hl-studio-counter-date"),

      /* Packages & Quota (IDs preserved 100% for Admin Real-Time section locking) */
      packagesGrid: root.querySelector("#hl-studio-packages-grid"),
      stickyTitle: root.querySelector("#hl-pkg-sticky-title"),
      stickyUsage: root.querySelector("#hl-pkg-sticky-usage"),
      stickyDesc: root.querySelector("#hl-pkg-sticky-desc"),
      overlimitAlert: root.querySelector("#hl-pkg-overlimit-alert"),
      overlimitCount: root.querySelector("#hl-pkg-overlimit-count"),

      /* VIP Global Controls */
      vipCard: root.querySelector("#hl-studio-vip-card"),
      vipColorAccent: root.querySelector("#hl-vip-color-accent"),
      vipColorBg: root.querySelector("#hl-vip-color-bg"),
      vipResetColors: root.querySelector("#hl-vip-reset-colors"),
      vipShowCounter: root.querySelector("#hl-vip-show-counter"),
      vipShowPromises: root.querySelector("#hl-vip-show-promises"),
      vipShowQr: root.querySelector("#hl-vip-show-qr"),

      /* Template Picker & Drawer Footer */
      tplSelect: root.querySelector("#hl-studio-tpl-select"),
      templatesGrid: root.querySelector("#hl-studio-templates-grid"),
      resetBtn: root.querySelector("#hl-dyn-reset-btn"),
      drawerSubmitBtn: root.querySelector("#hl-drawer-submit-btn"),

      /* Success / Locked Confirmation Screen */
      successBox: root.querySelector("#hl-studio-success"),
      successLink: root.querySelector("#hl-studio-success-link"),
      successCopyBtn: root.querySelector("#hl-studio-success-copy"),
      successSummary: root.querySelector("#hl-studio-success-summary"),
      successTimer: root.querySelector("#hl-studio-success-timer-text"),
      successWaBtn: root.querySelector("#hl-studio-success-wa"),
      successOpenAccountBtn: root.querySelector("#hl-studio-success-account"),
      successNewBtn: root.querySelector("#hl-studio-success-new")
    };

    function getAccountContext() {
      var user = (global.HeartLinkAccount && typeof global.HeartLinkAccount.getCurrentUser === "function")
        ? global.HeartLinkAccount.getCurrentUser()
        : auth.currentUser;
      var profile = (global.HeartLinkAccount && typeof global.HeartLinkAccount.getCurrentProfile === "function")
        ? global.HeartLinkAccount.getCurrentProfile()
        : null;
      return { user: user || null, profile: profile || null };
    }

    /* ======================================================================
       Full-Screen Canvas & Settings Drawer Lifecycle
       ====================================================================== */
    function isStudioPanelVisible() {
      var newOrderView = document.getElementById("new-order");
      var selfPanel = document.getElementById("order-panel-self-design");
      if (!newOrderView || !selfPanel) return false;
      if (!newOrderView.classList.contains("is-active")) return false;
      if (selfPanel.hidden) return false;
      if (root.classList.contains("hl-section-hidden-by-lock")) return false;
      if (ui.successBox && !ui.successBox.hidden) return false;
      return true;
    }

    function enterFullscreen() {
      if (!isStudioPanelVisible()) return;
      state.isFullscreen = true;
      state.userExitedFullscreen = false;
      if (ui.workspace) {
        ui.workspace.hidden = false;
        ui.workspace.setAttribute("data-fullscreen", "1");
      }
      if (ui.launchCard) ui.launchCard.hidden = true;
      document.body.classList.add("hl-studio-fullscreen-open");
      pushLivePreviewUpdate();
    }

    function exitFullscreen(markUserExit) {
      state.isFullscreen = false;
      if (markUserExit) state.userExitedFullscreen = true;
      closeSettingsDrawer();
      if (ui.deletedDrawer) ui.deletedDrawer.hidden = true;
      if (ui.workspace) ui.workspace.setAttribute("data-fullscreen", "0");
      document.body.classList.remove("hl-studio-fullscreen-open");
      if (ui.launchCard) ui.launchCard.hidden = Boolean(ui.successBox && !ui.successBox.hidden);
      updateLaunchCardSummary();
    }

    function syncFullscreenWithPageState() {
      if (!isStudioPanelVisible()) {
        if (state.isFullscreen) exitFullscreen(false);
        return;
      }
      if (!state.isFullscreen && !state.userExitedFullscreen) {
        enterFullscreen();
      }
    }

    function openSettingsDrawer(focusSection) {
      if (!state.isFullscreen && isStudioPanelVisible()) {
        enterFullscreen();
      }
      state.settingsOpen = true;
      if (ui.settingsBackdrop) ui.settingsBackdrop.hidden = false;
      if (ui.settingsDrawer) ui.settingsDrawer.hidden = false;
      syncGlobalSettingsUI();

      if (focusSection === "slug") {
        if (ui.settingsSlugSection) {
          try { ui.settingsSlugSection.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
        }
        if (ui.slugInput) {
          global.setTimeout(function () {
            try { ui.slugInput.focus(); } catch (e) {}
          }, 120);
        }
      } else if (focusSection === "packages" && ui.settingsPackagesSection) {
        try { ui.settingsPackagesSection.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
      }
    }

    function closeSettingsDrawer() {
      state.settingsOpen = false;
      if (ui.settingsBackdrop) ui.settingsBackdrop.hidden = true;
      if (ui.settingsDrawer) ui.settingsDrawer.hidden = true;
    }

    function updateLaunchCardSummary() {
      var tpl = cfg.getTemplateById(state.templateId);
      var pkg = cfg.getPackage(state.packageId);
      if (ui.launchTitle) ui.launchTitle.textContent = "🎨 " + (tpl ? tpl.title : "قالب HeartLink");
      if (ui.launchMeta) {
        var slugInfo = state.slugCheckedValue ? (" • الرابط: /" + state.slugCheckedValue) : "";
        ui.launchMeta.textContent = "📦 " + pkg.name + " (" + pkg.priceLabel + ")" + slugInfo + " — اضغط «فتح المحرر بملء الشاشة ✨» للتعديل المباشر.";
      }
    }

    /* ======================================================================
       Undo & Redo History Stack (40 Steps)
       ====================================================================== */
    function pushUndoSnapshot() {
      state.undoStack.push(deepClone(state.domState));
      if (state.undoStack.length > MAX_UNDO) state.undoStack.shift();
      state.redoStack = [];
      syncToolbarUI();
    }

    function undoLastAction() {
      if (!state.undoStack.length) return;
      state.redoStack.push(deepClone(state.domState));
      if (state.redoStack.length > MAX_UNDO) state.redoStack.shift();
      state.domState = state.undoStack.pop();
      syncToolbarUI();
      syncGlobalSettingsUI();
      syncPackageAndQuotaUI();
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
    }

    function redoLastAction() {
      if (!state.redoStack.length) return;
      state.undoStack.push(deepClone(state.domState));
      if (state.undoStack.length > MAX_UNDO) state.undoStack.shift();
      state.domState = state.redoStack.pop();
      syncToolbarUI();
      syncGlobalSettingsUI();
      syncPackageAndQuotaUI();
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
    }

    /* ======================================================================
       Auto-Save Draft (localStorage — Debounced 1000ms, ZERO Base64!)
       ====================================================================== */
    function setAutoSaveUI(mode, labelText) {
      if (!ui.autosavePill || !ui.autosaveText) return;
      if (mode === "hidden") {
        ui.autosavePill.hidden = true;
        ui.autosavePill.classList.remove("is-saving", "is-saved");
        return;
      }
      ui.autosavePill.hidden = false;
      ui.autosavePill.classList.toggle("is-saving", mode === "saving");
      ui.autosavePill.classList.toggle("is-saved", mode === "saved");
      ui.autosaveText.textContent = labelText || (mode === "saving" ? "جاري الحفظ..." : "تم الحفظ تلقائياً ✓");
    }

    function hasMeaningfulDraft(d) {
      if (!d || typeof d !== "object") return false;
      var ds = (d.domState && typeof d.domState === "object") ? d.domState : {};
      var hasObjKeys = function (o) { return Boolean(o && typeof o === "object" && Object.keys(o).length > 0); };
      if (String(d.slug || "").trim()) return true;
      if (String(d.customerName || "").trim()) return true;
      if (String(d.password || "").trim()) return true;
      if (hasObjKeys(ds.textEdits) || hasObjKeys(ds.styleEdits) || hasObjKeys(ds.imageEdits) || hasObjKeys(ds.videoEdits) || hasObjKeys(ds.audioEdits)) return true;
      if (Array.isArray(ds.orderMoves) && ds.orderMoves.length) return true;
      if (Array.isArray(ds.extraPhotos) && ds.extraPhotos.length) return true;
      if (Array.isArray(ds.extraVideos) && ds.extraVideos.length) return true;
      if (Array.isArray(ds.clones) && ds.clones.length) return true;
      if (Array.isArray(ds.deletedIds) && ds.deletedIds.length) return true;
      if (String(ds.customDate || "").trim() || String(ds.audioTitle || "").trim() || ds.audioDeleted) return true;
      if (ds.customColors && (ds.customColors.accent || ds.customColors.bg)) return true;
      if (d.templateId && d.templateId !== cfg.TEMPLATES[0].id) return true;
      var pkg = d.packageType || d.packageId;
      if (pkg && pkg !== "featured") return true;
      return false;
    }

    function readSavedDraft() {
      try {
        if (!global.localStorage) return null;
        var raw = global.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        var savedAt = Number(parsed.savedAt || 0);
        if (savedAt && (Date.now() - savedAt > DRAFT_MAX_AGE_MS)) {
          global.localStorage.removeItem(DRAFT_STORAGE_KEY);
          return null;
        }
        if (!hasMeaningfulDraft(parsed)) return null;
        return parsed;
      } catch (e) {
        return null;
      }
    }

    function clearSavedDraft() {
      if (draftDebounceTimer) {
        global.clearTimeout(draftDebounceTimer);
        draftDebounceTimer = null;
      }
      pendingSavedDraft = null;
      isDraftPromptActive = false;
      if (ui.draftBanner) ui.draftBanner.hidden = true;
      setAutoSaveUI("hidden");
      try {
        if (global.localStorage) global.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch (e) {}
    }

    function persistDraftNow() {
      draftDebounceTimer = null;
      if (isRestoringDraft || isDraftPromptActive || state.isSubmitting) return;
      var cleanText = typeof cfg.sanitizeText === "function"
        ? cfg.sanitizeText
        : function (v, m) { return String(v == null ? "" : v).trim().slice(0, m || 120); };

      var cleanDom = sanitizeDomStateForSave(state.domState);
      var draftPayload = {
        version: 2,
        templateId: state.templateId,
        packageType: state.packageId,
        packageId: state.packageId,
        slug: cfg.sanitizeSlug(state.slugRaw || ""),
        customerName: cleanText(state.customerName || "", 120),
        password: cleanText(state.password || "", 80),
        cloneSeq: Number(state.cloneSeq || 0),
        extraSeq: Number(state.extraSeq || 0),
        domState: cleanDom,
        savedAt: Date.now()
      };

      if (!hasMeaningfulDraft(draftPayload)) {
        setAutoSaveUI("hidden");
        return;
      }

      try {
        if (!global.localStorage) {
          setAutoSaveUI("hidden");
          return;
        }
        var serialized = JSON.stringify(draftPayload);
        if (serialized.length > 200000 || /data:[^"']+;base64,/i.test(serialized)) {
          setAutoSaveUI("hidden");
          return;
        }
        global.localStorage.setItem(DRAFT_STORAGE_KEY, serialized);
        setAutoSaveUI("saved", "تم الحفظ تلقائياً ✓");
      } catch (e) {
        setAutoSaveUI("hidden");
      }
    }

    function scheduleDraftAutoSave() {
      if (isRestoringDraft || isDraftPromptActive || state.isSubmitting) return;
      setAutoSaveUI("saving", "جاري الحفظ...");
      if (draftDebounceTimer) global.clearTimeout(draftDebounceTimer);
      draftDebounceTimer = global.setTimeout(persistDraftNow, DRAFT_DEBOUNCE_MS);
    }

    function restoreSavedDraft(draft) {
      if (!draft || typeof draft !== "object") {
        clearSavedDraft();
        return;
      }
      isRestoringDraft = true;
      isDraftPromptActive = false;
      pendingSavedDraft = null;
      if (ui.draftBanner) ui.draftBanner.hidden = true;

      var pkgRaw = String(draft.packageType || draft.packageId || "featured").toLowerCase();
      state.packageId = (pkgRaw === "starter" || pkgRaw === "vip") ? pkgRaw : "featured";

      var tpl = cfg.getTemplateById(draft.templateId || cfg.TEMPLATES[0].id);
      state.templateId = tpl ? tpl.id : cfg.TEMPLATES[0].id;

      state.slugRaw = cfg.sanitizeSlug(draft.slug || "");
      state.slugCheckedValue = "";
      state.customerName = String(draft.customerName || "").slice(0, 120);
      state.password = String(draft.password || "").slice(0, 80);

      var cleanDom = sanitizeDomStateForSave(draft.domState || {});
      state.domState = Object.assign(createEmptyDomState(), cleanDom);
      state.cloneSeq = Math.max(Number(draft.cloneSeq || 0), (state.domState.clones || []).length);
      state.extraSeq = Math.max(
        Number(draft.extraSeq || 0),
        (state.domState.extraPhotos || []).length + (state.domState.extraVideos || []).length
      );
      state.undoStack = [];
      state.redoStack = [];
      state.cloneDescriptors = [];
      state.selectedId = "";
      state.schema = null;

      if (ui.slugInput) ui.slugInput.value = state.slugRaw;
      if (ui.customerName) ui.customerName.value = state.customerName;
      if (ui.password) ui.password.value = state.password;

      renderPackagesUI();
      renderTemplatesSelector();
      syncToolbarUI();
      syncGlobalSettingsUI();
      syncPackageAndQuotaUI();
      updateLaunchCardSummary();
      syncIframeTemplateSource(true);

      if (state.slugRaw) {
        checkSlugAvailability(state.slugRaw);
      } else {
        setSlugStatusUI("idle", "اختر اسماً بالإنجليزية ليكون رابط هديتك على الدومين مباشرة مثل: ahmed-sara");
      }

      isRestoringDraft = false;
      setAutoSaveUI("saved", "تم استرجاع المسودة ✓");
    }

    function discardSavedDraft() {
      clearSavedDraft();
      isRestoringDraft = true;
      state.packageId = "featured";
      state.templateId = cfg.TEMPLATES[0].id;
      state.slugRaw = "";
      state.slugCheckedValue = "";
      state.customerName = "";
      state.password = "";
      state.domState = createEmptyDomState();
      state.undoStack = [];
      state.redoStack = [];
      state.cloneDescriptors = [];
      state.cloneSeq = 0;
      state.extraSeq = 0;
      state.selectedId = "";
      state.schema = null;

      if (ui.slugInput) ui.slugInput.value = "";
      if (ui.customerName) ui.customerName.value = "";
      if (ui.password) ui.password.value = "";

      renderPackagesUI();
      renderTemplatesSelector();
      syncToolbarUI();
      syncGlobalSettingsUI();
      syncPackageAndQuotaUI();
      updateLaunchCardSummary();
      setSlugStatusUI("idle", "اختر اسماً بالإنجليزية ليكون رابط هديتك على الدومين مباشرة مثل: ahmed-sara");
      syncIframeTemplateSource(true);
      isRestoringDraft = false;
    }

    function checkAndShowDraftPrompt() {
      var found = readSavedDraft();
      if (!found) {
        isDraftPromptActive = false;
        if (ui.draftBanner) ui.draftBanner.hidden = true;
        return;
      }
      pendingSavedDraft = found;
      isDraftPromptActive = true;
      if (ui.draftMeta) {
        var tpl = cfg.getTemplateById(found.templateId);
        var pkg = cfg.getPackage(found.packageType || found.packageId);
        var parts = [];
        if (tpl && tpl.title) parts.push("🎨 " + tpl.title);
        if (pkg && pkg.name) parts.push("📦 " + pkg.name);
        if (found.slug) parts.push("🔗 /" + found.slug);
        if (found.savedAt && typeof cfg.formatRelativeTimeAr === "function") {
          parts.push("🕒 آخر حفظ منذ " + cfg.formatRelativeTimeAr(found.savedAt, Date.now()));
        }
        ui.draftMeta.textContent = parts.join(" • ");
      }
      if (ui.draftBanner) ui.draftBanner.hidden = false;
    }

    /* ======================================================================
       DOM State Helpers (Delete / Restore / Clone / Reorder)
       ====================================================================== */
    function isDeleted(id) {
      return state.domState.deletedIds.indexOf(id) !== -1;
    }

    function deleteElementById(id) {
      if (!id || isDeleted(id)) return;
      pushUndoSnapshot();
      state.domState.deletedIds.push(id);
      syncToolbarUI();
      syncPackageAndQuotaUI();
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
    }

    function restoreDeletedId(id) {
      var idx = state.domState.deletedIds.indexOf(id);
      if (idx === -1) return;
      pushUndoSnapshot();
      state.domState.deletedIds.splice(idx, 1);
      syncToolbarUI();
      syncPackageAndQuotaUI();
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
    }

    function cloneElement(sourceId, groupId, kind, skipUndo) {
      if (!sourceId) return "";
      if (!skipUndo) pushUndoSnapshot();
      var cloneId = "c" + (++state.cloneSeq);
      state.domState.clones.push({
        cloneId: cloneId,
        sourceId: sourceId,
        groupId: groupId || "",
        kind: kind || "card"
      });
      syncToolbarUI();
      syncPackageAndQuotaUI();
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
      return cloneId;
    }

    function reorderElement(id, dir) {
      if (!id || (dir !== "up" && dir !== "down")) return;
      pushUndoSnapshot();
      if (!Array.isArray(state.domState.orderMoves)) state.domState.orderMoves = [];
      var moves = state.domState.orderMoves;
      var last = moves.length ? moves[moves.length - 1] : null;
      if (last && last.id === id && last.dir !== dir) {
        moves.pop();
      } else {
        moves.push({ id: String(id).slice(0, 60), dir: dir });
        if (moves.length > 120) moves.shift();
      }
      pushLivePreviewUpdate();
      scheduleDraftAutoSave();
    }

    function getAllActiveTexts() {
      var list = [];
      if (state.schema && Array.isArray(state.schema.texts)) {
        state.schema.texts.forEach(function (t) {
          if (!isDeleted(t.id) && (!t.sectionId || !isDeleted(t.sectionId)) && (!t.itemId || !isDeleted(t.itemId))) {
            list.push({
              id: t.id,
              kind: t.kind,
              text: (t.id in state.domState.textEdits) ? state.domState.textEdits[t.id] : t.text
            });
          }
        });
      }
      return list;
    }

    /* Count active photos & videos accurately for Package Allowance & Over-Limit Alert */
    function getEffectiveMediaCounts() {
      var ds = state.domState;
      var replacedPhotoSlots = Object.keys(ds.imageEdits).filter(function (k) {
        return !isDeleted(k) && Boolean(cfg.safeMediaUrl(ds.imageEdits[k]));
      }).length;
      var clonedPhotos = state.cloneDescriptors.reduce(function (sum, c) {
        if (isDeleted(c.cloneId)) return sum;
        return sum + (c.images ? c.images.filter(function (img) { return !isDeleted(img.id); }).length : 0);
      }, 0);
      var extraPhotosCount = ds.extraPhotos.length;
      var activePhotoCount = Math.max(replacedPhotoSlots, clonedPhotos > 0 ? clonedPhotos + 1 : 0) + extraPhotosCount;

      var replacedVideos = Object.keys(ds.videoEdits).filter(function (k) {
        return !isDeleted(k) && Boolean(cfg.safeMediaUrl(ds.videoEdits[k]));
      }).length;
      var activeVideoCount = replacedVideos + ds.extraVideos.length;

      return { photos: activePhotoCount, videos: activeVideoCount };
    }

    function syncPackageAndQuotaUI() {
      var pkg = cfg.getPackage(state.packageId);
      var counts = getEffectiveMediaCounts();
      var extras = cfg.calculatePackageExtras(pkg.id, counts.photos, counts.videos);

      if (ui.stickyTitle) ui.stickyTitle.textContent = pkg.name + " — " + pkg.priceLabel;
      if (ui.stickyDesc) ui.stickyDesc.textContent = pkg.limitsText;
      if (ui.stickyUsage) {
        ui.stickyUsage.textContent = "الصور المخصصة: " + counts.photos + "/" + pkg.maxPhotos + " • الفيديو: " + counts.videos + "/" + pkg.maxVideos;
        ui.stickyUsage.classList.toggle("is-over", extras.hasExtras);
      }

      if (ui.overlimitAlert && ui.overlimitCount) {
        ui.overlimitAlert.hidden = !extras.hasExtras;
        ui.overlimitCount.textContent = extras.hasExtras ? ("العناصر الإضافية: " + extras.summaryAr) : "";
      }

      if (ui.settingsOverlimitDot) ui.settingsOverlimitDot.hidden = !extras.hasExtras;
      if (ui.floatingOverlimit && ui.floatingOverlimitText) {
        ui.floatingOverlimit.hidden = !extras.hasExtras;
        if (extras.hasExtras) {
          ui.floatingOverlimitText.textContent = "⚠️ تجاوزت حد «" + pkg.name + "» (" + extras.summaryAr + ") — سيتم احتساب الإضافات عند التواصل عبر واتساب أو يمكنك الترقية لباقة أعلى.";
        }
      }
      updateLaunchCardSummary();
    }

    function syncToolbarUI() {
      if (ui.undoBtn) ui.undoBtn.disabled = state.undoStack.length === 0;
      if (ui.undoCount) ui.undoCount.textContent = state.undoStack.length ? "(" + state.undoStack.length + ")" : "";
      if (ui.redoBtn) ui.redoBtn.disabled = state.redoStack.length === 0;
      if (ui.redoCount) ui.redoCount.textContent = state.redoStack.length ? "(" + state.redoStack.length + ")" : "";

      if (ui.modeToggle) {
        var inCleanPreview = !state.editMode;
        ui.modeToggle.setAttribute("aria-pressed", String(inCleanPreview));
        ui.modeToggle.textContent = inCleanPreview ? "رجوع للتعديل ✏️" : "معاينة 👁️";
      }

      var delLen = state.domState.deletedIds.length;
      if (ui.deletedToggle) ui.deletedToggle.hidden = delLen === 0;
      if (ui.deletedCount) ui.deletedCount.textContent = String(delLen);
      if (delLen === 0 && ui.deletedDrawer) ui.deletedDrawer.hidden = true;
      renderDeletedDrawer();
    }

    function syncGlobalSettingsUI() {
      var ds = state.domState;
      /* Audio */
      if (ui.audioStatus) {
        ui.audioStatus.textContent = ds.audioDeleted
          ? "🔇 تم كتم / حذف صوت القالب"
          : (Object.keys(ds.audioEdits || {}).length ? "🎵 تم رفع أغنيتك المخصصة ✓" : "🎵 موسيقى القالب الافتراضية");
      }
      if (ui.audioDeleteBtn) {
        ui.audioDeleteBtn.textContent = ds.audioDeleted ? "↩️ تشغيل الصوت" : "🗑️ كتم الصوت";
      }
      if (ui.audioTitle && document.activeElement !== ui.audioTitle) {
        ui.audioTitle.value = ds.audioTitle || "";
      }

      /* Counter Date (hidden on Starter package) */
      if (ui.counterField) {
        ui.counterField.hidden = state.packageId === "starter";
      }
      if (ui.counterDate && document.activeElement !== ui.counterDate) {
        ui.counterDate.value = ds.customDate || "";
      }

      /* VIP Global Controls */
      if (ui.vipCard) {
        ui.vipCard.hidden = state.packageId !== "vip";
      }
      if (ui.vipColorAccent) ui.vipColorAccent.value = (ds.customColors && ds.customColors.accent) || "#e85d88";
      if (ui.vipColorBg) ui.vipColorBg.value = (ds.customColors && ds.customColors.bg) || "#14091e";
      if (ui.vipShowCounter) ui.vipShowCounter.checked = !(ds.vipSections && ds.vipSections.showCounter === false);
      if (ui.vipShowPromises) ui.vipShowPromises.checked = !(ds.vipSections && ds.vipSections.showPromises === false);
      if (ui.vipShowQr) ui.vipShowQr.checked = !(ds.vipSections && ds.vipSections.showQr === false);
    }

    function renderDeletedDrawer() {
      if (!ui.deletedDrawer || ui.deletedDrawer.hidden) return;
      ui.deletedDrawer.innerHTML = "";
      if (!state.domState.deletedIds.length) {
        ui.deletedDrawer.hidden = true;
        return;
      }
      state.domState.deletedIds.forEach(function (delId) {
        var row = document.createElement("div");
        row.className = "hl-dyn-deleted-item";
        var lbl = document.createElement("span");
        lbl.textContent = "عنصر محذوف (" + delId + ")";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hl-dyn-act-btn is-add";
        btn.textContent = "↩️ استرجاع";
        btn.addEventListener("click", function () { restoreDeletedId(delId); });
        row.append(lbl, btn);
        ui.deletedDrawer.appendChild(row);
      });
    }

    function renderIdentityBar() {
      if (!ui.identityBar) return;
      ui.identityBar.innerHTML = "";
      var ctx = getAccountContext();
      var left = document.createElement("div");
      left.className = "hl-studio-identity-left";

      if (ctx.user) {
        var avatar = document.createElement("img");
        avatar.className = "hl-studio-identity-avatar";
        avatar.alt = "صورة الحساب";
        var photo = (ctx.profile && ctx.profile.photoURL) || ctx.user.photoURL || "";
        avatar.src = cfg.safeMediaUrl(photo) || "/heartlink.eg/icons/icon-192.png";
        avatar.addEventListener("error", function () { avatar.src = "/heartlink.eg/icons/icon-192.png"; }, { once: true });

        var copy = document.createElement("div");
        copy.className = "hl-studio-identity-copy";
        var strong = document.createElement("strong");
        var displayName = (ctx.profile && ctx.profile.name) || ctx.user.displayName || "عميل HeartLink";
        strong.appendChild(document.createTextNode(displayName + " "));
        if (ctx.profile && ctx.profile.heartlinkId) {
          var badge = document.createElement("span");
          badge.className = "hl-studio-id-badge";
          badge.dir = "ltr";
          badge.textContent = ctx.profile.heartlinkId;
          strong.appendChild(badge);
        }
        var sub = document.createElement("span");
        sub.textContent = "ستُربط هديتك بحسابك تلقائياً وتظهر في «حسابي».";
        copy.append(strong, sub);
        left.append(avatar, copy);
        ui.identityBar.appendChild(left);
        if (ui.customerName && !ui.customerName.value.trim()) ui.customerName.placeholder = displayName;
      } else {
        var icon = document.createElement("span");
        icon.className = "hl-studio-identity-icon";
        icon.textContent = "✨";
        var gCopy = document.createElement("div");
        gCopy.className = "hl-studio-identity-copy";
        var gStrong = document.createElement("strong");
        gStrong.textContent = "وضع الزائر مفعّل — صمّم وعدّل بدون تسجيل دخول";
        var gSub = document.createElement("span");
        gSub.textContent = "أو سجّل دخولك بجوجل (اختياري) لمتابعة هديتك من «حسابي».";
        gCopy.append(gStrong, gSub);
        left.append(icon, gCopy);

        var loginBtn = document.createElement("button");
        loginBtn.type = "button";
        loginBtn.className = "hl-studio-guest-login-btn";
        loginBtn.textContent = "تسجيل الدخول";
        loginBtn.addEventListener("click", function () {
          if (global.HeartLinkAccount && typeof global.HeartLinkAccount.openModal === "function") {
            global.HeartLinkAccount.openModal();
          }
        });
        ui.identityBar.append(left, loginBtn);
      }
    }

    function renderPackagesUI() {
      if (!ui.packagesGrid) return;
      ui.packagesGrid.innerHTML = "";
      var enabledPkgs = cfg.PACKAGE_ORDER.map(function (k) { return cfg.getPackage(k); }).filter(function (p) { return p.enabled !== false; });
      if (!enabledPkgs.length) enabledPkgs = cfg.PACKAGE_ORDER.map(function (k) { return cfg.getPackage(k); });
      if (!enabledPkgs.some(function (p) { return p.id === state.packageId; })) {
        state.packageId = enabledPkgs[0].id;
      }
      enabledPkgs.forEach(function (pkg) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hl-pkg-card" + (pkg.id === state.packageId ? " is-active" : "");
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(pkg.id === state.packageId));
        btn.setAttribute("data-pkg-id", pkg.id);

        var top = document.createElement("div");
        top.className = "hl-pkg-card-top";
        var badge = document.createElement("span");
        badge.className = "hl-pkg-badge";
        badge.textContent = pkg.badge;
        var price = document.createElement("strong");
        price.className = "hl-pkg-price";
        price.textContent = pkg.priceLabel;
        top.append(badge, price);

        var name = document.createElement("span");
        name.className = "hl-pkg-name";
        name.textContent = pkg.name;
        var summary = document.createElement("span");
        summary.className = "hl-pkg-summary";
        summary.textContent = pkg.summary;

        btn.append(top, name, summary);
        btn.addEventListener("click", function () {
          state.packageId = pkg.id;
          renderPackagesUI();
          syncGlobalSettingsUI();
          syncPackageAndQuotaUI();
          pushLivePreviewUpdate();
          scheduleDraftAutoSave();
        });
        ui.packagesGrid.appendChild(btn);
      });
    }

    function renderTemplatesSelector() {
      var activeTpls = (typeof cfg.getActiveTemplates === "function") ? cfg.getActiveTemplates() : cfg.TEMPLATES;
      if (activeTpls.length && !activeTpls.some(function (t) { return t.id === state.templateId; })) {
        state.templateId = activeTpls[0].id;
      }
      if (ui.tplSelect) {
        ui.tplSelect.innerHTML = "";
        activeTpls.forEach(function (tpl) {
          var opt = document.createElement("option");
          opt.value = tpl.id;
          opt.textContent = "#" + tpl.fileNumber + " — " + tpl.title;
          ui.tplSelect.appendChild(opt);
        });
        ui.tplSelect.value = state.templateId;
      }

      if (ui.templatesGrid) {
        ui.templatesGrid.innerHTML = "";
        activeTpls.forEach(function (tpl) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "hl-studio-tpl-btn" + (tpl.id === state.templateId ? " is-active" : "");
          btn.setAttribute("data-studio-tpl-id", tpl.id);
          var title = document.createElement("strong");
          title.textContent = tpl.title;
          var badge = document.createElement("span");
          badge.textContent = "قالب #" + tpl.fileNumber + (tpl.vip ? " • VIP" : "");
          btn.append(title, badge);
          btn.addEventListener("click", function () { selectTemplateById(tpl.id, true); });
          ui.templatesGrid.appendChild(btn);
        });
      }
    }

    function selectTemplateById(idOrTitle, fromUser) {
      var tpl = cfg.getTemplateById(idOrTitle);
      if (tpl.id === cfg.TEMPLATES[0].id && idOrTitle !== tpl.id) {
        tpl = cfg.matchStudioTemplateFromTitle(idOrTitle);
      }
      var changed = state.templateId !== tpl.id;
      state.templateId = tpl.id;
      if (changed) {
        state.schema = null;
        state.cloneDescriptors = [];
        state.domState = createEmptyDomState();
        state.undoStack = [];
        state.redoStack = [];
        state.selectedId = "";
        syncToolbarUI();
        syncGlobalSettingsUI();
        syncPackageAndQuotaUI();
      }
      renderTemplatesSelector();
      updateLaunchCardSummary();
      syncIframeTemplateSource(changed);
      if (changed && fromUser) {
        scheduleDraftAutoSave();
      }
    }

    /* ======================================================================
       Cloudinary Direct Upload + In-Place Progress Bar Relay into Canvas
       ====================================================================== */
    var uploadErrorTimer = null;

    function showUploadError(msg) {
      if (!ui.uploadError) return;
      if (uploadErrorTimer) { global.clearTimeout(uploadErrorTimer); uploadErrorTimer = null; }
      if (!msg) {
        ui.uploadError.textContent = "";
        ui.uploadError.hidden = true;
      } else {
        ui.uploadError.textContent = msg;
        ui.uploadError.hidden = false;
        uploadErrorTimer = global.setTimeout(function () {
          if (ui.uploadError) ui.uploadError.hidden = true;
        }, 7000);
      }
    }

    function setDrawerUploadProgress(show, label, pct) {
      if (!ui.uploadProgress) return;
      ui.uploadProgress.hidden = !show;
      if (!show) return;
      var lbl = ui.uploadProgress.querySelector("[data-progress-label]");
      var pEl = ui.uploadProgress.querySelector("[data-progress-pct]");
      var fill = ui.uploadProgress.querySelector("[data-progress-fill]");
      if (lbl) lbl.textContent = label || "جاري الرفع...";
      if (pEl) pEl.textContent = String(Math.round(pct || 0)) + "%";
      if (fill) fill.style.width = Math.max(0, Math.min(100, Number(pct || 0))) + "%";
    }

    function sendIframeMediaProgress(payload) {
      if (!ui.liveIframe || !ui.liveIframe.contentWindow) return;
      try {
        ui.liveIframe.contentWindow.postMessage(Object.assign({ type: "HEARTLINK_MEDIA_PROGRESS" }, payload), global.location.origin);
      } catch (e) {}
    }

    function triggerMediaUpload(targetSpec) {
      state.pendingUploadTarget = targetSpec;
      showUploadError("");
      if (targetSpec.kind === "image" && ui.fileImage) ui.fileImage.click();
      else if (targetSpec.kind === "video" && ui.fileVideo) ui.fileVideo.click();
      else if (targetSpec.kind === "audio" && ui.fileAudio) ui.fileAudio.click();
    }

    function processSelectedUploadFile(file, mediaType) {
      var target = state.pendingUploadTarget;
      state.pendingUploadTarget = null;
      if (!file || !target || !mediaApi) return;

      showUploadError("");
      state.activeUploads += 1;
      updateSubmitState();

      var progressTargetId = target.targetId || "";
      var createdCloneId = "";
      var preCloneSnapshot = null;

      /* For "Add New Photo in Exact Template Style", clone the gallery card immediately so the
         in-place progress bar renders directly over the newly added card slot! */
      if (mediaType === "image" && target.mode === "add-clone" && target.sourceId) {
        preCloneSnapshot = deepClone(state.domState);
        createdCloneId = cloneElement(target.sourceId, target.groupId || "", "photo", true);
        progressTargetId = createdCloneId + "__img0";
      }

      var reportProgress = function (stageText, pct) {
        if (mediaType === "audio") {
          setDrawerUploadProgress(true, stageText, pct);
        } else {
          sendIframeMediaProgress({ targetId: progressTargetId, stage: stageText, pct: pct, done: false });
        }
      };

      reportProgress("جاري فحص وتجهيز الملف...", 5);

      mediaApi.uploadFile({
        file: file,
        mediaType: mediaType,
        onStage: function (stageText) { reportProgress(stageText, 12); },
        onProgress: function (pct) { reportProgress("جاري الرفع إلى Cloudinary...", pct); }
      }).then(function (result) {
        if (preCloneSnapshot) {
          state.undoStack.push(preCloneSnapshot);
          if (state.undoStack.length > MAX_UNDO) state.undoStack.shift();
          state.redoStack = [];
        } else {
          pushUndoSnapshot();
        }

        if (mediaType === "image") {
          if (createdCloneId) {
            state.domState.imageEdits[createdCloneId + "__img0"] = result.url;
          } else if (target.mode === "replace" && target.targetId) {
            state.domState.imageEdits[target.targetId] = result.url;
          } else if (state.domState.extraPhotos.length < HARD_MAX_EXTRA_PHOTOS) {
            state.domState.extraPhotos.push({ id: "xp" + (++state.extraSeq), url: result.url, caption: "" });
          }
        } else if (mediaType === "video") {
          if (target.mode === "replace" && target.targetId) {
            state.domState.videoEdits[target.targetId] = result.url;
          } else if (state.domState.extraVideos.length < HARD_MAX_EXTRA_VIDEOS) {
            state.domState.extraVideos.push({ id: "xv" + (++state.extraSeq), url: result.url, caption: "" });
          }
        } else if (mediaType === "audio") {
          state.domState.audioDeleted = false;
          state.domState.audioEdits[target.targetId || "hl-aud0"] = result.url;
        }

        syncToolbarUI();
        syncGlobalSettingsUI();
        syncPackageAndQuotaUI();
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      }).catch(function (err) {
        if (preCloneSnapshot) {
          state.domState = preCloneSnapshot;
          pushLivePreviewUpdate();
          syncPackageAndQuotaUI();
        }
        showUploadError((err && err.message) ? err.message : "تعذر رفع الملف، حاول مرة أخرى.");
      }).then(function () {
        state.activeUploads = Math.max(0, state.activeUploads - 1);
        setDrawerUploadProgress(false, "", 0);
        sendIframeMediaProgress({ targetId: progressTargetId, done: true });
        updateSubmitState();
      });
    }

    /* ======================================================================
       Live Real-Template Iframe Messaging
       ====================================================================== */
    function buildLivePayload() {
      var tpl = cfg.getTemplateById(state.templateId);
      var slugPreview = cfg.sanitizeSlug(state.slugRaw) || "your-name";
      return {
        mode: "preview",
        editMode: state.editMode,
        slug: slugPreview,
        url: cfg.buildGiftUrl(slugPreview),
        packageId: state.packageId,
        templateId: tpl.id,
        templateTitle: tpl.title,
        domState: state.domState
      };
    }

    function syncIframeTemplateSource(forceReload) {
      if (!ui.liveIframe) return;
      var tpl = cfg.getTemplateById(state.templateId);
      var targetSrc = tpl.filePath + "?studioPreview=1";
      if (forceReload || loadedIframeFile !== targetSrc) {
        loadedIframeFile = targetSrc;
        ui.liveIframe.src = targetSrc;
      } else {
        pushLivePreviewUpdate();
      }
    }

    function pushLivePreviewUpdate() {
      if (!ui.liveIframe || !ui.liveIframe.contentWindow) return;
      try {
        ui.liveIframe.contentWindow.postMessage({
          type: "HEARTLINK_STUDIO_UPDATE",
          payload: buildLivePayload()
        }, global.location.origin);
      } catch (e) {}
    }

    /* Receive Schema & Pro Click-to-Edit Actions from Live Full-Screen Canvas! */
    global.addEventListener("message", function (event) {
      if (event.origin !== global.location.origin) return;
      var msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "HEARTLINK_TEMPLATE_READY" && msg.payload && msg.payload.schema) {
        state.schema = msg.payload.schema;
        pushLivePreviewUpdate();
        syncPackageAndQuotaUI();
      } else if (msg.type === "HEARTLINK_CLONES_SYNC" && msg.payload) {
        state.cloneDescriptors = Array.isArray(msg.payload.clones) ? msg.payload.clones : [];
        syncPackageAndQuotaUI();
      } else if (msg.type === "HEARTLINK_CANVAS_SELECT" && msg.payload) {
        state.selectedId = msg.payload.id || "";
      } else if (msg.type === "HEARTLINK_CANVAS_ACTION" && msg.payload) {
        var act = msg.payload.action;
        if (act === "inline-text" && msg.payload.id) {
          if (msg.payload.firstInSession) {
            pushUndoSnapshot();
          }
          var cleanVal = typeof cfg.sanitizeText === "function"
            ? cfg.sanitizeText(msg.payload.text || "", 2500)
            : String(msg.payload.text || "").slice(0, 2500);
          state.domState.textEdits[msg.payload.id] = cleanVal;
          scheduleDraftAutoSave();
        } else if (act === "style-edit" && msg.payload.id && msg.payload.prop) {
          var sid = String(msg.payload.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
          var prop = String(msg.payload.prop);
          if (!sid || (prop !== "color" && prop !== "fontSize" && prop !== "textAlign")) return;

          var now = Date.now();
          var undoKey = sid + "::" + prop;
          if (undoKey !== lastStyleUndoKey || (now - lastStyleUndoTs > 700)) {
            pushUndoSnapshot();
            lastStyleUndoKey = undoKey;
          }
          lastStyleUndoTs = now;

          if (!state.domState.styleEdits || typeof state.domState.styleEdits !== "object") {
            state.domState.styleEdits = {};
          }
          if (!state.domState.styleEdits[sid]) state.domState.styleEdits[sid] = {};
          if (prop === "color") {
            var hex = cfg.safeHexColor(msg.payload.value, "");
            if (hex) state.domState.styleEdits[sid].color = hex;
          } else if (prop === "fontSize") {
            var fs = Math.round(Number(msg.payload.value));
            if (isFinite(fs) && fs >= 10 && fs <= 96) state.domState.styleEdits[sid].fontSize = fs;
          } else if (prop === "textAlign") {
            var al = String(msg.payload.value || "").toLowerCase();
            if (al === "right" || al === "center" || al === "left") state.domState.styleEdits[sid].textAlign = al;
          }
          scheduleDraftAutoSave();
        } else if (act === "move" && msg.payload.id && msg.payload.dir) {
          reorderElement(msg.payload.id, msg.payload.dir);
        } else if (act === "replace-media" && msg.payload.id) {
          triggerMediaUpload({ kind: msg.payload.kind === "video" ? "video" : "image", mode: "replace", targetId: msg.payload.id });
        } else if (act === "add-media-styled") {
          var mediaKind = msg.payload.kind === "video" ? "video" : "image";
          var hasGroupCard = Boolean(msg.payload.sourceId && mediaKind === "image");
          triggerMediaUpload({
            kind: mediaKind,
            mode: hasGroupCard ? "add-clone" : "add-extra",
            targetId: msg.payload.id || "",
            sourceId: msg.payload.sourceId || "",
            groupId: msg.payload.groupId || ""
          });
        } else if (act === "clone" && msg.payload.sourceId) {
          cloneElement(msg.payload.sourceId, msg.payload.groupId || "", msg.payload.kind || "card");
        } else if (act === "delete" && msg.payload.id) {
          deleteElementById(msg.payload.id);
        } else if (act === "delete-extra-photo" && typeof msg.payload.index === "number") {
          if (state.domState.extraPhotos[msg.payload.index]) {
            pushUndoSnapshot();
            state.domState.extraPhotos.splice(msg.payload.index, 1);
            syncPackageAndQuotaUI();
            pushLivePreviewUpdate();
            scheduleDraftAutoSave();
          }
        } else if (act === "delete-extra-video" && typeof msg.payload.index === "number") {
          if (state.domState.extraVideos[msg.payload.index]) {
            pushUndoSnapshot();
            state.domState.extraVideos.splice(msg.payload.index, 1);
            syncPackageAndQuotaUI();
            pushLivePreviewUpdate();
            scheduleDraftAutoSave();
          }
        } else if (act === "shortcut-undo") {
          undoLastAction();
        } else if (act === "shortcut-redo") {
          redoLastAction();
        }
      }
    });

    /* ======================================================================
       Slug Uniqueness Check & Final Firebase Save (Complete domState JSON!)
       ====================================================================== */
    function updateSubmitState() {
      var busy = state.isSubmitting || state.activeUploads > 0;
      var label = state.isSubmitting
        ? "جاري الحفظ..."
        : (state.activeUploads > 0 ? "جاري الرفع..." : "تأكيد وإنشاء الهدية ✨");

      if (ui.submitBtn) {
        ui.submitBtn.disabled = busy;
        ui.submitBtn.textContent = label;
      }
      if (ui.drawerSubmitBtn) {
        var slugReady = state.slugState === "ok" && Boolean(state.slugCheckedValue);
        ui.drawerSubmitBtn.disabled = !slugReady || busy;
        ui.drawerSubmitBtn.textContent = state.isSubmitting
          ? "جاري حفظ كل تعديلاتك وتوليد الرابط..."
          : (state.activeUploads > 0 ? "انتظر اكتمال رفع الملفات..." : "تأكيد وإنشاء الهدية ✨");
      }
    }

    function setSlugStatusUI(statusType, message) {
      state.slugState = statusType;
      if (ui.slugBox) {
        ui.slugBox.classList.toggle("is-valid", statusType === "ok");
        ui.slugBox.classList.toggle("is-invalid", statusType === "error");
      }
      if (ui.slugStatus) {
        ui.slugStatus.className = "hl-slug-status is-" + statusType;
        ui.slugStatus.textContent = message;
      }
      updateSubmitState();
      updateLaunchCardSummary();
    }

    function checkSlugExistsRemote(slug) {
      return global.fetch("/api/gift?slug=" + encodeURIComponent(slug) + "&check=1", {
        method: "GET",
        cache: "no-store"
      }).then(function (res) {
        if (res.ok) {
          return res.json().then(function (data) {
            return { exists: Boolean(data && data.exists) };
          });
        }
        if (res.status === 503) {
          return db.ref("studio_gifts/" + slug).once("value").then(function (snap) {
            if (!snap.exists()) return { exists: false };
            var existing = snap.val();
            if (cfg.isGiftExpired(existing)) {
              return cfg.purgeExpiredGiftIfNeeded(db, slug, existing).then(function () {
                return { exists: false };
              });
            }
            return { exists: true };
          });
        }
        throw new Error("HTTP " + res.status);
      }).catch(function () {
        return db.ref("studio_gifts/" + slug).once("value").then(function (snap) {
          if (!snap.exists()) return { exists: false };
          var existing = snap.val();
          if (cfg.isGiftExpired(existing)) {
            return cfg.purgeExpiredGiftIfNeeded(db, slug, existing).then(function () {
              return { exists: false };
            });
          }
          return { exists: true };
        });
      });
    }

    function checkSlugAvailability(rawInput) {
      var checkId = ++slugCheckSeq;
      var validation = cfg.validateSlug(rawInput);
      if (!rawInput || !String(rawInput).trim()) {
        state.slugCheckedValue = "";
        setSlugStatusUI("idle", "اختر اسماً بالإنجليزية ليكون رابط هديتك على الدومين مباشرة مثل: ahmed-sara");
        return Promise.resolve({ ok: false });
      }
      if (!validation.ok) {
        state.slugCheckedValue = "";
        setSlugStatusUI("error", validation.reason);
        return Promise.resolve({ ok: false, reason: validation.reason });
      }
      var slug = validation.slug;
      setSlugStatusUI("checking", "جاري فحص توافر الرابط https://heartlinkeg.com/" + slug + " ...");

      return checkSlugExistsRemote(slug).then(function (result) {
        if (checkId !== slugCheckSeq) return { ok: false, stale: true };
        if (!result.exists) {
          state.slugCheckedValue = slug;
          setSlugStatusUI("ok", "الرابط متاح للحجز الآن ✓ — https://heartlinkeg.com/" + slug);
          return { ok: true, slug: slug };
        }
        state.slugCheckedValue = "";
        setSlugStatusUI("error", "هذا الاسم مستخدم بالفعل، اختر اسماً آخر");
        return { ok: false, reason: "هذا الاسم مستخدم بالفعل، اختر اسماً آخر" };
      }).catch(function () {
        if (checkId !== slugCheckSeq) return { ok: false, stale: true };
        state.slugCheckedValue = "";
        setSlugStatusUI("error", "تعذر فحص توافر الاسم حالياً. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.");
        return { ok: false };
      });
    }

    function showSuccessScreen(gift) {
      state.lastCreatedGift = gift;
      exitFullscreen(false);
      if (ui.launchCard) ui.launchCard.hidden = true;
      if (ui.workspace) ui.workspace.hidden = true;
      if (ui.successBox) ui.successBox.hidden = false;
      if (ui.successLink) { ui.successLink.href = gift.url; ui.successLink.textContent = gift.url; }
      if (ui.successSummary) {
        var pkg = cfg.getPackage(gift.packageId);
        ui.successSummary.innerHTML = "";
        var tplChip = document.createElement("span");
        tplChip.className = "hl-studio-summary-chip";
        tplChip.textContent = "🎨 " + (gift.templateTitle || "قالب HeartLink");
        var pkgChip = document.createElement("span");
        pkgChip.className = "hl-studio-summary-chip";
        pkgChip.textContent = "📦 " + pkg.name + " (" + pkg.priceLabel + ")";
        ui.successSummary.append(tplChip, pkgChip);
        if (gift.extras && gift.extras.hasExtras && gift.extras.summaryAr) {
          var extChip = document.createElement("span");
          extChip.className = "hl-studio-summary-chip";
          extChip.textContent = "➕ إضافات: " + gift.extras.summaryAr;
          ui.successSummary.appendChild(extChip);
        }
      }
      if (ui.successWaBtn) ui.successWaBtn.href = cfg.buildWhatsAppActivationUrl(gift);
      if (ui.successOpenAccountBtn) ui.successOpenAccountBtn.hidden = Boolean(gift.isGuest);
      if (successCountdownInterval) global.clearInterval(successCountdownInterval);
      var tick = function () {
        if (!ui.successTimer || !state.lastCreatedGift) return;
        ui.successTimer.textContent = cfg.formatCountdownAr(state.lastCreatedGift.expiresAt);
      };
      tick();
      successCountdownInterval = global.setInterval(tick, 1000);
      try { ui.successBox.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    }

    var STUDIO_RATE_KEY = "hl_studio_rate_v1";
    var SUBMIT_COOLDOWN_MS = 60 * 1000;
    var HOURLY_MAX_GIFTS = 5;
    var memorySubmitTimestamps = [];

    function readRecentSubmissions() {
      var now = Date.now();
      var cutoff = now - 3600000;
      var list = memorySubmitTimestamps.slice();
      try {
        var raw = global.localStorage.getItem(STUDIO_RATE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = list.concat(parsed);
        }
      } catch (e) {}
      var seen = {};
      return list.map(Number).filter(function (ts) {
        if (!isFinite(ts) || ts <= cutoff || seen[ts]) return false;
        seen[ts] = true;
        return true;
      }).sort(function (a, b) { return a - b; });
    }

    function recordSubmissionTimestamp() {
      var list = readRecentSubmissions();
      list.push(Date.now());
      memorySubmitTimestamps = list.slice(-10);
      try {
        global.localStorage.setItem(STUDIO_RATE_KEY, JSON.stringify(memorySubmitTimestamps));
      } catch (e) {}
    }

    function checkSubmitRateLimit() {
      var list = readRecentSubmissions();
      if (!list.length) return { ok: true };
      var now = Date.now();
      var lastTs = list[list.length - 1];
      if (now - lastTs < SUBMIT_COOLDOWN_MS) {
        var waitSec = Math.ceil((SUBMIT_COOLDOWN_MS - (now - lastTs)) / 1000);
        return { ok: false, reason: "لحماية الخدمة من الإغراق، يرجى الانتظار " + waitSec + " ثانية قبل إنشاء هدية جديدة." };
      }
      if (list.length >= HOURLY_MAX_GIFTS) {
        return { ok: false, reason: "تم الوصول للحد الأقصى لإنشاء الهدايا في الساعة (" + HOURLY_MAX_GIFTS + " هدايا). يرجى المحاولة لاحقاً أو التواصل معنا عبر واتساب." };
      }
      return { ok: true };
    }

    function sanitizeDomStateForSave(ds) {
      var cleanText = typeof cfg.sanitizeText === "function"
        ? cfg.sanitizeText
        : function (v, m) { return String(v == null ? "" : v).trim().slice(0, m || 2500); };

      var cleanTextEdits = {};
      Object.keys(ds.textEdits || {}).slice(0, 80).forEach(function (k) {
        var safeKey = String(k || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
        if (!safeKey) return;
        cleanTextEdits[safeKey] = cleanText(ds.textEdits[k], 2500);
      });

      var cleanStyleEdits = {};
      Object.keys(ds.styleEdits || {}).slice(0, 100).forEach(function (k) {
        var safeKey = String(k || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
        var raw = ds.styleEdits[k];
        if (!safeKey || !raw || typeof raw !== "object") return;
        var entry = {};
        var c = cfg.safeHexColor(raw.color, "");
        if (c) entry.color = c;
        var fs = Math.round(Number(raw.fontSize));
        if (isFinite(fs) && fs >= 10 && fs <= 96) entry.fontSize = fs;
        var al = String(raw.textAlign || "").toLowerCase();
        if (al === "right" || al === "center" || al === "left") entry.textAlign = al;
        if (Object.keys(entry).length) cleanStyleEdits[safeKey] = entry;
      });

      var cleanOrderMoves = (Array.isArray(ds.orderMoves) ? ds.orderMoves : []).slice(0, 120).filter(function (m) {
        return m && m.id && (m.dir === "up" || m.dir === "down");
      }).map(function (m) {
        return {
          id: String(m.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60),
          dir: m.dir === "up" ? "up" : "down"
        };
      }).filter(function (m) { return Boolean(m.id); });

      var cleanImgEdits = {};
      Object.keys(ds.imageEdits || {}).slice(0, 30).forEach(function (k) {
        var safeKey = String(k || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
        var u = cfg.safeMediaUrl(ds.imageEdits[k]);
        if (safeKey && u) cleanImgEdits[safeKey] = u;
      });
      var cleanVidEdits = {};
      Object.keys(ds.videoEdits || {}).slice(0, 10).forEach(function (k) {
        var safeKey = String(k || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
        var u = cfg.safeMediaUrl(ds.videoEdits[k]);
        if (safeKey && u) cleanVidEdits[safeKey] = u;
      });
      var cleanAudEdits = {};
      Object.keys(ds.audioEdits || {}).slice(0, 3).forEach(function (k) {
        var safeKey = String(k || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
        var u = cfg.safeMediaUrl(ds.audioEdits[k]);
        if (safeKey && u) cleanAudEdits[safeKey] = u;
      });

      var cleanClones = (Array.isArray(ds.clones) ? ds.clones : []).slice(0, 30).filter(function (c) {
        return c && c.cloneId && c.sourceId;
      }).map(function (c) {
        return {
          cloneId: String(c.cloneId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40),
          sourceId: String(c.sourceId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60),
          groupId: String(c.groupId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60),
          kind: String(c.kind || "card").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
        };
      });

      var cleanDeleted = (Array.isArray(ds.deletedIds) ? ds.deletedIds : []).slice(0, 150).map(function (id) {
        return String(id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
      }).filter(Boolean);

      return {
        clones: cleanClones,
        textEdits: cleanTextEdits,
        styleEdits: cleanStyleEdits,
        orderMoves: cleanOrderMoves,
        imageEdits: cleanImgEdits,
        videoEdits: cleanVidEdits,
        audioEdits: cleanAudEdits,
        audioTitle: cleanText(ds.audioTitle || "", 120),
        audioDeleted: Boolean(ds.audioDeleted),
        extraPhotos: (ds.extraPhotos || []).slice(0, 25).filter(function (p) { return p && cfg.safeMediaUrl(p.url); }).map(function (p, i) {
          return { id: String(p.id || ("xp" + i)).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40), url: cfg.safeMediaUrl(p.url), caption: cleanText(p.caption || "", 140) };
        }),
        extraVideos: (ds.extraVideos || []).slice(0, 5).filter(function (v) { return v && cfg.safeMediaUrl(v.url); }).map(function (v, i) {
          return { id: String(v.id || ("xv" + i)).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40), url: cfg.safeMediaUrl(v.url), caption: cleanText(v.caption || "", 140) };
        }),
        deletedIds: cleanDeleted,
        customDate: String(ds.customDate || "").replace(/[^0-9-]/g, "").slice(0, 20),
        customColors: {
          accent: cfg.safeHexColor(ds.customColors && ds.customColors.accent, ""),
          bg: cfg.safeHexColor(ds.customColors && ds.customColors.bg, "")
        },
        vipSections: {
          showCounter: !(ds.vipSections && ds.vipSections.showCounter === false),
          showEnvelope: !(ds.vipSections && ds.vipSections.showEnvelope === false),
          showPromises: !(ds.vipSections && ds.vipSections.showPromises === false),
          showQr: !(ds.vipSections && ds.vipSections.showQr === false)
        }
      };
    }

    function submitStudioGift() {
      if (state.isSubmitting || state.activeUploads > 0) return;
      if (ui.submitError) { ui.submitError.textContent = ""; ui.submitError.hidden = true; }

      /* If user hasn't picked a valid slug yet, smoothly open Settings Drawer right on the Slug field! */
      var validation = cfg.validateSlug(state.slugRaw);
      if (!validation.ok || state.slugState !== "ok" || !state.slugCheckedValue) {
        openSettingsDrawer("slug");
        if (!state.slugRaw) {
          setSlugStatusUI("error", "اختر اسم رابط هديتك هنا أولاً ثم اضغط «تأكيد وإنشاء الهدية ✨»");
        } else if (!validation.ok) {
          setSlugStatusUI("error", validation.reason);
        }
        return;
      }

      var rate = checkSubmitRateLimit();
      if (!rate.ok) {
        if (ui.submitError) { ui.submitError.textContent = rate.reason; ui.submitError.hidden = false; }
        closeSettingsDrawer();
        return;
      }

      var slug = validation.slug;
      state.isSubmitting = true;
      updateSubmitState();

      checkSlugExistsRemote(slug).then(function (res) {
        if (res && res.exists) {
          throw new Error("هذا الاسم مستخدم بالفعل، اختر اسماً آخر");
        }
      }).then(function () {
        var ctx = getAccountContext();
        var serverNow = cfg.getServerNow();
        var expiresAt = serverNow + cfg.AUTO_DELETE_TTL_MS;
        var tpl = cfg.getTemplateById(state.templateId);
        var pkg = cfg.getPackage(state.packageId);
        var counts = getEffectiveMediaCounts();
        var extras = cfg.calculatePackageExtras(pkg.id, counts.photos, counts.videos);
        var cleanDomState = sanitizeDomStateForSave(state.domState);
        var cleanText = typeof cfg.sanitizeText === "function"
          ? cfg.sanitizeText
          : function (v, m) { return String(v == null ? "" : v).trim().slice(0, m || 140); };

        var firstText = getAllActiveTexts()[0];
        var derivedName = cleanText((firstText && firstText.text) ? firstText.text : tpl.title, 100) || tpl.title;
        var rawPass = cleanText(state.password || "", 80);
        var hashPromise = (rawPass && typeof cfg.hashGiftPassword === "function")
          ? cfg.hashGiftPassword(rawPass)
          : Promise.resolve(rawPass);

        return hashPromise.then(function (storedPassword) {
          var record = {
            slug: slug,
            url: cfg.buildGiftUrl(slug),
            templateId: tpl.id,
            templateFile: tpl.filePath,
            templateTitle: cleanText(tpl.title, 140),
            packageId: pkg.id,
            packageName: cleanText(pkg.name, 100),
            packagePrice: Number(pkg.price || 0),
            extras: {
              extraPhotos: extras.extraPhotos,
              extraVideos: extras.extraVideos,
              hasExtras: extras.hasExtras,
              summaryAr: cleanText(extras.summaryAr || "", 200)
            },
            status: "pending_payment",
            expiresAt: expiresAt,
            createdAt: serverNow,
            updatedAt: serverNow,
            isGuest: !ctx.user,
            customerName: cleanText(state.customerName || (ctx.profile && ctx.profile.name) || (ctx.user && ctx.user.displayName) || "", 120),
            data: {
              names: derivedName,
              password: storedPassword
            },
            domState: cleanDomState
          };

          if (ctx.user) {
            record.uid = ctx.user.uid;
            record.heartlinkId = String((ctx.profile && ctx.profile.heartlinkId) || "").trim();
            record.ownerName = cleanText((ctx.profile && ctx.profile.name) || ctx.user.displayName || "عميل HeartLink", 120);
          }

          if (JSON.stringify(record).length > 60000) {
            throw new Error("حجم نصوص وتعديلات الهدية كبير جداً. يرجى تقليل النصوص الطويلة والمحاولة مرة أخرى.");
          }

          return db.ref("studio_gifts/" + slug).set(record).then(function () {
            recordSubmissionTimestamp();
            clearSavedDraft();
            if (typeof global.heartlinkOnStudioOrderCreated === "function") {
              global.heartlinkOnStudioOrderCreated(record);
            }
            if (ctx.user) {
              return db.ref("user_studio_gifts/" + ctx.user.uid + "/" + slug).set(true).catch(function () {}).then(function () {
                return record;
              });
            }
            return record;
          });
        });
      }).then(function (savedGift) {
        state.isSubmitting = false;
        updateSubmitState();
        showSuccessScreen(savedGift);
      }).catch(function (err) {
        state.isSubmitting = false;
        updateSubmitState();
        var msg = (err && err.message) ? err.message : "تعذر حفظ الهدية حالياً. حاول مرة أخرى.";
        if (msg.indexOf("مستخدم بالفعل") !== -1) {
          setSlugStatusUI("error", msg);
          openSettingsDrawer("slug");
        } else if (ui.submitError) {
          ui.submitError.textContent = msg;
          ui.submitError.hidden = false;
        }
      });
    }

    /* ======================================================================
       Event Wiring (Floating Top Bar, Settings Drawer, Drafts, Media, Keys)
       ====================================================================== */
    if (ui.enterFsBtn) ui.enterFsBtn.addEventListener("click", enterFullscreen);
    if (ui.launchSettingsBtn) ui.launchSettingsBtn.addEventListener("click", function () { openSettingsDrawer(); });
    if (ui.exitFsBtn) ui.exitFsBtn.addEventListener("click", function () { exitFullscreen(true); });

    if (ui.settingsBtn) ui.settingsBtn.addEventListener("click", function () { openSettingsDrawer(); });
    if (ui.settingsCloseBtn) ui.settingsCloseBtn.addEventListener("click", closeSettingsDrawer);
    if (ui.settingsBackdrop) ui.settingsBackdrop.addEventListener("click", closeSettingsDrawer);
    if (ui.floatingOverlimitUpgrade) {
      ui.floatingOverlimitUpgrade.addEventListener("click", function () { openSettingsDrawer("packages"); });
    }

    if (ui.undoBtn) ui.undoBtn.addEventListener("click", undoLastAction);
    if (ui.redoBtn) ui.redoBtn.addEventListener("click", redoLastAction);

    if (ui.modeToggle) {
      ui.modeToggle.addEventListener("click", function () {
        state.editMode = !state.editMode;
        syncToolbarUI();
        if (ui.liveIframe && ui.liveIframe.contentWindow) {
          try {
            ui.liveIframe.contentWindow.postMessage({ type: "HEARTLINK_SET_EDIT_MODE", enabled: state.editMode }, global.location.origin);
          } catch (e) {}
        }
      });
    }

    if (ui.deletedToggle && ui.deletedDrawer) {
      ui.deletedToggle.addEventListener("click", function () {
        ui.deletedDrawer.hidden = !ui.deletedDrawer.hidden;
        renderDeletedDrawer();
      });
    }

    if (ui.resetBtn) {
      ui.resetBtn.addEventListener("click", function () {
        if (!global.confirm("استعادة جميع عناصر القالب لحالتها الأصلية؟")) return;
        pushUndoSnapshot();
        state.domState = createEmptyDomState();
        state.cloneDescriptors = [];
        state.selectedId = "";
        syncToolbarUI();
        syncGlobalSettingsUI();
        syncPackageAndQuotaUI();
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }

    /* Global Settings Inputs inside Settings Drawer */
    if (ui.tplSelect) ui.tplSelect.addEventListener("change", function () { selectTemplateById(ui.tplSelect.value, true); });

    if (ui.customerName) {
      ui.customerName.addEventListener("input", function () {
        state.customerName = ui.customerName.value;
        scheduleDraftAutoSave();
      });
    }
    if (ui.password) {
      ui.password.addEventListener("input", function () {
        state.password = ui.password.value;
        scheduleDraftAutoSave();
      });
    }

    if (ui.slugInput) {
      ui.slugInput.addEventListener("input", function () {
        var cleaned = ui.slugInput.value.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 48);
        if (ui.slugInput.value !== cleaned) ui.slugInput.value = cleaned;
        state.slugRaw = cleaned;
        state.slugCheckedValue = "";
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
        if (slugCheckTimer) global.clearTimeout(slugCheckTimer);
        if (!cleaned) {
          setSlugStatusUI("idle", "اختر اسماً بالإنجليزية ليكون رابط هديتك على الدومين مباشرة مثل: ahmed-sara");
          return;
        }
        var quick = cfg.validateSlug(cleaned);
        if (!quick.ok) { setSlugStatusUI("error", quick.reason); return; }
        setSlugStatusUI("checking", "جاري فحص توافر الرابط...");
        slugCheckTimer = global.setTimeout(function () { checkSlugAvailability(cleaned); }, 420);
      });
    }

    if (ui.audioTitle) {
      ui.audioTitle.addEventListener("input", function () {
        state.domState.audioTitle = ui.audioTitle.value;
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }
    if (ui.audioUploadBtn) {
      ui.audioUploadBtn.addEventListener("click", function () {
        triggerMediaUpload({ kind: "audio", mode: "replace", targetId: "hl-aud0" });
      });
    }
    if (ui.audioDeleteBtn) {
      ui.audioDeleteBtn.addEventListener("click", function () {
        pushUndoSnapshot();
        state.domState.audioDeleted = !state.domState.audioDeleted;
        syncGlobalSettingsUI();
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }

    if (ui.counterDate) {
      ui.counterDate.addEventListener("change", function () {
        pushUndoSnapshot();
        state.domState.customDate = ui.counterDate.value;
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }

    if (ui.vipColorAccent) {
      ui.vipColorAccent.addEventListener("input", function () {
        state.domState.customColors.accent = ui.vipColorAccent.value;
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }
    if (ui.vipColorBg) {
      ui.vipColorBg.addEventListener("input", function () {
        state.domState.customColors.bg = ui.vipColorBg.value;
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }
    if (ui.vipResetColors) {
      ui.vipResetColors.addEventListener("click", function () {
        pushUndoSnapshot();
        state.domState.customColors = { accent: "", bg: "" };
        syncGlobalSettingsUI();
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    }
    [
      { el: ui.vipShowCounter, key: "showCounter" },
      { el: ui.vipShowPromises, key: "showPromises" },
      { el: ui.vipShowQr, key: "showQr" }
    ].forEach(function (item) {
      if (!item.el) return;
      item.el.addEventListener("change", function () {
        pushUndoSnapshot();
        state.domState.vipSections[item.key] = item.el.checked;
        pushLivePreviewUpdate();
        scheduleDraftAutoSave();
      });
    });

    /* Smart Restore Draft Buttons */
    if (ui.draftRestoreBtn) {
      ui.draftRestoreBtn.addEventListener("click", function () {
        restoreSavedDraft(pendingSavedDraft || readSavedDraft());
      });
    }
    if (ui.draftDiscardBtn) {
      ui.draftDiscardBtn.addEventListener("click", function () {
        discardSavedDraft();
      });
    }

    /* Hidden Cloudinary File Input Handlers */
    if (ui.fileImage) {
      ui.fileImage.addEventListener("change", function () {
        var f = ui.fileImage.files && ui.fileImage.files[0];
        ui.fileImage.value = "";
        if (f) processSelectedUploadFile(f, "image");
      });
    }
    if (ui.fileVideo) {
      ui.fileVideo.addEventListener("change", function () {
        var f = ui.fileVideo.files && ui.fileVideo.files[0];
        ui.fileVideo.value = "";
        if (f) processSelectedUploadFile(f, "video");
      });
    }
    if (ui.fileAudio) {
      ui.fileAudio.addEventListener("change", function () {
        var f = ui.fileAudio.files && ui.fileAudio.files[0];
        ui.fileAudio.value = "";
        if (f) processSelectedUploadFile(f, "audio");
      });
    }

    /* Keyboard Shortcuts: Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo), Escape (Close Drawer) */
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (state.settingsOpen) {
          closeSettingsDrawer();
        } else if (ui.deletedDrawer && !ui.deletedDrawer.hidden) {
          ui.deletedDrawer.hidden = true;
        }
        return;
      }
      var panel = document.getElementById("order-panel-self-design");
      if (!panel || panel.hidden) return;
      if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undoLastAction();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        redoLastAction();
      }
    });

    /* Confirm / Submit Buttons */
    if (ui.submitBtn) ui.submitBtn.addEventListener("click", submitStudioGift);
    if (ui.drawerSubmitBtn) ui.drawerSubmitBtn.addEventListener("click", submitStudioGift);

    if (ui.successCopyBtn) {
      ui.successCopyBtn.addEventListener("click", function () {
        if (!state.lastCreatedGift) return;
        copyText(state.lastCreatedGift.url).then(function (ok) {
          if (!ok) return;
          ui.successCopyBtn.textContent = "تم النسخ ✓";
          global.setTimeout(function () { ui.successCopyBtn.textContent = "نسخ الرابط"; }, 1800);
        });
      });
    }
    if (ui.successOpenAccountBtn) {
      ui.successOpenAccountBtn.addEventListener("click", function () {
        if (global.HeartLinkAccount && typeof global.HeartLinkAccount.openModal === "function") {
          global.HeartLinkAccount.openModal();
        }
      });
    }
    if (ui.successNewBtn) {
      ui.successNewBtn.addEventListener("click", function () {
        if (successCountdownInterval) global.clearInterval(successCountdownInterval);
        clearSavedDraft();
        state.lastCreatedGift = null;
        state.userExitedFullscreen = false;
        state.slugRaw = "";
        state.slugCheckedValue = "";
        state.domState = createEmptyDomState();
        state.undoStack = [];
        state.redoStack = [];
        state.cloneDescriptors = [];
        state.cloneSeq = 0;
        state.extraSeq = 0;
        if (ui.slugInput) ui.slugInput.value = "";
        setSlugStatusUI("idle", "اختر اسماً بالإنجليزية ليكون رابط هديتك الجديدة على الدومين مباشرة");
        if (ui.successBox) ui.successBox.hidden = true;
        if (ui.workspace) ui.workspace.hidden = false;
        syncToolbarUI();
        syncGlobalSettingsUI();
        syncPackageAndQuotaUI();
        syncIframeTemplateSource(true);
        enterFullscreen();
      });
    }

    /* Observe Order Panel & Section Locks so Full-Screen opens automatically & cleanly respects Admin Locks */
    document.querySelectorAll('[data-order-mode="self-design"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.userExitedFullscreen = false;
        global.setTimeout(syncFullscreenWithPageState, 20);
      });
    });

    if (typeof MutationObserver === "function") {
      var fsObs = new MutationObserver(function () {
        syncFullscreenWithPageState();
      });
      var selfPanelEl = document.getElementById("order-panel-self-design");
      var newOrderEl = document.getElementById("new-order");
      if (selfPanelEl) fsObs.observe(selfPanelEl, { attributes: true, attributeFilter: ["hidden", "class"] });
      if (newOrderEl) fsObs.observe(newOrderEl, { attributes: true, attributeFilter: ["class", "aria-hidden"] });
      fsObs.observe(root, { attributes: true, attributeFilter: ["class", "hidden"] });
    }

    var orderTemplateSelect = document.getElementById("order-template-select");
    if (orderTemplateSelect) {
      orderTemplateSelect.addEventListener("change", function () { selectTemplateById(orderTemplateSelect.value); });
    }

    global.addEventListener("heartlink:authchange", renderIdentityBar);
    global.addEventListener("heartlink:configchange", function () {
      var prevTpl = state.templateId;
      renderPackagesUI();
      renderTemplatesSelector();
      syncGlobalSettingsUI();
      syncPackageAndQuotaUI();
      if (state.templateId !== prevTpl) {
        syncIframeTemplateSource(true);
      } else {
        pushLivePreviewUpdate();
      }
    });
    auth.onAuthStateChanged(renderIdentityBar);

    global.addEventListener("pagehide", function () {
      if (draftDebounceTimer) {
        global.clearTimeout(draftDebounceTimer);
        persistDraftNow();
      }
    });

    /* Boot */
    renderIdentityBar();
    renderPackagesUI();
    renderTemplatesSelector();
    syncToolbarUI();
    syncGlobalSettingsUI();
    syncPackageAndQuotaUI();
    updateLaunchCardSummary();
    syncIframeTemplateSource(false);
    updateSubmitState();
    checkAndShowDraftPrompt();
    syncFullscreenWithPageState();

    global.HeartLinkGiftStudio = Object.freeze({
      selectTemplate: function (idOrTitle) {
        state.userExitedFullscreen = false;
        selectTemplateById(idOrTitle, false);
        global.setTimeout(syncFullscreenWithPageState, 40);
      },
      syncTemplateTitle: selectTemplateById,
      openFullscreen: enterFullscreen,
      exitFullscreen: function () { exitFullscreen(true); },
      clearDraft: clearSavedDraft
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDynamicGiftStudio);
  } else {
    initDynamicGiftStudio();
  }
})(window, document);
