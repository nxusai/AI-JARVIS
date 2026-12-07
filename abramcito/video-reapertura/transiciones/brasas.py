# Genera brasas doradas subiendo (PNG con alfa) para superponer: python3 brasas.py carpeta n_cuadros
import sys, os, numpy as np
from PIL import Image, ImageFilter
out, N = sys.argv[1], int(sys.argv[2]); os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7); W, H, P = 540, 960, 170
x = rng.uniform(0, W, P); y = rng.uniform(H*0.2, H*1.1, P); vy = rng.uniform(6, 22, P); vx = rng.uniform(-3, 3, P)
r = rng.uniform(1.2, 3.8, P); ph = rng.uniform(0, 6.28, P)
yy, xx = np.mgrid[0:H, 0:W]
for f in range(N):
    a = np.zeros((H, W), np.float32)
    for i in range(P):
        cx = x[i] + vx[i]*f + 8*np.sin(ph[i] + f*0.35); cy = y[i] - vy[i]*f
        if -5 < cy < H+5:
            x0, x1, y0, y1 = int(max(cx-8,0)), int(min(cx+8,W)), int(max(cy-8,0)), int(min(cy+8,H))
            if x1 > x0 and y1 > y0:
                d = (xx[y0:y1, x0:x1]-cx)**2 + (yy[y0:y1, x0:x1]-cy)**2
                a[y0:y1, x0:x1] += np.exp(-d/(r[i]**2)) * (0.6 + 0.4*np.sin(ph[i]+f*0.9))
    a = np.clip(a, 0, 1)
    g = np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32)/255
    al = np.clip(a + g*1.6, 0, 1)
    rgb = np.dstack([np.full_like(a, 255), 150 + 90*a, 40 + 120*a]).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, (al*255).astype(np.uint8)]), 'RGBA').resize((1080, 1920), Image.BILINEAR).save(f'{out}/b{f:03d}.png')
