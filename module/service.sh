#!/system/bin/sh

NODE=/sys/class/power_supply/battery/bypass_charging
STATE=/data/adb/bypass-charging/state

[ -f "$STATE" ] || exit 0
value=$(cat "$STATE" 2>/dev/null)
case "$value" in
  0|1) ;;
  *) exit 0 ;;
esac

i=0
while [ ! -e "$NODE" ] && [ "$i" -lt 30 ]; do
  sleep 1
  i=$((i + 1))
done

[ -e "$NODE" ] || exit 0
echo "$value" > "$NODE" 2>/dev/null
exit 0
