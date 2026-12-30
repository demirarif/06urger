# -*- coding: utf-8 -*-
"""Misafirin değerlendirmesi: dosyaları, gönderilmesi, panelde onaylanması ve yayından kalkması.

puan tablosundaki satırın üç hali var: taslak=1 dosya yüklendi, daha gönderilmedi (panelde görünmez); taslak=0 ve dahil=0 onay bekliyor; dahil=1 yayında.
Yayındayken misafir değiştiremez. Dosyaları media.puan_id ile satıra bağlıdır; notu, yazısı ve dosyaları sitede yalnızca yayındayken görünür (listeler.py).
Buradaki işlevler yazar ama kaydetmez: kilidi ve commit'i çağıran taşır."""
import hashlib
import json
from datetime import datetime, timedelta

from .alanlar import clean_tadim
from .ayar import TADIM
from .metin import ApiError, now_iso, satir

YAZI = {"yorum": 3000, "artilar": 1500, "eksiler": 1500}  # alanların en uzun hali
BAYAT_GUN = 14  # gönderilmeden bu kadar gün duran değerlendirme dosyalarıyla silinir; yoksa kimsenin görmediği dosyalar depoda yer tutar


def kayit(con, pid, g):
    """Misafirin bu mekandaki değerlendirmesi; aynı kod ve ad hep aynı kişidir, yoksa None."""
    return con.execute("SELECT * FROM puan WHERE place_id=? AND kod_id=? AND ad_anahtar=?", (pid, g["kod_id"], g["anahtar"])).fetchone()


def acik_kayit(con, pid, g):
    """kayit() gibi; değerlendirme yayındaysa durur."""
    r = kayit(con, pid, g)
    if r and r["dahil"]:
        raise ApiError(409, "Bu değerlendirme yayında, artık değişmez.")
    return r


def dosya_gelsin(con, pid, g):
    """Misafirin dosyası bu değerlendirmeye yazılır; yoksa taslak açılır. (satırın numarası, silinecek eski dosyalar) döner."""
    r, now = acik_kayit(con, pid, g), now_iso()
    if r:
        con.execute("UPDATE puan SET updated_at=? WHERE id=?", (now, r["id"]))
        return r["id"], []
    eski = bayatlari_sil(con)
    return con.execute("INSERT INTO puan(place_id,kod_id,ad,ad_anahtar,notlar,taslak,created_at,updated_at) VALUES(?,?,?,?,'{}',1,?,?)",
                       (pid, g["kod_id"], g["ad"], g["anahtar"], now, now)).lastrowid, eski


def dosya_gitsin(con, r):
    """Misafir dosyasını sildikten sonra: içinde hiç dosya kalmayan taslak da gider."""
    if r["taslak"] and not dosya_nolari(con, r["id"]):
        con.execute("DELETE FROM puan WHERE id=?", (r["id"],))
    else:
        con.execute("UPDATE puan SET updated_at=? WHERE id=?", (now_iso(), r["id"]))


def bayatlari_sil(con):
    sinir = (datetime.fromisoformat(now_iso()) - timedelta(days=BAYAT_GUN)).isoformat()
    yollar = []
    for r in con.execute("SELECT * FROM puan WHERE taslak=1 AND updated_at<?", (sinir,)).fetchall():
        yollar += sil(con, r)
    return yollar


def yazilar(body, eski=None):
    """Gövdedeki hamburger adı, yorum, artılar ve eksiler; gelmeyen alan eskisi gibi kalır."""
    out = {"burger": satir(body["burger"], 60) if "burger" in body else eski["burger"] or "" if eski else ""}
    for k, uzun in YAZI.items():
        out[k] = str(body[k] or "").replace("\r\n", "\n").strip()[:uzun].strip() if k in body else eski[k] or "" if eski else ""
    return out


