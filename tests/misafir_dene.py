# -*- coding: utf-8 -*-
"""Misafirin değerlendirmesini baştan sona dener: python tests/misafir_dene.py
Dosya yükleme, onaya gönderme, iki hesabın onayı, sitede görünme, kilit, yayından kaldırma, silme.
Kendi geçici verisini kurar ve siler; gerçek data/ klasörüne dokunmaz. 8673 kapısını kullanır."""
import http.client
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
sys.path.insert(0, ROOT)
sys.stdout.reconfigure(encoding="utf-8")
import server  # noqa: E402

PORT, veri, hata, sayac = 8673, tempfile.mkdtemp(prefix="06urger-misafir-"), [], [0]
JPG, PNG, MP4 = b"\xff\xd8\xff\xe0" + b"0" * 60, b"\x89PNG\r\n\x1a\n" + b"0" * 60, b"\0\0\0\x18ftypmp42" + b"0" * 60


def bekle(ad, kosul, ek=""):
    sayac[0] += 1
    if not kosul:
        hata.append(ad)
        print("HATA", ad, str(ek)[:400])


class Tarayici:
    def __init__(self):
        self.cerez = {}

    def __call__(self, m, yol, govde=None, tur=None, boy=None):
        h = {"X-Requested-With": "06urger"}
        if self.cerez:
            h["Cookie"] = "; ".join("%s=%s" % x for x in self.cerez.items())
        if tur:
            h["Content-Type"] = tur
        if boy:
            h["Content-Length"] = str(boy)
        c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=15)
        c.request(m, yol, govde if isinstance(govde, bytes) else json.dumps(govde).encode() if govde is not None else None, h)
        r = c.getresponse()
        v = r.read()
        for k, x in r.getheaders():
            if k.lower() == "set-cookie":
                ad, d = x.split(";")[0].split("=", 1)
                self.cerez[ad] = d
        try:
            return r.status, json.loads(v)
        except ValueError:
            return r.status, v


server.veri_klasoru(veri)
con = server.db()
server.hesap_ac(con, "arifd", "deneme-1234", "Arif D", "sahip")
server.hesap_ac(con, "ugurd", "deneme-1234", "Uğur D", "ekip")
for k in ("cheddar1111", "tursu2222"):
    con.execute("INSERT INTO misafir_kod(kod, created_at) VALUES(?, 'x')", (k,))
con.commit()
con.close()
p = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py"), "--port", str(PORT), "--data", veri],
                     env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
