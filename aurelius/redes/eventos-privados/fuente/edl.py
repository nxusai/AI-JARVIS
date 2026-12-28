import subprocess,json,os,shutil
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/';A='/tmp/claude-0/s/658492208400/scratchpad/ap/'
G="eq=saturation=1.12:contrast=1.07:gamma=0.98,colorbalance=rs=.03:bs=-.03,unsharp=3:3:0.3,noise=alls=4:allf=t"
B=0.5805;D=3.6
I="/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4"
D=5.4
def bt(k):return round(D+k*B,3)
P=[(N+'4518.mov',0.5,0.8,0,2.3,'vacio',''),(N+'4516.mov',0.2,1.2,2.3,4.4,'recorrido',''),(N+'4514.mov',0.3,1.4,4.4,D,'letrero0',''),
 ('SPLIT',0,1,D,bt(3),'split',''),
 (N+'4514.mov',2.5,1.4,bt(3),8.0,'letrero',''),(N+'4518.mov',3.0,1.4,8.0,8.85,'salon',''),(N+'4519.mov',1.0,1.3,8.85,9.45,'barra',''),
 (N+'4517.mov',0.3,1.3,9.45,10.4,'pantallas',''),(I,142.6,0.6,10.4,11.2,'comida',''),(A+'a195.mov',73.0,1.0,11.2,12.8,'disfrutar',''),
 (A+'a196.mov',80.5,1.0,12.8,13.8,'l1',''),(A+'a194.mov',0.0,1.0,13.8,14.8,'l2',''),(A+'a195.mov',64.5,1.0,14.8,15.85,'l3',''),
 (A+'a197.mov',28.5,1.0,15.85,16.9,'l4',''),(A+'a195.mov',5.5,1.0,16.9,17.85,'l5',''),(A+'a196.mov',13.0,1.0,17.85,19.1,'l6',''),
 (A+'a197.mov',58.5,1.0,19.1,20.4,'l7',''),(N+'4520.mov',1.2,1.1,20.4,21.5,'desmadre',''),(A+'a196.mov',57.5,1.0,21.5,22.6,'desmadre2',''),
 (N+'4523.mov',0.3,1.2,22.6,23.6,'atrium',''),(N+'4522.mov',0.0,1.4,23.6,25.2,'bano',''),
 (A+'a195.mov',72.5,0.7,25.2,28.4,'cta',''),(N+'4518.mov',0.5,0.8,28.4,32.3,'vuelta','rev')]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
for f,a,sp,t0,t1,nm,mode in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if f=='SPLIT':
    fc=(f"[0:v]scale=1080:1920,crop=1080:960:0:420,setpts=(PTS-STARTPTS)/0.8,fps=30[a];"
        f"[1:v]scale=1080:1920,crop=1080:960:0:520,setpts=PTS-STARTPTS,fps=30[b];[a][b]vstack,{G}")
    cmd=['ffmpeg','-v','error','-y','-ss','2.6','-t','2','-i',N+'4518.mov','-ss','72.6','-t','2.5','-i',A+'a195.mov','-filter_complex',fc,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg']
  else:
    rv=',reverse' if mode=='rev' else ''
    vf=("crop=394:700:73:130," if f==I else "")+f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30{rv},{G}"
    cmd=['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.1),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg']
  subprocess.run(cmd,check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
tl=[dict(n=p[5],t0=p[3],t1=p[4]) for p in P]
V='voz/'
def W(f):return [w for w in json.load(open(V+f+'.json'))['words'] if w['type']=='word']
VO=[('h1',0.2),('h2',4.45),('tour',bt(3)+0.1),('lista',12.9),('banos',22.7),('c1',25.3)]
o={k:v for k,v in VO}
subs=[[4.5,5.3,'Tranquilo.'],[o['tour']+3.9,o['tour']+5.6,'Tú solo llegas a disfrutar.'],
 [o['lista']+7.6,o['lista']+8.6,'Aquí el desmadre'],[o['lista']+8.6,o['lista']+9.8,'ya viene aprobado.'],
 [o['banos']+0.05,o['banos']+1.05,'Y hasta los baños'],[o['banos']+1.05,o['banos']+2.35,'están a la altura.'],
 [o['c1']+0.1,o['c1']+1.4,'Tú traes a la gente,'],[o['c1']+1.9,o['c1']+3.9,'nosotros ponemos el imperio.']]
def ws(f,names,idx,endlast):
  w=W(f);out=[]
  for k,(nm,i) in enumerate(zip(names,idx)):
    t0=o[f]+w[i]['start'];t1=o[f]+(w[idx[k+1]]['start'] if k+1<len(idx) else endlast)
    out.append((round(t0,2),round(t1,2),nm))
  return out
WORDS=ws('tour',['SALÓN','BARRA','PANTALLAS','COMIDA'],[2,3,4,6],3.8)
WORDS+=ws('lista',['CUMPLEAÑOS','ANIVERSARIOS','BABY SHOWERS','GRADUACIONES','DESPEDIDAS','CENAS CON AMIGOS','JUNTAS DE TRABAJO'],[0,1,2,4,5,6,10],7.5)
hw=W('h1');HOOK=[(round(o['h1']+hw[0]['start'],2),round(o['h1']+hw[4]['start'],2),''),(round(o['h1']+hw[4]['start'],2),round(o['h1']+hw[5]['start'],2),'el cumpleaños'),
 (round(o['h1']+hw[5]['start'],2),round(o['h1']+hw[7]['start'],2),'la graduación'),(round(o['h1']+hw[7]['start'],2),D,'la comida familiar')]
cta=round(o['c1']+4.15,2)
json.dump(dict(dur=32.3,B=B,D=D,tl=tl,vo=VO,subs=[[round(a,2),round(b,2),t] for a,b,t in subs],words=WORDS,hook=HOOK,cta=cta,split=[D,bt(3)],nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')));print(WORDS);print(HOOK)
