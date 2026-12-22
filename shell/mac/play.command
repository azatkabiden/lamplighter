#!/bin/bash
# Запасной запуск на Mac, если «Фонарщик.app» не собралась: serve.py и Chrome или Safari.
root=$(cd "$(dirname "$0")/../.." && pwd) || exit 1

# /usr/bin/python3 без Command Line Tools только предлагает их установить.
python=''
for p in /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
  [ -x "$p" ] && python=$p && break
done
if [ -z "$python" ]; then
  if ! xcode-select -p >/dev/null 2>&1; then
    echo 'Нужен Python. Выполните: xcode-select --install, дождитесь конца и откройте этот файл снова.'
    exit 1
  fi
  python=/usr/bin/python3
fi

for chrome in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
              "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
              "/Applications/Chromium.app/Contents/MacOS/Chromium"; do
  if [ -x "$chrome" ]; then
    exec "$python" "$root/shell/serve.py" --window -- "$chrome" '--app={url}' \
      "--user-data-dir=$root/.cache/chrome-profile" --no-first-run --no-default-browser-check \
      --autoplay-policy=no-user-gesture-required --disable-features=Translate --window-size=1440,900
  fi
done
exec "$python" "$root/shell/serve.py" --window -- /usr/bin/open -a Safari '{url}'
