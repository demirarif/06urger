# olculeri katman.js icine yaz, gorselleri kopyala; sonra bicim: npx prettier --write public/assets/ana/katman.js (surum: araclar/surumler.json)
import sys,json,re,shutil
C,D=sys.argv[1:3]; v=json.load(open(C+'/katman.json')); p=D+'/assets/ana/katman.js'; s=open(p,encoding='utf-8').read(); f=lambda x:json.dumps(x).replace('"','')
def d(a,b):
    global s; s,n=re.subn(a,lambda m:b,s,count=1,flags=re.S); assert n==1,a
d(r"var BOY = \[.*?\]",f"var BOY = {f(v['boy'])}"); d(r"var KAT = \{.*?\};","var KAT = "+f(v['kat']).replace('], ','], ')+";"); d(r"var SUSAM = \[\s*\[.*?\]\s*\];","var SUSAM = "+f(v['susam'])+";")
v['yar']['ekmek'][-1]=v['yar']['ekmek'][-2]; d(r"var YAR = \{.*?\};","var YAR = "+f(v['yar'])+";"); open(p,'w',encoding='utf-8',newline='\n').write(s)
for n in('burger-katman.webp','burger-katman-m.webp'): shutil.copy(C+'/'+n,D+'/assets/img/'+n)
print('yazildi',len(v['susam']),'susam')
