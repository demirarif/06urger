# 3b) her katman: gorunen yer ozgun burgerden, altta kalan yer ayni burgerin uretilmis parcasindan
import sys,os,numpy as np,cv2
from scipy import ndimage as nd
from scipy.signal import savgol_filter
O=sys.argv[1]; b=cv2.imread(O+'/burger.png',-1).astype(np.float32); l=np.load(O+'/etiket.npy'); H,W=l.shape; YY,XX=np.mgrid[0:H,0:W].astype(np.float32); A0=b[...,3]/255; ORG=b[...,:3]
uzak0=lambda m:cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,5)
_h=cv2.cvtColor(b[...,:3].astype(np.uint8),cv2.COLOR_BGR2HSV).astype(int); _v=b[...,:3].max(2)
sar=(_h[...,0]>=12)&(_h[...,0]<=30)&(_h[...,1]>150)&(_v>150)
q=(l==4)&(YY>622)&nd.binary_dilation(sar,iterations=2)&((XX<150)|(XX>970)); l[q]=5
q=(l==9)&((YY<903)|((_v<95)&(YY<925))); l[q]=8
koyumarul=(l==8)&(_v<78)
kahve=(l==8)&~((_h[...,0]>=29)&(_h[...,0]<=70)&(_h[...,1]>70))&(YY>880)&(uzak0(l==9)<16)
def bul2(x,sg):
    x=np.asarray(x,np.float32)
    if sg<8: return cv2.GaussianBlur(x,(0,0),float(sg),borderType=cv2.BORDER_REPLICATE)
    k=2 if sg<16 else 4 if sg<60 else 8; h0,w0=x.shape[:2]
    y=cv2.resize(x,(w0//k,h0//k),interpolation=cv2.INTER_AREA); y=cv2.GaussianBlur(y,(0,0),sg/k,borderType=cv2.BORDER_REPLICATE)
    return cv2.resize(y,(w0,h0),interpolation=cv2.INTER_LINEAR)
def uzak(m): return cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)
def ss(a,c,x): t=np.clip((x-a)/(c-a),0,1); return t*t*(3-2*t)
def gen(ad,kutu,kay=None,bul=.6,parca=None):
    """uretilen parcanin alfa kutusunu (x0,x1,ust,alt) kutusuna oturtur; kay(x): sutun sutun asagi kaydirma"""
    g=cv2.imread(f'{O}/gen-{ad}.png',-1).astype(np.float32); a=g[...,3]>127
    if parca is not None: g=parca(g)
    ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; x0,x1,u,t=kutu
    sx=(xs[-1]-xs[0])/(x1-x0); sy=(ys[-1]-ys[0])/(t-u); k=kay if kay is not None else np.zeros(W)
    mx=(XX-x0)*sx+xs[0]; my=(YY-k[None,:].astype(np.float32)-u)*sy+ys[0]
    p=g.copy(); p[...,:3]*=g[...,3:]/255; p=cv2.GaussianBlur(p,(0,0),bul) if bul else p
    r=cv2.remap(p,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR,borderValue=(0,0,0,0)); al=r[...,3]/255
    return np.where(al[...,None]>.01,r[...,:3]/np.maximum(al,.01)[...,None],0),al
def yumusak(m,ic=.35,s=.75):                       # etiket maskesinden yumusak, cok az iceri cekilmis kenar
    u=uzak(m)-uzak(~m); return np.clip(bul2(u,s)-ic+.5,0,1)
def duzelt(G,Ga,gec,s=22):                         # uretilen rengi, ikisinin de oldugu yerdeki farka gore ozgune yaklastir
    w=(gec*(Ga>.95)).astype(np.float32)[...,None]; F=((ORG-G)*w).astype(np.float32); D=np.zeros((H,W,3),np.float32); T=np.zeros((H,W,1),np.float32)
    for sg,ag in((s,1.),(s*3,1e-3),(s*9,1e-7)):
        D+=ag*bul2(F,sg); T+=ag*bul2(w[...,0],sg)[...,None]
    return np.clip(G+D/np.maximum(T,1e-12),0,255)
def kat(no,G,Ga,ort,pay,on=None,s=22,ekgizli=None):
    """no: etiket; ort: ustunu orten etiketler; pay=(m0,m1): ortulen kenardan itibaren ozgune gecis araligi"""
    m=l==no; ortu=np.isin(l,ort); uz=uzak(~ortu); wo=ss(pay[0],pay[1],uz)*m
    Gd=duzelt(G,Ga,wo,s) if s else G
    izin=(m|ortu).astype(np.float32); izin=np.maximum(izin,0)
    a_or=yumusak(m)*np.minimum(1,A0*1.0+0); a_ge=Ga*bul2(izin,.6)
    # ozgunun kenari bosluga bakiyorsa ozgun alfa, ortulu yandaysa uretilen alfa gecerli
    a=np.maximum(np.where(m,np.maximum(a_or,Ga*(1-wo)*(uz<pay[1])),0),np.where(m,0,a_ge)); a=np.where(~m&~ortu,a_or,a)
    wk=bul2(wo,1.2)*m; wk=np.where(Ga>.5,wk,1.)
    C=Gd*(1-wk[...,None])+ORG*wk[...,None]; return C,np.clip(a,0,1)
sinir=lambda no,ust:np.array([ (np.where(l[:,x]==no)[0][0 if ust else -1] if (l[:,x]==no).any() else np.nan) for x in range(W)],float)
def duz(v,k,sg=101):
    n=np.isnan(v); x=np.arange(W); v=v.copy(); v[n]=np.interp(x[n],x[~n],v[~n]); return savgol_filter(nd.median_filter(v,k,mode='nearest'),sg,2,mode='nearest')
K={}
# sos: ust kenari ekmegin altina 7 piksel girer
su=duz(sinir(1,False),25); sa=duz(sinir(2,False),15,61)
G,Ga=gen('sos',(114,1008,436,470)); g=cv2.imread(O+'/gen-sos.png',-1).astype(np.float32)
ys=np.where((g[...,3]>127).any(1))[0]; xs=np.where((g[...,3]>127).any(0))[0]; gu=np.array([np.where(g[:,min(max(int(xs[0]+(x-113)*(xs[-1]-xs[0])/896),xs[0]+4),xs[-1]-4),3]>127)[0][[0,-1]] if 113<=x<=1009 else (60,70) for x in range(W)],float)
gu=np.stack([nd.gaussian_filter1d(nd.median_filter(gu[:,i],9),3) for i in(0,1)],1); ust=su-6; my=(YY-ust[None,:])/np.maximum(sa-ust,4)[None,:]*(gu[:,1]-gu[:,0])[None,:]+gu[:,0][None,:]; mx=np.broadcast_to((xs[0]+(XX[0]-113)*(xs[-1]-xs[0])/896)[None,:],(H,W))
p=g.copy(); p[...,:3]*=g[...,3:]/255; r=cv2.remap(p,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR); Ga=r[...,3]/255; G=r[...,:3]/np.maximum(Ga,.01)[...,None]
C,a=kat(2,G,Ga,[1],(2,8)); r_=20.; dx_=np.maximum(np.maximum(113+r_-XX[0],XX[0]-(1009-r_)),0); kap_=np.sqrt(np.clip(1-(dx_/r_)**2,0,1)); yc_=(ust+sa)/2+1; ya_=(sa-ust)/2*kap_
bas_=np.clip(ya_[None,:]-np.abs(YY-yc_[None,:])+.5,0,1)*(kap_>0)[None,:]; K['sos']=(C,np.where((XX<150)|(XX>970),bas_,a))
# cheddar: ust kenar komsunun cizgisini izler; arka yuzu ayri parca
def cheddar(ad,no,x0,x1,ustcizgi,boy,ortu,pay):
    t=ustcizgi; ref=np.median(t[300:820]); G,Ga=gen(ad,(x0,x1,ref,ref+boy),kay=t-ref); 
    v=G.max(2); ic=(v<208)&(Ga>.6); ic=nd.binary_opening(ic,iterations=2)&(YY>t[None,:]+34)
    on=kat(no,G,Ga,ortu,pay,s=30)
    # arka yuz: gorunen karanlik parcalardan tam bir serit
    e,n=nd.label(ic); al=nd.sum(np.ones_like(e),e,range(1,n+1)); ic=np.isin(e,[i+1 for i,q in enumerate(al) if q>120]); print(ad,'arka parca',int(ic.sum()),[int(q) for q in al if q>120])
    alt=np.full(W,np.nan); 
    for x in range(W):
        q=np.where(ic[:,x])[0]
        if len(q)>5: alt[x]=q[-1]+1-t[x]
    dol=np.where(~np.isnan(alt))[0]; alt=np.interp(np.arange(W),dol,alt[dol]); alt=nd.gaussian_filter1d(alt,9)+t
    w=ic.astype(np.float32); Gi=np.where(ic[...,None],G,0).astype(np.float32); ren=sum(ag*bul2(Gi,sg) for sg,ag in((9,1),(40,1e-3),(160,1e-6)))/np.maximum(sum(ag*bul2(w,sg) for sg,ag in((9,1),(40,1e-3),(160,1e-6))),1e-12)[...,None]
    d=alt[None,:]-YY; ren=ren*(1-.30*ss(6,46,d)[...,None])*(1+.10*np.exp(-((d-5)/4)**2)[...,None])
    ar=np.clip(d+.5,0,1)*ss(t.min(),t.min()+1,YY)*np.clip((YY-t[None,:]-14)/3,0,1)*np.clip((XX-(x0+46))/5,0,1)*np.clip(((x1-46)-XX)/5,0,1)
    ar=ar*bul2(np.isin(l,[no,no+1]+ortu),.6)
    return on,(np.clip(ren,0,255),ar)
pk1=duz(sinir(4,False),61,151); pah=lambda x0,x1:ss(x0,x0+70,XX[0])*ss(x0,x0+70,(x0+x1)-XX[0]); c1=duz(sinir(2,False),15,61)+4-12*pah(112,1008); c2=pk1+4-12*pah(112,1008)
c1[:114]=c1[114]+(114-np.arange(114))*.10; c1[1008:]=c1[1008]+(np.arange(W-1008))*.10
K['cheddar1'],K['cheddar1-arka']=cheddar('cheddar1',3,79,1042,c1,148,[2,1],(12,32))
K['cheddar2'],K['cheddar2-arka']=cheddar('cheddar2',5,81,1041,c2,146,[4,3],(9,28))
G,Ga=gen('kofte1',(99,1023,464,637),bul=.8); K['kofte1']=kat(4,G,Ga,[3,2,1],(9,30))
G,Ga=gen('kofte2',(94,1027,636,807),bul=.8); K['kofte2']=kat(6,G,Ga,[5,4],(9,30))
G,Ga=gen('domates',(102,1013,799,849),bul=.7); C,a=kat(7,G,Ga,[6,8],(2,9)); K['domates']=(C,Ga)
G,Ga=gen('marul',(66,1056,800,931),bul=.6)
wo=nd.binary_erosion(l==8,iterations=4); Gd=duzelt(G,Ga,wo.astype(np.float32),40); ic8=np.isin(l,[6,7,8]); alt8=duz(sinir(8,False),5,31)-9; K['marul-arka']=(Gd*.86,Ga*bul2(ic8,.6)*np.clip((alt8[None,:]-YY)/3,0,1)); K['marul']=(ORG,yumusak(nd.binary_opening((l==8)&~(koyumarul&(YY<868))&~kahve,iterations=1))*A0)
G,Ga=gen('alt-ekmek',(112,1007,899,1050),bul=.8); K['alt-ekmek']=kat(9,G,Ga,[8,7,6],(8,26))
K['ust-ekmek']=(ORG,yumusak(l==1)*A0)
def yuvarla(n,ac,kap=0):
    C,a=K[n]; m=a>.5; e=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); q=np.pad(m.astype(np.uint8),40)
    if kap: q=cv2.morphologyEx(q,cv2.MORPH_CLOSE,e(kap))
    if ac: q=cv2.morphologyEx(q,cv2.MORPH_OPEN,e(ac))
    q=q[40:-40,40:-40]>0; u=uzak(q)-uzak(~q); y=np.clip(bul2(u,1.0)+.15,0,1); dol=q&(a<.5)
    if dol.any(): ind=nd.distance_transform_edt(~(m&(uzak(m)>2)),return_distances=False,return_indices=True); C=np.where(dol[...,None],C[tuple(ind)],C)
    K[n]=(C,np.minimum(y,np.where(dol,1,np.maximum(a,(uzak(m)>2)*1.))))
