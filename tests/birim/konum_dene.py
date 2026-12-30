# -*- coding: utf-8 -*-
"""Google Haritalar linkinden konum okuma (sunucu/konum.py): python tests/birim/konum_dene.py
Hiçbiri ağa çıkmaz: kısa linkler sahte bir açıcıyla izlenir."""
import os
import sys
import unittest
from urllib.parse import quote

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from sunucu import konum as K  # noqa: E402
from sunucu.metin import ApiError  # noqa: E402

UZUN = ("https://www.google.com/maps/place/Deneme+Burger/@39.93,32.76,11z/data=!4m6!3m5!1s0x14d34f4d6b6543e7:0x72a24d12a874a7!8m2"
        "!3d39.903562!4d32.851337!16s%2Fg%2F11abc?entry=ttu")
KISA = "https://maps.app.goo.gl/AbCdEf123"


NO = ("0x14d34f4d6b6543e7", "0x72a24d12a874a7")
TELEFON = "https://www.google.com/maps/place/Deneme+Burger/data=!4m2!3m1!1s%s:%s!18m1!1e1?utm_source=mstt_1&entry=gps" % NO  # telefondan paylaşılan: sayı yok
GOMULU = ('<script>initEmbed([null,[[[3060.69,32.76,39.93],[0,0,0],null,13.1],null,null,[["%s:%s","Deneme \\"Burger\\", Çankaya/Ankara",'
          '[39.903562,32.851337],"32266599254226087"],"Deneme Burger"]]]);</script>' % NO).encode("utf-8")


def ag_yok(link, kalan):
    raise AssertionError("ağa çıkıldı: " + link)


def sahte(yanitlar, gidilen=None):
    """yanitlar: {adres: yönlendirilen adres ya da sayfanın içi (bayt)}"""
    def ac(link, kalan):
        if gidilen is not None:
            gidilen.append(link)
        y = yanitlar[link]
        if isinstance(y, bytes):
            return 200, None, lambda son: y, lambda: None
        return 302, y, lambda son: b"", lambda: None
    return ac


class Taban(unittest.TestCase):
    def setUp(self):
        K.ONBELLEK.clear()

    def yer(self, link, ag=ag_yok):
        r = K.konum_oku(link, ag)
        return r["lat"], r["lng"], r["kesin"]

    def ret(self, link, kod, ag=ag_yok, durum=400):
        with self.assertRaises(ApiError) as h:
            K.konum_oku(link, ag)
        self.assertEqual((h.exception.status, h.exception.kod), (durum, kod), link)
        return h.exception.message


class UzunLink(Taban):
    """Sayılar linkin içinde; ağa çıkılmaz."""

    def test_igne_haritanin_ortasindan_once_gelir(self):
        self.assertEqual(self.yer(UZUN), (39.903562, 32.851337, True))
        self.assertEqual(self.yer(UZUN.replace("!", "%21")), (39.903562, 32.851337, True))

    def test_igne_yoksa_haritanin_ortasi_ve_kesin_degil(self):
        self.assertEqual(self.yer("https://www.google.com/maps/@39.9208,32.8541,15z"), (39.9208, 32.8541, False))
        self.assertEqual(self.yer("https://www.google.com/maps/place/Deneme/@39.9208,32.8541,17z?entry=ttu"), (39.9208, 32.8541, False))

    def test_sorgudaki_sayilar(self):
        for link, kesin in (("https://maps.google.com/?q=39.9,32.8", True), ("https://www.google.com/maps?q=39.9%2C32.8&z=16", True),
                            ("https://www.google.com/maps?q=loc:39.9,+32.8", True), ("https://www.google.com/maps?q=39.9,32.8(Deneme)", True),
                            ("https://www.google.com/maps/search/?api=1&query=39.9%2C32.8", True), ("https://maps.google.com/?ll=39.9,32.8&z=14", False),
                            ("https://www.google.com/maps/dir/?api=1&destination=39.9,32.8", True),
                            ("https://www.google.com/maps/@?api=1&map_action=map&center=39.9,32.8", False)):
            self.assertEqual(self.yer(link), (39.9, 32.8, kesin), link)

    def test_yoldaki_sayilar(self):
        for yol in ("search/39.9,32.8", "search/39.9,+32.8?entry=tts", "place/39.9,32.8", "place/39.9,%2032.8/"):
            self.assertEqual(self.yer("https://www.google.com/maps/" + yol), (39.9, 32.8, True), yol)

    def test_onay_sayfasindaki_asil_adres(self):
        for asil in (UZUN, "https://www.google.com/maps/?q=39.903562,32.851337"):
            self.assertEqual(self.yer("https://consent.google.com/m?continue=" + quote(asil, safe="") + "&gl=DE&hl=de"), (39.903562, 32.851337, True))

    def test_mekanin_adindaki_sayi_konum_sanilmaz(self):
        ag = sahte({"https://www.google.com/maps/search/?api=1&query=Burger+06,+Ankara": b"<html></html>"})
        self.ret("https://www.google.com/maps/search/?api=1&query=Burger+06,+Ankara", "konum_yok", ag)


