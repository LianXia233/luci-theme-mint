# mint

A modern, lightweight, responsive LuCI theme for current OpenWrt/LuCI master
(ucode-based, ucode template engine).

Design direction: modern status overview, card UI, high information density
with generous whitespace, Apple/Linear-like restraint. Not a CSS reskin of
another theme; templates and menu rendering are implemented against the
current LuCI master theme interface.

## Features

- Modern design system built on CSS variables (design tokens): color, spacing,
  radius, shadow, typography
- Light / Dark / System color schemes (System is the default, honors
  `prefers-color-scheme`; per-browser override via sidebar toggle)
- Fullscreen random-wallpaper login page with gradient fallback; custom
  wallpapers supported (upload an image or paste a direct image link)
- Sidebar navigation rendered from the live LuCI menu tree (no hardcoded menus)
- Mobile drawer navigation with overlay
- Responsive from 480px to 1280px+; tables reflow to cards on mobile
- Status overview enhancement (loaded on Status > Overview only): port status,
  system information, DHCP/Wireless/UPnP sections rendered as cards;
  unsupported values show N/A, never fake numbers
- Accessible: skip link, focus-visible outlines, aria labels, keyboard
  operable login
- No CDN, no web fonts, no icon fonts, no frontend frameworks, no jQuery
- i18n ready (English + Simplified Chinese, po compiled to lmo at build time)

## Installation

### From source (in OpenWrt buildroot)

Clone this repository into your buildroot `package/` directory (or add it as a
feed), then:

```sh
./scripts/feeds update -a
./scripts/feeds install luci-theme-mint
make menuconfig   # LuCI -> 4. Themes -> luci-theme-mint
make package/luci-theme-mint/compile V=s
```

Install the resulting `luci-theme-mint_*.apk`/`.ipk` on the device, or use
`opkg install` / `apk add` with the built artifact.

### Selecting the theme

After installation the theme is registered automatically via uci-defaults:

```sh
uci set luci.main.mediaurlbase=/luci-static/mint
uci commit luci
/etc/init.d/rpcd reload
```

## Random Wallpaper

The login page can display a random wallpaper picked per device type.

### How it works

```
Third-party random image APIs (fetched directly by the browser,
never proxied through the router; multi-source, shuffled and retried)
  desktop: api.paugram.com/wallpaper/, t.alcy.cc/bd
  mobile (UA detected): api.seaya.link/wap, t.alcy.cc/mp
        |   (source lists are editable in the settings page, one URL
        |    per entry; empty list -> built-in defaults)
  custom image wins when set (uploaded custom-pc.jpg /
  custom-mobile.jpg, or an http(s) direct link)
        |
  login/admin page JS (shuffles the sources and tries each in turn,
  preloads via new Image(), fade-in, referrer suppressed)
        v
built-in CSS gradient fallback (always available)
```

- A fresh random image is picked on every login page visit and every admin
  page refresh (timestamp-busted URLs, no server-side cache - so there is no
  "refresh cache" button). In random mode all configured sources are
  shuffled and tried in turn; a failed source falls back to the next one.
- The image source label is shown in the bottom-right corner of the login
  page (local custom / the hostname of the source that actually loaded) and
  is never removed.

### Offline behavior

If the APIs are unreachable (no internet, DNS failure, timeout), the login
page still renders instantly:

1. custom image (when uploaded or configured) -> 2. built-in CSS gradient
fallback.

Wallpaper loading is never allowed to block or break the login page.

## Theme Settings

A settings page is provided under `System` > `Mint Wallpaper` >
`Wallpaper Settings`
(`/cgi-bin/luci/admin/system/mintwallpaper/settings`), backed by
`/etc/config/mint`:

| Option | Type | Default | Meaning |
|---|---|---|---|
| enabled | boolean | 1 | wallpaper feature on/off |
| ui_random | boolean | 1 | random wallpaper on admin pages too |
| pc_mode | enum | random | desktop source (random / custom) |
| pc_url | direct link | empty | desktop custom image http(s) link |
| pc_sources | list | paugram + t.alcy.cc/bd | desktop random sources (one URL per entry, shuffled, retried on failure) |
| mobile_mode | enum | random | mobile source (random / custom) |
| mobile_url | direct link | empty | mobile custom image http(s) link |
| mobile_sources | list | seaya + t.alcy.cc/mp | mobile random sources (one URL per entry, shuffled, retried on failure) |
| overlay | float | 0.32 | scrim strength over the wallpaper (0.0 - 1.0) |
| blur | px | 0 | background blur (0 disables, max 40) |

