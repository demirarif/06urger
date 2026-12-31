# -*- coding: utf-8 -*-
"""Veritabanı: bağlantı, tablolar, eksik sütunlar, ilk veri. Canlı sitede aynı SQLite kodu bulut.py üzerinden çalışır.

Yeni sütun: SCHEMA içine ve kur() içindeki sutun_ekle satırına yazılır; canlı veritabanı ilk bağlantıda kendini tamamlar."""
import json
import os
import sqlite3
import threading
import time

import bulut
from . import ayar
from .ayar import MENULER, SEED, UZAK
from .metin import now_iso, slugify

WRITE_LOCK = threading.Lock()


def db(bayat=False):
    if UZAK:
        return bulut.baglan(kur, bayat)
    con = sqlite3.connect(ayar.DB_PATH, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con


SCHEMA = """
CREATE TABLE IF NOT EXISTS criteria(key TEXT PRIMARY KEY, label TEXT, short TEXT, max REAL, descr TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS slots(key TEXT PRIMARY KEY, label TEXT, kind TEXT, required INTEGER, hint TEXT, tips TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS places(id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE, name TEXT NOT NULL,
  semt TEXT DEFAULT '', adres TEXT DEFAULT '', instagram TEXT DEFAULT '', artilar TEXT DEFAULT '', eksiler TEXT DEFAULT '',
  notlar TEXT DEFAULT '', etiket TEXT DEFAULT '', kaynak TEXT DEFAULT 'tadim',
  status TEXT DEFAULT 'taslak', ziyaret_tarihi TEXT DEFAULT '', google TEXT, branches TEXT DEFAULT '[]',
  smash INTEGER DEFAULT 0, fiyat TEXT, logo_ton TEXT DEFAULT '', menu TEXT DEFAULT '', created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS scores(place_id INTEGER, criterion_key TEXT, value REAL, PRIMARY KEY(place_id, criterion_key));
CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER, slot TEXT, kind TEXT, path TEXT,
  mime TEXT, size INTEGER, original_name TEXT, created_at TEXT, puan_id INTEGER, user_id INTEGER, kucuk TEXT DEFAULT '', secili INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, created_at TEXT,
  ad TEXT DEFAULT '', rol TEXT DEFAULT 'ekip', sifre_degis INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER, expires_at INTEGER, kod_id INTEGER, ad TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS misafir_kod(id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT UNIQUE, aktif INTEGER DEFAULT 1,
  created_at TEXT, son_kullanim TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS puan(id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER NOT NULL, user_id INTEGER, kod_id INTEGER,
  ad TEXT DEFAULT '', ad_anahtar TEXT DEFAULT '', notlar TEXT NOT NULL, burger TEXT DEFAULT '', yorum TEXT DEFAULT '',
  dahil INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, artilar TEXT DEFAULT '', eksiler TEXT DEFAULT '',
  taslak INTEGER DEFAULT 0, onay_user INTEGER, onay_at TEXT DEFAULT '', yazi INTEGER DEFAULT 1);
CREATE UNIQUE INDEX IF NOT EXISTS puan_hesap ON puan(place_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS puan_misafir ON puan(place_id, kod_id, ad_anahtar) WHERE kod_id IS NOT NULL;
"""


def sutun_ekle(con, tablo, sutunlar):
    """Eski veritabanında olmayan sütunları ekler; eklenen varsa True."""
    var = set(r["name"] for r in con.execute("PRAGMA table_info(%s)" % tablo))
    yeni = [s for s in sutunlar if s.split()[0] not in var]
    for s in yeni:
        con.execute("ALTER TABLE %s ADD COLUMN %s" % (tablo, s))
    return bool(yeni)


def kur(con):
    """Tabloları ve eksik sütunları tamamlar, veritabanı boşsa başlangıç verisini yazar, süresi dolan oturumları siler."""
    con.executescript(SCHEMA)
    sutun_ekle(con, "places", ["google TEXT", "branches TEXT DEFAULT '[]'", "smash INTEGER DEFAULT 0", "fiyat TEXT", "logo_ton TEXT DEFAULT ''"])
    if sutun_ekle(con, "places", ["menu TEXT DEFAULT ''"]):
        menuleri_yaz(con)
    sutun_ekle(con, "slots", ["tips TEXT"])
    sutun_ekle(con, "sessions", ["kod_id INTEGER", "ad TEXT"])
    # misafirin değerlendirmesi: fotoğrafları media.puan_id ile ona bağlıdır (boşsa fotoğraf ekibindir, yükleyeni user_id); taslak: fotoğraf yüklendi,
    # daha gönderilmedi; yazi: yazısı da yayınlansın. media.kucuk: fotoğrafın küçük boyu (boşsa tek boyu var), secili: sitede görünür
    sutun_ekle(con, "media", ["puan_id INTEGER", "user_id INTEGER", "kucuk TEXT DEFAULT ''", "secili INTEGER DEFAULT 1"])
    sutun_ekle(con, "puan", ["artilar TEXT DEFAULT ''", "eksiler TEXT DEFAULT ''", "taslak INTEGER DEFAULT 0", "onay_user INTEGER", "onay_at TEXT DEFAULT ''",
                             "yazi INTEGER DEFAULT 1"])
    con.execute("DELETE FROM slots WHERE kind='video'")  # sitede video yok (31 Aralık 2026); eski veritabanındaki üç alan gider
    if sutun_ekle(con, "users", ["ad TEXT DEFAULT ''", "rol TEXT DEFAULT 'ekip'", "sifre_degis INTEGER DEFAULT 0"]):
        con.execute("UPDATE users SET rol='sahip' WHERE id=(SELECT MIN(id) FROM users)")  # ilk hesap sitenin sahibi
    con.commit()
    if con.execute("SELECT COUNT(*) FROM places").fetchone()[0] == 0 and os.path.isfile(SEED):
        seed_db(con)
    con.execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
    con.commit()


def init_db():
    if UZAK:
        return db().close()  # kurulumu ilk bağlantı yapar
    os.makedirs(ayar.UPLOADS, exist_ok=True)
    con = db()
    try:
        kur(con)
    finally:
        con.close()


def seed_db(con):
    with open(SEED, encoding="utf-8") as f:
        seed = json.load(f)
    con.execute("DELETE FROM criteria")
    con.execute("DELETE FROM slots")
    for i, c in enumerate(seed.get("criteria", [])):
        con.execute("INSERT INTO criteria VALUES(?,?,?,?,?,?)",
                    (c["key"], c["label"], c.get("short", c["label"]), c["max"], c.get("desc", c.get("descr", "")), i))
    for i, s in enumerate(seed.get("slots", [])):
        con.execute("INSERT INTO slots VALUES(?,?,?,?,?,?,?)",
                    (s["key"], s["label"], "photo", 1 if s.get("required") else 0, s.get("hint", ""),
                     json.dumps(s.get("tips") or [], ensure_ascii=False), i))
    for k, v in (seed.get("settings") or {}).items():
        con.execute("INSERT OR REPLACE INTO settings VALUES(?,?)", (k, json.dumps(v, ensure_ascii=False)))
    for p in seed.get("places", []):
        upd = p.get("updated_at") or now_iso()
        slug = unique_slug(con, p.get("slug") or slugify(p["name"]))
        g = p.get("google")
        cur = con.execute(
            "INSERT INTO places(slug,name,semt,adres,instagram,artilar,eksiler,notlar,etiket,kaynak,status,"
            "ziyaret_tarihi,google,branches,smash,fiyat,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (slug, p["name"], p.get("semt", ""), p.get("adres", ""), p.get("instagram", ""), p.get("artilar", ""),
             p.get("eksiler", ""), p.get("notlar", ""), p.get("etiket", ""),
             p.get("kaynak", "arastirma"), p.get("status", "yayinda"), p.get("ziyaret_tarihi", ""),
             json.dumps(g, ensure_ascii=False) if g is not None else None,
             json.dumps(p.get("branches") or [], ensure_ascii=False), 1 if p.get("smash") else 0,
             json.dumps(p["fiyat"]) if p.get("fiyat") else None, p.get("created_at") or upd, upd))
        for k, v in (p.get("scores") or {}).items():
            con.execute("INSERT INTO scores VALUES(?,?,?)", (cur.lastrowid, k, float(v)))
    menuleri_yaz(con)
    con.commit()


def menuleri_yaz(con):
    """db/menuler.json: yeni veritabanına ve sütunu olmayan eskisine bir kez yazılır; panelde silinen link geri gelmez."""
    con.executemany("UPDATE places SET menu=? WHERE slug=?", [(link, slug) for slug, link in MENULER.items()])


def unique_slug(con, base):
    slug, n = base, 1
    while con.execute("SELECT 1 FROM places WHERE slug=?", (slug,)).fetchone():
        n += 1
        slug = "%s-%d" % (base, n)
    return slug


def veri_klasoru(yol):
    ayar.DATA = os.path.abspath(yol)
    ayar.UPLOADS = os.path.join(ayar.DATA, "uploads")
    ayar.DB_PATH = os.path.join(ayar.DATA, "06urger.db")
    init_db()
