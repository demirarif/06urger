# 5) katmanlari tek dosyaya paketle; olculer sahnenin 1330x2661 tuvalinde
import sys,numpy as np,cv2,json,os
from PIL import Image
O,C=sys.argv[1:3]; X0,Y0=105,330; P=6
AD=[('ekmek','ust-ekmek-ciplak'),('susam','susam'),('sos','sos'),('ch1','cheddar1'),('ch1a','cheddar1-arka'),('k1','kofte1'),('ch2','cheddar2'),('ch2a','cheddar2-arka'),('k2','kofte2'),('domates','domates'),('marul','marul'),('marula','marul-arka'),('alt','alt-ekmek')]
par=[]; 
for ad,d in AD:
    k=cv2.imread(f'{O}/kat-{d}.png',-1); a=k[...,3]>3; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; x0,x1,y0,y1=xs[0],xs[-1]+1,ys[0],ys[-1]+1; par.append((ad,k[y0:y1,x0:x1],x0,y0))
SL=np.load(O+'/susam-etiket.npy'); ks=cv2.imread(O+'/kat-susam.png',-1); serit=np.zeros((400,988,4),np.uint8); sx=sy=sh=0; SUS=[]
for i in range(1,SL.max()+1):
    q=cv2.dilate((SL==i).astype(np.uint8),np.ones((3,3),np.uint8))>0; baska=(SL>0)&(SL!=i); ys,xs=np.where(q); a0,a1,b0,b1=max(xs.min()-1,0),xs.max()+2,max(ys.min()-1,0),ys.max()+2; z=ks[b0:b1,a0:a1].copy(); z[...,3]=np.where(q[b0:b1,a0:a1]&~baska[b0:b1,a0:a1],z[...,3],0)
    h,w=z.shape[:2]
    if sx+w+4>988: sx=0; sy+=sh+4; sh=0
    serit[sy:sy+h,sx:sx+w]=z; SUS.append([int(sx),int(sy),int(w),int(h),int(a0+X0),int(b0+Y0)]); sx+=w+4; sh=max(sh,h)
serit=serit[:sy+sh]; par=[p for p in par if p[0]!='susam']; par.insert(1,('susam',serit,337-X0,373-Y0)); print('susam seridi',serit.shape)
W=max(p[1].shape[1] for p in par)+2*P; W+=(-W)%4; H=sum(p[1].shape[0]+2*P for p in par); H+=(-H)%4; at=np.zeros((H,W,4),np.uint8); y=0; M={}
for ad,k,x0,y0 in par:
    h,w=k.shape[:2]; at[y+P:y+P+h,P:P+w]=k; M[ad]=[int(P),int(y+P),int(w),int(h),int(x0+X0),int(y0+Y0)]; y+=h+2*P
rgba=cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA); rgba[rgba[...,3]==0]=0; im=Image.fromarray(rgba); im.save(C+'/burger-katman.webp',quality=89,method=6,alpha_quality=95); im.resize((W//2,H//2),Image.LANCZOS).save(C+'/burger-katman-m.webp',quality=86,method=6,alpha_quality=92)
s=json.load(open(O+'/susam.json')); 
# satir satir yaricap (ekmekler): 24 ornek
def yar(d,ad):
    k=cv2.imread(f'{O}/kat-{d}.png',-1)[...,3]>127; ax,ay,w,h,x,y=M[ad]; r=[]
    for t in np.linspace(0,1,24):
        q=np.where(k[min(int(y-Y0+t*(h-1)),k.shape[0]-1)])[0]; r.append(max(560-q[0],q[-1]-560) if len(q) else 0)
    return [int(v)+3 for v in r]
v={'boy':[W,H],'kat':M,'susam':SUS,'yar':{'ekmek':yar('ust-ekmek-ciplak','ekmek'),'alt':yar('alt-ekmek','alt')}}
json.dump(v,open(C+'/katman.json','w'),separators=(',',':')); print(json.dumps(v,separators=(',',':'))); print({f:os.path.getsize(C+'/'+f)//1024 for f in os.listdir(C)})
