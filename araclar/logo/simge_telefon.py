# 06urger telefon ana ekranı simgesi (public/apple-touch-icon.png): sekme simgesindeki 6, zemin kenara kadar dolu çünkü iOS köşeyi kendisi yuvarlar.
# python simge_telefon.py <çıktı.png>   (shapely, numpy, Pillow, pymupdf ister)
import io, os, sys
CIKTI=os.path.abspath(sys.argv[1]); os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,'.')
from l4 import *
import fitz
def ciz(svg, gen, kat=3):
    s=fitz.open('svg',svg)[0]; k=gen*kat/s.rect.width; p=s.get_pixmap(matrix=fitz.Matrix(k,k),alpha=False)
    return Image.frombytes('RGB',(p.width,p.height),p.samples).resize((gen,gen),Image.LANCZOS)
MA,KA,SU,GO='#0D4E92','#FFBE3D','#FFFEFA','#1B1D24'
P,w=h6('yazi'); A=Art(); derinlik(A,[P]); A.erase(P.buffer(BOS,join_style=2)); A.paint(P,'yuz')
delik=Polygon(max((i for q in ([P] if P.geom_type=='Polygon' else P.geoms) for i in q.interiors),key=lambda i:Polygon(i).area)); A.erase(delik); A.paint(delik,'isik')
for q in ('yan','alt','pah'):
    if q in A.r: g=A.r[q].buffer(-5,join_style=2,mitre_limit=20).buffer(5,join_style=2,mitre_limit=20).intersection(A.r[q]); A.r[q]=unary_union([z for z in (poly_only(g).geoms if g.geom_type!='Polygon' else [g]) if z.area>260])
R=dict(yan=KA,pah=KA,alt=GO,yuz=SU,isik=KA); SIRA=['alt','pah','yan','yuz','isik']; r={k:poly_only(A.r[k]) for k in SIRA if k in A.r and not A.r[k].is_empty}; b=unary_union(list(r.values())).bounds
K=max(b[2]-b[0],b[3]-b[1])*1.34; ox=(b[0]+b[2])/2-K/2; oy=(b[1]+b[3])/2-K/2
s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {K:.0f} {K:.0f}"><path fill="{MA}" d="M0 0H{K:.0f}V{K:.0f}H0z"/><g transform="scale(.1)">'
for k,G2 in layers(r,[x for x in SIRA if x in r],1.2): s+=f'<path fill="{R[k]}" d="{path(G2,10,ox,oy,.03)}"/>'
ciz((s+'</g></svg>').encode(),180).save(CIKTI,optimize=True); print('simge',round(K))
