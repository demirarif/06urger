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
from sunucu.alanlar import clean_tadim  # noqa: E402
from sunucu.ayar import BURGER, TADIM  # noqa: E402
from sunucu.metin import ApiError  # noqa: E402

HEPSI = {c["key"]: 10 for c in TADIM}
KRITER = [{"key": "et", "max": 35}, {"key": "denge", "max": 20}, {"key": "ozgunluk", "max": 20}, {"key": "memnuniyet", "max": 15}]


def verilen(notlar, burger="", misafir=False):
    return {"notlar": json.dumps(notlar), "burger": burger, "user_id": None if misafir else 1}


def yer(ad, puan, yayinda=True):
    return {"name": ad, "slug": ad.lower(), "total": puan, "rank": None, "_pub": yayinda}


class Puan(unittest.TestCase):
    def test_oranlar(self):
        self.assertEqual(P.tadim_puan(HEPSI), 100)
        self.assertEqual(P.tadim_puan({"kofte": 10}), 25)
        self.assertEqual(P.tadim_puan({"kofte": 8, "ekmek": None}), 20)
        self.assertEqual(P.tadim_puan(HEPSI, "sos", "malzeme"), 17)

    def test_yuz_uzerinden_yazilan_not(self):
        """Sayfada 87 yazan 8.7 gönderir (ortak/yuzluk.js); köfteden 21,75 kazanır, 21,8 görünür."""
        self.assertEqual(clean_tadim({"kofte": 8.7, "ekmek": 0, "denge": 10, "sos": None}), {"kofte": 8.7, "ekmek": 0.0, "denge": 10.0})
        self.assertEqual(P.yuvarla(P.tadim_puan({"kofte": 8.7})), 21.8)
        for y in range(101):
            self.assertEqual(clean_tadim({"kofte": y / 10}), {"kofte": y / 10})
        for kotu in ("iyi", [8], {"n": 8}):
            with self.assertRaises(ApiError) as h:
                clean_tadim({"kofte": kotu})
            self.assertIn("0 ile 100", str(h.exception.args))

    def test_ortalamada_bos_kriter_sayilmaz(self):
        self.assertEqual(P.ortalama([verilen({"kofte": 8, "ekmek": 6}), verilen({"kofte": 6})]), {"kofte": 7.0, "ekmek": 6.0})
        self.assertIsNone(P.ortalama([]))
        self.assertIsNone(P.ortalama([verilen({})]))
        self.assertEqual(P.ortalama([verilen({"kofte": 0})]), {"kofte": 0.0})

    def test_kimin_payi_ne_kadar(self):
        """Arif'in onayladığı tablo (31 Aralık 2026): ekipten birinin payı, bir misafirin payı."""
        for ekip, misafir, pay in ((1, 0, (100, 0)), (2, 0, (50, 0)), (0, 1, (0, 100)), (0, 4, (0, 25)), (1, 1, (60, 40)), (1, 2, (50, 25)), (1, 5, (50, 10)),
                                   (2, 1, (37.5, 25)), (2, 2, (30, 20)), (2, 3, (25, 16.7)), (2, 4, (25, 12.5)), (2, 5, (25, 10))):
            a, b = P.agirlik(ekip, misafir)
            n = a * ekip + b * misafir
            self.assertEqual((round(100 * a / n, 1) if ekip else 0, round(100 * b / n, 1) if misafir else 0), pay, (ekip, misafir))

    def test_misafir_ekipten_az_sayilir(self):
        def puan(*kisiler):
            return P.yuvarla(P.tadim_puan(P.ortalama([verilen({c["key"]: y / 10 for c in TADIM}, misafir=m) for y, m in kisiler])))
        self.assertEqual(puan((85, False)), 85.0)
        self.assertEqual(puan((85, False), (60, True)), 75.0)
        self.assertEqual(puan((85, False), (60, True), (80, False)), 76.9)
        self.assertEqual(puan((85, False), (60, True), (80, False), (90, True)), 79.5)
        self.assertEqual(puan((60, True), (90, True)), 75.0)
        self.assertEqual(P.ortalama([verilen({"kofte": 8}), verilen({"kofte": 6, "sos": 5}, misafir=True)]), {"kofte": 7.2, "sos": 5.0})  # sosta ekipten not yok

    def test_kategori_puani_yapay_zeka_olcegine_cevrilir(self):
        kat = P.tadim_kat({**HEPSI, "kofte": 8}, {"et": 1, "denge": 2, "ozgunluk": 3, "memnuniyet": 4}, KRITER)
        self.assertEqual(kat, {"et": 28.0, "denge": 20.0, "ozgunluk": 20.0, "memnuniyet": 4})  # memnuniyet tadımla değişmez


class Yuvarlama(unittest.TestCase):
    """Tam ortadaki puan yukarı gider. Aynı örnekleri sayfaların hesabı da geçer: tests/birim/puan.test.js"""

    with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures", "yuvarlama.json"), encoding="utf-8") as _f:
        ORNEK = json.load(_f)

    def setUp(self):
        self._tadim, P.TADIM = P.TADIM, self.ORNEK["tadim"]  # örnekler kendi oranlarını taşır

    def tearDown(self):
        P.TADIM = self._tadim

    def test_tam_ortadaki_yukari_gider(self):
        yedi = {c["key"]: 7 for c in P.TADIM}
        self.assertEqual(P.yuvarla(P.tadim_puan({**yedi, "malzeme": 7.5})), 70.4)  # 70,35
        self.assertEqual(P.yuvarla(P.tadim_puan({**yedi, "kofte": 7.1})), 70.3)  # 70,25
        self.assertEqual(P.yuvarla(P.tadim_puan({**yedi, "yanlar": 7.5})), 70.2)  # 70,15
        self.assertEqual(P.yuvarla(63.55), 63.6)
        self.assertEqual(P.yuvarla(63.549), 63.5)
        self.assertEqual(P.yuvarla(2.00005, 4), 2.0001)

    def test_kisinin_toplami(self):
        for o in self.ORNEK["kisi"]:
            self.assertEqual(P.yuvarla(P.tadim_puan(o["notlar"])), o["toplam"], o["notlar"])

    def test_ortalama_ve_toplami(self):
        for o in self.ORNEK["ortak"]:
            ort = P.ortalama([verilen(n, misafir=i >= o["ekip"]) for i, n in enumerate(o["kisiler"])])
            self.assertEqual(ort, o["ortalama"], o["kisiler"])
            self.assertEqual(P.yuvarla(P.tadim_puan(ort)), o["toplam"], o["kisiler"])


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
