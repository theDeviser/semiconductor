#!/bin/bash
# your video -> pictures the film reads.   you.sh "/path/to/you-conducting.mov"
set -e; o="$(cd "$(dirname "$0")/../.." && pwd)/out/you"; rm -rf "$o"; mkdir -p "$o"
ffmpeg -v error -i "$1" -an -vf "fps=30,scale=-2:'min(1080,ih)'" -q:v 2 "$o/%04d.jpg"; echo "$(ls "$o" | wc -l) pictures in $o"
