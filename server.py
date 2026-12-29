# -*- coding: utf-8 -*-
"""06urger sunucusu. Yalnızca Python standart kütüphanesi (3.11+).

Kullanım: python server.py [--port 8606] [--host 127.0.0.1] [--data ./data]
"""
import argparse
import gzip
import hashlib
import hmac
import json
import mimetypes
import os
import random
import re
import secrets
import shutil
import socket
import sqlite3
import sys
import threading
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

import bulut

ROOT = os.path.dirname(os.path.abspath(__file__))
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
BURGER = tuple(c["key"] for c in TADIM if c.get("burger"))  # tek bir hamburgerin puanını oluşturan kriterler
DATA = os.path.join(ROOT, "data")
UPLOADS = os.path.join(DATA, "uploads")
DB_PATH = os.path.join(DATA, "06urger.db")

MAX_UPLOAD = 600 * 1024 * 1024
MAX_JSON = 2 * 1024 * 1024
SESSION_DAYS = 30
MISAFIR_GUN = 2
MIME_EXT = {
    "image/jpeg": ("jpg", "photo"), "image/png": ("png", "photo"), "image/webp": ("webp", "photo"),
    "video/mp4": ("mp4", "video"), "video/quicktime": ("mov", "video"), "video/webm": ("webm", "video"),
}
STATIC_MIME = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
    ".ttf": "font/ttf", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
    ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json",
}
TEXT_FIELDS = ("semt", "adres", "instagram", "artilar", "eksiler", "notlar", "etiket")
SAYFA = {"/": "index.html", "/benchmark": "benchmark.html", "/harita": "harita.html", "/nasil-puanliyoruz": "yontem.html"}
KOD_KELIME = ("cheddar", "tursu", "sogan", "marul", "susam", "hardal", "domates", "patates", "brioche", "ketcap", "mayonez", "jalapeno",
              "roka", "mantar", "karamel", "izgara", "kasar", "gravyer", "barbeku", "kofte", "biber", "tereyagi", "limonata", "milkshake")
FAILS = {}
FAILS_LOCK = threading.Lock()
# VEKIL=1: sunucu HTTPS veren bir vekilin (barındırma servisi, Caddy, nginx) arkasında
VEKIL = os.environ.get("VEKIL") == "1"
# ALAN=ornek.com: panel ve misafir sayfası yalnızca yonetim.ornek.com adresinde açılır. Boşsa her şey tek adreste.
ALAN = (os.environ.get("ALAN") or "").strip().lower().strip(".")
if ALAN and not re.match(r"^[a-z0-9-]+(\.[a-z0-9-]+)+$", ALAN):
    raise SystemExit("ALAN yalnızca alan adı olmalı, örnek: ornek.com")
# Vercel: disk kalıcı değil, sıkıştırmayı ve sayfaları dağıtımı Vercel yapar
BULUT = bool(os.environ.get("VERCEL"))
UZAK = bool(os.environ.get("DATABASE_URL"))  # veri data/ klasöründe değil Neon ve Vercel Blob'da (bulut.py)
SIKISAN = (".html", ".css", ".js", ".json", ".svg", ".txt")
SIKISIK = {}  # {dosya: (etag, gzip'li içerik)}


def sikistir(full, etag):
    v = SIKISIK.get(full)
    if not v or v[0] != etag:
        with open(full, "rb") as f:
            v = SIKISIK[full] = (etag, gzip.compress(f.read(), 6))
    return v[1]


WRITE_LOCK = threading.Lock()


class ApiError(Exception):
    def __init__(self, status, message, kod=None):
        Exception.__init__(self, message)
        self.status = status
        self.message = message
        self.kod = kod


def now_iso():
    return datetime.now(timezone(timedelta(hours=3))).strftime("%Y-%m-%dT%H:%M:%S")  # sunucu nerede olursa olsun Türkiye saati


def db(bayat=False):
    if UZAK:
        return bulut.baglan(kur, bayat)
    con = sqlite3.connect(DB_PATH, timeout=30)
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
  smash INTEGER DEFAULT 0, fiyat TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS scores(place_id INTEGER, criterion_key TEXT, value REAL, PRIMARY KEY(place_id, criterion_key));
CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER, slot TEXT, kind TEXT, path TEXT,
  mime TEXT, size INTEGER, original_name TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, created_at TEXT,
  ad TEXT DEFAULT '', rol TEXT DEFAULT 'ekip', sifre_degis INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER, expires_at INTEGER, kod_id INTEGER, ad TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS misafir_kod(id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT UNIQUE, aktif INTEGER DEFAULT 1,
  created_at TEXT, son_kullanim TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS puan(id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER NOT NULL, user_id INTEGER, kod_id INTEGER,
  ad TEXT DEFAULT '', ad_anahtar TEXT DEFAULT '', notlar TEXT NOT NULL, burger TEXT DEFAULT '', yorum TEXT DEFAULT '',
  dahil INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT);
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
    sutun_ekle(con, "places", ["google TEXT", "branches TEXT DEFAULT '[]'", "smash INTEGER DEFAULT 0", "fiyat TEXT"])
    sutun_ekle(con, "slots", ["tips TEXT"])
    sutun_ekle(con, "sessions", ["kod_id INTEGER", "ad TEXT"])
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
    os.makedirs(UPLOADS, exist_ok=True)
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
                    (s["key"], s["label"], s["kind"], 1 if s.get("required") else 0, s.get("hint", ""),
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
    con.commit()


TR = str.maketrans({"ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g", "ı": "i", "İ": "i", "I": "i", "ö": "o", "Ö": "o",
                    "ş": "s", "Ş": "s", "ü": "u", "Ü": "u", "é": "e", "É": "e", "â": "a", "Â": "a", "î": "i", "Î": "i", "û": "u", "Û": "u"})


def slugify(name):
    s = name.translate(TR).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:60].strip("-") or "mekan"


def unique_slug(con, base):
    slug, n = base, 1
    while con.execute("SELECT 1 FROM places WHERE slug=?", (slug,)).fetchone():
        n += 1
        slug = "%s-%d" % (base, n)
    return slug


def hash_pw(password, salt):
    return hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2 ** 14, r=8, p=1, dklen=32).hex()


def sifre_dogru(r, password):
    return hmac.compare_digest(hash_pw(password, bytes.fromhex(r["salt"])), r["pass_hash"])


def hesap_ac(con, username, password, ad="", rol="ekip", sifre_degis=False):
    """Yeni hesap; sifre_degis açıksa kişi ilk girişte kendi şifresini belirler."""
    username, password, ad = str(username or "").strip(), str(password or ""), satir(ad, 40)
    if not re.match(r"^[A-Za-z0-9_.\-]{2,32}$", username):
        raise ApiError(400, "Kullanıcı adı 2 ile 32 karakter arası olmalı; Türkçe harf ve boşluk olmaz.")
    if len(password) < 8:
        raise ApiError(400, "Şifre en az 8 karakter olmalı.")
    if con.execute("SELECT 1 FROM users WHERE username=? COLLATE NOCASE", (username,)).fetchone():
        raise ApiError(409, "Bu kullanıcı adı zaten var.")
    salt = secrets.token_bytes(16)
    return con.execute("INSERT INTO users(username, pass_hash, salt, created_at, ad, rol, sifre_degis) VALUES(?,?,?,?,?,?,?)",
                       (username, hash_pw(password, salt), salt.hex(), now_iso(), ad or username, rol, 1 if sifre_degis else 0)).lastrowid


def hesap(r):
    return {"id": r["id"], "username": r["username"], "ad": r["ad"] or r["username"], "rol": r["rol"], "sifre_degis": bool(r["sifre_degis"])}


def satir(v, uzun):
    """Kullanıcının yazdığı tek satırlık metin."""
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f\x7f]", " ", str(v if v is not None else ""))).strip()[:uzun].strip()


def anahtar(v):
    """Büyük küçük harfe, boşluğa, işarete ve Türkçe karaktere takılmayan karşılaştırma biçimi."""
    return re.sub(r"[^a-z0-9]", "", str(v or "").translate(TR).lower())


def yeni_kod(con, kelimeler=KOD_KELIME):
    while True:
        kod = "%s%d" % (secrets.choice(kelimeler), 1000 + secrets.randbelow(9000))
        if not con.execute("SELECT 1 FROM misafir_kod WHERE kod=?", (kod,)).fetchone():
            return kod


