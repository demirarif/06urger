# 3a) uretilen parcalari zeminden kes, tek tek kaydet
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
S=sys.argv[1]; sys.path.insert(0,S+'/gen2'); sys.argv=[sys.argv[0],S+'/gen2','']; import kes
O=S+'/gen3/ara'
for g,adlar in(('ust',['ust-ekmek','sos','cheddar1']),('orta',['kofte1','cheddar2','kofte2']),('alt',['domates','marul','alt-ekmek'])):
    im=Image.open(f'{S}/gen3/{g}/parca.png').convert('RGB'); I=np.asarray(im).astype(np.float32); bg=np.median(np.concatenate([I[:24].reshape(-1,3),I[-24:].reshape(-1,3)]),0)
    d=np.sqrt((np.stack([nd.gaussian_filter((I-bg)[...,c],1.5) for c in range(3)],2)**2).sum(2))>14
    s=np.where(d.sum(1)>12)[0]; par=np.split(s,np.where(np.diff(s)>25)[0]+1); par=[p for p in par if len(p)>15]; print(g,[(int(p[0]),int(p[-1])) for p in par])
    for ad,p in zip(adlar,par):
        y0,y1=max(p[0]-45,0),min(p[-1]+46,I.shape[0]); im.crop((0,y0,I.shape[1],y1)).save(f'{O}/ham-{ad}.png')
        r=kes.matla(f'{O}/ham-{ad}.png',mor=1.05); a=r[...,3]>127; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]
        Image.fromarray(r).save(f'{O}/gen-{ad}.png'); print('  ',ad,'y',int(ys[0]),int(ys[-1]),'x',int(xs[0]),int(xs[-1]),'boy',r.shape[:2])
