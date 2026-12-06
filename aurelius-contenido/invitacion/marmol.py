"""Textura de mármol blanco con vetas grises y doradas, hecha con ruido (sin fotos). Uso: python marmol.py marmol.jpg"""
import sys, numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
W, H = 1080, 1920; rng = np.random.default_rng(4)
def ruido(s, seed):
    r = np.random.default_rng(seed).standard_normal((H, W)); n = gaussian_filter(r, s, mode='wrap'); return n / np.abs(n).max()
def fbm(base, seed): return sum(ruido(base / 2 ** i, seed + i) / 2 ** i for i in range(5))
y, x = np.mgrid[0:H, 0:W].astype(float)
W1 = fbm(420, 1) * 1.15 + fbm(90, 20) * .16 + fbm(22, 21) * .035
def vetas(freq, ang, seed, fase=0.0):
    u = (x * np.cos(ang) + y * np.sin(ang)) / freq + W1 + fbm(300, seed) * .5 + fase
    v = np.abs(np.sin(np.pi * u))
    quiebre = np.clip(fbm(240, seed + 7) * 2.2 + .55, 0, 1)          # la veta aparece y desaparece
    return (np.exp(-(v / .018) ** 2) * .9 + np.exp(-(v / .085) ** 2) * .32 + np.exp(-(v / .26) ** 2) * .10) * quiebre
g1 = vetas(760, .95, 40)
g2 = vetas(430, 1.2, 60, .37) * .6
g3 = vetas(210, .7, 65, .11) * .28
oro = np.exp(-(np.abs(np.sin(np.pi * ((x * np.cos(1.05) + y * np.sin(1.05)) / 900 + W1 + .21))) / .012) ** 2) * np.clip(fbm(260, 90) * 2.5 + .2, 0, 1)
nube = fbm(380, 100) * .6 + fbm(60, 120) * .1
base = np.array([240, 237, 231.]) + nube[..., None] * np.array([13, 13, 15.])
gris = np.clip(g1 + g2 + g3, 0, 1.15)
img = base - gris[..., None] * np.array([92, 90, 84.])
img = img * (1 - oro[..., None] * .7) + oro[..., None] * .7 * np.array([186, 140, 62.])
img = gaussian_filter(img, (0.6, 0.6, 0)) + rng.standard_normal((H, W, 1)) * 1.4
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(sys.argv[1] if len(sys.argv) > 1 else 'marmol.jpg', quality=93)
