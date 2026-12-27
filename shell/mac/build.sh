#!/bin/bash
# Builds build/Lamplighter.app from a ready dist/. Needs only the Command Line Tools.
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
here="$root/shell/mac"
ready="$root/build/Lamplighter.app"
# In a temporary folder: a failed build leaves the ready game alone, and iCloud adds no attributes under the signature.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
app="$work/Lamplighter.app"
bin="$app/Contents/MacOS/Lamplighter"
log="$root/build/swiftc.log"

fail() { echo "$1" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] || fail 'This builds only on a Mac.'
version=$(sw_vers -productVersion)
[ "${version%%.*}" -ge 14 ] || fail "macOS 14 or newer is needed, this is $version."
xcode-select -p >/dev/null 2>&1 || fail 'Apple tools are needed. Run xcode-select --install and try again.'
[ -f "$root/dist/index.html" ] || fail "No built game: $root/dist/index.html. Run npm run build first."

mkdir -p "$root/build" "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$here/Info.plist" "$app/Contents/Info.plist"
cp "$here/icon.icns" "$app/Contents/Resources/icon.icns"
cp -R "$root/dist" "$app/Contents/Resources/dist"

# One app for both kinds of Mac: Apple Silicon and Intel.
compile() {
  for cpu in arm64 x86_64; do
    xcrun swiftc -O -parse-as-library -swift-version 5 -target "$cpu-apple-macosx14.0" "$@" \
      -framework AppKit -framework WebKit "$here/Shell.swift" "$here/Store.swift" -o "$work/$cpu" || return 1
  done
  lipo -create "$work/arm64" "$work/x86_64" -output "$bin"
}
echo 'Building the shell...'
if ! compile >"$log" 2>&1; then
  echo '--- second form, for the older SDK ---' >>"$log"
  compile -D REPLY_PLAIN >>"$log" 2>&1 || { cat "$log" >&2; fail "Swift did not build, log: $log. You can play with shell/mac/play.command"; }
fi

xattr -cr "$app"
codesign --force -s - "$app" && codesign --verify --strict "$app" ||
  fail 'Signing failed. You can play with shell/mac/play.command'
echo 'Checking the shell...'
"$bin" --selftest || fail 'The self-test failed.'
rm -rf "$ready.new"
cp -R "$app" "$ready.new"
rm -rf "$ready"
mv "$ready.new" "$ready"
echo "Done: $ready ($(du -sh "$ready" | cut -f1))"
