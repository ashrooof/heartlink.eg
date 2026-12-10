/* ==========================================================================
   HeartLink UI Controller — Full 9-View Navigation, More Menu, Theme Engine,
   Search, Live Preview Modal, WhatsApp Order System & PWA Install
   100% Compatible with Firebase Realtime Database (site-content.js)
   ========================================================================== */
(function (global, document) {
  "use strict";

  const HEARTLINK_SITE_META = {
    defaultTitle: "HeartLink",
    pages: {
      home: "HeartLink",
      demo: "القوالب",
      "new-order": "اطلب الآن",
      reviews: "آراء العملاء",
      details: "المميزات",
      steps: "خطوات الطلب",
      rewards: "المكافآت",
      faq: "الأسئلة الشائعة",
      contact: "تواصل معنا"
    }
  };

  /* All 9 Dedicated Views — Zero Original Content Removed */
  const VALID_VIEWS = ["home", "demo", "new-order", "reviews", "details", "steps", "rewards", "faq", "contact"];
  const MORE_SUBVIEWS = ["details", "steps", "rewards", "faq", "contact"];

  const THEME_ORDER = ["light", "dark"];
  const THEME_STORAGE_KEY = "heartlinkTheme_v2";
  const THEME_CONFIG = {
    light: { label: "فاتح", icon: "#px-moon", metaColor: "#FAF9F6" },
    dark: { label: "داكن", icon: "#px-sun", metaColor: "#111113" }
  };

  let currentTheme = "light";
  let currentView = "home";
  let activeCategoryFilter = "all";
  let activeSearchQuery = "";
  let heartlinkOrderTemplates = [];
  let heartlinkSelectedTemplate = null;
  let heartlinkOrderMode = "by-heartlink";
  let heartlinkDeferredInstallPrompt = null;

  global.heartlinkCurrentPage = "home";

  function heartlinkSafeHttpsUrl(value) {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw || raw.length > 2048) return "";
    if (raw.charAt(0) === "/" && raw.charAt(1) !== "/") {
      try {
        return new URL(raw, global.location.origin).href;
      } catch (e) {
        return "";
      }
    }
    try {
      const parsed = new URL(raw);
      return (parsed.protocol === "https:" || parsed.origin === global.location.origin || (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))) ? parsed.href : "";
    } catch (e) {
      return "";
    }
  }
  global.heartlinkSafeHttpsUrl = heartlinkSafeHttpsUrl;

  function setHeartLinkPageMeta(pageKey) {
    const key = pageKey || "home";
    document.title = HEARTLINK_SITE_META.pages[key] || HEARTLINK_SITE_META.defaultTitle;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute("href", key === "home" ? "https://heartlinkeg.com/" : "https://heartlinkeg.com/" + key);
    }
  }
  global.setHeartLinkPageMeta = setHeartLinkPageMeta;
  global.handleScroll = function () {};

  function normalizeViewKey(value) {
    const clean = String(value || "").trim().replace(/^[/#]+|\/+$/g, "").toLowerCase();
    return VALID_VIEWS.includes(clean) ? clean : "";
  }

  function getViewFromLocation() {
    const fromHash = normalizeViewKey(window.location.hash);
    if (fromHash) return fromHash;
    const fromPath = normalizeViewKey(window.location.pathname);
    if (fromPath) return fromPath;
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = normalizeViewKey(params.get("section") || params.get("tab"));
      if (fromQuery) return fromQuery;
    } catch (e) {}
    return "home";
  }

  /* ========================================================================
     1. Theme Switcher (Dark Night Purple -> Light -> Seasonal Burgundy)
     ======================================================================== */
  function applyTheme(themeName, persist) {
    const valid = THEME_CONFIG[themeName] ? themeName : "light";
    currentTheme = valid;
    const cfg = THEME_CONFIG[valid];

    document.documentElement.setAttribute("data-theme", valid);
    document.body.classList.toggle("light-mode", valid === "light");

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", cfg.metaColor);

    const iconUse = document.getElementById("theme-icon-use");
    if (iconUse) {
      iconUse.setAttribute("href", cfg.icon);
    } else {
      const icon = document.getElementById("theme-icon");
      if (icon && icon.tagName === "I") icon.className = cfg.icon;
    }

    const toggleBtn = document.querySelector('[data-action="toggle-theme"]');
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(valid !== "light"));
      toggleBtn.setAttribute("title", "تبديل الثيم (الحالي: " + cfg.label + ")");
    }

    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      const isMatch = btn.getAttribute("data-set-theme") === valid;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    if (persist !== false) {
      try { localStorage.setItem(THEME_STORAGE_KEY, valid); } catch (e) {}
    }
  }

  function cycleTheme() {
    const idx = THEME_ORDER.indexOf(currentTheme);
    applyTheme(THEME_ORDER[(idx + 1) % THEME_ORDER.length], true);
  }
  global.heartlinkSetTheme = applyTheme;

  /* ========================================================================
     2. Full 9-View Navigation + Active Indicators Sync
     ======================================================================== */
  function navigateToView(targetKey, options) {
    const opts = options || {};
    const raw = String(targetKey || "home").replace(/^#+/, "").toLowerCase();
    const viewName = VALID_VIEWS.includes(raw) ? raw : "home";
    const targetEl = document.getElementById(viewName);
    if (!targetEl || targetEl.style.display === "none") return;

    currentView = viewName;
    global.heartlinkCurrentPage = viewName;

    document.querySelectorAll(".page-view[data-view]").forEach(function (viewEl) {
      const active = viewEl.getAttribute("data-view") === viewName;
      viewEl.classList.toggle("is-active", active);
      viewEl.setAttribute("aria-hidden", String(!active));
    });

    document.body.classList.toggle("is-subview", viewName !== "home");
    const siteFooter = document.querySelector(".site-footer");
    if (siteFooter) siteFooter.hidden = viewName !== "home";

    /* Sync Desktop Header Active Pill & More Dropdown Item Active State */
    const desktopTarget = MORE_SUBVIEWS.includes(viewName) ? "more" : viewName;
    document.querySelectorAll(".desktop-nav-link[data-nav-target]").forEach(function (link) {
      const active = link.getAttribute("data-nav-target") === desktopTarget;
      link.classList.toggle("is-active", active);
    });
    document.querySelectorAll("#desktop-more-menu .nav-dropdown-item[data-scroll-to]").forEach(function (item) {
      item.classList.toggle("is-active", item.getAttribute("data-scroll-to") === viewName);
    });

    /* Sync Mobile Sticky Bottom Nav & Mobile Drawer Active Items */
    const mobileTarget = MORE_SUBVIEWS.includes(viewName) ? "more" : viewName;
    document.querySelectorAll(".sticky-bottom-nav .bottom-nav-item").forEach(function (btn) {
      const navTarget = btn.getAttribute("data-nav-target") || btn.getAttribute("data-section");
      const active = navTarget === mobileTarget;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-current", active ? "page" : "false");
    });
    document.querySelectorAll(".mobile-drawer .drawer-link[data-scroll-to]").forEach(function (link) {
      link.classList.toggle("is-active", link.getAttribute("data-scroll-to") === viewName);
    });

    setHeartLinkPageMeta(viewName);

    const shouldUpdateUrl = opts.updateUrl !== false && opts.updateHash !== false;
    if (shouldUpdateUrl) {
      try {
        const useCleanPath = window.location.protocol === "http:" || window.location.protocol === "https:";
        const nextPath = viewName === "home" ? "/" : "/" + viewName;
        let nextSearch = window.location.search || "";
        if (nextSearch) {
          try {
            const sp = new URLSearchParams(nextSearch);
            sp.delete("section");
            sp.delete("tab");
            const qs = sp.toString();
            nextSearch = qs ? "?" + qs : "";
          } catch (e) {}
        }
        const nextUrl = useCleanPath
          ? (nextPath + nextSearch)
          : (window.location.pathname + nextSearch + (viewName === "home" ? "" : "#" + viewName));
        const currentFull = window.location.pathname + window.location.search + window.location.hash;
        if (opts.pushHistory !== false && currentFull !== nextUrl) {
          window.history.pushState({ section: viewName }, "", nextUrl);
        } else if (currentFull !== nextUrl) {
          window.history.replaceState({ section: viewName }, "", nextUrl);
        }
      } catch (e) {}
    }

    /* Rock-Solid Instant Scroll-to-Top on Every SPA View Switch (Never Leaves Blank Viewport!) */
    const resetScrollTop = function () {
      try { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, 0); }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    resetScrollTop();
    global.requestAnimationFrame(resetScrollTop);

    if (viewName === "reviews") {
      setTimeout(function () {
        global.dispatchEvent(new Event("resize"));
      }, 60);
    }

    try {
      global.dispatchEvent(new CustomEvent("heartlink:viewchange", { detail: { view: viewName } }));
    } catch (e) {}
  }

  global.openTab = function (evt, tabName) {
    if (evt && typeof evt.preventDefault === "function") evt.preventDefault();
    navigateToView(tabName);
  };
  global.heartlinkScrollToSection = navigateToView;

  /* ========================================================================
     3. Templates Search & Category Filter
     ======================================================================== */
  function matchesCategory(cardText, isVip, category) {
    if (category === "all") return true;
    if (category === "vip") return isVip;
    if (category === "love") return /حب|عشق|رومانس|رسالة|فالنتين|love|valentine|حكايت|ملاك/i.test(cardText);
    if (category === "occasions") return /عيد|ميلاد|رمضان|فرح|خطوب|أم|زواج|دعوة|تخرج|eid|mama|ramadan|invitation|birthday/i.test(cardText);
    return true;
  }

  function applyTemplateFilter() {
    const grid = document.querySelector("#demo .demo-grid");
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll(".demo-card"));
    const query = activeSearchQuery.trim().toLowerCase();
    let visibleCount = 0;

    cards.forEach(function (card) {
      const title = (card.querySelector(".demo-title")?.textContent || "").trim();
      const desc = (card.querySelector(".demo-desc")?.textContent || "").trim();
      const fullText = (title + " " + desc).toLowerCase();
      const isVip = card.classList.contains("gold-edition");
      const explicitCat = card.dataset.templateCategory || "";

      const catOk = activeCategoryFilter === "all" ||
        (activeCategoryFilter === "vip" && isVip) ||
        (explicitCat && explicitCat === activeCategoryFilter) ||
        (!explicitCat && matchesCategory(fullText, isVip, activeCategoryFilter));

      const show = catOk && (!query || fullText.includes(query));
      card.classList.toggle("is-hidden-filter", !show);
      if (show) visibleCount += 1;
    });

    const emptyBox = document.getElementById("demo-empty-state");
    if (emptyBox) emptyBox.hidden = visibleCount > 0 || cards.length === 0;

    const editorialBox = document.getElementById("hl-editorial-showcase");
    if (editorialBox) {
      editorialBox.hidden = activeCategoryFilter !== "all" || Boolean(query);
    }

    const countBadge = document.getElementById("templates-count-badge");
    if (countBadge && cards.length) {
      const isEn = document.documentElement.lang === "en";
      countBadge.textContent = isEn
        ? (visibleCount + " interactive templates")
        : (visibleCount + " قالب تفاعلي متاح");
    }
    if (typeof scanIosReveals === "function") {
      global.requestAnimationFrame(function () { scanIosReveals(grid); });
    }
  }
  global.heartlinkApplyTemplateFilter = applyTemplateFilter;

  function setCategoryFilter(category) {
    activeCategoryFilter = category || "all";
    document.querySelectorAll(".filter-chip[data-filter]").forEach(function (chip) {
      const active = chip.getAttribute("data-filter") === activeCategoryFilter;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    applyTemplateFilter();
  }

  /* ========================================================================
     4. More Menu Sheet (#more-menu-overlay), Drawer, Search & Legal Modals
     ======================================================================== */
  function syncBodyScrollLock() {
    const anyOpen = Boolean(
      document.querySelector(".drawer-overlay.is-open, .modal-overlay.is-open") ||
      document.getElementById("more-menu-overlay")?.classList.contains("active") ||
      document.getElementById("preview-modal")?.classList.contains("active") ||
      document.getElementById("reviews-lightbox")?.classList.contains("active") ||
      document.getElementById("heartlink-install-modal")?.classList.contains("active")
    );
    document.body.classList.toggle("no-scroll", anyOpen);
  }
  global.heartlinkSyncBodyScrollLock = syncBodyScrollLock;

  function setOverlayOpen(id, open) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("is-open", open);
    el.setAttribute("aria-hidden", String(!open));
    syncBodyScrollLock();
  }
  global.heartlinkSetModalOpen = setOverlayOpen;

  function closeDesktopMoreDropdown() {
    const wrap = document.getElementById("desktop-more-dropdown");
    const trigger = document.getElementById("desktop-more-trigger");
    const menu = document.getElementById("desktop-more-menu");
    if (wrap) {
      wrap.classList.remove("is-open");
      if (document.activeElement && menu && menu.contains(document.activeElement)) {
        try { document.activeElement.blur(); } catch (e) {}
      }
    }
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    if (menu) menu.setAttribute("aria-hidden", "true");
  }

  function toggleDesktopMoreDropdown(evt) {
    if (evt) evt.stopPropagation();
    const wrap = document.getElementById("desktop-more-dropdown");
    const trigger = document.getElementById("desktop-more-trigger");
    const menu = document.getElementById("desktop-more-menu");
    if (!wrap) return;
    const willOpen = !wrap.classList.contains("is-open");
    wrap.classList.toggle("is-open", willOpen);
    if (trigger) trigger.setAttribute("aria-expanded", String(willOpen));
    if (menu) menu.setAttribute("aria-hidden", String(!willOpen));
  }

  function openMoreMenu(evt) {
    if (evt) evt.preventDefault();
    const overlay = document.getElementById("more-menu-overlay");
    if (!overlay) return;
    closeDrawer();
    closeDesktopMoreDropdown();
    overlay.classList.add("active");
    overlay.setAttribute("aria-hidden", "false");
    syncBodyScrollLock();
  }

  function closeMoreMenu() {
    const overlay = document.getElementById("more-menu-overlay");
    if (!overlay) return;
    overlay.classList.remove("active");
    overlay.setAttribute("aria-hidden", "true");
    syncBodyScrollLock();
  }

  function openDrawer() {
    closeMoreMenu();
    setOverlayOpen("mobile-drawer-overlay", true);
    document.querySelector('[data-action="open-drawer"]')?.setAttribute("aria-expanded", "true");
    document.getElementById("drawer-close-btn")?.focus({ preventScroll: true });
  }

  function closeDrawer() {
    setOverlayOpen("mobile-drawer-overlay", false);
    document.querySelector('[data-action="open-drawer"]')?.setAttribute("aria-expanded", "false");
  }

  function renderSearchModalResults(query) {
    const listEl = document.getElementById("modal-search-results");
    if (!listEl) return;
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    const demos = Array.isArray(global.heartlinkDemosList) ? global.heartlinkDemosList : [];
    const q = String(query || "").trim().toLowerCase();
    const matched = demos.filter(function (item) {
      if (!q) return true;
      return (item.title + " " + item.description + " " + (item.password || "")).toLowerCase().includes(q);
    }).slice(0, 8);

    if (!matched.length) {
      const empty = document.createElement("p");
      empty.className = "section-subtitle";
      empty.textContent = "لا توجد قوالب مطابقة لهذا البحث، جرّب كلمة أخرى مثل (حب، عيد، خطوبة).";
      listEl.appendChild(empty);
      return;
    }

    matched.forEach(function (item) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "search-result-row";

      const info = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = item.title + (item.vip ? " ★ VIP" : "");
      const span = document.createElement("span");
      span.textContent = item.description;
      info.append(strong, span);

      const ns = "http://www.w3.org/2000/svg";
      const arrow = document.createElementNS(ns, "svg");
      arrow.setAttribute("class", "px-icon px-icon--sm");
      arrow.setAttribute("viewBox", "0 0 16 16");
      arrow.setAttribute("shape-rendering", "crispEdges");
      arrow.setAttribute("aria-hidden", "true");
      const use = document.createElementNS(ns, "use");
      use.setAttribute("href", "#px-arrow-left");
      arrow.appendChild(use);

      row.append(info, arrow);
      row.addEventListener("click", function () {
        setOverlayOpen("search-modal", false);
        if (item.url && typeof global.trackDemoPreview === "function") {
          global.trackDemoPreview(item.url, item);
        } else {
          navigateToView("demo");
        }
      });
      listEl.appendChild(row);
    });
  }

  function openSearchModal() {
    setOverlayOpen("search-modal", true);
    const input = document.getElementById("modal-search-input");
    if (input) {
      input.value = activeSearchQuery;
      renderSearchModalResults(input.value);
      setTimeout(function () { input.focus(); }, 60);
    }
  }

  const HEARTLINK_LEGAL_SECTIONS = {
    privacy: {
      heading: "1. سياسة الخصوصية (Privacy Policy)",
      intro: [
        "في منصة HeartLink، نولي خصوصية المستخدمين وحماية بياناتهم الشخصية أهمية قصوى، ونلتزم بالتعامل مع المعلومات والمحتويات التي يشاركونها معنا بمسؤولية ووفقًا للأغراض المحددة لتقديم خدماتنا."
      ],
      subsections: [
        {
          title: "1.1 البيانات التي نجمعها",
          paragraphs: ["نجمع المعلومات الضرورية لتقديم الخدمات وتنفيذ الطلبات، وقد تشمل:"],
          bullets: [
            "الاسم أو الأسماء المطلوب إدراجها في الصفحة الرقمية.",
            "رقم الهاتف ووسائل التواصل، بما في ذلك واتساب.",
            "النصوص والرسائل الشخصية.",
            "الصور ومقاطع الفيديو والملفات الصوتية التي يرسلها العميل.",
            "المعلومات المتعلقة بالطلبات والتصميمات والخدمات المطلوبة."
          ]
        },
        {
          title: "1.2 استخدام البيانات والمحتوى",
          paragraphs: [
            "تُستخدم البيانات والمحتويات التي يقدمها العميل حصريًا للأغراض المرتبطة بتقديم الخدمة وإنشاء وتشغيل الصفحات الرقمية وتنفيذ الطلبات.",
            "لا تقوم HeartLink ببيع البيانات الشخصية أو تأجيرها أو استخدامها لأغراض إعلانية دون الحصول على موافقة صريحة ومسبقة من صاحب البيانات.",
            "وقد تتم معالجة بعض البيانات من خلال مزودي خدمات الاستضافة والتخزين والبنية التقنية اللازمة لتشغيل المنصة، وذلك في حدود ما تتطلبه الخدمة وبما يتوافق مع الالتزامات القانونية المعمول بها."
          ]
        },
        {
          title: "1.3 خصوصية الروابط وعدم الفهرسة",
          paragraphs: [
            "تُنشأ صفحات الهدايا الرقمية بروابط مخصصة وخاصة، مع اتخاذ الإجراءات التقنية اللازمة لمنع ظهورها في نتائج محركات البحث مثل Google.",
            "ولا يعني ذلك أن الصفحة محمية بكلمة مرور تلقائيًا؛ لذلك تقع مسؤولية الحفاظ على سرية الرابط وعدم مشاركته مع غير المقصودين على عاتق العميل."
          ]
        },
        {
          title: "1.4 حق الحذف النهائي",
          paragraphs: [
            "يحق للعميل في أي وقت طلب حذف صفحته الرقمية وجميع البيانات والمحتويات المرتبطة بها، بما في ذلك الصور ومقاطع الفيديو والملفات الصوتية والنصوص الشخصية.",
            "وتلتزم منصة HeartLink بتنفيذ طلب الحذف فور تأكيده عبر قنوات الدعم الفني الرسمية، ويشمل ذلك إزالة الصفحة وإيقاف إمكانية الوصول إليها وحذف الملفات والبيانات المرتبطة بها من الأنظمة المستخدمة في تشغيل الخدمة، مع مراعاة أي التزامات قانونية واجبة التطبيق."
          ]
        }
      ]
    },
    terms: {
      heading: "2. شروط الاستخدام (Terms of Use)",
      intro: [
        "باستخدام الموقع الإلكتروني HeartLink أو طلب أي من خدماته، يقر المستخدم باطلاعه على هذه الشروط وموافقته على الالتزام بها."
      ],
      subsections: [
        {
          title: "2.1 مسؤولية المحتوى",
          paragraphs: [
            "يتحمل العميل مسؤولية المحتوى الذي يقدمه للمنصة، بما يشمل النصوص والصور ومقاطع الفيديو والروابط والملفات الصوتية.",
            "ويُحظر استخدام المنصة في إنشاء أو نشر أي محتوى غير قانوني أو مسيء أو ينتهك خصوصية الآخرين أو حقوق الملكية الفكرية الخاصة بهم.",
            "ويحق للمنصة رفض تنفيذ أي طلب أو تعليق أو إزالة أي صفحة تخالف هذه الشروط أو القوانين المعمول بها."
          ]
        },
        {
          title: "2.2 الملكية الفكرية",
          paragraphs: [
            "تُعد جميع العناصر الإبداعية والتصميمية والتقنية الخاصة بمنصة HeartLink، بما في ذلك الشعارات والقوالب والتصميمات والأكواد البرمجية والتأثيرات البصرية والتفاعلية، ملكية فكرية خاصة بالمنصة أو الجهات المرخصة لها.",
            "ولا يجوز نسخ هذه العناصر أو إعادة إنتاجها أو إعادة بيعها أو استغلالها تجاريًا دون الحصول على إذن كتابي مسبق من صاحب الحق."
          ]
        },
        {
          title: "2.3 الروابط المخصصة (Custom URLs)",
          paragraphs: [
            "يخضع اختيار الروابط المخصصة لمدى توافر الاسم المطلوب وموافقة المنصة عليه.",
            "ولا يُسمح باستخدام أسماء تنتحل هوية أشخاص أو جهات أو علامات تجارية، أو تتضمن ألفاظًا مسيئة أو مخالفة للقوانين والآداب العامة."
          ]
        },
        {
          title: "2.4 مراجعة وتعديل المحتوى",
          paragraphs: [
            "يلتزم العميل بمراجعة جميع البيانات والتفاصيل المقدمة قبل اعتماد الطلب، بما يشمل الأسماء والتواريخ والرسائل والمحتوى المرئي والصوتي.",
            "تُنفذ التعديلات الناتجة عن أخطاء تقنية من جانب المنصة دون رسوم إضافية، بينما قد تخضع التعديلات الجوهرية المطلوبة بعد التسليم لرسوم إضافية يتم توضيحها للعميل قبل تنفيذها."
          ]
        }
      ]
    },
    payment: {
      heading: "3. سياسة الدفع والاسترجاع (Payment & Refund Policy)",
      subsections: [
        {
          title: "3.1 طرق الدفع",
          paragraphs: [
            "يتم سداد قيمة الخدمات والباقات والإضافات من خلال وسائل الدفع الرسمية المعتمدة لدى المنصة.",
            "ويبدأ تنفيذ الطلب بعد تأكيد استلام المبلغ المستحق والتحقق من تفاصيل الطلب."
          ]
        },
        {
          title: "3.2 طبيعة الخدمات الرقمية",
          paragraphs: [
            "نظرًا لأن الخدمات المقدمة من HeartLink تعتمد على التصميم والتخصيص وفقًا لبيانات ومحتويات كل عميل، فقد تختلف إمكانية إلغاء الطلب أو استرداد قيمته بحسب مرحلة التنفيذ وطبيعة الخدمة."
          ]
        },
        {
          title: "3.3 حالات استرداد المبالغ",
          paragraphs: ["يمكن النظر في طلبات الاسترداد في الحالات التالية:"],
          ordered: [
            "إلغاء الطلب قبل بدء العمل الفعلي في تنفيذه.",
            "وجود عطل تقني جوهري ناتج عن المنصة يتعذر إصلاحه خلال 48 ساعة من الإبلاغ عنه.",
            "تعذر تقديم الخدمة أو تسليمها بسبب تقني راجع إلى المنصة."
          ],
          afterParagraphs: [
            "وتتم دراسة طلبات الاسترداد وفقًا لطبيعة الحالة والحقوق القانونية المقررة للمستهلك.",
            "ولا يخل أي بند من هذه السياسة بالحقوق التي يقررها القانون للمستهلك."
          ]
        }
      ]
    },
    security: {
      heading: "4. أمن البيانات وحماية المحتوى (Data Security)",
      intro: [
        "تلتزم HeartLink باتخاذ التدابير التقنية والتنظيمية المناسبة لحماية البيانات والمحتويات التي تتم معالجتها من خلال المنصة."
      ],
      subsections: [
        {
          title: "4.1 الاتصال الآمن",
          paragraphs: [
            "تعمل المنصة من خلال بروتوكول الاتصال الآمن HTTPS باستخدام شهادات SSL/TLS، بهدف حماية البيانات أثناء انتقالها بين المستخدم والموقع."
          ]
        },
        {
          title: "4.2 حماية البيانات",
          paragraphs: [
            "نعمل على استخدام خدمات استضافة وتخزين سحابية مناسبة، مع تطبيق إجراءات الحماية المتاحة للحد من الوصول غير المصرح به إلى البيانات والمحتويات."
          ]
        },
        {
          title: "4.3 استمرارية الخدمة",
          paragraphs: [
            "تسعى المنصة إلى توفير الخدمة بصورة مستقرة وسريعة على مختلف الأجهزة والمتصفحات، بما في ذلك أجهزة iOS وAndroid.",
            "ويظل تشغيل الصفحات الرقمية متاحًا طوال المدة المحددة في الباقة أو الاتفاق المبرم مع العميل، مع مراعاة الظروف التقنية الخارجة عن إرادة المنصة."
          ]
        }
      ]
    },
    support: {
      heading: "5. الدعم الفني والتواصل (Contact & Support)",
      intro: [
        "للاستفسارات أو طلبات التعديل أو الحذف أو الشكاوى المتعلقة بالخدمات وسياسات الخصوصية، يمكن التواصل عبر القنوات الرسمية التالية:"
      ],
      contacts: [
        { label: "واتساب الدعم الفني:", text: "01125674359", href: "https://wa.me/201125674359" },
        { label: "الموقع الإلكتروني:", text: "https://heartlinkeg.com", href: "https://heartlinkeg.com" }
      ]
    }
  };

  function buildLegalSectionNode(section) {
    const wrap = document.createElement("section");
    wrap.className = "hl-legal-section";

    const h4 = document.createElement("h4");
    h4.className = "hl-legal-section-title";
    h4.textContent = section.heading;
    wrap.appendChild(h4);

    if (Array.isArray(section.intro)) {
      section.intro.forEach(function (line) {
        const p = document.createElement("p");
        p.className = "hl-legal-p";
        p.textContent = line;
        wrap.appendChild(p);
      });
    }

    if (Array.isArray(section.subsections)) {
      section.subsections.forEach(function (sub) {
        const subBox = document.createElement("div");
        subBox.className = "hl-legal-subsection";

        const h5 = document.createElement("h5");
        h5.className = "hl-legal-sub-title";
        h5.textContent = sub.title;
        subBox.appendChild(h5);

        if (Array.isArray(sub.paragraphs)) {
          sub.paragraphs.forEach(function (line) {
            const p = document.createElement("p");
            p.className = "hl-legal-p";
            p.textContent = line;
            subBox.appendChild(p);
          });
        }

        if (Array.isArray(sub.bullets)) {
          const ul = document.createElement("ul");
          ul.className = "hl-legal-list";
          sub.bullets.forEach(function (item) {
            const li = document.createElement("li");
            li.textContent = item;
            ul.appendChild(li);
          });
          subBox.appendChild(ul);
        }

        if (Array.isArray(sub.ordered)) {
          const ol = document.createElement("ol");
          ol.className = "hl-legal-list hl-legal-list--ordered";
          sub.ordered.forEach(function (item) {
            const li = document.createElement("li");
            li.textContent = item;
            ol.appendChild(li);
          });
          subBox.appendChild(ol);
        }

        if (Array.isArray(sub.afterParagraphs)) {
          sub.afterParagraphs.forEach(function (line) {
            const p = document.createElement("p");
            p.className = "hl-legal-p";
            p.textContent = line;
            subBox.appendChild(p);
          });
        }

        wrap.appendChild(subBox);
      });
    }

    if (Array.isArray(section.contacts)) {
      const list = document.createElement("div");
      list.className = "hl-legal-contacts";
      section.contacts.forEach(function (c) {
        const row = document.createElement("div");
        row.className = "hl-legal-contact-row";
        const lbl = document.createElement("span");
        lbl.textContent = c.label + " ";
        const link = document.createElement("a");
        link.href = c.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.dir = "ltr";
        link.textContent = c.text;
        row.append(lbl, link);
        list.appendChild(row);
      });
      wrap.appendChild(list);
    }

    return wrap;
  }

  function renderLegalTabContent(activeTab) {
    const titleEl = document.getElementById("legal-modal-title");
    const bodyEl = document.getElementById("legal-modal-body");
    if (!titleEl || !bodyEl) return;
    while (bodyEl.firstChild) bodyEl.removeChild(bodyEl.firstChild);

    const tabMode = activeTab === "privacy" ? "privacy" : (activeTab === "all" ? "all" : "terms");
    titleEl.textContent =
      tabMode === "privacy"
        ? "سياسة الخصوصية وأمن البيانات — HeartLink"
        : (tabMode === "all" ? "السياسات والشروط القانونية — HeartLink" : "الشروط والأحكام وسياسة الاسترجاع — HeartLink");

    const meta = document.createElement("div");
    meta.className = "hl-legal-meta";
    const metaBrand = document.createElement("strong");
    metaBrand.textContent = "السياسات والشروط القانونية — منصة HeartLink";
    const metaInfo = document.createElement("span");
    metaInfo.textContent = "الموقع الإلكتروني: https://heartlinkeg.com  •  آخر تحديث: نوفمبر 2026";
    meta.append(metaBrand, metaInfo);
    bodyEl.appendChild(meta);

    const tabsBar = document.createElement("div");
    tabsBar.className = "hl-legal-tabs";
    tabsBar.setAttribute("role", "tablist");
    [
      { id: "privacy", label: "سياسة الخصوصية والأمان" },
      { id: "terms", label: "الشروط والدفع والاسترجاع" },
      { id: "all", label: "الوثيقة الكاملة" }
    ].forEach(function (tab) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hl-legal-tab" + (tab.id === tabMode ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(tab.id === tabMode));
      btn.textContent = tab.label;
      btn.addEventListener("click", function () {
        renderLegalTabContent(tab.id);
      });
      tabsBar.appendChild(btn);
    });
    bodyEl.appendChild(tabsBar);

    const keysToShow =
      tabMode === "privacy"
        ? ["privacy", "security", "support"]
        : (tabMode === "all"
          ? ["privacy", "terms", "payment", "security", "support"]
          : ["terms", "payment", "support"]);

    keysToShow.forEach(function (key) {
      bodyEl.appendChild(buildLegalSectionNode(HEARTLINK_LEGAL_SECTIONS[key]));
    });

    const footer = document.createElement("div");
    footer.className = "hl-legal-footer";
    const footStrong = document.createElement("strong");
    footStrong.textContent = "منصة HeartLink";
    const footTag = document.createElement("span");
    footTag.textContent = "الهدايا الرقمية والذكريات التي تستحق أن تبقى.";
    footer.append(footStrong, footTag);
    bodyEl.appendChild(footer);

    const modalCard = bodyEl.closest(".modal-card");
    if (modalCard) modalCard.scrollTop = 0;
  }

  function openLegalModal(type) {
    renderLegalTabContent(type === "privacy" ? "privacy" : (type === "all" ? "all" : "terms"));
    setOverlayOpen("legal-modal", true);
  }

  /* ========================================================================
     5. Preview Modal (#preview-modal)
     ======================================================================== */
  function openPreview(url) {
    const safeUrl = heartlinkSafeHttpsUrl(url);
    if (!safeUrl) return;
    try {
      const parsed = new URL(safeUrl);
      if (parsed.origin === window.location.origin && (parsed.pathname === window.location.pathname || parsed.pathname.startsWith("/admin"))) return;
    } catch (e) { return; }

    if (!window.history.state || window.history.state.hlModal !== "preview") {
      try { window.history.pushState({ hlModal: "preview", section: currentView }, "", window.location.href); } catch (e) {}
    }

    const frame = document.getElementById("preview-frame");
    const modal = document.getElementById("preview-modal");
    if (frame) frame.src = safeUrl;
    if (modal) modal.classList.add("active");
    syncBodyScrollLock();
  }
  global.openPreview = openPreview;

  function closePreview(fromPopState) {
    const modal = document.getElementById("preview-modal");
    const frame = document.getElementById("preview-frame");
    if (modal) modal.classList.remove("active");
    if (frame) frame.src = "";
    syncBodyScrollLock();
    if (!fromPopState && window.history.state && window.history.state.hlModal === "preview") {
      try { window.history.back(); } catch (e) {}
    }
  }
  global.closePreview = closePreview;

  /* ========================================================================
     6. Internal Order System (Firebase Sync + WhatsApp Flows)
     ======================================================================== */
  function getHeartLinkWhatsapp() {
    const raw = String(global.HEARTLINK_WHATSAPP || "201125674359").replace(/\D/g, "");
    return /^[0-9]{8,20}$/.test(raw) ? raw : "201125674359";
  }
  global.getHeartLinkWhatsapp = getHeartLinkWhatsapp;

  function openWhatsAppMessage(message) {
    const waUrl = "https://wa.me/" + getHeartLinkWhatsapp() + "?text=" + encodeURIComponent(message);
    const popup = global.open(waUrl, "_blank", "noopener,noreferrer");
    if (!popup) global.location.href = waUrl;
  }
  global.heartlinkOpenWhatsApp = openWhatsAppMessage;

  function updateOrderSelectedTemplateUI() {
    const tpl = heartlinkSelectedTemplate || heartlinkOrderTemplates[0];
    if (!tpl) return;
    heartlinkSelectedTemplate = tpl;

    const img = document.getElementById("order-template-img");
    const fallback = document.getElementById("order-template-icon-fallback");
    const titleEl = document.getElementById("order-template-title");
    const descEl = document.getElementById("order-template-desc");
    const vipEl = document.getElementById("order-template-vip");
    const previewBtn = document.getElementById("order-template-preview-btn");
    const selectEl = document.getElementById("order-template-select");

    if (titleEl) titleEl.textContent = tpl.title || "قالب HeartLink";
    if (descEl) descEl.textContent = tpl.description || "قالب هدية رقمية تفاعلية مميزة";
    if (vipEl) vipEl.hidden = !tpl.vip;
    if (previewBtn) previewBtn.disabled = !tpl.url;

    const safeCover = tpl.cover
      ? (typeof global.heartlinkSafeImageUrl === "function" ? global.heartlinkSafeImageUrl(tpl.cover) : heartlinkSafeHttpsUrl(tpl.cover))
      : "";

    if (img && fallback) {
      if (safeCover) {
        img.src = safeCover;
        img.alt = tpl.title || "صورة القالب";
        img.hidden = false;
        fallback.hidden = true;
      } else {
        img.hidden = true;
        fallback.hidden = false;
      }
    }

    if (selectEl && tpl.id && selectEl.value !== tpl.id) {
      selectEl.value = tpl.id;
    }

    try {
      global.dispatchEvent(new CustomEvent("heartlink:ordertemplatechange", { detail: { templateId: tpl.id || "" } }));
    } catch (e) {}
  }

  global.heartlinkSyncOrderTemplates = function (templatesList) {
    if (!Array.isArray(templatesList) || !templatesList.length) return;
    heartlinkOrderTemplates = templatesList.map(function (item, idx) {
      return Object.assign({}, item, { id: item.id || item.url || "tpl-" + idx });
    });

    const selectEl = document.getElementById("order-template-select");
    if (selectEl) {
      while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
      heartlinkOrderTemplates.forEach(function (item) {
        const opt = document.createElement("option");
        opt.value = item.id;
        opt.textContent = item.title + (item.vip ? " (VIP)" : "");
        selectEl.appendChild(opt);
      });
    }

    if (heartlinkSelectedTemplate) {
      const matched = heartlinkOrderTemplates.find(function (item) {
        return (
          (heartlinkSelectedTemplate.id && item.id === heartlinkSelectedTemplate.id) ||
          (heartlinkSelectedTemplate.url && item.url === heartlinkSelectedTemplate.url) ||
          item.title === heartlinkSelectedTemplate.title
        );
      });
      heartlinkSelectedTemplate = matched || heartlinkOrderTemplates[0];
    } else {
      heartlinkSelectedTemplate = heartlinkOrderTemplates[0];
    }

    updateOrderSelectedTemplateUI();
    applyTemplateFilter();
  };

  global.heartlinkSelectTemplateForOrder = function (templateItem, shouldNavigate, openStudioMode) {
    if (templateItem && typeof templateItem === "object") {
      const matched = heartlinkOrderTemplates.find(function (item) {
        return (
          (templateItem.id && item.id === templateItem.id) ||
          (templateItem.url && item.url === templateItem.url) ||
          item.title === templateItem.title
        );
      });
      heartlinkSelectedTemplate = matched || Object.assign({}, templateItem, { id: templateItem.id || templateItem.url || "tpl-1" });
      updateOrderSelectedTemplateUI();
      if (global.HeartLinkGiftStudio && typeof global.HeartLinkGiftStudio.selectTemplate === "function") {
        global.HeartLinkGiftStudio.selectTemplate(heartlinkSelectedTemplate.id || heartlinkSelectedTemplate.title);
      }
    }

    if (openStudioMode) {
      const studioRoot = document.getElementById("hl-gift-studio-root");
      const studioLocked = Boolean(
        (studioRoot && studioRoot.classList.contains("hl-section-hidden-by-lock")) ||
        document.querySelector('[data-hl-lock-card="giftStudio"]')
      );
      setOrderMode(studioLocked ? "by-heartlink" : "self-design");
    }

    if (shouldNavigate !== false) {
      if (document.getElementById("preview-modal")?.classList.contains("active")) closePreview(true);
      navigateToView("new-order");
    }
  };

  function setOrderMode(mode) {
    heartlinkOrderMode = mode === "self-design" ? "self-design" : "by-heartlink";
    document.querySelectorAll("[data-order-mode]").forEach(function (btn) {
      const active = btn.getAttribute("data-order-mode") === heartlinkOrderMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    const byTeamPanel = document.getElementById("order-panel-by-heartlink");
    const selfPanel = document.getElementById("order-panel-self-design");
    if (byTeamPanel) byTeamPanel.hidden = heartlinkOrderMode !== "by-heartlink";
    if (selfPanel) selfPanel.hidden = heartlinkOrderMode !== "self-design";
  }

  /* ========================================================================
     7. PWA Service Worker & Install Button / Modal
     ======================================================================== */
  function isStandalone() {
    return global.matchMedia("(display-mode: standalone)").matches || global.navigator.standalone === true;
  }

  function showInstallBtn() {
    const btn = document.getElementById("heartlink-install-btn");
    if (btn && !isStandalone()) btn.classList.remove("heartlink-install-hidden");
  }

  function hideInstallBtn() {
    document.getElementById("heartlink-install-btn")?.classList.add("heartlink-install-hidden");
  }

  function openInstallModal() {
    const modal = document.getElementById("heartlink-install-modal");
    if (!modal) return;
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    syncBodyScrollLock();
  }

  function closeInstallModal() {
    const modal = document.getElementById("heartlink-install-modal");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    syncBodyScrollLock();
  }

  function initPWA() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      global.addEventListener("load", function () {
        navigator.serviceWorker.register("/sw.js").catch(function () {});
      });
    }

    global.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      heartlinkDeferredInstallPrompt = event;
      showInstallBtn();
    });

    global.addEventListener("appinstalled", function () {
      heartlinkDeferredInstallPrompt = null;
      hideInstallBtn();
      closeInstallModal();
    });

    const triggerInstall = async function () {
      if (heartlinkDeferredInstallPrompt) {
        heartlinkDeferredInstallPrompt.prompt();
        try {
          const choice = await heartlinkDeferredInstallPrompt.userChoice;
          if (choice && choice.outcome === "accepted") hideInstallBtn();
        } catch (e) {}
        heartlinkDeferredInstallPrompt = null;
      } else {
        openInstallModal();
      }
    };

    document.getElementById("heartlink-install-btn")?.addEventListener("click", triggerInstall);
    document.querySelectorAll('[data-action="open-install"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeDrawer();
        closeMoreMenu();
        setOverlayOpen("account-modal", false);
        triggerInstall();
      });
    });

    document.getElementById("heartlink-install-close")?.addEventListener("click", closeInstallModal);
    document.getElementById("heartlink-install-modal")?.addEventListener("click", function (event) {
      if (event.target === event.currentTarget) closeInstallModal();
    });

    setTimeout(function () {
      if (!heartlinkDeferredInstallPrompt && !isStandalone()) showInstallBtn();
    }, 1800);
  }

  /* ========================================================================
     8. Bind All UI Events (Zero Inline JS / Strict CSP Safe)
     ======================================================================== */
  function bindEvents() {
    const header = document.querySelector(".site-header");
    if (header) {
      const syncScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 18); };
      window.addEventListener("scroll", syncScroll, { passive: true });
      syncScroll();
    }

    document.querySelector('[data-action="toggle-theme"]')?.addEventListener("click", cycleTheme);
    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      btn.addEventListener("click", function () { applyTheme(btn.getAttribute("data-set-theme"), true); });
    });

    /* Desktop Sleek Dropdown under "المزيد" */
    document.querySelector('[data-action="toggle-more-dropdown"]')?.addEventListener("click", toggleDesktopMoreDropdown);
    document.addEventListener("click", function (event) {
      const wrap = document.getElementById("desktop-more-dropdown");
      if (wrap && wrap.classList.contains("is-open") && !wrap.contains(event.target)) {
        closeDesktopMoreDropdown();
      }
    });

    /* More Menu Sheet (#more-menu-overlay) */
    document.querySelectorAll('[data-action="open-more"]').forEach(function (btn) {
      btn.addEventListener("click", openMoreMenu);
    });
    document.querySelector('[data-action="close-more"]')?.addEventListener("click", closeMoreMenu);
    document.getElementById("more-menu-overlay")?.addEventListener("click", function (e) {
      if (e.target === e.currentTarget) closeMoreMenu();
    });
    document.querySelectorAll("#more-menu-grid [data-section-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeMoreMenu();
        navigateToView(btn.getAttribute("data-section-id"));
      });
    });

    /* Mobile Drawer */
    document.querySelector('[data-action="open-drawer"]')?.addEventListener("click", openDrawer);
    document.getElementById("drawer-close-btn")?.addEventListener("click", closeDrawer);
    document.getElementById("mobile-drawer-overlay")?.addEventListener("click", function (e) {
      if (e.target === e.currentTarget) closeDrawer();
    });

    /* Search Modal */
    document.querySelectorAll('[data-action="open-search"]').forEach(function (btn) {
      btn.addEventListener("click", openSearchModal);
    });
    document.getElementById("modal-search-input")?.addEventListener("input", function (event) {
      const val = event.target.value;
      activeSearchQuery = val;
      const inlineSearch = document.getElementById("templates-search-input");
      if (inlineSearch) inlineSearch.value = val;
      applyTemplateFilter();
      renderSearchModalResults(val);
    });

    /* Account / Login Modal (delegates cleanly to HeartLinkAccount Secondary Firebase Auth) */
    document.querySelectorAll('[data-action="open-account"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeDrawer();
        closeMoreMenu();
        if (global.HeartLinkAccount && typeof global.HeartLinkAccount.handleAccountTrigger === "function") {
          global.HeartLinkAccount.handleAccountTrigger(btn);
        } else {
          setOverlayOpen("account-modal", true);
        }
      });
    });

    /* Legal Modals */
    document.querySelectorAll("[data-open-legal]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openLegalModal(btn.getAttribute("data-open-legal"));
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
      btn.addEventListener("click", function () { setOverlayOpen(btn.getAttribute("data-close-modal"), false); });
    });
    document.querySelectorAll(".modal-overlay").forEach(function (overlay) {
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) setOverlayOpen(overlay.id, false);
      });
    });

    /* View Navigation Triggers */
    document.querySelectorAll("[data-scroll-to]").forEach(function (el) {
      const activate = function (event) {
        event.preventDefault();
        closeDrawer();
        closeMoreMenu();
        closeDesktopMoreDropdown();
        setOverlayOpen("account-modal", false);
        const target = el.getAttribute("data-scroll-to");
        const orderMode = el.getAttribute("data-preset-order-mode");
        const presetFilter = el.getAttribute("data-preset-filter");
        if (orderMode) setOrderMode(orderMode);
        if (presetFilter) setCategoryFilter(presetFilter);
        navigateToView(target);
      };
      el.addEventListener("click", activate);
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") activate(e);
        });
      }
    });

    /* Template Filter Chips & Search */
    document.querySelectorAll(".filter-chip[data-filter]").forEach(function (chip) {
      chip.addEventListener("click", function () { setCategoryFilter(chip.getAttribute("data-filter")); });
    });
    document.getElementById("templates-search-input")?.addEventListener("input", function (e) {
      activeSearchQuery = e.target.value;
      applyTemplateFilter();
    });
    document.getElementById("demo-reset-filter")?.addEventListener("click", function () {
      activeSearchQuery = "";
      const inlineSearch = document.getElementById("templates-search-input");
      if (inlineSearch) inlineSearch.value = "";
      setCategoryFilter("all");
    });

    /* Preview Modal Close */
    document.querySelector('[data-action="close-preview"]')?.addEventListener("click", function () { closePreview(false); });

    /* Graceful fallback if external template thumbnail fails to load */
    const orderTemplateImg = document.getElementById("order-template-img");
    if (orderTemplateImg) {
      orderTemplateImg.addEventListener("error", function () {
        orderTemplateImg.hidden = true;
        const fb = document.getElementById("order-template-icon-fallback");
        if (fb) fb.hidden = false;
      });
    }

    /* Order Template Switcher & WhatsApp Forms */
    document.getElementById("order-template-select")?.addEventListener("change", function (e) {
      const found = heartlinkOrderTemplates.find(function (item) { return item.id === e.target.value; });
      if (found) global.heartlinkSelectTemplateForOrder(found, false);
    });
    document.getElementById("order-template-preview-btn")?.addEventListener("click", function () {
      const tpl = heartlinkSelectedTemplate || heartlinkOrderTemplates[0];
      if (tpl && tpl.url) openPreview(tpl.url);
    });
    document.querySelectorAll("[data-order-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () { setOrderMode(btn.getAttribute("data-order-mode")); });
    });

    /* Account Auto-Fill Integration for Order Form */
    function syncOrderAccountAutofill() {
      const bar = document.getElementById("order-account-autofill-bar");
      const summaryEl = document.getElementById("order-autofill-summary");
      if (!bar || !summaryEl) return;
      const meta = (global.HeartLinkAccount && typeof global.HeartLinkAccount.getSavedOrderCustomerMeta === "function")
        ? global.HeartLinkAccount.getSavedOrderCustomerMeta()
        : null;
      if (!meta || !meta.loggedIn) {
        bar.hidden = true;
        return;
      }
      const parts = [];
      if (meta.heartlinkId) parts.push(meta.heartlinkId);
      if (meta.name) parts.push(meta.name);
      if (meta.country) parts.push(meta.country);
      if (meta.whatsapp) parts.push(meta.whatsapp);
      summaryEl.textContent = parts.join(" • ");
      bar.hidden = false;
    }

    document.getElementById("order-autofill-edit-btn")?.addEventListener("click", function () {
      if (global.HeartLinkAccount && typeof global.HeartLinkAccount.openModal === "function") {
        global.HeartLinkAccount.openModal("settings");
      }
    });
    global.addEventListener("heartlink:authchange", syncOrderAccountAutofill);
    syncOrderAccountAutofill();

    document.getElementById("heartlink-order-form")?.addEventListener("submit", function (event) {
      event.preventDefault();
      const tpl = heartlinkSelectedTemplate || heartlinkOrderTemplates[0] || { title: "قالب HeartLink" };
      const giftNamesEl = document.getElementById("order-gift-names");
      const sitePasswordEl = document.getElementById("order-site-password");
      const giftNames = (giftNamesEl?.value || "").trim();
      const sitePassword = (sitePasswordEl?.value || "").trim();
      const dates = (document.getElementById("order-dates")?.value || "").trim();
      const song = (document.getElementById("order-song")?.value || "").trim();
      const messages = (document.getElementById("order-messages")?.value || "").trim();
      const customDetails = (document.getElementById("order-custom-details")?.value || "").trim();

      if (!giftNames) { giftNamesEl?.focus(); return; }
      if (!sitePassword) { sitePasswordEl?.focus(); return; }

      const customerMeta = (global.HeartLinkAccount && typeof global.HeartLinkAccount.getSavedOrderCustomerMeta === "function")
        ? global.HeartLinkAccount.getSavedOrderCustomerMeta()
        : null;

      const lines = [
        "مرحبًا فريق HeartLink ❤️",
        "أرغب في طلب تنفيذ هدية رقمية:",
        ""
      ];
      if (customerMeta && customerMeta.loggedIn) {
        if (customerMeta.heartlinkId) lines.push("🆔 كود الحساب: " + customerMeta.heartlinkId);
        if (customerMeta.name) lines.push("👤 الاسم: " + customerMeta.name);
        if (customerMeta.whatsapp) lines.push("📱 رقم الواتساب: " + customerMeta.whatsapp);
        if (customerMeta.country) lines.push("🌍 الدولة: " + customerMeta.country);
      }
      lines.push(
        "🎨 القالب المختار: " + tpl.title,
        "🛠️ طريقة التنفيذ: تنفيذ بواسطة HeartLink",
        "💞 الأسماء: " + giftNames,
        "🔐 باسورد فتح الموقع: " + sitePassword
      );
      if (dates) lines.push("📅 التواريخ المميزة: " + dates);
      if (song) lines.push("🎵 الأغنية المفضلة: " + song);
      if (messages) lines.push("💌 الرسائل والكلام:\n" + messages);
      if (customDetails) lines.push("📝 تفاصيل خاصة:\n" + customDetails);
      lines.push("", "📸 سأرسل الصور والفيديوهات هنا في الشات الآن ❤️");
      const finalMsg = lines.join("\n");
      const submitBtn = event.currentTarget.querySelector(".order-whatsapp-submit");
      const sendTask = function () {
        if (typeof global.heartlinkBeforeDirectOrderSend === "function") {
          return Promise.resolve(global.heartlinkBeforeDirectOrderSend({
            templateId: tpl.id || "",
            templateTitle: tpl.title || "قالب HeartLink",
            giftNames: giftNames,
            sitePassword: sitePassword,
            dates: dates,
            song: song,
            messages: messages,
            customDetails: customDetails,
            customerMeta: customerMeta
          })).then(function (extraLine) {
            openWhatsAppMessage(extraLine ? (finalMsg + "\n" + extraLine) : finalMsg);
            return true;
          });
        }
        openWhatsAppMessage(finalMsg);
        return Promise.resolve(true);
      };

      if (submitBtn && global.HeartLinkPaperPlane && typeof global.HeartLinkPaperPlane.run === "function") {
        global.HeartLinkPaperPlane.run(submitBtn, sendTask, {
          sendingText: "جاري تجهيز الطلب...",
          successText: "تم تجهيز الطلب ✓",
          successToast: "تم تجهيز تفاصيل طلبك وفتح واتساب لإرساله فوراً ✨",
          successTitle: "تم إنشاء الطلب"
        }).catch(function () {});
      } else {
        sendTask();
      }
    });

    document.getElementById("order-self-design-whatsapp-btn")?.addEventListener("click", function () {
      const tpl = heartlinkSelectedTemplate || heartlinkOrderTemplates[0] || { title: "قالب HeartLink" };
      const customerMeta = (global.HeartLinkAccount && typeof global.HeartLinkAccount.getSavedOrderCustomerMeta === "function")
        ? global.HeartLinkAccount.getSavedOrderCustomerMeta()
        : null;
      const lines = [
        "مرحبًا فريق HeartLink ❤️",
        "أرغب في طلب قالب بنظام (تصميم بنفسي):",
        ""
      ];
      if (customerMeta && customerMeta.loggedIn) {
        if (customerMeta.heartlinkId) lines.push("🆔 كود الحساب: " + customerMeta.heartlinkId);
        if (customerMeta.name) lines.push("👤 الاسم: " + customerMeta.name);
        if (customerMeta.country) lines.push("🌍 الدولة: " + customerMeta.country);
      }
      lines.push(
        "🎨 القالب المختار: " + tpl.title,
        "⚙️ طريقة التنفيذ: تصميم وتجهيز القالب مزودًا بأداة التحكم الخاصة به لأقوم بإدخال الصور والمحتوى وتعديله بنفسي.",
        "",
        "برجاء إرسال تفاصيل التجهيز والاستلام ❤️"
      );
      openWhatsAppMessage(lines.join("\n"));
    });

    /* Escape & Back Button */
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (document.getElementById("preview-modal")?.classList.contains("active")) { closePreview(false); return; }
      closeDesktopMoreDropdown();
      closeMoreMenu();
      closeDrawer();
      setOverlayOpen("search-modal", false);
      setOverlayOpen("account-modal", false);
      setOverlayOpen("legal-modal", false);
      setOverlayOpen("template-detail-modal", false);
      closeInstallModal();
    });

    global.addEventListener("popstate", function () {
      const lightbox = document.getElementById("reviews-lightbox");
      if (lightbox && lightbox.classList.contains("active")) {
        lightbox.querySelector('[data-lightbox-action="close"]')?.click();
        return;
      }
      if (document.getElementById("preview-modal")?.classList.contains("active")) {
        closePreview(true);
        return;
      }
      navigateToView(getViewFromLocation(), { updateUrl: false, instant: true });
    });

    global.addEventListener("hashchange", function () {
      navigateToView(getViewFromLocation(), { pushHistory: false });
    });
  }

  /* ========================================================================
     9. Apple iOS Glass-Blur Spring Scroll Reveal & View Cascade Observer
     ======================================================================== */
  let iosRevealObserver = null;
  let iosScrollNetBound = false;
  const IOS_REVEAL_SELECTOR = [
    ".feature-pill-item",
    ".section-heading",
    ".story-card",
    ".cta-banner",
    ".templates-toolbar",
    ".demo-card",
    ".demo-custom-strip",
    ".order-stepper-item",
    ".order-selected-template",
    ".order-mode-card",
    ".order-custom-idea-banner",
    ".reviews-stats-bar",
    ".feature-box",
    ".feature-row",
    ".step-card",
    ".steps-cta-box",
    ".rewards-hero",
    ".rewards-panel",
    ".faq-item",
    ".contact-hero-card"
  ].join(", ");

  function revealIosNode(el) {
    if (!el) return;
    el.classList.add("is-revealed");
    if (iosRevealObserver) {
      try { iosRevealObserver.unobserve(el); } catch (e) {}
    }
  }

  function ensureIosScrollSafetyNet() {
    if (iosScrollNetBound) return;
    iosScrollNetBound = true;
    global.addEventListener("scroll", function () {
      const docEl = document.documentElement;
      const nearBottom = (global.scrollY + (global.innerHeight || 800)) >= (docEl.scrollHeight - 90);
      if (!nearBottom) return;
      const activeView = document.querySelector(".page-view.is-active");
      if (!activeView) return;
      const pending = activeView.querySelectorAll(".hl-ios-reveal:not(.is-revealed)");
      pending.forEach(function (el, idx) {
        el.style.setProperty("--hl-ios-delay", Math.min(idx * 55, 220) + "ms");
        revealIosNode(el);
      });
    }, { passive: true });
  }

  function scanIosReveals(scopeRoot, replayExisting) {
    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const root = scopeRoot || document.querySelector(".page-view.is-active") || document;
    const nodes = Array.from(root.querySelectorAll(IOS_REVEAL_SELECTOR));
    if (!nodes.length) return;

    ensureIosScrollSafetyNet();
    const vh = global.innerHeight || 800;
    let inViewIdx = 0;

    if (!iosRevealObserver && "IntersectionObserver" in global) {
      iosRevealObserver = new global.IntersectionObserver(function (entries) {
        let batch = 0;
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.style.setProperty("--hl-ios-delay", Math.min(batch * 70, 360) + "ms");
          batch += 1;
          revealIosNode(el);
        });
      }, { rootMargin: "0px 0px -55px 0px", threshold: 0.08 });
    }

    if (replayExisting) {
      nodes.forEach(function (el) {
        el.classList.remove("is-revealed");
        el.dataset.iosRevealBound = "";
        if (iosRevealObserver) {
          try { iosRevealObserver.unobserve(el); } catch (e) {}
        }
      });
    }

    nodes.forEach(function (el) {
      if (el.classList.contains("is-revealed")) return;
      const rect = el.getBoundingClientRect();
      const alreadyInView = rect.width > 0 && rect.height > 0 && rect.top < vh * 0.94 && rect.bottom > 0;

      if (el.dataset.iosRevealBound === "1") {
        if (alreadyInView) {
          el.style.setProperty("--hl-ios-delay", Math.min(inViewIdx * 70, 340) + "ms");
          inViewIdx += 1;
          global.requestAnimationFrame(function () { revealIosNode(el); });
        }
        return;
      }

      el.dataset.iosRevealBound = "1";
      el.classList.add("hl-ios-reveal");
      if (alreadyInView || !iosRevealObserver) {
        el.style.setProperty("--hl-ios-delay", Math.min(inViewIdx * 70, 340) + "ms");
        inViewIdx += 1;
        global.requestAnimationFrame(function () {
          global.requestAnimationFrame(function () {
            revealIosNode(el);
          });
        });
      } else {
        iosRevealObserver.observe(el);
      }
    });
  }

  /* ========================================================================
     10. Initialize
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    let savedTheme = "light";
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored && THEME_CONFIG[stored]) savedTheme = stored;
    } catch (e) {}

    applyTheme(savedTheme, false);
    bindEvents();
    initPWA();

    const initialView = getViewFromLocation();
    const hadLegacyUrl =
      Boolean(window.location.hash) ||
      /[?&](section|tab)=/i.test(window.location.search || "") ||
      window.location.pathname === "/home" ||
      window.location.pathname === "/index.html";
    navigateToView(initialView, { updateUrl: hadLegacyUrl, pushHistory: false, instant: true });

    scanIosReveals(null, false);
    global.addEventListener("heartlink:viewchange", function () {
      global.requestAnimationFrame(function () { scanIosReveals(null, true); });
    });
    global.addEventListener("heartlink:templatesupdated", function () {
      global.requestAnimationFrame(function () {
        scanIosReveals(document.getElementById("demo"), false);
      });
    });

    if (typeof global.analyticsTrackVisit === "function") global.analyticsTrackVisit();
  });
})(window, document);
