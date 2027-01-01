#!/bin/bash
# pictures + sound -> mp4.   join.sh folder "Name.mp4" [crf] [most bits a second]. The folder and the film are both in media/trailer/out
cd "$(dirname "$0")/../../out"; ffmpeg -y -v error -framerate 30 -start_number 0 -i $1/%04d.jpg -i mix.wav -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset medium -crf ${3:-18} -maxrate ${4:-10M} -bufsize 15M -profile:v high -level 4.2 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -ar 48000 -movflags +faststart -metadata title="Semiconductor" "$2"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of compact "$2"
