#!/bin/zsh
# Собирает сцену A2 и снимает кадры.
#   ./shoot-A2.sh                       четыре кадра 1920×1080 в img/A2-*.jpg
#   ./shoot-A2.sh "view=hero"           черновик модели в .cache/refs-A2/
#   ./shoot-A2.sh "shots=0,hero"        черновик кадров 1280×720 в .cache/refs-A2/
cd "$(dirname "$0")"; T=$PWD/../.cache/refs-A2; mkdir -p $T img
bun build src/A2.js --outfile $T/A2.js --minify >/dev/null || exit 1
if [[ -n $1 ]]; then bun src/A2/shoot.mjs $T "$1"; exit; fi
bun src/A2/shoot.mjs $T "shots=0,hero,1,ruins&w=1920&h=1080&dpr=2" 600 || exit 1
for s in 0 1 hero ruins; do q=3
  while :; do ffmpeg -loglevel error -y -i $T/$s.png -vf scale=1920:1080:flags=lanczos -q:v $q -pix_fmt yuvj444p img/A2-$s.jpg; (( $(stat -f%z img/A2-$s.jpg) < 700000 || q > 9 )) && break; (( q++ )); done
done
