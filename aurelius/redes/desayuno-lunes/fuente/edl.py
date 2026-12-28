import subprocess,json,os,shutil
F="/root/.claude/uploads/7daf6789-d907-565b-9dab-c8a7fbb734b7/a0c68ece-Promo_Aurelius_Reapertura.mp4"
SEG=[('v',190.0,191.3,0),('v',194.5,196.15,1),('v',166.0,170.19,1),('v',142.19,149.88,1),('v',149.88,153.38,1),('v',196.35,200.55,1),('v',208.3,211.58,1),('k',0,7.0,0)]
shutil.rmtree('fr',ignore_errors=True);os.makedirs('fr');os.makedirs('tmp',exist_ok=True)
t=0;n=0;tl=[];alist=[]
for i,(k,a,b,au) in enumerate(SEG):
  d=b-a;nf=round(d*30)
  if k=='v':
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-i',F,'-t',str(d),'-vf','fps=30,scale=1080:1920:flags=lanczos,unsharp=5:5:0.6,eq=saturation=1.08:contrast=1.03','-frames:v',str(nf),'-start_number',str(n),'-q:v','2','fr/f%05d.jpg'],check=True)
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-i',F,'-t',str(nf/30),'-vn','-ac','2','-ar','48000','-af','volume=%s'%(1 if au else 0),f'tmp/a{i}.wav'],check=True)
  else:
    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t',str(nf/30),f'tmp/a{i}.wav'],check=True)
  tl.append(dict(k=k,src=a,t0=round(n/30,4),t1=round((n+nf)/30,4)));alist.append(f"file 'a{i}.wav'");n+=nf
# rellenar cuadros del cierre (negro) con el último cuadro, el HTML los tapa
last=sorted(os.listdir('fr'))[-1]
for j in range(len(os.listdir('fr')),n):shutil.copy('fr/'+last,f'fr/f{j:05d}.jpg')
open('tmp/al.txt','w').write('\n'.join(alist))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','tmp/al.txt','-c','copy','orig.wav'],check=True)
# subtítulos a partir del STT original
d=json.load(open('../../infl/stt.json'));W=[w for w in d['words'] if w['type']=='word']
subs=[]
for s in tl:
  if s['k']!='v' or s['src'] in (190.0,):continue
  a=s['src'];b=a+(s['t1']-s['t0']);ws=[w for w in W if w['start']>=a-0.02 and w['end']<=b+0.05]
  cur=[]
  for w in ws:
    cur.append(w)
    txt=' '.join(x['text'] for x in cur)
    if len(txt)>26 or w['text'][-1:] in '.?!,':
      subs.append([round(cur[0]['start']-a+s['t0'],2),round(w['end']-a+s['t0']+0.12,2),txt]);cur=[]
  if cur:subs.append([round(cur[0]['start']-a+s['t0'],2),round(cur[-1]['end']-a+s['t0']+0.12,2),' '.join(x['text'] for x in cur)])
json.dump(dict(tl=tl,subs=subs),open('tl.json','w'),ensure_ascii=False,indent=0)
print(n/30);[print(x) for x in subs]
