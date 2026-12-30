# -*- coding: utf-8 -*-
"""Panelden ve misafirden gelen alanların denetimi, mekana ve nota yazılması."""
import json
import re
from datetime import datetime

from .ayar import TADIM
from .metin import ApiError, jload, now_iso, num, satir
from .puanlama import yuvarla

TEXT_FIELDS = ("semt", "adres", "instagram", "artilar", "eksiler", "notlar", "etiket")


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
    """Tadım notları: {kriter: 0-10, tek ondalık}; boş bırakılan kriter yazılmaz, hiç not yoksa None.
    Kişi 0 ile 100 arası tam sayı görür ve yazar (87), sayfa onda birini gönderir (8.7); çeviri ortak/yuzluk.js içinde. Hata yazısı kişinin gördüğü ölçekle konuşur."""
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
        out[k] = yuvarla(min(10.0, max(0.0, num(v, "Not 0 ile 100 arası bir sayı olmalı."))))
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
    if "menu" in body:
        link = str(body["menu"] or "").strip()
        if link and not link.startswith("https://"):
            raise ApiError(400, "Menü linki https:// ile başlamalı.")
        sets.append("menu=?"); vals.append(link[:2000])
    if "kaynak" in body:
        if body["kaynak"] not in ("arastirma", "tadim"):
            raise ApiError(400, "Kaynak 'arastirma' ya da 'tadim' olmalı.")
        sets.append("kaynak=?"); vals.append(body["kaynak"])
    if "status" in body:
        if body["status"] not in ("yayinda", "taslak"):
            raise ApiError(400, "Durum 'yayinda' ya da 'taslak' olmalı.")
        sets.append("status=?"); vals.append(body["status"])
    if "logo_ton" in body:  # panelden yüklenen logonun durduğu plaka; onaylı logolarınki db/logolar.json içinde
        if body["logo_ton"] not in ("acik", "koyu"):
            raise ApiError(400, "Logonun zemini açık ya da koyu olmalı.")
        sets.append("logo_ton=?"); vals.append(body["logo_ton"])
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
