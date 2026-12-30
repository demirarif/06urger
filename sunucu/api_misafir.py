# -*- coding: utf-8 -*-
"""Misafirin kullandığı API."""
import hmac

from .alanlar import clean_tadim, misafir_notu_yaz
from .ayar import TADIM
from .listeler import get_settings, misafir_notu
from .metin import ApiError, TR, anahtar, now_iso, satir
from .veritabani import WRITE_LOCK


class MisafirApi:
    """/api/misafir/...: misafirin girişi ve verdiği notlar."""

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
