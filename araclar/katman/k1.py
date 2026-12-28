# 1) ozgun burgeri sahnedeki yerine koy (1330x2661 tuval), kirp, katmanlara bol
import sys,os,re
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
S=sys.argv[1]; G=S+'/gen2'; O=S+'/gen3/ara'; sys.path.insert(0,G); sys.argv=[sys.argv[0],G,'']; import kes
kod=open(G+'/hazirla2.py',encoding='utf-8').read(); exec(kod[kod.index('def simetrik(ad):'):kod.index('# ---- ortak cerceve')])
W,H=1330,2661; KW=1012; TEPE,DIP=396,1357
s,c=simetrik('B'); L=kes.olcu(s); g=L[:,2].max()-L[:,1].min(); y0,y1=L[0,0],L[-1,0]; f=KW*.975/g
im=Image.fromarray(s); im=im.resize((round(im.width*f),round(im.height*f)),Image.LANCZOS); t=Image.new('RGBA',(W,H)); oy=(TEPE+DIP)/2-(y0+y1)/2*f; t.paste(im,(round(W/2-c*f),round(oy)))
X0,Y0,X1,Y1=105,330,1225,1420                     # calisma alani (tuval pikseli); eksen x = 665-105 = 560
b=np.asarray(t.crop((X0,Y0,X1,Y1))).copy(); Image.fromarray(b).save(O+'/burger.png'); np.save(O+'/olcek.npy',np.array([f,W/2-c*f-X0,oy-Y0]))
print('olcek',f,'boy',b.shape)
# ---- bolme: guvenli isaretler + watershed ----
rgb=b[...,:3]; a=b[...,3]; hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); h,sa,v=[hsv[...,i].astype(int) for i in range(3)]; R,Gr,B=[rgb[...,i].astype(int) for i in range(3)]
ic=a>200; YY,XX=np.mgrid[0:b.shape[0],0:b.shape[1]]
sari=ic&(h>=17)&(h<=28)&(sa>120)&(v>200)&(Gr>140)
koyu=ic&(v<120)
kirmizi=ic&((h<=6)|(h>=172))&(sa>150)&(v>90)
yesil=ic&(h>=32)&(h<=62)&(sa>90)&(v>70)
def satir(m): return m.sum(1)
for ad,m in(('sari',sari),('koyu',koyu),('kirmizi',kirmizi),('yesil',yesil)):
    r=satir(m); print(ad,[(i,int(r[i])) for i in range(380,b.shape[0],20) if r[i]>30])
np.savez_compressed(O+'/isaret.npz',sari=sari,koyu=koyu,kirmizi=kirmizi,yesil=yesil)
