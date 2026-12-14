# horiz.py : arma los cuadros horizontales (1920x1080) de los tramos que vienen de video vertical
import cv2, numpy as np, sys
from multiprocessing import Pool
V='base2/%05d.jpg'; Hh='baseh/%05d.jpg'
def rd(n): return cv2.imread(V%n)
def bgfg(n, x):
    im=rd(n); bg=cv2.resize(im,(1920,3413))[1166:2246]; bg=cv2.GaussianBlur(bg,(0,0),30); bg=(bg*0.45).astype(np.uint8)
    fg=cv2.resize(im,(608,1080),interpolation=cv2.INTER_AREA).astype(np.float32)
    m=np.ones((1080,608),np.float32); r=40
    for i in range(r): m[:,i]*=i/r; m[:,607-i]*=i/r
    m=m[...,None]; out=bg.astype(np.float32); out[:,x:x+608]=out[:,x:x+608]*(1-m)+fg*m
    return out.astype(np.uint8)
def tri(n):
    i=n-633; k=i//54; o=i%54; ps=[]
    for j,d in enumerate((0,3,5)):
        f=rd(633+((k+d)%8)*54+o); f=cv2.resize(f,(640,1138),interpolation=cv2.INTER_AREA)[29:1109]; ps.append(f)
    return np.hstack(ps)
def fill(n): return cv2.resize(rd(n),(1920,3413))[1166:2246]
def job(n):
    if 474<=n<594: im=bgfg(n,1130)
    elif 633<=n<1065: im=tri(n)
    elif 1065<=n<1224: im=fill(n)
    else: im=bgfg(n,656)
    cv2.imwrite(Hh%n,im,[cv2.IMWRITE_JPEG_QUALITY,95])
if __name__=='__main__':
    ns=list(range(474,594))+list(range(633,1425))
    Pool(4).map(job,ns,chunksize=20); print('ok',len(ns))
