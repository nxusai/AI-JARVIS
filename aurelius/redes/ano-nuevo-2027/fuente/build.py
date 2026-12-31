import subprocess,json,os,shutil
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/';K='/tmp/claude-0/s/658492208400/scratchpad/karaoke/crudo/'
I='/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4'
GA="eq=saturation=1.42:contrast=1.15:brightness=0.035:gamma=1.07,colorbalance=rs=.035:gs=.01:bs=-.02:rm=.02:bm=-.02:rh=.03:bh=-.03,vibrance=intensity=0.3,unsharp=5:5:0.75:3:3:0.3,vignette=PI/7"
GF="hqdn3d=1.5:1.5:3:3,eq=saturation=1.3:contrast=1.12:brightness=0.03:gamma=1.05,colorbalance=rs=.02:bs=-.02,vibrance=intensity=0.25,unsharp=7:7:0.9:5:5:0.3,vignette=PI/6"
VO=[('v1',0.7),('v2',6.1),('v3',11.3),('v4',19.6),('v5',25.9),('v6',30.4)]
P=[(N+'4523.mov',11.3,0.6,0,2.35,'hook','',''),
 (I,142.6,0.7,2.35,4.3,'mesa','f',''),
 (N+'4521.mov',4.5,0.8,4.3,6.45,'atrium','',''),
 (I,89.0,0.8,6.45,7.25,'brinda','f',''),
 (K+'k4121.mov',26.4,1.0,7.25,8.2,'abraza','',''),
 (K+'k4121.mov',30.0,1.0,8.2,9.0,'baila','',''),
 (N+'4519.mov',4.0,0.8,9.0,11.2,'deseos','',''),
 (N+'4522.mov',0.2,0.7,11.2,15.7,'cruda','',''),
 (I,81.4,0.5,15.7,19.5,'remedio','f',''),
 (I,144.0,0.6,19.5,21.5,'pancita','f',''),
 (I,82.6,0.5,21.5,23.9,'pozole','f',''),
 (I,87.0,0.6,23.9,24.9,'toppings','f',''),
 (I,91.2,0.7,24.9,25.8,'come','f',''),
 (N+'4514.mov',3.4,0.7,25.8,30.2,'fecha','',''),
 (None,0,1,30.2,36.0,'cierre','negro','')]
DUR=36.0
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
import numpy as np,cv2
for f,a,sp,t0,t1,nm,mode,cr in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if mode=='negro':
    cv2.imwrite('fr/blk.jpg',np.zeros((1920,1080,3),np.uint8))
    for j in range(n0,n1):shutil.copy('fr/blk.jpg',f'fr/f{j:05d}.jpg')
    os.remove('fr/blk.jpg');continue
  G=GF if mode=='f' else GA
  vf=cr+f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30,{G}"
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.2),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg'],check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
o=dict(VO)
def W(n):return [w for w in json.load(open(f'voz/{n}.json'))['words'] if w['type']=='word']
subs=[]
def S(n,i0,i1,txt):
  w=W(n);subs.append([round(o[n]+w[i0]['start'],2),round(o[n]+(w[i1]['start'] if i1 is not None else w[-1]['end']+0.3),2),txt])
S('v1',0,4,'¡Feliz Año Nuevo, imperio!');S('v1',4,9,'Gracias por conquistar el come todo');S('v1',9,None,'con nosotros este año.')
S('v2',0,3,'Esta noche brinda,');S('v2',3,4,'abraza,');S('v2',4,6,'baila…');S('v2',6,None,'y pide tus doce deseos.')
S('v3',0,7,'Y si mañana amaneces con las doce campanadas');S('v3',7,13,'sonando todavía en la cabeza…');S('v3',13,14,'tranquilo:');S('v3',14,None,'el imperio ya tiene el remedio.')
S('v4',0,3,'Pancita bien caliente,');S('v4',3,8,'un pozole que revive emperadores…');S('v4',8,None,'y mucho más.')
S('v5',0,5,'Este viernes 1 de enero');S('v5',5,None,'abrimos desde las 10 de la mañana.')
S('v6',0,3,'Aurelius Coacalco.');S('v6',3,None,'¡Feliz 2027!')
def at(n,i):return round(o[n]+W(n)[i]['start'],2)
EV=dict(gracias=at('v1',4),brinda=at('v2',2),doce=at('v2',8),camp=at('v3',7),tranq=at('v3',13),remedio=at('v3',19),pancita=at('v4',0),pozole=at('v4',4),mas=at('v4',9),viernes=at('v5',1),diez=at('v5',8),aur=at('v6',1),feliz=at('v6',3),anio=at('v6',4),cierre=30.2)
json.dump(dict(dur=DUR,tl=[dict(n=p[5],t0=p[3],t1=p[4]) for p in P],vo=VO,subs=subs,ev=EV,nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')),EV)
