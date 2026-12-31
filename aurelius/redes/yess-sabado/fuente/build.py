import subprocess,json,os,shutil,cv2,numpy as np
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/';K='/tmp/claude-0/s/658492208400/scratchpad/karaoke/crudo/';Y='crudo/'
GA="eq=saturation=1.42:contrast=1.15:brightness=0.035:gamma=1.07,colorbalance=rs=.035:gs=.01:bs=-.02:rm=.02:bm=-.02:rh=.03:bh=-.03,vibrance=intensity=0.3,unsharp=5:5:0.75:3:3:0.3,vignette=PI/7"
GY="hqdn3d=2:2:4:4,eq=saturation=1.32:contrast=1.14:brightness=0.03:gamma=1.05,colorbalance=rs=.05:gs=.01:bs=-.05:rm=.03:bm=-.03,vibrance=intensity=0.25,unsharp=7:7:1.0:5:5:0.4,vignette=PI/3.2"
TP=1.06
VO=[('vA',16.7),('vB',25.15),('vC',37.2)]
o=dict(VO)
def W(f):return [dict(t=w['text'],s=w['start']/TP,e=w['end']/TP) for w in json.load(open('voz/'+f+'.json'))['words'] if w['type']=='word']
def at(f,i):return round(o[f]+W(f)[i]['s'],2)
# (fuente, inicio, vel, t0, t1, nombre, modo, crop)
def yc(z,cx,cy,w0=480,h0=864):  # recorte de ella con zoom
  w=int(w0/z);h=int(w*16/9)
  if h>h0:h=h0;w=int(h*9/16)
  x=int(min(max(cx*w0-w/2,0),w0-w));y=int(min(max(cy*h0-h/2,0),h0-h));return f"crop={w}:{h}:{x}:{y},"
P=[(Y+'y4.mp4',13.4,1,0,4.6,'hook','yess',yc(1.1,0.45,0.45)),
 (N+'4516.mov',3.0,0.8,4.6,9.6,'tv','track',''),
 (Y+'y1.mp4',12.9,1,9.6,13.6,'y1a','yess',yc(1.7,0.47,0.42)),(Y+'y1.mp4',16.9,1,13.6,18.2,'y1b','yess',yc(2.0,0.47,0.38)),
 (K+'k4117.mov',134.0,0.8,18.2,22.5,'escenario','',''),
 (N+'4514.mov',0.6,1.2,22.5,23.8,'letrero','',''),(N+'4520.mov',0.3,1.0,23.8,25.15,'neon','',''),
 (K+'k4121.mov',6.0,1.0,25.15,27.6,'karaoke1','',''),(K+'k4117.mov',30.0,1.0,27.6,at('vB',13)-0.1,'karaoke2','',''),
 (N+'4519.mov',0.8,0.9,at('vB',13)-0.1,30.9,'botella','',''),
 (Y+'y3.mp4',34.2,1,30.9,36.6,'remate','yess',yc(1.35,0.52,0.52)),
 (None,0,1,36.6,41.6,'cierre','negro','')]
DUR=41.6
TR={int(k):np.float32(v) for k,v in json.load(open('tv.json')).items()}
cap2=cv2.VideoCapture(Y+'y2.mp4')
def y2frame(t):
  cap2.set(cv2.CAP_PROP_POS_MSEC,t*1000);ok,f=cap2.read();f=f[300:552,:]
  f=cv2.resize(f,(1600,900),interpolation=cv2.INTER_CUBIC)
  f=f.astype(np.float32);g=f.mean(2,keepdims=True);f=g+(f-g)*1.3;f=(f-128)*1.1+138;return np.clip(f,0,255)
def comp(img,k,sl):
  Q=TR[max(0,min(149,k))];h,w=sl.shape[:2]
  M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),Q)
  wp=cv2.warpPerspective(sl,M,(1080,1920),flags=cv2.INTER_LINEAR)
  m=cv2.warpPerspective(np.ones((h,w),np.float32),M,(1080,1920));m=cv2.GaussianBlur(m,(5,5),1.2)[...,None]
  base=img.astype(np.float32);glow=cv2.GaussianBlur(wp,(0,0),18)*0.3
  return np.clip(base*(1-m)+(wp*0.97+base*0.03)*m+glow*(1-m)*0.6,0,255).astype(np.uint8)
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
for f,a,sp,t0,t1,nm,mode,cr in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if mode=='negro':
    cv2.imwrite('fr/blk.jpg',np.zeros((1920,1080,3),np.uint8))
    for j in range(n0,n1):shutil.copy('fr/blk.jpg',f'fr/f{j:05d}.jpg')
    os.remove('fr/blk.jpg');continue
  G=GY if mode=='yess' else GA
  vf=cr+f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30,{G}"
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.15),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg'],check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
  if mode=='track':
    for j in range(n0,n1):
      k=round((a+(j-n0)/30*sp-3.0)*30);p=f'fr/f{j:05d}.jpg'
      cv2.imwrite(p,comp(cv2.imread(p),k,y2frame(29.0+(j-n0)/30)),[cv2.IMWRITE_JPEG_QUALITY,95])
# letra estilo karaoke (palabras de la transcripción de su audio)
def lyr(si,src0,t0,t1,lines):
  ws=[w for w in json.load(open(f's{si}.json'))['words'] if w['type']=='word']
  out=[]
  for (a,b) in lines:  # rangos de tiempo de la fuente
    L=[dict(t=w['text'],s=round(t0+w['start']-src0,2),e=round(t0+w['end']-src0,2)) for w in ws if a<=w['start']<b]
    L=[x for x in L if x['s']<t1]
    if L:out.append(L)
  return out
LY=lyr(2,29.0,4.6,9.6,[(28.9,33),(34,38.5)])+lyr(1,12.9,9.6,18.2,[(12.9,16.9),(16.9,20.5)])+lyr(3,34.2,30.9,36.6,[(34.0,37.8),(37.8,40.5)])
subs=[]
def S(f,i0,i1,txt):
  w=W(f);subs.append([round(o[f]+w[i0]['s'],2),round(o[f]+(w[i1]['s'] if i1 is not None else w[-1]['e']+0.3),2),txt])
S('vA',0,3,'Ella es Yess.');S('vA',3,9,'Y este sábado 2 de enero,');S('vA',9,14,'canta en vivo en Aurelius…');S('vA',14,None,'desde las 7 de la noche.')
S('vB',0,7,'Y como es sábado, también hay karaoke:');S('vB',7,11,'la mesa que gane');S('vB',11,None,'se lleva una botella gratis.')
S('vC',0,2,'Llega temprano…');S('vC',2,None,'que aquí no se aparta mesa.')
EV=dict(yess=at('vA',2),fecha=at('vA',6),siete=at('vA',16),karaoke=at('vB',6),botella=at('vB',13),cierre=36.6)
json.dump(dict(dur=DUR,tl=[dict(n=p[5],t0=p[3],t1=p[4]) for p in P],vo=VO,subs=subs,ly=LY,ev=EV,nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')),EV);print([' '.join(w['t'] for w in L) for L in LY])
