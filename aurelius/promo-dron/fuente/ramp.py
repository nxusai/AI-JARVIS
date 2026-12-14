# ramp.py <json>  : toma de dron -> cuadros verticales 1080x1920 con rampa de velocidad, desenfoque de movimiento,
# encuadre que sigue (cx) y cajas difuminadas (otros negocios)
import sys, json, subprocess, numpy as np, cv2
c = json.load(open(sys.argv[1]))
FPS_S = 30000/1001; W, H = c.get('W',3414), c.get('H',1920); OW, OH = c.get('OW',1080), c.get('OH',1920)
ss = c['ss']; kt = np.array(c['time']); kc = np.array(c['cx']); out0 = c['out0']; outdir = c['outdir']
T0, T1 = kt[0,0], kt[-1,0]; n = int(round((T1-T0)*30))
tt = T0 + np.arange(n+1)/30.0
f = np.interp(tt, kt[:,0], kt[:,1])
k = c.get('smooth', 9); pad = np.pad(f, k, mode='edge'); ker = np.ones(2*k+1)/(2*k+1)
fs = np.convolve(pad, ker, mode='valid'); fs[0] = f[0]; fs[-1] = f[-1]; fs = np.maximum.accumulate(fs)
cxs = lambda s: float(np.interp(s, kc[:,0], kc[:,1]))
# suavizar cx
sg = np.linspace(kc[0,0], kc[-1,0], 400); cg = np.interp(sg, kc[:,0], kc[:,1]); cg = np.convolve(np.pad(cg, 12, mode='edge'), np.ones(25)/25, mode='valid')
cxs = lambda s: float(np.interp(s, sg, cg))
boxes = c.get('boxes', [])
p = subprocess.Popen(['ffmpeg','-v','error','-ss',str(ss),'-i',c['src'],'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','bgr24','-'], stdout=subprocess.PIPE, bufsize=W*H*3)
cur = -1; frame = None
def get(i):
    global cur, frame
    while cur < i:
        b = p.stdout.read(W*H*3)
        if len(b) < W*H*3: return frame
        frame = np.frombuffer(b, np.uint8).reshape(H, W, 3); cur += 1
    return frame
yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32)
for j in range(n):
    a = (fs[j]-ss)*FPS_S; b = (fs[j+1]-ss)*FPS_S
    i0 = int(round(a)); i1 = max(i0+1, int(round(b)))
    idx = list(range(i0, i1));
    if len(idx) > 8: idx = [idx[int(q)] for q in np.linspace(0, len(idx)-1, 8)]
    acc = np.zeros((OH, OW, 3), np.float32)
    for i in idx:
        fr = get(i); s = ss + i/FPS_S; cx = cxs(s)*W
        cx = min(max(cx, OW/2), W-OW/2)
        acc += cv2.getRectSubPix(fr, (OW, OH), (cx, H/2)).astype(np.float32)
    img = acc/len(idx)
    smid = (fs[j]+fs[j+1])/2; cxm = min(max(cxs(smid)*W, OW/2), W-OW/2); x0c = cxm-OW/2
    mask = np.zeros((OH, OW), np.float32)
    for bx in boxes:
        kb = np.array(bx)
        if smid < kb[0,0] or smid > kb[-1,0]: continue
        v = [float(np.interp(smid, kb[:,0], kb[:,q])) for q in range(1,5)]
        x0, y0, x1, y1 = v[0]*W-x0c, v[1]*H, v[2]*W-x0c, v[3]*H
        if x1-x0 < 4 or y1-y0 < 4: continue
        cv2.rectangle(mask, (int(x0), int(y0)), (int(x1), int(y1)), 1.0, -1)
    if mask.max() > 0:
        mask = cv2.GaussianBlur(mask, (0,0), 28*OH/1920)[..., None]
        bl = cv2.GaussianBlur(img, (0,0), 16*OH/1920)
        img = img*(1-mask) + bl*mask
    cv2.imwrite(f'{outdir}/{out0+j:05d}.jpg', np.clip(img,0,255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
p.kill(); print('ok', sys.argv[1], n)
