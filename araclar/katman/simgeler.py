# kategori çubuğunun simgeleri: burgerin gerçek katmanlarından; her hücre 168x112 (ekranda 84x56), altta yumuşak gölge
from PIL import Image, ImageDraw, ImageFilter, ImageChops
A='deneme/public/assets/img/'; HW,HH=168,112
def ac(n): return Image.open(A+n+'.webp').convert('RGBA')
def boy(i,w,dik=1.0): return i.resize((round(w),round(i.height*w/i.width*dik)),Image.LANCZOS)
def kirp(i): return i.crop(i.getbbox())
kd=ac('detay-katman')
def katman(y,b): return kirp(kd.crop((0,y,790,y+b)))
def hucre(parcalar,golge=.34,gen=None):
    c=Image.new('RGBA',(HW,HH),(0,0,0,0)); sol=min(x for _,x,_ in parcalar); sag=max(x+p.width for p,x,_ in parcalar); alt=max(y+p.height for p,_,y in parcalar)
    g=Image.new('L',(HW,HH),0); w=(gen or (sag-sol))*.86; ImageDraw.Draw(g).ellipse((HW/2-w/2,alt-9,HW/2+w/2,alt+5),fill=round(255*golge)); g=g.filter(ImageFilter.GaussianBlur(4))
    s=Image.new('RGBA',(HW,HH),(6,24,52,0)); s.putalpha(g); c=Image.alpha_composite(c,s)
    for p,x,y in parcalar: k=Image.new('RGBA',(HW,HH),(0,0,0,0)); k.paste(p,(round(x),round(y)),p); c=Image.alpha_composite(c,k)
    return c
def orta(p,alt=104,dx=0): return (p,(HW-p.width)/2+dx,alt-p.height)
def para():
    S=6; w,h=96,96; k=10; im=Image.new('RGBA',((w+k+8)*S,(h+8)*S),(0,0,0,0)); d=ImageDraw.Draw(im)
    for i in range(k*S,0,-1): t=i/(k*S); d.ellipse((i,4*S,i+w*S,4*S+h*S),fill=(int(196-40*t),int(122-34*t),int(20-8*t),255))
    y=Image.new('RGBA',(w*S,h*S)); yd=y.load()
    m=Image.new('L',(w*S,h*S),0); ImageDraw.Draw(m).ellipse((0,0,w*S-1,h*S-1),fill=255)
    gr=Image.new('RGBA',(1,h*S)); 
    for j in range(h*S): t=j/(h*S); gr.putpixel((0,j),(255,int(222-44*t),int(138-104*t),255))
    im.paste(gr.resize((w*S,h*S)),(0,4*S),m)
    d.ellipse((7*S,11*S,(w-7)*S,(h-3)*S),outline=(206,132,24,255),width=int(2.2*S)); d.arc((7*S,12.4*S,(w-7)*S,(h-1.6)*S),20,160,fill=(255,238,186,255),width=int(1.2*S))
    def tl(o,r): # lira işareti: sap, sağa kıvrılan çengel, yukarı giden iki çizgi
        q=lambda a: a*S; d.line((q(44),q(25+o),q(44),q(70+o)),fill=r,width=7*S); d.arc((q(17.5),q(20+o),q(70.5),q(73.5+o)),0,92,fill=r,width=7*S)
        for y in (0,11): d.line((q(30),q(51+y+o),q(61),q(37+y+o)),fill=r,width=round(5.6*S))
    tl(5.4,(255,236,176,255)); tl(4,(104,58,4,255))
    return im.resize((w+k+8,h+8),Image.LANCZOS)
kule=ac('burgerkule-m').crop((14,16,575,716)); burger=ac('burger-tam')
kofte=kirp(ac('k-kofte')); ched=kirp(ac('k-cheddar')); mar=kirp(ac('k-marul')); dom=kirp(ac('k-domates')); ust=kirp(ac('k-ust-ekmek')); altek=kirp(ac('k-alt-ekmek')); susam=katman(0,78)
H=[]
H.append(hucre([orta(kule.resize((round(kule.width*111/kule.height),111),Image.LANCZOS),112)],.0))
b=burger.resize((round(burger.width*104/burger.height),104),Image.LANCZOS); H.append(hucre([orta(b,106)]))
c=boy(ched,150,1.3); H.append(hucre([orta(boy(ched,132,1.3),66),orta(c,92)]))                    # özgünlük: cheddar
p=boy(kofte,128,.9); q=boy(ched,132,.92); H.append(hucre([orta(p,100),orta(q,88),orta(p,68),orta(q,56)]))   # smash: iki ince köfte, iki cheddar
x=para(); H.append(hucre([orta(x,106)],.34,100))
p=boy(kofte,150,1.45); H.append(hucre([orta(p,94)]))                                              # et
u=boy(ust,132,1.0); a=boy(altek,126,1.0); H.append(hucre([orta(a,104),orta(u,72)]))              # denge: ekmek
m=boy(mar,146,1.25); H.append(hucre([orta(boy(mar,132,1.15).transpose(0),66),orta(m,92)]))        # istikrar: marul
t=boy(dom,148,1.2); H.append(hucre([orta(boy(dom,128,1.15).transpose(0),64),orta(t,92)]))         # önerilen: domates
w4=susam.width//4; s=[boy(kirp(susam.crop((i*w4,0,(i+1)*w4,susam.height))),138) for i in range(4)]; H.append(hucre([orta(s[0],46),orta(s[2],78,-3),orta(s[1],104,3)],.20,130))   # yorum hacmi: susam
im=Image.new('RGBA',(HW*len(H),HH),(0,0,0,0))
for i,h in enumerate(H): im.paste(h,(i*HW,0))
im.save('gece/dock/dock.png'); im.save('gece/dock/dock.webp',quality=86,method=6)
g=Image.new('RGB',(HW*len(H),HH*3+40),'#F2F0EB'); d=ImageDraw.Draw(g); d.rectangle((0,HH,g.width,2*HH),fill='#0D4E92'); g.paste(im,(0,0),im); g.paste(im,(0,HH),im); r=im.resize((im.width//2,HH//2),Image.LANCZOS); g.paste(r,(10,2*HH+16),r); d.rectangle((g.width//2,2*HH,g.width,g.height),fill='#0D4E92'); g.paste(r,(g.width//2+0,2*HH+16),r); g.save('gece/dock/bak.png')
import os; print(im.size, os.path.getsize('gece/dock/dock.webp'))
