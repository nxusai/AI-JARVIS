# Banda sonora de tráiler: fiesta cálida y breve → corte seco → latido en silencio → golpes graves ("braam"), tic-tac, pulso de cuerdas que crece, tres golpes y remate.
import numpy as np, soundfile as sf, json
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; T=31.8; N=int(SR*T); out=np.zeros((N,2)); rng=np.random.default_rng(27)
F=json.load(open('frases.json')); S=[f[0] for f in F]; P=json.load(open('palabras.json'))
C=lambda pal,desde=0: [w[0] for w in P if w[0]>=desde-.01 and w[2].lower().strip('¡!.,:…').startswith(pal)][0]
CORTE=F[3][1]+.12; tN=C('nexus',S[5])-.08; tE=C('evolucionar',S[5]); tC=C('cambiar',S[7]); FIN=F[-1][1]+.25
def filt(x,f,t,o=2): return sosfilt(butter(o,f,t,fs=SR,output='sos'),x,axis=0)
def poner(s,t,g=1.0,pan=0.0):
    i=int(max(t,0)*SR)
    if i>=N: return
    s=s[:N-i]; out[i:i+len(s),0]+=s*g*(1-pan*.5); out[i:i+len(s),1]+=s*g*(1+pan*.5)
def env(n,a,d): e=np.ones(n); a=min(n,max(1,int(a*SR))); d=min(n,max(1,int(d*SR))); e[:a]=np.linspace(0,1,a); e[-d:]*=np.linspace(1,0,d); return e
def tono(f,d,dec): n=int(d*SR); tt=np.arange(n)/SR; return np.sin(2*np.pi*f*tt)*np.exp(-tt*dec)
def sierra(f,n): tt=np.arange(n)/SR; return 2*((f*tt)%1)-1
def kick(g=1):
    n=int(.4*SR); tt=np.arange(n)/SR; f=42+110*np.exp(-tt*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*8)*g
def hat(d=90):
    n=int(.05*SR); return filt(rng.standard_normal(n),7500,'high')*np.exp(-np.arange(n)/SR*d)
def braam(f=55,d=2.6):
    # el golpe grave de tráiler: sierras desafinadas, filtradas y saturadas
    n=int(d*SR); tt=np.arange(n)/SR
    x=sum(sierra(f*m*(1+dt),n) for m in (1,1,2,3) for dt in (-.006,0,.007))/12
    x=np.tanh(filt(x,[40,900],'band')*5)*np.minimum(1,tt/.03)*np.exp(-tt*1.25)
    return x+.8*np.sin(2*np.pi*f/2*tt)*np.exp(-tt*1.6)
def impacto(d=1.8):
    n=int(d*SR); tt=np.arange(n)/SR; k=kick(1.2); x=np.zeros(n); m=min(n,len(k)); x[:m]=k[:m]
    return x+filt(rng.standard_normal(n),[60,1800],'band')*np.exp(-tt*5)*.5+np.sin(2*np.pi*36*tt)*np.exp(-tt*2.2)*.9
def subida(d,f0=120,f1=1400): n=int(d*SR); tt=np.arange(n)/SR; return (np.sin(2*np.pi*np.cumsum(f0+(f1-f0)*(tt/d)**2)/SR)+.5*filt(rng.standard_normal(n),[800,6000],'band'))*(tt/d)**2.4
def barrido(d=.5): n=int(d*SR); return filt(rng.standard_normal(n),[400,6000],'band')*np.linspace(0,1,n)**2.5
def estallido(t,g=.2):
    n=int(.9*SR); tt=np.arange(n)/SR; poner(filt(rng.standard_normal(n),[150,5000],'band')*np.exp(-tt*6),t,g,pan=rng.uniform(-.7,.7))
    for j in range(14): poner(hat(60),t+.12+rng.uniform(0,.7),g*.35,pan=rng.uniform(-.9,.9))
# ---------- acto 1: celebración (Re mayor, 120 bpm) ----------
B=.5; ac=[[146.8,220,293.7,370],[196,246.9,293.7,392],[123.5,185,246.9,293.7],[220,277.2,329.6,440]]; t=0; i=0
while t<CORTE-.05:
    a=ac[i%4]; d=min(B*4,CORTE-t); n=int(d*SR); tt=np.arange(n)/SR
    poner(sum(np.sin(2*np.pi*f*tt)+.3*np.sin(2*np.pi*f*2.005*tt) for f in a)/7*env(n,.05,.2),t,.34)
    for j in range(4):
        if t+j*B<CORTE-.1: poner(kick(),t+j*B,.5); poner(hat(),t+j*B+B/2,.1); poner(tono(a[0]/2,B*.9,5),t+j*B,.3)
    for j in range(8):
        if t+j*B/2<CORTE-.1: poner(tono(a[[1,3,2,3][j%4]]*4,.3,10),t+j*B/2,.07,pan=(-1)**j*.6)   # campanitas
    t+=B*4; i+=1
