# armar.py : base v3 (vertical bv/ y horizontal bh/). Platillos con zoom, tripticos, enlaces a cuadros ya hechos.
import cv2, numpy as np, os, json, sys
from multiprocessing import Pool
def link(a,b):
    if os.path.exists(b): os.remove(b)
    os.link(a,b)
def links():
    for src,dst in (('base2','bv'),('baseh','bh')):
        for a0,a1,b0 in ((324,474,282),(474,594,432),(594,633,552),(1224,1425,1260)):
            for n in range(a0,a1): link(f'{src}/{n:05d}.jpg', f'{dst}/{b0+n-a0:05d}.jpg')
# platillos: (archivo, cx, cy, cuadro inicio, cuadro fin)
D=[('p1',.5,.52,699,813),('p2',.5,.52,813,842),('p3',.5,.5,842,873),('p4',.5,.5,873,899),('p5',.5,.57,899,925),('p6',.5,.57,925,953),('p7',.5,.55,953,977),('p8',.5,.52,977,1011)]
IM={}
def dish(n):
    for f,cx,cy,a,b in D:
        if a<=n<b: break
    if f not in IM: IM[f]=cv2.imread(f'pl/{f}.png')
    im=IM[f]; t=(n-a)/30; z=1.0+0.22*np.exp(-t/0.1)+0.05*t
    for out,(ow,oh),(cw,ch) in (('bv',(1080,1920),(1152,2048)),('bh',(1920,1080),(2048,1152))):
        w,h=cw/z,ch/z; x=min(max(cx*2048,w/2),2048-w/2); y=min(max(cy*2048,h/2),2048-h/2)
        M=np.float32([[ow/w,0,-(x-w/2)*ow/w],[0,oh/h,-(y-h/2)*oh/h]])
        o=cv2.warpAffine(im,M,(ow,oh),flags=cv2.INTER_AREA if z<1.05 else cv2.INTER_LINEAR)
        cv2.imwrite(f'{out}/{n:05d}.jpg',o,[cv2.IMWRITE_JPEG_QUALITY,95])
def rv(n): return cv2.imread(f'bv/{n:05d}.jpg')
def pan(im): return cv2.resize(im,(640,1138),interpolation=cv2.INTER_AREA)[29:1109]
def hz(n):
    if 591<=n<699:
        i=n-591;k=i//54;o=i%54
        src=[rv(591+o),rv(645+o),cv2.imread(f'clips/c3/{o+1:03d}.jpg')]
        im=np.hstack([pan(src[(j+k)%3]) for j in range(3)])
    elif 1011<=n<1131:
        i=n-1011;k=i//24;o=i%24
        im=np.hstack([pan(rv(1011+((k+2*j)%5)*24+o)) for j in range(3)])
    else: im=cv2.resize(rv(n),(1920,3413))[1166:2246]
    cv2.imwrite(f'bh/{n:05d}.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,95])
if __name__=='__main__':
    if sys.argv[1]=='links': links()
    elif sys.argv[1]=='dish': Pool(4).map(dish,range(699,1011),chunksize=16)
    else: Pool(4).map(hz,list(range(591,699))+list(range(1011,1260)),chunksize=16)
    print('ok',sys.argv[1])
