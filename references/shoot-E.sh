#!/bin/zsh
# Кадры направления E: ./shoot-E.sh ширина высота dpr кадр...   (OUT=имя, EXTRA='&cam=x,y,z,tx,ty,tz,fov' — осмотр; без OUT пишет в img/)
cd "$(dirname "$0")"; W=${1:-1280}; H=${2:-720}; D=${3:-1}; [[ $# -gt 3 ]] && shift 3 || shift $#; T=../.cache/refs-E; mkdir -p $T img; PW=$((W*D)); PH=$((H*D))
bun build src/E.js --outfile $T/scene.js --minify >/dev/null || exit 1
print -r -- '<!doctype html><meta charset=utf-8><style>*{margin:0}body{background:#000;overflow:hidden}canvas{display:block}</style><body><script src="scene.js"></script>' > $T/scene.html
for s in ${@:-0 1 hero ruins}; do
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=$PWD/$T/chrome --use-angle=metal --hide-scrollbars --force-device-scale-factor=1 --window-size=$PW,$((PH+120)) --virtual-time-budget=9000 --enable-logging=stderr --screenshot=$PWD/$T/frame.png "file://$PWD/$T/scene.html?shot=$s&dpr=$D&w=$W&h=$H$EXTRA" 2>&1 | grep -E "CONSOLE|SHADER|ERROR: " | sed 's/.*CONSOLE[^"]*//;s/, source:.*//'
 O=img/E-$s.jpg; [[ -n $OUT ]] && O=$T/$OUT-$s.jpg; ffmpeg -loglevel error -y -i $T/frame.png -vf "crop=${PW}:${PH}:0:0,scale=${W}:${H}:flags=lanczos" -q:v ${QV:-3} -pix_fmt yuvj444p $O
done
