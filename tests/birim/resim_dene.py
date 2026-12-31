# -*- coding: utf-8 -*-
"""Yüklenen fotoğrafın site için hazırlanması (sunucu/resim.py): python tests/birim/resim_dene.py"""
import contextlib
import io
import os
import sys
import unittest

sys.dont_write_bytecode = True
KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [KOK, os.path.join(KOK, "tests")]
from foto import ac, foto  # noqa: E402
from PIL import Image, ImageChops, ImageCms, ImageStat  # noqa: E402

from sunucu import resim  # noqa: E402
from sunucu.metin import ApiError  # noqa: E402


class Fotograf(unittest.TestCase):
    def test_iki_boy_webp(self):
        haller = [ac(v) for v in resim.hazirla(foto(boy=(3000, 2000)))]
        self.assertEqual([(r.format, r.mode, r.size) for r in haller], [("WEBP", "RGB", (2000, 1333)), ("WEBP", "RGB", (1200, 800))])

    def test_kucuk_fotograf_buyutulmez(self):
        for boy, cikan in (((800, 1000), [(800, 1000)]), ((900, 1200), [(900, 1200)]), ((1000, 1300), [(1000, 1300), (923, 1200)])):
            self.assertEqual([ac(v).size for v in resim.hazirla(foto(boy=boy))], cikan)

    def test_uc_tur_da_acilir(self):
        for tur in ("JPEG", "PNG", "WEBP"):
            self.assertEqual(ac(resim.hazirla(foto(tur))[0]).format, "WEBP")

    def test_yan_cekilen_dik_durur_konum_bilgisi_kalmaz(self):
        e = Image.Exif()
        e[0x0112] = 6  # telefon yan tutulmuş
        e.get_ifd(0x8825)[1] = "N"
        e.get_ifd(0x8825)[2] = (39.0, 55.0, 12.0)
        r = ac(resim.hazirla(foto(boy=(100, 60), exif=e))[0])
        self.assertEqual(r.size, (60, 100))
        self.assertEqual(dict(r.getexif()), {})
        self.assertFalse({"exif", "xmp"} & set(r.info))

    def test_telefonun_renkleri_korunur(self):
        renk = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
        self.assertEqual(ac(resim.hazirla(foto(icc_profile=renk))[0]).info.get("icc_profile"), renk)
        self.assertNotIn("icc_profile", ac(resim.hazirla(foto())[0]).info)

    def test_saydam_fotografin_zemini_beyaz(self):
        r = ac(resim.hazirla(foto("PNG", renk=(200, 0, 0, 0)))[0])
        self.assertEqual((r.mode, r.getpixel((5, 5))), ("RGB", (255, 255, 255)))

    def test_cmyk_ve_paletli(self):
        for r in (Image.new("CMYK", (50, 50), (0, 200, 200, 0)), Image.new("P", (50, 50)), Image.new("L", (50, 50), 90)):
            b = io.BytesIO()
            r.save(b, "PNG" if r.mode == "P" else "JPEG")
            self.assertEqual(ac(resim.hazirla(b.getvalue())[0]).mode, "RGB")

    def test_gozle_fark_gorulmez(self):
        """Sitenin gerçek görünümlü burgeriyle: aynı boydaki aslından ortalama sapma 255'te 3'ün altında."""
        asil = Image.open(os.path.join(KOK, "public", "assets", "img", "burger-sef-3.webp")).convert("RGBA")
        zemin = Image.new("RGB", asil.size, (90, 66, 50))
        zemin.paste(asil, mask=asil.getchannel("A"))
        b = io.BytesIO()
        zemin.save(b, "PNG")
        cikan = ac(resim.hazirla(b.getvalue())[-1])
        ref = zemin.copy()
        ref.thumbnail(cikan.size, Image.Resampling.LANCZOS)
        sapma = sum(ImageStat.Stat(ImageChops.difference(ref.resize(cikan.size), cikan)).mean) / 3
        self.assertLess(sapma, 3)

    def test_acilmayan_geri_cevrilir(self):
        tam = foto(boy=(900, 900), renk=(3, 90, 40))
        gif = io.BytesIO()
        Image.new("P", (20, 20)).save(gif, "GIF")
        for ad, veri in (("html", b"<html>"), ("svg", b"<svg/>"), ("heic", b"\0\0\0\x18ftypheic" * 9), ("mp4", b"\0\0\0\x18ftypmp42" * 9), ("gif", gif.getvalue()), ("yarim", tam[: len(tam) // 2])):
            with self.subTest(ad), self.assertRaises(ApiError) as h, contextlib.redirect_stderr(io.StringIO()):
                resim.hazirla(veri)
            self.assertEqual((h.exception.status, h.exception.kod, h.exception.message), (400, "dosya", "Dosya açılamadı. Fotoğraf JPEG, PNG ya da WebP olmalı."))

    def test_icinden_dev_resim_cikan_kucuk_dosya(self):
        b = io.BytesIO()
        Image.new("1", (8000, 8000)).save(b, "PNG")
        self.assertLess(len(b.getvalue()), 100000)
        with self.assertRaises(ApiError) as h:
            resim.hazirla(b.getvalue())
        self.assertIn("40 megapiksel", h.exception.message)


class Logo(unittest.TestCase):
    def test_saydam_kalir_tek_boy(self):
        haller = resim.hazirla(foto("PNG", (2240, 1280), (10, 20, 30, 0)), logo=True)
        r = ac(haller[0])
        self.assertEqual((len(haller), r.format, r.mode, r.size, r.getpixel((3, 3))[3]), (1, "WEBP", "RGBA", (1120, 640), 0))

    def test_hata_yazisi(self):
        with self.assertRaises(ApiError) as h, contextlib.redirect_stderr(io.StringIO()):
            resim.hazirla(b"<svg/>", logo=True)
        self.assertEqual(h.exception.message, "Dosya açılamadı. Logo JPEG, PNG ya da WebP olmalı.")


if __name__ == "__main__":
    unittest.main()