class KisaLink(Taban):
    def test_izlenir(self):
        gidilen = []
        self.assertEqual(self.yer(KISA, sahte({KISA: UZUN}, gidilen)), (39.903562, 32.851337, True))
        self.assertEqual(gidilen, [KISA])  # sayılar yeni adreste yazıyor, o sayfa hiç açılmaz

    def test_birkac_adim_ve_onay_sayfasi(self):
        ara = "https://www.google.com/maps?q=Deneme+Burger"
        gidilen = []
        ag = sahte({"https://goo.gl/maps/abc": KISA, KISA: "https://consent.google.com/m?continue=" + quote(ara, safe=""), ara: UZUN}, gidilen)
        self.assertEqual(self.yer("https://goo.gl/maps/abc", ag), (39.903562, 32.851337, True))
        self.assertEqual(gidilen, ["https://goo.gl/maps/abc", KISA, ara])  # onay sayfasının kendisine gidilmez

    def test_adreste_yoksa_sayfaya_bakilir(self):
        ara = "https://www.google.com/maps?q=Deneme"
        for govde, beklenen in ((b"var a='\\/maps\\/@39.93,32.76,11z';pb=!4m2!3d39.903562!4d32.851337!5s", (39.903562, 32.851337, True)),
                                (b'<a href="/maps/@39.93,32.76,11z">', (39.93, 32.76, False)), (b"pb%3D%213d39.903562%214d32.851337", (39.903562, 32.851337, True))):
            K.ONBELLEK.clear()
            self.assertEqual(self.yer(KISA, sahte({KISA: ara, ara: govde})), beklenen)
        K.ONBELLEK.clear()
        self.ret(KISA, "konum_yok", sahte({KISA: ara, ara: b"@media 12,34 {}"}))

    def test_telefondan_paylasilan_linkte_mekanin_numarasi_sorulur(self):
        gomulu, gidilen = K.GOMULU % NO, []
        self.assertEqual(self.yer(KISA, sahte({KISA: TELEFON, gomulu: GOMULU}, gidilen)), (39.903562, 32.851337, True))
        self.assertEqual(gidilen, [KISA, gomulu])  # Google'ın büyük sayfası açılmaz
        self.assertEqual(self.yer("https://maps.google.com/?q=Deneme&ftid=%s:%s" % NO, sahte({gomulu: GOMULU})), (39.903562, 32.851337, True))
        self.assertEqual(self.yer("https://maps.google.com/?cid=32266599254226087", sahte({K.GOMULU % ("0x0", NO[1]): GOMULU})), (39.903562, 32.851337, True))

    def test_numara_taninmazsa_baska_mekanin_yeri_alinmaz(self):
        no = (NO[0], "0x72a24d12a874ff")
        link = "https://www.google.com/maps?ftid=%s:%s" % no
        self.ret(link, "konum_yok", sahte({K.GOMULU % no: GOMULU, link: b"<html>window.APP_INITIALIZATION_STATE=[[[24492.07,32.70,39.88]"}))

    def test_yalniz_harita_ortasi_varsa_igne_sorulur_olmazsa_orta_kalir(self):
        link = "https://www.google.com/maps/place/Deneme/@39.93,32.76,11z/data=!4m2!3m1!1s%s:%s" % NO
        self.assertEqual(self.yer(link, sahte({K.GOMULU % NO: GOMULU})), (39.903562, 32.851337, True))
        K.ONBELLEK.clear()
        self.assertEqual(self.yer(link, sahte({K.GOMULU % NO: b""})), (39.93, 32.76, False))
        K.ONBELLEK.clear()

        def kopuk(link, kalan):
            raise K.Ulasilamadi("TimeoutError")
        self.assertEqual(self.yer(link, kopuk), (39.93, 32.76, False))

    def test_baska_yere_yonlendirme_izlenmez(self):
        for hedef in ("https://evil.example/maps/@39.9,32.8,15z", "http://www.google.com/maps/@39.9,32.8,15z", "https://www.google.com:8443/maps", "https://127.0.0.1/",
                      "https://www.google.com@evil.example/", "file:///etc/passwd", "//evil.example/"):
            gidilen = []
            K.ONBELLEK.clear()
            self.ret(KISA, "konum_yok", sahte({KISA: hedef}, gidilen))
            self.assertEqual(gidilen, [KISA], hedef)

    def test_dongu_bes_adimda_biter(self):
        gidilen = []
        self.ret(KISA, "konum_yok", sahte({KISA: KISA}, gidilen))
        self.assertEqual(len(gidilen), K.ADIM + 1)

    def test_ag_yoksa_soylenir_ve_akilda_kalmaz(self):
        def kopuk(link, kalan):
            raise K.Ulasilamadi("URLError")
        self.assertIn("ulaşılamadı", self.ret(KISA, "ag_yok", kopuk, 503))
        self.assertEqual(self.yer(KISA, sahte({KISA: UZUN})), (39.903562, 32.851337, True))

    def test_ayni_link_ikinci_kez_izlenmez(self):
        self.yer(KISA, sahte({KISA: UZUN}))
        self.assertEqual(self.yer(KISA), (39.903562, 32.851337, True))


