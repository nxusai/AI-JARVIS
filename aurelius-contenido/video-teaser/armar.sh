#!/bin/bash
# Arma el teaser: voz + música (mezcladas APARTE) y luego se unen con los cuadros.
# Uso: V=<carpeta de trabajo con cuadros/, voz/l1..l4.mp3 y musica.wav> SALIDA=Aurelius-Teaser.mp4 bash armar.sh
set -e
: "${V:?falta V}"; SALIDA="${SALIDA:-Aurelius-Teaser.mp4}"
# 1) voz: cada línea en su segundo, limpia, comprimida, con algo de sala, a -15 LUFS ANTES de mezclar
ffmpeg -v error -y -i "$V/voz/l1.mp3" -i "$V/voz/l2.mp3" -i "$V/voz/l3.mp3" -i "$V/voz/l4.mp3" -filter_complex "
[0]adelay=250:all=1[a];[1]adelay=3150:all=1[b];[2]adelay=5450:all=1[c];[3]adelay=10900:all=1[d];
[a][b][c][d]amix=inputs=4:normalize=0,apad=whole_dur=16.5,highpass=f=70,
acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=3,
aecho=0.85:0.35:70|140:0.22|0.12,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=stereo[v]" -map "[v]" -t 16.5 "$V/voz.wav"
# 2) mezcla: la música se agacha cuando habla la voz; limitador y volumen de redes
ffmpeg -v error -y -i "$V/voz.wav" -i "$V/musica.wav" -filter_complex "
[0]asplit=2[v1][v2];[1]volume=0.62[m];
[m][v2]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=350[md];
[v1][md]amix=inputs=2:normalize=0,alimiter=limit=0.89,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]" -map "[o]" -t 16.5 "$V/mezcla.wav"
# 3) video + audio
ffmpeg -v error -y -framerate 30 -i "$V/cuadros/c_%04d.jpg" -i "$V/mezcla.wav" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 256k -movflags +faststart -t 16.5 "$SALIDA"
echo "Listo: $SALIDA"
