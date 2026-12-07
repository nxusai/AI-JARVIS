# Transiciones nuevas sobre "EDICION ABRAM.mp4": destellos + transformación (entrada) y fuego que se consume (salida).
# Lee cuadros de fr/ (video original), mo/ (transformación de Kling) y brasas/; escribe out/NNNNN.png
import numpy as np, cv2
rng = np.random.default_rng(3)
R = lambda n: cv2.imread(f'fr/{n:05d}.png').astype(np.float32)
W, H = 1080, 1920
def zoom(im, z, dx=0, dy=0):
    M = np.float32([[z, 0, (1-z)*W/2+dx], [0, z, (1-z)*H/2+dy]])
    return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def rgbsplit(im, k):
    o = im.copy(); o[..., 2] = np.roll(im[..., 2], k, 1); o[..., 0] = np.roll(im[..., 0], -k, 1); return o
def rayas(im, g):
    o = im.copy()
    for _ in range(int(3+8*g)):
        y = rng.integers(0, H-60); h = rng.integers(8, 60); o[y:y+h] = np.roll(o[y:y+h], int(rng.integers(-90, 90)*g), 1)
    return o
def destello(n):
    im = R(n); im = zoom(im, 1.12); g = im.mean(2, keepdims=True)
    im = np.clip((g*np.float32([0.55, 0.85, 1.15]))*1.5 - 40, 0, 255)*0.75 + im*0.45
    return rgbsplit(im, 22)
FL = {609: 810, 610: 810, 615: 870, 616: 870, 622: 1458, 623: 1458}
# ---- ENTRADA: cuadros 606..667 (20.20 s a 22.27 s)
for n in range(606, 668):
    if n < 629:
        g = (n-606)/22
        src = n if n < 618 else 618 + (n-618)*2
        im = FL[n] and destello(FL[n]) if n in FL else R(src)
        if n not in FL:
            im = rgbsplit(im, int(3+16*g)); im = rayas(im, g) if n % 3 == 0 or n > 624 else im
        im = zoom(im, 1.03+0.05*g, rng.uniform(-1, 1)*(4+22*g), rng.uniform(-1, 1)*(4+22*g))
        if n >= 626: im = im + (n-625)*22          # sube el brillo justo antes de transformarse
    else:
        tm = 0.9 + (n-629)/38*2.1
        im = cv2.imread(f'mo/{min(73, int(round(tm*24))+1):03d}.png').astype(np.float32)
        s = max(0, 1-(n-629)/12)
        im = zoom(im, 1+0.04*s, rng.uniform(-1, 1)*14*s, rng.uniform(-1, 1)*14*s) + 70*s
    cv2.imwrite(f'out/{n:05d}.png', np.clip(im, 0, 255).astype(np.uint8))
# ---- SALIDA: cuadros 1458..1499 (48.60 s a 49.97 s)
F = R(1458)
lum = cv2.cvtColor(F.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)/255
ruido = cv2.resize(rng.random((26, 15)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
mapa = cv2.GaussianBlur(lum*0.55 + ruido*0.45, (0, 0), 16); mapa = (mapa-mapa.min())/(mapa.max()-mapa.min())
for n in range(1458, 1500):
    e = min(1, (n-1458)/18)
    B = R(1476+(1476-n)) if n < 1476 else R(n)
    s = (1-e)**3
    B = zoom(B, 1+0.42*s, rng.uniform(-1, 1)*26*s, rng.uniform(-1, 1)*26*s)
    B = B + np.float32([20, 70, 150])*0.55*(1-e)**2          # resplandor naranja que se apaga
    p = (n-1458)/21
    thr = p*1.25 - 0.12
    a = np.clip((mapa-thr)/0.14, 0, 1)[..., None]
    borde = np.clip(1-np.abs((mapa-thr)/0.14-0.5)*2, 0, 1)[..., None]*(a > 0)
    Fz = zoom(F, 1+0.22*p)
    im = B*(1-a) + Fz*a + borde*np.float32([90, 190, 255])*0.9
    k = n-1458; br = cv2.imread(f'brasas/b{k:03d}.png', cv2.IMREAD_UNCHANGED).astype(np.float32)
    fade = min(1, (1499-n)/14)
    im = im + br[..., :3]*(br[..., 3:]/255)*fade*1.1
    cv2.imwrite(f'out/{n:05d}.png', np.clip(im, 0, 255).astype(np.uint8))