try:
    for _ in range(80):
        try:
            Tarayici()("GET", "/robots.txt")
            break
        except OSError:
            time.sleep(0.1)
    con = sqlite3.connect(os.path.join(veri, "06urger.db"))
    arif, ugur, ali, veli, ziyaretci = Tarayici(), Tarayici(), Tarayici(), Tarayici(), Tarayici()
    arif("POST", "/api/admin/login", {"username": "arifd", "password": "deneme-1234"})
    ugur("POST", "/api/admin/login", {"username": "ugurd", "password": "deneme-1234"})
    ali("POST", "/api/misafir/giris", {"kod": "cheddar1111", "ad": "Ali Can"})
    veli("POST", "/api/misafir/giris", {"kod": "cheddar1111", "ad": "Veli"})

    def site(slug="fourway"):
        d = ziyaretci("GET", "/api/public/benchmark")[1]
        return next(x for x in d["places"] if x["slug"] == slug), d

    def benim(kim, no):
        return next(x["benim"] for x in kim("GET", "/api/misafir/mekanlar")[1]["places"] if x["id"] == no)

    def gelen(kim=arif):
        return kim("GET", "/api/admin/puan")[1]["puanlar"]

    def mekan(no, kim=arif):
        return next(x for x in kim("GET", "/api/admin/overview")[1]["places"] if x["id"] == no)

    ILK, liste = site()
    no, tadim = ILK["id"], liste["tadim"]
    YER = "/api/misafir/places/%d/media/" % no
    tam = {c["key"]: 9 for c in tadim}

    def yolla(kim, alan, govde, tur, boy=None):
        return kim("PUT", YER + alan, govde, tur, boy)

    # ---- yükleme: tür, boy, yer
    bekle("girmeyen yukleyemez", yolla(ziyaretci, "kapak", JPG, "image/jpeg")[0] == 401 and ziyaretci("DELETE", "/api/misafir/media/1", {})[0] == 401)
    bekle("logo ve mekan bilgisi misafire kapali", yolla(ali, "logo", PNG, "image/png")[0] == 404 and yolla(ali, "yok", JPG, "image/jpeg")[0] == 404
          and ali("PUT", "/api/misafir/places/%d" % no, {"name": "X"})[0] == 404 and ali("PUT", "/api/admin/places/%d" % no, {"name": "X"})[0] == 401)
    bekle("tur ve alan uymali", [yolla(ali, a, g, t)[0] for a, g, t in (("kapak", MP4, "video/mp4"), ("giris_video", JPG, "image/jpeg"), ("kapak", b"<svg/>", "image/svg+xml"),
                                                                         ("kapak", b"<html>", "text/html"), ("kapak", b"", "image/jpeg"))] == [400] * 5)
    s, v = yolla(ali, "kapak", b"ftypheic" * 8, "image/jpeg")
    bekle("acilmayan foto geri cevrilir", s == 400 and v == {"error": "Dosya açılamadı. Fotoğraf JPEG, PNG ya da WebP olmalı.", "kod": "dosya"}, v)
    s, v = yolla(ali, "giris_video", b"", "video/mp4", 200 * 1024 * 1024 + 1)
    bekle("cok buyuk dosya", s == 413 and v == {"error": "Dosya çok büyük (en fazla 200 MB).", "kod": "dosya"}, v)
    bekle("geri cevrilenlerden iz kalmaz", benim(ali, no) is None and con.execute("SELECT COUNT(*) FROM puan").fetchone()[0] == 0
          and not [f for _, _, fs in os.walk(os.path.join(veri, "uploads")) for f in fs])
    bekle("adres once sorulur", ali("POST", YER + "kapak/adres", {"tur": "image/jpeg", "boyut": 10}) == (200, {"yukle": None}))
    s, v = yolla(ali, "kapak", JPG, "image/jpeg")
    kapak = v["media"]
    bekle("foto yuklendi", s == 201 and set(kapak) == {"id", "slot", "slot_label", "kind", "url", "mime"} and ali("GET", kapak["url"])[0] == 200, v)
    s, v = yolla(ali, "giris_video", MP4, "video/mp4")
    b = benim(ali, no)
    bekle("taslak acildi", b["durum"] == "taslak" and [m["slot"] for m in b["media"]] == ["kapak", "giris_video"] and b["notlar"] == {}, b)
    bekle("taslak panelde ve sitede yok", gelen() == [] and mekan(no)["puanlar"] == [] and mekan(no)["media"] == [] and site()[0]["media"] == [] and site()[0] == ILK)
    bekle("baskasinin dosyasi", benim(veli, no) is None and veli("DELETE", "/api/misafir/media/%d" % kapak["id"], {})[0] == 404)
    for i in range(4):
        s, v = yolla(ali, "kapak", PNG, "image/png")
    fazla = yolla(ali, "kapak", PNG, "image/png")
    bekle("alan basina en cok bes dosya", s == 201 and fazla[0] == 409 and len(benim(ali, no)["media"]) == 6, fazla)
    for m in [m for m in benim(ali, no)["media"] if m["slot"] == "kapak"][1:]:
        s, v = ali("DELETE", "/api/misafir/media/%d" % m["id"], {})
    bekle("kendi dosyasini siler", s == 200 and [m["slot"] for m in v["benim"]["media"]] == ["kapak", "giris_video"] and ali("GET", m["url"])[0] == 404, v)
    # telefon iki dosyayı birden yollar: biri ötekinin yerine yazılmaz, sınır aşılmaz
    gelen_d = {}
    islem = [threading.Thread(target=lambda i=i: gelen_d.update({i: yolla(ali, "mekan", JPG + bytes([65 + i]) * 9, "image/jpeg")})) for i in range(8)]
    for t in islem:
        t.start()
    for t in islem:
        t.join()
    girdi = {i: v["media"] for i, (s, v) in gelen_d.items() if s == 201}
    bekle("ayni anda gelen dosyalar karismaz", sorted(s for s, _ in gelen_d.values()) == [201] * 5 + [409] * 3 and len({m["url"] for m in girdi.values()}) == 5
          and all(ali("GET", m["url"])[1] == JPG + bytes([65 + i]) * 9 for i, m in girdi.items()), gelen_d)
    for m in girdi.values():
        ali("DELETE", "/api/misafir/media/%d" % m["id"], {})
    bekle("geri cevrilen dosya depoda kalmaz", len([f for _, _, fs in os.walk(os.path.join(veri, "uploads")) for f in fs]) == 2)
    s, v = yolla(veli, "menu", PNG, "image/png")
    s, v = veli("DELETE", "/api/misafir/media/%d" % v["media"]["id"], {})
    bekle("bosalan taslak gider", s == 200 and v == {"benim": None} and con.execute("SELECT COUNT(*) FROM puan").fetchone()[0] == 1, v)

    # ---- gönderme
    s, v = ali("PUT", "/api/misafir/puan/%d" % no, {"notlar": dict(tam, kofte=None), "yorum": "x"})
    bekle("not eksikken gonderilmez", s == 400 and "Köfte" in v["error"] and benim(ali, no)["durum"] == "taslak", v)
    GOVDE = {"notlar": tam, "burger": "Prime  Burger", "yorum": "Köfte sulu.\r\nEkmek taze.", "artilar": "Köfte\nEkmek", "eksiler": "Bekleme"}
    s, v = ali("PUT", "/api/misafir/puan/%d" % no, GOVDE)
    b = v["benim"]
    bekle("gonderildi", s == 200 and b["durum"] == "bekliyor" and b["puan"] == 90.0 and b["burger"] == "Prime Burger" and b["yorum"] == "Köfte sulu.\nEkmek taze."
          and b["artilar"] == "Köfte\nEkmek" and b["eksiler"] == "Bekleme" and len(b["media"]) == 2, v)
    bekle("siteye yansimaz", site()[0] == ILK)

    # ---- iki hesaba da düşer; adı yalnızca sahip görür
    x, y = gelen(arif)[0], gelen(ugur)[0]
    bekle("iki hesaba duser", x["ad"] == "Ali Can" and y["ad"] == "Misafir" and {k: x[k] for k in x if k != "ad"} == {k: y[k] for k in y if k != "ad"}, (x, y))
    bekle("onay ekraninin alanlari", (x["mekan"], x["dahil"], x["puan"], x["sonuc"], x["yorum"], x["onaylayan"], len(x["media"])) == ("Fourway", False, 90.0, 90.0, b["yorum"], "", 2), x)
    bekle("ekibin gordugunde ad yok", "Ali" not in json.dumps([gelen(ugur), ugur("GET", "/api/admin/overview")[1]], ensure_ascii=False))
    bekle("panoda bekler", [(n["tur"], n["dahil"]) for n in mekan(no, ugur)["puanlar"]] == [("misafir", False)] and mekan(no)["total"] == ILK["total"])
    bekle("misafir onaylayamaz", ali("GET", "/api/admin/puan")[0] == 401 and ali("PUT", "/api/admin/puan/%d" % x["id"], {"dahil": True, "surum": x["surum"]})[0] == 401)

    # ---- onay: görülmeyen değişiklik yayınlanmaz
    ONAY = "/api/admin/puan/%d" % x["id"]
    bekle("onay govdesi", ugur("PUT", ONAY, {})[0] == 400 and ugur("PUT", ONAY, {"dahil": 1})[0] == 400 and ugur("PUT", ONAY, {"dahil": True})[0] == 409 and ugur("PUT", "/api/admin/puan/999", {"dahil": True})[0] == 404)
    ali("PUT", "/api/misafir/puan/%d" % no, dict(GOVDE, yorum="Fikrimi değiştirdim."))
    s, v = ugur("PUT", ONAY, {"dahil": True, "surum": x["surum"]})
    bekle("arada degisen onaylanmaz", s == 409 and v["kod"] == "degisti" and gelen()[0]["dahil"] is False, v)
    eski = gelen()[0]["surum"]
    yolla(ali, "kesit", JPG, "image/jpeg")
    bekle("sonradan eklenen dosya da gorulmeli", ugur("PUT", ONAY, {"dahil": True, "surum": eski})[0] == 409)
    y = gelen(ugur)[0]
    s, v = ugur("PUT", ONAY, {"dahil": True, "surum": y["surum"], "yorum": "Köfte sulu, ekmek taze."})
    q, d = site()
    bekle("ekip de onaylar", s == 200 and v["place"]["tattik"] is True and v["place"]["kaynak"] == "tadim" and gelen()[0]["onaylayan"] == "Uğur D" and gelen()[0]["onay_tarihi"], v)
    bekle("sitede degerlendirildi", q["kaynak"] == "tadim" and q["total"] == 90.0 and q["tadim"] == {k: 9.0 for k in tam} and d["stats"]["tasted"] == 1 and q["rank"] == 1, (q["total"], q["rank"]))
    bekle("yazisi ve dosyalari sitede", (q["notlar"], q["artilar"], q["eksiler"]) == ("Köfte sulu, ekmek taze.", "Köfte\nEkmek", "Bekleme")
          and sorted(m["slot"] for m in q["media"]) == ["giris_video", "kapak", "kesit"] and q["cover"]["url"] == kapak["url"], q["media"])
    bekle("hamburger listesinde", d["burgerler"] == [{"ad": "Prime Burger", "place": "Fourway", "slug": "fourway", "puan": 90.0, "kisi": 1}], d["burgerler"])
    bekle("sitede misafirin adi yok", "Ali" not in json.dumps(d, ensure_ascii=False) and "puan_id" not in json.dumps(d))
    pm = mekan(no)
    bekle("ekibin kendi alanlari bos kalir", (pm["notlar"], pm["artilar"], pm["eksiler"]) == ("", "", "") and pm["yayin"] == {k: q[k] for k in ("notlar", "artilar", "eksiler")} and pm["missing"] == ["isirik_video"], pm["yayin"])

    # ---- yayındayken kilitli
    bekle("yayindaki kilitli", ali("PUT", "/api/misafir/puan/%d" % no, GOVDE)[0] == 409 and yolla(ali, "mekan", JPG, "image/jpeg")[0] == 409
          and ali("DELETE", "/api/misafir/media/%d" % kapak["id"], {})[0] == 409 and benim(ali, no)["durum"] == "yayinda" and site()[0] == q)

    # ---- ekibin kendi değerlendirmesiyle birlikte
    s, v = arif("PUT", "/api/admin/places/%d/media/kapak" % no, PNG, "image/png")
    arif("PUT", "/api/admin/places/%d" % no, {"tadim": {k: 7 for k in tam}, "notlar": "Bizim yorumumuz.", "artilar": "Sos"})
    q2 = site()[0]
    bekle("ortalama ve yazilar birlesir", q2["total"] == 80.0 and q2["notlar"] == "Bizim yorumumuz.\n\nKöfte sulu, ekmek taze." and q2["artilar"] == "Sos\nKöfte\nEkmek", (q2["total"], q2["notlar"]))
    bekle("ekibin kapagi one gecer", q2["cover"]["url"] == v["media"]["url"] and len(q2["media"]) == 4, q2["cover"])
    bekle("onayda sonuc ortalamadir", gelen()[0]["sonuc"] == 80.0 and gelen()[0]["puan"] == 90.0)

    # ---- yayındayken yazı düzeltme, yayından kaldırma
    y = gelen()[0]
    s, v = arif("PUT", ONAY, {"dahil": True, "surum": y["surum"], "eksiler": "", "burger": "Prime"})
    bekle("yayindayken yazi duzeltilir", s == 200 and site()[0]["eksiler"] == "" and gelen()[0]["onaylayan"] == "Uğur D" and gelen()[0]["burger"] == "Prime", v)
    s, v = ugur("PUT", ONAY, {"dahil": False})
    q3 = site()[0]
    bekle("yayindan kalkti", s == 200 and q3["total"] == 70.0 and q3["notlar"] == "Bizim yorumumuz." and [m["slot"] for m in q3["media"]] == ["kapak"] and q3["kaynak"] == "tadim" and benim(ali, no)["durum"] == "bekliyor", q3)
    arif("PUT", "/api/admin/places/%d" % no, {"tadim": None, "notlar": "", "artilar": ""})
    arif("DELETE", "/api/admin/media/%d" % mekan(no)["media"][0]["id"])
    arif("PUT", ONAY, {"dahil": True, "surum": gelen()[0]["surum"]})
    arif("PUT", ONAY, {"dahil": False})
    q4 = site()[0]
    bekle("geride not kalmayinca AI puanina doner", {k: q4[k] for k in q4 if k != "updated_at"} == {k: ILK[k] for k in ILK if k != "updated_at"}, q4)

    # ---- panelden dosya silme ve değerlendirmeyi dosyalarıyla silme
    x = gelen(ugur)[0]
    kesit = next(m for m in x["media"] if m["slot"] == "kesit")
    s, v = ugur("DELETE", "/api/admin/media/%d" % kesit["id"])
    bekle("tek dosya silinir", s == 200 and ali("GET", kesit["url"])[0] == 404 and [m["slot"] for m in gelen()[0]["media"]] == ["kapak", "giris_video"] and gelen()[0]["surum"] != x["surum"])
    arif("PUT", ONAY, {"dahil": True, "surum": gelen()[0]["surum"]})
    s, v = ugur("DELETE", ONAY)
    q5 = site()[0]
    bekle("degerlendirme dosyalariyla silinir", s == 200 and gelen() == [] and benim(ali, no) is None and ali("GET", kapak["url"])[0] == 404 and q5["total"] == ILK["total"] and q5["media"] == []
          and con.execute("SELECT COUNT(*) FROM media").fetchone()[0] == 0 and ugur("DELETE", ONAY)[0] == 404, v)
    bekle("silinince yeniden baslanir", ali("PUT", "/api/misafir/puan/%d" % no, GOVDE)[0] == 200 and gelen()[0]["media"] == [] and gelen()[0]["dahil"] is False)

    # ---- gönderilmeyen eski taslak, yeni bir taslak açılınca dosyasıyla gider; gönderilmiş olana dokunulmaz
    s, v = yolla(veli, "menu", PNG, "image/png")
    u = v["media"]["url"]
    con.execute("UPDATE puan SET updated_at='2026-01-01T00:00:00'")
    con.commit()
    baska = next(x["id"] for x in liste["places"] if x["id"] != no)
    s, v = ali("PUT", "/api/misafir/places/%d/media/kapak" % baska, JPG, "image/jpeg")
    bekle("eski taslak temizlenir", s == 201 and benim(veli, no) is None and ali("GET", u)[0] == 404 and len(gelen()) == 1, v)

    # ---- kod: gönderilmemiş taslak sayılmaz ve kodla birlikte silinir; gönderilmiş değerlendirmesi olan kod silinmez
    kid = arif("POST", "/api/admin/misafir/kod", {"kod": "dostlar3333"})[1]["kod"]["id"]
    ece = Tarayici()
    ece("POST", "/api/misafir/giris", {"kod": "dostlar3333", "ad": "Ece"})
    u = yolla(ece, "menu", PNG, "image/png")[1]["media"]["url"]
    kodlar = {k["kod"]: k for k in arif("GET", "/api/admin/misafir")[1]["kodlar"]}
    bekle("taslak sayilmaz", kodlar["dostlar3333"]["puan_sayisi"] == 0 and kodlar["dostlar3333"]["kullananlar"] == ["Ece"] and kodlar["cheddar1111"]["puan_sayisi"] == 1, kodlar)
    bekle("kod taslagiyla silinir", arif("DELETE", "/api/admin/misafir/kod/%d" % kid, {})[0] == 200 and ali("GET", u)[0] == 404
          and con.execute("SELECT COUNT(*) FROM puan WHERE kod_id=?", (kid,)).fetchone()[0] == 0 and ece("GET", "/api/misafir/mekanlar")[0] == 401)
    bekle("gonderilmisi olan kod silinmez", arif("DELETE", "/api/admin/misafir/kod/%d" % kodlar["cheddar1111"]["id"], {})[0] == 409 and len(gelen()) == 1)

    # ---- mekan silinince değerlendirmesi ve dosyaları da gider
    url = v["media"]["url"]
    s, _ = arif("DELETE", "/api/admin/places/%d" % baska)
    bekle("mekanla birlikte silinir", s == 200 and ali("GET", url)[0] == 404 and con.execute("SELECT COUNT(*) FROM puan WHERE place_id=?", (baska,)).fetchone()[0] == 0)
    con.close()
finally:
    p.terminate()
    p.wait()
    shutil.rmtree(veri, ignore_errors=True)

print("%d denetim, %d hata" % (sayac[0], len(hata)))
sys.exit(1 if hata else 0)
