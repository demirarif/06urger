# -*- coding: utf-8 -*-
"""Yüklenen fotoğrafı site için hazırlar: WebP'ye çevirir ve iki boya küçültür. Aslı saklanmaz.
Pillow yalnızca fotoğraf gelince açılır; kurulu olmasa da site çalışır, yalnızca yükleme yapılamaz."""
import io
import sys

from .metin import ApiError

TUR = "image/webp"
# uzun kenar ve kalite; ekranda aslının yanında fark görülmez (ölçümü yedekler/fotograf-2026-12-31/ içinde)
BUYUK = (2000, 85)  # kapak ve Instagram görseli
KUCUK = (1200, 82)  # galeri, küçük resimler, telefon
LOGO = 1120  # panel/logo.js plakayı bu ende çizer
EN_COK_PIKSEL = 40 * 1000 * 1000  # küçük dosyanın içinden çıkan dev resim belleği doldurmasın


def hazirla(veri, logo=False):
    """Fotoğrafın saklanacak halleri: [büyük, küçük]. Zaten küçükse ve logoysa tek hali olur."""
    try:
        from PIL import Image, ImageOps
    except ImportError:
        raise ApiError(503, "Sunucuda Pillow kurulu değil: pip install -r requirements.txt")
    try:
        with Image.open(io.BytesIO(veri), formats=("JPEG", "PNG", "WEBP")) as r:
            if r.width * r.height > EN_COK_PIKSEL:
                raise ApiError(400, "Fotoğraf çok büyük (en fazla %d megapiksel)." % (EN_COK_PIKSEL // 1000000), "dosya")
            renk = r.info.get("icc_profile") or b""  # telefonun geniş renkleri solmasın
            r = ImageOps.exif_transpose(r)  # yan çekilen fotoğraf dik dursun; konum bilgisi dosyada kalmaz
            saydam = r.mode in ("RGBA", "LA", "PA") or "transparency" in r.info
            if r.mode == "CMYK" or renk[16:20] != b"RGB ":
                renk = b""
            r = r.convert("RGBA" if saydam else "RGB")
            if logo:
                r.thumbnail((LOGO, LOGO), Image.Resampling.LANCZOS)
                return [min(webp(r, renk, quality=90), webp(r, renk, lossless=True), key=len)]
            if saydam:
                zemin = Image.new("RGB", r.size, (255, 255, 255))
                zemin.paste(r, mask=r.getchannel("A"))
                r = zemin
            out = []
            for uzun, kalite in (BUYUK, KUCUK) if max(r.size) > KUCUK[0] else (BUYUK,):
                r.thumbnail((uzun, uzun), Image.Resampling.LANCZOS)
                out.append(webp(r, renk, quality=kalite))
            return out
    except ApiError:
        raise
    except Exception as e:  # dosya dışarıdan gelir; bozuk olanda Pillow türlü hatalar verir
        sys.stderr.write("RESİM AÇILMADI %r\n" % e)
        raise ApiError(400, "Dosya açılamadı. %s JPEG, PNG ya da WebP olmalı." % ("Logo" if logo else "Fotoğraf"), "dosya")


def webp(r, renk, **secenek):
    b = io.BytesIO()
    r.save(b, "WEBP", method=4, icc_profile=renk, exif=b"", xmp=b"", **secenek)
    return b.getvalue()