class Ret(Taban):
    def test_bos(self):
        for x in ("", "   ", None, 5, ["https://maps.app.goo.gl/a"]):
            self.ret(x, "link_yok")

    def test_google_haritalar_olmayan(self):
        for x in ("http://www.google.com/maps/@39.9,32.8,15z", "https://google.com.evil.example/maps/@39.9,32.8,15z", "https://evil.example/www.google.com/@39.9,32.8",
                  "https://www.google.com:443/maps/@39.9,32.8,15z", "https://a@www.google.com/maps/@39.9,32.8,15z", "https://www.google.com@evil.example/@39.9,32.8",
                  "https://142.250.1.1/maps/@39.9,32.8,15z", "https://[::1]/maps/@39.9,32.8,15z", "https://www.google.com./maps/@39.9,32.8,15z",
                  "https://www.google.com\\@evil.example/@39.9,32.8", "https://goo.gl/abc", "https://g.co/abc", "javascript:alert(1)", "file:///etc/passwd", "39.9,32.8",
                  "https://www.google.com/maps/ @39.9,32.8", "https://www.google.com/maps/\n@39.9,32.8", "https://", "https://[", "maps.app.goo.gl/abc",
                  "https://www.google.com/maps/@39.9,32.8,15z?x=" + "a" * 2000):
            self.ret(x, "link_degil")

    def test_ankaradan_uzak(self):
        self.assertIn("kilometre", self.ret("https://www.google.com/maps/@41.0082,28.9784,12z", "konum_uzak"))  # İstanbul
        self.ret("https://maps.google.com/?q=0,0", "konum_uzak")
        self.assertEqual(self.yer("https://maps.google.com/?q=39.58,32.14"), (39.58, 32.14, True))  # Polatlı
        self.assertLess(K.uzaklik_km(K.MERKEZ, (39.58, 32.14)), 80)

    def test_yeryuzunde_olmayan_sayilar(self):
        self.ret("https://maps.google.com/?q=139.9,32.8", "konum_yok", sahte({"https://maps.google.com/?q=139.9,32.8": b""}))


if __name__ == "__main__":
    unittest.main()
