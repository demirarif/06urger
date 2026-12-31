# -*- coding: utf-8 -*-
"""Sitenin, panelin ve misafirin okuduğu veriler: mekanlar, sayılar, ayarlar, misafir kodları, değerlendirmeler."""
import json
import time

from .ayar import LOGOLAR, TADIM
from .degerlendirme import KAPAK, dolu_alanlar, onerilen, surum
from .medya import LOGO, medya_satiri
from .metin import ApiError, TR, anahtar, jload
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
        out.append({"key": r["key"], "label": r["label"], "required": bool(r["required"]), "hint": r["hint"] or "", "tips": tips})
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


def misafir_adi(ad, user):
    """Misafirin adını yalnızca site sahibi görür."""
    return ad if user["rol"] == "sahip" else "Misafir"


def not_satiri(r, user):
    """Panelde mekanın yanında görünen not."""
    misafir, notlar = r["user_id"] is None, jload(r["notlar"], {})
    return {"id": r["id"], "tur": "misafir" if misafir else "ekip",
            "ad": misafir_adi(r["ad"], user) if misafir else r["hesap_adi"] or r["username"] or "Ekip",
            "ben": r["user_id"] == user["id"], "notlar": notlar, "puan": yuvarla(tadim_puan(notlar)), "burger": r["burger"] or "",
            "dahil": bool(r["dahil"]), "tarih": (r["updated_at"] or "")[:10]}


def yayin_yazilari(r, katilan):
    """Sitede görünen yorum, artılar ve eksiler: önce ekibin mekana yazdığı, ardından yayındaki misafir değerlendirmelerinden gelenler (onaylarken kapatılan yazı girmez)."""
    misafir = [n for n in katilan if n["kod_id"] is not None and n["yazi"]]
    return {alan: ara.join(filter(None, [r[alan]] + [n[kaynak] for n in misafir]))
            for alan, kaynak, ara in (("notlar", "yorum", "\n\n"), ("artilar", "artilar", "\n"), ("eksiler", "eksiler", "\n"))}


def build_places(con, user=None):
    """user verilirse panel içindir: taslaklar, seçilmemiş fotoğraflar, kişinin kendi notu ve mekana verilmiş bütün notlar da gelir."""
    criteria = get_criteria(con)
    slots = get_slots(con)
    slot_label = {s["key"]: s["label"] for s in slots}
    slot_sira = list(slot_label).index
    required = [s["key"] for s in slots if s["required"]]
    scores = {}
    for r in con.execute("SELECT * FROM scores"):
        scores.setdefault(r["place_id"], {})[r["criterion_key"]] = r["value"]
    media, logolar = {}, {}
    # misafirin fotoğrafı yalnızca değerlendirmesi yayındayken gelir; ekibinkiler hep önce
    for r in con.execute("SELECT m.*, n.ad AS misafir, u.ad AS hesap_adi, u.username FROM media m LEFT JOIN puan n ON n.id=m.puan_id LEFT JOIN users u ON u.id=m.user_id "
                         "WHERE m.puan_id IS NULL OR n.dahil=1 ORDER BY m.puan_id IS NOT NULL, m.created_at DESC, m.id DESC"):
        if r["slot"] == LOGO["key"]:  # panelden yüklenen logo: galeriye girmez
            logolar.setdefault(r["place_id"], r)
        elif r["slot"] in slot_label and (user or r["secili"]):
            m = medya_satiri(r, slot_label[r["slot"]])
            if user:
                m.update({"secili": bool(r["secili"]), "ad": misafir_adi(r["misafir"], user) if r["puan_id"] else r["hesap_adi"] or r["username"] or ""})
            media.setdefault(r["place_id"], []).append(m)
    puanlar = {}
    for r in con.execute("SELECT n.*, u.username, u.ad AS hesap_adi FROM puan n LEFT JOIN users u ON u.id=n.user_id "
                         "WHERE n.taslak=0 ORDER BY n.user_id IS NULL, n.id"):
        puanlar.setdefault(r["place_id"], []).append(r)
    places, burgerler = [], []
    for r in con.execute("SELECT * FROM places"):
        if not user and r["status"] != "yayinda":
            continue
        sc = {c["key"]: float(scores.get(r["id"], {}).get(c["key"], 0.0)) for c in criteria}
        m = sorted(media.get(r["id"], []), key=lambda it: slot_sira(it["slot"]))
        sitede = [it for it in m if it.get("secili", True)]
        cover = next(({"url": it["url"], "kucuk": it["kucuk"]} for it in sitede if it["slot"] == KAPAK), None)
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
            have = set(it["slot"] for it in sitede)
            benim = [n for n in verilen if n["user_id"] == user["id"]]
            p["tadim"] = jload(benim[0]["notlar"], None) if benim else None
            p["burger"] = benim[0]["burger"] or "" if benim else ""
            p["ortalama"] = notlar
            p["yayin"] = yayin_yazilari(r, katilan)  # kendi alanlarında yalnızca ekibin yazdığı durur: düzenleme ekranı onları geri kaydeder
            p["puanlar"] = [not_satiri(n, user) for n in verilen]
            p["tattik"] = gecerli
            p["status"] = r["status"]
            p["created_at"] = (r["created_at"] or "")[:10]
            p["missing"] = [k for k in required if k not in have]
            p["logo_no"] = yuklenen["id"] if yuklenen else None  # silmek için: DELETE media/<no>
            p["logo_onayli"] = r["slug"] in LOGOLAR
        else:
            p.update(yayin_yazilari(r, katilan))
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
            "puan_sayisi": con.execute("SELECT COUNT(*) FROM puan WHERE kod_id=? AND taslak=0", (k["id"],)).fetchone()[0]}


