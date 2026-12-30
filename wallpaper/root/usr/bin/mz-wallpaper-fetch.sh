#!/bin/sh
# mz-wallpaper-fetch.sh - server-side wallpaper cache refresher & cron sync
# Copyright (C) 2026 LianXia233
# Licensed to the public under the GNU General Public License v3.0.
#
# Random wallpaper APIs redirect to a new image on every request, so the
# ROUTER resolves the randomness and stores one verified local image per
# device class in /www/luci-static/mint/wallpaper-<kind>.img. Frontends then
# reference a stable local file (fast, cacheable with 304, no CORS issues).
#
# Modes:
#   (no arg)          cron run: refresh both kinds when enabled and random
#   pc | mobile       manual refresh of one kind (bypasses cron gating)
#   --cron-sync       rewrite /etc/crontabs/root '#mz-wallpaper' line from
#                     mint.wallpaper.interval (minutes, default 5)

CACHE_DIR="/www/luci-static/mint"
TMP_DIR="/tmp"
LOCK="/tmp/mz-wallpaper-fetch.lock"
UA="Mozilla/5.0 (X11; Linux) AppleWebKit/537.36 mint-wallpaper/1.0"
MAX_BYTES=16777216   # 16 MB hard cap (some vertical APIs serve 5-8 MB originals)

valid_src() {
	case "$1" in
		http://*|https://*) return 0 ;;
		*) return 1 ;;
	esac
}

# Bare api.seaya.link /wap and /web return an HTML viewer page; ?type=file is
# their documented direct-image endpoint.
norm_src() {
	case "$1" in
		https://api.seaya.link/wap|https://api.seaya.link/wap/) echo "https://api.seaya.link/wap?type=file" ;;
		https://api.seaya.link/web|https://api.seaya.link/web/) echo "https://api.seaya.link/web?type=file" ;;
		http://api.seaya.link/wap|http://api.seaya.link/wap/) echo "http://api.seaya.link/wap?type=file" ;;
		*) printf '%s\n' "$1" ;;
	esac
}

# Validate file signature; echoes extension without dot on success
img_ext() {
	f="$1"
	size=$(wc -c < "$f" 2>/dev/null)
	[ "${size:-0}" -ge 3072 ] || return 1
	sig=$(head -c 16 "$f" 2>/dev/null | hexdump -v -e '/1 "%02x"' 2>/dev/null)
	[ -n "$sig" ] || sig=$(head -c 16 "$f" 2>/dev/null | od -An -tx1 | tr -d ' \n')
	case "$sig" in
		ffd8ff*) echo "jpg"; return 0 ;;
		89504e470d0a1a0a*) echo "png"; return 0 ;;
		474946383*) echo "gif"; return 0 ;;
		5249464657*) echo "webp"; return 0 ;;
	esac
	# Some RIFF webp variants differ at byte 4-8 spacing; check WEBP at offset 8
	case "$sig" in
		52494646*57454250) echo "webp"; return 0 ;;
	esac
	return 1
}

fetch_one() {
	kind="$1"
	src="$2"
	out="$CACHE_DIR/wallpaper-$kind.img"
	tmp="$TMP_DIR/mz-wallpaper-$kind.$$.tmp"

	src=$(norm_src "$src")
	valid_src "$src" || return 1
	rm -f "$tmp"
	curl -sL --max-time 20 --max-filesize "$MAX_BYTES" \
		--proto '=http,https' --proto-redir '=http,https' \
		-A "$UA" -o "$tmp" -- "$src" || {
		rm -f "$tmp"
		return 1
	}
	if ! img_ext "$tmp" >/dev/null; then
		rm -f "$tmp"
		return 1
	fi

	if [ -f "$out" ] && cmp -s "$tmp" "$out"; then
		rm -f "$tmp"
		return 0
	fi
	chmod 0644 "$tmp" 2>/dev/null
	mv -f "$tmp" "$out"
	return 0
}