for x in (.15,.55,1.0,1.35,1.6,S[3]+.1,S[3]+.5,S[3]+.95,S[3]+1.5,S[3]+1.9,S[3]+2.4): estallido(x)
for x in (S[1],S[3]): poner(barrido(),x-.48,.2); poner(impacto(1.2),x,.4)
poner(barrido(.9),S[2]-.3,.16)
# ---------- el corte: todo se apaga ----------
k=int(CORTE*SR); f=int(.05*SR); out[k-f:k]*=np.linspace(1,0,f)[:,None]; out[k:]=0
poner(np.sin(2*np.pi*np.cumsum(90*np.exp(-np.arange(int(1.6*SR))/SR*2.2)+28)/SR)*np.exp(-np.arange(int(1.6*SR))/SR*2),CORTE,.7)   # caída grave
# ---------- acto 2: suspenso ----------
t=CORTE+.35
while t<S[4]-.1:                                                             # latido
    poner(kick(.9),t,.55); poner(kick(.7),t+.22,.4); t+=.9
n=int((S[5]-CORTE)*SR); tt=np.arange(n)/SR                                    # nota aguda de tensión que crece
poner((np.sin(2*np.pi*1244*tt)+np.sin(2*np.pi*1318*tt)+.6*np.sin(2*np.pi*2489*tt))*(tt/tt[-1])**1.6*(1+.3*np.sin(2*np.pi*5.5*tt)),CORTE,.028)
poner((np.sin(2*np.pi*36.7*tt)+.5*np.sin(2*np.pi*55*tt))*np.minimum(1,tt/2),CORTE,.16)
poner(braam(55,2.4),C('esto',S[4]),.62); poner(impacto(1.4),C('comienza',S[4]),.5)
t=S[4]; d=.5                                                                   # tic-tac que se acelera
while t<S[5]-.05: poner(tono(2300,.03,170),t,.13,pan=.5 if int(t*7)%2 else -.5); t+=d; d=max(.11,d*.9)
poner(subida(1.1),tN-1.1,.2)
poner(braam(49,3.0),tN,.85); poner(impacto(2),tN,.6)                           # el logo
poner(subida(.6,300,2400),tE-.6,.16); poner(braam(65.4,2.2),tE,.7); poner(impacto(1.6),tE,.5)
# pulso de cuerdas (Re menor) que crece durante la plataforma
t0=S[6]-.12; B2=60/132/2; nota=[73.4,73.4,87.3,73.4,110,73.4,87.3,98]; t=t0; j=0
while t<S[7]-.05:
    g=.14+.2*(t-t0)/(S[7]-t0); n=int(B2*.8*SR); x=np.tanh(filt(sierra(nota[j%8]*2,n)+sierra(nota[j%8]*2.01,n),[80,1600],'band')*2)*env(n,.005,.05)
    poner(x,t,g,pan=.2 if j%2 else -.2)
    if j%8==0: poner(kick(1.1),t,.5+.3*(t-t0)/(S[7]-t0))
    if j%4==2 and t>t0+1.4: poner(hat(70),t,.1)
    t+=B2; j+=1
n=int((S[7]-t0)*SR); tt=np.arange(n)/SR; pad=sum(np.sin(2*np.pi*f*tt)+.4*np.sin(2*np.pi*f*2.003*tt) for f in (146.8,174.6,220,293.7))/6
poner(pad*np.minimum(1,tt/1.5)*(.4+.6*tt/tt[-1]),t0,.26); poner(impacto(1.6),t0,.5); poner(braam(73.4,1.8),t0,.4)
poner(subida(1.3,200,3000),S[7]-1.3,.2)
t=S[7]; pas=(tC-S[7])/3                                                        # tres golpes
for q in range(3): poner(impacto(.9),t+q*pas,.6); poner(tono(880*(1+q*.5),.2,14),t+q*pas,.06)
poner(braam(41.2,3.2),tC,.95); poner(impacto(2.4),tC,.7)
poner(subida(.7,150,900),S[8]-.7,.1); poner(braam(55,2.8),S[8]-.25,.3)
poner(braam(36.7,3.4),FIN,.9); poner(impacto(2.6),FIN,.7)                       # remate
for f in (293.7,440,587.3,880): poner(tono(f,2.6,1.6),FIN+.05,.05)
# reverberación de sala grande solo al acto 2
k=int(CORTE*SR); n=int(2.2*SR); ir=rng.standard_normal((n,2))*np.exp(-np.arange(n)/SR*2.6)[:,None]; ir=filt(ir,[150,5000],'band'); ir/=np.sqrt((ir**2).sum(0))
cola=np.stack([fftconvolve(out[k:,c],ir[:,c])[:N-k] for c in (0,1)],1); out[k:]+=cola*.32
out=filt(out,30,'high'); f=int(.5*SR); out[-f:]*=np.linspace(1,0,f)[:,None]; out[:int(.02*SR)]*=np.linspace(0,1,int(.02*SR))[:,None]
out/=np.max(np.abs(out))+1e-9; sf.write('musica.wav',out*.92,SR)
