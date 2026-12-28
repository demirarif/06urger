# Logoyu yeniden çıkarır:  python cikar.py tam kuleli yazi   (shapely, numpy, Pillow ister)
# Çıktı "cikti" klasörüne yazılır; beğenilen dosyalar public/tasarim/logo içine kopyalanır.
from l4 import *
import os, sys
os.makedirs('cikti', exist_ok=True)
MA,KA,SU,GO='#0D4E92','#FFBE3D','#FFFEFA','#1B1D24'
ACIK=dict(yuz=MA,yan=KA,alt=GO,pah=KA,golge=GO,isik=KA); MAVI=dict(yuz=SU,yan=KA,alt=GO,pah=KA,golge=KA); KOYU=dict(yuz=SU,yan=KA,alt=MA,pah=KA,golge=KA)
RENK={'acik':ACIK,'mavi':MAVI,'koyu':KOYU}
TAM={'acik':dict(ACIK,isik=SU,gunes=KA,isin=KA,isin2=MA),'mavi':dict(MAVI,gunes='#1A5FAB',isin='#1A5FAB',isin2=KA),'koyu':dict(KOYU,gunes=MA,isin=MA,isin2=KA)}
SIRA=['gunes','isin','isin2','alt','golge','pah','yan','yuz','isik']
def yaz_svg(A,renk,yol,pay=.03):
    r={k:poly_only(A.r[k]) for k in SIRA if k in A.r and renk.get(k) and not A.r[k].is_empty}
    if len(set(renk[k] for k in r))==1: ort=renk[next(iter(r))]; r={'tek':unary_union(list(r.values()))}; renk={'tek':ort}; sira=['tek']
    else: sira=[k for k in SIRA if k in r]
    b=unary_union(list(r.values())).bounds; m=pay*(b[2]-b[0]); ox,oy=b[0]-m,b[1]-m; w,h=b[2]-b[0]+2*m,b[3]-b[1]+2*m
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="06urger"><title>06urger</title><g transform="scale(.1)">'
    for k,G in (layers(r,sira,1.2) if len(sira)>1 else [('tek',r['tek'])]): s+=f'<path fill="{renk[k]}" d="{path(G,10,ox,oy,.03)}"/>'
    s+='</g></svg>'; open(yol,'w',encoding='utf-8',newline='\n').write(s); return len(s)//1024,round(w),round(h)
def hepsi(turler):
    for tur in turler:
        mod='yazi' if tur=='yazi' else 'kule'; isin=tur=='tam'; R=kur(mod,True,False,isin)[0]; T=kur(mod,False,True,isin)[0]
        for ad in ('acik','mavi','koyu','erkek','disi'):
            A=T if ad in('erkek','disi') else R; c=GO if ad=='erkek' else '#FFFFFF'
            renk=dict(yuz=c,golge=c,isin=c,isin2=c) if A is T else (TAM if isin else RENK)[ad]
            o=yaz_svg(A,renk,f'cikti/{tur}-{ad}.svg'); png(A,renk,f'cikti/{tur}-{ad}.png'); print(tur,ad,o,flush=True)
hepsi(sys.argv[1:])
