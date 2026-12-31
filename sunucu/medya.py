# -*- coding: utf-8 -*-
"""Fotoğraf yükleme, seçme ve silme."""
import os
import re
import secrets
import sys
import time
from urllib.parse import unquote

import bulut
from . import ayar, resim
from .ayar import MAX_UPLOAD, MISAFIR_DOSYA, UZAK
from .degerlendirme import acik_kayit, dosya_gelsin, kapagi_tamamla, medya_sec, yollari
from .metin import ApiError, now_iso, satir
from .veritabani import WRITE_LOCK

# Mekanın panelden yüklenen logosu. Fotoğraflar gibi media tablosunda ve aynı depoda durur ama çekim alanı değildir: slots tablosuna yazılmaz,
# galeride görünmez (listeler.py ayırır), mekan başına bir tanedir. SVG alınmaz, içinde betik taşıyabilir. Onaylı logolar: db/logolar.json
LOGO = {"key": "logo", "label": "Logo"}


def dosya_adlari(yer, kac):
    """mekan/alan-<an>-<ek>.webp ve küçüğü ...-k.webp; ek olmasa aynı anda gelen iki dosya aynı adı alırdı."""
    ad = "%s-%d-%s" % (yer, int(time.time() * 1000), secrets.token_hex(3))
    return [ad + son + ".webp" for son in ("", "-k")[:kac]]


def medya_satiri(r, alan):
    """Dosyanın sayfalara giden hali; alan: çekim alanının adı, kucuk: galerideki ve telefondaki boyu."""
    return {"id": r["id"], "slot": r["slot"], "slot_label": alan, "url": "/uploads/" + r["path"], "kucuk": "/uploads/" + (r["kucuk"] or r["path"])}