def kod_metni(con, v, kid=0):
    """Elle yazılan misafir kodu. Girişte büyük küçük harf ve boşluk önemsiz olduğu için benzerine de izin yok."""
    kod = satir(v, 25)
    if len(kod) > 24 or len(anahtar(kod)) < 4:
        raise ApiError(400, "Kod en az 4, en çok 24 karakter olsun.")
    if any(r["id"] != kid and anahtar(r["kod"]) == anahtar(kod) for r in con.execute("SELECT id, kod FROM misafir_kod")):
        raise ApiError(409, "Bu kod zaten var.")
    return kod


def get_criteria(con):
    return [{"key": r["key"], "label": r["label"], "short": r["short"],
             "max": int(r["max"]) if float(r["max"]).is_integer() else r["max"], "desc": r["descr"] or ""}
            for r in con.execute("SELECT * FROM criteria ORDER BY sort")]


def get_slots(con):
    out = []
    for r in con.execute("SELECT * FROM slots ORDER BY sort"):
        try:
            tips = json.loads(r["tips"]) if r["tips"] else []
        except ValueError:
            tips = []
        out.append({"key": r["key"], "label": r["label"], "kind": r["kind"], "required": bool(r["required"]),
                    "hint": r["hint"] or "", "tips": tips})
    return out


LOGO_HAL = ("cizim", "gercek")  # sitedeki logonun camları: çizim ya da gerçek görüntülü; panelde seçilir


def get_settings(con):
    out = {}
    for r in con.execute("SELECT key, value FROM settings"):
        try:
            out[r["key"]] = json.loads(r["value"])
        except ValueError:
            out[r["key"]] = r["value"]
    out["instagram"] = out.get("instagram") or "06urger"  # sitenin hesabı; panelde değiştirilir
    out["logo"] = out["logo"] if out.get("logo") in LOGO_HAL else LOGO_HAL[0]
    return out


def panel_ayar(con):
    st = get_settings(con)
    return {"tagline": st.get("tagline", ""), "instagram": st["instagram"], "logo": st["logo"]}


def jload(text, default):
    if not text:
        return default
    try:
        return json.loads(text)
    except ValueError:
        return default


def tadim_puan(notlar, *anahtar):
    """Tadım notlarından (0-10) oranlara göre puan; anahtar verilmezse 100 üzerinden toplam."""
    return sum(float(notlar.get(c["key"]) or 0) * c["max"] / 10 for c in TADIM if not anahtar or c["key"] in anahtar)


def ortalama(satirlar):
    """Kriter kriter ortalama. Bir kriteri boş bırakan kişi o kriterin hesabına girmez."""
    notlar, out = [jload(r["notlar"], {}) for r in satirlar], {}
    for c in TADIM:
        v = [float(n[c["key"]]) for n in notlar if n.get(c["key"]) is not None]
        if v:
            out[c["key"]] = round(sum(v) / len(v), 4)
    return out or None


def not_satiri(r, user):
    """Panelde görünen not. Misafirin adını ve yorumunu yalnızca site sahibi görür."""
    misafir, notlar = r["user_id"] is None, jload(r["notlar"], {})
    gizli = misafir and user["rol"] != "sahip"
    return {"id": r["id"], "tur": "misafir" if misafir else "ekip",
            "ad": "Misafir" if gizli else r["ad"] if misafir else r["hesap_adi"] or r["username"] or "Ekip",
            "ben": r["user_id"] == user["id"], "notlar": notlar, "puan": round(tadim_puan(notlar), 1), "burger": r["burger"] or "",
            "yorum": "" if gizli else r["yorum"] or "", "dahil": bool(r["dahil"]), "tarih": (r["updated_at"] or "")[:10]}


def burger_listesi(yerler):
    """En iyi hamburger listesi: bizim puanımızın geçtiği mekanlarda adı yazılmış, burger kriterleri dolu hamburgerler."""
    top, out = sum(c["max"] for c in TADIM if c["key"] in BURGER), []
    for p, satirlar in yerler:
        grup = {}
        for r in satirlar:
            if r["burger"]:
                grup.setdefault(anahtar(r["burger"]) or r["burger"], []).append(r)
        for rs in grup.values():
            ort = ortalama(rs) or {}
            if top and all(k in ort for k in BURGER):
                out.append({"ad": rs[0]["burger"], "place": p["name"], "slug": p["slug"],
                            "puan": round(tadim_puan(ort, *BURGER) / top * 100, 1), "kisi": len(rs)})
    return sorted(out, key=lambda b: (-b["puan"], b["ad"].translate(TR).lower(), b["place"]))


def tadim_kat(notlar, sc, criteria):
    """Kategori listeleri için: tadılmış mekanın et, denge ve özgünlük puanı yapay zeka ölçeğine çevrilir."""
    kat = dict(sc)
    en = {c["key"]: float(c["max"]) for c in criteria}
    for k, grup in (("et", ("kofte",)), ("denge", ("ekmek", "denge", "sos", "malzeme")), ("ozgunluk", ("ozgunluk",))):
        top = sum(c["max"] for c in TADIM if c["key"] in grup)
        if k in en and top:
            kat[k] = round(tadim_puan(notlar, *grup) / top * en[k], 3)
    return kat


def build_places(con, user=None):
    """user verilirse panel içindir: taslaklar, kişinin kendi notu ve mekana verilmiş bütün notlar da gelir."""
    criteria = get_criteria(con)
    slots = get_slots(con)
    slot_label = {s["key"]: s["label"] for s in slots}
    required = [s["key"] for s in slots if s["required"]]
    scores = {}
    for r in con.execute("SELECT * FROM scores"):
        scores.setdefault(r["place_id"], {})[r["criterion_key"]] = r["value"]
    media = {}
    for r in con.execute("SELECT * FROM media ORDER BY created_at DESC, id DESC"):
        media.setdefault(r["place_id"], []).append(
            {"id": r["id"], "slot": r["slot"], "slot_label": slot_label.get(r["slot"], r["slot"]),
             "kind": r["kind"], "url": "/uploads/" + r["path"], "mime": r["mime"]})
    puanlar = {}
    for r in con.execute("SELECT n.*, u.username, u.ad AS hesap_adi FROM puan n LEFT JOIN users u ON u.id=n.user_id "
                         "ORDER BY n.user_id IS NULL, n.id"):
        puanlar.setdefault(r["place_id"], []).append(r)
    places, burgerler = [], []
    for r in con.execute("SELECT * FROM places"):
        if not user and r["status"] != "yayinda":
            continue
        sc = {c["key"]: float(scores.get(r["id"], {}).get(c["key"], 0.0)) for c in criteria}
        m = media.get(r["id"], [])
        cover = None
        for it in m:
            if it["slot"] == "kapak":
                cover = {"url": it["url"], "kind": it["kind"]}
                break
        verilen = puanlar.get(r["id"], [])
        katilan = [n for n in verilen if n["dahil"]]
        notlar = ortalama(katilan)
        gecerli = bool(notlar) and r["kaynak"] == "tadim"  # bizim puanımız yapay zekanınkinin yerine geçti mi
        p = {"id": r["id"], "slug": r["slug"], "name": r["name"], "semt": r["semt"] or "", "adres": r["adres"] or "",
             "instagram": r["instagram"] or "", "rank": None, "total": round(tadim_puan(notlar) if gecerli else sum(sc.values()), 1), "scores": sc,
             "kat": tadim_kat(notlar, sc, criteria) if gecerli else sc,
             "tadim": notlar if gecerli else None,
             "artilar": r["artilar"] or "", "eksiler": r["eksiler"] or "", "notlar": r["notlar"] or "",
             "etiket": r["etiket"] or "", "kaynak": r["kaynak"] or "tadim",
             "ziyaret_tarihi": r["ziyaret_tarihi"] or "", "updated_at": (r["updated_at"] or "")[:10],
             "google": jload(r["google"], None), "branches": jload(r["branches"], []),
             "smash": bool(r["smash"]), "fiyat": jload(r["fiyat"], None),
             "logo": LOGOLAR.get(r["slug"]), "cover": cover, "media": m}
        if gecerli and r["status"] == "yayinda":
            burgerler.append((p, katilan))
        if user:
            have = set(it["slot"] for it in m)
            benim = [n for n in verilen if n["user_id"] == user["id"]]
            p["tadim"] = jload(benim[0]["notlar"], None) if benim else None
            p["burger"] = benim[0]["burger"] or "" if benim else ""
            p["ortalama"] = notlar
            p["puanlar"] = [not_satiri(n, user) for n in verilen]
            p["tattik"] = gecerli
            p["status"] = r["status"]
            p["created_at"] = (r["created_at"] or "")[:10]
            p["missing"] = [k for k in required if k not in have]
        p["_pub"] = r["status"] == "yayinda"
        places.append(p)
    pub = sorted([p for p in places if p["_pub"]], key=lambda p: (-p["total"], p["name"].translate(TR).lower(), p["name"]))
    prev_total, prev_rank = None, 0
    for i, p in enumerate(pub):
        if p["total"] != prev_total:
            prev_rank, prev_total = i + 1, p["total"]
        p["rank"] = prev_rank
    drafts = sorted([p for p in places if not p["_pub"]], key=lambda p: (p["name"].translate(TR).lower(), p["name"]))
    out = pub + drafts
    for p in out:
        del p["_pub"]
    return criteria, slots, out, burger_listesi(burgerler)


