(function (global, document) {
  "use strict";

  var defaults = global.HeartLinkDefaultContent || {};
  var subscriptions = [];
  var demoByUrl = new Map();

  function text(value, fallback) {
    if (value === undefined || value === null || value === "") return fallback || "";
    return String(value);
  }

  function list(data, fallback) {
    var source = data && Object.keys(data).length ? data : fallback || {};
    return Object.keys(source).map(function (id) {
      return Object.assign({ id: id }, source[id]);
    }).filter(function (item) {
      return !item.hidden && item.visible !== false;
    }).sort(function (left, right) {
      return Number(left.order || 0) - Number(right.order || 0);
    });
  }

  function safeHttpsUrl(value) {
    if (typeof global.heartlinkSafeHttpsUrl === "function") return global.heartlinkSafeHttpsUrl(value);
    try {
      var url = new URL(String(value || "").trim());
      return url.protocol === "https:" ? url.href : "";
    } catch (error) {
      return "";
    }
  }



  function safeDemoUrl(value) {
    var raw = String(value || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "/" && raw.charAt(1) !== "/") {
      try {
        return new URL(raw, global.location.origin).href;
      } catch (e) {
        return raw;
      }
    }
    return safeHttpsUrl(raw);
  }

  function safeImageUrl(value) {
    var raw = String(value || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "/" && raw.charAt(1) !== "/") return raw;
    if (typeof global.heartlinkSafeImageUrl === "function") return global.heartlinkSafeImageUrl(raw);
    try {
      var url = new URL(raw);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch (error) {
      return "";
    }
  }

  function safeColor(value) {
    var color = text(value).trim();
    if (!color || /^#(?:000|000000|09090b|111|111111)$/i.test(color) || /^rgb\(\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(color) || /^black$/i.test(color)) {
      return "";
    }
    return color.length <= 80 && !/[;{}<>]/.test(color) && global.CSS && CSS.supports("color", color) ? color : "";
  }

  function safeIcon(value) {
    var icon = text(value).trim();
    return /^fa-[a-z0-9-]{1,64}$/i.test(icon) ? icon : "fa-eye";
  }

  function safeStyle(value) {
    var style = text(value).trim();
    return style && style.length <= 350 && !/(?:url\s*\(|@import|expression\s*\(|javascript:|[<>"'])/i.test(style) ? style : "";
  }

  function setCssVariable(name, value) {
    var color = safeColor(value);
    if (color) document.documentElement.style.setProperty(name, color);
    else document.documentElement.style.removeProperty(name);
  }

  function replaceChildren(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function createElement(tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function stripUiEmoji(value) {
    return String(value || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function createPixelIcon(symbolId, extraClass) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "px-icon" + (extraClass ? " " + extraClass : ""));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS(ns, "use");
    use.setAttribute("href", "#" + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function renderHeroTitle(value) {
    var title = document.querySelector(".hero-title-main");
    if (!title) return;
    var label = text(value, defaults.settings && defaults.settings.heroTitle);
    replaceChildren(title);
    var highlight = "لا تُنسى";
    var position = label.indexOf(highlight);
    if (position === -1) {
      title.textContent = label;
      return;
    }
    title.append(document.createTextNode(label.slice(0, position)));
    title.append(createElement("span", "blue-word", highlight));
    title.append(document.createTextNode(label.slice(position + highlight.length)));
  }

  function updateSettings(value) {
    var settings = Object.assign({}, defaults.settings || {}, value || {});

    if (typeof global.setHeartLinkPageMeta === "function") {
      global.setHeartLinkPageMeta(global.heartlinkCurrentPage || "home");
    }

    var marqueeTrack = document.querySelector(".ramadan-track");
    var marqueeText = stripUiEmoji(text(settings.marqueeText, defaults.settings && defaults.settings.marqueeText)).slice(0, 600);
    if (marqueeTrack && marqueeText) {
      marqueeTrack.querySelectorAll(".ramadan-item").forEach(function (item) {
        item.textContent = marqueeText;
      });
    }

    var whatsapp = text(settings.whatsapp, defaults.settings && defaults.settings.whatsapp).replace(/\D/g, "");
    global.HEARTLINK_WHATSAPP = whatsapp || "201125674359";
    if (whatsapp) {
      document.querySelectorAll('a[data-dynamic-whatsapp], #contact a[href*="wa.me"], #rewards .rewards-whatsapp').forEach(function (link) {
        link.href = "https://wa.me/" + whatsapp;
      });
    }

    var tiktok = safeHttpsUrl(settings.tiktok);
    if (tiktok) {
      document.querySelectorAll('a[data-dynamic-tiktok], #contact a[href*="tiktok"]').forEach(function (link) {
        link.href = tiktok;
      });
    }

    if (settings.maintenance) showMaintenance(text(settings.maintenanceMessage, "الموقع تحت التطوير حاليًا، برجاء العودة لاحقًا."));
  }

  function parseDemoMeta(demo) {
    var title = text(demo.title, "نموذج مميز").trim();
    var category = text(demo.category).trim();
    var rawNote = text(demo.password || demo.pass || demo.subtitle).trim();
    var isPasswordLike = /^(?:الباسورد|الباسوورد|باسورد|password|pass)\s*[:：]?/i.test(rawNote) ||
      /^(?:[0-9]{1,6}(?:\/[0-9]{1,4}){0,2}|[a-zA-Z0-9._-]{1,12}|ملاك)$/.test(rawNote);
    var passwordBadge = "";
    var description = "";

    if (rawNote) {
      if (isPasswordLike) {
        passwordBadge = /^(?:الباسورد|الباسوورد|باسورد|password|pass)/i.test(rawNote)
          ? rawNote
          : "الباسورد: " + rawNote;
      } else {
        description = rawNote;
      }
    }

    if (!description) {
      if (/حب|عشق|Love|Valentine/i.test(title + " " + category)) {
        description = "قالب رومانسي تفاعلي للذكريات والصور والرسائل مع موسيقى هادئة.";
      } else if (/خطوب|فرح|زواج|Refuge|Engagement/i.test(title + " " + category)) {
        description = "تصميم فاخر للمناسبات السعيدة مع عداد للذكريات ورسالة خاصة.";
      } else if (/ميلاد|Birthday/i.test(title)) {
        description = "مفاجأة عيد ميلاد تفاعلية بالصور والتهاني والمؤثرات المميزة.";
      } else if (/عيد|رمضان/i.test(title)) {
        description = "معايدة وتجربة رقمية احتفالية أنيقة مناسبة للمشاركة السريعة.";
      } else if (/Memory|الفضاء|Digital/i.test(title)) {
        description = "صندوق ذكريات رقمي بتصميم عصري لعرض الصور واللحظات الخاصة.";
      } else if (category) {
        description = category + " — تصميم رقمي تفاعلي مخصص لهديتك.";
      } else {
        description = "قالب هدية رقمية تفاعلية جاهز للتخصيص بالصور والرسائل والموسيقى.";
      }
    }

    return {
      title: title,
      description: description,
      passwordBadge: passwordBadge
    };
  }

  function normalizeTemplatePricing(raw) {
    if (!raw || typeof raw !== "object") return null;
    var originalPrice = Number(raw.originalPrice);
    var currentPrice = Number(raw.currentPrice);
    var discountPercent = Number(raw.discountPercent);
    if (!isFinite(originalPrice) || !isFinite(currentPrice) || originalPrice <= 0 || currentPrice <= 0) {
      return null;
    }
    return {
      originalPrice: Math.round(originalPrice),
      currentPrice: Math.round(currentPrice),
      discountPercent: isFinite(discountPercent) && discountPercent > 0 ? Math.round(discountPercent) : 0,
      currency: text(raw.currency, "جنيه").trim() || "جنيه"
    };
  }

  function buildUnifiedLocalTemplatesSource() {
    var cfg = global.HeartLinkStudioConfig;
    if (cfg && typeof cfg.getActiveTemplates === "function") {
      var minPriceLabel = typeof cfg.getMinPackagePriceLabel === "function"
        ? ("يبدأ من " + cfg.getMinPackagePriceLabel())
        : "يبدأ من 200 ج";
      return cfg.getActiveTemplates().map(function (tpl, idx) {
        var explicitPricing = tpl.pricing || (typeof cfg.getTemplatePricing === "function" ? cfg.getTemplatePricing(tpl.id) : null);
        return {
          id: tpl.id,
          fileNumber: tpl.fileNumber,
          title: stripUiEmoji(tpl.title),
          description: stripUiEmoji(tpl.description),
          category: tpl.category,
          password: tpl.previewPassword || "",
          cover: tpl.cover || "/heartlink.eg/assets/pixel/card-letter.jpg",
          url: tpl.filePath,
          vip: Boolean(tpl.vip),
          icon: tpl.category === "occasions" ? "fa-gift" : "fa-heart",
          price: minPriceLabel,
          pricing: explicitPricing || null,
          order: idx + 1
        };
      });
    }
    if (cfg && Array.isArray(cfg.TEMPLATES) && cfg.TEMPLATES.length) {
      return cfg.TEMPLATES.map(function (tpl, idx) {
        var explicitPricing = tpl.pricing || (typeof cfg.getTemplatePricing === "function" ? cfg.getTemplatePricing(tpl.id) : null);
        return {
          id: tpl.id,
          fileNumber: tpl.fileNumber,
          title: stripUiEmoji(tpl.title),
          description: stripUiEmoji(tpl.description),
          category: tpl.category,
          password: tpl.previewPassword || "",
          cover: tpl.cover || "/heartlink.eg/assets/pixel/card-letter.jpg",
          url: tpl.filePath,
          vip: Boolean(tpl.vip),
          icon: tpl.category === "occasions" ? "fa-gift" : "fa-heart",
          price: "يبدأ من 200 ج",
          pricing: explicitPricing || null,
          order: idx + 1
        };
      });
    }
    return list(null, defaults.demos);
  }

  function renderDemos() {
    var grid = document.querySelector("#demo .demo-grid");
    if (!grid) return;
    demoByUrl.clear();
    replaceChildren(grid);
    var normalizedDemos = [];

    /* Unified Local Gallery: ONLY the 22 local templates (/heartlink.eg/templates/1.html .. /heartlink.eg/templates/22.html) */
    buildUnifiedLocalTemplatesSource().forEach(function (demo) {
      var demoUrl = safeDemoUrl(demo.url);
      var parsedMeta = {
        title: stripUiEmoji(text(demo.title, "قالب HeartLink").trim()),
        description: stripUiEmoji(text(demo.description, parseDemoMeta(demo).description).trim()),
        passwordBadge: text(demo.password, "").trim()
      };
      var coverUrl = safeImageUrl(demo.cover);
      var pricing = normalizeTemplatePricing(demo.pricing);
      var priceText = text(demo.price, "يبدأ من 200 ج").trim();
      var demoItem = {
        id: demo.id || "",
        fileNumber: demo.fileNumber || 1,
        title: parsedMeta.title,
        description: parsedMeta.description,
        category: demo.category || "love",
        password: parsedMeta.passwordBadge,
        price: priceText,
        pricing: pricing,
        cover: coverUrl,
        url: demoUrl,
        vip: !!demo.vip,
        icon: safeIcon(demo.icon),
        iconStyle: safeStyle(demo.iconStyle)
      };
      normalizedDemos.push(demoItem);

      var card = createElement("article", "demo-card" + (demo.vip ? " gold-edition" : "") + (demoUrl ? "" : " is-disabled"));
      card.dataset.demoUrl = demoUrl;
      card.dataset.templateId = demoItem.id;
      card.dataset.templateCategory = demoItem.category;
      if (demoUrl) demoByUrl.set(demoUrl.replace(/\/+$/, "").toLowerCase(), demoItem);

      var mediaWrap = createElement("div", "demo-media-wrap");
      if (coverUrl) {
        var cover = createElement("div", "demo-cover");
        var image = document.createElement("img");
        image.src = coverUrl;
        image.alt = parsedMeta.title;
        image.loading = "lazy";
        image.decoding = "async";
        image.addEventListener("error", function () {
          cover.classList.add("is-icon-fallback");
          replaceChildren(cover);
          var fallbackIcon = createElement("div", "demo-icon");
          if (demoItem.iconStyle) fallbackIcon.style.cssText = demoItem.iconStyle;
          fallbackIcon.appendChild(createElement("i", "fa-solid " + demoItem.icon));
          cover.appendChild(fallbackIcon);
        });
        cover.appendChild(image);
        if (global.HeartLinkSkeleton && typeof global.HeartLinkSkeleton.bindImage === "function") {
          global.HeartLinkSkeleton.bindImage(image, cover);
        }
        mediaWrap.appendChild(cover);
      } else {
        var coverFallback = createElement("div", "demo-cover is-icon-fallback");
        var iconWrap = createElement("div", "demo-icon");
        if (demoItem.iconStyle) iconWrap.style.cssText = demoItem.iconStyle;
        iconWrap.appendChild(createElement("i", "fa-solid " + demoItem.icon));
        coverFallback.appendChild(iconWrap);
        mediaWrap.appendChild(coverFallback);
      }

      if (demoUrl) {
        var hoverPreview = createElement("div", "demo-hover-preview");
        hoverPreview.setAttribute("aria-hidden", "true");
        var hoverPill = document.createElement("span");
        hoverPill.appendChild(createPixelIcon("px-eye", "px-icon--sm"));
        hoverPill.appendChild(document.createTextNode(" معاينة حية"));
        hoverPreview.appendChild(hoverPill);
        mediaWrap.appendChild(hoverPreview);
      }

      if (demo.vip) {
        var vipBadge = createElement("span", "demo-vip-badge pixel-badge-en");
        vipBadge.appendChild(createPixelIcon("px-crown", "px-icon--xs"));
        vipBadge.appendChild(document.createTextNode(" VIP"));
        mediaWrap.appendChild(vipBadge);
      }

      if (demoItem.id) {
        var isFav = Boolean(
          global.HeartLinkAccount &&
          typeof global.HeartLinkAccount.isFavorite === "function" &&
          global.HeartLinkAccount.isFavorite(demoItem.id)
        );
        var favBtn = createElement("button", "demo-fav-btn" + (isFav ? " is-favorited" : ""));
        favBtn.type = "button";
        favBtn.setAttribute("data-fav-tpl-id", demoItem.id);
        favBtn.setAttribute("aria-pressed", String(isFav));
        favBtn.setAttribute("aria-label", isFav ? "إزالة من المفضلة" : "حفظ في المفضلة");
        favBtn.title = isFav ? "محفوظ في المفضلة" : "إضافة للمفضلة";
        favBtn.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>' +
          "</svg>";
        favBtn.addEventListener("click", function (event) {
          event.stopPropagation();
          event.preventDefault();
          if (global.HeartLinkAccount && typeof global.HeartLinkAccount.toggleFavorite === "function") {
            global.HeartLinkAccount.toggleFavorite(demoItem.id, parsedMeta.title);
          }
        });
        mediaWrap.appendChild(favBtn);
      }

      if (parsedMeta.passwordBadge) {
        var passChip = createElement("span", "demo-pass-chip");
        passChip.appendChild(createPixelIcon("px-key", "px-icon--xs"));
        passChip.appendChild(document.createTextNode(" " + parsedMeta.passwordBadge));
        mediaWrap.appendChild(passChip);
      }

      card.appendChild(mediaWrap);

      var body = createElement("div", "demo-body");

      var metaRow = createElement("div", "demo-meta-row");
      var tierPill = createElement("span", "demo-tier-pill" + (demo.vip ? " is-vip" : ""));
      tierPill.textContent = demo.vip ? "باقة VIP" : "قالب تفاعلي";
      metaRow.appendChild(tierPill);
      if (!pricing && priceText) {
        metaRow.appendChild(createElement("span", "demo-price-tag", priceText));
      }
      body.appendChild(metaRow);

      var info = createElement("div", "demo-info");
      var titleHeading = createElement("h3", "demo-title", parsedMeta.title);
      info.append(titleHeading);
      info.append(createElement("p", "demo-desc", parsedMeta.description));
      body.appendChild(info);

      if (pricing) {
        var priceBox = createElement("div", "demo-price-glass");
        priceBox.dataset.priceTier = String(pricing.currentPrice);
        priceBox.setAttribute(
          "aria-label",
          "السعر الحالي " + pricing.currentPrice + " " + pricing.currency +
          " بدلاً من " + pricing.originalPrice + " " + pricing.currency +
          (pricing.discountPercent ? (" بخصم " + pricing.discountPercent + "%") : "")
        );

        var priceValues = createElement("div", "demo-price-values");
        var currentEl = createElement("span", "demo-price-current");
        currentEl.appendChild(createElement("strong", "demo-price-num", String(pricing.currentPrice)));
        currentEl.appendChild(createElement("span", "demo-price-currency", pricing.currency));
        priceValues.appendChild(currentEl);

        var oldEl = document.createElement("del");
        oldEl.className = "demo-price-old";
        oldEl.textContent = pricing.originalPrice + " " + pricing.currency;
        priceValues.appendChild(oldEl);

        priceBox.appendChild(priceValues);

        if (pricing.discountPercent > 0) {
          var discountBadge = createElement("span", "demo-price-discount", "خصم " + pricing.discountPercent + "%");
          priceBox.appendChild(discountBadge);
        }

        body.appendChild(priceBox);
      }

      var actions = createElement("div", "demo-card-actions");

      var previewBtn = createElement("button", "demo-btn-preview");
      previewBtn.type = "button";
      previewBtn.disabled = !demoUrl;
      previewBtn.appendChild(createPixelIcon("px-eye", "px-icon--sm"));
      previewBtn.appendChild(createElement("span", "", "معاينة"));
      previewBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        if (!demoUrl) return;
        global.trackDemoPreview(demoUrl, demoItem);
      });

      var orderBtn = createElement("button", "demo-btn-order");
      orderBtn.type = "button";
      orderBtn.appendChild(createPixelIcon("px-sliders", "px-icon--sm"));
      orderBtn.appendChild(createElement("span", "", "صمّم وعدّل"));
      orderBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        if (typeof global.heartlinkSelectTemplateForOrder === "function") {
          global.heartlinkSelectTemplateForOrder(demoItem, true, true);
        }
      });

      actions.append(previewBtn, orderBtn);
      body.appendChild(actions);
      card.appendChild(body);

      mediaWrap.addEventListener("click", function () {
        if (!demoUrl) return;
        global.trackDemoPreview(demoUrl, demoItem);
      });

      grid.appendChild(card);
    });

    global.heartlinkDemosList = normalizedDemos;
    renderEditorialShowcase(normalizedDemos);
    grid.classList.remove("hl-content-reveal");
    void grid.offsetWidth;
    grid.classList.add("hl-content-reveal");
    if (!normalizedDemos.length) {
      var noTpls = createElement("div", "hl-section-locked-card hl-section-locked-card--compact");
      noTpls.appendChild(createElement("p", "hl-locked-msg", "لا توجد قوالب متاحة للعرض حالياً."));
      grid.appendChild(noTpls);
      var badge = document.getElementById("templates-count-badge");
      if (badge) badge.textContent = "0 قالب متاح حالياً";
    }
    if (typeof global.heartlinkSyncOrderTemplates === "function") {
      global.heartlinkSyncOrderTemplates(normalizedDemos);
    }
    if (typeof global.heartlinkApplyTemplateFilter === "function") {
      global.heartlinkApplyTemplateFilter();
    }
    try {
      var sp = new URLSearchParams(global.location.search || "");
      var deepTpl = sp.get("tpl");
      if (deepTpl && !global._hlDeepTplOpened && global.HeartLinkTemplateDetail) {
        var foundTpl = normalizedDemos.find(function (d) { return d.id === deepTpl; });
        if (foundTpl) {
          global._hlDeepTplOpened = true;
          global.setTimeout(function () { global.HeartLinkTemplateDetail.open(foundTpl); }, 280);
        }
      }
    } catch (e) {}
  }

  function renderEditorialShowcase() {
    var host = document.getElementById("hl-editorial-showcase");
    if (!host) return;
    replaceChildren(host);
    host.hidden = true;
  }

  // =========================================================================
  // Customer Reviews – High Performance Rainbow Arc Carousel & Lightbox
  // =========================================================================
  var currentReviewsList = [];
  var lightboxIndex = 0;
  var lightboxBound = false;

  var reviewsArc = {
    initialized: false,
    isInViewport: true,
    slider: null,
    track: null,
    cards: [],
    innerCards: [],
    baseSetCount: 0,
    position: 0,
    speed: 0.65,
    isPaused: false,
    isDragging: false,
    isLightboxOpen: false,
    startX: 0,
    startY: 0,
    dragDistance: 0,
    lastPosition: 0,
    sliderWidth: 0,
    sliderCenter: 0,
    radius: 300,
    cardWidth: 126,
    gap: 12,
    cardStep: 138,
    trackPadding: 24,
    singleSetWidth: 0,
    lastTime: 0,
    reducedMotion: global.matchMedia ? global.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false }
  };

  function updateReviewsArcMetrics() {
    if (!reviewsArc.slider || !reviewsArc.track) return;
    var w = reviewsArc.slider.offsetWidth;
    if (!w) {
      var glass = document.querySelector("#reviews .glass-card") || document.querySelector(".content-section.active .glass-card");
      w = glass ? Math.max(280, glass.offsetWidth - 32) : Math.min(global.innerWidth - 32, 960);
    }
    reviewsArc.sliderWidth = w;
    reviewsArc.sliderCenter = w / 2;
    reviewsArc.radius = Math.max(w * 0.48, 300);

    var firstCard = reviewsArc.cards[0];
    if (firstCard) {
      var isMobile = global.innerWidth <= 640;
      reviewsArc.cardWidth = firstCard.offsetWidth || (isMobile ? 196 : 248);
      var trackStyle = global.getComputedStyle(reviewsArc.track);
      var computedGap = parseFloat(trackStyle.gap || trackStyle.columnGap);
      var computedPad = parseFloat(trackStyle.paddingLeft);
      reviewsArc.gap = !isNaN(computedGap) ? computedGap : 16;
      reviewsArc.trackPadding = !isNaN(computedPad) ? computedPad : 28;
      reviewsArc.cardStep = reviewsArc.cardWidth + reviewsArc.gap;
      reviewsArc.singleSetWidth = reviewsArc.cardStep * reviewsArc.baseSetCount;
    }
  }

  function renderReviewsArcFrame() {
    if (!reviewsArc.track || !reviewsArc.cards.length) return;

    if (reviewsArc.singleSetWidth > 0) {
      reviewsArc.position = ((reviewsArc.position % reviewsArc.singleSetWidth) + reviewsArc.singleSetWidth) % reviewsArc.singleSetWidth;
    }

    reviewsArc.track.style.transform = "translate3d(" + (-reviewsArc.position.toFixed(2)) + "px, 0, 0)";

    var pad = reviewsArc.trackPadding;
    var step = reviewsArc.cardStep;
    var halfCard = reviewsArc.cardWidth / 2;
    var pos = reviewsArc.position;
    var center = reviewsArc.sliderCenter;
    var radius = reviewsArc.radius || 300;
    var isMobile = reviewsArc.sliderWidth <= 640;
    var arcHeight = isMobile ? 10 : 16;
    var arcAngle = isMobile ? 4.5 : 6.5;

    for (var i = 0; i < reviewsArc.cards.length; i++) {
      var cardCenterInTrack = pad + (i * step) + halfCard;
      var cardScreenCenter = cardCenterInTrack - pos;
      var distFromCenter = (cardScreenCenter - center) / radius;

      if (distFromCenter > -2.3 && distFromCenter < 2.3) {
        var curveY = Math.pow(distFromCenter, 2) * arcHeight;
        var rotation = distFromCenter * arcAngle;
        var scale = Math.max(0.85, 1 - Math.pow(distFromCenter, 2) * 0.07);
        var zIndex = Math.round((1 - Math.min(1, Math.abs(distFromCenter))) * 50);

        var card = reviewsArc.cards[i];
        if (card && !card.matches(":hover")) {
          card.style.zIndex = String(zIndex);
        }

        var inner = reviewsArc.innerCards[i];
        if (inner) {
          inner.style.transform =
            "translate3d(0, " + curveY.toFixed(2) + "px, 0) " +
            "rotate(" + rotation.toFixed(2) + "deg) " +
            "scale(" + scale.toFixed(3) + ")";
        }
      }
    }
  }

  function animateReviewsArc(currentTime) {
    if (!reviewsArc.lastTime) reviewsArc.lastTime = currentTime;
    var reviewsSec = document.getElementById("reviews");
    if (!reviewsSec || !reviewsSec.classList.contains("is-active") || reviewsSec.style.display === "none") {
      reviewsArc.lastTime = currentTime;
      global.requestAnimationFrame(animateReviewsArc);
      return;
    }
    var delta = Math.min((currentTime - reviewsArc.lastTime) / 16.666, 2.0);
    reviewsArc.lastTime = currentTime;

    var reduceMotion = reviewsArc.reducedMotion && reviewsArc.reducedMotion.matches;
    if (!reviewsArc.isPaused && !reviewsArc.isDragging && !reviewsArc.isLightboxOpen && !reduceMotion) {
      reviewsArc.position += reviewsArc.speed * delta;
    }

    renderReviewsArcFrame();
    global.requestAnimationFrame(animateReviewsArc);
  }

  function initReviewsArcOnce() {
    if (reviewsArc.initialized) return;
    var slider = document.querySelector("#reviews .reviews-arc-slider") || document.querySelector("#reviews");
    var track = document.querySelector("#reviews .reviews-grid");
    if (!slider || !track) return;

    reviewsArc.initialized = true;
    reviewsArc.slider = slider;
    reviewsArc.track = track;

    slider.addEventListener("mouseenter", function () {
      reviewsArc.isPaused = true;
    });
    slider.addEventListener("mouseleave", function () {
      if (!reviewsArc.isDragging) reviewsArc.isPaused = false;
    });

    slider.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      reviewsArc.isDragging = true;
      reviewsArc.isPaused = true;
      reviewsArc.startX = e.pageX;
      reviewsArc.dragDistance = 0;
      reviewsArc.lastPosition = reviewsArc.position;
      track.classList.add("is-dragging");
    });

    global.addEventListener("mousemove", function (e) {
      if (!reviewsArc.isDragging) return;
      var diff = e.pageX - reviewsArc.startX;
      reviewsArc.dragDistance = Math.abs(diff);
      reviewsArc.position = reviewsArc.lastPosition - diff;
    });

    global.addEventListener("mouseup", function () {
      if (!reviewsArc.isDragging) return;
      reviewsArc.isDragging = false;
      track.classList.remove("is-dragging");
      global.setTimeout(function () {
        if (!slider.matches(":hover")) reviewsArc.isPaused = false;
      }, 1100);
    });

    slider.addEventListener("touchstart", function (e) {
      if (!e.touches || !e.touches.length) return;
      reviewsArc.isDragging = true;
      reviewsArc.isPaused = true;
      reviewsArc.startX = e.touches[0].pageX;
      reviewsArc.startY = e.touches[0].pageY;
      reviewsArc.dragDistance = 0;
      reviewsArc.lastPosition = reviewsArc.position;
    }, { passive: true });

    global.addEventListener("touchmove", function (e) {
      if (!reviewsArc.isDragging || !e.touches || !e.touches.length) return;
      var diffX = e.touches[0].pageX - reviewsArc.startX;
      var diffY = e.touches[0].pageY - reviewsArc.startY;
      reviewsArc.dragDistance = Math.max(reviewsArc.dragDistance, Math.abs(diffX), Math.abs(diffY));
      if (Math.abs(diffX) >= Math.abs(diffY) * 0.7) {
        reviewsArc.position = reviewsArc.lastPosition - diffX;
      }
    }, { passive: true });

    global.addEventListener("touchend", function () {
      if (!reviewsArc.isDragging) return;
      reviewsArc.isDragging = false;
      global.setTimeout(function () {
        reviewsArc.isPaused = false;
      }, 1100);
    });

    global.addEventListener("resize", updateReviewsArcMetrics);
    global.addEventListener("load", updateReviewsArcMetrics);

    if (global.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        updateReviewsArcMetrics();
        renderReviewsArcFrame();
      });
      ro.observe(slider);
    }

    var reviewsSection = document.getElementById("reviews");
    if (reviewsSection && global.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (reviewsSection.classList.contains("is-active")) {
          updateReviewsArcMetrics();
          renderReviewsArcFrame();
        }
      });
      mo.observe(reviewsSection, { attributes: true, attributeFilter: ["class", "style"] });
    }

    global.requestAnimationFrame(animateReviewsArc);
  }

  function updateLightboxView() {
    var modal = document.getElementById("reviews-lightbox");
    var img = document.getElementById("reviews-lightbox-img");
    var counter = document.getElementById("reviews-lightbox-counter");
    var caption = document.getElementById("reviews-lightbox-caption");
    if (!modal || !img || !currentReviewsList.length) return;

    var total = currentReviewsList.length;
    lightboxIndex = ((lightboxIndex % total) + total) % total;
    var item = currentReviewsList[lightboxIndex];

    img.style.opacity = "0.35";
    img.style.transform = "scale(0.97)";
    img.src = item.imageUrl;
    img.alt = item.label;
    global.requestAnimationFrame(function () {
      img.style.opacity = "1";
      img.style.transform = "scale(1)";
    });

    if (counter) counter.textContent = (lightboxIndex + 1) + " / " + total;
    if (caption) caption.textContent = item.label;
  }

  function openReviewLightbox(index) {
    if (!currentReviewsList.length) return;
    var modal = document.getElementById("reviews-lightbox");
    if (!modal) return;
    lightboxIndex = Number(index) || 0;
    reviewsArc.isLightboxOpen = true;
    updateLightboxView();
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    if (typeof global.heartlinkSyncBodyScrollLock === "function") global.heartlinkSyncBodyScrollLock();
  }

  function closeReviewLightbox() {
    var modal = document.getElementById("reviews-lightbox");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    reviewsArc.isLightboxOpen = false;
    if (typeof global.heartlinkSyncBodyScrollLock === "function") global.heartlinkSyncBodyScrollLock();
  }

  function stepReviewLightbox(step) {
    if (!currentReviewsList.length) return;
    lightboxIndex += step;
    updateLightboxView();
  }

  function bindLightboxOnce() {
    if (lightboxBound) return;
    var modal = document.getElementById("reviews-lightbox");
    if (!modal) return;
    lightboxBound = true;

    modal.addEventListener("click", function (e) {
      var actionNode = e.target.closest("[data-lightbox-action]");
      if (!actionNode) return;
      var action = actionNode.getAttribute("data-lightbox-action");
      if (action === "close") closeReviewLightbox();
      else if (action === "prev") stepReviewLightbox(-1);
      else if (action === "next") stepReviewLightbox(1);
    });

    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("active")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeReviewLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepReviewLightbox(1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepReviewLightbox(-1);
      }
    });

    var stage = document.getElementById("reviews-lightbox-stage");
    if (stage) {
      var touchStartX = 0;
      var touchStartY = 0;
      stage.addEventListener("touchstart", function (e) {
        if (!e.touches || !e.touches.length) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }, { passive: true });

      stage.addEventListener("touchend", function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        var dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) stepReviewLightbox(1);
          else stepReviewLightbox(-1);
        }
      }, { passive: true });
    }
  }

  function createReviewArcCard(item, reviewIndex, isClone, eagerLoad) {
    var card = createElement("div", "review-card");
    card.dataset.reviewIndex = String(reviewIndex);
    card.setAttribute("role", "button");
    card.tabIndex = isClone ? -1 : 0;
    card.setAttribute("aria-label", "عرض " + item.label + " بحجم كبير");
    if (isClone) card.setAttribute("aria-hidden", "true");

    var inner = createElement("div", "review-card-inner");

    var head = createElement("div", "review-card-head");
    head.appendChild(createElement("span", "review-card-stars", "★★★★★"));
    var verified = createElement("span", "review-card-verified");
    verified.appendChild(createPixelIcon("px-check", "px-icon--xs"));
    verified.appendChild(document.createTextNode(" موثق"));
    head.appendChild(verified);

    var media = createElement("div", "review-card-media");
    var image = document.createElement("img");
    image.src = item.imageUrl;
    image.alt = item.label;
    image.loading = "eager";
    image.decoding = "async";
    media.appendChild(image);

    var zoom = createElement("span", "review-card-zoom");
    zoom.appendChild(createPixelIcon("px-zoom", "px-icon--xs"));
    zoom.appendChild(document.createTextNode(" اضغط للتكبير"));

    inner.append(head, media, zoom);
    card.appendChild(inner);

    /* Reliable Tap-to-Open even while the track animates smoothly */
    var tapDownX = 0;
    var tapDownY = 0;
    card.addEventListener("pointerdown", function (e) {
      tapDownX = e.clientX;
      tapDownY = e.clientY;
    });
    card.addEventListener("pointerup", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (Math.hypot(e.clientX - tapDownX, e.clientY - tapDownY) <= 10 && reviewsArc.dragDistance <= 10) {
        openReviewLightbox(reviewIndex);
      }
    });

    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openReviewLightbox(reviewIndex);
      }
    });

    return card;
  }

  function renderReviews(data) {
    var grid = document.querySelector("#reviews .reviews-grid");
    if (!grid) return;
    replaceChildren(grid);

    var validReviews = [];
    list(data, defaults.reviews).forEach(function (review, idx) {
      var imageUrl = safeImageUrl(review.image || review.url);
      if (!imageUrl) return;
      var rawName = text(review.name, "").trim();
      var label = rawName && !/^Review\s*\d*$/i.test(rawName)
        ? rawName
        : "رأي عميل موثق #" + (idx + 1);
      validReviews.push({
        id: review.id || ("r" + (idx + 1)),
        imageUrl: imageUrl,
        label: label
      });
    });

    currentReviewsList = validReviews;
    if (!validReviews.length) return;

    // Ensure enough cards in the base set and duplicate set for a gap-free infinite loop on all screens
    var minCardsPerSet = Math.max(validReviews.length, 14);
    var baseSetItems = [];
    while (baseSetItems.length < minCardsPerSet) {
      for (var i = 0; i < validReviews.length; i++) {
        baseSetItems.push({ item: validReviews[i], reviewIndex: i });
      }
    }

    var fragment = document.createDocumentFragment();
    // Group 1 (Base Set) + Group 2 (Seamless Loop Clone Set)
    for (var copy = 0; copy < 2; copy++) {
      for (var j = 0; j < baseSetItems.length; j++) {
        var entry = baseSetItems[j];
        var isClone = copy > 0 || j >= validReviews.length;
        var eager = copy === 0 && j < 10;
        fragment.appendChild(createReviewArcCard(entry.item, entry.reviewIndex, isClone, eager));
      }
    }
    grid.appendChild(fragment);

    reviewsArc.cards = Array.from(grid.querySelectorAll(".review-card"));
    reviewsArc.innerCards = reviewsArc.cards.map(function (c) {
      return c.querySelector(".review-card-inner");
    });
    reviewsArc.baseSetCount = baseSetItems.length;

    initReviewsArcOnce();
    bindLightboxOnce();
    updateReviewsArcMetrics();
    renderReviewsArcFrame();
    global.requestAnimationFrame(function () {
      updateReviewsArcMetrics();
      renderReviewsArcFrame();
    });
    global.setTimeout(function () {
      updateReviewsArcMetrics();
      renderReviewsArcFrame();
    }, 80);
  }

  function renderFaq(data) {
    var root = document.querySelector("#faq .faq-list");
    if (!root) return;
    replaceChildren(root);
    list(data, defaults.faq).forEach(function (faq) {
      var item = createElement("div", "faq-item");
      var button = createElement("button", "faq-question");
      button.type = "button";
      button.setAttribute("aria-expanded", "false");
      button.append(createElement("span", "", stripUiEmoji(text(faq.question, "سؤال"))));
      button.appendChild(createPixelIcon("px-chevron-down", "px-icon--sm"));
      button.addEventListener("click", function () {
        item.classList.toggle("active");
        button.setAttribute("aria-expanded", String(item.classList.contains("active")));
        var faqCard = item.closest(".glass-card");
        if (faqCard && typeof global.handleScroll === "function") {
          global.setTimeout(function () { global.handleScroll(faqCard); }, 120);
        }
      });
      item.append(button, createElement("div", "faq-answer", text(faq.answer)));
      root.appendChild(item);
    });
  }

  var SECTION_LOCK_TITLES = {
    home: "الصفحة الرئيسية",
    demo: "معرض الـ 23 قالب",
    details: "ليه تختار HeartLink؟",
    reviews: "آراء العملاء",
    steps: "خطوات الطلب",
    rewards: "مكافآت HeartLink",
    faq: "الأسئلة الشائعة",
    contact: "تواصل معنا",
    giftStudio: "استوديو تصميم الهدايا",
    directOrder: "أداة الطلب المباشر",
    packages: "نظام الباقات والأسعار",
    account: "حسابي وتسجيل الدخول"
  };

  function parseSectionLockState(raw) {
    if (raw === false) return { locked: true, message: "" };
    if (raw && typeof raw === "object") {
      return {
        locked: raw.enabled === false || raw.visible === false,
        message: text(raw.lockMessage, "").trim()
      };
    }
    return { locked: false, message: "" };
  }

  function createSectionLockCard(lockKey, titleAr, customMessage, options) {
    var opts = options || {};
    var card = createElement("div", "hl-section-locked-card" + (opts.compact ? " hl-section-locked-card--compact" : ""));
    card.setAttribute("data-hl-lock-card", lockKey);
    card.setAttribute("role", "status");
    card.setAttribute("aria-live", "polite");

    var emblem = createElement("div", "hl-locked-emblem");
    emblem.setAttribute("aria-hidden", "true");
    emblem.appendChild(createPixelIcon("px-lock", "px-icon--md"));

    var badge = createElement("span", "hl-locked-badge", "مغلق مؤقتاً من الإدارة");
    var heading = createElement("h3", "hl-locked-title", (titleAr || "هذا القسم") + " غير متاح حالياً");
    var message = createElement(
      "p",
      "hl-locked-msg",
      stripUiEmoji(customMessage) || "هذا القسم مغلق مؤقتاً للتحديث والصيانة، سنعود قريباً أو يمكنك التواصل معنا مباشرة عبر واتساب"
    );

    var actions = createElement("div", "hl-locked-actions");
    var waNum = String(global.HEARTLINK_WHATSAPP || "201125674359").replace(/\D/g, "") || "201125674359";
    var waLink = createElement("a", "btn btn-primary hl-locked-wa-btn", "تواصل معنا عبر واتساب");
    waLink.href = "https://wa.me/" + waNum;
    waLink.target = "_blank";
    waLink.rel = "noopener noreferrer";
    actions.appendChild(waLink);

    if (opts.showHomeBtn) {
      var homeBtn = createElement("button", "btn btn-secondary hl-locked-home-btn", "العودة للرئيسية");
      homeBtn.type = "button";
      homeBtn.addEventListener("click", function () {
        if (typeof global.heartlinkScrollToSection === "function") {
          global.heartlinkScrollToSection("home");
        }
      });
      actions.appendChild(homeBtn);
    }

    card.append(emblem, badge, heading, message, actions);
    return card;
  }

  function syncLockCardInHost(host, lockKey, titleAr, state, options) {
    if (!host) return;
    var existing = host.querySelector(':scope > [data-hl-lock-card="' + lockKey + '"]');
    if (!state.locked) {
      if (existing) existing.remove();
      return;
    }
    var fresh = createSectionLockCard(lockKey, titleAr, state.message, options);
    if (existing) existing.replaceWith(fresh);
    else host.appendChild(fresh);
  }

  function applyMainViewLock(viewId, state) {
    var section = document.getElementById(viewId);
    if (!section) return;
    section.style.display = "";

    /* Ensure navigation items remain clickable so visitors see Admin's custom lock message */
    var navSelectors = [
      '#site-bottom-nav [data-section="' + viewId + '"]',
      '#more-menu-grid .more-menu-item[data-section-id="' + viewId + '"]',
      '#desktop-more-menu .nav-dropdown-item[data-scroll-to="' + viewId + '"]',
      '.drawer-nav .drawer-link[data-scroll-to="' + viewId + '"]'
    ];
    navSelectors.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) el.style.display = "";
    });

    var titleAr = SECTION_LOCK_TITLES[viewId] || "هذا القسم";

    if (viewId === "home") {
      var existingWrap = section.querySelector(':scope > .hl-home-lock-wrap[data-hl-lock-card="home"]');
      Array.prototype.forEach.call(section.children, function (child) {
        if (child.classList.contains("hl-home-lock-wrap")) return;
        child.classList.toggle("hl-section-hidden-by-lock", state.locked);
      });
      if (state.locked) {
        var wrap = createElement("section", "subview-section hl-home-lock-wrap");
        wrap.setAttribute("data-hl-lock-card", "home");
        var container = createElement("div", "container");
        container.appendChild(createSectionLockCard("home", titleAr, state.message, { showHomeBtn: false }));
        wrap.appendChild(container);
        if (existingWrap) existingWrap.replaceWith(wrap);
        else section.appendChild(wrap);
      } else if (existingWrap) {
        existingWrap.remove();
      }
      return;
    }

    var containerEl = section.querySelector(".subview-section > .container") || section.querySelector(".container") || section;
    Array.prototype.forEach.call(containerEl.children, function (child) {
      if (child.classList.contains("subview-topbar") || child.hasAttribute("data-hl-lock-card")) return;
      child.classList.toggle("hl-section-hidden-by-lock", state.locked);
    });
    syncLockCardInHost(containerEl, viewId, titleAr, state, { showHomeBtn: true });
  }

  function applySubpanelLock(panelEl, contentEl, lockKey, state, modeCardSelector) {
    if (contentEl) {
      contentEl.classList.toggle("hl-section-hidden-by-lock", state.locked);
    }
    if (panelEl) {
      syncLockCardInHost(panelEl, lockKey, SECTION_LOCK_TITLES[lockKey], state, { compact: false, showHomeBtn: false });
    }
    if (modeCardSelector) {
      var modeCard = document.querySelector(modeCardSelector);
      if (modeCard) modeCard.classList.toggle("is-section-locked", state.locked);
    }
  }

  function updateSections(sections) {
    if (!sections || typeof sections !== "object") return;

    /* 1. Real-Time Packages & 22 Templates Overrides (Gallery + Gift Studio) */
    if (global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.applyLiveAdminOverrides === "function") {
      global.HeartLinkStudioConfig.applyLiveAdminOverrides({
        templatesConfig: sections.templatesConfig || {},
        packagesConfig: sections.packagesConfig || {}
      });
      renderDemos();
    }

    /* 2. Main Views (Open / Lock with Custom Message) */
    var mainViews = ["home", "demo", "details", "reviews", "steps", "rewards", "faq", "contact"];
    mainViews.forEach(function (id) {
      if (!(id in sections)) return;
      applyMainViewLock(id, parseSectionLockState(sections[id]));
    });

    /* 3. Gift Studio (استوديو تصميم الهدايا) */
    if ("giftStudio" in sections) {
      applySubpanelLock(
        document.getElementById("order-panel-self-design"),
        document.getElementById("hl-gift-studio-root"),
        "giftStudio",
        parseSectionLockState(sections.giftStudio),
        '[data-order-mode="self-design"]'
      );
    }

    /* 4. Direct Order Tool (أداة الطلب المباشر — تنفيذ بواسطة HeartLink) */
    if ("directOrder" in sections) {
      applySubpanelLock(
        document.getElementById("order-panel-by-heartlink"),
        document.getElementById("heartlink-order-form"),
        "directOrder",
        parseSectionLockState(sections.directOrder),
        '[data-order-mode="by-heartlink"]'
      );
    }

    /* 5. Dynamic Packages Section inside Studio (نظام الباقات والأسعار) */
    if ("packages" in sections) {
      var pkgState = parseSectionLockState(sections.packages);
      var pkgGrid = document.getElementById("hl-studio-packages-grid");
      var pkgSticky = document.getElementById("hl-pkg-sticky-bar");
      var pkgCard = pkgGrid ? pkgGrid.closest(".hl-studio-card") : null;
      if (pkgGrid) pkgGrid.classList.toggle("hl-section-hidden-by-lock", pkgState.locked);
      if (pkgSticky) pkgSticky.classList.toggle("hl-section-hidden-by-lock", pkgState.locked);
      if (pkgCard) {
        syncLockCardInHost(pkgCard, "packages", SECTION_LOCK_TITLES.packages, pkgState, { compact: true, showHomeBtn: false });
      }
    }

    /* 6. Customer Account & Google Login (حسابي وتسجيل الدخول) */
    if ("account" in sections) {
      var accState = parseSectionLockState(sections.account);
      global.heartlinkAccountSectionLock = accState;
      if (global.HeartLinkAccount && typeof global.HeartLinkAccount.setSectionLock === "function") {
        global.HeartLinkAccount.setSectionLock(accState.locked, accState.message);
      }
    }

    /* 7. Offers Marquee Bar (شريط العروض) */
    if ("marquee" in sections) {
      var mqState = parseSectionLockState(sections.marquee);
      document.querySelectorAll(".ramadan-bar").forEach(function (bar) {
        var track = bar.querySelector(".ramadan-track");
        var existingNotice = bar.querySelector(".hl-marquee-lock-banner");
        if (mqState.locked) {
          if (mqState.message) {
            bar.style.display = "";
            if (track) track.classList.add("hl-section-hidden-by-lock");
            var banner = createElement("div", "hl-marquee-lock-banner", stripUiEmoji(mqState.message));
            if (existingNotice) existingNotice.replaceWith(banner);
            else bar.appendChild(banner);
          } else {
            if (existingNotice) existingNotice.remove();
            if (track) track.classList.remove("hl-section-hidden-by-lock");
            bar.style.display = "none";
          }
        } else {
          if (existingNotice) existingNotice.remove();
          if (track) track.classList.remove("hl-section-hidden-by-lock");
          bar.style.display = "";
        }
      });
    }

    /* 8. Footer (الفوتر) */
    if ("footer" in sections) {
      var ftState = parseSectionLockState(sections.footer);
      var footerEl = document.querySelector(".site-footer");
      var footerGrid = footerEl ? footerEl.querySelector(".footer-grid") : null;
      var copyrightEl = document.querySelector(".footer-copyright-tag");
      if (footerEl) {
        var existingFtNotice = footerEl.querySelector(".hl-footer-lock-notice");
        if (ftState.locked) {
          if (ftState.message) {
            footerEl.style.display = "";
            if (footerGrid) footerGrid.classList.add("hl-section-hidden-by-lock");
            var ftNotice = createElement("div", "container hl-footer-lock-notice", stripUiEmoji(ftState.message));
            if (existingFtNotice) existingFtNotice.replaceWith(ftNotice);
            else footerEl.appendChild(ftNotice);
          } else {
            if (existingFtNotice) existingFtNotice.remove();
            if (footerGrid) footerGrid.classList.remove("hl-section-hidden-by-lock");
            footerEl.style.display = "none";
          }
        } else {
          if (existingFtNotice) existingFtNotice.remove();
          if (footerGrid) footerGrid.classList.remove("hl-section-hidden-by-lock");
          footerEl.style.display = "";
        }
      } else if (copyrightEl) {
        copyrightEl.style.display = ftState.locked ? "none" : "";
      }
    }
  }

  function showMaintenance(message) {
    var body = document.body;
    replaceChildren(body);
    var shell = createElement("div");
    shell.style.cssText = "min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:22px;text-align:center;color:#fff;background:#020615;font-family:Segoe UI,system-ui;";
    var panel = createElement("div");
    panel.style.cssText = "max-width:430px;padding:30px;border-radius:30px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);box-shadow:0 30px 80px rgba(0,0,0,.45);";
    panel.append(createPixelIcon("px-sliders", "px-icon--lg"), createElement("h1", "", "الموقع تحت التطوير"), createElement("p", "", message));
    shell.appendChild(panel);
    body.appendChild(shell);
  }

  function subscribe(path, callback) {
    try {
      var reference = global.HeartLinkFirebase.getDatabase().ref(path);
      reference.on("value", function (snapshot) { callback(snapshot.val()); });
      subscriptions.push(function () { reference.off("value"); });
    } catch (error) {
      console.warn("[HeartLink] Could not load " + path + ".", error);
    }
  }

  function trackDemoPreview(url, meta) {
    var safeUrl = safeDemoUrl(url);
    if (!safeUrl) return;
    var previewMeta = meta || null;
    if (!previewMeta) {
      var key = safeUrl.replace(/\/+$/, "").toLowerCase();
      var found = demoByUrl.get(key);
      if (found) previewMeta = found;
    }
    if (typeof global.openPreview === "function") global.openPreview(safeUrl, previewMeta);
    else global.open(safeUrl, "_blank", "noopener,noreferrer");
  }

  function refreshData() {
    var tasks = [];
    try {
      var db = global.HeartLinkFirebase.getDatabase();
      tasks.push(db.ref("settings").once("value").then(function (s) { updateSettings(s.val()); }).catch(function () {}));
      tasks.push(db.ref("reviews").once("value").then(function (s) { renderReviews(s.val()); }).catch(function () {}));
      tasks.push(db.ref("faq").once("value").then(function (s) { renderFaq(s.val()); }).catch(function () {}));
      tasks.push(db.ref("sections").once("value").then(function (s) {
        if (s.val()) updateSections(s.val());
        else renderDemos();
      }).catch(function () { renderDemos(); }));
    } catch (e) {
      renderDemos();
    }
    return Promise.all(tasks);
  }

  global.trackDemoPreview = trackDemoPreview;
  global.HeartLinkContent = Object.freeze({
    applySections: updateSections,
    refreshData: refreshData,
    renderDemos: renderDemos,
    destroy: function () { subscriptions.splice(0).forEach(function (unsubscribe) { unsubscribe(); }); }
  });

  // Render immediately: 22 local templates always power the gallery (zero legacy external links).
  updateSettings(null);
  renderDemos();
  renderReviews(null);
  renderFaq(null);
  subscribe("settings", updateSettings);
  subscribe("reviews", renderReviews);
  subscribe("faq", renderFaq);
  subscribe("sections", updateSections);
})(window, document);
