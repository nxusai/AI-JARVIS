#!/bin/bash
# Une el video real de Abramcito con la parte anime (primer corte). Uso: bash unir.sh
# HOY = video grabado el 6 dic (Drive: "Aurelius Video 1.mp4"); AP = video de la primera inauguración.
set -e
HOY=${HOY:-/tmp/claude-0/s/658492208400/scratchpad/hoy/v1.mp4}; AP=${AP:-/tmp/claude-0/s/658492208400/scratchpad/crudo/apertura.mov}
O=${OUT:-/tmp/claude-0/s/658492208400/scratchpad/union}; mkdir -p $O
VF="scale=1080:1920,fps=30,setsar=1"; EN="-c:v libx264 -crf 16 -pix_fmt yuv420p -c:a pcm_s16le -ar 48000 -ac 2"
# v <nombre> <fuente> <inicio> <fin> [filtro extra]  -> trozo de video sin audio
v(){ ffmpeg -v error -y -ss $3 -to $4 -i $2 -an -vf "${5}${VF}" -c:v libx264 -crf 16 -pix_fmt yuv420p $O/$1.mp4; }
RC="scale=iw*1.6:ih*1.6,crop=1080:1920:(iw-1080)/2:40,eq=saturation=1.15:contrast=1.05,vignette=PI/5,"   # recuerdo: acerca (tapa subtítulos viejos) y viñeta
# 1 coche + recuerdos de la inauguración (su voz sigue encima)
v a1 $HOY 0 2.25; v a2 $AP 207.0 208.15 "$RC"; v a3 $AP 232.0 233.7 "$RC"; v a4 $HOY 5.1 7.72
# 2 llegada (Charger) 3 camina + lona 4 levanta la lona
v b1 $HOY 30.2 31.7; v c1 $HOY 50.1 51.5; v c2 $HOY 56.0 58.1; v d1 $HOY 61.28 66.4
# 6 regreso y cierre
v f1 $HOY 73.2 78.95; v g1 $HOY 68.0 69.5
printf "file a1.mp4\nfile a2.mp4\nfile a3.mp4\nfile a4.mp4\nfile b1.mp4\nfile c1.mp4\nfile c2.mp4\nfile d1.mp4\n" > $O/A.txt
ffmpeg -v error -y -f concat -i $O/A.txt -c copy $O/A-v.mp4
# audio de la parte A: voz del coche 0-7.72, ambiente de la llegada, voz 50.1-53.6, voz 61.28-66.4
ffmpeg -v error -y -i $HOY -i audio/whoosh.mp3 -filter_complex "[0:a]atrim=0:7.72,asetpts=PTS-STARTPTS[x1];[0:a]atrim=30.2:31.7,asetpts=PTS-STARTPTS,volume=0.6[x2];[0:a]atrim=50.1:53.6,asetpts=PTS-STARTPTS[x3];[0:a]atrim=61.28:66.4,asetpts=PTS-STARTPTS[x4];[x1][x2][x3][x4]concat=n=4:v=0:a=1,loudnorm=I=-15:TP=-1.5[v];[1:a]adelay=17400:all=1,volume=0.9[w];[v][w]amix=inputs=2:normalize=0:duration=first[a]" -map "[a]" -ar 48000 -ac 2 $O/A-a.wav
ffmpeg -v error -y -i $O/A-v.mp4 -i $O/A-a.wav -filter_complex "[0:v]fade=t=out:st=17.52:d=0.2:color=white[v]" -map "[v]" -map 1:a $EN $O/A.mov
# anime con destello de entrada y salida
ffmpeg -v error -y -i ../anime-v3.mp4 -filter_complex "[0:v]fade=t=in:st=0:d=0.25:color=white,fade=t=out:st=25.05:d=0.2:color=white[v]" -map "[v]" -map 0:a $EN $O/B.mov
# regreso + cierre
printf "file f1.mp4\nfile g1.mp4\n" > $O/C.txt; ffmpeg -v error -y -f concat -i $O/C.txt -c copy $O/C-v.mp4
ffmpeg -v error -y -i $HOY -i audio/slam.mp3 -filter_complex "[0:a]atrim=73.2:78.95,asetpts=PTS-STARTPTS,loudnorm=I=-15:TP=-1.5,apad=whole_dur=7.25[v];[1:a]adelay=5750:all=1,volume=0.8[s];[v][s]amix=inputs=2:normalize=0:duration=first[a]" -map "[a]" -ar 48000 -ac 2 $O/C-a.wav
ffmpeg -v error -y -i $O/C-v.mp4 -i $O/C-a.wav -filter_complex "[0:v]fade=t=in:st=0:d=0.25:color=white[v]" -map "[v]" -map 1:a $EN $O/C.mov
ffmpeg -v error -y -i $O/A.mov -i $O/B.mov -i $O/C.mov -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart ../union-v1.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 ../union-v1.mp4