def site_stats(st, places, tasted):
    """Sayfalardaki mekan ve yorum sayıları. Hepsi listedeki mekanlardan toplanır; mekan eklenip çıkınca her sayfada birlikte değişir."""
    research = st.get("research") if isinstance(st.get("research"), dict) else {}
    yorum = [int((p["google"] or {}).get("reviews") or 0) for p in places]
    stats = {"places": len(places), "tasted": tasted, "places_examined": sum(1 for n in yorum if n), "reviews_total": sum(yorum)}
    if "date" in research:
        stats["date"] = research["date"]
    return stats


def public_benchmark(con):
    criteria, _slots, places, burgerler = build_places(con)
    st = get_settings(con)
    upd = max([p["updated_at"] for p in places] or [""])
    return {"site": {"title": "06urger", "tagline": st.get("tagline", ""), "instagram": st.get("instagram", ""),
                     "logo": st["logo"], "updated_at": upd},
            "stats": site_stats(st, places, sum(1 for p in places if p["tadim"])),
            "criteria": criteria, "tadim": TADIM, "places": places, "burgerler": burgerler}


def admin_overview(con, user):
    criteria, slots, places, burgerler = build_places(con, user)
    st = get_settings(con)
    yayinda = [p for p in places if p["status"] == "yayinda"]
    return {"criteria": criteria, "tadim": TADIM, "slots": slots, "burgerler": burgerler,
            "stats": site_stats(st, yayinda, sum(1 for p in yayinda if p["tattik"])),
            "settings": panel_ayar(con), "places": places}


def admin_place(con, pid, user):
    for p in build_places(con, user)[2]:
        if p["id"] == pid:
            return p
    raise ApiError(404, "Mekan bulunamadı.")


def misafir_kodu(con, k):
    adlar = {}
    for r in con.execute("SELECT ad FROM puan WHERE kod_id=? UNION ALL SELECT ad FROM sessions WHERE kod_id=? AND expires_at>?",
                         (k["id"], k["id"], int(time.time()))):
        adlar.setdefault(anahtar(r["ad"]) or r["ad"], r["ad"])
    return {"id": k["id"], "kod": k["kod"], "aktif": bool(k["aktif"]), "son_kullanim": (k["son_kullanim"] or "")[:10],
            "kullananlar": list(adlar.values()),
            "puan_sayisi": con.execute("SELECT COUNT(*) FROM puan WHERE kod_id=?", (k["id"],)).fetchone()[0]}


def misafir_ozeti(con):
    puanlar = []
    for r in con.execute("SELECT n.*, p.name AS mekan FROM puan n JOIN places p ON p.id=n.place_id WHERE n.kod_id IS NOT NULL "
                         "ORDER BY n.updated_at DESC, n.id DESC"):
        notlar = jload(r["notlar"], {})
        puanlar.append({"id": r["id"], "place_id": r["place_id"], "mekan": r["mekan"], "ad": r["ad"], "kod_id": r["kod_id"], "notlar": notlar,
                        "puan": round(tadim_puan(notlar), 1), "burger": r["burger"] or "", "yorum": r["yorum"] or "",
                        "dahil": bool(r["dahil"]), "tarih": (r["updated_at"] or "")[:10]})
    return {"kodlar": [misafir_kodu(con, k) for k in con.execute("SELECT * FROM misafir_kod ORDER BY id").fetchall()], "puanlar": puanlar}


def misafir_notu(r):
    """Misafirin kendi gördüğü not."""
    if not r:
        return None
    notlar = jload(r["notlar"], {})
    return {"notlar": notlar, "burger": r["burger"] or "", "yorum": r["yorum"] or "", "puan": round(tadim_puan(notlar), 1),
            "tarih": (r["updated_at"] or "")[:10]}


def num(v, msg):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        if isinstance(v, str):
            try:
                return float(v.replace(",", "."))
            except ValueError:
                pass
        raise ApiError(400, msg)
    if v != v or v in (float("inf"), float("-inf")):
        raise ApiError(400, msg)
    return float(v)


def clean_branches(val):
    if not isinstance(val, list):
        raise ApiError(400, "Konumlar bir liste olmalı.")
    out = []
    for b in val:
        if not isinstance(b, dict) or not str(b.get("name") or "").strip():
            raise ApiError(400, "Her konumun bir şube adı olmalı.")
        item = {"name": str(b["name"]).strip()[:200], "adres": str(b.get("adres") or "").strip()[:500]}
        url = str(b.get("maps_url") or "").strip()
        if url and not url.startswith("https://"):
            raise ApiError(400, "Harita linki https:// ile başlamalı.")
        item["maps_url"] = url[:2000]
        for k in ("lat", "lng", "rating"):
            v = b.get(k)
            item[k] = None if v is None or v == "" else num(v, "Konum bilgisinde sayı bekleniyordu.")
        v = b.get("reviews")
        item["reviews"] = None if v is None or v == "" else int(num(v, "Yorum sayısı sayı olmalı."))
        out.append(item)
    return out


def clean_google(val, stored):
    if val is None:
        return None
    if not isinstance(val, dict):
        raise ApiError(400, "Google verisi geçersiz.")
    r, n = val.get("rating"), val.get("reviews")
    if (r is None or r == "") and (n is None or n == ""):
        return None
    rating = min(5.0, max(0.0, num(0 if r in (None, "") else r, "Google puanı sayı olmalı.")))
    reviews = max(0, int(num(0 if n in (None, "") else n, "Google yorum sayısı sayı olmalı.")))
    if isinstance(stored, dict) and stored.get("rating") == rating and stored.get("reviews") == reviews:
        return stored
    return {"rating": rating, "reviews": reviews, "as_of": datetime.now().strftime("%Y-%m")}


def clean_fiyat(val):
    """Fiyat yorumları: {"iyi": n, "kotu": n}; ikisi de boş ya da sıfırsa None."""
    if val is None:
        return None
    if not isinstance(val, dict):
        raise ApiError(400, "Fiyat yorumları geçersiz.")
    out = {}
    for k in ("iyi", "kotu"):
        v = val.get(k)
        out[k] = min(100000, max(0, int(num(0 if v in (None, "") else v, "Fiyat yorumu sayısı sayı olmalı."))))
    return out if out["iyi"] + out["kotu"] else None


def clean_tadim(val):
    """Tadım notları: {kriter: 0-10}; boş bırakılan kriter yazılmaz, hiç not yoksa None."""
    if val is None:
        return None
    if not isinstance(val, dict):
        raise ApiError(400, "Tadım notları geçersiz.")
    bilinen, out = {c["key"] for c in TADIM}, {}
    for k, v in val.items():
        if k not in bilinen:
            raise ApiError(400, "Bilinmeyen tadım kriteri: %s" % k)
        if v is None or v == "":
            continue
        out[k] = round(min(10.0, max(0.0, num(v, "Not 0 ile 10 arasında bir sayı olmalı."))), 1)
    return out or None


