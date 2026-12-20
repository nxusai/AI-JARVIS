import json,subprocess,numpy as np,sys
SR=48000;K='/tmp/claude-0/s/658492208400/scratchpad/karaoke/'
def load(p):
  r=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True)
  return np.frombuffer(r.stdout,np.float32).reshape(-1,2).copy()
def put(buf,x,t,g=1.0):
  i=int(t*SR);n=min(len(x),len(buf)-i)
  if n>0: buf[i:i+n]+=x[:n]*g
def ramp(env,a,b,val,f=0.12):
  # set env to val between a,b with fades
  t=np.arange(len(env))/SR
  m=np.clip(np.minimum((t-a+f)/f,(b+f-t)/f),0,1)
  env[:]=np.minimum(env,1-(1-val)*m)
for v in sys.argv[1:]:
  C=json.load(open(f'cfg_{v}.json'));TL=json.load(open(f'{v}/tl.json'))
  N=int(len(__import__('os').listdir(f'{v}/ov'))/30*SR)
  orig=np.zeros((N,2),np.float32);vo=np.zeros_like(orig);fx=np.zeros_like(orig);mu=np.zeros_like(orig)
  for c in TL:
    x=load(f"{v}/au/c{c['k']:02d}.wav");f=int(.015*SR);x[:f]*=np.linspace(0,1,f)[:,None];x[-f:]*=np.linspace(1,0,f)[:,None]
    put(orig,x,c['t0'])
  vt=[]
  for n,t in C['vo']:
    x=load(K+f'voz/{n}.mp3');put(vo,x,t,1.25);vt.append((t,t+len(x)/SR))
  G={'horn':0.3,'crowd':0.45,'drum':0.45,'whoosh':0.5,'scratch':0.55,'boing':0.55,'pop':0.6,'ding':0.5,'buzz':0.45}
  for n,t in C['sfx']: put(fx,load(K+f'sfx/{n}.mp3'),t,G[n])
  m=C['music'];x=load(K+'sfx/musica.mp3');put(mu,x,m['start'],1.0)
  eo=np.ones(N,np.float32);em=np.ones(N,np.float32)
  base=0.35 if m['full'] else 1.0
  for a,b in vt: ramp(eo,a,b,0.28);ramp(em,a,b,0.45)
  cta=C['cta'];t=np.arange(N)/SR
  eo*=np.where(t>=cta,np.clip(1-(t-cta)/0.5,0.3,1),1)
  mv=m['vol']*np.clip((t-m['start'])/0.4,0,1)
  if not m['full']: mv=mv*np.where(t>=cta,1.6,1)
  fade=np.clip((N/SR-t)/0.9,0,1)
  out=orig*(eo*base)[:,None]+vo+fx+mu*(em*mv)[:,None]
  out*=fade[:,None]
  out.astype(np.float32).tofile(f'{v}/mix.f32')
  print(v,N/SR,'peak',float(np.abs(out).max()))
