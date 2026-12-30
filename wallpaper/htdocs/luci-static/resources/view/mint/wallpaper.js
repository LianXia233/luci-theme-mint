// Mint Wallpaper settings centre (Mint layout, PC & phone)
// Copyright (C) 2026 LianXia233. Licensed under GPL-3.0-only.
//
// Upload uses LuCI's official /cgi-bin/cgi-upload (session-authenticated
// multipart POST) so multi-megabyte images never pass through ubus base64.

'use strict';
'require view';
'require rpc';
'require ui';
'require request';

var callMintWpList = rpc.declare({ object: 'mint', method: 'wp_list', expect: {} });
var callMintWpSet = rpc.declare({ object: 'mint', method: 'wp_set', params: ['target', 'value'], expect: {} });
var callMintWpDelete = rpc.declare({ object: 'mint', method: 'wp_delete', params: ['name'], expect: {} });
var callMintWpRefresh = rpc.declare({ object: 'mint', method: 'wp_refresh', params: ['kind'], expect: {} });
var callMintWpTest = rpc.declare({ object: 'mint', method: 'wp_test', params: { url: null }, expect: {} });
var callMintWpImport = rpc.declare({ object: 'mint', method: 'wp_import_url', params: { url: null, target: null }, expect: {} });
var callMintWpImportTmp = rpc.declare({ object: 'mint', method: 'wp_import_tmp', params: ['name', 'target'], expect: {} });
var callMintWpSettings = rpc.declare({ object: 'mint', method: 'wp_settings', params: { enabled: null, overlay: null, blur: null, interval: null, ui_random: null, target: null, mode: null, custom_url: null, sources: null }, expect: {} });


/* Mint native live background bridge: window.mintWallpaper is the live config
   read by menu-mint.js's initGlobalWallpaper(); window.mzWallpaperRefresh()
   re-resolves and repaints it via mzWpUtil without reloading the page. */
function mzLiveRefresh() {
	var wpUtil = (typeof window !== 'undefined' && window.mzWpUtil) ? window.mzWpUtil : null;
	if (wpUtil && typeof wpUtil.bumpVersion === 'function') wpUtil.bumpVersion();
	if (wpUtil && typeof wpUtil.dropSessionCache === 'function') wpUtil.dropSessionCache();
	if (typeof window.mzWallpaperRefresh === 'function') window.mzWallpaperRefresh();
}

