"""Telefondaki menü düğmesinin burgeri: kapalı burgerin resmini dar keser, 96 ve 144 piksel genişlikte yazar (iki ve üç katlı ekranlar).
Çalıştırma (burger değişince yeniden): python araclar/katman/dugme.py [kapalı burgerin resmi]"""
import os
import sys

from PIL import Image, ImageFilter

IMG = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "public", "assets", "img")


def kucult(im, en):
    """Saydamlıkla çarpıp küçültür (kenarda koyu iz kalmaz), sonra küçük boyda katmanlar ayrılsın diye hafifçe keskinleştirir."""
    im = im.convert("RGBa").resize((en, round(im.height * en / im.width)), Image.LANCZOS).convert("RGBA")
    keskin = im.convert("RGB").filter(ImageFilter.UnsharpMask(radius=en / 96, percent=70, threshold=0))
    keskin.putalpha(im.getchannel("A"))
    return keskin


if __name__ == "__main__":
    kaynak = Image.open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(IMG, "burger-sef-3.webp")).convert("RGBA")
    kaynak = kaynak.crop(kaynak.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
    for ad, en in (("burger-dugme.webp", 96), ("burger-dugme-b.webp", 144)):
        im = kucult(kaynak, en)
        im.save(os.path.join(IMG, ad), "WEBP", quality=90, alpha_quality=100, method=6)
        print(ad, im.size, os.path.getsize(os.path.join(IMG, ad)), "bayt")
