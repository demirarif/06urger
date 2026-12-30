# -*- coding: utf-8 -*-
"""Fotoğraf ve video yükleme."""
import os
import re
import secrets
import sys
import time
from urllib.parse import unquote

import bulut
from . import ayar
from .ayar import MAX_UPLOAD, MISAFIR_DOSYA, MISAFIR_UPLOAD, UZAK
from .degerlendirme import acik_kayit, dosya_gelsin
from .metin import ApiError, now_iso, num, satir
from .veritabani import WRITE_LOCK

MIME_EXT = {
    "image/jpeg": ("jpg", "photo"), "image/png": ("png", "photo"), "image/webp": ("webp", "photo"),
    "video/mp4": ("mp4", "video"), "video/quicktime": ("mov", "video"), "video/webm": ("webm", "video"),
}
# Mekanın panelden yüklenen logosu. Öteki dosyalar gibi media tablosunda ve aynı depoda durur ama çekim alanı değildir: slots tablosuna yazılmaz,
# galeride görünmez (listeler.py ayırır), mekan başına bir tanedir. SVG alınmaz, içinde betik taşıyabilir. Onaylı logolar: db/logolar.json
LOGO = {"key": "logo", "label": "Logo", "kind": "photo"}


def dosya_adi(yer, mime):
    """mekan/alan-<an>-<ek>.<uzantı>; ek olmasa aynı anda gelen iki dosya aynı adı alırdı."""
    return "%s-%d-%s.%s" % (yer, int(time.time() * 1000), secrets.token_hex(3), MIME_EXT[mime][0])


