#!/bin/bash
# frames + sound -> mp4.   join.sh wide "Name.mp4" crf
cd "$(dirname "$0")/../../out"; ffmpeg -y -v error -framerate 30 -start_number 0 -i $1/%04d.jpg -ss 0.025 -i mix.wav -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset slow -crf ${3:-18} -maxrate 9M -bufsize 14M -profile:v high -level 4.2 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -ar 48000 -t 29.8 -movflags +faststart -metadata title="Semiconductor" "$2"
ls -la "$2"; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,bit_rate -of compact "$2"
