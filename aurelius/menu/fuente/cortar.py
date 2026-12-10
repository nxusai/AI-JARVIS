# Corta cada foto de las hojas mejoradas y le devuelve su transparencia. Uso: python cortar.py hoja.png h1 [h3 h4]
import sys, json, numpy as np, cv2
from PIL import Image
F='/home/user/AI-JARVIS/aurelius/menu/fotos/'
pos=json.load(open('pos.json')); up=cv2.imread(sys.argv[1]); hs=sys.argv[2:]
for k,h in enumerate(hs):
    oy=1600*k; s=up.shape[1]/2400
    for n,(hh,x,y,w,hgt) in pos.items():
        if hh!=h: continue
        y+=oy; m=30
        X0,Y0,X1,Y1=[int(round(v*s)) for v in (x-m,y-m,x+w+m,y+hgt+m)]
        rec=up[Y0:Y1,X0:X1].astype(np.float32)
        a0=np.array(Image.open(F+n+'.png').convert('RGBA').split()[3].resize((int(round(w*s)),int(round(hgt*s))),Image.LANCZOS))
        A=np.zeros(rec.shape[:2],np.uint8); p=int(round(m*s)); A[p:p+a0.shape[0],p:p+a0.shape[1]]=a0[:rec.shape[0]-p,:rec.shape[1]-p]
        dist=np.abs(rec-np.float32([11,22,20])).max(2)            # qué tan distinto es del fondo (BGR)
        fg=(dist>26).astype(np.uint8)*255
        k1=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25))
        cerca=cv2.dilate(A,k1); dentro=cv2.erode((A>200).astype(np.uint8)*255,k1)
        al=np.maximum(np.minimum(cerca,fg),dentro)
        al=cv2.GaussianBlur(al,(0,0),1.3)
        out=np.dstack([rec[...,::-1].astype(np.uint8),al])
        im=Image.fromarray(out,'RGBA'); bb=im.split()[3].point(lambda v:255 if v>12 else 0).getbbox(); im=im.crop(bb)
        if max(im.size)>1700: im.thumbnail((1700,1700),Image.LANCZOS)
        im.save(F+n+'.png'); print(n,im.size)
