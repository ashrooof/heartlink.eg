/* ==========================================================================
   HeartLink Pro Visual Click-to-Edit & Dynamic Template Engine (Canva-Level)
   Runs inside ALL 22 local templates (/heartlink.eg/templates/1.html .. /heartlink.eg/templates/22.html)
   - Pure Demo Mode (no query): Original template untouched 100%.
   - Studio Mode (?studioPreview=1):
     * Auto-discovers EVERY section, card group, heading, text, message,
       button, image, video, audio & counter inside the template.
     * Smart Contextual Floating Toolbar (Desktop) & Bottom Action Sheet (Mobile):
       - Text/Heading/Button: Safe contenteditable + Color + Font Size + Align + Delete
       - Image/Video: Direct Cloudinary Replace (with In-Place Progress Bar overlay),
         Add New in Template Style (+ Package Over-Limit), Delete
       - Card/Section: Duplicate Exact Style, Move Up/Down (Reorder), Delete
     * Strict Edit-Mode Protection: blocks links, buttons, forms & popups while
       editing; Clean Preview Mode unlocks 100% native template behavior!
   - Final Active Gift (?studioGift=1): Deterministic replay of saved domState
     (clones, orderMoves, textEdits, styleEdits, imageEdits, videoEdits,
     deletedIds, audio, customDate, vipColors, extraPhotos/Videos, QR) with
     strict XSS & CSS sanitization.
   ========================================================================== */
