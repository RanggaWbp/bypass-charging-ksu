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
