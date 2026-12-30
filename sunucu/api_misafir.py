# -*- coding: utf-8 -*-
"""Misafirin kullandığı API."""
import hmac

from .degerlendirme import acik_kayit, dosya_gitsin, gonder
from .listeler import get_settings, misafir_yerleri
from .metin import ApiError, anahtar, now_iso, satir
from .veritabani import WRITE_LOCK


class MisafirApi:
    """/api/misafir/...: misafirin girişi, değerlendirmesi ve dosyaları. Mekanın bilgilerine buradan dokunulmaz."""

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
            return self.send_json(200, misafir_yerleri(con, g))

        if m == "PUT" and len(sub) == 2 and sub[0] == "puan" and sub[1].isdigit():
            body, pid = self.read_json(), int(sub[1])
            if not con.execute("SELECT 1 FROM places WHERE id=? AND status='yayinda'", (pid,)).fetchone():
                raise ApiError(404, "Mekan bulunamadı.")
            with WRITE_LOCK:
                gonder(con, pid, g, body)
                con.commit()
            return self.send_json(200, {"benim": self.benim(con, pid, g)})

        # dosyalar panelle aynı yoldan yüklenir (medya.py): önce adres, sonra ya depoya ya buraya, sonunda tamam
        if len(sub) in (4, 5) and sub[0] == "places" and sub[1].isdigit() and sub[2] == "media":
            if m == "PUT" and len(sub) == 4:
                return self.upload(con, int(sub[1]), sub[3], g)
            if m == "POST" and sub[4:] in (["adres"], ["tamam"]):
                return self.depo_yuklemesi(con, sub, g)

        if m == "DELETE" and len(sub) == 2 and sub[0] == "media" and sub[1].isdigit():
            self.read_json()
            with WRITE_LOCK:
                d = con.execute("SELECT m.* FROM media m JOIN puan n ON n.id=m.puan_id WHERE m.id=? AND n.kod_id=? AND n.ad_anahtar=?",
                                (int(sub[1]), g["kod_id"], g["anahtar"])).fetchone()
                if not d:
                    raise ApiError(404, "Dosya bulunamadı.")
                r = acik_kayit(con, d["place_id"], g)
                self.medya_sil(con, d)
                dosya_gitsin(con, r)
                con.commit()
            self.dosyalari_sil([d["path"]])
            return self.send_json(200, {"benim": self.benim(con, d["place_id"], g)})

        raise ApiError(404, "Böyle bir adres yok.")

    def benim(self, con, pid, g):
        return next((p["benim"] for p in misafir_yerleri(con, g)["places"] if p["id"] == pid), None)
