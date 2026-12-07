#!/bin/bash
# Baile de Aurelius (15 s) + letras del cierre desde el segundo 10.8. Sin música: la canción se pone en TikTok.
cd "$(dirname "$0")"
ffmpeg -v error -y -i baile-crudo.mp4 -loop 1 -t 15.04 -i cierre.png -f lavfi -t 15.04 -i anullsrc=r=44100:cl=stereo \
 -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30[v];[1:v]format=rgba,fade=t=in:st=10.8:d=0.6:alpha=1[t];[v][t]overlay=0:0:format=auto,format=yuv420p[o]" \
 -map "[o]" -map 2:a -c:v libx264 -crf 19 -preset medium -c:a aac -b:a 96k -shortest -movflags +faststart ../video-baile-aurelius-lunes-7.mp4
