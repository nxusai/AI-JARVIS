import subprocess,json,os,shutil
I="/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4"
G="eq=saturation=1.15:contrast=1.06:gamma=0.98,colorbalance=rs=.04:gs=.01:bs=-.04,unsharp=5:5:0.6,noise=alls=5:allf=t"
# (inicio, velocidad, t0, t1, nombre, congelar_en)  congelar_en = segundo del original que se queda fijo
P=[(142.6,0.5,0,2.4,'mesa',None),(144.0,0.3,2.4,4.9,'mesa2',None),(144.4,1,4.9,17.9,'freeze1',144.4),
   (195.3,0.4,17.9,19.3,'mollete',None),(197.4,1.0,19.3,20.9,'mordida',None),(142.7,1,20.9,26.1,'freeze2',142.7),(0,1,26.1,32.4,'cierre','negro')]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr')
vf=f"scale=1080:1920:flags=lanczos,{G}"
for a,sp,t0,t1,nm,fz in P:
  n0=round(t0*30);n1=round(t1*30);nf=n1-n0
  if fz=='negro':
    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=c=black:s=1080x1920','-frames:v','1','fr/blk.jpg'],check=True)
    for j in range(n0,n1):shutil.copy('fr/blk.jpg',f'fr/f{j:05d}.jpg')
    continue
  if fz is not None:
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(fz),'-i',I,'-frames:v','1','-vf',vf,'-q:v','2','fr/tmp.jpg'],check=True)
    for j in range(n0,n1):shutil.copy('fr/tmp.jpg',f'fr/f{j:05d}.jpg')
    continue
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.1),'-i',I,'-vf',f"setpts=(PTS-STARTPTS)/{sp},fps=30,"+vf,'-frames:v',str(nf),'-start_number',str(n0),'-q:v','2','fr/f%05d.jpg'],check=True)
  last=n0
  while os.path.exists(f'fr/f{last+1:05d}.jpg') and last+1<n1:last+=1
  for j in range(last+1,n1):shutil.copy(f'fr/f{last:05d}.jpg',f'fr/f{j:05d}.jpg')
for x in ['fr/tmp.jpg','fr/blk.jpg']:
  if os.path.exists(x):os.remove(x)
V='voz/'
def W(f):return [w for w in json.load(open(V+f+'.json'))['words'] if w['type']=='word']
VO=[('v1',0.2),('v2',5.0),('v3',12.4),('v4',18.0),('v5',26.3)]
o=dict(VO)
def at(f,i):return round(o[f]+W(f)[i]['start'],2)
subs=[[at('v2',0),at('v2',8),'Te presento el Desayuno del Legionario:'],[at('v2',8),at('v2',9)+0.5,'tu platillo favorito,'],[at('v2',9),at('v2',14),'café o jugo de naranja…'],[at('v2',14),12.15,'y pan dulce.'],
 [at('v3',0),at('v3',3),'Por separado: $249.'],[at('v3',3),17.8,'Aquí: $149.'],
 [at('v4',0),at('v4',4),'¿Vas tarde al trabajo?'],[at('v4',4),at('v4',7),'Pide el Express:'],[at('v4',7),at('v4',12),'chilaquiles o molletes con café,'],[at('v4',12),at('v4',15),'por $109,'],[at('v4',15),25.95,'de 8 a 10 de la mañana.'],
 [at('v5',0),at('v5',4),'De lunes a viernes,'],[at('v5',4),at('v5',10),'de 8 a 12.'],[at('v5',10),at('v5',13),'Llega con hambre…'],[at('v5',13),31.6,'y sal como emperador.']]
EV=dict(hookq=0.3,hooksi=at('v1',6),freeze1=4.9,titulo=at('v2',3),platillo=at('v2',7),cafe=at('v2',9),pan=at('v2',15),
 sep=at('v3',2),tache=at('v3',3)-0.3,p149=at('v3',4),freeze2=20.9,express=at('v4',5),chq=at('v4',7),cafe2=at('v4',11),p109=at('v4',13),hora=at('v4',16),cierre=26.1)
json.dump(dict(dur=32.4,tl=[dict(n=p[4],t0=p[2],t1=p[3]) for p in P],vo=VO,subs=subs,ev=EV,nf=len(os.listdir('fr'))),open('tl.json','w'),ensure_ascii=False)
print(len(os.listdir('fr')),EV)
