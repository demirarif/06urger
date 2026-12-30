# -*- coding: utf-8 -*-
"""Puan ve sıra kuralları. Veritabanına dokunmaz; denemeleri tests/birim/puanlama_dene.py içinde."""

from .ayar import BURGER, TADIM
from .metin import TR, anahtar, jload


def tadim_puan(notlar, *anahtar):
    """Tadım notlarından (0-10) oranlara göre puan; anahtar verilmezse 100 üzerinden toplam."""
    return sum(float(notlar.get(c["key"]) or 0) * c["max"] / 10 for c in TADIM if not anahtar or c["key"] in anahtar)


def ortalama(satirlar):
    """Kriter kriter ortalama. Bir kriteri boş bırakan kişi o kriterin hesabına girmez."""
    notlar, out = [jload(r["notlar"], {}) for r in satirlar], {}
    for c in TADIM:
        v = [float(n[c["key"]]) for n in notlar if n.get(c["key"]) is not None]
        if v:
            out[c["key"]] = round(sum(v) / len(v), 4)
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
                            "puan": round(tadim_puan(ort, *BURGER) / top * 100, 1), "kisi": len(rs)})
    return sorted(out, key=lambda b: (-b["puan"], b["ad"].translate(TR).lower(), b["place"]))


def tadim_kat(notlar, sc, criteria):
    """Kategori listeleri için: tadılmış mekanın et, denge ve özgünlük puanı yapay zeka ölçeğine çevrilir."""
    kat = dict(sc)
    en = {c["key"]: float(c["max"]) for c in criteria}
    for k, grup in (("et", ("kofte",)), ("denge", ("ekmek", "denge", "sos", "malzeme")), ("ozgunluk", ("ozgunluk",))):
        top = sum(c["max"] for c in TADIM if c["key"] in grup)
        if k in en and top:
            kat[k] = round(tadim_puan(notlar, *grup) / top * en[k], 3)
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
