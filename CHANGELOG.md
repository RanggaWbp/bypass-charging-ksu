# Changelog

## v1.0.6

- Apply the selected color and background before first paint via a blocking
  `theme.js` script and CSS `:root[data-color]`/`:root[data-bg]` selectors, so
  the WebUI no longer flashes the default orange/brown theme on open.

## v1.0.5

- Auto-refresh capacity, charging status, temperature, current, and node state
  every second while the WebUI is open.
- Pause polling while a write is in progress or the page is hidden, and
  refresh immediately when the page becomes visible again.
- Show current magnitude without a leading minus sign.

## v1.0.4

- Show battery temperature (`/sys/class/power_supply/battery/temp`, 0.1 °C)
  and current (`current_now`, µA converted to signed mA; negative while
  charging) in the WebUI.
- Prefer `/sys/class/power_supply/battery/current_now` and fall back to
  `/sys/class/power_supply/current_now`.
- Add localized Temperature and Current labels for all 44 locales.
- Update README and screenshots.

## v1.0.3

- Add Monet dynamic color support through KernelSU Manager's
  `internal/colors.css` palette, with orange fallback.
- Make Monet the default WebUI color.
- Update README and screenshots.

## v1.0.2

- Redesign WebUI with Material 3 Expressive components and a settings dialog
  for language, color, and background.
- Add system language following with 44 locales and RTL support.
- Support `/sys/kernel/bypass_charge/bypass_charging` with
  `/sys/class/power_supply/battery/bypass_charging` fallback.
- Document both sysfs paths for manual use in README.

## v1.0.1

- Make WebUI copy device-agnostic for universal use.
- Follow system language and support BakaSU hot install.

## v1.0.0

- Initial Bypass Charging KernelSU module release.
- Document manual bypass charging usage without the module.