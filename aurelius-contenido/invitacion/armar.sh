#!/bin/bash
# Arma el video de la invitación. Uso: V=<carpeta con cuadros/ y sonido.wav> SALIDA=Aurelius-Invitacion.mp4 bash armar.sh
set -e
: "${V:?falta V}"; SALIDA="${SALIDA:-Aurelius-Invitacion.mp4}"; D=13.5; AQUI="$(cd "$(dirname "$0")" && pwd)"
ffmpeg -v error -y -i "$AQUI/voz/i1.mp3" -i "$AQUI/voz/i2.mp3" -i "$AQUI/voz/i3.mp3" -filter_complex "
[0]adelay=1100:all=1[a];[1]adelay=5300:all=1[b];[2]adelay=10350:all=1[c];
[a][b][c]amix=inputs=3:normalize=0,apad=whole_dur=$D,highpass=f=70,
acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=3,
aecho=0.85:0.35:70|140:0.22|0.12,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=stereo[v]" -map "[v]" -t $D "$V/voz.wav"
ffmpeg -v error -y -i "$V/voz.wav" -i "$V/sonido.wav" -filter_complex "
[0]asplit=2[v1][v2];[1]volume=0.6[m];[m][v2]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=350[md];
[v1][md]amix=inputs=2:normalize=0,alimiter=limit=0.89,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]" -map "[o]" -t $D "$V/mezcla.wav"
ffmpeg -v error -y -framerate 30 -i "$V/cuadros/c_%04d.jpg" -i "$V/mezcla.wav" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 256k -movflags +faststart -t $D "$SALIDA"
echo "Listo: $SALIDA"
