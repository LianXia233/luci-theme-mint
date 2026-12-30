# Mint Dashboard (`luci-app-mint-dashboard`)

Independent dashboard package (installed alongside `luci-theme-mint` and
`luci-app-mint-wallpaper`), fully Mint-named:

- Packages: `luci-app-mint-dashboard` + `luci-i18n-mint-dashboard-zh-cn`
- Views: `view/mint/overview.js` and `view/mint/firewall.js`
- Static modules & styles: `luci-static/resources/mint/` (`app.css` + JS)
- RPC backend: `/usr/share/rpcd/ucode/luci.mintdash` (ubus object `luci.mintdash`)
  and `/usr/libexec/rpcd/luci.mintdash.ports` (ubus object `luci.mintdash.ports`)
- UCI config: `/etc/config/mintdash` (custom station names, port names, quiet list;
  uci-defaults migrates previous saved aliases automatically)
- Menu: `/usr/share/luci/menu.d/luci-app-mint-dashboard.json` (`admin/dashboard` → `mint/overview`)
- ACL: `/usr/share/rpcd/acl.d/luci-app-mint-dashboard.json` (`luci-app-mint-dashboard*` groups)
- Translations: domain `mintdashboard` (`mintdashboard.zh-cn.lmo`, source `po/zh_Hans/mintdashboard.po`)
