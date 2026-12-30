# -*- coding: utf-8 -*-
"""Sitenin ve panelin okuduğu veriler: mekanlar, sayılar, ayarlar, misafir özeti."""
import json
import time

from .ayar import LOGOLAR, TADIM
from .medya import LOGO
from .metin import ApiError, anahtar, jload
from .puanlama import burger_listesi, ortalama, siraya_koy, tadim_kat, tadim_puan, tam, yuvarla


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


def not_satiri(r, user):
    """Panelde görünen not. Misafirin adını ve yorumunu yalnızca site sahibi görür."""
    misafir, notlar = r["user_id"] is None, jload(r["notlar"], {})
    gizli = misafir and user["rol"] != "sahip"
    return {"id": r["id"], "tur": "misafir" if misafir else "ekip",
            "ad": "Misafir" if gizli else r["ad"] if misafir else r["hesap_adi"] or r["username"] or "Ekip",
            "ben": r["user_id"] == user["id"], "notlar": notlar, "puan": yuvarla(tadim_puan(notlar)), "burger": r["burger"] or "",
            "yorum": "" if gizli else r["yorum"] or "", "dahil": bool(r["dahil"]), "tarih": (r["updated_at"] or "")[:10]}


def build_places(con, user=None):
    """user verilirse panel içindir: taslaklar, kişinin kendi notu ve mekana verilmiş bütün notlar da gelir."""
    criteria = get_criteria(con)
    slots = get_slots(con)
    slot_label = {s["key"]: s["label"] for s in slots}
    required = [s["key"] for s in slots if s["required"]]
    scores = {}
    for r in con.execute("SELECT * FROM scores"):
        scores.setdefault(r["place_id"], {})[r["criterion_key"]] = r["value"]
    media, logolar = {}, {}
    for r in con.execute("SELECT * FROM media ORDER BY created_at DESC, id DESC"):
        if r["slot"] == LOGO["key"]:  # panelden yüklenen logo: galeriye girmez
            logolar.setdefault(r["place_id"], r)
            continue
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
        yuklenen = logolar.get(r["id"])
        verilen = puanlar.get(r["id"], [])
        katilan = [n for n in verilen if n["dahil"]]
        notlar = ortalama(katilan)
        gecerli = bool(notlar) and r["kaynak"] == "tadim"  # bizim puanımız yapay zekanınkinin yerine geçti mi
        p = {"id": r["id"], "slug": r["slug"], "name": r["name"], "semt": r["semt"] or "", "adres": r["adres"] or "",
             "instagram": r["instagram"] or "", "menu": r["menu"] or "", "rank": None, "total": yuvarla(tadim_puan(notlar) if gecerli else sum(map(tam, sc.values()))), "scores": sc,
             "kat": tadim_kat(notlar, sc, criteria) if gecerli else sc,
             "tadim": notlar if gecerli else None,
             "artilar": r["artilar"] or "", "eksiler": r["eksiler"] or "", "notlar": r["notlar"] or "",
             "etiket": r["etiket"] or "", "kaynak": r["kaynak"] or "tadim",
             "ziyaret_tarihi": r["ziyaret_tarihi"] or "", "updated_at": (r["updated_at"] or "")[:10],
             "google": jload(r["google"], None), "branches": jload(r["branches"], []),
             "smash": bool(r["smash"]), "fiyat": jload(r["fiyat"], None),
             # logo: plakanın tonu (acik, koyu), logosu yoksa None. logo_url: panelden yüklenen dosya, onaylı logonun önüne geçer; boşsa sitenin kendi dosyası (Veri.logoYolu)
             "logo": (r["logo_ton"] or "acik") if yuklenen else LOGOLAR.get(r["slug"]), "logo_url": "/uploads/" + yuklenen["path"] if yuklenen else "",
             "cover": cover, "media": m}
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
            p["logo_no"] = yuklenen["id"] if yuklenen else None  # silmek için: DELETE media/<no>
            p["logo_onayli"] = r["slug"] in LOGOLAR
        p["_pub"] = r["status"] == "yayinda"
        places.append(p)
    return criteria, slots, siraya_koy(places), burger_listesi(burgerler)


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
                        "puan": yuvarla(tadim_puan(notlar)), "burger": r["burger"] or "", "yorum": r["yorum"] or "",
                        "dahil": bool(r["dahil"]), "tarih": (r["updated_at"] or "")[:10]})
    return {"kodlar": [misafir_kodu(con, k) for k in con.execute("SELECT * FROM misafir_kod ORDER BY id").fetchall()], "puanlar": puanlar}


def misafir_notu(r):
    """Misafirin kendi gördüğü not."""
    if not r:
        return None
    notlar = jload(r["notlar"], {})
    return {"notlar": notlar, "burger": r["burger"] or "", "yorum": r["yorum"] or "", "puan": yuvarla(tadim_puan(notlar)),
            "tarih": (r["updated_at"] or "")[:10]}