def kendi_notum(con, pid, user, body):
    """Panelden gelen tadim ve burger, giriş yapan kişinin kendi notudur; boş tadim yalnızca onun notunu siler."""
    if "tadim" not in body and "burger" not in body:
        return
    eski = con.execute("SELECT * FROM puan WHERE place_id=? AND user_id=?", (pid, user["id"])).fetchone()
    notlar = clean_tadim(body["tadim"]) if "tadim" in body else jload(eski["notlar"], None) if eski else None
    burger = satir(body["burger"], 60) if "burger" in body else eski["burger"] if eski else ""
    now = now_iso()
    if not notlar:
        con.execute("DELETE FROM puan WHERE place_id=? AND user_id=?", (pid, user["id"]))
    elif not eski:
        con.execute("INSERT INTO puan(place_id,user_id,notlar,burger,dahil,created_at,updated_at) VALUES(?,?,?,?,1,?,?)",
                    (pid, user["id"], json.dumps(notlar), burger, now, now))
    elif jload(eski["notlar"], None) != notlar or (eski["burger"] or "") != burger:
        con.execute("UPDATE puan SET notlar=?, burger=?, updated_at=? WHERE id=?", (json.dumps(notlar), burger, now, eski["id"]))


def misafir_notu_yaz(con, pid, g, notlar, burger, yorum):
    """Aynı kod ve adla verilen not tektir. Ortalamaya katılmış not değişirse yeniden onay bekler."""
    eski = con.execute("SELECT * FROM puan WHERE place_id=? AND kod_id=? AND ad_anahtar=?", (pid, g["kod_id"], g["anahtar"])).fetchone()
    now = now_iso()
    if not eski:
        con.execute("INSERT INTO puan(place_id,kod_id,ad,ad_anahtar,notlar,burger,yorum,dahil,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,?,?)",
                    (pid, g["kod_id"], g["ad"], g["anahtar"], json.dumps(notlar), burger, yorum, now, now))
        return
    ayni = jload(eski["notlar"], None) == notlar and (eski["burger"] or "") == burger
    con.execute("UPDATE puan SET ad=?, notlar=?, burger=?, yorum=?, dahil=?, updated_at=? WHERE id=?",
                (g["ad"], json.dumps(notlar), burger, yorum, eski["dahil"] if ayni else 0, now, eski["id"]))
    if eski["dahil"] and not ayni:
        con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, pid))


def apply_place_fields(con, pid, body, creating=False):
    if not isinstance(body, dict):
        raise ApiError(400, "Geçersiz istek gövdesi.")
    sets, vals = [], []
    if "name" in body or creating:
        name = str(body.get("name") or "").strip()
        if not name:
            raise ApiError(400, "Mekan adı gerekli.")
        sets.append("name=?"); vals.append(name[:200])
    for f in TEXT_FIELDS:
        if f in body:
            sets.append(f + "=?"); vals.append(str(body[f] if body[f] is not None else "").strip()[:5000])
    if "kaynak" in body:
        if body["kaynak"] not in ("arastirma", "tadim"):
            raise ApiError(400, "Kaynak 'arastirma' ya da 'tadim' olmalı.")
        sets.append("kaynak=?"); vals.append(body["kaynak"])
    if "status" in body:
        if body["status"] not in ("yayinda", "taslak"):
            raise ApiError(400, "Durum 'yayinda' ya da 'taslak' olmalı.")
        sets.append("status=?"); vals.append(body["status"])
    if "ziyaret_tarihi" in body:
        z = str(body["ziyaret_tarihi"] or "").strip()
        if z:
            try:
                datetime.strptime(z, "%Y-%m-%d")
            except ValueError:
                raise ApiError(400, "Ziyaret tarihi YYYY-AA-GG biçiminde olmalı.")
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", z):
                raise ApiError(400, "Ziyaret tarihi YYYY-AA-GG biçiminde olmalı.")
        sets.append("ziyaret_tarihi=?"); vals.append(z)
    if "google" in body:
        row = con.execute("SELECT google FROM places WHERE id=?", (pid,)).fetchone() if pid else None
        g = clean_google(body["google"], jload(row["google"], None) if row else None)
        sets.append("google=?"); vals.append(json.dumps(g, ensure_ascii=False) if g is not None else None)
    if "smash" in body:
        if not isinstance(body["smash"], bool):
            raise ApiError(400, "Smash bilgisi evet ya da hayır olmalı.")
        sets.append("smash=?"); vals.append(1 if body["smash"] else 0)
    if "fiyat" in body:
        fy = clean_fiyat(body["fiyat"])
        sets.append("fiyat=?"); vals.append(json.dumps(fy) if fy else None)
    if "branches" in body:
        sets.append("branches=?"); vals.append(json.dumps(clean_branches(body["branches"]), ensure_ascii=False))
    score_vals = {}
    if "scores" in body:
        if not isinstance(body["scores"], dict):
            raise ApiError(400, "Puanlar geçersiz.")
        maxes = {r["key"]: r["max"] for r in con.execute("SELECT key, max FROM criteria")}
        for k, v in body["scores"].items():
            if k not in maxes:
                raise ApiError(400, "Bilinmeyen kriter: %s" % k)
            score_vals[k] = min(float(maxes[k]), max(0.0, num(v, "Puan sayı olmalı.")))
    return sets, vals, score_vals


