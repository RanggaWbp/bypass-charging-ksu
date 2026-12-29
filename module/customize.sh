#!/system/bin/sh

# BakaSU hot install: module is usable immediately, no reboot needed
MODULE_HOT_INSTALL_REQUEST=true

ui_print "- Installing Bypass Charging WebUI"
chmod 0755 "$MODPATH/service.sh"
chmod -R 0755 "$MODPATH/webroot"

if [ -e /sys/kernel/bypass_charge/bypass_charging ] || [ -e /sys/class/power_supply/battery/bypass_charging ]; then
  ui_print "- Kernel bypass_charging node found"
else
  ui_print "! bypass_charging node not found yet; boot the patched kernel before using the toggle"
fi