class Medya:
    """Fotoğraf: denetim, saklama, kayıt, silme. g: yükleyen misafir (istek.current_guest), user: panelden yükleyen hesap; yalnız biri dolu gelir."""

    yazilan = ()  # bu istekte saklanan dosyalar; istek baştan çalışırsa (bulut.Cakisma) fotoğraf yeniden çevrilip yazılmaz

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
        full = os.path.realpath(os.path.join(ayar.UPLOADS, *rel.split("/")))
        base = os.path.realpath(ayar.UPLOADS)
        try:
            if os.path.commonpath([full, base]) == base and os.path.isfile(full):
                os.remove(full)
                d = os.path.dirname(full)
                if d != base and not os.listdir(d):
                    os.rmdir(d)
        except (OSError, ValueError):
            pass

    def medya_yeri(self, con, pid, slot_key, g):
        """Fotoğrafın gideceği mekan ve alan. Misafir yalnızca çekim alanlarına yükler, logoya dokunamaz."""
        place = con.execute("SELECT * FROM places WHERE id=?", (pid,)).fetchone()
        if not place or g and place["status"] != "yayinda":
            raise ApiError(404, "Mekan bulunamadı.")
        slot = LOGO if slot_key == LOGO["key"] and not g else con.execute("SELECT * FROM slots WHERE key=?", (slot_key,)).fetchone()
        if not slot:
            raise ApiError(404, "Böyle bir medya alanı yok.")
        if not re.match(r"^[a-z0-9-]+$", place["slug"]):
            raise ApiError(400, "Mekan adresi geçersiz.")
        if g:
            self.misafire_acik(con, pid, slot_key, g)
        return place, slot

    def misafire_acik(self, con, pid, slot_key, g):
        """Değerlendirme yayında değil ve alanda yer var; değilse durur."""
        r = acik_kayit(con, pid, g)
        if r and con.execute("SELECT COUNT(*) FROM media WHERE puan_id=? AND slot=?", (r["id"], slot_key)).fetchone()[0] >= MISAFIR_DOSYA:
            raise ApiError(409, "Bu alana en fazla %d fotoğraf yüklenir. Önce birini sil." % MISAFIR_DOSYA)

    def upload(self, con, pid, slot_key, user=None, g=None):
        """PUT places/<no>/media/<alan>: gövde fotoğrafın kendisidir."""
        place, slot = self.medya_yeri(con, pid, slot_key, g)
        if not self.yazilan:
            veri = self.govde_oku(MAX_UPLOAD, "Dosya çok büyük (en fazla %d MB)." % (MAX_UPLOAD // 1048576), "dosya")
            if not veri:
                raise ApiError(400, "Boş dosya yüklenemez.", "dosya")
            haller = resim.hazirla(veri, slot is LOGO)
            self.boy = sum(map(len, haller))
            self.sakla(dosya_adlari("%s/%s" % (place["slug"], slot["key"]), len(haller)), haller)
        return self.medya_yaz(con, pid, slot, user, g)

    def sakla(self, yollar, haller):
        self.yazilan = yollar
        try:
            for yol, veri in zip(yollar, haller):
                if UZAK:
                    bulut.dosya_yaz(yol, veri, resim.TUR)
                    continue
                full = os.path.join(ayar.UPLOADS, *yol.split("/"))
                os.makedirs(os.path.dirname(full), exist_ok=True)
                with open(full, "wb") as f:
                    f.write(veri)
        except (OSError, bulut.Ulasilamadi) as e:
            sys.stderr.write("DOSYA YAZILAMADI %s: %s\n" % (yollar, e))
            self.yazilani_birak()
            raise ApiError(503, "Fotoğraf saklanamadı. Birazdan yeniden dene.")

    def yazilani_birak(self):
        """Fotoğraf saklandı ama kaydı yapılamadı."""
        if self.yazilan:
            self.dosyalari_sil(self.yazilan)
            self.yazilan = ()

    def medya_yaz(self, con, pid, slot, user, g):
        now, eski, puan_id = now_iso(), [], None
        ad = satir(unquote(self.headers.get("X-Filename") or ""), 200)
        with WRITE_LOCK:
            if g:
                try:
                    self.misafire_acik(con, pid, slot["key"], g)
                    puan_id, eski = dosya_gelsin(con, pid, g)
                except ApiError:  # dosya gelirken değerlendirme onaylandı ya da alan doldu
                    self.yazilani_birak()
                    raise
            if slot is LOGO:  # yenisi eskisinin yerine geçer
                eski = [y for r in con.execute("SELECT * FROM media WHERE place_id=? AND slot=?", (pid, LOGO["key"])) for y in yollari(r)]
                con.execute("DELETE FROM media WHERE place_id=? AND slot=?", (pid, LOGO["key"]))
            no = con.execute("INSERT INTO media(place_id,slot,kind,path,kucuk,mime,size,original_name,created_at,puan_id,user_id,secili) VALUES(?,?,'photo',?,?,?,?,?,?,?,?,0)",
                             (pid, slot["key"], self.yazilan[0], self.yazilan[1] if len(self.yazilan) > 1 else "", resim.TUR, self.boy, ad, now, puan_id,
                              user["id"] if user else None)).lastrowid
            r = con.execute("SELECT * FROM media WHERE id=?", (no,)).fetchone()
            if not g:  # ekibin fotoğrafı hemen sitededir; misafirinki onaylanana kadar görünmez, mekan değişmiş sayılmaz
                medya_sec(con, r, True)
                con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, pid))
            con.commit()
        self.yazilan = ()
        self.dosyalari_sil(eski)
        self.send_json(201, {"media": medya_satiri(r, slot["label"])})

    def medya_sil(self, con, r):
        """Kaydı siler, depodan silinecek dosyaları döner. Onaylanmamış misafir dosyası silinince mekan değişmiş sayılmaz."""
        con.execute("DELETE FROM media WHERE id=?", (r["id"],))
        if r["slot"] == LOGO["key"]:  # sonra yüklenecek logo yine açık zeminde başlar
            con.execute("UPDATE places SET logo_ton='' WHERE id=?", (r["place_id"],))
        if r["puan_id"] is None or con.execute("SELECT 1 FROM puan WHERE id=? AND dahil=1", (r["puan_id"],)).fetchone():
            kapagi_tamamla(con, r["place_id"], [r])
            con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), r["place_id"]))
        return yollari(r)
