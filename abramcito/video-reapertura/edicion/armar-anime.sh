#!/bin/bash
# Arma la parte anime (v2): cortes, voces unificadas y efectos. Uso: bash armar-anime.sh
set -e
T=../tomas; V=${VZ:-audio}; O=${OUT:-/tmp/claude-0/s/658492208400/scratchpad/anime2}; mkdir -p $O
VF="scale=1080:1920,fps=30"
AO="-ar 48000 -ac 2"
# clip <nombre> <video> <inicio> <fin> <filtro_video_extra> <filtro_audio_complejo que termina en [a]> [entradas de audio...]
clip(){ n=$1; v=$2; s=$3; e=$4; xv=$5; fa=$6; shift 6; ins=""; for a in "$@"; do ins="$ins -i $a"; done
  d=$(python3 -c "print($e-$s)")
  ffmpeg -v error -y -ss $s -to $e -i $v $ins -filter_complex "[0:v]${VF}${xv},setsar=1[v];${fa};[a]apad=whole_dur=$d,atrim=0:$d[ao]" -map "[v]" -map "[ao]" -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a pcm_s16le $AO $O/$n.mov; }
# 1 Abram: ¿Dónde estoy?
clip c1 $T/t1.mp4 0.5 2.95 "" "[1:a]atrim=0.5:2.95,asetpts=PTS-STARTPTS,volume=1.6[a]" $V/t1-ab.mp3
# 2 Marco: Soldados... hemos conquistado imperios
clip c2 $T/t2.mp4 0 3.04 "" "[1:a]volume=1.0[a]" $V/m2.mp3
# 3a Marco: Ahora...
clip c3a $T/t3.mp4 0 0.95 "" "[1:a]atrim=0:0.5,adelay=150:all=1[a]" $V/m3.mp3
# 3b ¡conquistaremos el come todo! (acercamiento) + golpe + grito de soldados
clip c3b $T/t3.mp4 1.45 4.0 ",scale=iw*1.12:ih*1.12,crop=1080:1920" "[1:a]atrim=0.5:3.04,asetpts=PTS-STARTPTS,adelay=120:all=1[m];[2:a]adelay=480:all=1,volume=0.9[s];[3:a]adelay=1500:all=1,volume=0.55[c];[m][s][c]amix=inputs=3:normalize=0[a]" $V/m3.mp3 $V/slam.mp3 $V/cheer.mp3
# 4 Abram: ¿El come todo...? ¿Aurelius?
clip c4 $T/n4.mp4 0.7 3.0 "" "[1:a]atrim=0.7:3.0,asetpts=PTS-STARTPTS,volume=1.6[a]" $V/n4-ab.mp3
# 5 Marco: La reapertura es el viernes once de diciembre. A las cinco.
clip c5 $T/t5.mp4 0.2 5.0 "" "[1:a]atempo=0.96,adelay=420:all=1[m];[2:a]adelay=250:all=1,volume=0.8[s];[m][s]amix=inputs=2:normalize=0[a]" $V/m5.mp3 $V/thunk.mp3
# 6 Abram: El pozole...
clip c6 $T/n6.mp4 0.9 3.0 "" "[1:a]atrim=0.9:3.0,asetpts=PTS-STARTPTS,volume=1.6[a]" $V/n6-ab.mp3
# 7 casco (audio propio de la toma)
clip c7 $T/n8casco.mp4 0 1.7 "" "[0:a]volume=1.2[a]"
# 8 Marco: ¡Un intruso! + carga
clip c8 $T/t7a.mp4 1.1 3.04 "" "[1:a]adelay=350:all=1,volume=1.1[m];[2:a]adelay=900:all=1,volume=0.8[s];[m][s]amix=inputs=2:normalize=0[a]" $V/m7.mp3 $V/charge.mp3
# 9 Abram: ¡Ay wey! (grito original de la toma)
clip c9 $T/n7b.mp4 1.25 3.04 "" "[0:a]volume=1.3[a]"
L=""; F=""; i=0; for c in c1 c2 c3a c3b c4 c5 c6 c7 c8 c9; do L="$L -i $O/$c.mov"; F="$F[$i:v][$i:a]"; i=$((i+1)); done
ffmpeg -v error -y $L -stream_loop -1 -i $V/amb.mp3 -filter_complex "${F}concat=n=$i:v=1:a=1[v][d];[$i:a]volume=0.35[amb];[d][amb]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5[a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart ../anime-v2.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 ../anime-v2.mp4
