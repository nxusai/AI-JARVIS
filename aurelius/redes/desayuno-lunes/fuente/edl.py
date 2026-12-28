import subprocess,json,os,shutil
I="/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4";DR="/tmp/claude-0/s/658492208400/scratchpad/dron/d85.mp4"
G="eq=saturation=1.12:contrast=1.05:gamma=0.98,colorbalance=rs=.05:gs=.01:bs=-.05,unsharp=5:5:0.5,noise=alls=7:allf=t"
# (archivo, desde, hasta, velocidad, recorte, nombre)
SEG=[(DR,72.0,74.0,1.0,'crop=1728:2160:1056:0','salon-vacio'),(DR,52.0,54.0,1.0,'crop=1728:2160:1056:0','fachada'),(I,146.0,147.9,1.0,'crop=540:675:0:60','encargada'),
 (I,142.6,143.25,0.51,'crop=540:675:0:150','mesa1'),(I,143.3,144.15,0.51,'crop=540:675:0:150','mesa2'),(I,144.2,144.8,0.51,'crop=540:675:0:150','mesa3'),(I,144.85,145.74,0.51,'crop=540:675:0:120','mesa4'),
 (I,151.08,153.55,0.6,'crop=540:675:0:140','malteadas'),(I,195.3,195.85,0.4,'crop=540:675:0:120','mollete'),(I,197.4,199.0,1.0,'crop=540:675:0:90','mordida'),(None,0,8.3,1,'','cierre')]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
n=0;tl=[]
for f,a,b,sp,cr,nm in SEG:
  d=(b-a)/sp;nf=round(d*30)
  if f:
    vf=f"{cr},scale=1080:1350:flags=lanczos,setpts=PTS/{sp},fps=30,{G}"
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(b-a),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n),'-q:v','2','fr/f%05d.jpg'],check=True)
    got=len(os.listdir('fr'))
    for j in range(got,n+nf):shutil.copy(f'fr/f{got-1:05d}.jpg',f'fr/f{j:05d}.jpg')
  else:
    for j in range(n,n+nf):shutil.copy(f'fr/f{n-1:05d}.jpg',f'fr/f{j:05d}.jpg')
  tl.append(dict(k='v' if f else 'k',n=nm,t0=round(n/30,4),t1=round((n+nf)/30,4)));n+=nf
json.dump(dict(tl=tl),open('tl.json','w'));print(n/30);[print(x) for x in tl]