def misafir_dosyalari(con, slots):
    """{değerlendirme no: [dosya]}, yüklenme sırasıyla."""
    ad, out = {s["key"]: s["label"] for s in slots}, {}
    for r in con.execute("SELECT * FROM media WHERE puan_id IS NOT NULL ORDER BY id"):
        out.setdefault(r["puan_id"], []).append(medya_satiri(r, ad.get(r["slot"], r["slot"])))
    return out


def degerlendirme_satiri(r, dosyalar):
    """Misafirin değerlendirmesinin iki tarafa da giden kısmı."""
    notlar = jload(r["notlar"], {})
    return {"notlar": notlar, "puan": yuvarla(tadim_puan(notlar)), "burger": r["burger"] or "", "yorum": r["yorum"] or "",
            "artilar": r["artilar"] or "", "eksiler": r["eksiler"] or "", "tarih": (r["updated_at"] or "")[:10], "media": dosyalar.get(r["id"], [])}


def degerlendirmeler(con, user):
    """Panelin Onay ekranı: önce onay bekleyenler, her öbekte en yenisi üstte. sonuc: bu değerlendirme yayındayken mekanın puanı.
    media.secili: yayındakinde sitede görünen, bekleyende önerilen fotoğraf."""
    dosyalar, katilan, dolu, out = misafir_dosyalari(con, get_slots(con)), {}, dolu_alanlar(con), []
    secili = {r["id"] for r in con.execute("SELECT id FROM media WHERE secili=1")}
    for n in con.execute("SELECT * FROM puan WHERE dahil=1"):
        katilan.setdefault(n["place_id"], []).append(n)
    for r in con.execute("SELECT n.*, p.name AS mekan, u.ad AS onay_adi, u.username FROM puan n JOIN places p ON p.id=n.place_id LEFT JOIN users u ON u.id=n.onay_user "
                         "WHERE n.kod_id IS NOT NULL AND n.taslak=0 ORDER BY n.dahil, COALESCE(NULLIF(n.onay_at, ''), n.updated_at) DESC, n.id DESC"):
        d = degerlendirme_satiri(r, dosyalar)
        hepsi = [n for n in katilan.get(r["place_id"], []) if n["id"] != r["id"]] + [r]
        isaretli = secili if r["dahil"] else onerilen(d["media"], dolu.get(r["place_id"], ()))
        d["media"] = [dict(m, secili=m["id"] in isaretli) for m in d["media"]]
        d.update({"id": r["id"], "place_id": r["place_id"], "mekan": r["mekan"], "ad": misafir_adi(r["ad"], user), "dahil": bool(r["dahil"]), "yazi": bool(r["yazi"]),
                  "sonuc": yuvarla(tadim_puan(ortalama(hepsi) or {})), "onaylayan": (r["onay_adi"] or r["username"] or "") if r["dahil"] else "",
                  "onay_tarihi": (r["onay_at"] or "")[:10], "surum": surum(r, [m["id"] for m in d["media"]])})
        out.append(d)
    return out


def misafir_yerleri(con, g):
    """Misafir sayfası: yayındaki mekanlar, her birinde misafirin kendi değerlendirmesi. durum: taslak, bekliyor ya da yayinda."""
    slots = get_slots(con)
    dosyalar, benim = misafir_dosyalari(con, slots), {}
    for r in con.execute("SELECT * FROM puan WHERE kod_id=? AND ad_anahtar=?", (g["kod_id"], g["anahtar"])):
        benim[r["place_id"]] = dict(degerlendirme_satiri(r, dosyalar), durum="yayinda" if r["dahil"] else "taslak" if r["taslak"] else "bekliyor")
    yerler = sorted(con.execute("SELECT id, name, slug FROM places WHERE status='yayinda'"), key=lambda r: r["name"].translate(TR).lower())
    return {"tadim": TADIM, "slots": slots, "places": [{"id": r["id"], "name": r["name"], "slug": r["slug"], "benim": benim.get(r["id"])} for r in yerler]}
