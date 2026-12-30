"""Katmanlarına ayrılmış burgerin duran görseli (JavaScript ya da WebGL yoksa görünen): katman.js'teki tabloları okur, sahnenin bütünüyle açık anını çizer.
Tablolar ya da burger-katman-3 değişince yeniden: python araclar/katman/acik.py   Yazdığı boy index.html'deki .ac-duran resminin width ve height değerleridir."""
import json
import math
import os
import re

from PIL import Image

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(KOK, "public", "assets", "img")
JS = open(os.path.join(KOK, "public", "assets", "ana", "katman.js"), encoding="utf-8").read()


def tablo(ad):
    """katman.js'teki 'var AD = ...;' tablosu"""
    s = re.search(r"var %s = ([\[{].*?[\]}]);" % ad, JS, re.S)[1]
    return json.loads(re.sub(r"(\w+):", r'"\1":', s))


def rast(i, j):
    v = math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return v - math.floor(v)


KAT, ACIK, SUSAM = tablo("KAT"), tablo("ACIK"), tablo("SUSAM")
DIZI = list(ACIK)
sayfa = Image.open(os.path.join(IMG, "burger-katman-3.webp")).convert("RGBA")
tuval = Image.new("RGBA", (1330, 2661 + sum(ACIK[a][2] for a in DIZI)), (0, 0, 0, 0))


def koy(kutu, orta, derece):
    """Sayfadaki parçayı eğip ortası verilen yere gelecek biçimde koyar"""
    im = sayfa.crop((kutu[0], kutu[1], kutu[0] + kutu[2], kutu[1] + kutu[3])).rotate(-derece, Image.BICUBIC, expand=True)
    tuval.alpha_composite(im, (round(orta[0] - im.width / 2), round(orta[1] - im.height / 2)))


# üstteki katman yerinde durur, alttakiler aradaki boşluklar kadar iner; çizim aşağıdan yukarı
y, yer = 0, {}
for a in DIZI:
    yer[a] = y
    y += ACIK[a][2]
for a in reversed(DIZI):
    k = KAT[a]
    koy(k, (k[4] + k[2] / 2 + ACIK[a][1], k[5] + k[3] / 2 + yer[a]), ACIK[a][0])
# susamlar: sahnedeki gibi ekmeğin eğimiyle döner, her biri başka yükseklikte
E, S, egim = KAT["ekmek"], KAT["susam"], math.radians(ACIK["ekmek"][0])
for i, (x, y, w, h, sx, sy) in enumerate(SUSAM):
    r = [rast(i, n) for n in (1, 2, 3, 4)]
    cx, cy = sx + w / 2, sy + h / 2
    dx = cx - 665
    koy((S[0] + x, S[1] + y, w, h),
        (cx + ACIK["ekmek"][1] - (cy - E[5] - E[3] / 2) * egim + dx * 0.05 + (r[1] - 0.5) * 34, cy + dx * egim - (16 + 64 * r[0]) * (0.55 + 0.45 * r[3])),
        math.degrees(egim + (r[2] - 0.5) * 2.6))
k = tuval.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
tuval = tuval.crop((k[0] - 8, k[1] - 8, k[2] + 8, k[3] + 8))
tuval = tuval.convert("RGBa").resize((760, round(tuval.height * 760 / tuval.width)), Image.LANCZOS).convert("RGBA")
tuval.save(os.path.join(IMG, "burger-acik-3.webp"), "WEBP", quality=84, alpha_quality=100, method=6)
print("burger-acik-3.webp", tuval.size, os.path.getsize(os.path.join(IMG, "burger-acik-3.webp")), "bayt")
