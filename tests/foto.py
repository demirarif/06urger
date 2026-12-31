# -*- coding: utf-8 -*-
"""Denemelerin fotoğrafları. Sunucu gelen resmi gerçekten açar; adı ya da ilk baytları resme benzeyen bir dosya yetmez."""
import io

from PIL import Image


def foto(tur="JPEG", boy=(60, 75), renk=(180, 90, 40), **secenek):
    b = io.BytesIO()
    Image.new("RGBA" if len(renk) == 4 else "RGB", boy, renk).save(b, tur, **secenek)
    return b.getvalue()


def ac(veri):
    r = Image.open(io.BytesIO(veri))
    r.load()
    return r
