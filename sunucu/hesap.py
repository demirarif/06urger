# -*- coding: utf-8 -*-
"""Hesaplar, şifre özeti, misafir kodları."""
import hashlib
import hmac
import re
import secrets

from .metin import ApiError, anahtar, now_iso, satir

KOD_KELIME = ("cheddar", "tursu", "sogan", "marul", "susam", "hardal", "domates", "patates", "brioche", "ketcap", "mayonez", "jalapeno",
              "roka", "mantar", "karamel", "izgara", "kasar", "gravyer", "barbeku", "kofte", "biber", "tereyagi", "limonata", "milkshake")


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
