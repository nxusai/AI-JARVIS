import subprocess,json,os,shutil
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/';A='/tmp/claude-0/s/658492208400/scratchpad/ap/'
G="eq=saturation=1.12:contrast=1.07:gamma=0.98,colorbalance=rs=.03:bs=-.03,unsharp=3:3:0.3,noise=alls=4:allf=t"
B=0.5805;D=3.6
def bt(k):return round(D+k*B,3)
# (archivo, inicio, velocidad, t0, t1, nombre, modo)
P=[(N+'4518.mov',0.5,0.8,0,2.6,'vacio',''),(N+'4516.mov',0.2,1.5,2.6,D,'recorrido',''),
 ('SPLIT',0,1,D,bt(3),'split',''),
 (A+'a195.mov',73.0,1.0,bt(3),bt(5),'lleno',''),
 (A+'a194.mov',0.0,1.0,bt(5),bt(7),'juntas',''),
 (A+'a196.mov',58.0,1.0,bt(7),bt(9),'cumple',''),
 (A+'a197.mov',58.5,1.0,bt(9),bt(11),'gradu',''),
 (A+'a196.mov',13.0,1.0,bt(11),bt(13),'despedidas',''),
 (N+'4519.mov',1.5,1.3,bt(13),bt(14),'barra',''),
 (A+'a197.mov',28.5,1.0,bt(14),bt(15),'mariachi',''),
 (A+'a195.mov',64.5,1.0,bt(15),bt(16),'gente',''),
 (A+'a196.mov',80.5,1.0,bt(16),bt(18),'tuevento',''),
 (A+'a195.mov',72.5,0.6,bt(18),17.6,'cta',''),
 (N+'4518.mov',0.5,0.8,17.6,20.9,'vuelta','rev')]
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
VO=[('h1',0.25),('h2',2.72),('c1',bt(18)+0.15)]
subs=[[0.33,2.5,'POV: te tocó organizar la fiesta de la oficina'],[2.78,3.5,'Tranquilo.']]
o=VO[2][1];subs+=[[round(o+0.1,2),round(o+1.4,2),'Tú traes a la gente,'],[round(o+1.9,2),round(o+3.9,2),'nosotros ponemos el imperio.']]
WORDS=[(bt(5),bt(7),'JUNTAS'),(bt(7),bt(9),'CUMPLEAÑOS'),(bt(9),bt(11),'GRADUACIONES'),(bt(11),bt(13),'DESPEDIDAS'),(bt(16),bt(18),'TU EVENTO')]
json.dump(dict(dur=20.9,B=B,D=D,tl=tl,vo=VO,subs=subs,words=WORDS,cta=round(o+4.1,2),split=[D,bt(3)]),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')));[print(x) for x in tl]
