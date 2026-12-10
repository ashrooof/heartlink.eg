/* ==========================================================================
   HeartLink Multi-Language Engine (Arabic RTL <-> English LTR)
   - Hand-crafted domain translations (ZERO random machine translation)
   - Zero duplicate HTML pages (data-i18n + targeted element sync)
   - Persists preference in localStorage & syncs with customer account
   - Locale-aware Date, Number, and Currency (EGP / جنيه) formatters
   ========================================================================== */
(function (global, document) {
  "use strict";

  var STORAGE_KEY = "heartlink_lang_v1";

  var DICT = {
    ar: {
      brandTagline: "أكثر من مجرد هدية",
      navHome: "الرئيسية",
      navDemo: "القوالب",
      navOrder: "اطلب الآن",
      navReviews: "آراء العملاء",
      navMore: "المزيد",
      navAccount: "حسابي",
      loginBtn: "تسجيل الدخول",
      backHome: "العودة للرئيسية",
      orderNow: "اطلب هديتك الآن",
      browseAllTemplates: "تصفح كل القوالب",
      refresh: "تحديث",
      skipIntro: "تخطي ✕",
      heroLine1: "مش مجرد هدية..",
      heroLine2: "دي حكاية بتتحكي",
      heroDesc: "حوّل ذكرياتكم وتفاصيل حكايتكم لهدية رقمية مميزة، تجمع بين الإبداع والمشاعر.",
      heroEyebrow: "منصة الهدايا الرقمية التفاعلية في مصر",
      heroCta: "استكشف القوالب",
      heroSecondaryCta: "صمّم هديتك بنفسك",
      installShort: "تثبيت",
      metric1: "هدية رقمية مُسلّمة",
      metric2: "قالب تفاعلي جاهز",
      metric3: "معاينة ودعم مباشر",
      heroCardBadge: "أحدث إصدار • 2027",
      heroCardTitle: "كريسماس تري (Christmas Tree)",
      heroCardDesc: "تزيين بالسحب والإفلات، إضاءة حية، وبولارويد",
      heroCardCta: "عاين الآن",
      heroTile1Title: "خصوصية بكلمة مرور",
      heroTile1Sub: "مخصصة لكما فقط",
      heroTile2Title: "رابط أو تطبيق أو QR",
      heroTile2Sub: "يعمل على كل الأجهزة",
      feat1Title: "تصميمات فريدة",
      feat1Sub: "وعصرية",
      feat2Title: "أمان وخصوصية",
      feat2Sub: "لبياناتك",
      feat3Title: "إنشاء سريع وسهل",
      feat3Sub: "في دقائق",
      feat4Title: "دعم فني متميز",
      feat4Sub: "على مدار الساعة",
      storiesTitle: "اختار الطريقة اللي تحكي بيها حكايتكم",
      storiesSub: "سواء بتدور على قالب جاهز للمعاينة الفورية، أو تعديل بنفسك بأداة التحكم، أو تجربة VIP مميزة.",
      ctaTitle: "جاهز تبدأ؟",
      ctaSub: "اكتشف عالم HeartLink واصنع هديتك الآن",
      ctaBtn: "ابدأ الآن",
      demoTitle: "نماذج من أعمالنا",
      demoSub: "عاين القوالب لايف مباشرة على جهازك، واضغط «صمّم وعدّل» أو «اطلب الآن» لتجهيزه بتفاصيلكم الخاصة",
      filterAll: "الكل",
      filterVip: "قوالب VIP",
      filterLove: "حب ورومانسية",
      filterOccasions: "مناسبات وأعياد",
      searchPlaceholder: "ابحث عن قالب (عيد ميلاد، خطوبة، حب...)",
      orderTitle: "اطلب هديتك الرقمية",
      orderSub: "اختر القالب وحدد نظام التنفيذ المناسب لك، ثم أرسل بياناتك مباشرة لفريقنا عبر واتساب",
      step1: "اختيار القالب",
      step2: "نظام التنفيذ",
      step3: "تأكيد الطلب",
      directModeTitle: "تنفيذ بواسطة HeartLink",
      studioModeTitle: "استوديو التصميم (صمّم بنفسك)",
      sendOrderWa: "إرسال الطلب عبر واتساب",
      couponPlaceholder: "\u200Fأدخل كود الخصم مثال \u2066HEART10\u2069",
      couponApply: "تطبيق الكوبون",
      couponRemove: "إزالة",
      priceOriginal: "السعر الأساسي",
      priceOffer: "سعر العرض",
      priceCouponDiscount: "خصم الكوبون",
      priceFinal: "الإجمالي النهائي",
      currency: "جنيه",
      reviewsTitle: "آراء العملاء",
      reviewsSub: "تجارب حقيقية لعملاء اختاروا HeartLink لمناسباتهم الخاصة",
      detailsTitle: "ليه تختار HeartLink؟",
      stepsTitle: "اطلب هديتك في 3 خطوات واضحة",
      rewardsTitle: "اكسب هدية VIP مجانية",
      faqTitle: "الأسئلة الشائعة",
      contactTitle: "جاهز تبهرهم؟",
      portalOverview: "الرئيسية",
      portalGifts: "هداياي ودعواتي",
      portalNotifications: "الإشعارات",
      portalSettings: "الإعدادات",
      portalFavorites: "المفضلة",
      portalOccasions: "مناسباتي",
      portalDomains: "نطاق خاص"
    },
    en: {
      brandTagline: "More Than a Gift",
      navHome: "Home",
      navDemo: "Templates",
      navOrder: "Order Now",
      navReviews: "Reviews",
      navMore: "More",
      navAccount: "Account",
      loginBtn: "Sign In",
      backHome: "Back to Home",
      orderNow: "Order Your Gift",
      browseAllTemplates: "Browse All Templates",
      refresh: "Refresh",
      skipIntro: "Skip ✕",
      heroLine1: "Not Just a Gift..",
      heroLine2: "It's a Story Told",
      heroDesc: "Turn your memories and special moments into an interactive digital gift blending creativity and emotion.",
      heroEyebrow: "Interactive Digital Gifts Platform in Egypt",
      heroCta: "Explore Templates",
      heroSecondaryCta: "Design It Yourself",
      installShort: "Install",
      metric1: "Digital Gifts Delivered",
      metric2: "Interactive Templates",
      metric3: "Live Preview & Support",
      heroCardBadge: "New Release • 2027",
      heroCardTitle: "Christmas Tree 2027",
      heroCardDesc: "Drag & drop tree decorating, live lights & polaroids",
      heroCardCta: "Preview",
      heroTile1Title: "Password Privacy",
      heroTile1Sub: "Strictly private for you both",
      heroTile2Title: "Link, App, or QR",
      heroTile2Sub: "Works smoothly everywhere",
      feat1Title: "Unique Designs",
      feat1Sub: "Modern & crafted",
      feat2Title: "Private & Secure",
      feat2Sub: "Password-ready",
      feat3Title: "Fast Creation",
      feat3Sub: "Ready in minutes",
      feat4Title: "24/7 Support",
      feat4Sub: "Always with you",
      storiesTitle: "Choose How to Tell Your Story",
      storiesSub: "Pick a live-preview template, customize it yourself in our visual studio, or order a bespoke VIP experience.",
      ctaTitle: "Ready to Begin?",
      ctaSub: "Explore HeartLink and craft an unforgettable gift today.",
      ctaBtn: "Get Started",
      demoTitle: "Our Template Gallery",
      demoSub: "Preview every template live on your device, then customize it directly or let our team craft it for you.",
      filterAll: "All",
      filterVip: "VIP Templates",
      filterLove: "Love & Romance",
      filterOccasions: "Occasions & Events",
      searchPlaceholder: "Search templates (birthday, engagement, love...)",
      orderTitle: "Order Your Digital Gift",
      orderSub: "Choose your template and creation mode, apply any promo code, and submit your order seamlessly.",
      step1: "Pick Template",
      step2: "Creation Mode",
      step3: "Confirm Order",
      directModeTitle: "Crafted by HeartLink Team",
      studioModeTitle: "Design Studio (Self-Customize)",
      sendOrderWa: "Send Order via WhatsApp",
      couponPlaceholder: "Enter promo code (e.g. HEART10)",
      couponApply: "Apply Code",
      couponRemove: "Remove",
      priceOriginal: "Original Price",
      priceOffer: "Offer Price",
      priceCouponDiscount: "Promo Discount",
      priceFinal: "Final Total",
      currency: "EGP",
      reviewsTitle: "Customer Reviews",
      reviewsSub: "Real experiences from customers who chose HeartLink for their special occasions.",
      detailsTitle: "Why Choose HeartLink?",
      stepsTitle: "Order Your Gift in 3 Simple Steps",
      rewardsTitle: "Win a Free VIP Gift",
      faqTitle: "Frequently Asked Questions",
      contactTitle: "Ready to Amaze Them?",
      portalOverview: "Overview",
      portalGifts: "My Gifts",
      portalNotifications: "Notifications",
      portalSettings: "Settings",
      portalFavorites: "Favorites",
      portalOccasions: "Occasions",
      portalDomains: "Custom Domain"
    }
  };

  var currentLang = "ar";

  function loadInitialLang() {
    try {
      var saved = global.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "ar") return saved;
    } catch (e) {}
    return "ar";
  }

  function t(key, fallback) {
    var table = DICT[currentLang] || DICT.ar;
    if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    if (Object.prototype.hasOwnProperty.call(DICT.ar, key)) return DICT.ar[key];
    return fallback !== undefined ? fallback : key;
  }

  function formatNumber(val) {
    var num = Number(val || 0);
    if (!isFinite(num)) return "0";
    try {
      return new Intl.NumberFormat(currentLang === "en" ? "en-US" : "ar-EG").format(num);
    } catch (e) {
      return String(num);
    }
  }

  function formatPrice(val) {
    var num = Math.max(0, Math.round(Number(val || 0)));
    return num + " " + t("currency");
  }

  function formatDate(tsOrIso, includeTime) {
    if (!tsOrIso) return "—";
    var d = new Date(tsOrIso);
    if (isNaN(d.getTime())) return String(tsOrIso);
    try {
      var locale = currentLang === "en" ? "en-US" : "ar-EG";
      var opts = includeTime
        ? { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
        : { year: "numeric", month: "short", day: "numeric" };
      return d.toLocaleString(locale, opts);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function setText(selector, value) {
    var el = document.querySelector(selector);
    if (el && value) el.textContent = value;
  }

  function applyDomTranslations() {
    var isEn = currentLang === "en";
    document.documentElement.lang = currentLang;
    document.documentElement.dir = isEn ? "ltr" : "rtl";

    /* Update language toggle buttons */
    document.querySelectorAll('[data-action="toggle-lang"]').forEach(function (btn) {
      btn.textContent = isEn ? "عربي" : "EN";
      btn.setAttribute("aria-label", isEn ? "التبديل للعربية" : "Switch to English");
      btn.title = isEn ? "التبديل للعربية" : "Switch to English";
    });

    /* Generic data-i18n & data-i18n-placeholder attributes */
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (k) el.textContent = t(k, el.textContent);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var k = el.getAttribute("data-i18n-placeholder");
      if (k) el.setAttribute("placeholder", t(k, el.getAttribute("placeholder") || ""));
    });

    /* Core Landing & Views */
    var heroHeading = document.getElementById("hero-main-heading");
    if (heroHeading) {
      while (heroHeading.firstChild) heroHeading.removeChild(heroHeading.firstChild);
      heroHeading.appendChild(document.createTextNode(t("heroLine1") + " "));
      var accent = document.createElement("span");
      accent.className = "hero-title-accent";
      accent.textContent = t("heroLine2");
      heroHeading.appendChild(accent);
    }
    setText(".hero-description", t("heroDesc"));
    setText(".hl-editorial-eyebrow > span:last-child", t("heroEyebrow"));
    setText(".hero-cta-group .btn-primary span", t("heroCta"));
    setText(".hero-cta-group .btn-secondary span", t("heroSecondaryCta"));
    setText("#heartlink-install-btn span", t("installShort"));

    var metricSpans = document.querySelectorAll(".hl-hero-metric span");
    if (metricSpans[0]) metricSpans[0].textContent = t("metric1");
    if (metricSpans[1]) metricSpans[1].textContent = t("metric2");
    if (metricSpans[2]) metricSpans[2].textContent = t("metric3");

    setText(".hl-hero-frame-badge", t("heroCardBadge"));
    setText(".hl-hero-frame-meta strong", t("heroCardTitle"));
    setText(".hl-hero-frame-meta > div > span", t("heroCardDesc"));
    setText(".hl-hero-frame-cta > span", t("heroCardCta"));

    var tileStrongs = document.querySelectorAll(".hl-hero-mini-tile strong");
    var tileSpans = document.querySelectorAll(".hl-hero-mini-tile span");
    if (tileStrongs[0]) tileStrongs[0].textContent = t("heroTile1Title");
    if (tileSpans[0]) tileSpans[0].textContent = t("heroTile1Sub");
    if (tileStrongs[1]) tileStrongs[1].textContent = t("heroTile2Title");
    if (tileSpans[1]) tileSpans[1].textContent = t("heroTile2Sub");

    var featTitles = document.querySelectorAll(".feature-pill-text strong");
    var featSubs = document.querySelectorAll(".feature-pill-text span");
    for (var i = 0; i < 4; i++) {
      if (featTitles[i]) featTitles[i].textContent = t("feat" + (i + 1) + "Title");
      if (featSubs[i]) featSubs[i].textContent = t("feat" + (i + 1) + "Sub");
    }

    setText("#stories-title", t("storiesTitle"));
    setText(".section-heading-sub", t("storiesSub"));
    setText("#cta-title", t("ctaTitle"));
    setText(".cta-banner-content p", t("ctaSub"));
    setText(".cta-banner-content .btn span", t("ctaBtn"));

    setText("#demo-title", t("demoTitle"));
    setText("#demo .section-subtitle", t("demoSub"));
    setText('#demo .filter-chip[data-filter="all"]', t("filterAll"));
    var vipChip = document.querySelector('#demo .filter-chip[data-filter="vip"]');
    if (vipChip) {
      while (vipChip.firstChild) vipChip.removeChild(vipChip.firstChild);
      if (isEn) {
        var vipBadgeEn = document.createElement("span");
        vipBadgeEn.className = "pixel-badge-en";
        vipBadgeEn.textContent = "VIP";
        vipChip.append(vipBadgeEn, document.createTextNode(" Templates"));
      } else {
        var vipBadgeAr = document.createElement("span");
        vipBadgeAr.className = "pixel-badge-en";
        vipBadgeAr.textContent = "VIP";
        vipChip.append(document.createTextNode("قوالب "), vipBadgeAr);
      }
    }
    setText('#demo .filter-chip[data-filter="love"]', t("filterLove"));
    setText('#demo .filter-chip[data-filter="occasions"]', t("filterOccasions"));
    var searchInp = document.getElementById("templates-search-input");
    if (searchInp) searchInp.placeholder = t("searchPlaceholder");
    document.querySelectorAll('[data-action="refresh-view"] span').forEach(function (s) {
      s.textContent = t("refresh");
    });

    /* Subview Topbar Pills & Guest Account Label */
    document.querySelectorAll('.subview-topbar .back-home-pill[data-scroll-to="home"] span').forEach(function (s) {
      s.textContent = t("backHome");
    });
    document.querySelectorAll('.subview-topbar .back-home-pill[data-scroll-to="new-order"] span').forEach(function (s) {
      s.textContent = t("orderNow");
    });
    document.querySelectorAll('.subview-topbar .back-home-pill[data-scroll-to="demo"] span').forEach(function (s) {
      s.textContent = t("browseAllTemplates");
    });
    var isSignedIn = Boolean(global.HeartLinkAccount && typeof global.HeartLinkAccount.getCurrentUser === "function" && global.HeartLinkAccount.getCurrentUser());
    if (!isSignedIn) {
      document.querySelectorAll(".hl-account-btn-label").forEach(function (s) {
        s.textContent = t("loginBtn");
      });
    }
    var stepSpans = document.querySelectorAll(".order-stepper-item > span:last-child");
    if (stepSpans[0]) stepSpans[0].textContent = t("step1");
    if (stepSpans[1]) stepSpans[1].textContent = t("step2");
    if (stepSpans[2]) stepSpans[2].textContent = t("step3");

    setText("#order-title", t("orderTitle"));
    setText("#new-order .section-subtitle", t("orderSub"));
    setText("#reviews-title", t("reviewsTitle"));
    setText("#reviews .section-subtitle", t("reviewsSub"));
    setText("#details-title", t("detailsTitle"));
    setText("#steps-title", t("stepsTitle"));
    setText("#rewards-title", t("rewardsTitle"));
    setText("#faq-title", t("faqTitle"));
    setText("#contact-title", t("contactTitle"));

    /* Navigation Dock Labels */
    var navMap = {
      home: t("navHome"),
      demo: t("navDemo"),
      "new-order": t("navOrder"),
      reviews: t("navReviews"),
      more: t("navMore")
    };
    Object.keys(navMap).forEach(function (k) {
      document.querySelectorAll('.desktop-nav-link[data-nav-target="' + k + '"] > span, .bottom-nav-item[data-nav-target="' + k + '"] > span').forEach(function (sp) {
        sp.textContent = navMap[k];
      });
    });

    /* Re-render dynamic templates gallery to update language labels */
    if (global.HeartLinkContent && typeof global.HeartLinkContent.renderDemos === "function") {
      global.HeartLinkContent.renderDemos();
    }
    if (typeof global.heartlinkApplyTemplateFilter === "function") {
      global.heartlinkApplyTemplateFilter();
    }

    try {
      global.dispatchEvent(new CustomEvent("heartlink:langchange", { detail: { lang: currentLang, dir: isEn ? "ltr" : "rtl" } }));
    } catch (e) {}
  }

  function setLang(nextLang, persist) {
    var clean = nextLang === "en" ? "en" : "ar";
    currentLang = clean;
    if (persist !== false) {
      try { global.localStorage.setItem(STORAGE_KEY, clean); } catch (e) {}
    }
    applyDomTranslations();
    if (persist !== false && global.HeartLinkToast) {
      global.HeartLinkToast.info(
        clean === "en" ? "Language switched to English (LTR)." : "تم التبديل إلى اللغة العربية (RTL).",
        clean === "en" ? "Language" : "اللغة"
      );
    }
    return clean;
  }

  function toggleLang() {
    return setLang(currentLang === "ar" ? "en" : "ar", true);
  }

  currentLang = loadInitialLang();
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === "en" ? "ltr" : "rtl";

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-action="toggle-lang"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        toggleLang();
      });
    });
    if (currentLang !== "ar") {
      applyDomTranslations();
    } else {
      document.querySelectorAll('[data-action="toggle-lang"]').forEach(function (btn) {
        btn.textContent = "EN";
      });
    }
  });

  global.HeartLinkI18n = Object.freeze({
    getLang: function () { return currentLang; },
    isEnglish: function () { return currentLang === "en"; },
    setLang: setLang,
    toggleLang: toggleLang,
    t: t,
    formatNumber: formatNumber,
    formatPrice: formatPrice,
    formatDate: formatDate,
    applyDom: applyDomTranslations
  });
})(window, document);
