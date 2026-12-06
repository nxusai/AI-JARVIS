"""Música y efectos originales del teaser de Aurelius (sin derechos de terceros).
Uso: python musica.py salida.wav      Los tiempos son los mismos de escena.html (T)."""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 16.0
T = dict(cierra=2.9, g=[3.15, 3.85, 4.55], abre=(5.3, 7.9), n=[8.2, 8.7, 9.15, 9.55, 9.9], negro=10.2, boom=10.7, marca=14.45)
rng = np.random.default_rng(11)
N = int(SR * DUR); out = np.zeros(N)
def tt(d): return np.arange(int(SR * d)) / SR
def put(x, at, g=1.0):
    i = int(at * SR); j = min(N, i + len(x))
    if i < N: out[i:j] += g * x[: j - i]
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def golpe(f0=95, f1=36, d=1.6, dec=3.2):          # bombo grave tipo cine
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 22)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
    return x + 0.35 * lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 28)
def latido(): return np.concatenate([golpe(70, 40, .22, 16), golpe(62, 38, .5, 9) * .75])
def soplo(d, f0, f1):                              # aire que pasa (para las rendijas)
    t = tt(d); x = rng.standard_normal(len(t)); env = np.sin(np.pi * t / d) ** 2
    cut = f0 + (f1 - f0) * t / d; y = np.zeros(len(t)); st = 0.0
    for k in range(len(t)):
        a = min(1, 2 * np.pi * cut[k] / SR); st += a * (x[k] - st); y[k] = st
    return hp(y, 250) * env
def campana(f, d=1.6, dec=2.6):
    t = tt(d); return sum(np.sin(2 * np.pi * f * m * t) * a for m, a in [(1, 1), (2.76, .45), (5.4, .2)]) * np.exp(-t * dec)
def tic(f=1500): t = tt(.09); return (np.sin(2 * np.pi * f * t) + .5 * bp(rng.standard_normal(len(t)), 2500, 7000)) * np.exp(-t * 60)
def pad(freqs, d, a=0.4, r=1.2):                   # colchón oscuro
    t = tt(d); x = np.zeros(len(t))
    for f in freqs:
        for det in (-.35, 0, .4): x += np.sin(2 * np.pi * (f + det) * t + rng.uniform(0, 6.28))
    env = np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
    return lp(x / (3 * len(freqs)), 1400) * env
# 0 · golpe de entrada, zumbido grave y latidos
put(golpe(), 0.0, .95)
t = tt(DUR); dr = (np.sin(2 * np.pi * 36.7 * t) + .5 * np.sin(2 * np.pi * 55.05 * t + .4)) * (.5 + .5 * np.sin(2 * np.pi * .11 * t))
dr *= np.where(t < T['negro'], 1, 0) * np.minimum(1, t / .6); out += .22 * dr
for a in (1.25, 2.1): put(latido(), a, .55)
# 2.9 · portazo
put(golpe(120, 42, 1.2, 4.5), T['cierra'], 1.0); put(bp(rng.standard_normal(int(.25 * SR)), 300, 2400) * np.exp(-tt(.25) * 22), T['cierra'], .5)
# destellos por la rendija
for g, f in zip(T['g'], (392, 466.2, 587.3)):
    put(soplo(.6, 500, 3800), g, .5); put(campana(f, 1.2, 3.4), g + .05, .16); put(golpe(60, 38, .4, 10), g, .35)
# 5.3 · se abren las puertas: colchón que crece (re menor)
a, b = T['abre']; x = pad([73.4, 110, 146.8, 174.6, 220], T['negro'] - a, 1.8, .05); put(x * np.linspace(.35, 1, len(x)), a, .5)
put(soplo(b - a, 200, 1500), a, .22)
# cuenta regresiva: tics, latidos y subida
for i, n in enumerate(T['n']): put(tic(1400 + 90 * i), n, .5); put(golpe(80, 40, .35, 11), n, .6 + .08 * i)
d = T['negro'] - T['n'][0]; tr = tt(d); ris = bp(rng.standard_normal(len(tr)), 500, 9000) * (tr / d) ** 2.4
ris += .5 * np.sin(2 * np.pi * np.cumsum(180 * 2 ** (2.2 * tr / d)) / SR) * (tr / d) ** 2
put(ris, T['n'][0], .42)
out[int(T['negro'] * SR): int(T['boom'] * SR)] = 0   # silencio total
# 10.7 · el golpe y el acorde final
put(golpe(110, 30, 3.2, 1.5), T['boom'], 1.25); put(campana(146.8, 4.5, .8), T['boom'], .28); put(campana(293.7, 4.0, 1.0), T['boom'] + .02, .12)
put(pad([73.4, 110, 146.8, 220, 293.7, 349.2], DUR - T['boom'], .25, 1.8), T['boom'], .62)
put(golpe(70, 34, 1.5, 3), T['marca'], .7); put(campana(220, 1.5, 2.4), T['marca'], .1)
# reverberación de sala grande
ir_t = tt(2.6); ir = rng.standard_normal((len(ir_t), 2)) * np.exp(-ir_t * 2.4)[:, None]
st = np.stack([out, out], 1); wet = np.stack([fftconvolve(out, lp(ir[:, c], 5200))[:N] for c in (0, 1)], 1)
wet[int(T['negro'] * SR): int(T['boom'] * SR)] = 0
mix = st + .028 * wet
mix /= np.max(np.abs(mix)) * 1.12
fade = np.minimum(1, (DUR - tt(DUR)) / .5)[:, None]
sf.write(sys.argv[1] if len(sys.argv) > 1 else 'musica.wav', mix * fade, SR)
