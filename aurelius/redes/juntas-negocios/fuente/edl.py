import subprocess,json,os,shutil,cv2,numpy as np
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/'
I="/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4"
G="eq=saturation=1.42:contrast=1.15:brightness=0.035:gamma=1.07,colorbalance=rs=.035:gs=.01:bs=-.02:rm=.02:bm=-.02:rh=.03:bh=-.03,vibrance=intensity=0.3,unsharp=5:5:0.75:3:3:0.3,vignette=PI/7"
TP=1.07
VO=[('v1',0.2),('v2',3.85),('v3',7.85),('v4',12.6),('v5',17.55),('v6',23.6),('v7',27.2),('v8',31.0),('v9',37.4)]
o=dict(VO)
def W(f):return [dict(t=w['text'],s=w['start']/TP,e=w['end']/TP) for w in json.load(open('voz/'+f+'.json'))['words'] if w['type']=='word']
def at(f,i):return round(o[f]+W(f)[i]['s'],2)
CLIC=at('v2',0)-0.1
# (fuente, inicio, velocidad, t0, t1, nombre, extra)
P=[(N+'4516.mov',3.0,0.8,0,4.6,'tv1','track'),
 (N+'4515.mov',0.5,1.2,4.6,at('v2',5)-0.05,'entrada',''),(N+'4514.mov',0.4,1.3,at('v2',5)-0.05,7.85,'letrero',''),
 (N+'4518.mov',0.3,0.9,7.85,10.3,'salon',''),(N+'4516.mov',8.6,0.9,10.3,12.6,'mesas',''),
 (N+'4517.mov',0.0,0.9,12.6,15.0,'pantalla',''),(N+'4517.mov',2.2,0.9,15.0,16.4,'pantalla2',''),(N+'4518.mov',5.6,1.0,16.4,17.55,'pantalla3',''),
 (I,142.6,0.5,17.55,19.6,'mesa','crop'),(I,151.2,0.6,19.6,21.0,'malteadas','crop'),(I,144.0,0.4,21.0,22.3,'mesa2','crop'),(I,195.3,0.5,22.3,23.6,'mollete','crop'),
 (N+'4521.mov',5.2,1.0,23.6,27.2,'atrium',''),
 (N+'4519.mov',0.8,1.0,27.2,29.1,'barra',''),(N+'4520.mov',0.2,1.0,29.1,31.0,'neon','')]
w8=W('v8');L=[0,3,4,7,9];names=['juntas','capacit','present','entrev','comidas']
src8=[(N+'4518.mov',1.5,1.1),(N+'4516.mov',0.0,1.1),(N+'4517.mov',4.0,1.1),(N+'4520.mov',3.0,1.1),(N+'4518.mov',4.5,1.1)]
for k in range(5):
  t0=31.0 if k==0 else round(o['v8']+w8[L[k]]['s']-0.05,2);t1=round(o['v8']+w8[L[k+1]]['s']-0.05,2) if k<4 else 37.4
  P.append(src8[k]+(t0,t1,names[k],''))
P+= [(N+'4518.mov',2.0,0.8,37.4,39.4,'cierre0',''),(N+'4516.mov',4.0,0.6,39.4,41.9,'tv2','track'),(N+'4516.mov',8.0,1,41.9,45.5,'fin','freeze')]
DUR=45.5
TR={int(k):np.float32(v) for k,v in json.load(open('tv.json')).items()}
SL={s:cv2.imread(f'slide_{s}.png') for s in ['s1','s2','s3']}
def comp(img,k,slide,flash=0):
  Q=TR[max(0,min(149,k))];h,w=SL[slide].shape[:2]
  M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),Q)
  sl=SL[slide].astype(np.float32)*0.93
  if flash>0:sl=sl*(1-flash)+255*flash
  wp=cv2.warpPerspective(sl,M,(1080,1920),flags=cv2.INTER_LANCZOS4)
  m=cv2.warpPerspective(np.ones((h,w),np.float32),M,(1080,1920));m=cv2.GaussianBlur(m,(5,5),1.2)[...,None]
  base=img.astype(np.float32);glow=cv2.GaussianBlur(wp,(0,0),18)*0.25
  out=base*(1-m)+(wp*0.97+base*0.03)*m+glow*(1-m)*0.6
  return np.clip(out,0,255).astype(np.uint8)
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
for f,a,sp,t0,t1,nm,mode in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if mode=='freeze':
    shutil.copy(f'fr/f{n0-1:05d}.jpg','fr/frz.jpg')
    for j in range(n0,n1):shutil.copy('fr/frz.jpg',f'fr/f{j:05d}.jpg')
    os.remove('fr/frz.jpg');continue
  vf=("crop=394:700:73:130," if mode=='crop' else "")+f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30,{G}"
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.1),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg'],check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
  if mode=='track':
    for j in range(n0,n1):
      t=j/30;k=round((a+(j-n0)/30*sp-3.0)*30)
      if nm=='tv1':s='s1' if t<CLIC else 's2';fl=max(0,1-(t-CLIC)/0.2) if t>=CLIC else 0
      else:s='s3';fl=max(0,1-(t-t0)/0.25)
      p=f'fr/f{j:05d}.jpg';cv2.imwrite(p,comp(cv2.imread(p),k,s,fl),[cv2.IMWRITE_JPEG_QUALITY,95])
# freeze final con s3 (último cuadro ya compuesto)
subs=[]
def S(f,i0,i1,txt,end=None):
  w=W(f);subs.append([round(o[f]+w[i0]['s'],2),round(o[f]+(w[i1]['s'] if i1 is not None else (end or w[-1]['e']+0.25)),2),txt])
S('v1',0,7,'¿Otra junta en la sala de siempre…');S('v1',7,None,'con el café de siempre?')
S('v2',0,5,'Este año, cambia de sede.');S('v2',5,None,'Bienvenido a Aurelius.')
S('v3',2,7,'Un salón amplio y cómodo,');S('v3',7,None,'lejos del ruido de la oficina.')
S('v4',2,4,'Pantallas grandes,');S('v4',4,None,'para que hasta el de hasta atrás vea las gráficas.')
S('v5',2,6,'Desayuno, comida y café…');S('v5',6,None,'para que nadie se duerma en la presentación.')
S('v6',2,4,'¿Llamada urgente?');S('v6',4,None,'Para eso está el Atrium.')
S('v7',3,6,'Cerrar el trato…');S('v7',6,None,'y celebrarlo en la barra.')
S('v9',0,9,'Cotiza tu junta en el formulario de nuestro perfil.');S('v9',10,None,'Aquí los acuerdos se cierran con buen sabor.')
CH=[(at('v3',0),'01','LA SALA'),(at('v4',0),'02','LAS PANTALLAS'),(at('v5',0),'03','EL MENÚ'),(at('v6',0),'04','LA LLAMADA'),(at('v7',1),'05','EL CIERRE')]
WORDS=[]
for k in range(5):
  t0=round(o['v8']+w8[L[k]]['s'],2);t1=round(o['v8']+w8[L[k+1]]['s'],2) if k<4 else 37.3
  WORDS.append([t0,t1,['JUNTAS DE TRABAJO','CAPACITACIONES','PRESENTACIONES CON CLIENTES','ENTREVISTAS','COMIDAS DE EQUIPO'][k]])
json.dump(dict(dur=DUR,tl=[dict(n=p[5],t0=p[3],t1=p[4]) for p in P],vo=VO,subs=subs,ch=CH,words=WORDS,clic=CLIC,cta=at('v9',0),tv2=39.4,fin=41.9,nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')),CLIC,CH,WORDS)
