# -*- coding: utf-8 -*-
"""Sitenin Vercel'deki hafızası. Orada kalıcı disk olmadığı için:

- Veritabanı Neon'da (Postgres) durur. Sunucu her yerde aynı SQLite kodunu çalıştırır; burada SQLite dosyasının
  tamamı bellekte açılır ve her kayıtta Neon'a yeni bir sürüm olarak yazılır. İki kayıt aynı ana denk gelirse
  ikincisi Cakisma alır, istek yeni veriyle baştan çalışır. Eski sürümler bir süre yedek olarak kalır.
- Fotoğraf ve videolar Vercel Blob'da durur. Tarayıcı dosyayı kısa ömürlü imzalı bir adrese doğrudan yükler.

DATABASE_URL ve BLOB_READ_WRITE_TOKEN değişkenlerini Vercel'deki bağlantılar kendisi ekler. DATABASE_URL yoksa
server.py bu dosyayı kullanmaz, veriyi data/ klasöründe tutar.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.request
import zlib
from urllib.parse import urlencode

SAKLA_SURUM, SAKLA_GUN = 100, 60  # son 100 kayıt ve son 60 günün her gününden birer kopya
TABLO = """
CREATE TABLE IF NOT EXISTS depo(surum bigint PRIMARY KEY, veri bytea NOT NULL, imza text NOT NULL, zaman timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS deneme(kim text NOT NULL, zaman timestamptz NOT NULL DEFAULT now());
"""
KILIT = threading.RLock()
SON = {"surum": 0, "veri": None}  # bu sunucunun elindeki en yeni kopya
PG = {"bag": None, "son": 0.0, "hazir": False}


class Cakisma(Exception):
    """Bu istek çalışırken başka bir kayıt yapıldı."""


class Ulasilamadi(Exception):
    """Veritabanına bağlanılamadı."""


# ---------- Neon ----------
def kapat():
    try:
        if PG["bag"] is not None:
            PG["bag"].close()
    except Exception:
        pass
    PG["bag"] = None


def sorgu(komut, degerler=()):
    """Tek bir komut çalıştırır. Bağlantı uyuduysa ya da koptuysa bir kez yeniden bağlanır."""
    import psycopg
    with KILIT:
        if time.time() - PG["son"] > 120:
            kapat()
        for son in (False, True):
            try:
                if PG["bag"] is None:
                    PG["bag"] = psycopg.connect(os.environ["DATABASE_URL"], autocommit=True, connect_timeout=15, prepare_threshold=None)
                    if not PG["hazir"]:
                        PG["bag"].execute(TABLO)
                cur = PG["bag"].execute(komut, degerler)
                PG["son"] = time.time()
                return cur.fetchall() if cur.description else []
            except psycopg.OperationalError as e:
                kapat()
                if son:
                    raise Ulasilamadi(str(e))


def cek():
    """Eldeki kopyayı son sürüme getirir; değişiklik yoksa veri yeniden indirilmez."""
    with KILIT:
        r = sorgu("SELECT surum, CASE WHEN surum <> %s THEN veri END FROM depo ORDER BY surum DESC LIMIT 1", (SON["surum"],))
        if r and r[0][0] != SON["surum"]:
            SON["surum"], SON["veri"] = r[0][0], zlib.decompress(bytes(r[0][1]))
        return SON["surum"], SON["veri"]


def gonder(con):
    import psycopg
    veri, imza, yeni = con.serialize(), secrets.token_hex(8), con.surum + 1
    with KILIT:
        try:
            sorgu("INSERT INTO depo(surum, veri, imza) VALUES(%s, %s, %s)", (yeni, zlib.compress(veri, 6), imza))
        except psycopg.errors.UniqueViolation:
            # bağlantı tam o sırada koptuysa komut iki kez gitmiş olabilir; satır bizimse kayıt başarılıdır
            if sorgu("SELECT imza FROM depo WHERE surum=%s", (yeni,)) != [(imza,)]:
                raise Cakisma()
        con.surum, con.iz = yeni, con.degisim()
        SON["surum"], SON["veri"] = yeni, veri
        if yeni % 25 == 0:
            sorgu("DELETE FROM depo WHERE surum <= %s AND (zaman < now() - make_interval(days => %s) "
                  "OR surum NOT IN (SELECT max(surum) FROM depo GROUP BY zaman::date))", (yeni - SAKLA_SURUM, SAKLA_GUN))


class Baglanti(sqlite3.Connection):
    """commit() sırasında, bir şey değiştiyse, veritabanını Neon'a da yazar."""
    surum, iz = 0, None

    def degisim(self):
        return self.total_changes, self.execute("PRAGMA schema_version").fetchone()[0]

    def commit(self):
        sqlite3.Connection.commit(self)
        if self.degisim() != self.iz:
            gonder(self)


def baglan(kur, bayat=False):
    """İsteğe özel, bellekte duran bir kopya açar. bayat: Neon'a ulaşılamazsa eldeki son kopya da olur."""
    for _ in range(6):
        try:
            surum, veri = cek()
        except Ulasilamadi:
            if not bayat or SON["veri"] is None:
                raise
            surum, veri = SON["surum"], SON["veri"]
        con = sqlite3.connect(":memory:", factory=Baglanti)
        con.row_factory = sqlite3.Row
        if veri is not None:
            con.deserialize(veri)
        con.execute("PRAGMA foreign_keys=ON")
        con.surum, con.iz = surum, con.degisim()
        if PG["hazir"]:
            return con
        try:
            kur(con)  # sunucu ilk açılırken: tablolar, eksik sütunlar, boşsa başlangıç verisi
            PG["hazir"] = True
            return con
        except Cakisma:
            con.close()
    raise Ulasilamadi("kurulum tamamlanamadı")


# ---------- hatalı giriş sayacı (sunucular arasında ortak) ----------
def kim(tur, ip):
    return hashlib.sha256(("%s|%s" % (tur, ip)).encode("utf-8")).hexdigest()[:32]


def hatali_sayisi(tur, ip):
    return sorgu("SELECT count(*) FROM deneme WHERE kim=%s AND zaman > now() - interval '5 minutes'", (kim(tur, ip),))[0][0]


def hatali_ekle(tur, ip):
    sorgu("DELETE FROM deneme WHERE zaman < now() - interval '1 day'")
    sorgu("INSERT INTO deneme(kim) VALUES(%s)", (kim(tur, ip),))


# ---------- Vercel Blob ----------
BLOB = "https://vercel.com/api/blob"


def blob(yol, govde=None):
    anahtar = os.environ.get("BLOB_READ_WRITE_TOKEN") or ""
    if not anahtar:
        raise Ulasilamadi("BLOB_READ_WRITE_TOKEN yok")
    istek = urllib.request.Request(BLOB + yol, method="GET" if govde is None else "POST",
                                   data=None if govde is None else json.dumps(govde).encode("utf-8"),
                                   headers={"Authorization": "Bearer " + anahtar, "x-api-version": "13",
                                            "x-vercel-blob-store-id": anahtar.split("_")[3], "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(istek, timeout=20) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise Ulasilamadi("Blob %s: %s %s" % (yol.split("?")[0], e.code, e.read(300).decode("utf-8", "replace")))
    except OSError as e:
        raise Ulasilamadi("Blob: %s" % e)


def yukleme_adresi(yol, tur, boyut):
    """Yalnızca bu dosyanın, bu tür ve en çok bu boyutla yüklenebileceği, bir saat geçerli adres (@vercel/blob presignUrl ile aynı)."""
    izin = blob("/signed-token", {"pathname": yol, "operations": ["put"], "validUntil": int(time.time() * 1000) + 3600000,
                                  "maximumSizeInBytes": boyut, "allowedContentTypes": [tur]})
    ayar = {"vercel-blob-add-random-suffix": "false", "vercel-blob-allow-overwrite": "false", "vercel-blob-cache-control-max-age": "31536000"}
    metin = "\n".join(sorted(["operation=put", "pathname=" + yol] + ["%s=%s" % x for x in ayar.items()], key=lambda s: s.encode("utf-8")))
    imza = hmac.new(izin["clientSigningToken"].encode("utf-8"), metin.encode("utf-8"), hashlib.sha256).digest()
    return BLOB + "/?" + urlencode(dict(ayar, pathname=yol, **{"vercel-blob-delegation": izin["delegationToken"],
                                                               "vercel-blob-signature": base64.urlsafe_b64encode(imza).decode().rstrip("=")}))


def dosya(yol):
    """Yüklenmiş dosyanın {size, contentType, ...} bilgisi; dosya yoksa None."""
    return blob("/?" + urlencode({"url": yol}))


def dosya_basi(bilgi, n=16):
    """Yüklenmiş dosyanın ilk n baytı. bilgi: dosya() yanıtı; içindeki url herkese açık depo adresidir."""
    adres = str(bilgi.get("url") or "")
    if not re.match(r"^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/", adres):
        raise Ulasilamadi("Blob adresi beklenmedik")
    istek = urllib.request.Request(adres, headers={"Range": "bytes=0-%d" % (n - 1)})
    try:
        with urllib.request.urlopen(istek, timeout=10) as r:
            return r.read(n)
    except OSError as e:
        raise Ulasilamadi("Blob: %s" % e)


def dosya_sil(yollar):
    if yollar:
        blob("/delete", {"urls": list(yollar)})
