# 2) OSM verisini sitenin haritasina cevir: birlestir, sadelestir, tam sayiya indir. Kaynak: © OpenStreetMap katkicilari (ODbL)
import json,sys,math,numpy as np
from collections import defaultdict
sys.stdout.reconfigure(encoding='utf-8'); D,CIK=sys.argv[1:3]
LNG0,LAT1,LNG1,LAT0=32.34,40.09,33.16,39.71; B=2.0; KX=111320*math.cos(math.radians(39.91))/B; KY=111035/B # 1 birim = 2 m
xy=lambda g:np.array([[(p['lon']-LNG0)*KX,(LAT1-p['lat'])*KY] for p in g])
XM,YM=(LNG1-LNG0)*KX,(LAT1-LAT0)*KY
def sade(P,t): # Douglas-Peucker
    if len(P)<3: return P
    tut=np.zeros(len(P),bool); tut[[0,-1]]=True; y=[(0,len(P)-1)]
    while y:
        a,b=y.pop()
        if b-a<2: continue
        d=P[b]-P[a]; n=np.hypot(*d); q=P[a+1:b]-P[a]; u=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/n if n>0 else np.hypot(q[:,0],q[:,1]); i=int(u.argmax())
        if u[i]>t: i+=a+1; tut[i]=True; y+=[(a,i),(i,b)]
    return P[tut]
def birlestir(L): # uc uca gelen yollar tek cizgi olur
    L=[list(map(tuple,np.round(p,1))) for p in L if len(p)>1]; uc=defaultdict(set)
    for i,p in enumerate(L): uc[p[0]].add(i); uc[p[-1]].add(i)
    for k in list(uc):
        s=uc[k]
        if len(s)!=2: continue
        a,b=s
        if L[a] is None or L[b] is None or a==b: continue
        A,Bq=L[a],L[b]
        if A[0]==k: A=A[::-1]
        if Bq[-1]==k: Bq=Bq[::-1]
        if A[-1]!=k or Bq[0]!=k: continue
        yeni=A+Bq[1:]; L[a]=yeni; L[b]=None; uc[yeni[-1]].discard(b); uc[yeni[-1]].add(a); uc[k]=set()
    return [np.array(p) for p in L if p is not None]
def kirp(P): # cerceve disini at, disari tasan parcayi bol
    ic=(P[:,0]>-60)&(P[:,0]<XM+60)&(P[:,1]>-60)&(P[:,1]<YM+60); o=[]; s=[]
    for p,i in zip(P,ic):
        if i: s.append(p)
        elif len(s)>1: o.append(np.array(s)); s=[]
        else: s=[]
    if len(s)>1: o.append(np.array(s))
    return o
def kod(P):
    q=np.round(P).astype(int); d=[int(q[0][0]),int(q[0][1])]
    for a,b in zip(q[:-1],q[1:]):
        v=b-a
        if v[0] or v[1]: d+=[int(v[0]),int(v[1])]
    return d
ic=[x for x in json.load(open(D+'/yol.json',encoding='utf-8'))['elements'] if x['tags']['highway']=='tertiary']; y=json.load(open(D+'/dis.json',encoding='utf-8'))['elements']+ic; S={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3}; yol=[[],[],[],[]]
for x in y: yol[S[x['tags']['highway']]].append(xy(x['geometry']))
cik={'k':[LNG0,LAT1,round(KX,3),round(KY,3),round(XM),round(YM)]}; cik['yol']=[]
for i,t in enumerate((5,5,5.5,6)):
    z=[sade(q,t) for p in birlestir(yol[i]) for q in kirp(p)]; z=[p for p in z if np.hypot(*np.diff(p,axis=0).T).sum()>(20 if i<3 else 45)]; cik['yol'].append([kod(p) for p in z]); print('sinif',i,len(yol[i]),'->',len(z),'cizgi',sum(len(p) for p in z),'nokta')
e=[x for x in json.load(open(D+'/yer.json',encoding='utf-8'))['elements'] if x['type']!='relation']; VAR={x['id'] for x in e}; e=e+[x for x in json.load(open(D+'/gol2.json',encoding='utf-8'))['elements'] if x['type']=='relation' or x['id'] not in VAR]
def halka(x):
    if x['type']=='way': return [xy(x['geometry'])]
    return [np.vstack([xy(m['geometry'])]) for m in x['members'] if m.get('role')=='outer' and 'geometry' in m]
def alan(P): return abs(np.sum(P[:-1,0]*P[1:,1]-P[1:,0]*P[:-1,1]))/2
su=[]; park=[]
for x in e:
    t=x['tags']
    if t.get('natural')=='water' and x['type']=='relation':
        for p in birlestir(halka(x)): su.append(p)
    elif t.get('natural')=='water': su+=halka(x)
    elif t.get('leisure')=='park': park+=halka(x)
cik['su']=[kod(sade(p,4)) for p in su if alan(p)>4000]; cik['park']=[kod(sade(p,5)) for p in park if alan(p)>9000]
print('su',len(cik['su']),'park',len(cik['park']))
yer={}; 
for x in e:
    if x['type']=='node' and 'place' in x['tags']: yer.setdefault(x['tags'].get('name'),[]).append((x['tags']['place'],x['lat'],x['lon']))
SEC={1:['Kızılay','Ulus','Çankaya','Bahçelievler','Batıkent','Çayyolu','Ümitköy','Eryaman','Etimesgut','Keçiören','Yenimahalle','Mamak','Balgat','Dikmen','Bilkent','İncek','Gölbaşı','Söğütözü','Demetevler'],2:['Tunalı','Gaziosmanpaşa','Yukarı Ayrancı','Çukurambar','Öveçler','Emek','Beşevler','Cebeci','Beysukent','Yaşamkent','Konutkent','Alacaatlı','Or-An','Etlik','Elvankent','OSTİM','Beytepe','Bağlıca','Yıldızevler','100. Yıl','Aydınlıkevler','Kırkkonaklar'],3:['Kavaklıdere','Aşağı Ayrancı','Küçükesat','Esat','Maltepe','Tandoğan','Anıttepe','Birlik','Çiğdem','Koru','Mutlukent','Beştepe','Bademlidere','Seyranbağları','Kocatepe','Güvenevler','Sokullu Mehmet Paşa','İlker','Keklik Pınarı','Kurtuluş','Aşağı Öveçler','Ahlatlıbel','Mustafa Kemal','Ümit','Yukarı Bahçelievler','Sancak','Hacettepe','Cevizlidere']}
AD={'Or-An':'Oran','OSTİM':'Ostim','Yıldızevler':'Yıldız','Yukarı Bahçelievler':'Yukarı Bahçeli'}
ad=[]
for o,l in SEC.items():
    for n in l:
        a=yer.get(n)
        if not a: print('yok',n); continue
        if n=='Çankaya': a=[q for q in a if q[0] in('quarter','suburb')] or a
        a=sorted(a,key=lambda q:({'quarter':0,'suburb':1,'town':2}.get(q[0],3),math.hypot(q[1]-39.905,q[2]-32.82)))[0]
        X,Y=(a[2]-LNG0)*KX,(LAT1-a[1])*KY
        if 0<X<XM and 0<Y<YM: ad.append([AD.get(n,n),round(X),round(Y),o])
        else: print('disarida',n)
cik['ad']=ad
s=json.dumps(cik,ensure_ascii=False,separators=(',',':')); open(CIK,'w',encoding='utf-8',newline='').write(s); print(len(s.encode())//1024,'KB',len(ad),'yer adi',cik['k'])
