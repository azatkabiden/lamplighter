#!/usr/bin/env bash
# Plays the game on Linux: a Chrome or Chromium window, otherwise the default browser.
# For tests: FONAR_CHROME (path to the browser), FONAR_CHROME_FLAGS (extra flags).
set -u
root=$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")/../.." && pwd) || exit 1

fail() {
  echo "$1" >&2
  command -v notify-send >/dev/null && notify-send Lamplighter "$1"
  exit 1
}

command -v python3 >/dev/null || fail 'python3 is needed: install it and start the game again.'
[ -f "$root/dist/index.html" ] || fail "No built game: $root/dist/index.html"

chrome=${FONAR_CHROME:-}
if [ -z "$chrome" ]; then
  for name in google-chrome-stable google-chrome chromium chromium-browser; do
    chrome=$(command -v "$name") && break
  done
fi
if [ -z "$chrome" ]; then
  echo 'No Chrome or Chromium found, opening the default browser.' >&2
  exec python3 "$root/shell/serve.py" --window
fi

profile="$root/.cache/chrome-profile"
mkdir -p "$profile" 2>/dev/null && [ -w "$profile" ] ||
  profile="${XDG_CACHE_HOME:-$HOME/.cache}/lamplighter-profile"

# shellcheck disable=SC2086
exec python3 "$root/shell/serve.py" --window -- "$chrome" '--app={url}' \
  "--user-data-dir=$profile" --no-first-run --no-default-browser-check \
  --autoplay-policy=no-user-gesture-required --disable-features=Translate \
  --window-size=1440,900 ${FONAR_CHROME_FLAGS:-}
