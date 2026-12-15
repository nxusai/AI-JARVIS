import cv2,numpy as np,json,sys,os
from ai_edge_litert.interpreter import Interpreter
B='web/base';FPS=30
SEG=[(1.56,2.46),(3.80,6.58),(11.74,14.08),(14.52,17.68),(26.42,28.98),(33.04,36.94),(52.42,55.70),(68.76,70.72)]
HOOK=3.1;S0=6.6
T=[HOOK];
for a,b in SEG:T.append(T[-1]+(b-a))
TE=T[-1]                       # fin de la plática
CL=TE+(32.27-(S0+TE))          # empieza "perdiera"
END=S0+0;FIN=CL+6.63;DUR=FIN+5.3
def tt(i,frac):return T[i]+frac
# pista de video: (T0,T1,tipo,args)
V=[(0,HOOK,'song',dict(src0=S0,z0=1.0,z1=1.12)),
 (T[0],T[1],'face',dict(seg=0,z=1.25)),
 (T[1],T[2],'face',dict(seg=1,z=1.6)),
 (T[2],T[3],'face',dict(seg=2,z=1.25)),
 (T[3],T[3]+1.08,'face',dict(seg=3,z=1.6)),
 (T[3]+1.08,T[4],'song',dict(src0=12.5,z0=1.0,z1=1.06)),
 (T[4],T[5],'face',dict(seg=4,z=1.25)),
 (T[5],T[5]+1.16,'face',dict(seg=5,z=1.6)),
 (T[5]+1.16,T[5]+2.46,'song',dict(src0=44.6,z0=1.0,z1=1.05)),
 (T[5]+2.46,T[6],'song',dict(src0=51.6,z0=1.0,z1=1.05)),
 (T[6],T[6]+1.66,'room',dict(src0=2.5,z0=1.0,z1=1.06)),
 (T[6]+1.66,T[7],'face',dict(seg=6,z=1.25)),
 (T[7],T[8],'face',dict(seg=7,z=1.45,push=0.12)),
 (TE,FIN+0.0,'song',dict(src0=S0+TE,z0=1.0,z1=1.0)),
 (FIN,DUR,'song',dict(src0=S0+FIN,z0=1.05,z1=1.12,slow=0.5))]
if sys.argv[1]=='info':
    print(json.dumps(dict(T=T,TE=TE,CL=CL,FIN=FIN,DUR=DUR)));sys.exit()
os.makedirs(B,exist_ok=True)
it=Interpreter(model_path='seg.tflite');it.allocate_tensors();ii=it.get_input_details()[0]['index'];oo=it.get_output_details()[0]['index']
def mask(im):
    x=cv2.resize(cv2.cvtColor(im,cv2.COLOR_BGR2RGB),(256,256)).astype('float32')/255
    it.set_tensor(ii,x[None]);it.invoke();y=it.get_tensor(oo)[0];e=np.exp(y-y.max(-1,keepdims=True));p=e/e.sum(-1,keepdims=True)
    return cv2.resize(1-p[...,0],(1080,1920))
yy=np.linspace(0,1,1920)[:,None];low=np.clip((yy-0.62)/0.12,0,1).astype('float32')
caps={'h':cv2.VideoCapture('h.mp4'),'song':cv2.VideoCapture('v197.mp4'),'room':cv2.VideoCapture('v196.mp4')}
def grab(k,t):
    c=caps[k];c.set(cv2.CAP_PROP_POS_FRAMES,int(round(t*FPS)));ok,f=c.read();return f
def crop(im,z,cx,cy):
    w=1080/z;h=1920/z;x=min(max(cx*1080-w/2,0),1080-w);y=min(max(cy*1920-h/2,0),1920-h)
    M=np.float32([[z,0,-x*z],[0,z,-y*z]]);return cv2.warpAffine(im,M,(1080,1920),flags=cv2.INTER_CUBIC)
def grade(im,c=1.08,s=1.12,warm=True):
    f=im.astype('float32');g=f.mean(2,keepdims=True);f=g+(f-g)*s;f=(f-128)*c+128
    if warm:f[...,2]*=1.03;f[...,0]*=0.97
    return np.clip(f,0,255).astype('uint8')
for (a,b,kind,p) in V:
    n0=int(round(a*FPS));n1=int(round(b*FPS));prev=None
    for n in range(n0,n1):
        u=(n-n0)/max(1,n1-n0-1)
        if kind=='face':
            sa=SEG[p['seg']][0]+(n/FPS-T[p['seg']]);im=grab('h',sa);m=mask(im);prev=m if prev is None else 0.6*prev+0.4*m;m=prev
            al=np.maximum(cv2.GaussianBlur(m,(0,0),6),low)[...,None]
            bg=cv2.GaussianBlur(im,(0,0),26).astype('float32')*np.float32([0.42,0.44,0.50])
            im=(im*al+bg*(1-al)).astype('uint8')
            z=p['z']+p.get('push',0.03)*u;cy=0.56 if p['z']<1.4 else 0.53
            out=grade(crop(im,z,0.37,cy),1.06,1.1)
        else:
            t=p['src0']+(n-n0)/FPS*p.get('slow',1);im=grab(kind,t)
            out=grade(crop(im,p['z0']+(p['z1']-p['z0'])*u,0.5,0.45))
        cv2.imwrite(f'{B}/f{n:05d}.jpg',out,[cv2.IMWRITE_JPEG_QUALITY,93])
print('ok',int(round(DUR*FPS)))
