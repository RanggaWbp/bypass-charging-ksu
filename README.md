# Bypass Charging — KernelSU module

Flashable KernelSU module with a Material 3 Expressive WebUI for the kernel
bypass charging toggle. Supports `/sys/kernel/bypass_charge/bypass_charging`
(preferred) and `/sys/class/power_supply/battery/bypass_charging`.

## Preview

<table>
  <tr>
    <td align="center"><img src="screenshots/active-light.png" alt="Active (light)" width="280"><br><sub>Active — light</sub></td>
    <td align="center"><img src="screenshots/idle-light.png" alt="Idle (light)" width="280"><br><sub>Idle — light</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/active-dark.png" alt="Active (dark)" width="280"><br><sub>Active — dark</sub></td>
    <td align="center"><img src="screenshots/settings-light.png" alt="Settings" width="280"><br><sub>Settings — language, color (incl. Monet), background</sub></td>
  </tr>
</table>

## Requirements

- Kernel built with a `bypass_charging` sysfs attribute at either
  `/sys/kernel/bypass_charge/bypass_charging` or
  `/sys/class/power_supply/battery/bypass_charging`.
- KernelSU / BakaSU manager.

The module itself is device-agnostic: it probes both node paths and uses the
first one present (`/sys/kernel/bypass_charge/bypass_charging` first, then
`/sys/class/power_supply/battery/bypass_charging`). The kernel side must
provide that node; the reference
patch targets the Qualcomm `qpnp-smb2`/`smb-lib` charger driver, so other
devices need an equivalent kernel implementation. If neither node is present,
the WebUI shows **Unavailable**.

## Install

1. Pack `module/` contents at zip root, or use the built zip.
2. Install through KernelSU Manager.
3. Open the module's WebUI action and toggle **Bypass charging**.

On BakaSU with hot install support, the module goes live without a reboot
(`MODULE_HOT_INSTALL_REQUEST=true` in `customize.sh`). On other KernelSU/Magisk
managers, reboot after installing the module. Toggling bypass charging itself
does not require a reboot.

## Updates

`module/module.prop` sets `updateJson` to
`https://raw.githubusercontent.com/RanggaWbp/bypass-charging-ksu/main/update.json`,
so KernelSU/BakaSU Manager shows an update notification when a newer
`versionCode` is published. Pushing a `v*` tag runs the release workflow,
publishes the module zip as a GitHub release, and refreshes `update.json` on
`main` with the new version and zip URL. The update dialog's changelog is
fetched from the raw `CHANGELOG.md` link in `update.json`.

The switch writes `1`/`0` to the sysfs node immediately and saves the chosen
state to `/data/adb/bypass-charging/state`. `service.sh` re-applies that value
after boot because the kernel voter state resets on reboot.

## Manual use (without the module)

Requires root (`su`); the sysfs nodes are root-only (`0644`). Your kernel may
expose either node:

- `/sys/kernel/bypass_charge/bypass_charging` (preferred)
- `/sys/class/power_supply/battery/bypass_charging` (fallback)

Use whichever path exists on your device:

```sh
NODE=/sys/kernel/bypass_charge/bypass_charging
[ -e "$NODE" ] || NODE=/sys/class/power_supply/battery/bypass_charging
```

Check current state (`1` = enabled, `0` = disabled):

```sh
cat /sys/kernel/bypass_charge/bypass_charging
cat /sys/class/power_supply/battery/bypass_charging
```

Enable bypass charging:

```sh
# preferred path
su -c 'echo 1 > /sys/kernel/bypass_charge/bypass_charging'
# fallback path
su -c 'echo 1 > /sys/class/power_supply/battery/bypass_charging'
```

Disable bypass charging:

```sh
# preferred path
su -c 'echo 0 > /sys/kernel/bypass_charge/bypass_charging'
# fallback path
su -c 'echo 0 > /sys/class/power_supply/battery/bypass_charging'
```

Verify the result:

```sh
cat /sys/kernel/bypass_charge/bypass_charging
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
NODE_NEW=/sys/kernel/bypass_charge/bypass_charging
NODE_OLD=/sys/class/power_supply/battery/bypass_charging
i=0
while [ ! -e "$NODE_NEW" ] && [ ! -e "$NODE_OLD" ] && [ "$i" -lt 30 ]; do
  sleep 1
  i=$((i + 1))
done
if [ -e "$NODE_NEW" ]; then
  echo 1 > "$NODE_NEW"
elif [ -e "$NODE_OLD" ]; then
  echo 1 > "$NODE_OLD"
fi
```

## WebUI

- Mobile-first Material 3 Expressive layout using bundled
  `@material/web` 2.5.0 `labs/gb` components (`md-gb-card`, `md-gb-switch`,
  `md-gb-button`, `md-gb-icon-button`, `md-gb-divider`), plus `md-dialog`
  and `md-outlined-select` for the settings dialog.
- Settings dialog (gear icon) lets you change:
  - **Language** — default is **Follow system** (`navigator.language`);
    any bundled locale can be picked manually.
  - **Color** — **Monet** is the default: it inherits the KernelSU Manager's
    Material 3 dynamic palette through `/internal/colors.css` and falls back
    to the orange palette when the manager does not provide it. Six manual
    seed palettes are also available (orange, blue, green, purple, pink, teal).
  - **Background** — six surface tints (default, neutral, blue, green,
    purple, pink).
  Preferences are stored in `localStorage` and applied on next open.
- No external network requests: Material bundle, styles, icons are local.
- Automatically follows the system language by default, including RTL
  layout for Arabic, Persian, and Hebrew. Bundled locales: `ar`, `az`,
  `be`, `bn`, `bs`, `da`, `de`, `en`, `es`, `et`, `fa`, `fil`, `fr`, `gl`,
  `he`, `hi`, `hr`, `hu`, `id`, `it`, `ja`, `kn`, `ko`, `lt`, `lv`, `mr`,
  `ms`, `nl`, `pl`, `pt`, `pt-BR`, `ro`, `ru`, `sl`, `sr`, `te`, `th`, `tk`,
  `tr`, `uk`, `vi`, `zh-CN`, `zh-HK`, `zh-TW`. Other locales fall back to
  English.
- Follows the system light/dark theme.
- Locale catalog: `module/webroot/locales.js` (`id`/`en` hand-written, other
  locales machine-translated).
- Live values (capacity, status, temperature, current, node state) refresh
  automatically every second while the WebUI is open.
- Shows capacity/status from the battery power supply, battery temperature
  (`/sys/class/power_supply/battery/temp`, 0.1 °C), current
  (`/sys/class/power_supply/battery/current_now` or
  `/sys/class/power_supply/current_now`, µA converted to signed mA; negative
  while charging), and live node state.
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
    locales.js
    m3.css
    material.js
    LICENSE.material-web
```
