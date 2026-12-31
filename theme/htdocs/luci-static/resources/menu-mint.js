"use strict";
"require baseclass";
"require ui";
const mzWp = typeof window !== "undefined" && window.mzWpUtil ? window.mzWpUtil : {};
let mzMenuRef = null;
function shuffle(a) {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}
function mzIsMobileUA() {
  return mzWp && typeof mzWp.isMobileUA === "function" ? mzWp.isMobileUA() : false;
}
function mzReinitWallpaper() {
  if (mzWp && typeof mzWp.dropSessionCache === "function") mzWp.dropSessionCache(mzIsMobileUA());
  document.documentElement.style.removeProperty("--mz-wallpaper");
  if (mzMenuRef && typeof mzMenuRef.initGlobalWallpaper === "function") mzMenuRef.initGlobalWallpaper();
}
function mzClearPhotoWallpaper(root, body) {
  root.style.removeProperty("--mz-wallpaper");
  root.style.removeProperty("--mz-wallpaper-blur");
  body.classList.remove("mz-wp-custom");
}
window.mzWallpaperRefresh = mzReinitWallpaper;
const VT_RAIL_KEY = "mz.nav.rail";
const VT_PINS_KEY = "mint.nav.pins";
function storageGet(k) {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
}
function storageSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch (e) {
  }
}
function isZhLang() {
  const l = String(document.documentElement.getAttribute("lang") || navigator.language || "").toLowerCase();
  return l.indexOf("zh") === 0;
}
function navText(en, zh) {
  return isZhLang() ? zh || en : en;
}
function iconFor(name) {
  if (/overview|dashboard|home/.test(name)) return "dashboard";
  if (/^(status|system|network|services|vpn|statistics)$/.test(name)) return name;
  if (/nas|storage|disk/.test(name)) return "storage";
  return "generic";
}
const ICONS = {
  monitor: [["rect", { x: "3", y: "4", width: "18", height: "13", rx: "2" }], ["path", { d: "M8 21h8M12 17v4" }]],
  refresh: [["path", { d: "M20 5v5h-5M4 19v-5h5M4 10a8 8 0 0 1 14-3l2 3M20 14a8 8 0 0 1-14 3l-2-3" }]],
  lanports: [["path", { d: "M6 4h12v3h3v12H3V7h3zM7 15v4m3-4v4m4-4v4m3-4v4" }]],
  apnode: [["path", { d: "M4 10Q12 2 20 10M7 13q5-5 10 0M12 16v5" }], ["circle", { cx: "12", cy: "16", r: "1.5" }]],
  routes: [["path", { d: "M6 16V4M3 7l3-3 3 3M6 16c0-6 10-2 10-8V5m-3 3 3-3 3 3" }], ["circle", { cx: "6", cy: "18.5", r: "2.5" }]],
  globe: [["circle", { cx: "12", cy: "12", r: "9" }], ["path", { d: "M3 12h18M12 3q8 9 0 18-8-9 0-18Z" }]],
  wall: [["path", { d: "M2.5 4.5h19v15h-19zM3 9.5h18M3 14.5h18M8 5v4m8-4v4m-4 1v4m-4 1v4m8-4v4" }]],
  shell: [["path", { d: "M3 5h18v14H3zM6.5 9l3 3-3 3m6.5 0h4" }]],
  tune: [["path", { d: "M3 7h3m5 0h10M3 17h10m5 0h3" }], ["circle", { cx: "8.5", cy: "7", r: "2.5" }], ["circle", { cx: "15.5", cy: "17", r: "2.5" }]],
  calendar: [["path", { d: "M4 6h16v15H4zM8 3v5m8-5v5M4 11h16M8 15h1m4 0h1" }]],
  bulb: [["path", { d: "M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8ZM10 21h4" }]],
  backup: [["path", { d: "M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5" }]],
  reboot: [["path", { d: "M5 8a8.5 8.5 0 1 1-1 7M4 3v6h6" }]],
  grip: [
    ["circle", { cx: "9", cy: "6.5", r: ".75" }],
    ["circle", { cx: "15", cy: "6.5", r: ".75" }],
    ["circle", { cx: "9", cy: "12", r: ".75" }],
    ["circle", { cx: "15", cy: "12", r: ".75" }],
    ["circle", { cx: "9", cy: "17.5", r: ".75" }],
    ["circle", { cx: "15", cy: "17.5", r: ".75" }]
  ],
  unpin: [["path", { d: "M6 6l12 12M6 18 18 6" }]],
  star: [["path", { d: "m12 2.5 2.9 6.1 6.7.9-4.9 4.7 1.2 6.8-5.9-3.3L6.1 21l1.2-6.8-4.9-4.7 6.7-.9Z" }]],
  wireless: [["path", { d: "M2 8q10-9 20 0M5 11.6Q12 5 19 11.6M8.2 15q3.8-3.7 7.6 0M11.5 18.5h1" }]],
  forwarding: [["path", { d: "M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" }]],
  dashboard: [["rect", { x: "3.5", y: "3.5", width: "7", height: "9", rx: "1.5" }], ["rect", { x: "13.5", y: "3.5", width: "7", height: "5", rx: "1.5" }], ["rect", { x: "13.5", y: "11.5", width: "7", height: "9", rx: "1.5" }], ["rect", { x: "3.5", y: "15.5", width: "7", height: "5", rx: "1.5" }]],
  status: [["path", { d: "M3 12h3.5l2.5-6.5 5 13 2.5-6.5H21" }]],
  system: [["rect", { x: "5.5", y: "5.5", width: "13", height: "13", rx: "2" }], ["rect", { x: "9.5", y: "9.5", width: "5", height: "5", rx: ".8" }], ["path", { d: "M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3" }]],
  network: [["rect", { x: "9", y: "3", width: "6", height: "5", rx: "1" }], ["rect", { x: "3", y: "16", width: "6", height: "5", rx: "1" }], ["rect", { x: "15", y: "16", width: "6", height: "5", rx: "1" }], ["path", { d: "M12 8v4M6 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" }]],
  services: [["rect", { x: "4", y: "4", width: "7", height: "7", rx: "1.5" }], ["rect", { x: "13", y: "4", width: "7", height: "7", rx: "1.5" }], ["rect", { x: "4", y: "13", width: "7", height: "7", rx: "1.5" }], ["path", { d: "M16.5 13v7M13 16.5h7" }]],
  vpn: [["path", { d: "M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6z" }], ["path", { d: "m9 12 2 2 4-4" }]],
  statistics: [["path", { d: "M5 20v-8M10 20V5M15 20v-5M20 20V9M3 20.5h18" }]],
  storage: [["ellipse", { cx: "12", cy: "6", rx: "7", ry: "2.5" }], ["path", { d: "M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" }]],
  generic: [["circle", { cx: "12", cy: "12", r: "8" }], ["circle", { cx: "12", cy: "12", r: "2.2" }]],
  page: [["path", { d: "M7 3.5h6.5l4.5 4.5v12.5H7z" }], ["path", { d: "M13.5 3.5V8H18" }]],
  log: [["path", { d: "M6 3.5h8l4 4v13H6z" }], ["path", { d: "M14 3.5V7.5H18M9 11.5h6M9 14.5h6M9 17.5h4" }]],
  pkg: [["path", { d: "M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2Z" }], ["path", { d: "M4.5 7.2 12 11.4l7.5-4.2M12 11.4V21M8.25 5.1l7.5 4.2" }]],
  caret: [["path", { d: "m9 6 6 6-6 6" }]],
  back: [["path", { d: "m15 6-6 6 6 6" }]],
  down: [["path", { d: "m6 9 6 6 6-6" }]],
  search: [["circle", { cx: "11", cy: "11", r: "6.5" }], ["path", { d: "m16 16 4.5 4.5" }]],
  sun: [["circle", { cx: "12", cy: "12", r: "4" }], ["path", { d: "M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" }]],
  moon: [["path", { d: "M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" }]],
  auto: [["circle", { cx: "12", cy: "12", r: "8" }], ["path", { d: "M12 4a8 8 0 0 1 0 16z", "class": "vt-fill" }]],
  logout: [["path", { d: "M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" }], ["path", { d: "M10 8l-4 4 4 4M6 12h10" }]],
  info: [["circle", { cx: "12", cy: "12", r: "8.5" }], ["path", { d: "M12 11v5.5" }], ["circle", { cx: "12", cy: "7.75", r: ".6" }]],
  more: [["circle", { cx: "5.5", cy: "12", r: ".9" }], ["circle", { cx: "12", cy: "12", r: ".9" }], ["circle", { cx: "18.5", cy: "12", r: ".9" }]],
  palette: [["path", { d: "M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a2 2 0 0 1 0-4h4.5A3.5 3.5 0 0 0 21 8.5C21 5.4 17 3 12 3Z" }], ["circle", { cx: "7.5", cy: "10.5", r: ".9" }], ["circle", { cx: "10.5", cy: "7.5", r: ".9" }], ["circle", { cx: "15", cy: "7.5", r: ".9" }]]
};
const SVGNS = "http://www.w3.org/2000/svg";
function vtSvg(name, size) {
  const s = document.createElementNS(SVGNS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", String(size || 20));
  s.setAttribute("height", String(size || 20));
  s.setAttribute("class", "vt-svg");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  (ICONS[name] || ICONS.generic || []).forEach((part) => {
    const el2 = document.createElementNS(SVGNS, part[0]);
    Object.keys(part[1] || {}).forEach((k) => el2.setAttribute(k, String(part[1][k])));
    s.appendChild(el2);
  });
  return s;
}
const PAGE_GLYPH = {
  network: "lanports",
  wireless: "wireless",
  routes: "routes",
  routesj: "routes",
  dhcp: "forwarding",
  dns: "globe",
  diagnostics: "status",
  firewall: "wall",
  nftables: "wall",
  iptables: "wall",
  overview: "dashboard",
  processes: "system",
  logs: "log",
  syslog: "log",
  dmesg: "log",
  realtime: "statistics",
  channel_analysis: "wireless",
  system: "tune",
  admin: "vpn",
  startup: "shell",
  crontab: "calendar",
  leds: "bulb",
  flash: "backup",
  reboot: "reboot",
  "package-manager": "pkg",
  opkg: "pkg",
  plugins: "pkg",
  docker: "pkg",
  dockerman: "pkg",
  mounts: "storage",
  samba4: "storage",
  ksmbd: "storage",
  "hd-idle": "storage",
  cifsd: "storage",
  diskman: "storage",
  aria2: "storage",
  transmission: "storage",
  qbittorrent: "storage",
  attendedsysupgrade: "refresh",
  style: "palette",
  nikki: "globe",
  openclash: "globe",
  passwall: "globe",
  passwall2: "globe",
  mihomo: "globe",
  homeproxy: "globe",
  shadowsocksr: "globe",
  ssr: "globe",
  v2ray: "globe",
  xray: "globe",
  "sing-box": "globe",
  bypass: "globe",
  dae: "globe",
  daed: "globe",
  ddns: "globe",
  acme: "globe",
  "https-dns-proxy": "globe",
  smartdns: "globe",
  unbound: "globe",
  stubby: "globe",
  mosdns: "globe",
  uhttpd: "globe",
  nginx: "globe",
  haproxy: "globe",
  wireguard: "vpn",
  amneziawg: "vpn",
  tailscale: "vpn",
  zerotier: "vpn",
  openvpn: "vpn",
  banip: "vpn",
  crowdsec: "vpn",
  adblock: "vpn",
  adguardhome: "vpn",
  fail2ban: "vpn",
  upnp: "forwarding",
  pbr: "routes",
  mwan3: "routes",
  linkpool: "routes",
  sqm: "tune",
  qos: "tune",
  "nft-qos": "tune",
  ttyd: "shell",
  terminal: "shell",
  statistics: "statistics",
  nlbw: "statistics",
  vnstat: "statistics",
  vnstat2: "statistics",
  netdata: "statistics",
  wol: "lanports",
  etherwake: "lanports"
};
function el(tag, attrs, kids) {
  const n = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach((k) => {
      const v = attrs[k];
      if (v === null || v === void 0 || v === false) return;
      if (k === "class") n.className = v;
      else n.setAttribute(k, v === true ? "" : String(v));
    });
  }
  if (kids !== void 0 && kids !== null) {
    const list = Array.isArray(kids) ? kids : [kids];
    list.forEach((c) => {
      if (c === null || c === void 0 || c === false || c === "") return;
      n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    });
  }
  return n;
}
function readPins() {
  try {
    const v = JSON.parse(storageGet(VT_PINS_KEY) || "[]");
    return new Set(Array.isArray(v) ? v : []);
  } catch (e) {
    return /* @__PURE__ */ new Set();
  }
}
function writePins(set) {
  storageSet(VT_PINS_KEY, JSON.stringify(Array.from(set)));
}
return baseclass.extend({
  __init__() {
    mzMenuRef = this;
    this.root = document.documentElement;
    this.dp = (L.env.dispatchpath || []).slice();
    this.currentRoute = this.dp.slice(1).join("/");
    this.mqNarrow = window.matchMedia("(max-width: 900px)");
    this.mqMobile = window.matchMedia("(max-width: 720px)");
    this.pins = readPins();
    this.granted = /* @__PURE__ */ new Map();
    this.flyOpenCat = null;
    this.initRailPin();
    this.initThemeToggle();
    this.initLogout();
    this.initGlobalWallpaper();
    this.initZoneColors();
    this.initPaletteTriggers();
    this.initChromeSync();
    this.initToastStack();
    this.initModalGuard();
    this.initDrawerScrollLock(); this.initDropdownClamp();
		this.initModalTabScroll();
    ui.menu.load().then((tree) => {
      const admin = tree && tree.children && tree.children.admin ? tree.children.admin : tree;
      this.admin = admin;
      this.buildCats(admin);
      this.renderRail();
      this.syncBrandLink();
      this.renderCrumbs();
      this.renderTabs();
      this.syncRail();
      this.restoreMobileMenuState();
      this.scrollActiveCbiTabIntoView();
      window.setTimeout(() => this.scrollActiveCbiTabIntoView(), 900);
    }).catch(() => {
    });
    const fly = document.getElementById("vt-flyout");
    const scrim = document.getElementById("vt-scrim");
    if (scrim) scrim.addEventListener("click", () => this.closeFlyout(false));
    document.addEventListener("click", (ev) => {
      if (!fly || fly.hidden) return;
      if (fly.contains(ev.target) || ev.target.closest && ev.target.closest(".vt-rail")) return;
      this.closeFlyout(false);
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (this.pal) {
          this.closePalette();
          return;
        }
        if (fly && !fly.hidden) {
          ev.preventDefault();
          this.closeFlyout(true);
        }
      }
    });
    const onMq = () => {
      this.closeFlyout(false);
      this.syncRail();
    };
    [this.mqNarrow, this.mqMobile].forEach((mq) => {
      if (mq.addEventListener) mq.addEventListener("change", onMq);
      else if (mq.addListener) mq.addListener(onMq);
    });
    window.addEventListener("resize", () => {
      if (fly && !fly.hidden) this.placeMenu();
    });
    window.addEventListener("storage", (ev) => {
      if (ev.key === VT_PINS_KEY) {
        this.pins = readPins();
        this.renderQuick();
        this.syncPinButtons();
      }
    });
  },
  isMobileUA() {
    return mzWp.isMobileUA();
  },
  initGlobalWallpaper() {
    if (document.getElementById("mz-login"))
      return;
    const root = document.documentElement;
    const body = document.body;
    body.classList.add("mz-has-wallpaper");
    if (root.getAttribute("data-theme") === "dark") {
      root.style.removeProperty("--mz-wallpaper");
      root.style.removeProperty("--mz-wallpaper-overlay");
      root.style.removeProperty("--mz-wallpaper-blur");
      body.classList.remove("mz-wp-custom");
      return;
    }
    const cfg = window.mintWallpaper;
    if (!cfg || cfg.enabled === false) {
      mzClearPhotoWallpaper(root, body);
      body.classList.remove("mz-has-wallpaper");
      return;
    }
    if (cfg.overlay != null)
      root.style.setProperty("--mz-wallpaper-overlay", String(cfg.overlay));
    if (cfg.blur && parseInt(cfg.blur) > 0)
      root.style.setProperty("--mz-wallpaper-blur", parseInt(cfg.blur) + "px");
    else
      root.style.removeProperty("--mz-wallpaper-blur");
    const mobile = this.isMobileUA();
    const grp = mobile ? cfg.mobile || {} : cfg.pc || {};
    if (grp.mode === "custom") {
      if (grp.url)
        this.applyPhotoWallpaper([grp.url], null);
      else
        mzClearPhotoWallpaper(root, body);
      return;
    }
    if (cfg.ui_random !== true) {
      mzClearPhotoWallpaper(root, body);
      return;
    }
    const CACHE_KEY = "mz-wp-url-" + (mobile ? "mobile" : "pc");
    const CACHE_TTL = 5 * 60 * 1e3;
    let cached = null;
    try {
      cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    } catch (e) {
      cached = null;
    }
    const cacheFresh = cached && cached.url && Date.now() - (cached.ts || 0) < CACHE_TTL;
    let urls;
    if (grp.proxy) {
      urls = [grp.proxy];
    } else if (cacheFresh) {
      urls = [cached.url];
    } else {
      const sources = grp.sources && grp.sources.length ? grp.sources : [mzWp.randomUrl(mobile)];
      urls = shuffle(sources).map((u) => u + (u.indexOf("?") >= 0 ? "&" : "?") + "_mzt=" + Date.now());
    }
    this.applyPhotoWallpaper(urls, CACHE_KEY);
  },
  /* Preload, then paint. Shared by both flows above.
     `cacheKey` is the sessionStorage slot for the random 5-minute reuse
     window; an explicit selection passes null because its URL is stable.
     The moment the photo is painted the built-in character layer is stood
     down (mz-wp-custom), which saves a composited layer and guarantees
     nothing bleeds through a semi-transparent image. */
  applyPhotoWallpaper(urls, cacheKey) {
    const cfg = window.mintWallpaper || {};
    const root = document.documentElement;
    urls = urls.map((u) => mzWp.stamp(u));
    let imgRef = null;
    const timer = window.setTimeout(() => {
      if (imgRef) imgRef.src = "";
    }, 16e3);
    const tryNext = (i) => {
      if (i >= urls.length) {
        window.clearTimeout(timer);
        mzClearPhotoWallpaper(root, document.body);
        return;
      }
      const img = new Image();
      imgRef = img;
      img.referrerPolicy = "no-referrer";
      img.onload = () => {
        window.clearTimeout(timer);
        root.style.setProperty("--mz-wallpaper", 'url("' + urls[i] + '")');
        if (cfg.overlay != null)
          root.style.setProperty("--mz-wallpaper-overlay", String(cfg.overlay));
        if (cfg.blur && parseInt(cfg.blur) > 0)
          root.style.setProperty("--mz-wallpaper-blur", parseInt(cfg.blur) + "px");
        else
          root.style.removeProperty("--mz-wallpaper-blur");
        document.body.classList.add("mz-wp-custom");
        if (cacheKey) {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ url: urls[i], ts: Date.now() }));
          } catch (e) {
          }
        }
      };
      img.onerror = () => {
        img.src = "";
        tryNext(i + 1);
      };
      img.src = urls[i];
    };
    tryNext(0);
  },
  /* Re-run the wallpaper resolution from scratch. Used after the
     settings page changed something: the old URL is dropped from the
     session cache, the version stamp makes the new one uncached, and
     the glass layer is re-applied without a page reload. */
  reinitWallpaper() {
    mzReinitWallpaper();
  },
  /* ---------------- Mint navigation model ---------------- */
  buildCats(admin) {
    const mapSubs = (node, depth) => {
      if (!node || depth > 3) return [];
      return ui.menu.getChildren(node).filter((c) => c.name !== "logout").map((c) => ({
        name: c.name,
        title: _(c.title),
        navTitle: _(c.title),
        subs: mapSubs(c, depth + 1)
      }));
    };
    this.cats = ui.menu.getChildren(admin).filter((c) => c.name !== "logout").map((c) => {
      const raw = admin.children[c.name];
      const pages = ui.menu.getChildren(c).map((p) => {
        const rawPage = raw && raw.children && raw.children[p.name];
        const subs = rawPage ? ui.menu.getChildren(rawPage).filter((s) => s.name !== "logout").map((s) => ({
          name: s.name,
          title: _(s.title),
          navTitle: _(s.title),
          subs: mapSubs(s, 2)
        })) : [];
        const title = _(p.title);
        return { name: p.name, title, navTitle: title, subs };
      });
      return {
        name: c.name,
        title: _(c.title),
        icon: iconFor(c.name),
        leaf: !(c.action && c.action.type === "firstchild"),
        pages
      };
    }).filter((c) => c.leaf || c.pages.length);
    for (const cat of this.cats) {
      if (cat.leaf) {
        this.granted.set(cat.name, { segs: [cat.name], title: cat.title, icon: cat.icon, group: cat.title });
      }
      const walk = (list, segsPrefix) => {
        for (const p of list) {
          const segs = segsPrefix.concat(p.name);
          const key = segs.join("/");
          this.granted.set(key, { segs, title: p.navTitle || p.title, icon: this.pageGlyphIcon(segs[1]), group: cat.title, path: cat.title });
          if (p.subs && p.subs.length) walk(p.subs, segs);
        }
      };
      walk(cat.pages, [cat.name]);
    }
    this.pageGlyph = PAGE_GLYPH;
  },
  pageGlyphIcon(name) {
    return this.pageGlyph && this.pageGlyph[name] || "page";
  },
  /* ---------------- Rail & Pinned ---------------- */
  isPinned() {
    return this.root.getAttribute("data-rail") === "pinned" && !this.mqNarrow.matches;
  },
  initRailPin() {
    const pin = document.getElementById("vt-rail-pin");
    this._pinCaption = el("span", { "class": "vt-rail-label" });
    if (pin) {
      pin.appendChild(this._pinCaption);
      pin.addEventListener("click", () => {
        const next = this.isPinned() ? "rail" : "pinned";
        storageSet(VT_RAIL_KEY, next);
        this.closeFlyout(false);
        this.syncRail();
      });
    }
  },
  syncRail() {
    const pref = storageGet(VT_RAIL_KEY) || "pinned";
    const pinned = !this.mqNarrow.matches && pref === "pinned";
    if (pinned) this.root.setAttribute("data-rail", "pinned");
    else if (this.root.getAttribute("data-rail") === "pinned") this.root.removeAttribute("data-rail");
    document.querySelectorAll("#vt-rail-list > .vt-rail-item").forEach((li) => {
      const button = li.querySelector(":scope > .vt-rail-link");
      if (!button) return;
      if (li._expanded !== void 0 && li._reveal) li._reveal(li._expanded, true);
      button.setAttribute("aria-controls", pinned && li.querySelector(":scope > .vt-rail-sub") ? li.querySelector(":scope > .vt-rail-sub").id : "vt-flyout");
      button.setAttribute("aria-expanded", String(pinned && li.classList.contains("is-expanded")));
    });
    if (pinLabelSync(this, pinned)) {
    }
    function pinLabelSync(self, isPin) {
      if (self._pinCaption) {
        const label = isPin ? navText("Collapse navigation", "\u6536\u8D77\u5BFC\u822A\u680F") : navText("Expand navigation", "\u5C55\u5F00\u5BFC\u822A\u680F");
        self._pinCaption.textContent = label;
        const pinBtn = document.getElementById("vt-rail-pin");
        if (pinBtn) {
          pinBtn.setAttribute("aria-pressed", String(isPin));
          pinBtn.setAttribute("aria-label", label);
          pinBtn.setAttribute("title", label);
        }
      }
      return true;
    }
  },
  renderRail() {
    const list = document.getElementById("vt-rail-list");
    if (!list) return;
    list.textContent = "";
    this.quick = el("li", { "class": "vt-quick", hidden: true });
    this.renderQuick();
    list.appendChild(this.quick);
    let openCatIdx = -1;
    this.cats.forEach((cat, idx) => {
      const active = this.dp[1] === cat.name || cat.leaf && this.currentRoute === cat.name;
      const li = el("li", { "class": "vt-rail-item" + (active ? " is-active" : ""), "data-cat": cat.name });
      li._cat = cat;
      if (cat.leaf) {
        const a = el("a", { "class": "vt-rail-link", href: L.url("admin", cat.name), "aria-current": active ? "page" : null, "aria-label": cat.title }, [
          vtSvg(cat.icon, 20),
          el("span", { "class": "vt-rail-label" }, [cat.title])
        ]);
        li.appendChild(a);
        list.appendChild(li);
        return;
      }
      const link = el("button", { type: "button", "class": "vt-rail-link", "aria-expanded": "false", "aria-controls": "vt-flyout", "aria-label": cat.title }, [
        vtSvg(cat.icon, 20),
        el("span", { "class": "vt-rail-label" }, [cat.title])
      ]);
      const caret = vtSvg("caret", 14);
      caret.setAttribute("class", "vt-svg vt-rail-caret");
      link.appendChild(caret);
      const sub = this.pageList(cat, true, false);
      sub.setAttribute("id", "vt-pages-" + idx);
      link.setAttribute("aria-controls", sub.id);
      li.appendChild(link);
      li.appendChild(sub);
      const containsCurrent = this.currentRoute === cat.name || this.currentRoute.indexOf(cat.name + "/") === 0;
      this.branch(li, link, link, sub, containsCurrent || active && !cat.pages.length, true);
      link.addEventListener("click", (ev) => {
        ev.preventDefault();
        this.handleRailClick(ev, cat, li, link);
      });
      if (active && openCatIdx < 0) openCatIdx = idx;
      list.appendChild(li);
    });
    list.insertBefore(this.quick, list.children[1] || null);
  },
  syncBrandLink() {
    const brand = document.querySelector(".vt-brand[data-mz-brand]");
    if (!brand) return;
    const dash = document.querySelector('#vt-rail-list a.vt-rail-link[href$="/admin/dashboard"]');
    if (dash && dash.getAttribute("href")) brand.setAttribute("href", dash.getAttribute("href"));
  },
  branch(item, row, button, sub, open, rail) {
    let motion = null;
    item._expanded = false;
    const show = (next, instant) => {
      next = !!next;
      if (!instant && next === item._expanded) return;
      item._expanded = next;
      if (motion) {
        try {
          motion.cancel();
        } catch (e) {
        }
        motion = null;
      }
      item.classList.toggle(rail ? "is-expanded" : "vt-open", next);
      button.setAttribute("aria-expanded", String(next));
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const animate = !instant && !reduce && typeof sub.animate === "function" && sub.getClientRects().length;
      if (!animate) {
        sub.hidden = !next;
        return;
      }
      const start = next ? 0 : sub.scrollHeight;
      const end = next ? sub.scrollHeight : 0;
      sub.hidden = false;
      sub.style.overflow = "clip";
      motion = sub.animate([
        { height: start + "px", opacity: next ? 0 : 1 },
        { height: end + "px", opacity: next ? 1 : 0 }
      ], { duration: next ? 190 : 145, easing: "cubic-bezier(.22,.78,.26,1)" });
      motion.onfinish = () => {
        motion = null;
        sub.hidden = !next;
        sub.style.removeProperty("overflow");
      };
      motion.oncancel = () => {
        sub.style.removeProperty("overflow");
      };
    };
    item._reveal = show;
    show(open, true);
  },
  bookmark(segs, title) {
    const key = segs.join("/");
    const b = el("button", { "class": "vt-nav-pin", type: "button", "data-pin": key }, [vtSvg("star", 14)]);
    b._syncPin = () => {
      const pinned = this.pins.has(key);
      b.setAttribute("aria-pressed", String(pinned));
      const label = pinned ? navText("Unpin %s", "\u53D6\u6D88\u7F6E\u9876 %s").replace("%s", title) : navText("Pin %s", "\u7F6E\u9876 %s").replace("%s", title);
      b.setAttribute("title", label);
      b.setAttribute("aria-label", label);
    };
    b._syncPin();
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (this.pins.has(key)) this.pins.delete(key);
      else this.pins.add(key);
      writePins(this.pins);
      this.renderQuick();
      this.syncPinButtons();
    });
    return b;
  },
  syncPinButtons() {
    document.querySelectorAll(".vt-nav-pin").forEach((b) => {
      if (b._syncPin) b._syncPin();
    });
  },
  renderQuick() {
    const slot = this.quick;
    if (!slot) return;
    slot.textContent = "";
    const items = [];
    this.pins.forEach((key) => {
      const e = this.granted.get(key);
      if (e) items.push({ key, entry: e });
    });
    slot.hidden = !items.length;
    if (!items.length) return;
    slot.appendChild(el("span", { "class": "vt-quick-heading" }, [navText("Pinned", "\u7F6E\u9876")]));
    for (const { key, entry } of items) {
      const icon = entry.icon || "page";
      const a = el("a", { href: L.url("admin", ...entry.segs), "aria-label": entry.title }, [vtSvg(icon, 16), el("span", {}, [entry.title])]);
      const unpin = el("button", { type: "button", "class": "vt-unpin", "aria-label": entry.title, title: navText("Unpin", "\u53D6\u6D88\u7F6E\u9876") }, [vtSvg("unpin", 14)]);
      const row = el("div", { "class": "vt-nav-row", "data-pin-row": key }, [a, unpin]);
      unpin.addEventListener("click", () => {
        this.pins.delete(key);
        writePins(this.pins);
        this.renderQuick();
        this.syncPinButtons();
      });
      slot.appendChild(row);
    }
  },
  pageList(cat, inline, expandSubs) {
    const ul = el("ul", { "class": inline ? "vt-rail-sub" : "vt-fly-list", role: "list" });
    const parentId = "vt-sub-" + this.cats.indexOf(cat) + (inline ? "-in" : "-out");
    const buildRowsInto = (nodes, segsBase, isSub, level, targetUl) => {
      nodes.forEach((p, i) => {
        const segs = segsBase.concat(p.name);
        const route = segs.join("/");
        const isActive = this.currentRoute === route;
        const cls = inline || isSub ? "vt-nav-page" : "vt-fly-link";
        const kids = isSub ? [p.navTitle || p.title] : [vtSvg(this.pageGlyphIcon(p.name), 16), el("span", {}, [p.navTitle || p.title])];
        const a = el("a", { href: L.url("admin", ...segs), "class": cls, "aria-current": isActive ? "page" : null }, kids);
        const row = el("div", { "class": "vt-nav-row" }, [a, this.bookmark(segs, p.title)]);
        const li = el("li", { "data-route": route }, [row]);
        targetUl.appendChild(li);
        if (p.subs && p.subs.length && level < 4) {
          const id = parentId + "-" + level + "-" + i + "-" + (isSub ? "s" : "p");
          const sub = el("ul", { "class": "vt-nav-tabs", id }, []);
          const btn = el("button", { type: "button", "class": "vt-nav-expand", "aria-label": p.title, "aria-controls": id }, [vtSvg("caret", 14)]);
          row.appendChild(btn);
          li.classList.add("vt-has-kids");
          li.appendChild(sub);
          buildRowsInto(p.subs, segs, true, level + 1, sub);
          const hasHere = this.currentRoute === route || this.currentRoute.indexOf(route + "/") === 0;
          this.branch(li, row, btn, sub, hasHere || !inline && !!expandSubs, false);
        }
      });
    };
    buildRowsInto(cat.pages, [cat.name], false, 0, ul);
    return ul;
  },
  /* ---------------- Flyout (collapsed rail + mobile bottom sheet) ---------------- */
  handleRailClick(ev, cat, li, link) {
    if (this.isPinned()) {
      if (li._reveal) li._reveal(!li._expanded);
      return;
    }
    const fly = document.getElementById("vt-flyout");
    if (fly && !fly.hidden && fly.getAttribute("data-cat") === cat.name) {
      this.closeFlyout(true);
      return;
    }
    this.openFlyout(cat, li, link, ev.detail === 0);
  },
  restoreMobileMenuState() {
    if (!this.mqMobile || !this.mqMobile.matches) return;
    const list = document.getElementById("vt-rail-list");
    if (!list) return;
    const readStore = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
    const writeStore = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };

    const savedSL = readStore("mz-mob-rail-sl");
    let targetSL = null;
    if (savedSL !== null && isFinite(parseFloat(savedSL))) {
      targetSL = parseFloat(savedSL);
    } else {
      const activeLi = list.querySelector(".vt-rail-item.is-active") || list.querySelector(".vt-rail-item.is-open");
      if (activeLi) {
        const itemLeft = activeLi.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
        targetSL = itemLeft - (list.clientWidth - activeLi.offsetWidth) / 2;
      }
    }

    let guarding = true;
    const applyTarget = () => {
      if (!guarding || targetSL === null || !this.mqMobile.matches) return;
      const max = Math.max(0, list.scrollWidth - list.clientWidth);
      list.scrollLeft = Math.max(0, Math.min(max, targetSL));
      writeStore("mz-mob-rail-sl", String(Math.round(list.scrollLeft)));
    };
    const stopGuard = () => {
      guarding = false;
      targetSL = null;
    };
    const rail = document.getElementById("vt-rail") || list;
    ["touchstart", "pointerdown", "wheel", "mousedown"].forEach((evt) => {
      rail.addEventListener(evt, stopGuard, { passive: true, capture: true });
    });
    applyTarget();
    [0, 80, 250, 600, 1200, 2000].forEach((ms) => window.setTimeout(applyTarget, ms));
    window.setTimeout(() => { guarding = false; }, 2100);

    list.addEventListener("scroll", () => {
      if (!guarding && this.mqMobile.matches) writeStore("mz-mob-rail-sl", String(Math.round(list.scrollLeft)));
    }, { passive: true });

    window.addEventListener("pagehide", () => {
      if (!this.mqMobile.matches) return;
      writeStore("mz-mob-rail-sl", String(Math.round(list.scrollLeft)));
      const fl = document.querySelector("#vt-flyout .vt-fly-list");
      if (fl) writeStore("mz-mob-fly-st", String(Math.round(fl.scrollTop)));
    });

    const fly = document.getElementById("vt-flyout");
    if (fly) {
      fly.addEventListener("click", (ev) => {
        const t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest("a")) {
          try {
            sessionStorage.removeItem("mz-mob-fly-cat");
            sessionStorage.removeItem("mz-mob-fly-st");
            sessionStorage.removeItem("mz-mob-fly-routes");
          } catch (e) {}
          writeStore("mz-mob-rail-sl", String(Math.round(list.scrollLeft)));
          return;
        }
        if (t.closest(".vt-nav-expand")) {
          window.setTimeout(() => {
            const routes = Array.from(fly.querySelectorAll("li[data-route]")).filter((li) => li.classList.contains("vt-open")).map((li) => li.getAttribute("data-route"));
            writeStore("mz-mob-fly-routes", JSON.stringify(routes));
            const fl = fly.querySelector(".vt-fly-list");
            if (fl) writeStore("mz-mob-fly-st", String(Math.round(fl.scrollTop)));
          }, 230);
        }
      });
      fly.addEventListener("scroll", (ev) => {
        if (ev.target && ev.target.classList && ev.target.classList.contains("vt-fly-list")) {
          writeStore("mz-mob-fly-st", String(Math.round(ev.target.scrollTop)));
        }
      }, true);
    }

    const savedCat = readStore("mz-mob-fly-cat");
    if (savedCat && this.cats) {
      const cat = this.cats.find((c) => c.name === savedCat);
      const li = list.querySelector('.vt-rail-item[data-cat="' + savedCat + '"]');
      if (cat && li && fly) {
        const btn = li.querySelector(":scope > .vt-rail-link");
        if (btn) {
          this._restoringFly = true;
          this.openFlyout(cat, li, btn, false);
          let savedRoutes = null;
          try { savedRoutes = JSON.parse(readStore("mz-mob-fly-routes") || "null"); } catch (e) {}
          if (Array.isArray(savedRoutes)) {
            const set = new Set(savedRoutes);
            fly.querySelectorAll("li.vt-has-kids[data-route]").forEach((n) => {
              if (n._reveal) n._reveal(set.has(n.getAttribute("data-route")), true);
            });
          }
          const fl = fly.querySelector(".vt-fly-list");
          const st = parseFloat(readStore("mz-mob-fly-st") || "0");
          const applyST = () => { if (fl && st > 0) fl.scrollTop = st; };
          applyST();
          window.setTimeout(() => { this._restoringFly = false; applyST(); }, 180);
          window.setTimeout(applyST, 500);
        }
      }
    }
  },

  scrollActiveCbiTabIntoView() {
    const menus = document.querySelectorAll("#mz-view ul.cbi-tabmenu");
    for (const menu of menus) {
      const active = menu.querySelector("li.cbi-tab:not(.cbi-tab-disabled)") || menu.querySelector('li.cbi-tab a[aria-current], li.cbi-tab-active');
      if (!active) continue;
      const mr = menu.getBoundingClientRect();
      const ar = active.getBoundingClientRect();
      if (ar.width === 0 || mr.width === 0) continue;
      if (ar.left < mr.left + 4 || ar.right > mr.right - 4) {
        const target = menu.scrollLeft + (ar.left - mr.left) - (menu.clientWidth - active.offsetWidth) / 2;
        menu.scrollLeft = Math.max(0, target);
      }
    }
  },

  openFlyout(cat, li, link, focusFirst) {
    const fly = document.getElementById("vt-flyout");
    if (!fly) return;
    fly.textContent = "";
    fly.classList.remove("is-switch");
    fly.appendChild(el("div", { "class": "vt-fly-head" }, [el("span", { "class": "vt-fly-title", id: "vt-fly-title" }, [cat.title])]));
    fly.appendChild(this.pageList(cat, false, false));
    fly.setAttribute("data-cat", cat.name);
    fly.setAttribute("aria-labelledby", "vt-fly-title");
    document.querySelectorAll(".vt-rail-item.is-open").forEach((n) => {
      if (n !== li) {
        n.classList.remove("is-open");
        const b = n.querySelector(".vt-rail-link[aria-expanded]");
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
    li.classList.add("is-open");
    link.setAttribute("aria-expanded", "true");
    this.openLink = link;
    this.flyOpenCat = cat.name;
    if (this.mqMobile.matches && !this._restoringFly) {
      try { sessionStorage.setItem("mz-mob-fly-cat", cat.name); } catch (e) {}
    }
    fly.hidden = false;
    const scrim = document.getElementById("vt-scrim");
    if (scrim) scrim.hidden = !this.mqMobile.matches;
    this.placeMenu();
    if (focusFirst) {
      const first = fly.querySelector("a[aria-current]") || fly.querySelector("a");
      if (first) first.focus();
    }
  },
  placeMenu() {
    const fly = document.getElementById("vt-flyout");
    if (!fly || fly.hidden || this.mqMobile.matches || !this.openLink) {
      if (fly) fly.style.removeProperty("--vt-menu-y");
      return;
    }
    const top = this.openLink.getBoundingClientRect().top;
    const head = fly.querySelector(".vt-fly-head");
    const list = fly.querySelector(".vt-fly-list");
    const height = (head ? head.offsetHeight : 46) + (list ? list.scrollHeight : 200) + 4;
    const y = Math.max(8, Math.min(top - 3, window.innerHeight - height - 8));
    fly.style.setProperty("--vt-menu-y", Math.round(y) + "px");
  },
  closeFlyout(refocus) {
    const fly = document.getElementById("vt-flyout");
    if (!fly || fly.hidden) return;
    fly.hidden = true;
    fly.classList.remove("is-switch");
    this.flyOpenCat = null;
    if (!this._restoringFly) {
      try {
        sessionStorage.removeItem("mz-mob-fly-cat");
        sessionStorage.removeItem("mz-mob-fly-st");
        sessionStorage.removeItem("mz-mob-fly-routes");
      } catch (e) {}
    }
    const scrim = document.getElementById("vt-scrim");
    if (scrim) scrim.hidden = true;
    document.querySelectorAll(".vt-rail-item.is-open").forEach((n) => {
      n.classList.remove("is-open");
      const b = n.querySelector(".vt-rail-link[aria-expanded]");
      if (b) b.setAttribute("aria-expanded", "false");
    });
    if (refocus && this.openLink && this.openLink.focus) this.openLink.focus();
  },
  /* ---------------- Breadcrumbs & page tabs ---------------- */
  renderCrumbs() {
    const nav = document.getElementById("vt-crumbs");
    if (!nav || !this.admin) return;
    const parts = [];
    let node = this.admin;
    for (let i = 1; i < this.dp.length && i <= 3; i++) {
      node = node && node.children ? node.children[this.dp[i]] : null;
      if (!node || !node.title) break;
      parts.push({ title: _(node.title), segs: ["admin"].concat(this.dp.slice(1, i + 1)) });
    }
    nav.textContent = "";
    if (!parts.length) {
      nav.appendChild(el("span", { "class": "vt-crumb vt-crumb-current", "aria-current": "page" }, ["LuCI"]));
      return;
    }
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      if (i) nav.appendChild(el("span", { "class": "vt-crumb-sep", "aria-hidden": "true" }, ["\u203A"]));
      nav.appendChild(last ? el("span", { "class": "vt-crumb vt-crumb-current", "aria-current": "page" }, [p.title]) : el("a", { "class": "vt-crumb", href: L.url(...p.segs) }, [p.title]));
    });
  },
  renderTabs() {
    const bar = document.getElementById("vt-tabs");
    if (!bar || !this.admin || this.dp.length < 3) {
      if (bar) bar.hidden = true;
      return;
    }
    const cat = this.admin.children[this.dp[1]];
    const page = cat && cat.children ? cat.children[this.dp[2]] : null;
    const tabs = page ? ui.menu.getChildren(page) : [];
    if (!page || tabs.length < 2) {
      bar.hidden = true;
      bar.textContent = "";
      return;
    }
    const seg = el("div", { "class": "vt-pagetabs" });
    let activeA = null;
    for (const t of tabs) {
      const cur = this.dp[3] === t.name;
      const a = el("a", { "class": "vt-tab", href: L.url("admin", this.dp[1], this.dp[2], t.name), "aria-current": cur ? "page" : null }, [_(t.title)]);
      if (cur) activeA = a;
      seg.appendChild(a);
    }
    bar.textContent = "";
    bar.appendChild(seg);
    bar.hidden = false;
    if (activeA) {
      requestAnimationFrame(() => {
        const s = seg.getBoundingClientRect();
        const r = activeA.getBoundingClientRect();
        if (r.left < s.left || r.right > s.right) seg.scrollLeft += r.left - s.left - 12;
      });
    }
  },
  /* ---------------- Command palette (Ctrl K / /) ---------------- */
  initPaletteTriggers() {
    const btn = document.getElementById("vt-search-btn");
    if (btn) btn.addEventListener("click", () => this.openPalette());
    document.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && String(ev.key).toLowerCase() === "k") {
        ev.preventDefault();
        if (this.pal) this.closePalette();
        else this.openPalette();
      }
    });
  },
  palettePool() {
    const pool = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (title, path, href, icon) => {
      if (!title || !href) return;
      const k = href + "|" + title;
      if (seen.has(k)) return;
      seen.add(k);
      pool.push({ title, path: path || "", href, icon: icon || "page" });
    };
    for (const cat of this.cats) {
      if (cat.leaf) add(cat.title, "", L.url("admin", cat.name), cat.icon);
      for (const p of cat.pages) {
        add(p.navTitle || p.title, cat.title, L.url("admin", cat.name, p.name), this.pageGlyphIcon(p.name));
        (p.subs || []).slice(0, 30).forEach((s) => {
          add(s.title, cat.title + " \u203A " + p.title, L.url("admin", cat.name, p.name, s.name), "page");
        });
      }
    }
    const nextThemeTitle = (pref2) => pref2 === "dark" ? navText("Use light theme", "\u5207\u6362\u65E5\u95F4\u6A21\u5F0F") : navText("Use dark theme", "\u5207\u6362\u591C\u95F4\u6A21\u5F0F");
    const pref = this.themePref();
    pool.push({ title: nextThemeTitle(pref), path: navText("Appearance", "\u5916\u89C2"), run: () => this.applyTheme(pref === "dark" ? "light" : "dark"), icon: pref === "dark" ? "sun" : "moon" });
    if (pref !== "system") pool.push({ title: navText("Follow system theme", "\u8DDF\u968F\u7CFB\u7EDF\u81EA\u52A8\u4E3B\u9898"), path: navText("Appearance", "\u5916\u89C2"), run: () => this.applyTheme("system"), icon: "auto" });
    const look = document.getElementById("vt-look");
    if (look) pool.push({ title: navText("Wallpaper settings", "\u58C1\u7EB8\u8BBE\u7F6E"), path: catTitleOf(this.cats, "system"), href: look.getAttribute("href"), icon: "palette" });
    return pool;
  },
  openPalette() {
    if (this.pal) return;
    this.closeFlyout(false);
    const pool = this.palettePool();
    const input = el("input", { "class": "vt-pal-input", type: "text", role: "combobox", "aria-expanded": "true", "autocomplete": "off", spellcheck: "false", placeholder: navText("Jump to a page\u2026", "\u641C\u7D22\u5E76\u8DF3\u8F6C\u5230\u9875\u9762\u2026"), "aria-label": navText("Search pages", "\u641C\u7D22\u9875\u9762") });
    const list = el("ul", { "class": "vt-pal-list", role: "listbox" });
    const count = el("span", { "class": "vt-pal-count" });
    const box = el("div", { "class": "vt-pal", role: "dialog", "aria-modal": "true" }, [
      el("div", { "class": "vt-pal-field" }, [vtSvg("search", 18), input]),
      list,
      el("div", { "class": "vt-pal-foot" }, [
        el("span", {}, [el("kbd", {}, ["\u2191"]), el("kbd", {}, ["\u2193"]), navText(" navigate", " \u79FB\u52A8")]),
        el("span", {}, [el("kbd", {}, ["\u21B5"]), navText(" open", " \u6253\u5F00")]),
        el("span", {}, [el("kbd", {}, ["Esc"]), navText(" close", " \u5173\u95ED")]),
        count
      ])
    ]);
    const overlay = el("div", { "class": "vt-pal-overlay" }, [box]);
    overlay.addEventListener("mousedown", (ev) => {
      if (ev.target === overlay) this.closePalette();
    });
    document.body.appendChild(overlay);
    this.pal = { overlay, input, list, count, items: [], active: 0, pool };
    const filter = () => {
      const q = input.value.trim().toLowerCase();
      const matched = q ? pool.filter((e) => (e.title + " " + e.path).toLowerCase().indexOf(q) >= 0) : pool.slice(0, 30);
      this.pal.items = matched.slice(0, 40);
      this.pal.active = 0;
      list.textContent = "";
      this.pal.items.forEach((it, idx) => {
        const row = el("li", { "class": "vt-pal-item", role: "option", "aria-selected": String(idx === this.pal.active) }, [
          vtSvg(it.icon || "page", 18),
          el("span", { "class": "vt-pal-title" }, [it.title]),
          it.path ? el("span", { "class": "vt-pal-path" }, [it.path]) : null,
          el("kbd", { "class": "vt-pal-enter" }, ["\u21B5"])
        ]);
        row.addEventListener("mouseenter", () => setActive(idx));
        row.addEventListener("click", () => go(it));
        list.appendChild(row);
      });
      count.textContent = String(this.pal.items.length);
    };
    const setActive = (idx) => {
      const items = this.pal.items;
      if (!items.length) return;
      this.pal.active = (idx + items.length) % items.length;
      Array.prototype.forEach.call(list.querySelectorAll(".vt-pal-item"), (n, i) => n.setAttribute("aria-selected", String(i === this.pal.active)));
      const cur = list.children[this.pal.active];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
    };
    const go = (it) => {
      if (!it) return;
      this.closePalette();
      if (it.run) it.run();
      else if (it.href) window.location.assign(it.href);
    };
    input.addEventListener("input", filter);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        setActive(this.pal.active + 1);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        setActive(this.pal.active - 1);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        go(this.pal.items[this.pal.active]);
      }
    });
    filter();
    input.focus();
  },
  closePalette() {
    if (!this.pal) return;
    this.pal.overlay.remove();
    this.pal = null;
    const btn = document.getElementById("vt-search-btn");
    if (btn) btn.focus();
  },
  /* ---------------- Theme tri-state (auto / day / night) ---------------- */
  initThemeToggle() {
    const bind = (btn) => {
      if (!btn || btn.dataset.mzThemeBound) return;
      btn.dataset.mzThemeBound = "1";
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        const pref = this.themePref();
        const sys = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        const other = sys === "dark" ? "light" : "dark";
        const next = pref === "system" ? other : pref === other ? sys : "system";
        this.applyTheme(next);
      });
    };
    bind(document.getElementById("vt-theme"));
    document.querySelectorAll(".mz-theme-toggle").forEach(bind);
    this.syncThemeToggleUI();
    if (!this._mzThemeListener) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      this._mzThemeListener = () => {
        if (this.themePref() !== "system") return;
        this.syncThemeColor();
        this.syncThemeToggleUI();
        this.syncWallpaperTheme();
      };
      if (mq.addEventListener) mq.addEventListener("change", this._mzThemeListener);
      else if (mq.addListener) mq.addListener(this._mzThemeListener);
    }
    window.mzSyncThemeUI = () => {
      this.syncThemeColor();
      this.syncThemeToggleUI();
      this.syncWallpaperTheme();
    };
  },
  themePref() {
    let pref = null;
    try {
      pref = typeof window.mzThemePref === "function" ? window.mzThemePref() : localStorage.getItem("mz-theme");
    } catch (e) {
    }
    if (pref !== "light" && pref !== "dark" && pref !== "system") pref = "system";
    return pref;
  },
  syncThemeToggleUI() {
    const pref = this.themePref();
    const label = pref === "system" ? navText("Color scheme: Auto (follow system)", "\u914D\u8272\uFF1A\u81EA\u52A8\uFF08\u8DDF\u968F\u7CFB\u7EDF\uFF09") : pref === "dark" ? navText("Color scheme: Dark", "\u914D\u8272\uFF1A\u591C\u95F4\u6A21\u5F0F") : navText("Color scheme: Light", "\u914D\u8272\uFF1A\u65E5\u95F4\u6A21\u5F0F");
    const iconName = pref === "system" ? "auto" : pref === "dark" ? "moon" : "sun";
    document.querySelectorAll("#vt-theme, .mz-theme-toggle").forEach((btn) => {
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
      btn.setAttribute("data-theme-pref", pref);
      if (btn.id === "vt-theme") {
        btn.textContent = "";
        btn.appendChild(vtSvg(iconName, 18));
      }
    });
  },
  syncWallpaperTheme() {
    this.initGlobalWallpaper();
  },
  syncThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    meta.setAttribute("content", document.documentElement.getAttribute("data-theme") === "dark" ? "#0f172a" : "#f5f6f8");
  },
  applyTheme(mode) {
    mode = mode === "light" || mode === "dark" ? mode : "system";
    if (typeof window.mzApplyThemePref === "function") {
      window.mzApplyThemePref(mode);
      this.syncThemeToggleUI();
    } else {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const root = document.documentElement;
      root.setAttribute("data-theme-mode", mode);
      root.setAttribute("data-theme", mode === "system" ? mq.matches ? "dark" : "light" : mode);
      try {
        localStorage.setItem("mz-theme", mode);
      } catch (e) {
      }
      this.syncThemeColor();
      this.syncThemeToggleUI();
      this.syncWallpaperTheme();
    }
  },
  /* ---------------- Logout & zone colors ---------------- */
  initLogout() {
    const link = document.querySelector("#mz-logout");
    if (!link) return;
    link.addEventListener("click", (ev) => {
      ev.preventDefault();
      const fail = () => ui.addNotification(null, E("p", _("Logout failed, please try again.")), "error");
      L.ui && L.ui.sessions ? L.ui.sessions.getLocal().then((s) => {
        if (s) fetch(L.url("admin/logout"), { method: "POST" }).then((res) => {
          if (res && res.ok) window.location.reload();
          else fail();
        }).catch(fail);
        else window.location.assign(L.url("admin/logout"));
      }) : window.location.assign(L.url("admin/logout"));
    });
  },
  paintZoneColors() {
    document.querySelectorAll(".mz-view .ifacebox-head, .cbi-tblsection .ifacebox-head").forEach((head) => {
      try {
        const inlineBg = (head.style.getPropertyValue("background-color") || head.style.backgroundColor || "").trim();
        const cs = window.getComputedStyle(head).backgroundColor;
        const parse = (str) => {
          const m = str && str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
          if (!m) return null;
          if (m[4] !== void 0 && parseFloat(m[4]) < 0.5) return null;
          return [Math.round(parseFloat(m[1])), Math.round(parseFloat(m[2])), Math.round(parseFloat(m[3]))];
        };
        const rgb = parse(inlineBg) || parse(cs);
        if (!rgb) return;
        const v = rgb[0] + ", " + rgb[1] + ", " + rgb[2];
        head.setAttribute("data-mz-rgb", v);
        head.style.setProperty("--zone-color-rgb", v);
        const tr = head.closest("tr");
        if (tr) tr.style.setProperty("--mz-zc", v);
        const title = (head.getAttribute("title") || "").trim();
        let zone = title ? title.replace(/^.*?区域[:：]?\s*/, "").trim() : "";
        if (!zone && title) zone = title.split(/\s+/).pop();
        if (zone) {
          const label = "区域 " + (/^[a-z0-9_-]{1,12}$/i.test(zone) ? zone.toUpperCase() : zone);
          let badge = head.querySelector(".mz-zone-badge");
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "mz-zone-badge";
            head.appendChild(badge);
          }
          if (badge.textContent !== label) badge.textContent = label;
          if (badge.getAttribute("title") !== "所属防火墙区域: " + zone) badge.setAttribute("title", "所属防火墙区域: " + zone);
        }
      } catch (err) {
      }
    });
  },
  initZoneColors() {
    this.paintZoneColors();
  },
  /* ---------------- Status table containment & chrome sync ---------------- */
  /* Copy the visible column headers into td[data-title] so the mobile stacked
     record layout (mint-shell.css 6b) can label every value. LuCI table
     sections often ship data-title already; custom views (UPnP, nftables,
     samba4, homeproxy, fm350 …) do not. Existing non-empty data-title wins. */
  labelTableCells(t) {
    try {
      /* Mark every all-<th> row so the mobile CSS can hide it without :has(). */
      Array.prototype.forEach.call(t.querySelectorAll("tr"), (tr) => {
        if (tr.children.length && Array.prototype.every.call(tr.children, (c) => c.tagName === "TH"))
          tr.classList.add("mz-th-head");
      });
      let head = t.querySelector("thead tr");
      if (!head) {
        const fr = t.querySelector("tr");
        if (fr && fr.classList.contains("mz-th-head"))
          head = fr;
      }
      if (!head) return;
      const heads = Array.prototype.map.call(head.children, (c) => (c.textContent || "").replace(/\s+/g, " ").trim());
      if (!heads.some((h) => h)) return;
      Array.prototype.forEach.call(t.querySelectorAll("tr"), (tr) => {
        if (tr === head || tr.querySelector("th")) return;
        Array.prototype.forEach.call(tr.children, (td, i) => {
          if (td.tagName !== "TD") return;
          if (td.colSpan > 1) return;
          const cur = td.getAttribute("data-title");
          if (cur !== null && cur.trim() !== "") return;
          const h = heads[i] || "";
          if (h) td.setAttribute("data-title", h);
          else if (cur === null) {
            td.setAttribute("data-title", "");
            if (td.querySelector(".btn, .cbi-button, button, input[type='button'], input[type='submit'], input[type='reset']"))
              td.classList.add("mz-cell-actions");
          }
        });
      });
    } catch (err) {}
  },
  wrapStatusTables() {
    const view = document.getElementById("mz-view") || document.getElementById("view");
    if (!view) return;
    const tables = view.querySelectorAll("table");
    tables.forEach((t) => {
      if (t.closest(".vt-app, .mzwp, .ifacebox, #tabmenu, #vt-tabs")) return;
      if (t.classList.contains("network-status-table") || t.classList.contains("cbi-dropdown")) return;
      if (t.classList.contains("mz-kv-table")) return;
      /* Interface overview tables own a bespoke stacked layout (mint-shell.css
         section D) and must not be wrapped by the generic record wrapper. */
      if (t.querySelector(".ifacebox")) return;
      if (t.closest(".mz-table-scroll")) {
        this.labelTableCells(t);
        return;
      }
      const rows = Array.prototype.slice.call(t.querySelectorAll("tr"));
      const isKV = !t.querySelector("th") && rows.length >= 2 && rows.every((r) => {
        const td = r.querySelectorAll("td").length;
        return td > 0 && td <= 2;
      });
      if (isKV) {
        t.classList.add("mz-kv-table");
        return;
      }
      this.labelTableCells(t);
      const wrap = document.createElement("div");
      wrap.className = "mz-table-scroll";
      t.parentNode.insertBefore(wrap, t);
      wrap.appendChild(t);
      const cv = t.closest(".cbi-value");
      if (cv) cv.classList.add("mz-value-table");
    });
  },
  /* Status tables that LuCI renders ABOVE the configuration sections
     (e.g. UPnP "Active IPv4 port mappings" / "生效的 IPv4 端口映射") push
     the settings below the fold on phones. Demote every matching status
     section to the bottom of its map, in front of the page action bar.
     Idempotent: a section already sitting in the last slot is untouched,
     so the MutationObserver loop settles after one move. */
  demoteStatusSections() {
    const view = document.getElementById("mz-view") || document.getElementById("view");
    if (!view) return;
    view.querySelectorAll(".cbi-map").forEach((map) => {
      const leases = Array.prototype.filter.call(
        map.querySelectorAll(":scope > .cbi-section"),
        (s) => {
          const h = s.querySelector(".cbi-section-title, h2, h3");
          return h && /port\s*mappings|端口映射/i.test(h.textContent || "");
        }
      );
      if (!leases.length) return;
      const actions = map.querySelector(":scope > .cbi-page-actions");
      leases.forEach((s) => {
        if (actions) {
          if (s.nextElementSibling === actions) return;
          map.insertBefore(s, actions);
        } else {
          if (!s.nextElementSibling) return;
          map.appendChild(s);
        }
      });
    });
  },
  initDrawerScrollLock() {
    if (this._drawerLockInstalled) return;
    this._drawerLockInstalled = true;
    let active = false, sx = 0, sy = 0, checking = false;
    const onScroll = () => {
      if (!active || checking) return;
      if (window.scrollX !== sx || window.scrollY !== sy) {
        checking = true;
        window.scrollTo(sx, sy);
        checking = false;
      }
    };
    const sync = () => {
      const open = !!document.querySelector(".vt-app.vt-drawer-open");
      if (open && !active) {
        active = true; sx = window.scrollX; sy = window.scrollY;
        window.addEventListener("scroll", onScroll, { passive: true });
      } else if (!open && active) {
        active = false;
        window.removeEventListener("scroll", onScroll);
      }
    };
    try {
      new MutationObserver(sync).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
    sync();
  },
  scheduleChromeSync() {
    if (this._mzChromeTimer) window.clearTimeout(this._mzChromeTimer);
    this._mzChromeTimer = window.setTimeout(() => {
      this._mzChromeTimer = null;
      this.wrapStatusTables();
      this.demoteStatusSections();
      this.paintZoneColors();
    }, 120);
  },
  syncIndicatorLabels() {
    document.querySelectorAll('#indicators > span[data-indicator][data-count]').forEach((el) => {
      const cur = el.getAttribute('data-label');
      const t = (el.getAttribute('title') || '').replace(/\s*\d+\s*$/, '').trim();
      const label = cur && cur.trim() ? cur : (t || (this.isMobile ? '' : ''));
      if (!cur && label) el.setAttribute('data-label', label);
    });
  },
  initToastStack() {
    if (document.getElementById("mz-toast-stack")) return;
    const stack = document.createElement("div");
    stack.id = "mz-toast-stack";
    stack.setAttribute("role", "status");
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
    const adopt = () => {
      if (!document.body.contains(stack)) document.body.appendChild(stack);
      const nodes = document.querySelectorAll(".mz-frame > .alert-message:not(.modal), #maincontent > .alert-message:not(.modal)");
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].parentNode !== stack) stack.appendChild(nodes[i]);
      }
    };
    adopt();
    const obs = new MutationObserver(() => adopt());
    const frames = document.querySelectorAll(".mz-frame, #maincontent");
    for (let i = 0; i < frames.length; i++) obs.observe(frames[i], { childList: true });
  },

  initModalTabScroll() {
		if (this._modalTabScrollBound) return;
		this._modalTabScrollBound = true;
		var scrollActive = function(menu) {
			if (!menu) return;
			var active = menu.querySelector('li.cbi-tab.active > a, li.cbi-tab[aria-selected="true"] > a, li.cbi-tab > a[aria-current="page"]');
			if (!active) {
				var lis = menu.querySelectorAll('li.cbi-tab');
				for (var i = 0; i < lis.length; i++) {
					if (lis[i].classList.contains('active') || getComputedStyle(lis[i].querySelector('a')).color === 'rgb(13, 148, 136)') { active = lis[i].querySelector('a'); break; }
				}
			}
			if (!active || !active.scrollIntoView) return;
			try {
				var mr = menu.getBoundingClientRect(), ar = active.getBoundingClientRect();
				if (ar.left < mr.left + 4 || ar.right > mr.right - 4) {
					menu.scrollLeft = menu.scrollLeft + (ar.left - mr.left) - (mr.width - ar.width) / 2;
				}
			} catch (e) {}
		};
		document.addEventListener('click', function(ev) {
			var a = ev.target && ev.target.closest ? ev.target.closest('#modal_overlay ul.cbi-tabmenu > li > a') : null;
			if (!a) return;
			var menu = a.closest('ul.cbi-tabmenu');
			setTimeout(function() { scrollActive(menu); }, 60);
			setTimeout(function() { scrollActive(menu); }, 260);
		}, false);
	},

	initDropdownClamp() {
    if (this._ddClampInit) return;
    this._ddClampInit = true;
    function ddWantWidth(natW, trigW) { return Math.max(trigW, Math.min(natW, trigW * 1.35)); }
    const clamp = () => {
      document.querySelectorAll(".cbi-dropdown[open] > ul.dropdown").forEach((ul) => {
        const r = ul.getBoundingClientRect();
        if (!r.width) return;
        let leftBound = 8;
        let rightBound = window.innerWidth - 8;
        const modal = ul.closest("#modal_overlay .modal");
        if (modal) {
          const mr = modal.getBoundingClientRect();
          leftBound = Math.max(12, mr.left + 8);
          rightBound = Math.min(window.innerWidth - 8, mr.right - 8);
        }
        const trig = ul.parentElement ? ul.parentElement.getBoundingClientRect() : null;
        const targetLeft = trig && trig.width >= 80 ? Math.max(leftBound, trig.left) : leftBound;
        const avail = Math.max(120, rightBound - targetLeft);
        const desiredW = trig && trig.width >= 120 ? Math.min(ddWantWidth(r.width, trig.width), avail) : (r.width > avail ? avail : r.width);
        if (desiredW > 0) ul.style.setProperty("width", desiredW.toFixed(1) + "px", "important");
        let dx = 0;
        const r2 = ul.getBoundingClientRect();
        if (r2.left < targetLeft - 0.5 || r2.left > targetLeft + 1) dx = targetLeft - r2.left;
        else if (r2.right > rightBound) dx = rightBound - r2.right;
        if (Math.abs(dx) > 0.5) {
          const curLeft = parseFloat(ul.style.left || "0") || 0;
          ul.style.setProperty("left", (curLeft + dx).toFixed(1) + "px", "important");
        }
      });
    };
    document.addEventListener("click", (ev) => {
      if (!ev.target || !ev.target.closest) return;
      if (ev.target.closest(".cbi-dropdown")) {
        [50, 160, 320].forEach((ms) => window.setTimeout(clamp, ms));
      }
    }, true);
    window.addEventListener("resize", clamp, { passive: true });
  },

  initModalGuard() {
    let syncing = false;
    const sync = () => {
      if (syncing) return;
      syncing = true;
      try {
        if (document.body.classList.contains("modal-overlay-active")) {
          const sw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
          const cur = parseFloat(document.body.style.getPropertyValue("--mz-modal-pad") || "0") || 0;
          if (Math.abs(sw - cur) > 0.5) document.body.style.setProperty("--mz-modal-pad", sw + "px");
        } else if (document.body.style.getPropertyValue("--mz-modal-pad")) {
          document.body.style.removeProperty("--mz-modal-pad");
        }
      } finally {
        syncing = false;
      }
    };
    new MutationObserver(() => sync()).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", sync, { passive: true });
    sync();
  },

  /* Some third-party views (fm350 tabmenu.js) assume the page tabs bar sits
     directly in #maincontent and write an inline width equal to the whole
     frame. In Mint #vt-tabs lives inside the padded .mz-view card, so that
     width overflows the page by twice the card padding. Clamp it back to the
     card's content box and re-check when the view rewrites its style. */
  fitVtTabs() {
    const view = document.getElementById("mz-view");
    if (!view) return;
    const cs = getComputedStyle(view);
    const avail = Math.floor(view.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
    if (avail <= 0) return;
    view.querySelectorAll(":scope > .vt-tabs").forEach((nav) => {
      const r = nav.getBoundingClientRect();
      const right = r.left + Math.max(r.width, nav.scrollWidth);
      const limit = view.getBoundingClientRect().left + view.clientWidth - (parseFloat(cs.paddingRight) || 0);
      if (r.width > avail + 1 || right > limit + 1) {
        nav.style.setProperty("box-sizing", "border-box", "important");
        nav.style.setProperty("margin-left", "0px", "important");
        nav.style.setProperty("margin-right", "0px", "important");
        nav.style.setProperty("width", avail + "px", "important");
        nav.style.setProperty("max-width", "100%", "important");
      }
    });
  },
  initVtTabsFit() {
    if (this._vtTabsFit) return;
    this._vtTabsFit = true;
    const run = () => this.fitVtTabs();
    window.addEventListener("resize", run, { passive: true });
    window.setTimeout(run, 200);
    window.setTimeout(run, 900);
    window.setTimeout(run, 2000);
    const nav = document.querySelector("#mz-view > .vt-tabs");
    if (nav && window.MutationObserver) {
      try {
        new MutationObserver(() => run()).observe(nav, { attributes: true, attributeFilter: ["style"] });
      } catch (e) {}
    }
  },
  initChromeSync() {
    this.syncIndicatorLabels();
    this.initVtTabsFit();
    if (window.MutationObserver && !this._indObserver) {
      const ind = document.getElementById('indicators');
      if (ind) {
        this._indObserver = new MutationObserver(() => this.syncIndicatorLabels());
        this._indObserver.observe(ind, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-count', 'title'] });
      }
    }
    if (this._mzChromeObserver || !window.MutationObserver) return;
    const target = document.getElementById("mz-view") || document.getElementById("view") || document.body;
    this._mzChromeObserver = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "childList" && m.addedNodes && m.addedNodes.length) {
          for (const n of m.addedNodes) {
            if (n.nodeType === 1 && !(n.nodeType === 1 && n.classList && n.classList.contains("mz-table-scroll"))) {
              this.scheduleChromeSync();
              return;
            }
          }
        }
      }
    });
    this._mzChromeObserver.observe(target, { childList: true, subtree: true });
    this.scheduleChromeSync();
    window.setTimeout(() => this.wrapStatusTables(), 800);
  }
});
function catTitleOf(cats, name) {
  const c = (cats || []).find((x) => x.name === name);
  return c ? c.title : name;
}
