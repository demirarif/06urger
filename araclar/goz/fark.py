# -*- coding: utf-8 -*-
"""İki resim klasörünü karşılaştırır: python araclar/goz/fark.py <eski> <yeni> <çıktı> <ad> [ad ...]
Fark sayılan nokta: kanallardan biri 8'den çok değişmiş olan. Farklı çıkan resmin eski, yeni ve fark hali yan yana kaydedilir (Pillow gerekir)."""
import os
import sys

from PIL import Image, ImageChops

ESIK = 8


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    eski, yeni, cikti, adlar = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
    os.makedirs(cikti, exist_ok=True)
    sonuc = []
    for ad in adlar:
        a, b = os.path.join(eski, ad + ".png"), os.path.join(yeni, ad + ".png")
        if not os.path.exists(a) or not os.path.exists(b):
            sonuc.append((100.0, 255, ad, "resim yok"))
            continue
        with Image.open(a) as p, Image.open(b) as q:
            p, q = p.convert("RGB"), q.convert("RGB")
            if p.size != q.size:
                sonuc.append((100.0, 255, ad, "boy %s → %s" % (p.size, q.size)))
                continue
            d = ImageChops.difference(p, q)
            en = Image.new("L", d.size)
            for k in d.split():
                en = ImageChops.lighter(en, k)
            h = en.histogram()
            n = sum(h[ESIK + 1:])
            oran, cok = 100.0 * n / (p.size[0] * p.size[1]), max(i for i in range(256) if h[i])
            kutu = en.point(lambda v: 255 if v > ESIK else 0).getbbox()
            sonuc.append((oran, cok, ad, "yer %s" % (kutu,) if kutu else ""))
            if n:
                w, y = p.size
                t = Image.new("RGB", (w * 3 + 20, y), "white")
                t.paste(p, (0, 0)), t.paste(q, (w + 10, 0)), t.paste(en.point(lambda v: min(255, v * 6)), (2 * w + 20, 0))
                t.save(os.path.join(cikti, ad + ".png"))
    sonuc.sort(reverse=True)
    for oran, cok, ad, ek in sonuc[:15]:
        print("%8.4f%%  en çok %3d  %s  %s" % (oran, cok, ad, ek))
    farkli = sum(1 for s in sonuc if s[0] > 0)
    print("%d resim: %d aynı, %d farklı (nokta başına %d üstü)" % (len(sonuc), len(sonuc) - farkli, farkli, ESIK))
    sys.exit(1 if farkli else 0)


if __name__ == "__main__":
    main()