def safe_join(base, rel):
    """rel: çözülmüş (unquote edilmiş) göreli yol. Güvenli değilse None."""
    if not rel or "\x00" in rel or "\\" in rel or ":" in rel or rel.startswith("/"):
        return None
    parts = rel.split("/")
    if any(p in ("", ".", "..") or p.startswith(".") for p in parts):
        return None
    full = os.path.realpath(os.path.join(base, *parts))
    base_real = os.path.realpath(base)
    try:
        if os.path.commonpath([full, base_real]) != base_real or full == base_real:
            return None
    except ValueError:
        return None
    if not os.path.isfile(full):
        return None
    return full


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "06urger"
    sys_version = ""
    govde = None  # okunan istek gövdesi; istek baştan çalışırsa yeniden gerekir

    def log_message(self, fmt, *args):
        pass

    # ---------- yanıt yardımcıları ----------
    def gzip_olur(self):
        return not BULUT and "gzip" in (self.headers.get("Accept-Encoding") or "")

    def send_json(self, status, obj, extra=None, cache="no-store"):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        gz = len(data) > 2048 and self.gzip_olur()
        if gz:
            data = gzip.compress(data, 5)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or []):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_plain(self, status, text):
        data = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def yonlendir(self, adres):
        self.send_response(302)
        self.send_header("Location", adres)
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def yok(self):
        """Bilinmeyen adres: sitenin kendi sayfası (Vercel aynı dosyayı kendisi gösterir)."""
        try:
            with open(os.path.join(PUBLIC, "404.html"), "rb") as f:
                govde = f.read()
        except OSError:
            return self.send_plain(404, "Bulunamadı")
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(govde)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(govde)

    def send_file(self, full, ranged=False, cache="no-cache"):
        ext = os.path.splitext(full)[1].lower()
        ctype = STATIC_MIME.get(ext) or mimetypes.guess_type(full)[0] or "application/octet-stream"
        try:
            st = os.stat(full)
            size, etag = st.st_size, '"%x-%x"' % (st.st_mtime_ns, st.st_size)
            f = open(full, "rb")
        except OSError:
            return self.send_plain(404, "Bulunamadı")
        if etag in (self.headers.get("If-None-Match") or "") and not self.headers.get("Range"):
            f.close()  # tarayıcıdaki kopya güncel
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache)
            self.end_headers()
            return
        if ext in SIKISAN and size > 1024 and not ranged and self.gzip_olur():
            f.close()
            data = sikistir(full, etag)
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", cache)
            self.send_header("ETag", etag)
            self.send_header("Vary", "Accept-Encoding")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)
            return
        with f:
            start, end, status = 0, size - 1, 200
            rng = self.headers.get("Range") if ranged else None
            if rng:
                m = re.match(r"^bytes=(\d*)-(\d*)$", rng.strip())
                if m and (m.group(1) or m.group(2)):
                    if m.group(1):
                        start = int(m.group(1))
                        if m.group(2):
                            end = min(int(m.group(2)), size - 1)
                    else:
                        start = max(0, size - int(m.group(2)))
                    if start > end or start >= size:
                        self.send_response(416)
                        self.send_header("Content-Range", "bytes */%d" % size)
                        self.send_header("Content-Length", "0")
                        self.end_headers()
                        return
                    status = 206
            length = end - start + 1 if size else 0
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(length))
            self.send_header("Cache-Control", cache)
            self.send_header("ETag", etag)
            if ext in SIKISAN:
                self.send_header("Vary", "Accept-Encoding")
            self.send_header("X-Content-Type-Options", "nosniff")
            if ranged:
                self.send_header("Accept-Ranges", "bytes")
            if status == 206:
                self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
            self.end_headers()
            if self.command == "HEAD":
                return
            f.seek(start)
            left = length
            try:
                while left > 0:
                    chunk = f.read(min(256 * 1024, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (ConnectionError, OSError):
                self.close_connection = True

    # ---------- istek yardımcıları ----------
    def read_json(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = 0
        if n > MAX_JSON:
            self.close_connection = True
            raise ApiError(413, "İstek çok büyük.")
        if self.govde is None:
            self.govde = self.rfile.read(n) if n > 0 else b""
        raw = self.govde
        if not raw.strip():
            return {}
        try:
            obj = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, "Geçersiz JSON.")
        if not isinstance(obj, dict):
            raise ApiError(400, "Geçersiz istek gövdesi.")
        return obj

    def istemci(self):
        """Hatalı giriş sayacı için ziyaretçinin adresi."""
        if VEKIL:
            ip = self.headers.get("X-Real-IP") or (self.headers.get("X-Forwarded-For") or "").split(",")[-1]
            if ip.strip():
                return ip.strip()[:64]
        return self.client_address[0]

    def bu_bilgisayar(self):
        return not VEKIL and not self.headers.get("X-Forwarded-For") and self.client_address[0] in ("127.0.0.1", "::1")

    def https_mi(self):
        return VEKIL or (self.headers.get("X-Forwarded-Proto") or "").lower() == "https"

    def adres(self):
        """İsteğin geldiği adres (kapısıyla); tanınmayan biçimde boş."""
        h = (self.headers.get("Host") or "").strip().lower()
        return h if re.match(r"^[a-z0-9.-]+(:\d+)?$", h) else ""

    def panel_adresi(self):
        """İstek yonetim. alt alan adına mı geldi?"""
        h = self.adres().split(":")[0]
        return h == "yonetim." + ALAN if ALAN else h.startswith("yonetim.")

    def site(self):
        """Açık sitenin adresi; panel siteyle aynı adresteyse boş."""
        if not self.panel_adresi():
            return ""
        return "https://" + ALAN if ALAN else "%s://%s" % ("https" if self.https_mi() else "http", self.adres()[len("yonetim."):])

    # Panel (sid) ve misafir (mid) oturumları ayrı çerezde durur; aynı tarayıcıda birbirini kapatmaz.
    def cerez(self, ad, deger, sure):
        return ("Set-Cookie", "%s=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d%s" % (ad, deger, sure, "; Secure" if self.https_mi() else ""))

    def cookie(self, ad):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == ad and v:
                return v
        return None

    def current_user(self, con):
        r = con.execute("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id "
                        "WHERE s.token=? AND s.expires_at>?", (self.cookie("sid") or "", int(time.time()))).fetchone()
        return hesap(r) if r else None

    def current_guest(self, con):
        r = con.execute("SELECT s.kod_id, s.ad FROM sessions s JOIN misafir_kod k ON k.id=s.kod_id "
                        "WHERE s.token=? AND s.expires_at>? AND k.aktif=1", (self.cookie("mid") or "", int(time.time()))).fetchone()
        return {"kod_id": r["kod_id"], "ad": r["ad"], "anahtar": anahtar(r["ad"]) or r["ad"]} if r else None

    def new_session(self, con, uid=None, kod_id=None, ad=None):
        token, age = secrets.token_urlsafe(32), (SESSION_DAYS if uid else MISAFIR_GUN) * 86400
        con.execute("INSERT INTO sessions(token, user_id, expires_at, kod_id, ad) VALUES(?,?,?,?,?)",
                    (token, uid, int(time.time()) + age, kod_id, ad))
        return self.cerez("sid" if uid else "mid", token, age)

    def deneme_siniri(self, tur):
        """Aynı adresten 5 dakikada en çok 5 hatalı giriş."""
        if UZAK:
            if bulut.hatali_sayisi(tur, self.istemci()) >= 5:
                raise ApiError(429, "Çok fazla hatalı deneme. 5 dakika sonra tekrar dene.")
            return
        k, now = (tur, self.istemci()), time.time()
        with FAILS_LOCK:
            FAILS[k] = [t for t in FAILS.get(k, []) if now - t < 300]
            if len(FAILS[k]) >= 5:
                raise ApiError(429, "Çok fazla hatalı deneme. 5 dakika sonra tekrar dene.")

    def hatali_deneme(self, tur):
        if UZAK:
            return bulut.hatali_ekle(tur, self.istemci())
        with FAILS_LOCK:
            FAILS.setdefault((tur, self.istemci()), []).append(time.time())

    # ---------- yönlendirme ----------
    def do_GET(self):
        self.route()

    def do_HEAD(self):
        self.route()

    def do_POST(self):
        self.route()

    def do_PUT(self):
        self.route()

    def do_DELETE(self):
        self.route()

    def route(self):
        self.govde = None
        try:
            adres = urlsplit(self.path)
            raw_path, sorgu = adres.path, "?" + adres.query if adres.query else ""
            path = unquote(raw_path)
            if path.startswith("/api/") or path == "/api":
                return self.api(path)
            # API dışındaki istek gövdeleri okunmaz
            if self.command not in ("GET", "HEAD"):
                self.close_connection = True
                return self.send_plain(405, "Yönteme izin yok")
            if "\x00" in path or "\\" in path or ".." in path.split("/") or "%" in path and ".." in unquote(path):
                return self.send_plain(404, "Bulunamadı")
            yer = path.rstrip("/") or "/"
            if yer in ("/admin.html", "/misafir.html"):
                yer = yer[:-5]
            sayfa = "benchmark.html" if path.startswith("/m/") else SAYFA.get(yer)
            if self.panel_adresi():
                if yer == "/admin":
                    return self.yonlendir("/")
                if yer in ("/", "/misafir"):
                    return self.send_file(os.path.join(PUBLIC, "admin.html" if yer == "/" else "misafir.html"))
                if sayfa:  # sitenin kendi sayfaları yönetim adresinde açılmaz
                    return self.yonlendir(self.site() + raw_path + sorgu)
            else:
                if ALAN and self.adres().split(":")[0] == "www." + ALAN:
                    return self.yonlendir("https://" + ALAN + raw_path + sorgu)
                if yer in ("/admin", "/misafir"):
                    if ALAN:
                        return self.yonlendir("https://yonetim.%s%s" % (ALAN, "/" if yer == "/admin" else yer))
                    return self.send_file(os.path.join(PUBLIC, yer[1:] + ".html"))
                if sayfa:
                    return self.send_file(os.path.join(PUBLIC, sayfa))
            if path.startswith("/uploads/"):
                full = safe_join(UPLOADS, path[len("/uploads/"):])
                if not full:
                    return self.send_plain(404, "Bulunamadı")
                return self.send_file(full, ranged=True, cache="private, max-age=3600")
            full = safe_join(PUBLIC, path.lstrip("/")) if path.startswith("/") and not path.startswith("//") else None
            if not full or not os.path.isfile(full):
                return self.send_plain(404, "Bulunamadı") if path.startswith("/assets/") else self.yok()
            return self.send_file(full)
        except (ConnectionError, BrokenPipeError):
            self.close_connection = True
        except Exception as e:  # beklenmeyen hata
            sys.stderr.write("HATA %s %s: %r\n" % (self.command, self.path, e))
            try:
                self.close_connection = True
                self.send_json(500, {"error": "Sunucu hatası."})
            except Exception:
                pass

    def api(self, path):
        son = time.monotonic() + 25
        while time.monotonic() < son:
            try:
                return self.api_dene(path)
            except bulut.Cakisma:  # aynı anda başka bir kayıt yapıldı; istek yeni veriyle baştan çalışır
                time.sleep(random.uniform(0.01, 0.25))
            except bulut.Ulasilamadi as e:
                sys.stderr.write("VERİTABANI %s %s: %s\n" % (self.command, path, e))
                break
        self.close_connection = True
        self.send_json(503, {"error": "Veritabanına ulaşılamadı. Birazdan yeniden dene."})

    def api_dene(self, path):
        con = db(bayat=path.startswith("/api/public/"))
        try:
            try:
                self.api_inner(con, path)
            except ApiError as e:
                con.rollback()
                extra = None
                if self.command in ("POST", "PUT") and e.status in (401, 403, 413, 400, 404, 411):
                    # gövde okunmamış olabilir; bağlantıyı kapat
                    self.close_connection = True
                    extra = [("Connection", "close")]
                self.send_json(e.status, {"error": e.message, "kod": e.kod} if e.kod else {"error": e.message}, extra)
            except sqlite3.IntegrityError:
                con.rollback()
                self.send_json(409, {"error": "Bu kayıt zaten var."})
        finally:
            con.close()

    def api_inner(self, con, path):
        m = self.command
        parts = [p for p in path.split("/") if p][1:]  # 'api' sonrası
        if m in ("GET", "HEAD") and parts == ["public", "benchmark"]:
            if BULUT:
                # Herkese aynı yanıt. Vercel son kopyayı saklar ve hemen verir, yenisini arkada ister: kimse sunucunun uyanmasını beklemez.
                # Panel her kayıttan sonra bu adresi bir kez ister (admin.js, siteyiTazele); kopya o anda yenilenir.
                ek = [("Vercel-CDN-Cache-Control", "max-age=1, stale-while-revalidate=2592000, stale-if-error=2592000")]
                if ALAN:
                    ek.append(("Access-Control-Allow-Origin", "https://yonetim." + ALAN))
                return self.send_json(200, public_benchmark(con), ek, "public, max-age=0, must-revalidate")
            return self.send_json(200, public_benchmark(con))
        # ALAN varken panel ve misafir uçları sitenin kendi adresinde kapalıdır
        if not parts or parts[0] not in ("admin", "misafir") or ALAN and not self.panel_adresi() and not (BULUT and self.adres().endswith(".vercel.app")):
            raise ApiError(404, "Böyle bir adres yok.")
        if m in ("POST", "PUT", "DELETE") and self.headers.get("X-Requested-With") != "06urger":
            raise ApiError(403, "Bu istek kabul edilmedi (X-Requested-With eksik).")
        sub = parts[1:]
        if parts[0] == "misafir":
            return self.misafir_api(con, m, sub)

        if m == "GET" and sub == ["state"]:
            n = con.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            return self.send_json(200, {"setup_needed": n == 0, "site": self.site(), "logo": get_settings(con)["logo"], "user": self.current_user(con)})

        if m == "POST" and sub == ["setup"]:
            body = self.read_json()
            with WRITE_LOCK:
                if con.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
                    raise ApiError(409, "Kurulum zaten yapılmış. Giriş yap.")
                if not self.bu_bilgisayar():  # yoksa siteyi ilk bulan yönetici olurdu
                    raise ApiError(403, "İlk hesap yalnızca sitenin çalıştığı bilgisayarda açılabilir.")
                uid = hesap_ac(con, body.get("username"), body.get("password"), body.get("ad"), "sahip")
                cookie = self.new_session(con, uid)
                con.commit()
            return self.send_json(200, {"user": hesap(con.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone())}, [cookie])

        if m == "POST" and sub == ["login"]:
            self.deneme_siniri("hesap")
            body = self.read_json()
            username = str(body.get("username") or "").strip()
            password = str(body.get("password") or "")
            r = con.execute("SELECT * FROM users WHERE username=? COLLATE NOCASE", (username,)).fetchone()
            if not r:
                hash_pw(password, b"0" * 16)  # hesap yokken de aynı süre geçsin
            if not r or not sifre_dogru(r, password):
                self.hatali_deneme("hesap")
                raise ApiError(401, "Kullanıcı adı ya da şifre hatalı.")
            cookie = self.new_session(con, r["id"])
            con.commit()
            return self.send_json(200, {"user": hesap(r)}, [cookie])

        user = self.current_user(con)
        if not user:
            raise ApiError(401, "Oturum açman gerekiyor.")

        if m == "POST" and sub == ["logout"]:
            self.read_json()
            con.execute("DELETE FROM sessions WHERE token=?", (self.cookie("sid"),))
            con.commit()
            return self.send_json(200, {"ok": True}, [self.cerez("sid", "", 0)])

        if m == "POST" and sub == ["password"]:
            body = self.read_json()
            r = con.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone()
            if not user["sifre_degis"] and not sifre_dogru(r, str(body.get("current") or "")):
                raise ApiError(400, "Şimdiki şifren hatalı.")
            new = str(body.get("new") or "")
            if len(new) < 8:
                raise ApiError(400, "Yeni şifre en az 8 karakter olmalı.")
            if sifre_dogru(r, new):
                raise ApiError(400, "Yeni şifre eskisinden farklı olmalı.")
            salt = secrets.token_bytes(16)
            with WRITE_LOCK:
                con.execute("UPDATE users SET pass_hash=?, salt=?, sifre_degis=0 WHERE id=?", (hash_pw(new, salt), salt.hex(), user["id"]))
                con.execute("DELETE FROM sessions WHERE user_id=? AND token<>?", (user["id"], self.cookie("sid")))
                con.commit()
            return self.send_json(200, {"user": self.current_user(con)})

        if user["sifre_degis"]:
            raise ApiError(403, "Önce yeni şifreni belirle.", "sifre_degis")
        if sub[:1] in (["misafir"], ["puan"], ["users"]) and user["rol"] != "sahip":
            raise ApiError(403, "Bu bölüm yalnızca site sahibine açık.")

        if m == "GET" and sub == ["overview"]:
            return self.send_json(200, admin_overview(con, user))

        if m == "POST" and sub == ["places"]:
            body = self.read_json()
            with WRITE_LOCK:
                sets, vals, score_vals = apply_place_fields(con, None, body, creating=True)
                name = vals[0]
                slug = unique_slug(con, slugify(name))
                now = now_iso()
                cur = con.execute("INSERT INTO places(slug,name,status,kaynak,branches,created_at,updated_at) "
                                  "VALUES(?,?,?,?,?,?,?)", (slug, name, "taslak", "tadim", "[]", now, now))
                pid = cur.lastrowid
                if sets:
                    con.execute("UPDATE places SET %s WHERE id=?" % ",".join(sets), vals + [pid])
                for r in con.execute("SELECT key FROM criteria").fetchall():
                    con.execute("INSERT INTO scores VALUES(?,?,?)", (pid, r["key"], score_vals.get(r["key"], 0.0)))
                kendi_notum(con, pid, user, body)
                con.commit()
            return self.send_json(201, {"place": admin_place(con, pid, user)})

        if len(sub) == 2 and sub[0] == "places" and sub[1].isdigit():
            pid = int(sub[1])
            row = con.execute("SELECT * FROM places WHERE id=?", (pid,)).fetchone()
            if m == "PUT":
                body = self.read_json()
                if not row:
                    raise ApiError(404, "Mekan bulunamadı.")
                with WRITE_LOCK:
                    sets, vals, score_vals = apply_place_fields(con, pid, body)
                    sets.append("updated_at=?"); vals.append(now_iso())
                    con.execute("UPDATE places SET %s WHERE id=?" % ",".join(sets), vals + [pid])
                    for k, v in score_vals.items():
                        con.execute("INSERT OR REPLACE INTO scores VALUES(?,?,?)", (pid, k, v))
                    kendi_notum(con, pid, user, body)
                    con.commit()
                return self.send_json(200, {"place": admin_place(con, pid, user)})
            if m == "DELETE":
                if not row:
                    raise ApiError(404, "Mekan bulunamadı.")
                with WRITE_LOCK:
                    paths = [r["path"] for r in con.execute("SELECT path FROM media WHERE place_id=?", (pid,))]
                    con.execute("DELETE FROM media WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM scores WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM puan WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM places WHERE id=?", (pid,))
                    con.commit()
                self.dosyalari_sil(paths)
                d = os.path.join(UPLOADS, row["slug"])
                if not UZAK and re.match(r"^[a-z0-9-]+$", row["slug"]) and os.path.isdir(d):
                    shutil.rmtree(d, ignore_errors=True)
                return self.send_json(200, {"ok": True})

        if m == "PUT" and len(sub) == 4 and sub[0] == "places" and sub[1].isdigit() and sub[2] == "media":
            return self.upload(con, int(sub[1]), sub[3])

        # Dosya sunucudan geçmeden doğrudan depoya yüklenecekse: önce adres, yükleme bitince tamam
        if m == "POST" and len(sub) == 5 and sub[0] == "places" and sub[1].isdigit() and sub[2] == "media" and sub[4] in ("adres", "tamam"):
            body, pid = self.read_json(), int(sub[1])
            if not UZAK:
                return self.send_json(200, {"yukle": None})
            if sub[4] == "adres":
                boyut = int(num(body.get("boyut"), "Dosya boyutu gerekli."))
                tur = str(body.get("tur") or "").split(";")[0].strip().lower()
                yer, slot = self.medya_yeri(con, pid, sub[3], tur, boyut)
                yol = "%s-%d-%s.%s" % (yer, int(time.time() * 1000), secrets.token_hex(3), MIME_EXT[tur][0])
                return self.send_json(200, {"yukle": bulut.yukleme_adresi(yol, tur, boyut), "yol": yol})
            yol = str(body.get("yol") or "")
            bilgi = bulut.dosya(yol) if re.match(r"^[a-z0-9-]+/[a-z0-9_-]+-\d+-[0-9a-f]{6}\.[a-z0-9]+$", yol) else None
            if not bilgi:
                raise ApiError(400, "Yüklenen dosya bulunamadı.")
            tur = str(bilgi.get("contentType") or "").split(";")[0].strip().lower()
            yer, slot = self.medya_yeri(con, pid, sub[3], tur, int(bilgi.get("size") or 0))
            if not yol.startswith(yer + "-") or con.execute("SELECT 1 FROM media WHERE path=?", (yol,)).fetchone():
                raise ApiError(400, "Bu dosya bu alana ait değil.")
            return self.medya_yaz(con, pid, slot, yol, tur, int(bilgi["size"]), satir(body.get("ad"), 200))

        if m == "DELETE" and len(sub) == 2 and sub[0] == "media" and sub[1].isdigit():
            r = con.execute("SELECT * FROM media WHERE id=?", (int(sub[1]),)).fetchone()
            if not r:
                raise ApiError(404, "Dosya bulunamadı.")
            with WRITE_LOCK:
                con.execute("DELETE FROM media WHERE id=?", (r["id"],))
                con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), r["place_id"]))
                con.commit()
            self.dosyalari_sil([r["path"]])
            return self.send_json(200, {"ok": True})

        if m == "PUT" and sub == ["settings"]:
            body = self.read_json()
            if "logo" in body and body["logo"] not in LOGO_HAL:
                raise ApiError(400, "Böyle bir logo yok.")
            with WRITE_LOCK:
                for k in ("tagline", "instagram", "logo"):
                    if k in body:
                        v = str(body[k] or "").strip()[:300]
                        if k == "instagram":
                            v = v.lstrip("@")
                        con.execute("INSERT OR REPLACE INTO settings VALUES(?,?)", (k, json.dumps(v, ensure_ascii=False)))
                con.commit()
            return self.send_json(200, {"settings": panel_ayar(con)})

        if m == "GET" and sub == ["misafir"]:
            return self.send_json(200, misafir_ozeti(con))

        if m == "PUT" and len(sub) == 3 and sub[:2] == ["misafir", "kod"] and sub[2].isdigit():
            body, kid = self.read_json(), int(sub[2])
            yenile, elle = body.get("yenile") is True, "kod" in body
            if not yenile and not elle and not isinstance(body.get("aktif"), bool):
                raise ApiError(400, "Kod için kod, aktif ya da yenile bekleniyordu.")
            with WRITE_LOCK:
                eski = con.execute("SELECT * FROM misafir_kod WHERE id=?", (kid,)).fetchone()
                if not eski:
                    raise ApiError(404, "Kod bulunamadı.")
                if yenile:
                    con.execute("UPDATE misafir_kod SET kod=?, aktif=1 WHERE id=?", (yeni_kod(con), kid))
                elif elle:
                    kod = kod_metni(con, body["kod"], kid)
                    con.execute("UPDATE misafir_kod SET kod=? WHERE id=?", (kod, kid))
                else:
                    con.execute("UPDATE misafir_kod SET aktif=? WHERE id=?", (1 if body["aktif"] else 0, kid))
                if yenile or (elle and anahtar(kod) != anahtar(eski["kod"])) or (not elle and not body.get("aktif")):
                    con.execute("DELETE FROM sessions WHERE kod_id=?", (kid,))
                con.commit()
            return self.send_json(200, {"kod": misafir_kodu(con, con.execute("SELECT * FROM misafir_kod WHERE id=?", (kid,)).fetchone())})

        if m == "POST" and sub == ["misafir", "kod"]:
            body = self.read_json()
            with WRITE_LOCK:
                if con.execute("SELECT COUNT(*) FROM misafir_kod").fetchone()[0] >= 50:
                    raise ApiError(409, "En fazla 50 kod olabilir. Kullanmadığın bir kodu sil.")
                kod = kod_metni(con, body["kod"]) if satir(body.get("kod"), 25) else yeni_kod(con)
                kid = con.execute("INSERT INTO misafir_kod(kod, aktif, created_at) VALUES(?,1,?)", (kod, now_iso())).lastrowid
                con.commit()
            return self.send_json(201, {"kod": misafir_kodu(con, con.execute("SELECT * FROM misafir_kod WHERE id=?", (kid,)).fetchone())})

        if m == "DELETE" and len(sub) == 3 and sub[:2] == ["misafir", "kod"] and sub[2].isdigit():
            self.read_json()
            kid = int(sub[2])
            with WRITE_LOCK:
                if not con.execute("SELECT 1 FROM misafir_kod WHERE id=?", (kid,)).fetchone():
                    raise ApiError(404, "Kod bulunamadı.")
                if con.execute("SELECT 1 FROM puan WHERE kod_id=?", (kid,)).fetchone():
                    raise ApiError(409, "Bu kodla verilmiş not var, silinemez. Kodu kapatabilirsin.")
                con.execute("DELETE FROM sessions WHERE kod_id=?", (kid,))
                con.execute("DELETE FROM misafir_kod WHERE id=?", (kid,))
                con.commit()
            return self.send_json(200, {"ok": True})

        if m in ("PUT", "DELETE") and len(sub) == 2 and sub[0] == "puan" and sub[1].isdigit():
            body = self.read_json()
            r = con.execute("SELECT * FROM puan WHERE id=? AND kod_id IS NOT NULL", (int(sub[1]),)).fetchone()
            if not r:
                raise ApiError(404, "Misafir notu bulunamadı.")
            if m == "PUT" and not isinstance(body.get("dahil"), bool):
                raise ApiError(400, "Not ortalamaya katılsın mı, evet ya da hayır olmalı.")
            with WRITE_LOCK:
                if m == "PUT":
                    con.execute("UPDATE puan SET dahil=? WHERE id=?", (1 if body["dahil"] else 0, r["id"]))
                else:
                    con.execute("DELETE FROM puan WHERE id=?", (r["id"],))
                if m == "PUT" or r["dahil"]:
                    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), r["place_id"]))
                con.commit()
            return self.send_json(200, {"place": admin_place(con, r["place_id"], user)} if m == "PUT" else {"ok": True})

        if sub == ["users"]:
            if m == "GET":
                return self.send_json(200, {"users": [hesap(r) for r in con.execute("SELECT * FROM users ORDER BY id")]})
            if m == "POST":
                body = self.read_json()
                with WRITE_LOCK:
                    uid = hesap_ac(con, body.get("username"), body.get("password"), body.get("ad"), "ekip", True)
                    con.commit()
                return self.send_json(201, {"user": hesap(con.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone())})

        raise ApiError(404, "Böyle bir adres yok.")

    def misafir_api(self, con, m, sub):
        g = self.current_guest(con)
        if m == "GET" and sub == ["durum"]:
            return self.send_json(200, {"misafir": {"ad": g["ad"]} if g else None, "site": self.site(), "logo": get_settings(con)["logo"]})

        if m == "POST" and sub == ["giris"]:
            self.deneme_siniri("misafir")
            body = self.read_json()
            ad, kod = satir(body.get("ad"), 41), anahtar(body.get("kod"))
            if not 2 <= len(ad) <= 40:
                raise ApiError(400, "Adını yaz; 2 ile 40 harf arası olsun.")
            k = [r for r in con.execute("SELECT * FROM misafir_kod WHERE aktif=1").fetchall() if hmac.compare_digest(anahtar(r["kod"]), kod)]
            if not kod or not k:
                self.hatali_deneme("misafir")
                raise ApiError(401, "Bu kod geçerli değil.")
            cookie = self.new_session(con, kod_id=k[0]["id"], ad=ad)
            con.execute("UPDATE misafir_kod SET son_kullanim=? WHERE id=?", (now_iso(), k[0]["id"]))
            con.commit()
            return self.send_json(200, {"misafir": {"ad": ad}}, [cookie])

        if m == "POST" and sub == ["cikis"]:
            self.read_json()
            con.execute("DELETE FROM sessions WHERE token=?", (self.cookie("mid"),))
            con.commit()
            return self.send_json(200, {"ok": True}, [self.cerez("mid", "", 0)])

        if not g:
            raise ApiError(401, "Kodunla yeniden gir.")

        if m == "GET" and sub == ["mekanlar"]:
            benim = {r["place_id"]: r for r in con.execute("SELECT * FROM puan WHERE kod_id=? AND ad_anahtar=?", (g["kod_id"], g["anahtar"]))}
            yerler = sorted(con.execute("SELECT id, name, slug FROM places WHERE status='yayinda'"), key=lambda r: r["name"].translate(TR).lower())
            return self.send_json(200, {"tadim": TADIM, "places": [{"id": r["id"], "name": r["name"], "slug": r["slug"],
                                                                    "benim": misafir_notu(benim.get(r["id"]))} for r in yerler]})

        if m == "PUT" and len(sub) == 2 and sub[0] == "puan" and sub[1].isdigit():
            body, pid = self.read_json(), int(sub[1])
            if not con.execute("SELECT 1 FROM places WHERE id=? AND status='yayinda'", (pid,)).fetchone():
                raise ApiError(404, "Mekan bulunamadı.")
            notlar = clean_tadim(body.get("notlar"))
            if not notlar:
                raise ApiError(400, "En az bir kritere not ver.")
            with WRITE_LOCK:
                misafir_notu_yaz(con, pid, g, notlar, satir(body.get("burger"), 60), str(body.get("yorum") or "").strip()[:1000])
                con.commit()
            r = con.execute("SELECT * FROM puan WHERE place_id=? AND kod_id=? AND ad_anahtar=?", (pid, g["kod_id"], g["anahtar"])).fetchone()
            return self.send_json(200, {"benim": misafir_notu(r)})

        raise ApiError(404, "Böyle bir adres yok.")

    def dosyalari_sil(self, yollar):
        if not UZAK:
            for yol in yollar:
                self.remove_upload(yol)
            return
        try:
            bulut.dosya_sil(yollar)
        except bulut.Ulasilamadi as e:  # kayıt silindi; dosya depoda kalırsa yalnızca yer tutar
            sys.stderr.write("DOSYA SİLİNEMEDİ %s: %s\n" % (yollar, e))

    def remove_upload(self, rel):
        full = os.path.realpath(os.path.join(UPLOADS, *rel.split("/")))
        base = os.path.realpath(UPLOADS)
        try:
            if os.path.commonpath([full, base]) == base and os.path.isfile(full):
                os.remove(full)
                d = os.path.dirname(full)
                if d != base and not os.listdir(d):
                    os.rmdir(d)
        except (OSError, ValueError):
            pass

    def medya_yeri(self, con, pid, slot_key, mime, size):
        """Yüklenecek dosyayı denetler; (mekan/alan biçiminde yer, alan) döner."""
        place = con.execute("SELECT * FROM places WHERE id=?", (pid,)).fetchone()
        if not place:
            raise ApiError(404, "Mekan bulunamadı.")
        slot = con.execute("SELECT * FROM slots WHERE key=?", (slot_key,)).fetchone()
        if not slot:
            raise ApiError(404, "Böyle bir medya alanı yok.")
        if size > MAX_UPLOAD:
            raise ApiError(413, "Dosya çok büyük (en fazla 600 MB).")
        if size <= 0:
            raise ApiError(400, "Boş dosya yüklenemez.")
        if mime not in MIME_EXT:
            raise ApiError(400, "Bu dosya türü desteklenmiyor (JPEG, PNG, WebP, MP4, MOV, WebM).")
        if MIME_EXT[mime][1] != slot["kind"]:
            raise ApiError(400, "Bu alana %s yüklenmeli." % ("fotoğraf" if slot["kind"] == "photo" else "video"))
        if not re.match(r"^[a-z0-9-]+$", place["slug"]):
            raise ApiError(400, "Mekan adresi geçersiz.")
        return "%s/%s" % (place["slug"], slot_key), slot

    def medya_yaz(self, con, pid, slot, rel, mime, size, original):
        now = now_iso()
        with WRITE_LOCK:
            cur = con.execute("INSERT INTO media(place_id,slot,kind,path,mime,size,original_name,created_at) "
                              "VALUES(?,?,?,?,?,?,?,?)", (pid, slot["key"], slot["kind"], rel, mime, size, original, now))
            con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, pid))
            con.commit()
        self.send_json(201, {"media": {"id": cur.lastrowid, "slot": slot["key"], "slot_label": slot["label"], "kind": slot["kind"],
                                       "url": "/uploads/" + rel, "mime": mime}})

    def upload(self, con, pid, slot_key):
        if UZAK:
            raise ApiError(400, "Dosya bu adresten yüklenmez.")
        cl = self.headers.get("Content-Length")
        if cl is None or not cl.strip().isdigit():
            raise ApiError(400, "Content-Length gerekli.")
        size = int(cl)
        mime = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        yer, slot = self.medya_yeri(con, pid, slot_key, mime, size)
        ext, slug = MIME_EXT[mime][0], yer.split("/")[0]
        original = unquote(self.headers.get("X-Filename") or "")[:200]
        original = re.sub(r"[\x00-\x1f]", "", original)
        folder = os.path.join(UPLOADS, slug)
        os.makedirs(folder, exist_ok=True)
        ms = int(time.time() * 1000)
        while os.path.exists(os.path.join(folder, "%s-%d.%s" % (slot_key, ms, ext))):
            ms += 1
        fname = "%s-%d.%s" % (slot_key, ms, ext)
        full = os.path.join(folder, fname)
        tmp = full + ".part"
        left = size
        try:
            with open(tmp, "wb") as f:
                while left > 0:
                    chunk = self.rfile.read(min(1024 * 1024, left))
                    if not chunk:
                        break
                    f.write(chunk)
                    left -= len(chunk)
            if left > 0:
                raise ApiError(400, "Yükleme yarıda kesildi.")
            os.replace(tmp, full)
        except BaseException:
            self.close_connection = True
            try:
                if os.path.exists(tmp):
                    os.remove(tmp)
            except OSError:
                pass
            raise
        self.medya_yaz(con, pid, slot, "%s/%s" % (slug, fname), mime, size, original)


