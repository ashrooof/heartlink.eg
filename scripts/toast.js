/* ==========================================================================
   HeartLink Unified Toast Notification Engine (UI Moments Style)
   - Strict CSP Safe (Pure DOM APIs, zero innerHTML)
   - Accessible (aria-live, keyboard-dismissible, auto-dismiss w/ hover pause)
   - Semantic Types: success | error | info | promo | notification
   - Supports RTL (Arabic) & LTR (English) across index.html & admin.html
   ========================================================================== */
(function (global, document) {
  "use strict";

  var MAX_VISIBLE = 4;
  var DEFAULT_DURATION = 3800;
  var regionEl = null;

  var ICON_PATHS = {
    success: "M20 6L9 17l-5-5",
    error: "M12 8v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
    info: "M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z",
    promo: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
    notification: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
  };

  function createSvg(pathD, size) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(size || 18));
    svg.setAttribute("height", String(size || 18));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", pathD);
    svg.appendChild(path);
    return svg;
  }

  function ensureRegion() {
    if (regionEl && document.body.contains(regionEl)) return regionEl;
    var existing = document.getElementById("hl-toast-region");
    if (existing) {
      regionEl = existing;
      return regionEl;
    }
    regionEl = document.createElement("div");
    regionEl.id = "hl-toast-region";
    regionEl.className = "hl-toast-region";
    regionEl.setAttribute("role", "region");
    regionEl.setAttribute("aria-live", "polite");
    regionEl.setAttribute("aria-label", "إشعارات HeartLink");
    document.body.appendChild(regionEl);
    return regionEl;
  }

  function dismissToast(el) {
    if (!el || el.dataset.dismissed === "1") return;
    el.dataset.dismissed = "1";
    el.classList.remove("is-visible");
    el.classList.add("is-leaving");
    global.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 300);
  }

  function show(input) {
    if (!document.body) return null;
    var opts = typeof input === "string" ? { message: input, type: "info" } : (input || {});
    var type = ICON_PATHS[opts.type] ? opts.type : "info";
    var title = String(opts.title || "").trim();
    var message = String(opts.message || "").trim();
    if (!title && !message) return null;

    var duration = typeof opts.duration === "number" && opts.duration >= 1200
      ? opts.duration
      : DEFAULT_DURATION;

    var region = ensureRegion();
    while (region.children.length >= MAX_VISIBLE) {
      dismissToast(region.firstElementChild);
      if (region.firstElementChild) region.removeChild(region.firstElementChild);
    }

    var toast = document.createElement("div");
    toast.className = "hl-toast hl-toast--" + type;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.style.setProperty("--hl-toast-duration", duration + "ms");

    var iconWrap = document.createElement("span");
    iconWrap.className = "hl-toast-icon";
    iconWrap.appendChild(createSvg(ICON_PATHS[type], 18));

    var content = document.createElement("div");
    content.className = "hl-toast-content";
    if (title) {
      var titleEl = document.createElement("strong");
      titleEl.className = "hl-toast-title";
      titleEl.textContent = title;
      content.appendChild(titleEl);
    }
    if (message) {
      var msgEl = document.createElement("span");
      msgEl.className = "hl-toast-msg";
      msgEl.textContent = message;
      content.appendChild(msgEl);
    }

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hl-toast-close";
    closeBtn.setAttribute("aria-label", document.documentElement.lang === "en" ? "Close notification" : "إغلاق الإشعار");
    closeBtn.appendChild(createSvg("M18 6L6 18M6 6l12 12", 14));
    closeBtn.addEventListener("click", function () {
      dismissToast(toast);
    });

    var progress = document.createElement("div");
    progress.className = "hl-toast-progress";
    progress.setAttribute("aria-hidden", "true");
    var bar = document.createElement("div");
    bar.className = "hl-toast-progress-bar";
    progress.appendChild(bar);

    toast.append(iconWrap, content, closeBtn, progress);
    region.appendChild(toast);

    global.requestAnimationFrame(function () {
      toast.classList.add("is-visible");
    });

    var remaining = duration;
    var startedAt = Date.now();
    var timerId = global.setTimeout(function () {
      dismissToast(toast);
    }, remaining);

    toast.addEventListener("mouseenter", function () {
      global.clearTimeout(timerId);
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
    });

    toast.addEventListener("mouseleave", function () {
      startedAt = Date.now();
      global.clearTimeout(timerId);
      timerId = global.setTimeout(function () {
        dismissToast(toast);
      }, remaining);
    });

    return toast;
  }

  var api = Object.freeze({
    show: show,
    dismiss: dismissToast,
    success: function (message, title) {
      return show({ type: "success", title: title || "", message: message });
    },
    error: function (message, title) {
      return show({ type: "error", title: title || "", message: message, duration: 4800 });
    },
    info: function (message, title) {
      return show({ type: "info", title: title || "", message: message });
    },
    promo: function (message, title) {
      return show({ type: "promo", title: title || "", message: message, duration: 4400 });
    },
    notification: function (message, title) {
      return show({ type: "notification", title: title || "", message: message, duration: 5000 });
    }
  });

  global.HeartLinkToast = api;
})(window, document);
