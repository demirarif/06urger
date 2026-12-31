# -*- coding: utf-8 -*-
"""Misafirin değerlendirmesini baştan sona dener: python tests/misafir_dene.py
Fotoğraf yükleme, onaya gönderme, iki hesabın onayı, fotoğraf seçimi, ağırlıklı ortalama, sitede görünme, kilit, yayından kaldırma, silme.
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
sys.path[:0] = [ROOT, os.path.join(ROOT, "tests")]
sys.stdout.reconfigure(encoding="utf-8")
import server  # noqa: E402
from foto import ac, foto  # noqa: E402

PORT, veri, hata, sayac = 8673, tempfile.mkdtemp(prefix="06urger-misafir-"), [], [0]
JPG, PNG, MP4, BUYUK = foto(), foto("PNG"), b"\0\0\0\x18ftypmp42" + b"0" * 60, foto(boy=(2400, 1800))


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

    def depoda():
        return [f for _, _, fs in os.walk(os.path.join(veri, "uploads")) for f in fs]

    ILK, liste = site()
    no, tadim = ILK["id"], liste["tadim"]
    YER = "/api/misafir/places/%d/media/" % no
    tam = {c["key"]: 9 for c in tadim}

    def yolla(kim, alan, govde, tur="image/jpeg", boy=None):
        return kim("PUT", YER + alan, govde, tur, boy)

    # ---- yükleme: tür, boy, yer
    bekle("girmeyen yukleyemez", yolla(ziyaretci, "kapak", JPG, "image/jpeg")[0] == 401 and ziyaretci("DELETE", "/api/misafir/media/1", {})[0] == 401)
    bekle("logo ve mekan bilgisi misafire kapali", yolla(ali, "logo", PNG, "image/png")[0] == 404 and yolla(ali, "yok", JPG, "image/jpeg")[0] == 404
          and ali("PUT", "/api/misafir/places/%d" % no, {"name": "X"})[0] == 404 and ali("PUT", "/api/admin/places/%d" % no, {"name": "X"})[0] == 401)
    bekle("yalniz fotograf alinir", [yolla(ali, "kapak", g, t)[0] for g, t in ((MP4, "video/mp4"), (b"<svg/>", "image/svg+xml"), (b"<html>", "text/html"), (b"", "image/jpeg"))] == [400] * 4)
    s, v = yolla(ali, "kapak", b"ftypheic" * 8)
    bekle("acilmayan foto geri cevrilir", s == 400 and v == {"error": "Dosya açılamadı. Fotoğraf JPEG, PNG ya da WebP olmalı.", "kod": "dosya"}, v)
    bekle("video alani kalmadi", [yolla(ali, a, JPG)[0] for a in ("giris_video", "isirik_video", "yapim_video")] == [404] * 3
          and [x["key"] for x in ali("GET", "/api/misafir/mekanlar")[1]["slots"]] == ["kapak", "kesit", "menu", "mekan"])
    cok = {"error": "Dosya çok büyük (en fazla 4 MB).", "kod": "dosya"}
    bekle("cok buyuk dosya", yolla(ali, "kapak", b"0" * (4 * 1024 * 1024 + 1)) == (413, cok) and yolla(ali, "kapak", b"", boy=200 * 1024 * 1024) == (413, cok))
    bekle("geri cevrilenlerden iz kalmaz", benim(ali, no) is None and con.execute("SELECT COUNT(*) FROM puan").fetchone()[0] == 0 and not depoda())
    s, v = yolla(ali, "kapak", BUYUK)
    kapak = v["media"]
    bekle("foto yuklendi", s == 201 and set(kapak) == {"id", "slot", "slot_label", "url", "kucuk"} and kapak["url"].endswith(".webp") and kapak["kucuk"] == kapak["url"][:-5] + "-k.webp"
          and [(r.format, r.size) for r in (ac(ali("GET", kapak[k])[1]) for k in ("url", "kucuk"))] == [("WEBP", (2000, 1500)), ("WEBP", (1200, 900))] and len(depoda()) == 2, v)
    s, v = yolla(ali, "menu", PNG, "image/png")
    bekle("kucuk fotonun tek boyu var", s == 201 and v["media"]["url"] == v["media"]["kucuk"] and ac(ali("GET", v["media"]["url"])[1]).size == (60, 75) and len(depoda()) == 3, v)
    b = benim(ali, no)
    bekle("taslak acildi", b["durum"] == "taslak" and [m["slot"] for m in b["media"]] == ["kapak", "menu"] and b["notlar"] == {}, b)
    bekle("taslak panelde ve sitede yok", gelen() == [] and mekan(no)["puanlar"] == [] and mekan(no)["media"] == [] and site()[0]["media"] == [] and site()[0] == ILK)
    bekle("baskasinin dosyasi", benim(veli, no) is None and veli("DELETE", "/api/misafir/media/%d" % kapak["id"], {})[0] == 404)
    for i in range(4):
        s, v = yolla(ali, "kapak", PNG, "image/png")
    fazla = yolla(ali, "kapak", PNG, "image/png")
    bekle("alan basina en cok bes dosya", s == 201 and fazla[0] == 409 and len(benim(ali, no)["media"]) == 6, fazla)
    for m in [m for m in benim(ali, no)["media"] if m["slot"] == "kapak"][1:]:
        s, v = ali("DELETE", "/api/misafir/media/%d" % m["id"], {})
    bekle("kendi dosyasini siler", s == 200 and [m["slot"] for m in v["benim"]["media"]] == ["kapak", "menu"] and ali("GET", m["url"])[0] == 404 and len(depoda()) == 3, v)
    # telefon iki dosyayı birden yollar: biri ötekinin yerine yazılmaz, sınır aşılmaz
    gelen_d = {}
    islem = [threading.Thread(target=lambda i=i: gelen_d.update({i: yolla(ali, "mekan", foto(boy=(60 + i, 80)))})) for i in range(8)]
    for t in islem:
        t.start()
    for t in islem:
        t.join()
    girdi = {i: v["media"] for i, (s, v) in gelen_d.items() if s == 201}
    bekle("ayni anda gelen dosyalar karismaz", sorted(s for s, _ in gelen_d.values()) == [201] * 5 + [409] * 3 and len({m["url"] for m in girdi.values()}) == 5
          and all(ac(ali("GET", m["url"])[1]).size == (60 + i, 80) for i, m in girdi.items()), gelen_d)
    for m in girdi.values():
        ali("DELETE", "/api/misafir/media/%d" % m["id"], {})
    bekle("geri cevrilen dosya depoda kalmaz", len(depoda()) == 3)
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
    bekle("onay ekraninin alanlari", (x["mekan"], x["dahil"], x["puan"], x["sonuc"], x["yorum"], x["yazi"], x["onaylayan"], [m["secili"] for m in x["media"]])
          == ("Fourway", False, 90.0, 90.0, b["yorum"], True, "", [True, True]), x)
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
    yolla(ali, "kesit", JPG)
    bekle("sonradan eklenen dosya da gorulmeli", ugur("PUT", ONAY, {"dahil": True, "surum": eski})[0] == 409)
    y = gelen(ugur)[0]
    s, v = ugur("PUT", ONAY, {"dahil": True, "surum": y["surum"], "yorum": "Köfte sulu, ekmek taze."})
    q, d = site()
    bekle("ekip de onaylar", s == 200 and v["place"]["tattik"] is True and v["place"]["kaynak"] == "tadim" and gelen()[0]["onaylayan"] == "Uğur D" and gelen()[0]["onay_tarihi"], v)
    bekle("sitede degerlendirildi", q["kaynak"] == "tadim" and q["total"] == 90.0 and q["tadim"] == {k: 9.0 for k in tam} and d["stats"]["tasted"] == 1 and q["rank"] == 1, (q["total"], q["rank"]))
    bekle("yazisi ve dosyalari sitede", (q["notlar"], q["artilar"], q["eksiler"]) == ("Köfte sulu, ekmek taze.", "Köfte\nEkmek", "Bekleme")
          and sorted(m["slot"] for m in q["media"]) == ["kapak", "kesit", "menu"] and q["cover"] == {"url": kapak["url"], "kucuk": kapak["kucuk"]}, q["media"])
    bekle("hamburger listesinde", d["burgerler"] == [{"ad": "Prime Burger", "place": "Fourway", "slug": "fourway", "puan": 90.0, "kisi": 1}], d["burgerler"])
    bekle("sitede misafirin adi yok", "Ali" not in json.dumps(d, ensure_ascii=False) and "puan_id" not in json.dumps(d) and "secili" not in json.dumps(d))
    pm = mekan(no)
    bekle("ekibin kendi alanlari bos kalir", (pm["notlar"], pm["artilar"], pm["eksiler"]) == ("", "", "") and pm["yayin"] == {k: q[k] for k in ("notlar", "artilar", "eksiler")} and pm["missing"] == [], pm["yayin"])
    bekle("fotografin sahibi panelde", {m["ad"] for m in pm["media"]} == {"Ali Can"} and {m["ad"] for m in mekan(no, ugur)["media"]} == {"Misafir"} and all(m["secili"] for m in pm["media"]), pm["media"])

    # ---- yayındayken kilitli
    bekle("yayindaki kilitli", ali("PUT", "/api/misafir/puan/%d" % no, GOVDE)[0] == 409 and yolla(ali, "mekan", JPG)[0] == 409
          and ali("DELETE", "/api/misafir/media/%d" % kapak["id"], {})[0] == 409 and benim(ali, no)["durum"] == "yayinda" and site()[0] == q)

    # ---- ekibin kendi değerlendirmesiyle birlikte
    s, v = arif("PUT", "/api/admin/places/%d/media/kapak" % no, PNG, "image/png")
    bekle("yuklenen fotograf kaydedilmeden sitede yok", s == 201 and site()[0] == q and [(m["id"], m["secili"]) for m in mekan(no)["media"] if m["slot"] == "kapak"] == [(v["media"]["id"], False), (kapak["id"], True)], v)
    arif("PUT", "/api/admin/places/%d" % no, {"tadim": {k: 7 for k in tam}, "notlar": "Bizim yorumumuz.", "artilar": "Sos", "medya": {str(v["media"]["id"]): True, str(kapak["id"]): False}})
    q2 = site()[0]
    bekle("agirlikli ortalama ve yazilar birlesir", q2["total"] == 78.0 and q2["notlar"] == "Bizim yorumumuz.\n\nKöfte sulu, ekmek taze." and q2["artilar"] == "Sos\nKöfte\nEkmek", (q2["total"], q2["notlar"]))
    bekle("ekibin yeni kapagi gosterilir, misafirinki panelde kalir", q2["cover"]["url"] == v["media"]["url"] and sorted(m["slot"] for m in q2["media"]) == ["kapak", "kesit", "menu"]
          and [(m["ad"], m["secili"]) for m in mekan(no)["media"] if m["slot"] == "kapak"] == [("Arif D", True), ("Ali Can", False)] and ali("GET", kapak["url"])[0] == 200, q2["cover"])
    bekle("onayda sonuc agirlikli ortalamadir", gelen()[0]["sonuc"] == 78.0 and gelen()[0]["puan"] == 90.0)

    # ---- yayındayken yazı düzeltme, yayından kaldırma
    y = gelen()[0]
    s, v = arif("PUT", ONAY, {"dahil": True, "surum": y["surum"], "eksiler": "", "burger": "Prime"})
    bekle("yayindayken yazi duzeltilir", s == 200 and site()[0]["eksiler"] == "" and gelen()[0]["onaylayan"] == "Uğur D" and gelen()[0]["burger"] == "Prime", v)
    s, v = ugur("PUT", ONAY, {"dahil": False})
    q3 = site()[0]
    bekle("yayindan kalkti", s == 200 and q3["total"] == 70.0 and not any(m["secili"] for m in mekan(no)["media"] if m["ad"] == "Ali Can") and q3["notlar"] == "Bizim yorumumuz." and [m["slot"] for m in q3["media"]] == ["kapak"] and q3["kaynak"] == "tadim" and benim(ali, no)["durum"] == "bekliyor", q3)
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
    bekle("tek dosya silinir", s == 200 and ali("GET", kesit["url"])[0] == 404 and [m["slot"] for m in gelen()[0]["media"]] == ["kapak", "menu"] and gelen()[0]["surum"] != x["surum"])
    arif("PUT", ONAY, {"dahil": True, "surum": gelen()[0]["surum"]})
    s, v = ugur("DELETE", ONAY)
    q5 = site()[0]
    bekle("degerlendirme dosyalariyla silinir", s == 200 and gelen() == [] and benim(ali, no) is None and not depoda() and q5["total"] == ILK["total"] and q5["media"] == []
          and con.execute("SELECT COUNT(*) FROM media").fetchone()[0] == 0 and ugur("DELETE", ONAY)[0] == 404, v)
    bekle("silinince yeniden baslanir", ali("PUT", "/api/misafir/puan/%d" % no, GOVDE)[0] == 200 and gelen()[0]["media"] == [] and gelen()[0]["dahil"] is False)

    # ---- üç kişi: fotoğraflar alan alan seçilir, seçilmeyen panelde kalır
    iki = next(x for x in liste["places"] if x["slug"] != "fourway")
    yer2, n2 = "/places/%d/media/" % iki["id"], iki["id"]
    ata = Tarayici()
    ata("POST", "/api/misafir/giris", {"kod": "tursu2222", "ad": "Ata"})

    def koy(kim, alan, en):
        return kim("PUT", ("/api/admin" if kim in (arif, ugur) else "/api/misafir") + yer2 + alan, foto(boy=(en, 80)))[1]["media"]

    def gonderilen(kim, puan, **ek):
        kim("PUT", "/api/misafir/puan/%d" % n2, dict({"notlar": {k: puan / 10 for k in tam}}, **ek))
        return next(x for x in gelen() if x["place_id"] == n2 and not x["dahil"])

    def acik():
        return site(iki["slug"])[0]

    def gorunen():
        return {m["id"] for m in acik()["media"]}

    def yayinla(x, kim=arif, **ek):
        return kim("PUT", "/api/admin/puan/%d" % x["id"], dict({"dahil": True, "surum": x["surum"]}, **ek))

    k1, k2, ke, me = koy(ata, "kapak", 61), koy(ata, "kapak", 62), koy(ata, "kesit", 63), koy(ata, "mekan", 64)
    x = gonderilen(ata, 60, yorum="Ata yazdı.")
    bekle("oneri: her alan, kapakta yalniz en yenisi", {m["id"] for m in x["media"] if m["secili"]} == {k2["id"], ke["id"], me["id"]}, x["media"])
    bekle("kotu secim", [yayinla(x, dosyalar=d)[0] for d in ("hepsi", {"1": True}, ["5"], [True])] == [400] * 4 and gelen()[0]["dahil"] is False)
    s, v = yayinla(x, kim=ugur, dosyalar=[k1["id"], me["id"]])
    bekle("yalniz secilenler sitede", s == 200 and gorunen() == {k1["id"], me["id"]} and acik()["cover"]["url"] == k1["url"] and v["place"]["missing"] == ["kesit"] and acik()["total"] == 60.0, acik()["media"])
    bekle("secilmeyen silinmez", ata("GET", ke["url"])[0] == 200 and {m["id"] for m in mekan(n2)["media"]} == {k1["id"], k2["id"], ke["id"], me["id"]})
    bekle("misafir secimi gormez", all("secili" not in m for m in benim(ata, n2)["media"]) and len(benim(ata, n2)["media"]) == 4)

    def sec(kim, m, secili):
        return kim("PUT", "/api/admin/places/%d" % n2, {"medya": {str(m["id"]): secili}})[0]

    bekle("panelden secilir", sec(arif, ke, True) == 200 and sec(ugur, me, False) == 200 and gorunen() == {k1["id"], ke["id"]})
    bekle("kapak tektir", sec(arif, k2, True) == 200 and gorunen() == {k2["id"], ke["id"]} and acik()["cover"]["url"] == k2["url"])
    bekle("kapaksiz da olur", sec(arif, k2, False) == 200 and acik()["cover"] is None and mekan(n2)["missing"] == ["kapak"] and sec(arif, k2, True) == 200)
    bekle("secim yetkisi ve govdesi", sec(ata, ke, False) == 401 and sec(ziyaretci, ke, False) == 401 and [sec(arif, ke, x) for x in (1, None, "evet")] == [400] * 3
          and arif("PUT", "/api/admin/places/%d" % n2, {"medya": [ke["id"]]})[0] == 400 and gorunen() == {k2["id"], ke["id"]})
    s, v = arif("PUT", "/api/admin/places/%d" % n2, {"eksiler": "Deneme", "medya": {str(k1["id"]): True, str(k2["id"]): True, "99999": True, "yok": False}})
    bekle("olmayan fotograf atlanir, kapak yine tek kalir", s == 200 and gorunen() == {k2["id"], ke["id"]} and mekan(n2)["eksiler"] == "Deneme", v)
    s, v = arif("PUT", "/api/admin/places/%d" % no, {"medya": {str(ke["id"]): False}})
    bekle("baska mekanin fotografina dokunulmaz", s == 200 and gorunen() == {k2["id"], ke["id"]})
    s, v = arif("PUT", "/api/admin/media/%d" % ke["id"], {"secili": False})
    bekle("isaretin baska yolu yok", s == 404 and gorunen() == {k2["id"], ke["id"]}, v)
    arif("PUT", "/api/admin/places/%d" % n2, {"eksiler": iki["eksiler"]})

    # ikinci misafir: dolu alanlar önerilmez, iki misafirin ortalaması alınır
    vk, vm = koy(veli, "kapak", 71), koy(veli, "menu", 72)
    x = gonderilen(veli, 90, yorum="Veli yazdı.", artilar="Köfte")
    bekle("dolu alan onerilmez", {m["id"] for m in x["media"] if m["secili"]} == {vm["id"]} and x["sonuc"] == 75.0, x)
    bekle("bekleyenin fotografi secilemez", sec(arif, vk, True) == 200 and gorunen() == {k2["id"], ke["id"]} and vk["id"] not in {m["id"] for m in mekan(n2)["media"]})
    bekle("onaysiz misafir ortalamaya girmez", acik()["total"] == 60.0)
    s, v = yayinla(x, dosyalar=[], yazi=False)
    q = acik()
    bekle("yalniz puani yayinlanir", s == 200 and q["total"] == 75.0 and gorunen() == {k2["id"], ke["id"]} and "Veli" not in q["notlar"] and q["artilar"] == iki["artilar"] and "Ata yazdı." in q["notlar"], (q["total"], q["notlar"]))
    x = next(x for x in gelen() if x["ad"] == "Veli")
    bekle("onay ekrani secimi hatirlar", x["yazi"] is False and not any(m["secili"] for m in x["media"]) and x["yorum"] == "Veli yazdı.", x)
    s, v = yayinla(x, yorum="Veli düzeltildi.")
    bekle("secim gonderilmezse degismez", s == 200 and gorunen() == {k2["id"], ke["id"]} and "Veli" not in acik()["notlar"])
    s, v = yayinla(next(x for x in gelen() if x["ad"] == "Veli"), dosyalar=[vk["id"]], yazi=True)
    bekle("yayindayken yazi acilir, kapak ondan secilir", s == 200 and gorunen() == {vk["id"], ke["id"]} and "Ata yazdı.\n\nVeli düzeltildi." in acik()["notlar"], acik()["notlar"])

    # ekip de puanlar: bir ekip iki misafir 50 25 25, iki ekip iki misafir 30 30 20 20
    arif("PUT", "/api/admin/places/%d" % n2, {"tadim": {k: 8.5 for k in tam}, "kaynak": "tadim"})
    bekle("bir ekip iki misafir", acik()["total"] == 80.0, acik()["total"])
    ugur("PUT", "/api/admin/places/%d" % n2, {"tadim": {k: 8 for k in tam}})
    bekle("iki ekip iki misafir", acik()["total"] == 79.5, acik()["total"])

    # hiçbir fotoğraf kendiliğinden siteye çıkmaz: ne yüklenince ne de sitedeki kapak gidince
    once = acik()
    e1, e2 = koy(arif, "kapak", 81), koy(ugur, "kapak", 82)
    bekle("ekibinki de kaydedilmeden cikmaz", acik() == once and once["cover"]["url"] == vk["url"] and [m["ad"] for m in mekan(n2)["media"] if m["slot"] == "kapak"][:2] == ["Uğur D", "Arif D"])
    arif("DELETE", "/api/admin/media/%d" % e1["id"])
    bekle("kaydedilmemis fotografi silmek siteyi degistirmez", acik() == once and ata("GET", e1["url"])[0] == 404)
    ugur("PUT", "/api/admin/puan/%d" % x["id"], {"dahil": False})
    bekle("yayindan kalkan kapagin yeri bos kalir", acik()["cover"] is None and mekan(n2)["missing"] == ["kapak"], acik()["cover"])
    bekle("kaydedilince cikar", sec(ugur, e2, True) == 200 and acik()["cover"]["url"] == e2["url"])
    arif("DELETE", "/api/admin/media/%d" % e2["id"])
    bekle("silinen kapagin yerine kendiliginden bir sey cikmaz", acik()["cover"] is None and len([m for m in mekan(n2)["media"] if m["slot"] == "kapak"]) == 2)
    for x in [x for x in gelen() if x["place_id"] == n2]:
        arif("DELETE", "/api/admin/puan/%d" % x["id"])
    arif("PUT", "/api/admin/places/%d" % n2, {"tadim": None})
    ugur("PUT", "/api/admin/places/%d" % n2, {"tadim": None, "kaynak": "arastirma"})
    son = acik()
    bekle("hepsi silinince basa doner", {k: son[k] for k in son if k != "updated_at"} == {k: iki[k] for k in iki if k != "updated_at"} and not depoda(), son)

    # ---- gönderilmeyen eski taslak, yeni bir taslak açılınca dosyasıyla gider; gönderilmiş olana dokunulmaz
    s, v = yolla(veli, "menu", BUYUK)
    u = v["media"]["url"]
    con.execute("UPDATE puan SET updated_at='2026-01-01T00:00:00'")
    con.commit()
    baska = next(x["id"] for x in liste["places"] if x["id"] not in (no, n2))
    s, v = ali("PUT", "/api/misafir/places/%d/media/kapak" % baska, JPG, "image/jpeg")
    bekle("eski taslak temizlenir", s == 201 and benim(veli, no) is None and ali("GET", u)[0] == 404 and len(gelen()) == 1 and len(depoda()) == 1, v)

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
