/* ==========================================================================
   HeartLink Customer Accounts Controller (Google Auth + Unique HL-XXXXXX ID)
   Connected EXCLUSIVELY to Secondary Named Firebase App: "heartlinkUsers"
   ========================================================================== */
(function (global, document) {
  "use strict";

  var DEFAULT_AVATAR_SVG =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect width="64" height="64" rx="32" fill="#211533"/>' +
        '<circle cx="32" cy="24" r="11" fill="#E85D88"/>' +
        '<path d="M14 54c3-11 11-16 18-16s15 5 18 16" fill="#E85D88"/>' +
      "</svg>"
    );

  var FAVORITES_STORAGE_KEY = "hl_fav_templates_v1";

  function buildPresetSvg(bg1, bg2, emoji) {
    return (
      "data:image/svg+xml;charset=UTF-8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
          '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' + bg1 + '"/>' +
            '<stop offset="100%" stop-color="' + bg2 + '"/>' +
          '</linearGradient></defs>' +
          '<rect width="96" height="96" rx="48" fill="url(#g)"/>' +
          '<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="44">' + emoji + "</text>" +
        "</svg>"
      )
    );
  }

  var AVATAR_PRESETS = Object.freeze({
    "preset:heart": buildPresetSvg("#FF4D8D", "#7C3AED", "💖"),
    "preset:crown": buildPresetSvg("#F59E0B", "#92400E", "👑"),
    "preset:rose": buildPresetSvg("#F43F5E", "#881337", "🌹"),
    "preset:star": buildPresetSvg("#8B5CF6", "#312E81", "✨"),
    "preset:moon": buildPresetSvg("#38BDF8", "#1E1B4B", "🌙"),
    "preset:butterfly": buildPresetSvg("#EC4899", "#6366F1", "🦋")
  });

  function resolveAvatarUrl(raw) {
    var val = String(raw || "").trim();
    if (!val) return "";
    if (AVATAR_PRESETS[val]) return AVATAR_PRESETS[val];
    return safeHttpUrl(val);
  }

  function detectInAppBrowser() {
    var ua = String((global.navigator && global.navigator.userAgent) || "");
    return /TikTok|BytedanceWebview|Musical_ly|Instagram|FBAN|FBAV|Snapchat|Line\//i.test(ua);
  }

  function readLocalFavorites() {
    try {
      var raw = global.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return {};
      var clean = {};
      Object.keys(parsed).forEach(function (k) {
        if (/^tpl-([1-9]|1[0-9]|2[0-3])$/.test(k) && parsed[k]) clean[k] = true;
      });
      return clean;
    } catch (e) {
      return {};
    }
  }

  function writeLocalFavorites(map) {
    try {
      global.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(map || {}));
    } catch (e) {}
  }

  function safeHttpUrl(raw) {
    var val = String(raw || "").trim();
    if (!val) return "";
    try {
      var parsed = new URL(val);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
    } catch (e) {}
    return "";
  }

  function copyText(text) {
    var value = String(text || "");
    if (!value) return Promise.resolve(false);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(value).then(function () { return true; }).catch(function () { return false; });
    }
    try {
      var ta = document.createElement("textarea");
      ta.value = value;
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

  function generateCandidateId() {
    var num = Math.floor(100000 + Math.random() * 900000);
    return "HL-" + String(num);
  }

  function initCustomerAccounts() {
    if (!global.HeartLinkUsersFirebase) {
      console.warn("[HeartLink Account] Missing HeartLinkUsersFirebase config.");
      return;
    }

    var auth;
    var db;
    try {
      auth = global.HeartLinkUsersFirebase.getAuth();
      db = global.HeartLinkUsersFirebase.getDatabase();
    } catch (err) {
      console.warn("[HeartLink Account] Could not initialize secondary Firebase app:", err);
      return;
    }

    if (global.firebase && global.firebase.auth && global.firebase.auth.Auth) {
      auth.setPersistence(global.firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    }

    var els = {
      modal: document.getElementById("account-modal"),
      modalTitle: document.getElementById("account-modal-title"),
      guestView: document.getElementById("hl-account-guest-view"),
      userView: document.getElementById("hl-account-user-view"),
      inAppTip: document.getElementById("hl-inapp-browser-tip"),
      googleBtn: document.getElementById("hl-google-signin-btn"),
      authTabLogin: document.getElementById("hl-auth-tab-login"),
      authTabSignup: document.getElementById("hl-auth-tab-signup"),
      emailAuthForm: document.getElementById("hl-email-auth-form"),
      authNameWrap: document.getElementById("hl-auth-name-wrap"),
      authNameInput: document.getElementById("hl-auth-name"),
      authEmailInput: document.getElementById("hl-auth-email"),
      authPassInput: document.getElementById("hl-auth-password"),
      authPassToggle: document.getElementById("hl-auth-pass-toggle"),
      forgotPassBtn: document.getElementById("hl-forgot-password-btn"),
      emailSubmitBtn: document.getElementById("hl-email-submit-btn"),
      errorBox: document.getElementById("hl-account-error"),
      successBox: document.getElementById("hl-account-success"),
      avatarLg: document.getElementById("hl-account-avatar-lg"),
      avatarEditBtn: document.getElementById("hl-vip-avatar-edit-btn"),
      name: document.getElementById("hl-account-user-name"),
      email: document.getElementById("hl-account-user-email"),
      vipTierBadge: document.getElementById("hl-vip-tier-badge"),
      vipProgressLabel: document.getElementById("hl-vip-progress-label"),
      vipProgressPct: document.getElementById("hl-vip-progress-pct"),
      vipProgressFill: document.getElementById("hl-vip-progress-fill"),
      statGifts: document.getElementById("hl-stat-gifts"),
      statViews: document.getElementById("hl-stat-views"),
      statFavs: document.getElementById("hl-stat-favs"),
      statOccasions: document.getElementById("hl-stat-occasions"),
      idCode: document.getElementById("hl-account-heartlink-id"),
      copyIdBtn: document.getElementById("hl-account-copy-id"),
      shareIdBtn: document.getElementById("hl-account-share-id"),
      giftsCount: document.getElementById("hl-account-gifts-count"),
      favsCount: document.getElementById("hl-account-favs-count"),
      giftsList: document.getElementById("hl-account-gifts-list"),
      favsList: document.getElementById("hl-account-favs-list"),
      avatarPresetsRow: document.getElementById("hl-avatar-presets-row"),
      avatarFileInput: document.getElementById("hl-avatar-file-input"),
      profileForm: document.getElementById("hl-profile-edit-form"),
      profileNameInput: document.getElementById("hl-profile-name-input"),
      profileWhatsappInput: document.getElementById("hl-profile-whatsapp-input"),
      profileCountrySelect: document.getElementById("hl-profile-country-select"),
      profileSaveBtn: document.getElementById("hl-profile-save-btn"),
      occasionForm: document.getElementById("hl-occasion-form"),
      occTitleInput: document.getElementById("hl-occ-title"),
      occDateInput: document.getElementById("hl-occ-date"),
      occTypeSelect: document.getElementById("hl-occ-type"),
      occAddBtn: document.getElementById("hl-occ-add-btn"),
      occasionsList: document.getElementById("hl-occasions-list"),
      accThemeToggle: document.getElementById("hl-acc-theme-toggle"),
      accThemeIcon: document.getElementById("hl-acc-theme-icon"),
      accThemeLabel: document.getElementById("hl-acc-theme-label"),
      accNotifBtn: document.getElementById("hl-acc-notif-btn"),
      accNotifLabel: document.getElementById("hl-acc-notif-label"),
      accVipSupportBtn: document.getElementById("hl-acc-vip-support-btn"),
      signOutBtn: document.getElementById("hl-account-signout-btn"),
      toast: document.getElementById("hl-account-toast"),
      headerBtn: document.getElementById("hl-header-account-btn"),
      bottomNavBtn: document.getElementById("hl-bottom-account-btn"),
      drawerBtn: document.getElementById("hl-drawer-account-btn")
    };

    var currentUser = null;
    var currentProfile = null;
    var activeUserRef = null;
    var activeUserListener = null;
    var studioIndexRef = null;
    var studioIndexListener = null;
    var studioGiftListeners = {};
    var studioGiftsMap = {};
    var favoritesMap = readLocalFavorites();
    var activeAuthMode = "login";
    var activeAccountTab = "gifts";
    var studioCountdownTimer = null;
    var relativeTimeTimer = null;
    var openLockEditorSlug = "";
    var isSigningIn = false;
    var toastTimer = null;
    var sectionLockState = { locked: false, message: "" };

    if (els.inAppTip && detectInAppBrowser()) {
      els.inAppTip.hidden = false;
    }

    function renderAccountLockView() {
      var modalBody = els.modal ? els.modal.querySelector(".hl-account-modal-body") : null;
      if (!modalBody) return;
      var existing = modalBody.querySelector('[data-hl-lock-card="account"]');
      if (!sectionLockState.locked) {
        if (existing) existing.remove();
        renderProfileModal(currentUser, currentProfile);
        return;
      }
      if (els.modalTitle) els.modalTitle.textContent = "حسابي (مغلق مؤقتاً)";
      if (els.guestView) els.guestView.hidden = true;
      if (els.userView) els.userView.hidden = true;

      var card = document.createElement("div");
      card.className = "hl-section-locked-card hl-section-locked-card--compact";
      card.setAttribute("data-hl-lock-card", "account");
      card.setAttribute("role", "status");
      card.setAttribute("aria-live", "polite");

      var emblem = document.createElement("div");
      emblem.className = "hl-locked-emblem";
      emblem.setAttribute("aria-hidden", "true");
      emblem.textContent = "🔒";

      var badge = document.createElement("span");
      badge.className = "hl-locked-badge";
      badge.textContent = "مغلق مؤقتاً من الإدارة";

      var heading = document.createElement("h3");
      heading.className = "hl-locked-title";
      heading.textContent = "حسابي وتسجيل الدخول غير متاح حالياً";

      var msgEl = document.createElement("p");
      msgEl.className = "hl-locked-msg";
      msgEl.textContent = sectionLockState.message || "قسم الحسابات وتسجيل الدخول مغلق مؤقتاً للتحديث والصيانة، سنعود قريباً أو يمكنك التواصل معنا عبر واتساب";

      var actions = document.createElement("div");
      actions.className = "hl-locked-actions";
      var waNum = String(global.HEARTLINK_WHATSAPP || "201125674359").replace(/\D/g, "") || "201125674359";
      var waLink = document.createElement("a");
      waLink.className = "btn btn-primary hl-locked-wa-btn";
      waLink.href = "https://wa.me/" + waNum;
      waLink.target = "_blank";
      waLink.rel = "noopener noreferrer";
      waLink.textContent = "تواصل معنا عبر واتساب 💬";
      actions.appendChild(waLink);

      card.append(emblem, badge, heading, msgEl, actions);
      if (existing) existing.replaceWith(card);
      else modalBody.appendChild(card);
    }

    function setSectionLock(locked, message) {
      sectionLockState = {
        locked: Boolean(locked),
        message: String(message || "").trim()
      };
      renderAccountLockView();
    }

    if (global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.syncServerTime === "function") {
      global.HeartLinkStudioConfig.syncServerTime(db);
    }

    function emitAuthChange() {
      try {
        global.dispatchEvent(new CustomEvent("heartlink:authchange", {
          detail: { user: currentUser, profile: currentProfile }
        }));
      } catch (e) {}
    }

    function showAccountToast(text, type) {
      if (!text) return;
      if (global.HeartLinkToast && typeof global.HeartLinkToast.show === "function") {
        var resolvedType = type || (/تعذر|فشل|خطأ|غير صالح|محظور|error/i.test(text) ? "error" : (/تم النسخ|نسخ/i.test(text) ? "info" : "success"));
        global.HeartLinkToast.show({ type: resolvedType, message: text });
      }
      if (!els.toast) return;
      els.toast.textContent = text;
      els.toast.classList.add("is-visible");
      if (toastTimer) global.clearTimeout(toastTimer);
      toastTimer = global.setTimeout(function () {
        els.toast.classList.remove("is-visible");
        toastTimer = null;
      }, 1800);
    }

    function switchAccountTab(tabName, shouldScroll) {
      var target = (tabName === "favorites" || tabName === "occasions" || tabName === "settings") ? tabName : "gifts";
      activeAccountTab = target;
      if (!els.modal) return;
      var btns = els.modal.querySelectorAll(".hl-acc-tab-btn[data-acc-tab]");
      Array.prototype.forEach.call(btns, function (btn) {
        var isOn = btn.getAttribute("data-acc-tab") === target;
        btn.classList.toggle("is-active", isOn);
        btn.setAttribute("aria-selected", String(isOn));
      });
      var panels = {
        gifts: document.getElementById("hl-tab-panel-gifts"),
        favorites: document.getElementById("hl-tab-panel-favorites"),
        occasions: document.getElementById("hl-tab-panel-occasions"),
        settings: document.getElementById("hl-tab-panel-settings")
      };
      Object.keys(panels).forEach(function (k) {
        if (!panels[k]) return;
        var active = k === target;
        panels[k].hidden = !active;
        panels[k].classList.toggle("is-active", active);
      });
      if (target === "favorites") {
        renderFavoritesList();
      }
      if (shouldScroll && panels[target]) {
        global.setTimeout(function () {
          try {
            panels[target].scrollIntoView({ behavior: "smooth", block: "nearest" });
          } catch (e) {}
        }, 60);
      }
    }

    function openAccountModal(initialTab) {
      if (!els.modal) return;
      if (initialTab && currentUser) {
        switchAccountTab(initialTab);
      }
      var body = els.modal.querySelector(".hl-account-modal-body");
      if (body) body.scrollTop = 0;
      els.modal.classList.add("is-open");
      els.modal.setAttribute("aria-hidden", "false");
      if (typeof global.heartlinkSyncBodyScrollLock === "function") {
        global.heartlinkSyncBodyScrollLock();
      }
    }

    function closeAccountModal() {
      if (!els.modal) return;
      els.modal.classList.remove("is-open");
      els.modal.setAttribute("aria-hidden", "true");
      if (typeof global.heartlinkSyncBodyScrollLock === "function") {
        global.heartlinkSyncBodyScrollLock();
      }
    }

    function showAuthError(msg) {
      if (els.successBox && msg) {
        els.successBox.textContent = "";
        els.successBox.hidden = true;
      }
      if (!els.errorBox) return;
      if (!msg) {
        els.errorBox.textContent = "";
        els.errorBox.hidden = true;
        return;
      }
      els.errorBox.textContent = msg;
      els.errorBox.hidden = false;
    }

    function showAuthSuccess(msg) {
      if (els.errorBox && msg) {
        els.errorBox.textContent = "";
        els.errorBox.hidden = true;
      }
      if (!els.successBox) return;
      if (!msg) {
        els.successBox.textContent = "";
        els.successBox.hidden = true;
        return;
      }
      els.successBox.textContent = msg;
      els.successBox.hidden = false;
    }

    function setLoadingState(loading) {
      isSigningIn = Boolean(loading);
      if (els.googleBtn) {
        els.googleBtn.disabled = isSigningIn;
        var span = els.googleBtn.querySelector("span");
        if (span) span.textContent = isSigningIn ? "جاري تسجيل الدخول..." : "متابعة سريعة بحساب Google";
      }
      if (els.emailSubmitBtn) {
        els.emailSubmitBtn.disabled = isSigningIn;
        els.emailSubmitBtn.textContent = isSigningIn
          ? "جاري التنفيذ..."
          : (activeAuthMode === "signup" ? "إنشاء الحساب الآن" : "تسجيل الدخول");
      }
      if (els.headerBtn) {
        els.headerBtn.classList.toggle("is-loading", isSigningIn);
      }
    }

    function applyAvatar(imgEl, url) {
      if (!imgEl) return;
      var safe = resolveAvatarUrl(url);
      imgEl.src = safe || DEFAULT_AVATAR_SVG;
      imgEl.onerror = function () {
        imgEl.onerror = null;
        imgEl.src = DEFAULT_AVATAR_SVG;
      };
    }

    function syncTriggerButtons(user, profile) {
      var loggedIn = Boolean(user);
      var photo = (profile && profile.photoURL) || (user && user.photoURL) || "";
      var hlId = (profile && profile.heartlinkId) || "";

      if (els.headerBtn) {
        els.headerBtn.classList.toggle("is-authenticated", loggedIn);
        els.headerBtn.setAttribute("aria-label", loggedIn ? "حسابي" : "تسجيل الدخول");
        var headerLabel = els.headerBtn.querySelector(".hl-account-btn-label");
        if (headerLabel) headerLabel.textContent = loggedIn ? "حسابي" : "تسجيل الدخول";
        applyAvatar(els.headerBtn.querySelector(".hl-account-avatar-sm"), photo);
      }

      if (els.bottomNavBtn) {
        els.bottomNavBtn.classList.toggle("is-authenticated", loggedIn);
        applyAvatar(els.bottomNavBtn.querySelector(".hl-account-avatar-sm"), photo);
      }

      if (els.drawerBtn) {
        els.drawerBtn.classList.toggle("is-authenticated", loggedIn);
        var drawerLabel = els.drawerBtn.querySelector(".hl-account-btn-label");
        if (drawerLabel) {
          drawerLabel.textContent = loggedIn ? (hlId ? "حسابي (" + hlId + ")" : "حسابي") : "تسجيل الدخول بحساب Google";
        }
        applyAvatar(els.drawerBtn.querySelector(".hl-account-avatar-sm"), photo);
      }
    }

    function stopStudioCountdownTimer() {
      if (studioCountdownTimer) {
        global.clearInterval(studioCountdownTimer);
        studioCountdownTimer = null;
      }
      if (relativeTimeTimer) {
        global.clearInterval(relativeTimeTimer);
        relativeTimeTimer = null;
      }
    }

    function formatViewsCountAr(n) {
      var count = Math.max(0, Math.floor(Number(n) || 0));
      if (count === 1) return "مشاهدة واحدة";
      if (count === 2) return "مشاهدتان";
      if (count >= 3 && count <= 10) return count + " مشاهدات";
      return count + " مشاهدة";
    }

    function startRelativeTimeRefresh() {
      if (relativeTimeTimer) global.clearInterval(relativeTimeTimer);
      var studioCfg = global.HeartLinkStudioConfig;
      if (!studioCfg || typeof studioCfg.formatRelativeTimeAr !== "function") return;
      relativeTimeTimer = global.setInterval(function () {
        if (!els.giftsList) return;
        var nodes = els.giftsList.querySelectorAll("[data-hl-last-opened]");
        if (!nodes.length) {
          global.clearInterval(relativeTimeTimer);
          relativeTimeTimer = null;
          return;
        }
        Array.prototype.forEach.call(nodes, function (node) {
          var ts = Number(node.getAttribute("data-hl-last-opened") || 0);
          var views = Number(node.getAttribute("data-hl-views") || 0);
          if (ts) {
            node.textContent = "تم فتح الهدية — آخر فتح منذ " + studioCfg.formatRelativeTimeAr(ts) + " • " + formatViewsCountAr(views);
          }
        });
      }, 30000);
    }

    function startStudioCountdownTimer() {
      stopStudioCountdownTimer();
      var studioCfg = global.HeartLinkStudioConfig;
      if (!studioCfg) return;
      studioCountdownTimer = global.setInterval(function () {
        if (!els.giftsList) return;
        var nodes = els.giftsList.querySelectorAll("[data-studio-expires]");
        if (!nodes.length) {
          stopStudioCountdownTimer();
          return;
        }
        var needsReRender = false;
        Array.prototype.forEach.call(nodes, function (node) {
          var slug = node.getAttribute("data-studio-slug");
          var exp = Number(node.getAttribute("data-studio-expires") || 0);
          var gift = slug ? studioGiftsMap[slug] : null;
          if (gift && studioCfg.isGiftExpired(gift)) {
            studioCfg.purgeExpiredGiftIfNeeded(db, slug, gift);
            delete studioGiftsMap[slug];
            needsReRender = true;
            return;
          }
          if (exp) {
            node.textContent = studioCfg.formatCountdownAr(exp);
          }
        });
        if (needsReRender) {
          renderGiftsList(currentProfile && currentProfile.gifts);
        }
      }, 1000);
    }

    function renderGiftsList(giftsMap) {
      if (!els.giftsList || !els.giftsCount) return;
      els.giftsList.innerHTML = "";
      stopStudioCountdownTimer();

      var studioCfg = global.HeartLinkStudioConfig;
      var entries = [];

      /* 1. Manual Admin-Assigned Gifts (users/$uid/gifts) */
      if (giftsMap && typeof giftsMap === "object") {
        Object.keys(giftsMap).forEach(function (key) {
          var item = giftsMap[key];
          if (item && typeof item === "object") {
            entries.push({
              kind: "manual",
              id: key,
              title: String(item.title || "هدية رقمية من HeartLink").trim(),
              subtitle: "",
              url: safeHttpUrl(item.url),
              password: String(item.password || "").trim(),
              status: String(item.status || "جاري التجهيز").trim(),
              createdAt: Number(item.createdAt || 0)
            });
          }
        });
      }

      /* 2. Linked HeartLink Gift Studio Orders (studio_gifts/$slug via user_studio_gifts/$uid) */
      var hasPendingCountdown = false;
      Object.keys(studioGiftsMap).forEach(function (slug) {
        var g = studioGiftsMap[slug];
        if (!g || typeof g !== "object") return;
        if (studioCfg && studioCfg.isGiftExpired(g)) {
          studioCfg.purgeExpiredGiftIfNeeded(db, slug, g);
          delete studioGiftsMap[slug];
          return;
        }
        var merged = studioCfg ? studioCfg.mergeGiftWithDefaults(g) : null;
        var pkgInfo = studioCfg ? studioCfg.getPackage(g.packageId) : null;
        var giftUrl = safeHttpUrl(g.url || (studioCfg ? studioCfg.buildGiftUrl(slug) : ""));
        if (g.status === "pending_payment" && g.expiresAt) {
          hasPendingCountdown = true;
        }
        var subParts = [g.templateTitle || "HeartLink Gift Studio"];
        if (pkgInfo) subParts.push(pkgInfo.name + " (" + pkgInfo.priceLabel + ")");
        if (g.extras && g.extras.hasExtras && g.extras.summaryAr) subParts.push(g.extras.summaryAr);
        entries.push({
          kind: "studio",
          id: "studio-" + slug,
          slug: slug,
          rawGift: g,
          title: (merged && merged.displayNames) ? merged.displayNames : (g.templateTitle || slug),
          subtitle: subParts.join(" • "),
          url: giftUrl,
          password: String((g.data && g.data.password) || "").trim(),
          studioStatus: String(g.status || "pending_payment"),
          expiresAt: Number(g.expiresAt || 0),
          createdAt: Number(g.createdAt || 0),
          viewsCount: Math.max(0, Number(g.viewsCount || 0)),
          firstOpenedAt: Number(g.firstOpenedAt || 0),
          lastOpenedAt: Number(g.lastOpenedAt || 0),
          userLocked: Boolean(g.userLocked),
          userLockMessage: String(g.userLockMessage || "").trim()
        });
      });

      entries.sort(function (a, b) { return b.createdAt - a.createdAt; });
      els.giftsCount.textContent = String(entries.length);

      if (!entries.length) {
        var empty = document.createElement("div");
        empty.className = "hl-my-gifts-empty";

        var iconWrap = document.createElement("div");
        iconWrap.className = "hl-empty-gift-icon";
        iconWrap.setAttribute("aria-hidden", "true");
        iconWrap.innerHTML =
          '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<polyline points="20 12 20 22 4 22 4 12"/>' +
            '<rect x="2" y="7" width="20" height="5" rx="1.5"/>' +
            '<line x1="12" y1="22" x2="12" y2="7"/>' +
            '<path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/>' +
            '<path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>' +
          "</svg>";

        var heading = document.createElement("strong");
        heading.textContent = "لا توجد هدايا مرتبطة بحسابك حالياً";

        var p = document.createElement("p");
        p.textContent = "صمّم هديتك الآن في استوديو HeartLink أو شارك كود حسابك عند الطلب لتظهر هداياك هنا فوراً.";

        var orderBtn = document.createElement("button");
        orderBtn.type = "button";
        orderBtn.className = "hl-empty-order-btn";
        orderBtn.textContent = "صمّم هديتك الآن";
        orderBtn.addEventListener("click", function () {
          closeAccountModal();
          if (typeof global.heartlinkScrollToSection === "function") {
            global.heartlinkScrollToSection("new-order");
          }
        });

        empty.append(iconWrap, heading, p, orderBtn);
        els.giftsList.appendChild(empty);
        return;
      }

      entries.forEach(function (gift) {
        var card = document.createElement("article");
        card.className = "hl-my-gift-card" + (gift.kind === "studio" ? " is-studio-gift" : "");

        var top = document.createElement("div");
        top.className = "hl-my-gift-top";

        var titleWrap = document.createElement("div");
        titleWrap.className = "hl-my-gift-title-wrap";
        var titleEl = document.createElement("h6");
        titleEl.className = "hl-my-gift-title";
        titleEl.textContent = gift.title;
        titleWrap.appendChild(titleEl);

        if (gift.subtitle) {
          var subEl = document.createElement("span");
          subEl.className = "hl-my-gift-sub";
          subEl.textContent = gift.subtitle;
          titleWrap.appendChild(subEl);
        }

        var badge = document.createElement("span");
        if (gift.kind === "studio") {
          if (gift.studioStatus === "active") {
            if (gift.userLocked) {
              badge.className = "hl-gift-status-badge is-user-locked";
              badge.textContent = "مقفولة بواسطتك";
            } else {
              badge.className = "hl-gift-status-badge is-ready";
              badge.textContent = "مفعّلة ومفتوحة";
            }
          } else if (gift.studioStatus === "manually_locked") {
            badge.className = "hl-gift-status-badge is-locked";
            badge.textContent = "مقفولة من الإدارة";
          } else {
            badge.className = "hl-gift-status-badge is-preparing";
            badge.textContent = "مقفولة لحين الدفع";
          }
        } else {
          var isReady = gift.status.indexOf("جاهزة") !== -1 || gift.status.toLowerCase() === "ready";
          badge.className = "hl-gift-status-badge " + (isReady ? "is-ready" : "is-preparing");
          badge.textContent = isReady ? "جاهزة" : (gift.status || "جاري التجهيز");
        }

        top.append(titleWrap, badge);
        card.appendChild(top);

        /* Show custom domain link pill for Studio Gifts */
        if (gift.kind === "studio" && gift.url) {
          var slugUrlEl = document.createElement("div");
          slugUrlEl.className = "hl-my-gift-slug-url";
          slugUrlEl.dir = "ltr";
          slugUrlEl.textContent = gift.url;
          card.appendChild(slugUrlEl);
        }

        /* Real-Time Open Tracking & Views Bar (ONLY for active Studio Gifts) */
        if (gift.kind === "studio" && gift.studioStatus === "active") {
          var trackBar = document.createElement("div");
          var hasBeenOpened = gift.viewsCount > 0 || Boolean(gift.firstOpenedAt);
          trackBar.className = "hl-gift-tracking-bar " + (hasBeenOpened ? "is-opened" : "is-unopened");

          if (!hasBeenOpened) {
            var waitTxt = document.createElement("span");
            waitTxt.className = "hl-gift-tracking-main";
            waitTxt.textContent = "لم تُفتح بعد ⏳";
            trackBar.appendChild(waitTxt);
          } else {
            var lastTs = gift.lastOpenedAt || gift.firstOpenedAt;
            var relLabel = (studioCfg && typeof studioCfg.formatRelativeTimeAr === "function" && lastTs)
              ? studioCfg.formatRelativeTimeAr(lastTs)
              : "لحظات";
            var mainTxt = document.createElement("span");
            mainTxt.className = "hl-gift-tracking-main";
            if (lastTs) mainTxt.setAttribute("data-hl-last-opened", String(lastTs));
            mainTxt.setAttribute("data-hl-views", String(Math.max(1, gift.viewsCount)));
            mainTxt.textContent = "تم فتح الهدية — آخر فتح منذ " + relLabel + " • " + formatViewsCountAr(Math.max(1, gift.viewsCount));
            trackBar.appendChild(mainTxt);

            if (gift.firstOpenedAt && studioCfg && typeof studioCfg.formatExactDateTimeAr === "function") {
              var firstEl = document.createElement("span");
              firstEl.className = "hl-gift-tracking-first";
              firstEl.textContent = "🕒 وقت أول فتح: " + studioCfg.formatExactDateTimeAr(gift.firstOpenedAt);
              trackBar.appendChild(firstEl);
            }
          }
          card.appendChild(trackBar);
        }

        /* Live 24h Auto-Delete Countdown ONLY for unpaid pending_payment Studio Gifts */
        if (gift.kind === "studio" && gift.studioStatus === "pending_payment" && gift.expiresAt && studioCfg) {
          var countdownRow = document.createElement("div");
          countdownRow.className = "hl-my-gift-countdown";

          var cLabel = document.createElement("span");
          cLabel.textContent = "⏳ متبقي قبل الحذف التلقائي:";

          var cVal = document.createElement("strong");
          cVal.dir = "ltr";
          cVal.setAttribute("data-studio-slug", gift.slug);
          cVal.setAttribute("data-studio-expires", String(gift.expiresAt));
          cVal.textContent = studioCfg.formatCountdownAr(gift.expiresAt);

          countdownRow.append(cLabel, cVal);
          card.appendChild(countdownRow);
        }

        if (gift.password) {
          var isHashedPass = Boolean(
            (studioCfg && typeof studioCfg.isHashedGiftPassword === "function" && studioCfg.isHashedGiftPassword(gift.password)) ||
            /^(p256|h256):[0-9a-f]{8}:[0-9a-f]{64}$/.test(String(gift.password).trim())
          );
          var passRow = document.createElement("div");
          passRow.className = "hl-my-gift-password";

          var passLeft = document.createElement("span");
          if (isHashedPass) {
            passLeft.textContent = "الحماية: محمية بكلمة سر مشفّرة 🔐";
            passRow.appendChild(passLeft);
          } else {
            passLeft.textContent = "كلمة المرور: ";
            var passCode = document.createElement("code");
            passCode.textContent = gift.password;
            passLeft.appendChild(passCode);

            var copyPassBtn = document.createElement("button");
            copyPassBtn.type = "button";
            copyPassBtn.className = "hl-gift-mini-btn";
            copyPassBtn.textContent = "نسخ";
            copyPassBtn.addEventListener("click", function () {
              copyText(gift.password).then(function (ok) {
                if (!ok) return;
                copyPassBtn.textContent = "تم النسخ ✓";
                showAccountToast("تم نسخ كلمة المرور ✓");
                global.setTimeout(function () { copyPassBtn.textContent = "نسخ"; }, 1800);
              });
            });

            passRow.append(passLeft, copyPassBtn);
          }
          card.appendChild(passRow);
        }

        if (gift.url) {
          var actions = document.createElement("div");
          actions.className = "hl-my-gift-actions";

          if (gift.kind === "studio" && gift.studioStatus === "pending_payment" && studioCfg) {
            var waActivate = document.createElement("a");
            waActivate.className = "hl-gift-wa-btn";
            waActivate.href = studioCfg.buildWhatsAppActivationUrl(gift.rawGift);
            waActivate.target = "_blank";
            waActivate.rel = "noopener noreferrer";
            waActivate.textContent = "تفعيل عبر واتساب 💬";
            actions.appendChild(waActivate);
          }

          var openLink = document.createElement("a");
          openLink.className = "hl-gift-link-btn";
          openLink.href = gift.url;
          openLink.target = "_blank";
          openLink.rel = "noopener noreferrer";
          openLink.textContent = (gift.kind === "studio" && gift.studioStatus === "pending_payment") ? "معاينة الرابط ↗" : "فتح الهدية ↗";

          var copyUrlBtn = document.createElement("button");
          copyUrlBtn.type = "button";
          copyUrlBtn.className = "hl-gift-mini-btn";
          copyUrlBtn.textContent = "نسخ الرابط";
          copyUrlBtn.addEventListener("click", function () {
            copyText(gift.url).then(function (ok) {
              if (!ok) return;
              copyUrlBtn.textContent = "تم النسخ ✓";
              showAccountToast("تم نسخ الرابط ✓");
              global.setTimeout(function () { copyUrlBtn.textContent = "نسخ الرابط"; }, 1800);
            });
          });

          actions.append(openLink, copyUrlBtn);
          card.appendChild(actions);
        }

        /* Full Owner Controls (Lock/Unlock via userLocked + Permanent Delete) — STRICTLY for active gifts owned by currentUser */
        if (
          gift.kind === "studio" &&
          gift.studioStatus === "active" &&
          currentUser &&
          gift.rawGift &&
          gift.rawGift.uid === currentUser.uid
        ) {
          var ownerBox = document.createElement("div");
          ownerBox.className = "hl-owner-controls";

          if (gift.userLocked && gift.userLockMessage) {
            var lockMsgPreview = document.createElement("div");
            lockMsgPreview.className = "hl-owner-lock-preview";
            lockMsgPreview.textContent = "💬 رسالة القفل الظاهرة: " + gift.userLockMessage;
            ownerBox.appendChild(lockMsgPreview);
          }

          var ownerBtnRow = document.createElement("div");
          ownerBtnRow.className = "hl-owner-controls-row";

          var lockToggleBtn = document.createElement("button");
          lockToggleBtn.type = "button";
          lockToggleBtn.className = "hl-owner-ctrl-btn " + (gift.userLocked ? "is-unlock" : "is-lock");
          lockToggleBtn.textContent = gift.userLocked ? "فتح الهدية" : "قفل الهدية";

          var lockPanel = document.createElement("div");
          lockPanel.className = "hl-owner-lock-panel";
          lockPanel.hidden = openLockEditorSlug !== gift.slug;

          var lockMsgLabel = document.createElement("label");
          lockMsgLabel.className = "hl-owner-lock-label";
          lockMsgLabel.textContent = "رسالة القفل المخصصة (اختياري):";

          var lockMsgInput = document.createElement("input");
          lockMsgInput.type = "text";
          lockMsgInput.className = "hl-owner-lock-input";
          lockMsgInput.maxLength = 240;
          lockMsgInput.value = gift.userLockMessage || "";
          lockMsgInput.placeholder = "مثلاً: هذه الهدية مقفولة مؤقتاً لحين المناسبة";

          var lockPanelActions = document.createElement("div");
          lockPanelActions.className = "hl-owner-lock-panel-actions";

          var confirmLockBtn = document.createElement("button");
          confirmLockBtn.type = "button";
          confirmLockBtn.className = "hl-owner-ctrl-btn is-lock";
          confirmLockBtn.textContent = gift.userLocked ? "حفظ رسالة القفل ✓" : "تأكيد القفل";
          confirmLockBtn.addEventListener("click", function () {
            var cleanMsg = (studioCfg && typeof studioCfg.sanitizeText === "function")
              ? studioCfg.sanitizeText(lockMsgInput.value || "", 240)
              : String(lockMsgInput.value || "").trim().slice(0, 240);
            confirmLockBtn.disabled = true;
            /* Strictly write child paths userLocked & userLockMessage directly so Firebase child .write rules always succeed */
            Promise.all([
              db.ref("studio_gifts/" + gift.slug + "/userLocked").set(true),
              db.ref("studio_gifts/" + gift.slug + "/userLockMessage").set(cleanMsg)
            ]).then(function () {
              openLockEditorSlug = "";
              showAccountToast("تم قفل هديتك بنجاح");
            }).catch(function () {
              confirmLockBtn.disabled = false;
              showAccountToast("تعذر قفل الهدية حالياً.");
            });
          });

          var cancelLockBtn = document.createElement("button");
          cancelLockBtn.type = "button";
          cancelLockBtn.className = "hl-gift-mini-btn";
          cancelLockBtn.textContent = "إلغاء";
          cancelLockBtn.addEventListener("click", function () {
            openLockEditorSlug = "";
            lockPanel.hidden = true;
          });

          lockPanelActions.append(confirmLockBtn, cancelLockBtn);
          lockPanel.append(lockMsgLabel, lockMsgInput, lockPanelActions);

          lockToggleBtn.addEventListener("click", function () {
            if (gift.userLocked) {
              /* Unlock immediately (ONLY userLocked: false) */
              lockToggleBtn.disabled = true;
              db.ref("studio_gifts/" + gift.slug + "/userLocked").set(false).then(function () {
                openLockEditorSlug = "";
                showAccountToast("تم فتح هديتك بنجاح");
              }).catch(function () {
                lockToggleBtn.disabled = false;
                showAccountToast("تعذر فتح الهدية حالياً.");
              });
            } else {
              /* Open inline message drawer so owner can optionally customize lock message */
              var willShow = lockPanel.hidden;
              openLockEditorSlug = willShow ? gift.slug : "";
              lockPanel.hidden = !willShow;
              if (willShow) lockMsgInput.focus();
            }
          });

          ownerBtnRow.appendChild(lockToggleBtn);

          if (gift.userLocked) {
            var editLockMsgBtn = document.createElement("button");
            editLockMsgBtn.type = "button";
            editLockMsgBtn.className = "hl-gift-mini-btn";
            editLockMsgBtn.textContent = "تعديل الرسالة ✏️";
            editLockMsgBtn.addEventListener("click", function () {
              var willShow = lockPanel.hidden;
              openLockEditorSlug = willShow ? gift.slug : "";
              lockPanel.hidden = !willShow;
              if (willShow) lockMsgInput.focus();
            });
            ownerBtnRow.appendChild(editLockMsgBtn);
          }

          var deleteBtn = document.createElement("button");
          deleteBtn.type = "button";
          deleteBtn.className = "hl-owner-ctrl-btn is-delete";
          deleteBtn.textContent = "حذف الهدية نهائياً 🗑️";
          deleteBtn.addEventListener("click", function () {
            if (!global.confirm("هل أنت متأكد؟ سيتم حذف الهدية والرابط نهائياً ولن يمكن استرجاعها")) return;
            deleteBtn.disabled = true;
            Promise.all([
              db.ref("studio_gifts/" + gift.slug).remove(),
              db.ref("user_studio_gifts/" + currentUser.uid + "/" + gift.slug).remove().catch(function () {})
            ]).then(function () {
              if (openLockEditorSlug === gift.slug) openLockEditorSlug = "";
              delete studioGiftsMap[gift.slug];
              showAccountToast("تم حذف الهدية نهائياً وإتاحة الرابط 🗑️");
              renderGiftsList(currentProfile && currentProfile.gifts);
            }).catch(function () {
              deleteBtn.disabled = false;
              showAccountToast("تعذر حذف الهدية حالياً.");
            });
          });
          ownerBtnRow.appendChild(deleteBtn);

          ownerBox.append(ownerBtnRow, lockPanel);
          card.appendChild(ownerBox);
        }

        els.giftsList.appendChild(card);
      });

      if (hasPendingCountdown) {
        startStudioCountdownTimer();
      }
      startRelativeTimeRefresh();
      updateVipCardStats();
    }

    function getAllCatalogTemplates() {
      var cfg = global.HeartLinkStudioConfig;
      if (cfg) {
        if (typeof cfg.getAllTemplatesWithOverrides === "function") {
          var withOverrides = cfg.getAllTemplatesWithOverrides();
          if (Array.isArray(withOverrides) && withOverrides.length) return withOverrides;
        }
        if (typeof cfg.getActiveTemplates === "function") {
          var activeList = cfg.getActiveTemplates();
          if (Array.isArray(activeList) && activeList.length) return activeList;
        }
        if (Array.isArray(cfg.TEMPLATES) && cfg.TEMPLATES.length) {
          return cfg.TEMPLATES;
        }
        if (typeof cfg.getAllTemplates === "function") {
          var legacyList = cfg.getAllTemplates();
          if (Array.isArray(legacyList) && legacyList.length) return legacyList;
        }
        if (Array.isArray(cfg.LOCAL_TEMPLATES) && cfg.LOCAL_TEMPLATES.length) {
          return cfg.LOCAL_TEMPLATES;
        }
      }
      return [];
    }

    function syncDemoHeartButtons() {
      var btns = document.querySelectorAll(".demo-fav-btn[data-fav-tpl-id]");
      Array.prototype.forEach.call(btns, function (btn) {
        var tid = btn.getAttribute("data-fav-tpl-id");
        var fav = Boolean(tid && favoritesMap[tid]);
        btn.classList.toggle("is-favorited", fav);
        btn.setAttribute("aria-pressed", String(fav));
        btn.setAttribute("aria-label", fav ? "إزالة من المفضلة" : "حفظ في المفضلة");
        btn.title = fav ? "محفوظ في المفضلة" : "إضافة للمفضلة";
      });
    }

    function isFavorite(tplId) {
      return Boolean(tplId && favoritesMap[tplId]);
    }

    function toggleFavorite(tplId, titleLabel) {
      if (!/^tpl-([1-9]|[1-9]\d+)$/.test(String(tplId || ""))) return false;
      var nextVal = !favoritesMap[tplId];
      if (nextVal) favoritesMap[tplId] = true;
      else delete favoritesMap[tplId];

      writeLocalFavorites(favoritesMap);
      syncDemoHeartButtons();
      renderFavoritesList();
      updateVipCardStats();

      var accStatusNow = String((currentProfile && currentProfile.accountStatus) || "active").toLowerCase();
      if (currentUser && db && accStatusNow !== "locked" && accStatusNow !== "banned") {
        var ref = db.ref("users/" + currentUser.uid + "/favorites/" + tplId);
        (nextVal ? ref.set(true) : ref.remove()).catch(function () {});
      }

      try {
        global.dispatchEvent(new CustomEvent("heartlink:favoriteschange", { detail: { favorites: favoritesMap } }));
      } catch (e) {}

      var label = titleLabel ? " (" + titleLabel + ")" : "";
      showAccountToast(nextVal ? "تم الحفظ في المفضلة" + label : "تمت الإزالة من المفضلة");
      return nextVal;
    }

    function computeGiftsAndViewsStats() {
      var manualCount = 0;
      if (currentProfile && currentProfile.gifts && typeof currentProfile.gifts === "object") {
        manualCount = Object.keys(currentProfile.gifts).filter(function (k) {
          return Boolean(currentProfile.gifts[k]);
        }).length;
      }
      var studioSlugs = Object.keys(studioGiftsMap || {});
      var studioViews = 0;
      studioSlugs.forEach(function (slug) {
        var g = studioGiftsMap[slug];
        if (g && typeof g === "object") {
          studioViews += Math.max(0, Number(g.viewsCount || 0));
        }
      });
      var occCount = 0;
      if (currentProfile && currentProfile.occasions && typeof currentProfile.occasions === "object") {
        occCount = Object.keys(currentProfile.occasions).filter(function (k) {
          var o = currentProfile.occasions[k];
          return Boolean(o && typeof o === "object" && o.title && o.date);
        }).length;
      }
      return {
        giftsCount: manualCount + studioSlugs.length,
        viewsCount: studioViews,
        favsCount: Object.keys(favoritesMap || {}).length,
        occasionsCount: occCount
      };
    }

    function updateVipCardStats() {
      var stats = computeGiftsAndViewsStats();
      if (els.statGifts) els.statGifts.textContent = String(stats.giftsCount);
      if (els.statViews) els.statViews.textContent = String(stats.viewsCount);
      if (els.statFavs) els.statFavs.textContent = String(stats.favsCount);
      if (els.statOccasions) els.statOccasions.textContent = String(stats.occasionsCount);
      if (els.giftsCount) els.giftsCount.textContent = String(stats.giftsCount);
      if (els.favsCount) els.favsCount.textContent = String(stats.favsCount);

      var tierLabel = "عضو جديد 🤍";
      var tierClass = "is-starter";
      var pct = 15;
      var progText = "أضف هديتك الأولى للترقية إلى عضو مميز";

      if (stats.giftsCount >= 3) {
        tierLabel = "عميل VIP";
        tierClass = "is-vip";
        pct = 100;
        progText = "أنت عميل VIP مميز — أولوية تنفيذ وعروض حصرية";
      } else if (stats.giftsCount >= 1) {
        var remaining = 3 - stats.giftsCount;
        tierLabel = "عضو مميز";
        tierClass = "is-member";
        pct = stats.giftsCount === 1 ? 50 : 80;
        progText = "متبقي " + (remaining === 1 ? "هدية واحدة" : "هديتان") + " للترقية إلى عميل VIP";
      }

      if (els.vipTierBadge) {
        els.vipTierBadge.textContent = tierLabel;
        els.vipTierBadge.className = "hl-vip-tier-badge " + tierClass;
      }
      if (els.vipProgressLabel) els.vipProgressLabel.textContent = progText;
      if (els.vipProgressPct) els.vipProgressPct.textContent = pct + "%";
      if (els.vipProgressFill) els.vipProgressFill.style.width = pct + "%";
    }

    function renderFavoritesList() {
      if (!els.favsList) return;
      els.favsList.innerHTML = "";
      var favIds = Object.keys(favoritesMap || {}).filter(function (k) { return Boolean(favoritesMap[k]); });
      if (els.favsCount) els.favsCount.textContent = String(favIds.length);
      if (els.statFavs) els.statFavs.textContent = String(favIds.length);

      if (!favIds.length) {
        var empty = document.createElement("div");
        empty.className = "hl-my-gifts-empty";
        var icon = document.createElement("div");
        icon.className = "hl-empty-gift-icon";
        icon.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
        var h = document.createElement("strong");
        h.textContent = "لا توجد قوالب في المفضلة بعد";
        var p = document.createElement("p");
        p.textContent = "اضغط على أيقونة القلب على أي قالب يعجبك من الـ 24 قالب ليُحفظ هنا وتطلب منه في ثانية.";
        var browseBtn = document.createElement("button");
        browseBtn.type = "button";
        browseBtn.className = "hl-empty-order-btn";
        browseBtn.textContent = "استكشف الـ 24 قالب";
        browseBtn.addEventListener("click", function () {
          closeAccountModal();
          if (typeof global.heartlinkScrollToSection === "function") {
            global.heartlinkScrollToSection("demo");
          }
        });
        empty.append(icon, h, p, browseBtn);
        els.favsList.appendChild(empty);
        return;
      }

      var catalog = getAllCatalogTemplates();
      var byId = {};
      catalog.forEach(function (t) {
        if (t && t.id) byId[t.id] = t;
      });
      var minPriceLabel = (global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.getMinPackagePriceLabel === "function")
        ? global.HeartLinkStudioConfig.getMinPackagePriceLabel()
        : "200 ج";

      favIds.forEach(function (tid) {
        var numMatch = String(tid || "").match(/^tpl-([1-9]|1[0-9]|2[0-3])$/);
        var fileNum = numMatch ? numMatch[1] : "1";
        var tpl = byId[tid] || (
          global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.getTemplateById === "function"
            ? global.HeartLinkStudioConfig.getTemplateById(tid)
            : null
        ) || {
          id: tid,
          title: "قالب HeartLink #" + fileNum,
          description: "قالب تفاعلي قابل للتخصيص بالكامل عبر استوديو HeartLink",
          filePath: "/heartlink.eg/templates/" + fileNum + ".html",
          cover: "/heartlink.eg/assets/templates/" + tid + ".jpg",
          vip: false,
          previewPassword: ""
        };

        var card = document.createElement("article");
        card.className = "hl-fav-item-card";

        var thumb = document.createElement("img");
        thumb.className = "hl-fav-thumb";
        thumb.src = tpl.cover || "/heartlink.eg/assets/templates/" + tid + ".jpg";
        thumb.alt = tpl.title || tid;
        thumb.loading = "lazy";
        thumb.decoding = "async";

        var info = document.createElement("div");
        info.className = "hl-fav-info";

        var title = document.createElement("h6");
        title.className = "hl-fav-title";
        title.textContent = tpl.title || tid;

        var meta = document.createElement("span");
        meta.className = "hl-fav-meta";
        meta.textContent = (tpl.vip ? "باقة VIP • " : "قالب تفاعلي • ") + "يبدأ من " + minPriceLabel;

        var actions = document.createElement("div");
        actions.className = "hl-fav-actions";

        var previewUrl = tpl.filePath || ("/heartlink.eg/templates/" + fileNum + ".html");

        var orderBtn = document.createElement("button");
        orderBtn.type = "button";
        orderBtn.className = "hl-fav-order-btn";
        orderBtn.textContent = "اطلب الآن";
        orderBtn.addEventListener("click", function () {
          closeAccountModal();
          if (typeof global.heartlinkSelectTemplateForOrder === "function") {
            global.heartlinkSelectTemplateForOrder({
              id: tpl.id,
              title: tpl.title,
              description: tpl.description,
              cover: tpl.cover,
              url: previewUrl,
              vip: Boolean(tpl.vip),
              password: tpl.previewPassword || ""
            }, true, true);
          } else if (typeof global.heartlinkScrollToSection === "function") {
            global.heartlinkScrollToSection("new-order");
          }
        });

        var previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "hl-gift-mini-btn";
        previewBtn.textContent = "معاينة";
        previewBtn.addEventListener("click", function () {
          if (previewUrl && typeof global.trackDemoPreview === "function") {
            closeAccountModal();
            global.trackDemoPreview(previewUrl, {
              id: tpl.id,
              title: tpl.title,
              url: previewUrl
            });
          }
        });

        var rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "hl-fav-remove-btn";
        rmBtn.setAttribute("aria-label", "إزالة من المفضلة");
        rmBtn.title = "إزالة من المفضلة";
        rmBtn.textContent = "✕";
        rmBtn.addEventListener("click", function () {
          toggleFavorite(tid, tpl.title);
        });

        actions.append(orderBtn, previewBtn, rmBtn);
        info.append(title, meta, actions);
        card.append(thumb, info);
        els.favsList.appendChild(card);
      });
    }

    var OCCASION_ICONS = {
      birthday: "🎂",
      anniversary: "❤️",
      engagement: "💍",
      wedding: "💐",
      special: "✨"
    };

    function computeDaysUntilNextOccurrence(dateStr) {
      var parts = String(dateStr || "").split("-");
      if (parts.length !== 3) return null;
      var yr = parseInt(parts[0], 10);
      var mo = parseInt(parts[1], 10);
      var dy = parseInt(parts[2], 10);
      if (isNaN(yr) || isNaN(mo) || isNaN(dy)) return null;
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var target = new Date(yr, mo - 1, dy);
      if (target.getTime() < today.getTime()) {
        /* Recurring annual date (birthday / anniversary): shift to next occurrence */
        target = new Date(today.getFullYear(), mo - 1, dy);
        if (target.getTime() < today.getTime()) {
          target = new Date(today.getFullYear() + 1, mo - 1, dy);
        }
      }
      return Math.round((target.getTime() - today.getTime()) / 86400000);
    }

    function renderOccasionsList(occasionsObj) {
      if (!els.occasionsList) return;
      els.occasionsList.innerHTML = "";
      var list = [];
      if (occasionsObj && typeof occasionsObj === "object") {
        Object.keys(occasionsObj).forEach(function (id) {
          var item = occasionsObj[id];
          if (!item || typeof item !== "object" || !item.title || !item.date) return;
          var days = computeDaysUntilNextOccurrence(item.date);
          list.push({
            id: id,
            title: String(item.title),
            date: String(item.date),
            type: String(item.type || "special"),
            daysLeft: days === null ? 9999 : days
          });
        });
      }
      list.sort(function (a, b) { return a.daysLeft - b.daysLeft; });

      if (!list.length) {
        if (els.statOccasions) els.statOccasions.textContent = "0";
        var empty = document.createElement("p");
        empty.className = "hl-occ-empty";
        empty.textContent = "سجّل أعياد الميلاد وتواريخ الذكريات المهمة ليظهر لك عدّاد تنازلي هنا";
        els.occasionsList.appendChild(empty);
        return;
      }
      if (els.statOccasions) els.statOccasions.textContent = String(list.length);

      list.forEach(function (occ) {
        var row = document.createElement("div");
        row.className = "hl-occ-item" + (occ.daysLeft <= 14 ? " is-soon" : "");

        var left = document.createElement("div");
        left.className = "hl-occ-left";

        var icon = document.createElement("span");
        icon.className = "hl-occ-icon";
        icon.textContent = OCCASION_ICONS[occ.type] || "✨";

        var txtWrap = document.createElement("div");
        txtWrap.className = "hl-occ-txt";
        var titleEl = document.createElement("strong");
        titleEl.textContent = occ.title;
        var cdEl = document.createElement("span");
        cdEl.className = "hl-occ-countdown";
        if (occ.daysLeft === 0) cdEl.textContent = "اليوم المناسبة! جهّز هديتك فوراً";
        else if (occ.daysLeft === 1) cdEl.textContent = "باقي يوم واحد فقط! ⏳ (" + occ.date + ")";
        else if (occ.daysLeft <= 10) cdEl.textContent = "باقي " + occ.daysLeft + " أيام — جهّز هديتك الآن";
        else cdEl.textContent = "باقي " + occ.daysLeft + " يوم (" + occ.date + ")";

        txtWrap.append(titleEl, cdEl);
        left.append(icon, txtWrap);

        var right = document.createElement("div");
        right.className = "hl-occ-actions";

        var prepBtn = document.createElement("button");
        prepBtn.type = "button";
        prepBtn.className = "hl-occ-prep-btn";
        prepBtn.textContent = "جهّز هديتها";
        prepBtn.addEventListener("click", function () {
          closeAccountModal();
          if (typeof global.heartlinkScrollToSection === "function") {
            global.heartlinkScrollToSection("demo");
          }
        });

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "hl-occ-del-btn";
        delBtn.setAttribute("aria-label", "حذف المناسبة");
        delBtn.title = "حذف";
        delBtn.textContent = "🗑️";
        delBtn.addEventListener("click", function () {
          if (!currentUser) return;
          db.ref("users/" + currentUser.uid + "/occasions/" + occ.id).remove().then(function () {
            showAccountToast("تم حذف المناسبة");
          }).catch(function () {
            showAccountToast("تعذر حذف المناسبة حالياً.");
          });
        });

        right.append(prepBtn, delBtn);
        row.append(left, right);
        els.occasionsList.appendChild(row);
      });
    }

    function syncQuickPrefsUI(profile) {
      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      if (els.accThemeIcon) {
        els.accThemeIcon.innerHTML = isLight
          ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
          : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
      }
      if (els.accThemeLabel) els.accThemeLabel.textContent = isLight ? "المظهر: الوضع الليلي" : "المظهر: الوضع النهاري";

      if (els.accNotifLabel) {
        var perm = (global.Notification && global.Notification.permission) || "default";
        els.accNotifLabel.textContent = perm === "granted" ? "الإشعارات مفعّلة ✓" : "تفعيل الإشعارات";
      }

      if (els.accVipSupportBtn) {
        var waNum = String(global.HEARTLINK_WHATSAPP || "201125674359").replace(/\D/g, "") || "201125674359";
        var hlId = (profile && profile.heartlinkId) || "";
        var uName = (profile && profile.name) || (currentUser && currentUser.displayName) || "";
        var msg = "أهلاً فريق دعم HeartLink VIP 💖\n" +
          (uName ? "الاسم: " + uName + "\n" : "") +
          (hlId ? "كود حسابي: " + hlId + "\n" : "") +
          "محتاج مساعدة في طلبي:";
        els.accVipSupportBtn.href = "https://wa.me/" + waNum + "?text=" + encodeURIComponent(msg);
      }
    }

    function renderSettingsTab(profile, user) {
      var nameVal = (profile && profile.name) || (user && user.displayName) || "";
      var waVal = (profile && profile.whatsapp) || "";
      var countryVal = (profile && profile.country) || "مصر";
      var curPhoto = (profile && profile.photoURL) || (user && user.photoURL) || "";

      if (els.profileNameInput && document.activeElement !== els.profileNameInput) {
        els.profileNameInput.value = nameVal;
      }
      if (els.profileWhatsappInput && document.activeElement !== els.profileWhatsappInput) {
        els.profileWhatsappInput.value = waVal;
      }
      if (els.profileCountrySelect && document.activeElement !== els.profileCountrySelect) {
        els.profileCountrySelect.value = countryVal;
      }
      if (els.avatarPresetsRow) {
        var presetBtns = els.avatarPresetsRow.querySelectorAll("[data-avatar-preset]");
        Array.prototype.forEach.call(presetBtns, function (b) {
          b.classList.toggle("is-selected", b.getAttribute("data-avatar-preset") === curPhoto);
        });
      }
      renderOccasionsList(profile && profile.occasions);
      syncQuickPrefsUI(profile);
    }

    function clearAccountRestrictedCard() {
      var modalBody = els.modal ? els.modal.querySelector(".hl-account-modal-body") : null;
      if (!modalBody) return;
      var existing = modalBody.querySelector('[data-hl-lock-card="user-restricted"]');
      if (existing) existing.remove();
    }

    function renderAccountRestrictedCard(kind, reason) {
      var modalBody = els.modal ? els.modal.querySelector(".hl-account-modal-body") : null;
      if (!modalBody) return;
      var isBanned = kind === "banned";
      if (els.modalTitle) els.modalTitle.textContent = isBanned ? "حساب محظور" : "حساب مقفول مؤقتاً";
      if (els.guestView) els.guestView.hidden = true;
      if (els.userView) els.userView.hidden = true;

      var existing = modalBody.querySelector('[data-hl-lock-card="user-restricted"]');
      var card = document.createElement("div");
      card.className = "hl-section-locked-card hl-section-locked-card--compact";
      card.setAttribute("data-hl-lock-card", "user-restricted");
      card.setAttribute("role", "alert");

      var emblem = document.createElement("div");
      emblem.className = "hl-locked-emblem";
      emblem.textContent = isBanned ? "🚫" : "🔒";

      var badge = document.createElement("span");
      badge.className = "hl-locked-badge";
      badge.textContent = isBanned ? "حظر نهائي من الإدارة" : "قفل مؤقت من الإدارة";

      var heading = document.createElement("h3");
      heading.className = "hl-locked-title";
      heading.textContent = isBanned ? "تم حظر حسابك نهائياً من HeartLink" : "تم قفل حسابك مؤقتاً";

      var msgEl = document.createElement("p");
      msgEl.className = "hl-locked-msg";
      msgEl.textContent = String(reason || "").trim() || (
        isBanned
          ? "عفواً، تم حظر هذا الحساب نهائياً بواسطة إدارة HeartLink ولا يمكن استخدامه."
          : "تم قفل حسابك مؤقتاً من قبل الإدارة لحين المراجعة. يمكنك التواصل معنا عبر واتساب للمساعدة."
      );

      var actions = document.createElement("div");
      actions.className = "hl-locked-actions";
      var waNum = String(global.HEARTLINK_WHATSAPP || "201125674359").replace(/\D/g, "") || "201125674359";
      var waLink = document.createElement("a");
      waLink.className = "btn btn-primary hl-locked-wa-btn";
      waLink.href = "https://wa.me/" + waNum + "?text=" + encodeURIComponent("أهلاً إدارة HeartLink، أريد الاستفسار عن حالة حسابي");
      waLink.target = "_blank";
      waLink.rel = "noopener noreferrer";
      waLink.textContent = "تواصل مع الإدارة 💬";
      actions.appendChild(waLink);

      var outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.className = "hl-gift-mini-btn";
      outBtn.textContent = "تسجيل الخروج";
      outBtn.addEventListener("click", function () { signOutUser(); });
      actions.appendChild(outBtn);

      card.append(emblem, badge, heading, msgEl, actions);
      if (existing) existing.replaceWith(card);
      else modalBody.appendChild(card);
    }

    function renderProfileModal(user, profile) {
      if (sectionLockState.locked) {
        clearAccountRestrictedCard();
        if (els.guestView) els.guestView.hidden = true;
        if (els.userView) els.userView.hidden = true;
        syncTriggerButtons(user, profile);
        return;
      }
      var loggedIn = Boolean(user);
      if (!loggedIn) {
        clearAccountRestrictedCard();
        if (els.modalTitle) els.modalTitle.textContent = "تسجيل الدخول";
        if (els.guestView) els.guestView.hidden = false;
        if (els.userView) els.userView.hidden = true;
        syncTriggerButtons(null, null);
        syncDemoHeartButtons();
        return;
      }

      var accStatus = String((profile && profile.accountStatus) || "active").toLowerCase();
      if (accStatus === "locked" || accStatus === "banned") {
        renderAccountRestrictedCard(accStatus, profile && profile.statusReason);
        syncTriggerButtons(user, profile);
        return;
      }

      clearAccountRestrictedCard();
      if (els.modalTitle) {
        els.modalTitle.textContent = "حسابي";
      }
      if (els.guestView) els.guestView.hidden = true;
      if (els.userView) els.userView.hidden = false;

      var displayName = (profile && profile.name) || user.displayName || "عميل HeartLink";
      var email = (profile && profile.email) || user.email || "";
      var photo = (profile && profile.photoURL) || user.photoURL || "";
      var hlId = (profile && profile.heartlinkId) || "جاري التوليد...";

      applyAvatar(els.avatarLg, photo);
      if (els.name) els.name.textContent = displayName;
      if (els.email) els.email.textContent = email;
      if (els.idCode) els.idCode.textContent = hlId;

      if (profile && profile.favorites && typeof profile.favorites === "object") {
        var merged = {};
        Object.keys(profile.favorites).forEach(function (k) {
          if (/^tpl-([1-9]|1[0-9]|2[0-3])$/.test(k) && profile.favorites[k]) merged[k] = true;
        });
        favoritesMap = merged;
        writeLocalFavorites(favoritesMap);
      }

      renderGiftsList(profile && profile.gifts);
      renderFavoritesList();
      renderSettingsTab(profile, user);
      updateVipCardStats();
      syncDemoHeartButtons();
      syncTriggerButtons(user, profile);
    }

    function claimUniqueHeartLinkId(uid, attempt) {
      var tries = Number(attempt || 0);
      if (tries >= 14) {
        return Promise.reject(new Error("Could not allocate unique HeartLink ID."));
      }
      var candidate = generateCandidateId();
      var codeRef = db.ref("heartlinkIds/" + candidate);
      return codeRef.once("value").then(function (snap) {
        if (snap.exists()) {
          return claimUniqueHeartLinkId(uid, tries + 1);
        }
        return codeRef.set(uid).then(function () {
          return candidate;
        }).catch(function () {
          return claimUniqueHeartLinkId(uid, tries + 1);
        });
      });
    }

    function ensureUserProfile(user, opts) {
      var uid = user.uid;
      var userRef = db.ref("users/" + uid);
      var overrideName = opts && opts.overrideName ? String(opts.overrideName).trim() : "";
      var fallbackName = String(overrideName || user.displayName || (user.email ? user.email.split("@")[0] : "") || "عميل HeartLink").trim().slice(0, 120);
      var cleanEmail = String(user.email || "").trim().slice(0, 200);
      var fallbackPhoto = safeHttpUrl(user.photoURL).slice(0, 1000);
      var nowIso = new Date().toISOString();
      var localFavs = readLocalFavorites();

      return userRef.once("value").then(function (snapshot) {
        var existing = snapshot.val();
        if (existing && typeof existing.heartlinkId === "string" && /^HL-[0-9]{6}$/.test(existing.heartlinkId)) {
          var existingStatus = String(existing.accountStatus || "active").toLowerCase();
          if (existingStatus === "banned" || existingStatus === "locked") {
            return existing;
          }
          /* Repeat login: preserve customized name, photoURL, whatsapp, country & merge any guest favorites */
          var patch = {
            uid: uid,
            email: cleanEmail,
            lastLoginAt: nowIso
          };
          if (!existing.name) patch.name = fallbackName;
          if (!existing.photoURL && fallbackPhoto) patch.photoURL = fallbackPhoto;
          Object.keys(localFavs).forEach(function (tid) {
            if (!existing.favorites || !existing.favorites[tid]) {
              patch["favorites/" + tid] = true;
            }
          });
          return userRef.update(patch).catch(function () {}).then(function () {
            return existing;
          });
        }

        /* First login: allocate unique HL-XXXXXX and persist profile + guest favorites cleanly */
        return claimUniqueHeartLinkId(uid, 0).then(function (uniqueId) {
          var newFields = {
            uid: uid,
            name: fallbackName,
            email: cleanEmail,
            photoURL: fallbackPhoto || "preset:heart",
            heartlinkId: uniqueId,
            createdAt: nowIso,
            lastLoginAt: nowIso
          };
          Object.keys(localFavs).forEach(function (tid) {
            newFields["favorites/" + tid] = true;
          });
          return userRef.update(newFields).then(function () {
            return newFields;
          });
        });
      });
    }

    function detachStudioListeners() {
      stopStudioCountdownTimer();
      if (studioIndexRef && studioIndexListener) {
        try { studioIndexRef.off("value", studioIndexListener); } catch (e) {}
      }
      studioIndexRef = null;
      studioIndexListener = null;

      Object.keys(studioGiftListeners).forEach(function (slug) {
        var entry = studioGiftListeners[slug];
        if (entry && entry.ref && entry.cb) {
          try { entry.ref.off("value", entry.cb); } catch (e) {}
        }
      });
      studioGiftListeners = {};
      studioGiftsMap = {};
    }

    function attachStudioListeners(user) {
      detachStudioListeners();
      var studioCfg = global.HeartLinkStudioConfig;
      studioIndexRef = db.ref("user_studio_gifts/" + user.uid);
      studioIndexListener = function (snap) {
        var slugsObj = snap.val() || {};
        var activeSlugs = Object.keys(slugsObj).filter(function (k) { return Boolean(slugsObj[k]); });

        Object.keys(studioGiftListeners).forEach(function (slug) {
          if (activeSlugs.indexOf(slug) === -1) {
            var entry = studioGiftListeners[slug];
            if (entry && entry.ref && entry.cb) {
              try { entry.ref.off("value", entry.cb); } catch (e) {}
            }
            delete studioGiftListeners[slug];
            delete studioGiftsMap[slug];
          }
        });

        activeSlugs.forEach(function (slug) {
          if (studioGiftListeners[slug]) return;
          var ref = db.ref("studio_gifts/" + slug);
          var cb = function (giftSnap) {
            if (!giftSnap.exists()) {
              delete studioGiftsMap[slug];
              db.ref("user_studio_gifts/" + user.uid + "/" + slug).remove().catch(function () {});
              renderGiftsList(currentProfile && currentProfile.gifts);
              return;
            }
            var giftVal = giftSnap.val() || {};
            giftVal.slug = giftVal.slug || slug;
            if (studioCfg && studioCfg.isGiftExpired(giftVal)) {
              delete studioGiftsMap[slug];
              studioCfg.purgeExpiredGiftIfNeeded(db, slug, giftVal);
              renderGiftsList(currentProfile && currentProfile.gifts);
              return;
            }
            studioGiftsMap[slug] = giftVal;
            renderGiftsList(currentProfile && currentProfile.gifts);
          };
          studioGiftListeners[slug] = { ref: ref, cb: cb };
          ref.on("value", cb, function () {});
        });

        renderGiftsList(currentProfile && currentProfile.gifts);
      };
      studioIndexRef.on("value", studioIndexListener, function () {});
    }

    var activeBanRef = null;
    var activeBanListener = null;
    var profileWasLoaded = false;

    function enforceBanKickout(reason) {
      detachUserListener();
      currentUser = null;
      currentProfile = null;
      var msg = "🚫 تم حظر هذا الحساب نهائياً من منصة HeartLink." + (reason ? " السبب: " + String(reason).trim() : "");
      auth.signOut().catch(function () {}).then(function () {
        renderProfileModal(null, null);
        showAuthError(msg);
        openAccountModal();
        emitAuthChange();
      });
    }

    function detachUserListener() {
      if (activeUserRef && activeUserListener) {
        try { activeUserRef.off("value", activeUserListener); } catch (e) {}
      }
      if (activeBanRef && activeBanListener) {
        try { activeBanRef.off("value", activeBanListener); } catch (e) {}
      }
      activeUserRef = null;
      activeUserListener = null;
      activeBanRef = null;
      activeBanListener = null;
      profileWasLoaded = false;
      detachStudioListeners();
    }

    function attachUserListener(user) {
      detachUserListener();
      activeBanRef = db.ref("bannedUsers/" + user.uid);
      activeBanListener = function (banSnap) {
        if (banSnap.exists()) {
          var bv = banSnap.val() || {};
          enforceBanKickout(bv.reason || "");
        }
      };
      activeBanRef.on("value", activeBanListener, function () {});

      activeUserRef = db.ref("users/" + user.uid);
      activeUserListener = function (snapshot) {
        if (!snapshot.exists()) {
          if (profileWasLoaded) {
            /* Admin permanently deleted this account while user was online -> instant kickout */
            detachUserListener();
            currentUser = null;
            currentProfile = null;
            favoritesMap = {};
            writeLocalFavorites({});
            auth.signOut().catch(function () {}).then(function () {
              renderProfileModal(null, null);
              showAuthError("تم حذف حسابك نهائياً بواسطة إدارة HeartLink.");
              openAccountModal();
              emitAuthChange();
            });
          }
          return;
        }
        profileWasLoaded = true;
        var data = snapshot.val() || {};
        if (String(data.accountStatus || "").toLowerCase() === "banned") {
          enforceBanKickout(data.statusReason || "");
          return;
        }
        currentProfile = data;
        renderProfileModal(user, data);
        emitAuthChange();
      };
      activeUserRef.on("value", activeUserListener, function (err) {
        console.warn("[HeartLink Account] User profile sync warning:", err);
      });
      attachStudioListeners(user);
    }

    function mapFirebaseAuthError(code) {
      var c = String(code || "");
      if (c === "auth/email-already-in-use") return "هذا البريد مسجّل بالفعل — جرّب «تسجيل دخول» أو «نسيت كلمة السر؟».";
      if (c === "auth/invalid-email") return "صيغة البريد الإلكتروني غير صحيحة.";
      if (c === "auth/weak-password") return "كلمة السر ضعيفة — استخدم 6 أحرف أو أرقام على الأقل.";
      if (c === "auth/user-not-found" || c === "auth/wrong-password" || c === "auth/invalid-credential" || c === "auth/invalid-login-credentials") {
        return "البريد الإلكتروني أو كلمة السر غير صحيحة. تأكد وحاول تاني أو استخدم «نسيت كلمة السر؟».";
      }
      if (c === "auth/too-many-requests") return "محاولات كثيرة متتالية — استنى دقيقتين وحاول تاني.";
      if (c === "auth/network-request-failed") return "مشكلة في الاتصال بالإنترنت — تأكد من الشبكة وحاول تاني.";
      return "تعذر إتمام العملية حالياً. حاول مرة تانية بعد لحظات.";
    }

    function setAuthMode(mode) {
      activeAuthMode = mode === "signup" ? "signup" : "login";
      showAuthError("");
      showAuthSuccess("");
      var isSignup = activeAuthMode === "signup";
      if (els.authTabLogin) {
        els.authTabLogin.classList.toggle("is-active", !isSignup);
        els.authTabLogin.setAttribute("aria-selected", String(!isSignup));
      }
      if (els.authTabSignup) {
        els.authTabSignup.classList.toggle("is-active", isSignup);
        els.authTabSignup.setAttribute("aria-selected", String(isSignup));
      }
      if (els.authNameWrap) els.authNameWrap.hidden = !isSignup;
      if (els.forgotPassBtn) els.forgotPassBtn.hidden = isSignup;
      if (els.authPassInput) {
        els.authPassInput.setAttribute("autocomplete", isSignup ? "new-password" : "current-password");
      }
      if (els.emailSubmitBtn && !isSigningIn) {
        els.emailSubmitBtn.textContent = isSignup ? "إنشاء الحساب الآن" : "تسجيل الدخول";
      }
    }

    function signInWithGoogle() {
      if (sectionLockState.locked) {
        openAccountModal();
        return Promise.resolve(null);
      }
      if (isSigningIn) return Promise.resolve(null);
      showAuthError("");
      showAuthSuccess("");
      setLoadingState(true);

      var provider = new global.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      return auth.signInWithPopup(provider).then(function (result) {
        setLoadingState(false);
        return result && result.user ? result.user : null;
      }).catch(function (error) {
        setLoadingState(false);
        var code = error && error.code ? String(error.code) : "";
        if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
          if (detectInAppBrowser()) {
            showAuthError("متصفح تيك توك/إنستجرام يمنع نافذة Google — اضغط على الـ 3 نقط بالأعلى واختر «فتح في المتصفح» (Chrome أو Safari).");
            openAccountModal();
            return null;
          }
          return auth.signInWithRedirect(provider).catch(function () {
            showAuthError("المتصفح منع نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة وحاول تاني.");
            openAccountModal();
            return null;
          });
        }
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
          return null;
        }
        showAuthError("تعذر تسجيل الدخول بحساب Google حالياً. حاول مرة تانية بعد لحظات.");
        openAccountModal();
        return null;
      });
    }

    function handleEmailAuthSubmit(evt) {
      if (evt) evt.preventDefault();
      if (sectionLockState.locked || isSigningIn) return;
      showAuthError("");
      showAuthSuccess("");

      var email = String((els.authEmailInput && els.authEmailInput.value) || "").trim();
      var pass = String((els.authPassInput && els.authPassInput.value) || "");
      var nameVal = String((els.authNameInput && els.authNameInput.value) || "").trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showAuthError("يرجى إدخال بريد إلكتروني صحيح.");
        if (els.authEmailInput) els.authEmailInput.focus();
        return;
      }
      if (pass.length < 6) {
        showAuthError("كلمة السر يجب أن تكون 6 أحرف أو أرقام على الأقل.");
        if (els.authPassInput) els.authPassInput.focus();
        return;
      }
      if (activeAuthMode === "signup" && !nameVal) {
        showAuthError("يرجى كتابة اسمك لإنشاء الحساب.");
        if (els.authNameInput) els.authNameInput.focus();
        return;
      }

      setLoadingState(true);
      if (activeAuthMode === "signup") {
        auth.createUserWithEmailAndPassword(email, pass).then(function (cred) {
          var u = cred && cred.user;
          if (!u) return null;
          return u.updateProfile({ displayName: nameVal }).catch(function () {}).then(function () {
            return ensureUserProfile(u, { overrideName: nameVal });
          });
        }).then(function () {
          setLoadingState(false);
          if (els.authPassInput) els.authPassInput.value = "";
          showAccountToast("تم إنشاء حسابك بنجاح");
        }).catch(function (err) {
          setLoadingState(false);
          showAuthError(mapFirebaseAuthError(err && err.code));
        });
      } else {
        auth.signInWithEmailAndPassword(email, pass).then(function () {
          setLoadingState(false);
          if (els.authPassInput) els.authPassInput.value = "";
          showAccountToast("أهلاً بعودتك");
        }).catch(function (err) {
          setLoadingState(false);
          showAuthError(mapFirebaseAuthError(err && err.code));
        });
      }
    }

    function handleForgotPassword() {
      if (isSigningIn) return;
      showAuthError("");
      showAuthSuccess("");
      var email = String((els.authEmailInput && els.authEmailInput.value) || "").trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showAuthError("اكتب بريدك الإلكتروني في الخانة بالأعلى أولاً ثم اضغط «نسيت كلمة السر؟».");
        if (els.authEmailInput) els.authEmailInput.focus();
        return;
      }
      setLoadingState(true);
      auth.sendPasswordResetEmail(email).then(function () {
        setLoadingState(false);
        showAuthSuccess("تم إرسال رابط إعادة تعيين كلمة السر إلى بريدك الإلكتروني ✉️ (راجع البريد العشوائي Spam أيضاً).");
      }).catch(function (err) {
        setLoadingState(false);
        showAuthError(mapFirebaseAuthError(err && err.code));
      });
    }

    function uploadAvatarToCloudinary(file) {
      if (!currentUser || !file) return;
      if (!/^image\//i.test(file.type || "")) {
        showAccountToast("يرجى اختيار ملف صورة صالح.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        showAccountToast("حجم الصورة كبير جداً (الحد الأقصى 8 ميجا).");
        return;
      }
      var cloudName = (global.HeartLinkStudioConfig && global.HeartLinkStudioConfig.CLOUDINARY_CLOUD_NAME) || "vtc84ghj";
      var preset = (global.HeartLinkStudioConfig && global.HeartLinkStudioConfig.CLOUDINARY_UPLOAD_PRESET) || "heartlink_unsigned";
      var fd = new FormData();
      fd.append("file", file);
      fd.append("upload_preset", preset);
      fd.append("folder", "heartlink_avatars");

      showAccountToast("جاري رفع صورتك الشخصية...");
      fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/image/upload", {
        method: "POST",
        body: fd
      }).then(function (r) {
        if (!r.ok) throw new Error("Upload failed");
        return r.json();
      }).then(function (data) {
        var rawUrl = String((data && data.secure_url) || "");
        if (!/^https:\/\//.test(rawUrl)) throw new Error("Invalid URL");
        var optUrl = rawUrl.replace(/(\/upload\/)/i, "$1f_auto,q_auto,c_fill,g_face,w_256,h_256/");
        return db.ref("users/" + currentUser.uid + "/photoURL").set(optUrl);
      }).then(function () {
        showAccountToast("تم تحديث صورتك الشخصية بنجاح");
      }).catch(function () {
        showAccountToast("تعذر رفع الصورة حالياً — جرّب مرة تانية أو اختر أفاتار.");
      });
    }

    function signOutUser() {
      detachUserListener();
      currentUser = null;
      currentProfile = null;
      return auth.signOut().then(function () {
        renderProfileModal(null, null);
        closeAccountModal();
      }).catch(function () {});
    }

    function getSavedOrderCustomerMeta() {
      if (!currentUser) return { loggedIn: false };
      return {
        loggedIn: true,
        heartlinkId: (currentProfile && currentProfile.heartlinkId) || "",
        name: (currentProfile && currentProfile.name) || currentUser.displayName || "",
        whatsapp: (currentProfile && currentProfile.whatsapp) || "",
        country: (currentProfile && currentProfile.country) || ""
      };
    }

    auth.getRedirectResult().catch(function () {});

    auth.onAuthStateChanged(function (user) {
      currentUser = user || null;

      if (!user) {
        detachUserListener();
        currentProfile = null;
        favoritesMap = readLocalFavorites();
        renderProfileModal(null, null);
        emitAuthChange();
        return;
      }

      showAuthError("");
      showAuthSuccess("");

      /* Check bannedUsers/{uid} FIRST before creating or loading profile! */
      db.ref("bannedUsers/" + user.uid).once("value").then(function (banSnap) {
        if (!currentUser || currentUser.uid !== user.uid) return;
        if (banSnap.exists()) {
          var banVal = banSnap.val() || {};
          enforceBanKickout(banVal.reason || "");
          return;
        }

        renderProfileModal(user, currentProfile || {
          name: user.displayName,
          email: user.email,
          photoURL: user.photoURL
        });
        emitAuthChange();

        ensureUserProfile(user).then(function (profile) {
          if (!currentUser || currentUser.uid !== user.uid) return;
          if (profile && String(profile.accountStatus || "").toLowerCase() === "banned") {
            enforceBanKickout(profile.statusReason || "");
            return;
          }
          currentProfile = profile;
          renderProfileModal(user, profile);
          emitAuthChange();
          attachUserListener(user);
        }).catch(function (err) {
          console.warn("[HeartLink Account] Profile setup failed:", err);
          attachUserListener(user);
        });
      }).catch(function () {
        if (!currentUser || currentUser.uid !== user.uid) return;
        attachUserListener(user);
      });
    });

    /* Wire Auth Controls */
    if (els.googleBtn) {
      els.googleBtn.addEventListener("click", function () { signInWithGoogle(); });
    }
    if (els.authTabLogin) {
      els.authTabLogin.addEventListener("click", function () { setAuthMode("login"); });
    }
    if (els.authTabSignup) {
      els.authTabSignup.addEventListener("click", function () { setAuthMode("signup"); });
    }
    if (els.emailAuthForm) {
      els.emailAuthForm.addEventListener("submit", handleEmailAuthSubmit);
    }
    if (els.forgotPassBtn) {
      els.forgotPassBtn.addEventListener("click", handleForgotPassword);
    }
    if (els.authPassToggle && els.authPassInput) {
      els.authPassToggle.addEventListener("click", function () {
        var isPass = els.authPassInput.type === "password";
        els.authPassInput.type = isPass ? "text" : "password";
        els.authPassToggle.textContent = isPass ? "🙈" : "👁️";
      });
    }

    /* Wire Dashboard Tabs & VIP Card Actions */
    if (els.modal) {
      var tabBtns = els.modal.querySelectorAll(".hl-acc-tab-btn[data-acc-tab]");
      Array.prototype.forEach.call(tabBtns, function (btn) {
        btn.addEventListener("click", function () {
          var t = btn.getAttribute("data-acc-tab");
          var scrollIn = btn.classList.contains("hl-soft-list-row") || btn.classList.contains("hl-sheet-gear-btn");
          switchAccountTab(t, scrollIn);
        });
      });
    }

    if (els.avatarEditBtn) {
      els.avatarEditBtn.addEventListener("click", function () {
        switchAccountTab("settings", true);
      });
    }

    if (els.copyIdBtn) {
      els.copyIdBtn.addEventListener("click", function () {
        var code = (currentProfile && currentProfile.heartlinkId) || (els.idCode ? els.idCode.textContent.trim() : "");
        if (!/^HL-[0-9]{6}$/.test(code)) return;
        copyText(code).then(function (ok) {
          if (!ok) return;
          els.copyIdBtn.classList.add("is-copied");
          showAccountToast("تم نسخ كود حسابك ✓");
          global.setTimeout(function () {
            els.copyIdBtn.classList.remove("is-copied");
          }, 1800);
        });
      });
    }

    if (els.shareIdBtn) {
      els.shareIdBtn.addEventListener("click", function () {
        var code = (currentProfile && currentProfile.heartlinkId) || (els.idCode ? els.idCode.textContent.trim() : "");
        if (!/^HL-[0-9]{6}$/.test(code)) return;
        var shareMsg = "كود حسابي في HeartLink: " + code + " 💖\nhttps://heartlinkeg.com";
        if (navigator.share && typeof navigator.share === "function") {
          navigator.share({ title: "HeartLink ID", text: shareMsg, url: "https://heartlinkeg.com" }).catch(function () {});
        } else {
          copyText(shareMsg).then(function (ok) {
            if (ok) showAccountToast("تم نسخ كود حسابك للمشاركة ✓");
          });
        }
      });
    }

    /* Wire Settings: Avatar Presets, Cloudinary Upload, Profile Save, Occasions, Quick Controls */
    if (els.avatarPresetsRow) {
      els.avatarPresetsRow.addEventListener("click", function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest("[data-avatar-preset]") : null;
        if (!btn || !currentUser) return;
        var preset = btn.getAttribute("data-avatar-preset");
        if (!AVATAR_PRESETS[preset]) return;
        db.ref("users/" + currentUser.uid + "/photoURL").set(preset).then(function () {
          showAccountToast("تم تغيير الأفاتار بنجاح");
        }).catch(function () {
          showAccountToast("تعذر حفظ الأفاتار حالياً.");
        });
      });
    }

    if (els.avatarFileInput) {
      els.avatarFileInput.addEventListener("change", function () {
        var file = els.avatarFileInput.files && els.avatarFileInput.files[0];
        if (file) uploadAvatarToCloudinary(file);
        els.avatarFileInput.value = "";
      });
    }

    if (els.profileForm) {
      els.profileForm.addEventListener("submit", function (evt) {
        evt.preventDefault();
        if (!currentUser) return;
        var cleanName = String((els.profileNameInput && els.profileNameInput.value) || "").trim().slice(0, 120);
        var cleanWa = String((els.profileWhatsappInput && els.profileWhatsappInput.value) || "").trim().slice(0, 30);
        var cleanCountry = String((els.profileCountrySelect && els.profileCountrySelect.value) || "مصر").trim().slice(0, 60);
        if (!cleanName) {
          showAccountToast("يرجى إدخال اسمك أولاً.");
          return;
        }
        if (els.profileSaveBtn) els.profileSaveBtn.disabled = true;
        db.ref("users/" + currentUser.uid).update({
          name: cleanName,
          whatsapp: cleanWa,
          country: cleanCountry
        }).then(function () {
          if (els.profileSaveBtn) els.profileSaveBtn.disabled = false;
          showAccountToast("تم حفظ بياناتك بنجاح ✓");
        }).catch(function () {
          if (els.profileSaveBtn) els.profileSaveBtn.disabled = false;
          showAccountToast("تعذر حفظ البيانات حالياً.");
        });
      });
    }

    if (els.occasionForm) {
      els.occasionForm.addEventListener("submit", function (evt) {
        evt.preventDefault();
        if (!currentUser) return;
        var title = String((els.occTitleInput && els.occTitleInput.value) || "").trim().slice(0, 80);
        var dateStr = String((els.occDateInput && els.occDateInput.value) || "").trim();
        var typeVal = String((els.occTypeSelect && els.occTypeSelect.value) || "special");
        if (!title || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr)) {
          showAccountToast("يرجى كتابة اسم المناسبة واختيار التاريخ.");
          return;
        }
        var occId = "occ-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
        if (els.occAddBtn) els.occAddBtn.disabled = true;
        db.ref("users/" + currentUser.uid + "/occasions/" + occId).set({
          title: title,
          date: dateStr,
          type: typeVal,
          createdAt: Date.now()
        }).then(function () {
          if (els.occAddBtn) els.occAddBtn.disabled = false;
          if (els.occTitleInput) els.occTitleInput.value = "";
          if (els.occDateInput) els.occDateInput.value = "";
          showAccountToast("تمت إضافة المناسبة للمفكرة");
        }).catch(function () {
          if (els.occAddBtn) els.occAddBtn.disabled = false;
          showAccountToast("تعذر حفظ المناسبة حالياً.");
        });
      });
    }

    if (els.accThemeToggle) {
      els.accThemeToggle.addEventListener("click", function () {
        var mainToggle = document.getElementById("theme-toggle-btn");
        if (mainToggle) {
          mainToggle.click();
        } else {
          var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
          document.documentElement.setAttribute("data-theme", next);
        }
        global.setTimeout(function () { syncQuickPrefsUI(currentProfile); }, 60);
      });
    }

    if (els.accNotifBtn) {
      els.accNotifBtn.addEventListener("click", function () {
        if (global.Notification && global.Notification.permission === "granted") {
          showAccountToast("إشعارات العروض مفعّلة بالفعل 🔔✓");
          return;
        }
        if (Array.isArray(global.OneSignalDeferred)) {
          global.OneSignalDeferred.push(function (OneSignal) {
            if (OneSignal && OneSignal.Slidedown && typeof OneSignal.Slidedown.promptPush === "function") {
              OneSignal.Slidedown.promptPush({ force: true });
            } else if (OneSignal && OneSignal.Notifications && typeof OneSignal.Notifications.requestPermission === "function") {
              OneSignal.Notifications.requestPermission();
            }
          });
          showAccountToast("جاري طلب إذن الإشعارات 🔔");
        } else if (global.Notification && typeof global.Notification.requestPermission === "function") {
          global.Notification.requestPermission().then(function () { syncQuickPrefsUI(currentProfile); });
        } else {
          showAccountToast("المتصفح لا يدعم الإشعارات حالياً.");
        }
      });
    }

    if (els.signOutBtn) {
      els.signOutBtn.addEventListener("click", function () {
        signOutUser();
      });
    }

    function handleAccountTrigger() {
      if (sectionLockState.locked) {
        renderAccountLockView();
        openAccountModal();
        return;
      }
      openAccountModal();
    }

    /* Keep favorite hearts synced when templates re-render or live config arrives */
    global.addEventListener("heartlink:templatesupdated", function () {
      syncDemoHeartButtons();
      renderFavoritesList();
    });
    syncDemoHeartButtons();

    if (global.heartlinkAccountSectionLock) {
      setSectionLock(global.heartlinkAccountSectionLock.locked, global.heartlinkAccountSectionLock.message);
    }

    function refreshAccountData() {
      if (!currentUser || !db) return Promise.resolve(false);
      if (els.giftsList && global.HeartLinkSkeleton && typeof global.HeartLinkSkeleton.ordersList === "function") {
        global.HeartLinkSkeleton.ordersList(els.giftsList, 2);
      }
      return db.ref("users/" + currentUser.uid).once("value").then(function (snap) {
        if (snap && snap.val()) {
          currentProfile = snap.val();
          renderProfileModal(currentUser, currentProfile);
        }
        return true;
      }).catch(function () { return false; });
    }

    global.HeartLinkAccount = Object.freeze({
      handleAccountTrigger: handleAccountTrigger,
      setSectionLock: setSectionLock,
      signInWithGoogle: signInWithGoogle,
      signOut: signOutUser,
      openModal: openAccountModal,
      closeModal: closeAccountModal,
      switchTab: switchAccountTab,
      refreshData: refreshAccountData,
      isFavorite: isFavorite,
      toggleFavorite: toggleFavorite,
      getSavedOrderCustomerMeta: getSavedOrderCustomerMeta,
      getCurrentUser: function () { return currentUser; },
      getCurrentProfile: function () { return currentProfile; }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCustomerAccounts);
  } else {
    initCustomerAccounts();
  }
})(window, document);
