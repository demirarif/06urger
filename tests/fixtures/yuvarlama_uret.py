# -*- coding: utf-8 -*-
"""tests/fixtures/yuvarlama.json dosyasını üretir: python tests/fixtures/yuvarlama_uret.py
Beklenen değerler kesirle (fractions) hesaplanır; sunucunun da sayfaların da hesabından bağımsızdır. Oranlar dosyanın içindedir,
db/tadim.json değişse de örnekler geçerli kalır. Kural: tam ortadaki sayı yukarı gider."""
import json
import os
import random
from fractions import Fraction

TADIM = [{"key": "kofte", "max": 25}, {"key": "ekmek", "max": 20}, {"key": "denge", "max": 15}, {"key": "sos", "max": 10}, {"key": "ozgunluk", "max": 10},
         {"key": "malzeme", "max": 7}, {"key": "temizlik", "max": 4}, {"key": "tutum", "max": 4}, {"key": "yanlar", "max": 3}, {"key": "fiyat", "max": 2}]


def yukari(x, hane):
    k = Fraction(x) * 10 ** hane
    return ((k.numerator * 2 + k.denominator) // (2 * k.denominator)) / 10 ** hane


def kesir(n):
    return Fraction(str(n))


def toplam(notlar):
    return sum(kesir(notlar.get(c["key"], 0)) * c["max"] for c in TADIM) / 10


def ortada(x):
    return (x * 20) % 2 == 1


def pay(ekip, misafir):
    """Ekipten birinin notu misafirinkinin bir buçuk katı sayılır; misafirler birlikte en çok yarısını alır. (ekipten birinin, bir misafirin) payı."""
    if not ekip or not misafir:
        return (Fraction(1, ekip or 1), Fraction(1, misafir or 1))
    m = min(Fraction(1, 2), misafir / (Fraction(3, 2) * ekip + misafir))
    return (1 - m) / ekip, m / misafir


def takim(r, adim):
    return {c["key"]: r.randrange(0, 100 // adim + 1) * adim / 10 for c in TADIM if r.random() > 0.08}


def main():
    r = random.Random(606)
    kisi, ortak = [], []
    hepsi7 = {c["key"]: 7 for c in TADIM}
    for ek in ({}, {"malzeme": 7.5}, {"kofte": 7.1}, {"kofte": 7.3}, {"yanlar": 7.5}, {"kofte": 0.2, "ekmek": 0, "denge": 0, "sos": 0, "ozgunluk": 0, "malzeme": 0, "temizlik": 0, "tutum": 0, "yanlar": 0, "fiyat": 0.5}):
        kisi.append({**hepsi7, **ek})
    while len(kisi) < 40:  # yarısı tam ortaya düşen toplamlar
        n = takim(r, r.choice((1, 5)))
        if n and (ortada(toplam(n)) or len(kisi) % 2):
            kisi.append(n)
    while len(ortak) < 36:
        ks = [takim(r, r.choice((1, 5))) for _ in range(r.randrange(2, 7))]
        ks = [k for k in ks if k]
        if len(ks) > 1:
            ortak.append((ks, r.randrange(0, min(2, len(ks)) + 1)))  # baştan kaçı ekip: hiçbiri, biri ya da ikisi
    out = {"aciklama": "Tadım toplamı ve ortalaması için ortak örnekler. Üreten: tests/fixtures/yuvarlama_uret.py. Kural: tam ortadaki sayı yukarı gider.",
           "tadim": TADIM,
           "kisi": [{"notlar": n, "toplam": yukari(toplam(n), 1)} for n in kisi], "ortak": []}
    for ks, ekip in ortak:
        ort = {}
        for c in TADIM:
            e, m = [[kesir(k[c["key"]]) for k in l if c["key"] in k] for l in (ks[:ekip], ks[ekip:])]
            if e or m:
                pe, pm = pay(len(e), len(m))
                ort[c["key"]] = yukari(sum(e) * pe + sum(m) * pm, 4)
        out["ortak"].append({"ekip": ekip, "kisiler": ks, "ortalama": ort, "toplam": yukari(toplam(ort), 1)})
    yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "yuvarlama.json")
    with open(yol, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("%d kişi örneği (%d tanesi tam ortada), %d ortalama örneği" % (len(out["kisi"]), sum(ortada(toplam(n)) for n in kisi), len(out["ortak"])))


if __name__ == "__main__":
    main()
