#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
MOD="$ROOT/module"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

for file in module.prop customize.sh service.sh \
  webroot/index.html webroot/styles.css webroot/app.js webroot/locales.js \
  webroot/theme.js webroot/m3.css webroot/material.js; do
  [ -s "$MOD/$file" ] || fail "missing $file"
done

grep -q '^MODULE_HOT_INSTALL_REQUEST=true$' "$MOD/customize.sh" \
  || fail "missing BakaSU hot install request"

grep -q '^updateJson=https://raw.githubusercontent.com/RanggaWbp/bypass-charging-ksu/main/update.json$' "$MOD/module.prop" \
  || fail "missing updateJson in module.prop"

python3 - "$ROOT/update.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1]))
for key in ('version', 'versionCode', 'zipUrl', 'changelog', 'support'):
    assert key in data, f'missing {key} in update.json'
PY

sh -n "$MOD/customize.sh"
sh -n "$MOD/service.sh"

if command -v node >/dev/null 2>&1; then
  node --check "$MOD/webroot/app.js"
  node --check "$MOD/webroot/theme.js"
  node --check "$MOD/webroot/locales.js"
  node --check "$MOD/webroot/material.js"
  LOCALES="$MOD/webroot/locales.js" node --input-type=module <<'JS'
import { pathToFileURL } from 'node:url';
const { MESSAGES, RTL_LOCALES } = await import(pathToFileURL(process.env.LOCALES).href);
const keys = Object.keys(MESSAGES.en).sort().join(',');
for (const [locale, messages] of Object.entries(MESSAGES)) {
  if (Object.keys(messages).sort().join(',') !== keys) {
    throw new Error(`locale key mismatch: ${locale}`);
  }
}
if (Object.keys(MESSAGES).length < 44) throw new Error('locale catalog incomplete');
if (!RTL_LOCALES.includes('ar')) throw new Error('missing RTL locale');
JS
fi

if grep -RInE 'SMB1355|BYPASS_VOTER|CHG_DISABLE|PL_DISABLE' \
  "$ROOT/module" "$ROOT/README.md" >/dev/null 2>&1; then
  fail "device-specific charger wording in module or README"
fi

if grep -nE 'https?://' "$MOD/webroot/index.html" "$MOD/webroot/styles.css" \
  "$MOD/webroot/app.js" "$MOD/webroot/theme.js" "$MOD/webroot/locales.js" \
  "$MOD/webroot/m3.css" "$MOD/webroot/material.js" >/dev/null 2>&1; then
  fail "webroot references an external URL"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/data"

sed \
  -e "s|/sys/kernel/bypass_charge/bypass_charging|$TMP/new-node|" \
  -e "s|/sys/class/power_supply/battery/bypass_charging|$TMP/old-node|" \
  -e "s|/data/adb/bypass-charging|$TMP/data|" \
  "$MOD/service.sh" > "$TMP/service-test.sh"

# old fallback node still works
printf '7' > "$TMP/old-node"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/old-node")" = '7' ] || fail "service changed old node without saved state"

printf '1' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/old-node")" = '1' ] || fail "service did not apply state 1 to old node"

printf '0' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/old-node")" = '0' ] || fail "service did not apply state 0 to old node"

printf '2' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/old-node")" = '0' ] || fail "service applied invalid state"

# new node preferred when both exist
printf '0' > "$TMP/old-node"
printf '1' > "$TMP/new-node"
printf '1' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/new-node")" = '1' ] || fail "service did not apply state to new node"
[ "$(cat "$TMP/old-node")" = '0' ] || fail "service touched old node when new node exists"

printf '0' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/new-node")" = '0' ] || fail "service did not apply state 0 to new node"

# new node alone
rm -f "$TMP/old-node"
printf '1' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/new-node")" = '1' ] || fail "service did not apply state 1 to new node"

if grep -RIn ' $' "$MOD" >/dev/null 2>&1; then
  fail "trailing whitespace in module"
fi

echo "OK: module smoke tests passed"
