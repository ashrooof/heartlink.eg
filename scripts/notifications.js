/* ==========================================================================
   HeartLink Rich Web Push Notifications Engine (OneSignal Web SDK v16)
   Features:
     - Top Native Push Notification-Style Glassmorphism Banner (8s delay)
     - Shows on EVERY visit for non-subscribed & opted-out users (optedIn === false)
     - Zero 5-day localStorage dismissal block; inline guidance when permission === 'denied'
     - Permanent Menu Toggle Button (Enable / Unsubscribe Opt-Out anytime!)
     - Smart Audience Tagging (all_users: true, status: visitor -> vip_client, last_visit)
     - Automatic VIP Upgrade on "اطلب الآن" clicks & Order submissions
   ========================================================================== */
(function (global, document) {
  "use strict";

  /* ========================================================================
     [ONESIGNAL CONFIGURATION]
     ======================================================================== */
  const ONESIGNAL_APP_ID = "ac241bb0-b724-4cca-b29c-237a86a48aa6";
  const ONESIGNAL_SAFARI_WEB_ID = "web.onesignal.auto.4dbe0dd2-36c1-4474-980b-740086f7dd0e";

  const PUSH_CONFIG = {
    appId: String(global.ONESIGNAL_APP_ID || ONESIGNAL_APP_ID || "").trim(),
    safariWebId: ONESIGNAL_SAFARI_WEB_ID,
    softPromptDelayMs: 8000,
    optOutStorageKey: "heartlink_push_opted_out",
    tagsStorageKey: "heartlink_push_tags_v1"
  };

  const DENIED_GUIDE_TEXT =
    "تم حظر الإشعارات من إعدادات المتصفح.. اضغط على علامة الإعدادات بجانب رابط الموقع بالأعلى وفعّل الإشعارات عشان توصلك مفاجآت هيرتي 🩷";

  let oneSignalInstance = null;
  let softPromptEl = null;
  let softPromptGuideEl = null;
  let isToggling = false;

  /* Clean up any legacy 5-day cooldown key from older builds */
  try {
    global.localStorage.removeItem("heartlink_push_dismissed_until");
  } catch (e) {}

  /* ------------------------------------------------------------------------
     1. Smart Audience Tagging State (all_users, status, last_visit)
     ------------------------------------------------------------------------ */
  function getTodayIsoDate() {
    try {
      return new Date().toISOString().slice(0, 10);
    } catch (e) {
      return "";
    }
  }

  function loadSavedTags() {
    const today = getTodayIsoDate();
    let stored = {};
    try {
      const raw = global.localStorage.getItem(PUSH_CONFIG.tagsStorageKey);
      if (raw) stored = JSON.parse(raw) || {};
    } catch (e) {}

    return {
      all_users: "true",
      status: stored.status === "vip_client" ? "vip_client" : "visitor",
      last_visit: today || stored.last_visit || ""
    };
  }

  function persistTags(tags) {
    try {
      global.localStorage.setItem(PUSH_CONFIG.tagsStorageKey, JSON.stringify(tags));
    } catch (e) {}
  }

  function syncTagsToOneSignal(tags) {
    const cleanTags = tags || loadSavedTags();
    persistTags(cleanTags);

    if (oneSignalInstance && oneSignalInstance.User && typeof oneSignalInstance.User.addTags === "function") {
      try {
        oneSignalInstance.User.addTags({
          all_users: "true",
          status: cleanTags.status,
          last_visit: cleanTags.last_visit
        });
      } catch (err) {
        console.warn("[HeartLink Push] Tag sync deferred:", err);
      }
    }
    return cleanTags;
  }

  function markVipClient() {
    const tags = loadSavedTags();
    tags.all_users = "true";
    tags.status = "vip_client";
    tags.last_visit = getTodayIsoDate();
    return syncTagsToOneSignal(tags);
  }

  /* ------------------------------------------------------------------------
     2. Subscription State Helpers (Checks OneSignal optedIn === true/false)
     ------------------------------------------------------------------------ */
  function isLocallyOptedOut() {
    try {
      return global.localStorage.getItem(PUSH_CONFIG.optOutStorageKey) === "1";
    } catch (e) {
      return false;
    }
  }

  function setLocallyOptedOut(flag) {
    try {
      if (flag) global.localStorage.setItem(PUSH_CONFIG.optOutStorageKey, "1");
      else global.localStorage.removeItem(PUSH_CONFIG.optOutStorageKey);
    } catch (e) {}
  }

  function getBrowserPermission() {
    if (typeof global.Notification === "undefined") return "unsupported";
    return global.Notification.permission || "default";
  }

  function isUserSubscribed() {
    if (
      oneSignalInstance &&
      oneSignalInstance.User &&
      oneSignalInstance.User.PushSubscription &&
      typeof oneSignalInstance.User.PushSubscription.optedIn === "boolean"
    ) {
      return oneSignalInstance.User.PushSubscription.optedIn === true && getBrowserPermission() === "granted";
    }
    if (isLocallyOptedOut()) return false;
    return getBrowserPermission() === "granted";
  }

  function updateMenuToggleButtons() {
    const perm = getBrowserPermission();
    const subscribed = isUserSubscribed();
    const buttons = document.querySelectorAll('[data-push-toggle="true"]');

    buttons.forEach(function (btn) {
      const titleEl = btn.querySelector("[data-push-title]");
      const subEl = btn.querySelector("[data-push-sub]");
      const pillEl = btn.querySelector("[data-push-pill]");

      btn.classList.toggle("is-subscribed", subscribed);
      btn.classList.toggle("is-blocked", !subscribed && perm === "denied");
      btn.setAttribute("aria-pressed", String(subscribed));

      if (subscribed) {
        if (titleEl) titleEl.textContent = "الإشعارات مفعّلة";
        if (subEl) subEl.textContent = "اضغط لإلغاء تفعيل الإشعارات";
        if (pillEl) pillEl.textContent = "إلغاء التفعيل";
      } else if (perm === "denied") {
        if (titleEl) titleEl.textContent = "الإشعارات محظورة";
        if (subEl) subEl.textContent = "فعّلها من إعدادات المتصفح";
        if (pillEl) pillEl.textContent = "محظورة";
      } else {
        if (titleEl) titleEl.textContent = "تفعيل الإشعارات";
        if (subEl) subEl.textContent = "أحدث القوالب والعروض الحصرية";
        if (pillEl) pillEl.textContent = "تفعيل";
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. OneSignal v16 SDK Initialization
     ------------------------------------------------------------------------ */
  function isValidAppId(id) {
    return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim());
  }

  function initOneSignalSdk() {
    const appId = PUSH_CONFIG.appId;
    if (!isValidAppId(appId)) return;

    global.OneSignalDeferred = global.OneSignalDeferred || [];
    global.OneSignalDeferred.push(async function (OneSignal) {
      try {
        await OneSignal.init({
          appId: appId,
          safari_web_id: PUSH_CONFIG.safariWebId,
          serviceWorkerPath: "/OneSignalSDKWorker.js",
          serviceWorkerParam: { scope: "/push/onesignal/" },
          notifyButton: { enable: false },
          autoPrompt: false
        });
        oneSignalInstance = OneSignal;
        syncTagsToOneSignal(loadSavedTags());
        updateMenuToggleButtons();

        if (OneSignal.Notifications && typeof OneSignal.Notifications.addEventListener === "function") {
          OneSignal.Notifications.addEventListener("permissionChange", function (granted) {
            if (granted) {
              setLocallyOptedOut(false);
              hideSoftPrompt();
              syncTagsToOneSignal(loadSavedTags());
            }
            updateMenuToggleButtons();
          });
        }

        if (
          OneSignal.User &&
          OneSignal.User.PushSubscription &&
          typeof OneSignal.User.PushSubscription.addEventListener === "function"
        ) {
          OneSignal.User.PushSubscription.addEventListener("change", function () {
            if (isUserSubscribed()) hideSoftPrompt();
            updateMenuToggleButtons();
          });
        }
      } catch (err) {
        console.warn("[HeartLink Push] OneSignal init warning:", err);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Enable / Unsubscribe Actions (with inline Denied Guidance inside Card)
     ------------------------------------------------------------------------ */
  function notifyViaHearty(text, happy) {
    if (!global.Hearty) return;
    if (happy && typeof global.Hearty.setMood === "function") {
      global.Hearty.setMood("happy", { durationMs: 3000, returnTo: "idle" });
      if (typeof global.Hearty.burstHearts === "function") global.Hearty.burstHearts(6);
    }
    if (typeof global.Hearty.say === "function") {
      global.Hearty.say(text, 5200);
    }
  }

  function showDeniedGuidanceInPrompt() {
    const banner = buildSoftPrompt();
    if (softPromptGuideEl) {
      softPromptGuideEl.textContent = DENIED_GUIDE_TEXT;
      softPromptGuideEl.classList.add("is-visible");
    }
    global.requestAnimationFrame(function () {
      banner.classList.add("is-visible");
      banner.setAttribute("aria-hidden", "false");
    });
  }

  async function enablePush() {
    if (isToggling) return false;
    const perm = getBrowserPermission();

    if (perm === "unsupported") {
      notifyViaHearty("متصفحك الحالي لا يدعم إشعارات الويب، جرّب فتح الموقع من Chrome أو Safari 💖", false);
      return false;
    }

    if (perm === "denied") {
      showDeniedGuidanceInPrompt();
      updateMenuToggleButtons();
      return false;
    }

    isToggling = true;
    let granted = false;

    try {
      setLocallyOptedOut(false);
      if (oneSignalInstance && oneSignalInstance.Notifications) {
        if (perm !== "granted") {
          await oneSignalInstance.Notifications.requestPermission();
        }
        if (
          oneSignalInstance.User &&
          oneSignalInstance.User.PushSubscription &&
          typeof oneSignalInstance.User.PushSubscription.optIn === "function"
        ) {
          await oneSignalInstance.User.PushSubscription.optIn();
        }
        granted =
          isUserSubscribed() ||
          Boolean(oneSignalInstance.Notifications.permission) ||
          getBrowserPermission() === "granted";
      } else if (typeof global.Notification !== "undefined" && typeof global.Notification.requestPermission === "function") {
        const result = perm === "granted" ? "granted" : await global.Notification.requestPermission();
        granted = result === "granted";
      }
    } catch (err) {
      console.warn("[HeartLink Push] Enable error:", err);
    } finally {
      isToggling = false;
    }

    updateMenuToggleButtons();

    if (granted) {
      hideSoftPrompt();
      syncTagsToOneSignal(loadSavedTags());
      notifyViaHearty("تم تفعيل الإشعارات بنجاح! 💖 استعد لأحدث القوالب والعروض ✨", true);
    } else if (getBrowserPermission() === "denied") {
      showDeniedGuidanceInPrompt();
    } else {
      hideSoftPrompt();
    }

    return granted;
  }

  async function disablePush() {
    if (isToggling) return false;
    isToggling = true;

    try {
      setLocallyOptedOut(true);
      if (
        oneSignalInstance &&
        oneSignalInstance.User &&
        oneSignalInstance.User.PushSubscription &&
        typeof oneSignalInstance.User.PushSubscription.optOut === "function"
      ) {
        await oneSignalInstance.User.PushSubscription.optOut();
      }
    } catch (err) {
      console.warn("[HeartLink Push] Opt-out error:", err);
    } finally {
      isToggling = false;
    }

    hideSoftPrompt();
    updateMenuToggleButtons();
    notifyViaHearty("تم إلغاء تفعيل الإشعارات. تقدر ترجع تفعّلها في أي وقت من القائمة 💖", false);
    return true;
  }

  async function togglePush() {
    if (isUserSubscribed()) {
      return disablePush();
    }
    return enablePush();
  }

  /* ------------------------------------------------------------------------
     5. Top Native Push Notification-Style Glassmorphism Banner (Every Visit!)
     Shows after 8s whenever optedIn === false (never blocked by 5-day cache)
     ------------------------------------------------------------------------ */
  function shouldShowSoftPrompt() {
    if (getBrowserPermission() === "unsupported") return false;
    return !isUserSubscribed();
  }

  function hideSoftPrompt() {
    if (!softPromptEl) return;
    softPromptEl.classList.remove("is-visible");
    softPromptEl.setAttribute("aria-hidden", "true");
    if (softPromptGuideEl) {
      softPromptGuideEl.classList.remove("is-visible");
    }
  }

  function buildSoftPrompt() {
    if (softPromptEl) return softPromptEl;

    const banner = document.createElement("aside");
    banner.id = "hearty-push-prompt";
    banner.className = "hearty-push-prompt";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "إشعار تفعيل تنبيهات HeartLink");
    banner.setAttribute("aria-hidden", "true");

    /* Native Notification Top Meta Strip */
    const metaBar = document.createElement("div");
    metaBar.className = "hearty-push-meta";

    const appBadge = document.createElement("span");
    appBadge.className = "hearty-push-app";
    appBadge.innerHTML = '<span class="hearty-push-live-dot" aria-hidden="true"></span> HeartLink • إشعار جديد';

    const metaRight = document.createElement("div");
    metaRight.className = "hearty-push-meta-right";

    const nowLabel = document.createElement("span");
    nowLabel.className = "hearty-push-time";
    nowLabel.textContent = "الآن";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hearty-push-close";
    closeBtn.setAttribute("aria-label", "إغلاق إشعار التفعيل");
    closeBtn.innerHTML =
      '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">' +
        '<path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/>' +
      "</svg>";
    closeBtn.addEventListener("click", hideSoftPrompt);

    metaRight.append(nowLabel, closeBtn);
    metaBar.append(appBadge, metaRight);

    /* Main Notification Content Row */
    const topRow = document.createElement("div");
    topRow.className = "hearty-push-top";

    const avatarBox = document.createElement("div");
    avatarBox.className = "hearty-push-avatar";
    avatarBox.setAttribute("aria-hidden", "true");
    if (global.Hearty && typeof global.Hearty.createSvg === "function") {
      avatarBox.innerHTML = global.Hearty.createSvg("hPush", "hearty-svg--avatar", "happy");
    } else {
      avatarBox.textContent = "💖";
    }

    const copyWrap = document.createElement("div");
    copyWrap.className = "hearty-push-copy";

    const text = document.createElement("p");
    text.className = "hearty-push-text";
    text.textContent = "خلّي هيرتي يفاجئك! 💖 فعّل الإشعارات عشان تشوف أحدث القوالب والعروض الحصرية أول ما تنزل.";

    copyWrap.appendChild(text);
    topRow.append(avatarBox, copyWrap);

    /* Inline Browser-Blocked Guidance Alert (Shown when clicked while permission === 'denied') */
    const guideEl = document.createElement("div");
    guideEl.id = "hearty-push-guide";
    guideEl.className = "hearty-push-guide";
    guideEl.setAttribute("role", "alert");
    guideEl.textContent = DENIED_GUIDE_TEXT;

    /* Action Buttons Row */
    const actions = document.createElement("div");
    actions.className = "hearty-push-actions";

    const enableBtn = document.createElement("button");
    enableBtn.type = "button";
    enableBtn.id = "hearty-push-enable-btn";
    enableBtn.className = "hearty-push-btn hearty-push-btn--primary";
    enableBtn.textContent = "فعّل الإشعارات ✨";
    enableBtn.addEventListener("click", function () {
      enableBtn.disabled = true;
      enablePush().finally(function () {
        enableBtn.disabled = false;
      });
    });

    const laterBtn = document.createElement("button");
    laterBtn.type = "button";
    laterBtn.id = "hearty-push-later-btn";
    laterBtn.className = "hearty-push-btn hearty-push-btn--later";
    laterBtn.textContent = "لاحقاً";
    laterBtn.addEventListener("click", hideSoftPrompt);

    actions.append(enableBtn, laterBtn);
    banner.append(metaBar, topRow, guideEl, actions);
    document.body.appendChild(banner);

    softPromptEl = banner;
    softPromptGuideEl = guideEl;
    return banner;
  }

  function showSoftPrompt(force) {
    if (!force && !shouldShowSoftPrompt()) return false;
    const banner = buildSoftPrompt();
    global.requestAnimationFrame(function () {
      banner.classList.add("is-visible");
      banner.setAttribute("aria-hidden", "false");
    });
    return true;
  }

  /* ------------------------------------------------------------------------
     6. Bind Menu Toggle Buttons & VIP Client Tagging Hooks
     ------------------------------------------------------------------------ */
  function bindInteractiveHooks() {
    document.addEventListener("click", function (event) {
      const pushToggle = event.target && event.target.closest
        ? event.target.closest('[data-push-toggle="true"]')
        : null;
      if (pushToggle) {
        event.preventDefault();
        togglePush();
        return;
      }

      const orderTrigger = event.target && event.target.closest
        ? event.target.closest('[data-scroll-to="new-order"], .demo-btn-order, #order-self-design-whatsapp-btn, .bottom-nav-item.is-order-pill')
        : null;
      if (orderTrigger) {
        markVipClient();
      }
    }, true);

    const orderForm = document.getElementById("heartlink-order-form");
    if (orderForm) {
      orderForm.addEventListener("submit", function () {
        markVipClient();
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. Initialize & Expose Public API (window.HeartLinkPush)
     ------------------------------------------------------------------------ */
  function initHeartLinkNotifications() {
    syncTagsToOneSignal(loadSavedTags());
    initOneSignalSdk();
    bindInteractiveHooks();
    updateMenuToggleButtons();

    /* On EVERY visit, wait 8s then check optedIn === true/false */
    global.setTimeout(function () {
      if (shouldShowSoftPrompt()) {
        showSoftPrompt(false);
      }
    }, PUSH_CONFIG.softPromptDelayMs);

    global.HeartLinkPush = {
      prompt: function () { return showSoftPrompt(true); },
      hide: hideSoftPrompt,
      enable: enablePush,
      disable: disablePush,
      toggle: togglePush,
      isSubscribed: isUserSubscribed,
      markVipClient: markVipClient,
      syncTags: syncTagsToOneSignal,
      getTags: loadSavedTags,
      refreshButtons: updateMenuToggleButtons,
      config: PUSH_CONFIG
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHeartLinkNotifications);
  } else {
    initHeartLinkNotifications();
  }
})(window, document);
