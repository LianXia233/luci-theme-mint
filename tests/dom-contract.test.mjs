/* Static DOM / asset contracts for luci-theme-mint.
 * Runs with plain Node (node --test), no browser or package install needed.
 * These assertions guard the performance and compatibility fixes against
 * regressions that unit tests of single helpers cannot catch.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(ROOT, rel));

const header = read('theme/ucode/template/themes/mint/header.ut');
const footer = read('theme/ucode/template/themes/mint/footer.ut');
const sysauth = read('theme/ucode/template/themes/mint/sysauth.ut');

test('header: single CSS bundle per page class with 13-link dev fallback', () => {
  assert.match(header, /css\/mint-admin\.min\.css/);
  assert.match(header, /css\/mint-login\.min\.css/);
  const fallback = [
    'compat', 'tokens', 'base', 'layout', 'navigation', 'container',
    'components', 'wallpaper', 'background', 'dark', 'animations',
    'responsive', 'login'
  ];
  const start = header.indexOf('Development fallback');
  assert.ok(start > 0, 'fallback marker present');
  const end = header.indexOf('{% endif %}', start);
  const block = header.slice(start, end);
  let pos = -1;
  for (const layer of fallback) {
    const next = block.indexOf(`css/${layer}.css`);
    assert.ok(next > pos, `fallback order must keep ${layer}.css after previous layer`);
    pos = next;
  }
  assert.equal((block.match(/<link rel="stylesheet"/g) || []).length, 13);
});

test('header: no fake-vector favicon, dynamic theme-color, corrected preconnect', () => {
  assert.doesNotMatch(header, /favicon\.svg/);
  assert.match(header, /favicon-48\.png/);
  assert.match(header, /MutationObserver\(sync\).*attributeFilter: \['data-theme'\]/s);
  assert.match(header, /wp\.pc_sources/);
  assert.match(header, /wp\.mobile_sources/);
  assert.match(header, /mint-dash\.css/);
  assert.match(header, /mint-vt-nav\.css/);
  assert.match(header, /mint-widgets\.css/);
  // Validate non-login inline <script> blocks (strip ucode {% %} directives and {{ }} expressions)
  for (const m of header.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const body = m[1].replace(/\{%[\s\S]*?%\}/g, '').replace(/\{\{[\s\S]*?\}\}/g, '"1"');
    new Function(body);
  }
  assert.doesNotMatch(header, /overview-dashboard\.css/);
  assert.doesNotMatch(header, /vantage\.css|menu-vantage\.js|palette\.js/);
  const headEnd = header.indexOf('</head>');
  assert.ok(header.indexOf('mint-dash.css') < headEnd, 'dashboard skin CSS stays in <head>');
});

test('header/footer/sysauth: themed require helper avoids global resource_version mutation', () => {
  assert.match(header, /window\.mzRequireThemed = function/);
  assert.match(header, /mz-asset-rev/);
  assert.match(footer, /window\.mzRequireThemed\('menu-mint', \['baseclass', 'ui'\]\)/);
  assert.match(sysauth, /window\.mzRequireThemed\('view\.mint\.sysauth', \['view', 'ui'\]\)/);
  assert.doesNotMatch(footer, /L\.env\.resource_version\s*=/);
  assert.doesNotMatch(sysauth, /L\.env\.resource_version\s*=/);
});

test('footer: no duplicate dashboard CSS, dedupe script or watchdog pollution', () => {
  assert.doesNotMatch(footer, /overview-dashboard\.css/);
  assert.doesNotMatch(footer, /mintDedupOverview/);
  assert.doesNotMatch(footer, /mint-ovd-hidden/);
  assert.doesNotMatch(footer, /overview-dashboard\.js/);
  assert.doesNotMatch(footer, /menu-vantage\.js/);
});

test('dashboard: Mint shell + refactored Vantage dashboard skin, no Vantage shell', () => {
  assert.ok(exists('theme/htdocs/luci-static/mint/mint-dash.css'));
  const css = read('theme/htdocs/luci-static/mint/mint-dash.css');
  assert.match(css, /--v-accent:\s*var\(--mz-color-primary\)/);
  assert.match(css, /--v-surface:\s*var\(--mz-color-surface\)/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /@media \(max-width: 720px\)/);
  // Brand link falls back to an always-available route and is upgraded to the
  // Mint dashboard only when its menu entry is installed.
  assert.match(header, /dispatcher\.build_url\('admin\/status\/overview'\)/);
  assert.match(header, /data-mz-brand="1"/);
  // Wallpaper shortcut (and palette entry, keyed on #vt-look) renders only
  // when the optional luci-app-mint-wallpaper menu file is installed.
  assert.match(header, /stat\('\/usr\/share\/luci\/menu\.d\/luci-app-mint-wallpaper\.json'\)/);
  assert.match(header, /\{% if \(hasWallpaperApp\): %\}\s*<a class="vt-icon-btn" id="vt-look"/);
  const menuJs = read('theme/htdocs/luci-static/resources/menu-mint.js');
  assert.match(menuJs, /syncBrandLink\(\)/);
  assert.match(menuJs, /a\.vt-rail-link\[href\$="\/admin\/dashboard"\]/);
  assert.ok(!exists('theme/htdocs/luci-static/mint/vantage.css'));
  assert.ok(!exists('theme/htdocs/luci-static/mint/palette.js'));
  assert.ok(!exists('theme/htdocs/luci-static/resources/menu-vantage.js'));
  assert.ok(!exists('theme/htdocs/luci-static/resources/mint/host.js'));
  assert.ok(exists('dashboard/htdocs/luci-static/resources/view/mint/overview.js'));
  assert.ok(exists('dashboard/htdocs/luci-static/resources/view/mint/firewall.js'));
  assert.ok(exists('dashboard/htdocs/luci-static/resources/mint/app.css'));
  const ov = read('dashboard/htdocs/luci-static/resources/view/mint/overview.js');
  assert.match(ov, /theme === 'mint'/);
  assert.match(ov, /L\.resource\('mint\/app\.css'\)/);
  assert.match(ov, /meta\[name="mz-asset-rev"\]/);
  assert.match(ov, /'require mint\.model as model'/);
  const fw = read('dashboard/htdocs/luci-static/resources/view/mint/firewall.js');
  assert.match(fw, /meta\[name="mz-asset-rev"\]/);
  const wpUc = read('theme/ucode/mint/wallpaper.uc');
  assert.match(wpUc, /'\/luci-static\/resources\/mint'/);
  assert.match(wpUc, /'\/luci-static\/resources\/view\/mint'/);
  // Mobile tables stack into labelled cards; third-party wide tab strips are
  // clamped/wrapped so no page scrolls sideways on a phone.
  const shell = read('theme/htdocs/luci-static/mint/mint-shell.css');
  assert.match(shell, /6b\. Mobile stacked records/);
  assert.match(shell, /td\[data-title\]:not\(\[data-title=""\]\)/);
  assert.match(shell, /html body \.mz-view \.et-tabs\s*\{[^}]*flex-wrap: wrap !important/s);
  assert.match(menuJs, /labelTableCells\(t\)/);
  assert.match(menuJs, /fitVtTabs\(\)/);
  // Dropdown multi-select checkbox must not inherit the 32px text-input box.
  const widgets = read('theme/htdocs/luci-static/mint/mint-widgets.css');
  assert.match(widgets, /\.cbi-dropdown > ul > li input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="hidden"\]\)/);
  assert.match(widgets, /\.cbi-dropdown > ul > li input\[type="checkbox"\]\s*\{[^}]*max-height: 18px !important/s);
  assert.ok(!/vantage/i.test(ov));
  assert.ok(exists('dashboard/po/zh_Hans/mintdashboard.po'));
  const dashMenu = JSON.parse(read('dashboard/root/usr/share/luci/menu.d/luci-app-mint-dashboard.json'));
  assert.equal(dashMenu['admin/dashboard'].action.path, 'mint/overview');
  assert.deepEqual(dashMenu['admin/dashboard'].depends.acl, ['luci-app-mint-dashboard']);
});

test('mz-ui: uses LuCI i18n and safe, scoped enhancement', () => {
  const js = read('theme/htdocs/luci-static/mint/mz-ui.js');
  assert.doesNotMatch(js, /window\.TR/);
  assert.doesNotMatch(js, /mzSfh/);
  assert.doesNotMatch(js, /submitAction\(\)/);
  assert.match(js, /allowduplicates/);
  assert.match(js, /cbi-dynlist-change/);
  assert.match(js, /addedNodes/);
});

test('menu-mint: no legacy CBI form hijack; deep menus and shared chrome sync', () => {
  const js = read('theme/htdocs/luci-static/resources/menu-mint.js');
  assert.doesNotMatch(js, /ensureCbiForm|snapshotCbiValues|collectCbiValues|mintSave/);
  assert.match(js, /renderRail\(/);
  assert.match(js, /pageList\(/);
  assert.match(js, /openFlyout\(/);
  assert.match(js, /scheduleChromeSync/);
  assert.match(js, /wrapStatusTables/);
  assert.doesNotMatch(js, /function initPageTopbar/);
  assert.doesNotMatch(js, /function initMobileBar/);
});

test('mz-nftables and background/dark layers: scoped observers, single active character', () => {
  const nft = read('theme/htdocs/luci-static/mint/mz-nftables.js');
  assert.doesNotMatch(nft, /var __\s*=/);
  assert.match(nft, /addedNodes/);
  assert.match(nft, /requestAnimationFrame/);
  const bg = read('theme/htdocs/luci-static/mint/css/background.css');
  assert.match(bg, /\.mint-bg-character-light[\s\S]*background-image:\s*none/);
  assert.match(bg, /html:not\(\[data-theme="dark"\]\) \.mint-bg-character-light/);
  assert.match(bg, /html\[data-theme="dark"\] \.mint-bg-character-dark/);
  const compat = read('theme/htdocs/luci-static/mint/css/compat.css');
  assert.match(compat, /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
});

test('wallpaper app: settings centre on Mint native tokens & live refresh', () => {
  const js = read('wallpaper/htdocs/luci-static/resources/view/mint/wallpaper.js');
  assert.doesNotMatch(js, /callMintSave/);
  assert.match(js, /wp_test/);
  assert.match(js, /wp_import_url/);
  assert.match(js, /wp_settings/);
  assert.match(js, /mzLiveRefresh/);
  assert.match(js, /window\.mzWallpaperRefresh/);
  assert.doesNotMatch(js, /mzWallpaperBg/);
  assert.match(js, /--s1: var\(--mz-color-surface\)/);
  const rpcd = read('wallpaper/root/usr/libexec/rpcd/mint');
  assert.doesNotMatch(rpcd, /mint_save|mint_dashboard|mint_public_ip/);
  for (const m of ['mint_wp_list()', 'mint_wp_test()', 'mint_wp_import_url()', 'mint_wp_settings()']) {
    assert.ok(rpcd.includes(m), `missing ${m} in rpcd script`);
  }
  const acl = JSON.parse(read('wallpaper/root/usr/share/rpcd/acl.d/luci-app-mint-wallpaper.json'));
  const mintAcl = acl['luci-app-mint-wallpaper'];
  assert.ok(mintAcl.read.ubus.mint.includes('wp_list'));
  assert.ok(!mintAcl.read.ubus.mint.includes('dashboard'));
  assert.ok(mintAcl.write.ubus.mint.includes('wp_test') || mintAcl.read.ubus.mint.includes('wp_test'));
  const fetchSh = read('wallpaper/root/usr/bin/mz-wallpaper-fetch.sh');
  assert.match(fetchSh, /--cron-sync/);
});

test('theme rpcd backend and ACL: read-only dashboard fast/slow methods', () => {
  assert.ok(exists('theme/root/usr/libexec/rpcd/mintdash'));
  const rpcd = read('theme/root/usr/libexec/rpcd/mintdash');
  assert.match(rpcd, /dashboard_fast\)/);
  assert.match(rpcd, /dashboard_slow\)/);
  assert.match(rpcd, /jsonfilter/);
  const mode = fs.statSync(path.join(ROOT, 'theme/root/usr/libexec/rpcd/mintdash')).mode;
  assert.ok((mode & 0o111) !== 0, 'mintdash must be executable');
  const acl = JSON.parse(read('theme/root/usr/share/rpcd/acl.d/luci-theme-mint.json'));
  const groups = Object.values(acl);
  assert.ok(groups.some(g => g?.read?.ubus?.mintdash?.includes('dashboard_fast')));
  assert.ok(groups.some(g => g?.read?.ubus?.mintdash?.includes('dashboard_slow')));
  assert.ok(groups.every(g => !g?.write?.ubus?.mintdash), 'dashboard RPC stays read-only');
});

test('translation catalog covers newly referenced strings without Vantage leftovers', () => {
  const po = read('theme/po/zh_Hans/luci-theme-mint.po');
  assert.doesNotMatch(po, /msgid "Everything is fine/);
  const wpPo = read('wallpaper/po/zh_Hans/luci-app-mint-wallpaper.po');
  for (const id of ['Overlay strength', 'Save appearance', 'Upload failed']) {
    assert.ok(wpPo.includes(`msgid "${id}"`), `missing wallpaper msgid: ${id}`);
  }
});

test('build script and package checks agree on bundled payload', () => {
  const build = read('scripts/build-direct.sh');
  const assets = read('scripts/optimize-assets.sh');
  assert.match(assets, /ESBUILD_VERSION="0\.25\.0"/);
  assert.match(assets, /mint-admin\.min\.css/);
  assert.match(assets, /mint-login\.min\.css/);
  assert.match(build, /optimize-assets\.sh/);
  assert.match(read('scripts/build-package.sh'), /optimize-assets\.sh/);
  assert.ok(!/rm -f \/usr\/share\/rpcd\/acl\.d\/luci-theme-mint\.json/.test(build),
    'postinst/postrm must not delete the theme-owned rpcd ACL');
  assert.match(read('scripts/verify-package.sh'), /css\/mint-admin\.min\.css/);
  assert.match(read('scripts/install-test.sh'), /css\/mint-admin\.min\.css/);
  for (let [p, look] of [
    ['scripts/verify-package.sh', 'usr/libexec/rpcd/mintdash'],
    ['scripts/install-test.sh', 'usr/libexec/rpcd/mintdash']
  ]) assert.ok(read(p).includes(look));
  // install-test must know the dashboard packages (and its ucode port helper
  // is not parsed by `sh -n`); the IPK backend must depend on the ucode
  // modules imported by luci.mintdash, same as the APK backend.
  const itest = read('scripts/install-test.sh');
  assert.match(itest, /luci-app-mint-dashboard-\*\) DASHBOARD=1/);
  assert.match(itest, /luci-i18n-mint-dashboard-\*\) I18N_DASH=1/);
  assert.match(itest, /usr\/libexec\/rpcd\/luci\.mintdash\.ports/);
  assert.match(itest, /DASHBOARD_REQUIRED/);
  assert.match(build, /build_ipk luci-app-mint-dashboard[^\n]*ucode-mod-rtnl/);
  assert.match(build, /build_ipk luci-app-mint-dashboard[^\n]*ucode-mod-nl80211/);
});

test('built payload (when present): bundles exist, legacy assets excluded, JS syntax valid', () => {
  const payload = path.join(ROOT, 'build/direct/payload/www/luci-static/mint');
  if (!fs.existsSync(path.join(payload, 'css/mint-admin.min.css'))) return;
  const admin = read('build/direct/payload/www/luci-static/mint/css/mint-admin.min.css');
  const login = read('build/direct/payload/www/luci-static/mint/css/mint-login.min.css');
  assert.ok(admin.length > 1000 && login.length > 1000);
  assert.match(admin, /\.mz-sidebar/);
  assert.match(login, /\.mz-login/);
  assert.ok(login.length < admin.length, 'login bundle should stay smaller than admin bundle');
  for (const stale of ['cascade.css', 'css/compat.css', 'css/login.css', 'favicon/favicon.svg']) {
    assert.ok(!fs.existsSync(path.join(payload, stale)), `stale ${stale} must not ship`);
  }
  assert.match(read('build/direct/payload/www/luci-static/resources/menu-mint.js'), /"require baseclass"/);
  assert.match(read('build/direct/payload/www/luci-static/resources/view/mint/sysauth.js'), /"require view"/);
});

test('menu-mint.js has valid module body syntax', () => {
  new Function(read('theme/htdocs/luci-static/resources/menu-mint.js'));
});
