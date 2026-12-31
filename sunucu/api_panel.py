# -*- coding: utf-8 -*-
"""Panelin kullandığı API, kaynak kaynak.

Yeni kaynak: KAYNAK tablosuna adı, altına işlevi; bilmediği isteği 404 ile bitirir."""
import json
import os
import re
import shutil

from . import ayar
from .alanlar import apply_place_fields, kendi_notum
from .ayar import UZAK
from .degerlendirme import geri_al, medya_sec, onayla, sil, yollari
from .hesap import hesap, hesap_ac, kod_metni, yeni_kod
from .konum import konum_oku
from .listeler import LOGO_HAL, admin_overview, admin_place, degerlendirmeler, misafir_kodu, panel_ayar
from .medya import LOGO
from .metin import ApiError, anahtar, now_iso, satir, slugify
from .veritabani import WRITE_LOCK, unique_slug


class PanelApi:
    """/api/admin/... altındaki kaynaklar. Oturum ve yetki api.py içinde denetlendikten sonra çağrılır."""

    KAYNAK = {
        "overview": "panel_ozet",
        "places": "panel_mekan",
        "konum": "panel_konum",
        "media": "panel_medya",
        "settings": "panel_ayarlar",
        "misafir": "panel_misafir",
        "puan": "panel_puan",
        "users": "panel_hesaplar",
    }

    def panel_ozet(self, con, m, sub, user):
        """GET overview: panelin açılışta istediği her şey"""
        if m == "GET" and sub == ["overview"]:
            return self.send_json(200, admin_overview(con, user))
        raise ApiError(404, "Böyle bir adres yok.")

    def panel_mekan(self, con, m, sub, user):
        """POST places; PUT, DELETE places/<no>; PUT places/<no>/media/<alan>: fotoğraf yükleme, medya.py içinde"""
        if m == "POST" and sub == ["places"]:
            body = self.read_json()
            ad = satir(body.get("name"), 200)
            if not ad:
                raise ApiError(400, "Mekan adı gerekli.")
            konum = konum_oku(body.get("maps_url"))  # ağa çıkabilir: kilitten ve kayıttan önce, konum okunamazsa mekan hiç açılmaz
            subeler = body.get("branches") or []
            if not isinstance(subeler, list):
                raise ApiError(400, "Konumlar bir liste olmalı.")
            # İlk konum linkten gelir, adı mekanın adıdır (tek şubeli mekanlarda da böyle); semt ve adres uydurulmaz, boş kalır
            body["branches"] = [{"name": ad, "maps_url": konum["link"], "lat": konum["lat"], "lng": konum["lng"]}] + subeler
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
                    paths = [y for r in con.execute("SELECT * FROM media WHERE place_id=?", (pid,)) for y in yollari(r)]
                    con.execute("DELETE FROM media WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM scores WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM puan WHERE place_id=?", (pid,))
                    con.execute("DELETE FROM places WHERE id=?", (pid,))
                    con.commit()
                self.dosyalari_sil(paths)
                d = os.path.join(ayar.UPLOADS, row["slug"])
                if not UZAK and re.match(r"^[a-z0-9-]+$", row["slug"]) and os.path.isdir(d):
                    shutil.rmtree(d, ignore_errors=True)
                return self.send_json(200, {"ok": True})

        if m == "PUT" and len(sub) == 4 and sub[0] == "places" and sub[1].isdigit() and sub[2] == "media":
            return self.upload(con, int(sub[1]), sub[3], user=user)

        raise ApiError(404, "Böyle bir adres yok.")

    def panel_konum(self, con, m, sub, user):
        """POST konum: Google Haritalar linkinin gösterdiği yer; hiçbir şey kaydetmez"""
        if m == "POST" and sub == ["konum"]:
            return self.send_json(200, {"konum": konum_oku(self.read_json().get("link"))})
        raise ApiError(404, "Böyle bir adres yok.")

    def panel_medya(self, con, m, sub, user):
        """PUT media/<no>: fotoğraf sitede görünsün mü ({secili}). DELETE media/<no>"""
        if m in ("PUT", "DELETE") and len(sub) == 2 and sub[1].isdigit():
            body = self.read_json()
            if m == "PUT" and not isinstance(body.get("secili"), bool):
                raise ApiError(400, "Fotoğraf sitede görünsün mü, evet ya da hayır olmalı.")
            with WRITE_LOCK:
                r = con.execute("SELECT m.*, n.dahil FROM media m LEFT JOIN puan n ON n.id=m.puan_id WHERE m.id=?", (int(sub[1]),)).fetchone()
                if not r or m == "PUT" and r["slot"] == LOGO["key"]:
                    raise ApiError(404, "Dosya bulunamadı.")
                if m == "DELETE":
                    yollar = self.medya_sil(con, r)
                elif r["puan_id"] and not r["dahil"]:
                    raise ApiError(409, "Bu fotoğrafın değerlendirmesi yayında değil.")
                else:
                    medya_sec(con, r, body["secili"])
                    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), r["place_id"]))
                con.commit()
            if m == "DELETE":
                self.dosyalari_sil(yollar)
            return self.send_json(200, {"ok": True})

        raise ApiError(404, "Böyle bir adres yok.")

    def panel_ayarlar(self, con, m, sub, user):
        """PUT settings"""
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

        raise ApiError(404, "Böyle bir adres yok.")

    def panel_misafir(self, con, m, sub, user):
        """GET misafir; POST misafir/kod; PUT, DELETE misafir/kod/<no> (yalnızca sahip)"""
        if m == "GET" and sub == ["misafir"]:
            return self.send_json(200, {"kodlar": [misafir_kodu(con, k) for k in con.execute("SELECT * FROM misafir_kod ORDER BY id").fetchall()]})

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
                if con.execute("SELECT 1 FROM puan WHERE kod_id=? AND taslak=0", (kid,)).fetchone():
                    raise ApiError(409, "Bu kodla gönderilmiş değerlendirme var, silinemez. Kodu kapatabilirsin.")
                yollar = [y for r in con.execute("SELECT * FROM puan WHERE kod_id=?", (kid,)).fetchall() for y in sil(con, r)]  # gönderilmemiş taslaklar
                con.execute("DELETE FROM sessions WHERE kod_id=?", (kid,))
                con.execute("DELETE FROM misafir_kod WHERE id=?", (kid,))
                con.commit()
            self.dosyalari_sil(yollar)
            return self.send_json(200, {"ok": True})

        raise ApiError(404, "Böyle bir adres yok.")

    def panel_puan(self, con, m, sub, user):
        """GET puan: misafirlerin gönderdiği değerlendirmeler. PUT puan/<no>: onaylama, fotoğraflarını seçme, yazısını düzeltme ya da kapatma, yayından kaldırma.
        DELETE puan/<no>: dosyalarıyla silme.
        Onay iki hesaba da açıktır, birinin onayı yeter."""
        if m == "GET" and sub == ["puan"]:
            return self.send_json(200, {"puanlar": degerlendirmeler(con, user)})

        if m in ("PUT", "DELETE") and len(sub) == 2 and sub[1].isdigit():
            body, yollar = self.read_json(), []
            if m == "PUT" and not isinstance(body.get("dahil"), bool):
                raise ApiError(400, "Değerlendirme yayınlansın mı, evet ya da hayır olmalı.")
            with WRITE_LOCK:
                r = con.execute("SELECT * FROM puan WHERE id=? AND kod_id IS NOT NULL AND taslak=0", (int(sub[1]),)).fetchone()
                if not r:
                    raise ApiError(404, "Değerlendirme bulunamadı.")
                if m == "DELETE":
                    yollar = sil(con, r)
                elif body["dahil"]:
                    onayla(con, r, user, body)
                else:
                    geri_al(con, r)
                con.commit()
            self.dosyalari_sil(yollar)
            return self.send_json(200, {"place": admin_place(con, r["place_id"], user)})

        raise ApiError(404, "Böyle bir adres yok.")

    def panel_hesaplar(self, con, m, sub, user):
        """GET, POST users (yalnızca sahip)"""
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