yuvarla('cheddar1',15); yuvarla('cheddar2',15); yuvarla('alt-ekmek',12,10)
SIRA=['alt-ekmek','marul-arka','domates','marul','cheddar2-arka','kofte2','cheddar2','cheddar1-arka','kofte1','cheddar1','sos','ust-ekmek']
for n in SIRA: C,a=K[n]; cv2.imwrite(f'{O}/kat-{n}.png',np.dstack([np.clip(C,0,255),a*255]).round().astype(np.uint8))
# --- denetim: kapali hali ozgunle karsilastir; acik hali goster
zem=np.array([146,78,13],np.float32)
def birles(kay,H2,ust=0):
    z=np.broadcast_to(zem,(H2,W,3)).astype(np.float32).copy()
    for n in SIRA:
        C,a=K[n]; d=int(kay[n])+ust; y0=max(0,-d); y1=min(H,H2-d); z[y0+d:y1+d]=z[y0+d:y1+d]*(1-a[y0:y1,:,None])+C[y0:y1]*a[y0:y1,:,None]
    return z
kap=birles({n:0 for n in SIRA},H); org=ORG*A0[...,None]+zem*(1-A0[...,None]); f=np.abs(kap-org).max(2); print('kapali fark ort',f[A0>.5].mean().round(2),'>20 yuzde',round(100*(f[A0>.5]>20).mean(),2))
g=70; acik={'ust-ekmek':0,'sos':g*.8,'cheddar1':g*1.7,'cheddar1-arka':g*1.7,'kofte1':g*2.6,'cheddar2':g*3.5,'cheddar2-arka':g*3.5,'kofte2':g*4.4,'domates':g*5.2,'marul':g*6,'marul-arka':g*6,'alt-ekmek':g*7}
ac=birles(acik,H+560); cv2.imwrite(O+'/acik.png',ac.clip(0,255).astype(np.uint8)); cv2.imwrite(O+'/kapali.png',np.hstack([org,kap,np.repeat(np.clip(f*4,0,255)[...,None],3,2)]).clip(0,255).astype(np.uint8))
