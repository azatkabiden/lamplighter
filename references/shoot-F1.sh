#!/bin/sh
# F1 «Верный» (мир D, герой A2): запекает модели и снимает пять кадров и лист поз 1920×1080 (рендер вдвое крупнее). Хват проверяет bun src/grip/test.js
set -e
cd "$(dirname "$0")"
OUT="$(cd .. && pwd)/.cache/refs-F1/out"
mkdir -p img
bun src/F1/bake.js
Z="w=1920&h=1080&dpr=2"
bun src/F1/shoot.js "out=F1-0&shot=0&$Z" "out=F1-1&shot=1&$Z" "out=F1-hero&shot=hero&dbg&$Z" "out=F1-face&shot=face&$Z" "out=F1-ruins&shot=ruins&$Z" "out=grip-sheet&sheet=1"
for n in F1-0 F1-1 F1-hero F1-face F1-ruins grip-sheet; do
  for q in 2 3 4 5 6 7 8; do
    ffmpeg -v error -y -i "$OUT/$n.png" -vf "scale=1920:1080:flags=lanczos,unsharp=3:3:0.35" -q:v $q -pix_fmt yuvj420p "img/$n.jpg"
    [ "$(stat -f %z "img/$n.jpg")" -le 700000 ] && break
  done
done
ls -l img/F1-*.jpg img/grip-sheet.jpg
