import cv2,numpy as np,json,glob,sys
fs=sorted(glob.glob('tv/f*.jpg'));G=[cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2GRAY) for f in fs]
ref=int(round((5.5-3.0)*30))  # índice del cuadro de referencia
Q0=np.float32([[240,190],[632,346],[590,672],[207,640]])
def track(i0,step):
  out={i0:Q0.copy()};Q=Q0.copy();i=i0
  while 0<=i+step<len(G):
    a,b=G[i],G[i+step]
    m=np.zeros_like(a);cv2.fillConvexPoly(m,cv2.convexHull(Q.astype(np.int32)),255)
    m=cv2.dilate(m,np.ones((41,41),np.uint8))  # incluir borde del televisor
    p=cv2.goodFeaturesToTrack(a,400,0.01,6,mask=m)
    q,st,_=cv2.calcOpticalFlowPyrLK(a,b,p,None,winSize=(31,31),maxLevel=4)
    r,st2,_=cv2.calcOpticalFlowPyrLK(b,a,q,None,winSize=(31,31),maxLevel=4)
    ok=(st.ravel()==1)&(st2.ravel()==1)&(np.linalg.norm((r-p).reshape(-1,2),axis=1)<1.0)
    H,_=cv2.findHomography(p[ok],q[ok],cv2.RANSAC,2.0)
    Q=cv2.perspectiveTransform(Q.reshape(-1,1,2),H).reshape(-1,2);i+=step;out[i]=Q.copy()
  return out
R=track(ref,1);R.update(track(ref,-1))
json.dump({str(k):v.round(1).tolist() for k,v in sorted(R.items())},open('tv.json','w'))
for k in [0,30,60,75,90,120,149]:
  if k<len(G):
    im=cv2.imread(fs[k]);cv2.polylines(im,[R[k].astype(np.int32)],True,(0,0,255),4);cv2.imwrite(f'tv_chk{k:03d}.jpg',cv2.resize(im,(360,640)))
print(len(R))
