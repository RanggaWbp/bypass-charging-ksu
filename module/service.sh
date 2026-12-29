#!/system/bin/sh

NODE_NEW=/sys/kernel/bypass_charge/bypass_charging
NODE_OLD=/sys/class/power_supply/battery/bypass_charging
STATE=/data/adb/bypass-charging/state

[ -f "$STATE" ] || exit 0
value=$(cat "$STATE" 2>/dev/null)
case "$value" in
  0|1) ;;
  *) exit 0 ;;
esac

i=0
while [ ! -e "$NODE_NEW" ] && [ ! -e "$NODE_OLD" ] && [ "$i" -lt 30 ]; do
  sleep 1
  i=$((i + 1))
done

if [ -e "$NODE_NEW" ]; then
  NODE=$NODE_NEW
elif [ -e "$NODE_OLD" ]; then
  NODE=$NODE_OLD
else
  exit 0
fi

echo "$value" > "$NODE" 2>/dev/null
exit 0
