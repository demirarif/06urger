# 2) katman haritasi: 1 ust ekmek 2 sos 3 cheddar1 4 kofte1 5 cheddar2 6 kofte2 7 domates 8 marul 9 alt ekmek
import sys,numpy as np,cv2
from scipy import ndimage as nd
O=sys.argv[1]; b=cv2.imread(O+'/burger.png',-1); a=b[...,3]; bgr=b[...,:3].copy(); H,W=a.shape
z=np.load(O+'/isaret.npz'); sari,koyu,kir,yes=[z[k] for k in('sari','koyu','kirmizi','yesil')]; YY,XX=np.mgrid[0:H,0:W]
hsv=cv2.cvtColor(bgr,cv2.COLOR_BGR2HSV); h,s,v=[hsv[...,i].astype(int) for i in range(3)]; ic=a>200
def er(m,n): return nd.binary_erosion(m,iterations=n)
m=np.zeros((H,W),np.int32); 
m[a<128]=10
m[er(ic,3)&(YY<424)]=1
m[er((YY>435)&(YY<460)&(XX>124)&(XX<996)&(bgr[...,0]>92)&ic,1)]=2
m[er(sari,2)&(YY>466)&(YY<606)]=3
et=ic&~sari&(v<150)&((h<=16)|(h>=165)|(s<90))
m[er(et,2)&(YY>530)&(YY<618)&(XX>118)&(XX<1004)]=4
m[er(sari,2)&(YY>634)&(YY<770)]=5
m[er(et,2)&(YY>714)&(YY<796)&(XX>112)&(XX<1008)]=6
m[er(kir,1)&(YY>808)&(YY<846)]=7
m[er(yes,1)&(YY>826)]=8
altin=ic&(h>=8)&(h<=27)&(v>120)&~yes
m[er(altin,2)&(YY>930)]=9
gz=bgr.copy(); gz[a<128]=(255,0,255); g=cv2.bilateralFilter(gz,7,30,5); l=cv2.watershed(g,m.copy())
# havza cizgisi (-1) en yakin etikete
bos=l<1; ind=nd.distance_transform_edt(bos,return_distances=False,return_indices=True); l=l[tuple(ind)]; l[l==10]=0
# siluetin icinde zemine kacan yerler en yakin katmana
kac=(l==0)&(a>=128); ind=nd.distance_transform_edt(l==0,return_distances=False,return_indices=True); l[kac]=l[tuple(ind)][kac]; l[a<128]=0
# kucuk adaciklar cogunluga
for k in range(1,10):
    e,n=nd.label(l==k)
    if n>1:
        al=nd.sum(np.ones_like(e),e,range(1,n+1)); bu=al.argmax()+1
        for i,x in enumerate(al):
            if i+1!=bu and x<(140 if k!=7 else 25):
                q=e==i+1; w=nd.binary_dilation(q,iterations=2)&~q; vals=l[w]; l[q]=np.bincount(vals[vals>=0]).argmax()
# sos: ust ve alt cizgisi sutun sutun, mavi kanaldan (sos bej, ekmek ve cheddar degil)
from scipy.signal import savgol_filter
Bl=255-nd.gaussian_filter(hsv[...,1].astype(float),(1.0,3)); alt=np.zeros(W); ust=np.zeros(W)
for x in range(112,1010):
    q=np.where(Bl[436:482,x]>20)[0]; ust[x]=436+q[0] if len(q) else np.nan
    son=np.nan
    for y in range(446,480):
        if Bl[y,x]<=20: son=y; break
    alt[x]=son
xs=np.arange(112,1010); 
def duz(v,k): 
    v=v[112:1010].copy(); n=np.isnan(v); v[n]=np.interp(xs[n],xs[~n],v[~n]); v=nd.median_filter(v,k,mode='nearest'); return savgol_filter(v,31,2)
alt[alt>472]=np.nan; alt_=duz(alt,41)
print('sos alt',[int(alt_[i]) for i in range(0,898,60)])
ic2=a>=128
for i,x in enumerate(xs):
    kol=l[:,x]; y=int(round(alt_[i])); 
    ust1=np.where(kol==1)[0]; u=ust1[-1]+1 if len(ust1) else 436
    kol[(np.arange(H)>=u)&(np.arange(H)<y)&ic2[:,x]]=2
    kol[(np.arange(H)>=y)&(kol==2)]=3
l[(l==2)&(YY>478)]=3; l[(l==2)&((XX<112)|(XX>=1010))]=3
np.save(O+'/etiket.npy',l.astype(np.uint8))
ren=np.array([[0,0,0],[60,60,220],[200,200,255],[0,200,255],[60,30,120],[255,200,0],[160,60,200],[0,0,255],[0,220,0],[0,140,255]],np.uint8)
k=cv2.addWeighted(bgr,.45,ren[l],.55,0); ken=(l!=nd.maximum_filter(l,3))|(l!=nd.minimum_filter(l,3)); k2=bgr.copy(); k2[ken]=(255,0,255)
cv2.imwrite(O+'/etiket.png',np.vstack([k[405:1015],k2[405:1015]]))
print([(i,int((l==i).sum()),np.where((l==i).any(1))[0][[0,-1]].tolist()) for i in range(1,10)])
