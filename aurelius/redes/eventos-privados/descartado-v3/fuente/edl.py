import subprocess,json,os,shutil
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/';A='/tmp/claude-0/s/658492208400/scratchpad/ap/'
G="eq=saturation=1.12:contrast=1.07:gamma=0.98,colorbalance=rs=.03:bs=-.03,unsharp=3:3:0.3,noise=alls=4:allf=t"
B=0.5805;D=3.6
def bt(k):return round(D+k*B,3)
P=[(N+'4518.mov',0.5,0.8,0,2.6,'vacio',''),(N+'4516.mov',0.2,1.5,2.6,D,'recorrido',''),
 ('SPLIT',0,1,D,bt(3),'split',''),
 (A+'a195.mov',73.0,1.0,bt(3),bt(5),'lleno',''),
 (A+'a194.mov',0.0,1.0,bt(5),bt(7),'juntas',''),
 (A+'a197.mov',58.5,1.0,bt(7),bt(10),'juntas2',''),
 (A+'a196.mov',80.5,1.0,bt(10),bt(12),'cumple',''),
 (A+'a197.mov',28.5,1.0,bt(12),bt(14),'mariachi',''),
 (A+'a196.mov',13.0,1.0,bt(14),bt(16),'despedidas',''),
 (N+'4519.mov',1.5,1.3,bt(16),bt(17),'barra',''),
 (N+'4520.mov',1.2,1.1,bt(17),bt(19),'desmadre',''),(A+'a196.mov',57.5,1.0,bt(19),bt(21),'desmadre2',''),
 (N+'4523.mov',11.0,1.6,bt(21),bt(22),'pasillo',''),
 (N+'4522.mov',0.0,1.4,bt(22),bt(25),'bano',''),
 (A+'a195.mov',72.5,0.7,bt(25),21.5,'cta',''),
 (N+'4518.mov',0.5,0.8,21.5,25.3,'vuelta','rev')]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
for f,a,sp,t0,t1,nm,mode in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if f=='SPLIT':
    fc=(f"[0:v]scale=1080:1920,crop=1080:960:0:420,setpts=(PTS-STARTPTS)/0.8,fps=30[a];"
        f"[1:v]scale=1080:1920,crop=1080:960:0:520,setpts=PTS-STARTPTS,fps=30[b];[a][b]vstack,{G}")
    cmd=['ffmpeg','-v','error','-y','-ss','2.6','-t','2','-i',N+'4518.mov','-ss','72.6','-t','2.5','-i',A+'a195.mov','-filter_complex',fc,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg']
  else:
    rv=',reverse' if mode=='rev' else ''
    vf=f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30{rv},{G}"
    cmd=['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.1),'-i',f,'-vf',vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg']
  subprocess.run(cmd,check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
tl=[dict(n=p[5],t0=p[3],t1=p[4]) for p in P]
import json
V='voz/'
def W(f):return [w for w in json.load(open(V+f+'.json'))['words'] if w['type']=='word']
VO=[('h1',0.25),('h2',2.72),('juntas',bt(3)+0.12),('fiesta',bt(10)+0.3),('banos',bt(21)+0.08),('c1',bt(25)+0.2)]
o={k:v for k,v in VO}
subs=[[0.33,2.5,'POV: te tocó organizar la fiesta de la oficina'],[2.78,3.5,'Tranquilo.'],
 [o['juntas']+0.06,o['juntas']+1.4,'Juntas de trabajo que,'],[o['juntas']+1.4,o['juntas']+2.45,'por primera vez,'],[o['juntas']+2.5,o['juntas']+4.1,'nadie quiere que terminen.'],
 [o['fiesta']+3.8,o['fiesta']+4.7,'Aquí el desmadre'],[o['fiesta']+4.7,o['fiesta']+5.9,'ya viene aprobado.'],
 [o['banos']+0.05,o['banos']+1.05,'Y hasta los baños'],[o['banos']+1.05,o['banos']+2.35,'están a la altura.'],
 [o['c1']+0.1,o['c1']+1.4,'Tú traes a la gente,'],[o['c1']+1.9,o['c1']+3.9,'nosotros ponemos el imperio.']]
f=o['fiesta'];fw=W('fiesta')
WORDS=[(o['juntas']+0.06,o['juntas']+4.1,'JUNTAS')]
for i,nm in enumerate(['CUMPLEAÑOS','GRADUACIONES','ANIVERSARIOS','DESPEDIDAS']):
  WORDS.append((round(f+fw[i]['start'],2),round(f+(fw[i+1]['start'] if i<3 else 3.7),2),nm))
cta=round(o['c1']+4.15,2)
json.dump(dict(dur=25.3,B=B,D=D,tl=tl,vo=VO,subs=[[round(a,2),round(b,2),t] for a,b,t in subs],words=WORDS,cta=cta,split=[D,bt(3)],nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')));[print(x) for x in tl];print(VO,WORDS,cta)
