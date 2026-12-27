# Bypass Charging — KernelSU module

Flashable KernelSU module with a Material 3 Expressive WebUI for the kernel
`/sys/class/power_supply/battery/bypass_charging` toggle.

## Preview

![Active state](screenshots/active-light.png)

![Idle state](screenshots/idle-light.png)

## Requirements

- Kernel built with the `bypass_charging` sysfs attribute.
- KernelSU / BakaSU manager.

## Install

1. Pack `module/` contents at zip root, or use the built zip.
2. Install through KernelSU Manager.
3. Open the module's WebUI action and toggle **Bypass charging**.

The switch writes `1`/`0` to the sysfs node immediately and saves the chosen
state to `/data/adb/bypass-charging/state`. `service.sh` re-applies that value
after boot because the kernel voter state resets on reboot.

## Manual use (without the module)

Requires root (`su`); the sysfs node is root-only (`0644`).

Check current state (`1` = aktif, `0` = nonaktif):

```sh
cat /sys/class/power_supply/battery/bypass_charging
```

Enable bypass charging:

```sh
su -c 'echo 1 > /sys/class/power_supply/battery/bypass_charging'
```

Disable bypass charging:

```sh
su -c 'echo 0 > /sys/class/power_supply/battery/bypass_charging'
```

Verify the result:

```sh
cat /sys/class/power_supply/battery/bypass_charging
cat /sys/class/power_supply/battery/status
cat /sys/class/power_supply/battery/capacity
```

The kernel voter state resets on reboot, so run the enable command again after
every boot. Optional boot hook without this module: if your root manager runs
`/data/adb/service.d/*.sh`, save this as
`/data/adb/service.d/bypass-charging.sh` and `chmod 0755`:

```sh
#!/system/bin/sh
NODE=/sys/class/power_supply/battery/bypass_charging
i=0
while [ ! -e "$NODE" ] && [ "$i" -lt 30 ]; do
  sleep 1
  i=$((i + 1))
done
[ -e "$NODE" ] && echo 1 > "$NODE"
```

## WebUI

- Mobile-first Material 3 Expressive layout using bundled
  `@material/web` 2.5.0 `labs/gb` components (`md-gb-card`, `md-gb-switch`,
  `md-gb-button`).
- No external network requests: Material bundle, styles, icons are local.
- Shows capacity/status from the battery power supply and live node state.
- `Material Web` is Apache-2.0; license kept at
  `module/webroot/LICENSE.material-web`.

## Files

```
module/
  module.prop
  customize.sh
  service.sh
  webroot/
    index.html
    styles.css
    app.js
    m3.css
    material.js
    LICENSE.material-web
```
