/* ==========================================================================
   HeartLink Fluid Tab Indicator Engine (v101)
   - Smooth gliding luminous background pill across Account ("حسابي"),
     Storefront filter chips, and Admin Panel ("لوحة الإدارة") tab bars.
   - RTL & LTR native (uses offsetParent coordinate space: offsetLeft/offsetTop),
     supports horizontal scroll, multi-row wrap, vertical sidebars, modals,
     resize, language switch, and prefers-reduced-motion.
   - Strict CSP Safe (zero inline handlers or inline scripts).
   ========================================================================== */
(function (global, document) {
  "use strict";

  var instances = [];

  var TARGET_CONFIGS = [
    /* Customer Account ("حسابي") & Storefront */
    {
      selector: ".hl-portal-nav-pills",
      itemSelector: ".hl-portal-pill",
      activeSelector: ".hl-portal-pill.is-active",
      variant: "rose",
      mode: "pill",
      radius: "999px",
      scrollIntoView: true
    },
    {
      selector: ".hl-quick-cards-row",
      itemSelector: ".hl-quick-card",
      activeSelector: ".hl-quick-card.is-active",
      variant: "halo",
      mode: "halo",
      radius: "18px",
      scrollIntoView: false
    },
    {
      selector: "#demo .filter-chips",
      itemSelector: ".filter-chip",
      activeSelector: ".filter-chip.is-active",
      variant: "rose",
      mode: "pill",
      radius: "999px",
      scrollIntoView: true
    },
    /* Floating Bottom Navigation Docks (Desktop & Mobile) */
    {
      selector: "#desktop-bottom-dock",
      itemSelector: ".desktop-nav-link",
      activeSelector: ".desktop-nav-link.is-active",
      variant: "dock-glass",
      mode: "pill",
      radius: "999px",
      scrollIntoView: false,
      fixedPosition: true
    },
    {
      selector: "#site-bottom-nav",
      itemSelector: ".bottom-nav-item",
      activeSelector: ".bottom-nav-item.is-active",
      variant: "dock-glass",
      mode: "pill",
      radius: "999px",
      scrollIntoView: false,
      fixedPosition: true
    },
    /* Admin Panel ("لوحة الإدارة") */
    {
      selector: ".hl-topbar-switcher",
      itemSelector: ".hl-tool-switch-btn",
      activeSelector: ".hl-tool-switch-btn.is-active",
      variant: "admin-primary",
      mode: "pill",
      radius: "10px",
      scrollIntoView: true
    },
    {
      selector: ".hl-sidebar-tool-switcher",
      itemSelector: ".hl-tool-switch-btn",
      activeSelector: ".hl-tool-switch-btn.is-active",
      variant: "admin-primary",
      mode: "pill",
      radius: "10px",
      scrollIntoView: false
    },
    {
      selector: ".hl-ent-tabs-scroll",
      itemSelector: ".hl-lock-admin-filter-btn",
      activeSelector: ".hl-lock-admin-filter-btn.is-active",
      variant: "admin-pill",
      mode: "pill",
      radius: "11px",
      scrollIntoView: true
    },
    {
      selector: ".hl-lock-admin-status-tabs",
      itemSelector: ".hl-lock-admin-filter-btn",
      activeSelector: ".hl-lock-admin-filter-btn.is-active",
      variant: "admin-pill",
      mode: "pill",
      radius: "11px",
      scrollIntoView: true
    },
    {
      selector: ".hl-mobile-subnav",
      itemSelector: ".hl-mobile-subnav-btn",
      activeSelector: ".hl-mobile-subnav-btn.is-active",
      variant: "admin-primary",
      mode: "pill",
      radius: "10px",
      scrollIntoView: false
    },
    {
      selector: "#hl-site-sidebar-nav",
      itemSelector: ".nav-btn",
      activeSelector: ".nav-btn.active",
      variant: "admin-vertical",
      mode: "pill",
      radius: "14px",
      scrollIntoView: false
    },
    {
      selector: "#hl-enterprise-sidebar-nav",
      itemSelector: ".hl-lock-admin-stat",
      activeSelector: ".hl-lock-admin-stat.is-active",
      variant: "admin-vertical",
      mode: "pill",
      radius: "15px",
      scrollIntoView: false
    }
  ];

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function measureRelativeBox(container, target) {
    if (target.offsetParent === container) {
      return {
        x: target.offsetLeft,
        y: target.offsetTop,
        w: target.offsetWidth,
        h: target.offsetHeight
      };
    }
    var cRect = container.getBoundingClientRect();
    var tRect = target.getBoundingClientRect();
    var cStyle = global.getComputedStyle(container);
    var borderLeft = parseFloat(cStyle.borderLeftWidth) || 0;
    var borderTop = parseFloat(cStyle.borderTopWidth) || 0;
    return {
      x: (tRect.left - cRect.left - borderLeft) + container.scrollLeft,
      y: (tRect.top - cRect.top - borderTop) + container.scrollTop,
      w: tRect.width,
      h: tRect.height
    };
  }

  function createInstance(container, config) {
    if (!container || container.dataset.hlFluidTabsInit === "1") return null;
    container.dataset.hlFluidTabsInit = "1";

    container.classList.add("hl-fluid-tabs-ready", "hl-fluid-tabs--" + config.mode);
    if (config.fixedPosition) {
      container.classList.add("hl-fluid-tabs--fixed");
    }

    var indicator = document.createElement("span");
    indicator.className = "hl-fluid-tab-indicator hl-fluid-tab-indicator--" + config.variant;
    indicator.setAttribute("aria-hidden", "true");
    container.insertBefore(indicator, container.firstChild);

    var inst = {
      container: container,
      config: config,
      indicator: indicator,
      hasPainted: false,
      lastActive: null,
      rafId: 0
    };

    function positionIndicator(instant) {
      if (!container.isConnected) return;
      var activeEl = container.querySelector(config.activeSelector);
      if (!activeEl || !isElementVisible(container) || !isElementVisible(activeEl)) {
        indicator.style.opacity = "0";
        return;
      }

      var box = measureRelativeBox(container, activeEl);
      if (box.w <= 0 || box.h <= 0) {
        indicator.style.opacity = "0";
        return;
      }

      var useInstant = Boolean(instant || !inst.hasPainted);
      if (useInstant) {
        indicator.classList.add("is-instant");
      }

      var computedRadius = global.getComputedStyle(activeEl).borderRadius;
      indicator.style.setProperty("--hl-tab-x", Math.round(box.x * 10) / 10 + "px");
      indicator.style.setProperty("--hl-tab-y", Math.round(box.y * 10) / 10 + "px");
      indicator.style.setProperty("--hl-tab-w", Math.round(box.w * 10) / 10 + "px");
      indicator.style.setProperty("--hl-tab-h", Math.round(box.h * 10) / 10 + "px");
      indicator.style.setProperty("--hl-tab-r", computedRadius && computedRadius !== "0px" ? computedRadius : config.radius);
      indicator.style.opacity = "1";

      if (useInstant) {
        void indicator.offsetWidth;
        global.requestAnimationFrame(function () {
          indicator.classList.remove("is-instant");
        });
      } else if (config.scrollIntoView && inst.lastActive && inst.lastActive !== activeEl) {
        try {
          activeEl.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
        } catch (e) {}
      }

      inst.hasPainted = true;
      inst.lastActive = activeEl;
    }

    function schedulePosition(instant) {
      if (inst.rafId) global.cancelAnimationFrame(inst.rafId);
      inst.rafId = global.requestAnimationFrame(function () {
        inst.rafId = 0;
        positionIndicator(instant);
      });
    }

    inst.sync = schedulePosition;

    /* Watch active class/aria changes inside the tab bar */
    if (global.MutationObserver) {
      var mo = new MutationObserver(function () {
        schedulePosition(false);
      });
      mo.observe(container, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["class", "aria-selected", "hidden", "style"]
      });
    }

    /* Watch container resize (viewport resize, font swaps, sidebar toggle) */
    if (global.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        schedulePosition(!inst.hasPainted);
      });
      ro.observe(container);
    }

    /* Also sync on direct click so transitions feel ultra-responsive */
    container.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest(config.itemSelector)) {
        schedulePosition(false);
      }
    });

    instances.push(inst);
    schedulePosition(true);
    return inst;
  }

  function attachAll() {
    TARGET_CONFIGS.forEach(function (cfg) {
      document.querySelectorAll(cfg.selector).forEach(function (node) {
        createInstance(node, cfg);
      });
    });
  }

  function syncAll(instant) {
    instances.forEach(function (inst) {
      if (inst && typeof inst.sync === "function") {
        inst.sync(Boolean(instant));
      }
    });
  }

  function watchVisibilityContainers() {
    if (!global.MutationObserver) return;
    var watchedIds = [
      "account-modal",
      "hl-account-modal",
      "hl-account-user-view",
      "demo",
      "hl-lock-admin-app",
      "hl-lock-admin-sidebar",
      "hl-tool-gifts-panel",
      "hl-tool-site-panel",
      "hl-tool-studio-orders-panel",
      "hl-tool-enterprise-panel",
      "hl-ent-workspace"
    ];
    watchedIds.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var mo = new MutationObserver(function () {
        global.setTimeout(function () { syncAll(true); }, 36);
        global.setTimeout(function () { syncAll(true); }, 180);
      });
      mo.observe(el, { attributes: true, attributeFilter: ["class", "hidden", "aria-hidden", "style"] });
    });
  }

  function init() {
    attachAll();
    watchVisibilityContainers();

    var resizeTimer = 0;
    global.addEventListener("resize", function () {
      global.clearTimeout(resizeTimer);
      resizeTimer = global.setTimeout(function () { syncAll(true); }, 80);
    });

    global.addEventListener("heartlink:langchange", function () {
      global.setTimeout(function () { syncAll(true); }, 40);
      global.setTimeout(function () { syncAll(true); }, 160);
    });

    global.addEventListener("heartlink:viewchange", function () {
      global.setTimeout(function () { syncAll(false); }, 24);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { syncAll(true); }).catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.HeartLinkFluidTabs = Object.freeze({
    attach: attachAll,
    syncAll: syncAll
  });
})(window, document);
