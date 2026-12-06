#!/bin/bash
# Mezcla voz + música y arma el video final. Antes: node tomarv.cjs cuadros && python musica.py
set -e
D=(1000 6400 12000 16100 19900 23700 28300 33100)
IN=""; FC=""; MX=""
for i in 1 2 3 4 5 6 7 8; do IN="$IN -i voz/v$i.mp3"; FC="$FC[$((i-1))]highpass=f=80,adelay=${D[$((i-1))]}|${D[$((i-1))]}[a$i];"; MX="$MX[a$i]"; done
ffmpeg -v error -y $IN -filter_complex "${FC}${MX}amix=inputs=8:normalize=0,apad=whole_dur=37,loudnorm=I=-15:TP=-1.5:LRA=7,aformat=channel_layouts=stereo:sample_rates=44100[v]" -map "[v]" -t 37 voz_mezcla.wav
ffmpeg -v error -y -i voz_mezcla.wav -i musica.wav -filter_complex "[0]asplit[v1][v2];[1]volume=0.5[m];[m][v1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=450[md];[v2][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=9,alimiter=limit=0.95[o]" -map "[o]" -t 37 -ar 44100 audio.wav
ffmpeg -v error -y -framerate 30 -i cuadros/c_%04d.jpg -i audio.wav -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -c:a aac -b:a 256k -t 37 -movflags +faststart Aurelius-Invitacion.mp4
