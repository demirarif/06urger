"""Burgerin iki resmini sitenin dosyalarına çevirir: katman sayfası ve kapalı burger, büyük ve telefon boyu.
Çalıştırma: python araclar/katman/resim.py <içinde burger-katman-3.png ile burger-sef-3.png duran klasör>
Sonra acik.py ile dugme.py çalıştırılır; kapalı burgerin yeri değiştiyse yazdığı kutu paylas/cards.js içindeki YER.kapak değeridir."""
import os
import re
import sys

from PIL import Image, ImageChops, ImageFilter

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(KOK, "public", "assets", "img")
JS = open(os.path.join(KOK, "public", "assets", "ana", "katman.js"), encoding="utf-8").read()
OLCEK = float(re.search(r"\bOLCEK = ([\d.]+)", JS)[1])  # kapalı burger sahnede bu kadar küçülür, dibi yerinde kalır
DIP = float(re.search(r"\bDIP = ([\d.]+)", JS)[1])
SAHNE = (1330, 2661)


def yaz(im, ad, kalite):
    yol = os.path.join(IMG, ad)
    im.save(yol, "WEBP", quality=kalite, alpha_quality=100, method=6)
    print(ad, im.size, os.path.getsize(yol), "bayt")


def rotus(im):
    """Alt ekmeğin kenarında, marulun ucunun durduğu yerde kalan soluk iz: 92 piksel sağdaki kenar yumuşak bir maskeyle üstüne konur."""
    x, y, w, h = 340, 1856, 100, 32
    maske = Image.new("L", (w, h), 0)
    maske.paste(255, (10, 0, w - 10, h - 6))
    im.paste(im.crop((x + 92, y, x + 92 + w, y + h)), (x, y), maske.filter(ImageFilter.GaussianBlur(4)))
    return im


def kapali(im, boy):
    """Sahne boyundaki resmi OLCEK kadar küçültür; yatayda ortası, dikeyde burgerin dibi yerinde kalır"""
    pay = 120
    genis = Image.new("RGBA", (SAHNE[0] + 2 * pay, SAHNE[1] + 2 * pay), (0, 0, 0, 0))
    genis.paste(im, (pay, pay))
    sol, ust = SAHNE[0] / 2 * (1 - 1 / OLCEK), DIP * (1 - 1 / OLCEK)
    kutu = (pay + sol, pay + ust, pay + sol + SAHNE[0] / OLCEK, pay + ust + SAHNE[1] / OLCEK)
    return genis.convert("RGBa").resize(boy, Image.LANCZOS, box=kutu).convert("RGBA")


if __name__ == "__main__":
    kaynak = sys.argv[1]
    sayfa = rotus(Image.open(os.path.join(kaynak, "burger-katman-3.png")).convert("RGBA"))
    yaz(sayfa, "burger-katman-3.webp", 88)
    yaz(sayfa.convert("RGBa").resize(((sayfa.width + 1) // 2, (sayfa.height + 1) // 2), Image.LANCZOS).convert("RGBA"), "burger-katman-3-m.webp", 86)
    tam = Image.open(os.path.join(kaynak, "burger-sef-3.png")).convert("RGBA")
    buyuk = kapali(tam, SAHNE)
    yaz(buyuk, "burger-sef-3.webp", 88)
    yaz(kapali(tam, (692, 1384)), "burger-sef-3-m.webp", 88)
    print("YER.kapak:", buyuk.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
