import json,subprocess,os,shutil
S='/tmp/claude-0/s/658492208400/scratchpad/'
P={k:S+f'karaoke/crudo/k{k}.mov' for k in ['4117','4121']}
for k in ['0194','0195','0196','0197']:P[k]=S+f'cumple/crudo/k{k}.mov'
VF='scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920'
ZB='crop=600:1067:300:0,scale=1080:1920'
L=[('4117',70.0,71.8,1.4,VF),('4121',26.5,28.7,0,VF),('4121',33.0,35.0,0,VF),('4117',49.0,50.8,1.0,VF),('0196',8.0,9.9,0,VF),('0197',48.4,49.3,1.9,ZB),('0195',9.0,11.5,0,VF),('0194',32.4,34.0,4.4,VF)]
B=S+'kpromo/b/';shutil.rmtree(B+'fr',ignore_errors=True);os.makedirs(B+'fr');n=0;tl=[]
for (s,a,b,fz,vf) in L:
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(b-a),'-i',P[s],'-vf',vf+',fps=30,eq=contrast=1.06:saturation=1.15','-start_number',str(n),'-q:v','3',B+'fr/f%05d.jpg'],check=True)
  nf=len(os.listdir(B+'fr'))-n;last=B+f'fr/f{n+nf-1:05d}.jpg';m=n+nf
  for i in range(int(round(fz*30))):shutil.copy(last,B+f'fr/f{m+i:05d}.jpg')
  tot=nf+int(round(fz*30))
  tl.append({'src':s,'t0':round(n/30,3),'fz':round((n+nf)/30,3),'t1':round((n+tot)/30,3),'a':a});n+=tot
json.dump(tl,open(B+'tl.json','w'));print(n/30);[print(x) for x in tl]
