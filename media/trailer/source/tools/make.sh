#!/bin/bash
# make.sh phone | wide : every picture, then the film, in media/trailer/out. Leave "npx vite --config vite.config.mjs" running meanwhile.
cd "$(dirname "$0")"; O=../../out; mkdir -p $O; export SKIP=1; PY=${PYTHON:-python3}; 
if [ -f ../../original.mp4 ]; then $PY cheer.py || exit 1; else ffmpeg -v error -y -i ../../phone.mp4 -vn $O/mix.wav; fi   # no first film? Take the sound from the finished one
shoot() { f=$1; shift; P=(); for r in "$@"; do node shoot.mjs $f 1 $O/$f $r & P+=($!); done; wait "${P[@]}"; }
if [ "$1" = wide ]; then
  shoot wide "508 619" "934 1041"; node box.mjs $O/box.png; mkdir -p $O/original
  ffmpeg -v error -y -i ../../original.mp4 -vf "scale=in_range=tv:out_range=pc:in_color_matrix=bt709:out_color_matrix=bt601,format=yuvj444p" -q:v 1 -start_number 0 $O/original/%04d.jpg
  $PY wide.py && ./join.sh wide-film wide.mp4
else shoot tall "0 402" "403 780" "781 984" "985 1399"; ./join.sh tall phone.mp4; fi
