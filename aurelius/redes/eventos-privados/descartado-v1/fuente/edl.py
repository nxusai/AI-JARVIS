import subprocess,json,os,shutil
N='/tmp/claude-0/s/658492208400/scratchpad/nuevos/'
G="eq=saturation=1.1:contrast=1.07:gamma=0.97,colorbalance=rs=.04:gs=.01:bs=-.04,unsharp=3:3:0.3,noise=alls=5:allf=t"
# (video, inicio en el original, velocidad, t0 en el reel, t1 en el reel, segundos congelado al inicio, nombre)
P=[('4514',0.3,1.25,0.0,3.25,0,'letrero'),
   ('4518',1.0,1.4,3.25,7.6,1.8,'salon'),('4516',3.0,1.5,7.6,10.35,0,'recorrido'),
   ('4519',1.0,1.2,10.35,13.8,1.5,'barra'),('4517',0.2,1.3,13.8,15.9,0,'stoic'),('4520',0.0,1.15,15.9,18.95,0,'neon'),
   ('4521',5.0,1.15,18.95,25.5,2.5,'atrium'),('4523',11.0,1.6,25.5,26.5,0,'pasillo'),('4522',0.0,1.6,26.5,28.6,0,'bano'),
   ('4515',0.0,1.0,28.6,36.3,0,'entrada')]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
for v,a,sp,t0,t1,pre,nm in P:
  n0=round(t0*30);n1=round(t1*30);npre=round(pre*30);nplay=n1-n0-npre
  vf=f"scale=1080:1920:flags=lanczos,setpts=(PTS-STARTPTS)/{sp},fps=30,{G}"
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nplay/30*sp+0.2),'-i',N+v+'.mov','-vf',vf,'-frames:v',str(nplay),'-start_number',str(n0+npre),'-q:v','2','fr/f%05d.jpg'],check=True)
  got=sorted(os.listdir('fr'));last=n0+npre
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
  for j in range(n0,n0+npre):shutil.copy(f'fr/f{n0+npre:05d}.jpg',f'fr/f{j:05d}.jpg')
CARDS=[(2.9,5.4,'I','LA JUNTA'),(10.0,12.2,'II','EL FESTEJO'),(18.6,21.8,'III','EL RINCÓN|DEL EMPERADOR')]
SEC=[(0,2.9,''),(5.05,10.0,'I · LA JUNTA'),(11.85,18.6,'II · EL FESTEJO'),(21.45,28.6,'III · EL RINCÓN DEL EMPERADOR')]
VO=[('v1',0.3),('c1',3.05),('v2',5.5),('c2',10.15),('v3',12.25),('c3',18.75),('v4',21.85),('v5',28.9)]
subs=[];V='voz/'
for f,o in VO:
  if f[0]=='c' or f=='v1':continue
  W=[w for w in json.load(open(V+f+'.json'))['words'] if w['type']=='word'];cur=[]
  for w in W:
    cur.append(w);t=' '.join(x['text'] for x in cur)
    if len(t)>22 or w['text'][-1:] in '.?!,:':
      subs.append([round(cur[0]['start']+o,2),round(w['end']+o+0.15,2),t]);cur=[]
  if cur:subs.append([round(cur[0]['start']+o,2),round(cur[-1]['end']+o+0.15,2),' '.join(x['text'] for x in cur)])
for s in subs:s[2]=s[2].replace('"evento"','EVENTO')
hook=[[round(w['start']+0.3,2),w['text']] for w in json.load(open(V+'v1.json'))['words'] if w['type']=='word']
cuts=[p[3] for p in P[1:]]
json.dump(dict(dur=36.3,cards=CARDS,sec=SEC,vo=VO,subs=subs,hook=hook,cuts=cuts,freeze=31.2),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')),'cuadros');[print(s) for s in subs]
