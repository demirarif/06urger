# 06urger sekme simgesi (favicon.svg): logodaki "6", küçük boyda okunsun diye penceresiz.  python simge.py <araclar/logo klasörü> <çıktı.svg>
import sys,os
sys.path.insert(0,sys.argv[1]); os.chdir(sys.argv[1])
from l4 import *
MA,KA,SU,GO='#0D4E92','#FFBE3D','#FFFEFA','#1B1D24'
P,w=h6('yazi'); A=Art(); derinlik(A,[P]); A.erase(P.buffer(BOS,join_style=2)); A.paint(P,'yuz')
delik=Polygon(max((i for q in ([P] if P.geom_type=='Polygon' else P.geoms) for i in q.interiors),key=lambda i:Polygon(i).area)); A.erase(delik); A.paint(delik,'isik')
R=dict(yan=KA,pah=KA,alt=GO,yuz=SU,isik=KA); SIRA=['alt','pah','yan','yuz','isik']
r={k:poly_only(A.r[k]) for k in SIRA if k in A.r and not A.r[k].is_empty}; b=unary_union(list(r.values())).bounds
K=max(b[2]-b[0],b[3]-b[1])*1.1; ox=(b[0]+b[2])/2-K/2; oy=(b[1]+b[3])/2-K/2; c=K*.17
s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {K:.0f} {K:.0f}"><path fill="{MA}" d="M{c:.0f} 0H{K-c:.0f}L{K:.0f} {c:.0f}V{K-c:.0f}L{K-c:.0f} {K:.0f}H{c:.0f}L0 {K-c:.0f}V{c:.0f}z"/><g transform="scale(.1)">'
for k,G in layers(r,[x for x in SIRA if x in r],1.2): s+=f'<path fill="{R[k]}" d="{path(G,10,ox,oy,.03)}"/>'
open(sys.argv[2],'w',encoding='utf-8',newline='\n').write(s+'</g></svg>\n'); print(len(s),round(K))
