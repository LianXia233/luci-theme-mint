// mint theme frontend logic
// Copyright (C) 2026 LianXia233
// Licensed to the public under the GNU General Public License v3.0.
//
// Loaded via L.require('menu-mint') from footer.ut. Extends the LuCI
// baseclass and implements:
//   - Sidebar menu rendering from the live LuCI menu tree
//   - Mobile drawer toggle
//   - Light/Dark/System color scheme cycling
//   - Logout link
//   - Menu group folding (+ FOUC-guard release with safety timeout)
//   - Firewall zone color bridge for translucent headers

'use strict';
'require baseclass';
'require ui';

/* Shared wallpaper helper: window.mzWpUtil is defined by header.ut on
   every rendered page (admin and login) and is the single UA/API
   definition. menu-mint.js loads after the header, so it resolves the
   helper directly - no local re-implementation is kept. */
const mzWp = (typeof window !== 'undefined' && window.mzWpUtil) ? window.mzWpUtil : {};

/* Fisher-Yates shuffle; multi-source wallpaper mode tries every
   configured source in random order, falling back to the next on error. */
function shuffle(a) {
	const out = a.slice();
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const t = out[i]; out[i] = out[j]; out[j] = t;
	}
	return out;
}

/* Module handle on the live menu instance. The wallpaper settings page
   (a different LuCI view) needs to force the admin background to reload
   after an apply / upload / delete, and it cannot reach the baseclass
   instance - so init() publishes this handle plus a global helper. */
let mzMenuRef = null;

function mzIsMobileUA() {
	return (mzWp && typeof mzWp.isMobileUA === 'function') ? mzWp.isMobileUA() : false;
}

/* Bump the cache version and re-resolve the wallpaper from the live
   configuration. Safe to call from any view. */
function mzReinitWallpaper() {
	if (mzWp && typeof mzWp.dropSessionCache === 'function')
		mzWp.dropSessionCache(mzIsMobileUA());
	const root = document.documentElement;
	/* Clear first: a failed reload must fall back to the gradient rather
	   than keep the previous picture painted. */
	root.style.removeProperty('--mz-wallpaper');
	if (mzMenuRef && typeof mzMenuRef.initGlobalWallpaper === 'function')
		mzMenuRef.initGlobalWallpaper();
}

window.mzWallpaperRefresh = mzReinitWallpaper;

