# 7) WebGL yokken gosterilen duran gorsel: acik burger, saydam zeminde (katman.js ile ayni araliklar)
import sys,json,numpy as np,cv2
from PIL import Image
C,CIK=sys.argv[1:3]; v=json.load(open(C+'/katman.json')); at=np.asarray(Image.open(C+'/burger-katman.webp').convert('RGBA')).astype(np.float32); at[...,:3]*=at[...,3:]/255
KAT=v['kat']; DIZI=['ekmek','sos','ch1','k1','ch2','k2','domates','marul','alt']; ARA=[84,64,126,76,126,72,62,78]; ARKA={'ch1a':'ch1','ch2a':'ch2','marula':'marul'}
Y={}; y=0
for i,a in enumerate(DIZI): Y[a]=y; y+=ARA[i] if i<8 else 0
X0,Y0,W,H=150,290,1030,int(1400+y-290+20); T=np.zeros((H,W,4),np.float32)
def koy(par,x,y):
    h,w=par.shape[:2]; x,y=int(x-X0),int(y-Y0); a,b=max(0,-y),max(0,-x); p=par[a:min(h,H-y),b:min(w,W-x)]; z=T[y+a:y+a+p.shape[0],x+b:x+b+p.shape[1]]; z[:]=p+z*(1-p[...,3:]/255)
def kat(ad): k=KAT[ad]; koy(at[k[1]:k[1]+k[3],k[0]:k[0]+k[2]],k[4],k[5]+Y[ARKA.get(ad,ad)])
IP={'a':('ch1','k1',822,802,[(275,288,15,64),(452,436,25,118),(522,531,12,50),(702,690,18,86),(862,878,27,190),(934,926,11,44),(1050,1038,16,74)]),'b':('k1','ch2',952,958,[(292,280,17,58),(402,414,22,84),(548,541,12,40),(636,652,24,150),(772,760,14,52),(908,921,21,78),(1022,1014,13,44)]),'c':('ch2','k2',1004,980,[(262,276,14,60),(330,318,24,200),(566,578,20,92),(640,632,12,48),(792,806,26,128),(958,946,17,76),(1046,1052,12,46)])}
def ip(ad):
    u,a,yu,ya,L=IP[ad]; y0=yu+Y[u]; B=ya+Y[a]-y0; h=int(B); yy,xx=np.mgrid[0:h,0:W].astype(np.float32); xx+=X0; R=np.zeros((h,W,4),np.float32); en=np.full((h,W),-1e3,np.float32); nx=np.zeros((h,W),np.float32)
    for xa,xb,k,w in L:
        s=B/w
        if s>=1: continue
        t=yy/B; lam=5+k*.62; xc=xa+(xb-xa)*t+np.sin(t*3.1416)*k*.1; hw=k*(np.exp(-yy/lam)+np.exp(-(B-yy)/lam))+k*.4*(1-s)**.6+.9; e=hw-abs(xx-xc); m=e>en; en[m]=e[m]; nx[m]=np.clip((xx-xc)/hw,-1,1)[m]
    al=np.clip(en+.5,0,1); nz=np.sqrt(1-nx*nx); n=np.dstack([nx,np.full_like(nx,.12),nz]); Lg=np.array([-.45,.55,.7]); Lg/=np.linalg.norm(Lg); f=n@Lg; ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
    c=np.array([.74,.36,.02])+(np.array([.99,.67,.10])-np.array([.74,.36,.02]))*ss(-.25,.62,f)[...,None]; c=c+(np.array([1,.87,.52])-c)*(ss(.7,1,f)*.8)[...,None]; R[...,:3]=np.clip(c,0,1)*255*al[...,None]; R[...,3]=al*255; koy(R,X0,y0)
def susam():
    rng=np.random.default_rng(6); S=KAT['susam']
    for sx,sy,w,h,x,y in v['susam']:
        p=at[S[1]+sy:S[1]+sy+h,S[0]+sx:S[0]+sx+w]; k=18; q=cv2.copyMakeBorder(p,k,k,k,k,cv2.BORDER_CONSTANT,value=(0,0,0,0)); hh,ww=q.shape[:2]; q=cv2.warpAffine(q,cv2.getRotationMatrix2D((ww/2,hh/2),float(rng.uniform(-60,60)),1),(ww,hh),flags=cv2.INTER_CUBIC); q=np.clip(q,0,255); koy(q,x-k+(x-665)*.05+rng.uniform(-17,17),y-k-rng.uniform(8,64))
for ad in ['alt','marula','domates','marul','ch2a','*c','k2','*b','ch2','ch1a','*a','k1','ch1','sos','ekmek']: ip(ad[1]) if ad[0]=='*' else kat(ad)
susam(); a=T[...,3:]; r=np.where(a>0,T[...,:3]/np.maximum(a,1)*255,0); im=Image.fromarray(np.dstack([np.clip(r,0,255),a]).round().astype(np.uint8)); bb=im.getchannel('A').point(lambda q:255 if q>8 else 0).getbbox(); im=im.crop(bb); im=im.resize((760,round(760*im.height/im.width)),Image.LANCZOS); im.save(CIK,quality=86,method=5); import os; print(im.size,os.path.getsize(CIK)//1024,'KB')
z=Image.new('RGB',im.size,(13,78,146)); z.paste(im,(0,0),im); z.save(C+'/acik-bak.jpg',quality=88)
