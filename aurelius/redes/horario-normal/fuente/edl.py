import json,subprocess,os,shutil
from PIL import Image
S='/tmp/claude-0/s/658492208400/scratchpad/';C=S+'cumple/crudo/';K=S+'karaoke/crudo/'
B=S+'reg/b/';shutil.rmtree(B+'fr',ignore_errors=True);os.makedirs(B+'fr')
BT=60/120.185
VF='scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,eq=contrast=1.05:saturation=1.08'
# (kind, src, start, beats_from, beats_to, speed)
L=[('v',C+'k0193.mov',6.2,0,4,1.0),('v',C+'k0194.mov',136.0,4,8,1.15),('v',C+'k0195.mov',30.3,8,10,1.15),('v',C+'k0195.mov',15.6,10,12,1.15),
 ('v',C+'k0194.mov',139.8,12,15,1.15),('k',None,0,15,17,1),('i','/home/user/AI-JARVIS/aurelius/menu/fotos-originales/pozole.png',0,17,19.5,1),
 ('v',C+'k0195.mov',42.0,19.5,22,1.15),('v',C+'k0196.mov',0.3,22,25,1.1),('v',K+'k4117.mov',1.8,25,28,1.0),('v',K+'k4121.mov',3.8,28,32,1.0),('k',None,0,32,41.5,1)]
tl=[];n=0
for kd,src,a,b0,b1,sp in L:
  f0=round(b0*BT*30);f1=round(b1*BT*30);nf=f1-f0;assert f0==n,(f0,n)
  if kd=='v':
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(nf/30*sp+0.2),'-i',src,'-vf',f'setpts=PTS/{sp},fps=30,'+VF,'-frames:v',str(nf),'-start_number',str(n),'-q:v','3',B+'fr/f%05d.jpg'],check=True)
  elif kd=='k':
    im=Image.new('RGB',(1080,1920),(0,0,0))
    for i in range(nf):im.save(B+f'fr/f{n+i:05d}.jpg',quality=90)
  else:
    ph=Image.open(src).convert('RGB')
    for i in range(nf):
      z=1.0+0.12*i/nf;w=int(980*z);h=int(ph.height*w/ph.width);im=Image.new('RGB',(1080,1920),(0,0,0))
      im.paste(ph.resize((w,h),Image.LANCZOS),((1080-w)//2,(1920-h)//2-40));im.save(B+f'fr/f{n+i:05d}.jpg',quality=92)
  got=len(os.listdir(B+'fr'))-n
  while got<nf: shutil.copy(B+f'fr/f{n+got-1:05d}.jpg',B+f'fr/f{n+got:05d}.jpg');got+=1
  tl.append({'k':kd,'t0':round(n/30,3),'t1':round((n+nf)/30,3)});n+=nf
json.dump({'tl':tl,'beat':BT},open(B+'tl.json','w'));print(n/30);[print(x) for x in tl]