def resim_turu(bas):
    """Dosyanın ilk baytlarına göre türü: image/jpeg, image/png, image/webp; hiçbiri değilse boş."""
    if bas[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if bas[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    return "image/webp" if bas[:4] == b"RIFF" and bas[8:12] == b"WEBP" else ""


def medya_satiri(r, alan):
    """Dosyanın sayfalara giden hali; alan: çekim alanının adı."""
    return {"id": r["id"], "slot": r["slot"], "slot_label": alan, "kind": r["kind"], "url": "/uploads/" + r["path"], "mime": r["mime"]}


class Medya:
    """Fotoğraf ve video: denetim, yükleme, kayıt, silme. g: yükleyen misafir (istek.current_guest); panelden yüklenirken boştur."""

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

    def medya_yeri(self, con, pid, slot_key, mime, size, g=None):
        """Yüklenecek dosyayı denetler; (mekan/alan biçiminde yer, alan) döner. Kodu "dosya" olan hatada dosyanın kendisi alınmıyordur, tarayıcı yeniden denetmez. Misafir yalnızca çekim alanlarına yükler, logoya dokunamaz."""
        place, en_cok = con.execute("SELECT * FROM places WHERE id=?", (pid,)).fetchone(), MISAFIR_UPLOAD if g else MAX_UPLOAD
        if not place or g and place["status"] != "yayinda":
            raise ApiError(404, "Mekan bulunamadı.")
        slot = LOGO if slot_key == LOGO["key"] and not g else con.execute("SELECT * FROM slots WHERE key=?", (slot_key,)).fetchone()
        if not slot:
            raise ApiError(404, "Böyle bir medya alanı yok.")
        if size > en_cok:
            raise ApiError(413, "Dosya çok büyük (en fazla %d MB)." % (en_cok // 1048576), "dosya")
        if size <= 0:
            raise ApiError(400, "Boş dosya yüklenemez.", "dosya")
        if slot is LOGO and MIME_EXT.get(mime, ("", ""))[1] != "photo":
            raise ApiError(400, "Logo PNG, JPEG ya da WebP olmalı.", "dosya")
        if mime not in MIME_EXT:
            raise ApiError(400, "Bu dosya türü desteklenmiyor (JPEG, PNG, WebP, MP4, MOV, WebM).", "dosya")
        if MIME_EXT[mime][1] != slot["kind"]:
            raise ApiError(400, "Bu alana %s yüklenmeli." % ("fotoğraf" if slot["kind"] == "photo" else "video"), "dosya")
        if not re.match(r"^[a-z0-9-]+$", place["slug"]):
            raise ApiError(400, "Mekan adresi geçersiz.")
        if g:
            self.misafire_acik(con, pid, slot_key, g)
        return "%s/%s" % (place["slug"], slot_key), slot

    def misafire_acik(self, con, pid, slot_key, g):
        """Değerlendirme yayında değil ve alanda yer var; değilse durur."""
        r = acik_kayit(con, pid, g)
        if r and con.execute("SELECT COUNT(*) FROM media WHERE puan_id=? AND slot=?", (r["id"], slot_key)).fetchone()[0] >= MISAFIR_DOSYA:
            raise ApiError(409, "Bu alana en fazla %d dosya yüklenir. Önce birini sil." % MISAFIR_DOSYA)

    def basina_bakilir(self, slot, g):
        """Logo ve misafirin fotoğrafı, adına değil ilk baytlarına bakılarak alınır."""
        return slot is LOGO or bool(g) and slot["kind"] == "photo"

    def bas_denetle(self, slot, mime, bas):
        if slot is LOGO and resim_turu(bas) != mime:
            raise ApiError(400, "Dosya açılamadı. Logo PNG, JPEG ya da WebP olmalı.", "dosya")
        if not resim_turu(bas):
            raise ApiError(400, "Dosya açılamadı. Fotoğraf JPEG, PNG ya da WebP olmalı.", "dosya")

    def medya_yaz(self, con, pid, slot, rel, mime, size, original, g=None):
        now, eski, puan_id = now_iso(), [], None
        with WRITE_LOCK:
            if g:
                try:
                    self.misafire_acik(con, pid, slot["key"], g)
                    puan_id, eski = dosya_gelsin(con, pid, g)
                except ApiError:  # dosya gelirken değerlendirme onaylandı ya da alan doldu
                    self.dosyalari_sil([rel])
                    raise
            if slot is LOGO:  # yenisi eskisinin yerine geçer
                eski = [r["path"] for r in con.execute("SELECT path FROM media WHERE place_id=? AND slot=?", (pid, LOGO["key"]))]
                con.execute("DELETE FROM media WHERE place_id=? AND slot=?", (pid, LOGO["key"]))
            no = con.execute("INSERT INTO media(place_id,slot,kind,path,mime,size,original_name,created_at,puan_id) "
                             "VALUES(?,?,?,?,?,?,?,?,?)", (pid, slot["key"], slot["kind"], rel, mime, size, original, now, puan_id)).lastrowid
            if not g:  # misafirin dosyası onaylanana kadar sitede görünmez, mekan değişmiş sayılmaz
                con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, pid))
            con.commit()
        self.dosyalari_sil(eski)
        self.send_json(201, {"media": medya_satiri(con.execute("SELECT * FROM media WHERE id=?", (no,)).fetchone(), slot["label"])})

    def medya_sil(self, con, r):
        """Kaydı siler. Onaylanmamış misafir dosyası silinince mekan değişmiş sayılmaz."""
        con.execute("DELETE FROM media WHERE id=?", (r["id"],))
        if r["slot"] == LOGO["key"]:  # sonra yüklenecek logo yine açık zeminde başlar
            con.execute("UPDATE places SET logo_ton='' WHERE id=?", (r["place_id"],))
        if r["puan_id"] is None or con.execute("SELECT 1 FROM puan WHERE id=? AND dahil=1", (r["puan_id"],)).fetchone():
            con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), r["place_id"]))

    def upload(self, con, pid, slot_key, g=None):
        if UZAK:
            raise ApiError(400, "Dosya bu adresten yüklenmez.")
        cl = self.headers.get("Content-Length")
        if cl is None or not cl.strip().isdigit():
            raise ApiError(400, "Content-Length gerekli.")
        size = int(cl)
        mime = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        yer, slot = self.medya_yeri(con, pid, slot_key, mime, size, g)
        yol = dosya_adi(yer, mime)
        original = unquote(self.headers.get("X-Filename") or "")[:200]
        original = re.sub(r"[\x00-\x1f]", "", original)
        full = os.path.join(ayar.UPLOADS, *yol.split("/"))
        os.makedirs(os.path.dirname(full), exist_ok=True)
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
            if self.basina_bakilir(slot, g):
                with open(tmp, "rb") as f:
                    self.bas_denetle(slot, mime, f.read(16))
            os.replace(tmp, full)
        except BaseException:
            self.close_connection = True
            try:
                if os.path.exists(tmp):
                    os.remove(tmp)
            except OSError:
                pass
            raise
        self.medya_yaz(con, pid, slot, yol, mime, size, original, g)

    def depo_yuklemesi(self, con, sub, g=None):
        """POST places/<no>/media/<alan>/adres, sonra /tamam: tarayıcı dosyayı doğrudan depoya yükler"""
        body, pid = self.read_json(), int(sub[1])
        if not UZAK:
            return self.send_json(200, {"yukle": None})
        if sub[4] == "adres":
            boyut = int(num(body.get("boyut"), "Dosya boyutu gerekli."))
            tur = str(body.get("tur") or "").split(";")[0].strip().lower()
            yer, slot = self.medya_yeri(con, pid, sub[3], tur, boyut, g)
            yol = dosya_adi(yer, tur)
            return self.send_json(200, {"yukle": bulut.yukleme_adresi(yol, tur, boyut), "yol": yol})
        yol = str(body.get("yol") or "")
        bilgi = bulut.dosya(yol) if re.match(r"^[a-z0-9-]+/[a-z0-9_-]+-\d+-[0-9a-f]{6}\.[a-z0-9]+$", yol) else None
        if not bilgi:
            raise ApiError(400, "Yüklenen dosya bulunamadı.")
        tur = str(bilgi.get("contentType") or "").split(";")[0].strip().lower()
        yer, slot = self.medya_yeri(con, pid, sub[3], tur, int(bilgi.get("size") or 0), g)
        if not yol.startswith(yer + "-") or con.execute("SELECT 1 FROM media WHERE path=?", (yol,)).fetchone():
            raise ApiError(400, "Bu dosya bu alana ait değil.")
        if self.basina_bakilir(slot, g):  # dosya sunucudan geçmedi, ilk baytları depodan okunur
            try:
                self.bas_denetle(slot, tur, bulut.dosya_basi(bilgi))
            except (ApiError, bulut.Ulasilamadi) as e:
                self.dosyalari_sil([yol])
                raise e if isinstance(e, ApiError) else ApiError(503, "Dosya denetlenemedi. Birazdan yeniden yükle.")
        return self.medya_yaz(con, pid, slot, yol, tur, int(bilgi["size"]), satir(body.get("ad"), 200), g)
