# -*- coding: utf-8 -*-
"""Ayarlar: yollar, ortam değişkenleri, sınırlar, db/ içindeki değişmez tablolar.

DATA, UPLOADS ve DB_PATH çalışırken değişir (veritabani.veri_klasoru); her yerde ayar.DATA diye okunur, adıyla içeri alınmaz."""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.realpath(os.path.join(ROOT, "public"))
SEED = os.path.join(ROOT, "db", "seed.json")

# Ekibin tadım kriterleri ve oranları; oran değiştirmek için yalnızca bu dosya düzenlenir (toplam 100).
with open(os.path.join(ROOT, "db", "tadim.json"), encoding="utf-8") as _f:
    TADIM = json.load(_f)
if sum(c["max"] for c in TADIM) != 100:
    raise SystemExit("db/tadim.json: oranların toplamı 100 olmalı.")
# Arif'in onayladığı mekan logoları: public/assets/logo/mekan/<slug>.webp; değer, logonun durduğu yuvarlağın tonu (acik, koyu).
with open(os.path.join(ROOT, "db", "logolar.json"), encoding="utf-8") as _f:
    LOGOLAR = json.load(_f)
# Mekanların menü linkleri. Veritabanına bir kez yazılır (veritabani.menuleri_yaz); sonra panelde değiştirilir.
with open(os.path.join(ROOT, "db", "menuler.json"), encoding="utf-8") as _f:
    MENULER = json.load(_f)
BURGER = tuple(c["key"] for c in TADIM if c.get("burger"))  # tek bir hamburgerin puanını oluşturan kriterler

DATA = os.path.join(ROOT, "data")
UPLOADS = os.path.join(DATA, "uploads")
DB_PATH = os.path.join(DATA, "06urger.db")

MAX_UPLOAD = 4 * 1024 * 1024  # tek fotoğraf; Vercel 4,5 MB'tan büyük isteği almaz, tarayıcı fotoğrafı göndermeden küçültür (ortak/yukle.js)
MISAFIR_DOSYA = 5  # misafirin bir çekim alanına koyabileceği fotoğraf
MAX_JSON = 2 * 1024 * 1024
SESSION_DAYS = 30
MISAFIR_GUN = 2

# Açık sayfaların adresleri; canlı sitede aynı işi vercel.json (cleanUrls ve rewrites) yapar
SAYFA = {"/": "index.html", "/benchmark": "benchmark.html", "/harita": "harita.html", "/nasil-puanliyoruz": "yontem.html"}

# VEKIL=1: sunucu HTTPS veren bir vekilin (barındırma servisi, Caddy, nginx) arkasında
VEKIL = os.environ.get("VEKIL") == "1"
# ALAN=ornek.com: panel ve misafir sayfası yalnızca yonetim.ornek.com adresinde açılır. Boşsa her şey tek adreste.
ALAN = (os.environ.get("ALAN") or "").strip().lower().strip(".")
if ALAN and not re.match(r"^[a-z0-9-]+(\.[a-z0-9-]+)+$", ALAN):
    raise SystemExit("ALAN yalnızca alan adı olmalı, örnek: ornek.com")
# Vercel: disk kalıcı değil, sıkıştırmayı ve sayfaları dağıtımı Vercel yapar
BULUT = bool(os.environ.get("VERCEL"))
UZAK = bool(os.environ.get("DATABASE_URL"))  # veri data/ klasöründe değil Neon ve Vercel Blob'da (bulut.py)
