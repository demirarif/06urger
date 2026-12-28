# 8) benchmark sayfasi: cubuk dokulari (cubuk.webp) ve detaydaki katmanlar (detay-katman.webp + mavi hali)
import sys,json,os,numpy as np,cv2
from PIL import Image
C,CIK=sys.argv[1:3]; v=json.load(open(C+'/katman.json')); K=v['kat']; at=np.asarray(Image.open(C+'/burger-katman.webp').convert('RGBA')).astype(np.float32)
def par(ad): x,y,w,h=K[ad][:4]; return at[y:y+h,x:x+w].copy()
MUR=np.array([0x1B,0x1D,0x24],np.float32); G=60 # satir yuksekligi (2x)
def serit(ad,x0,x1,y0,y1,dolgu):
    p=par(ad)[y0:y1,x0:x1]; a=p[...,3:]/255; r=p[...,:3]*a+np.array(dolgu,np.float32)*(1-a); s=G/(y1-y0); r=cv2.resize(r,(512,G),interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC); return np.hstack([r,r[:,::-1]])
S=[serit('k1',45,45+840,34,34+98,(70,38,26)),serit('ekmek',130,130+660,262,262+78,(206,126,49))*np.array([.84,.68,.50],np.float32),serit('ch1',120,120+720,9,9+50,(250,176,40))*np.array([1.03,1.07,1.2],np.float32),serit('marul',30,30+900,14,14+88,(52,92,18)),serit('domates',30,30+830,7,7+44,(200,45,30))]
z=np.zeros((G,1024,3),np.float32)+MUR; SX,SY=K['susam'][:2]; rng=np.random.default_rng(3); ak=[]
for sx,sy,w,h,x,y in v['susam']:
    p=at[SY+sy:SY+sy+h,SX+sx:SX+sx+w]; m=p[...,3]>200
    if m.sum()>150 and p[...,:3][m].mean()>150 and w<46 and h<30: ak.append(p)
x=-6
i=0
while x<1024:
    p=ak[i%len(ak)]; q=cv2.copyMakeBorder(p,16,16,16,16,cv2.BORDER_CONSTANT,value=(0,0,0,0)); q[...,:3]*=q[...,3:]/255; hh,ww=q.shape[:2]; q=np.clip(cv2.warpAffine(q,cv2.getRotationMatrix2D((ww/2,hh/2),float(rng.uniform(60,120)),.86),(ww,hh),flags=cv2.INTER_AREA),0,255)
    yy=[2,22][i%2]+int(rng.integers(-4,5))-10; xx=int(x)
    for b in range(hh):
        for a in range(ww):
            Y,X=yy+b,xx+a
            if 0<=Y<G and 0<=X<1024 and q[b,a,3]>0: z[Y,X]=q[b,a,:3]+z[Y,X]*(1-q[b,a,3]/255)
    x+=15; i+=1
S.append(z); im=Image.fromarray(np.vstack(S).clip(0,255).round().astype(np.uint8)); im.save(CIK+'/cubuk.webp',quality=82,method=5); im.save(C+'/cubuk-bak.png')
# detay: alti kriterin katmani + alt ekmek, 800 px genislikte, ayni sutunda ortali
L=['susam','ekmek','ch1','k1','domates','marul','alt']; EN=988; s=.8; y=0; P=8; parca=[]; yer={}
def duz(ad):
    if ad!='susam': return par(ad),K[ad][4]-171
    h=98; t=np.zeros((h,EN,4),np.float32); rg=np.random.default_rng(11); n=len(v['susam'])
    for i,(sx,sy,w,hh,x,yy) in enumerate(v['susam']):
        p=at[SY+sy:SY+sy+hh,SX+sx:SX+sx+w].copy(); p[...,:3]*=p[...,3:]/255; q=cv2.copyMakeBorder(p,14,14,14,14,cv2.BORDER_CONSTANT,value=(0,0,0,0)); H,W=q.shape[:2]; q=np.clip(cv2.warpAffine(q,cv2.getRotationMatrix2D((W/2,H/2),float(rg.uniform(-70,70)),1.12),(W,H),flags=cv2.INTER_CUBIC),0,255)
        X=int(110+(i*17%n)*(760/n)); Y=int(rg.uniform(0,h-H)); z=t[Y:Y+H,X:X+W]; z[:]=q[:z.shape[0],:z.shape[1]]+z*(1-q[:z.shape[0],:z.shape[1],3:]/255)
    a=t[...,3:]; t[...,:3]=np.where(a>0,t[...,:3]/np.maximum(a,1)*255,0); return t,0
for ad in L:
    p,x=duz(ad); a=p[...,3:]/255; q=np.zeros((p.shape[0],EN,4),np.float32); w=min(p.shape[1],EN-x); q[:,x:x+w,:3]=(p[...,:3]*a)[:,:w]; q[:,x:x+w,3]=p[:,:w,3]; q=cv2.resize(q,(round(EN*s),round(q.shape[0]*s)),interpolation=cv2.INTER_AREA); yer[ad]=[y,q.shape[0]]; parca.append(q); parca.append(np.zeros((P,q.shape[1],4),np.float32)); y+=q.shape[0]+P
T=np.vstack(parca); a=T[...,3:]; R=np.where(a>0,T[...,:3]/np.maximum(a,1)*255,0).clip(0,255)
l=(R@np.array([.34,.52,.14],np.float32))/255; t=np.clip((l-.02)/.9,0,1); t=t*t*(3-2*t); KO=np.array([0x06,0x2A,0x55],np.float32); AC=np.array([0x5F,0xA6,0xEA],np.float32); M=KO+(AC-KO)*t[...,None]
for ad,X,kal in(('detay-katman',R,84),('detay-katman-mavi',M,66)): Image.fromarray(np.dstack([X,a]).round().astype(np.uint8)).save(f'{CIK}/{ad}.webp',quality=kal,method=5,alpha_quality=88)
print('olcu',T.shape[1],T.shape[0],json.dumps(yer)); print({f:os.path.getsize(f'{CIK}/{f}.webp')//1024 for f in('cubuk','detay-katman','detay-katman-mavi')})
b=Image.new('RGB',(T.shape[1],T.shape[0]),(13,78,146)); u=Image.fromarray(np.dstack([M,a]).round().astype(np.uint8)); b.paste(u,(0,0),u); r=Image.fromarray(np.dstack([R,a]).round().astype(np.uint8)).crop((0,0,int(T.shape[1]*.7),T.shape[0])); b.paste(r,(0,0),r); b.save(C+'/detay-bak.jpg',quality=88)
