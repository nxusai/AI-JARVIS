import json,subprocess,os
S='/tmp/claude-0/s/658492208400/scratchpad/'
P={'4118':S+'karaoke/crudo/k4118.mov','4123':S+'karaoke/crudo/k4123.mov'}
for k in ['0194','0195','0196','0197']:P[k]=S+f'cumple/crudo/k{k}.mov'
L=[('4118',1.5,3.6),('4123',15.0,16.8),('0197',44.5,46.3),('0195',106.0,107.8),('0197',52.0,53.8),('4123',3.5,5.3),('0194',24.0,26.0),('4118',2.9,9.0)]
B=S+'navidad/b/';os.makedirs(B+'fr',exist_ok=True);n=0;tl=[]
for k,(s,a,b) in enumerate(L):
  d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',P[s]],capture_output=True,text=True).stdout)
  b=min(b,d-0.05)
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(b-a),'-i',P[s],'-vf','scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,eq=contrast=1.05:saturation=1.1,colorbalance=rm=0.03:bm=-0.03','-start_number',str(n),'-q:v','3',B+'fr/f%05d.jpg'],check=True)
  nf=len(os.listdir(B+'fr'))-n;tl.append({'src':s,'t0':round(n/30,3),'t1':round((n+nf)/30,3)});n+=nf
json.dump(tl,open(B+'tl.json','w'));print(n/30,[(x['src'],x['t0']) for x in tl])
