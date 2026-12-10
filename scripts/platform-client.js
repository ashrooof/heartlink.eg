/* ==========================================================================
   HeartLink Platform Client Engine
   Connects strictly to Server-Enforced APIs:
     - /api/commerce  (Live Dynamic Pricing, Promo Validation, Checkout Finalization, Abandoned Checkout)
     - /api/growth    (Customer Portal Overview, Available Coupons, Notification Center)
     - /api/analytics (Deduplicated Template Analytics Events)
     - /api/domains   (Custom Domain Binding, Live DNS Check & Vercel SSL Status)
   Strict CSP Safe: Pure DOM APIs (document.createElement + textContent), zero innerHTML.
   ========================================================================== */
(function (global, document) {
  "use strict";

  var SESSION_STORAGE_KEY = "heartlink_session_id_v1";
  var ABANDONED_STORAGE_KEY = "heartlink_abn_session_v1";

  var state = {
    pricing: null,
    appliedCoupon: null,
    priceBreakdown: null,
    portalData: null,
    portalLoaded: false,
    portalLoading: false,
    abandonedTimer: null,
    abandonedSessionId: ""
  };

  function isEn() {
    return Boolean(global.HeartLinkI18n && global.HeartLinkI18n.isEnglish());
  }

  function t(key, fallback) {
    if (global.HeartLinkI18n && typeof global.HeartLinkI18n.t === "function") {
      return global.HeartLinkI18n.t(key, fallback);
    }
    return fallback || key;
  }

  function fmtPrice(val) {
    if (global.HeartLinkI18n && typeof global.HeartLinkI18n.formatPrice === "function") {
      return global.HeartLinkI18n.formatPrice(val);
    }
    return Math.round(Number(val || 0)) + " جنيه";
  }

  function fmtDate(val, withTime) {
    if (global.HeartLinkI18n && typeof global.HeartLinkI18n.formatDate === "function") {
      return global.HeartLinkI18n.formatDate(val, withTime);
    }
    try { return new Date(val).toLocaleString("ar-EG"); } catch (e) { return "—"; }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function getOrCreateSessionId(key, prefix) {
    try {
      var cur = global.sessionStorage.getItem(key);
      if (cur && cur.length >= 8) return cur;
      var next = (prefix || "hl_") + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
      global.sessionStorage.setItem(key, next);
      return next;
    } catch (e) {
      return (prefix || "hl_") + Date.now().toString(36);
    }
  }

  function getAuthToken() {
    try {
      if (!global.HeartLinkUsersFirebase) return Promise.resolve("");
      var auth = global.HeartLinkUsersFirebase.getAuth();
      if (!auth || !auth.currentUser || typeof auth.currentUser.getIdToken !== "function") {
        return Promise.resolve("");
      }
      return auth.currentUser.getIdToken(false).catch(function () { return ""; });
    } catch (e) {
      return Promise.resolve("");
    }
  }

  function apiRequest(url, options) {
    var opts = options || {};
    return getAuthToken().then(function (token) {
      var headers = Object.assign({}, opts.headers || {});
      if (opts.body && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }
      if (token) {
        headers["Authorization"] = "Bearer " + token;
      }
      return fetch(url, {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      }).then(function (res) {
        return res.json().catch(function () { return { ok: false, error: "Invalid server response" }; }).then(function (data) {
          return { status: res.status, ok: res.ok && data && data.ok !== false, data: data || {} };
        });
      });
    }).catch(function () {
      return { status: 0, ok: false, data: { ok: false, error: isEn() ? "Network error" : "تعذر الاتصال بالخادم حالياً" } };
    });
  }

  function copyStr(str, toastMsg) {
    if (!str) return;
    var done = function () {
      if (global.HeartLinkToast) {
        global.HeartLinkToast.info(toastMsg || (isEn() ? "Copied to clipboard!" : "تم النسخ بنجاح"), isEn() ? "Copied" : "تم النسخ");
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(done).catch(function () {});
    }
  }

  /* ========================================================================
     1. Live Dynamic Pricing Sync (/api/commerce?action=pricing)
     ======================================================================== */
  function syncDynamicPricing() {
    return apiRequest("/api/commerce?action=pricing").then(function (res) {
      if (!res.ok || !res.data || !res.data.pricing) return;
      state.pricing = res.data.pricing;
      if (global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.applyServerPricing === "function") {
        global.HeartLinkStudioConfig.applyServerPricing(res.data.pricing);
      }
      if (global.HeartLinkContent && typeof global.HeartLinkContent.renderDemos === "function") {
        global.HeartLinkContent.renderDemos();
      }
      renderDirectPromoBox();
    });
  }

  /* ========================================================================
     2. Template Analytics Event Tracker (/api/analytics)
     ======================================================================== */
  function trackTemplateEvent(eventName, templateId, category) {
    if (!templateId || !/^tpl-([1-9]|[1-9][0-9])$/.test(templateId)) return;
    var sid = getOrCreateSessionId(SESSION_STORAGE_KEY, "an_");
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: eventName,
        templateId: templateId,
        category: category || "other",
        sessionId: sid
      })
    }).catch(function () {});
  }

  /* ========================================================================
     3. Promo Engine & Server-Verified Price Summary (Order Form)
     ======================================================================== */
  function getSelectedDirectTemplateId() {
    var sel = document.getElementById("order-template-select");
    return (sel && sel.value && /^tpl-\d+$/.test(sel.value)) ? sel.value : "tpl-24";
  }

  function createSvgIcon(symbolId) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "px-icon px-icon--sm");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#" + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function validateCouponCode(codeRaw, silent) {
    var code = String(codeRaw || "").trim().toUpperCase();
    if (!code) return Promise.resolve({ ok: false, data: { valid: false } });
    return apiRequest("/api/commerce", {
      method: "POST",
      body: {
        action: "validate_coupon",
        code: code,
        templateId: getSelectedDirectTemplateId(),
        packageId: "featured",
        orderMode: "by-heartlink"
      }
    }).then(function (res) {
      if (res.ok && res.data && res.data.valid) {
        state.appliedCoupon = res.data.coupon;
        state.priceBreakdown = res.data.priceBreakdown;
        renderDirectPromoBox();
        if (!silent && global.HeartLinkToast) {
          global.HeartLinkToast.promo(
            isEn() ? ("Discount applied: " + res.data.coupon.labelEn) : ("تم تفعيل الكوبون: " + res.data.coupon.labelAr),
            isEn() ? "Promo Applied" : "تم تطبيق الكوبون"
          );
        }
        scheduleAbandonedTrack("coupon_applied");
      } else {
        state.appliedCoupon = null;
        state.priceBreakdown = (res.data && res.data.priceBreakdown) || null;
        renderDirectPromoBox();
      }
      return res;
    });
  }

  function getLocalItemPrices(tplId) {
    var cfg = global.HeartLinkStudioConfig;
    var tplP = (state.pricing && state.pricing.templates && state.pricing.templates[tplId]) ||
      (cfg && typeof cfg.getTemplatePricing === "function" ? cfg.getTemplatePricing(tplId) : null);
    if (tplP && tplP.currentPrice) {
      return { originalPrice: Number(tplP.originalPrice || tplP.currentPrice), offerPrice: Number(tplP.currentPrice) };
    }
    return { originalPrice: 499, offerPrice: 350 };
  }

  function renderDirectPromoBox() {
    var mount = document.getElementById("hl-direct-promo-mount");
    if (!mount) return;
    clearNode(mount);

    var tplId = getSelectedDirectTemplateId();
    var localP = getLocalItemPrices(tplId);
    var breakdown = state.priceBreakdown || {
      originalPrice: localP.originalPrice,
      offerPrice: localP.offerPrice,
      couponDiscount: 0,
      finalPrice: localP.offerPrice
    };

    var box = el("div", "hl-promo-box");
    var label = el("label", "hl-promo-heading");
    label.style.display = "inline-flex";
    label.style.alignItems = "center";
    label.style.gap = "8px";
    label.style.fontWeight = "700";
    label.style.fontSize = "0.88rem";
    label.setAttribute("for", "hl-direct-coupon-input");
    label.append(
      createSvgIcon("px-award"),
      el("span", "", isEn() ? "Promo Code & Order Summary" : "كود الخصم وملخص السعر")
    );

    var row = el("div", "hl-promo-input-row");
    var input = document.createElement("input");
    input.id = "hl-direct-coupon-input";
    input.type = "text";
    input.className = "hl-promo-input";
    input.maxLength = 32;
    input.dir = isEn() ? "ltr" : "auto";
    input.placeholder = t("couponPlaceholder", "أدخل كود الخصم");
    input.value = state.appliedCoupon ? state.appliedCoupon.code : "";
    if (state.appliedCoupon) input.readOnly = true;

    var applyBtn = el("button", "hl-promo-apply-btn", state.appliedCoupon ? t("couponRemove", "إزالة") : t("couponApply", "تطبيق الكوبون"));
    applyBtn.type = "button";

    var feedback = el("div", "hl-promo-feedback");
    if (state.appliedCoupon) {
      feedback.classList.add("is-ok");
      feedback.textContent = isEn()
        ? ("Coupon " + state.appliedCoupon.code + " applied (" + state.appliedCoupon.labelEn + ")")
        : ("تم تطبيق الكوبون " + state.appliedCoupon.code + " (" + state.appliedCoupon.labelAr + ")");
    }

    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        applyBtn.click();
      }
    });

    applyBtn.addEventListener("click", function () {
      if (state.appliedCoupon) {
        state.appliedCoupon = null;
        state.priceBreakdown = null;
        renderDirectPromoBox();
        if (global.HeartLinkToast) {
          global.HeartLinkToast.info(isEn() ? "Promo code removed." : "تم إزالة كود الخصم.");
        }
        return;
      }
      var code = String(input.value || "").trim().toUpperCase();
      if (!code) {
        feedback.className = "hl-promo-feedback is-err";
        feedback.textContent = isEn() ? "Please enter a promo code." : "يرجى إدخال كود الكوبون أولاً.";
        return;
      }
      applyBtn.disabled = true;
      applyBtn.textContent = isEn() ? "Checking..." : "جاري التحقق...";
      apiRequest("/api/commerce", {
        method: "POST",
        body: {
          action: "validate_coupon",
          code: code,
          templateId: getSelectedDirectTemplateId(),
          packageId: "featured",
          orderMode: "by-heartlink"
        }
      }).then(function (res) {
        applyBtn.disabled = false;
        if (res.ok && res.data && res.data.valid) {
          state.appliedCoupon = res.data.coupon;
          state.priceBreakdown = res.data.priceBreakdown;
          renderDirectPromoBox();
          if (global.HeartLinkToast) {
            global.HeartLinkToast.promo(
              isEn() ? ("Discount applied: " + res.data.coupon.labelEn) : ("تم تفعيل الكوبون: " + res.data.coupon.labelAr),
              isEn() ? "Promo Applied" : "تم تطبيق الكوبون"
            );
          }
          scheduleAbandonedTrack("coupon_applied");
        } else {
          state.appliedCoupon = null;
          state.priceBreakdown = (res.data && res.data.priceBreakdown) || null;
          applyBtn.textContent = t("couponApply", "تطبيق الكوبون");
          var reason = isEn()
            ? ((res.data && (res.data.reasonEn || res.data.error)) || "Invalid promo code.")
            : ((res.data && (res.data.reasonAr || res.data.error)) || "الكوبون غير صالح.");
          feedback.className = "hl-promo-feedback is-err";
          feedback.textContent = reason;
          if (global.HeartLinkToast) global.HeartLinkToast.error(reason, isEn() ? "Invalid Code" : "كوبون غير صالح");
        }
      });
    });

    row.append(input, applyBtn);

    var summary = el("div", "hl-price-summary-rows");
    var rOrig = el("div", "hl-price-summary-row");
    rOrig.append(el("span", "", t("priceOriginal", "السعر الأساسي")), el("del", "", fmtPrice(breakdown.originalPrice)));
    var rOffer = el("div", "hl-price-summary-row");
    rOffer.append(el("span", "", t("priceOffer", "سعر القالب")), el("strong", "", fmtPrice(breakdown.offerPrice)));
    summary.append(rOrig, rOffer);

    if (breakdown.couponDiscount > 0) {
      var rDisc = el("div", "hl-price-summary-row is-discount");
      rDisc.append(el("span", "", t("priceCouponDiscount", "خصم الكوبون")), el("strong", "", "- " + fmtPrice(breakdown.couponDiscount)));
      summary.append(rDisc);
    }

    var rTotal = el("div", "hl-price-summary-row is-total");
    rTotal.append(el("span", "", t("priceFinal", "الإجمالي النهائي")), el("strong", "", fmtPrice(breakdown.finalPrice)));
    summary.append(rTotal);

    /* Consent Checkbox for Abandoned Checkout Privacy-First Reminders */
    var consentLabel = el("label", "");
    consentLabel.style.display = "flex";
    consentLabel.style.alignItems = "center";
    consentLabel.style.gap = "8px";
    consentLabel.style.fontSize = "0.75rem";
    consentLabel.style.opacity = "0.85";
    consentLabel.style.cursor = "pointer";
    var consentCheck = document.createElement("input");
    consentCheck.type = "checkbox";
    consentCheck.id = "hl-abandoned-consent";
    consentLabel.append(
      consentCheck,
      el("span", "", isEn() ? "Allow one helpful reminder if I leave before finishing (Privacy Policy)" : "موافق على إرسال تذكير لطيف إذا لم أُكمل الطلب (وفق سياسة الخصوصية)")
    );

    box.append(label, row, feedback, summary, consentLabel);
    mount.appendChild(box);
  }

  /* Hook into Direct Order Paper Plane Submit -> Finalizes Coupon, Analytics & Verified Price Line */
  global.heartlinkBeforeDirectOrderSend = function (payload) {
    var activeCode = state.appliedCoupon ? state.appliedCoupon.code : "";
    return apiRequest("/api/commerce", {
      method: "POST",
      body: {
        action: "complete_checkout",
        orderMode: "by-heartlink",
        templateId: payload.templateId || getSelectedDirectTemplateId(),
        packageId: "featured",
        couponCode: activeCode,
        abandonedSessionId: state.abandonedSessionId
      }
    }).then(function (res) {
      if (res.ok && res.data && res.data.priceSnapshot) {
        var ps = res.data.priceSnapshot;
        return "الإجمالي المؤكد: " + ps.finalPrice + " جنيه" +
          (ps.couponDiscount && ps.coupon ? (" (بعد خصم " + ps.couponDiscount + " ج بكوبون " + ps.coupon.code + ")") : "");
      }
      if (activeCode && res.data && res.data.error && global.HeartLinkToast) {
        global.HeartLinkToast.error(res.data.error, isEn() ? "Coupon Notice" : "تنبيه الكوبون");
        state.appliedCoupon = null;
        state.priceBreakdown = null;
        renderDirectPromoBox();
      }
      return "";
    });
  };

  /* Hook for Studio Gift Created -> Finalizes Coupon & Abandoned Session */
  global.heartlinkOnStudioOrderCreated = function (giftRecord) {
    if (!giftRecord || !giftRecord.slug) return Promise.resolve();
    return apiRequest("/api/commerce", {
      method: "POST",
      body: {
        action: "complete_checkout",
        orderMode: "self-design",
        templateId: giftRecord.templateId || "tpl-1",
        packageId: giftRecord.packageId || "featured",
        couponCode: state.appliedCoupon ? state.appliedCoupon.code : "",
        abandonedSessionId: state.abandonedSessionId
      }
    }).then(function () {
      state.portalLoaded = false;
    });
  };

  /* ========================================================================
     4. Abandoned Checkout Tracking & Recovery
     ======================================================================== */
  function scheduleAbandonedTrack(stageName) {
    if (state.abandonedTimer) global.clearTimeout(state.abandonedTimer);
    state.abandonedTimer = global.setTimeout(function () {
      state.abandonedSessionId = getOrCreateSessionId(ABANDONED_STORAGE_KEY, "abn_");
      var consentEl = document.getElementById("hl-abandoned-consent");
      var namesEl = document.getElementById("order-gift-names");
      var selfActive = !document.getElementById("order-panel-self-design")?.hidden;
      apiRequest("/api/commerce", {
        method: "POST",
        body: {
          action: "track_abandoned",
          sessionId: state.abandonedSessionId,
          templateId: getSelectedDirectTemplateId(),
          packageId: "featured",
          orderMode: selfActive ? "self-design" : "by-heartlink",
          stage: stageName || "form_started",
          customerName: (namesEl && namesEl.value) || "",
          consentReminder: Boolean(consentEl && consentEl.checked),
          source: document.referrer ? "referral" : "direct"
        }
      });
    }, 1800);
  }

  function checkAbandonedRecoveryUrl() {
    try {
      var sp = new URLSearchParams(global.location.search || "");
      var sid = sp.get("recover");
      var sig = sp.get("sig");
      if (!sid || !sig) return;
      apiRequest("/api/commerce?action=recover_checkout&sessionId=" + encodeURIComponent(sid) + "&sig=" + encodeURIComponent(sig))
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.session) return;
          var s = res.data.session;
          state.abandonedSessionId = s.sessionId;
          var banner = document.getElementById("hl-abandoned-banner");
          if (banner) {
            clearNode(banner);
            banner.append(
              el("span", "", isEn() ? "✨ Welcome back! Your unfinished gift order is ready to continue." : "✨ أهلاً بعودتك! تم استرجاع اختيارات طلبك غير المكتمل لتكمله فوراً."),
              el("strong", "", s.templateId)
            );
            banner.hidden = false;
          }
          if (typeof global.heartlinkSelectTemplateForOrder === "function") {
            global.heartlinkSelectTemplateForOrder({ id: s.templateId }, true, s.orderMode === "self-design");
          }
          if (global.HeartLinkToast) {
            global.HeartLinkToast.info(isEn() ? "Restored your checkout progress." : "تم استرجاع خطوات طلبك بنجاح ✨");
          }
        });
    } catch (e) {}
  }

  /* ========================================================================
     5. Customer Portal (Overview, Notification Inbox, Custom Domains)
     ======================================================================== */
  function updateUnreadBadges(unreadCount) {
    var count = Math.max(0, Number(unreadCount || 0));
    document.querySelectorAll(".hl-acc-unread-dot").forEach(function (dot) {
      dot.textContent = count > 9 ? "9+" : String(count);
      dot.hidden = count === 0;
    });
    var pillBadge = document.getElementById("hl-portal-notif-count");
    if (pillBadge) {
      pillBadge.textContent = String(count);
      pillBadge.hidden = count === 0;
    }
  }

  function loadCustomerPortal(force) {
    if (state.portalLoading) return Promise.resolve();
    if (state.portalLoaded && !force) return Promise.resolve();
    var user = global.HeartLinkAccount && typeof global.HeartLinkAccount.getCurrentUser === "function"
      ? global.HeartLinkAccount.getCurrentUser()
      : null;
    if (!user) return Promise.resolve();

    state.portalLoading = true;
    return apiRequest("/api/growth?action=portal").then(function (res) {
      state.portalLoading = false;
      if (!res.ok || !res.data || !res.data.portal) return;
      state.portalData = res.data.portal;
      state.portalLoaded = true;
      renderCustomerPortalPanels(res.data.portal);
      updateUnreadBadges(res.data.portal.unreadCount || 0);
    });
  }

  function renderCustomerPortalPanels(p) {
    var en = isEn();

    /* 1. Overview KPIs + Available Coupons + Recent Notifications */
    var ovHost = document.getElementById("hl-portal-overview-body");
    if (ovHost) {
      clearNode(ovHost);
      var kpiGrid = el("div", "hl-portal-kpi-grid");
      kpiGrid.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
      [
        { label: en ? "My Gifts" : "هداياي", val: String(p.giftsCount || 0) },
        { label: en ? "Notifications" : "إشعارات جديدة", val: String(p.unreadCount || 0) },
        { label: en ? "Domains" : "النطاقات الخاصة", val: String((p.domains || []).length) }
      ].forEach(function (item) {
        var card = el("div", "hl-portal-kpi");
        card.append(el("span", "", item.label), el("strong", "", item.val));
        kpiGrid.appendChild(card);
      });
      ovHost.appendChild(kpiGrid);

      if (Array.isArray(p.coupons) && p.coupons.length) {
        var cTitle = el("h6", "", en ? "Available Promo Codes" : "الكوبونات المتاحة لك");
        cTitle.style.margin = "8px 0";
        cTitle.style.fontSize = "0.84rem";
        ovHost.appendChild(cTitle);
        p.coupons.forEach(function (c) {
          var row = el("div", "hl-notif-item");
          var b = el("div", "hl-notif-body");
          var valTxt = c.discountType === "percent" ? (c.discountValue + "%") : fmtPrice(c.discountValue);
          b.append(
            el("strong", "", c.code + (c.personal ? (en ? " (Personal)" : " (خاص بك)") : "")),
            el("small", "", (en ? "Discount: " : "الخصم: ") + valTxt + (c.minOrderAmount ? (" • " + (en ? "Min: " : "حد أدنى: ") + fmtPrice(c.minOrderAmount)) : ""))
          );
          var cp = el("button", "hl-desktop-refresh-btn", en ? "Copy" : "نسخ");
          cp.type = "button";
          cp.addEventListener("click", function () { copyStr(c.code); });
          row.append(b, cp);
          ovHost.appendChild(row);
        });
      }

      var recentTitle = el("h6", "", en ? "Recent Notifications" : "آخر الإشعارات");
      recentTitle.style.margin = "8px 0";
      recentTitle.style.fontSize = "0.84rem";
      ovHost.appendChild(recentTitle);
      var recentNotifs = (p.notifications || []).slice(0, 3);
      if (!recentNotifs.length) {
        ovHost.appendChild(el("p", "", en ? "No activity yet — start crafting your first gift!" : "لا توجد إشعارات بعد — ابدأ بتصميم أول هدية الآن ✨"));
      } else {
        recentNotifs.forEach(function (n) {
          var row = el("div", "hl-notif-item");
          var b = el("div", "hl-notif-body");
          b.append(el("strong", "", en ? (n.titleEn || n.titleAr) : n.titleAr), el("small", "", fmtDate(n.createdAt, true)));
          row.appendChild(b);
          ovHost.appendChild(row);
        });
      }
    }

    /* 2. Notification Center Inbox */
    var inboxHost = document.getElementById("hl-portal-notifications-list");
    if (inboxHost) {
      clearNode(inboxHost);
      var notifs = p.notifications || [];
      if (notifs.length && p.unreadCount > 0) {
        var markAllBtn = el("button", "hl-desktop-refresh-btn", en ? "Mark all as read ✓" : "تحديد الكل كمقروء ✓");
        markAllBtn.type = "button";
        markAllBtn.style.marginBottom = "10px";
        markAllBtn.addEventListener("click", function () {
          apiRequest("/api/growth", { method: "POST", body: { action: "mark_notifications_read", notificationId: "all" } })
            .then(function () { loadCustomerPortal(true); });
        });
        inboxHost.appendChild(markAllBtn);
      }
      if (!notifs.length) {
        inboxHost.appendChild(el("p", "", en ? "No notifications yet." : "لا توجد إشعارات جديدة حالياً."));
      } else {
        notifs.forEach(function (n) {
          var row = el("div", "hl-notif-item" + (n.read ? "" : " is-unread"));
          var b = el("div", "hl-notif-body");
          b.append(
            el("strong", "", en ? (n.titleEn || n.titleAr) : n.titleAr),
            el("p", "", en ? (n.messageEn || n.messageAr) : n.messageAr),
            el("small", "", fmtDate(n.createdAt, true))
          );
          if (!n.read) {
            var readBtn = el("button", "hl-desktop-refresh-btn", en ? "Read" : "تمت القراءة");
            readBtn.type = "button";
            readBtn.addEventListener("click", function () {
              apiRequest("/api/growth", { method: "POST", body: { action: "mark_notifications_read", notificationId: n.id } })
                .then(function () { loadCustomerPortal(true); });
            });
            row.append(b, readBtn);
          } else {
            row.appendChild(b);
          }
          inboxHost.appendChild(row);
        });
      }
    }

    /* 3. Custom Domains Panel */
    var domHost = document.getElementById("hl-portal-domains-body");
    if (domHost) {
      clearNode(domHost);
      var form = el("form", "hl-ref-box");
      form.append(
        el("strong", "", en ? "🌐 Connect a Custom Domain to Your Gift" : "🌐 ربط نطاق خاص بهديتك أو دعوتك المميزة"),
        el("small", "", en ? "Bind your own domain (e.g. omar-retaj.com) with live DNS & SSL verification." : "اربط دومين خاص بك مع التحقق الفعلي من الملكية وDNS وشهادة SSL.")
      );
      var domRow = el("div", "hl-promo-input-row");
      var domInput = document.createElement("input");
      domInput.type = "text";
      domInput.dir = "ltr";
      domInput.required = true;
      domInput.className = "hl-ref-link-input";
      domInput.placeholder = "gift.yourdomain.com";
      var slugInput = document.createElement("input");
      slugInput.type = "text";
      slugInput.dir = "ltr";
      slugInput.required = true;
      slugInput.className = "hl-ref-link-input";
      slugInput.placeholder = en ? "Your gift slug (e.g. ahmed-sara)" : "رابط هديتك (slug مثال: ahmed-sara)";
      var bindBtn = el("button", "hl-promo-apply-btn", en ? "Bind Domain" : "بدء الربط");
      bindBtn.type = "submit";
      domRow.append(domInput, slugInput, bindBtn);
      form.appendChild(domRow);

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        bindBtn.disabled = true;
        apiRequest("/api/domains", {
          method: "POST",
          body: { action: "register", domain: domInput.value.trim(), slug: slugInput.value.trim() }
        }).then(function (res) {
          bindBtn.disabled = false;
          if (res.ok) {
            if (global.HeartLinkToast) global.HeartLinkToast.success(en ? "Domain registered! Follow DNS instructions below." : "تم تسجيل النطاق! أضف سجلات DNS الظاهرة بالأسفل ثم اضغط تحقق.");
            loadCustomerPortal(true);
          } else if (global.HeartLinkToast) {
            global.HeartLinkToast.error((res.data && res.data.error) || "تعذر تسجيل النطاق");
          }
        });
      });
      domHost.appendChild(form);

      (p.domains || []).forEach(function (d) {
        var card = el("div", "hl-domain-card");
        var head = el("div", "hl-domain-card-head");
        head.append(
          el("strong", "", d.domain + " → /" + d.slug),
          el("span", "hl-domain-status-pill" + (d.status === "active" ? " is-done" : " is-pending"), d.status)
        );
        var dnsBox = el("div", "hl-domain-dns-box");
        dnsBox.textContent =
          "1) TXT  | Host: " + d.txtHost + "  | Value: " + d.txtToken + "\n" +
          "2) " + d.dnsTargetType + "   | Host: " + d.domain + "  | Value: " + d.dnsTargetValue + "\n" +
          "SSL Status: " + d.sslStatus + (d.lastError ? ("\nNote: " + d.lastError) : "");

        var acts = el("div", "hl-promo-input-row");
        var verBtn = el("button", "hl-promo-apply-btn", en ? "Verify DNS & SSL" : "فحص DNS و SSL الآن");
        verBtn.type = "button";
        verBtn.addEventListener("click", function () {
          verBtn.disabled = true;
          apiRequest("/api/domains", { method: "POST", body: { action: "verify", domain: d.domain } })
            .then(function (res) {
              verBtn.disabled = false;
              if (res.ok && res.data && res.data.record) {
                var st = res.data.record.status;
                if (global.HeartLinkToast) {
                  if (st === "active") global.HeartLinkToast.success(en ? "Domain & SSL active!" : "تم تفعيل النطاق وشهادة SSL بنجاح! 🎉");
                  else global.HeartLinkToast.info(res.data.record.lastError || st);
                }
                loadCustomerPortal(true);
              }
            });
        });
        var rmBtn = el("button", "hl-desktop-refresh-btn", en ? "Detach" : "فصل النطاق");
        rmBtn.type = "button";
        rmBtn.addEventListener("click", function () {
          apiRequest("/api/domains", { method: "POST", body: { action: "remove", domain: d.domain } })
            .then(function (res) {
              if (res.ok) {
                if (global.HeartLinkToast) global.HeartLinkToast.info(en ? "Domain detached." : "تم فصل النطاق بنجاح.");
                loadCustomerPortal(true);
              }
            });
        });
        acts.append(verBtn, rmBtn);
        card.append(head, dnsBox, acts);
        domHost.appendChild(card);
      });
    }
  }

  function bindPortalSubtabs() {
    var modal = document.getElementById("account-modal");
    if (!modal) return;
    modal.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-portal-tab]");
      if (!btn) return;
      var target = btn.getAttribute("data-portal-tab");
      modal.querySelectorAll("[data-portal-tab]").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-portal-tab") === target);
      });
      var allPanels = modal.querySelectorAll(".hl-acc-tab-panel");
      allPanels.forEach(function (panel) {
        var pid = panel.id || "";
        var match = pid === "hl-tab-panel-" + target;
        panel.hidden = !match;
        panel.classList.toggle("is-active", match);
      });
      if (target === "overview" || target === "notifications" || target === "domains") {
        loadCustomerPortal(false);
      }
    });
  }

  /* ========================================================================
     6. Initialize Platform Client
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    checkAbandonedRecoveryUrl();
    renderDirectPromoBox();
    bindPortalSubtabs();
    syncDynamicPricing();

    global.addEventListener("heartlink:ordertemplatechange", function () {
      if (state.appliedCoupon && state.appliedCoupon.code) {
        validateCouponCode(state.appliedCoupon.code, true);
      } else {
        state.priceBreakdown = null;
        renderDirectPromoBox();
      }
    });

    var tplSelect = document.getElementById("order-template-select");
    if (tplSelect) {
      tplSelect.addEventListener("change", function () {
        if (state.appliedCoupon && state.appliedCoupon.code) {
          validateCouponCode(state.appliedCoupon.code, true);
        } else {
          state.priceBreakdown = null;
          renderDirectPromoBox();
        }
        trackTemplateEvent("select", tplSelect.value, "");
        scheduleAbandonedTrack("template_selected");
      });
    }
    var directForm = document.getElementById("heartlink-order-form");
    if (directForm) {
      directForm.addEventListener("input", function () {
        scheduleAbandonedTrack("form_filling");
      });
    }

    global.addEventListener("heartlink:langchange", function () {
      renderDirectPromoBox();
      if (state.portalData) renderCustomerPortalPanels(state.portalData);
    });

    global.addEventListener("heartlink:authchange", function (ev) {
      var user = ev && ev.detail && ev.detail.user;
      if (user) {
        loadCustomerPortal(true);
      } else {
        state.portalData = null;
        state.portalLoaded = false;
        updateUnreadBadges(0);
      }
    });

    global.addEventListener("heartlink:templateview", function (ev) {
      var id = ev && ev.detail && ev.detail.templateId;
      if (id) trackTemplateEvent("view", id, "");
    });

    if (typeof global.trackDemoPreview === "function") {
      var origPreview = global.trackDemoPreview;
      global.trackDemoPreview = function (url, meta) {
        if (meta && meta.id) trackTemplateEvent("preview", meta.id, meta.category || "");
        return origPreview.apply(this, arguments);
      };
    }
  });

  global.HeartLinkPlatform = Object.freeze({
    syncPricing: syncDynamicPricing,
    loadPortal: loadCustomerPortal,
    trackEvent: trackTemplateEvent,
    apiRequest: apiRequest
  });
})(window, document);
