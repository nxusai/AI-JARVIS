# Música original de la invitación (37 s). Sale musica.wav
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter
SR=44100; DUR=37.0; n=int(SR*DUR); t=np.arange(n)/SR
rng=np.random.default_rng(7)
def lp(x,f): b,a=butter(2,f/(SR/2)); return lfilter(b,a,x)
def hp(x,f): b,a=butter(2,f/(SR/2),'high'); return lfilter(b,a,x)
def env(t0,a,d): e=np.zeros(n); i0=int(t0*SR); k=np.arange(n-i0)/SR; e[i0:]=np.minimum(k/a,1)*np.exp(-k/d); return e
def pad(freqs,t0,t1,amp=1):
    g=np.clip((t-t0)/1.2,0,1)*np.clip((t1-t)/1.5,0,1); s=np.zeros(n)
    for f in freqs:
        for det in (-.004,0,.004): s+=np.sin(2*np.pi*f*(1+det)*t+rng.uniform(0,6))+.3*np.sin(4*np.pi*f*(1+det)*t)
    return lp(s,1400)*g*amp/len(freqs)/3
N=lambda m:440*2**((m-69)/12)
L=np.zeros(n)
# 1. recuerdo: Re menor, suave
L+=pad([N(50),N(57),N(62),N(65)],0,6.2,.5)+pad([N(46),N(53),N(58),N(62)],5.6,11.6,.5)
for i,m in enumerate([74,77,81,77,74,72,70,74,77,74]):  # piano-campana
    t0=.6+i*1.08; L+=.16*env(t0,.005,.9)*(np.sin(2*np.pi*N(m)*t)+.4*np.sin(4*np.pi*N(m)*t))
# 2. corte: silencio + golpe grave
L+=.9*env(11.5,.004,.7)*np.sin(2*np.pi*(55-12*np.clip(t-11.5,0,1))*t)
L+=pad([N(38),N(45)],11.6,14.6,.45)
# subida hacia "evolucionar"
r=np.clip((t-12.6)/1.9,0,1)*(t<14.5); L+=.25*r**2*hp(rng.standard_normal(n),1500+4000*0)*r
# 3. apertura: Re mayor, pulso
L+=.9*env(14.5,.004,1.0)*np.sin(2*np.pi*50*t)+.3*env(14.5,.002,1.6)*hp(rng.standard_normal(n),5000)
L+=pad([N(50),N(57),N(62),N(66),N(69)],14.4,20.2,.6)
for t0 in (16.1,17.3,18.45): L+=.7*env(t0,.003,.35)*np.sin(2*np.pi*62*t)+.15*env(t0,.002,.2)*hp(rng.standard_normal(n),3000)
# 4. tarjeta: Sol - La - Re, cálido
L+=.9*env(19.85,.004,1.2)*np.sin(2*np.pi*49*t)+.3*env(19.85,.002,2.0)*hp(rng.standard_normal(n),5000)
L+=pad([N(43),N(55),N(59),N(62),N(67)],19.6,25.2,.6)+pad([N(45),N(57),N(61),N(64),N(69)],24.6,29.2,.6)+pad([N(50),N(57),N(62),N(66),N(74)],28.6,37.5,.65)
for i in range(34):  # pulso de corcheas
    t0=20.0+i*.5
    if t0<36: L+=.11*env(t0,.004,.25)*np.sin(2*np.pi*N([62,69,74,69][i%4])*t)
L+=.8*env(33.0,.004,1.4)*np.sin(2*np.pi*49*t)
for i,m in enumerate([74,78,81,86]): L+=.14*env(33.2+i*.35,.005,1.6)*np.sin(2*np.pi*N(m)*t)
L*=np.clip(t/.5,0,1)*np.clip((DUR-t)/1.6,0,1)
d=int(.031*SR); R=np.concatenate([np.zeros(d),L[:-d]])*.9+L*.1
st=np.stack([L,R],1)
rv=np.zeros_like(st)
for dl,g in ((.11,.35),(.23,.25),(.37,.15)): k=int(dl*SR); rv[k:]+=st[:-k]*g
st=st+rv; st/=np.abs(st).max()/.85
sf.write('musica.wav',st.astype(np.float32),SR)
