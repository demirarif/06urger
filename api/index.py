# -*- coding: utf-8 -*-
"""Vercel girişi: /api altındaki bütün istekler buradan geçer, işi kökteki server.py yapar."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("VEKIL", "1")
import server  # noqa: E402

if not server.UZAK:  # veritabanı bağlı değilse (deneme sürümü) baştan kurulan geçici veri
    server.veri_klasoru("/tmp/06urger")


class handler(server.Handler):
    pass
