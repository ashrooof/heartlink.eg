/* ==========================================================================
   HeartLink Gift Studio — Unified 22 Local Templates, Dynamic Packages,
   Cloudinary Config (vtc84ghj), Slug Validation & 24h Auto-Delete Engine
   Connected EXCLUSIVELY to Secondary Named Firebase App: "heartlinkUsers"
   Project: heartlink-eg | Nodes: studio_gifts & user_studio_gifts
   ========================================================================== */
(function (global) {
  "use strict";

  /* Live Verified Cloudinary Unsigned Upload Configuration */
  var CLOUDINARY_CLOUD_NAME = "vtc84ghj";
  var CLOUDINARY_UPLOAD_PRESET = "heartlink_unsigned";

  var SITE_ORIGIN = "https://heartlinkeg.com";
  var WHATSAPP_NUMBER = "201125674359";
  var AUTO_DELETE_TTL_MS = 24 * 60 * 60 * 1000; /* 24 hours */

  var RESERVED_SLUGS = Object.freeze([
    "admin", "index", "studio", "login", "api", "templates", "template",
    "gift", "gifts", "assets", "icons", "scripts", "styles", "admin-assets",
    "sw", "manifest", "robots", "sitemap", "favicon",
    "onesignalsdkworker", "home", "demo", "demos", "reviews",
    "faq", "contact", "new-order", "steps", "details", "rewards",
    "account", "auth", "oauth", "callback", "app", "privacy", "terms",
    "order", "orders", "heartlink", "heartlink-lock", "www", "mail", "support",
    "wp-admin", "wp-login", "env", "config", "firebase", "database", "webhook",
    "health", "status", "debug", "root", "null", "undefined", "404", "500",
    "vercel", "static", "public", "well-known"
  ]);

  /* ========================================================================
     Dynamic Packages System (باقة البداية / الباقة المميزة / باقة VIP)
     ======================================================================== */
  var PACKAGES = Object.freeze({
    starter: Object.freeze({
      id: "starter",
      name: "باقة البداية",
      shortName: "البداية",
      badge: "اقتصادية",
      price: 200,
      priceLabel: "200 ج",
      maxPhotos: 1,
      maxVideos: 0,
      maxPromises: 0,
      summary: "واجهة (بباسورد أو بدون) + صورة واحدة + رسالة + أغنية + رابط مخصص",
      limitsText: "الحد المجاني: صورة واحدة • بدون فيديو • يخفي تلقائياً الفيديوهات والعدّاد وكروت الوعود والـ QR",
      features: Object.freeze({
        password: true,
        photos: true,
        message: true,
        audio: true,
        customSlug: true,
        videos: false,
        envelope: false,
        counter: false,
        promises: false,
        qr: false,
        colors: false
      })
    }),
    featured: Object.freeze({
      id: "featured",
      name: "الباقة المميزة",
      shortName: "المميزة",
      badge: "الأكثر طلباً",
      price: 350,
      priceLabel: "350 ج",
      maxPhotos: 7,
      maxVideos: 1,
      maxPromises: 0,
      summary: "واجهة + 7 صور + فيديو واحد (حتى دقيقتين) + ظرف تفاعلي + أغنية + عدّاد ذكريات لايف + QR Code + رابط مخصص",
      limitsText: "الحد المجاني: 7 صور + فيديو واحد (دقيقتين) • يشمل الظرف التفاعلي، العدّاد اللايف، والـ QR Code",
      features: Object.freeze({
        password: true,
        photos: true,
        message: true,
        audio: true,
        customSlug: true,
        videos: true,
        envelope: true,
        counter: true,
        promises: false,
        qr: true,
        colors: false
      })
    }),
    vip: Object.freeze({
      id: "vip",
      name: "باقة VIP",
      shortName: "VIP",
      badge: "القالب بالكامل",
      price: 499,
      priceLabel: "499 ج",
      maxPhotos: 15,
      maxVideos: 3,
      maxPromises: 8,
      summary: "القالب بالكامل: 15 صورة + 3 فيديوهات (حتى دقيقتين) + رسائل وكروت وعود + مشغل صوت + عدّاد + QR Code + تخصيص ألوان وأقسام",
      limitsText: "الحد المجاني: 15 صورة + 3 فيديوهات (دقيقتين) + كروت الوعود + تخصيص كامل للألوان والأقسام",
      features: Object.freeze({
        password: true,
        photos: true,
        message: true,
        audio: true,
        customSlug: true,
        videos: true,
        envelope: true,
        counter: true,
        promises: true,
        qr: true,
        colors: true
      })
    })
  });

  var PACKAGE_ORDER = Object.freeze(["starter", "featured", "vip"]);

  var DEFAULT_PROMISES = Object.freeze([
    "أعدك أن أبقى بجانبك سنداً وأماناً في كل لحظة من حياتنا 💖",
    "أعدك أن نصنع معاً ذكريات أجمل مع كل يوم يمر علينا ✨",
    "أعدك أن أكون السبب الدائم في ابتسامتك وراحتك 🌹",
    "أعدك أن يظل حبنا يكبر ويقوى مهما تغيرت الظروف 🤍"
  ]);

  /* ========================================================================
     Per-Template Explicit Pricing Config (Opt-In Only — Never Auto-Applied)
     Add or edit template IDs below to control which templates show pricing.
     ======================================================================== */
  var TEMPLATE_PRICING_TIERS = Object.freeze({
    tier200: Object.freeze({
      originalPrice: 349,
      currentPrice: 200,
      discountPercent: 43,
      currency: "جنيه"
    }),
    tier350: Object.freeze({
      originalPrice: 499,
      currentPrice: 350,
      discountPercent: 30,
      currency: "جنيه"
    })
  });

  var TEMPLATE_PRICING_MAP = Object.freeze({
    /* 200 EGP Tier (349 -> 200, -43%) — Selected 11 Templates */
    "tpl-3": "tier200",
    "tpl-5": "tier200",
    "tpl-10": "tier200",
    "tpl-12": "tier200",
    "tpl-13": "tier200",
    "tpl-14": "tier200",
    "tpl-15": "tier200",
    "tpl-16": "tier200",
    "tpl-17": "tier200",
    "tpl-18": "tier200",
    "tpl-19": "tier200",

    /* 350 EGP Tier (499 -> 350, -30%) — Remaining 13 Templates */
    "tpl-24": "tier350",
    "tpl-23": "tier350",
    "tpl-1": "tier350",
    "tpl-2": "tier350",
    "tpl-4": "tier350",
    "tpl-6": "tier350",
    "tpl-7": "tier350",
    "tpl-8": "tier350",
    "tpl-9": "tier350",
    "tpl-11": "tier350",
    "tpl-20": "tier350",
    "tpl-21": "tier350",
    "tpl-22": "tier350"
  });

  var serverPricingOverrides = null;

  function applyServerPricing(pricingObj) {
    if (!pricingObj || typeof pricingObj !== "object") return;
    serverPricingOverrides = pricingObj;
    if (pricingObj.packages && typeof pricingObj.packages === "object") {
      livePackagesConfig = Object.assign({}, livePackagesConfig, pricingObj.packages);
    }
    try {
      global.dispatchEvent(new CustomEvent("heartlink:configchange", { detail: { serverPricing: pricingObj } }));
    } catch (e) {}
  }

  function getTemplatePricing(templateId) {
    var key = String(templateId || "").trim();
    if (!key) return null;
    if (
      serverPricingOverrides &&
      serverPricingOverrides.templates &&
      Object.prototype.hasOwnProperty.call(serverPricingOverrides.templates, key)
    ) {
      var sp = serverPricingOverrides.templates[key];
      if (sp && sp.enabled !== false && Number(sp.currentPrice) > 0) {
        return {
          originalPrice: Math.round(Number(sp.originalPrice || sp.currentPrice)),
          currentPrice: Math.round(Number(sp.currentPrice)),
          discountPercent: Math.round(Number(sp.discountPercent || 0)),
          currency: sp.currency || "جنيه"
        };
      }
    }
    if (!Object.prototype.hasOwnProperty.call(TEMPLATE_PRICING_MAP, key)) {
      return null;
    }
    var tierKey = TEMPLATE_PRICING_MAP[key];
    return TEMPLATE_PRICING_TIERS[tierKey] || null;
  }

  /* ========================================================================
     All 24 Local Templates Catalog (/heartlink.eg/templates/1.html .. /heartlink.eg/templates/24.html)
     Zero external demo links — every template runs locally in Preview & Studio
     ======================================================================== */
  var LOCAL_TEMPLATES = Object.freeze([
    {
      id: "tpl-24",
      fileNumber: 24,
      filePath: "/heartlink.eg/templates/24.html",
      title: "كريسماس تري (Christmas Tree)",
      description: "تجربة شجرة كريسماس تفاعلية بالسحب والإفلات وإضاءة سحرية، رسالة صوتية، بولارويد بالثلج، عدّاد خشبي، وتاجات ذكريات.",
      category: "occasions",
      vip: true,
      previewPassword: "الباسورد: 2027",
      accentColor: "#8b1e3f",
      cover: "/heartlink.eg/assets/templates/tpl-24.jpg",
      defaults: { names: "كل سنة وإحنا سوا", dateLabel: "بقالنا سوا", specialDate: "2025-07-22", mainMessage: "سنة جديدة بتبدأ وبجد عايز أقولك إن أنا مبسوط إننا سوا وبوجودك دايماً." }
    },
    {
      id: "tpl-23",
      fileNumber: 23,
      filePath: "/heartlink.eg/templates/23.html",
      title: "نيو يير سبارك (New Year Spark)",
      description: "تجربة سنة جديدة بشاشة بحث تفاعلية، ألعاب نارية، عدّاد ذكريات، صور وفيديوهات، ورسالة خاصة.",
      category: "love",
      vip: true,
      previewPassword: "",
      accentColor: "#e89bb5",
      cover: "/heartlink.eg/assets/templates/tpl-23.jpg",
      defaults: { names: "عمر & ريتاج ❤️", dateLabel: "بقالنا مع بعض", specialDate: "2025-08-24", mainMessage: "كل سنة وإنتِ أحلى حاجة في حياتي، ويا رب 2027 تكون كلها فرحة وإحنا سوا ❤️" }
    },
    {
      id: "tpl-1",
      fileNumber: 1,
      filePath: "/heartlink.eg/templates/1.html",
      title: "كلاسيك فينيل (Classic Vinyl)",
      description: "ألبوم ذكريات بقفل كتاب تفاعلي، مشغل أسطوانات كلاسيكي، وكارت خدش للمفاجأة.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: 3/30",
      accentColor: "#e07a5f",
      cover: "/heartlink.eg/assets/templates/tpl-1.jpg",
      defaults: { names: "أنا & نور ✨", dateLabel: "منذ يوم ما عرفتك", specialDate: "2024-03-30", mainMessage: "كل صفحة في مفكرتنا تحمل ذكرى دافئة وضحكة من القلب لن أنساها أبداً ❤️" }
    },
    {
      id: "tpl-2",
      fileNumber: 2,
      filePath: "/heartlink.eg/templates/2.html",
      title: "سكاي بلو (Sky Blue)",
      description: "تصميم هادئ بدرجات السماوي مع فراشات تفاعلية، عدّاد لايف، وكارت خدش باللمس.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: love",
      accentColor: "#38bdf8",
      cover: "/heartlink.eg/assets/templates/tpl-2.jpg",
      defaults: { names: "مصطفى & بسملة 🩵", dateLabel: "منذ بداية حكايتنا", specialDate: "2024-02-14", mainMessage: "وجودك في حياتي يشبه السماء الصافية، راحة وهدوء وفرحة لا تنتهي 🩵✨" }
    },
    {
      id: "tpl-3",
      fileNumber: 3,
      filePath: "/heartlink.eg/templates/3.html",
      title: "روز غاردن (Rose Garden)",
      description: "صفحة ناعمة بتفاصيل وردية، رسائل متتابعة، عدّاد ذكريات، ومعرض صور أنيق.",
      category: "love",
      vip: false,
      previewPassword: "",
      accentColor: "#ff2d7d",
      cover: "/heartlink.eg/assets/templates/tpl-3.jpg?v=2",
      defaults: { names: "حكايتنا الوردية 🌸", dateLabel: "معاً منذ", specialDate: "2024-08-15", mainMessage: "أجمل ما في أيامي هو وجودك فيها.. كل لحظة معكِ زهرة تتفتح في قلبي 🌸💖" }
    },
    {
      id: "tpl-4",
      fileNumber: 4,
      filePath: "/heartlink.eg/templates/4.html",
      title: "كبسولة الوعود (Promise Box)",
      description: "تجربة متعددة الأقسام تجمع كروت الوعود، ملاحظاتكم الخاصة، وألبوم الذكريات.",
      category: "love",
      vip: true,
      previewPassword: "",
      accentColor: "#ff4d6d",
      cover: "/heartlink.eg/assets/templates/tpl-4.jpg",
      defaults: { names: "محمد & سلمى ❤️", dateLabel: "بداية أجمل قصة", specialDate: "2023-01-20", mainMessage: "أنتِ أغلى ما أملك في هذه الحياة، ومعكِ تصبح كل الأيام أعياداً ❤️✨" }
    },
    {
      id: "tpl-5",
      fileNumber: 5,
      filePath: "/heartlink.eg/templates/5.html",
      title: "بلاك جولد (Black Gold)",
      description: "تصميم ملكي بالأسود والذهبي للخطوبة والزواج، مع عدّاد خاص وظرف رسالة فاخر.",
      category: "occasions",
      vip: true,
      previewPassword: "",
      accentColor: "#d8b65a",
      cover: "/heartlink.eg/assets/templates/tpl-5.jpg",
      defaults: { names: "ملجئي الوحيد 💍", dateLabel: "موعد فرحتنا", specialDate: "2026-07-20", mainMessage: "من بين كل العالم اخترتك لتكوني ملجئي وأماني ورفيقة العمر كله 💍✨" }
    },
    {
      id: "tpl-6",
      fileNumber: 6,
      filePath: "/heartlink.eg/templates/6.html",
      title: "بيرثداي سبارك (Birthday Spark)",
      description: "احتفالية عيد ميلاد تفاعلية بإطفاء الشموع، عدّاد العمر، وتأثيرات احتفالية مبهجة.",
      category: "occasions",
      vip: true,
      previewPassword: "",
      accentColor: "#e85d88",
      cover: "/heartlink.eg/assets/templates/tpl-6.jpg",
      defaults: { names: "كل سنة وإنتِ طيبة 🎂", dateLabel: "تاريخ ميلادك المميز", specialDate: "2002-07-07", mainMessage: "كل عام وأنتِ منوّرة دنيتنا بضحكتك الجميلة، أتمنى لكِ سنة مليانة سعادة وتحقيق أحلام 🎂🎉" }
    },
    {
      id: "tpl-7",
      fileNumber: 7,
      filePath: "/heartlink.eg/templates/7.html",
      title: "المجرة 3D (Galaxy 3D)",
      description: "رحلة ثلاثية الأبعاد في الفضاء؛ صوركم تطفو بين الكواكب مع موسيقى ورسالة خاصة.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: 1",
      accentColor: "#ff4d8d",
      cover: "/heartlink.eg/assets/templates/tpl-7.jpg",
      defaults: { names: "حبنا بحجم الكون 🌌", dateLabel: "رحلتنا بين النجوم", specialDate: "2024-06-01", mainMessage: "وسط ملايين النجوم في السماء، تبقين أنتِ النجمة الأجمل التي تضيء عالمي 🌌💖" }
    },
    {
      id: "tpl-8",
      fileNumber: 8,
      filePath: "/heartlink.eg/templates/8.html",
      title: "ريد مون (Red Moon)",
      description: "ستايل أنيق بالأبيض والأحمر مع كتابة حية للرسالة، عدّاد علاقة، ومعرض صور.",
      category: "love",
      vip: false,
      previewPassword: "",
      accentColor: "#ff3b30",
      cover: "/heartlink.eg/assets/templates/tpl-8.jpg?v=2",
      defaults: { names: "حكايتنا القمر 🌙❤️", dateLabel: "من وقت ما عرفتك", specialDate: "2024-08-25", mainMessage: "حكايتنا معاً هي أجمل قصة أعيشها كل يوم بشغف ومحبة لا تنتهي ❤️🌙" }
    },
    {
      id: "tpl-9",
      fileNumber: 9,
      filePath: "/heartlink.eg/templates/9.html",
      title: "رويال إنغيجمنت (Royal Engagement)",
      description: "غلاف كتاب خطوبة تفاعلي بالأحمر والذهبي، عدّاد أيام الخطوبة، وألبوم فاخر.",
      category: "occasions",
      vip: true,
      previewPassword: "الباسورد: 119",
      accentColor: "#d4af37",
      cover: "/heartlink.eg/assets/templates/tpl-9.jpg",
      defaults: { names: "روان & مالك 💍", dateLabel: "أيام خطوبتنا السعيدة", specialDate: "2026-05-08", mainMessage: "أنتِ حياتي وأجمل بداية لعمر جديد يجمعنا على المودة والرحمة والفرح 💍❤️" }
    },
    {
      id: "tpl-10",
      fileNumber: 10,
      filePath: "/heartlink.eg/templates/10.html",
      title: "سِيكرت نايت (Secret Night)",
      description: "عالم خاص محمي بكلمة سر بتصميم ليلي فخم يجمع الصور والذكريات مع أغنيتكم.",
      category: "love",
      vip: false,
      previewPassword: "الباسورد: 1",
      accentColor: "#ff4d6d",
      cover: "/heartlink.eg/assets/templates/tpl-10.jpg",
      defaults: { names: "عالمنا الخاص ❤️", dateLabel: "بداية حكايتنا", specialDate: "2023-01-20", mainMessage: "هذا العالم الصغير صُمم خصيصاً لكِ ليحفظ أجمل صورنا وكلامنا للأبد ❤️🔐" }
    },
    {
      id: "tpl-11",
      fileNumber: 11,
      filePath: "/heartlink.eg/templates/11.html",
      title: "بينك لوك (Pink Lock)",
      description: "شاشة قفل تفاعلية بتاريخكم السري تفتح على مساحة وردية ناعمة للصور والوعود.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: 2008/1/1",
      accentColor: "#ff2d7d",
      cover: "/heartlink.eg/assets/templates/tpl-11.jpg",
      defaults: { names: "على عهدنا دائماً 💖", dateLabel: "منذ بداية عهدنا", specialDate: "2024-08-15", mainMessage: "قلبي مقفول باسمك وحدك، وكل ذكرى بيننا محفوظة هنا بكل حب 💖🔐" }
    },
    {
      id: "tpl-12",
      fileNumber: 12,
      filePath: "/heartlink.eg/templates/12.html",
      title: "شموع الميلاد (Birthday Vault)",
      description: "مفاجأة عيد ميلاد مقفولة بتاريخ الميلاد، تضم شموعاً تفاعلية وفيديو وموسيقى.",
      category: "occasions",
      vip: false,
      previewPassword: "الباسورد: 20/1/2002",
      accentColor: "#ff4d4d",
      cover: "/heartlink.eg/assets/templates/tpl-12.jpg",
      defaults: { names: "عيد ميلاد سعيد 🎉", dateLabel: "يوم ميلادك السعيد", specialDate: "2002-01-20", mainMessage: "أطفئ الشموع وتمنّى أجمل أمنية.. لأنك تستحق كل الفرح في هذا العالم 🎉🕯️" }
    },
    {
      id: "tpl-13",
      fileNumber: 13,
      filePath: "/heartlink.eg/templates/13.html",
      title: "وينتر نايت (Winter Night)",
      description: "أجواء شتوية دافئة بالأحمر والأسود تجمع لحظاتكم المميزة مع فيديو وموسيقى هادئة.",
      category: "occasions",
      vip: false,
      previewPassword: "الباسورد: ملاك",
      accentColor: "#ef4444",
      cover: "/heartlink.eg/assets/templates/tpl-13.jpg",
      defaults: { names: "ذكرى تفتكرني بيها ✨", dateLabel: "لحظتنا المميزة", specialDate: "2025-12-25", mainMessage: "هدية بسيطة تحمل أدفأ المشاعر وأجمل اللحظات لتبقى بيننا ذكرى لا تُنسى ✨❤️" }
    },
    {
      id: "tpl-14",
      fileNumber: 14,
      filePath: "/heartlink.eg/templates/14.html",
      title: "فايوليت نيون (Violet Neon)",
      description: "تصميم عصري بإضاءة النيون البنفسجي والذهبي مع قفل سري، صور، وبطاقة إهداء.",
      category: "love",
      vip: false,
      previewPassword: "الباسورد: 27/9/2025",
      accentColor: "#a855f7",
      cover: "/heartlink.eg/assets/templates/tpl-14.jpg",
      defaults: { names: "إهداء خاص 💜", dateLabel: "يومنا المميز", specialDate: "2025-09-27", mainMessage: "بألوان البنفسج المضيئة أهديكِ هذه الصفحة لتذكّرك دائماً بمكانتك الخاصة في قلبي 💜✨" }
    },
    {
      id: "tpl-15",
      fileNumber: 15,
      filePath: "/heartlink.eg/templates/15.html",
      title: "هلال رمضان (Ramadan Glow)",
      description: "معايدة رمضانية راقية بأجواء ذهبية، عدّاد تنازلي، صور تهنئة، وموسيقى هادئة.",
      category: "occasions",
      vip: false,
      previewPassword: "الباسورد: 19/2",
      accentColor: "#f4c430",
      cover: "/heartlink.eg/assets/templates/tpl-15.jpg",
      defaults: { names: "رمضان كريم 🌙✨", dateLabel: "أهلاً بشهر الخير", specialDate: "2026-02-18", mainMessage: "رمضان مبارك عليك وعلى كل أحبابك، أعاده الله علينا بالخير واليمن والبركات 🌙✨" }
    },
    {
      id: "tpl-16",
      fileNumber: 16,
      filePath: "/heartlink.eg/templates/16.html",
      title: "فالنتين نايت (Valentine Night)",
      description: "تصميم ليلي فاخر لعيد الحب يجمع مشغل صوت احترافي، عدّاد ذكريات، وألبوم صور.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: 1/10",
      accentColor: "#ff4da6",
      cover: "/heartlink.eg/assets/templates/tpl-16.jpg",
      defaults: { names: "عيد حب سعيد 🩷✨", dateLabel: "معاً منذ", specialDate: "2025-10-29", mainMessage: "كل يوم بوجودك هو عيد حب بالنسبة لي.. دمتِ لي أجمل نعمة في الحياة 🩷✨" }
    },
    {
      id: "tpl-17",
      fileNumber: 17,
      filePath: "/heartlink.eg/templates/17.html",
      title: "ست الحبايب (Queen Mom)",
      description: "تصميم دافئ بالكريمي والذهبي مخصص للأم، يضم تايم لاين للذكريات ورسالة مؤثرة.",
      category: "occasions",
      vip: false,
      previewPassword: "",
      accentColor: "#d4af37",
      cover: "/heartlink.eg/assets/templates/tpl-17.jpg",
      defaults: { names: "إلى أمي الغالية 💐👑", dateLabel: "أغلى ست في حياتي", specialDate: "2026-03-21", mainMessage: "أمي الحبيبة، مهما كتبت لن أوفيكِ حقك.. ربنا يبارك في عمرك ويديمك تاج فوق رؤوسنا ❤️💐" }
    },
    {
      id: "tpl-18",
      fileNumber: 18,
      filePath: "/heartlink.eg/templates/18.html",
      title: "ليالي رمضان (Ramadan Nights)",
      description: "تجربة رمضانية تفاعلية بتمرير هلالي أنيق، أدعية، صور، وموسيقى روحانية.",
      category: "occasions",
      vip: false,
      previewPassword: "الباسورد: 1",
      accentColor: "#facc15",
      cover: "/heartlink.eg/assets/templates/tpl-18.jpg",
      defaults: { names: "ليالي رمضان المباركة 🕌", dateLabel: "رمضان يجمعنا", specialDate: "2026-02-19", mainMessage: "كل عام وأنتم بخير، جعل الله أيامكم كلها نوراً وطمأنينة وسعادة في هذا الشهر الكريم 🌙✨" }
    },
    {
      id: "tpl-19",
      fileNumber: 19,
      filePath: "/heartlink.eg/templates/19.html",
      title: "بهجة العيد (Eid Joy)",
      description: "تهنئة عيد الفطر بعدّاد خاص، ألبوم صور، وفيديو تهنئة بأجواء احتفالية دافئة.",
      category: "occasions",
      vip: false,
      previewPassword: "الباسورد: 1",
      accentColor: "#ff4d6d",
      cover: "/heartlink.eg/assets/templates/tpl-19.jpg",
      defaults: { names: "عيد فطر مبارك 🎈🌙", dateLabel: "فرحة العيد", specialDate: "2026-03-20", mainMessage: "عيد سعيد عليك يا أغلى الناس! تقبّل الله طاعاتكم وأدام الفرحة في قلوبكم 🎈✨" }
    },
    {
      id: "tpl-20",
      fileNumber: 20,
      filePath: "/heartlink.eg/templates/20.html",
      title: "فيلفيت بينك (Velvet Pink)",
      description: "قالب هادئ بدرجات الوردي المخملي يعرض قصتكم ورسائلكم وصوركم ببساطة وأناقة.",
      category: "love",
      vip: false,
      previewPassword: "",
      accentColor: "#f28da2",
      cover: "/heartlink.eg/assets/templates/tpl-20.jpg",
      defaults: { names: "ملكة قلبي 🌷💌", dateLabel: "بداية حكايتنا", specialDate: "2023-01-20", mainMessage: "لكِ وحدك تهمس كلماتي بالمحبة والامتنان على كل لحظة جميلة شاركتيني إياها 🌷💖" }
    },
    {
      id: "tpl-21",
      fileNumber: 21,
      filePath: "/heartlink.eg/templates/21.html",
      title: "الكتاب ثلاثي الأبعاد (3D Story Book)",
      description: "كتاب حقيقي تتقلب صفحاته ثلاثية الأبعاد بالصور والتايم لاين وظرف رسالة في النهاية.",
      category: "love",
      vip: true,
      previewPassword: "",
      accentColor: "#e8c37b",
      cover: "/heartlink.eg/assets/templates/tpl-21.jpg",
      defaults: { names: "كتاب ذكرياتنا 📚❤️", dateLabel: "منذ أول صفحة", specialDate: "2024-05-15", mainMessage: "كل صفحة في كتابنا تحمل لحظة لا تُنسى، وأجمل الفصول لا تزال أمامنا معاً 📚❤️" }
    },
    {
      id: "tpl-22",
      fileNumber: 22,
      filePath: "/heartlink.eg/templates/22.html",
      title: "الختم الشمعي (Wax Seal)",
      description: "ظرف فاخر يُفتح بكسر الختم الشمعي ليكشف رسالة تُكتب حياً مع عدّاد وموسيقى.",
      category: "love",
      vip: true,
      previewPassword: "الباسورد: 1",
      accentColor: "#e6b29a",
      cover: "/heartlink.eg/assets/templates/tpl-22.jpg",
      defaults: { names: "رسالة بختم الحب ✉️🕯️", dateLabel: "تاريخنا المميز", specialDate: "2025-10-17", mainMessage: "رسالة مختومة بكل مشاعر الصدق والمودة.. افتحها لتجد كلمات كُتبت لك من القلب ✉️❤️" }
    }
  ]);

  /* Server time offset tracker (auto-synced with heartlinkUsers RTDB) */
  var serverTimeOffsetMs = 0;
  var offsetSubscribed = false;

  function syncServerTime(db) {
    if (offsetSubscribed || !db || typeof db.ref !== "function") return;
    offsetSubscribed = true;
    try {
      db.ref(".info/serverTimeOffset").on("value", function (snap) {
        var val = snap && snap.val();
        if (typeof val === "number" && isFinite(val)) {
          serverTimeOffsetMs = val;
        }
      });
    } catch (e) {}
  }

  function getServerNow() {
    return Date.now() + serverTimeOffsetMs;
  }

  function getCloudinaryConfig() {
    var cloudName = String(global.HEARTLINK_CLOUDINARY_CLOUD_NAME || CLOUDINARY_CLOUD_NAME || "").trim();
    var preset = String(global.HEARTLINK_CLOUDINARY_UPLOAD_PRESET || CLOUDINARY_UPLOAD_PRESET || "").trim();
    var configured = Boolean(cloudName && cloudName !== "YOUR_CLOUD_NAME" && preset);
    return {
      cloudName: cloudName,
      uploadPreset: preset,
      configured: configured,
      uploadUrl: "https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/auto/upload"
    };
  }

  /* Live Admin Overrides Layer (Updated Real-Time from Firebase `sections`) */
  var liveTemplatesConfig = {};
  var livePackagesConfig = {};

  function applyLiveAdminOverrides(overrides) {
    var o = (overrides && typeof overrides === "object") ? overrides : {};
    liveTemplatesConfig = (o.templatesConfig && typeof o.templatesConfig === "object") ? o.templatesConfig : {};
    livePackagesConfig = (o.packagesConfig && typeof o.packagesConfig === "object") ? o.packagesConfig : {};
    try {
      global.dispatchEvent(new CustomEvent("heartlink:configchange", {
        detail: { templatesConfig: liveTemplatesConfig, packagesConfig: livePackagesConfig }
      }));
    } catch (e) {}
  }

  function getAllTemplatesWithOverrides() {
    return LOCAL_TEMPLATES.map(function (tpl) {
      var pricing = getTemplatePricing(tpl.id);
      var ov = liveTemplatesConfig[tpl.id];
      if (!ov || typeof ov !== "object") {
        return Object.assign({}, tpl, { enabled: true, pricing: pricing });
      }
      var customTitle = String(ov.title || "").trim();
      var customDesc = String(ov.description || "").trim();
      return Object.assign({}, tpl, {
        enabled: ov.enabled !== false && ov.hidden !== true,
        title: customTitle || tpl.title,
        description: customDesc || tpl.description,
        pricing: pricing
      });
    });
  }

  function getActiveTemplates() {
    var all = getAllTemplatesWithOverrides();
    var enabled = all.filter(function (t) { return t.enabled !== false; });
    return enabled.length ? enabled : [];
  }

  function getPackage(packageId) {
    var key = String(packageId || "featured").toLowerCase();
    var base = PACKAGES[key] || PACKAGES.featured;
    var ov = livePackagesConfig[base.id];
    if (!ov || typeof ov !== "object") {
      return Object.assign({}, base, { enabled: true });
    }
    var priceNum = (ov.price !== undefined && ov.price !== "" && isFinite(Number(ov.price)) && Number(ov.price) >= 0)
      ? Math.round(Number(ov.price))
      : base.price;
    var maxPhotos = (ov.maxPhotos !== undefined && ov.maxPhotos !== "" && isFinite(Number(ov.maxPhotos)) && Number(ov.maxPhotos) >= 0)
      ? Math.round(Number(ov.maxPhotos))
      : base.maxPhotos;
    var maxVideos = (ov.maxVideos !== undefined && ov.maxVideos !== "" && isFinite(Number(ov.maxVideos)) && Number(ov.maxVideos) >= 0)
      ? Math.round(Number(ov.maxVideos))
      : base.maxVideos;
    var customName = String(ov.name || "").trim() || base.name;
    var customSummary = String(ov.summary || "").trim() || base.summary;
    var limitsText = "الحد المجاني: " + maxPhotos + (maxPhotos === 1 ? " صورة" : " صور") +
      " • " + (maxVideos > 0 ? (maxVideos + (maxVideos === 1 ? " فيديو (دقيقتين)" : " فيديوهات (دقيقتين)")) : "بدون فيديو مجاني");
    return Object.assign({}, base, {
      enabled: ov.enabled !== false,
      name: customName,
      price: priceNum,
      priceLabel: priceNum + " ج",
      maxPhotos: maxPhotos,
      maxVideos: maxVideos,
      summary: customSummary,
      limitsText: limitsText
    });
  }

  function getMinPackagePriceLabel() {
    var prices = PACKAGE_ORDER.map(function (k) { return getPackage(k); })
      .filter(function (p) { return p.enabled !== false; })
      .map(function (p) { return p.price; });
    if (!prices.length) return "200 ج";
    return Math.min.apply(null, prices) + " ج";
  }

  function calculatePackageExtras(packageId, photosCount, videosCount) {
    var pkg = getPackage(packageId);
    var pCount = Math.max(0, Number(photosCount) || 0);
    var vCount = Math.max(0, Number(videosCount) || 0);
    var extraPhotos = Math.max(0, pCount - pkg.maxPhotos);
    var extraVideos = Math.max(0, vCount - pkg.maxVideos);
    var parts = [];
    if (extraPhotos > 0) parts.push("+" + extraPhotos + (extraPhotos === 1 ? " صورة إضافية" : " صور إضافية"));
    if (extraVideos > 0) parts.push("+" + extraVideos + (extraVideos === 1 ? " فيديو إضافي" : " فيديوهات إضافية"));
    return {
      packageId: pkg.id,
      maxPhotos: pkg.maxPhotos,
      maxVideos: pkg.maxVideos,
      extraPhotos: extraPhotos,
      extraVideos: extraVideos,
      hasExtras: extraPhotos > 0 || extraVideos > 0,
      summaryAr: parts.join("، ")
    };
  }

  function sanitizeSlug(raw) {
    return String(raw || "")
      .toLowerCase()
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
  }

  function sanitizeText(raw, maxLen) {
    var s = String(raw == null ? "" : raw);
    /* Strip null bytes & control chars (preserve \n and \t for multi-line messages) */
    s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    /* Strip dangerous script / iframe / object / embed blocks & inline HTML event handlers */
    s = s.replace(/<\s*(script|iframe|object|embed|svg|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
    s = s.replace(/<\s*\/?\s*(script|iframe|object|embed|link|meta|base|form)[^>]*>/gi, "");
    s = s.replace(/\bon[a-z]+\s*=/gi, "");
    s = s.replace(/(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, "");
    var cap = typeof maxLen === "number" && maxLen > 0 ? maxLen : 2500;
    return s.trim().slice(0, cap);
  }

  function validateSlug(raw) {
    var orig = String(raw || "");
    /* Explicitly block path traversal, null bytes, encoded slashes, and dots */
    if (/(\.\.|\/|\\|%|\u0000|\.)/.test(orig)) {
      return { ok: false, slug: sanitizeSlug(orig), reason: "اسم الرابط يحتوي على رموز أو مسارات غير مسموح بها." };
    }
    var rawStr = orig.trim().toLowerCase();
    if (!rawStr) {
      return { ok: false, slug: "", reason: "يرجى كتابة اسم رابط الهدية (بحروف إنجليزية وأرقام وشرطات فقط)." };
    }
    if (/[^a-z0-9-]/.test(rawStr)) {
      return { ok: false, slug: sanitizeSlug(rawStr), reason: "يُسمح فقط بالحروف الإنجليزية الصغيرة (a-z) والأرقام (0-9) والشرطة (-) بدون مسافات." };
    }
    if (rawStr.length < 2) {
      return { ok: false, slug: rawStr, reason: "اسم الرابط يجب أن يكون حرفين على الأقل." };
    }
    if (rawStr.length > 48) {
      return { ok: false, slug: rawStr.slice(0, 48), reason: "اسم الرابط يجب ألا يزيد عن 48 حرفاً." };
    }
    if (!/^[a-z0-9][a-z0-9-]{0,46}[a-z0-9]$/.test(rawStr) || /--/.test(rawStr)) {
      return { ok: false, slug: rawStr, reason: "يجب أن يبدأ وينتهي الرابط بحرف إنجليزي أو رقم بدون شرطات متتالية." };
    }
    if (RESERVED_SLUGS.indexOf(rawStr) !== -1) {
      return { ok: false, slug: rawStr, reason: "هذا الاسم محجوز لصفحات الموقع الأساسية، يرجى اختيار اسم آخر." };
    }
    return { ok: true, slug: rawStr, reason: "" };
  }

  function isTrustedMediaHost(hostname) {
    var host = String(hostname || "").toLowerCase().trim();
    if (!host) return false;
    /* Block loopback, private networks & link-local SSRF targets */
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host === "::1" ||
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

  function safeMediaUrl(raw, options) {
    var opts = options || {};
    var val = String(raw || "").trim();
    if (!val || val.length > 2048) return "";
    /* Strictly forbid Base64 / data URIs / blob / javascript / vbscript in Firebase */
    if (/^(data:|blob:|javascript:|vbscript:|file:)/i.test(val)) return "";
    if (opts.allowInternal && val.charAt(0) === "/" && val.charAt(1) !== "/" && !/(\.\.|\\|\s)/.test(val)) {
      return val;
    }
    try {
      var parsed = new URL(val);
      if (parsed.protocol !== "https:") return "";
      if (parsed.username || parsed.password) return "";
      if (opts.strictTrusted !== false && !isTrustedMediaHost(parsed.hostname)) return "";
      return parsed.href;
    } catch (e) {}
    return "";
  }

  function safeHexColor(raw, fallback) {
    var val = String(raw || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) return val;
    return fallback || "";
  }

  function getTemplateById(idOrNum) {
    var target = String(idOrNum || "").trim();
    var list = getAllTemplatesWithOverrides();
    if (!target) return list[0];
    for (var i = 0; i < list.length; i++) {
      if (
        list[i].id === target ||
        String(list[i].fileNumber) === target ||
        list[i].filePath === target
      ) {
        return list[i];
      }
    }
    return list[0];
  }

  function matchStudioTemplateFromTitle(titleOrUrl) {
    var text = String(titleOrUrl || "").trim();
    var m = text.match(/\/templates\/(\d+)\.html/i);
    if (m) return getTemplateById("tpl-" + m[1]);
    var list = getAllTemplatesWithOverrides();
    for (var i = 0; i < list.length; i++) {
      if (list[i].title === text || list[i].id === text) {
        return list[i];
      }
    }
    return list[0];
  }

  function mergeGiftWithDefaults(gift) {
    var tpl = getTemplateById(gift && (gift.templateId || gift.templateFile));
    var pkg = getPackage(gift && gift.packageId);
    var d = tpl.defaults || {};
    var raw = (gift && gift.data && typeof gift.data === "object") ? gift.data : {};

    var photos = Array.isArray(raw.photos)
      ? raw.photos
          .map(function (p) {
            if (!p) return null;
            var u = safeMediaUrl(typeof p === "string" ? p : p.url);
            if (!u) return null;
            return { url: u, caption: String(p.caption || "").trim().slice(0, 140) };
          })
          .filter(Boolean)
      : [];

    var videos = [];
    if (Array.isArray(raw.videos)) {
      raw.videos.forEach(function (v) {
        if (!v) return;
        var u = safeMediaUrl(typeof v === "string" ? v : v.url);
        if (u) videos.push({ url: u, caption: String(v.caption || "").trim().slice(0, 140) });
      });
    } else if (raw.video && raw.video.url) {
      var singleV = safeMediaUrl(raw.video.url);
      if (singleV) videos.push({ url: singleV, caption: String(raw.video.caption || "").trim().slice(0, 140) });
    }

    var promises = Array.isArray(raw.promises) && raw.promises.length
      ? raw.promises.map(function (m) { return String(m || "").trim().slice(0, 320); }).filter(Boolean)
      : (Array.isArray(raw.extraMessages) && raw.extraMessages.length
          ? raw.extraMessages.map(function (m) { return String(m || "").trim().slice(0, 320); }).filter(Boolean)
          : []);

    var audioUrl = safeMediaUrl(raw.audio && raw.audio.url);
    var customColors = (raw.customColors && typeof raw.customColors === "object") ? raw.customColors : {};
    var vipSections = (raw.vipSections && typeof raw.vipSections === "object") ? raw.vipSections : {};

    var extras = calculatePackageExtras(pkg.id, photos.length, videos.length);

    return {
      template: tpl,
      templateId: tpl.id,
      templateFile: tpl.filePath,
      templateTitle: String((gift && gift.templateTitle) || tpl.title),
      packageId: pkg.id,
      packageInfo: pkg,
      extras: extras,
      names: String(raw.names || "").trim(),
      displayNames: String(raw.names || "").trim() || d.names || tpl.title,
      heroBadge: String(raw.heroBadge || "").trim(),
      password: String(raw.password || "").trim(),
      specialDate: String(raw.specialDate || "").trim(),
      displayDate: String(raw.specialDate || "").trim() || d.specialDate || "2024-02-14",
      dateLabel: String(raw.dateLabel || "").trim() || d.dateLabel || "معاً منذ بداية حكايتنا",
      mainMessage: String(raw.mainMessage || "").trim(),
      displayMessage: String(raw.mainMessage || "").trim() || d.mainMessage || "",
      promises: promises,
      displayPromises: promises.length ? promises : DEFAULT_PROMISES.slice(),
      photos: photos,
      videos: videos,
      audio: {
        url: audioUrl,
        title: String((raw.audio && raw.audio.title) || "").trim().slice(0, 120) || "أغنيتنا المفضلة 🎵"
      },
      customColors: {
        accent: safeHexColor(customColors.accent, ""),
        bg: safeHexColor(customColors.bg, "")
      },
      vipSections: {
        showCounter: vipSections.showCounter !== false,
        showEnvelope: vipSections.showEnvelope !== false,
        showPromises: vipSections.showPromises !== false,
        showQr: vipSections.showQr !== false
      }
    };
  }

  function buildGiftUrl(slug) {
    return SITE_ORIGIN + "/" + encodeURIComponent(String(slug || "").trim().toLowerCase());
  }

  function isGiftExpired(gift, nowMs) {
    if (!gift || typeof gift !== "object") return false;
    if (gift.status !== "pending_payment") return false;
    var exp = Number(gift.expiresAt);
    if (!exp || !isFinite(exp)) return false;
    var current = typeof nowMs === "number" ? nowMs : getServerNow();
    return current > exp;
  }

  function purgeExpiredGiftIfNeeded(db, slug, gift, nowMs) {
    if (!db || !slug || !isGiftExpired(gift, nowMs)) {
      return Promise.resolve(false);
    }
    var tasks = [];
    tasks.push(
      db.ref("studio_gifts/" + slug).remove().catch(function () {})
    );
    if (gift.uid) {
      tasks.push(
        db.ref("user_studio_gifts/" + gift.uid + "/" + slug).remove().catch(function () {})
      );
    }
    return Promise.all(tasks).then(function () { return true; });
  }

  function formatCountdownAr(expiresAt, nowMs) {
    var exp = Number(expiresAt);
    if (!exp || !isFinite(exp)) return "";
    var current = typeof nowMs === "number" ? nowMs : getServerNow();
    var diff = Math.max(0, exp - current);
    if (diff <= 0) return "00:00:00";
    var totalSec = Math.floor(diff / 1000);
    var hours = Math.floor(totalSec / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return pad(hours) + ":" + pad(mins) + ":" + pad(secs);
  }

  function formatRelativeTimeAr(timestamp, nowMs) {
    var ts = Number(timestamp);
    if (!ts || !isFinite(ts)) return "";
    var current = typeof nowMs === "number" ? nowMs : getServerNow();
    var diffSec = Math.max(0, Math.floor((current - ts) / 1000));
    if (diffSec < 45) return "لحظات";
    var mins = Math.floor(diffSec / 60);
    if (mins < 60) {
      if (mins === 1) return "دقيقة";
      if (mins === 2) return "دقيقتين";
      if (mins <= 10) return mins + " دقائق";
      return mins + " دقيقة";
    }
    var hours = Math.floor(mins / 60);
    if (hours < 24) {
      if (hours === 1) return "ساعة";
      if (hours === 2) return "ساعتين";
      if (hours <= 10) return hours + " ساعات";
      return hours + " ساعة";
    }
    var days = Math.floor(hours / 24);
    if (days === 1) return "يوم";
    if (days === 2) return "يومين";
    if (days <= 10) return days + " أيام";
    return days + " يوم";
  }

  function formatExactDateTimeAr(timestamp) {
    var ts = Number(timestamp);
    if (!ts || !isFinite(ts)) return "";
    var d = new Date(ts);
    if (isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString("ar-EG", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace("T", " ");
    }
  }

  function buildWhatsAppActivationUrl(gift) {
    var slug = String((gift && gift.slug) || "").trim();
    var giftUrl = (gift && gift.url) || buildGiftUrl(slug);
    var tplTitle = String((gift && gift.templateTitle) || "قالب HeartLink Studio").trim();
    var pkg = getPackage(gift && gift.packageId);
    var photosLen = (gift && gift.data && Array.isArray(gift.data.photos)) ? gift.data.photos.length : 0;
    var videosLen = (gift && gift.data && Array.isArray(gift.data.videos))
      ? gift.data.videos.length
      : ((gift && gift.data && gift.data.video && gift.data.video.url) ? 1 : 0);
    var extras = (gift && gift.extras && typeof gift.extras === "object")
      ? gift.extras
      : calculatePackageExtras(pkg.id, photosLen, videosLen);

    var isGuest = Boolean(!gift || gift.isGuest || !gift.heartlinkId);
    var ownerLine = isGuest
      ? ("👤 العميل: " + (gift && gift.customerName ? gift.customerName + " (زائر بدون حساب)" : "زائر بدون حساب"))
      : ("👤 العميل: " + (gift.ownerName || gift.customerName || "عميل HeartLink") + "\n🆔 HeartLink ID: " + gift.heartlinkId);

    var lines = [
      "مرحبًا فريق HeartLink ❤️",
      "أرغب في الدفع وتفعيل هديتي المصممة عبر استوديو HeartLink:",
      "",
      "🎨 القالب: " + tplTitle,
      "📦 الباقة المختارة: " + pkg.name + " (" + pkg.priceLabel + ")",
      "🔗 رابط الهدية: " + giftUrl
    ];

    if (extras && (extras.extraPhotos > 0 || extras.extraVideos > 0)) {
      var extraTxt = extras.summaryAr || calculatePackageExtras(pkg.id, photosLen, videosLen).summaryAr;
      lines.push("➕ إضافات فوق حد الباقة: " + extraTxt + " (تُحدد تكلفتها عند التواصل)");
    }

    lines.push(ownerLine, "", "برجاء إرسال تفاصيل الدفع لفتح وتفعيل الهدية للأبد ✨");
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  /* ========================================================================
     Gift Password Hashing & Verification (PBKDF2-SHA256, 78 chars <= 80 rule)
     Format: "p256:<8-hex-salt>:<64-hex-derived>" (backward compatible w/ plain)
     ======================================================================== */
  var HASHED_PASS_RE = /^(p256|h256):([0-9a-f]{8}):([0-9a-f]{64})$/;

  function bytesToHex(buf) {
    var arr = new Uint8Array(buf);
    var out = "";
    for (var i = 0; i < arr.length; i += 1) {
      out += (arr[i] < 16 ? "0" : "") + arr[i].toString(16);
    }
    return out;
  }

  function timingSafeEqualStr(a, b) {
    var sa = String(a || "");
    var sb = String(b || "");
    var maxLen = Math.max(sa.length, sb.length);
    var diff = sa.length ^ sb.length;
    for (var i = 0; i < maxLen; i += 1) {
      diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  function isHashedGiftPassword(value) {
    return typeof value === "string" && HASHED_PASS_RE.test(value.trim());
  }

  function derivePbkdf2Hex(plain, saltHex) {
    var subtle = global.crypto && global.crypto.subtle;
    if (!subtle || typeof global.TextEncoder !== "function") {
      return Promise.reject(new Error("WebCrypto unavailable"));
    }
    var enc = new global.TextEncoder();
    return subtle.importKey("raw", enc.encode(plain), "PBKDF2", false, ["deriveBits"]).then(function (baseKey) {
      return subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: enc.encode("hl-gift-v1:" + saltHex),
          iterations: 100000,
          hash: "SHA-256"
        },
        baseKey,
        256
      );
    }).then(bytesToHex);
  }

  function deriveSha256Hex(plain, saltHex) {
    var subtle = global.crypto && global.crypto.subtle;
    if (!subtle || typeof global.TextEncoder !== "function") {
      return Promise.reject(new Error("WebCrypto unavailable"));
    }
    var enc = new global.TextEncoder();
    return subtle.digest("SHA-256", enc.encode("hl-gift-v1:" + saltHex + ":" + plain)).then(bytesToHex);
  }

  function hashGiftPassword(rawPassword) {
    var clean = sanitizeText(rawPassword || "", 80);
    if (!clean) return Promise.resolve("");
    if (isHashedGiftPassword(clean)) return Promise.resolve(clean);

    var cryptoObj = global.crypto;
    if (!cryptoObj || !cryptoObj.subtle || typeof cryptoObj.getRandomValues !== "function" || typeof global.TextEncoder !== "function") {
      return Promise.resolve(clean);
    }

    var saltBytes = new Uint8Array(4);
    cryptoObj.getRandomValues(saltBytes);
    var saltHex = bytesToHex(saltBytes);

    return derivePbkdf2Hex(clean, saltHex).then(function (hex) {
      return "p256:" + saltHex + ":" + hex;
    }).catch(function () {
      return deriveSha256Hex(clean, saltHex).then(function (hex) {
        return "h256:" + saltHex + ":" + hex;
      }).catch(function () {
        return clean;
      });
    });
  }

  function verifyGiftPassword(enteredRaw, storedRaw) {
    var stored = String(storedRaw || "").trim();
    if (!stored) return Promise.resolve(true);
    var entered = String(enteredRaw || "").trim();
    if (!entered) return Promise.resolve(false);

    var m = HASHED_PASS_RE.exec(stored);
    if (!m) {
      return Promise.resolve(timingSafeEqualStr(entered, stored));
    }
    var scheme = m[1];
    var saltHex = m[2];
    var expectedHex = m[3];
    var deriveFn = scheme === "p256" ? derivePbkdf2Hex : deriveSha256Hex;
    return deriveFn(entered, saltHex).then(function (derivedHex) {
      return timingSafeEqualStr(derivedHex, expectedHex);
    }).catch(function () {
      return false;
    });
  }

  global.HeartLinkStudioConfig = Object.freeze({
    SITE_ORIGIN: SITE_ORIGIN,
    WHATSAPP_NUMBER: WHATSAPP_NUMBER,
    AUTO_DELETE_TTL_MS: AUTO_DELETE_TTL_MS,
    RESERVED_SLUGS: RESERVED_SLUGS,
    PACKAGES: PACKAGES,
    PACKAGE_ORDER: PACKAGE_ORDER,
    TEMPLATE_PRICING_TIERS: TEMPLATE_PRICING_TIERS,
    TEMPLATE_PRICING_MAP: TEMPLATE_PRICING_MAP,
    getTemplatePricing: getTemplatePricing,
    applyServerPricing: applyServerPricing,
    DEFAULT_PROMISES: DEFAULT_PROMISES,
    TEMPLATES: LOCAL_TEMPLATES,
    applyLiveAdminOverrides: applyLiveAdminOverrides,
    getAllTemplatesWithOverrides: getAllTemplatesWithOverrides,
    getActiveTemplates: getActiveTemplates,
    getMinPackagePriceLabel: getMinPackagePriceLabel,
    getCloudinaryConfig: getCloudinaryConfig,
    getPackage: getPackage,
    calculatePackageExtras: calculatePackageExtras,
    syncServerTime: syncServerTime,
    getServerNow: getServerNow,
    sanitizeText: sanitizeText,
    sanitizeSlug: sanitizeSlug,
    validateSlug: validateSlug,
    isTrustedMediaHost: isTrustedMediaHost,
    safeMediaUrl: safeMediaUrl,
    safeHexColor: safeHexColor,
    getTemplateById: getTemplateById,
    matchStudioTemplateFromTitle: matchStudioTemplateFromTitle,
    mergeGiftWithDefaults: mergeGiftWithDefaults,
    buildGiftUrl: buildGiftUrl,
    isGiftExpired: isGiftExpired,
    purgeExpiredGiftIfNeeded: purgeExpiredGiftIfNeeded,
    formatCountdownAr: formatCountdownAr,
    formatRelativeTimeAr: formatRelativeTimeAr,
    formatExactDateTimeAr: formatExactDateTimeAr,
    buildWhatsAppActivationUrl: buildWhatsAppActivationUrl,
    isHashedGiftPassword: isHashedGiftPassword,
    hashGiftPassword: hashGiftPassword,
    verifyGiftPassword: verifyGiftPassword
  });
})(window);
