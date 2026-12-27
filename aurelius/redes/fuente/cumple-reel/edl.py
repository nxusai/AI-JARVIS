import json,subprocess,os
C='/tmp/claude-0/s/658492208400/scratchpad/cumple/crudo/k%s.mov'
L=[('0196',9.0,11.6),('0194',32.4,34.2),('0197',44.0,46.0),('0195',12.0,14.0),('0196',5.8,7.5),('0195',106.0,107.8),('0197',52.0,53.8),('0196',11.6,16.8,'cta')]
os.makedirs('b/fr',exist_ok=True);n=0;tl=[]
for k,c in enumerate(L):
  s,a,b=c[:3]
  subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(b-a),'-i',C%s,'-vf','scale=1080:1920,fps=30,eq=contrast=1.05:saturation=1.1,colorbalance=rm=0.03:bm=-0.03','-start_number',str(n),'-q:v','3','b/fr/f%05d.jpg'],check=True)
  nf=len(os.listdir('b/fr'))-n;tl.append({'k':k,'src':s,'t0':round(n/30,3),'t1':round((n+nf)/30,3)});n+=nf
json.dump(tl,open('b/tl.json','w'));print(n/30,[(x['src'],x['t0']) for x in tl])
