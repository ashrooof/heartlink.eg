/* ==========================================================================
   Hearty AI Mascot ("هيرتي") — Living Interactive Layered SVG Engine
   Pure HTML5 + CSS3 + Vanilla JavaScript (Zero External Libraries • 60fps)
   Features:
     - 100% Interactive Layered SVG (NO static <img>) with independent animated parts
     - 6 Expressive Moods: idle, wink, happy, thinking, angry, surprised
     - Live Breathing Float, Fluttering Ribbon, 3 Staggered Crown Mini-Hearts
     - Real-time Eye Tracking (Mouse & Touch) + Randomized Blink (3-5s) & Auto Wink (12-18s)
     - Squash & Stretch Click Bounce + Floating Mini-Hearts Burst + Shake-to-Angry Physics
     - Pointer Events Draggable Engine (touch-action: none, Tilt & Inertia, Clamping, localStorage)
     - Strict Click vs. Drag Discrimination (< 6px AND < 200ms = Click; else Drag only)
     - Welcome Speech Bubble (3s delay, 5s auto-hide) + Smart-Positioned Dark Chat Popover
     - n8n Webhook Ready: async function askHearty(message) with persistent sessionId
     - Global Public API: window.Hearty.setMood(mood), window.Hearty.say(text), window.Hearty.askHearty(msg)
   ========================================================================== */
