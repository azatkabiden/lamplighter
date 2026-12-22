#!/usr/bin/env bash
# Запуск игры на Linux: окно Chrome или Chromium, иначе обычный браузер.
# Для проверок: FONAR_CHROME (путь к браузеру), FONAR_CHROME_FLAGS (добавочные ключи).
set -u
root=$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")/../.." && pwd) || exit 1

fail() {
  echo "$1" >&2
  command -v notify-send >/dev/null && notify-send 'Фонарщик' "$1"
  exit 1
}

command -v python3 >/dev/null || fail 'Нужен python3: установите его и запустите игру снова.'
[ -f "$root/dist/index.html" ] || fail "Нет готовой игры: $root/dist/index.html"

chrome=${FONAR_CHROME:-}
if [ -z "$chrome" ]; then
  for name in google-chrome-stable google-chrome chromium chromium-browser; do
    chrome=$(command -v "$name") && break
  done
fi
if [ -z "$chrome" ]; then
  echo 'Chrome и Chromium не найдены, открываю обычный браузер.' >&2
  exec python3 "$root/shell/serve.py" --window
fi

profile="$root/.cache/chrome-profile"
mkdir -p "$profile" 2>/dev/null && [ -w "$profile" ] ||
  profile="${XDG_CACHE_HOME:-$HOME/.cache}/fonarshchik-profile"

# shellcheck disable=SC2086
exec python3 "$root/shell/serve.py" --window -- "$chrome" '--app={url}' \
  "--user-data-dir=$profile" --no-first-run --no-default-browser-check \
  --autoplay-policy=no-user-gesture-required --disable-features=Translate \
  --window-size=1440,900 ${FONAR_CHROME_FLAGS:-}
