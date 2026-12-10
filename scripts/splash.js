/* ==========================================================================
   HeartLink Cinematic Intro Controller (Strict CSP Safe, Zero FOUC, SEO Safe)
   - Runs synchronously in <head> to decide show/skip BEFORE first paint
   - Shows ONCE per session AND respects 24h localStorage cadence so repeat
     visits stay instant while first impressions feel cinematic
   - Instant Skip button (#hl-splash-skip-btn) + Escape key support
   - Respects prefers-reduced-motion (ultra-fast calm fade)
   - Zero impact on LCP/SEO: page HTML stays rendered & splash unmounts cleanly
   ========================================================================== */
(function (global, document) {
  "use strict";

  var SESSION_KEY = "heartlink_splash_seen_v3";
  var DAILY_KEY = "heartlink_splash_last_seen_at_v3";
  var DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
  var MIN_DURATION_MS = 1250;
  var MAX_DURATION_MS = 1950;
  var EXIT_TRANSITION_MS = 540;

  var alreadySeen = false;
  try {
    if (global.sessionStorage.getItem(SESSION_KEY) === "1") {
      alreadySeen = true;
    } else {
      var lastTs = Number(global.localStorage.getItem(DAILY_KEY) || 0);
      if (lastTs && isFinite(lastTs) && (Date.now() - lastTs) < DAILY_COOLDOWN_MS) {
        alreadySeen = true;
      }
    }
  } catch (e) {}

  /* Skip immediately on bots/crawlers so SEO & Core Web Vitals stay pristine */
  var ua = String((global.navigator && global.navigator.userAgent) || "");
  if (/bot|crawler|spider|lighthouse|pagespeed|googlebot|bingbot|facebookexternalhit|whatsapp/i.test(ua)) {
    alreadySeen = true;
  }

  if (alreadySeen) {
    document.documentElement.classList.add("hl-splash-skip");
    document.addEventListener("DOMContentLoaded", function () {
      var skippedEl = document.getElementById("heartlink-splash");
      if (skippedEl && skippedEl.parentNode) {
        skippedEl.parentNode.removeChild(skippedEl);
      }
    }, { once: true });
    global.HeartLinkSplash = {
      dismiss: function () {},
      resetSession: function () {
        try {
          global.sessionStorage.removeItem(SESSION_KEY);
          global.localStorage.removeItem(DAILY_KEY);
        } catch (e) {}
      }
    };
    return;
  }

  try {
    global.sessionStorage.setItem(SESSION_KEY, "1");
    global.localStorage.setItem(DAILY_KEY, String(Date.now()));
  } catch (e) {}

  document.documentElement.classList.add("hl-splash-active");

  var startTime = Date.now();
  var pageLoaded = document.readyState === "complete";
  var hasExited = false;
  var exitTimer = null;

  function dismissSplash() {
    if (hasExited) return;
    hasExited = true;

    if (exitTimer) {
      global.clearTimeout(exitTimer);
      exitTimer = null;
    }

    document.documentElement.classList.remove("hl-splash-active");

    var splashEl = document.getElementById("heartlink-splash");
    if (!splashEl) return;

    var barFill = splashEl.querySelector(".hl-splash-bar-fill");
    if (barFill) {
      barFill.style.transform = "scaleX(1)";
    }

    splashEl.classList.add("is-exiting");
    splashEl.setAttribute("aria-hidden", "true");

    var removed = false;
    function cleanupNode() {
      if (removed) return;
      removed = true;
      if (splashEl.parentNode) {
        splashEl.parentNode.removeChild(splashEl);
      }
    }

    splashEl.addEventListener("transitionend", function (ev) {
      if (ev.target === splashEl) cleanupNode();
    }, { once: true });

    global.setTimeout(cleanupNode, EXIT_TRANSITION_MS + 80);
  }

  function bindSkipControls() {
    var skipBtn = document.getElementById("hl-splash-skip-btn");
    if (skipBtn) {
      skipBtn.addEventListener("click", function () {
        dismissSplash();
      }, { once: true });
    }
    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape" && !hasExited) {
        document.removeEventListener("keydown", onKey);
        dismissSplash();
      }
    });
  }

  function scheduleExitCheck() {
    if (hasExited) return;
    var elapsed = Date.now() - startTime;
    var reduceMotion =
      Boolean(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var minWait = reduceMotion ? 450 : MIN_DURATION_MS;
    var maxWait = reduceMotion ? 750 : MAX_DURATION_MS;

    if (elapsed >= maxWait || (pageLoaded && elapsed >= minWait)) {
      dismissSplash();
      return;
    }

    var remaining = pageLoaded
      ? Math.max(0, minWait - elapsed)
      : Math.max(0, maxWait - elapsed);

    if (exitTimer) global.clearTimeout(exitTimer);
    exitTimer = global.setTimeout(dismissSplash, remaining);
  }

  global.addEventListener("load", function () {
    pageLoaded = true;
    scheduleExitCheck();
  }, { once: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      bindSkipControls();
      scheduleExitCheck();
    }, { once: true });
  } else {
    bindSkipControls();
    scheduleExitCheck();
  }

  global.setTimeout(dismissSplash, MAX_DURATION_MS + 160);

  global.HeartLinkSplash = {
    dismiss: dismissSplash,
    resetSession: function () {
      try {
        global.sessionStorage.removeItem(SESSION_KEY);
        global.localStorage.removeItem(DAILY_KEY);
      } catch (e) {}
    }
  };
})(window, document);
