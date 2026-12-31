# -*- coding: utf-8 -*-
"""Puan ve sıra kuralları. Veritabanına dokunmaz; denemeleri tests/birim/puanlama_dene.py içinde."""

from decimal import ROUND_HALF_UP, Decimal

from .ayar import BURGER, TADIM
from .metin import TR, anahtar, jload


def tam(x):
    """Sayının yazıldığı haliyle tam değeri: 7.3 gerçekten 7,3 sayılır, kayan noktanın artığı hesaba girmez."""
    return x if isinstance(x, Decimal) else Decimal(repr(float(x)))


def yuvarla(x, hane=1):
    """Tam ortadaki sayı yukarı gider: 63,55 her yerde 63,6 olur. Puanda round() kullanılmaz: notların toplamı sık sık tam ortaya
    düşer (rastgele notlarda altıda bir) ve round() kayan noktanın artığına bakıp bir aşağı bir yukarı yuvarlar; sonuç Python
    sürümüne göre de değişir (3.12 ile sum() başka toplar). Sayfalardaki karşılığı: Ortak.tadimToplam, Ortak.notOrtalama
    (public/assets/ortak/ortak.js). İki taraf aynı örneklerle denenir: tests/fixtures/yuvarlama.json."""
    return float(tam(x).quantize(Decimal(1).scaleb(-hane), rounding=ROUND_HALF_UP))


def tadim_puan(notlar, *anahtar):
    """Tadım notlarından (0-10) oranlara göre puan; anahtar verilmezse 100 üzerinden toplam. Sonuç tamdır (Decimal), yuvarla() ile yazılır."""
    return sum((tam(notlar.get(c["key"]) or 0) * c["max"] for c in TADIM if not anahtar or c["key"] in anahtar), Decimal(0)) / 10


def agirlik(ekip, misafir):
    """Ortalamada bir kişinin ağırlığı, (ekipten birinin, bir misafirin): ekipten birinin notu misafirinkinin bir buçuk katı sayılır.
    Misafirler çoğalınca hepsi birlikte en çok yarısını alır, ekibi geçemez. Taraflardan biri yoksa herkes eşittir.
    Bir ve bir 60-40, iki ve bir 37,5-37,5-25, iki ve iki 30-30-20-20, iki ve dört 25-25-12,5-12,5-12,5-12,5."""
    if not ekip or not misafir:
        return 1, 1
    return (3, 2) if 3 * ekip >= 2 * misafir else (misafir, ekip)


def ortalama(satirlar):
    """Kriter kriter ağırlıklı ortalama. Bir kriteri boş bırakan kişi o kriterin hesabına girmez."""
    notlar, out = [(r["user_id"] is not None, jload(r["notlar"], {})) for r in satirlar], {}
    for c in TADIM:
        v = [(e, tam(n[c["key"]])) for e, n in notlar if n.get(c["key"]) is not None]
        if v:
            ekip = sum(1 for e, _ in v if e)
            a, b = agirlik(ekip, len(v) - ekip)
            out[c["key"]] = yuvarla(sum((n * (a if e else b) for e, n in v), Decimal(0)) / (a * ekip + b * (len(v) - ekip)), 4)
    return out or None


def burger_listesi(yerler):
    """En iyi hamburger listesi: bizim puanımızın geçtiği mekanlarda adı yazılmış, burger kriterleri dolu hamburgerler."""
    top, out = sum(c["max"] for c in TADIM if c["key"] in BURGER), []
    for p, satirlar in yerler:
        grup = {}
        for r in satirlar:
            if r["burger"]:
                grup.setdefault(anahtar(r["burger"]) or r["burger"], []).append(r)
        for rs in grup.values():
            ort = ortalama(rs) or {}
            if top and all(k in ort for k in BURGER):
                out.append({"ad": rs[0]["burger"], "place": p["name"], "slug": p["slug"],
                            "puan": yuvarla(tadim_puan(ort, *BURGER) * 100 / top), "kisi": len(rs)})
    return sorted(out, key=lambda b: (-b["puan"], b["ad"].translate(TR).lower(), b["place"]))


def tadim_kat(notlar, sc, criteria):
    """Kategori listeleri için: tadılmış mekanın et, denge ve özgünlük puanı yapay zeka ölçeğine çevrilir."""
    kat = dict(sc)
    en = {c["key"]: float(c["max"]) for c in criteria}
    for k, grup in (("et", ("kofte",)), ("denge", ("ekmek", "denge", "sos", "malzeme")), ("ozgunluk", ("ozgunluk",))):
        top = sum(c["max"] for c in TADIM if c["key"] in grup)
        if k in en and top:
            kat[k] = yuvarla(tadim_puan(notlar, *grup) * tam(en[k]) / top, 3)  # önce çarpılır: bölüm tam çıkarsa tam kalır
    return kat


def siraya_koy(places):
    """Yayındakiler puana göre, eşit puan aynı sırayı paylaşır (1, 2, 2, 4); taslaklar ada göre sona gelir."""
    pub = sorted([p for p in places if p["_pub"]], key=lambda p: (-p["total"], p["name"].translate(TR).lower(), p["name"]))
    prev_total, prev_rank = None, 0
    for i, p in enumerate(pub):
        if p["total"] != prev_total:
            prev_rank, prev_total = i + 1, p["total"]
        p["rank"] = prev_rank
    drafts = sorted([p for p in places if not p["_pub"]], key=lambda p: (p["name"].translate(TR).lower(), p["name"]))
    out = pub + drafts
    for p in out:
        del p["_pub"]
    return out
