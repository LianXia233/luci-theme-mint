#
# Mint dashboard for LuCI (independent package luci-app-mint-dashboard):
# a live, read-only overview of the device, uplink, radios, SSIDs and stations.
# Station aliases are stored in /etc/config/mintdash (conffile, own ACL group).
#
# Licensed under GPL-3.0-or-later.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-mint-dashboard
PKG_VERSION:=1.5.3
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later

LUCI_TITLE:=Mint Dashboard
LUCI_DESCRIPTION:=Mint live network dashboard (landing page under admin/dashboard): device, \
	uplink, radios, SSIDs and stations with health and experience scores. \
	Read-only except for station names and stations set not to warn about \
	their signal, which are kept in /etc/config/mintdash.
LUCI_DEPENDS:=+luci-base +rpcd +rpcd-mod-iwinfo +rpcd-mod-ucode +ucode-mod-uci +ucode-mod-ubus +ucode-mod-fs +ucode-mod-rtnl +ucode-mod-nl80211
LUCI_NAME:=luci-app-mint-dashboard
LUCI_PKGARCH:=all
LUCI_MAINTAINER:=LianXia233
LUCI_URL:=https://github.com/LianXia233/luci-theme-mint

# app.css uses custom properties, color-mix() and container queries; ship byte-for-byte.
LUCI_MINIFY_CSS:=0

PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)

define Package/luci-app-mint-dashboard/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	if [ -f /etc/uci-defaults/30_luci-app-mint-dashboard ]; then
		( cd /etc/uci-defaults && . ./30_luci-app-mint-dashboard ) || true
		rm -f /etc/uci-defaults/30_luci-app-mint-dashboard
	fi
	rm -f /tmp/luci-indexcache*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload >/dev/null 2>&1 || true
}
exit 0
endef

define Package/luci-app-mint-dashboard/conffiles
/etc/config/mintdash
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
