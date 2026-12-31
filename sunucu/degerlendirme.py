# -*- coding: utf-8 -*-
"""Misafirin değerlendirmesi: fotoğrafları, gönderilmesi, panelde onaylanması ve yayından kalkması. Sitede hangi fotoğrafın görüneceği de burada.

puan tablosundaki satırın üç hali var: taslak=1 dosya yüklendi, daha gönderilmedi (panelde görünmez); taslak=0 ve dahil=0 onay bekliyor; dahil=1 yayında.
Yayındayken misafir değiştiremez. Fotoğrafları media.puan_id ile satıra bağlıdır; sitede yalnızca yayındaki değerlendirmenin seçilmiş (media.secili)
fotoğrafları görünür, yazısı puan.yazi açıksa görünür, notu her zaman ortalamaya girer (listeler.py).
Hiçbir fotoğraf kendiliğinden siteye çıkmaz, ekibinki de: media.secili yalnızca panelde Kaydet'e (secimi_yaz) ya da onaya (onayla) basılınca açılır.
Buradaki işlevler yazar ama kaydetmez: kilidi ve commit'i çağıran taşır."""
import hashlib
import json
from datetime import datetime, timedelta

from .alanlar import clean_tadim
from .ayar import TADIM
from .metin import ApiError, now_iso, satir

YAZI = {"yorum": 3000, "artilar": 1500, "eksiler": 1500}  # alanların en uzun hali
KAPAK = "kapak"  # tek fotoğraf gösterilen alan; ötekilerde birden çok seçilebilir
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


# ---------- fotoğraflar ----------
def yollari(r):
    """Fotoğrafın depodaki dosyaları."""
    return [y for y in (r["path"], r["kucuk"]) if y]


def medya_sec(con, r, secili):
    """Fotoğraf sitede görünsün mü. Kapak tektir: yenisi seçilince önceki bırakılır; bırakılan silinmez, panelde durur."""
    if secili and r["slot"] == KAPAK:
        con.execute("UPDATE media SET secili=0 WHERE place_id=? AND slot=?", (r["place_id"], KAPAK))
    con.execute("UPDATE media SET secili=? WHERE id=?", (1 if secili else 0, r["id"]))


def secimi_yaz(con, pid, secim):
    """Mekan kaydedilirken gelen işaretler, {"fotoğraf no": sitede görünsün mü}; yalnızca değişenler gelir.
    Bu arada silinmiş ya da değerlendirmesi yayından kalkmış fotoğraf atlanır, kayıt onun yüzünden durmaz."""
    if not isinstance(secim, dict) or not all(isinstance(v, bool) for v in secim.values()):
        raise ApiError(400, "Fotoğraf sitede görünsün mü, evet ya da hayır olmalı.")
    olan = {str(r["id"]): r for r in con.execute("SELECT m.* FROM media m LEFT JOIN puan n ON n.id=m.puan_id "
                                                 "WHERE m.place_id=? AND m.slot IN (SELECT key FROM slots) AND (m.puan_id IS NULL OR n.dahil=1)", (pid,))}
    for no, secili in sorted(secim.items(), key=lambda x: x[1]):  # önce bırakılanlar: kapağın yenisi sonda seçilsin
        if no in olan:
            medya_sec(con, olan[no], secili)


def dolu_alanlar(con):
    """{mekan no: sitede fotoğrafı olan alanlar}"""
    out = {}
    for r in con.execute("SELECT DISTINCT m.place_id, m.slot FROM media m LEFT JOIN puan n ON n.id=m.puan_id WHERE m.secili=1 AND (m.puan_id IS NULL OR n.dahil=1)"):
        out.setdefault(r["place_id"], set()).add(r["slot"])
    return out


def onerilen(dosyalar, dolu):
    """Onay ekranına işaretli gelen fotoğrafların numaraları: sitede fotoğrafı olmayan alanlarınkiler, kapakta yalnızca en yenisi."""
    bos = [m for m in dosyalar if m["slot"] not in dolu]
    return [m["id"] for m in bos if m["slot"] != KAPAK] + [m["id"] for m in bos if m["slot"] == KAPAK][-1:]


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
    """Misafir fotoğrafını sildikten sonra: içinde hiç fotoğraf kalmayan taslak da gider."""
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
    """Yayına alır. Onaylayan yazıları düzeltmiş, yazıyı kapatmış (yazi) ya da fotoğrafların bir kısmını seçmiş (dosyalar) olabilir; hiçbirini seçmezse
    yalnızca puanı yayınlanır. Yayındaki değerlendirmede de bunlar değişir, notlar değişmez."""
    if body.get("surum") != surum(r, dosya_nolari(con, r["id"])):
        raise ApiError(409, "Bu değerlendirme az önce değişti. Yeni halini gözden geçir.", "degisti")
    y, now, secilen = yazilar(body, r), now_iso(), body.get("dosyalar")
    dosyalar = con.execute("SELECT * FROM media WHERE puan_id=? ORDER BY id", (r["id"],)).fetchall()
    if secilen is None and not r["dahil"]:
        secilen = onerilen(dosyalar, dolu_alanlar(con).get(r["place_id"], ()))
    if secilen is not None:
        if not isinstance(secilen, list) or not all(type(n) is int for n in secilen):
            raise ApiError(400, "Seçilen fotoğraflar bir numara listesi olmalı.")
        for m in dosyalar:
            medya_sec(con, m, m["id"] in secilen)
    con.execute("UPDATE puan SET burger=?, yorum=?, artilar=?, eksiler=?, yazi=? WHERE id=?",
                (y["burger"], y["yorum"], y["artilar"], y["eksiler"], int(body["yazi"] if isinstance(body.get("yazi"), bool) else r["yazi"]), r["id"]))
    if not r["dahil"]:
        con.execute("UPDATE puan SET dahil=1, onay_user=?, onay_at=? WHERE id=?", (user["id"], now, r["id"]))
        con.execute("UPDATE places SET kaynak='tadim' WHERE id=?", (r["place_id"],))
    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now, r["place_id"]))


def geri_al(con, r):
    """Yayından kaldırır; değerlendirme yeniden onay bekler."""
    con.execute("UPDATE puan SET dahil=0, onay_user=NULL, onay_at='' WHERE id=?", (r["id"],))
    con.execute("UPDATE media SET secili=0 WHERE puan_id=?", (r["id"],))
    if r["dahil"]:
        yayindan_cik(con, r["place_id"])


def sil(con, r):
    """Dosyalarıyla siler; depodan silinecek yolları döner."""
    gidenler = con.execute("SELECT * FROM media WHERE puan_id=?", (r["id"],)).fetchall()
    con.execute("DELETE FROM media WHERE puan_id=?", (r["id"],))
    con.execute("DELETE FROM puan WHERE id=?", (r["id"],))
    if r["dahil"]:
        yayindan_cik(con, r["place_id"])
    return [y for m in gidenler for y in yollari(m)]


def yayindan_cik(con, pid):
    con.execute("UPDATE places SET updated_at=? WHERE id=?", (now_iso(), pid))
    if not con.execute("SELECT 1 FROM puan WHERE place_id=? AND dahil=1", (pid,)).fetchone():
        # geride not kalmadı: AI puanı olan mekan ona döner, puanı hiç olmayan yeni mekan olduğu gibi kalır
        con.execute("UPDATE places SET kaynak='arastirma' WHERE id=? AND EXISTS(SELECT 1 FROM scores WHERE place_id=? AND value>0)", (pid, pid))