def gonder(con, pid, g, body):
    """Misafir onaya gönderir; on kriterin hepsi dolu olmalı. Onay beklerken yeniden gönderilen eskisinin yerine geçer."""
    r, notlar, y, now = acik_kayit(con, pid, g), clean_tadim(body.get("notlar")) or {}, yazilar(body), now_iso()
    bos = [c["label"] for c in TADIM if c["key"] not in notlar]
    if bos:
        raise ApiError(400, "Bütün kriterlere not ver. Boş kalan: %s." % ", ".join(bos))
    if not r:
        con.execute("INSERT INTO puan(place_id,kod_id,ad,ad_anahtar,notlar,burger,yorum,artilar,eksiler,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                    (pid, g["kod_id"], g["ad"], g["anahtar"], json.dumps(notlar), y["burger"], y["yorum"], y["artilar"], y["eksiler"], now, now))
    else:
        con.execute("UPDATE puan SET ad=?, notlar=?, burger=?, yorum=?, artilar=?, eksiler=?, taslak=0, updated_at=? WHERE id=?",
                    (g["ad"], json.dumps(notlar), y["burger"], y["yorum"], y["artilar"], y["eksiler"], now, r["id"]))


# ---------- panel ----------
def dosya_nolari(con, no):
    return [x["id"] for x in con.execute("SELECT id FROM media WHERE puan_id=? ORDER BY id", (no,))]


def surum(r, dosyalar):
    """Değerlendirmenin o andaki içeriğinin özeti. Panel onaylarken gördüğünün özetini geri yollar: arada değişeni kimse görmeden yayınlamasın."""
    return hashlib.sha1(json.dumps([r["notlar"], r["burger"], r["yorum"], r["artilar"], r["eksiler"], dosyalar]).encode("utf-8")).hexdigest()[:12]


def onayla(con, r, user, body):
    """Yayına alır; onaylayan yazıları düzeltmiş olabilir. Yayındaki değerlendirmede yalnızca yazılar değişir."""
    if body.get("surum") != surum(r, dosya_nolari(con, r["id"])):
        raise ApiError(409, "Bu değerlendirme az önce değişti. Yeni halini gözden geçir.", "degisti")
    y, now = yazilar(body, r), now_iso()
    con.execute("UPDATE puan SET burger=?, yorum=?, artilar=?, eksiler=? WHERE id=?", (y["burger"], y["yorum"], y["artilar"], y["eksiler"], r["id"]))
    if not r["dahil"]:
        con.execute("UPDATE puan SET dahil=1, onay_user=?, onay_at=? WHERE id=?", (user["id"], now, r["id"]))
        con.execute("UPDATE places SET kaynak='tadim' WHERE id=?", (r["place_id"],))
    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, r["place_id"]))


def geri_al(con, r):
    """Yayından kaldırır; değerlendirme yeniden onay bekler."""
    con.execute("UPDATE puan SET dahil=0, onay_user=NULL, onay_at='' WHERE id=?", (r["id"],))
    if r["dahil"]:
        yayindan_cik(con, r["place_id"])


def sil(con, r):
    """Dosyalarıyla siler; depodan silinecek yolları döner."""
    yollar = [x["path"] for x in con.execute("SELECT path FROM media WHERE puan_id=?", (r["id"],))]
    con.execute("DELETE FROM media WHERE puan_id=?", (r["id"],))
    con.execute("DELETE FROM puan WHERE id=?", (r["id"],))
    if r["dahil"]:
        yayindan_cik(con, r["place_id"])
    return yollar


def yayindan_cik(con, pid):
    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), pid))
    if not con.execute("SELECT 1 FROM puan WHERE place_id=? AND dahil=1", (pid,)).fetchone():
        # geride not kalmadı: AI puanı olan mekan ona döner, puanı hiç olmayan yeni mekan olduğu gibi kalır
        con.execute("UPDATE places SET kaynak='arastirma' WHERE id=? AND EXISTS(SELECT 1 FROM scores WHERE place_id=? AND value>0)", (pid, pid))
