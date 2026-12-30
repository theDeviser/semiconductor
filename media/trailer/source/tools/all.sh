#!/bin/bash
# films the plates of the formats named, two stretches at a time, split at cuts. Picks up where it left off.
cd "$(dirname "$0")"; export SKIP=1; for f in "$@"; do D=../../out/plates/$f
( for r in "196 291" "292 479" ; do node shoot.mjs $f 1 $D $r plate 2>&1 | grep -E "each|Error"; done ) & ( for r in "671 893" "480 670"; do node shoot.mjs $f 1 $D $r plate 2>&1 | grep -E "each|Error"; done ) & wait; echo "$f plates done $(date)"; done