return baseclass.extend({
	__init__() {
		/* Publish the handle the global wallpaper refresh helper uses. */
		mzMenuRef = this;

		ui.menu.load().then((tree) => this.render(tree));

		this.initSidebarToggle();
		this.initMobileBar();
		this.initPageTopbar();
		this.initChromeSync();
		this.initTabMenuPolish();
		this.initThemeToggle();
		this.initLogout();
		this.initGlobalWallpaper();
		this.initZoneColors();

		/* OT-02 safety net: the FOUC guard (#mainmenu{display:none!important})
		   is lifted by foldMenu(); if rendering ever failed, force it open
		   so the user is never left without navigation. */
		window.setTimeout(() => {
			const mm = document.getElementById('mainmenu');
			if (mm && mm.children.length > 0)
				mm.classList.add('mz-menu-ready');
		}, 8000);
	},

	/* ----- Global wallpaper (admin pages) ------------------------ */

	isMobileUA() {
		return mzWp.isMobileUA();
	},

	initGlobalWallpaper() {
		if (document.getElementById('mz-login'))
			return;

		const root = document.documentElement;
		const body = document.body;

		/* The frosted component layer is always on: it is the switch the
		   whole Glass system keys off, and it is independent of which image
		   (if any) ends up behind it. */
		body.classList.add('mz-has-wallpaper');

		/* Dark mode paints no photographic wallpaper. It keeps the flat
		   page colour with the built-in character artwork (Plana) behind the
		   glass. The early return below skips every network path, so a dark
		   page never requests a wallpaper; the inline --mz-wallpaper*
		   properties are cleared so a stale light-mode URL can never leak
		   through; and mz-wp-custom is dropped, otherwise a wallpaper chosen
		   in light mode would leave the character layer hidden on a dark
		   page that paints no wallpaper at all.
		   The user's UCI wallpaper settings are never modified: switching
		   back to light re-runs this method and reloads them. */
		if (root.getAttribute('data-theme') === 'dark') {
			root.style.removeProperty('--mz-wallpaper');
			root.style.removeProperty('--mz-wallpaper-overlay');
			root.style.removeProperty('--mz-wallpaper-blur');
			body.classList.remove('mz-wp-custom');
			return;
		}

		const cfg = window.mintWallpaper;
		if (!cfg || cfg.enabled === false) {
			/* Wallpaper feature switched off: the built-in character
			   background is the backdrop (header.ut keys mz-char-bg off the
			   very same flag), so there is nothing left to resolve here. */
			return;
		}

		const mobile = this.isMobileUA();
		const grp = mobile ? (cfg.mobile || {}) : (cfg.pc || {});

		/* 1. An EXPLICIT selection - library upload, legacy upload or a
		   direct link. This is the only path that replaces the built-in
		   character artwork, and it works whether or not ui_random is on. */
		if (grp.mode === 'custom' && grp.url) {
			this.applyPhotoWallpaper([grp.url], null);
			return;
		}

		/* 2. The automatic random wallpaper. Default OFF (OT-09).
		   The old code auto-applied the cron-cached proxy file even with
		   ui_random=0, which is precisely the "old admin wallpaper" the
		   character background replaces. The random list is still honoured
		   in full - local proxy cache and all - once the administrator opts
		   in with ui_random=1. */
		if (cfg.ui_random !== true)
			return;

		/* OT-35: 5-minute wallpaper cache. The random APIs 302-redirect to a
		   different image on EVERY request, so no browser-side trick can pin
		   one picture; the cron job fetches a random image into
		   /luci-static/mint/wallpaper-<kind>.img every 5 minutes and uhttpd
		   answers repeat views with 304. The sessionStorage layer below
		   covers the window where that file changed mid-session. */
		const CACHE_KEY = 'mz-wp-url-' + (mobile ? 'mobile' : 'pc');
		const CACHE_TTL = 5 * 60 * 1000;
		let cached = null;
		try { cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { cached = null; }
		const cacheFresh = cached && cached.url && (Date.now() - (cached.ts || 0)) < CACHE_TTL;

		let urls;
		if (grp.proxy) {
			/* Server-side cached random image: stable URL, real HTTP
			   caching, refreshed by cron. No cache-busting stamp on this
			   path - a stamp would defeat the 304 reuse. */
			urls = [grp.proxy];
		}
		else if (cacheFresh) {
			urls = [cached.url];
		}
		else {
			/* Random multi-source: shuffle the configured list and try each
			   entry in turn, falling back to the next one on failure. */
			const sources = (grp.sources && grp.sources.length) ? grp.sources : [mzWp.randomUrl(mobile)];
			urls = shuffle(sources).map((u) => u + (u.indexOf('?') >= 0 ? '&' : '?') + '_mzt=' + Date.now());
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
		/* Carry the client-side cache-busting version on every URL. A changed
		   selection (apply / upload / delete / force refresh) bumps it, so the
		   browser can never answer with the picture it cached under the
		   previous version. See mzWpUtil.stamp(). */
		urls = urls.map((u) => mzWp.stamp(u));

		let imgRef = null;
		const timer = window.setTimeout(() => { if (imgRef) imgRef.src = ''; }, 16000);

		const tryNext = (i) => {
			if (i >= urls.length) {
				window.clearTimeout(timer);   /* every source failed: artwork stays */
				return;
			}
			const img = new Image();
			imgRef = img;
			img.referrerPolicy = 'no-referrer'; /* TZ-13: don't leak the router URL */
			img.onload = () => {
				window.clearTimeout(timer);
				root.style.setProperty('--mz-wallpaper', 'url("' + urls[i] + '")');
				if (cfg.overlay != null)
					root.style.setProperty('--mz-wallpaper-overlay', String(cfg.overlay));
				if (cfg.blur && parseInt(cfg.blur) > 0)
					root.style.setProperty('--mz-wallpaper-blur', parseInt(cfg.blur) + 'px');
				document.body.classList.add('mz-wp-custom');
				if (cacheKey) {
					try { sessionStorage.setItem(cacheKey, JSON.stringify({ url: urls[i], ts: Date.now() })); } catch (e) {}
				}
			};
			img.onerror = () => { img.src = ''; tryNext(i + 1); };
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

	/* ----- Sidebar menu ------------------------------------------ */

	render(tree) {
		this.renderMainMenu(tree);
		/* Tab menu for pages with sub-views (2026-10-19 external feedback,
		   problem 4: tabs disappeared for app sub-pages). The old code
		   walked exactly THREE path segments and attached the tab bar to
		   that node only, so
		     - two-segment roots (admin/services ...) and
		     - pages nested deeper than admin/<app>/<page> (plugin views
		       registering their own children, e.g. 5G modem sub-pages)
		   never got a tab bar, and any page whose tab list belonged to a
		   shallower node lost it. Walk the FULL dispatch path instead and
		   attach the tabs to the deepest node along it that actually has
		   children - which is exactly the node LuCI would render tabs
		   for. */
		let node = tree;
		let url = '';
		let tabNode = null;
		let tabUrl = '';
		let tabDepth = 0;

		for (let i = 0; i < L.env.dispatchpath.length && node; i++) {
			node = node.children[L.env.dispatchpath[i]];
			url = url + (url ? '/' : '') + L.env.dispatchpath[i];

			if (node && ui.menu.getChildren(node).length > 0) {
				tabNode = node;
				tabUrl = url;
				tabDepth = i + 1;
			}
		}

		if (tabNode)
			this.renderTabMenu(tabNode, tabUrl, tabDepth);
	},

	renderMainMenu(tree) {
		const ul = document.querySelector('#mainmenu');
		if (!ul)
			return;

		this.renderMenuLevel(ul, tree, '', 0);
		ul.style.display = '';
		this.foldMenu();
	},

	renderMenuLevel(ul, tree, url, level) {
		const children = ui.menu.getChildren(tree);

		if (children.length == 0 || level > 6)
			return;

		children.forEach((child) => {
			const childUrl = url + (url ? '/' : '') + child.name;
			const hasChildren = ui.menu.getChildren(child).length > 0;
			const isActive = L.env.dispatchpath[level] == child.name;

			/* `data-node` is the stable, translation-independent key used
			   by decorateMenuIcons(); the visible title changes with the
			   active locale, the menu node name does not. */
			const a = E('a', {
				'href': hasChildren ? '#' : L.url(childUrl),
				'data-node': child.name
			}, [_(child.title)]);
			if (hasChildren)
				a.appendChild(this.mzCaret());
			const li = E('li', { 'class': isActive ? 'active' : '' }, [
				a,
				hasChildren ? this.renderSubMenu(child, childUrl, level) : E([])
			]);

			ul.appendChild(li);
		});
	},

	renderSubMenu(tree, url, level) {
		const ul = E('ul', { 'class': 'mz-submenu' });
		this.renderMenuLevel(ul, tree, url, level + 1);
		return ul;
	},

	/* `segCount` is the number of dispatch-path segments that make up
	   `url`: the active tab is the child whose name is the NEXT path
	   segment. Undefined (current page IS the tab parent) simply marks
	   no tab active. */
	renderTabMenu(tree, url, segCount) {
		const container = document.querySelector('#tabmenu');
		if (!container)
			return;

		const ul = E('ul', { 'class': 'tabs' });
		const children = ui.menu.getChildren(tree);

		children.forEach((child) => {
			const isActive = (L.env.dispatchpath[segCount] == child.name);

			ul.appendChild(E('li', { 'class': isActive ? 'active' : '' }, [
				E('a', { 'href': L.url(url, child.name) }, [ _(child.title) ])
			]));
		});

		if (ul.children.length == 0)
			return;

		container.appendChild(ul);
		container.style.display = '';
	},

	/* (Removed 2026-09-07 OT-07: #modemenu is permanently hidden by CSS;
	   the renderer was dead code.) */

	/* ----- Menu folding (moved here from overview.js, OT-12) ---------

	   Runs synchronously right after render (no polling race), then lifts
	   the #mainmenu FOUC guard. Collapsed state persists per menu label. */
	foldMenu() {
		try {
			const items = document.querySelectorAll('#mainmenu > li');
			const topLi = items.length ? items[0] : null;
			/* Flatten the LuCI "admin" wrapper only. Older code removed the
			   first top-level <li> unconditionally, which deleted a real
			   first menu entry (and its own page link) whenever the tree
			   did not start with the wrapper. */
			if (topLi) {
				const topA = topLi.querySelector(':scope > a');
				const topNode = topA ? topA.getAttribute('data-node') : null;
				const topUl = topLi.querySelector(':scope > ul');
				const isWrapper = topUl && (items.length === 1 || topNode === 'admin');
				if (isWrapper) {
					while (topUl.firstChild)
						topLi.parentNode.insertBefore(topUl.firstChild, topLi);
					topLi.parentNode.removeChild(topLi);
				}
			}

			document.querySelectorAll('#mainmenu > li').forEach((li) => {
				const sub = li.querySelector(':scope > ul');
				if (!sub)
					return;
				li.classList.add('mz-menu-group');
				const a = li.querySelector(':scope > a');
				if (!a)
					return;
				const label = a.textContent.trim();
				const nodeKey = a.getAttribute('data-node');
				const storageKey = 'mz-nav-' + (nodeKey || label);
				const hasActive = sub.querySelector('.active, li.active > a, a.active') !== null;
				let stored = null;
				try {
					stored = localStorage.getItem(storageKey);
					/* Migrate the old label-based preference once. */
					if (stored === null && nodeKey)
						stored = localStorage.getItem('mz-nav-' + label);
				} catch (err) {}
				const collapsed = stored !== null ? stored === '1' : !hasActive;
				if (collapsed) {
					li.classList.add('mz-collapsed');
					sub.style.display = 'none';
				}
				a.addEventListener('click', (e) => {
					e.preventDefault();
					const nowCollapsed = li.classList.toggle('mz-collapsed');
					sub.style.display = nowCollapsed ? 'none' : '';
					try { localStorage.setItem(storageKey, nowCollapsed ? '1' : '0'); } catch (err) {}
				});
			});
		} catch (err) { /* folding must never break rendering */ }
		/* Icons last: foldMenu() reads a.textContent for the persisted
		   collapse key, so the label must still be plain text until it is
		   done. Wrapping afterwards leaves textContent unchanged. */
		this.decorateMenuIcons();

		const mm = document.getElementById('mainmenu');
		if (mm)
			mm.classList.add('mz-menu-ready');
	},

	/* Decorative menu icons.

	   Purely presentational: the <a> keeps its href, its text node (now
	   wrapped in .mz-menu-label) and every listener attached by
	   foldMenu(), so navigation and folding are untouched. A missing
	   match falls back to a neutral dot - the slot is optional in CSS. */
	mzIcon(paths) {
		const NS = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(NS, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', '18');
		svg.setAttribute('height', '18');
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '1.75');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('class', 'mz-menu-icon');
		paths.forEach((d) => {
			const el = document.createElementNS(NS, 'path');
			el.setAttribute('d', d);
			svg.appendChild(el);
		});
		return svg;
	},

	/* First-level menu icons, keyed by the LuCI NODE NAME (data-node).

	   The node name is emitted by renderMenuLevel() and is the same in
	   every locale, so the icon follows the menu entry rather than a
	   translated string. Title keywords remain as a fallback for menus
	   rendered without the attribute (older cached markup, custom
	   renderers). A node without any match gets the neutral hexagon -
	   the icon slot is optional in CSS, so an unmatched entry simply
	   shows none of the noise of a wrong glyph. */
	MENU_ICONS: {
		status: ['M3 12h4l3 8 4-16 3 8h4'],
		system: ['M5 4h14a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
			'M5 13h14a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z',
			'M8 7.5h.01', 'M8 16.5h.01'],
		network: ['M12 3a9 9 0 0 1 0 18a9 9 0 0 1 0-18z',
			'M3.6 9h16.8', 'M3.6 15h16.8', 'M12 3c3 3.5 3 14.5 0 18'],
		services: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
		nas: ['M12 7c4.4 0 8-1.1 8-2.5S16.4 2 12 2 4 3.1 4 4.5 7.6 7 12 7z',
			'M4 4.5v15C4 20.9 7.6 22 12 22s8-1.1 8-2.5v-15',
			'M20 12.5c0 1.4-3.6 2.5-8 2.5s-8-1.1-8-2.5'],
		control: ['M13 2 4 14h7l-1 8 9-12h-7z'],
		vpn: ['M6 11h12v10H6z', 'M9 11V7a3 3 0 0 1 6 0v4'],
		modem: ['M8.5 15.5a5 5 0 0 1 7 0', 'M5 12a10 10 0 0 1 14 0',
			'M2 8.5a15 15 0 0 1 20 0', 'M12 19h.01'],
		uci: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z',
			'M14 3v5h5', 'M9 13h6', 'M9 17h4']
	},

	/* Fallback keyword table (locale-dependent, checked only when the
	   node name is unknown). Order matters: first match wins. */
	MENU_ICON_FALLBACK: [
		['状态', 'status'], ['实时', 'status'], ['System', 'system'],
		['系统', 'system'], ['管理', 'system'], ['网络', 'network'],
		['接口', 'network'], ['无线', 'network'], ['服务', 'services'],
		['NAS', 'nas'], ['存储', 'nas'], ['管控', 'control'],
		['VPN', 'vpn'], ['移动', 'modem'], ['模组', 'modem']
	],

	MENU_ICON_DEFAULT: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z'],

	mzIconFor(node, label) {
		let key = node;
		if (!key || !this.MENU_ICONS[key]) {
			for (let i = 0; i < this.MENU_ICON_FALLBACK.length; i++) {
				if (label.indexOf(this.MENU_ICON_FALLBACK[i][0]) >= 0) {
					key = this.MENU_ICON_FALLBACK[i][1];
					break;
				}
			}
		}
		return this.MENU_ICONS[key] || this.MENU_ICON_DEFAULT;
	},

	/* Fold caret for collapsible groups. A real inline SVG instead of a
	   CSS border chevron: it is a flex item of the menu link, so it is
	   aligned by the same `align-items: center` as the icon and the
	   label and can never drift off the text baseline. */
	mzCaret() {
		const NS = 'http://www.w3.org/2000/svg';
		const span = document.createElement('span');
		span.setAttribute('class', 'mz-menu-caret');
		span.setAttribute('aria-hidden', 'true');
		const svg = document.createElementNS(NS, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', '14');
		svg.setAttribute('height', '14');
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '2');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		const p = document.createElementNS(NS, 'path');
		p.setAttribute('d', 'M6 9l6 6 6-6');
		svg.appendChild(p);
		span.appendChild(svg);
		return span;
	},

	decorateMenuIcons() {
		try {
			document.querySelectorAll('#mainmenu > li > a').forEach((a) => {
				if (a.querySelector('.mz-menu-icon'))
					return;
				const label = (a.textContent || '').trim();
				const node = a.getAttribute('data-node') || '';
				/* The caret belongs AFTER the label at the far edge, so it
				   is kept out of the wrapping span and re-appended last. */
				const caret = a.querySelector('.mz-menu-caret');
				/* Wrap the existing text node so the icon can sit beside it
				   without changing the accessible name of the link. */
				const span = document.createElement('span');
				span.className = 'mz-menu-label';
				Array.from(a.childNodes).forEach((n) => {
					if (n !== caret)
						span.appendChild(n);
				});
				a.appendChild(this.mzIcon(this.mzIconFor(node, label)));
				a.appendChild(span);
				if (caret)
					a.appendChild(caret);
			});
		} catch (err) { /* icons are optional, never break the menu */ }
	},

	/* ----- Firewall zone colors (TZ-04) ----------------------------

	   LuCI paints .ifacebox-head with an inline background-color per
	   zone. The wallpaper CSS repaints heads translucently through
	   --zone-color-rgb, which must be populated from the computed color
	   (it is a custom property, so nothing sets it automatically).
	   Heads are re-rendered on every XHR poll, hence the observer. */
	initZoneColors() {
		const paint = () => {
			document.querySelectorAll('.ifacebox-head').forEach((head) => {
				try {
					const cs = window.getComputedStyle(head).backgroundColor;
					const m = cs && cs.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
					if (!m || (m[4] !== undefined && parseFloat(m[4]) === 0))
						return;
					const v = m[1] + ', ' + m[2] + ', ' + m[3];
					if (head.style.getPropertyValue('--zone-color-rgb') !== v)
						head.style.setProperty('--zone-color-rgb', v);
				} catch (err) {}
			});
		};
		paint();
		let t = null;
		const view = document.getElementById('mz-view');
		if (view && window.MutationObserver) {
			new MutationObserver((muts) => {
				let relevant = false;
				for (const m of muts) {
					for (const n of m.addedNodes) {
						if (n.nodeType === 1 && (n.matches('.ifacebox-head, .ifacebox') ||
							(n.querySelector && n.querySelector('.ifacebox-head, .ifacebox')))) {
							relevant = true;
							break;
						}
					}
					if (relevant)
						break;
				}
				if (!relevant)
					return;
				if (t)
					window.clearTimeout(t);
				t = window.setTimeout(paint, 300);
			}).observe(view, { childList: true, subtree: true });
		}
	},

	/* ----- Sidebar drawer (mobile) ------------------------------- */

	/* Mobile top bar (2026-09-09): the old fixed corner hamburger forced a
	   full-height left padding gutter on #mz-view, leaving a large blank
	   column under the button. The toggle now lives inside a slim sticky
	   bar above the content that also shows the page title, so the view
	   keeps normal symmetric padding on every phone width. Desktop is
	   unaffected - the bar is display:none outside the 854px breakpoint.
	   (Later the same day: the in-page title rows are hidden on phones,
	   so the bar title mirrors the current page heading on every SPA
	   navigation and the dashboard refresh button is re-parented into
	   the bar; it moves back to its header when the viewport leaves the
	   phone range, keeping the desktop header untouched.) */
	initMobileBar() {
		const main = document.querySelector('.mz-main');
		const btn = document.querySelector('#mz-sidebar-toggle');
		if (!main || !btn || document.querySelector('.mz-mobilebar'))
			return;

		const bar = document.createElement('div');
		bar.className = 'mz-mobilebar';
		const title = document.createElement('span');
		title.className = 'mz-mobilebar-title';
		bar.appendChild(btn);
		bar.appendChild(title);
		/* Theme toggle also lives in the phone bar (next to the refresh
		   button the dashboard re-parents here) so auto/day/night is one
		   tap away without opening the drawer. initThemeToggle() binds
		   every .mz-theme-toggle, this clone included. */
		const themeSrc = document.getElementById('mz-theme-toggle');
		if (themeSrc) {
			const themeBtn = themeSrc.cloneNode(true);
			themeBtn.removeAttribute('id');
			themeBtn.classList.add('mz-mobilebar-theme');
			bar.appendChild(themeBtn);
		}
		main.insertBefore(bar, main.firstChild);

		const mq = window.matchMedia('(max-width: 854px)');

		const sync = () => {
			const h2 = document.querySelector('#mz-view h2, .mz-view h2');
			const t = (h2 && h2.textContent.trim()) ||
				(String(document.title || '').split(' - ')[0] || '');
			if (t && t !== title.textContent)
				title.textContent = t;

			const orig = document.querySelector('.mint-ovd-refresh');
			bar.querySelectorAll('.mint-ovd-refresh').forEach((el) => {
				if (el !== orig)
					el.remove();
			});
			if (mq.matches) {
				if (orig && orig.parentElement !== bar)
					bar.appendChild(orig);
			} else {
				const header = document.querySelector('.mint-ovd-header');
				if (orig && header && orig.parentElement !== header)
					header.appendChild(orig);
			}
		};

		this._mzSyncMobileBar = sync;
		sync();
		if (mq.addEventListener)
			mq.addEventListener('change', sync);
		else
			mq.addListener(sync);
	},

	initPageTopbar() {
		const title = document.getElementById('mz-topbar-title');
		if (!title)
			return;

		const sync = () => {
			const h2 = document.querySelector('#mz-view h2, .mz-view h2');
			const t = (h2 && h2.textContent.trim()) ||
				(String(document.title || '').split(' - ')[0] || '');
			if (t && t !== title.textContent)
				title.textContent = t;
		};

		this._mzSyncPageTitle = sync;
		sync();
	},

	/* One shared, filtered observer for the mobile bar and desktop topbar.
	   They used to attach two separate subtree observers to #mz-view, and
	   every dashboard tick re-ran both full-document heading queries. */
	scheduleChromeSync() {
		if (this._mzChromeRaf)
			return;
		this._mzChromeRaf = window.requestAnimationFrame(() => {
			this._mzChromeRaf = null;
			if (this._mzSyncMobileBar)
				this._mzSyncMobileBar();
			if (this._mzSyncPageTitle)
				this._mzSyncPageTitle();
		});
	},

	initChromeSync() {
		if (this._mzChromeObserver)
			return;
		const target = document.getElementById('mz-view') || document.querySelector('.mz-main');
		if (!target || !window.MutationObserver)
			return;
		const relevantSel = 'h2, .mint-ovd-refresh, .mint-ovd-header, #mint-overview-dashboard';
		this._mzChromeObserver = new MutationObserver((muts) => {
			for (const m of muts) {
				for (const n of m.addedNodes) {
					if (n.nodeType === 1 && (n.matches(relevantSel) ||
						(n.querySelector && n.querySelector(relevantSel)))) {
						this.scheduleChromeSync();
						return;
					}
				}
			}
		});
		this._mzChromeObserver.observe(target, { childList: true, subtree: true });
		window.setTimeout(() => this.scheduleChromeSync(), 400);
	},

	/* Page tab strips: hide a lone tab (a single "Wallpaper Settings" chip
	   was pure noise), keep the active tab in view on phones, and make
	   the nested LuCI section tab menus scroll instead of wrapping. */
	initTabMenuPolish() {
		const polish = () => {
			document.querySelectorAll('#tabmenu .tabs, #mz-view .cbi-tabmenu, #mz-view ul.cbi-tabmenu').forEach((strip) => {
				const items = strip.querySelectorAll(':scope > li');
				strip.classList.toggle('mz-tabs-single', items.length <= 1);
				const active = strip.querySelector(':scope > li.active > a, :scope > li.cbi-tab > a');
				if (active && strip.scrollWidth > strip.clientWidth + 1) {
					const target = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
					strip.scrollLeft = Math.max(0, target);
				}
			});
		};
		if (this._mzTabPolishObserver)
			return;
		this._mzTabPolishObserver = new MutationObserver(() => {
			if (this._mzTabPolishRaf)
				return;
			this._mzTabPolishRaf = window.requestAnimationFrame(() => {
				this._mzTabPolishRaf = null;
				polish();
			});
		});
		const target = document.getElementById('mz-view') || document.body;
		this._mzTabPolishObserver.observe(target, { childList: true, subtree: true });
		polish();
		window.setTimeout(polish, 600);
	},

	initSidebarToggle() {
		const btn = document.querySelector('#mz-sidebar-toggle');
		const sidebar = document.querySelector('#mz-sidebar');
		const overlay = document.querySelector('#mz-overlay');

		if (!btn || !sidebar || !overlay)
			return;

		const setOpen = (open) => {
			sidebar.classList.toggle('is-open', open);
			overlay.hidden = !open;

			if (open) {
				requestAnimationFrame(() => overlay.classList.add('is-open'));
			} else {
				overlay.classList.remove('is-open');
			}

			btn.setAttribute('aria-expanded', open ? 'true' : 'false');
		};

		btn.addEventListener('click', () => {
			setOpen(!sidebar.classList.contains('is-open'));
		});

		overlay.addEventListener('click', () => setOpen(false));
	},

	/* ----- Color scheme ------------------------------------------ */

	initThemeToggle() {
		const btns = document.querySelectorAll('.mz-theme-toggle');
		if (btns.length) {
			btns.forEach((btn) => {
				if (btn.dataset.mzThemeBound)
					return;
				btn.dataset.mzThemeBound = '1';
				btn.addEventListener('click', () => {
					const pref = this.themePref();
					const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
					const other = sys === 'dark' ? 'light' : 'dark';
					/* Vantage-style three-state cycle: system -> the look the
					   OS does NOT currently have -> the look it has -> system.
					   The first click always changes the page, and "auto" is a
					   distinct state (data-theme-mode) instead of collapsing
					   into the resolved light/dark value. */
					const next = pref === 'system' ? other : (pref === other ? sys : 'system');
					this.applyTheme(next);
				});
			});
		}
		this.syncThemeToggleUI();

		/* The inline script in header.ut already flips data-theme when the
		   OS preference changes in system mode; this listener only keeps
		   the wallpaper layer and the button label in step with it. */
		if (!this._mzThemeListener) {
			const mq = window.matchMedia('(prefers-color-scheme: dark)');
			this._mzThemeListener = () => {
				if (this.themePref() !== 'system')
					return;
				this.syncThemeColor();
				this.syncThemeToggleUI();
				this.syncWallpaperTheme();
			};
			if (mq.addEventListener)
				mq.addEventListener('change', this._mzThemeListener);
			else
				mq.addListener(this._mzThemeListener);
		}
		window.mzSyncThemeUI = () => {
			this.syncThemeColor();
			this.syncThemeToggleUI();
			this.syncWallpaperTheme();
		};
	},

	/* Stored preference: system (auto) | light | dark. */
	themePref() {
		let pref = null;
		try {
			pref = (typeof window.mzThemePref === 'function')
				? window.mzThemePref() : localStorage.getItem('mz-theme');
		} catch (e) { /* private browsing */ }
		if (pref !== 'light' && pref !== 'dark' && pref !== 'system')
			pref = 'system';
		return pref;
	},

	/* Button label reflects the ACTIVE state (auto / day / night) so the
	   user can tell which of the three modes is on. */
	syncThemeToggleUI() {
		const pref = this.themePref();
		const label = pref === 'system' ? _('Color scheme: Auto (follow system)')
			: pref === 'dark' ? _('Color scheme: Dark') : _('Color scheme: Light');
		document.querySelectorAll('.mz-theme-toggle').forEach((btn) => {
			if (btn.getAttribute('title') !== label)
				btn.setAttribute('title', label);
			if (btn.getAttribute('aria-label') !== label)
				btn.setAttribute('aria-label', label);
			btn.setAttribute('data-theme-pref', pref);
		});
	},

	/* Keep glass/wallpaper state in sync whenever the effective color scheme
	   changes (toggle button or OS preference flip in system mode). Both
	   directions are handled by initGlobalWallpaper: dark clears the photo
	   and restores the character artwork, light re-resolves the wallpaper
	   from the live configuration. */
	syncWallpaperTheme() {
		this.initGlobalWallpaper();
	},

	syncThemeColor() {
		const meta = document.querySelector('meta[name="theme-color"]');
		if (!meta)
			return;
		const dark = document.documentElement.getAttribute('data-theme') === 'dark';
		meta.setAttribute('content', dark ? '#0f172a' : '#f5f6f8');
	},

	applyTheme(mode) {
		mode = (mode === 'light' || mode === 'dark') ? mode : 'system';
		if (typeof window.mzApplyThemePref === 'function') {
			window.mzApplyThemePref(mode);
		} else {
			const mq = window.matchMedia('(prefers-color-scheme: dark)');
			const root = document.documentElement;
			root.setAttribute('data-theme-mode', mode);
			root.setAttribute('data-theme',
				mode === 'system' ? (mq.matches ? 'dark' : 'light') : mode);
			try { localStorage.setItem('mz-theme', mode); } catch (e) {}
		}
		this.syncThemeColor();
		this.syncThemeToggleUI();
		this.syncWallpaperTheme();
	},

	/* ----- Logout ------------------------------------------------ */

	initLogout() {
		const link = document.querySelector('#mz-logout');
		if (!link)
			return;

		link.addEventListener('click', (ev) => {
			ev.preventDefault();
			const fail = () => ui.addNotification(null, E('p', _('Logout failed, please try again.')), 'error');
			L.ui.sessions ? L.ui.sessions.getLocal().then((s) => {
				/* P3-1 (2026-09-07 review round 2): an empty local session
				   (expired/absent login) used to leave the click silent -
				   fall through to the plain logout POST in that case too. */
				if (s)
					fetch(L.url('admin/logout'), { method: 'POST' }).then((res) => {
						if (res && res.ok)
							window.location.reload();
						else
							fail();
					}).catch(fail);
				else
					window.location.assign(L.url('admin/logout'));
			}) : window.location.assign(L.url('admin/logout'));
		});
	},
});
