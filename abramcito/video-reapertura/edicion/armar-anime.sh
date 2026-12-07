#!/bin/bash
# Arma la parte anime (v3): tomas con labios ajustados a la voz final (carpeta tomas/ls) y efectos. Uso: bash armar-anime.sh
set -e
T=../tomas; S=../tomas/ls; V=${VZ:-audio}; O=${OUT:-/tmp/claude-0/s/658492208400/scratchpad/anime2}; mkdir -p $O
VF="scale=1080:1920,fps=30"
AO="-ar 48000 -ac 2"
# clip <nombre> <video> <inicio> <fin> <filtro_video_extra> <filtro_audio_complejo que termina en [a]> [entradas de audio...]
clip(){ n=$1; v=$2; s=$3; e=$4; xv=$5; fa=$6; shift 6; ins=""; for a in "$@"; do ins="$ins -i $a"; done
  d=$(python3 -c "print($e-$s)")
  ffmpeg -v error -y -ss $s -to $e -i $v $ins -filter_complex "[0:v]${VF}${xv},setsar=1[v];${fa};[a]apad=whole_dur=$d,atrim=0:$d[ao]" -map "[v]" -map "[ao]" -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a pcm_s16le $AO $O/$n.mov; }
# 1 Abram: ¿Dónde estoy? (voz clonada, ya dentro de la toma)
clip c1 $S/t1.mp4 0.5 2.95 "" "[0:a]volume=1.0[a]"
# 2 Marco: Soldados... hemos conquistado imperios (plano abierto)
clip c2 $T/t2.mp4 0 3.04 "" "[1:a]volume=1.0[a]" $V/m2.mp3
# 3a Marco: Ahora...
clip c3a $S/t3.mp4 0 0.95 "" "[0:a]volume=1.0[a]"
# 3b ¡conquistaremos el come todo! (acercamiento) + golpe + grito de soldados
clip c3b $S/t3.mp4 1.45 4.0 ",scale=iw*1.12:ih*1.12,crop=1080:1920" "[0:a]volume=1.0[m];[1:a]adelay=480:all=1,volume=0.9[s];[2:a]adelay=1500:all=1,volume=0.55[c];[m][s][c]amix=inputs=3:normalize=0[a]" $V/slam.mp3 $V/cheer.mp3
# 4 Abram: ¿El come todo...? ¿Aurelius?
clip c4 $S/n4.mp4 0.55 3.0 "" "[0:a]volume=1.0[a]"
# 5 Marco: La reapertura es el viernes once de diciembre. A las cinco.
clip c5 $S/t5.mp4 0.2 5.0 "" "[0:a]volume=1.0[m];[1:a]adelay=250:all=1,volume=0.8[s];[m][s]amix=inputs=2:normalize=0[a]" $V/thunk.mp3
# 6 Abram: El pozole...
clip c6 $S/n6.mp4 0.8 3.0 "" "[0:a]volume=1.0[a]"
# 7 casco (audio propio de la toma)
clip c7 $T/n8casco.mp4 0 1.7 "" "[0:a]volume=1.2[a]"
# 8 Marco: ¡Un intruso! + carga (plano abierto)
clip c8 $T/t7a.mp4 1.1 3.04 "" "[1:a]adelay=350:all=1,volume=1.1[m];[2:a]adelay=900:all=1,volume=0.8[s];[m][s]amix=inputs=2:normalize=0[a]" $V/m7.mp3 $V/charge.mp3
# 9 Abram: grito "¡Ay weeey!" con su voz. La boca abre a los 2.0 s de la toma: de ahí en adelante va en cámara lenta (2.4x) para que quepa el grito completo.
ffmpeg -v error -y -i $T/n7b.mp4 -i $V/grito.mp3 -filter_complex "[0:v]trim=1.25:2.25,setpts=PTS-STARTPTS,${VF},setsar=1[a0];[0:v]trim=2.25:3.04,setpts=(PTS-STARTPTS)*2.8,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:vsbmc=1,scale=1080:1920,setsar=1[a1];[a0][a1]concat=n=2:v=1:a=0,trim=0:3.2,setpts=PTS-STARTPTS[v];[1:a]atempo=1.15,adelay=800:all=1,volume=1.2,apad=whole_dur=3.2,atrim=0:3.2,afade=t=out:st=3.05:d=0.15[ao]" -map "[v]" -map "[ao]" -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a pcm_s16le $AO $O/c9.mov
# Mezcla final con dos buses: MARCO (salón: va con eco de piedra, lejano en los planos abiertos) y RESTO (Abram cerca, seco).
# El eco no se corta con la toma: la cola sigue sonando encima de la siguiente, como se oiría desde el escondite.
MAR=" c2 c3a c3b c5 c8 "; LEJ=" c2 c8 "
L=""; FV=""; FM=""; FA=""; PRE=""; i=0; for c in c1 c2 c3a c3b c4 c5 c6 c7 c8 c9; do L="$L -i $O/$c.mov"; FV="$FV[$i:v]"
  if [[ "$MAR" == *" $c "* ]]; then m="volume=1"; r="volume=0"; else m="volume=0"; r="volume=1"; fi
  if [[ "$LEJ" == *" $c "* ]]; then m="highpass=f=180,lowpass=f=3600,volume=0.8"; fi
  PRE="$PRE[$i:a]asplit[p$i][q$i];[p$i]$m[m$i];[q$i]$r[r$i];"; FM="$FM[m$i]"; FA="$FA[r$i]"; i=$((i+1)); done
ffmpeg -v error -y $L -stream_loop -1 -i $V/amb.mp3 -i $V/salon-ir.wav -filter_complex "${FV}concat=n=$i:v=1:a=0[v];${PRE}${FM}concat=n=$i:v=0:a=1,asplit[md][mw];${FA}concat=n=$i:v=0:a=1[rs];[mw][$((i+1)):a]afir=dry=1:wet=1[wet];[md]volume=0.6[dry];[wet]volume=${ECO:-0.9}[wv];[$i:a]volume=0.35[amb];[dry][wv][rs][amb]amix=inputs=4:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5[a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart ../anime-v3.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 ../anime-v3.mp4