Uploaded images are written to `/www/luci-static/mint/custom-pc.jpg` and
`custom-mobile.jpg` (max 3 MB each) and are removed when the theme is
uninstalled.

## Development

Directory layout (follows current LuCI master conventions):

```
luci-theme-mint/
├── Makefile                  # luci.mk based package
├── htdocs/luci-static/mint/
│   ├── cascade.css           # dev/fixture fallback aggregate (@import layers);
│   │                         # packaged payload ships mint-admin.min.css +
│   │                         # mint-login.min.css built by build-direct.sh
│   ├── overview-dashboard.js # status overview dashboard
│   ├── overview-banner.png   # topbar brand image
│   ├── login-logo.png        # login page logo
│   └── favicon/              # favicon-48.png / favicon-180.png
├── htdocs/luci-static/resources/
│   ├── menu-mint.js      # sidebar/menu renderer (LuCI JS API)
│   └── view/mint/
│       ├── sysauth.js        # login page frontend
│       └── wallpaper.js      # wallpaper settings form
├── ucode/template/themes/mint/
│   ├── header.ut             # shell, sidebar, topbar
│   ├── footer.ut             # footer, L.require('menu-mint')
│   └── sysauth.ut            # login page (native form kept intact)
├── ucode/mint/
│   └── wallpaper.uc          # UCI config loader + server-side clamping
│                             # (no external requests, no cache)
├── root/
│   ├── etc/config/mint           # UCI config
│   ├── etc/uci-defaults/30_luci-theme-mint
│   ├── usr/libexec/rpcd/mintdash # theme-owned read-only dashboard RPC
│   └── usr/share/rpcd/acl.d/luci-theme-mint.json  # ACL: dashboard_fast/slow read
└── po/ (templates + zh_Hans)
```

## Build

Requires a current OpenWrt buildroot with the LuCI feed. The package uses the
standard `luci.mk` build. The direct/release pipeline (`scripts/build-direct.sh`)
bundles the 13 CSS layers with pinned esbuild into `mint-admin.min.css` and
`mint-login.min.css` and minifies the front-end JS; the dev tree keeps readable
layers and `header.ut` falls back to them when bundles are absent. ucode template
precompilation is disabled (`LUCI_MINIFY_UT=0`) because `header.ut` imports
the theme's own backend module `luci.mint.wallpaper`, which cannot be
resolved by the build host's ucode compiler.

```sh
make package/luci-theme-mint/compile V=s
```

## Compatibility

- Target: current OpenWrt main / LuCI master (ucode template engine, `.ut`)
- Browsers: Chrome/Chromium, Firefox, Safari, Android WebView
  (CSS custom properties, flexbox, grid; `backdrop-filter` is progressive
  enhancement only)
- Login page and admin UI work without JavaScript (wallpaper, menu rendering
  and dynamic effects need JS), without CDN access, and on small screens

## Troubleshooting

- Theme not selectable: run the uci-defaults script manually
  (`sh /etc/uci-defaults/30_luci-theme-mint`), then reload rpcd.
- Wallpaper never appears: random images are fetched directly by the browser
  from third-party APIs; the gradient fallback is expected behavior when
  offline or when the APIs are unreachable. Upload a custom image for a fully
  offline setup.
- To switch color scheme, use the sidebar toggle (Cycle: system -> light ->
  dark -> system). Only one theme variant (`Mint`) is registered.

## Changelog

Notable changes are tracked in [../CHANGELOG.md](../CHANGELOG.md).
Current asset revision: `20261011e` (Aurora Glass — clearer wallpaper,
faster loading, dead-CSS audit, slimmed logo assets).

## License


GPL-3.0. See [../LICENSE](../LICENSE).

Theme code: GPL-3.0 only (`GPL-3.0-only`); the source headers do not state
"or any later version" (see GPLv3 section 14). Bundled character artwork is **not**
covered by GPL-3.0 — Arona / Plana © NEXON Games Co., Ltd. (*Blue Archive*),
Mint © 苏州幻塔网络科技有限公司 (Hotta Studio, Perfect World)
(*Neverness to Everness*). They ship as an aggregate (GPLv3 section 5) and remain the
property of their respective rights holders. See
[../THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).
