"""Sonido original de la invitación: cincel sobre mármol, penumbra y la luz al final.
Uso: python sonido.py salida.wav     Tiempos iguales a los de invitacion.html (T)."""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 13.5
G = [0.5, 1.3, 2.1, 3.5, 4.3, 5.6, 6.5, 7.8, 8.8]; LUZ = (9.6, 10.15)
rng = np.random.default_rng(23); N = int(SR * DUR); out = np.zeros(N)
def tt(d): return np.arange(int(SR * d)) / SR
def put(x, at, g=1.0):
    i = int(at * SR); j = min(N, i + len(x))
    if i < N: out[i:j] += g * x[: j - i]
def f(x, kind, fr): return sosfilt(butter(2, fr, kind, fs=SR, output='sos'), x)
def cincel(k):                                     # golpe de metal sobre piedra
    t = tt(.5); metal = sum(np.sin(2 * np.pi * fr * t) * np.exp(-t * d) for fr, d in [(2950 + 60 * k, 38), (4300, 55), (6100, 80)]) * .33
    piedra = f(rng.standard_normal(len(t)), 'band', [250, 2600]) * np.exp(-t * 34)
    bajo = np.sin(2 * np.pi * np.cumsum(52 + 60 * np.exp(-t * 30)) / SR) * np.exp(-t * 11)
    return metal * .6 + piedra * .9 + bajo * .9
def grava(d=.45):                                  # polvo y esquirlas que caen
    t = tt(d); return f(rng.standard_normal(len(t)), 'high', 3500) * np.exp(-t * 9) * (rng.random(len(t)) > .93)
def pad(freqs, d, a, r, corte=1500):
    t = tt(d); x = np.zeros(len(t))
    for fr in freqs:
        for det in (-.3, 0, .35): x += np.sin(2 * np.pi * (fr + det) * t + rng.uniform(0, 6.28))
    return f(x / (3 * len(freqs)), 'low', corte) * np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
def campana(fr, d, dec): t = tt(d); return (np.sin(2 * np.pi * fr * t) + .4 * np.sin(2 * np.pi * fr * 2.01 * t) + .15 * np.sin(2 * np.pi * fr * 3.0 * t)) * np.exp(-t * dec)
# penumbra: zumbido grave hasta que llega la luz
t = tt(DUR); dr = (np.sin(2 * np.pi * 36.7 * t) + .5 * np.sin(2 * np.pi * 55 * t + .3)) * (.6 + .4 * np.sin(2 * np.pi * .09 * t))
out += .2 * dr * np.minimum(1, t / .5) * np.clip((LUZ[1] - t) / .6, 0, 1)
put(pad([73.4, 110, 146.8, 174.6], LUZ[0] - .2, 1.5, .6, 900), .2, .3)
for k, g in enumerate(G): put(cincel(k), g, 1.0); put(grava(), g + .06, .5)
# subida y la luz: acorde mayor cálido con campanas
d = LUZ[1] - LUZ[0] + .25; tr = tt(d); put(f(rng.standard_normal(len(tr)), 'band', [600, 9000]) * (tr / d) ** 2.2, LUZ[0] - .25, .32)
t0 = LUZ[1]
put(np.sin(2 * np.pi * np.cumsum(34 + 70 * np.exp(-tt(2.6) * 20)) / SR) * np.exp(-tt(2.6) * 1.7), t0, 1.0)
put(pad([73.4, 110, 146.8, 185, 220, 293.7, 370], DUR - t0, .35, 2.0, 2600), t0, .7)
for i, fr in enumerate([587.3, 740, 880, 1174.7, 1480]): put(campana(fr, 3.2, 1.5), t0 + .05 + i * .11, .075)
ir_t = tt(2.8); wet = np.stack([fftconvolve(out, f(rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.2), 'low', 5500))[:N] for _ in (0, 1)], 1)
mix = np.stack([out, out], 1) + .03 * wet; mix /= np.max(np.abs(mix)) * 1.12
sf.write(sys.argv[1] if len(sys.argv) > 1 else 'sonido.wav', mix * np.minimum(1, (DUR - tt(DUR)) / .7)[:, None], SR)
