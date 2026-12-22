#!/bin/bash
# Собирает build/Фонарщик.app из готовой dist/. Нужны только Command Line Tools.
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
here="$root/shell/mac"
ready="$root/build/Фонарщик.app"
# Во временной папке: неудачная сборка не тронет готовую игру, а iCloud не добавит атрибутов под подпись.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
app="$work/Фонарщик.app"
bin="$app/Contents/MacOS/Fonarshchik"
log="$root/build/swiftc.log"

fail() { echo "$1" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] || fail 'Сборка идёт только на Mac.'
# uname под Rosetta отвечает x86_64 и на Apple Silicon.
[ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ] || fail 'Нужен Mac с Apple Silicon.'
version=$(sw_vers -productVersion)
[ "${version%%.*}" -ge 14 ] || fail "Нужна macOS 14 или новее, здесь $version."
xcode-select -p >/dev/null 2>&1 || fail 'Нужны инструменты Apple. Выполните xcode-select --install и повторите.'
[ -f "$root/dist/index.html" ] || fail "Нет готовой игры: $root/dist/index.html"

mkdir -p "$root/build" "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$here/Info.plist" "$app/Contents/Info.plist"
cp "$here/icon.icns" "$app/Contents/Resources/icon.icns"
cp -R "$root/dist" "$app/Contents/Resources/dist"

compile() {
  xcrun swiftc -O -parse-as-library -swift-version 5 -target arm64-apple-macosx14.0 "$@" \
    -framework AppKit -framework WebKit "$here/Shell.swift" "$here/Store.swift" -o "$bin"
}
echo 'Собираю оболочку...'
if ! compile >"$log" 2>&1; then
  echo '--- второй вид, для старого SDK ---' >>"$log"
  compile -D REPLY_PLAIN >>"$log" 2>&1 || { cat "$log" >&2; fail "Swift не собрался, журнал: $log. Играть можно через shell/mac/play.command"; }
fi

xattr -cr "$app"
codesign --force -s - "$app" && codesign --verify --strict "$app" ||
  fail 'Подпись не удалась. Играть можно через shell/mac/play.command'
echo 'Проверяю оболочку...'
"$bin" --selftest || fail 'Самопроверка не прошла.'
rm -rf "$ready.new"
cp -R "$app" "$ready.new"
rm -rf "$ready"
mv "$ready.new" "$ready"
echo "Готово: $ready ($(du -sh "$ready" | cut -f1))"
