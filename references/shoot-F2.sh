#!/bin/sh
# Вариант F2 «Богатый»: запекает модели и снимает пять кадров 1920×1080 (рендер вдвое крупнее).
set -e
cd "$(dirname "$0")"
OUT="$(cd .. && pwd)/.cache/refs-F2/out"
mkdir -p img
bun src/F2/bake.js
Z="w=1920&h=1080&dpr=2"
bun src/F2/shoot.js "out=F2-0&shot=0&$Z" "out=F2-1&shot=1&$Z" "out=F2-hero&shot=hero&$Z" "out=F2-ruins&shot=ruins&$Z" "out=F2-face&shot=face&$Z"
for n in F2-0 F2-1 F2-hero F2-ruins F2-face; do
  for q in 2 3 4 5 6 7 8; do
    ffmpeg -v error -y -i "$OUT/$n.png" -vf "scale=1920:1080:flags=lanczos,unsharp=3:3:0.35" -q:v $q -pix_fmt yuvj420p "img/$n.jpg"
    [ "$(stat -f %z "img/$n.jpg")" -le 700000 ] && break
  done
done
ls -l img/F2-*.jpg
