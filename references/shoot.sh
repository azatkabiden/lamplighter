#!/bin/zsh
# Собирает сцену и снимает кадры: ./shoot.sh [ширина высота dpr]
cd "$(dirname "$0")"; W=${1:-1280}; H=${2:-720}; D=${3:-1}; T=../.cache/refs; mkdir -p $T img
bun build src/scene.js --outfile $T/scene.js --minify >/dev/null || exit 1
print -r -- '<!doctype html><meta charset=utf-8><style>*{margin:0}body{background:#000;overflow:hidden}canvas{display:block}</style><body><script src="scene.js"></script>' > $T/scene.html
for s in ${=STY:-A B C}; do for l in 0 1; do
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=$PWD/$T/chrome --use-angle=metal --hide-scrollbars --force-device-scale-factor=1 --window-size=$W,$((H+120)) --virtual-time-budget=9000 --enable-logging=stderr --screenshot=$PWD/$T/$s$l.png "file://$PWD/$T/scene.html?s=$s&l=$l&dpr=$D&w=$W&h=$H" 2>&1 | grep -iE "CONSOLE"; ffmpeg -loglevel error -y -i $T/$s$l.png -vf crop=$W:$H:0:0 -q:v 2 -pix_fmt yuvj444p img/$s$l.jpg
done; done
