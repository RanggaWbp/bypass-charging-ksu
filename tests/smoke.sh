#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
MOD="$ROOT/module"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

for file in module.prop customize.sh service.sh \
  webroot/index.html webroot/styles.css webroot/app.js \
  webroot/m3.css webroot/material.js; do
  [ -s "$MOD/$file" ] || fail "missing $file"
done

sh -n "$MOD/customize.sh"
sh -n "$MOD/service.sh"

if command -v node >/dev/null 2>&1; then
  node --check "$MOD/webroot/app.js"
  node --check "$MOD/webroot/material.js"
fi

if grep -nE 'https?://' "$MOD/webroot/index.html" "$MOD/webroot/styles.css" \
  "$MOD/webroot/app.js" "$MOD/webroot/m3.css" "$MOD/webroot/material.js" >/dev/null 2>&1; then
  fail "webroot references an external URL"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/data"

sed \
  -e "s|/sys/class/power_supply/battery/bypass_charging|$TMP/node|" \
  -e "s|/data/adb/bypass-charging|$TMP/data|" \
  "$MOD/service.sh" > "$TMP/service-test.sh"

printf '7' > "$TMP/node"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/node")" = "7" ] || fail "service changed node without saved state"

printf '1' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/node")" = "1" ] || fail "service did not apply state 1"

printf '0' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/node")" = "0" ] || fail "service did not apply state 0"

printf '2' > "$TMP/data/state"
sh "$TMP/service-test.sh"
[ "$(cat "$TMP/node")" = "0" ] || fail "service applied invalid state"

if grep -RIn ' $' "$MOD" >/dev/null 2>&1; then
  fail "trailing whitespace in module"
fi

echo "OK: module smoke tests passed"