def lan_addresses():
    found = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("10.255.255.255", 1))
            found.append(s.getsockname()[0])
        finally:
            s.close()
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in found:
                found.append(ip)
    except OSError:
        pass
    return [ip for ip in found if not ip.startswith("127.") and not ip.startswith("169.254.") and ip != "0.0.0.0"]


def veri_klasoru(yol):
    global DATA, UPLOADS, DB_PATH
    DATA = os.path.abspath(yol)
    UPLOADS = os.path.join(DATA, "uploads")
    DB_PATH = os.path.join(DATA, "06urger.db")
    init_db()


def main():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="06urger sunucusu")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT") or 8606))
    ap.add_argument("--host", default=os.environ.get("HOST") or "127.0.0.1")
    ap.add_argument("--data", default=os.path.join(ROOT, "data"))
    args = ap.parse_args()
    veri_klasoru(args.data)
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer.request_queue_size = 128  # sayfa aynı anda çok dosya isteyince bağlantı reddedilmesin
    try:
        httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    except OSError as e:
        print("06urger başlatılamadı: %s:%d kullanılamıyor (%s)" % (args.host, args.port, e), flush=True)
        sys.exit(1)
    pid_file = os.path.join(DATA, "server.pid")
    with open(pid_file, "w", encoding="utf-8") as f:
        f.write(str(os.getpid()))
    shown = "127.0.0.1" if args.host in ("0.0.0.0", "") else args.host
    print("06urger çalışıyor: http://%s:%d (pid %d)" % (shown, args.port, os.getpid()), flush=True)
    if args.host in ("0.0.0.0", ""):
        ips = lan_addresses()
        for ip in ips:
            print("Telefondan: http://%s:%d" % (ip, args.port), flush=True)
        if not ips:
            print("Telefondan: ağ adresi bulunamadı; Wi-Fi bağlantısını kontrol et.", flush=True)
    print("Yönetim paneli: %s   Durdurmak için Ctrl+C" % ("https://yonetim.%s/" % ALAN if ALAN else "http://%s:%d/admin" % (shown, args.port)), flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        try:
            os.remove(pid_file)
        except OSError:
            pass


if __name__ == "__main__":
    main()
