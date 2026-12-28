# 4) susamlari ekmekten ayir (yalniz ust 340 satirda calisir)
import sys,numpy as np,cv2,json,time
from scipy import ndimage as nd
from scipy.optimize import least_squares
T0=time.time(); O=sys.argv[1]; K=cv2.imread(O+'/kat-ust-ekmek.png',-1); Z=520; k=K[:Z]; a=k[...,3]; c=k[...,:3]; H,W=a.shape; YY,XX=np.mgrid[0:H,0:W]
D=lambda m:cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5); el=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); ge=lambda m,r:cv2.dilate(m.astype(np.uint8),el(r))>0
ust=np.array([np.where(a[:,x]>127)[0][0] if (a[:,x]>127).any() else 9999 for x in range(W)]); xs=np.where(ust<400)[0]; cx=560.; y=ust[xs].astype(float); alt=445.
def egri(p,x): R,h_,n,m=p; t=np.clip(np.abs(x-cx)/R,0,1); return alt-h_*(1-t**n)**(1/m)
def f(p): r=egri(p,xs)-y; return np.where(r>0,.12*r,-r)
p=least_squares(f,[462,395,2.0,2.0],loss='soft_l1').x; e=egri(p,np.arange(W).astype(float)); ic=(a>127)&(YY<232)
bl=cv2.GaussianBlur(c,(0,0),.8).astype(int); B,G,R=bl[...,0],bl[...,1],bl[...,2]; med=cv2.medianBlur(cv2.resize(c,None,fx=.5,fy=.5),31); med=cv2.resize(med,(W,H)).astype(int)
beyaz=ic&(G>150)&(B>100)&((bl.sum(2)-med.sum(2))>110); siyah=ic&(bl.max(2)<82); disari=ic&(YY<e[None,:]-1.0); T=np.zeros((H,W),bool)
for sira,m in enumerate((beyaz,siyah)):
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,el(1)); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,el(2)); n,L,st,_=cv2.connectedComponentsWithStats(m)
    for i in range(1,n):
        x0,y0,w,h,al=st[i]; q=L[y0:y0+h,x0:x0+w]==i; ko=cv2.convexHull(np.argwhere(q)[:,::-1].astype(np.int32)); so=al/max(cv2.contourArea(ko),1); cxs,cys=x0+w/2,y0+h/2; gb=(G-B)[y0:y0+h,x0:x0+w][q].mean() if sira==0 else 99
        if gb>7 and 34<al<1500 and max(h,w)<78 and so>.62 and not(cys>196 and (cxs<200 or cxs>900)) and not(cys>150 and 380<cxs<740): T[y0:y0+h,x0:x0+w]|=q
T|=ge(T,4)&disari; T=ge(T,1)
parlak=bl.sum(2); L0=np.zeros((H,W),np.int32); say=0
n0,LK,sk,_=cv2.connectedComponentsWithStats(T.astype(np.uint8)); tekil=[i for i in range(1,n0) if max(sk[i][2],sk[i][3])<=47 and sk[i][4]<=900]; TB=T&~np.isin(LK,tekil)
for i in tekil: say+=1; L0[LK==i]=say
for sinif in(parlak>=300,parlak<300):
    m=TB&sinif; m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,el(1)); uz=cv2.GaussianBlur(cv2.distanceTransform(m,cv2.DIST_L2,5),(0,0),1.6); tep=(uz>=cv2.dilate(uz,el(8))-1e-4)&(uz>2.6); nt,LT=cv2.connectedComponents(tep.astype(np.uint8))
    for i in range(1,nt): say+=1; L0[LT==i]=say
isar=L0.copy(); isar[~T]=say+1; g3=np.dstack([np.clip(parlak/3,0,255).astype(np.uint8)]*3); L=cv2.watershed(g3,isar); L[(L==say+1)|(L<0)]=0
bos=T&(L==0); ind=nd.distance_transform_edt(L==0,return_distances=False,return_indices=True); L[bos]=L[tuple(ind)][bos]
st=[None]; yeni=np.zeros((H,W),np.int32); k_=0
for i in range(1,say+1):
    q=L==i; al=int(q.sum())
    if al<30: continue
    k_+=1; yeni[q]=k_; ys_,xs_=np.where(q); st.append((xs_.min(),ys_.min(),xs_.max()-xs_.min()+1,ys_.max()-ys_.min()+1,al))
L=yeni; T=L>0; print('susam',k_)
u=D(T)-D(~T); sa=np.clip(cv2.GaussianBlur(u,(0,0),.7)+.6,0,1)*(a/255.)
# altindaki kabuk: dusuk frekans cevreden, doku ekmegin temiz bolgesinden
dol=ge(T,8); disi=(YY<e[None,:]+5)|(a<200); tem=(~dol&~disi).astype(np.float32); C=c.astype(np.float32)
lf=sum(g*cv2.GaussianBlur(C*tem[...,None],(0,0),sg) for sg,g in((9,1),(26,2e-3),(70,1e-6)))/np.maximum(sum(g*cv2.GaussianBlur(tem,(0,0),sg) for sg,g in((9,1),(26,2e-3),(70,1e-6))),1e-9)[...,None]
C0=np.where(disi[...,None],lf,C); hf=C-cv2.GaussianBlur(C0,(0,0),9); hf=np.clip(hf,-46,46); kay=np.roll(hf,-190,0); kay2=np.roll(hf,-240,0); src=np.where((np.roll(dol,-190,0)|np.roll(disi,-190,0))[...,None],kay2,kay)
w=cv2.GaussianBlur((dol|disi).astype(np.float32),(0,0),2.0)[...,None]; w=np.maximum(w,(ge(T,4)|disi)[...,None]); kab=np.clip(C*(1-w)+(lf+src*.8)*w,0,255)
kub=np.clip(YY-e[None,:]+.5,0,1); ka=a/255.; ka=np.where(YY<300,np.where(np.abs(XX-cx)<p[0]-1,np.minimum(kub,np.where(YY>185,ka,1)),0),ka)
KB=K.copy(); KB[:Z]=np.dstack([kab,ka*255]).round(); KS=np.zeros_like(K); KS[:Z]=np.dstack([c,sa*255]).round(); cv2.imwrite(O+'/kat-ust-ekmek-ciplak.png',KB); cv2.imwrite(O+'/kat-susam.png',KS)
kut=[[int(s[0])-2,int(s[1])-2,int(s[0]+s[2])+2,int(s[1]+s[3])+2] for s in st[1:]]; np.save(O+'/susam-etiket.npy',L.astype(np.uint8)); json.dump({'kutu':kut,'kubbe':p.tolist()},open(O+'/susam.json','w'))
zz=np.array([146,78,13]); g=lambda C,A:(C*A[...,None]+zz*(1-A[...,None])).astype(np.uint8); rr=np.random.default_rng(3).integers(60,255,(k_+1,3)); rr[0]=(146,78,13); cv2.imwrite(O+'/bak.png',np.vstack([g(kab,ka)[20:250,90:1030],g(c,sa)[20:250,90:1030],rr[L][20:250,90:1030].astype(np.uint8)])); print(round(time.time()-T0,1),'sn')