# All configured sources for kind (or built-in defaults), seaya-normalized.
sources_for() {
	kind="$1"
	uci -q get "mint.wallpaper.${kind}_sources" 2>/dev/null | tr ' ' '\n' | while IFS= read -r s; do
		[ -n "$s" ] || continue
		case "$s" in http://*|https://*) norm_src "$s" ;; esac
	done | awk '!seen[$0]++'
}

# Try EVERY configured source in rotated order until one yields a valid image.
refresh_kind() {
	kind="$1"
	all=$(sources_for "$kind" | tr '\n' ' ')
	n=$(printf '%s' "$all" | wc -w)
	if [ "${n:-0}" -eq 0 ]; then
		if [ "$kind" = "mobile" ]; then
			all="https://t.alcy.cc/mp https://api.seaya.link/wap?type=file"
		else
			all="https://api.paugram.com/wallpaper/ https://t.alcy.cc/bd"
		fi
		n=2
	fi
	# Positional params hold the URL list (URLs never contain whitespace).
	set -- $all
	# Rotate starting point so consecutive runs sample different sources first,
	# then try EVERY configured source until one returns a verified image.
	off=$(( $(date +%s) % n ))
	i=0
	while [ "$i" -lt "$n" ]; do
		idx=$(( (off + i) % n ))
		j=1
		for s in "$@"; do
			if [ "$j" -gt "$idx" ]; then
				if fetch_one "$kind" "$s"; then return 0; fi
				break
			fi
			j=$(( j + 1 ))
		done
		i=$(( i + 1 ))
	done
	return 1
}

sync_cron() {
	iv=$(uci -q get mint.wallpaper.interval 2>/dev/null)
	case "$iv" in ''|*[!0-9]*) iv=5 ;; esac
	[ "$iv" -lt 1 ] && iv=1
	[ "$iv" -gt 720 ] && iv=720
	if [ "$iv" -lt 60 ]; then
		sched="*/$iv * * * *"
	else
		h=$(( iv / 60 ))
		[ "$h" -lt 1 ] && h=1
		[ "$h" -gt 12 ] && h=12
		sched="0 */$h * * *"
	fi
	enabled=$(uci -q get mint.wallpaper.enabled 2>/dev/null)
	[ -f /etc/crontabs/root ] || touch /etc/crontabs/root
	grep -v -e 'mz-wallpaper-fetch' -e '#mz-wallpaper' /etc/crontabs/root > /tmp/mz-crontab.$$ 2>/dev/null || true
	if [ "$enabled" != "0" ]; then
		echo "$sched /usr/bin/mz-wallpaper-fetch.sh #mz-wallpaper" >> /tmp/mz-crontab.$$
	fi
	mv /tmp/mz-crontab.$$ /etc/crontabs/root
	/etc/init.d/cron restart >/dev/null 2>&1 || true
}

if [ "${1:-}" = "--cron-sync" ]; then
	sync_cron
	exit 0
fi

KIND_FILTER="$1"
case "$KIND_FILTER" in
	pc|mobile) KINDS="$KIND_FILTER" ;;
	*) KINDS="pc mobile" ;;
esac

if [ -z "$KIND_FILTER" ]; then
	_enabled=$(uci -q get mint.wallpaper.enabled 2>/dev/null)
	[ "$_enabled" = "0" ] && exit 0
fi

mkdir -p /var/lock /tmp "$CACHE_DIR" 2>/dev/null || true
exec 9>"$LOCK"
flock -n 9 || exit 0

for kind in $KINDS; do
	mode=$(uci -q get "mint.wallpaper.${kind}_mode" 2>/dev/null)
	lib=$(uci -q get "mint.wallpaper.${kind}_wallpaper" 2>/dev/null)
	# Library wallpaper or custom mode wins; only warm random cache for random mode.
	[ -n "$lib" ] && [ -z "$KIND_FILTER" ] && continue
	[ "$mode" = "custom" ] && [ -z "$KIND_FILTER" ] && continue
	refresh_kind "$kind" || logger -t mz-wallpaper "all sources failed for $kind"
done

exit 0
