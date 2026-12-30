# -*- coding: utf-8 -*-
"""Puan ve sıra kurallarının denemeleri (sunucu/puanlama.py): python tests/birim/puanlama_dene.py
Kuralı bilerek değiştirdiysen beklenen değeri de burada değiştir."""
import json
import os
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from sunucu import puanlama as P  # noqa: E402
from sunucu.ayar import BURGER, TADIM  # noqa: E402

HEPSI = {c["key"]: 10 for c in TADIM}
KRITER = [{"key": "et", "max": 35}, {"key": "denge", "max": 20}, {"key": "ozgunluk", "max": 20}, {"key": "memnuniyet", "max": 15}]


def verilen(notlar, burger=""):
    return {"notlar": json.dumps(notlar), "burger": burger}


def yer(ad, puan, yayinda=True):
    return {"name": ad, "slug": ad.lower(), "total": puan, "rank": None, "_pub": yayinda}


class Puan(unittest.TestCase):
    def test_oranlar(self):
        self.assertEqual(P.tadim_puan(HEPSI), 100)
        self.assertEqual(P.tadim_puan({"kofte": 10}), 25)
        self.assertEqual(P.tadim_puan({"kofte": 8, "ekmek": None}), 20)
        self.assertEqual(P.tadim_puan(HEPSI, "sos", "malzeme"), 17)

    def test_ortalamada_bos_kriter_sayilmaz(self):
        self.assertEqual(P.ortalama([verilen({"kofte": 8, "ekmek": 6}), verilen({"kofte": 6})]), {"kofte": 7.0, "ekmek": 6.0})
        self.assertIsNone(P.ortalama([]))
        self.assertIsNone(P.ortalama([verilen({})]))
        self.assertEqual(P.ortalama([verilen({"kofte": 0})]), {"kofte": 0.0})

    def test_kategori_puani_yapay_zeka_olcegine_cevrilir(self):
        kat = P.tadim_kat({**HEPSI, "kofte": 8}, {"et": 1, "denge": 2, "ozgunluk": 3, "memnuniyet": 4}, KRITER)
        self.assertEqual(kat, {"et": 28.0, "denge": 20.0, "ozgunluk": 20.0, "memnuniyet": 4})  # memnuniyet tadımla değişmez


class Sira(unittest.TestCase):
    def test_esit_puan_ayni_sira(self):
        out = P.siraya_koy([yer("D", 60), yer("B", 70), yer("A", 80), yer("C", 70)])
        self.assertEqual([(p["name"], p["rank"]) for p in out], [("A", 1), ("B", 2), ("C", 2), ("D", 4)])
        self.assertNotIn("_pub", out[0])

    def test_esitlikte_ad_sirasi_turkce_harfe_takilmaz(self):
        out = P.siraya_koy([yer("Zeytin", 70), yer("Çarşı", 70), yer("Dede", 70), yer("Cadde", 70), yer("İnce", 70)])
        self.assertEqual([p["name"] for p in out], ["Cadde", "Çarşı", "Dede", "İnce", "Zeytin"])

    def test_taslak_sona_gelir_sira_almaz(self):
        out = P.siraya_koy([yer("Taslak", 99, False), yer("Yayında", 10)])
        self.assertEqual([(p["name"], p["rank"]) for p in out], [("Yayında", 1), ("Taslak", None)])


class Hamburger(unittest.TestCase):
    tam = {k: 8 for k in BURGER}

    def test_yalniz_butun_burger_kriterleri_dolu_olan_girer(self):
        eksik = {k: v for k, v in self.tam.items() if k != "sos"}
        out = P.burger_listesi([(yer("A", 80), [verilen(self.tam, "Tam"), verilen(eksik, "Eksik"), verilen(self.tam, "")])])
        self.assertEqual(out, [{"ad": "Tam", "place": "A", "slug": "a", "puan": 80.0, "kisi": 1}])

    def test_farkli_yazilan_ayni_hamburger_birlesir(self):
        out = P.burger_listesi([(yer("A", 80), [verilen(self.tam, "Prime Burger"), verilen({k: 10 for k in BURGER}, "prime  burger")])])
        self.assertEqual([(b["ad"], b["puan"], b["kisi"]) for b in out], [("Prime Burger", 90.0, 2)])

    def test_puana_sonra_ada_gore(self):
        out = P.burger_listesi([(yer("A", 80), [verilen(self.tam, "Şef")]), (yer("B", 70), [verilen(self.tam, "Ana"), verilen({k: 9 for k in BURGER}, "Usta")])])
        self.assertEqual([b["ad"] for b in out], ["Usta", "Ana", "Şef"])


if __name__ == "__main__":
    unittest.main()