(function (global, document) {
  "use strict";

  var params;
  try {
    params = new URLSearchParams(global.location.search || "");
  } catch (e) {
    params = { get: function () { return ""; } };
  }

  var isStudioPreview = params.get("studioPreview") === "1";
  var isStudioGift = params.get("studioGift") === "1";

  /* Pure Preview / Demo Mode: leave the template 100% native & untouched */
  if (!isStudioPreview && !isStudioGift) {
    return;
  }

  var unlockedOnce = false;
  var discoveredOnce = false;
  var editModeEnabled = isStudioPreview;
  var selectedElementId = "";
  var activeEditingEl = null;
  var activeEditingId = "";
  var counterOverrideTimer = null;
  var currentState = null;

  /* Registries populated deterministically from initial template DOM */
  var baseRegistry = {};          /* id -> { el, kind, originalText, originalSrc, originalInlineColor, originalInlineFontSize, originalInlineTextAlign, sectionId, groupId, itemId } */
  var dynamicRegistry = {};       /* clone sub-ids & clone roots -> DOM element */
  var initialContainerOrders = []; /* [{ parent, children }] for deterministic reorder replay */
  var baseSchema = null;
  var originalTitle = document.title;

  /* Guard window.open in Edit Mode so inline template scripts cannot navigate away */
  if (isStudioPreview && typeof global.open === "function") {
    var nativeOpen = global.open.bind(global);
    global.open = function () {
      if (editModeEnabled) return null;
      return nativeOpen.apply(global, arguments);
    };
  }

  function sanitizeText(raw, maxLen) {
    var s = String(raw == null ? "" : raw);
    s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    s = s.replace(/<\s*(script|iframe|object|embed|svg|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
    s = s.replace(/<\s*\/?\s*(script|iframe|object|embed|link|meta|base|form)[^>]*>/gi, "");
    s = s.replace(/\bon[a-z]+\s*=/gi, "");
    s = s.replace(/(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, "");
    return s.slice(0, typeof maxLen === "number" ? maxLen : 2500);
  }

  function safeHex(raw) {
    var s = String(raw || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : "";
  }

  function safeFontSize(raw) {
    var n = Number(raw);
    if (!isFinite(n)) return 0;
    n = Math.round(n);
    if (n < 10 || n > 96) return 0;
    return n;
  }

  function safeTextAlign(raw) {
    var s = String(raw || "").trim().toLowerCase();
    return (s === "right" || s === "center" || s === "left") ? s : "";
  }

  function rgbToHex(rgb) {
    var m = String(rgb || "").match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!m) return "#ffffff";
    var toHex = function (v) {
      var h = Math.max(0, Math.min(255, parseInt(v, 10) || 0)).toString(16);
      return h.length === 1 ? "0" + h : h;
    };
    return "#" + toHex(m[1]) + toHex(m[2]) + toHex(m[3]);
  }

  function isTrustedMediaHost(hostname) {
    var host = String(hostname || "").toLowerCase().trim();
    if (!host) return false;
    if (
      host === "localhost" || host === "0.0.0.0" || host === "::1" ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host) ||
      /\.local$/.test(host)
    ) {
      return false;
    }
    return (
      host === "res.cloudinary.com" ||
      host === "heartlinkeg.com" ||
      /\.heartlinkeg\.com$/.test(host) ||
      host === "top4top.io" ||
      /\.top4top\.io$/.test(host) ||
      host === "files.catbox.moe" ||
      host === "i.imgur.com" ||
      host === "images.unsplash.com" ||
      host === "i.ibb.co" ||
      host === "cdn.pixabay.com" ||
      /\.googleusercontent\.com$/.test(host) ||
      host === "postimg.cc" ||
      /\.postimg\.cc$/.test(host)
    );
  }

  function safeUrl(raw) {
    var val = String(raw || "").trim();
    if (!val || val.length > 2048 || /^(data:|blob:|javascript:|vbscript:|file:)/i.test(val)) return "";
    if (val.charAt(0) === "/" && val.charAt(1) !== "/" && !/(\.\.|\\|\s)/.test(val)) return val;
    try {
      var u = new URL(val);
      if (u.protocol !== "https:" || u.username || u.password) return "";
      if (!isTrustedMediaHost(u.hostname)) return "";
      return u.href;
    } catch (e) {
      return "";
    }
  }

  function postToParent(type, payload) {
    try {
      if (global.parent && global.parent !== global) {
        global.parent.postMessage({ type: type, payload: payload }, global.location.origin);
      }
    } catch (e) {}
  }

  function isMobileViewport() {
    return global.innerWidth <= 768;
  }

  function injectBridgeStyles() {
    if (document.getElementById("hl-bridge-style")) return;
    var style = document.createElement("style");
    style.id = "hl-bridge-style";
    style.textContent =
      /* User-deleted elements & Starter package automatic section hiding */
      '.hl-dom-deleted { display: none !important; }\n' +
      '.hl-bridge-trim-photo { display: none !important; }\n' +
      '.hl-bridge-starter-hide { display: none !important; }\n' +

      'html[data-hl-pkg="starter"] [id*="counter" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] [class*="counter" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .count:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .count-grid:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .count-box:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .timer-grid:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .timer-box:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .countdown-title:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .mini-count-wrap:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .mini-count:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .dates:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] .video-container:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] #timer, ' +
      'html[data-hl-pkg="starter"] #cdDays, ' +
      'html[data-hl-pkg="starter"] .age-counter-grid, ' +
      'html[data-hl-pkg="starter"] [id*="promise" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] [class*="promise" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] [class*="reason" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] video:not(#hl-bridge-modules video), ' +
      'html[data-hl-pkg="starter"] [id*="qr" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="starter"] [class*="qr" i]:not(#hl-bridge-modules *) { display: none !important; }\n' +

      'html[data-hl-pkg="featured"] [id*="promise" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="featured"] [class*="promise" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-pkg="featured"] [class*="reason" i]:not(#hl-bridge-modules *) { display: none !important; }\n' +

      'html[data-hl-hide-counter="1"] [id*="counter" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-hide-counter="1"] [class*="counter" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-hide-counter="1"] .count-grid:not(#hl-bridge-modules *), ' +
      'html[data-hl-hide-counter="1"] .timer-grid:not(#hl-bridge-modules *), ' +
      'html[data-hl-hide-counter="1"] #timer { display: none !important; }\n' +

      'html[data-hl-hide-promises="1"] [id*="promise" i]:not(#hl-bridge-modules *), ' +
      'html[data-hl-hide-promises="1"] [class*="promise" i]:not(#hl-bridge-modules *) { display: none !important; }\n' +

      /* Give top breathing room for Floating Top Bar when in Full-Screen Studio */
      'html[data-hl-studio="1"] body { padding-top: 68px !important; }\n' +
      'html[data-hl-edit-mode="1"] body { padding-bottom: 120px !important; }\n' +
      '@media (max-width: 768px) { html[data-hl-studio="1"] body { padding-top: 102px !important; } }\n' +

      /* Pro Canva Highlight Outlines (Edit Mode ONLY — 100% invisible in Clean Preview!) */
      'html[data-hl-edit-mode="1"] [data-hl-id] { cursor: pointer !important; transition: outline 120ms ease, box-shadow 120ms ease; }\n' +
      'html[data-hl-edit-mode="1"] [data-hl-id]:hover { outline: 2px dashed rgba(232, 93, 136, 0.85) !important; outline-offset: 3px; }\n' +
      'html[data-hl-edit-mode="1"] [data-hl-id].hl-selected-node { outline: 2.5px solid #e85d88 !important; outline-offset: 4px; box-shadow: 0 0 0 5px rgba(232, 93, 136, 0.24) !important; }\n' +
      'html[data-hl-edit-mode="1"] [contenteditable="true"] { outline: 2.5px solid #34d399 !important; outline-offset: 4px; background: rgba(16, 185, 129, 0.14) !important; border-radius: 6px; cursor: text !important; caret-color: #34d399; }\n' +

      /* Smart Contextual Floating Toolbar (Desktop) */
      '#hl-canvas-toolbar { position: fixed; z-index: 2147483000; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; max-width: min(94vw, 600px); padding: 7px 10px; border-radius: 16px; background: rgba(15, 9, 26, 0.96); border: 1.5px solid rgba(232, 93, 136, 0.68); box-shadow: 0 18px 44px rgba(0, 0, 0, 0.62), 0 0 0 1px rgba(255, 255, 255, 0.08) inset; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); direction: rtl; font-family: "Tajawal", "Cairo", system-ui, sans-serif; color: #fff; }\n' +
      '#hl-canvas-toolbar[hidden] { display: none !important; }\n' +
      '.hl-tb-tag { display: inline-flex; align-items: center; padding: 4px 8px; border-radius: 999px; background: rgba(232, 93, 136, 0.22); border: 1px solid rgba(232, 93, 136, 0.45); color: #ffb3cc; font-size: 11px; font-weight: 900; white-space: nowrap; }\n' +
      '.hl-tb-sep { width: 1px; height: 22px; background: rgba(255, 255, 255, 0.16); flex-shrink: 0; }\n' +
      '.hl-tb-group { display: inline-flex; align-items: center; gap: 4px; padding: 2px; border-radius: 10px; background: rgba(255, 255, 255, 0.07); }\n' +
      '#hl-canvas-toolbar button { border: 0; border-radius: 9px; min-height: 32px; padding: 5px 10px; background: rgba(255, 255, 255, 0.1); color: #fff; font-family: inherit; font-size: 12px; font-weight: 800; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: 5px; transition: background-color 140ms ease, transform 120ms ease; }\n' +
      '#hl-canvas-toolbar button:hover:not(:disabled) { background: rgba(232, 93, 136, 0.42); }\n' +
      '#hl-canvas-toolbar button:disabled { opacity: 0.35; cursor: not-allowed; }\n' +
      '#hl-canvas-toolbar button.is-primary { background: linear-gradient(135deg, #e85d88, #c63f72); box-shadow: 0 4px 14px rgba(232, 93, 136, 0.36); }\n' +
      '#hl-canvas-toolbar button.is-add { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.42); }\n' +
      '#hl-canvas-toolbar button.is-add:hover { background: #10b981; color: #fff; }\n' +
      '#hl-canvas-toolbar button.is-active { background: #e85d88; color: #fff; }\n' +
      '#hl-canvas-toolbar button.is-danger { background: rgba(244, 63, 94, 0.24); color: #fda4af; }\n' +
      '#hl-canvas-toolbar button.is-danger:hover { background: #e11d48; color: #fff; }\n' +
      '#hl-canvas-toolbar button.is-close { padding: 5px 8px; background: transparent; color: rgba(255, 255, 255, 0.7); }\n' +
      '.hl-tb-size-val { font-size: 11px; font-weight: 800; color: rgba(255, 255, 255, 0.86); min-width: 34px; text-align: center; direction: ltr; }\n' +
      '.hl-tb-color-wrap { position: relative; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; border: 2px solid rgba(255, 255, 255, 0.65); cursor: pointer; flex-shrink: 0; }\n' +
      '.hl-tb-color-wrap input[type="color"] { position: absolute; inset: -6px; width: 42px; height: 42px; border: 0; padding: 0; cursor: pointer; background: transparent; }\n' +
      '.hl-tb-swatches { display: inline-flex; align-items: center; gap: 4px; }\n' +
      '.hl-tb-swatch { width: 20px !important; height: 20px !important; min-height: 20px !important; padding: 0 !important; border-radius: 50% !important; border: 1.5px solid rgba(255, 255, 255, 0.45) !important; }\n' +

      /* Mobile Bottom Action Sheet (<= 768px — never covered by keyboard!) */
      '@media (max-width: 768px) {\n' +
      '  #hl-canvas-toolbar { position: fixed !important; top: auto !important; left: 8px !important; right: 8px !important; bottom: max(10px, env(safe-area-inset-bottom)) !important; max-width: none !important; width: auto !important; border-radius: 20px !important; padding: 10px 10px !important; gap: 6px !important; justify-content: center; max-height: 44dvh; overflow-y: auto; box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.72), 0 0 0 1.5px rgba(232, 93, 136, 0.62) !important; }\n' +
      '  #hl-canvas-toolbar button { min-height: 36px; padding: 6px 10px; font-size: 12.5px; }\n' +
      '  .hl-tb-sep { display: none; }\n' +
      '  html[data-hl-edit-mode="1"] .hl-bm-audio-pill { bottom: 96px; }\n' +
      '}\n' +

      /* In-Place Media Upload Progress Bar Overlay (Right over the Image/Video!) */
      '#hl-media-progress-overlay { position: fixed; z-index: 2147482900; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 12px 14px; border-radius: 16px; background: rgba(12, 7, 22, 0.86); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1.5px solid rgba(232, 93, 136, 0.75); box-shadow: 0 14px 36px rgba(0, 0, 0, 0.56); color: #fff; font-family: "Tajawal", "Cairo", sans-serif; direction: rtl; pointer-events: none; }\n' +
      '#hl-media-progress-overlay[hidden] { display: none !important; }\n' +
      '.hl-mp-stage { font-size: 12px; font-weight: 800; color: #ffb3cc; text-align: center; }\n' +
      '.hl-mp-pct { font-size: 18px; font-weight: 900; color: #fff; direction: ltr; }\n' +
      '.hl-mp-track { width: min(190px, 86%); height: 8px; border-radius: 999px; background: rgba(255, 255, 255, 0.18); overflow: hidden; }\n' +
      '.hl-mp-fill { height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg, #e85d88 0%, #a855f7 100%); transition: width 140ms ease; }\n' +

      /* Studio Dynamic Extra Modules (Extra Videos / Extra Photos / QR / Audio Pill) */
      '#hl-bridge-modules { position: relative; z-index: 50; width: min(680px, calc(100% - 28px)); margin: 28px auto 96px; display: flex; flex-direction: column; gap: 18px; direction: rtl; font-family: "Tajawal", "Cairo", system-ui, sans-serif; color: #fff; }\n' +
      '.hl-bm-card { padding: 20px 18px; border-radius: 22px; background: rgba(18, 10, 30, 0.78); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border: 1px solid rgba(255, 255, 255, 0.16); box-shadow: 0 18px 44px rgba(0, 0, 0, 0.36); text-align: center; }\n' +
      '.hl-bm-title { margin: 0 0 12px; font-size: 1.04rem; font-weight: 900; color: #fff; }\n' +
      '.hl-bm-sub { margin: 0 0 10px; font-size: 0.82rem; color: rgba(255, 255, 255, 0.76); }\n' +
      '.hl-bm-photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }\n' +
      '.hl-bm-photo { position: relative; margin: 0; border-radius: 15px; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.18); background: rgba(0, 0, 0, 0.28); cursor: pointer; }\n' +
      '.hl-bm-photo img { width: 100%; height: 155px; object-fit: cover; display: block; }\n' +
      '.hl-bm-photo figcaption { padding: 7px 8px; font-size: 0.76rem; color: rgba(255, 255, 255, 0.88); }\n' +
      '.hl-bm-del-chip { position: absolute; top: 8px; left: 8px; z-index: 5; border: 0; border-radius: 999px; padding: 4px 9px; background: rgba(225, 29, 72, 0.92); color: #fff; font-family: inherit; font-size: 11px; font-weight: 800; cursor: pointer; }\n' +
      '.hl-bm-videos { display: flex; flex-direction: column; gap: 12px; }\n' +
      '.hl-bm-video-item { position: relative; }\n' +
      '.hl-bm-video-item video { width: 100%; max-height: 360px; border-radius: 15px; background: #000; display: block; }\n' +
      '.hl-bm-qr-img { width: 184px; height: 184px; padding: 10px; border-radius: 18px; background: #fff; display: block; margin: 0 auto 10px; }\n' +
      '.hl-bm-qr-url { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.76rem; color: #ffb3cc; direction: ltr; word-break: break-all; }\n' +
      '.hl-bm-audio-pill { position: fixed; bottom: 16px; left: 16px; z-index: 9999; display: flex; align-items: center; gap: 10px; padding: 8px 14px 8px 10px; border-radius: 999px; background: rgba(18, 10, 30, 0.92); backdrop-filter: blur(14px); border: 1px solid rgba(255, 179, 204, 0.35); box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45); color: #fff; font-family: "Tajawal", sans-serif; direction: rtl; }\n' +
      '.hl-bm-audio-btn { width: 34px; height: 34px; border-radius: 50%; border: 0; background: var(--hl-vip-accent, #e85d88); color: #fff; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }\n' +
      '.hl-bm-audio-pill span { font-size: 0.78rem; font-weight: 800; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n' +
      '.hl-bm-lightbox { position: fixed; inset: 0; z-index: 100000; background: rgba(5, 2, 12, 0.92); display: flex; align-items: center; justify-content: center; padding: 20px; }\n' +
      '.hl-bm-lightbox img { max-width: 94vw; max-height: 84dvh; border-radius: 16px; object-fit: contain; }\n';
    document.head.appendChild(style);
    if (isStudioPreview) {
      document.documentElement.setAttribute("data-hl-studio", "1");
    }
  }

  /* Reveal ALL content pages/sections cleanly across ALL 22 templates */
  function unlockTemplateGatesOnce() {
    if (unlockedOnce) return;
    unlockedOnce = true;

    try {
      var gate1 = document.getElementById("passwordGate");
      if (gate1) gate1.style.display = "none";

      var login2 = document.getElementById("login-screen");
      var main2 = document.getElementById("main-content");
      if (login2 && main2) {
        login2.style.display = "none";
        main2.style.display = "block";
        main2.style.opacity = "1";
        document.body.classList.add("lovelyy-unlocked");
        document.body.classList.remove("locked");
        var lyGate = document.getElementById("lyGate");
        if (lyGate) lyGate.style.display = "none";
        if (typeof global.initLovelyyPage === "function") {
          try { global.initLovelyyPage(); } catch (e) {}
        }
      }

      var entry3 = document.getElementById("entry-screen");
      var p2_3 = document.getElementById("page-2");
      if (entry3 && p2_3) { entry3.style.display = "none"; p2_3.style.display = "block"; p2_3.style.opacity = "1"; }

      var gift4 = document.getElementById("gift-screen");
      var app4 = document.getElementById("app");
      if (gift4 && app4) {
        gift4.style.display = "none";
        app4.style.display = "block";
        app4.style.opacity = "1";
      }

      var intro5 = document.getElementById("intro");
      var final5 = document.getElementById("finalSection");
      if (intro5 && final5) { intro5.style.display = "none"; final5.style.display = "block"; final5.style.opacity = "1"; }

      var bs = document.getElementById("blackScreen");
      if (bs) bs.style.display = "none";
      var p1 = document.getElementById("p1");
      var p3 = document.getElementById("p3");
      var p4 = document.getElementById("p4");
      if (p1 && (p3 || p4)) {
        p1.style.display = "none";
        if (p3) { p3.style.display = "block"; p3.style.opacity = "1"; }
        if (p4) { p4.style.display = "block"; p4.style.opacity = "1"; }
      }

      var intro7 = document.getElementById("introScreen");
      var main7 = document.getElementById("mainScreen");
      if (intro7 && main7) { intro7.style.display = "none"; main7.style.display = "block"; main7.style.opacity = "1"; }

      var page1 = document.getElementById("page1");
      var page2 = document.getElementById("page2");
      if (page1 && page2) {
        page1.style.display = "none";
        page2.style.display = "block";
        page2.style.opacity = "1";
        page2.classList.add("active", "show");
      }

      var pg1 = document.getElementById("page-1");
      var pg2 = document.getElementById("page-2");
      if (pg1 && pg2) {
        pg1.style.display = "none";
        pg2.style.display = "block";
        pg2.style.opacity = "1";
        pg2.classList.add("active", "show");
      }

      var st1 = document.getElementById("step1");
      var st2 = document.getElementById("step2");
      if (st1 && st2) {
        st1.style.display = "none";
        st2.style.display = "block";
        st2.style.opacity = "1";
        var st3 = document.getElementById("step3");
        if (st3) { st3.style.display = "block"; st3.style.opacity = "1"; }
      }

      var start17 = document.getElementById("startOverlay");
      if (start17) {
        start17.style.display = "none";
        ["heroReveal", "musicReveal", "sectionReveal"].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) { el.style.opacity = "1"; el.classList.add("show", "visible", "revealed"); }
        });
      }

      var intro21 = document.getElementById("introStage");
      var book21 = document.getElementById("bookStage");
      if (intro21 && book21) {
        intro21.style.display = "none";
        book21.style.display = "flex";
        book21.style.opacity = "1";
        book21.classList.add("active", "show");
      }

      var scene22 = document.getElementById("scene");
      var form22 = document.getElementById("secretForm");
      if (scene22 && form22) {
        scene22.classList.add("unlocked", "open", "opened");
        form22.style.display = "none";
        var counter22 = document.getElementById("counterPage");
        if (counter22) counter22.style.display = "block";
      }

      document.documentElement.style.overflowY = "auto";
      document.body.style.overflowY = "auto";
    } catch (e) {}
  }

  /* Helpers for Auto-Discovery */
  function isInsideHiddenGate(el) {
    var cur = el;
    while (cur && cur !== document.body) {
      var id = cur.id || "";
      if (/^(passwordGate|login-screen|entry-screen|gift-screen|intro|introScreen|startOverlay|blackScreen|step1|page1|page-1|p1|lyGate|secretForm|hl-bridge-modules|hl-canvas-toolbar|hl-media-progress-overlay|hl-bm-audio-pill|hl-bm-preview-badge)$/.test(id)) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function isLiveCounterDigit(el) {
    var id = (el.id || "").toLowerCase();
    var cls = String(el.className || "").toLowerCase();
    if (/^(yy|mm|dd|hh|mi|ss|y|m|d|days|hours|minutes|seconds|cddays|cdhours|cdminutes|cdseconds|cur|dur|curtime|durtime)$/.test(id)) return true;
    if (/mini-val|count-num|timer-val|age-num/.test(cls)) return true;
    var txt = (el.textContent || "").trim();
    if (/^\d{1,4}$/.test(txt) && el.closest(".count-grid, .counter-grid, .timer-grid, .age-counter-grid, #counter, #timer, .mini-count")) return true;
    return false;
  }

  function hasDirectEditableText(el) {
    if (!el || el.children.length > 3) return false;
    var tag = el.tagName;
    if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|PATH|CANVAS|IFRAME|INPUT|TEXTAREA|SELECT|OPTION|IMG|VIDEO|AUDIO|SOURCE|BR|HR)$/.test(tag)) return false;
    for (var i = 0; i < el.children.length; i++) {
      var ch = el.children[i];
      if (!/^(BR|SPAN|B|STRONG|I|EM|SMALL|MARK)$/.test(ch.tagName)) return false;
      if (ch.hasAttribute && ch.hasAttribute("data-hl-id")) return false;
    }
    var txt = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt || txt.length < 2 || txt.length > 2500) return false;
    if (/^[\d\s:\/.\-]+$/.test(txt) && isLiveCounterDigit(el)) return false;
    return true;
  }

  function inferSectionLabel(el, idx) {
    var heading = el.querySelector("h1, h2, h3, h4, .title, .section-title");
    if (heading) {
      var t = (heading.textContent || "").replace(/\s+/g, " ").trim();
      if (t && t.length <= 60) return t;
    }
    var idCls = ((el.id || "") + " " + String(el.className || "")).toLowerCase();
    if (/counter|timer|age|date/.test(idCls)) return "قسم العدّاد والتواريخ ⏳";
    if (/gallery|photo|album|scatter|strip|polaroid/.test(idCls)) return "قسم الصور والذكريات 📸";
    if (/promise|reason/.test(idCls)) return "قسم الوعود والذكريات 💖";
    if (/letter|envelope|message|note|chat|scroll/.test(idCls)) return "قسم الرسالة والظرف 💌";
    if (/video/.test(idCls)) return "قسم الفيديو 🎬";
    if (/audio|music|disc|player/.test(idCls)) return "قسم الموسيقى 🎵";
    if (/timeline|journey/.test(idCls)) return "قسم رحلتنا وتايم لاين ✨";
    return "قسم #" + (idx + 1);
  }

  function classifyTextKind(el) {
    var tag = el.tagName;
    var txt = (el.textContent || "").trim();
    if (/^H[1-4]$/.test(tag)) return "heading";
    if (tag === "BUTTON" || tag === "A") return "button";
    if (txt.length > 75 || /letter|message|note|msg|scroll/i.test(String(el.className || "") + " " + (el.id || ""))) return "message";
    return "text";
  }

  function captureBaseStyleMeta(el) {
    return {
      originalInlineColor: el.style.color || "",
      originalInlineFontSize: el.style.fontSize || "",
      originalInlineTextAlign: el.style.textAlign || ""
    };
  }

  function recordParentOrder(parent) {
    if (!parent || parent === document.documentElement) return;
    for (var i = 0; i < initialContainerOrders.length; i++) {
      if (initialContainerOrders[i].parent === parent) return;
    }
    initialContainerOrders.push({
      parent: parent,
      children: Array.prototype.slice.call(parent.children)
    });
  }

  function discoverTemplateSchema() {
    if (discoveredOnce && baseSchema) return baseSchema;
    discoveredOnce = true;

    baseRegistry = {};
    initialContainerOrders = [];
    var sections = [];
    var groups = [];
    var texts = [];
    var images = [];
    var videos = [];
    var audios = [];

    /* 1. Discover Major Sections */
    var secCandidates = document.querySelectorAll("section, article, main > div, #main-content > div, #app > section, #page-2 > div, #page2 > div, #finalSection > div, .card, .section, .counter-card, .gallery, .timeline-wrap");
    var secIdx = 0;
    Array.prototype.forEach.call(secCandidates, function (el) {
      if (isInsideHiddenGate(el) || el.hasAttribute("data-hl-sec-id")) return;
      if (el.offsetWidth === 0 && el.offsetHeight === 0 && !el.classList.contains("page")) return;
      var txtLen = (el.textContent || "").trim().length;
      var hasMedia = Boolean(el.querySelector("img, video, audio"));
      if (txtLen < 3 && !hasMedia) return;
      if (el.parentElement && el.parentElement.closest("[data-hl-sec-id]") && !el.matches("section, .page")) return;

      var secId = "hl-s" + (secIdx++);
      el.setAttribute("data-hl-sec-id", secId);
      el.setAttribute("data-hl-id", secId);
      el.setAttribute("data-hl-kind", "section");
      recordParentOrder(el.parentElement);
      var label = inferSectionLabel(el, secIdx - 1);
      baseRegistry[secId] = Object.assign({ el: el, kind: "section", label: label }, captureBaseStyleMeta(el));
      sections.push({ id: secId, label: label });
    });

    /* 2. Discover Repeating Card / Gallery / Note Groups (for exact-style Cloning & Reordering!) */
    var allContainers = document.querySelectorAll("div, ul, section, main");
    var groupIdx = 0;
    Array.prototype.forEach.call(allContainers, function (parent) {
      if (isInsideHiddenGate(parent)) return;
      if (parent.children.length < 2 || parent.children.length > 40) return;
      if (parent.closest(".count-grid, .counter-grid, .timer-grid, .age-counter-grid, #timer, #counter")) return;

      var first = parent.children[0];
      if (!first || /^(SCRIPT|STYLE|OPTION|BR|HR)$/.test(first.tagName)) return;
      var firstSig = first.tagName + "::" + String(first.className || "").trim().split(/\s+/).slice(0, 2).join(".");
      var matchingChildren = [];
      for (var c = 0; c < parent.children.length; c++) {
        var ch = parent.children[c];
        var sig = ch.tagName + "::" + String(ch.className || "").trim().split(/\s+/).slice(0, 2).join(".");
        if (sig === firstSig) matchingChildren.push(ch);
      }

      if (matchingChildren.length >= 2 && matchingChildren.length >= parent.children.length - 1) {
        var hasImg = Boolean(first.querySelector("img") || first.tagName === "IMG");
        var hasVid = Boolean(first.querySelector("video") || first.tagName === "VIDEO");
        var hasTxt = (first.textContent || "").trim().length >= 3;
        if (!hasImg && !hasVid && !hasTxt) return;
        if (first.closest("[data-hl-group-item]")) return;

        var groupId = "hl-g" + (groupIdx++);
        parent.setAttribute("data-hl-group-id", groupId);
        recordParentOrder(parent);
        var itemKind = hasVid ? "video" : (hasImg ? "photo" : "card");
        var secParent = parent.closest("[data-hl-sec-id]");
        var secId = secParent ? secParent.getAttribute("data-hl-sec-id") : "";

        var itemIds = [];
        matchingChildren.forEach(function (itemEl, itemIdx) {
          var itemId = groupId + "-item" + itemIdx;
          itemEl.setAttribute("data-hl-group-item", groupId);
          itemEl.setAttribute("data-hl-item-id", itemId);
          if (!itemEl.hasAttribute("data-hl-id")) itemEl.setAttribute("data-hl-id", itemId);
          if (!itemEl.hasAttribute("data-hl-kind")) itemEl.setAttribute("data-hl-kind", "card");
          baseRegistry[itemId] = Object.assign(
            { el: itemEl, kind: "card", groupId: groupId, sectionId: secId },
            captureBaseStyleMeta(itemEl)
          );
          itemIds.push(itemId);
        });

        var grpLabel = itemKind === "photo"
          ? "معرض الصور (" + matchingChildren.length + ")"
          : (itemKind === "video" ? "قائمة الفيديوهات (" + matchingChildren.length + ")" : "مجموعة كروت / ذكريات (" + matchingChildren.length + ")");

        baseRegistry[groupId] = { el: parent, kind: "group", itemKind: itemKind, templateItemId: itemIds[itemIds.length - 1] };
        groups.push({
          id: groupId,
          label: grpLabel,
          itemKind: itemKind,
          sectionId: secId,
          templateItemId: itemIds[itemIds.length - 1],
          count: matchingChildren.length
        });
      }
    });

    /* 3. Discover All Images */
    var imgEls = document.querySelectorAll("img");
    var imgIdx = 0;
    Array.prototype.forEach.call(imgEls, function (img) {
      if (isInsideHiddenGate(img)) return;
      var src = img.getAttribute("src") || "";
      if (!src || /seal\.webp|favicon/i.test(src)) return;
      var id = "hl-img" + (imgIdx++);
      img.setAttribute("data-hl-id", id);
      img.setAttribute("data-hl-kind", "image");
      recordParentOrder(img.parentElement);
      var secEl = img.closest("[data-hl-sec-id]");
      var grpEl = img.closest("[data-hl-group-item]");
      var itemId = grpEl ? grpEl.getAttribute("data-hl-item-id") : "";
      var groupId = grpEl ? grpEl.getAttribute("data-hl-group-item") : "";
      baseRegistry[id] = Object.assign({
        el: img,
        kind: "image",
        originalSrc: src,
        sectionId: secEl ? secEl.getAttribute("data-hl-sec-id") : "",
        groupId: groupId,
        itemId: itemId
      }, captureBaseStyleMeta(img));
      images.push({
        id: id,
        src: src,
        alt: img.getAttribute("alt") || ("صورة #" + imgIdx),
        sectionId: secEl ? secEl.getAttribute("data-hl-sec-id") : "",
        groupId: groupId,
        itemId: itemId
      });
    });

    /* 4. Discover All Videos */
    var vidEls = document.querySelectorAll("video");
    var vidIdx = 0;
    Array.prototype.forEach.call(vidEls, function (vid) {
      if (isInsideHiddenGate(vid)) return;
      var sourceEl = vid.querySelector("source");
      var src = vid.getAttribute("src") || (sourceEl ? sourceEl.getAttribute("src") : "") || "";
      var id = "hl-vid" + (vidIdx++);
      vid.setAttribute("data-hl-id", id);
      vid.setAttribute("data-hl-kind", "video");
      recordParentOrder(vid.parentElement);
      baseRegistry[id] = Object.assign({ el: vid, sourceEl: sourceEl, kind: "video", originalSrc: src }, captureBaseStyleMeta(vid));
      videos.push({ id: id, src: src, label: "فيديو القالب #" + vidIdx });
    });

    /* 5. Discover All Audios */
    var audEls = document.querySelectorAll("audio");
    var audIdx = 0;
    Array.prototype.forEach.call(audEls, function (aud) {
      if (aud.id === "hl-bm-audio-el") return;
      var sourceEl = aud.querySelector("source");
      var src = aud.getAttribute("src") || (sourceEl ? sourceEl.getAttribute("src") : "") || "";
      var id = "hl-aud" + (audIdx++);
      baseRegistry[id] = { el: aud, sourceEl: sourceEl, kind: "audio", originalSrc: src };
      audios.push({ id: id, src: src, label: "الموسيقى / الأغنية #" + audIdx });
    });

    /* 6. Discover All Editable Texts, Headings, Messages & Buttons */
    var txtCandidates = document.querySelectorAll("h1, h2, h3, h4, h5, p, blockquote, figcaption, button, a, li, .msg, .message, .letter-text, .quote, .caption, .note, .subtitle, .tagline, .hero-sub, .promise, .date-box, .j-title, .j-desc, .chat-msg");
    var txtIdx = 0;
    var seenEls = [];
    Array.prototype.forEach.call(txtCandidates, function (el) {
      if (isInsideHiddenGate(el)) return;
      if (seenEls.indexOf(el) !== -1) return;
      if (!hasDirectEditableText(el)) return;
      if (el.parentElement && el.parentElement.hasAttribute("data-hl-kind")) {
        var pk = el.parentElement.getAttribute("data-hl-kind");
        if (pk !== "section" && pk !== "card") return;
      }

      seenEls.push(el);
      var id = "hl-t" + (txtIdx++);
      var kind = classifyTextKind(el);
      var rawText = (el.textContent || "").replace(/\s+/g, " ").trim();
      var secEl = el.closest("[data-hl-sec-id]");
      var grpEl = el.closest("[data-hl-group-item]");

      el.setAttribute("data-hl-id", id);
      el.setAttribute("data-hl-kind", kind);
      baseRegistry[id] = Object.assign({
        el: el,
        kind: kind,
        originalText: rawText,
        sectionId: secEl ? secEl.getAttribute("data-hl-sec-id") : "",
        groupId: grpEl ? grpEl.getAttribute("data-hl-group-item") : "",
        itemId: grpEl ? grpEl.getAttribute("data-hl-item-id") : ""
      }, captureBaseStyleMeta(el));
      texts.push({
        id: id,
        kind: kind,
        tag: el.tagName.toLowerCase(),
        text: rawText,
        sectionId: secEl ? secEl.getAttribute("data-hl-sec-id") : "",
        groupId: grpEl ? grpEl.getAttribute("data-hl-group-item") : "",
        itemId: grpEl ? grpEl.getAttribute("data-hl-item-id") : ""
      });
    });

    /* 7. Detect whether template has a native counter */
    var hasNativeCounter = Boolean(document.querySelector(".count-grid, .counter-grid, .timer-grid, .age-counter-grid, .new-counter-grid, #counter, #timer, #lyCounterCard, #cdDays"));

    baseSchema = {
      title: originalTitle,
      hasNativeCounter: hasNativeCounter,
      sections: sections,
      groups: groups,
      texts: texts,
      images: images,
      videos: videos,
      audios: audios
    };
    return baseSchema;
  }

  /* Helper: Find DOM element by base ID or cloned ID */
  function getNodeById(id) {
    if (!id) return null;
    if (dynamicRegistry[id]) return dynamicRegistry[id];
    if (baseRegistry[id]) return baseRegistry[id].el;
    return document.querySelector('[data-hl-id="' + String(id).replace(/"/g, "") + '"]');
  }

  function isReorderIgnoredNode(node) {
    if (!node || node.nodeType !== 1) return true;
    if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT)$/.test(node.tagName)) return true;
    var id = node.id || "";
    if (/^(hl-bridge-modules|hl-canvas-toolbar|hl-media-progress-overlay|hl-bm-audio-pill|hl-bm-preview-badge|passwordGate|login-screen|entry-screen|gift-screen|intro|introScreen|startOverlay|blackScreen|lyGate|secretForm)$/.test(id)) return true;
    if (node.classList.contains("hl-dom-deleted") || node.classList.contains("hl-bridge-trim-photo") || node.classList.contains("hl-bridge-starter-hide")) return true;
    return false;
  }

  function findReorderSibling(node, dir) {
    if (!node || !node.parentElement) return null;
    var cur = dir === "up" ? node.previousElementSibling : node.nextElementSibling;
    while (cur) {
      if (!isReorderIgnoredNode(cur)) return cur;
      cur = dir === "up" ? cur.previousElementSibling : cur.nextElementSibling;
    }
    return null;
  }

  function clearDynamicClones() {
    var oldClones = document.querySelectorAll("[data-hl-clone-root]");
    Array.prototype.forEach.call(oldClones, function (el) { el.remove(); });
    dynamicRegistry = {};
  }

  function restoreOriginalContainerOrders() {
    initialContainerOrders.forEach(function (entry) {
      if (!entry || !entry.parent) return;
      entry.children.forEach(function (ch) {
        if (ch && ch.parentElement === entry.parent) {
          entry.parent.appendChild(ch);
        }
      });
    });
  }

  /* Deterministic Clone Replay (preserves exact template CSS/markup!) */
  function replayClones(clonesList) {
    var cloneDescriptors = [];
    if (!Array.isArray(clonesList)) return cloneDescriptors;

    clonesList.forEach(function (spec) {
      if (!spec || !spec.cloneId || !spec.sourceId) return;
      var sourceEl = getNodeById(spec.sourceId);
      if (!sourceEl || !sourceEl.parentElement) return;

      var cloned = sourceEl.cloneNode(true);
      cloned.classList.remove("hl-dom-deleted", "hl-selected-node", "hl-bridge-trim-photo");
      cloned.removeAttribute("contenteditable");
      cloned.setAttribute("data-hl-clone-root", spec.cloneId);
      cloned.setAttribute("data-hl-id", spec.cloneId);
      var srcKind = sourceEl.getAttribute("data-hl-kind") || spec.kind || "card";
      if (cloned.tagName === "IMG") cloned.setAttribute("data-hl-kind", "image");
      else if (cloned.tagName === "VIDEO") cloned.setAttribute("data-hl-kind", "video");
      else cloned.setAttribute("data-hl-kind", srcKind === "section" ? "section" : "card");

      if (cloned.id) cloned.removeAttribute("id");
      Array.prototype.forEach.call(cloned.querySelectorAll("[id]"), function (n) { n.removeAttribute("id"); });
      Array.prototype.forEach.call(cloned.querySelectorAll("[contenteditable]"), function (n) { n.removeAttribute("contenteditable"); });

      /* Insert right after sourceEl (or at parent end deterministically) */
      sourceEl.parentElement.appendChild(cloned);
      dynamicRegistry[spec.cloneId] = cloned;

      var subTexts = [];
      var subImages = [];
      var subVideos = [];
      var cImgIdx = 0;
      var cVidIdx = 0;
      var cTxtIdx = 0;

      var cImgs = cloned.tagName === "IMG" ? [cloned] : cloned.querySelectorAll("img");
      Array.prototype.forEach.call(cImgs, function (img) {
        var cid = spec.cloneId + "__img" + (cImgIdx++);
        img.setAttribute("data-hl-id", cid);
        img.setAttribute("data-hl-kind", "image");
        dynamicRegistry[cid] = img;
        subImages.push({ id: cid, src: img.getAttribute("src") || "", cloneId: spec.cloneId });
      });

      var cVids = cloned.tagName === "VIDEO" ? [cloned] : cloned.querySelectorAll("video");
      Array.prototype.forEach.call(cVids, function (vid) {
        var cid = spec.cloneId + "__vid" + (cVidIdx++);
        vid.setAttribute("data-hl-id", cid);
        vid.setAttribute("data-hl-kind", "video");
        dynamicRegistry[cid] = vid;
        subVideos.push({ id: cid, cloneId: spec.cloneId });
      });

      var cTxts = cloned.querySelectorAll("[data-hl-kind='heading'], [data-hl-kind='message'], [data-hl-kind='text'], [data-hl-kind='button']");
      if (!cTxts.length && hasDirectEditableText(cloned)) cTxts = [cloned];
      Array.prototype.forEach.call(cTxts, function (tEl) {
        var cid = spec.cloneId + "__t" + (cTxtIdx++);
        var kind = tEl.getAttribute("data-hl-kind") || classifyTextKind(tEl);
        tEl.setAttribute("data-hl-id", cid);
        tEl.setAttribute("data-hl-kind", kind);
        dynamicRegistry[cid] = tEl;
        subTexts.push({ id: cid, kind: kind, text: (tEl.textContent || "").replace(/\s+/g, " ").trim(), cloneId: spec.cloneId });
      });

      cloneDescriptors.push({
        cloneId: spec.cloneId,
        sourceId: spec.sourceId,
        groupId: spec.groupId || "",
        kind: spec.kind || "card",
        texts: subTexts,
        images: subImages,
        videos: subVideos
      });
    });

    return cloneDescriptors;
  }

  function replayOrderMoves(movesList) {
    if (!Array.isArray(movesList)) return;
    movesList.forEach(function (mv) {
      if (!mv || !mv.id || (mv.dir !== "up" && mv.dir !== "down")) return;
      var node = getNodeById(mv.id);
      if (!node || !node.parentElement) return;
      var targetSib = findReorderSibling(node, mv.dir);
      if (!targetSib) return;
      if (mv.dir === "up") {
        node.parentElement.insertBefore(node, targetSib);
      } else {
        node.parentElement.insertBefore(node, targetSib.nextElementSibling);
      }
    });
  }

  function applyNodeStyleEdit(node, st) {
    if (!node || !st || typeof st !== "object") return;
    var color = safeHex(st.color);
    var fs = safeFontSize(st.fontSize);
    var align = safeTextAlign(st.textAlign);
    if (color) {
      node.style.setProperty("color", color, "important");
      node.style.setProperty("-webkit-text-fill-color", color, "important");
    }
    if (fs) {
      node.style.setProperty("font-size", fs + "px", "important");
    }
    if (align) {
      node.style.setProperty("text-align", align, "important");
    }
  }

  function applyAudioPlayer(url, title) {
    var cleanUrl = safeUrl(url);
    var existingPill = document.getElementById("hl-bm-audio-pill");
    if (!cleanUrl) {
      if (existingPill) existingPill.remove();
      return;
    }

    Object.keys(baseRegistry).forEach(function (k) {
      var entry = baseRegistry[k];
      if (entry && entry.kind === "audio" && entry.el) {
        try {
          entry.el.src = cleanUrl;
          if (entry.sourceEl) entry.sourceEl.src = cleanUrl;
          entry.el.load();
        } catch (e) {}
      }
    });

    if (!existingPill) {
      existingPill = document.createElement("div");
      existingPill.id = "hl-bm-audio-pill";
      existingPill.className = "hl-bm-audio-pill";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hl-bm-audio-btn";
      btn.textContent = "▶";
      var lbl = document.createElement("span");
      lbl.id = "hl-bm-audio-title";
      var audioEl = document.createElement("audio");
      audioEl.id = "hl-bm-audio-el";
      audioEl.loop = true;
      audioEl.preload = "metadata";
      btn.addEventListener("click", function () {
        if (audioEl.paused) {
          audioEl.play().then(function () { btn.textContent = "❚❚"; }).catch(function () {});
        } else {
          audioEl.pause();
          btn.textContent = "▶";
        }
      });
      existingPill.append(btn, lbl, audioEl);
      document.body.appendChild(existingPill);
    }

    var titleEl = document.getElementById("hl-bm-audio-title");
    var el = document.getElementById("hl-bm-audio-el");
    if (titleEl) titleEl.textContent = sanitizeText(title || "أغنيتنا المفضلة 🎵", 120);
    if (el && el.src !== cleanUrl) el.src = cleanUrl;
  }

  function applyCustomDateOverride(dateStr) {
    if (counterOverrideTimer) { global.clearInterval(counterOverrideTimer); counterOverrideTimer = null; }
    if (!dateStr) return;
    var parsed = new Date(String(dateStr) + "T00:00:00");
    if (isNaN(parsed.getTime())) return;

    var updateNativeDigits = function () {
      var diffMs = Math.abs(Date.now() - parsed.getTime());
      var totalSec = Math.floor(diffMs / 1000);
      var years = Math.floor(totalSec / (365 * 86400));
      var remAfterY = totalSec % (365 * 86400);
      var months = Math.floor(remAfterY / (30 * 86400));
      var daysOnly = Math.floor((remAfterY % (30 * 86400)) / 86400);
      var totalDays = Math.floor(totalSec / 86400);
      var hours = Math.floor((totalSec % 86400) / 3600);
      var mins = Math.floor((totalSec % 3600) / 60);
      var secs = totalSec % 60;

      var map = {
        yy: years, mm: months, dd: daysOnly, hh: hours, mi: mins, ss: secs,
        cdDays: totalDays, cdHours: hours, cdMinutes: mins, cdSeconds: secs,
        days: totalDays, hours: hours, minutes: mins, seconds: secs
      };
      Object.keys(map).forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.textContent = String(map[id]);
      });

      var lyC = document.getElementById("lyCounterCard");
      if (lyC) lyC.setAttribute("data-start", String(dateStr));
    };

    updateNativeDigits();
    counterOverrideTimer = global.setInterval(updateNativeDigits, 1000);
  }

  function applyVipColors(pkgId, customColors) {
    var rootStyle = document.documentElement.style;
    var accent = (pkgId === "vip" && customColors && safeHex(customColors.accent)) ? safeHex(customColors.accent) : "";
    var bg = (pkgId === "vip" && customColors && safeHex(customColors.bg)) ? safeHex(customColors.bg) : "";

    ["--hl-vip-accent", "--primary", "--accent", "--pink", "--gold", "--primary-pink", "--main-color"].forEach(function (v) {
      if (accent) rootStyle.setProperty(v, accent);
      else rootStyle.removeProperty(v);
    });
    document.body.style.background = bg || "";
  }

  function openLightbox(url) {
    var lb = document.createElement("div");
    lb.className = "hl-bm-lightbox";
    var img = document.createElement("img");
    img.src = url;
    img.alt = "صورة الذكرى";
    lb.appendChild(img);
    lb.addEventListener("click", function () { lb.remove(); });
    document.body.appendChild(lb);
  }

  /* Apply Complete Studio State (Deterministic Replay!) */
  function applyFullState(payload) {
    if (!payload || typeof payload !== "object") return;
    currentState = payload;

    injectBridgeStyles();
    unlockTemplateGatesOnce();
    discoverTemplateSchema();

    var pkgId = payload.packageId === "starter" ? "starter" : (payload.packageId === "vip" ? "vip" : "featured");
    var ds = (payload.domState && typeof payload.domState === "object") ? payload.domState : {};
    var vipSec = ds.vipSections || payload.vipSections || { showCounter: true, showEnvelope: true, showPromises: true, showQr: true };

    if (typeof payload.editMode === "boolean" && isStudioPreview) {
      editModeEnabled = payload.editMode;
    }
    document.documentElement.setAttribute("data-hl-edit-mode", (isStudioPreview && editModeEnabled) ? "1" : "0");
    document.documentElement.setAttribute("data-hl-pkg", pkgId);
    document.documentElement.setAttribute("data-hl-hide-counter", (pkgId === "vip" && vipSec.showCounter === false) ? "1" : "0");
    document.documentElement.setAttribute("data-hl-hide-promises", (pkgId === "vip" && vipSec.showPromises === false) ? "1" : "0");

    /* Hide orphan counter section headings on starter package */
    var counterContainers = document.querySelectorAll(".count-grid, .counter-grid, .timer-grid, .age-counter-grid, .new-counter-grid, #counter, #timer");
    Array.prototype.forEach.call(counterContainers, function (box) {
      if (box.closest("#hl-bridge-modules")) return;
      var cur = box.previousElementSibling;
      for (var step = 0; step < 2 && cur; step++) {
        if (/^(H[1-6]|P|DIV|SPAN)$/.test(cur.tagName) && (cur.textContent || "").trim().length < 90) {
          cur.classList.toggle("hl-bridge-starter-hide", pkgId === "starter");
        }
        cur = cur.previousElementSibling;
      }
      var parent = box.parentElement;
      if (parent && parent.children.length <= 3 && /باقي|عداد|counter|timer|عمر/i.test(parent.textContent || "")) {
        parent.classList.toggle("hl-bridge-starter-hide", pkgId === "starter");
      }
    });

    /* 1. Reset clones, original sibling orders & base nodes cleanly before replay */
    var keepInlineEditId = (activeEditingEl && activeEditingEl.isConnected && activeEditingEl.getAttribute("contenteditable") === "true")
      ? activeEditingId : "";

    clearDynamicClones();
    restoreOriginalContainerOrders();

    Object.keys(baseRegistry).forEach(function (id) {
      var entry = baseRegistry[id];
      if (!entry || !entry.el) return;
      var el = entry.el;
      el.classList.remove("hl-dom-deleted", "hl-bridge-trim-photo");

      /* Reset inline typography overrides before replaying styleEdits */
      el.style.removeProperty("color");
      el.style.removeProperty("-webkit-text-fill-color");
      el.style.removeProperty("font-size");
      el.style.removeProperty("text-align");
      if (entry.originalInlineColor) el.style.color = entry.originalInlineColor;
      if (entry.originalInlineFontSize) el.style.fontSize = entry.originalInlineFontSize;
      if (entry.originalInlineTextAlign) el.style.textAlign = entry.originalInlineTextAlign;

      if (entry.kind === "image" && entry.originalSrc) {
        el.setAttribute("src", entry.originalSrc);
      } else if (entry.kind === "video" && entry.originalSrc) {
        el.setAttribute("src", entry.originalSrc);
      } else if (typeof entry.originalText === "string" && id !== keepInlineEditId) {
        el.textContent = entry.originalText;
      }
    });

    /* 2. Replay Clones deterministically */
    var cloneDescriptors = replayClones(ds.clones || []);

    /* 3. Replay Deleted Elements / Sections */
    var deletedIds = Array.isArray(ds.deletedIds) ? ds.deletedIds : [];
    deletedIds.forEach(function (id) {
      var node = getNodeById(id);
      if (node) node.classList.add("hl-dom-deleted");
    });

    /* 4. Replay Reordering (Move Up / Move Down) deterministically */
    replayOrderMoves(ds.orderMoves || []);

    /* 5. Replay Text Edits (strict textContent + XSS sanitization) */
    var textEdits = ds.textEdits || {};
    Object.keys(textEdits).forEach(function (id) {
      if (id === keepInlineEditId) return;
      var node = getNodeById(id);
      if (node && typeof textEdits[id] === "string") {
        node.textContent = sanitizeText(textEdits[id], 2500);
      }
    });

    /* 6. Replay Inline Style Edits (Color / Font Size / Text Align — strictly validated!) */
    var styleEdits = ds.styleEdits || {};
    Object.keys(styleEdits).forEach(function (id) {
      var node = getNodeById(id);
      if (node) applyNodeStyleEdit(node, styleEdits[id]);
    });

    /* 7. Replay Image Edits (strict https:// validation — ZERO Base64) */
    var imageEdits = ds.imageEdits || {};
    Object.keys(imageEdits).forEach(function (id) {
      var clean = safeUrl(imageEdits[id]);
      var node = getNodeById(id);
      if (node && clean) {
        node.setAttribute("src", clean);
      }
    });

    /* 8. Replay Video Edits */
    var videoEdits = ds.videoEdits || {};
    Object.keys(videoEdits).forEach(function (id) {
      var clean = safeUrl(videoEdits[id]);
      var node = getNodeById(id);
      if (node && clean) {
        node.setAttribute("src", clean);
        var srcTag = node.querySelector("source");
        if (srcTag) srcTag.setAttribute("src", clean);
        try { node.load(); } catch (e) {}
      }
    });

    /* 9. Starter Package 1-Photo Trim */
    if (pkgId === "starter") {
      var visibleBaseImgs = [];
      Object.keys(baseRegistry).forEach(function (k) {
        var entry = baseRegistry[k];
        if (entry && entry.kind === "image" && !entry.el.classList.contains("hl-dom-deleted")) {
          visibleBaseImgs.push(entry);
        }
      });
      var editedImgCount = Object.keys(imageEdits).filter(function (k) { return Boolean(safeUrl(imageEdits[k])); }).length;
      if (editedImgCount <= 1 && !(ds.extraPhotos && ds.extraPhotos.length) && cloneDescriptors.filter(function (c) { return c.images.length > 0; }).length === 0) {
        visibleBaseImgs.forEach(function (entry, idx) {
          if (idx >= 1) {
            entry.el.classList.add("hl-bridge-trim-photo");
          }
        });
      }
    }

    /* 10. Audio Override */
    var audioUrl = "";
    var audioEdits = ds.audioEdits || {};
    var audioKeys = Object.keys(audioEdits);
    if (audioKeys.length) {
      audioUrl = safeUrl(audioEdits[audioKeys[0]]);
    } else if (payload.audio && payload.audio.url) {
      audioUrl = safeUrl(payload.audio.url);
    }
    if (ds.audioDeleted) {
      Object.keys(baseRegistry).forEach(function (k) {
        if (baseRegistry[k].kind === "audio" && baseRegistry[k].el) {
          try { baseRegistry[k].el.pause(); baseRegistry[k].el.muted = true; } catch (e) {}
        }
      });
      applyAudioPlayer("", "");
    } else {
      applyAudioPlayer(audioUrl, (ds.audioTitle || (payload.audio && payload.audio.title) || "أغنيتنا المفضلة 🎵"));
    }

    /* 11. Custom Date Override */
    if (pkgId !== "starter" && ds.customDate) {
      applyCustomDateOverride(ds.customDate);
    } else {
      applyCustomDateOverride("");
    }

    /* 12. VIP Custom Colors */
    applyVipColors(pkgId, ds.customColors || payload.customColors);

    /* Remove any old preview badge so both Edit & Clean Preview stay 100% uncluttered */
    var oldBadge = document.getElementById("hl-bm-preview-badge");
    if (oldBadge) oldBadge.remove();

    /* 13. Dynamic Extra Modules (Extra Uploaded Photos/Videos + QR Code for Featured/VIP) */
    var mount = document.getElementById("hl-bridge-modules");
    if (!mount) {
      mount = document.createElement("section");
      mount.id = "hl-bridge-modules";
      document.body.appendChild(mount);
    }
    mount.innerHTML = "";

    var extraPhotos = Array.isArray(ds.extraPhotos) ? ds.extraPhotos.filter(function (p) { return p && safeUrl(p.url); }) : [];
    if (extraPhotos.length) {
      var galCard = document.createElement("div");
      galCard.className = "hl-bm-card";
      var galTitle = document.createElement("h3");
      galTitle.className = "hl-bm-title";
      galTitle.textContent = "📸 صور إضافية (" + extraPhotos.length + ")";
      var galGrid = document.createElement("div");
      galGrid.className = "hl-bm-photos";
      extraPhotos.forEach(function (ph, idx) {
        var fig = document.createElement("figure");
        fig.className = "hl-bm-photo";
        var img = document.createElement("img");
        img.src = safeUrl(ph.url);
        img.alt = sanitizeText(ph.caption || "صورة مضافة", 140);
        img.loading = "lazy";
        fig.appendChild(img);
        if (isStudioPreview && editModeEnabled) {
          var delPh = document.createElement("button");
          delPh.type = "button";
          delPh.className = "hl-bm-del-chip";
          delPh.textContent = "🗑️ حذف";
          delPh.addEventListener("click", function (ev) {
            ev.stopPropagation();
            postToParent("HEARTLINK_CANVAS_ACTION", { action: "delete-extra-photo", index: idx });
          });
          fig.appendChild(delPh);
        }
        if (ph.caption) {
          var cap = document.createElement("figcaption");
          cap.textContent = sanitizeText(ph.caption, 140);
          fig.appendChild(cap);
        }
        fig.addEventListener("click", function () {
          if (isStudioPreview && editModeEnabled) return;
          openLightbox(img.src);
        });
        galGrid.appendChild(fig);
      });
      galCard.append(galTitle, galGrid);
      mount.appendChild(galCard);
    }

    var extraVideos = Array.isArray(ds.extraVideos) ? ds.extraVideos.filter(function (v) { return v && safeUrl(v.url); }) : [];
    if (extraVideos.length) {
      var vidCard = document.createElement("div");
      vidCard.className = "hl-bm-card";
      var vidTitle = document.createElement("h3");
      vidTitle.className = "hl-bm-title";
      vidTitle.textContent = "🎬 فيديوهات الذكريات (" + extraVideos.length + ")";
      var vidList = document.createElement("div");
      vidList.className = "hl-bm-videos";
      extraVideos.forEach(function (v, idx) {
        var item = document.createElement("div");
        item.className = "hl-bm-video-item";
        var videoEl = document.createElement("video");
        videoEl.controls = true;
        videoEl.playsInline = true;
        videoEl.preload = "metadata";
        videoEl.src = safeUrl(v.url);
        item.appendChild(videoEl);
        if (isStudioPreview && editModeEnabled) {
          var delV = document.createElement("button");
          delV.type = "button";
          delV.className = "hl-bm-del-chip";
          delV.textContent = "🗑️ حذف الفيديو";
          delV.addEventListener("click", function (ev) {
            ev.stopPropagation();
            postToParent("HEARTLINK_CANVAS_ACTION", { action: "delete-extra-video", index: idx });
          });
          item.appendChild(delV);
        }
        if (v.caption) {
          var c = document.createElement("p");
          c.className = "hl-bm-sub";
          c.style.marginTop = "6px";
          c.textContent = sanitizeText(v.caption, 140);
          item.appendChild(c);
        }
        vidList.appendChild(item);
      });
      vidCard.append(vidTitle, vidList);
      mount.appendChild(vidCard);
    }

    var showQr = (pkgId === "featured") || (pkgId === "vip" && vipSec.showQr !== false);
    if (showQr) {
      var rawSlugClean = String(payload.slug || "your-gift").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 48) || "your-gift";
      var candidateUrl = String(payload.url || "");
      var qrTargetUrl = /^https:\/\/heartlinkeg\.com\/[a-z0-9][a-z0-9-]{0,46}[a-z0-9]$/.test(candidateUrl)
        ? candidateUrl
        : ("https://heartlinkeg.com/" + rawSlugClean);
      var qrCard = document.createElement("div");
      qrCard.className = "hl-bm-card";
      var qrTitle = document.createElement("h3");
      qrTitle.className = "hl-bm-title";
      qrTitle.textContent = "📱 باركود الهدية (QR Code)";
      var qrSub = document.createElement("p");
      qrSub.className = "hl-bm-sub";
      qrSub.textContent = "امسح الكود بكاميرا الموبايل لفتح هذه الهدية في أي وقت";
      var qrImg = document.createElement("img");
      qrImg.className = "hl-bm-qr-img";
      qrImg.src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&color=1f122e&bgcolor=ffffff&data=" + encodeURIComponent(qrTargetUrl);
      qrImg.alt = "QR Code لرابط الهدية";
      qrImg.loading = "lazy";
      var qrUrlDiv = document.createElement("div");
      qrUrlDiv.className = "hl-bm-qr-url";
      qrUrlDiv.textContent = qrTargetUrl;
      qrCard.append(qrTitle, qrSub, qrImg, qrUrlDiv);
      mount.appendChild(qrCard);
    }

    /* Keep parent synced with cloned element descriptors */
    if (isStudioPreview) {
      postToParent("HEARTLINK_CLONES_SYNC", { clones: cloneDescriptors });
      if (!editModeEnabled) {
        hideCanvasToolbar();
      } else if (selectedElementId && !keepInlineEditId) {
        var reselected = getNodeById(selectedElementId);
        if (reselected && !reselected.classList.contains("hl-dom-deleted")) {
          selectCanvasElement(reselected, { autoFocusEdit: false });
        } else {
          hideCanvasToolbar();
        }
      }
      repositionProgressOverlay();
    }
  }

  /* ========================================================================
     In-Place Media Upload Progress Bar Overlay (Directly Over Image / Video!)
     ======================================================================== */
  var progressOverlayEl = null;
  var progressTargetId = "";

  function ensureProgressOverlay() {
    if (progressOverlayEl) return progressOverlayEl;
    progressOverlayEl = document.createElement("div");
    progressOverlayEl.id = "hl-media-progress-overlay";
    progressOverlayEl.hidden = true;
    progressOverlayEl.innerHTML =
      '<div class="hl-mp-stage" data-mp-stage>جاري الرفع...</div>' +
      '<div class="hl-mp-pct" data-mp-pct>0%</div>' +
      '<div class="hl-mp-track"><div class="hl-mp-fill" data-mp-fill></div></div>';
    document.body.appendChild(progressOverlayEl);
    return progressOverlayEl;
  }

  function repositionProgressOverlay() {
    if (!progressOverlayEl || progressOverlayEl.hidden) return;
    var node = progressTargetId ? getNodeById(progressTargetId) : null;
    if (node && node.isConnected && !node.classList.contains("hl-dom-deleted")) {
      var rect = node.getBoundingClientRect();
      if (rect.width >= 48 && rect.height >= 48) {
        var w = Math.max(150, Math.min(rect.width, global.innerWidth - 20));
        var h = Math.max(82, Math.min(rect.height, global.innerHeight - 100));
        var left = Math.max(10, Math.min(rect.left + (rect.width - w) / 2, global.innerWidth - w - 10));
        var top = Math.max(66, Math.min(rect.top + (rect.height - h) / 2, global.innerHeight - h - 16));
        progressOverlayEl.style.left = left + "px";
        progressOverlayEl.style.top = top + "px";
        progressOverlayEl.style.width = w + "px";
        progressOverlayEl.style.height = h + "px";
        return;
      }
    }
    /* Centered fallback when uploading an extra image/video without a single slot */
    var fw = Math.min(260, global.innerWidth - 32);
    progressOverlayEl.style.width = fw + "px";
    progressOverlayEl.style.height = "auto";
    progressOverlayEl.style.left = ((global.innerWidth - fw) / 2) + "px";
    progressOverlayEl.style.top = "82px";
  }

  function handleMediaProgressMessage(msg) {
    if (!isStudioPreview) return;
    var ov = ensureProgressOverlay();
    if (msg.done || msg.error) {
      progressTargetId = "";
      ov.hidden = true;
      return;
    }
    progressTargetId = msg.targetId || "";
    var stageEl = ov.querySelector("[data-mp-stage]");
    var pctEl = ov.querySelector("[data-mp-pct]");
    var fillEl = ov.querySelector("[data-mp-fill]");
    var pct = Math.max(0, Math.min(100, Math.round(Number(msg.pct || 0))));
    if (stageEl) stageEl.textContent = sanitizeText(msg.stage || "جاري الرفع إلى Cloudinary...", 80);
    if (pctEl) pctEl.textContent = pct + "%";
    if (fillEl) fillEl.style.width = pct + "%";
    ov.hidden = false;
    repositionProgressOverlay();
  }

  /* ========================================================================
     Smart Contextual Floating Toolbar (Canva Desktop + Bottom Sheet Mobile)
     ======================================================================== */
  var toolbarEl = null;
  var inlineEditDebounce = null;
  var inlineSessionStarted = false;

  function ensureCanvasToolbar() {
    if (toolbarEl) return toolbarEl;
    toolbarEl = document.createElement("div");
    toolbarEl.id = "hl-canvas-toolbar";
    toolbarEl.hidden = true;
    /* Prevent toolbar clicks from blurring an active contenteditable text node */
    toolbarEl.addEventListener("mousedown", function (ev) {
      if (ev.target && ev.target.tagName !== "INPUT") {
        ev.preventDefault();
      }
    });
    document.body.appendChild(toolbarEl);
    return toolbarEl;
  }

  function stopInlineEdit(commitNow) {
    if (inlineEditDebounce) {
      global.clearTimeout(inlineEditDebounce);
      inlineEditDebounce = null;
    }
    if (activeEditingEl) {
      var el = activeEditingEl;
      var id = activeEditingId;
      activeEditingEl = null;
      activeEditingId = "";
      el.removeAttribute("contenteditable");
      el.removeAttribute("spellcheck");
      if (commitNow && id) {
        var clean = sanitizeText((el.textContent || "").trim(), 2500);
        el.textContent = clean;
        postToParent("HEARTLINK_CANVAS_ACTION", {
          action: "inline-text",
          id: id,
          text: clean,
          firstInSession: !inlineSessionStarted,
          commit: true
        });
      }
      inlineSessionStarted = false;
    }
  }

  function startInlineEdit(el, id) {
    if (!el || !id) return;
    if (activeEditingEl && activeEditingEl !== el) stopInlineEdit(true);
    if (activeEditingEl === el) {
      try { el.focus(); } catch (e) {}
      return;
    }

    activeEditingEl = el;
    activeEditingId = id;
    inlineSessionStarted = false;
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "false");
    try { el.focus(); } catch (e) {}

    var onPaste = function (ev) {
      ev.preventDefault();
      var txt = (ev.clipboardData || global.clipboardData)
        ? (ev.clipboardData || global.clipboardData).getData("text/plain")
        : "";
      var clean = sanitizeText(txt, 1500);
      try {
        document.execCommand("insertText", false, clean);
      } catch (e) {
        el.textContent = sanitizeText((el.textContent || "") + clean, 2500);
      }
    };

    var onInput = function () {
      if (inlineEditDebounce) global.clearTimeout(inlineEditDebounce);
      var isFirst = !inlineSessionStarted;
      inlineSessionStarted = true;
      inlineEditDebounce = global.setTimeout(function () {
        postToParent("HEARTLINK_CANVAS_ACTION", {
          action: "inline-text",
          id: id,
          text: sanitizeText(el.textContent || "", 2500),
          firstInSession: isFirst,
          live: true
        });
      }, 240);
    };

    var onKeyDown = function (ev) {
      var kind = el.getAttribute("data-hl-kind") || "text";
      if (ev.key === "Escape") {
        ev.preventDefault();
        el.blur();
      } else if (ev.key === "Enter" && !ev.shiftKey && (kind === "heading" || kind === "button")) {
        ev.preventDefault();
        el.blur();
      }
    };

    var onBlur = function () {
      el.removeEventListener("paste", onPaste);
      el.removeEventListener("input", onInput);
      el.removeEventListener("keydown", onKeyDown);
      stopInlineEdit(true);
    };

    el.addEventListener("paste", onPaste);
    el.addEventListener("input", onInput);
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("blur", onBlur, { once: true });
  }

  function hideCanvasToolbar() {
    stopInlineEdit(true);
    if (toolbarEl) toolbarEl.hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll(".hl-selected-node"), function (n) {
      n.classList.remove("hl-selected-node");
      if (n.getAttribute("contenteditable") === "true") n.removeAttribute("contenteditable");
    });
    selectedElementId = "";
  }

  function positionCanvasToolbar(el) {
    if (!toolbarEl || toolbarEl.hidden || !el || !el.isConnected) return;
    if (isMobileViewport()) {
      /* Mobile Bottom Action Sheet handled purely by CSS */
      toolbarEl.style.top = "";
      toolbarEl.style.left = "";
      return;
    }
    var rect = el.getBoundingClientRect();
    var tbRect = toolbarEl.getBoundingClientRect();
    var tbW = tbRect.width || 360;
    var tbH = tbRect.height || 48;
    var topClearance = 70;
    var topPos = rect.top - tbH - 10;
    if (topPos < topClearance) {
      topPos = Math.min(rect.bottom + 10, global.innerHeight - tbH - 14);
    }
    if (topPos < topClearance) topPos = topClearance;
    var idealLeft = rect.left + (rect.width - tbW) / 2;
    var leftPos = Math.max(10, Math.min(idealLeft, global.innerWidth - tbW - 10));
    toolbarEl.style.top = Math.round(topPos) + "px";
    toolbarEl.style.left = Math.round(leftPos) + "px";
  }

  function getKindLabelAr(kind) {
    if (kind === "heading") return "عنوان";
    if (kind === "button") return "زر";
    if (kind === "message") return "رسالة";
    if (kind === "image") return "صورة";
    if (kind === "video") return "فيديو";
    if (kind === "card") return "كارت";
    if (kind === "section") return "قسم";
    return "نص";
  }

  function makeSep() {
    var s = document.createElement("span");
    s.className = "hl-tb-sep";
    return s;
  }

  function findParentContainerNode(el) {
    if (!el || !el.parentElement) return null;
    var card = el.parentElement.closest("[data-hl-item-id], [data-hl-clone-root]");
    if (card && card !== el && card.getAttribute("data-hl-id")) return card;
    var sec = el.parentElement.closest("[data-hl-sec-id]");
    if (sec && sec !== el && sec.getAttribute("data-hl-id")) return sec;
    return null;
  }

  function selectCanvasElement(el, opts) {
    if (!el || !isStudioPreview || !editModeEnabled) return;
    opts = opts || {};

    var id = el.getAttribute("data-hl-id");
    if (!id) return;
    var kind = el.getAttribute("data-hl-kind") || (baseRegistry[id] && baseRegistry[id].kind) || "text";

    /* If mobile user taps an already-selected text element a second time, focus inline edit */
    if (isMobileViewport() && selectedElementId === id && /^(heading|text|message|button)$/.test(kind) && opts.fromClick) {
      startInlineEdit(el, id);
      return;
    }

    stopInlineEdit(true);
    Array.prototype.forEach.call(document.querySelectorAll(".hl-selected-node"), function (n) {
      n.classList.remove("hl-selected-node");
    });

    selectedElementId = id;
    el.classList.add("hl-selected-node");

    var tb = ensureCanvasToolbar();
    tb.innerHTML = "";

    /* Element type tag */
    var tagEl = document.createElement("span");
    tagEl.className = "hl-tb-tag";
    tagEl.textContent = getKindLabelAr(kind);
    tb.appendChild(tagEl);

    var isTextLike = /^(heading|text|message|button)$/.test(kind);
    var isMedia = (kind === "image" || kind === "video");
    var isContainer = (kind === "card" || kind === "section");

    /* ----------------------------------------------------------------------
       TYPE 1: TEXT / HEADING / MESSAGE / BUTTON
       Direct contenteditable + Color Picker + Font Size (A-/A+) + Align + Delete
       ---------------------------------------------------------------------- */
    if (isTextLike) {
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "is-primary";
      editBtn.textContent = "✏️ تعديل";
      editBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        startInlineEdit(el, id);
      });
      tb.appendChild(editBtn);
      tb.appendChild(makeSep());

      /* Color picker + quick swatches */
      var comp = global.getComputedStyle(el);
      var currentHex = rgbToHex(comp.color);
      var dsStyle = (currentState && currentState.domState && currentState.domState.styleEdits && currentState.domState.styleEdits[id]) || {};
      var activeHex = safeHex(dsStyle.color) || currentHex;

      var colorGroup = document.createElement("div");
      colorGroup.className = "hl-tb-group";

      var colorWrap = document.createElement("label");
      colorWrap.className = "hl-tb-color-wrap";
      colorWrap.title = "لون النص";
      colorWrap.style.backgroundColor = activeHex;
      var colorIn = document.createElement("input");
      colorIn.type = "color";
      colorIn.value = activeHex;
      colorIn.addEventListener("input", function () {
        var hex = safeHex(colorIn.value);
        if (!hex) return;
        colorWrap.style.backgroundColor = hex;
        applyNodeStyleEdit(el, { color: hex });
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "style-edit", id: id, prop: "color", value: hex });
      });
      colorWrap.appendChild(colorIn);
      colorGroup.appendChild(colorWrap);

      var swatches = document.createElement("div");
      swatches.className = "hl-tb-swatches";
      ["#ffffff", "#1f122e", "#e85d88", "#f8c967", "#ffb3cc"].forEach(function (hex) {
        var sw = document.createElement("button");
        sw.type = "button";
        sw.className = "hl-tb-swatch";
        sw.style.backgroundColor = hex;
        sw.title = hex;
        sw.addEventListener("click", function (ev) {
          ev.stopPropagation();
          colorIn.value = hex;
          colorWrap.style.backgroundColor = hex;
          applyNodeStyleEdit(el, { color: hex });
          postToParent("HEARTLINK_CANVAS_ACTION", { action: "style-edit", id: id, prop: "color", value: hex });
        });
        swatches.appendChild(sw);
      });
      colorGroup.appendChild(swatches);
      tb.appendChild(colorGroup);

      /* Font Size Controls (A- / size / A+) */
      var currentFs = safeFontSize(dsStyle.fontSize) || Math.max(10, Math.min(96, Math.round(parseFloat(comp.fontSize) || 16)));
      var sizeGroup = document.createElement("div");
      sizeGroup.className = "hl-tb-group";
      var sizeLbl = document.createElement("span");
      sizeLbl.className = "hl-tb-size-val";
      sizeLbl.textContent = currentFs + "px";

      var decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.textContent = "A-";
      decBtn.title = "تصغير الخط";
      decBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        currentFs = Math.max(10, currentFs - 2);
        sizeLbl.textContent = currentFs + "px";
        applyNodeStyleEdit(el, { fontSize: currentFs });
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "style-edit", id: id, prop: "fontSize", value: currentFs });
      });

      var incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.textContent = "A+";
      incBtn.title = "تكبير الخط";
      incBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        currentFs = Math.min(96, currentFs + 2);
        sizeLbl.textContent = currentFs + "px";
        applyNodeStyleEdit(el, { fontSize: currentFs });
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "style-edit", id: id, prop: "fontSize", value: currentFs });
      });
      sizeGroup.append(decBtn, sizeLbl, incBtn);
      tb.appendChild(sizeGroup);

      /* Text Alignment Controls */
      var currentAlign = safeTextAlign(dsStyle.textAlign) || safeTextAlign(comp.textAlign) || "";
      var alignGroup = document.createElement("div");
      alignGroup.className = "hl-tb-group";
      [
        { val: "right", label: "يمين" },
        { val: "center", label: "وسط" },
        { val: "left", label: "يسار" }
      ].forEach(function (al) {
        var ab = document.createElement("button");
        ab.type = "button";
        ab.textContent = al.label;
        if (currentAlign === al.val) ab.classList.add("is-active");
        ab.addEventListener("click", function (ev) {
          ev.stopPropagation();
          Array.prototype.forEach.call(alignGroup.querySelectorAll("button"), function (b) { b.classList.remove("is-active"); });
          ab.classList.add("is-active");
          applyNodeStyleEdit(el, { textAlign: al.val });
          postToParent("HEARTLINK_CANVAS_ACTION", { action: "style-edit", id: id, prop: "textAlign", value: al.val });
        });
        alignGroup.appendChild(ab);
      });
      tb.appendChild(alignGroup);

      /* Parent Card/Section selector for quick Card Duplication/Reorder */
      var parentBox = findParentContainerNode(el);
      if (parentBox) {
        var upParentBtn = document.createElement("button");
        upParentBtn.type = "button";
        upParentBtn.textContent = parentBox.getAttribute("data-hl-kind") === "section" ? "📦 القسم" : "🃏 الكارت";
        upParentBtn.title = "تحديد الكارت أو القسم الأب لتكراره أو تحريكه";
        upParentBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          selectCanvasElement(parentBox, { autoFocusEdit: false });
        });
        tb.appendChild(upParentBtn);
      }

      /* Delete Text */
      var delTextBtn = document.createElement("button");
      delTextBtn.type = "button";
      delTextBtn.className = "is-danger";
      delTextBtn.textContent = "🗑️ حذف";
      delTextBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        hideCanvasToolbar();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "delete", id: id });
      });
      tb.appendChild(delTextBtn);
    }

    /* ----------------------------------------------------------------------
       TYPE 2: IMAGE OR VIDEO
       Replace/Upload (with In-Place Progress Bar) + Add New Styled + Delete
       ---------------------------------------------------------------------- */
    else if (isMedia) {
      var repBtn = document.createElement("button");
      repBtn.type = "button";
      repBtn.className = "is-primary";
      repBtn.textContent = "استبدال / رفع من الجهاز 📤";
      repBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "replace-media", id: id, kind: kind });
      });
      tb.appendChild(repBtn);

      var addMediaBtn = document.createElement("button");
      addMediaBtn.type = "button";
      addMediaBtn.className = "is-add";
      addMediaBtn.textContent = kind === "video" ? "إضافة فيديو جديد ➕" : "إضافة صورة جديدة ➕";
      addMediaBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var grpCard = el.closest("[data-hl-item-id]") || el.closest("[data-hl-clone-root]");
        var srcId = (grpCard && grpCard.getAttribute("data-hl-id")) ? grpCard.getAttribute("data-hl-id") : "";
        var grpId = (grpCard && grpCard.getAttribute("data-hl-group-item")) ? grpCard.getAttribute("data-hl-group-item") : "";
        postToParent("HEARTLINK_CANVAS_ACTION", {
          action: "add-media-styled",
          kind: kind,
          id: id,
          sourceId: srcId,
          groupId: grpId
        });
      });
      tb.appendChild(addMediaBtn);

      var mediaParent = findParentContainerNode(el);
      if (mediaParent) {
        var selCardBtn = document.createElement("button");
        selCardBtn.type = "button";
        selCardBtn.textContent = mediaParent.getAttribute("data-hl-kind") === "section" ? "📦 القسم" : "🃏 الكارت";
        selCardBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          selectCanvasElement(mediaParent, { autoFocusEdit: false });
        });
        tb.appendChild(selCardBtn);
      }

      var delMediaBtn = document.createElement("button");
      delMediaBtn.type = "button";
      delMediaBtn.className = "is-danger";
      delMediaBtn.textContent = "حذف 🗑️";
      delMediaBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        hideCanvasToolbar();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "delete", id: id });
      });
      tb.appendChild(delMediaBtn);
    }

    /* ----------------------------------------------------------------------
       TYPE 3: CARD (PROMISE / MEMORY / PHOTO CARD) OR FULL SECTION
       Duplicate Exact Style + Move Up / Down (Reorder) + Delete Card/Section
       ---------------------------------------------------------------------- */
    else if (isContainer) {
      var cloneBtn = document.createElement("button");
      cloneBtn.type = "button";
      cloneBtn.className = "is-primary";
      cloneBtn.textContent = kind === "section" ? "تكرار القسم ➕" : "تكرار / إضافة كارت مشابه ➕";
      cloneBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var grpId = el.getAttribute("data-hl-group-item") || "";
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "clone", sourceId: id, groupId: grpId, kind: kind });
      });
      tb.appendChild(cloneBtn);

      var moveGroup = document.createElement("div");
      moveGroup.className = "hl-tb-group";

      var moveUpBtn = document.createElement("button");
      moveUpBtn.type = "button";
      moveUpBtn.textContent = "⬆️ لأعلى";
      moveUpBtn.disabled = !findReorderSibling(el, "up");
      moveUpBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "move", id: id, dir: "up" });
      });

      var moveDownBtn = document.createElement("button");
      moveDownBtn.type = "button";
      moveDownBtn.textContent = "⬇️ لأسفل";
      moveDownBtn.disabled = !findReorderSibling(el, "down");
      moveDownBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "move", id: id, dir: "down" });
      });

      moveGroup.append(moveUpBtn, moveDownBtn);
      tb.appendChild(moveGroup);

      var delBoxBtn = document.createElement("button");
      delBoxBtn.type = "button";
      delBoxBtn.className = "is-danger";
      delBoxBtn.textContent = kind === "section" ? "حذف القسم 🗑️" : "حذف الكارت 🗑️";
      delBoxBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        hideCanvasToolbar();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "delete", id: id });
      });
      tb.appendChild(delBoxBtn);
    }

    /* Close / Deselect button */
    var closeTb = document.createElement("button");
    closeTb.type = "button";
    closeTb.className = "is-close";
    closeTb.textContent = "✕";
    closeTb.title = "إغلاق الشريط";
    closeTb.addEventListener("click", function (ev) {
      ev.stopPropagation();
      hideCanvasToolbar();
    });
    tb.appendChild(closeTb);

    tb.hidden = false;
    positionCanvasToolbar(el);

    /* Desktop: immediately focus safe contenteditable for 1-click Canva typing! */
    if (isTextLike && opts.autoFocusEdit && !isMobileViewport()) {
      startInlineEdit(el, id);
    }

    postToParent("HEARTLINK_CANVAS_SELECT", { id: id, kind: kind });
  }

  /* ========================================================================
     Strict Edit-Mode Interaction Protection (Block Links, Buttons, Forms!)
     ======================================================================== */
  if (isStudioPreview) {
    document.addEventListener("click", function (e) {
      if (!editModeEnabled) return;
      if (e.target.closest("#hl-canvas-toolbar, #hl-media-progress-overlay, #hl-bm-audio-pill, .hl-bm-lightbox, .hl-bm-del-chip")) {
        return;
      }

      /* Clicking inside an active contenteditable node: keep cursor working, but block <a>/<button> native nav! */
      var activeCe = e.target.closest('[contenteditable="true"]');
      if (activeCe) {
        if (activeCe.tagName === "A" || activeCe.tagName === "BUTTON" || activeCe.closest("a, button")) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
        return;
      }

      /* Strictly block ALL native link navigation, button actions & template onclick handlers during Edit Mode */
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (e.target.closest("#hl-bridge-modules")) {
        hideCanvasToolbar();
        return;
      }

      /* Pick deepest editable element first (image/video -> text/button -> card -> section) */
      var target = e.target.closest('[data-hl-kind="image"], [data-hl-kind="video"]')
        || e.target.closest('[data-hl-kind="heading"], [data-hl-kind="message"], [data-hl-kind="text"], [data-hl-kind="button"]')
        || e.target.closest('[data-hl-item-id], [data-hl-clone-root]')
        || e.target.closest('[data-hl-id]');

      if (target && !target.closest("#hl-bridge-modules")) {
        selectCanvasElement(target, { autoFocusEdit: true, fromClick: true });
      } else {
        hideCanvasToolbar();
      }
    }, true);

    /* Block accidental form submissions inside template during Edit Mode */
    document.addEventListener("submit", function (e) {
      if (!editModeEnabled) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    /* Block middle-click / auxclick navigation on links during Edit Mode */
    document.addEventListener("auxclick", function (e) {
      if (!editModeEnabled) return;
      if (e.target.closest("a, button")) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    /* Keep floating toolbar & upload overlay aligned on scroll / resize */
    var onViewportMove = function () {
      if (selectedElementId && toolbarEl && !toolbarEl.hidden) {
        var node = getNodeById(selectedElementId);
        if (node) positionCanvasToolbar(node);
      }
      repositionProgressOverlay();
    };
    global.addEventListener("scroll", onViewportMove, { passive: true });
    global.addEventListener("resize", onViewportMove, { passive: true });

    /* Forward Ctrl+Z / Ctrl+Y from inside iframe to parent Studio! */
    document.addEventListener("keydown", function (e) {
      if (!editModeEnabled) return;
      if (activeEditingEl) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "shortcut-undo" });
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        postToParent("HEARTLINK_CANVAS_ACTION", { action: "shortcut-redo" });
      }
    });
  }

  function stripUnsafeKeys(value, depth) {
    if (depth > 8 || !value || typeof value !== "object") return value;
    if (Array.isArray(value)) {
      return value.map(function (item) { return stripUnsafeKeys(item, depth + 1); });
    }
    var clean = {};
    Object.keys(value).forEach(function (k) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") return;
      clean[k] = stripUnsafeKeys(value[k], depth + 1);
    });
    return clean;
  }

  /* Message Bus with Parent Studio / Gift Viewer (Same Origin ONLY) */
  global.addEventListener("message", function (event) {
    if (event.origin !== global.location.origin) return;
    var msg = event.data;
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "HEARTLINK_STUDIO_UPDATE" && msg.payload) {
      applyFullState(stripUnsafeKeys(msg.payload, 0));
    } else if (msg.type === "HEARTLINK_MEDIA_PROGRESS") {
      handleMediaProgressMessage(msg);
    } else if (msg.type === "HEARTLINK_FOCUS_ELEMENT" && msg.id) {
      var node = getNodeById(msg.id);
      if (node) {
        try { node.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
        if (isStudioPreview && editModeEnabled) selectCanvasElement(node, { autoFocusEdit: false });
      }
    } else if (msg.type === "HEARTLINK_SET_EDIT_MODE") {
      editModeEnabled = Boolean(msg.enabled);
      document.documentElement.setAttribute("data-hl-edit-mode", editModeEnabled ? "1" : "0");
      if (!editModeEnabled) hideCanvasToolbar();
      if (currentState) applyFullState(currentState);
    }
  });

  function bootBridge() {
    injectBridgeStyles();
    unlockTemplateGatesOnce();
    var schema = discoverTemplateSchema();

    /* Replay payload from window.name ONLY when framed inside a same-origin HeartLink parent */
    try {
      var isSameOriginFramed = false;
      if (global.self !== global.top && global.parent) {
        try {
          isSameOriginFramed = global.parent.location.origin === global.location.origin;
        } catch (crossErr) {
          isSameOriginFramed = false;
        }
      }
      if (isSameOriginFramed && global.name && global.name.indexOf("HEARTLINK_GIFT_PAYLOAD:") === 0) {
        var rawPayload = global.name.slice("HEARTLINK_GIFT_PAYLOAD:".length);
        global.name = "";
        if (rawPayload.length <= 200000) {
          var parsed = JSON.parse(rawPayload);
          if (parsed && typeof parsed === "object") {
            applyFullState(stripUnsafeKeys(parsed, 0));
          }
        }
      } else if (!isSameOriginFramed && global.name && global.name.indexOf("HEARTLINK_GIFT_PAYLOAD:") === 0) {
        global.name = "";
      }
    } catch (e) {}

    postToParent("HEARTLINK_TEMPLATE_READY", { schema: schema });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      global.setTimeout(bootBridge, 120);
    });
  } else {
    global.setTimeout(bootBridge, 120);
  }
  global.addEventListener("load", function () {
    if (!discoveredOnce) bootBridge();
    else {
      postToParent("HEARTLINK_TEMPLATE_READY", { schema: baseSchema });
      if (currentState) applyFullState(currentState);
    }
  });
})(window, document);
