/* 《晴屿 2036》· 核心交互引擎（100% 离线，零外部依赖） */
(function () {
  "use strict";

  const DATA = window.QINGYU_DATA;
  const STORAGE_KEY = "qingyu_2036_save_v1";

  /* 初始默认存档 */
  function createDefaultState() {
    return {
      unlocked: false,
      currentView: "lock", // lock | home | map | chat | chatThread | feed | archive | passport
      activeChatNpcId: null,
      feedFilter: "all",
      archiveTab: "jobs",
      selectedEndingId: null,
      visited: [], // location IDs
      choicesMade: {}, // locationId -> [choiceIdx...]
      traits: {
        curiosity: 2,
        empathy: 2,
        judgment: 2
      },
      unlockedJobs: [],
      unlockedObs: [],
      feedPatches: [], // dynamic feed items unlocked by choices
      likedFeeds: [],
      savedFeeds: [],
      chatThreads: {
        acheng: [
          { from: "npc", text: "嗨，新来晴屿逛街呀！云朵帆刚把屋顶烤炉晒暖，转角海盐可颂随时等你。" }
        ],
        xiaoman: [
          { from: "npc", text: "工坊窗台刚摆出“梦境速写灯”，路过的话记得来瞄一眼阿婆画的蓝鲸～" }
        ],
        zhoujie: [
          { from: "npc", text: "今天海堤的潮汐步道换了木琴音色，踩起来叮咚响，超适合散步！" }
        ],
        linshu: [
          { from: "npc", text: "旧学校博物馆的粉笔灰投影云今天开着呢，随时欢迎来丢个奇思妙想纸飞机。" }
        ],
        ale: [
          { from: "npc", text: "晚上天台夜市有萤火虫灯笼无人机哦，我正攒“奇怪小发明”点子录电台呢！" }
        ]
      },
      pendingChatReplies: {}, // npcId -> { message, replies, answered: false }
      unreadChats: ["ale"],
      customInvention: ""
    };
  }

  let state = loadState();
  let toastTimer = null;

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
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
      // 忽略存储限制
    }
  }

  /* 安全 HTML 转义 */
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* 轻提示气泡 */
  function showToast(msg) {
    const el = document.getElementById("toastBanner");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2400);
  }

  /* 内联 SVG 图标集（无 xmlns，零 http 字符串） */
  const ICONS = {
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V19a1 1 0 001 1h12a1 1 0 001-1V9.5"/></svg>`,
    map: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z"/><path d="M9 3v15"/><path d="M15 6v15"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>`,
    feed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>`,
    archive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="13" y="13" width="8" height="7" rx="2"/></svg>`,
    passport: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3.5"/><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M7.5 17.5a5 5 0 019 0"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>`,
    back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M15 18l-6-6 6-6"/></svg>`,
    spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/></svg>`
  };

  /* 角色头像 SVG */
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

  /* 天气小组件 SVG */
  function weatherSVG() {
    return `
      <svg class="weather-svg" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="56" cy="36" r="18" fill="#FBBF24"/>
        <g stroke="#F59E0B" stroke-width="3.2" stroke-linecap="round">
          <line x1="56" y1="8" x2="56" y2="14"/>
          <line x1="56" y1="58" x2="56" y2="62"/>
          <line x1="84" y1="36" x2="78" y2="36"/>
          <line x1="76" y1="16" x2="72" y2="20"/>
          <line x1="76" y1="56" x2="72" y2="52"/>
        </g>
        <path d="M22 64h38a12 12 0 002-23.8A16 16 0 0031 38a13 13 0 00-9 26z" fill="#FFFFFF" opacity="0.96"/>
        <path d="M18 76q12-7 24 0t24 0t18 0" fill="none" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      </svg>`;
  }

  /* 锁屏海滨 solarpunk 插画 */
  function lockArtSVG() {
    return `
      <svg viewBox="0 0 360 176" aria-hidden="true">
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="65%" stop-color="#FFFBEB"/>
            <stop offset="100%" stop-color="#FEF3C7"/>
          </linearGradient>
          <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#60A5FA"/>
            <stop offset="50%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#34D399"/>
          </linearGradient>
        </defs>
        <rect width="360" height="176" fill="url(#skyGrad)"/>
        <circle cx="292" cy="46" r="24" fill="#FDE68A" opacity="0.9"/>
        <circle cx="292" cy="46" r="15" fill="#FBBF24"/>
        <!-- 轻盈云朵 -->
        <path d="M40 52h46a10 10 0 002-20 14 14 0 00-26-4 11 11 0 00-22 24z" fill="#FFFFFF" opacity="0.86"/>
        <path d="M182 42h36a8 8 0 001-16 11 11 0 00-20-3 9 9 0 00-17 19z" fill="#FFFFFF" opacity="0.72"/>
        <!-- 远山与云朵太阳能帆 -->
        <path d="M0 120 Q80 78 168 118 T360 110 L360 145 L0 145 Z" fill="#A7F3D0"/>
        <path d="M222 112 L222 68 Q254 78 242 112 Z" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.6"/>
        <path d="M250 112 L250 76 Q274 84 266 112 Z" fill="#FFFFFF" stroke="#059669" stroke-width="1.6"/>
        <!-- 海湾小屋 -->
        <rect x="66" y="102" width="40" height="24" rx="5" fill="#FFF7ED" stroke="#D97706" stroke-width="1.5"/>
        <polygon points="60,104 86,86 112,104" fill="#FDBA74"/>
        <rect x="116" y="92" width="32" height="34" rx="5" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5"/>
        <circle cx="132" cy="108" r="6" fill="#BAE6FD"/>
        <!-- 萤火虫灯笼无人机 -->
        <circle cx="164" cy="68" r="4" fill="#F59E0B"/>
        <circle cx="164" cy="68" r="8" fill="#FDE68A" opacity="0.45"/>
        <circle cx="188" cy="60" r="3.5" fill="#F59E0B"/>
        <circle cx="188" cy="60" r="7" fill="#FDE68A" opacity="0.4"/>
        <circle cx="212" cy="64" r="3" fill="#F59E0B"/>
        <!-- 阳光海面 -->
        <rect y="126" width="360" height="50" fill="url(#seaGrad)" opacity="0.88"/>
        <path d="M24 142 q18 -5 36 0 t36 0 t36 0" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>
        <path d="M180 154 q20 -5 40 0 t40 0 t40 0" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>
        <!-- 海鸥 -->
        <path d="M116 56 q5 -5 10 0 q5 -5 10 0" fill="none" stroke="#1E293B" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/>
      </svg>`;
  }

  /* 手绘风滨海小城地图 SVG */
  function buildTownMapSVG() {
    const pins = DATA.locations.map((loc) => {
      const done = state.visited.includes(loc.id);
      const fill = done ? "#059669" : loc.accent;
      const ring = done ? "#D1FAE5" : loc.softBg;
      return `
        <g class="map-pin-node" data-loc-id="${loc.id}" role="button" tabindex="0" aria-label="${esc(loc.shortName)}">
          ${done ? "" : `<circle class="pin-pulse" cx="${loc.pinX}" cy="${loc.pinY}" r="22" fill="${fill}"/>`}
          <circle cx="${loc.pinX}" cy="${loc.pinY}" r="18" fill="${ring}" stroke="${fill}" stroke-width="2.8"/>
          <text x="${loc.pinX}" y="${loc.pinY + 6}" text-anchor="middle" font-size="16">${loc.emoji}</text>
          <rect x="${loc.pinX - 38}" y="${loc.pinY + 21}" width="76" height="19" rx="9.5" fill="#FFFFFF" opacity="0.95" stroke="${fill}" stroke-width="1.2"/>
          <text x="${loc.pinX}" y="${loc.pinY + 34}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1E293B">${esc(loc.shortName)}</text>
          ${done ? `<circle cx="${loc.pinX + 14}" cy="${loc.pinY - 14}" r="7.5" fill="#059669" stroke="#FFFFFF" stroke-width="1.6"/><text x="${loc.pinX + 14}" y="${loc.pinY - 10.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#FFFFFF">✓</text>` : ""}
        </g>`;
    }).join("");

    return `
      <svg viewBox="0 0 360 390" aria-label="晴屿海滨地图">
        <defs>
          <linearGradient id="mapSea" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#CBEBFF"/>
            <stop offset="100%" stop-color="#93C5FD"/>
          </linearGradient>
          <linearGradient id="mapLand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFDF5"/>
            <stop offset="100%" stop-color="#FEF3C7"/>
          </linearGradient>
        </defs>
        <!-- 海湾背景 -->
        <rect width="360" height="390" fill="url(#mapSea)"/>
        <!-- 海浪纹 -->
        <path d="M18 52 q16 -6 32 0 t32 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
        <path d="M270 36 q16 -6 32 0 t32 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
        <path d="M276 348 q14 -5 28 0 t28 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
        <!-- 晴屿主岛轮廓 -->
        <path d="M36 168 Q28 96 112 86 Q192 66 266 96 Q336 122 332 204 Q336 286 276 332 Q208 368 122 346 Q42 322 32 252 Z" fill="url(#mapLand)" stroke="#F59E0B" stroke-width="2.5" opacity="0.98"/>
        <!-- 绿地与小公园 -->
        <ellipse cx="182" cy="188" rx="52" ry="30" fill="#D1FAE5" opacity="0.85"/>
        <ellipse cx="268" cy="192" rx="34" ry="22" fill="#A7F3D0" opacity="0.65"/>
        <!-- 小路与潮汐步道 -->
        <path d="M112 162 Q178 148 256 132" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M112 162 Q132 212 168 256" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M256 132 Q284 182 302 238" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M168 256 Q116 268 62 274" fill="none" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        <path d="M168 256 Q192 292 214 326" fill="none" stroke="#BAE6FD" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 6"/>
        <path d="M302 238 Q266 294 214 326" fill="none" stroke="#BAE6FD" stroke-width="6" stroke-linecap="round" stroke-dasharray="8 6"/>
        <!-- 装饰小树 -->
        <circle cx="164" cy="186" r="7" fill="#34D399"/>
        <circle cx="176" cy="178" r="8" fill="#10B981"/>
        <circle cx="192" cy="192" r="7" fill="#34D399"/>
        <circle cx="242" cy="212" r="6" fill="#34D399"/>
        <!-- 标题角标 -->
        <rect x="16" y="14" width="116" height="28" rx="14" fill="#FFFFFF" opacity="0.9"/>
        <text x="74" y="32" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1E293B">晴屿海湾 · 6 处地标</text>
        <!-- 小帆船 -->
        <path d="M312 88 L312 72 L326 84 Z" fill="#FFFFFF"/>
        <path d="M304 88 Q316 96 328 88 Z" fill="#2563EB"/>
        <!-- 6 个可点击地点 -->
        ${pins}
      </svg>`;
  }

  /* 3 项特质 SVG 雷达图 */
  function buildRadarSVG() {
    const cx = 110;
    const cy = 104;
    const maxR = 64;
    const maxVal = Math.max(10, state.traits.curiosity, state.traits.empathy, state.traits.judgment);

    const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
    const pt = (r, angle) => `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;

    const rings = [0.35, 0.7, 1].map((f) => {
      const pts = angles.map((a) => pt(maxR * f, a)).join(" ");
      return `<polygon points="${pts}" fill="none" stroke="rgba(30,41,59,0.1)" stroke-width="1.2"/>`;
    }).join("");

    const axes = angles.map((a) => {
      const end = pt(maxR, a).split(",");
      return `<line x1="${cx}" y1="${cy}" x2="${end[0]}" y2="${end[1]}" stroke="rgba(30,41,59,0.12)" stroke-width="1"/>`;
    }).join("");

    const vals = [state.traits.curiosity, state.traits.empathy, state.traits.judgment];
    const dataPts = vals.map((v, i) => pt(Math.max(14, (v / maxVal) * maxR), angles[i])).join(" ");
    const dots = vals.map((v, i) => {
      const p = pt(Math.max(14, (v / maxVal) * maxR), angles[i]).split(",");
      const color = DATA.traits[i].color;
      return `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${color}" stroke="#FFFFFF" stroke-width="1.8"/>`;
    }).join("");

    return `
      <svg viewBox="0 0 220 190" width="210" height="182" aria-label="特质雷达图">
        ${rings}
        ${axes}
        <polygon points="${dataPts}" fill="rgba(37, 99, 235, 0.18)" stroke="#2563EB" stroke-width="2.2"/>
        ${dots}
        <text x="110" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="#2563EB">好奇心 ${state.traits.curiosity}</text>
        <text x="184" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="#D97706">共情力 ${state.traits.empathy}</text>
        <text x="36" y="156" text-anchor="middle" font-size="12" font-weight="700" fill="#059669">独立判断 ${state.traits.judgment}</text>
      </svg>`;
  }

  /* 计算当前最高特质对应的结局 */
  function getAchievedEndingId() {
    const { curiosity, empathy, judgment } = state.traits;
    if (curiosity >= empathy && curiosity >= judgment) return "explorer";
    if (empathy >= curiosity && empathy >= judgment) return "keeper";
    return "architect";
  }

  /* 更新底部 Dock 图标与未读徽标 */
  function syncDock() {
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
      feed: ICONS.feed,
      passport: ICONS.passport
    };
    Object.keys(mapIcon).forEach((k) => {
      const target = document.getElementById("dockIcon" + k.charAt(0).toUpperCase() + k.slice(1));
      if (target) target.innerHTML = mapIcon[k];
    });

    const activeNav = state.currentView === "chatThread" ? "chat" : state.currentView;
    dock.querySelectorAll(".dock-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === activeNav);
    });

    const badge = document.getElementById("dockChatBadge");
    if (badge) {
      const unreadCount = state.unreadChats.length;
      if (unreadCount > 0) {
        badge.textContent = String(unreadCount);
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
  }

  /* 页面切换 */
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
    }
    saveState();
    render();
  }

  /* 通用顶栏 */
  function topBarHTML(title, subtitle, rightHTML, backTarget) {
    return `
      <div class="app-topbar">
        <div style="display:flex;align-items:center;gap:10px;">
          <button class="icon-chip-btn" data-action="back" data-target="${backTarget || "home"}" aria-label="返回">${ICONS.back}</button>
          <div class="app-topbar-title">
            <h2>${esc(title)}</h2>
            <span>${esc(subtitle)}</span>
          </div>
        </div>
        ${rightHTML || ""}
      </div>`;
  }

  /* 渲染入口 */
  function render() {
    const vp = document.getElementById("screenViewport");
    if (!vp) return;

    syncDock();
    vp.scrollTop = 0;

    if (!state.unlocked || state.currentView === "lock") {
      vp.innerHTML = renderLockScreen();
    } else if (state.currentView === "home") {
      vp.innerHTML = renderHomeScreen();
    } else if (state.currentView === "map") {
      vp.innerHTML = renderMapScreen();
    } else if (state.currentView === "chat") {
      vp.innerHTML = renderChatListScreen();
    } else if (state.currentView === "chatThread") {
      vp.innerHTML = renderChatThreadScreen();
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

  /* 1. 锁屏/欢迎页 */
  function renderLockScreen() {
    const visitedCount = state.visited.length;
    const statusText = visitedCount > 0 ? `上次逛到 ${visitedCount}/6 处地标` : "6 处海滨地标等你来逛";
    return `
      <div class="lock-screen view-enter">
        <div class="lock-top">
          <div class="lock-date">${esc(DATA.meta.dateText)}</div>
          <div class="lock-clock">${esc(DATA.meta.clockText)}</div>
          <p class="lock-greeting">${esc(DATA.meta.greeting)}</p>
        </div>

        <div class="lock-art-card">
          ${lockArtSVG()}
          <div class="lock-note">
            <div>
              <strong>《晴屿 2036》口袋小城</strong>
              <span>${esc(statusText)} · 全程 100% 离线</span>
            </div>
            <span class="progress-chip">☀️ 海风微咸</span>
          </div>
        </div>

        <div>
          <button class="unlock-btn" data-action="unlock">
            <span>一键解锁 · 走进晴屿</span>
            <span>→</span>
          </button>
          <p class="unlock-sub">无标准答案 · 随手点点，听听街坊们的奇思妙想</p>
        </div>
      </div>`;
  }

  /* 2. 桌面 Home */
  function renderHomeScreen() {
    const totalLoc = DATA.locations.length;
    const doneLoc = state.visited.length;
    const pct = Math.round((doneLoc / totalLoc) * 100);
    const unread = state.unreadChats.length;
    const unlockedCards = state.unlockedJobs.length + state.unlockedObs.length;

    const hintText = doneLoc === 0
      ? "点开【晴屿地图】挑一个顺眼的小店逛逛，第一阵海风在等你。"
      : doneLoc < totalLoc
        ? `已经逛过 ${doneLoc} 处啦，还有 ${totalLoc - doneLoc} 个角落藏着好玩的新发明。`
        : "6 处地标全部打卡完成！去【护照】看看你的专属纪念明信片吧。";

    const tipTitle = state.customInvention
      ? "我的晴屿小发明已上墙！"
      : "今天的小小脑洞任务";
    const tipBody = state.customInvention
      ? `“${state.customInvention}”`
      : "如果是你，你会给晴屿再加一项什么好玩的小发明？点我去护照写下来。";

    return `
      <div class="home-screen view-enter">
        <div class="weather-widget">
          <div class="weather-info">
            <span class="weather-place">晴屿海湾 · 2036.05.14</span>
            <span class="weather-temp">23°C</span>
            <span class="weather-desc">晴朗微风 · 云朵帆午后 3 点转弯</span>
          </div>
          ${weatherSVG()}
        </div>

        <div class="explore-banner">
          <div class="explore-banner-head">
            <strong>今日晴屿漫步进度</strong>
            <span>${doneLoc} / ${totalLoc} 处地标</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <p class="explore-hint">${esc(hintText)}</p>
        </div>

        <div class="app-grid">
          <button class="app-tile" data-nav-tile="map">
            <div class="app-icon-box icon-map">
              ${ICONS.map}
              ${doneLoc < totalLoc ? `<span class="tile-badge">${totalLoc - doneLoc}</span>` : ""}
            </div>
            <span class="app-tile-label">晴屿地图</span>
          </button>

          <button class="app-tile" data-nav-tile="chat">
            <div class="app-icon-box icon-chat">
              ${ICONS.chat}
              ${unread > 0 ? `<span class="tile-badge">${unread}</span>` : ""}
            </div>
            <span class="app-tile-label">邻里消息</span>
          </button>

          <button class="app-tile" data-nav-tile="feed">
            <div class="app-icon-box icon-feed">
              ${ICONS.feed}
            </div>
            <span class="app-tile-label">晴屿快讯</span>
          </button>

          <button class="app-tile" data-nav-tile="archive">
            <div class="app-icon-box icon-archive">
              ${ICONS.archive}
              ${unlockedCards > 0 ? `<span class="tile-badge" style="background:#059669;">${unlockedCards}</span>` : ""}
            </div>
            <span class="app-tile-label">图鉴档案</span>
          </button>

          <button class="app-tile" data-nav-tile="passport">
            <div class="app-icon-box icon-passport">
              ${ICONS.passport}
            </div>
            <span class="app-tile-label">居民护照</span>
          </button>

          <button class="app-tile" data-action="relock">
            <div class="app-icon-box icon-lock">
              ${ICONS.lock}
            </div>
            <span class="app-tile-label">回到锁屏</span>
          </button>
        </div>

        <button class="home-tip-card" data-nav-tile="passport">
          <div class="home-tip-text">
            <strong>${esc(tipTitle)}</strong>
            <span>${esc(tipBody)}</span>
          </div>
          <span class="home-tip-arrow">→</span>
        </button>
      </div>`;
  }

  /* 3. 晴屿地图 */
  function renderMapScreen() {
    const done = state.visited.length;
    const rows = DATA.locations.map((loc) => {
      const isDone = state.visited.includes(loc.id);
      return `
        <button class="loc-row ${isDone ? "done" : ""}" data-loc-id="${loc.id}">
          <div class="loc-badge-icon" style="background:${loc.softBg};">${loc.emoji}</div>
          <div class="loc-meta">
            <strong>${esc(loc.name)}</strong>
            <span>${esc(loc.tagline)}</span>
          </div>
          <span class="loc-status-tag ${isDone ? "tag-done" : "tag-new"}">${isDone ? "已逛过" : "去看看"}</span>
        </button>`;
    }).join("");

    return `
      ${topBarHTML("晴屿地图", "点选地标，开启分支小故事", `<span class="progress-chip">${done}/6</span>`, "home")}
      <div class="map-screen view-enter">
        <div class="map-card">
          ${buildTownMapSVG()}
          <div class="map-legend">
            <div class="map-legend-group">
              <span class="legend-dot"><i style="background:#D97706;"></i>待探索</span>
              <span class="legend-dot"><i style="background:#059669;"></i>已打卡</span>
            </div>
            <span>点任意图标出发 ✨</span>
          </div>
        </div>
        <div class="location-list">${rows}</div>
      </div>`;
  }

  /* 4. 邻里消息列表 */
  function renderChatListScreen() {
    const npcOrder = ["acheng", "xiaoman", "zhoujie", "linshu", "ale"];
    const rows = npcOrder.map((npcId) => {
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

    return `
      ${topBarHTML("邻里消息", "逛过地点后，街坊会发来新气泡", "", "home")}
      <div class="chat-screen view-enter">${rows}</div>`;
  }

  /* 对话详情页 */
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
      const chips = pending.replies.map((r, idx) => `
        <button class="reply-chip" data-chat-reply="${idx}" data-npc-id="${npcId}">
          ${esc(r.label)}
        </button>`).join("");
      replyBox = `
        <div class="chat-reply-box">
          <span class="chat-reply-label">选一句回复给${esc(av.name)}：</span>
          ${chips}
        </div>`;
    }

    return `
      <div class="chat-thread-wrap view-enter">
        ${topBarHTML(av.name, av.role, "", "chat")}
        <div class="chat-messages" id="chatMessagesBox">${messagesHTML}</div>
        ${replyBox}
      </div>`;
  }

  /* 5. 晴屿快讯 */
  function renderFeedScreen() {
    const dynamicItems = [...state.feedPatches].reverse();
    if (state.customInvention) {
      dynamicItems.unshift({
        id: "feed_user_invention",
        author: "居民奇想投稿 · 我",
        tag: "我的小发明",
        tagColor: "amber",
        time: "刚刚",
        title: "给晴屿添一项新发明：" + state.customInvention,
        body: "这条点子已经同步印上你的专属纪念明信片啦！阿乐说晚上的天台电台打算把它播给全城听。",
        isDynamic: true
      });
    }

    const baseItems = DATA.initialFeed.map((item) => Object.assign({}, item, { isDynamic: false }));
    const allItems = dynamicItems.map((it) => Object.assign({}, it, { isDynamic: true })).concat(baseItems);

    const filtered = state.feedFilter === "saved"
      ? allItems.filter((it) => state.savedFeeds.includes(it.id))
      : state.feedFilter === "dynamic"
        ? allItems.filter((it) => it.isDynamic)
        : allItems;

    const cards = filtered.length === 0
      ? `<div class="panel-card" style="text-align:center;"><p style="margin:6px 0;font-size:13px;color:var(--ink-muted);">这里还没有内容哦～去逛逛地图或者点个收藏吧！</p></div>`
      : filtered.map((item) => {
          const liked = state.likedFeeds.includes(item.id);
          const saved = state.savedFeeds.includes(item.id);
          return `
            <article class="feed-card ${item.isDynamic ? "dynamic" : ""}">
              <div class="feed-card-head">
                <div class="feed-author">
                  <span class="feed-tag ${item.tagColor || "sky"}">${esc(item.tag)}</span>
                  <span class="feed-author-name">${esc(item.author)}</span>
                </div>
                <span class="feed-time">${esc(item.time)}</span>
              </div>
              <h3 class="feed-title">${esc(item.title)}</h3>
              <p class="feed-body">${esc(item.body)}</p>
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
      ${topBarHTML("晴屿快讯", "2036 年海滨小城的日常奇遇", `<span class="progress-chip">${allItems.length} 条</span>`, "home")}
      <div class="feed-screen view-enter">
        <div class="feed-filter-row">
          <button class="filter-pill ${state.feedFilter === "all" ? "active" : ""}" data-feed-filter="all">全部动态</button>
          <button class="filter-pill ${state.feedFilter === "dynamic" ? "active" : ""}" data-feed-filter="dynamic">我的触发 (${dynamicItems.length})</button>
          <button class="filter-pill ${state.feedFilter === "saved" ? "active" : ""}" data-feed-filter="saved">已收藏 (${state.savedFeeds.length})</button>
        </div>
        ${cards}
      </div>`;
  }

  /* 6. 图鉴档案 */
  function renderArchiveScreen() {
    const isJobs = state.archiveTab === "jobs";
    const list = isJobs ? DATA.archiveJobs : DATA.archiveObs;
    const unlockedSet = isJobs ? state.unlockedJobs : state.unlockedObs;

    const cards = list.map((card) => {
      const unlocked = unlockedSet.includes(card.id);
      return `
        <button class="collect-card ${unlocked ? "" : "locked"}" data-archive-id="${card.id}" data-archive-type="${state.archiveTab}">
          <div class="collect-icon" style="background:${unlocked ? card.color : "#E2E8F0"};color:${unlocked ? card.textColor : "#64748B"};">
            ${unlocked ? card.emoji : "🔒"}
          </div>
          <strong>${unlocked ? esc(card.title) : "未解锁图鉴"}</strong>
          <span>${unlocked ? esc(card.subtitle) : "逛完对应地标自动收入"}</span>
        </button>`;
    }).join("");

    const totalUnlocked = state.unlockedJobs.length + state.unlockedObs.length;
    return `
      ${topBarHTML("图鉴档案", "收集 6 个新职业与 6 张生活观察卡", `<span class="progress-chip">${totalUnlocked}/12</span>`, "home")}
      <div class="archive-screen view-enter">
        <div class="tab-switcher">
          <button class="tab-btn ${isJobs ? "active" : ""}" data-archive-tab="jobs">新职业图鉴 (${state.unlockedJobs.length}/6)</button>
          <button class="tab-btn ${!isJobs ? "active" : ""}" data-archive-tab="obs">生活观察卡 (${state.unlockedObs.length}/6)</button>
        </div>
        <div class="card-grid">${cards}</div>
      </div>`;
  }

  /* 7. 居民护照与结局明信片 */
  function renderPassportScreen() {
    const visitedCount = state.visited.length;
    const completedAll = visitedCount >= DATA.locations.length;
    const unlockedCards = state.unlockedJobs.length + state.unlockedObs.length;
    const achievedId = getAchievedEndingId();
    const displayEndingId = state.selectedEndingId || achievedId;
    const ending = DATA.endings.find((e) => e.id === displayEndingId) || DATA.endings[0];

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
          <div class="trait-track">
            <div class="trait-fill ${t.fillClass}" style="width:${w}%"></div>
          </div>
        </div>`;
    }).join("");

    const sparkChips = DATA.imaginationSparks.map((sp) => `
      <button class="spark-chip" type="button" data-spark-pick="${esc(sp)}">${esc(sp)}</button>`).join("");

    const endingSwitch = DATA.endings.map((e) => {
      const isCurrent = e.id === ending.id;
      const isAchieved = e.id === achievedId;
      return `
        <button class="ending-chip ${isCurrent ? "active" : ""} ${!completedAll ? "locked" : ""}" data-ending-select="${e.id}">
          ${esc(e.title)}${completedAll && isAchieved ? " · 当前" : ""}
        </button>`;
    }).join("");

    const ideaQuote = state.customInvention
      ? `<div class="postcard-idea-quote"><span>我给晴屿添的小发明</span>“${esc(state.customInvention)}”</div>`
      : `<div class="postcard-idea-quote"><span>还没写下你的小发明哦</span>在下方写一条脑洞，会自动盖章印在这张明信片上～</div>`;

    return `
      ${topBarHTML("居民护照", "你的晴屿特质与纪念明信片", `<span class="progress-chip">${visitedCount}/6</span>`, "home")}
      <div class="passport-screen view-enter">
        <div class="passport-hero">
          <div class="passport-top">
            <span class="passport-id">QINGYU · 2036-0514</span>
            <span style="font-size:12px;font-weight:700;color:var(--sage);">${completedAll ? "✨ 已获居民纪念邮戳" : "漫步进行中"}</span>
          </div>
          <h3>晴屿 2036 漫游护照</h3>
          <p>${completedAll ? "你已经走遍晴屿的 6 个角落！下面这张纪念明信片，记录着你和这座海滨未来城互相点亮的一天。" : "每逛一个地标都会解锁新图鉴与特质记录，逛完 6 处即可盖上专属纪念明信片邮戳。"}</p>
          <div class="stats-mini-row">
            <div class="stat-mini">
              <strong>${visitedCount}/6</strong>
              <span>探索地标</span>
            </div>
            <div class="stat-mini">
              <strong>${unlockedCards}/12</strong>
              <span>收集图鉴</span>
            </div>
            <div class="stat-mini">
              <strong>${state.likedFeeds.length + state.savedFeeds.length}</strong>
              <span>快讯互动</span>
            </div>
          </div>
        </div>

        <!-- 开放式奇想输入框 -->
        <div class="spark-card">
          <h4>${ICONS.spark} 如果是你会给晴屿再加一项什么小发明？</h4>
          <p>不用实用，不用完美——点一下灵感火花，或者自己随便写一句话，它会被印在你的纪念明信片和快讯里！</p>
          <div class="spark-chips">${sparkChips}</div>
          <textarea class="spark-textarea" id="sparkTextarea" maxlength="80" placeholder="例如：一双会跟着海浪声打节拍的帆布鞋……">${esc(state.customInvention)}</textarea>
          <button class="spark-save-btn" type="button" data-action="saveSpark">印到明信片上</button>
        </div>

        <!-- 特质分布 -->
        <div class="panel-card">
          <h4>我的晴屿特质分布</h4>
          <div class="radar-wrap">${buildRadarSVG()}</div>
          ${bars}
        </div>

        <!-- 专属纪念明信片 / 结局 -->
        <div class="panel-card">
          <h4>${completedAll ? "专属纪念明信片（3 种结局可切换预览）" : "纪念明信片预览（逛完 6 处正式解锁）"}</h4>
          <div class="ending-switch-row">${endingSwitch}</div>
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
                <span>晴屿邮戳 · 2036.05.14</span>
                <span>${completedAll ? "已正式达成" : `还差 ${6 - visitedCount} 处地标`}</span>
              </div>
            </div>
          </div>
        </div>

        <button class="reset-btn" data-action="askReset">重置旅程，重新探索晴屿</button>
      </div>`;
  }

  /* 打开底部弹窗（故事 / 图鉴详情 / 重置确认） */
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

  /* 多轮分支故事播放器 */
  function openLocationStory(locId, stepIdx, feedbackText) {
    const loc = DATA.locations.find((l) => l.id === locId);
    if (!loc) return;
    const idx = stepIdx || 0;
    const step = loc.steps[idx];

    const dots = loc.steps.map((_, i) => `<div class="story-step-dot ${i <= idx ? "active" : ""}"></div>`).join("");
    const av = DATA.avatars[loc.npcId] || DATA.avatars.grid;

    if (!step) {
      // 完成该地点
      const firstVisit = !state.visited.includes(loc.id);
      if (firstVisit) {
        state.visited.push(loc.id);
      }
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
        state.pendingChatReplies[npcId] = {
          message: loc.chatTrigger.message,
          replies: loc.chatTrigger.replies,
          answered: false
        };
        state.chatThreads[npcId] = state.chatThreads[npcId] || [];
        state.chatThreads[npcId].push({ from: "npc", text: loc.chatTrigger.message });
        if (!state.unreadChats.includes(npcId)) {
          state.unreadChats.push(npcId);
        }
      }
      saveState();
      syncDock();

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
          <p class="story-text">${esc(feedbackText || "你在这儿待了一小会儿，海风吹过，把刚才的小故事好好收进了口袋。")}</p>
        </div>
        <div class="reward-box">
          <strong>✨ 收获记录</strong>
          <span>${unlockedList.length > 0 ? esc(unlockedList.join(" · ")) : "已更新你的晴屿特质记录"}</span>
          ${loc.chatTrigger && firstVisit ? `<span>💬 ${esc(DATA.avatars[loc.chatTrigger.npcId].name)}给你发来了一条新消息！</span>` : ""}
        </div>
        <button class="primary-action-btn" id="storyFinishBtn">${allDone ? "去护照领取纪念明信片" : "继续逛晴屿地图"}</button>
      `);

      const btn = document.getElementById("storyFinishBtn");
      if (btn) {
        btn.addEventListener("click", () => {
          closeSheet();
          if (allDone) {
            navigate("passport");
          } else {
            render();
          }
        });
      }
      return;
    }

    const choicesHTML = step.choices.map((ch, cIdx) => `
      <button class="choice-btn" data-story-choice="${cIdx}">
        ${esc(ch.text)}
        ${ch.hint ? `<span class="choice-hint">${esc(ch.hint)}</span>` : ""}
      </button>`).join("");

    openSheet(`
      <div class="story-header">
        <div class="loc-badge-icon" style="background:${loc.softBg};">${loc.emoji}</div>
        <div>
          <span class="story-place-pill">${esc(loc.shortName)} · 第 ${idx + 1}/${loc.steps.length} 段</span>
          <h3 class="story-title">${esc(loc.tagline)}</h3>
        </div>
      </div>
      <div class="story-step-dots">${dots}</div>
      ${feedbackText ? `<div class="reward-box" style="margin-bottom:10px;"><span>${esc(feedbackText)}</span></div>` : ""}
      <div class="story-card">
        <div class="story-speaker">
          <div class="msg-mini-avatar">${avatarSVG(loc.npcId)}</div>
          <span>${esc(step.speaker || av.name)}</span>
        </div>
        <p class="story-text">${esc(step.text)}</p>
      </div>
      <div class="story-choices">${choicesHTML}</div>
    `);

    const panel = document.getElementById("sheetPanel");
    if (panel) {
      panel.querySelectorAll("[data-story-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cIdx = Number(btn.dataset.storyChoice);
          const chosen = step.choices[cIdx];
          if (!chosen) return;

          // 记录特质增量
          if (chosen.traits) {
            Object.keys(chosen.traits).forEach((k) => {
              state.traits[k] = (state.traits[k] || 0) + chosen.traits[k];
            });
          }

          // 记录动态快讯
          if (chosen.feedPatch) {
            const existsIdx = state.feedPatches.findIndex((f) => f.id === chosen.feedPatch.id);
            if (existsIdx >= 0) {
              state.feedPatches[existsIdx] = chosen.feedPatch;
            } else {
              state.feedPatches.push(chosen.feedPatch);
            }
          }

          state.choicesMade[loc.id] = state.choicesMade[loc.id] || [];
          state.choicesMade[loc.id][idx] = cIdx;
          saveState();

          openLocationStory(loc.id, idx + 1, chosen.nextText || chosen.endingNote || "");
        });
      });
    }
  }

  /* 打开图鉴详情卡 */
  function openArchiveDetail(cardId, type) {
    const list = type === "jobs" ? DATA.archiveJobs : DATA.archiveObs;
    const unlockedSet = type === "jobs" ? state.unlockedJobs : state.unlockedObs;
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
          <span class="story-place-pill">${type === "jobs" ? "2036 新职业图鉴" : "晴屿生活观察卡"}</span>
          <h3 class="story-title">${esc(card.title)}</h3>
        </div>
      </div>
      <div class="story-card">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:var(--sky-deep);">${esc(card.subtitle)}</p>
        <p class="story-text">${esc(card.desc)}</p>
      </div>
      <button class="primary-action-btn" id="closeArchiveBtn">收好这张图鉴</button>
    `);

    const btn = document.getElementById("closeArchiveBtn");
    if (btn) btn.addEventListener("click", closeSheet);
  }

  /* 确认重置弹窗 */
  function openResetConfirm() {
    openSheet(`
      <h3 class="story-title" style="margin-bottom:8px;">确定重置晴屿旅程吗？</h3>
      <p style="font-size:13.5px;line-height:1.6;color:var(--ink-soft);margin:0 0 16px;">这会清空当前浏览器的探索记录、聊天回复、点赞收藏与小发明备注，让你重新体验不同分支结局。</p>
      <button class="primary-action-btn" style="background:#DC2626;box-shadow:none;" id="confirmResetBtn">确认重置并回到锁屏</button>
      <button class="secondary-action-btn" id="cancelResetBtn">先留着我的回忆</button>
    `);
    const okBtn = document.getElementById("confirmResetBtn");
    const cancelBtn = document.getElementById("cancelResetBtn");
    if (okBtn) {
      okBtn.addEventListener("click", () => {
        state = createDefaultState();
        saveState();
        closeSheet();
        render();
        showToast("已回到 2036 年 5 月 14 日的早晨");
      });
    }
    if (cancelBtn) cancelBtn.addEventListener("click", closeSheet);
  }

  /* 绑定当前视图内事件 */
  function bindViewEvents(vp) {
    // 锁屏解锁
    vp.querySelectorAll('[data-action="unlock"]').forEach((el) => {
      el.addEventListener("click", () => {
        navigate("home");
        showToast("欢迎来到晴屿！先点开地图逛逛吧");
      });
    });

    // 回到锁屏
    vp.querySelectorAll('[data-action="relock"]').forEach((el) => {
      el.addEventListener("click", () => navigate("lock"));
    });

    // 返回按钮
    vp.querySelectorAll('[data-action="back"]').forEach((el) => {
      el.addEventListener("click", () => navigate(el.dataset.target || "home"));
    });

    // 桌面 App 图标
    vp.querySelectorAll("[data-nav-tile]").forEach((el) => {
      el.addEventListener("click", () => navigate(el.dataset.navTile));
    });

    // 地图地标点击（列表与 SVG）
    vp.querySelectorAll("[data-loc-id]").forEach((el) => {
      el.addEventListener("click", () => openLocationStory(el.dataset.locId, 0, ""));
    });

    // 打开聊天会话
    vp.querySelectorAll("[data-open-chat]").forEach((el) => {
      el.addEventListener("click", () => navigate("chatThread", { npcId: el.dataset.openChat }));
    });

    // 聊天回复
    vp.querySelectorAll("[data-chat-reply]").forEach((el) => {
      el.addEventListener("click", () => {
        const npcId = el.dataset.npcId;
        const rIdx = Number(el.dataset.chatReply);
        const pending = state.pendingChatReplies[npcId];
        if (!pending || pending.answered) return;
        const chosen = pending.replies[rIdx];
        if (!chosen) return;

        state.chatThreads[npcId] = state.chatThreads[npcId] || [];
        state.chatThreads[npcId].push({ from: "me", text: chosen.replyText });
        state.chatThreads[npcId].push({ from: "npc", text: chosen.npcResponse });
        if (chosen.traits) {
          Object.keys(chosen.traits).forEach((k) => {
            state.traits[k] = (state.traits[k] || 0) + chosen.traits[k];
          });
        }
        pending.answered = true;
        saveState();
        render();
        const box = document.getElementById("chatMessagesBox");
        if (box) box.scrollTop = box.scrollHeight;
      });
    });

    // 快讯筛选
    vp.querySelectorAll("[data-feed-filter]").forEach((el) => {
      el.addEventListener("click", () => {
        state.feedFilter = el.dataset.feedFilter;
        saveState();
        render();
      });
    });

    // 快讯点赞 / 收藏
    vp.querySelectorAll("[data-feed-like]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.feedLike;
        if (state.likedFeeds.includes(id)) {
          state.likedFeeds = state.likedFeeds.filter((x) => x !== id);
        } else {
          state.likedFeeds.push(id);
          showToast("已给这条晴屿动态点亮一颗心");
        }
        saveState();
        render();
      });
    });

    vp.querySelectorAll("[data-feed-save]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.feedSave;
        if (state.savedFeeds.includes(id)) {
          state.savedFeeds = state.savedFeeds.filter((x) => x !== id);
        } else {
          state.savedFeeds.push(id);
          showToast("已收进快讯收藏夹");
        }
        saveState();
        render();
      });
    });

    // 图鉴切换标签
    vp.querySelectorAll("[data-archive-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        state.archiveTab = el.dataset.archiveTab;
        saveState();
        render();
      });
    });

    // 图鉴详情
    vp.querySelectorAll("[data-archive-id]").forEach((el) => {
      el.addEventListener("click", () => openArchiveDetail(el.dataset.archiveId, el.dataset.archiveType));
    });

    // 奇想火花标签点击
    vp.querySelectorAll("[data-spark-pick]").forEach((el) => {
      el.addEventListener("click", () => {
        const ta = document.getElementById("sparkTextarea");
        if (ta) {
          ta.value = el.dataset.sparkPick;
          ta.focus();
        }
      });
    });

    // 保存“我的小发明”
    vp.querySelectorAll('[data-action="saveSpark"]').forEach((el) => {
      el.addEventListener("click", () => {
        const ta = document.getElementById("sparkTextarea");
        if (!ta) return;
        const val = ta.value.trim();
        if (!val) {
          showToast("先写一句话，或者点上面的灵感标签吧");
          return;
        }
        state.customInvention = val.slice(0, 80);
        state.traits.curiosity = (state.traits.curiosity || 0) + 1;
        saveState();
        render();
        showToast("已盖章印上你的纪念明信片与快讯！");
      });
    });

    // 切换预览结局明信片
    vp.querySelectorAll("[data-ending-select]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedEndingId = el.dataset.endingSelect;
        saveState();
        render();
      });
    });

    // 重置按钮
    vp.querySelectorAll('[data-action="askReset"]').forEach((el) => {
      el.addEventListener("click", openResetConfirm);
    });
  }

  /* 全局事件绑定 */
  function init() {
    const dock = document.getElementById("phoneDock");
    if (dock) {
      dock.querySelectorAll(".dock-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          navigate(btn.dataset.nav);
        });
      });
    }

    const backdrop = document.getElementById("sheetBackdrop");
    if (backdrop) {
      backdrop.addEventListener("click", closeSheet);
    }

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
