import subprocess,json
SEG=[(1.56,2.46),(3.80,6.58),(11.74,14.08),(14.52,17.68),(26.42,28.98),(33.04,36.94),(52.42,55.70),(68.76,70.72)]
HOOK=3.1;S0=6.6;T=[HOOK]
for a,b in SEG:T.append(T[-1]+(b-a))
TE=T[-1];CL=TE+1.69;FIN=CL+6.63;DUR=FIN+5.3
P='../promo/voz/'
inp=['-i','isoh.mp3','-i','s197.mp3','-i','iso197.mp3','-i','voz/fin.mp3','-i',P+'whoosh.mp3','-i',P+'boom.mp3']
f=[];f.append(f"[0]asplit={len(SEG)}"+''.join(f"[h{i}]" for i in range(len(SEG))))
for i,(a,b) in enumerate(SEG):
    d=b-a;f.append(f"[h{i}]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={d-0.04:.3f}:d=0.04,adelay={int(T[i]*1000)}:all=1[t{i}]")
f.append(''.join(f"[t{i}]" for i in range(len(SEG)))+f"amix={len(SEG)}:normalize=0,highpass=f=90,acompressor=threshold=0.06:ratio=3.5:attack=8:release=160:makeup=3.2,equalizer=f=3200:t=q:w=1.2:g=3,volume=1.6,alimiter=limit=0.92[talk]")
# canto: original + voz aislada subida
f.append(f"[1]atrim={S0}:{S0+DUR},asetpts=PTS-STARTPTS,volume=0.7[raw]")
f.append(f"[2]atrim={S0}:{S0+DUR},asetpts=PTS-STARTPTS,equalizer=f=2800:t=q:w=1.2:g=3,acompressor=threshold=0.05:ratio=3:attack=10:release=200:makeup=2.5,volume=1.7[iso]")
lo=0.085;e=(f"if(lt(t,{HOOK-0.25}),1,if(lt(t,{HOOK+0.15}),1-(1-{lo})*(t-{HOOK-0.25})/0.4,if(lt(t,{TE-0.2}),{lo},if(lt(t,{TE+0.3}),{lo}+(1-{lo})*(t-{TE-0.2})/0.5,if(lt(t,{FIN}),1,if(lt(t,{FIN+0.5}),1-0.72*(t-{FIN})/0.5,0.28))))))")
f.append(f"[raw][iso]amix=2:normalize=0,alimiter=limit=0.9,volume=eval=frame:volume='{e}',afade=t=in:d=0.08,afade=t=out:st={FIN+2.4}:d=1.0[song]")
f.append(f"[3]adelay={int((FIN+0.35)*1000)}:all=1,volume=1.7[vo]")
ws=[HOOK-0.2,TE-0.2,FIN-0.2];f.append("[4]asplit=3[w0][w1][w2]")
for i,w in enumerate(ws):f.append(f"[w{i}]adelay={int(w*1000)}:all=1,volume=0.35[x{i}]")
f.append(f"[5]asplit=2[b0][b1];[b0]adelay={int(CL*1000)}:all=1,volume=0.4[y0];[b1]adelay={int(FIN*1000)}:all=1,volume=0.45[y1]")
f.append(f"[talk][song][vo][x0][x1][x2][y0][y1]amix=8:normalize=0,alimiter=limit=0.95,atrim=0:{DUR}[a]")
subprocess.run(['ffmpeg','-v','error','-y']+inp+['-filter_complex',';'.join(f),'-map','[a]','-c:a','pcm_s16le','mezcla.wav'],check=True)
