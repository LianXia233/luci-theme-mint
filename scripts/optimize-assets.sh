#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
#
# Bundle and minify luci-theme-mint / luci-app-mint-wallpaper front-end assets.
# Works on a staged payload tree (build-direct.sh) or a feed copy (build-package.sh):
#   1. 13 CSS source layers -> one admin bundle + one login bundle
#   2. remove raw CSS layers + legacy cascade.css from the deployed tree
#   3. minify mint-dash.css and the Mint front-end JS modules
#
# Usage: optimize-assets.sh THEME_WWWDIR [WALLPAPER_WWWDIR]
#   THEME_WWWDIR      contains luci-static/mint/... and luci-static/resources/...
#   WALLPAPER_WWWDIR  optional; contains luci-static/resources/view/mint/wallpaper.js
set -euo pipefail

THEME_WWW="${1:-}"
WP_WWW="${2:-}"
[ -n "$THEME_WWW" ] || { echo "usage: $0 THEME_WWWDIR [WALLPAPER_WWWDIR]" >&2; exit 2; }

ESBUILD_VERSION="0.25.0"
log() { printf '[assets] %s\n' "$*"; }
die() { printf '[assets] error: %s\n' "$*" >&2; exit 1; }

command -v npx >/dev/null 2>&1 \
	|| die "npx is required to bundle/minify front-end assets (Node.js >= 18)"
mz_esbuild() {
	npx --yes "esbuild@${ESBUILD_VERSION}" "$@"
}

mint_dir="$THEME_WWW/luci-static/mint"
css_dir="$mint_dir/css"
admin_entry="$css_dir/.mz-admin.entry.css"
login_entry="$css_dir/.mz-login.entry.css"
[ -d "$css_dir" ] || die "theme css directory missing: $css_dir"

log "bundling/minifying assets with esbuild ${ESBUILD_VERSION}"

printf '%s\n' \
	'@import "./compat.css";' \
	'@import "./tokens.css";' \
	'@import "./base.css";' \
	'@import "./layout.css";' \
	'@import "./navigation.css";' \
	'@import "./container.css";' \
	'@import "./components.css";' \
	'@import "./wallpaper.css";' \
	'@import "./background.css";' \
	'@import "./dark.css";' \
	'@import "./animations.css";' \
	'@import "./responsive.css";' > "$admin_entry"
mz_esbuild "$admin_entry" --bundle --minify \
	--external:'../images/*' --external:'../fonts/*' \
	--banner:css="/*! Mint Theme admin bundle | GPL-3.0-only */" \
	--outfile="$css_dir/mint-admin.min.css" \
	|| die "esbuild failed for admin CSS bundle"
rm -f "$admin_entry"

printf '%s\n' \
	'@import "./compat.css";' \
	'@import "./tokens.css";' \
	'@import "./base.css";' \
	'@import "./components.css";' \
	'@import "./background.css";' \
	'@import "./dark.css";' \
	'@import "./animations.css";' \
	'@import "./responsive.css";' \
	'@import "./login.css";' > "$login_entry"
mz_esbuild "$login_entry" --bundle --minify \
	--external:'../images/*' --external:'../fonts/*' \
	--banner:css="/*! Mint Theme login bundle | GPL-3.0-only */" \
	--outfile="$css_dir/mint-login.min.css" \
	|| die "esbuild failed for login CSS bundle"
rm -f "$login_entry"

rm -f \
	"$css_dir/compat.css" "$css_dir/tokens.css" "$css_dir/base.css" \
	"$css_dir/layout.css" "$css_dir/navigation.css" "$css_dir/container.css" \
	"$css_dir/components.css" "$css_dir/wallpaper.css" "$css_dir/background.css" \
	"$css_dir/dark.css" "$css_dir/animations.css" "$css_dir/responsive.css" \
	"$css_dir/login.css" "$mint_dir/cascade.css"

minify_js() {
	local file="$1" tmp="${1}.min.tmp"
	[ -f "$file" ] || die "missing JS payload: ${file#$THEME_WWW/}"
	mz_esbuild "$file" --minify --legal-comments=eof \
		--banner:js="/*! Mint Theme | GPL-3.0-only */" \
		--outfile="$tmp" \
		|| die "esbuild failed for ${file#$THEME_WWW/}"
	mv -f "$tmp" "$file"
}

mz_esbuild "$mint_dir/mint-dash.css" --minify \
	--banner:css="/*! Mint Theme Vantage dashboard skin | GPL-3.0-only */" \
	--outfile="$mint_dir/mint-dash.css.min.tmp" \
	|| die "esbuild failed for mint-dash.css"
mv -f "$mint_dir/mint-dash.css.min.tmp" "$mint_dir/mint-dash.css"

mz_esbuild "$mint_dir/mint-shell.css" --minify \
	--banner:css="/*! Mint Theme shell & status polish | GPL-3.0-only */" \
	--outfile="$mint_dir/mint-shell.css.min.tmp" \
	|| die "esbuild failed for mint-shell.css"
mv -f "$mint_dir/mint-shell.css.min.tmp" "$mint_dir/mint-shell.css"

if [ -f "$mint_dir/mint-vt-nav.css" ]; then
	mz_esbuild "$mint_dir/mint-vt-nav.css" --minify \
		--outfile="$mint_dir/mint-vt-nav.css.min.tmp" \
		|| die "esbuild failed for mint-vt-nav.css"
	mv -f "$mint_dir/mint-vt-nav.css.min.tmp" "$mint_dir/mint-vt-nav.css"
fi

if [ -f "$mint_dir/mint-widgets.css" ]; then
	mz_esbuild "$mint_dir/mint-widgets.css" --minify \
		--outfile="$mint_dir/mint-widgets.css.min.tmp" \
		|| die "esbuild failed for mint-widgets.css"
	mv -f "$mint_dir/mint-widgets.css.min.tmp" "$mint_dir/mint-widgets.css"
fi

minify_js "$mint_dir/mz-ui.js"
minify_js "$mint_dir/mz-nftables.js"
minify_js "$THEME_WWW/luci-static/resources/menu-mint.js"
minify_js "$THEME_WWW/luci-static/resources/view/mint/sysauth.js"
if [ -n "$WP_WWW" ] && [ -f "$WP_WWW/luci-static/resources/view/mint/wallpaper.js" ]; then
	minify_js "$WP_WWW/luci-static/resources/view/mint/wallpaper.js"
fi
log "assets optimized"
