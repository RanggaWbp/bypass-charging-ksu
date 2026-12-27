#!/system/bin/sh

ui_print "- Installing Bypass Charging WebUI"
chmod 0755 "$MODPATH/service.sh"
chmod -R 0755 "$MODPATH/webroot"

if [ -e /sys/class/power_supply/battery/bypass_charging ]; then
  ui_print "- Kernel bypass_charging node found"
else
  ui_print "! bypass_charging node not found yet; boot the patched kernel before using the toggle"
fi
