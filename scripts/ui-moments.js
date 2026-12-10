/* ==========================================================================
   HeartLink Phase 1 — Interactive UI Moments Controller
   1. Paper Plane Send Button (Launch Animation + Anti-Double-Click + Real Confirm)
   2. Tailored Skeleton Loaders (Templates, Orders, Dashboard, Lazy Images)
   3. Pull-to-Refresh (Mobile Touch Gesture + Desktop Refresh Pill)
   4. Editorial Template Detail Modal Controller
   Strict CSP Safe (Zero inline scripts/handlers, pure DOM construction)
   ========================================================================== */
(function (global, document) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  function makeSvg(viewBox, paths, className) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    paths.forEach(function (d) {
      var p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  function isEnglish() {
    return document.documentElement.lang === "en";
  }

  /* ========================================================================
     1. Paper Plane Send Controller
     ======================================================================== */
  function enhancePaperPlaneButton(btn) {
    if (!btn || btn.dataset.hlPaperPlaneReady === "1") return btn;
    btn.dataset.hlPaperPlaneReady = "1";
    btn.classList.add("hl-paper-plane-btn");

    var stage = document.createElement("span");
    stage.className = "hl-pp-stage";
    stage.setAttribute("aria-hidden", "true");

    var planeSvg = makeSvg("0 0 24 24", ["M22 2L11 13", "M22 2L15 22l-4-9-9-4 20-7z"], "hl-pp-svg");
    var checkSvg = makeSvg("0 0 24 24", ["M20 6L9 17l-5-5"], "hl-pp-check");
    var trail = document.createElement("span");
    trail.className = "hl-pp-trail";

    stage.append(trail, planeSvg, checkSvg);

    var existingSvg = btn.querySelector("svg.px-icon");
    if (existingSvg && existingSvg.parentNode === btn) {
      btn.replaceChild(stage, existingSvg);
    } else {
      btn.insertBefore(stage, btn.firstChild);
    }

    var labelSpan = btn.querySelector("span:not(.hl-pp-stage):not(.hl-pp-trail)");
    if (labelSpan) {
      btn.dataset.hlDefaultLabel = labelSpan.textContent || "";
    }
    return btn;
  }

  function runPaperPlane(btn, taskFn, options) {
    var opts = options || {};
    if (!btn) return Promise.resolve();
    enhancePaperPlaneButton(btn);
    if (btn.dataset.hlSending === "1") return Promise.resolve();

    btn.dataset.hlSending = "1";
    btn.disabled = true;
    btn.classList.remove("is-sent", "is-error");
    btn.classList.add("is-sending");

    var labelEl = btn.querySelector("span:not(.hl-pp-stage):not(.hl-pp-trail)");
    var origLabel = btn.dataset.hlDefaultLabel || (labelEl ? labelEl.textContent : "");
    if (labelEl) {
      labelEl.textContent = opts.sendingText || (isEnglish() ? "Sending..." : "جاري الإرسال...");
    }

    var minAnimMs = (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) ? 120 : 620;
    var started = Date.now();

    return Promise.resolve().then(function () {
      return typeof taskFn === "function" ? taskFn() : true;
    }).then(function (result) {
      var elapsed = Date.now() - started;
      var wait = Math.max(0, minAnimMs - elapsed);
      return new Promise(function (resolve) {
        global.setTimeout(function () { resolve(result); }, wait);
      });
    }).then(function (result) {
      btn.classList.remove("is-sending");
      btn.classList.add("is-sent");
      if (labelEl) {
        labelEl.textContent = opts.successText || (isEnglish() ? "Sent Successfully ✓" : "تم الإرسال بنجاح ✓");
      }
      if (opts.successToast && global.HeartLinkToast) {
        global.HeartLinkToast.success(opts.successToast, opts.successTitle || "");
      }
      global.setTimeout(function () {
        btn.classList.remove("is-sent");
        btn.disabled = false;
        btn.dataset.hlSending = "0";
        if (labelEl && origLabel) labelEl.textContent = origLabel;
      }, opts.resetMs || 1900);
      return result;
    }).catch(function (err) {
      btn.classList.remove("is-sending");
      btn.classList.add("is-error");
      btn.disabled = false;
      btn.dataset.hlSending = "0";
      if (labelEl && origLabel) labelEl.textContent = origLabel;
      var msg = (err && err.message) || opts.errorToast || (isEnglish() ? "Failed to send. Please try again." : "تعذر الإرسال، يرجى المحاولة مرة أخرى.");
      if (global.HeartLinkToast) {
        global.HeartLinkToast.error(msg, isEnglish() ? "Error" : "تعذر التنفيذ");
      }
      global.setTimeout(function () { btn.classList.remove("is-error"); }, 500);
      throw err;
    });
  }

  /* ========================================================================
     2. Tailored Skeleton Loading Builders
     ======================================================================== */
  function createSkelNode(className) {
    var d = document.createElement("div");
    d.className = "hl-skel " + (className || "");
    d.setAttribute("aria-hidden", "true");
    return d;
  }

  function renderTemplatesSkeleton(gridEl, count) {
    if (!gridEl) return;
    while (gridEl.firstChild) gridEl.removeChild(gridEl.firstChild);
    var total = count || 6;
    for (var i = 0; i < total; i++) {
      var card = document.createElement("div");
      card.className = "hl-skel-demo-card";
      card.setAttribute("aria-hidden", "true");

      var media = createSkelNode("hl-skel-media");
      var body = document.createElement("div");
      body.className = "hl-skel-body";
      body.append(
        createSkelNode("hl-skel-pill"),
        createSkelNode("hl-skel-title"),
        createSkelNode("hl-skel-line"),
        createSkelNode("hl-skel-line hl-skel-line--short"),
        createSkelNode("hl-skel-price")
      );
      var actions = document.createElement("div");
      actions.className = "hl-skel-actions";
      actions.append(createSkelNode("hl-skel-btn"), createSkelNode("hl-skel-btn"));
      body.appendChild(actions);

      card.append(media, body);
      gridEl.appendChild(card);
    }
  }

  function renderOrdersSkeleton(containerEl, count) {
    if (!containerEl) return;
    while (containerEl.firstChild) containerEl.removeChild(containerEl.firstChild);
    var total = count || 3;
    for (var i = 0; i < total; i++) {
      var row = document.createElement("div");
      row.className = "hl-skel-order-card";
      row.setAttribute("aria-hidden", "true");
      var thumb = createSkelNode("hl-skel-thumb");
      var stack = document.createElement("div");
      stack.className = "hl-skel-stack";
      stack.append(createSkelNode("hl-skel-title"), createSkelNode("hl-skel-line hl-skel-line--short"));
      row.append(thumb, stack);
      containerEl.appendChild(row);
    }
  }

  function bindImageSkeleton(imgEl, wrapEl) {
    if (!imgEl || !wrapEl) return;
    if (imgEl.complete && imgEl.naturalWidth > 0) return;
    wrapEl.classList.add("is-img-loading");
    imgEl.classList.add("hl-fade-img");
    var done = function () {
      wrapEl.classList.remove("is-img-loading");
      imgEl.classList.add("is-loaded");
    };
    imgEl.addEventListener("load", done, { once: true });
    imgEl.addEventListener("error", done, { once: true });
  }

  /* ========================================================================
     3. Pull-to-Refresh (Mobile Gesture + Desktop Refresh Button)
     ======================================================================== */
  var ptrState = {
    pulling: false,
    refreshing: false,
    startY: 0,
    startX: 0,
    distance: 0,
    lastRefreshAt: 0,
    indicatorEl: null,
    spinnerEl: null,
    labelEl: null
  };

  var PTR_THRESHOLD = 72;
  var PTR_COOLDOWN_MS = 2800;

  function ensurePtrIndicator() {
    if (ptrState.indicatorEl && document.body.contains(ptrState.indicatorEl)) {
      return ptrState.indicatorEl;
    }
    var el = document.createElement("div");
    el.className = "hl-ptr-indicator";
    el.id = "hl-ptr-indicator";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");

    var spinner = makeSvg("0 0 24 24", ["M21 12a9 9 0 1 1-2.64-6.36", "M21 3v6h-6"], "hl-ptr-spinner");
    var label = document.createElement("span");
    label.textContent = isEnglish() ? "Pull to refresh" : "اسحب للتحديث";

    el.append(spinner, label);
    document.body.appendChild(el);
    ptrState.indicatorEl = el;
    ptrState.spinnerEl = spinner;
    ptrState.labelEl = label;
    return el;
  }

  function canPullNow() {
    var activeView = global.heartlinkCurrentPage || "home";
    if (activeView !== "demo" && activeView !== "new-order" && activeView !== "reviews") return false;
    if (global.scrollY > 2 || (document.documentElement.scrollTop || 0) > 2) return false;
    if (document.body.classList.contains("modal-open")) return false;
    var fs = document.querySelector('#hl-studio-workspace[data-fullscreen="1"]');
    if (fs) return false;
    return true;
  }

  function triggerDataRefresh(sourceBtn) {
    var now = Date.now();
    if (ptrState.refreshing || (now - ptrState.lastRefreshAt < PTR_COOLDOWN_MS)) {
      return Promise.resolve(false);
    }
    ptrState.refreshing = true;
    ptrState.lastRefreshAt = now;

    var indicator = ensurePtrIndicator();
    indicator.classList.remove("is-pulling");
    indicator.classList.add("is-refreshing");
    if (ptrState.labelEl) {
      ptrState.labelEl.textContent = isEnglish() ? "Refreshing live data..." : "جاري تحديث البيانات...";
    }

    if (sourceBtn) {
      sourceBtn.disabled = true;
      sourceBtn.classList.add("is-spinning");
    }

    var activeView = global.heartlinkCurrentPage || "home";
    if (activeView === "demo") {
      var grid = document.querySelector("#demo .demo-grid");
      if (grid) renderTemplatesSkeleton(grid, 6);
    }

    var jobs = [];
    if (global.HeartLinkContent && typeof global.HeartLinkContent.refreshData === "function") {
      jobs.push(Promise.resolve().then(function () { return global.HeartLinkContent.refreshData(); }).catch(function () {}));
    }
    if (global.HeartLinkAccount && typeof global.HeartLinkAccount.refreshData === "function") {
      jobs.push(Promise.resolve().then(function () { return global.HeartLinkAccount.refreshData(); }).catch(function () {}));
    }
    /* Minimum tactile feedback time so skeleton -> content transition feels crisp */
    jobs.push(new Promise(function (resolve) { global.setTimeout(resolve, 480); }));

    return Promise.all(jobs).then(function () {
      ptrState.refreshing = false;
      indicator.classList.remove("is-refreshing");
      indicator.style.opacity = "";
      indicator.style.transform = "";
      if (sourceBtn) {
        sourceBtn.disabled = false;
        sourceBtn.classList.remove("is-spinning");
      }
      if (global.HeartLinkToast) {
        global.HeartLinkToast.success(
          isEnglish() ? "Latest templates & pricing synced." : "تم تحديث القوالب والبيانات بنجاح",
          isEnglish() ? "Updated" : "تم التحديث"
        );
      }
      return true;
    }).catch(function () {
      ptrState.refreshing = false;
      indicator.classList.remove("is-refreshing");
      if (sourceBtn) {
        sourceBtn.disabled = false;
        sourceBtn.classList.remove("is-spinning");
      }
      return false;
    });
  }

  function initPullToRefresh() {
    document.addEventListener("touchstart", function (e) {
      if (ptrState.refreshing || !e.touches || e.touches.length !== 1) return;
      if (!canPullNow()) return;
      ptrState.pulling = true;
      ptrState.startY = e.touches[0].clientY;
      ptrState.startX = e.touches[0].clientX;
      ptrState.distance = 0;
    }, { passive: true });

    document.addEventListener("touchmove", function (e) {
      if (!ptrState.pulling || ptrState.refreshing || !e.touches || e.touches.length !== 1) return;
      var dy = e.touches[0].clientY - ptrState.startY;
      var dx = Math.abs(e.touches[0].clientX - ptrState.startX);
      if (dy <= 0 || dx > dy) {
        ptrState.pulling = false;
        ptrState.distance = 0;
        if (ptrState.indicatorEl) {
          ptrState.indicatorEl.style.opacity = "";
          ptrState.indicatorEl.style.transform = "";
        }
        return;
      }
      var damped = Math.min(110, Math.pow(dy, 0.82));
      ptrState.distance = damped;
      var indicator = ensurePtrIndicator();
      indicator.classList.add("is-pulling");
      var ratio = Math.min(1, damped / PTR_THRESHOLD);
      indicator.style.opacity = String(Math.min(1, ratio * 1.15));
      indicator.style.transform = "translate3d(-50%, " + Math.round(damped - 66) + "px, 0) scale(" + (0.86 + ratio * 0.14).toFixed(3) + ")";
      if (ptrState.spinnerEl) {
        ptrState.spinnerEl.style.transform = "rotate(" + Math.round(ratio * 240) + "deg)";
      }
      if (ptrState.labelEl) {
        ptrState.labelEl.textContent = damped >= PTR_THRESHOLD
          ? (isEnglish() ? "Release to refresh" : "اترك للتحديث الآن")
          : (isEnglish() ? "Pull to refresh" : "اسحب للتحديث");
      }
    }, { passive: true });

    document.addEventListener("touchend", function () {
      if (!ptrState.pulling) return;
      var shouldRefresh = ptrState.distance >= PTR_THRESHOLD;
      ptrState.pulling = false;
      ptrState.distance = 0;
      if (shouldRefresh) {
        triggerDataRefresh(null);
      } else if (ptrState.indicatorEl) {
        ptrState.indicatorEl.classList.remove("is-pulling");
        ptrState.indicatorEl.style.opacity = "";
        ptrState.indicatorEl.style.transform = "";
      }
    }, { passive: true });

    /* Wire Desktop Refresh Buttons */
    document.querySelectorAll('[data-action="refresh-view"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        triggerDataRefresh(btn);
      });
    });
  }

  /* ========================================================================
     4. Editorial Template Detail Modal Controller
     ======================================================================== */
  function openTemplateDetailModal(demoItem) {
    if (!demoItem) return;
    var modal = document.getElementById("template-detail-modal");
    var body = document.getElementById("template-detail-body");
    if (!modal || !body) return;

    while (body.firstChild) body.removeChild(body.firstChild);

    var en = isEnglish();
    var hero = document.createElement("div");
    hero.className = "hl-tpl-detail-hero";

    if (demoItem.cover) {
      var img = document.createElement("img");
      img.src = demoItem.cover;
      img.alt = demoItem.title || "HeartLink Template";
      img.decoding = "async";
      hero.appendChild(img);
    }

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hl-tpl-detail-close";
    closeBtn.setAttribute("aria-label", en ? "Close" : "إغلاق");
    closeBtn.appendChild(makeSvg("0 0 24 24", ["M18 6L6 18", "M6 6l12 12"], ""));
    closeBtn.addEventListener("click", function () {
      if (typeof global.heartlinkSetModalOpen === "function") {
        global.heartlinkSetModalOpen("template-detail-modal", false);
      } else {
        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");
      }
    });
    hero.appendChild(closeBtn);

    var content = document.createElement("div");
    content.className = "hl-tpl-detail-body";

    var metaRow = document.createElement("div");
    metaRow.className = "hl-tpl-detail-meta";
    var tier = document.createElement("span");
    tier.className = "demo-tier-pill" + (demoItem.vip ? " is-vip" : "");
    tier.textContent = demoItem.vip ? (en ? "VIP Edition" : "باقة VIP") : (en ? "Interactive Template" : "قالب تفاعلي");
    metaRow.appendChild(tier);

    if (demoItem.password) {
      var pass = document.createElement("span");
      pass.className = "hl-tpl-spec-chip";
      pass.textContent = "🔐 " + demoItem.password;
      metaRow.appendChild(pass);
    }

    var title = document.createElement("h3");
    title.id = "template-detail-title";
    title.className = "hl-tpl-detail-title";
    title.textContent = demoItem.title || "";

    var desc = document.createElement("p");
    desc.className = "hl-tpl-detail-desc";
    desc.textContent = demoItem.description || "";

    content.append(metaRow, title, desc);

    /* Pricing Glass Showcase inside Detail Modal */
    if (demoItem.pricing && demoItem.pricing.currentPrice) {
      var p = demoItem.pricing;
      var saved = Math.max(0, Number(p.originalPrice || 0) - Number(p.currentPrice || 0));
      var priceBox = document.createElement("div");
      priceBox.className = "demo-price-glass";
      priceBox.style.marginTop = "0";

      var vals = document.createElement("div");
      vals.className = "demo-price-values";
      var curr = document.createElement("span");
      curr.className = "demo-price-current";
      var num = document.createElement("strong");
      num.className = "demo-price-num";
      num.textContent = String(p.currentPrice);
      var unit = document.createElement("span");
      unit.className = "demo-price-currency";
      unit.textContent = en ? "EGP" : (p.currency || "جنيه");
      curr.append(num, unit);

      var old = document.createElement("del");
      old.className = "demo-price-old";
      old.textContent = p.originalPrice + " " + (en ? "EGP" : (p.currency || "جنيه"));
      vals.append(curr, old);
      priceBox.appendChild(vals);

      if (p.discountPercent > 0) {
        var disc = document.createElement("span");
        disc.className = "demo-price-discount";
        disc.textContent = en
          ? ("Save " + p.discountPercent + "% (" + saved + " EGP)")
          : ("خصم " + p.discountPercent + "% • وفّر " + saved + " ج");
        priceBox.appendChild(disc);
      }
      content.appendChild(priceBox);
    }

    /* Editorial Feature Specs */
    var specsWrap = document.createElement("div");
    specsWrap.className = "hl-tpl-detail-specs";
    var specs = en
      ? ["100% Mobile Ready", "Custom Music & Media", "Optional Password Gate", "Custom Link & QR Code"]
      : ["متجاوب 100% مع الموبايل", "صور وفيديوهات وموسيقى خاصة", "حماية اختيارية بكلمة سر", "رابط خاص دائم + QR Code"];
    specs.forEach(function (label) {
      var chip = document.createElement("span");
      chip.className = "hl-tpl-spec-chip";
      chip.textContent = label;
      specsWrap.appendChild(chip);
    });
    content.appendChild(specsWrap);

    /* Action Buttons */
    var actions = document.createElement("div");
    actions.className = "hl-tpl-detail-actions";

    var previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.className = "hl-editorial-btn-ghost";
    previewBtn.textContent = en ? "Live Preview" : "معاينة حية";
    previewBtn.addEventListener("click", function () {
      closeBtn.click();
      if (demoItem.url && typeof global.trackDemoPreview === "function") {
        global.trackDemoPreview(demoItem.url, demoItem);
      }
    });

    var studioBtn = document.createElement("button");
    studioBtn.type = "button";
    studioBtn.className = "hl-editorial-btn-primary";
    studioBtn.textContent = en ? "Customize Now" : "صمّم وعدّل بنفسك";
    studioBtn.addEventListener("click", function () {
      closeBtn.click();
      if (typeof global.heartlinkSelectTemplateForOrder === "function") {
        global.heartlinkSelectTemplateForOrder(demoItem, true, true);
      }
    });

    var directBtn = document.createElement("button");
    directBtn.type = "button";
    directBtn.className = "hl-editorial-btn-ghost";
    directBtn.textContent = en ? "Order via Team" : "تنفيذ بواسطة HeartLink";
    directBtn.addEventListener("click", function () {
      closeBtn.click();
      if (typeof global.heartlinkSelectTemplateForOrder === "function") {
        global.heartlinkSelectTemplateForOrder(demoItem, true, false);
      }
    });

    var shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "hl-editorial-btn-ghost";
    shareBtn.textContent = en ? "Copy Link" : "نسخ رابط القالب";
    shareBtn.addEventListener("click", function () {
      var shareUrl = global.location.origin + "/demo?tpl=" + encodeURIComponent(demoItem.id || "");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).then(function () {
          if (global.HeartLinkToast) {
            global.HeartLinkToast.info(
              en ? "Template link copied to clipboard." : "تم نسخ رابط القالب بنجاح",
              en ? "Copied" : "تم النسخ"
            );
          }
        }).catch(function () {});
      }
    });

    actions.append(studioBtn, previewBtn, directBtn, shareBtn);
    content.appendChild(actions);

    body.append(hero, content);

    if (typeof global.heartlinkSetModalOpen === "function") {
      global.heartlinkSetModalOpen("template-detail-modal", true);
    } else {
      modal.classList.add("active");
      modal.setAttribute("aria-hidden", "false");
    }

    try {
      global.dispatchEvent(new CustomEvent("heartlink:templateview", { detail: { templateId: demoItem.id } }));
    } catch (e) {}
  }

  /* ========================================================================
     5. Initialize Phase 1 Moments
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    initPullToRefresh();

    /* Auto-enhance primary submit buttons with Paper Plane Send */
    var directSubmit = document.querySelector("#heartlink-order-form .order-whatsapp-submit");
    if (directSubmit) enhancePaperPlaneButton(directSubmit);
  });

  global.HeartLinkPaperPlane = Object.freeze({
    enhance: enhancePaperPlaneButton,
    run: runPaperPlane
  });

  global.HeartLinkSkeleton = Object.freeze({
    templatesGrid: renderTemplatesSkeleton,
    ordersList: renderOrdersSkeleton,
    bindImage: bindImageSkeleton
  });

  global.HeartLinkPullRefresh = Object.freeze({
    refresh: triggerDataRefresh
  });

  global.HeartLinkTemplateDetail = Object.freeze({
    open: openTemplateDetailModal
  });
})(window, document);