function mzLivePreview(url, ov, bl) {
	var root = document.documentElement;
	document.body.classList.add('mz-has-wallpaper');
	document.body.classList.add('mz-wp-custom');
	if (url)
		root.style.setProperty('--mz-wallpaper', 'url("' + String(url).replace(/(["\\])/g, '\\$1') + '")');
	else
		root.style.removeProperty('--mz-wallpaper');
	root.style.setProperty('--mz-wallpaper-overlay', String(ov));
	if (bl > 0) root.style.setProperty('--mz-wallpaper-blur', bl + 'px');
	else root.style.removeProperty('--mz-wallpaper-blur');
}

var MAX_UPLOAD = 8 * 1024 * 1024;
var WP_DIR = '/www/luci-static/mint/wallpapers/';
var OK_EXT = /\.(jpe?g|png|webp|gif)$/i;

var PRESETS = [
	{ label: 'Paugram 二次元（横/竖通用）', url: 'https://api.paugram.com/wallpaper/' },
	{ label: 'Alcy 横屏风景/二次元', url: 'https://t.alcy.cc/bd' },
	{ label: 'Alcy 竖屏手机壁纸', url: 'https://t.alcy.cc/mp' },
	{ label: 'Seaya 横屏直链（type=file）', url: 'https://api.seaya.link/web?type=file' },
	{ label: 'Seaya 竖屏直链（type=file）', url: 'https://api.seaya.link/wap?type=file' },
	{ label: 'Picsum 随机摄影 1080p', url: 'https://picsum.photos/1920/1080' }
];

function normSrcUrl(u) {
	u = String(u || '').trim();
	if (/^https?:\/\/api\.seaya\.link\/(wap|web)\/?$/i.test(u)) return u + '?type=file';
	return u;
}

function safeUploadName(original, ext) {
	var stem = String(original || 'wallpaper').replace(/\.[^.]+$/, '');
	stem = stem.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '');
	if (stem.length > 36) stem = stem.slice(0, 36);
	if (!stem) stem = 'wallpaper';
	var token = Math.random().toString(36).slice(2, 8);
	return 'wp-' + stem + '-' + token + ext;
}

function extOf(name) {
	var m = String(name).match(/\.[^.]+$/);
	return m ? m[0].toLowerCase() : '.jpg';
}

function fmtSize(bytes) {
	var n = Number(bytes) || 0;
	if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
	return Math.max(1, Math.round(n / 1024)) + ' KB';
}

var CSS_TEXT = [
	'.mzwp { --s1: var(--mz-color-surface); --s2: var(--mz-color-surface-2); --s3: var(--mz-color-surface-strong); --s4: var(--mz-color-border); --line: var(--mz-color-border); --line-2: color-mix(in srgb, var(--mz-color-border) 60%, var(--mz-color-text-muted) 40%); --text: var(--mz-color-text); --text-2: var(--mz-color-text-muted); --accent: var(--mz-color-primary); --accent-hover: var(--mz-color-primary-hover); --accent-ink: #ffffff; --accent-line: rgba(15,181,165,.32); --accent-text: var(--mz-color-primary-strong); --bg: var(--mz-color-background); --err: var(--mz-color-danger); --err-text: var(--mz-color-danger); --ok-text: var(--mz-color-success); --mono: ui-monospace, SFMono-Regular, Menlo, monospace; --fs-micro: .75rem; --fs-sm: .8125rem; --fs-base: .875rem; --fs-md: 1rem; --ctl-h: 2.25rem; --r: 10px; --r-lg: 14px; --r-sm: 7px; --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 20px; --seg-bg: var(--mz-color-surface-2); --seg-on: var(--mz-color-surface); --seg-on-ring: 0 0 0 1px rgba(15,181,165,.35), 0 1px 3px rgba(0,0,0,.08); --shadow-pop: var(--mz-shadow-lg); }',
	'html[data-theme="dark"] .mzwp { --accent-ink: #0b2420; --accent-text: var(--mz-color-primary); }',
	'.mzwp { max-width: 76rem; margin: 0 auto; }',
	'.mzwp-card { background: var(--s1); border: 1px solid var(--line); border-radius: var(--r-lg); padding: var(--sp-5); margin-bottom: var(--sp-5); }',
	'.mzwp-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--sp-3); margin-bottom: var(--sp-4); }',
	'.mzwp-h { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--text); }',
	'.mzwp-sub { margin: 0; font-size: var(--fs-sm); color: var(--text-2); }',
	'.mzwp-note { margin: var(--sp-2) 0 0; font-size: var(--fs-sm); color: var(--text-2); line-height: 1.5; }',
	'.mzwp-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-3); padding: var(--sp-3) 0; border-top: 1px solid var(--line); }',
	'.mzwp-row:first-of-type { border-top: 0; }',
	'.mzwp-lbl { flex: 0 0 9.5rem; font-size: var(--fs-base); color: var(--text); font-weight: 500; }',
	'.mzwp-ctl { flex: 1 1 14rem; min-width: 0; display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }',
	'.mzwp input[type="range"] { flex: 1 1 10rem; min-width: 8rem; accent-color: var(--accent-text); height: var(--ctl-h); margin: 0; }',
	'.mzwp-badge { display: inline-flex; align-items: center; min-width: 3.5rem; justify-content: center; padding: .2rem .5rem; font: 500 var(--fs-sm)/1.4 var(--mono); background: var(--s3); border: 1px solid var(--line); border-radius: var(--r); color: var(--text); }',
	'.mzwp select, .mzwp input[type="text"] { box-sizing: border-box; height: var(--ctl-h); padding: 0 var(--sp-3); font-size: var(--fs-base); color: var(--text); background: var(--s2); border: 1px solid var(--line-2); border-radius: var(--r); }',
	'.mzwp input[type="text"] { width: 100%; min-width: 0; }',
	'.mzwp-btn { display: inline-flex; align-items: center; justify-content: center; gap: .375rem; min-height: var(--ctl-h); padding: 0 var(--sp-3); font-size: var(--fs-base); font-weight: 500; color: var(--text); background: var(--s2); border: 1px solid var(--line-2); border-radius: var(--r); cursor: pointer; white-space: nowrap; }',
	'.mzwp-btn:hover:not(:disabled) { background: var(--s3); }',
	'.mzwp-btn:disabled { opacity: .55; cursor: default; }',
	'.mzwp-btn-pri { background: var(--accent); border-color: var(--accent-line); color: var(--accent-ink); }',
	'.mzwp-btn-pri:hover:not(:disabled) { background: var(--accent-hover); }',
	'.mzwp-btn-danger { color: var(--err-text); }',
	'.mzwp-seg { display: inline-flex; flex-wrap: wrap; gap: var(--sp-1); padding: var(--sp-1); background: var(--s3); border: 1px solid var(--line); border-radius: var(--r); }',
	'.mzwp-seg button { min-height: calc(var(--ctl-h) - .5rem); padding: 0 var(--sp-3); border: 0; background: transparent; color: var(--text-2); font-size: var(--fs-base); font-weight: 500; border-radius: var(--r-sm); cursor: pointer; }',
	'.mzwp-seg button.on { background: var(--seg-on, var(--s2)); color: var(--text); box-shadow: var(--seg-on-ring, inset 0 0 0 1px var(--line-2)); }',
	'.mzwp-switch { position: relative; display: inline-block; width: 2.5rem; height: 1.375rem; flex: none; }',
	'.mzwp-switch input { opacity: 0; width: 0; height: 0; }',
	'.mzwp-switch span { position: absolute; inset: 0; background: var(--s4, var(--s3)); border: 1px solid var(--line-2); border-radius: 999px; transition: background .15s; }',
	'.mzwp-switch span::before { content: ""; position: absolute; left: 2px; top: 1px; width: 1rem; height: 1rem; border-radius: 50%; background: var(--s2); border: 1px solid var(--line-2); transition: transform .15s; }',
	'.mzwp-switch input:checked + span { background: var(--accent); border-color: var(--accent-line); }',
	'.mzwp-switch input:checked + span::before { transform: translateX(1.05rem); background: var(--accent-ink); border-color: transparent; }',
	'.mzwp-previews { display: grid; grid-template-columns: 1fr; gap: var(--sp-4); margin-top: var(--sp-4); }',
	'.mzwp-prev-box { background: var(--s2); border: 1px solid var(--line); border-radius: var(--r); padding: var(--sp-3); }',
	'.mzwp-prev-stage { position: relative; overflow: hidden; border-radius: var(--r-sm); background: var(--bg); margin-top: var(--sp-2); }',
	'.mzwp-prev-pc .mzwp-prev-stage { aspect-ratio: 16 / 9; }',
	'.mzwp-prev-mob .mzwp-prev-stage { aspect-ratio: 9 / 16; max-height: 18rem; margin-left: auto; margin-right: auto; width: auto; max-width: 100%; }',
	'.mzwp-prev-img { position: absolute; inset: -12px; background-size: cover; background-position: center; transition: opacity .15s; }',
	'.mzwp-prev-ui { position: absolute; inset: 0; padding: 10px; display: flex; flex-direction: column; gap: 8px; }',
	'.mzwp-skel { background: var(--s1); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px; font-size: var(--fs-micro); color: var(--text-2); }',
	'.mzwp-src-list { display: flex; flex-direction: column; gap: var(--sp-2); width: 100%; }',
	'.mzwp-src-item { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; }',
	'.mzwp-src-item .mzwp-src-url { flex: 1 1 14rem; min-width: 0; }',
	'.mzwp-src-res { flex: 1 1 100%; font-size: var(--fs-sm); color: var(--text-2); }',
	'.mzwp-src-res.ok { color: var(--ok-text); }',
	'.mzwp-src-res.err { color: var(--err-text); }',
	'.mzwp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: var(--sp-3); margin-top: var(--sp-4); }',
	'.mzwp-item { display: flex; flex-direction: column; background: var(--s2); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; }',
	'.mzwp-item.sel { box-shadow: inset 0 0 0 2px var(--accent-line); }',
	'.mzwp-thumb { aspect-ratio: 16 / 10; width: 100%; object-fit: cover; display: block; background: var(--s3); }',
	'.mzwp-item-body { padding: .625rem; display: flex; flex-direction: column; gap: var(--sp-2); flex: 1; }',
	'.mzwp-item-name { font-size: var(--fs-sm); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
	'.mzwp-item-meta { font-size: var(--fs-micro); color: var(--text-2); display: flex; justify-content: space-between; gap: 4px; }',
	'.mzwp-item-acts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-1); margin-top: auto; }',
	'.mzwp-item-acts .mzwp-btn { min-height: calc(var(--ctl-h) - .25rem); padding: 0 .35rem; font-size: var(--fs-sm); }',
	'.mzwp-cache { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; padding: var(--sp-3); background: var(--s2); border: 1px solid var(--line); border-radius: var(--r); margin-bottom: var(--sp-4); }',
	'.mzwp-cache-img { width: 7rem; aspect-ratio: 16/10; object-fit: cover; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--s3); }',
	'.mzwp-empty { padding: var(--sp-5); text-align: center; color: var(--text-2); font-size: var(--fs-sm); background: var(--s2); border: 1px dashed var(--line-2); border-radius: var(--r); margin-top: var(--sp-4); grid-column: 1 / -1; }',
	'.mzwp-toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: 1.5rem; z-index: 4000; max-width: calc(100vw - 2rem); padding: .625rem 1rem; background: var(--s2); color: var(--text); border: 1px solid var(--line-2); border-radius: var(--r); box-shadow: var(--shadow-pop); font-size: var(--fs-base); pointer-events: none; }',
	'.mzwp-toast.err { border-color: var(--err); color: var(--err-text); }',
	'.mzwp-toast.ok { border-color: var(--accent-line); }',
	'@media (min-width: 800px) { .mzwp-previews { grid-template-columns: 2fr 1fr; } }',
	'@media (max-width: 720px) {',
	'  .mzwp-card { padding: var(--sp-4); margin-bottom: var(--sp-4); }',
	'  .mzwp-lbl { flex: 1 1 100%; }',
	'  .mzwp-ctl { flex: 1 1 100%; }',
	'  .mzwp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .625rem; }',
	'  .mzwp-src-item .mzwp-btn { padding: 0 .6rem; }',
	'  .mzwp-toast { bottom: calc(4.75rem + env(safe-area-inset-bottom, 0px)); }',
	'}',
	'.mzwp-card { box-shadow: var(--mz-shadow-sm), 0 2px 10px rgba(15,181,165,.05); }',
	'.mzwp-prev-stage { position: relative; overflow: hidden; }',
	'.mzwp-prev-stage::after { content: ""; position: absolute; inset: 0; background: rgba(255,255,255,var(--scrim, .32)); pointer-events: none; }',
	'.mzwp-prev-ui { position: relative; z-index: 2; }',
	'@media (max-width: 640px) { .mzwp-card { padding: 14px; } .mzwp-lbl { flex: 1 1 100%; } }'
].join('\n');

return view.extend({
	load: function() {
		function attempt(n) {
			return callMintWpList().catch(function(e) {
				if (n <= 0) throw e;
				return new Promise(function(r) { window.setTimeout(r, 350); }).then(function() { return attempt(n - 1); });
			});
		}
		return attempt(4);
	},

	render: function(data) {
		this.data = data || { wallpapers: [], current: {}, proxy: {} };
		this.cur = this.data.current || {};
		this.kind = 'pc';

		var style = E('style', { type: 'text/css' }, [CSS_TEXT]);
		this.toastEl = E('div', { 'class': 'mzwp-toast', role: 'status', hidden: true });

		this.root = E('div', { 'class': 'mzwp' }, [style, this.toastEl]);
		this.root.appendChild(this.buildAppearanceCard());
		this.root.appendChild(this.buildDeviceCard());
		this.renderDevicePanel();
		this.root.appendChild(this.buildLibraryCard());
		this.renderLibrary();

		return this.root;
	},

	toast: function(msg, isErr) {
		var el = this.toastEl;
		if (!el) return;
		el.textContent = String(msg);
		el.className = 'mzwp-toast ' + (isErr ? 'err' : 'ok');
		el.hidden = false;
		if (this.toastTimer) clearTimeout(this.toastTimer);
		this.toastTimer = setTimeout(function() { el.hidden = true; }, 3800);
	},

	mkBtn: function(label, cls, fn) {
		var b = E('button', { type: 'button', 'class': 'mzwp-btn ' + (cls || '') }, [label]);
		if (fn) b.addEventListener('click', fn);
		return b;
	},

	buildAppearanceCard: function() {
		var self = this, c = this.cur;
		var ov0 = parseFloat(c.overlay || '0.25'), bl0 = parseInt(c.blur || '0', 10) || 0, iv0 = parseInt(c.interval || '5', 10) || 5;

		this.ovRange = E('input', { type: 'range', min: '0.05', max: '1', step: '0.01', value: String(ov0), 'aria-label': _('Wallpaper opacity') });
		this.ovBadge = E('span', { 'class': 'mzwp-badge' }, [Math.round(ov0 * 100) + '%']);
		this.ovRange.addEventListener('input', function() {
			ov0 = parseFloat(self.ovRange.value);
			self.ovBadge.textContent = Math.round(ov0 * 100) + '%';
			self.updatePreviewStages();
		});

		this.blRange = E('input', { type: 'range', min: '0', max: '40', step: '1', value: String(bl0), 'aria-label': _('Background blur') });
		this.blBadge = E('span', { 'class': 'mzwp-badge' }, [bl0 + ' px']);
		this.blRange.addEventListener('input', function() {
			bl0 = parseInt(self.blRange.value, 10) || 0;
			self.blBadge.textContent = bl0 + ' px';
			self.updatePreviewStages();
		});

		this.ivSelect = E('select', { 'aria-label': _('Rotation interval') });
		[1, 2, 5, 10, 15, 30, 60, 120, 180, 360].forEach(function(n) {
			self.ivSelect.appendChild(E('option', { value: String(n), selected: (n === iv0 ? 'selected' : null) }, [
				n < 60 ? (n + ' 分钟') : (n / 60 + ' 小时')
			]));
		});
		if ([1, 2, 5, 10, 15, 30, 60, 120, 180, 360].indexOf(iv0) < 0)
			this.ivSelect.appendChild(E('option', { value: String(iv0), selected: 'selected' }, [iv0 + ' 分钟']));

		this.enSwitch = E('input', { type: 'checkbox', checked: (c.enabled !== '0' ? 'checked' : null) });
		this.enSwitch.addEventListener('change', function() { self.updatePreviewStages(); });

		this.prevPcImg = E('div', { 'class': 'mzwp-prev-img' });
		this.prevMobImg = E('div', { 'class': 'mzwp-prev-img' });

		var saveBtn = this.mkBtn(_('Save appearance'), 'mzwp-btn-pri', function() { self.saveAppearance(saveBtn); });
		var previewBtn = this.mkBtn(_('Preview on this page'), '', function() {
			if (previewBtn.getAttribute('data-on') === '1') {
				previewBtn.removeAttribute('data-on');
				previewBtn.textContent = _('Preview on this page');
				mzLiveRefresh();
			} else {
				previewBtn.setAttribute('data-on', '1');
				previewBtn.textContent = _('Stop page preview');
				mzLivePreview(self.currentPreviewUrl(), self.curOverlay(), parseInt(self.blRange.value, 10) || 0);
			}
		});

		var card = E('div', { 'class': 'mzwp-card' }, [
			E('div', { 'class': 'mzwp-head' }, [
				E('h3', { 'class': 'mzwp-h' }, [_('Display & readability')]),
				saveBtn
			]),
			E('div', { 'class': 'mzwp-row' }, [
				E('span', { 'class': 'mzwp-lbl' }, [_('Enable wallpaper')]),
				E('div', { 'class': 'mzwp-ctl' }, [
					E('label', { 'class': 'mzwp-switch' }, [this.enSwitch, E('span')]),
					E('span', { 'class': 'mzwp-sub' }, [_('Cards stay opaque and readable; higher overlay makes the wallpaper lighter.')])
				])
			]),
			E('div', { 'class': 'mzwp-row' }, [
				E('span', { 'class': 'mzwp-lbl' }, [_('Overlay strength')]),
				E('div', { 'class': 'mzwp-ctl' }, [this.ovRange, this.ovBadge])
			]),
			E('div', { 'class': 'mzwp-row' }, [
				E('span', { 'class': 'mzwp-lbl' }, [_('Background blur')]),
				E('div', { 'class': 'mzwp-ctl' }, [this.blRange, this.blBadge])
			]),
			E('div', { 'class': 'mzwp-row' }, [
				E('span', { 'class': 'mzwp-lbl' }, [_('Rotation interval')]),
				E('div', { 'class': 'mzwp-ctl' }, [this.ivSelect, E('span', { 'class': 'mzwp-sub' }, [_('Router caches a verified image locally; pages never load random APIs directly.')])])
			]),
			E('div', { 'class': 'mzwp-previews' }, [
				E('div', { 'class': 'mzwp-prev-box mzwp-prev-pc' }, [
					E('p', { 'class': 'mzwp-sub' }, [_('Desktop preview')]),
					E('div', { 'class': 'mzwp-prev-stage' }, [
						this.prevPcImg,
						E('div', { 'class': 'mzwp-prev-ui' }, [
							E('div', { 'class': 'mzwp-skel' }, [_('Section title · 1920 × 1080')]),
							E('div', { 'class': 'mzwp-skel' }, [_('Text contrast matches the plain theme background.')])
						])
					])
				]),
				E('div', { 'class': 'mzwp-prev-box mzwp-prev-mob' }, [
					E('p', { 'class': 'mzwp-sub' }, [_('Phone preview')]),
					E('div', { 'class': 'mzwp-prev-stage' }, [
						this.prevMobImg,
						E('div', { 'class': 'mzwp-prev-ui' }, [
							E('div', { 'class': 'mzwp-skel' }, [_('Mobile status')]),
							E('div', { 'class': 'mzwp-skel' }, [_('Card row')]),
							E('div', { 'class': 'mzwp-skel' }, [_('Card row')])
						])
					])
				])
			]),
			E('div', { 'class': 'mzwp-row', style: 'margin-top:.5rem' }, [
				previewBtn,
				E('span', { 'class': 'mzwp-note' }, [_('Higher overlay and moderate blur keep the wallpaper calm and text crisp.')])
			])
		]);

		this.updatePreviewStages();
		return card;
	},

	curOverlay: function() {
		return parseFloat(this.ovRange ? this.ovRange.value : '0.25');
	},

	currentPreviewUrl: function() {
		if (this.kind === 'pc') {
			var pcSel = this.cur.pc_wallpaper;
			var pcUrl = (this.cur.pc_mode === 'custom' && pcSel) ? this.itemUrl(pcSel) : '';
			if (!pcUrl && this.cur.pc_mode === 'custom' && this.cur.pc_url) pcUrl = this.cur.pc_url;
			if (pcUrl) return pcUrl;
			if (this.data.proxy && this.data.proxy.pc) return this.data.proxy.pc;
		} else {
			var mSel = this.cur.mobile_wallpaper;
			var mUrl = (this.cur.mobile_mode === 'custom' && mSel) ? this.itemUrl(mSel) : '';
			if (!mUrl && this.cur.mobile_mode === 'custom' && this.cur.mobile_url) mUrl = this.cur.mobile_url;
			if (mUrl) return mUrl;
			if (this.data.proxy && this.data.proxy.mobile) return this.data.proxy.mobile;
		}
		return '';
	},

	updatePreviewStages: function() {
		if (!this.prevPcImg) return;
		var u = this.currentPreviewUrl();
		var ov = this.curOverlay();
		var bl = parseInt(this.blRange.value, 10) || 0;
		var on = this.enSwitch.checked;
		[this.prevPcImg, this.prevMobImg].forEach(function(el) {
			el.style.backgroundImage = u ? 'url("' + u.replace(/(["\\])/g, '\\$1') + '")' : 'none';
			el.style.opacity = on ? '1' : '0';
			el.style.filter = bl > 0 ? ('blur(' + bl + 'px)') : 'none';
			if (el.parentNode) el.parentNode.style.setProperty('--scrim', on ? String(ov) : '1');
		});
	},

	itemUrl: function(name) {
		var ws = this.data.wallpapers || [];
		for (var i = 0; i < ws.length; i++) if (ws[i].name === name) return ws[i].url;
		if (name) return '/luci-static/mint/wallpapers/' + encodeURIComponent(name);
		return '';
	},

	saveAppearance: function(btn) {
		var self = this;
		btn.disabled = true;
		var ov = self.curOverlay();
		callMintWpSettings({
			enabled: self.enSwitch.checked ? 1 : 0,
			overlay: String(ov.toFixed(2)),
			blur: String(parseInt(self.blRange.value, 10) || 0),
			interval: self.ivSelect.value
		}).then(function(r) {
			btn.disabled = false;
			if (r && r.error) { self.toast(r.error, true); return; }
			self.cur.enabled = String(r.enabled !== undefined ? r.enabled : (self.enSwitch.checked ? 1 : 0));
			self.cur.overlay = String(ov);
			self.cur.blur = String(parseInt(self.blRange.value, 10) || 0);
			self.cur.interval = String(self.ivSelect.value);
			self.syncWindowWallpaper(ov);
			mzLiveRefresh();
			self.toast(_('Appearance saved.'));
		}).catch(function(e) {
			btn.disabled = false;
			self.toast(_('Save failed') + ': ' + (e && e.message || e), true);
		});
	},

	syncWindowWallpaper: function(overlay) {
		if (!window.mintWallpaper) window.mintWallpaper = {};
		var mw = window.mintWallpaper;
		mw.enabled = this.enSwitch ? this.enSwitch.checked : (this.cur.enabled !== '0');
		mw.ui_random = (this.cur.pc_mode !== 'custom' || this.cur.mobile_mode !== 'custom') ? true : false;
		mw.overlay = overlay !== undefined ? String(overlay) : String(this.cur.overlay || '0.25');
		mw.blur = this.blRange ? String(parseInt(this.blRange.value, 10) || 0) : String(this.cur.blur || '0');
		var self = this;
		['pc', 'mobile'].forEach(function(t) {
			var g = { mode: 'random', url: '', proxy: '', sources: [] };
			if (self.cur[t + '_mode'] === 'custom') {
				var lib = self.cur[t + '_wallpaper'];
				if (lib) {
					var u = self.itemUrl(lib);
					if (u) g.url = u;
				} else if (self.cur[t + '_url']) {
					g.url = normSrcUrl(self.cur[t + '_url']);
				}
				g.mode = 'custom';
			} else {
				g.proxy = (self.data.proxy && self.data.proxy[t]) ? self.data.proxy[t] : '';
			}
			var srcStr = self.cur[t + '_sources'] || '';
			g.sources = srcStr.split(/\s+/).filter(function(s) { return !!s; });
			mw[t] = g;
		});
	},

	buildDeviceCard: function() {
		var self = this;
		this.devTabs = E('div', { 'class': 'mzwp-seg', role: 'tablist' }, [
			E('button', { type: 'button', 'data-k': 'pc' }, [_('Desktop (PC)')]),
			E('button', { type: 'button', 'data-k': 'mobile' }, [_('Mobile (phone)')])
		]);
		Array.prototype.forEach.call(this.devTabs.querySelectorAll('button'), function(b) {
			b.addEventListener('click', function() {
				self.kind = b.getAttribute('data-k');
				self.syncSeg(self.devTabs, 'k', self.kind);
				self.renderDevicePanel();
				self.updatePreviewStages();
			});
		});
		this.syncSeg(this.devTabs, 'k', this.kind);

		this.modeSeg = E('div', { 'class': 'mzwp-seg', role: 'tablist' });
		this.devBody = E('div', {});

		this.devCard = E('div', { 'class': 'mzwp-card' }, [
			E('div', { 'class': 'mzwp-head' }, [
				E('h3', { 'class': 'mzwp-h' }, [_('Source per device class')]),
				this.devTabs
			]),
			E('div', { 'class': 'mzwp-row' }, [this.modeSeg]),
			this.devBody
		]);
		return this.devCard;
	},

	syncSeg: function(seg, attr, val) {
		Array.prototype.forEach.call(seg.querySelectorAll('button'), function(b) {
			b.classList.toggle('on', b.getAttribute('data-' + attr) === val);
		});
	},

	renderDevicePanel: function() {
		var self = this;
		var mode = this.cur[this.kind + '_mode'] || 'random';
		this.modeSeg.innerHTML = '';
		[
			{ m: 'random', label: _('Random wallpaper') },
			{ m: 'custom', label: _('Custom image / URL') }
		].forEach(function(entry) {
			var b = E('button', { type: 'button', 'data-m': entry.m, 'class': (entry.m === mode ? 'on' : '') }, [entry.label]);
			b.addEventListener('click', function() {
				if (entry.m === mode) return;
				self.switchMode(entry.m);
			});
			self.modeSeg.appendChild(b);
		});

		this.devBody.innerHTML = '';
		if (mode === 'random') this.devBody.appendChild(this.buildRandomPanel());
		else this.devBody.appendChild(this.buildCustomPanel());
	},

	switchMode: function(mode) {
		var self = this, k = this.kind;
		if (mode === 'random') {
			callMintWpSet(k, 'random').then(function(r) {
				if (r && r.error) { self.toast(r.error, true); return; }
				self.cur[k + '_mode'] = 'random';
				self.cur[k + '_wallpaper'] = '';
				self.cur[k + '_url'] = '';
				self.renderDevicePanel();
				self.renderLibrary();
				self.updatePreviewStages();
				return self.reloadList(false);
			}).then(function() {
				self.syncWindowWallpaper();
				mzLiveRefresh();
				self.toast(_('Switched to random wallpaper.'));
			}).catch(function(e) { self.toast(String(e && e.message || e), true); });
		} else {
			self.cur[k + '_mode'] = 'custom';
			self.renderDevicePanel();
			self.toast(_('Enter an image URL or pick an item from the library below to apply.'));
		}
	},

	buildRandomPanel: function() {
		var self = this, k = this.kind;
		this.srcRows = E('div', { 'class': 'mzwp-src-list' });

		var srcStr = this.cur[k + '_sources'] || '';
		var urls = srcStr.split(/\s+/).filter(function(s) { return !!s; });
		if (!urls.length) urls = PRESETS.slice(0, 2).map(function(p) { return p.url; });
		urls.forEach(function(u) { self.srcRows.appendChild(self.buildSourceRow(u)); });

		this.addSrcInput = E('input', { type: 'text', placeholder: _('https://… image URL (added to the source list above)') });
		var addBtn = this.mkBtn(_('Add source'), '', function() {
			var u = normSrcUrl(self.addSrcInput.value);
			if (!/^https?:\/\//i.test(u)) { self.toast(_('Enter a valid http(s) URL first.'), true); return; }
			self.srcRows.appendChild(self.buildSourceRow(u));
			self.addSrcInput.value = '';
		});

		var presetSel = E('select', {}, PRESETS.map(function(p) { return E('option', { value: p.url }, [p.label]); }));
		var addPresetBtn = this.mkBtn(_('Add preset'), '', function() {
			self.srcRows.appendChild(self.buildSourceRow(normSrcUrl(presetSel.value)));
		});

		var saveBtn = this.mkBtn(_('Save sources'), 'mzwp-btn-pri', function() { self.saveSources(saveBtn); });
		var refreshBtn = this.mkBtn(_('Change image now'), '', function() { self.refreshNow(refreshBtn); });

		var proxyUrl = (this.data.proxy && this.data.proxy[k]) ? this.data.proxy[k] : '';
		var cacheImg = E('img', { 'class': 'mzwp-cache-img', alt: '' });
		if (proxyUrl) cacheImg.src = proxyUrl;
		this.cacheImgEl = cacheImg;

		return E('div', {}, [
			E('div', { 'class': 'mzwp-cache' }, [
				cacheImg,
				E('div', { style: 'flex:1 1 14rem;min-width:0' }, [
					E('p', { 'class': 'mzwp-h' }, [_('Router-side cache')]),
					E('p', { 'class': 'mzwp-sub' }, [proxyUrl ? _('Cached locally and shared by devices of this class.') : _('Cache is not generated yet. Click "Change image now" to fetch one immediately.')])
				]),
				refreshBtn
			]),
			E('p', { 'class': 'mzwp-sub', style: 'margin-bottom:.625rem' }, [_('Random sources (tried in turn until one returns a valid image)')]),
			this.srcRows,
			E('div', { 'class': 'mzwp-row' }, [
				E('div', { style: 'flex:1 1 18rem;min-width:0' }, [this.addSrcInput]),
				addBtn
			]),
			E('div', { 'class': 'mzwp-row' }, [
				presetSel,
				addPresetBtn,
				saveBtn
			]),
			E('p', { 'class': 'mzwp-note' }, [_('Note: api.seaya.link bare /wap or /web links are automatically converted to the direct ?type=file image endpoint.')])
		]);
	},

	buildSourceRow: function(url) {
		var self = this;
		var inp = E('input', { type: 'text', 'class': 'mzwp-src-url', value: normSrcUrl(url) });
		var res = E('div', { 'class': 'mzwp-src-res', hidden: true });
		var testBtn = this.mkBtn(_('Test'), '', function() {
			var u = normSrcUrl(inp.value);
			inp.value = u;
			res.hidden = false;
			res.className = 'mzwp-src-res';
			res.textContent = _('Testing on router…');
			testBtn.disabled = true;
			callMintWpTest({ url: u }).then(function(r) {
				testBtn.disabled = false;
				if (r && r.ok) {
					res.className = 'mzwp-src-res ok';
					res.textContent = '✓ ' + (r.type || '') + ' · ' + fmtSize(r.size) + ' · ' + (r.code || '');
				} else {
					res.className = 'mzwp-src-res err';
					res.textContent = '✗ ' + ((r && r.error) || _('Test failed'));
				}
			}).catch(function(e) {
				testBtn.disabled = false;
				res.className = 'mzwp-src-res err';
				res.textContent = '✗ ' + (e && e.message || e);
			});
		});
		var delBtn = this.mkBtn(_('Remove'), 'mzwp-btn-danger', function() {
			row.parentNode.removeChild(row);
		});
		var row = E('div', { 'class': 'mzwp-src-item' }, [inp, testBtn, delBtn, res]);
		return row;
	},

	collectSources: function() {
		var out = [];
		Array.prototype.forEach.call(this.srcRows.querySelectorAll('.mzwp-src-url'), function(inp) {
			var u = normSrcUrl(inp.value);
			if (/^https?:\/\//i.test(u) && out.indexOf(u) < 0) out.push(u);
		});
		return out;
	},

	saveSources: function(btn) {
		var self = this, k = this.kind;
		var list = self.collectSources();
		if (!list.length) { self.toast(_('Keep at least one source URL.'), true); return; }
		btn.disabled = true;
		callMintWpSettings({
			enabled: self.enSwitch.checked ? 1 : 0,
			overlay: String(self.curOverlay().toFixed(2)),
			blur: String(parseInt(self.blRange.value, 10) || 0),
			interval: self.ivSelect.value,
			target: k,
			mode: 'random',
			custom_url: '',
			sources: list
		}).then(function(r) {
			btn.disabled = false;
			if (r && r.error) { self.toast(r.error, true); return; }
			self.cur[k + '_sources'] = list.join(' ');
			self.cur[k + '_mode'] = 'random';
			self.cur[k + '_wallpaper'] = '';
			self.cur[k + '_url'] = '';
			self.renderDevicePanel();
			self.renderLibrary();
			return self.reloadList(true).then(function() {
				self.syncWindowWallpaper();
				mzLiveRefresh();
				self.toast(_('Sources saved and switched to random mode.'));
			});
		}).catch(function(e) {
			btn.disabled = false;
			self.toast(_('Save failed') + ': ' + (e && e.message || e), true);
		});
	},

	refreshNow: function(btn) {
		var self = this, k = this.kind;
		btn.disabled = true;
		btn.textContent = _('Fetching…');
		callMintWpRefresh(k).then(function(r) {
			btn.disabled = false;
			btn.textContent = _('Change image now');
			if (!r || !r.ok || !r.url) { self.toast(_('No source returned a valid image. Try "Test" on each source to find a broken one.'), true); return; }
			self.data.proxy[k] = r.url;
			if (self.cacheImgEl) self.cacheImgEl.src = r.url;
			self.updatePreviewStages();
			self.syncWindowWallpaper();
			if (self.cur[k + '_mode'] !== 'custom' && !self.cur[k + '_wallpaper']) mzLiveRefresh();
			self.toast(_('Wallpaper cache updated.'));
		}).catch(function(e) {
			btn.disabled = false;
			btn.textContent = _('Change image now');
			self.toast(_('Refresh failed') + ': ' + (e && e.message || e), true);
		});
	},

	buildCustomPanel: function() {
		var self = this, k = this.kind;
		this.customUrlInput = E('input', { type: 'text', value: this.cur[k + '_url'] || '', placeholder: 'https://example.com/wallpaper.jpg' });
		this.customTestRes = E('div', { 'class': 'mzwp-src-res', hidden: true });

		var testBtn = this.mkBtn(_('Test'), '', function() {
			var u = normSrcUrl(self.customUrlInput.value);
			if (!/^https?:\/\//i.test(u)) { self.toast(_('Enter a valid http(s) image URL first.'), true); return; }
			self.customTestRes.hidden = false;
			self.customTestRes.className = 'mzwp-src-res';
			self.customTestRes.textContent = _('Testing on router…');
			testBtn.disabled = true;
			callMintWpTest({ url: u }).then(function(r) {
				testBtn.disabled = false;
				if (r && r.ok) {
					self.customTestRes.className = 'mzwp-src-res ok';
					self.customTestRes.textContent = '✓ ' + (r.type || '') + ' · ' + fmtSize(r.size);
				} else {
					self.customTestRes.className = 'mzwp-src-res err';
					self.customTestRes.textContent = '✗ ' + ((r && r.error) || _('Not an image URL'));
				}
			}).catch(function(e) { testBtn.disabled = false; self.customTestRes.className = 'mzwp-src-res err'; self.customTestRes.textContent = String(e && e.message || e); });
		});

		var applyUrlBtn = this.mkBtn(_('Apply URL'), 'mzwp-btn-pri', function() {
			var u = normSrcUrl(self.customUrlInput.value.trim());
			if (!/^https?:\/\//i.test(u)) { self.toast(_('Enter a valid http(s) image URL first.'), true); return; }
			applyUrlBtn.disabled = true;
			callMintWpSettings({
				enabled: self.enSwitch.checked ? 1 : 0,
				overlay: String(self.curOverlay().toFixed(2)),
				blur: String(parseInt(self.blRange.value, 10) || 0),
				interval: self.ivSelect.value,
				target: k, mode: 'custom', custom_url: u, sources: []
			}).then(function(r) {
				applyUrlBtn.disabled = false;
				if (r && r.error) { self.toast(r.error, true); return; }
				self.cur[k + '_mode'] = 'custom';
				self.cur[k + '_url'] = u;
				self.cur[k + '_wallpaper'] = '';
				self.renderLibrary();
				self.updatePreviewStages();
				self.syncWindowWallpaper();
				mzLiveRefresh();
				self.toast(_('Custom URL applied.'));
			}).catch(function(e) { applyUrlBtn.disabled = false; self.toast(String(e && e.message || e), true); });
		});

		var importBtn = this.mkBtn(_('Download to library & apply'), '', function() {
			var u = normSrcUrl(self.customUrlInput.value.trim());
			if (!/^https?:\/\//i.test(u)) { self.toast(_('Enter a valid http(s) image URL first.'), true); return; }
			importBtn.disabled = true;
			importBtn.textContent = _('Downloading…');
			callMintWpImport({ url: u, target: k }).then(function(r) {
				importBtn.disabled = false;
				importBtn.textContent = _('Download to library & apply');
				if (!r || !r.ok || !r.item) { self.toast((r && r.error) || _('Download failed'), true); return; }
				self.data.wallpapers.unshift(r.item);
				self.cur[k + '_mode'] = 'custom';
				self.cur[k + '_wallpaper'] = r.item.name;
				self.cur[k + '_url'] = '';
				self.renderLibrary();
				self.renderDevicePanel();
				self.updatePreviewStages();
				self.syncWindowWallpaper();
				mzLiveRefresh();
				self.toast(_('Saved into library and applied locally.'));
			}).catch(function(e) {
				importBtn.disabled = false;
				importBtn.textContent = _('Download to library & apply');
				self.toast(String(e && e.message || e), true);
			});
		});

		return E('div', {}, [
			E('p', { 'class': 'mzwp-sub', style: 'margin-bottom:.5rem' }, [k === 'pc' ? _('Desktop custom image URL') : _('Mobile custom image URL')]),
			E('div', { 'class': 'mzwp-row' }, [this.customUrlInput]),
			E('div', { 'class': 'mzwp-row' }, [testBtn, applyUrlBtn, importBtn]),
			this.customTestRes,
			E('p', { 'class': 'mzwp-note' }, [_('Tip: "Download to library & apply" stores the image on the router itself, avoiding hotlink blocks and remote slowdowns. Alternatively pick any library item below.')])
		]);
	},

	buildLibraryCard: function() {
		this.fileInput = E('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: 'multiple', style: 'display:none' });
		var self = this;
		this.fileInput.addEventListener('change', function() { self.handleFiles(self.fileInput.files); });

		var upBtn = this.mkBtn(_('Upload images'), 'mzwp-btn-pri', function() { self.fileInput.click(); });
		this.libCount = E('span', { 'class': 'mzwp-sub' }, ['']);
		this.libGrid = E('div', { 'class': 'mzwp-grid' });

		return E('div', { 'class': 'mzwp-card' }, [
			E('div', { 'class': 'mzwp-head' }, [
				E('h3', { 'class': 'mzwp-h' }, [_('Wallpaper library')]),
				E('div', { style: 'display:flex;align-items:center;gap:.75rem;flex-wrap:wrap' }, [this.fileInput, this.libCount, upBtn])
			]),
			E('p', { 'class': 'mzwp-sub' }, [_('Uploads survive theme upgrades. Click PC, Mobile or Both to apply instantly.')]),
			this.libGrid
		]);
	},

	renderLibrary: function() {
		var self = this;
		if (!this.libGrid) return;
		this.libGrid.innerHTML = '';
		var ws = this.data.wallpapers || [];
		if (this.libCount) this.libCount.textContent = String(ws.length);
		if (!ws.length) {
			this.libGrid.appendChild(E('div', { 'class': 'mzwp-empty' }, [_('Library is empty. Upload images above or download a URL into the library.')]));
			return;
		}
		ws.forEach(function(w) {
			var badges = [];
			if (self.cur.pc_wallpaper === w.name) badges.push('PC');
			if (self.cur.mobile_wallpaper === w.name) badges.push(_('Phone'));
			var img = E('img', { 'class': 'mzwp-thumb', loading: 'lazy', alt: w.name });
			img.src = w.url;
			var card = E('div', { 'class': 'mzwp-item' + (badges.length ? ' sel' : '') }, [
				img,
				E('div', { 'class': 'mzwp-item-body' }, [
					E('div', { 'class': 'mzwp-item-name', title: w.name }, [w.name]),
					E('div', { 'class': 'mzwp-item-meta' }, [
						E('span', {}, [fmtSize(w.size)]),
						E('span', {}, [badges.join(' + ')])
					]),
					E('div', { 'class': 'mzwp-item-acts' }, [
						self.mkBtn('PC', '', function() { self.applyLib('pc', w.name); }),
						self.mkBtn(_('Phone'), '', function() { self.applyLib('mobile', w.name); }),
						self.mkBtn(_('Both'), '', function() { self.applyLib('both', w.name); }),
						self.mkBtn(_('Delete'), 'mzwp-btn-danger', function() { self.deleteLib(w.name); })
					])
				])
			]);
			self.libGrid.appendChild(card);
		});
	},

	applyLib: function(target, name) {
		var self = this;
		callMintWpSet(target, name).then(function(r) {
			if (r && r.error) { self.toast(r.error, true); return; }
			var targets = target === 'both' ? ['pc', 'mobile'] : [target];
			targets.forEach(function(t) {
				self.cur[t + '_mode'] = 'custom';
				self.cur[t + '_wallpaper'] = name;
				self.cur[t + '_url'] = '';
			});
			self.renderLibrary();
			self.renderDevicePanel();
			self.updatePreviewStages();
			self.syncWindowWallpaper();
			mzLiveRefresh();
			self.toast(_('Wallpaper applied.'));
		}).catch(function(e) { self.toast(String(e && e.message || e), true); });
	},

	deleteLib: function(name) {
		var self = this;
		if (!window.confirm(_('Delete this wallpaper from the library?') + ' (' + name + ')')) return;
		callMintWpDelete(name).then(function(r) {
			if (r && r.error) { self.toast(r.error, true); return; }
			['pc', 'mobile'].forEach(function(t) {
				if (self.cur[t + '_wallpaper'] === name) {
					self.cur[t + '_wallpaper'] = '';
					self.cur[t + '_mode'] = 'random';
				}
			});
			return self.reloadList(true).then(function() {
				self.syncWindowWallpaper();
				mzLiveRefresh();
				self.toast(_('Deleted.'));
			});
		}).catch(function(e) { self.toast(String(e && e.message || e), true); });
	},

	handleFiles: function(files) {
		var self = this;
		if (!files || !files.length) { this.fileInput.value = ''; return; }
		var list = Array.prototype.slice.call(files);
		var chain = Promise.resolve();
		list.forEach(function(f) {
			chain = chain.then(function() { return self.uploadOne(f); });
		});
		chain.then(function() { self.fileInput.value = ''; }).catch(function() { self.fileInput.value = ''; });
	},

	uploadOne: function(file) {
		var self = this;
		if (!OK_EXT.test(file.name)) { self.toast(file.name + ': ' + _('Only JPG, PNG, WEBP or GIF images are supported.'), true); return Promise.resolve(); }
		if (file.size > MAX_UPLOAD) { self.toast(file.name + ': ' + _('File exceeds 8 MB.'), true); return Promise.resolve(); }

		var safeName = safeUploadName(file.name, extOf(file.name));
		var form = new FormData();
		form.append('sessionid', rpc.getSessionID());
		/* cgi-upload ACL allows writing under /tmp; full target path in filename */
		form.append('filename', '/tmp/' + safeName);
		form.append('filedata', file);

		self.toast(_('Uploading') + ' ' + safeName + '…');
		return request.post(L.env.cgi_base + '/cgi-upload', form, { timeout: 0 }).then(function(res) {
			var reply = res;
			if (res && typeof res.json === 'function') reply = res.json();
			else if (typeof res === 'string') { try { reply = JSON.parse(res); } catch (e) { reply = {}; } }
			if (reply && reply.failure) throw new Error(Array.isArray(reply.failure) ? (reply.failure[1] || reply.failure[0]) : String(reply.failure));
			if (reply && typeof reply.result === 'number' && reply.result !== 0) throw new Error(_('Upload failed') + ' (' + reply.result + ')');
			return callMintWpImportTmp(safeName, self.kind);
		}).then(function(r) {
			if (!r || r.error || !r.item) throw new Error((r && r.error) || _('Upload failed'));
			if (!self.data.wallpapers) self.data.wallpapers = [];
			self.data.wallpapers = self.data.wallpapers.filter(function(w) { return w.name !== r.item.name; });
			self.data.wallpapers.unshift(r.item);
			self.cur[self.kind + '_mode'] = 'custom';
			self.cur[self.kind + '_wallpaper'] = r.item.name || safeName;
			self.cur[self.kind + '_url'] = '';
			self.renderLibrary();
			self.updatePreviewStages();
			self.syncWindowWallpaper();
			mzLiveRefresh();
			self.toast(_('Uploaded and applied.'));
		}).catch(function(e) {
			self.toast(_('Upload failed') + ': ' + (e && e.message || e), true);
		});
	},

	reloadList: function(rerender) {
		var self = this;
		return callMintWpList().then(function(data) {
			if (!data) return;
			self.data = data;
			self.cur = data.current || {};
			if (rerender) { self.renderLibrary(); self.updatePreviewStages(); }
		});
	}
});
