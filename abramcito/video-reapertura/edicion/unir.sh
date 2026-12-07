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
v b1 $HOY 30.2 31.7; v c1 $HOY 50.1 51.5; v c2 $HOY 56.0 58.1; v d1 $HOY 61.28 65.6
# 5 entra, mira confundido y GOLPE DE MEMORIA: acercamiento acelerado a su cabeza + destello (de 71.2 a 72.25)
ffmpeg -v error -y -ss 69.25 -to 72.25 -i $HOY -an -vf "fps=30,scale=w='2*trunc(540*(1+3.5*pow(max(0\\,(t-1.5)/1.5)\\,2.2)))':h='2*trunc(960*(1+3.5*pow(max(0\\,(t-1.5)/1.5)\\,2.2)))':eval=frame,crop=1080:1920:'1080*((1+3.5*pow(max(0\\,(t-1.5)/1.5)\\,2.2))-1)*(0.61-0.12*clip((t-1.5)/1.1\\,0\\,1))':'1920*((1+3.5*pow(max(0\\,(t-1.5)/1.5)\\,2.2))-1)*0.455',eq=brightness='0.35*pow(max(0\\,(t-1.5)/1.5)\\,2)':saturation='1+0.8*max(0\\,(t-1.5)/1.5)':eval=frame,setsar=1" -c:v libx264 -crf 16 -pix_fmt yuv420p $O/e1.mp4
# 6 regreso y cierre
v f1 $HOY 73.2 78.95; v g1 $HOY 68.0 69.5
printf "file a1.mp4\nfile a2.mp4\nfile a3.mp4\nfile a4.mp4\nfile b1.mp4\nfile c1.mp4\nfile c2.mp4\nfile d1.mp4\nfile e1.mp4\n" > $O/A.txt
ffmpeg -v error -y -f concat -i $O/A.txt -c copy $O/A-v.mp4
# audio de la parte A: voz del coche 0-7.72, ambiente de la llegada, voz 50.1-53.6, voz 61.28-66.4
ffmpeg -v error -y -i $HOY -i audio/whoosh.mp3 -i audio/slam.mp3 -filter_complex "[0:a]atrim=0:7.72,asetpts=PTS-STARTPTS[x1];[0:a]atrim=30.2:31.7,asetpts=PTS-STARTPTS,volume=0.6[x2];[0:a]atrim=50.1:53.6,asetpts=PTS-STARTPTS[x3];[0:a]atrim=61.28:65.6,asetpts=PTS-STARTPTS[x4];[0:a]atrim=69.25:72.25,asetpts=PTS-STARTPTS,volume=0.5[x5];[x1][x2][x3][x4][x5]concat=n=5:v=0:a=1,loudnorm=I=-15:TP=-1.5[v];[1:a]adelay=18400:all=1,volume=1.0[w];[2:a]adelay=19400:all=1,volume=0.7[k];[v][w][k]amix=inputs=3:normalize=0:duration=first[a]" -map "[a]" -ar 48000 -ac 2 $O/A-a.wav
ffmpeg -v error -y -i $O/A-v.mp4 -i $O/A-a.wav -filter_complex "[0:v]fade=t=out:st=19.88:d=0.16:color=white[v]" -map "[v]" -map 1:a $EN $O/A.mov
FO=$(python3 -c "print($(ffprobe -v error -show_entries format=duration -of csv=p=0 ../anime-v4.mp4)-0.2)")
# anime con destello de entrada y salida
ffmpeg -v error -y -i ../anime-v4.mp4 -filter_complex "[0:v]fade=t=in:st=0:d=0.25:color=white,fade=t=out:st=${FO}:d=0.2:color=white[v]" -map "[v]" -map 0:a $EN $O/B.mov
# regreso + cierre
printf "file f1.mp4\nfile g1.mp4\n" > $O/C.txt; ffmpeg -v error -y -f concat -i $O/C.txt -c copy $O/C-v.mp4
ffmpeg -v error -y -i $HOY -i audio/slam.mp3 -filter_complex "[0:a]atrim=73.2:78.95,asetpts=PTS-STARTPTS,loudnorm=I=-15:TP=-1.5,apad=whole_dur=7.25[v];[1:a]adelay=5750:all=1,volume=0.8[s];[v][s]amix=inputs=2:normalize=0:duration=first[a]" -map "[a]" -ar 48000 -ac 2 $O/C-a.wav
ffmpeg -v error -y -i $O/C-v.mp4 -i $O/C-a.wav -filter_complex "[0:v]fade=t=in:st=0:d=0.25:color=white[v]" -map "[v]" -map 1:a $EN $O/C.mov
ffmpeg -v error -y -i $O/A.mov -i $O/B.mov -i $O/C.mov -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart $O/sin-musica.mp4
# MÚSICA: real (juguetona) 0-20 s, anime (épica romana) hasta el destello, cierre. Baja sola cuando alguien habla (sidechain).
TA=20.04; DB=$(ffprobe -v error -show_entries format=duration -of csv=p=0 ../anime-v4.mp4); TC=$(python3 -c "print($TA+$DB)")
# anime: parte sigilosa (0-12 s de la pieza) + repetición 6-12 s + parte de acción desde que cae el casco (18.3 s del anime) hasta el destello
AC=$(python3 -c "print(12+$DB-18.3)")
ffmpeg -v error -y -i $O/sin-musica.mp4 -i audio/musica-real.mp3 -i audio/musica-anime.mp3 -i audio/musica-cierre.mp3 -filter_complex "[1:a]atrim=0:20.0,asetpts=PTS-STARTPTS,afade=t=in:d=0.3,volume=0.5[a];[2:a]asplit=3[b1][b2][b3];[b1]atrim=0:12.15,asetpts=PTS-STARTPTS[q1];[b2]atrim=6:12.3,asetpts=PTS-STARTPTS[q2];[b3]atrim=12:$AC,asetpts=PTS-STARTPTS[q3];[q1][q2]acrossfade=d=0.15[q12];[q12][q3]acrossfade=d=0.15,afade=t=in:d=0.2,volume=0.6,adelay=${TA}s:all=1[b];[3:a]afade=t=in:d=0.1,volume=0.8,adelay=52250:all=1[c];[a][b][c]amix=inputs=3:normalize=0[m];[0:a]asplit[v1][v2];[m][v1]sidechaincompress=threshold=0.012:ratio=10:attack=25:release=450[md];[v2][md]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5[o]" -map 0:v -map "[o]" -c:v copy -c:a aac -b:a 256k -movflags +faststart ../union-v4.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 ../union-v4.mp4