(function (global, document) {
  "use strict";

  /* ========================================================================
     [n8n WEBHOOK / AI AGENT CONFIGURATION]
     الربط عبر Same-Origin API Proxy (/api/hearty -> n8n Hearty AI Mascot)
     يضمن عمل الشات 100% بدون أي مشاكل CORS أو CSP أو حظر متصفحات على كل الأجهزة.
     ======================================================================== */
  const HEARTY_WEBHOOK_URL = "/api/hearty";

  const HEARTY_CONFIG = {
    webhookUrl: HEARTY_WEBHOOK_URL,
    timeoutMs: 28000,
    positionKeyPrefix: "heartlinkHeartyPos_v6_",
    sessionKey: "heartlinkHeartySessionId",
    dragThresholdPx: 10,
    welcomeDelayMs: 3000,
    welcomeAutoHideMs: 5000,
    angryDurationMs: 3500,
    angryShakeDurationMs: 400
  };

  const VALID_MOODS = ["idle", "wink", "happy", "thinking", "angry", "surprised"];

  const angryMessages = [
    "لأ بقى، هزارك تقيل أوي ومش بضحك على فكرة! 😤",
    "بلاش الهزار ده عشان أنا بتعصب بسرعة! 😠",
    "يا ساتر! إيه الهزار التقيل ده.. خلينا في الجد بقى 😒",
    "أنا هيرتي اللطيف آه، بس بلاش نستفزني عشان هقلب! 😤",
    "كده بقى هزعل بجد.. بلاش الهزار ده وخلينا نختار الهدية 😠"
  ];

  const TEASING_CHAT_REGEX =
    /بهزر|بتهزر|بنهزر|هزار|نهزر|هزر معا|هستفزك|بستفزك|استفزك|أستفزك|عصبك|أعصبك|اتعصب|تتعصب|غضبان|متعصب|هزعلك|أزعلك|هضربك|أضربك|هأكلك|هاكلك|هعضك|غلس|بغلس|غلاسة|رخامة|رخم|دمك تقيل|تافه|بايخ|غبي|عبيط|أهبل|اهبل|فاشل|شكلك وحش|وحش أوي|مش بحبك|مبحبكش|بكرهك|اسكت|اقفل بقك|انت مش ذكي|انت بوت|انت روبوت|كداب|نصاب|استهبال|مقرف|زهقتني|ممل|طظ|بلا هبل|نكتة|ضحكني|\b(stupid|dumb|ugly|shut up|hate you|boring|annoying|bad bot|make you angry|tease|joking|prank)\b/i;

  const BUSINESS_INTENT_REGEX =
    /سعر|الأسعار|بكام|باقات|قالب|قوالب|اطلب|أطلب|طلب|واتس|دفع|مدة|تنفيذ|تصميم|هدية|مناسبة|عيد|ميلاد|خطوب|فرح|معاينة|بره مصر|خارج مصر/i;

  function isTeasingChatMessage(text) {
    const clean = String(text || "").trim();
    if (!clean) return false;
    if (BUSINESS_INTENT_REGEX.test(clean)) return false;
    return TEASING_CHAT_REGEX.test(clean);
  }

  const HEARTY_FLAG_STORAGE_KEY = "hearty_user_flag";
  const HEARTY_GEO_API_URL = "https://get.geojs.io/v1/ip/country.json";

  const getFlagEmoji = (countryCode) =>
    String(countryCode || "")
      .trim()
      .toUpperCase()
      .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));

  async function resolveHeartyUserFlag() {
    try {
      const cached = global.sessionStorage.getItem(HEARTY_FLAG_STORAGE_KEY);
      if (cached && cached.trim()) return cached.trim();
    } catch (e) {}

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeoutId = controller
      ? global.setTimeout(function () { controller.abort(); }, 2500)
      : null;

    try {
      const res = await fetch(HEARTY_GEO_API_URL, {
        method: "GET",
        signal: controller ? controller.signal : undefined
      });
      if (timeoutId) global.clearTimeout(timeoutId);
      if (res && res.ok) {
        const data = await res.json();
        const code = String((data && data.country) || "").trim().toUpperCase();
        if (/^[A-Z]{2}$/.test(code)) {
          const flag = getFlagEmoji(code);
          try {
            global.sessionStorage.setItem(HEARTY_FLAG_STORAGE_KEY, flag);
          } catch (e) {}
          return flag;
        }
      }
    } catch (e) {
      if (timeoutId) global.clearTimeout(timeoutId);
    }

    return "🌍";
  }

  /* ========================================================================
     Soft Web Audio API Micro-Sounds Engine (Zero MP3 Files, Autoplay Safe)
     - playPopSound():   Gentle pop (400Hz -> 750Hz in 0.08s) for bubble & chat
     - playReplySound(): Refined soft dual-tone chime on incoming bot reply
     - playAngrySound(): Cute low choppy triangle alert (180Hz -> 140Hz in 0.2s)
     ======================================================================== */
  let heartyAudioCtx = null;
  let heartyAudioUnlocked = false;

  function ensureHeartyAudioContext(allowCreate) {
    try {
      const AudioCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!heartyAudioCtx && allowCreate) {
        heartyAudioCtx = new AudioCtor();
      }
      if (!heartyAudioCtx) return null;
      if (heartyAudioCtx.state === "suspended") {
        const resumePromise = heartyAudioCtx.resume();
        if (resumePromise && typeof resumePromise.catch === "function") {
          resumePromise.catch(function () {});
        }
      }
      return heartyAudioCtx;
    } catch (e) {
      return null;
    }
  }

  function unlockHeartyAudioOnGesture() {
    heartyAudioUnlocked = true;
    ensureHeartyAudioContext(true);
    document.removeEventListener("pointerdown", unlockHeartyAudioOnGesture, true);
    document.removeEventListener("touchstart", unlockHeartyAudioOnGesture, true);
    document.removeEventListener("keydown", unlockHeartyAudioOnGesture, true);
  }

  document.addEventListener("pointerdown", unlockHeartyAudioOnGesture, { capture: true, passive: true });
  document.addEventListener("touchstart", unlockHeartyAudioOnGesture, { capture: true, passive: true });
  document.addEventListener("keydown", unlockHeartyAudioOnGesture, { capture: true, passive: true });

  function getReadyAudioContext() {
    try {
      if (!heartyAudioUnlocked && !heartyAudioCtx) return null;
      const ctx = ensureHeartyAudioContext(heartyAudioUnlocked);
      if (!ctx || ctx.state === "closed") return null;
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function playPopSound() {
    try {
      const ctx = getReadyAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(750, now + 0.08);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) {}
  }

  function playReplySound() {
    try {
      const ctx = getReadyAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [
        { freq: 587.33, start: 0, dur: 0.11, peak: 0.042 },
        { freq: 880.0, start: 0.075, dur: 0.17, peak: 0.048 }
      ];

      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.peak, now + n.start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.01);
      }
    } catch (e) {}
  }

  function playAngrySound() {
    try {
      const ctx = getReadyAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const pulses = [
        { f0: 180, f1: 155, start: 0, dur: 0.085 },
        { f0: 165, f1: 140, start: 0.105, dur: 0.095 }
      ];

      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(p.f0, now + p.start);
        osc.frequency.exponentialRampToValueAtTime(p.f1, now + p.start + p.dur);

        gain.gain.setValueAtTime(0.0001, now + p.start);
        gain.gain.linearRampToValueAtTime(0.065, now + p.start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + p.start + p.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + p.start);
        osc.stop(now + p.start + p.dur + 0.01);
      }
    } catch (e) {}
  }

  /* ========================================================================
     Persistent Session ID Generator (localStorage)
     ======================================================================== */
  function getHeartySessionId() {
    try {
      const existing = global.localStorage.getItem(HEARTY_CONFIG.sessionKey);
      if (existing && existing.trim()) return existing.trim();
      const generated =
        "hl_" +
        Date.now().toString(36) +
        "_" +
        Math.random().toString(36).slice(2, 10);
      global.localStorage.setItem(HEARTY_CONFIG.sessionKey, generated);
      return generated;
    } catch (e) {
      return "hl_mem_" + Date.now().toString(36);
    }
  }

  /* ========================================================================
     1:1 Faithful Interactive Layered SVG Mascot Builder (viewBox 0 0 240 220)
     Every anatomical part lives in its own semantic layer for 60fps animation.
     ======================================================================== */
  function createHeartySvg(prefix, extraClass, initialMood) {
    const p = String(prefix || "hFloat").replace(/[^a-zA-Z0-9_-]/g, "");
    const mood = VALID_MOODS.indexOf(initialMood) !== -1 ? initialMood : "idle";
    const cls = "hearty-svg mood-" + mood + (extraClass ? " " + extraClass : "");

    /* Reusable mini-heart shape centered at (0, 0) for the 3 floating crown hearts */
    const miniHeartPath =
      "M 0 -5 C -4 -14, -18 -14, -18 -2 C -18 8, -7 15, 0 20 C 7 15, 18 8, 18 -2 C 18 -14, 4 -14, 0 -5 Z";

    return (
      '<svg class="' + cls + '" viewBox="0 0 240 220" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        "<defs>" +
          /* Smooth Rose-Pink Heart Body Gradient (#FF94B8 -> #E85D88 -> #C82860) */
          '<linearGradient id="' + p + '-body" x1="32%" y1="6%" x2="68%" y2="96%">' +
            '<stop offset="0%" stop-color="#FF94B8"/>' +
            '<stop offset="46%" stop-color="#E85D88"/>' +
            '<stop offset="100%" stop-color="#C82860"/>' +
          "</linearGradient>" +

          /* Soft Top-Left Lobe Specular Sheen */
          '<radialGradient id="' + p + '-sheen" cx="30%" cy="22%" r="48%">' +
            '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.52"/>' +
            '<stop offset="62%" stop-color="#FF94B8" stop-opacity="0.1"/>' +
            '<stop offset="100%" stop-color="#C82860" stop-opacity="0"/>' +
          "</radialGradient>" +

          /* Deep Magenta Eye Mask Gradient (#B81D58 -> #780D37) */
          '<linearGradient id="' + p + '-mask" x1="50%" y1="0%" x2="50%" y2="100%">' +
            '<stop offset="0%" stop-color="#C22260"/>' +
            '<stop offset="38%" stop-color="#B81D58"/>' +
            '<stop offset="100%" stop-color="#780D37"/>' +
          "</linearGradient>" +

          /* Right-Side Ribbon Gradient */
          '<linearGradient id="' + p + '-ribbon" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#B81D58"/>' +
            '<stop offset="100%" stop-color="#780D37"/>' +
          "</linearGradient>" +

          /* Floating Mini-Hearts Pink Gradient */
          '<linearGradient id="' + p + '-mini" x1="25%" y1="0%" x2="75%" y2="100%">' +
            '<stop offset="0%" stop-color="#FFB6D2"/>' +
            '<stop offset="48%" stop-color="#FF6EA4"/>' +
            '<stop offset="100%" stop-color="#D8306E"/>' +
          "</linearGradient>" +

          /* Crown Soft Pink Halo Glow */
          '<radialGradient id="' + p + '-halo" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#FF7DB0" stop-opacity="0.55"/>' +
            '<stop offset="55%" stop-color="#E85D88" stop-opacity="0.18"/>' +
            '<stop offset="100%" stop-color="#E85D88" stop-opacity="0"/>' +
          "</radialGradient>" +

          /* Angry Pink Flame Aura Gradient */
          '<linearGradient id="' + p + '-flame" x1="50%" y1="100%" x2="50%" y2="0%">' +
            '<stop offset="0%" stop-color="#FF8AB5"/>' +
            '<stop offset="55%" stop-color="#FF4085"/>' +
            '<stop offset="100%" stop-color="#D9165C"/>' +
          "</linearGradient>" +

          /* Angry Forehead Maroon Shade */
          '<linearGradient id="' + p + '-angry-shade" x1="50%" y1="0%" x2="50%" y2="100%">' +
            '<stop offset="0%" stop-color="#4A0A24" stop-opacity="0.72"/>' +
            '<stop offset="72%" stop-color="#7A133B" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="#7A133B" stop-opacity="0"/>' +
          "</linearGradient>" +

          /* Angry Steam Cloud Gradient */
          '<linearGradient id="' + p + '-cloud" x1="30%" y1="0%" x2="70%" y2="100%">' +
            '<stop offset="0%" stop-color="#C8809C"/>' +
            '<stop offset="65%" stop-color="#8B4663"/>' +
            '<stop offset="100%" stop-color="#5C253D"/>' +
          "</linearGradient>" +

          /* Thinking Hand Gradient */
          '<linearGradient id="' + p + '-hand" x1="20%" y1="0%" x2="80%" y2="100%">' +
            '<stop offset="0%" stop-color="#FFA6C8"/>' +
            '<stop offset="55%" stop-color="#F26798"/>' +
            '<stop offset="100%" stop-color="#CF356E"/>' +
          "</linearGradient>" +

          /* Clip Paths (Body, Eyes & Open Mouths) */
          '<clipPath id="' + p + '-body-clip">' +
            '<path d="M 96 80 C 84 56, 48 52, 30 74 C 14 94, 18 132, 46 160 C 66 180, 86 192, 96 198 C 106 192, 126 180, 146 160 C 174 132, 178 94, 162 74 C 144 52, 108 56, 96 80 Z"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-eye-l">' +
            '<ellipse cx="62" cy="111" rx="16.5" ry="17.5"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-eye-r">' +
            '<ellipse cx="130" cy="111" rx="16.5" ry="17.5"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-mouth-idle">' +
            '<path d="M 84 146 Q 96 151 108 146 C 107 162, 85 162, 84 146 Z"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-mouth-happy">' +
            '<path d="M 79 144 Q 96 151 113 144 C 111 166, 81 166, 79 144 Z"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-mouth-angry">' +
            '<path d="M 80 162 C 82 143, 110 143, 112 162 Q 96 157 80 162 Z"/>' +
          "</clipPath>" +
          '<clipPath id="' + p + '-mouth-surprised">' +
            '<ellipse cx="96" cy="154" rx="8.8" ry="12.2"/>' +
          "</clipPath>" +
        "</defs>" +

        /* ==============================================================
           LAYER 1: Angry Pink Flame Aura (behind crown hearts & head)
           ============================================================== */
        '<g class="hearty-layer hearty-fx--angry">' +
          '<g class="hearty-flame-aura">' +
            '<path d="M 32 82 C 26 64, 34 46, 44 38 C 43 49, 48 53, 52 46 C 50 28, 64 16, 78 14 C 74 26, 81 30, 86 22 C 90 10, 102 4, 110 5 C 106 16, 112 24, 119 18 C 126 12, 136 22, 135 36 C 142 30, 148 34, 149 44 C 157 38, 164 52, 159 80 Z" fill="url(#' + p + '-flame)"/>' +
            '<path d="M 48 76 C 48 58, 60 44, 70 40 C 70 50, 77 52, 82 42 C 88 28, 98 24, 106 28 C 103 38, 111 42, 118 36 C 127 42, 138 56, 140 76 Z" fill="#FFB2CE" opacity="0.58"/>' +
          "</g>" +
        "</g>" +

        /* ==============================================================
           LAYER 2: 3 Independently Floating Crown Mini-Hearts + Halo
           ============================================================== */
        '<g class="hearty-crown">' +
          '<ellipse cx="96" cy="36" rx="54" ry="26" fill="url(#' + p + '-halo)"/>' +

          /* Mini Heart 1 (Left, smaller & tilted) */
          '<g transform="translate(54, 43) rotate(-14) scale(0.62)">' +
            '<g class="hearty-crown-bob hearty-crown-bob--1">' +
              '<path d="' + miniHeartPath + '" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="5.2" stroke-linejoin="round"/>' +
              '<ellipse cx="-8" cy="-4" rx="4.2" ry="2.4" transform="rotate(-28 -8 -4)" fill="#FFFFFF" opacity="0.8"/>' +
            "</g>" +
          "</g>" +

          /* Mini Heart 2 (Center, larger) */
          '<g transform="translate(96, 30) scale(0.95)">' +
            '<g class="hearty-crown-bob hearty-crown-bob--2">' +
              '<path d="' + miniHeartPath + '" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="4.2" stroke-linejoin="round"/>' +
              '<ellipse cx="-8" cy="-4.5" rx="4.5" ry="2.5" transform="rotate(-28 -8 -4.5)" fill="#FFFFFF" opacity="0.85"/>' +
              '<circle cx="7" cy="4" r="1.7" fill="#FFFFFF" opacity="0.55"/>' +
            "</g>" +
          "</g>" +

          /* Mini Heart 3 (Right, smaller & tilted) */
          '<g transform="translate(137, 46) rotate(14) scale(0.58)">' +
            '<g class="hearty-crown-bob hearty-crown-bob--3">' +
              '<path d="' + miniHeartPath + '" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="5.4" stroke-linejoin="round"/>' +
              '<ellipse cx="-8" cy="-4" rx="4.2" ry="2.4" transform="rotate(-28 -8 -4)" fill="#FFFFFF" opacity="0.8"/>' +
            "</g>" +
          "</g>" +
        "</g>" +

        /* ==============================================================
           LAYER 3: Mood Top Accessories (Sparkles, ?, Anger Cloud, !!)
           ============================================================== */
        /* Happy Sparkles */
        '<g class="hearty-layer hearty-fx--happy">' +
          '<path class="hearty-sparkle hearty-sparkle--1" d="M 33 44 L 35.5 38 L 38 44 L 44 46.5 L 38 49 L 35.5 55 L 33 49 L 27 46.5 Z" fill="#FF79AA"/>' +
          '<path class="hearty-sparkle hearty-sparkle--2" d="M 69 16 L 71 11 L 73 16 L 78 18 L 73 20 L 71 25 L 69 20 L 64 18 Z" fill="#FFA4C8"/>' +
          '<path class="hearty-sparkle hearty-sparkle--3" d="M 155 44 L 157.5 38 L 160 44 L 166 46.5 L 160 49 L 157.5 55 L 155 49 L 149 46.5 Z" fill="#FF79AA"/>' +
          '<path class="hearty-sparkle hearty-sparkle--2" d="M 122 18 L 123.5 14 L 125 18 L 129 19.5 L 125 21 L 123.5 25 L 122 21 L 118 19.5 Z" fill="#FFC2DA"/>' +
        "</g>" +

        /* Thinking Question Mark (?) */
        '<g class="hearty-layer hearty-fx--thinking">' +
          '<g class="hearty-question-mark">' +
            '<path d="M 156 27 C 156 17, 165 13, 174 15 C 183 17, 187 25, 184 33 C 181 39, 173 41, 171 45 C 170 47, 170 48, 170 50 L 161 50 C 161 44, 163 40, 169 36 C 173 33, 175 31, 175 27 C 175 23, 171 22, 168 23 C 165 24, 164 26, 164 29 Z" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.4" stroke-linejoin="round"/>' +
            '<circle cx="165" cy="59" r="5" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.2"/>' +
          "</g>" +
        "</g>" +

        /* Angry Puff Cloud (Upper-Right) */
        '<g class="hearty-layer hearty-fx--angry">' +
          '<g class="hearty-anger-cloud">' +
            '<path d="M 164 58 L 171 50 C 163 47, 161 36, 169 32 C 171 23, 185 21, 190 29 C 199 27, 206 36, 201 44 C 206 51, 199 60, 189 58 C 184 62, 175 60, 172 56 Z" fill="url(#' + p + '-cloud)" stroke="#3B0A20" stroke-width="3.6" stroke-linejoin="round"/>' +
            '<ellipse cx="177" cy="34" rx="5" ry="2.8" fill="#E3A5BD" opacity="0.45"/>' +
          "</g>" +
        "</g>" +

        /* Surprised Exclamation Marks (!) & Sparkles */
        '<g class="hearty-layer hearty-fx--surprised">' +
          '<g class="hearty-exclaim-left">' +
            '<path d="M 15 24 C 14 20, 21 17, 24 21 L 31 44 C 31.5 46.5, 27 48, 25.5 45.5 Z" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.2" stroke-linejoin="round"/>' +
            '<circle cx="31" cy="55" r="4.5" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.1"/>' +
          "</g>" +
          '<g class="hearty-exclaim-right">' +
            '<path d="M 181 24 C 182 20, 175 17, 172 21 L 165 44 C 164.5 46.5, 169 48, 170.5 45.5 Z" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.2" stroke-linejoin="round"/>' +
            '<circle cx="165" cy="55" r="4.5" fill="url(#' + p + '-mini)" stroke="#3B0A20" stroke-width="3.1"/>' +
          "</g>" +
          '<path d="M 64 16 L 66 11 L 68 16 L 73 18 L 68 20 L 66 25 L 64 20 L 59 18 Z" fill="#FF79AA"/>' +
          '<path d="M 142 20 L 144 15 L 146 20 L 151 22 L 146 24 L 144 29 L 142 24 L 137 22 Z" fill="#FF79AA"/>' +
          '<circle cx="15" cy="48" r="2.8" fill="#FF85B3"/>' +
          '<circle cx="183" cy="50" r="2.8" fill="#FF85B3"/>' +
        "</g>" +

        /* ==============================================================
           LAYER 4: Separate Right-Side Mask Knot & Fluttering Ribbon Tails
           ============================================================== */
        '<g class="hearty-ribbon">' +
          /* Upper Flowing Ribbon Tail */
          '<g class="hearty-ribbon-tail--top">' +
            '<path d="M 173 102 C 180 80, 198 63, 224 62 C 218 82, 206 98, 180 107 Z" fill="url(#' + p + '-ribbon)" stroke="#3B0A20" stroke-width="4.6" stroke-linejoin="round"/>' +
            '<path d="M 181 101 C 193 90, 204 79, 214 70" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
            '<path d="M 182 91 C 192 78, 203 70, 215 67" stroke="#E04E85" stroke-width="2" stroke-linecap="round" opacity="0.45"/>' +
          "</g>" +
          /* Lower Flowing Ribbon Tail */
          '<g class="hearty-ribbon-tail--bottom">' +
            '<path d="M 175 111 C 194 110, 216 122, 225 147 C 202 146, 182 134, 174 115 Z" fill="url(#' + p + '-ribbon)" stroke="#3B0A20" stroke-width="4.6" stroke-linejoin="round"/>' +
            '<path d="M 181 114 C 194 121, 206 130, 214 138" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
            '<path d="M 183 123 C 193 132, 203 138, 216 141" stroke="#E04E85" stroke-width="1.8" stroke-linecap="round" opacity="0.36"/>' +
          "</g>" +
          /* Center Knot */
          '<path d="M 167 96 C 175 94, 182 99, 182 108 C 182 116, 175 121, 167 119 C 164 112, 164 103, 167 96 Z" fill="url(#' + p + '-mask)" stroke="#3B0A20" stroke-width="4.6" stroke-linejoin="round"/>' +
          '<path d="M 171 101 C 175 103, 175 112, 171 114" stroke="#E04E85" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>' +
        "</g>" +

        /* ==============================================================
           LAYER 5: Smooth Glossy Rose-Pink Heart Body
           ============================================================== */
        '<g class="hearty-body">' +
          '<path d="M 96 80 C 84 56, 48 52, 30 74 C 14 94, 18 132, 46 160 C 66 180, 86 192, 96 198 C 106 192, 126 180, 146 160 C 174 132, 178 94, 162 74 C 144 52, 108 56, 96 80 Z" fill="url(#' + p + '-body)"/>' +
          '<path d="M 96 80 C 84 56, 48 52, 30 74 C 14 94, 18 132, 46 160 C 66 180, 86 192, 96 198 C 106 192, 126 180, 146 160 C 174 132, 178 94, 162 74 C 144 52, 108 56, 96 80 Z" fill="url(#' + p + '-sheen)"/>' +

          /* Angry Mood Forehead Maroon Shading (Clipped inside Body) */
          '<g class="hearty-layer hearty-angry-forehead" clip-path="url(#' + p + '-body-clip)">' +
            '<path d="M 10 48 H 184 V 102 Q 96 114 10 102 Z" fill="url(#' + p + '-angry-shade)"/>' +
          "</g>" +

          /* Glossy Upper White Lobe Highlights */
          '<path d="M 42 75 C 51 63, 68 60, 81 67 C 71 67, 56 71, 48 82 Z" fill="#FFFFFF" opacity="0.72"/>' +
          '<ellipse cx="38" cy="83" rx="3.4" ry="2.2" transform="rotate(-40 38 83)" fill="#FFFFFF" opacity="0.72"/>' +
          '<path d="M 114 67 C 127 61, 143 66, 151 77 C 141 72, 127 69, 114 71 Z" fill="#FFE2EE" opacity="0.44"/>' +

          /* Soft Dark Comic Outline (#3B0A20) */
          '<path d="M 96 80 C 84 56, 48 52, 30 74 C 14 94, 18 132, 46 160 C 66 180, 86 192, 96 198 C 106 192, 126 180, 146 160 C 174 132, 178 94, 162 74 C 144 52, 108 56, 96 80 Z" stroke="#3B0A20" stroke-width="5.4" stroke-linejoin="round"/>' +
        "</g>" +

        /* ==============================================================
           LAYER 6: Deep Magenta Eye Mask Band (#B81D58 -> #780D37)
           ============================================================== */
        '<g class="hearty-mask">' +
          '<path d="M 22 86 C 46 80, 72 82, 96 95 C 120 82, 146 80, 170 96 C 173 103, 173 111, 170 118 C 148 138, 118 139, 96 125 C 74 139, 44 138, 22 117 C 19 108, 19 95, 22 86 Z" fill="url(#' + p + '-mask)" stroke="#3B0A20" stroke-width="4.8" stroke-linejoin="round"/>' +
          /* Satin Mask Top Rim Gloss */
          '<path d="M 32 89 C 52 84, 72 86, 93 97" stroke="#E04E85" stroke-width="2.4" stroke-linecap="round" opacity="0.48"/>' +
          '<path d="M 101 97 C 121 86, 141 85, 160 95" stroke="#E04E85" stroke-width="2.4" stroke-linecap="round" opacity="0.42"/>' +
          /* Fabric Fold Creases on Left & Right Sides of Mask */
          '<path d="M 23 99 Q 31 101 36 104" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M 23 109 Q 30 111 35 113" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M 168 102 Q 160 104 155 107" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M 168 111 Q 160 113 155 115" stroke="#4D0A26" stroke-width="2.6" stroke-linecap="round"/>' +
        "</g>" +

        /* ==============================================================
           LAYER 7: Eyes (Tracking Pupils, Blinking Eyelids, Wink & Happy Arches)
           ============================================================== */
        '<g class="hearty-eyes">' +
          /* --- OPEN LEFT EYE --- */
          '<g class="hearty-layer hearty-eye-open--left">' +
            /* Cute Outer Lashes */
            '<path d="M 46 101 L 39 95 M 44 107 L 37 104" stroke="#3B0A20" stroke-width="3.2" stroke-linecap="round"/>' +
            /* Glossy White Sclera */
            '<ellipse cx="62" cy="111" rx="16.5" ry="17.5" fill="#FFFFFF" stroke="#3B0A20" stroke-width="3.8"/>' +
            '<g clip-path="url(#' + p + '-eye-l)">' +
              /* Eye-Tracking Pupil Group */
              '<g class="hearty-pupil hearty-pupil--left">' +
                '<g class="hearty-pupil-normal">' +
                  '<circle cx="64" cy="111" r="11.6" fill="#230715"/>' +
                  '<path d="M 57 117 Q 64 123 71 117" stroke="#7A2246" stroke-width="2.8" stroke-linecap="round" opacity="0.82"/>' +
                  '<circle cx="58.5" cy="105.5" r="4.4" fill="#FFFFFF"/>' +
                  '<circle cx="69" cy="116.5" r="1.8" fill="#FFFFFF"/>' +
                "</g>" +
                '<g class="hearty-pupil-surprised">' +
                  '<circle cx="62" cy="111" r="5.6" fill="#230715"/>' +
                  '<circle cx="59.8" cy="108.8" r="2.1" fill="#FFFFFF"/>' +
                "</g>" +
              "</g>" +
              /* Angry Slanted Upper Eyelid (Clipped cleanly inside eye!) */
              '<path class="hearty-layer hearty-angry-eyelids" d="M 42 90 L 82 104 L 82 88 L 42 88 Z" fill="#9E164B" stroke="#3B0A20" stroke-width="3.6" stroke-linejoin="round"/>' +
              /* Natural Blinking Eyelid Shutter */
              '<rect class="hearty-eyelid hearty-eyelid--left" x="43" y="92" width="38" height="38" fill="#8C1343" stroke="#3B0A20" stroke-width="3.5"/>' +
            "</g>" +
            /* Crisp Outer Eye Outline on top of clipped lids */
            '<ellipse cx="62" cy="111" rx="16.5" ry="17.5" stroke="#3B0A20" stroke-width="3.8"/>' +
          "</g>" +

          /* --- OPEN RIGHT EYE --- */
          '<g class="hearty-layer hearty-eye-open--right">' +
            /* Cute Outer Lashes */
            '<path d="M 146 101 L 153 95 M 148 107 L 155 104" stroke="#3B0A20" stroke-width="3.2" stroke-linecap="round"/>' +
            /* Glossy White Sclera */
            '<ellipse cx="130" cy="111" rx="16.5" ry="17.5" fill="#FFFFFF" stroke="#3B0A20" stroke-width="3.8"/>' +
            '<g clip-path="url(#' + p + '-eye-r)">' +
              /* Eye-Tracking Pupil Group */
              '<g class="hearty-pupil hearty-pupil--right">' +
                '<g class="hearty-pupil-normal">' +
                  '<circle cx="128" cy="111" r="11.6" fill="#230715"/>' +
                  '<path d="M 121 117 Q 128 123 135 117" stroke="#7A2246" stroke-width="2.8" stroke-linecap="round" opacity="0.82"/>' +
                  '<circle cx="123" cy="105.5" r="4.4" fill="#FFFFFF"/>' +
                  '<circle cx="133.5" cy="116.5" r="1.8" fill="#FFFFFF"/>' +
                "</g>" +
                '<g class="hearty-pupil-surprised">' +
                  '<circle cx="130" cy="111" r="5.6" fill="#230715"/>' +
                  '<circle cx="127.8" cy="108.8" r="2.1" fill="#FFFFFF"/>' +
                "</g>" +
              "</g>" +
              /* Thinking Subtle Lower-Lid Squint */
              '<path class="hearty-layer hearty-squint--thinking" d="M 111 121 Q 130 116 149 121 L 149 132 L 111 132 Z" fill="#8C1343" stroke="#3B0A20" stroke-width="3"/>' +
              /* Angry Slanted Upper Eyelid */
              '<path class="hearty-layer hearty-angry-eyelids" d="M 110 104 L 150 90 L 150 88 L 110 88 Z" fill="#9E164B" stroke="#3B0A20" stroke-width="3.6" stroke-linejoin="round"/>' +
              /* Natural Blinking Eyelid Shutter */
              '<rect class="hearty-eyelid hearty-eyelid--right" x="111" y="92" width="38" height="38" fill="#8C1343" stroke="#3B0A20" stroke-width="3.5"/>' +
            "</g>" +
            '<ellipse cx="130" cy="111" rx="16.5" ry="17.5" stroke="#3B0A20" stroke-width="3.8"/>' +
          "</g>" +

          /* --- WINK RIGHT EYE (Closed Playful Arch) --- */
          '<g class="hearty-layer hearty-eye-wink--right">' +
            '<path d="M 113 113 C 121 101, 139 101, 146 113" stroke="#2B0618" stroke-width="5.2" stroke-linecap="round"/>' +
            '<path d="M 143 108 L 150 104" stroke="#2B0618" stroke-width="3.2" stroke-linecap="round"/>' +
            '<path d="M 122 121 Q 131 118 140 121" stroke="#5A0B2D" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>' +
          "</g>" +

          /* --- HAPPY EYES (Both Joyful Curved Arches ^ ^) --- */
          '<g class="hearty-layer hearty-eyes--happy">' +
            /* Left Arch + Lashes */
            '<path d="M 45 114 C 53 98, 71 98, 79 113" stroke="#2B0618" stroke-width="5.4" stroke-linecap="round"/>' +
            '<path d="M 47 109 L 40 104 M 49 104 L 44 98" stroke="#2B0618" stroke-width="3.2" stroke-linecap="round"/>' +
            /* Right Arch + Lashes */
            '<path d="M 113 113 C 121 98, 139 98, 147 114" stroke="#2B0618" stroke-width="5.4" stroke-linecap="round"/>' +
            '<path d="M 145 109 L 152 104 M 143 104 L 148 98" stroke="#2B0618" stroke-width="3.2" stroke-linecap="round"/>' +
          "</g>" +
        "</g>" +

        /* ==============================================================
           LAYER 8: Swappable Eyebrows (All 6 Moods)
           ============================================================== */
        '<g class="hearty-brows">' +
          /* 1. Idle Brows */
          '<g class="hearty-layer hearty-brows--idle">' +
            '<path d="M 54 78 Q 62 74 71 78" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
            '<path d="M 121 78 Q 130 74 138 78" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
          "</g>" +
          /* 2. Wink Brows */
          '<g class="hearty-layer hearty-brows--wink">' +
            '<path d="M 54 78 Q 63 74 71 78" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
            '<path d="M 121 82 Q 130 76 138 80" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
          "</g>" +
          /* 3. Happy Brows */
          '<g class="hearty-layer hearty-brows--happy">' +
            '<path d="M 52 76 Q 62 70 72 75" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
            '<path d="M 120 75 Q 130 70 140 76" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
          "</g>" +
          /* 4. Thinking Brows (Left quizzical raised arch, Right thoughtful tilt) */
          '<g class="hearty-layer hearty-brows--thinking">' +
            '<path d="M 51 77 C 56 71, 66 69, 73 74" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
            '<path d="M 121 75 Q 131 73 140 79" stroke="#3B0A20" stroke-width="4.2" stroke-linecap="round"/>' +
          "</g>" +
          /* 5. Angry Fierce V-Brows */
          '<g class="hearty-layer hearty-brows--angry">' +
            '<path d="M 46 89 L 83 102" stroke="#2B0618" stroke-width="6.2" stroke-linecap="round"/>' +
            '<path d="M 146 89 L 109 102" stroke="#2B0618" stroke-width="6.2" stroke-linecap="round"/>' +
          "</g>" +
          /* 6. Surprised High Arched Brows */
          '<g class="hearty-layer hearty-brows--surprised">' +
            '<path d="M 52 75 Q 62 67 72 74" stroke="#3B0A20" stroke-width="4.4" stroke-linecap="round"/>' +
            '<path d="M 120 74 Q 130 67 140 75" stroke="#3B0A20" stroke-width="4.4" stroke-linecap="round"/>' +
          "</g>" +
        "</g>" +

        /* ==============================================================
           LAYER 9: Diagonal Cheek Blush Lines (////)
           ============================================================== */
        '<g class="hearty-blush" stroke="#FFC4DC" stroke-width="2.4" stroke-linecap="round" opacity="0.88">' +
          '<path d="M 42 146 L 46 140 M 47 147 L 51 141 M 52 147 L 56 141 M 57 146 L 61 140"/>' +
          '<path d="M 131 146 L 135 140 M 136 147 L 140 141 M 141 147 L 145 141 M 146 146 L 150 140"/>' +
        "</g>" +

        /* ==============================================================
           LAYER 10: Swappable Mouths (All 6 Moods)
           ============================================================== */
        '<g class="hearty-mouths">' +
          /* 1. Idle Open Cute Smile */
          '<g class="hearty-layer hearty-mouth--idle">' +
            '<path d="M 84 146 Q 96 151 108 146 C 107 162, 85 162, 84 146 Z" fill="#4A0C24"/>' +
            '<g clip-path="url(#' + p + '-mouth-idle)">' +
              '<ellipse cx="96" cy="159" rx="9" ry="5.6" fill="#FF89AC"/>' +
            "</g>" +
            '<path d="M 84 146 Q 96 151 108 146 C 107 162, 85 162, 84 146 Z" stroke="#3B0A20" stroke-width="3.2" stroke-linejoin="round"/>' +
          "</g>" +

          /* 2. Wink Sweet Confident Smile */
          '<g class="hearty-layer hearty-mouth--wink">' +
            '<path d="M 85 148 Q 96 156 107 147" stroke="#3B0A20" stroke-width="3.8" stroke-linecap="round"/>' +
            '<path d="M 105 145 Q 108 147 109 150" stroke="#3B0A20" stroke-width="2.6" stroke-linecap="round"/>' +
          "</g>" +

          /* 3. Happy Joyful Wide Laughing Smile */
          '<g class="hearty-layer hearty-mouth--happy">' +
            '<path d="M 79 144 Q 96 151 113 144 C 111 166, 81 166, 79 144 Z" fill="#4A0C24"/>' +
            '<g clip-path="url(#' + p + '-mouth-happy)">' +
              '<ellipse cx="96" cy="162" rx="12" ry="7.4" fill="#FF89AC"/>' +
            "</g>" +
            '<path d="M 79 144 Q 96 151 113 144 C 111 166, 81 166, 79 144 Z" stroke="#3B0A20" stroke-width="3.4" stroke-linejoin="round"/>' +
          "</g>" +

          /* 4. Thinking Pondering Mouth */
          '<g class="hearty-layer hearty-mouth--thinking">' +
            '<path d="M 87 148 Q 96 143 105 148" stroke="#3B0A20" stroke-width="3.8" stroke-linecap="round"/>' +
          "</g>" +

          /* 5. Angry Tense Open Grimace / Shout (White Upper Teeth + Tongue) */
          '<g class="hearty-layer hearty-mouth--angry">' +
            '<path d="M 80 162 C 82 143, 110 143, 112 162 Q 96 157 80 162 Z" fill="#4A0C24"/>' +
            '<g clip-path="url(#' + p + '-mouth-angry)">' +
              '<path d="M 81 146 Q 96 142 111 146 L 111 151 Q 96 148 81 151 Z" fill="#FFFFFF"/>' +
              '<ellipse cx="96" cy="161" rx="10" ry="5.5" fill="#FF89AC"/>' +
            "</g>" +
            '<path d="M 80 162 C 82 143, 110 143, 112 162 Q 96 157 80 162 Z" stroke="#3B0A20" stroke-width="3.4" stroke-linejoin="round"/>' +
          "</g>" +

          /* 6. Surprised Circular / Oval O Mouth */
          '<g class="hearty-layer hearty-mouth--surprised">' +
            '<ellipse cx="96" cy="154" rx="8.8" ry="12.2" fill="#4A0C24"/>' +
            '<g clip-path="url(#' + p + '-mouth-surprised)">' +
              '<ellipse cx="96" cy="163" rx="6.8" ry="5.2" fill="#FF89AC"/>' +
            "</g>" +
            '<ellipse cx="96" cy="154" rx="8.8" ry="12.2" stroke="#3B0A20" stroke-width="3.4"/>' +
          "</g>" +
        "</g>" +

        /* ==============================================================
           LAYER 11: Thinking Hand Resting on Chin (Only in thinking mood)
           ============================================================== */
        '<g class="hearty-layer hearty-fx--thinking">' +
          '<g class="hearty-thinking-hand">' +
            '<path d="M 84 162 C 84 155, 92 155, 94 161 L 96 167 L 112 165 C 118 164, 120 172, 114 174 L 103 177 C 107 180, 105 186, 100 187 C 102 191, 97 195, 91 195 L 82 194 C 76 193, 74 186, 76 179 L 81 167 Z" fill="url(#' + p + '-hand)" stroke="#3B0A20" stroke-width="3.6" stroke-linejoin="round"/>' +
            '<path d="M 94 178 C 97 177, 101 177, 103 177 M 92 185 C 95 185, 98 186, 100 187" stroke="#3B0A20" stroke-width="2.6" stroke-linecap="round"/>' +
          "</g>" +
        "</g>" +
      "</svg>"
    );
  }

  /* Small crisp pink SVG heart for Click / Happy Burst Particles */
  const BURST_HEART_SVG =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M12 20.5C12 20.5 3.5 14.8 3.5 8.8C3.5 5.4 6.1 3.2 8.9 3.2C10.5 3.2 11.6 4.1 12 5.2C12.4 4.1 13.5 3.2 15.1 3.2C17.9 3.2 20.5 5.4 20.5 8.8C20.5 14.8 12 20.5 12 20.5Z" fill="#FF79AA" stroke="#3B0A20" stroke-width="2" stroke-linejoin="round"/>' +
      '<ellipse cx="8.5" cy="7.5" rx="2" ry="1.1" transform="rotate(-30 8.5 7.5)" fill="#FFFFFF" opacity="0.8"/>' +
    "</svg>";

  /* ========================================================================
     Local Firebase-Aware Smart Assistant (Fallback when Webhook URL is unavailable)
     ======================================================================== */
  function buildLocalAssistantReply(userMessage, context) {
    const rawMsg = String(userMessage || "").trim();
    const msg = rawMsg.toLowerCase();
    const demos = Array.isArray(context.demos) ? context.demos : [];

    function priceTextFor(vipFlag) {
      try {
        if (global.HeartLinkStudioConfig && typeof global.HeartLinkStudioConfig.getPricing === "function") {
          const p = global.HeartLinkStudioConfig.getPricing({ vip: Boolean(vipFlag) });
          if (p && p.currentPrice) {
            return p.currentPrice + " جنيه" + (p.originalPrice > p.currentPrice ? " (بدل " + p.originalPrice + ")" : "");
          }
        }
      } catch (e) {}
      return vipFlag ? "350 جنيه (بدل 499)" : "200 جنيه (بدل 349)";
    }

    function pickDemos(regex, limit) {
      const found = demos.filter(function (d) {
        return regex.test(String(d.title || "") + " " + String(d.description || ""));
      });
      return (found.length ? found : demos).slice(0, limit || 2);
    }

    if (/(انت|إنت|انتي|إنتي)\s*(مين|ايه|إيه)|اسمك|مين انت|بتعمل اي|بتعمل ايه/.test(msg)) {
      return {
        text: "أنا هيرتي، مساعد HeartLink الذكي. شغلتي أساعدك تختار هدية رقمية تفاعلية تناسب المناسبة والشخص — موقع ذكريات، رسالة تفاعلية، أو QR — وأعرفك الأسعار وطريقة الطلب خطوة بخطوة. قولي المناسبة إيه وأنا أرشحلك.",
        actions: [
          { label: "رشحلي قالب لعيد ميلاد", type: "prompt", payload: "رشحلي قالب لعيد ميلاد" },
          { label: "الأسعار والباقات", type: "prompt", payload: "الأسعار والباقات" }
        ]
      };
    }

    if (/^(صباح|مساء|السلام|سلام|اهلا|أهلا|اهلين|أهلين|مرحب|هاي|هلو|ازيك|إزيك|ازيكم|عامل|عاملة|اخبارك|أخبارك|ايه الاخبار|إيه الأخبار|hi|hey|hello)/i.test(rawMsg) || /^(اي|ايه|إيه|ايوه|\?+|!+)$/.test(rawMsg) || rawMsg.length <= 2) {
      const greet = /^صباح/.test(rawMsg) ? "صباح النور والفل!" :
        /^مساء/.test(rawMsg) ? "مساء الورد!" :
        /^(السلام|سلام)/.test(rawMsg) ? "وعليكم السلام ورحمة الله!" :
        /عامل|ازيك|إزيك|اخبارك|أخبارك|الاخبار|الأخبار/.test(rawMsg) ? "الحمد لله تمام جداً، وإنت عامل إيه؟" :
        "أهلاً بيك!";
      return {
        text: greet + " أنا هيرتي من HeartLink. حابب تعمل هدية لمين وفي أي مناسبة؟ (عيد ميلاد، حب، خطوبة، صلح، كريسماس...) وأنا أرشحلك القالب المناسب والسعر فوراً.",
        actions: [
          { label: "رشحلي قالب لعيد ميلاد", type: "prompt", payload: "رشحلي قالب لعيد ميلاد" },
          { label: "الأسعار والباقات", type: "prompt", payload: "الأسعار والباقات" },
          { label: "شوف كل القوالب", type: "scroll", payload: "demo" }
        ]
      };
    }

    if (/صلح|زعلان|زعلانة|متخانق|اعتذار|آسف|اسف|سامحني/.test(msg)) {
      return {
        text: "هدية الصلح بتفرق جداً لما تكون شخصية. أنصحك بقالب رسالة تفاعلية فيه صوركم وكلامك بصوتك أو بخطك، يتفتح خطوة بخطوة لحد رسالة الاعتذار في الآخر. دي ترشيحاتي:",
        cards: pickDemos(/رسالة|حب|ملاك|قلب|حكاي/i, 2),
        actions: [
          { label: "اطلب القالب ده", type: "scroll", payload: "new-order" },
          { label: "شوف قوالب تانية", type: "scroll", payload: "demo" }
        ]
      };
    }

    if (/ميلاد|birthday|عيد ميلاد/.test(msg)) {
      return {
        text: "لعيد الميلاد أنصحك بقالب فيه عداد لعمره/عمرها وألبوم صور وأغنية مفضلة ورسالة في الآخر — بيعيش معاه/معاها كذكرى دايمة. دي أنسب الترشيحات:",
        cards: pickDemos(/ميلاد|عيد|birthday|صور|ذكري/i, 2),
        actions: [
          { label: "ابدأ تصميمه بنفسك", type: "self-design", payload: "" },
          { label: "الأسعار والباقات", type: "prompt", payload: "الأسعار والباقات" }
        ]
      };
    }

    if (/شكر|تسلم|حبيبي|ممتاز|جامد|تحفة|جميل/.test(msg)) {
      return {
        text: "العفو! تحت أمرك في أي وقت. لو حابب نبدأ طلب هديتك أو تعاين القوالب الحية تقدر تضغط تحت:",
        actions: [
          { label: "اطلب الآن", type: "scroll", payload: "new-order" },
          { label: "شوف القوالب", type: "scroll", payload: "demo" }
        ]
      };
    }

    if (/واتس|تواصل|رقم|دعم|اكلم|كلم|بشري|حد/.test(msg)) {
      return {
        text: "فريق HeartLink معاك 24/7 على واتساب. اضغط الزر تحت وهنفتحلك الشات مباشرة:",
        actions: [
          { label: "فتح واتساب HeartLink", type: "whatsapp", payload: "أهلاً HeartLink ❤️ جاي من عند هيرتي ومحتاج مساعدة في اختيار هدية." },
          { label: "صفحة تواصل معنا", type: "scroll", payload: "contact" }
        ]
      };
    }

    if (/بره|خارج|سعود|امارات|إمارات|كويت|قطر|عمان|بحرين|اوروبا|أمريكا|دولار|ريال|تحويل|دولي/.test(msg)) {
      return {
        text: "طبعاً! بنستقبل طلبات من مصر وكل دول العالم (السعودية، الإمارات، الخليج، وأوروبا). الهدية بتوصلك فوراً كرابط دائم أو تطبيق موبايل أو QR، والدفع متاح بوسائل دولية ومحلية متعددة عبر واتساب.",
        actions: [
          { label: "تواصل واتساب للدفع الدولي", type: "whatsapp", payload: "أهلاً HeartLink ❤️ حابب أطلب هدية من خارج مصر وأعرف طرق الدفع." },
          { label: "ابدأ طلبك الآن", type: "scroll", payload: "new-order" }
        ]
      };
    }

    if (/مدة|وقت|امتى|يخلص|يجهز|تستغرق|استلام|تسليم/.test(msg)) {
      return {
        text: "التجهيز سريع جداً: بمجرد إرسال بياناتك وصورك على واتساب بيتم تجهيز هديتك وإرسال المعاينة في نفس اليوم (وخلال دقائق حسب الضغط)، وتقدر تطلب تعديل قبل التأكيد النهائي.",
        actions: [
          { label: "ابدأ طلبك الآن", type: "scroll", payload: "new-order" },
          { label: "شوف خطوات الطلب", type: "scroll", payload: "steps" }
        ]
      };
    }

    if (/سعر|أسعار|اسعار|بكام|تكلف|باقات|باقه|باقة|كوبون|خصم|فلوس|دفع/.test(msg)) {
      return {
        text: "عندنا فئتين بخصم حالي 30%:\n• القوالب التفاعلية: " + priceTextFor(false) + "\n• باقات VIP المتكاملة: " + priceTextFor(true) + "\nشاملة رابط دائم وتعديل قبل التسليم وحماية بكلمة سر، وتقدر تستخدم كود خصم إضافي في صفحة الطلب.",
        actions: [
          { label: "تصفح القوالب والأسعار", type: "scroll", payload: "demo" },
          { label: "اطلب الآن", type: "scroll", payload: "new-order" }
        ]
      };
    }

    if (/اطلب|طلب|ازاي|إزاي|كيف|خطوات/.test(msg)) {
      return {
        text: "الطلب سهل وسريع في أقل من دقيقة! تختار القالب المناسب، وتدخل الأسماء والرسائل وكود الخصم في صفحة «اطلب الآن»، وبعدها بتبعت الطلب والصور مباشرة على واتساب.",
        actions: [
          { label: "اطلب الآن", type: "scroll", payload: "new-order" },
          { label: "خطوات الطلب", type: "scroll", payload: "steps" },
          { label: "استفسار واتساب", type: "whatsapp", payload: "أهلاً HeartLink ❤️ حابب أستفسر عن طلب هدية." }
        ]
      };
    }

    if (/كريسماس|شجرة|راس السنه|رأس السنة|christmas|2027|جديد/.test(msg)) {
      const xmasDemos = demos.filter(function (d) {
        return /كريسماس|شجرة|christmas|نيو يير|new year/i.test((d.title || "") + " " + (d.description || ""));
      }).slice(0, 2);
      return {
        text: "أحدث إصدار عندنا هو قالب كريسماس تري (Christmas Tree 2027) بتزيين الشجرة بالسحب والإفلات وإضاءة ورسالة صوتية وبولارويد! شوف الترشيحات دي:",
        cards: xmasDemos.length ? xmasDemos : demos.slice(0, 2),
        actions: [{ label: "استكشف كل القوالب", type: "scroll", payload: "demo" }]
      };
    }

    if (/ميلاد|عيد|رمضان|فرح|خطوب|أم|ام |زواج|تخرج|مناسب/.test(msg)) {
      const occasionDemos = demos.filter(function (d) {
        return /عيد|ميلاد|رمضان|فرح|خطوب|أم|زواج|دعوة|كريسماس/i.test(d.title + " " + d.description);
      }).slice(0, 2);

      return {
        text: "عندنا قوالب مميزة جداً لكل المناسبات (عيد ميلاد، خطوبة، فرح، عيد الأم، كريسماس، وأعياد). شوف أجمل ترشيحاتي ليك:",
        cards: occasionDemos.length ? occasionDemos : demos.slice(0, 2),
        actions: [{ label: "عرض كل قوالب المناسبات", type: "filter", payload: "occasions" }]
      };
    }

    if (/حب|رومانس|حبيب|خطيبت|مرات|رسالة|حكايت|قالب|رشح|vip/.test(msg)) {
      const romanticDemos = demos.filter(function (d) {
        return d.vip || /حب|رومانس|Love|Valentine|حكايت|ملاك/i.test(d.title + " " + d.description);
      }).slice(0, 2);

      return {
        text: "أحلى اختيار! دي أكتر قوالب رومانسية مميزة في HeartLink — تقدر تعاينها لايف أو تطلبها فوراً:",
        cards: romanticDemos.length ? romanticDemos : demos.slice(0, 2),
        actions: [{ label: "استكشف كل القوالب", type: "scroll", payload: "demo" }]
      };
    }

    if (/تخرج|نجاح|شهادة|تقدير|graduation/.test(msg)) {
      return {
        text: "ألف مبروك مقدماً! لهدية التخرج والنجاح أنصحك بقالب ذكريات يجمع صور الفرحة ورسالة فخر وتشجيع ووقت الاحتفال باليوم:",
        cards: pickDemos(/نجاح|تخرج|ذكري|رسالة/i, 2),
        actions: [
          { label: "شوف القوالب كلها", type: "scroll", payload: "demo" },
          { label: "ابدأ التصميم بنفسك", type: "self-design", payload: "" }
        ]
      };
    }

    if (/ام|أم|ماما|والدت|بابا|اب|أب|والد|اخ|أخ|اخت|أخت|صديق|صاحب|صاحبت|رفيق/.test(msg)) {
      return {
        text: "دي من أحلى الهدايا المعنوية! تقدر تعمل صفحة خاصة بصوركم وذكرياتكم وأغنية قريبة من قلبه/قلبها ورسالة مكتوبة مخصوص — دي أنسب اختيارات:",
        cards: pickDemos(/ام|أم|ماما|رسالة|حكايت|ذكري/i, 2),
        actions: [
          { label: "ابدأ التصميم بنفسك", type: "self-design", payload: "" },
          { label: "الأسعار والباقات", type: "prompt", payload: "الأسعار والباقات" }
        ]
      };
    }

    if (/نموذج|نماذج|قوالب|وريني|شغل|امثلة|أمثلة|مثال|تعملوا/.test(msg)) {
      return {
        text: "تقدر تعاين الـ 24 قالب التفاعلي لايف دلوقتي، كل واحد له فكرة تفاعلية مختلفة (شجرة كريسماس، ظرف سري، ألعاب ذكريات، ألبومات). دي نماذج مختارة:",
        cards: demos.slice(0, 2),
        actions: [
          { label: "معرض الـ 24 قالب", type: "scroll", payload: "demo" },
          { label: "صمّم هديتك بنفسك", type: "self-design", payload: "" }
        ]
      };
    }

    if (/تعديل|لوحة|تحكم|بنفسي|اصمم|استوديو/.test(msg)) {
      return {
        text: "تقدر تختار أي قالب جاهز وفريق HeartLink يجهزهولك بالكامل بالتفاصيل والصور والأغنية، ولو عايز تصميم فكرة مخصصة من الصفر نقدر ننفذها ليك على واتساب!",
        actions: [
          { label: "شوف القوالب الجاهزة", type: "scroll", payload: "demo" },
          { label: "ناقش فكرتك على واتساب", type: "whatsapp", payload: "أهلاً HeartLink ❤️ عندي فكرة تصميم خاصة حابب أنفذها." }
        ]
      };
    }

    if (/اراء|آراء|تقييم|عملاء|مضمون|ثق/.test(msg)) {
      return {
        text: "تم تنفيذ أكثر من +300 تصميم بنسبة رضا 100%. تقدر تشوف آراء عملائنا الحقيقية وتكبر الصور بنفسك:",
        actions: [{ label: "شوف آراء العملاء", type: "scroll", payload: "reviews" }]
      };
    }

    if (/خصوص|باسورد|كلمة سر|رابط|تطبيق|qr|موبايل|أمان|امان/.test(msg)) {
      return {
        text: "كل هدية تقدر تحميها بكلمة سر خاصة بيكم، وبتستلمها كرابط دائم أو تطبيق موبايل أو بطاقة QR جاهزة للطباعة والمشاركة، وتشتغل بسلاسة على آيفون وأندرويد والكمبيوتر.",
        actions: [
          { label: "ليه تختار HeartLink؟", type: "scroll", payload: "details" },
          { label: "اطلب الآن", type: "scroll", payload: "new-order" }
        ]
      };
    }

    return {
      text: "أهلاً بيك في HeartLink! أنا هيرتي مساعدك الذكي. تقدر تسألني عن الأسعار والباقات، مدة التنفيذ، أو تقولي المناسبة (حب، عيد ميلاد، خطوبة، كريسماس) وأرشحلك أنسب قالب فوراً:",
      actions: [
        { label: "الأسعار والباقات", type: "prompt", payload: "الأسعار والباقات" },
        { label: "رشّحلي قالب رومانسي", type: "prompt", payload: "رشحلي قالب رومانسي" },
        { label: "شوف كل القوالب", type: "scroll", payload: "demo" }
      ]
    };
  }

  /* ========================================================================
     Live Firebase Templates Summary (Passed dynamically to n8n AI Agent)
     ======================================================================== */
  function buildTemplatesContext(demos) {
    if (!Array.isArray(demos) || !demos.length) return "";
    return demos
      .slice(0, 14)
      .map(function (d, idx) {
        const title = String(d.title || "قالب").trim();
        const desc = String(d.description || "").replace(/\s+/g, " ").trim().slice(0, 90);
        const tag = d.vip ? " [VIP]" : "";
        return (idx + 1) + ". " + title + tag + (desc ? " — " + desc : "");
      })
      .join("\n");
  }

  /* ========================================================================
     Webhook Fetcher (POST JSON { message, sessionId, templatesContext } to n8n)
     Zero fake/hardcoded replies when connected to live n8n AI Agent!
     ======================================================================== */
  async function requestHeartyReply(message, context) {
    const endpoint = String(HEARTY_CONFIG.webhookUrl || "").trim();
    const sessionId = getHeartySessionId();
    const demos = Array.isArray(context && context.demos) ? context.demos : [];
    const templatesContext = buildTemplatesContext(demos);

    if (endpoint) {
      const payload = JSON.stringify({
        message: message,
        sessionId: sessionId,
        templatesContext: templatesContext
      });

      const maxAttempts = 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const controller = new AbortController();
        const timeoutId = global.setTimeout(function () {
          controller.abort();
        }, 6500);

        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: payload
          });
          global.clearTimeout(timeoutId);

          if (res.ok) {
            const raw = await res.json();
            const data = Array.isArray(raw) ? raw[0] : raw;
            const replyText =
              data && typeof data.reply === "string" ? data.reply.trim() :
              data && typeof data.output === "string" ? data.output.trim() :
              data && typeof data.message === "string" ? data.message.trim() :
              data && typeof data.text === "string" ? data.text.trim() :
              "";

            if (replyText) {
              const actions = Array.isArray(data.actions) ? data.actions.slice() : [];
              const hasWhatsappAction = actions.some(function (a) { return a && a.type === "whatsapp"; });
              if (!hasWhatsappAction && /wa\.me\/201125674359|واتساب/i.test(replyText)) {
                actions.push({
                  label: "تواصل واتساب الآن",
                  type: "whatsapp",
                  payload: "أهلاً HeartLink ❤️ جاي من عند هيرتي بخصوص: " + message
                });
              }
              const hasDemoAction = actions.some(function (a) { return a && a.type === "scroll" && a.payload === "demo"; });
              if (!hasDemoAction && /قوالب|القوالب|heartlinkeg\.com/i.test(replyText)) {
                actions.push({
                  label: "معاينة القوالب",
                  type: "scroll",
                  payload: "demo"
                });
              }

              return {
                text: replyText,
                cards: Array.isArray(data.cards) ? data.cards : [],
                actions: actions
              };
            }
          } else {
            console.warn("[Hearty] n8n HTTP " + res.status + " — falling back to local smart assistant");
          }
        } catch (err) {
          global.clearTimeout(timeoutId);
          console.warn("[Hearty] n8n fetch failed — falling back to local smart assistant:", err);
        }
      }
    }

    return buildLocalAssistantReply(message, context);
  }

  /* ========================================================================
     Main Hearty Runtime Controller
     ======================================================================== */
  function initHearty() {
    /* Render smooth layered Hearty SVG in brand header/drawer & modal slots */
    const brandSlots = document.querySelectorAll("[data-hearty-brand-slot]");
    Array.prototype.forEach.call(brandSlots, function (slot, idx) {
      const slotKey = slot.getAttribute("data-hearty-brand-slot") || String(idx);
      slot.innerHTML = createHeartySvg("hBrand_" + slotKey, "hearty-svg--brand", "idle");
    });

    const modalIconSlot = document.getElementById("coming-soon-hearty-slot");
    if (modalIconSlot) {
      modalIconSlot.innerHTML = createHeartySvg("hModal", "hearty-svg--modal", "happy");
    }

    if (document.getElementById("hearty-anchor")) return;

    /* 1. Build Draggable Mascot DOM */
    const anchor = document.createElement("div");
    anchor.id = "hearty-anchor";
    anchor.className = "hearty-anchor is-mood-idle";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "hearty-trigger";
    btn.className = "hearty-btn";
    btn.setAttribute("aria-label", "هيرتي - المساعد الذكي لمنصة HeartLink (اضغط للتحدث أو اسحب لتغيير مكانه)");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");

    const aura = document.createElement("span");
    aura.className = "hearty-aura";
    aura.setAttribute("aria-hidden", "true");

    const tiltWrap = document.createElement("span");
    tiltWrap.className = "hearty-tilt-wrap";

    const visualWrap = document.createElement("span");
    visualWrap.className = "hearty-visual-wrap";
    visualWrap.innerHTML = createHeartySvg("hFloat", "", "idle");

    const burstLayer = document.createElement("span");
    burstLayer.className = "hearty-burst-layer";
    burstLayer.setAttribute("aria-hidden", "true");

    const dot = document.createElement("span");
    dot.className = "hearty-status-dot";
    dot.setAttribute("aria-hidden", "true");

    tiltWrap.appendChild(visualWrap);
    btn.append(aura, tiltWrap, burstLayer, dot);
    anchor.appendChild(btn);

    const floatSvg = visualWrap.querySelector(".hearty-svg");

    /* 2. Build Smart Welcome Speech Bubble */
    const welcomeBubble = document.createElement("div");
    welcomeBubble.id = "hearty-welcome-bubble";
    welcomeBubble.className = "hearty-welcome-bubble";
    welcomeBubble.setAttribute("role", "status");
    welcomeBubble.setAttribute("dir", "auto");
    welcomeBubble.textContent = "Welcome To HeartLink";

    /* 3. Build Smart-Positioned Dark Chat Popover */
    const popover = document.createElement("section");
    popover.id = "hearty-popover";
    popover.className = "hearty-popover";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "نافذة المساعد الذكي هيرتي");
    popover.setAttribute("aria-hidden", "true");

    const popHeader = document.createElement("div");
    popHeader.className = "hearty-popover-header";

    const popId = document.createElement("div");
    popId.className = "hearty-popover-id";

    const popAvatar = document.createElement("div");
    popAvatar.className = "hearty-popover-avatar";
    popAvatar.innerHTML = createHeartySvg("hAvatar", "hearty-svg--avatar", "idle");
    const avatarSvg = popAvatar.querySelector(".hearty-svg");

    const popTitleWrap = document.createElement("div");
    const popTitleRow = document.createElement("div");
    popTitleRow.className = "hearty-popover-title-row";
    const popTitle = document.createElement("strong");
    popTitle.textContent = "هيرتي";
    const aiBadge = document.createElement("span");
    aiBadge.className = "hearty-ai-tag";
    aiBadge.textContent = "HEARTY AI";
    popTitleRow.append(popTitle, aiBadge);

    const popSub = document.createElement("span");
    popSub.className = "hearty-popover-sub";
    popSub.textContent = "● متصل الآن • مساعدك الذكي في HeartLink";
    popTitleWrap.append(popTitleRow, popSub);
    popId.append(popAvatar, popTitleWrap);

    const popClose = document.createElement("button");
    popClose.type = "button";
    popClose.className = "hearty-popover-close";
    popClose.setAttribute("aria-label", "إغلاق نافذة هيرتي");
    popClose.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">' +
        '<path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/>' +
      "</svg>";
    popHeader.append(popId, popClose);

    const messagesList = document.createElement("div");
    messagesList.className = "hearty-messages";
    messagesList.setAttribute("aria-live", "polite");

    const quickChips = document.createElement("div");
    quickChips.className = "hearty-quick-chips";
    quickChips.setAttribute("role", "group");
    quickChips.setAttribute("aria-label", "ردود سريعة");
    const starterChips = [
      { label: "الأسعار والباقات", query: "الأسعار والباقات" },
      { label: "مدة التنفيذ", query: "مدة التنفيذ" },
      { label: "أطلب إزاي من بره مصر؟", query: "أطلب إزاي من بره مصر؟" }
    ];
    let quickRepliesUsed = false;
    function dismissQuickReplies() {
      if (quickRepliesUsed) return;
      quickRepliesUsed = true;
      quickChips.classList.add("is-hidden");
      if (isPopoverOpen) {
        global.requestAnimationFrame(function () {
          positionFloatingOverlay(popover, 12);
        });
      }
    }
    starterChips.forEach(function (chipData) {
      const chipBtn = document.createElement("button");
      chipBtn.type = "button";
      chipBtn.className = "hearty-chip";
      chipBtn.textContent = chipData.label;
      chipBtn.addEventListener("click", function () {
        dismissQuickReplies();
        askHearty(chipData.query);
      });
      quickChips.appendChild(chipBtn);
    });

    const inputForm = document.createElement("form");
    inputForm.className = "hearty-input-form";
    const inputEl = document.createElement("input");
    inputEl.type = "text";
    inputEl.className = "hearty-input";
    inputEl.placeholder = "اسأل هيرتي عن أي قالب أو مناسبة...";
    inputEl.setAttribute("aria-label", "اكتب رسالتك للمساعد الذكي هيرتي");
    inputEl.maxLength = 300;

    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    sendBtn.className = "hearty-send-btn";
    sendBtn.setAttribute("aria-label", "إرسال الرسالة");
    sendBtn.innerHTML =
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>' +
      "</svg>";
    inputForm.append(inputEl, sendBtn);

    popover.append(popHeader, messagesList, quickChips, inputForm);
    document.body.append(anchor, welcomeBubble, popover);

    /* ======================================================================
       State & Mood Controller (6 Moods + Auto Blink + Auto Wink + Bounce)
       ====================================================================== */
    let currentMood = "idle";
    let moodRevertTimer = null;
    let blinkScheduleTimer = null;
    let blinkCloseTimer = null;
    let winkScheduleTimer = null;
    let bounceClearTimer = null;
    let shakeClearTimer = null;
    let angryResetTimer = null;
    let welcomeHideTimer = null;
    let isPopoverOpen = false;
    let isAwaitingReply = false;
    let isDraggingNow = false;
    let lastAngryMsgIndex = -1;

    const reduceMotion =
      Boolean(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);

    function applyMoodClass(svgEl, mood) {
      if (!svgEl) return;
      for (let i = 0; i < VALID_MOODS.length; i++) {
        svgEl.classList.remove("mood-" + VALID_MOODS[i]);
      }
      svgEl.classList.add("mood-" + mood);
    }

    function setMood(mood, options) {
      const normalized = String(mood || "idle").toLowerCase().trim();
      const target = VALID_MOODS.indexOf(normalized) !== -1 ? normalized : "idle";

      if (moodRevertTimer) {
        global.clearTimeout(moodRevertTimer);
        moodRevertTimer = null;
      }

      currentMood = target;
      applyMoodClass(floatSvg, target);
      applyMoodClass(avatarSvg, target);

      for (let i = 0; i < VALID_MOODS.length; i++) {
        anchor.classList.remove("is-mood-" + VALID_MOODS[i]);
      }
      anchor.classList.add("is-mood-" + target);

      const opts = options && typeof options === "object" ? options : {};
      if (typeof opts.durationMs === "number" && opts.durationMs > 0) {
        const returnTo = VALID_MOODS.indexOf(opts.returnTo) !== -1 ? opts.returnTo : "idle";
        moodRevertTimer = global.setTimeout(function () {
          if (!isAwaitingReply) setMood(returnTo);
        }, opts.durationMs);
      }

      return currentMood;
    }

    function triggerBounce() {
      if (reduceMotion) return;
      if (bounceClearTimer) global.clearTimeout(bounceClearTimer);
      visualWrap.classList.remove("is-shaking");
      visualWrap.classList.remove("is-bouncing");
      /* Force reflow so repeated rapid clicks always replay smoothly */
      void visualWrap.offsetWidth;
      visualWrap.classList.add("is-bouncing");
      bounceClearTimer = global.setTimeout(function () {
        visualWrap.classList.remove("is-bouncing");
      }, 640);
    }

    function triggerAngryShake() {
      if (reduceMotion) return;
      if (bounceClearTimer) {
        global.clearTimeout(bounceClearTimer);
        bounceClearTimer = null;
      }
      if (shakeClearTimer) global.clearTimeout(shakeClearTimer);
      visualWrap.classList.remove("is-bouncing");
      visualWrap.classList.remove("is-shaking");
      if (popAvatar) popAvatar.classList.remove("is-shaking");
      /* Force reflow so 0.4s shake always plays sharply */
      void visualWrap.offsetWidth;
      visualWrap.classList.add("is-shaking");
      if (popAvatar) popAvatar.classList.add("is-shaking");
      shakeClearTimer = global.setTimeout(function () {
        visualWrap.classList.remove("is-shaking");
        if (popAvatar) popAvatar.classList.remove("is-shaking");
        shakeClearTimer = null;
      }, HEARTY_CONFIG.angryShakeDurationMs + 20);
    }

    function pickRandomAngryMessage() {
      if (!angryMessages.length) return "";
      let idx = Math.floor(Math.random() * angryMessages.length);
      if (angryMessages.length > 1 && idx === lastAngryMsgIndex) {
        idx = (idx + 1 + Math.floor(Math.random() * (angryMessages.length - 1))) % angryMessages.length;
      }
      lastAngryMsgIndex = idx;
      return angryMessages[idx];
    }

    function triggerAngryReaction(options) {
      const opts = options && typeof options === "object" ? options : {};
      const mode = opts.mode === "chat" ? "chat" : "shake";

      if (angryResetTimer) {
        global.clearTimeout(angryResetTimer);
        angryResetTimer = null;
      }

      const msg = pickRandomAngryMessage();
      setMood("angry");
      triggerAngryShake();
      playAngrySound();

      if (mode === "chat") {
        appendMessage("bot", msg, [], [], { silent: true, angry: true });
      } else {
        if (isPopoverOpen) {
          closePopover();
        }
        showBubble(msg, HEARTY_CONFIG.angryDurationMs, { angry: true });
      }

      angryResetTimer = global.setTimeout(function () {
        angryResetTimer = null;
        if (mode !== "chat") {
          hideWelcomeBubble();
        }
        if (!isAwaitingReply && currentMood === "angry") {
          setMood("idle");
        }
      }, HEARTY_CONFIG.angryDurationMs);

      return msg;
    }

    function burstHearts(count) {
      if (reduceMotion) return;
      const total = Math.max(1, Math.min(10, Number(count) || 5));
      for (let i = 0; i < total; i++) {
        const particle = document.createElement("span");
        particle.className = "hearty-burst-heart";
        const spreadX = Math.round((Math.random() - 0.5) * 86);
        const riseY = -Math.round(48 + Math.random() * 44);
        const rot = Math.round((Math.random() - 0.5) * 44);
        const size = Math.round(13 + Math.random() * 8);
        particle.style.width = size + "px";
        particle.style.height = size + "px";
        particle.style.setProperty("--hx", spreadX + "px");
        particle.style.setProperty("--hy", riseY + "px");
        particle.style.setProperty("--hr", rot + "deg");
        particle.style.animationDelay = (i * 45) + "ms";
        particle.innerHTML = BURST_HEART_SVG;
        burstLayer.appendChild(particle);

        global.setTimeout(function () {
          if (particle.parentNode) particle.parentNode.removeChild(particle);
        }, 1150);
      }
    }

    /* Randomized Natural Eyelid Blink every 3 to 5 seconds */
    function scheduleNextBlink() {
      if (reduceMotion) return;
      const delay = 3000 + Math.random() * 2000;
      blinkScheduleTimer = global.setTimeout(function () {
        if (!document.hidden && currentMood !== "happy") {
          floatSvg.classList.add("is-blinking");
          if (avatarSvg) avatarSvg.classList.add("is-blinking");
          blinkCloseTimer = global.setTimeout(function () {
            floatSvg.classList.remove("is-blinking");
            if (avatarSvg) avatarSvg.classList.remove("is-blinking");
          }, 155);
        }
        scheduleNextBlink();
      }, delay);
    }

    /* Randomized Automatic Playful Wink every 12 to 18 seconds (only in idle) */
    function scheduleNextAutoWink() {
      if (reduceMotion) return;
      const delay = 12000 + Math.random() * 6000;
      winkScheduleTimer = global.setTimeout(function () {
        if (!document.hidden && currentMood === "idle" && !isDraggingNow && !isAwaitingReply) {
          setMood("wink", { durationMs: 950, returnTo: "idle" });
        }
        scheduleNextAutoWink();
      }, delay);
    }

    /* ======================================================================
       Real-time Eye Tracking (Mouse & Touch, Clamped Inside Eye Bounds)
       ====================================================================== */
    const floatPupils = floatSvg ? floatSvg.querySelectorAll(".hearty-pupil") : [];
    let eyeRafId = 0;
    let latestPointerX = 0;
    let latestPointerY = 0;

    function updatePupilsFromPointer() {
      eyeRafId = 0;
      if (!floatPupils.length || currentMood === "happy" || currentMood === "thinking") return;
      const rect = anchor.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      /* Heart face center inside viewBox 240x220 sits around x=40%, y=50% */
      const cx = rect.left + rect.width * 0.4;
      const cy = rect.top + rect.height * 0.5;
      const dx = latestPointerX - cx;
      const dy = latestPointerY - cy;
      const angle = Math.atan2(dy, dx);
      const distance = Math.hypot(dx, dy);

      /* Smaller pupil excursion in surprised mood so tiny pupils stay super neat */
      const maxX = currentMood === "surprised" ? 5.2 : 4.2;
      const maxY = currentMood === "surprised" ? 4.8 : 3.8;
      const factor = Math.min(1, distance / 240);

      const ox = (Math.cos(angle) * maxX * factor).toFixed(2);
      const oy = (Math.sin(angle) * maxY * factor).toFixed(2);
      const tf = "translate3d(" + ox + "px, " + oy + "px, 0)";

      for (let i = 0; i < floatPupils.length; i++) {
        floatPupils[i].style.transform = tf;
      }
    }

    function handleGlobalPointerLook(event) {
      if (reduceMotion) return;
      latestPointerX = event.clientX;
      latestPointerY = event.clientY;
      if (!eyeRafId) {
        eyeRafId = global.requestAnimationFrame(updatePupilsFromPointer);
      }
    }

    global.addEventListener("pointermove", handleGlobalPointerLook, { passive: true });
    global.addEventListener("mousemove", handleGlobalPointerLook, { passive: true });
    global.addEventListener("pointerdown", handleGlobalPointerLook, { passive: true });

    /* ======================================================================
       Geometry, Viewport Clamping & Per-Breakpoint localStorage Persistence
       Mobile Default: bottom: 85px; left: 20px; (clears mobile bottom nav)
       Desktop Default: bottom: 30px; left: 30px;
       ====================================================================== */
    let posX = 30;
    let posY = 200;

    function getBreakpointKey() {
      const w = global.innerWidth;
      if (w < 768) return "mobile";
      if (w < 1200) return "tablet";
      return "desktop";
    }

    function getViewportBounds() {
      const vw = global.innerWidth;
      const vh = global.innerHeight;
      const rect = anchor.getBoundingClientRect();
      const elW = rect.width || (vw >= 768 ? 96 : 80);
      const elH = rect.height || (vw >= 768 ? 88 : 74);
      const isMobile = vw < 768;
      const edgeX = isMobile ? 10 : 14;
      const topSafe = isMobile ? 64 : 80;
      const bottomSafe = isMobile ? 80 : 16;

      return {
        vw: vw,
        vh: vh,
        elW: elW,
        elH: elH,
        isMobile: isMobile,
        minX: edgeX,
        maxX: Math.max(edgeX, vw - elW - edgeX),
        minY: topSafe,
        maxY: Math.max(topSafe, vh - elH - bottomSafe)
      };
    }

    function clampPosition(x, y) {
      const b = getViewportBounds();
      return {
        x: Math.min(b.maxX, Math.max(b.minX, x)),
        y: Math.min(b.maxY, Math.max(b.minY, y))
      };
    }

    function getDefaultPosition() {
      const b = getViewportBounds();
      if (b.isMobile) {
        /* Mobile default: bottom: 85px; left: 20px; */
        return clampPosition(20, b.vh - b.elH - 85);
      }
      /* Desktop default: bottom: 30px; left: 30px; */
      return clampPosition(30, b.vh - b.elH - 30);
    }

    function getStorageKey() {
      return HEARTY_CONFIG.positionKeyPrefix + getBreakpointKey();
    }

    function applyAnchorPosition() {
      anchor.style.transform =
        "translate3d(" + Math.round(posX) + "px, " + Math.round(posY) + "px, 0)";
    }

    function applyTilt(deg) {
      tiltWrap.style.transform = deg ? "rotate(" + deg.toFixed(1) + "deg)" : "rotate(0deg)";
    }

    function loadInitialPosition() {
      let chosen = getDefaultPosition();
      try {
        const raw = global.localStorage.getItem(getStorageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.x === "number" && typeof parsed.y === "number") {
            chosen = clampPosition(parsed.x, parsed.y);
          }
        }
      } catch (e) {}
      posX = chosen.x;
      posY = chosen.y;
      applyAnchorPosition();
    }

    function savePosition() {
      try {
        global.localStorage.setItem(
          getStorageKey(),
          JSON.stringify({ x: Math.round(posX), y: Math.round(posY) })
        );
      } catch (e) {}
    }

    function resetPosition() {
      try {
        global.localStorage.removeItem(getStorageKey());
      } catch (e) {}
      const def = getDefaultPosition();
      posX = def.x;
      posY = def.y;
      applyAnchorPosition();
      if (isPopoverOpen) positionFloatingOverlay(popover, 12);
      if (welcomeBubble.classList.contains("is-visible")) {
        positionFloatingOverlay(welcomeBubble, 10);
      }
    }

    /* ======================================================================
       Smart Auto-Positioning for Welcome Speech Bubble & Chat Popover
       ====================================================================== */
    function positionFloatingOverlay(panelEl, gapPx) {
      const b = getViewportBounds();
      const gap = gapPx || 12;
      const panelW = panelEl.offsetWidth || 340;
      const panelH = panelEl.offsetHeight || 420;
      const centerX = posX + b.elW / 2;

      const alignRight = centerX >= b.vw / 2;
      let left = alignRight ? (posX + b.elW - panelW) : posX;
      left = Math.min(b.vw - panelW - 12, Math.max(12, left));

      const spaceAbove = posY - b.minY;
      const spaceBelow = b.vh - (posY + b.elH) - (b.isMobile ? 78 : 16);
      const placeAbove = spaceAbove >= panelH + gap || spaceAbove >= spaceBelow;

      let top = placeAbove ? (posY - panelH - gap) : (posY + b.elH + gap);
      const maxTop = b.vh - panelH - (b.isMobile ? 78 : 14);
      top = Math.min(Math.max(12, maxTop), Math.max(12, top));

      panelEl.style.left = Math.round(left) + "px";
      panelEl.style.top = Math.round(top) + "px";

      if (panelEl === welcomeBubble) {
        welcomeBubble.classList.toggle("is-tail-right", alignRight);
        welcomeBubble.classList.toggle("is-below", !placeAbove);
      }
    }

    function hideWelcomeBubble() {
      welcomeBubble.classList.remove("is-visible");
      welcomeBubble.classList.remove("is-angry");
      if (welcomeHideTimer) {
        global.clearTimeout(welcomeHideTimer);
        welcomeHideTimer = null;
      }
    }

    function showBubble(text, durationMs, options) {
      const clean = String(text || "").trim();
      if (!clean) return;
      if (welcomeHideTimer) global.clearTimeout(welcomeHideTimer);
      const opts = options && typeof options === "object" ? options : {};
      welcomeBubble.classList.toggle("is-angry", Boolean(opts.angry));
      welcomeBubble.textContent = clean;
      positionFloatingOverlay(welcomeBubble, 10);
      welcomeBubble.classList.add("is-visible");
      if (!opts.angry && !opts.silent) {
        playPopSound();
      }
      const holdMs = typeof durationMs === "number" && durationMs > 0
        ? durationMs
        : HEARTY_CONFIG.welcomeAutoHideMs;
      welcomeHideTimer = global.setTimeout(hideWelcomeBubble, holdMs);
    }

    function say(text, durationMs) {
      showBubble(text, durationMs);
    }

    /* ======================================================================
       Chat Popover UI & n8n Webhook Integration (async function askHearty)
       ====================================================================== */
    function formatFriendlyLinkLabel(rawUrl, explicitLabel) {
      if (/wa\.me\/201125674359/i.test(rawUrl)) return "واتساب HeartLink";
      if (explicitLabel && !/^https?:\/\//i.test(explicitLabel.trim())) {
        return explicitLabel.trim();
      }
      return rawUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    }

    const TRUSTED_HEARTY_HOSTS = new Set([
      "heartlinkeg.com",
      "www.heartlinkeg.com",
      "wa.me",
      "tiktok.com",
      "www.tiktok.com",
      "vm.tiktok.com",
      "heartlink349.github.io",
      "res.cloudinary.com"
    ]);

    function isTrustedHeartyUrl(rawUrl, allowRelative, allowMediaHosts) {
      const s = String(rawUrl || "").trim();
      if (!s || s.length > 1024) return false;
      if (allowRelative && s.startsWith("/") && !s.startsWith("//") && !/[\s"'<>\\]/.test(s)) {
        return true;
      }
      try {
        const u = new URL(s);
        if (u.protocol !== "https:" || u.username || u.password) return false;
        const host = u.hostname.toLowerCase();
        if (TRUSTED_HEARTY_HOSTS.has(host)) return true;
        if (host.endsWith(".vercel.app") && /^[a-z0-9-]+\.vercel\.app$/.test(host)) return true;
        if (allowMediaHosts && (host === "top4top.io" || host.endsWith(".top4top.io"))) return true;
        return false;
      } catch (e) {
        return false;
      }
    }

    function createSafeLink(rawUrl, explicitLabel) {
      if (!isTrustedHeartyUrl(rawUrl, false)) {
        return document.createTextNode(formatFriendlyLinkLabel(rawUrl, explicitLabel));
      }
      const a = document.createElement("a");
      a.className = "hearty-msg-link";
      a.href = rawUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = formatFriendlyLinkLabel(rawUrl, explicitLabel);
      return a;
    }

    function renderRichText(container, text) {
      const str = String(text || "");
      const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s<>"'()\[\]]+)/g;
      let lastIndex = 0;
      let match;

      while ((match = tokenRegex.exec(str)) !== null) {
        if (match.index > lastIndex) {
          container.appendChild(document.createTextNode(str.slice(lastIndex, match.index)));
        }

        if (match[2]) {
          /* Markdown link: [label](https://...) */
          let cleanUrl = match[2].replace(/[.,!؟،:]+$/, "");
          container.appendChild(createSafeLink(cleanUrl, match[1]));
        } else if (match[3]) {
          /* Markdown bold: **text** */
          const strong = document.createElement("strong");
          strong.textContent = match[3];
          container.appendChild(strong);
        } else if (match[4]) {
          /* Bare URL: https://... */
          let rawUrl = match[4];
          let trailing = "";
          while (/[.,!؟،:)\]]$/.test(rawUrl)) {
            trailing = rawUrl.slice(-1) + trailing;
            rawUrl = rawUrl.slice(0, -1);
          }
          container.appendChild(createSafeLink(rawUrl, ""));
          if (trailing) container.appendChild(document.createTextNode(trailing));
        }

        lastIndex = tokenRegex.lastIndex;
      }

      if (lastIndex < str.length) {
        container.appendChild(document.createTextNode(str.slice(lastIndex)));
      }
    }

    function appendMessage(role, text, actions, cards, options) {
      const opts = options && typeof options === "object" ? options : {};
      const bubble = document.createElement("div");
      bubble.className = "hearty-msg hearty-msg--" + role + (opts.angry ? " hearty-msg--angry" : "");

      const textNode = document.createElement("div");
      textNode.className = "hearty-msg-text";
      renderRichText(textNode, text);
      bubble.appendChild(textNode);

      if (Array.isArray(cards) && cards.length) {
        const cardsWrap = document.createElement("div");
        cardsWrap.className = "hearty-cards-stack";
        cards.forEach(function (demo) {
          const mini = document.createElement("div");
          mini.className = "hearty-mini-card";

          if (demo.cover && isTrustedHeartyUrl(demo.cover, true, true)) {
            const thumb = document.createElement("img");
            thumb.className = "hearty-mini-thumb";
            thumb.src = demo.cover;
            thumb.alt = demo.title || "قالب";
            thumb.loading = "lazy";
            thumb.referrerPolicy = "no-referrer";
            thumb.addEventListener("error", function () {
              thumb.style.display = "none";
            });
            mini.appendChild(thumb);
          }

          const info = document.createElement("div");
          info.className = "hearty-mini-info";
          const title = document.createElement("strong");
          title.textContent = (demo.title || "قالب مميز") + (demo.vip ? " 👑" : "");
          const btns = document.createElement("div");
          btns.className = "hearty-mini-btns";

          if (demo.url && isTrustedHeartyUrl(demo.url, true)) {
            const prevBtn = document.createElement("button");
            prevBtn.type = "button";
            prevBtn.className = "hearty-inline-cta";
            prevBtn.textContent = "معاينة";
            prevBtn.addEventListener("click", function () {
              closePopover();
              if (typeof global.trackDemoPreview === "function") {
                global.trackDemoPreview(demo.url, demo);
              }
            });
            btns.appendChild(prevBtn);
          }

          const ordBtn = document.createElement("button");
          ordBtn.type = "button";
          ordBtn.className = "hearty-inline-cta is-primary";
          ordBtn.textContent = "اطلب الآن";
          ordBtn.addEventListener("click", function () {
            closePopover();
            if (typeof global.heartlinkSelectTemplateForOrder === "function") {
              global.heartlinkSelectTemplateForOrder(demo, true);
            }
          });
          btns.appendChild(ordBtn);

          info.append(title, btns);
          mini.appendChild(info);
          cardsWrap.appendChild(mini);
        });
        bubble.appendChild(cardsWrap);
      }

      if (Array.isArray(actions) && actions.length) {
        const actionsWrap = document.createElement("div");
        actionsWrap.className = "hearty-msg-actions";
        actions.forEach(function (act) {
          const actBtn = document.createElement("button");
          actBtn.type = "button";
          actBtn.className = "hearty-inline-cta";
          actBtn.textContent = act.label;
          actBtn.addEventListener("click", function () {
            if (act.type === "scroll") {
              closePopover();
              if (typeof global.heartlinkScrollToSection === "function") {
                global.heartlinkScrollToSection(act.payload);
              }
            } else if (act.type === "filter") {
              closePopover();
              const safeFilter = String(act.payload || "").trim();
              if (/^[a-z0-9_-]{1,32}$/i.test(safeFilter)) {
                const chips = document.querySelectorAll(".filter-chip[data-filter]");
                for (let ci = 0; ci < chips.length; ci += 1) {
                  if (chips[ci].getAttribute("data-filter") === safeFilter) {
                    chips[ci].click();
                    break;
                  }
                }
              }
              if (typeof global.heartlinkScrollToSection === "function") {
                global.heartlinkScrollToSection("demo");
              }
            } else if (act.type === "self-design") {
              closePopover();
              const modeBtn = document.querySelector('[data-order-mode="self-design"]');
              if (modeBtn) modeBtn.click();
              if (typeof global.heartlinkScrollToSection === "function") {
                global.heartlinkScrollToSection("new-order");
              }
            } else if (act.type === "whatsapp") {
              if (typeof global.heartlinkOpenWhatsApp === "function") {
                global.heartlinkOpenWhatsApp(act.payload || "أهلاً HeartLink ❤️");
              }
            } else if (act.type === "prompt") {
              askHearty(act.payload);
            }
          });
          actionsWrap.appendChild(actBtn);
        });
        bubble.appendChild(actionsWrap);
      }

      messagesList.appendChild(bubble);
      messagesList.scrollTop = messagesList.scrollHeight;
      if (role === "bot" && !opts.silent) {
        playReplySound();
      }
      if (isPopoverOpen) {
        global.requestAnimationFrame(function () {
          positionFloatingOverlay(popover, 12);
          messagesList.scrollTop = messagesList.scrollHeight;
        });
      }
    }

    function showTypingIndicator() {
      const typing = document.createElement("div");
      typing.className = "hearty-msg hearty-msg--bot hearty-typing";
      typing.innerHTML = "<span></span><span></span><span></span>";
      messagesList.appendChild(typing);
      messagesList.scrollTop = messagesList.scrollHeight;
      if (isPopoverOpen) {
        global.requestAnimationFrame(function () {
          positionFloatingOverlay(popover, 12);
        });
      }
      return typing;
    }

    function openPopover() {
      if (angryResetTimer) {
        global.clearTimeout(angryResetTimer);
        angryResetTimer = null;
      }
      hideWelcomeBubble();
      isPopoverOpen = true;
      popover.classList.add("is-open");
      popover.setAttribute("aria-hidden", "false");
      btn.setAttribute("aria-expanded", "true");
      positionFloatingOverlay(popover, 12);
      playPopSound();

      if (!messagesList.childElementCount) {
        appendMessage(
          "bot",
          "أهلاً بيك في HeartLink! أنا هيرتي مساعدك الذكي، اختار من تحت أو قولي المناسبة وهارشّحلك أحلى قالب فوراً.",
          [
            { label: "شوف القوالب الحية", type: "scroll", payload: "demo" },
            { label: "اطلب الآن", type: "scroll", payload: "new-order" }
          ],
          [],
          { silent: true }
        );
      }
    }

    function closePopover() {
      isPopoverOpen = false;
      popover.classList.remove("is-open");
      popover.setAttribute("aria-hidden", "true");
      btn.setAttribute("aria-expanded", "false");
    }

    function togglePopover() {
      if (isPopoverOpen) closePopover();
      else openPopover();
    }

    /* Public Webhook-Ready async function askHearty(message) */
    async function askHearty(message) {
      const clean = String(message || "").trim();
      if (!clean || isAwaitingReply) return null;

      if (!isPopoverOpen) openPopover();
      appendMessage("user", clean);

      /* Teasing / joking / provoking Hearty inside chat -> instant funny Angry reaction */
      if (isTeasingChatMessage(clean)) {
        isAwaitingReply = true;
        sendBtn.disabled = true;
        const typingEl = showTypingIndicator();
        await new Promise(function (resolve) { global.setTimeout(resolve, 260); });
        typingEl.remove();
        isAwaitingReply = false;
        sendBtn.disabled = false;
        const angryText = triggerAngryReaction({ mode: "chat" });
        return { text: angryText, actions: [], cards: [] };
      }

      isAwaitingReply = true;
      sendBtn.disabled = true;
      setMood("thinking");
      const typingEl = showTypingIndicator();

      const context = {
        currentSection: global.heartlinkCurrentPage || "home",
        demos: Array.isArray(global.heartlinkDemosList) ? global.heartlinkDemosList : []
      };

      const minThinkingMs = new Promise(function (resolve) {
        global.setTimeout(resolve, 420);
      });

      try {
        const results = await Promise.all([
          requestHeartyReply(clean, context),
          minThinkingMs
        ]);

        const reply = results[0];
        typingEl.remove();
        const isAngryAiReply = /[😤😠😡]/.test(String(reply.text || ""));
        appendMessage("bot", reply.text, reply.actions, reply.cards, {
          silent: isAngryAiReply,
          angry: isAngryAiReply
        });
        if (isAngryAiReply) {
          setMood("angry", { durationMs: HEARTY_CONFIG.angryDurationMs, returnTo: "idle" });
          triggerAngryShake();
          playAngrySound();
        } else {
          setMood("happy", { durationMs: 3200, returnTo: "idle" });
          burstHearts(4);
        }
        return reply;
      } finally {
        isAwaitingReply = false;
        sendBtn.disabled = false;
      }
    }

    /* ======================================================================
       Draggable Engine (Pointer Events API + Tilt/Inertia + Shake-to-Angry)
       Click Rule: movement < 10px -> Guaranteed Instant Chat Toggle
       ====================================================================== */
    let activePointerId = null;
    let startClientX = 0;
    let startClientY = 0;
    let startPosX = 0;
    let startPosY = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let maxMovedDist = 0;
    let hasExceededDrag = false;
    let lastHandledPointerUpAt = 0;

    /* Shake detection state during drag (horizontal & vertical) */
    let lastVelSignX = 0;
    let lastVelSignY = 0;
    let shakeReversals = [];
    let lastAngryShakeAt = 0;

    function checkFastShake(vx, vy) {
      const now = performance.now();
      if (Math.abs(vx) >= 6) {
        const signX = vx > 0 ? 1 : -1;
        if (lastVelSignX !== 0 && signX !== lastVelSignX) {
          shakeReversals.push(now);
        }
        lastVelSignX = signX;
      }
      if (Math.abs(vy) >= 6) {
        const signY = vy > 0 ? 1 : -1;
        if (lastVelSignY !== 0 && signY !== lastVelSignY) {
          shakeReversals.push(now);
        }
        lastVelSignY = signY;
      }

      /* Keep direction reversals inside a 650ms rolling window */
      shakeReversals = shakeReversals.filter(function (t) {
        return now - t <= 650;
      });

      if (shakeReversals.length >= 3 && now - lastAngryShakeAt > 1800) {
        lastAngryShakeAt = now;
        shakeReversals = [];
        triggerAngryReaction({ mode: "shake" });
      }
    }

    btn.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      activePointerId = event.pointerId;
      startClientX = event.clientX;
      startClientY = event.clientY;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      startPosX = posX;
      startPosY = posY;
      maxMovedDist = 0;
      hasExceededDrag = false;
      lastVelSignX = 0;
      lastVelSignY = 0;
      shakeReversals = [];

      try {
        btn.setPointerCapture(event.pointerId);
      } catch (e) {}
    });

    btn.addEventListener("pointermove", function (event) {
      if (activePointerId !== event.pointerId) return;
      const dx = event.clientX - startClientX;
      const dy = event.clientY - startClientY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxMovedDist) maxMovedDist = dist;

      if (!hasExceededDrag && maxMovedDist >= HEARTY_CONFIG.dragThresholdPx) {
        hasExceededDrag = true;
        isDraggingNow = true;
        anchor.classList.add("is-dragging");
        if (!welcomeBubble.classList.contains("is-angry")) {
          hideWelcomeBubble();
        }
      }

      if (hasExceededDrag) {
        const clamped = clampPosition(startPosX + dx, startPosY + dy);
        const vx = event.clientX - lastClientX;
        const vy = event.clientY - lastClientY;
        lastClientX = event.clientX;
        lastClientY = event.clientY;

        /* Tilt & Inertia in direction of horizontal drag motion */
        const tilt = Math.max(-18, Math.min(18, vx * 0.95));
        applyTilt(tilt);

        posX = clamped.x;
        posY = clamped.y;
        applyAnchorPosition();

        checkFastShake(vx, vy);

        if (isPopoverOpen) {
          positionFloatingOverlay(popover, 12);
        }
        if (welcomeBubble.classList.contains("is-visible")) {
          positionFloatingOverlay(welcomeBubble, 10);
        }
      }
    });

    function handleHeartyClick() {
      /* Clicking Hearty NEVER makes him angry — ALWAYS toggles chat immediately! */
      toggleHeartyChat();
      triggerBounce();
      if (!isAwaitingReply) {
        setMood("happy", { durationMs: 2400, returnTo: "idle" });
      }
      burstHearts(6);
    }

    function finishPointer(event, isCancel) {
      if (activePointerId !== event.pointerId) return;
      try {
        btn.releasePointerCapture(event.pointerId);
      } catch (e) {}

      activePointerId = null;
      isDraggingNow = false;
      anchor.classList.remove("is-dragging");
      applyTilt(0);

      lastHandledPointerUpAt = performance.now();

      if (hasExceededDrag) {
        savePosition();
        if (isPopoverOpen) positionFloatingOverlay(popover, 12);
      } else if (!isCancel && maxMovedDist < HEARTY_CONFIG.dragThresholdPx) {
        handleHeartyClick();
      }

      hasExceededDrag = false;
      maxMovedDist = 0;
    }

    btn.addEventListener("pointerup", function (event) {
      finishPointer(event, false);
    });
    btn.addEventListener("pointercancel", function (event) {
      finishPointer(event, true);
    });

    /* Native click fallback (accessibility / non-pointer activation) without double-firing */
    btn.addEventListener("click", function (event) {
      if (performance.now() - lastHandledPointerUpAt < 400) return;
      if (hasExceededDrag || isDraggingNow) return;
      if (event && event.detail === 0) return; /* Enter/Space handled in keydown */
      handleHeartyClick();
    });

    /* Keyboard Accessibility */
    btn.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleHeartyClick();
      }
    });

    welcomeBubble.addEventListener("click", function () {
      triggerBounce();
      setMood("happy", { durationMs: 2200, returnTo: "idle" });
      burstHearts(5);
      openPopover();
    });

    popClose.addEventListener("click", closePopover);

    inputForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const val = inputEl.value.trim();
      if (!val) return;
      inputEl.value = "";
      askHearty(val);
    });

    document.addEventListener("pointerdown", function (event) {
      if (!isPopoverOpen) return;
      if (popover.contains(event.target) || anchor.contains(event.target)) return;
      closePopover();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isPopoverOpen) closePopover();
    });

    /* Auto-Reclamp on Resize & Orientation Change (Per Breakpoint) */
    let lastBreakpoint = getBreakpointKey();
    function handleResize() {
      const nextBreakpoint = getBreakpointKey();
      if (nextBreakpoint !== lastBreakpoint) {
        lastBreakpoint = nextBreakpoint;
        loadInitialPosition();
      } else {
        const clamped = clampPosition(posX, posY);
        posX = clamped.x;
        posY = clamped.y;
        applyAnchorPosition();
      }
      if (isPopoverOpen) positionFloatingOverlay(popover, 12);
      if (welcomeBubble.classList.contains("is-visible")) {
        positionFloatingOverlay(welcomeBubble, 10);
      }
    }

    global.addEventListener("resize", handleResize);
    global.addEventListener("orientationchange", handleResize);

    /* Initialize Position, Living Schedulers & 3-Second Country-Aware Welcome Bubble */
    loadInitialPosition();
    scheduleNextBlink();
    scheduleNextAutoWink();

    const userFlagPromise = resolveHeartyUserFlag();

    global.setTimeout(async function () {
      if (isPopoverOpen || isDraggingNow) return;
      const flag = await userFlagPromise;
      if (!isPopoverOpen && !isDraggingNow) {
        say(`Welcome To HeartLink${flag ? " " + flag : ""}`, HEARTY_CONFIG.welcomeAutoHideMs);
      }
    }, HEARTY_CONFIG.welcomeDelayMs);

    /* ======================================================================
       Smart Context-Aware Page Triggers (15s Idle -> Wink + 6s Custom Bubble)
       Monitors window.location.pathname + SPA view changes; once per session.
       ====================================================================== */
    const SMART_TRIGGER_DELAY_MS = 15000;
    const SMART_TRIGGER_DURATION_MS = 6000;
    let smartTriggerTimer = null;

    function detectSmartPageContext() {
      const pathname = String(global.location.pathname || "/").toLowerCase();
      const hash = String(global.location.hash || "").replace(/^#+/, "").toLowerCase();
      const activeView = String(global.heartlinkCurrentPage || hash || "home").toLowerCase();
      const previewOpen = Boolean(document.getElementById("preview-modal")?.classList.contains("active"));

      if (previewOpen || /\/(demo|template|templates|preview)/i.test(pathname) || activeView === "demo") {
        return {
          key: "templates",
          text: "القالب ده من أكتر القوالب اللي بتطلب.. تحب نجهزهولك في نص ساعة؟ 😉"
        };
      }

      if (/\/(order|new-order|checkout|pay|payment)/i.test(pathname) || activeView === "new-order") {
        return {
          key: "order",
          text: "لو واقف معاك أي خطوة في الطلب أنا هنا أساعدك فوراً! 💖"
        };
      }

      return {
        key: "home",
        text: "محتار تختار أنهي هدية؟ قولي المناسبة وأنا أرشحلك 💖"
      };
    }

    function hasSmartTriggerFired(contextKey) {
      try {
        return global.sessionStorage.getItem("heartlink_smart_trigger_" + contextKey) === "1";
      } catch (e) {
        return false;
      }
    }

    function markSmartTriggerFired(contextKey) {
      try {
        global.sessionStorage.setItem("heartlink_smart_trigger_" + contextKey, "1");
      } catch (e) {}
    }

    function scheduleSmartPageTrigger() {
      if (smartTriggerTimer) {
        global.clearTimeout(smartTriggerTimer);
        smartTriggerTimer = null;
      }

      const ctx = detectSmartPageContext();
      if (hasSmartTriggerFired(ctx.key)) return;

      smartTriggerTimer = global.setTimeout(function () {
        smartTriggerTimer = null;
        const latestCtx = detectSmartPageContext();
        if (isPopoverOpen || isDraggingNow || isAwaitingReply) return;
        if (hasSmartTriggerFired(latestCtx.key)) return;

        markSmartTriggerFired(latestCtx.key);
        setMood("wink", { durationMs: 1600, returnTo: "idle" });
        say(latestCtx.text, SMART_TRIGGER_DURATION_MS);
      }, SMART_TRIGGER_DELAY_MS);
    }

    scheduleSmartPageTrigger();
    global.addEventListener("heartlink:viewchange", scheduleSmartPageTrigger);
    global.addEventListener("hashchange", scheduleSmartPageTrigger);
    global.addEventListener("popstate", scheduleSmartPageTrigger);

    /* Auto-open Hearty when arriving from Push Notification button (?openChat=true or ?openHearty=1) */
    function toggleHeartyChat() {
      togglePopover();
    }

    try {
      const urlParams = new URLSearchParams(global.location.search);
      if (urlParams.get("openChat") === "true" || urlParams.get("openHearty") === "1") {
        global.setTimeout(function () {
          if (!isPopoverOpen) toggleHeartyChat();
          setMood("happy", { durationMs: 2400, returnTo: "idle" });
          burstHearts(5);
        }, 550);
      }
    } catch (e) {}

    /* ======================================================================
       Public Global API: window.Hearty (plus backward-compatible aliases)
       ====================================================================== */
    const heartyApi = {
      setMood: setMood,
      getMood: function () { return currentMood; },
      say: say,
      showBubble: showBubble,
      hideBubble: hideWelcomeBubble,
      angryMessages: angryMessages.slice(),
      triggerAngry: triggerAngryReaction,
      playPopSound: playPopSound,
      playReplySound: playReplySound,
      playAngrySound: playAngrySound,
      getFlagEmoji: getFlagEmoji,
      resolveUserFlag: resolveHeartyUserFlag,
      askHearty: askHearty,
      open: openPopover,
      close: closePopover,
      toggle: toggleHeartyChat,
      bounce: triggerBounce,
      burstHearts: burstHearts,
      resetPosition: resetPosition,
      createSvg: createHeartySvg,
      getSessionId: getHeartySessionId,
      triggerSmartCheck: scheduleSmartPageTrigger,
      config: HEARTY_CONFIG
    };

    global.Hearty = heartyApi;
    global.askHearty = askHearty;
    global.toggleHeartyChat = toggleHeartyChat;
    global.HeartyAssistant = heartyApi;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHearty);
  } else {
    initHearty();
  }
})(window, document);
