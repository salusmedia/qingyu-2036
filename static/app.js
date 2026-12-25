/* 《晴屿 2036 · 同班共居版》前端交互引擎（零外部依赖） */
(function () {
  "use strict";

  const DATA = window.QINGYU_DATA;
  const I18N = window.QINGYU_I18N;
  const STORAGE_KEY = "qingyu_2036_classmate_v2";

  function langCode() {
    return (I18N && I18N.getLocale) ? I18N.getLocale() : "zh-CN";
  }
  function t(key, vars) {
    return (I18N && I18N.t) ? I18N.t(key, vars) : key;
  }
  function cityLabel(cityObjOrKey) {
    const code = langCode();
    if (typeof cityObjOrKey === "object" && cityObjOrKey) {
      return (cityObjOrKey.names && cityObjOrKey.names[code]) || cityObjOrKey.name || cityObjOrKey.key;
    }
    const found = (DATA.weatherCities || []).find((c) => c.key === cityObjOrKey);
    if (found) return (found.names && found.names[code]) || found.name || found.key;
    return String(cityObjOrKey || "shanghai");
  }
  function roomTypeLabel(key) {
    const k = "roomType." + (key || "class") + ".label";
    return (I18N && I18N.hasKey && I18N.hasKey(k)) ? t(k) : (state.roomTypeLabel || "Class Town");
  }
  function roomTypeSub(key) {
    const k = "roomType." + (key || "class") + ".sub";
    return (I18N && I18N.hasKey && I18N.hasKey(k)) ? t(k) : (state.roomTypeSubtitle || "");
  }
  function locName(loc) {
    if (!loc) return "";
    const k = "loc." + loc.id + ".name";
    return (I18N && I18N.hasKey && I18N.hasKey(k)) ? t(k) : loc.name;
  }
  function npcName(npcId) {
    const k = "npc." + npcId + ".name";
    if (I18N && I18N.hasKey && I18N.hasKey(k)) return t(k);
    return (DATA.avatars && DATA.avatars[npcId] && DATA.avatars[npcId].name) || npcId;
  }
  function scentLabel(scentKey) {
    const k = "scent." + scentKey;
    if (I18N && I18N.hasKey && I18N.hasKey(k)) return t(k);
    const f = (DATA.scentTags || []).find((x) => x.key === scentKey);
    return f ? f.label : scentKey;
  }
  function traitLabel(traitKey) {
    const k = "trait." + traitKey;
    if (I18N && I18N.hasKey && I18N.hasKey(k)) return t(k);
    const f = (DATA.traits || []).find((x) => x.key === traitKey);
    return f ? f.label : traitKey;
  }
  function msField(card, field) {
    if (!card) return "";
    const k = "ms." + card.id + "." + field;
    if (I18N && I18N.hasKey && I18N.hasKey(k)) return t(k);
    return card[field === "sub" ? "subtitle" : field] || "";
  }
  function currentLangObj() {
    const code = langCode();
    const list = (I18N && I18N.SUPPORTED_LANGS) || [];
    return list.find((l) => l.code === code) || { code: "zh-CN", label: "简体中文", short: "简中" };
  }
  function syncStaticShellI18n() {
    document.title = t("brand.fullTitle");
    const capBadge = document.getElementById("desktopCaptionBadge");
    if (capBadge) capBadge.textContent = t("brand.badge");
    const capTitle = document.getElementById("desktopCaptionTitle");
    if (capTitle) capTitle.textContent = t("brand.fullTitle");
    const dockMap = {
      home: "nav.home",
      map: "nav.map",
      chat: "nav.chat",
      relay: "nav.relay",
      passport: "nav.passport"
    };
    const dock = document.getElementById("phoneDock");
    if (dock) {
      dock.querySelectorAll(".dock-btn").forEach((btn) => {
        const nav = btn.dataset.nav;
        const lbl = btn.querySelector(".dock-label");
        if (lbl && dockMap[nav]) {
          lbl.textContent = t(dockMap[nav]);
          btn.setAttribute("aria-label", t(dockMap[nav]));
        }
      });
    }
    const statusLang = document.getElementById("statusLangBtn");
    if (statusLang) {
      statusLang.setAttribute("title", t("lang.title"));
    }
  }
  function openLanguagePicker() {
    const cur = langCode();
    const langs = (I18N && I18N.SUPPORTED_LANGS) || [];
    const btns = langs.map((l) => `
      <button type="button" class="lang-opt-btn ${l.code === cur ? "active" : ""}" data-pick-lang="${esc(l.code)}">
        <span class="lang-opt-label">${esc(l.label)}</span>
        <span class="lang-opt-short">${esc(l.short)}</span>
      </button>`).join("");
    openSheet(`
      <h3 class="story-title" style="margin:0 0 4px;">🌐 ${esc(t("lang.title"))}</h3>
      <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 8px;">${esc(t("lang.subtitle"))}</p>
      <div class="lang-grid">${btns}</div>
      <div style="margin-top:14px;text-align:right;">
        <button type="button" class="soft-btn" id="closeLangSheetBtn">${esc(t("common.close"))}</button>
      </div>
    `);
    const panel = document.getElementById("sheetPanel");
    if (!panel) return;
    const cb = panel.querySelector("#closeLangSheetBtn");
    if (cb) cb.addEventListener("click", closeSheet);
    panel.querySelectorAll("[data-pick-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.dataset.pickLang;
        if (I18N && I18N.setLocale) I18N.setLocale(code);
        closeSheet();
        syncStaticShellI18n();
        render();
        // Refresh localized live weather & community ring/drift without page reload
        fetchCityWeather(state.cityKey || state.draftCityKey || "shanghai").then(() => render());
        if (state.roomCode) {
          refreshRoomState().then(() => render());
        }
        if (state.currentView === "passport") {
          refreshForView("passport");
        }
      });
    });
  }

  function createDefaultState() {
    return {
      unlocked: false,
      currentView: "lock", // lock | home | map | chat | chatThread | relay | feed | archive | passport
      activeChatNpcId: null,
      chatTab: "help", // help | gratitude | classmates | npc
      relaySort: "latest", // latest | hot
      feedFilter: "all", // all | room | dynamic | saved
      archiveTab: "jobs",
      selectedEndingId: null,
      // 房间与居民信息
      roomCode: "",
      roomTitle: "我们班的晴屿",
      isDemo: false,
      residentId: "",
      token: "",
      nickname: "",
      avatarColor: "#2563EB",
      badge: "🌊",
      // 个人探索存档
      visited: [],
      choicesMade: {},
      traits: { curiosity: 2, empathy: 2, judgment: 2 },
      unlockedJobs: [],
      unlockedObs: [],
      feedPatches: [],
      likedFeeds: [],
      savedFeeds: [],
      chatThreads: {
        acheng: [{ from: "npc", text: "嗨，新来晴屿逛街呀！转角海盐可颂随时等你，智能烤炉算得出火候，可算不出你和同桌抢焦边面包的笑声～" }],
        xiaoman: [{ from: "npc", text: "工坊窗台刚摆出“梦境速写灯”，路过的话记得和同学一起来画阿婆的蓝鲸！" }],
        zhoujie: [{ from: "npc", text: "今天海堤的潮汐步道换了木琴音色，最适合叫上同桌一边散步一边聊天啦。" }],
        linshu: [{ from: "npc", text: "旧学校博物馆的粉笔灰投影云今天开着呢，随时欢迎和朋友一起丢纸飞机。" }],
        ale: [{ from: "npc", text: "晚上天台有萤火虫灯笼无人机！如果外面太吵、太冷清，就来天台和同班同学说说话。" }]
      },
      pendingChatReplies: {},
      unreadChats: ["ale"],
      customInvention: "",
      // 临时草稿
      draftRoomCode: "",
      draftNickname: "",
      draftColor: "#2563EB",
      cityKey: "shanghai",
      cityName: "上海",
      draftCityKey: "shanghai",
      roomType: "class",
      roomTypeLabel: "同班小城",
      roomTypeSubtitle: "全班共居",
      roomTypeGreeting: "",
      draftRoomType: "class",
      draftBadge: "🌊",
      draftHelpMood: "idea"
    };
  }

  let state = loadState();
  let liveData = {
    town: null,
    recentFeed: [],
    allFeed: [],
    inventions: [],
    helpNotes: [],
    gratitudes: [],
    myGratitudes: [],
    classmates: [],
    inbox: [],
    sent: [],
    friendships: [],
    resonances: [],
    yearbook: null,
    unreadPostcards: 0,
    unreadPostcardSenders: [],
    unreadGratitudes: 0,
    weather: null,
    communityRing: null,
    driftNotes: [],
    agents: [],
    lastIssuedAgent: null
  };
  let toastTimer = null;
  let syncTimer = null;

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const base = createDefaultState();
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return Object.assign(base, parsed, {
        traits: Object.assign(base.traits, parsed.traits || {}),
        chatThreads: Object.assign(base.chatThreads, parsed.chatThreads || {}),
        pendingChatReplies: parsed.pendingChatReplies || {},
        choicesMade: parsed.choicesMade || {}
      });
    } catch (e) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  /* 安全 HTML 转义（避免 XSS） */
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* 对后端已 html.escape 的文本做防二次转义输出，仍拦截任何未转义尖括号 */
  function safeSrv(str) {
    return String(str == null ? "" : str)
      .replace(/&(?!(amp|lt|gt|quot|#x27|#39);)/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function beaconColorName(hex) {
    const key = String(hex || "#2563EB").toUpperCase();
    const ik = "color." + key;
    if (I18N && I18N.hasKey && I18N.hasKey(ik)) return t(ik);
    return (DATA.beaconColorNames && DATA.beaconColorNames[key]) || "晴空蓝";
  }

  function computePairAura(colorA, colorB, srvAura) {
    const ca = String((srvAura && srvAura.colorA) || colorA || state.avatarColor || "#2563EB").toUpperCase();
    const cb = String((srvAura && srvAura.colorB) || colorB || "#F97316").toUpperCase();
    const na = beaconColorName(ca);
    const nb = beaconColorName(cb);
    let auraName = "";
    if (langCode() === "zh-CN" && srvAura && srvAura.auraName) {
      auraName = srvAura.auraName;
    } else if (na === nb) {
      auraName = t("aura.twin", { a: na });
    } else if (langCode() === "zh-CN") {
      const pairKey = [na, nb].sort().join("+");
      auraName = (DATA.pairAuraNames && DATA.pairAuraNames[pairKey]) || t("aura.pair", { a: na, b: nb });
    } else {
      auraName = t("aura.pair", { a: na, b: nb });
    }
    return { colorA: ca, colorB: cb, nameA: na, nameB: nb, auraName };
  }

  function getActiveSkyMix() {
    const town = liveData.town;
    if (town && town.skyMix && Array.isArray(town.skyMix.colors) && town.skyMix.colors.length) {
      return town.skyMix;
    }
    const mine = state.avatarColor || "#2563EB";
    return {
      colors: [mine, "#F97316"],
      colorNames: [beaconColorName(mine), "暖杏橙"],
      activeCount: 1,
      blendHex: "#CBEBFF",
      label: `${beaconColorName(mine)}点亮的海风天空`,
      beacons: []
    };
  }

  function weatherIcon(cond, isDay) {
    if (cond === "rain") return "🌧";
    if (cond === "storm") return "⛈";
    if (cond === "snow") return "❄️";
    if (cond === "fog") return "🌫";
    if (cond === "cloudy") return "☁️";
    return isDay === false ? "🌙" : "☀️";
  }

  function currentWeather() {
    if (liveData.weather && liveData.weather.city_name) return liveData.weather;
    return {
      city_key: state.cityKey || state.draftCityKey || "shanghai",
      city_name: state.cityName || "上海",
      temperature_c: 23.0,
      weather_code: 0,
      condition: "clear",
      condition_label: "晴朗",
      wind_kmh: 10.0,
      is_day: true,
      blurb: "晴屿海风温暖，适合寄一张「烤面包香」或「海风薄荷」明信片。",
      scent_suggest: "sea_mint",
      source: "fallback"
    };
  }

  async function fetchCityWeather(cityKey) {
    const ck = cityKey || state.cityKey || state.draftCityKey || "shanghai";
    try {
      const res = await apiFetch(`/api/weather?city=${encodeURIComponent(ck)}&lang=${encodeURIComponent(langCode())}`);
      if (res.weather) {
        liveData.weather = res.weather;
        state.cityName = res.weather.city_name;
      }
    } catch (e) {
      // silent fallback
    }
  }

  function openCityPicker() {
    const current = state.cityKey || "shanghai";
    const btns = (DATA.weatherCities || []).map((c) => `
      <button type="button" class="city-opt-btn ${c.key === current ? "active" : ""}" data-pick-room-city="${esc(c.key)}">${esc(cityLabel(c))}</button>`).join("");
    openSheet(`
      <h3 class="story-title" style="margin:0 0 4px;">${esc(t("city.pickerTitle"))}</h3>
      <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 12px;">${esc(t("city.pickerSub"))}</p>
      <div class="city-grid">${btns}</div>
    `);
    const panel = document.getElementById("sheetPanel");
    panel.querySelectorAll("[data-pick-room-city]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ck = btn.dataset.pickRoomCity;
        try {
          if (state.roomCode && state.token) {
            const res = await apiFetch(`/api/rooms/${state.roomCode}/city`, {
              method: "POST",
              body: { cityKey: ck }
            });
            state.cityKey = res.cityKey;
            state.cityName = res.cityName;
            liveData.weather = res.weather;
            saveState();
            closeSheet();
            showToast(`已同步「${res.cityName}」实况：${res.weather.temperature_c}°C ${res.weather.condition_label}`, state.avatarColor);
            render();
          } else {
            state.draftCityKey = ck;
            await fetchCityWeather(ck);
            closeSheet();
            render();
          }
        } catch (e) {
          showToast(e.message);
        }
      });
    });
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function triggerAirflowRibbon(colorA, colorB, labelText) {
    if (prefersReducedMotion()) return;
    const overlay = document.getElementById("airflowOverlay");
    if (!overlay) return;
    const ca = esc(colorA || state.avatarColor || "#2563EB");
    const cb = esc(colorB || "#F97316");
    const gradId = "airGrad_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const ribbon = document.createElement("div");
    ribbon.className = "airflow-ribbon";
    ribbon.style.setProperty("--aura-a", ca);
    ribbon.style.setProperty("--aura-b", cb);
    ribbon.innerHTML = `
      <svg viewBox="0 0 400 720" preserveAspectRatio="none" style="width:100%;height:100%;">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0.8" x2="1" y2="0.2">
            <stop offset="0%" stop-color="${ca}" stop-opacity="0.92"/>
            <stop offset="50%" stop-color="${cb}" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="${ca}" stop-opacity="0.72"/>
          </linearGradient>
        </defs>
        <path class="ribbon-main" d="M -20 560 C 90 420, 180 280, 260 220 C 330 170, 360 120, 420 80" fill="none" stroke="url(#${gradId})" stroke-width="10" stroke-linecap="round" opacity="0.85"/>
        <path class="ribbon-echo" d="M -20 595 C 110 470, 210 330, 290 250 C 350 190, 380 150, 420 118" fill="none" stroke="url(#${gradId})" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
        <circle class="breeze-particle" cx="120" cy="390" r="5" fill="${ca}"/>
        <circle class="breeze-particle" cx="250" cy="235" r="4.5" fill="${cb}" style="animation-delay:0.2s;"/>
        <circle class="breeze-particle" cx="315" cy="170" r="3.5" fill="${ca}" style="animation-delay:0.4s;"/>
      </svg>
      ${labelText ? `<div class="airflow-ribbon-label">🌬 ${esc(labelText)}</div>` : ""}
    `;
    overlay.appendChild(ribbon);
    setTimeout(() => {
      if (ribbon.parentNode) ribbon.parentNode.removeChild(ribbon);
    }, 2150);
  }

  function showToast(msg, beaconColor) {
    const el = document.getElementById("toastBanner");
    const txt = document.getElementById("toastText");
    const dot = document.getElementById("toastBeaconDot");
    if (!el) return;
    if (txt) txt.textContent = msg;
    else el.textContent = msg;
    const clr = beaconColor || state.avatarColor || "#2563EB";
    el.style.setProperty("--toast-beacon", clr);
    if (dot) dot.style.background = clr;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  async function apiFetch(url, options) {
    const opts = Object.assign({ headers: {} }, options || {});
    opts.headers = Object.assign({}, opts.headers);
    if (opts.body && typeof opts.body === "object") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    if (state.token) {
      opts.headers["X-Resident-Token"] = state.token;
    }
    const resp = await fetch(url, opts);
    let json = {};
    try {
      json = await resp.json();
    } catch (e) {
      json = { ok: false, error: "网络有点小打盹，稍后再试一次～" };
    }
    if (!resp.ok || json.ok === false) {
      const err = new Error(json.error || "请求没有成功");
      err.status = resp.status;
      throw err;
    }
    return json;
  }

  const ICONS = {
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V19a1 1 0 001 1h12a1 1 0 001-1V9.5"/></svg>`,
    map: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z"/><path d="M9 3v15"/><path d="M15 6v15"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>`,
    relay: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2z"/><path d="M19 16l1 2.4L22.4 19 20 20l-1 2.4L18 20l-2.4-1L18 18.4 19 16z"/></svg>`,
    feed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>`,
    archive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="13" y="13" width="8" height="7" rx="2"/></svg>`,
    passport: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3.5"/><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M7.5 17.5a5 5 0 019 0"/></svg>`,
    back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M15 18l-6-6 6-6"/></svg>`,
    spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/></svg>`
  };

  function avatarSVG(npcId) {
    const av = DATA.avatars[npcId] || DATA.avatars.grid;
    const ch = av.name.slice(0, 1);
    return `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${av.bg}"/>
        <circle cx="48" cy="16" r="10" fill="${av.accent}" opacity="0.2"/>
        <circle cx="32" cy="26" r="11" fill="#FFFDF8" stroke="${av.accent}" stroke-width="2.5"/>
        <path d="M16 54c2-11 9-16 16-16s14 5 16 16" fill="${av.accent}" opacity="0.88"/>
        <circle cx="28" cy="25" r="1.6" fill="${av.fg}"/>
        <circle cx="36" cy="25" r="1.6" fill="${av.fg}"/>
        <path d="M28 30c2 2.2 6 2.2 8 0" fill="none" stroke="${av.fg}" stroke-width="1.8" stroke-linecap="round"/>
        <text x="52" y="56" font-size="11" font-weight="700" text-anchor="middle" fill="${av.fg}" opacity="0.65">${esc(ch)}</text>
      </svg>`;
  }

  function residentBadgeHTML(color, badge, small) {
    const c = esc(color || "#2563EB");
    return `<div class="resident-avatar ${small ? "sm" : ""}" style="background:${c};--beacon:${c};" title="专属光色：${esc(beaconColorName(color))}">${esc(badge || "🌊")}</div>`;
  }

  /* 共享海边灯塔 SVG（亮度随班级共居温度变化） */
  function lighthouseSVG(level) {
    const lvl = Math.max(1, Math.min(5, level || 1));
    const glowOp = (0.18 + lvl * 0.14).toFixed(2);
    const beamLen = 18 + lvl * 6;
    return `
      <svg viewBox="0 0 68 68" width="58" height="58" aria-label="海边灯塔">
        <rect width="68" height="68" rx="14" fill="${lvl >= 4 ? "#FEF3C7" : "#E0F2FE"}"/>
        <g class="lighthouse-glow" opacity="${glowOp}">
          <polygon points="34,20 ${34 - beamLen},6 ${34 - beamLen},32" fill="#FBBF24"/>
          <polygon points="34,20 ${34 + beamLen},6 ${34 + beamLen},32" fill="#FBBF24"/>
        </g>
        <circle cx="34" cy="20" r="${8 + lvl * 1.4}" fill="#FDE68A" opacity="${glowOp}"/>
        <path d="M26 52 L29 26 L39 26 L42 52 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.4"/>
        <path d="M28 38 L40 38 L41 44 L27 44 Z" fill="#EA580C"/>
        <rect x="28" y="18" width="12" height="8" rx="2" fill="#FBBF24" stroke="#92400E" stroke-width="1.2"/>
        <polygon points="26,18 34,11 42,18" fill="#2563EB"/>
        <path d="M8 54 Q20 49 34 54 T60 54 L60 68 L8 68 Z" fill="#38BDF8" opacity="0.82"/>
      </svg>`;
  }

  function lockArtSVG() {
    return `
      <svg viewBox="0 0 360 128" aria-hidden="true">
        <defs>
          <linearGradient id="skyGrad2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="70%" stop-color="#FFFBEB"/>
            <stop offset="100%" stop-color="#FEF3C7"/>
          </linearGradient>
        </defs>
        <rect width="360" height="128" fill="url(#skyGrad2)"/>
        <circle cx="294" cy="34" r="20" fill="#FDE68A"/>
        <circle cx="294" cy="34" r="12" fill="#F59E0B"/>
        <path d="M42 40h42a8 8 0 001-16 12 12 0 00-22-3 9 9 0 00-21 19z" fill="#FFFFFF" opacity="0.88"/>
        <path d="M0 90 Q86 58 176 88 T360 80 L360 128 L0 128 Z" fill="#A7F3D0"/>
        <polygon points="274,78 242,60 242,92" fill="#FDE68A" opacity="0.55"/>
        <path d="M270 96 L273 72 L281 72 L284 96 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.2"/>
        <rect x="272" y="66" width="10" height="6" rx="1.5" fill="#FBBF24"/>
        <polygon points="270,66 277,58 284,66" fill="#2563EB"/>
        <rect x="64" y="72" width="38" height="22" rx="4" fill="#FFF7ED" stroke="#D97706" stroke-width="1.4"/>
        <polygon points="58,74 83,58 108,74" fill="#FDBA74"/>
        <rect y="94" width="360" height="34" fill="#38BDF8" opacity="0.82"/>
        <path d="M24 108 q18 -4 36 0 t36 0 t36 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        <circle cx="154" cy="48" r="3.5" fill="#F59E0B"/>
        <circle cx="182" cy="42" r="3" fill="#F59E0B"/>
        <circle cx="208" cy="47" r="3" fill="#F59E0B"/>
      </svg>`;
  }

  /* 手绘风动态晴屿海滨地图（全班共绘天空 + 流动气流 + 专属接驳光点） */
  function buildTownMapSVG() {
    const town = liveData.town;
    const skyMode = town && town.mood ? town.mood.skyMode : "sunny";
    const roofMood = town && town.mood ? town.mood.rooftopMood : "waiting";
    const lvl = town && town.warmth ? town.warmth.lighthouseLevel : 1;
    const skyMix = getActiveSkyMix();
    const skyColors = skyMix.colors && skyMix.colors.length ? skyMix.colors : ["#2563EB", "#F97316"];
    const skyA = esc(skyColors[0] || "#2563EB");
    const skyB = esc(skyColors[1] || skyColors[0] || "#F97316");
    const skyC = esc(skyColors[2] || skyColors[0] || "#06B6D4");

    const w = currentWeather();
    const isRealNight = w.is_day === false;
    const isRain = w.condition === "rain" || w.condition === "storm";
    const isSnow = w.condition === "snow";
    const isFog = w.condition === "fog";
    const isWindFast = (Number(w.wind_kmh) || 0) >= 15;

    const seaTop = isRealNight ? "#1E293B" : (isRain ? "#94A3B8" : (isSnow ? "#E2E8F0" : (skyMode === "starlight" ? "#BFDBFE" : (skyMode === "warm_guard" ? "#A7F3D0" : (skyMix.blendHex || "#CBEBFF")))));
    const seaBot = isRealNight ? "#312E81" : (isRain ? "#64748B" : (isSnow ? "#CBD5E1" : (skyMode === "starlight" ? "#818CF8" : (skyMode === "warm_guard" ? "#60A5FA" : "#93C5FD"))));
    const landTop = isRealNight ? "#F1F5F9" : (skyMode === "starlight" ? "#FFFDF8" : "#FFFDF5");
    const landBot = isRealNight ? "#CBD5E1" : (skyMode === "warm_guard" ? "#FDE68A" : "#FEF3C7");
    const glowOp = (isRealNight ? Math.min(0.95, 0.45 + lvl * 0.12) : (0.16 + lvl * 0.14)).toFixed(2);

    let weatherOverlaySVG = "";
    if (isRain) {
      weatherOverlaySVG = Array.from({ length: 14 }).map((_, i) => {
        const x1 = 18 + (i * 25) % 340;
        const y1 = 12 + (i * 37) % 300;
        return `<line class="weather-rain-line" x1="${x1}" y1="${y1}" x2="${x1 - 10}" y2="${y1 + 20}" stroke="#E0F2FE" stroke-width="1.6" stroke-linecap="round" style="animation-delay:${(i * 0.11).toFixed(2)}s;"/>`;
      }).join("");
    } else if (isSnow) {
      weatherOverlaySVG = Array.from({ length: 16 }).map((_, i) => {
        const cx = 20 + (i * 23) % 330;
        const cy = 10 + (i * 29) % 280;
        return `<circle class="weather-snow-flake" cx="${cx}" cy="${cy}" r="${(i % 2 === 0 ? 3.2 : 2.2)}" fill="#FFFFFF" opacity="0.9" style="animation-delay:${(i * 0.24).toFixed(2)}s;"/>`;
      }).join("");
    } else if (isFog) {
      weatherOverlaySVG = `
        <ellipse cx="110" cy="70" rx="120" ry="26" fill="#FFFFFF" opacity="0.42"/>
        <ellipse cx="260" cy="110" rx="115" ry="24" fill="#FFFFFF" opacity="0.34"/>
        <ellipse cx="180" cy="310" rx="135" ry="22" fill="#FFFFFF" opacity="0.28"/>`;
    } else if (isRealNight) {
      weatherOverlaySVG = Array.from({ length: 12 }).map((_, i) => {
        const cx = 24 + (i * 31) % 320;
        const cy = 18 + (i * 19) % 80;
        return `<circle class="weather-star" cx="${cx}" cy="${cy}" r="${(i % 3 === 0 ? 2.1 : 1.4)}" fill="#FEF08A" style="animation-delay:${(i * 0.27).toFixed(2)}s;"/>`;
      }).join("");
    }

    const locMap = {};
    DATA.locations.forEach((l) => { locMap[l.id] = l; });
    const mailSenders = new Set(liveData.unreadPostcardSenders || []);
    const shuttleDots = [];
    (skyMix.beacons || []).slice(0, 8).forEach((b, bIdx) => {
      const targetLocId = (b.visited && b.visited.length)
        ? b.visited[bIdx % b.visited.length]
        : (b.hasHelp ? "clinic" : (b.hasInvention ? "rooftop" : DATA.locations[bIdx % DATA.locations.length].id));
      const tloc = locMap[targetLocId] || DATA.locations[0];
      const angle = (bIdx * 1.15) + 0.5;
      const sx = (tloc.pinX + Math.cos(angle) * 26).toFixed(1);
      const sy = (tloc.pinY + Math.sin(angle) * 21).toFixed(1);
      const isAlert = mailSenders.has(b.id);
      const bc = esc(b.avatarColor || "#2563EB");
      shuttleDots.push(`
        <g class="shuttle-orb ${isAlert ? "mail-alert" : ""}" style="animation-delay:${(bIdx * 0.45).toFixed(2)}s;">
          <circle cx="${sx}" cy="${sy}" r="${isAlert ? 9 : 6.5}" fill="${bc}" opacity="${isAlert ? 0.34 : 0.22}"/>
          <circle cx="${sx}" cy="${sy}" r="${isAlert ? 4.5 : 3.5}" fill="${bc}" stroke="#FFFFFF" stroke-width="1.3"/>
        </g>`);
    });

    const pins = DATA.locations.map((loc) => {
      const done = state.visited.includes(loc.id);
      const st = town && town.locations ? town.locations[loc.id] : null;
      const visitors = st ? st.visitors : 0;
      const fill = done ? "#059669" : loc.accent;
      const ring = done ? "#D1FAE5" : loc.softBg;
      return `
        <g class="map-pin-node" data-loc-id="${loc.id}" role="button" tabindex="0" aria-label="${esc(loc.shortName)}">
          ${done ? "" : `<circle class="pin-pulse" cx="${loc.pinX}" cy="${loc.pinY}" r="22" fill="${fill}"/>`}
          <circle cx="${loc.pinX}" cy="${loc.pinY}" r="18" fill="${ring}" stroke="${fill}" stroke-width="2.8"/>
          <text x="${loc.pinX}" y="${loc.pinY + 6}" text-anchor="middle" font-size="16">${loc.emoji}</text>
          <rect x="${loc.pinX - 38}" y="${loc.pinY + 21}" width="76" height="19" rx="9.5" fill="#FFFFFF" opacity="0.95" stroke="${fill}" stroke-width="1.2"/>
          <text x="${loc.pinX}" y="${loc.pinY + 34}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1E293B">${esc(loc.shortName)}</text>
          ${visitors > 0 ? `<circle cx="${loc.pinX - 15}" cy="${loc.pinY - 14}" r="8" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5"/><text x="${loc.pinX - 15}" y="${loc.pinY - 10.5}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#FFFFFF">${visitors}</text>` : ""}
          ${done ? `<circle cx="${loc.pinX + 14}" cy="${loc.pinY - 14}" r="7.5" fill="#059669" stroke="#FFFFFF" stroke-width="1.6"/><text x="${loc.pinX + 14}" y="${loc.pinY - 10.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#FFFFFF">✓</text>` : ""}
        </g>`;
    }).join("");

    const lanternDots = roofMood === "relay_party"
      ? `<circle cx="192" cy="300" r="3.5" fill="#F59E0B"/><circle cx="204" cy="296" r="3.5" fill="#FBBF24"/><circle cx="216" cy="296" r="3.5" fill="#F59E0B"/><circle cx="228" cy="300" r="3.5" fill="#FBBF24"/>`
      : `<circle cx="198" cy="300" r="3" fill="#FBBF24" opacity="0.8"/><circle cx="222" cy="300" r="3" fill="#F59E0B" opacity="0.8"/>`;

    return `
      <svg viewBox="0 0 360 390" class="${isWindFast ? "wind-fast" : ""}" aria-label="晴屿海滨地图">
        <defs>
          <linearGradient id="mapSeaV2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${seaTop}"/>
            <stop offset="100%" stop-color="${seaBot}"/>
          </linearGradient>
          <linearGradient id="mapSkyBand" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="${skyA}" stop-opacity="0.34"/>
            <stop offset="50%" stop-color="${skyB}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${skyC}" stop-opacity="0.30"/>
          </linearGradient>
          <linearGradient id="mapLandV2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${landTop}"/>
            <stop offset="100%" stop-color="${landBot}"/>
          </linearGradient>
        </defs>
        <rect width="360" height="390" fill="url(#mapSeaV2)"/>
        <!-- 全班共绘天空上层光带 -->
        <rect width="360" height="106" fill="url(#mapSkyBand)"/>
        <!-- 流动气流路径与微光粒子 -->
        <path class="breeze-trail" d="M -10 56 Q 90 22, 180 48 T 370 32" fill="none" stroke="${skyA}" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>
        <path class="breeze-trail-slow" d="M -10 82 Q 110 108, 220 74 T 370 86" fill="none" stroke="${skyB}" stroke-width="2" stroke-linecap="round" opacity="0.48"/>
        <circle class="breeze-particle" cx="62" cy="46" r="2.8" fill="${skyA}" opacity="0.8"/>
        <circle class="breeze-particle" cx="195" cy="36" r="2.4" fill="${skyB}" opacity="0.75" style="animation-delay:1.8s;"/>
        <circle class="breeze-particle" cx="288" cy="64" r="2.2" fill="${skyC}" opacity="0.75" style="animation-delay:3.2s;"/>
        <path d="M18 52 q16 -6 32 0 t32 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        <path d="M270 36 q16 -6 32 0 t32 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        <!-- 晴屿主岛轮廓 -->
        <path d="M36 168 Q28 96 112 86 Q192 66 266 96 Q336 122 332 204 Q336 286 276 332 Q208 368 122 346 Q42 322 32 252 Z" fill="url(#mapLandV2)" stroke="#F59E0B" stroke-width="2.5" opacity="0.98"/>
        <ellipse cx="182" cy="188" rx="52" ry="30" fill="#D1FAE5" opacity="0.85"/>
        <!-- 小路与潮汐步道 -->
        <path d="M112 162 Q178 148 256 132" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M112 162 Q132 212 168 256" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M256 132 Q284 182 302 238" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M168 256 Q116 268 62 274" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M168 256 Q192 292 214 326" fill="none" stroke="#BAE6FD" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 6"/>
        <path d="M302 238 Q266 294 214 326" fill="none" stroke="#BAE6FD" stroke-width="6" stroke-linecap="round" stroke-dasharray="8 6"/>
        <!-- 海边共居灯塔（随共居温度发光） -->
        <g>
          <circle cx="316" cy="316" r="${12 + lvl * 5}" fill="#FDE68A" opacity="${glowOp}"/>
          <path d="M310 330 L312 312 L320 312 L322 330 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.2"/>
          <rect x="311" y="308" width="10" height="5" rx="1" fill="#FBBF24"/>
          <polygon points="310,308 316,302 322,308" fill="#2563EB"/>
          <text x="316" y="343" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1E293B">灯塔 L${lvl}</text>
        </g>
        <!-- 天台萤火虫灯笼 -->
        ${lanternDots}
        <!-- 标题角标 -->
        <rect x="14" y="14" width="144" height="28" rx="14" fill="#FFFFFF" opacity="0.92"/>
        <text x="86" y="32" text-anchor="middle" font-size="11" font-weight="700" fill="#1E293B">房间 ${esc(state.roomCode || "DEMO36")} · 共享地图</text>
        <!-- 6 个可点击地点 -->
        ${pins}
        <!-- 轻盈专属接驳光点 -->
        ${shuttleDots.join("")}
        <!-- 现实气候同步层 -->
        ${weatherOverlaySVG}
      </svg>`;
  }

  function buildRadarSVG() {
    const cx = 110, cy = 104, maxR = 64;
    const maxVal = Math.max(10, state.traits.curiosity, state.traits.empathy, state.traits.judgment);
    const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
    const pt = (r, angle) => `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
    const rings = [0.35, 0.7, 1].map((f) => `<polygon points="${angles.map((a) => pt(maxR * f, a)).join(" ")}" fill="none" stroke="rgba(30,41,59,0.1)" stroke-width="1.2"/>`).join("");
    const axes = angles.map((a) => {
      const end = pt(maxR, a).split(",");
      return `<line x1="${cx}" y1="${cy}" x2="${end[0]}" y2="${end[1]}" stroke="rgba(30,41,59,0.12)" stroke-width="1"/>`;
    }).join("");
    const vals = [state.traits.curiosity, state.traits.empathy, state.traits.judgment];
    const dataPts = vals.map((v, i) => pt(Math.max(14, (v / maxVal) * maxR), angles[i])).join(" ");
    const dots = vals.map((v, i) => {
      const p = pt(Math.max(14, (v / maxVal) * maxR), angles[i]).split(",");
      return `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${DATA.traits[i].color}" stroke="#FFFFFF" stroke-width="1.8"/>`;
    }).join("");
    return `
      <svg viewBox="0 0 220 190" width="210" height="182" aria-label="特质雷达图">
        ${rings}${axes}
        <polygon points="${dataPts}" fill="rgba(37, 99, 235, 0.18)" stroke="#2563EB" stroke-width="2.2"/>
        ${dots}
        <text x="110" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="#2563EB">好奇心 ${state.traits.curiosity}</text>
        <text x="184" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="#D97706">共情力 ${state.traits.empathy}</text>
        <text x="36" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">独立判断 ${state.traits.judgment}</text>
      </svg>`;
  }

  function getAchievedEndingId() {
    const { curiosity, empathy, judgment } = state.traits;
    if (curiosity >= empathy && curiosity >= judgment) return "explorer";
    if (empathy >= curiosity && empathy >= judgment) return "keeper";
    return "architect";
  }

  function totalUnreadBadge() {
    return (state.unreadChats.length || 0) + (liveData.unreadPostcards || 0) + (liveData.unreadGratitudes || 0);
  }

  function syncDockAndStatus() {
    const statusText = document.getElementById("statusRoomText");
    if (statusText) {
      const w = liveData.weather;
      const wMini = w ? ` · ${Math.round(w.temperature_c)}°${weatherIcon(w.condition, w.is_day)}` : "";
      statusText.textContent = state.roomCode ? `${state.roomCode}${wMini}` : `晴屿${wMini}`;
    }
    const statusDot = document.getElementById("statusDot");
    if (statusDot) {
      statusDot.style.setProperty("--my-beacon", state.avatarColor || state.draftColor || "#059669");
    }
    const dock = document.getElementById("phoneDock");
    if (!dock) return;
    if (!state.unlocked || state.currentView === "lock") {
      dock.classList.add("hidden");
      return;
    }
    dock.classList.remove("hidden");

    const mapIcon = {
      home: ICONS.home,
      map: ICONS.map,
      chat: ICONS.chat,
      relay: ICONS.relay,
      passport: ICONS.passport
    };
    Object.keys(mapIcon).forEach((k) => {
      const target = document.getElementById("dockIcon" + k.charAt(0).toUpperCase() + k.slice(1));
      if (target) target.innerHTML = mapIcon[k];
    });

    const activeNav = state.currentView === "chatThread" ? "chat" : (state.currentView === "feed" || state.currentView === "archive" ? "home" : state.currentView);
    dock.querySelectorAll(".dock-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === activeNav);
    });

    const badge = document.getElementById("dockChatBadge");
    if (badge) {
      const unread = totalUnreadBadge();
      badge.textContent = String(unread);
      badge.classList.toggle("hidden", unread <= 0);
    }
  }

  async function refreshRoomState() {
    if (!state.roomCode) return;
    try {
      const res = await apiFetch(`/api/rooms/${encodeURIComponent(state.roomCode)}/state?lang=${encodeURIComponent(langCode())}`);
      liveData.town = res.town;
      liveData.recentFeed = res.recentFeed || [];
      liveData.unreadPostcards = res.unreadPostcards || 0;
      liveData.unreadPostcardSenders = res.unreadPostcardSenders || [];
      liveData.unreadGratitudes = res.unreadGratitudes || 0;
      if (res.room) {
        state.roomTitle = res.room.title;
        state.isDemo = !!res.room.isDemo;
        if (res.room.cityKey) state.cityKey = res.room.cityKey;
        if (res.room.cityName) state.cityName = res.room.cityName;
        if (res.room.roomType) state.roomType = res.room.roomType;
        if (res.room.roomTypeLabel) state.roomTypeLabel = res.room.roomTypeLabel;
        if (res.room.roomTypeSubtitle) state.roomTypeSubtitle = res.room.roomTypeSubtitle;
        if (res.room.roomTypeGreeting) state.roomTypeGreeting = res.room.roomTypeGreeting;
      }
      if (res.weather) {
        liveData.weather = res.weather;
      }
      if (res.me) {
        state.nickname = res.me.nickname;
        state.avatarColor = res.me.avatarColor;
        state.badge = res.me.badge;
        state.residentId = res.me.id;
      }
      syncDockAndStatus();
    } catch (e) {
      if (e.status === 404) {
        state.roomCode = "";
        state.token = "";
        state.unlocked = false;
        state.currentView = "lock";
        saveState();
      }
    }
  }

  async function refreshForView(view) {
    if (!state.roomCode) return;
    try {
      await refreshRoomState();
      if (view === "relay") {
        const res = await apiFetch(`/api/rooms/${state.roomCode}/inventions?sort=${state.relaySort}`);
        liveData.inventions = res.inventions || [];
      } else if (view === "chat") {
        const [hlp, grt, cls, pcs, rsn] = await Promise.all([
          apiFetch(`/api/rooms/${state.roomCode}/help`),
          apiFetch(`/api/rooms/${state.roomCode}/gratitudes`),
          apiFetch(`/api/rooms/${state.roomCode}/classmates`),
          state.token ? apiFetch(`/api/rooms/${state.roomCode}/postcards`) : Promise.resolve({ inbox: [], sent: [] }),
          state.token ? apiFetch(`/api/rooms/${state.roomCode}/resonance`) : Promise.resolve({ resonances: [] })
        ]);
        liveData.helpNotes = hlp.notes || [];
        liveData.gratitudes = grt.gratitudes || [];
        liveData.myGratitudes = grt.myReceived || [];
        liveData.unreadGratitudes = grt.unreadCount || 0;
        liveData.classmates = cls.classmates || [];
        liveData.inbox = pcs.inbox || [];
        liveData.sent = pcs.sent || [];
        liveData.unreadPostcards = pcs.unreadCount || 0;
        liveData.resonances = rsn.resonances || [];
      } else if (view === "feed") {
        const res = await apiFetch(`/api/rooms/${state.roomCode}/feed`);
        liveData.allFeed = res.feed || [];
      } else if (view === "passport") {
        const [ybRes, ringRes, drfRes] = await Promise.all([
          apiFetch(`/api/rooms/${state.roomCode}/yearbook`),
          apiFetch(`/api/community/ring?lang=${encodeURIComponent(langCode())}`).catch(() => ({ ring: null })),
          apiFetch(`/api/community/drift?lang=${encodeURIComponent(langCode())}`).catch(() => ({ drifts: [] })),
          apiFetch(`/api/rooms/${state.roomCode}/agents`).catch(() => ({ agents: [] }))
        ]);
        liveData.yearbook = ybRes.yearbook || null;
        liveData.friendships = (ybRes.yearbook && ybRes.yearbook.friendships) || [];
        liveData.resonances = (ybRes.yearbook && ybRes.yearbook.resonances) || [];
        liveData.communityRing = ringRes.ring || null;
        liveData.driftNotes = drfRes.drifts || [];
      }
      syncDockAndStatus();
      render();
    } catch (e) {
      // silent fallback
    }
  }

  function navigate(view, opts) {
    if (view === "lock") {
      state.unlocked = false;
      state.currentView = "lock";
    } else {
      state.unlocked = true;
      state.currentView = view;
      if (opts && opts.npcId) {
        state.activeChatNpcId = opts.npcId;
        state.unreadChats = state.unreadChats.filter((id) => id !== opts.npcId);
      }
      if (opts && opts.chatTab) {
        state.chatTab = opts.chatTab;
      }
    }
    saveState();
    render();
    if (view !== "lock" && state.roomCode) {
      refreshForView(view);
    }
  }

  function topBarHTML(title, subtitle, rightHTML, backTarget) {
    return `
      <div class="app-topbar">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <button class="icon-chip-btn" data-action="back" data-target="${backTarget || "home"}" aria-label="返回">${ICONS.back}</button>
          <div class="app-topbar-title" style="min-width:0;">
            <h2>${esc(title)}</h2>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(subtitle)}</span>
          </div>
        </div>
        ${rightHTML || ""}
      </div>`;
  }

  function render() {
    const vp = document.getElementById("screenViewport");
    if (!vp) return;
    syncDockAndStatus();
    if (!state.unlocked || state.currentView === "lock") {
      vp.innerHTML = renderLockScreen();
    } else if (state.currentView === "home") {
      vp.innerHTML = renderHomeScreen();
    } else if (state.currentView === "map") {
      vp.innerHTML = renderMapScreen();
    } else if (state.currentView === "chat") {
      vp.innerHTML = renderClassHubScreen();
    } else if (state.currentView === "chatThread") {
      vp.innerHTML = renderChatThreadScreen();
    } else if (state.currentView === "relay") {
      vp.innerHTML = renderRelayScreen();
    } else if (state.currentView === "feed") {
      vp.innerHTML = renderFeedScreen();
    } else if (state.currentView === "archive") {
      vp.innerHTML = renderArchiveScreen();
    } else if (state.currentView === "passport") {
      vp.innerHTML = renderPassportScreen();
    } else {
      vp.innerHTML = renderHomeScreen();
    }
    bindViewEvents(vp);
  }

  /* 1. 极简“同班入住”锁屏页 */
  function renderLockScreen() {
    const hasSavedRoom = !!(state.roomCode && state.token && state.nickname);
    const colorsHTML = DATA.avatarColors.map((c) => `
      <button type="button" class="color-dot-btn ${state.draftColor === c.hex ? "active" : ""}" style="background:${c.hex};" data-pick-color="${c.hex}" aria-label="${esc(beaconColorName(c.hex))}"></button>`).join("");
    const badgesHTML = DATA.badges.map((b) => `
      <button type="button" class="badge-opt-btn ${state.draftBadge === b ? "active" : ""}" data-pick-badge="${b}" aria-label="徽章 ${b}">${b}</button>`).join("");

    if (hasSavedRoom) {
      return `
        <div class="lock-screen view-enter">
          <div class="lock-lang-row">
            <button type="button" class="lang-chip-btn" data-action="openLangPicker">🌐 ${esc(currentLangObj().label)}</button>
          </div>
          <div class="lock-top">
            <div class="lock-date">${esc(t("brand.badge"))}</div>
            <div class="lock-clock">${esc(DATA.meta.clockText)}</div>
            <p class="lock-greeting">${esc(DATA.meta.greeting)}</p>
          </div>

          <div class="lock-art-card">
            ${lockArtSVG()}
            <div class="lock-note">
              <div style="display:flex;align-items:center;gap:10px;">
                ${residentBadgeHTML(state.avatarColor, state.badge, false)}
                <div>
                  <strong>${safeSrv(state.nickname)} · 房间 ${esc(state.roomCode)}</strong>
                  <span>${safeSrv(state.roomTitle)} · 已逛 ${state.visited.length}/6 处</span>
                </div>
              </div>
              <span class="progress-chip">${esc(t("lock.welcomeBack"))}</span>
            </div>
          </div>

          <div>
            <button class="unlock-btn" data-action="resumeRoom">
              <span>${esc(t("lock.resume"))}</span>
              <span>→</span>
            </button>
            <div class="checkin-sub-actions" style="margin-top:10px;">
              <button class="soft-btn" type="button" data-action="switchRoom">${esc(t("lock.switchRoom"))}</button>
              <button class="soft-btn primary-tint" type="button" data-action="copyInvite">${esc(t("lock.copyInvite"))}</button>
            </div>
          </div>
        </div>`;
    }

    return `
      <div class="lock-screen view-enter" style="gap:12px;">
        <div class="lock-lang-row">
          <button type="button" class="lang-chip-btn" data-action="openLangPicker">🌐 ${esc(currentLangObj().label)}</button>
        </div>
        <div class="lock-top" style="margin-top:2px;">
          <div class="lock-date">${esc(t("brand.badge"))}</div>
          <div class="lock-clock" style="font-size:42px;margin:10px 0 6px;">${esc(DATA.meta.clockText)}</div>
          <p class="thesis-note">${esc(DATA.meta.greeting)}</p>
        </div>

        <div class="lock-art-card" style="margin:0;">
          ${lockArtSVG()}
        </div>

        <div class="checkin-card">
          <div class="checkin-title-row">
            <strong>${esc(t("lock.checkinTitle"))}</strong>
            <span>${esc(t("lock.checkinPill"))}</span>
          </div>
          <div class="checkin-field">
            <label for="checkinNickname">${esc(t("lock.nickLabel"))}</label>
            <input id="checkinNickname" class="text-input" maxlength="14" placeholder="${esc(t("lock.nickPlaceholder"))}" value="${esc(state.draftNickname)}" />
          </div>
          <div class="checkin-field">
            <label>${esc(t("lock.colorLabel"))}</label>
            <div class="color-picker-row">${colorsHTML}</div>
            <div class="beacon-picker-preview" style="--beacon:${esc(state.draftColor)};">
              <span class="beacon-ring-dot" style="--beacon:${esc(state.draftColor)};"></span>
              <span>${esc(t("lock.yourBeacon"))}: <strong>${esc(beaconColorName(state.draftColor))}</strong> · ${esc(t("lock.beaconHint"))}</span>
            </div>
            <div class="badge-picker-row" style="margin-top:2px;">${badgesHTML}</div>
          </div>
          <div class="checkin-field">
            <label>${esc(t("lock.roomTypeLabel"))}</label>
            <div class="room-type-grid">
              ${(DATA.roomTypes || []).map((rt) => `
                <button type="button" class="room-type-btn ${state.draftRoomType === rt.key ? "active" : ""}" data-pick-room-type="${esc(rt.key)}">
                  <strong>${rt.emoji} ${esc(roomTypeLabel(rt.key))}</strong>
                  <span>${esc(roomTypeSub(rt.key))}</span>
                </button>`).join("")}
            </div>
          </div>
          <div class="checkin-field">
            <label for="checkinCity">${esc(t("lock.cityLabel"))}</label>
            <select id="checkinCity" class="city-select">
              ${(DATA.weatherCities || []).map((c) => `<option value="${esc(c.key)}" ${state.draftCityKey === c.key ? "selected" : ""}>${esc(cityLabel(c))}</option>`).join("")}
            </select>
          </div>
          <div class="checkin-field">
            <label for="checkinRoomCode">${esc(t("lock.codeLabel"))}</label>
            <input id="checkinRoomCode" class="text-input room-code-input" maxlength="6" placeholder="AB12CD" value="${esc(state.draftRoomCode)}" />
          </div>
          <button class="unlock-btn" style="padding:13px 16px;font-size:15px;" data-action="joinRoom">
            <span>${esc(t("lock.enterBtn"))}</span>
            <span>→</span>
          </button>
          <div class="checkin-sub-actions">
            <button class="soft-btn primary-tint" type="button" data-action="createRoom">${esc(t("lock.createBtn"))}</button>
            <button class="soft-btn" type="button" data-action="joinDemo">${esc(t("lock.demoBtn"))}</button>
          </div>
        </div>
      </div>`;
  }

  /* 2. 桌面 Home */
  function renderHomeScreen() {
    const town = liveData.town;
    const warmth = town && town.warmth ? town.warmth : {
      tempC: 21.8, lighthouseLevel: 1, lighthousePct: 16, lighthouseLabel: "微光初亮", lighthouseDesc: "刚升起第一盏灯，等你们一起添柴火"
    };
    const totalResidents = town ? town.totalResidents : 1;
    const totalLoc = DATA.locations.length;
    const doneLoc = state.visited.length;
    const unread = totalUnreadBadge();
    const unlockedCards = state.unlockedJobs.length + state.unlockedObs.length;
    const latestEvt = liveData.recentFeed && liveData.recentFeed[0];
    const broadcastText = latestEvt ? `${latestEvt.title}` : "点开【同班】给朋友贴一张互助便利贴或送句谢谢吧！";

    return `
      <div class="home-screen view-enter">
        <!-- 流动气流 + 全班共绘天空灯塔 -->
        ${(() => {
          const sky = getActiveSkyMix();
          const sc0 = esc(sky.colors[0] || state.avatarColor || "#2563EB");
          const sc1 = esc(sky.colors[1] || sc0 || "#F97316");
          const orbs = (sky.beacons && sky.beacons.length ? sky.beacons : [{ avatarColor: state.avatarColor, nickname: state.nickname }]).slice(0, 7)
            .map((b, i) => `<span class="active-beacon-orb" style="--beacon:${esc(b.avatarColor)};animation-delay:${(i * 0.35).toFixed(2)}s;" title="${esc(b.nickname || "")} · ${esc(beaconColorName(b.avatarColor))}"></span>`).join("");
          return `
            <div class="home-breeze-wrap" style="--sky-a:${sc0};--sky-b:${sc1};">
              <svg class="home-breeze-svg" viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true">
                <path class="breeze-trail" d="M -10 26 Q 90 6, 190 28 T 370 18" fill="none" stroke="${sc0}" stroke-width="2.2" stroke-linecap="round" opacity="0.45"/>
                <path class="breeze-trail-slow" d="M -10 74 Q 110 92, 230 68 T 370 78" fill="none" stroke="${sc1}" stroke-width="1.8" stroke-linecap="round" opacity="0.38"/>
                <circle class="breeze-particle" cx="48" cy="22" r="2.6" fill="${sc0}" opacity="0.7"/>
                <circle class="breeze-particle" cx="215" cy="70" r="2.2" fill="${sc1}" opacity="0.65" style="animation-delay:1.4s;"/>
              </svg>
              <div class="lighthouse-card">
                <div class="lighthouse-svg-wrap">${lighthouseSVG(warmth.lighthouseLevel)}</div>
                <div class="lighthouse-meta">
                  <div class="lighthouse-head">
                    <strong>${esc(t("home.lighthouse"))} · ${esc(warmth.lighthouseLabel)}</strong>
                    <span class="warmth-temp-pill">${warmth.tempC}°C</span>
                  </div>
                  <div class="warmth-bar"><div class="warmth-bar-fill" style="width:${warmth.lighthousePct}%"></div></div>
                  <p class="lighthouse-desc">${esc(warmth.lighthouseDesc)} · ${esc(t("home.residents", { n: totalResidents }))}</p>
                </div>
              </div>
            </div>
            <div class="active-beacons-bar">
              <div class="active-beacons-dots">${orbs}</div>
              <span class="active-beacons-label">${esc(sky.label)}</span>
            </div>
            ${(() => {
              const w = currentWeather();
              const cls = w.is_day === false ? "is-night" : (w.condition === "rain" || w.condition === "storm" ? "is-rain" : "");
              return `<button type="button" class="live-weather-widget ${cls}" data-action="openCityPicker">
                <div class="lw-left">
                  <div class="lw-head">
                    <span>${weatherIcon(w.condition, w.is_day)} ${esc(t("home.weatherSync", { city: w.city_name }))}</span>
                    <span class="lw-tag">${esc(w.source === "live" ? t("home.weatherLive") : t("home.weatherFallback"))}</span>
                  </div>
                  <div class="lw-blurb">${esc(w.blurb)}</div>
                </div>
                <div class="lw-temp-box">
                  <span class="lw-temp">${Math.round(w.temperature_c)}°C</span>
                  <span class="lw-sub">${esc(w.condition_label)} · ${esc(t("home.wind"))} ${Math.round(w.wind_kmh || 0)}km/h</span>
                </div>
              </button>`;
            })()}`;
        })()}

        <!-- 班级广播条 -->
        <button class="broadcast-bar" data-nav-tile="feed">
          <span class="broadcast-tag">${esc(t("home.broadcast"))}</span>
          <span class="broadcast-text">${safeSrv(broadcastText)}</span>
          <span style="color:var(--ink-muted);font-size:12px;">›</span>
        </button>

        <!-- 6 个核心 App 图标 -->
        <div class="app-grid">
          <button class="app-tile" data-nav-tile="map">
            <div class="app-icon-box icon-map">
              ${ICONS.map}
              ${doneLoc < totalLoc ? `<span class="tile-badge">${totalLoc - doneLoc}</span>` : ""}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.map"))}</span>
          </button>

          <button class="app-tile" data-nav-tile="chat">
            <div class="app-icon-box icon-chat">
              ${ICONS.chat}
              ${unread > 0 ? `<span class="tile-badge">${unread}</span>` : ""}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.chat"))}</span>
          </button>

          <button class="app-tile" data-nav-tile="relay">
            <div class="app-icon-box icon-relay">
              ${ICONS.relay}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.relay"))}</span>
          </button>

          <button class="app-tile" data-nav-tile="feed">
            <div class="app-icon-box icon-feed">
              ${ICONS.feed}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.feed"))}</span>
          </button>

          <button class="app-tile" data-nav-tile="archive">
            <div class="app-icon-box icon-archive">
              ${ICONS.archive}
              ${unlockedCards > 0 ? `<span class="tile-badge" style="background:#059669;">${unlockedCards}</span>` : ""}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.archive"))}</span>
          </button>

          <button class="app-tile" data-nav-tile="passport">
            <div class="app-icon-box icon-passport">
              ${ICONS.passport}
            </div>
            <span class="app-tile-label">${esc(t("home.tile.passport"))}</span>
          </button>
        </div>

        <button class="home-tip-card" data-open-help="1">
          <div class="home-tip-text">
            <strong>${esc(t("home.tipTitle"))}</strong>
            <span>${esc(t("home.tipBody"))}</span>
          </div>
          <span class="home-tip-arrow">→</span>
        </button>

        <div class="invite-box">
          <div>
            <div style="font-size:11px;color:var(--ink-muted);font-weight:600;">${esc(roomTypeLabel(state.roomType))} · ${safeSrv(state.roomTitle)}</div>
            <div class="invite-code-big">${esc(state.roomCode || "DEMO36")}</div>
          </div>
          <button class="soft-btn primary-tint" type="button" data-action="copyInvite">${esc(t("home.inviteBtn"))}</button>
        </div>
      </div>`;
  }

  /* 3. 共享晴屿地图 */
  function renderMapScreen() {
    const done = state.visited.length;
    const town = liveData.town;
    const mood = town && town.mood ? town.mood : {
      skyLabel: "晴朗海风午后", bakeryLabel: "云朵烤炉预热中", rooftopLabel: "萤火虫灯笼待命"
    };
    const rows = DATA.locations.map((loc) => {
      const isDone = state.visited.includes(loc.id);
      const st = town && town.locations ? town.locations[loc.id] : null;
      const visitors = st ? st.visitors : 0;
      const majLabel = st && st.totalVotes > 0 ? `班里偏爱：${st.majorityLabel}` : "还没同学来过，你来当第一位！";
      return `
        <button class="loc-row ${isDone ? "done" : ""}" data-loc-id="${loc.id}">
          <div class="loc-badge-icon" style="background:${loc.softBg};">${loc.emoji}</div>
          <div class="loc-meta">
            <strong>${esc(locName(loc))}</strong>
            <span>${esc(loc.tagline)}</span>
            <div class="loc-class-stat">已有 ${visitors} 位同学路过 · ${esc(majLabel)}</div>
          </div>
          <span class="loc-status-tag ${isDone ? "tag-done" : "tag-new"}">${esc(isDone ? t("map.visited") : t("map.explore"))}</span>
        </button>`;
    }).join("");

    return `
      ${topBarHTML("晴屿地图", "大家的选择会一起改变这座小城", `<span class="progress-chip">${done}/6</span>`, "home")}
      <div class="map-screen view-enter">
        <div class="map-card">
          ${buildTownMapSVG()}
          <div class="map-legend">
            <div class="map-legend-group">
              <span class="legend-dot"><i style="background:#D97706;"></i>待探索</span>
              <span class="legend-dot"><i style="background:#059669;"></i>已打卡</span>
              <span class="legend-dot"><i style="background:#2563EB;"></i>同学人数</span>
            </div>
            <span>点任意图标出发</span>
          </div>
        </div>
        ${(() => {
          const sky = getActiveSkyMix();
          const sc0 = esc(sky.colors[0] || "#2563EB");
          const sc1 = esc(sky.colors[1] || sc0);
          return `<div class="sky-mix-bar" style="--sky-a:${sc0};--sky-b:${sc1};">
            <span style="display:inline-flex;align-items:center;gap:6px;"><span class="dual-aura-ring" style="--aura-a:${sc0};--aura-b:${sc1};"></span><strong>${esc(sky.label)}</strong></span>
            <span>${sky.activeCount || 1} 束光共绘</span>
          </div>`;
        })()}
        <div class="mood-chips-row">
          <span class="mood-chip">🌤 ${esc(mood.skyLabel)}</span>
          <span class="mood-chip">🥐 ${esc(mood.bakeryLabel)}</span>
          <span class="mood-chip">📻 ${esc(mood.rooftopLabel)}</span>
        </div>
        <div class="location-list">${rows}</div>
      </div>`;
  }

  /* 4. 同班与互助中心（搭把手 / 微光墙 / 同班信箱 / 小镇邻里） */
  function renderClassHubScreen() {
    const tab = state.chatTab || "help";
    const inboxBadge = (liveData.unreadPostcards || 0) + (liveData.unreadGratitudes || 0);
    const npcBadge = state.unreadChats.length;

    let bodyHTML = "";
    if (tab === "help") {
      bodyHTML = renderHelpTabHTML();
    } else if (tab === "gratitude") {
      bodyHTML = renderGratitudeTabHTML();
    } else if (tab === "classmates") {
      bodyHTML = renderClassmatesTabHTML();
    } else {
      bodyHTML = renderNpcListHTML();
    }

    return `
      ${topBarHTML("同班与互助", "搭把手、微光感谢与 2036 信箱", `<span class="progress-chip">${esc(state.roomCode)}</span>`, "home")}
      <div class="chat-screen view-enter">
        <div class="tab-switcher-4">
          <button class="tab-btn ${tab === "help" ? "active" : ""}" data-chat-tab="help">搭把手</button>
          <button class="tab-btn ${tab === "gratitude" ? "active" : ""}" data-chat-tab="gratitude">微光墙</button>
          <button class="tab-btn ${tab === "classmates" ? "active" : ""}" data-chat-tab="classmates">信箱${inboxBadge > 0 ? `<i class="mini-dot-badge"></i>` : ""}</button>
          <button class="tab-btn ${tab === "npc" ? "active" : ""}" data-chat-tab="npc">邻里${npcBadge > 0 ? `<i class="mini-dot-badge"></i>` : ""}</button>
        </div>
        ${bodyHTML}
      </div>`;
  }

  function renderHelpTabHTML() {
    const moodBtns = DATA.helpMoods.map((m) => `
      <button type="button" class="spark-chip" style="${state.draftHelpMood === m.key ? "background:var(--amber-soft);border-color:var(--amber);color:#92400E;" : ""}" data-help-mood="${m.key}">${m.emoji} ${esc(m.label)}</button>`).join("");
    const promptChips = DATA.helpPrompts.slice(0, 2).map((p) => `
      <button type="button" class="spark-chip" data-help-prompt="${esc(p)}">${esc(p)}</button>`).join("");

    const cards = liveData.helpNotes.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:6px 0;font-size:13px;color:var(--ink-muted);">还没有互助便利贴～写下第一个小愿望或小烦恼吧！</p></div>`
      : liveData.helpNotes.map((n) => {
          const repliesHTML = (n.replies || []).map((r) => `
            <div class="reply-item" style="--beacon:${esc(r.avatarColor || "#10B981")};"><strong>${esc(r.badge)} ${safeSrv(r.nickname)}</strong>${safeSrv(r.content)}</div>`).join("");
          return `
            <article class="help-card" style="--beacon:${esc(n.avatarColor || "#F97316")};">
              <div class="card-author-line">
                ${residentBadgeHTML(n.avatarColor, n.badge, true)}
                <div class="card-author-meta">
                  <strong>${safeSrv(n.nickname)}</strong>
                  <span>${esc(n.time)}</span>
                </div>
                <span class="feed-tag amber">${safeSrv(n.moodLabel)}</span>
              </div>
              <p class="card-body-text">${safeSrv(n.content)}</p>
              ${repliesHTML ? `<div class="help-replies">${repliesHTML}</div>` : ""}
              <form class="inline-reply-form help-mode" data-help-reply-form="${esc(n.id)}">
                <input type="text" maxlength="100" placeholder="写一句暖话或小点子…" />
                <button type="submit">我来帮一把</button>
              </form>
            </article>`;
        }).join("");

    return `
      <div class="composer-card">
        <h4>🤝 “搭把手”互助便利贴</h4>
        <div class="spark-chips">${moodBtns}</div>
        <div class="spark-chips">${promptChips}</div>
        <textarea class="spark-textarea" id="helpTextarea" maxlength="100" placeholder="遇到卡壳、有点郁闷，或想找同桌散步，都可以贴在这里…"></textarea>
        <div class="composer-row">
          <span style="font-size:11px;color:var(--ink-muted);">每次互助都会点亮海边灯塔</span>
          <button class="spark-save-btn" type="button" data-action="postHelp">贴上便利贴</button>
        </div>
      </div>
      ${cards}`;
  }

  function renderGratitudeTabHTML() {
    const others = liveData.classmates.filter((c) => !c.isMe);
    const cards = liveData.gratitudes.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:6px 0;font-size:13px;color:var(--ink-muted);">微光墙还空着～给同桌送一句“今天谢谢你”吧！</p></div>`
      : liveData.gratitudes.map((g) => `
          <article class="grat-card" style="--beacon:${esc(g.senderColor || "#10B981")};">
            <div class="card-author-line">
              ${residentBadgeHTML(g.senderColor, g.senderBadge, true)}
              <div class="card-author-meta">
                <strong>${safeSrv(g.senderNickname)} → ${safeSrv(g.recipientNickname)}</strong>
                <span>${esc(g.time)}${g.presetLabel ? ` · ${safeSrv(g.presetLabel)}` : ""}</span>
              </div>
              <span class="feed-tag sage">${safeSrv(g.tokenLabel)}</span>
            </div>
            <p class="card-body-text">“${safeSrv(g.message)}”</p>
          </article>`).join("");

    return `
      <div class="composer-card" style="background:linear-gradient(150deg,#FFFFFF 0%,#ECFDF5 100%);border-color:rgba(5,150,105,0.28);">
        <h4>✨ “谢谢你”微光墙 & 悄悄夸夸</h4>
        <p style="margin:0;font-size:12px;color:var(--ink-soft);line-height:1.5;">没有排名，只有看见。选一位同学送出“今天谢谢你”或“刚刚想到你”。</p>
        <div class="spark-chips">
          ${others.length === 0
            ? `<span style="font-size:12px;color:var(--ink-muted);">等第一位同班同学入住后就能互送微光啦～</span>`
            : others.slice(0, 6).map((c) => `<button type="button" class="spark-chip" data-open-gratitude="${esc(c.id)}" data-target-name="${esc(c.nickname)}" data-target-color="${esc(c.avatarColor)}">${esc(c.badge)} ${safeSrv(c.nickname)}</button>`).join("")}
        </div>
      </div>
      ${cards}`;
  }

  function renderClassmatesTabHTML() {
    const others = liveData.classmates.filter((c) => !c.isMe);
    const inboxHTML = liveData.inbox.length === 0
      ? `<div class="panel-card" style="text-align:center;padding:12px;"><span style="font-size:12.5px;color:var(--ink-muted);">收件箱还没有明信片，先去给同学寄一张吧～</span></div>`
      : liveData.inbox.map((pc) => {
          const aura = computePairAura(pc.senderColor, pc.recipientColor || state.avatarColor, pc.pairAura);
          return `
          <div class="inbox-card pair-aura-card ${pc.isRead ? "" : "unread"}" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};">
            <div class="card-author-line">
              ${residentBadgeHTML(pc.senderColor, pc.senderBadge, true)}
              <div class="card-author-meta">
                <strong>来自 ${safeSrv(pc.senderNickname)}</strong>
                <span>${esc(pc.time)}</span>
              </div>
              <span class="feed-tag sky">${safeSrv(pc.scentLabel)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="pair-aura-pill" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"><span class="dual-aura-ring" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"></span>${esc(aura.auraName)}</span>
            </div>
            <p class="card-body-text">${safeSrv(pc.message)}</p>
            ${pc.isRead ? "" : `<button class="soft-btn primary-tint" style="align-self:flex-end;padding:5px 11px;font-size:11.5px;" data-mark-pc-read="${esc(pc.id)}">收好这张明信片</button>`}
          </div>`;
        }).join("");

    const classmateRows = others.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:4px 0;font-size:12.5px;color:var(--ink-muted);">目前只有你住在这里，把房间码 <strong>${esc(state.roomCode)}</strong> 发到班级群吧！</p></div>`
      : others.map((c) => `
          <div class="classmate-card">
            <div class="classmate-top">
              ${residentBadgeHTML(c.avatarColor, c.badge, false)}
              <div class="card-author-meta">
                <strong style="display:flex;align-items:center;gap:6px;">
                  ${safeSrv(c.nickname)}
                  ${c.matchLabel ? `<span class="match-pill ${c.matchType}">${esc(c.matchLabel)}</span>` : ""}
                </strong>
                <span>${esc(c.dominantLabel)} · 已逛 ${c.visitedCount}/6 处</span>
              </div>
            </div>
            <div class="classmate-actions">
              <button class="soft-btn primary-tint" data-open-postcard="${esc(c.id)}" data-target-name="${esc(c.nickname)}" data-target-color="${esc(c.avatarColor)}">💌 寄 2036 明信片</button>
              <button class="soft-btn" data-open-gratitude="${esc(c.id)}" data-target-name="${esc(c.nickname)}" data-target-color="${esc(c.avatarColor)}" data-target-color="${esc(c.avatarColor)}">✨ 送句谢谢你</button>
            </div>
          </div>`).join("");

    return `
      <div class="section-subhead"><span>我的 2036 收件箱</span><span>${liveData.inbox.length} 封</span></div>
      ${inboxHTML}
      <div class="section-subhead" style="margin-top:6px;"><span>同班已入住居民</span><span>${others.length} 位同学</span></div>
      ${classmateRows}`;
  }

  function renderNpcListHTML() {
    const npcOrder = ["acheng", "xiaoman", "zhoujie", "linshu", "ale"];
    return npcOrder.map((npcId) => {
      const av = DATA.avatars[npcId];
      const thread = state.chatThreads[npcId] || [];
      const lastMsg = thread[thread.length - 1];
      const unread = state.unreadChats.includes(npcId);
      const pending = state.pendingChatReplies[npcId];
      const preview = pending && !pending.answered ? pending.message : (lastMsg ? lastMsg.text : "随时打个招呼～");
      return `
        <button class="chat-row" data-open-chat="${npcId}">
          <div class="chat-avatar">${avatarSVG(npcId)}</div>
          <div class="chat-row-body">
            <div class="chat-row-top">
              <strong>${esc(av.name)}</strong>
              <span>${pending && !pending.answered ? "新互动" : esc(av.role.split("·")[0].trim())}</span>
            </div>
            <div class="chat-preview">${esc(preview)}</div>
          </div>
          ${unread ? `<span class="unread-pill" aria-label="未读"></span>` : ""}
        </button>`;
    }).join("");
  }

  function renderChatThreadScreen() {
    const npcId = state.activeChatNpcId || "acheng";
    const av = DATA.avatars[npcId] || DATA.avatars.acheng;
    const thread = state.chatThreads[npcId] || [];
    const pending = state.pendingChatReplies[npcId];
    const messagesHTML = thread.map((m) => `
      <div class="msg-row ${m.from}">
        ${m.from === "npc" ? `<div class="msg-mini-avatar">${avatarSVG(npcId)}</div>` : ""}
        <div class="msg-bubble">${esc(m.text)}</div>
      </div>`).join("");

    let replyBox = `<div class="chat-reply-box"><div class="reply-done-note">去地图逛逛更多地方，${esc(av.name)}还会给你发新消息～</div></div>`;
    if (pending && !pending.answered) {
      replyBox = `
        <div class="chat-reply-box">
          <span class="chat-reply-label">选一句回复给${esc(av.name)}：</span>
          ${pending.replies.map((r, idx) => `<button class="reply-chip" data-chat-reply="${idx}" data-npc-id="${npcId}">${esc(r.label)}</button>`).join("")}
        </div>`;
    }
    return `
      <div class="chat-thread-wrap view-enter">
        ${topBarHTML(av.name, av.role, "", "chat")}
        <div class="chat-messages" id="chatMessagesBox">${messagesHTML}</div>
        ${replyBox}
      </div>`;
  }

  /* 5. 小发明接龙广场 */
  function renderRelayScreen() {
    const sparks = DATA.imaginationSparks.slice(0, 4).map((sp) => `
      <button class="spark-chip" type="button" data-relay-spark="${esc(sp)}">${esc(sp)}</button>`).join("");

    const cards = liveData.inventions.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:6px 0;font-size:13px;color:var(--ink-muted);">广场还在等第一个奇思妙想，快来开第一棒吧！</p></div>`
      : liveData.inventions.map((inv) => {
          const repliesHTML = (inv.replies || []).map((rep) => `
            <div class="reply-item" style="--beacon:${esc(rep.avatarColor || "#2563EB")};"><strong>${esc(rep.badge)} ${safeSrv(rep.nickname)}</strong>${safeSrv(rep.content)}</div>`).join("");
          return `
            <article class="relay-card" style="--beacon:${esc(inv.avatarColor || "#2563EB")};">
              <div class="card-author-line">
                ${residentBadgeHTML(inv.avatarColor, inv.badge, true)}
                <div class="card-author-meta">
                  <strong>${safeSrv(inv.nickname)}</strong>
                  <span>${esc(inv.time)} · 接龙 ${(inv.replies || []).length} 棒</span>
                </div>
                <button class="feed-action-btn ${inv.likedByMe ? "liked" : ""}" data-relay-like="${esc(inv.id)}">
                  <span>${inv.likedByMe ? "💡" : "☆"}</span>
                  <span>点亮 ${inv.likesCount}</span>
                </button>
              </div>
              <p class="card-body-text">“${safeSrv(inv.content)}”</p>
              ${repliesHTML ? `<div class="relay-replies">${repliesHTML}</div>` : ""}
              <form class="inline-reply-form" data-relay-reply-form="${esc(inv.id)}">
                <input type="text" maxlength="80" placeholder="接龙续写下一句脑洞…" />
                <button type="submit">接龙</button>
              </form>
            </article>`;
        }).join("");

    return `
      ${topBarHTML("接龙广场", "把同学的脑洞叠成一座更好玩的小城", `<span class="progress-chip">${liveData.inventions.length} 条</span>`, "home")}
      <div class="relay-screen view-enter">
        <div class="composer-card">
          <h4>${ICONS.spark} 给晴屿再加一项什么小发明？</h4>
          <div class="spark-chips">${sparks}</div>
          <textarea class="spark-textarea" id="relayTextarea" maxlength="80" placeholder="不用实用、不用完美，写下你的奇思妙想，让同学来接龙！"></textarea>
          <div class="composer-row" style="flex-wrap:wrap;">
            <label class="drift-optin-label">
              <input type="checkbox" id="relayShareDrift" />
              <span>🌬 随风飘向共同体星环（匿名，不带昵称和房间码）</span>
            </label>
            <button class="spark-save-btn" type="button" data-action="postInvention">发到接龙广场</button>
          </div>
        </div>
        <div class="feed-filter-row">
          <button class="filter-pill ${state.relaySort === "latest" ? "active" : ""}" data-relay-sort="latest">最新脑洞</button>
          <button class="filter-pill ${state.relaySort === "hot" ? "active" : ""}" data-relay-sort="hot">最多点亮</button>
        </div>
        ${cards}
      </div>`;
  }

  /* 6. 晴屿快讯（融合班级实时动态） */
  function renderFeedScreen() {
    const roomItems = (liveData.allFeed.length ? liveData.allFeed : liveData.recentFeed).map((it) => Object.assign({}, it, { isRoomEvent: true, isDynamic: true }));
    const myItems = [...state.feedPatches].reverse().map((it) => Object.assign({}, it, { isDynamic: true }));
    const baseItems = DATA.initialFeed.map((it) => Object.assign({}, it, { isDynamic: false }));
    const allItems = roomItems.concat(myItems).concat(baseItems);

    const filtered = state.feedFilter === "saved"
      ? allItems.filter((it) => state.savedFeeds.includes(it.id))
      : state.feedFilter === "room"
        ? roomItems
        : state.feedFilter === "dynamic"
          ? myItems
          : allItems;

    const cards = filtered.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:6px 0;font-size:13px;color:var(--ink-muted);">这里还没有内容哦～去逛逛地图或跟同学互动吧！</p></div>`
      : filtered.map((item) => {
          const liked = state.likedFeeds.includes(item.id);
          const saved = state.savedFeeds.includes(item.id);
          return `
            <article class="feed-card ${item.isDynamic ? "dynamic" : ""}">
              <div class="feed-card-head">
                <div class="feed-author">
                  <span class="feed-tag ${esc(item.tagColor || "sky")}">${safeSrv(item.tag)}</span>
                  <span class="feed-author-name">${safeSrv(item.author)}</span>
                </div>
                <span class="feed-time">${esc(item.time)}</span>
              </div>
              <h3 class="feed-title">${safeSrv(item.title)}</h3>
              <p class="feed-body">${safeSrv(item.body)}</p>
              <div class="feed-actions">
                <button class="feed-action-btn ${liked ? "liked" : ""}" data-feed-like="${esc(item.id)}">
                  <span>${liked ? "♥" : "♡"}</span>
                  <span>${liked ? "已赞" : "点赞"}</span>
                </button>
                <button class="feed-action-btn ${saved ? "saved" : ""}" data-feed-save="${esc(item.id)}">
                  <span>${saved ? "★" : "☆"}</span>
                  <span>${saved ? "已收藏" : "收藏"}</span>
                </button>
              </div>
            </article>`;
        }).join("");

    return `
      ${topBarHTML("晴屿快讯", "同班共居动态与小镇日常", `<span class="progress-chip">${allItems.length} 条</span>`, "home")}
      <div class="feed-screen view-enter">
        <div class="feed-filter-row">
          <button class="filter-pill ${state.feedFilter === "all" ? "active" : ""}" data-feed-filter="all">全部动态</button>
          <button class="filter-pill ${state.feedFilter === "room" ? "active" : ""}" data-feed-filter="room">同班动态 (${roomItems.length})</button>
          <button class="filter-pill ${state.feedFilter === "dynamic" ? "active" : ""}" data-feed-filter="dynamic">我的触发 (${myItems.length})</button>
          <button class="filter-pill ${state.feedFilter === "saved" ? "active" : ""}" data-feed-filter="saved">已收藏 (${state.savedFeeds.length})</button>
        </div>
        ${cards}
      </div>`;
  }

  /* 7. 图鉴档案（含 6 项真实科技里程碑） */
  function renderArchiveScreen() {
    const tab = state.archiveTab || "jobs";
    const isJobs = tab === "jobs";
    const isMs = tab === "milestones";
    const list = isMs ? (DATA.archiveMilestones || []) : (isJobs ? DATA.archiveJobs : DATA.archiveObs);
    const unlockedSet = isJobs ? state.unlockedJobs : state.unlockedObs;
    const cards = list.map((card) => {
      const unlocked = isMs ? true : unlockedSet.includes(card.id);
      return `
        <button class="collect-card ${unlocked ? "" : "locked"}" data-archive-id="${card.id}" data-archive-type="${tab}">
          <div class="collect-icon" style="background:${unlocked ? card.color : "#E2E8F0"};color:${unlocked ? card.textColor : "#64748B"};">
            ${unlocked ? card.emoji : "🔒"}
          </div>
          <strong>${unlocked ? esc(isMs ? msField(card, "title") : card.title) : esc(t("archive.locked"))}</strong>
          <span>${unlocked ? esc(isMs ? msField(card, "sub") : card.subtitle) : esc(t("archive.lockedHint"))}</span>
          ${isMs && card.tag ? `<span class="milestone-tag">${esc(msField(card, "tag"))}</span>` : ""}
        </button>`;
    }).join("");

    return `
      ${topBarHTML(t("archive.title"), t("archive.subtitle"), `<span class="progress-chip">${state.unlockedJobs.length + state.unlockedObs.length + (DATA.archiveMilestones || []).length}/18</span>`, "home")}
      <div class="archive-screen view-enter">
        <div class="tab-switcher-3">
          <button class="tab-btn ${tab === "jobs" ? "active" : ""}" data-archive-tab="jobs">${esc(t("archive.tabJobs"))} (${state.unlockedJobs.length}/6)</button>
          <button class="tab-btn ${tab === "obs" ? "active" : ""}" data-archive-tab="obs">${esc(t("archive.tabObs"))} (${state.unlockedObs.length}/6)</button>
          <button class="tab-btn ${tab === "milestones" ? "active" : ""}" data-archive-tab="milestones">${esc(t("archive.tabMs"))}</button>
        </div>
        <div class="card-grid">${cards}</div>
      </div>`;
  }

  /* 8. 居民护照、双人搭档纪念卡 & 我们班的晴屿档案 */
  function renderPassportScreen() {
    const visitedCount = state.visited.length;
    const completedAll = visitedCount >= DATA.locations.length;
    const achievedId = getAchievedEndingId();
    const displayEndingId = state.selectedEndingId || achievedId;
    const ending = DATA.endings.find((e) => e.id === displayEndingId) || DATA.endings[0];
    const yb = liveData.yearbook;
    const friendships = liveData.friendships || [];

    const maxTrait = Math.max(10, state.traits.curiosity, state.traits.empathy, state.traits.judgment);
    const bars = DATA.traits.map((t) => {
      const val = state.traits[t.key];
      const w = Math.min(100, Math.round((val / maxTrait) * 100));
      return `
        <div class="trait-bar-row">
          <div class="trait-bar-head">
            <span style="color:${t.color};">${esc(t.label)}</span>
            <span>${val} · <span style="font-weight:500;color:var(--ink-muted);">${esc(t.desc)}</span></span>
          </div>
          <div class="trait-track"><div class="trait-fill ${t.fillClass}" style="width:${w}%"></div></div>
        </div>`;
    }).join("");

    const resCardsHTML = (liveData.resonances || []).length === 0
      ? `<p style="margin:0;font-size:12.5px;color:var(--ink-muted);line-height:1.55;">多逛几个地图地标或寄张气味胶囊，晴屿会悄悄帮你感应同频同类。</p>`
      : (liveData.resonances || []).map((r) => {
          const aura = computePairAura(state.avatarColor, r.partnerColor, r.pairAura);
          return `
          <div class="resonance-card pair-aura-card" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};">
            <div class="friendship-head">
              ${residentBadgeHTML(r.partnerColor, r.partnerBadge, true)}
              <div style="flex:1;min-width:0;">
                <div class="resonance-label">✨ ${esc(r.resonanceLabel)}</div>
                <div style="font-size:11.5px;color:var(--ink-muted);">${safeSrv(r.partnerNickname)} · 量子同频感应</div>
              </div>
              <span class="pair-aura-pill" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"><span class="dual-aura-ring" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"></span>${esc(aura.auraName)}</span>
            </div>
            <p class="resonance-reason">${esc(r.reason)}</p>
            <button class="soft-btn" style="background:#FFFFFF;border-color:rgba(79,70,229,0.25);color:#3730A3;" data-open-postcard="${esc(r.partnerId)}" data-target-name="${esc(r.partnerNickname)}" data-target-color="${esc(r.partnerColor)}" data-whisper="${esc(r.whisperDraft)}" data-scent="${esc(r.scentSuggest)}">🔒 发送同频暗号（私密）</button>
          </div>`;
        }).join("");

    const pairCardsHTML = friendships.length === 0
      ? `<p style="margin:0;font-size:12.5px;color:var(--ink-muted);line-height:1.55;">和同班同学互寄明信片、在【搭把手】帮一把、接龙脑洞或送出“谢谢你”，就会解锁专属的双人搭档纪念卡哦。</p>`
      : friendships.map((f) => {
          const aura = computePairAura(state.avatarColor, f.partnerColor, f.pairAura);
          return `
          <div class="friendship-card pair-aura-card" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};">
            <div class="friendship-head">
              ${residentBadgeHTML(f.partnerColor, f.partnerBadge, true)}
              <div style="flex:1;min-width:0;">
                <div class="friendship-title">${esc(f.emoji)} ${esc(f.title)}</div>
                <div style="font-size:11.5px;color:var(--ink-muted);">我和 ${safeSrv(f.partnerNickname)} · ${esc(f.lastTime)}</div>
              </div>
              <span class="pair-aura-pill" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"><span class="dual-aura-ring" style="--aura-a:${esc(aura.colorA)};--aura-b:${esc(aura.colorB)};"></span>${esc(aura.auraName)}</span>
            </div>
            <p class="friendship-summary">${esc(f.summary)}</p>
          </div>`;
        }).join("");

    const ybHTML = yb ? `
      <div class="stats-mini-row">
        <div class="stat-mini"><strong>${yb.totalResidents}</strong><span>入住同学</span></div>
        <div class="stat-mini"><strong>${yb.exploredResidents}</strong><span>已逛地图</span></div>
        <div class="stat-mini"><strong>${yb.warmth ? yb.warmth.tempC : 22}°C</strong><span>共居温度</span></div>
      </div>
      <p style="margin:0;font-size:12.5px;color:var(--ink-soft);line-height:1.55;">
        和 <strong>${yb.sameMindCount}</strong> 位同学是「同款脑洞」，和 <strong>${yb.complementCount}</strong> 位同学是「互补搭档」。
        ${yb.warmth ? `目前全班一起完成了 ${yb.warmth.counts.helpReplies} 次搭把手互助、${yb.warmth.counts.gratitudes} 句微光感谢、${yb.warmth.counts.postcards} 张气味明信片。` : ""}
      </p>
      ${yb.favoriteJobs && yb.favoriteJobs.length ? `
        <div class="job-pill-list">
          ${yb.favoriteJobs.map((j) => `<span class="job-pill">✨ ${esc(j.title)}（${j.count}）</span>`).join("")}
        </div>` : ""}
    ` : `<p style="margin:0;font-size:12.5px;color:var(--ink-muted);">正在汇集我们班的晴屿记忆…</p>`;

    const ideaQuote = state.customInvention
      ? `<div class="postcard-idea-quote"><span>我给晴屿添的小发明</span>“${esc(state.customInvention)}”</div>`
      : `<div class="postcard-idea-quote"><span>还没写下你的小发明哦</span>在下方写一条脑洞，会自动发布到接龙广场并印在这张明信片上～</div>`;

    return `
      ${topBarHTML(t("passport.title"), t("passport.subtitle"), `<span class="progress-chip">${visitedCount}/6</span>`, "home")}
      <div class="passport-screen view-enter">
        <div class="passport-hero">
          <div class="passport-top">
            <span class="passport-id">ROOM · ${esc(state.roomCode)}</span>
            <span style="font-size:12px;font-weight:700;color:var(--sage);">${completedAll ? "✨ 已获纪念邮戳" : "漫步进行中"}</span>
          </div>
          <div style="display:flex;align-items:center;gap:12px;">
            ${residentBadgeHTML(state.avatarColor, state.badge, false)}
            <div>
              <h3 style="margin:0;display:flex;align-items:center;gap:6px;">${safeSrv(state.nickname)} <span class="beacon-chip" style="--beacon:${esc(state.avatarColor)};"><span class="beacon-ring-dot" style="--beacon:${esc(state.avatarColor)};width:7px;height:7px;"></span>${esc(beaconColorName(state.avatarColor))}</span></h3>
              <p style="margin:2px 0 0;">${safeSrv(state.roomTitle)} · 2036 居民</p>
            </div>
          </div>
          <button class="soft-btn primary-tint" type="button" data-action="copyInvite">一键复制邀请话术 & ?room=${esc(state.roomCode)} 链接</button>
        </div>

        <!-- 量子感应 · 同频同类 -->
        <div class="panel-card">
          <h4>🔮 ${esc(t("passport.resonanceTitle"))}</h4>
          ${resCardsHTML}
        </div>

        <!-- 双人搭档纪念卡（仅双方可见） -->
        <div class="panel-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <h4 style="margin:0;">🤝 ${esc(t("passport.pairTitle"))}</h4>
            <span class="private-pill">🔒 ${esc(t("chat.privateOnlyPair"))}</span>
          </div>
          ${pairCardsHTML}
        </div>

        <!-- 人类共同体微光星环 & 跨城漂流慢信 -->
        ${(() => {
          const ring = liveData.communityRing;
          const cities = (ring && ring.cities) ? ring.cities : [];
          const totalLights = ring ? ring.totalLights : 6;
          const orbNodes = cities.map((c, idx) => {
            const frac = cities.length > 1 ? idx / (cities.length - 1) : 0.5;
            const x = (38 + frac * 284).toFixed(1);
            const y = (96 - Math.sin(frac * Math.PI) * 52).toFixed(1);
            const clr = esc(c.beaconColor || "#2563EB");
            return `<g>
              <circle cx="${x}" cy="${y}" r="11" fill="${clr}" opacity="0.28"/>
              <circle cx="${x}" cy="${y}" r="5" fill="${clr}" stroke="#FFFFFF" stroke-width="1.3"/>
              <text x="${x}" y="${(Number(y) + 18).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#E2E8F0">${esc(c.cityName)}</text>
            </g>`;
          }).join("");
          const cityChips = cities.map((c) => `<span class="ring-city-chip"><i style="background:${esc(c.beaconColor)};"></i>${esc(c.cityName)} ${Math.round(c.temperatureC)}°${weatherIcon(c.condition, c.isDay)}</span>`).join("");
          const driftItems = (liveData.driftNotes || []).slice(0, 6).map((d) => `
            <div class="drift-item" style="--beacon:${esc(d.beaconColor || "#2563EB")};">
              <div class="drift-meta"><strong>${esc(d.cityName)} · 匿名慢信</strong><span>${esc(d.time)}</span></div>
              <p class="drift-content">${safeSrv(d.content)}</p>
            </div>`).join("");
          return `
            <div class="community-ring-card">
              <h4><span>🌏 ${esc(t("passport.ringTitle"))}</span><span style="font-size:11px;font-weight:600;color:#93C5FD;">${esc(t("passport.ringLights", { n: totalLights }))}</span></h4>
              <p class="ring-sub">${esc(t("passport.ringSub"))}</p>
              <div class="ring-svg-wrap">
                <svg viewBox="0 0 360 128" width="100%" aria-label="地球光色星环">
                  <defs>
                    <linearGradient id="earthArc" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.3"/>
                      <stop offset="50%" stop-color="#FDE68A" stop-opacity="0.5"/>
                      <stop offset="100%" stop-color="#A78BFA" stop-opacity="0.35"/>
                    </linearGradient>
                  </defs>
                  <path d="M 10 112 Q 180 18 350 112" fill="none" stroke="url(#earthArc)" stroke-width="2.5" stroke-dasharray="6 5"/>
                  <ellipse cx="180" cy="145" rx="200" ry="48" fill="#1D4ED8" opacity="0.35"/>
                  ${orbNodes}
                </svg>
              </div>
              <div class="ring-city-chips">${cityChips}</div>
              <div class="drift-list">${driftItems || '<span style="font-size:11.5px;color:#CBD5E1;">暂时还没有漂流慢信，寄出第一条匿名微光吧～</span>'}</div>
              <form class="inline-reply-form" id="driftNoteForm" style="margin-top:2px;">
                <input type="text" id="driftInput" maxlength="90" placeholder="${esc(t("passport.driftPlaceholder"))}" style="background:rgba(255,255,255,0.95);color:#1E293B;" />
                <button type="submit">${esc(t("passport.driftBtn"))}</button>
              </form>
            </div>`;
        })()}

        <!-- 我们班的晴屿档案 -->
        <div class="panel-card">
          <h4>🏫 ${esc(roomTypeLabel(state.roomType))} · ${esc(t("passport.archiveTitle"))}</h4>
          ${ybHTML}
        </div>

        <!-- 个人奇想输入框（同步发到接龙广场） -->
        <div class="spark-card">
          <h4>${ICONS.spark} 我给晴屿加一项小发明</h4>
          <p>写完后会自动发布到同班【接龙广场】，也会印在你的纪念明信片上！</p>
          <textarea class="spark-textarea" id="sparkTextarea" maxlength="80" placeholder="例如：一双踩水洼会自动画彩虹的帆布鞋……">${esc(state.customInvention)}</textarea>
          <button class="spark-save-btn" type="button" data-action="saveSpark">发布并印上明信片</button>
        </div>

        <!-- 个人特质 -->
        <div class="panel-card">
          <h4>我的晴屿特质分布</h4>
          <div class="radar-wrap">${buildRadarSVG()}</div>
          ${bars}
        </div>

        <!-- 纪念明信片结局 -->
        <div class="panel-card">
          <h4>${completedAll ? "专属纪念明信片（可切换预览）" : "纪念明信片预览（逛完 6 处正式解锁）"}</h4>
          <div class="ending-switch-row">
            ${DATA.endings.map((e) => `<button class="ending-chip ${e.id === ending.id ? "active" : ""}" data-ending-select="${e.id}">${esc(e.title)}</button>`).join("")}
          </div>
          <div class="postcard-card">
            <div class="postcard-banner ${ending.cssClass}">
              <span>${esc(ending.badge)}</span>
              <h3>${esc(ending.title)}</h3>
              <p>${esc(ending.subtitle)}</p>
            </div>
            <div class="postcard-body">
              ${esc(ending.body)}
              ${ideaQuote}
              <div class="postcard-stamp-row">
                <span>近地轨道驿站转寄 · 晴屿邮戳 2036.05.14</span>
                <span>${completedAll ? "已正式达成" : `还差 ${6 - visitedCount} 处地标`}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- v3.1 Open Agent / CLI 驿站 -->
        <div class="panel-card">
          <h4>🤖 ${esc(t("agent.title"))}</h4>
          <p style="margin:0 0 6px;font-size:12px;color:var(--ink-soft);line-height:1.5;">${esc(t("agent.sub"))}</p>
          <div class="agent-links-row">
            <a class="agent-link-pill" href="/.well-known/agent.json" target="_blank" rel="noopener">agent.json</a>
            <a class="agent-link-pill" href="/openapi.json" target="_blank" rel="noopener">openapi.json</a>
            <a class="agent-link-pill" href="/mcp/tools.json" target="_blank" rel="noopener">mcp/tools.json</a>
          </div>
          <div class="agent-reg-row">
            <select id="agentVendorSelect" aria-label="Agent vendor">
              <option value="gemini-agent">gemini-agent</option>
              <option value="claude-duet">claude-duet</option>
              <option value="chatgpt-dot">chatgpt-dot</option>
              <option value="meta-muse">meta-muse</option>
              <option value="grok-bot">grok-bot</option>
              <option value="local-cli">local-cli</option>
              <option value="custom-agent">custom-agent</option>
            </select>
            <button type="button" class="soft-btn primary-tint" data-action="registerAgent">${esc(t("agent.registerBtn"))}</button>
          </div>
          ${liveData.lastIssuedAgent ? `
            <div class="agent-token-box">
              <div style="color:#93C5FD;margin-bottom:4px;">${esc(t("agent.tokenReady"))}</div>
              <div>${esc(liveData.lastIssuedAgent.token)}</div>
              <div style="margin-top:6px;color:#CBD5E1;">python3 qingyu_cli.py --base-url ${esc(window.location.origin)} --token ${esc(liveData.lastIssuedAgent.token)} feed --lang ${esc(langCode())}</div>
              <button type="button" class="soft-btn" style="margin-top:6px;padding:4px 9px;font-size:11px;" data-action="copyAgentCli">${esc(t("agent.copyCli"))}</button>
            </div>` : ""}
          <div class="agent-list">
            ${(liveData.agents || []).length === 0
              ? `<span style="font-size:12px;color:var(--ink-muted);">${esc(t("agent.empty"))}</span>`
              : (liveData.agents || []).map((ag) => `
                <div class="agent-row">
                  <div class="agent-row-meta">
                    <span class="beacon-ring-dot" style="--beacon:${esc(ag.beaconColor || "#2563EB")};width:8px;height:8px;flex-shrink:0;"></span>
                    <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ag.displayName)}</strong>
                    <span style="font-size:11px;color:var(--ink-muted);">via ${esc(ag.vendorLabel)}</span>
                  </div>
                  <button type="button" class="agent-revoke-btn" data-revoke-agent="${esc(ag.agentId)}">${esc(t("agent.revokeBtn"))}</button>
                </div>`).join("")}
          </div>
        </div>

        <button class="soft-btn" type="button" data-action="openLangPicker">🌐 ${esc(t("passport.switchLang"))} (${esc(currentLangObj().label)})</button>
        <button class="soft-btn" type="button" data-action="switchRoom">${esc(t("lock.switchRoom"))}</button>
        <button class="reset-btn" type="button" data-action="askReset">${esc(t("passport.resetBtn"))}</button>
      </div>`;
  }

  function openSheet(html) {
    const overlay = document.getElementById("sheetOverlay");
    const panel = document.getElementById("sheetPanel");
    if (!overlay || !panel) return;
    panel.innerHTML = `<div class="sheet-handle"></div>${html}`;
    overlay.classList.remove("hidden");
  }

  function closeSheet() {
    const overlay = document.getElementById("sheetOverlay");
    if (overlay) overlay.classList.add("hidden");
  }

  /* 寄 2036 气味明信片弹窗 */
  function openPostcardComposer(recipientId, recipientName, presetDraft, presetScent, recipientColor) {
    let selectedScent = presetScent || (liveData.weather && liveData.weather.scent_suggest) || "sea_mint";
    let draftText = presetDraft || "";
    const renderForm = () => {
      openSheet(`
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
          <h3 class="story-title" style="margin:0;">寄一张 2036 私密明信片</h3>
          <span class="private-pill">🔒 不上公共快讯</span>
        </div>
        <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 12px;">收信人：<strong>${safeSrv(recipientName)}</strong> · 仅你们两人可见，悄悄点亮海边灯塔</p>
        <div class="scent-grid" style="margin-bottom:12px;">
          ${DATA.scentTags.map((s) => `<button type="button" class="scent-btn ${selectedScent === s.key ? "active" : ""}" data-scent-pick="${s.key}">${s.emoji} ${esc(s.label)}</button>`).join("")}
        </div>
        <textarea class="spark-textarea" id="pcMessage" maxlength="120" placeholder="写一句悄悄话或同频暗号…">${esc(draftText)}</textarea>
        <button class="primary-action-btn" style="margin-top:12px;" id="pcSendBtn">封进香气并寄出</button>
      `);
      const panel = document.getElementById("sheetPanel");
      panel.querySelectorAll("[data-scent-pick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedScent = btn.dataset.scentPick;
          draftText = document.getElementById("pcMessage") ? document.getElementById("pcMessage").value : draftText;
          renderForm();
        });
      });
      const sendBtn = document.getElementById("pcSendBtn");
      if (sendBtn) {
        sendBtn.addEventListener("click", async () => {
          const msg = (document.getElementById("pcMessage").value || "").trim();
          if (!msg) return showToast("先写一句短话再寄出吧～");
          try {
            const res = await apiFetch(`/api/rooms/${state.roomCode}/postcards`, {
              method: "POST",
              body: { recipientId, scentTag: selectedScent, message: msg }
            });
            if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
            closeSheet();
            const pcAura = computePairAura(state.avatarColor, recipientColor || (res.postcard && res.postcard.recipientColor));
            triggerAirflowRibbon(pcAura.colorA, pcAura.colorB, `${pcAura.auraName} · 明信片已起风`);
            showToast("明信片已顺着海风寄出，灯塔变暖啦！", pcAura.colorB);
            refreshForView("chat");
          } catch (e) {
            showToast(e.message);
          }
        });
      }
    };
    renderForm();
  }

  /* 发送“今天谢谢你 / 刚刚想到你”弹窗 */
  function openGratitudeComposer(recipientId, recipientName, recipientColor) {
    let tokenType = "thanks";
    let preset = DATA.gratitudePresets[0];
    const renderForm = () => {
      openSheet(`
        <h3 class="story-title" style="margin-bottom:4px;">点亮一句微光给 ${safeSrv(recipientName)}</h3>
        <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;">不用等大事发生，被认真记住的每一刻都很有温度。</p>
        <div class="tab-switcher" style="margin-bottom:10px;">
          <button type="button" class="tab-btn ${tokenType === "thanks" ? "active" : ""}" data-grt-type="thanks">今天谢谢你</button>
          <button type="button" class="tab-btn ${tokenType === "thinking" ? "active" : ""}" data-grt-type="thinking">刚刚想到你</button>
        </div>
        <div class="spark-chips" style="margin-bottom:10px;">
          ${DATA.gratitudePresets.map((p) => `<button type="button" class="spark-chip" style="${preset === p ? "background:var(--sage-soft);border-color:var(--sage);color:#065F46;" : ""}" data-grt-preset="${esc(p)}">${esc(p)}</button>`).join("")}
        </div>
        <textarea class="spark-textarea" id="grtMessage" maxlength="100" placeholder="再补充一句心里话吧…">${esc(preset)}</textarea>
        <button class="primary-action-btn" style="margin-top:12px;background:var(--sage);" id="grtSendBtn">送到微光墙与 TA 的信箱</button>
      `);
      const panel = document.getElementById("sheetPanel");
      panel.querySelectorAll("[data-grt-type]").forEach((btn) => {
        btn.addEventListener("click", () => { tokenType = btn.dataset.grtType; renderForm(); });
      });
      panel.querySelectorAll("[data-grt-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          preset = btn.dataset.grtPreset;
          const ta = document.getElementById("grtMessage");
          if (ta) ta.value = preset;
          renderForm();
        });
      });
      const sendBtn = document.getElementById("grtSendBtn");
      if (sendBtn) {
        sendBtn.addEventListener("click", async () => {
          const msg = (document.getElementById("grtMessage").value || "").trim();
          if (!msg) return showToast("先写一句话再送出吧～");
          try {
            const res = await apiFetch(`/api/rooms/${state.roomCode}/gratitudes`, {
              method: "POST",
              body: { recipientId, tokenType, presetLabel: preset, message: msg }
            });
            if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
            closeSheet();
            const gAura = computePairAura(state.avatarColor, recipientColor || "#10B981");
            triggerAirflowRibbon(gAura.colorA, gAura.colorB, `${gAura.auraName} · 微光已送达`);
            showToast("已点亮微光墙，灯塔更亮啦！", gAura.colorB);
            refreshForView("chat");
          } catch (e) {
            showToast(e.message);
          }
        });
      }
    };
    renderForm();
  }

  /* 故事播放器（显示班级投票比例） */
  function openLocationStory(locId, stepIdx, feedbackText) {
    const loc = DATA.locations.find((l) => l.id === locId);
    if (!loc) return;
    const idx = stepIdx || 0;
    const step = loc.steps[idx];
    const dots = loc.steps.map((_, i) => `<div class="story-step-dot ${i <= idx ? "active" : ""}"></div>`).join("");
    const av = DATA.avatars[loc.npcId] || DATA.avatars.grid;
    const st = liveData.town && liveData.town.locations ? liveData.town.locations[locId] : null;
    const voteHint = (idx === 0 && st && st.totalVotes > 0)
      ? `<div class="mood-chip" style="margin-bottom:10px;display:inline-block;">班里当前：选项一 ${st.votes[0]} 票 · 选项二 ${st.votes[1]} 票</div>`
      : "";

    if (!step) {
      const firstVisit = !state.visited.includes(loc.id);
      if (firstVisit) state.visited.push(loc.id);
      const unlockedList = [];
      if (!state.unlockedJobs.includes(loc.unlockJobId)) {
        state.unlockedJobs.push(loc.unlockJobId);
        const job = DATA.archiveJobs.find((j) => j.id === loc.unlockJobId);
        if (job) unlockedList.push(`新职业：${job.title}`);
      }
      if (!state.unlockedObs.includes(loc.unlockObsId)) {
        state.unlockedObs.push(loc.unlockObsId);
        const obs = DATA.archiveObs.find((o) => o.id === loc.unlockObsId);
        if (obs) unlockedList.push(`观察卡：${obs.title}`);
      }
      if (loc.chatTrigger && firstVisit) {
        const npcId = loc.chatTrigger.npcId;
        state.pendingChatReplies[npcId] = { message: loc.chatTrigger.message, replies: loc.chatTrigger.replies, answered: false };
        state.chatThreads[npcId] = state.chatThreads[npcId] || [];
        state.chatThreads[npcId].push({ from: "npc", text: loc.chatTrigger.message });
        if (!state.unreadChats.includes(npcId)) state.unreadChats.push(npcId);
      }
      saveState();
      syncDockAndStatus();

      const allDone = state.visited.length >= DATA.locations.length;
      openSheet(`
        <div class="story-header">
          <div class="loc-badge-icon" style="background:${loc.softBg};">${loc.emoji}</div>
          <div>
            <span class="story-place-pill">${allDone ? "全部地标探索完成！" : "地标打卡完成"}</span>
            <h3 class="story-title">${esc(loc.shortName)}</h3>
          </div>
        </div>
        <div class="story-card">
          <p class="story-text">${esc(feedbackText || "你在这儿待了一小会儿，海风吹过，把刚才的小故事收进了口袋。")}</p>
        </div>
        <div class="reward-box">
          <strong>✨ 收获与同步</strong>
          <span>${unlockedList.length > 0 ? esc(unlockedList.join(" · ")) : "已更新你的特质与全班晴屿状态"}</span>
          ${loc.chatTrigger && firstVisit ? `<span>💬 ${esc(DATA.avatars[loc.chatTrigger.npcId].name)}给你发来了一条新消息！</span>` : ""}
        </div>
        <button class="primary-action-btn" id="storyFinishBtn">${allDone ? "去护照看看班级档案与明信片" : "继续逛晴屿地图"}</button>
      `);
      document.getElementById("storyFinishBtn").addEventListener("click", () => {
        closeSheet();
        if (allDone) navigate("passport");
        else refreshForView("map");
      });
      return;
    }

    openSheet(`
      <div class="story-header">
        <div class="loc-badge-icon" style="background:${loc.softBg};">${loc.emoji}</div>
        <div>
          <span class="story-place-pill">${esc(loc.shortName)} · 第 ${idx + 1}/${loc.steps.length} 段</span>
          <h3 class="story-title">${esc(loc.tagline)}</h3>
        </div>
      </div>
      <div class="story-step-dots">${dots}</div>
      ${voteHint}
      ${feedbackText ? `<div class="reward-box" style="margin-bottom:10px;"><span>${esc(feedbackText)}</span></div>` : ""}
      <div class="story-card">
        <div class="story-speaker">
          <div class="msg-mini-avatar">${avatarSVG(loc.npcId)}</div>
          <span>${esc(step.speaker || av.name)}</span>
        </div>
        <p class="story-text">${esc(step.text)}</p>
      </div>
      <div class="story-choices">
        ${step.choices.map((ch, cIdx) => `<button class="choice-btn" data-story-choice="${cIdx}">${esc(ch.text)}${ch.hint ? `<span class="choice-hint">${esc(ch.hint)}</span>` : ""}</button>`).join("")}
      </div>
    `);

    const panel = document.getElementById("sheetPanel");
    panel.querySelectorAll("[data-story-choice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const cIdx = Number(btn.dataset.storyChoice);
        const chosen = step.choices[cIdx];
        if (!chosen) return;
        if (chosen.traits) {
          Object.keys(chosen.traits).forEach((k) => { state.traits[k] = (state.traits[k] || 0) + chosen.traits[k]; });
        }
        if (chosen.feedPatch) {
          const existsIdx = state.feedPatches.findIndex((f) => f.id === chosen.feedPatch.id);
          if (existsIdx >= 0) state.feedPatches[existsIdx] = chosen.feedPatch;
          else state.feedPatches.push(chosen.feedPatch);
        }
        state.choicesMade[loc.id] = state.choicesMade[loc.id] || [];
        state.choicesMade[loc.id][idx] = cIdx;
        const completedLocation = (idx + 1 >= loc.steps.length);
        if (completedLocation && !state.visited.includes(loc.id)) state.visited.push(loc.id);
        if (completedLocation && !state.unlockedJobs.includes(loc.unlockJobId)) state.unlockedJobs.push(loc.unlockJobId);
        if (completedLocation && !state.unlockedObs.includes(loc.unlockObsId)) state.unlockedObs.push(loc.unlockObsId);
        saveState();

        // 实时同步到全班共享晴屿状态
        if (state.roomCode && state.token) {
          apiFetch(`/api/rooms/${state.roomCode}/choice`, {
            method: "POST",
            body: {
              locationId: loc.id,
              stepIdx: idx,
              choiceIdx: cIdx,
              traits: state.traits,
              visited: state.visited,
              unlockedJobs: state.unlockedJobs,
              unlockedObs: state.unlockedObs,
              completedLocation
            }
          }).then((res) => {
            if (res.town) liveData.town = res.town;
          }).catch(() => {});
        }
        openLocationStory(loc.id, idx + 1, chosen.nextText || chosen.endingNote || "");
      });
    });
  }

  function openArchiveDetail(cardId, type) {
    const isMs = type === "milestones";
    const list = isMs ? (DATA.archiveMilestones || []) : (type === "jobs" ? DATA.archiveJobs : DATA.archiveObs);
    const unlockedSet = isMs ? [cardId] : (type === "jobs" ? state.unlockedJobs : state.unlockedObs);
    const card = list.find((c) => c.id === cardId);
    if (!card) return;
    if (!unlockedSet.includes(card.id)) {
      showToast("去晴屿地图逛逛对应地标就能解锁啦");
      return;
    }
    openSheet(`
      <div class="story-header">
        <div class="loc-badge-icon" style="background:${card.color};font-size:24px;">${card.emoji}</div>
        <div>
          <span class="story-place-pill">${isMs ? ("真实科技里程碑 · " + (card.tag || "2036")) : (type === "jobs" ? "2036 新职业图鉴" : (DATA.brand ? DATA.brand.name : "晴屿") + "生活观察卡")}</span>
          <h3 class="story-title">${esc(card.title)}</h3>
        </div>
      </div>
      <div class="story-card">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:var(--sky-deep);">${esc(card.subtitle)}</p>
        <p class="story-text">${esc(card.desc)}</p>
      </div>
      <button class="primary-action-btn" id="closeArchiveBtn">收好这张图鉴</button>
    `);
    document.getElementById("closeArchiveBtn").addEventListener("click", closeSheet);
  }

  function openResetConfirm() {
    openSheet(`
      <h3 class="story-title" style="margin-bottom:8px;">确定重置我的探索进度吗？</h3>
      <p style="font-size:13.5px;line-height:1.6;color:var(--ink-soft);margin:0 0 16px;">这会清空本机记录的地图进度与个人特质，不会删除大家在接龙广场、微光墙或互助便利贴里的回忆。</p>
      <button class="primary-action-btn" style="background:#DC2626;box-shadow:none;" id="confirmResetBtn">确认重置</button>
      <button class="secondary-action-btn" id="cancelResetBtn">先留着我的回忆</button>
    `);
    document.getElementById("confirmResetBtn").addEventListener("click", () => {
      const keepRoom = {
        roomCode: state.roomCode, roomTitle: state.roomTitle, isDemo: state.isDemo,
        residentId: state.residentId, token: state.token, nickname: state.nickname,
        avatarColor: state.avatarColor, badge: state.badge
      };
      state = Object.assign(createDefaultState(), keepRoom, { unlocked: true, currentView: "home" });
      saveState();
      closeSheet();
      render();
      showToast("已重新出发，海风还是暖的");
    });
    document.getElementById("cancelResetBtn").addEventListener("click", closeSheet);
  }

  async function doJoinRoom(roomCodeOverride) {
    const nickEl = document.getElementById("checkinNickname");
    const codeEl = document.getElementById("checkinRoomCode");
    const nickname = (nickEl ? nickEl.value : state.draftNickname || "").trim() || "海风新邻居";
    const roomCode = (roomCodeOverride || (codeEl ? codeEl.value : state.draftRoomCode) || "").trim().toUpperCase();
    state.draftNickname = nickname;
    state.draftRoomCode = roomCode;
    saveState();

    if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
      return showToast("请输入 6 位房间码，或点“创建我们班的新岛”");
    }
    try {
      const res = await apiFetch("/api/rooms/join", {
        method: "POST",
        body: { roomCode, nickname, avatarColor: state.draftColor, badge: state.draftBadge }
      });
      state.roomCode = res.room.code;
      state.roomTitle = res.room.title;
      state.isDemo = !!res.room.isDemo;
      if (res.room.cityKey) state.cityKey = res.room.cityKey;
      if (res.room.cityName) state.cityName = res.room.cityName;
      if (res.room.roomType) state.roomType = res.room.roomType;
      if (res.room.roomTypeLabel) state.roomTypeLabel = res.room.roomTypeLabel;
      if (res.room.roomTypeSubtitle) state.roomTypeSubtitle = res.room.roomTypeSubtitle;
      if (res.room.roomTypeGreeting) state.roomTypeGreeting = res.room.roomTypeGreeting;
      if (res.weather) liveData.weather = res.weather;
      state.residentId = res.resident.id;
      state.token = res.resident.token;
      state.nickname = res.resident.nickname;
      state.avatarColor = res.resident.avatarColor;
      state.badge = res.resident.badge;
      liveData.town = res.town;
      saveState();
      navigate("home");
      showToast(`欢迎入住「${res.room.title}」`);
    } catch (e) {
      showToast(e.message);
    }
  }

  async function doCreateRoom() {
    const nickEl = document.getElementById("checkinNickname");
    const nickname = (nickEl ? nickEl.value : state.draftNickname || "").trim() || "海风岛主";
    state.draftNickname = nickname;
    try {
      const created = await apiFetch("/api/rooms", {
        method: "POST",
        body: { title: "", roomType: state.draftRoomType || "class", cityKey: (document.getElementById("checkinCity") ? document.getElementById("checkinCity").value : state.draftCityKey) || "shanghai" }
      });
      await doJoinRoom(created.room.code);
      showToast(`新岛已建好！房间码：${created.room.code}`);
    } catch (e) {
      showToast(e.message);
    }
  }

  function copyInviteLink() {
    const code = state.roomCode || "DEMO36";
    const base = window.location.origin + window.location.pathname;
    const url = `${base}?room=${code}`;
    const bTitle = (DATA.brand && DATA.brand.fullTitle) || "晴屿 2036";
    const rtLabel = state.roomTypeLabel || "同班小城";
    const text = `来我们的「${rtLabel}」·《${bTitle}》一起坐坐吧！不用注册，点链接直接入住，房间码：${code} 👉 ${url}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast("已复制邀请话术和链接，快发到班级群吧！")).catch(() => showToast(`房间码：${code}`));
    } else {
      showToast(`邀请房间码：${code}`);
    }
  }

  function bindViewEvents(vp) {
    // 锁屏选色/徽章
    vp.querySelectorAll("[data-pick-room-type]").forEach((el) => {
      el.addEventListener("click", () => {
        const nickEl = document.getElementById("checkinNickname");
        const codeEl = document.getElementById("checkinRoomCode");
        if (nickEl) state.draftNickname = nickEl.value;
        if (codeEl) state.draftRoomCode = codeEl.value.toUpperCase();
        state.draftRoomType = el.dataset.pickRoomType;
        render();
      });
    });
    const driftForm = vp.querySelector("#driftNoteForm");
    if (driftForm) {
      driftForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = vp.querySelector("#driftInput");
        const content = (input ? input.value : "").trim();
        if (!content) return showToast("先写一句匿名微光再漂流吧～");
        try {
          await apiFetch("/api/community/drift", {
            method: "POST",
            body: { content, category: "reflection", cityKey: state.cityKey || "shanghai", beaconColor: state.avatarColor || "#2563EB" }
          });
          triggerAirflowRibbon(state.avatarColor, "#06B6D4", "漂流慢信已随风飞向星环");
          showToast("已匿名漂向地球光色星环！", "#06B6D4");
          refreshForView("passport");
        } catch (err) {
          showToast(err.message);
        }
      });
    }
    vp.querySelectorAll("[data-pick-color]").forEach((el) => {
      el.addEventListener("click", () => {
        const nickEl = document.getElementById("checkinNickname");
        const codeEl = document.getElementById("checkinRoomCode");
        if (nickEl) state.draftNickname = nickEl.value;
        if (codeEl) state.draftRoomCode = codeEl.value.toUpperCase();
        state.draftColor = el.dataset.pickColor;
        render();
      });
    });
    vp.querySelectorAll("[data-pick-badge]").forEach((el) => {
      el.addEventListener("click", () => {
        const nickEl = document.getElementById("checkinNickname");
        const codeEl = document.getElementById("checkinRoomCode");
        if (nickEl) state.draftNickname = nickEl.value;
        if (codeEl) state.draftRoomCode = codeEl.value.toUpperCase();
        state.draftBadge = el.dataset.pickBadge;
        render();
      });
    });

    vp.querySelectorAll('[data-action="joinRoom"]').forEach((el) => el.addEventListener("click", () => doJoinRoom()));
    vp.querySelectorAll('[data-action="createRoom"]').forEach((el) => el.addEventListener("click", doCreateRoom));
    vp.querySelectorAll('[data-action="joinDemo"]').forEach((el) => el.addEventListener("click", () => doJoinRoom("DEMO36")));
    vp.querySelectorAll('[data-action="openCityPicker"]').forEach((el) => el.addEventListener("click", openCityPicker));
    vp.querySelectorAll('[data-action="openLangPicker"]').forEach((el) => el.addEventListener("click", openLanguagePicker));
    vp.querySelectorAll('[data-action="registerAgent"]').forEach((el) => {
      el.addEventListener("click", async () => {
        if (!state.roomCode) return;
        const sel = document.getElementById("agentVendorSelect");
        const vendor = sel ? sel.value : "local-cli";
        try {
          const res = await apiFetch(`/api/rooms/${state.roomCode}/agents/register`, {
            method: "POST",
            body: { vendorLabel: vendor, displayName: vendor, beaconColor: state.avatarColor || "#2563EB", cityKey: state.cityKey || "shanghai" }
          });
          liveData.lastIssuedAgent = { agentId: res.agent.agentId, vendor, token: res.token };
          refreshForView("passport");
        } catch (e) { showToast(e.message); }
      });
    });
    vp.querySelectorAll('[data-action="copyAgentCli"]').forEach((el) => {
      el.addEventListener("click", () => {
        if (!liveData.lastIssuedAgent) return;
        const cmd = `python3 qingyu_cli.py --base-url ${window.location.origin} --token ${liveData.lastIssuedAgent.token} feed --lang ${langCode()}`;
        if (navigator.clipboard) navigator.clipboard.writeText(cmd).catch(() => {});
        showToast(t("toast.copied"));
      });
    });
    vp.querySelectorAll("[data-revoke-agent]").forEach((el) => {
      el.addEventListener("click", async () => {
        const aid = el.dataset.revokeAgent;
        try {
          await apiFetch(`/api/rooms/${state.roomCode}/agents/${aid}`, { method: "DELETE" });
          if (liveData.lastIssuedAgent && liveData.lastIssuedAgent.agentId === aid) {
            liveData.lastIssuedAgent = null;
          }
          showToast(t("agent.revoked"));
          refreshForView("passport");
        } catch (e) { showToast(e.message); }
      });
    });
    const citySel = vp.querySelector("#checkinCity");
    if (citySel) {
      citySel.addEventListener("change", () => {
        state.draftCityKey = citySel.value;
        fetchCityWeather(citySel.value);
      });
    }
    vp.querySelectorAll('[data-action="resumeRoom"]').forEach((el) => el.addEventListener("click", () => navigate("home")));
    vp.querySelectorAll('[data-action="switchRoom"]').forEach((el) => {
      el.addEventListener("click", () => {
        state.draftRoomCode = state.roomCode;
        state.draftNickname = state.nickname;
        state.roomCode = "";
        state.token = "";
        state.unlocked = false;
        state.currentView = "lock";
        saveState();
        render();
      });
    });
    vp.querySelectorAll('[data-action="copyInvite"]').forEach((el) => el.addEventListener("click", copyInviteLink));
    vp.querySelectorAll('[data-open-help]').forEach((el) => el.addEventListener("click", () => navigate("chat", { chatTab: "help" })));

    // 导航
    vp.querySelectorAll('[data-action="back"]').forEach((el) => el.addEventListener("click", () => navigate(el.dataset.target || "home")));
    vp.querySelectorAll("[data-nav-tile]").forEach((el) => el.addEventListener("click", () => navigate(el.dataset.navTile)));

    // 地图地点
    vp.querySelectorAll("[data-loc-id]").forEach((el) => el.addEventListener("click", () => openLocationStory(el.dataset.locId, 0, "")));

    // 同班与互助标签
    vp.querySelectorAll("[data-chat-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        state.chatTab = el.dataset.chatTab;
        render();
      });
    });

    // 搭把手互助便利贴
    vp.querySelectorAll("[data-help-mood]").forEach((el) => {
      el.addEventListener("click", () => { state.draftHelpMood = el.dataset.helpMood; render(); });
    });
    vp.querySelectorAll("[data-help-prompt]").forEach((el) => {
      el.addEventListener("click", () => {
        const ta = document.getElementById("helpTextarea");
        if (ta) { ta.value = el.dataset.helpPrompt; ta.focus(); }
      });
    });
    vp.querySelectorAll('[data-action="postHelp"]').forEach((el) => {
      el.addEventListener("click", async () => {
        const ta = document.getElementById("helpTextarea");
        const content = (ta ? ta.value : "").trim();
        if (!content) return showToast("先写下你想求助或分享的事吧～");
        try {
          const res = await apiFetch(`/api/rooms/${state.roomCode}/help`, {
            method: "POST",
            body: { moodTag: state.draftHelpMood, content }
          });
          if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
          showToast("便利贴已贴好，大家看见就能来帮你啦！");
          refreshForView("chat");
        } catch (e) { showToast(e.message); }
      });
    });
    vp.querySelectorAll("[data-help-reply-form]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = form.querySelector("input");
        const content = (input ? input.value : "").trim();
        if (!content) return showToast("写一句暖话再递过去吧～");
        try {
          const res = await apiFetch(`/api/rooms/${state.roomCode}/help/${form.dataset.helpReplyForm}/reply`, {
            method: "POST",
            body: { content }
          });
          if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
          const hNote = liveData.helpNotes.find((x) => x.id === form.dataset.helpReplyForm);
          const hAura = computePairAura(state.avatarColor, hNote ? hNote.avatarColor : "#10B981");
          triggerAirflowRibbon(hAura.colorA, hAura.colorB, `${hAura.auraName} · 互助气流`);
          showToast("谢谢你搭了一把手，海边灯塔变亮啦！", hAura.colorB);
          refreshForView("chat");
        } catch (err) { showToast(err.message); }
      });
    });

    // 明信片与微光感谢弹窗
    vp.querySelectorAll("[data-open-postcard]").forEach((el) => {
      el.addEventListener("click", () => openPostcardComposer(el.dataset.openPostcard, el.dataset.targetName, el.dataset.whisper || "", el.dataset.scent || "", el.dataset.targetColor || ""));
    });
    vp.querySelectorAll("[data-open-gratitude]").forEach((el) => {
      el.addEventListener("click", () => openGratitudeComposer(el.dataset.openGratitude, el.dataset.targetName, el.dataset.targetColor || ""));
    });
    vp.querySelectorAll("[data-mark-pc-read]").forEach((el) => {
      el.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/rooms/${state.roomCode}/postcards/${el.dataset.markPcRead}/read`, { method: "POST", body: {} });
          refreshForView("chat");
        } catch (e) {}
      });
    });

    // NPC 聊天
    vp.querySelectorAll("[data-open-chat]").forEach((el) => el.addEventListener("click", () => navigate("chatThread", { npcId: el.dataset.openChat })));
    vp.querySelectorAll("[data-chat-reply]").forEach((el) => {
      el.addEventListener("click", () => {
        const npcId = el.dataset.npcId;
        const rIdx = Number(el.dataset.chatReply);
        const pending = state.pendingChatReplies[npcId];
        if (!pending || pending.answered) return;
        const chosen = pending.replies[rIdx];
        if (!chosen) return;
        state.chatThreads[npcId].push({ from: "me", text: chosen.replyText });
        state.chatThreads[npcId].push({ from: "npc", text: chosen.npcResponse });
        if (chosen.traits) Object.keys(chosen.traits).forEach((k) => { state.traits[k] = (state.traits[k] || 0) + chosen.traits[k]; });
        pending.answered = true;
        saveState();
        render();
      });
    });

    // 接龙广场
    vp.querySelectorAll("[data-relay-spark]").forEach((el) => {
      el.addEventListener("click", () => {
        const ta = document.getElementById("relayTextarea");
        if (ta) { ta.value = el.dataset.relaySpark; ta.focus(); }
      });
    });
    vp.querySelectorAll("[data-relay-sort]").forEach((el) => {
      el.addEventListener("click", () => {
        state.relaySort = el.dataset.relaySort;
        refreshForView("relay");
      });
    });
    vp.querySelectorAll('[data-action="postInvention"]').forEach((el) => {
      el.addEventListener("click", async () => {
        const ta = document.getElementById("relayTextarea");
        const content = (ta ? ta.value : "").trim();
        if (!content) return showToast("先写一句话，或点上面的灵感标签吧");
        try {
          const driftEl = document.getElementById("relayShareDrift");
          const shareToDrift = !!(driftEl && driftEl.checked);
          const res = await apiFetch(`/api/rooms/${state.roomCode}/inventions`, {
            method: "POST",
            body: { content, shareToDrift }
          });
          state.customInvention = content;
          state.traits.curiosity = (state.traits.curiosity || 0) + 1;
          saveState();
          if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
          triggerAirflowRibbon(state.avatarColor, "#EAB308", "新脑洞乘风起飞");
          showToast("已发到接龙广场并印上护照明信片！", state.avatarColor);
          refreshForView("relay");
        } catch (e) { showToast(e.message); }
      });
    });
    vp.querySelectorAll("[data-relay-like]").forEach((el) => {
      el.addEventListener("click", async () => {
        try {
          const lkRes = await apiFetch(`/api/rooms/${state.roomCode}/inventions/${el.dataset.relayLike}/like`, { method: "POST", body: {} });
          if (lkRes && lkRes.liked) {
            const invObj = liveData.inventions.find((x) => x.id === el.dataset.relayLike);
            const lkAura = computePairAura(state.avatarColor, invObj ? invObj.avatarColor : "#EAB308");
            triggerAirflowRibbon(lkAura.colorA, lkAura.colorB, `点亮灵感 · ${lkAura.auraName}`);
            showToast("已点亮这条灵感！", lkAura.colorB);
          }
          refreshForView("relay");
        } catch (e) { showToast(e.message); }
      });
    });
    vp.querySelectorAll("[data-relay-reply-form]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = form.querySelector("input");
        const content = (input ? input.value : "").trim();
        if (!content) return showToast("写一句接龙续写再发吧～");
        try {
          const res = await apiFetch(`/api/rooms/${state.roomCode}/inventions/${form.dataset.relayReplyForm}/reply`, {
            method: "POST",
            body: { content }
          });
          if (res.warmth && liveData.town) liveData.town.warmth = res.warmth;
          const invTarget = liveData.inventions.find((x) => x.id === form.dataset.relayReplyForm);
          const rAura = computePairAura(state.avatarColor, invTarget ? invTarget.avatarColor : "#2563EB");
          triggerAirflowRibbon(rAura.colorA, rAura.colorB, `${rAura.auraName} · 接龙相连`);
          showToast("接龙成功！海边灯塔更亮啦", rAura.colorB);
          refreshForView("relay");
        } catch (err) { showToast(err.message); }
      });
    });

    // 快讯
    vp.querySelectorAll("[data-feed-filter]").forEach((el) => { el.addEventListener("click", () => { state.feedFilter = el.dataset.feedFilter; render(); }); });
    vp.querySelectorAll("[data-feed-like]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.feedLike;
        state.likedFeeds = state.likedFeeds.includes(id) ? state.likedFeeds.filter((x) => x !== id) : state.likedFeeds.concat(id);
        saveState(); render();
      });
    });
    vp.querySelectorAll("[data-feed-save]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.feedSave;
        state.savedFeeds = state.savedFeeds.includes(id) ? state.savedFeeds.filter((x) => x !== id) : state.savedFeeds.concat(id);
        saveState(); render();
      });
    });

    // 图鉴
    vp.querySelectorAll("[data-archive-tab]").forEach((el) => { el.addEventListener("click", () => { state.archiveTab = el.dataset.archiveTab; render(); }); });
    vp.querySelectorAll("[data-archive-id]").forEach((el) => el.addEventListener("click", () => openArchiveDetail(el.dataset.archiveId, el.dataset.archiveType)));

    // 护照保存小发明（同步发接龙广场）
    vp.querySelectorAll('[data-action="saveSpark"]').forEach((el) => {
      el.addEventListener("click", async () => {
        const ta = document.getElementById("sparkTextarea");
        const content = (ta ? ta.value : "").trim();
        if (!content) return showToast("先写一句话再盖章吧～");
        state.customInvention = content;
        state.traits.curiosity = (state.traits.curiosity || 0) + 1;
        saveState();
        if (state.roomCode && state.token) {
          try {
            await apiFetch(`/api/rooms/${state.roomCode}/inventions`, { method: "POST", body: { content } });
            showToast("已发布到接龙广场并印上明信片！");
          } catch (e) { showToast(e.message); }
        }
        refreshForView("passport");
      });
    });

    vp.querySelectorAll("[data-ending-select]").forEach((el) => {
      el.addEventListener("click", () => { state.selectedEndingId = el.dataset.endingSelect; saveState(); render(); });
    });
    vp.querySelectorAll('[data-action="askReset"]').forEach((el) => el.addEventListener("click", openResetConfirm));
  }

  function init() {
    // 自动读取 ?room=XXXXXX 邀请链接参数
    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get("room") || "").trim().toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(urlRoom) && urlRoom !== state.roomCode) {
      state.draftRoomCode = urlRoom;
      state.unlocked = false;
      state.currentView = "lock";
      if (state.roomCode && state.roomCode !== urlRoom) {
        state.roomCode = "";
        state.token = "";
      }
      saveState();
    }

    const dock = document.getElementById("phoneDock");
    if (dock) {
      dock.querySelectorAll(".dock-btn").forEach((btn) => {
        btn.addEventListener("click", () => navigate(btn.dataset.nav));
      });
    }
    const backdrop = document.getElementById("sheetBackdrop");
    if (backdrop) backdrop.addEventListener("click", closeSheet);
    const statusLangBtn = document.getElementById("statusLangBtn");
    if (statusLangBtn) statusLangBtn.addEventListener("click", openLanguagePicker);

    syncStaticShellI18n();
    render();
    if (state.roomCode) {
      refreshRoomState().then(() => render());
    } else {
      fetchCityWeather(state.draftCityKey || "shanghai").then(() => render());
    }
    if (!syncTimer) {
      syncTimer = setInterval(() => {
        if (state.unlocked && state.roomCode && document.visibilityState === "visible") {
          refreshRoomState();
        }
      }, 20000);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
