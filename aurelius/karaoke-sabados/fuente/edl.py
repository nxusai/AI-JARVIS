import json,subprocess,os,sys
C='/tmp/claude-0/s/658492208400/scratchpad/karaoke/crudo/k%s.mov'
V={
'v1':[('4120',0.0,2.2),('4117',2.4,5.4),('4119',10.6,16.6),('4119',29.6,33.4),('4119',79.4,84.3),('4120',2.2,5.0),('4118',0.0,6.0),('4123',14.0,21.5,'cta')],
'v2':[('4123',0.0,2.6),('4117',38.5,42.5),('4117',71.4,75.6),('4119',15.0,19.5),('4119',79.6,84.3),('4121',3.0,7.5),('4121',26.0,31.6),('4120',0.0,3.5),('4123',14.0,18.5),('4118',0.5,8.0,'cta')],
'v3':[('4121',26.0,29.0),('4123',2.0,5.0),('4117',33.0,36.0),('4119',12.5,15.5),('4121',29.5,31.6),('4120',0.5,2.5),('4123',15.0,19.0),('4117',132.0,134.6),('4118',0.5,8.0,'cta')],
}
def run(v):
  d=v;os.makedirs(f'{d}/fr',exist_ok=True);os.makedirs(f'{d}/au',exist_ok=True)
  t=0;tl=[];n=0
  for k,c in enumerate(V[v]):
    src,a,b=c[:3];dur=b-a
    cmd=['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(dur),'-i',C%src,'-vf','scale=1080:1920,fps=30','-start_number',str(n),'-q:v','3',f'{d}/fr/f%05d.jpg']
    subprocess.run(cmd,check=True)
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(dur),'-i',C%src,'-vn','-ac','2','-ar','48000',f'{d}/au/c{k:02d}.wav'],check=True)
    nf=len([x for x in os.listdir(f'{d}/fr')])-n
    tl.append({'k':k,'src':src,'a':a,'b':b,'t0':round(n/30,3),'t1':round((n+nf)/30,3),'cta':len(c)>3})
    n+=nf
  json.dump(tl,open(f'{d}/tl.json','w'),indent=1);print(v,n/30,[ (x['src'],x['t0']) for x in tl])
for v in sys.argv[1:]: run(v)
