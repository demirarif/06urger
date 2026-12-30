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
from .ayar import MAX_UPLOAD, UZAK
from .metin import ApiError, now_iso, num, satir
from .veritabani import WRITE_LOCK

MIME_EXT = {
    "image/jpeg": ("jpg", "photo"), "image/png": ("png", "photo"), "image/webp": ("webp", "photo"),
    "video/mp4": ("mp4", "video"), "video/quicktime": ("mov", "video"), "video/webm": ("webm", "video"),
}


class Medya:
    """Fotoğraf ve video: denetim, yükleme, kayıt, silme."""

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
        folder = os.path.join(ayar.UPLOADS, slug)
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

    def depo_yuklemesi(self, con, sub):
        """POST places/<no>/media/<alan>/adres, sonra /tamam: tarayıcı dosyayı doğrudan depoya yükler"""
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
