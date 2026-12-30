# -*- coding: utf-8 -*-
"""Google Haritalar linkinden konum: konum_oku(link) enlemi ve boylamı verir.

Bilgisayardan kopyalanan uzun link kendi içinde sayı taşır, ağa çıkılmaz. Kısa link (maps.app.goo.gl) adım adım izlenir, sayılar vardığı adreste aranır.
Telefondan paylaşılan link orada da sayı taşımaz, yalnızca mekanın Google numarasını (0x…:0x…) taşır; o zaman Google'ın sitelere gömülen küçük
haritasına bu numara sorulur, yanıtta mekanın iğnesi yazar. Google'ın büyük sayfasındaki harita ortası kullanılmaz: orada mekan değil, soran bilgisayarın yeri durur (denendi).
Linki oturumu açık biri yazar, yine de güvenilmez sayılır: yalnızca https, yalnızca aşağıdaki listede birebir yazan adresler, kapı ve
kullanıcı adı yok, her adım gitmeden önce yeniden denetlenir. Okunan sayfa saklanmaz, kayda da yazılmaz.
Denemeleri ağa çıkmadan: tests/birim/konum_dene.py"""
import math
import re
import string
import time
import urllib.request
import zlib
from html import unescape
from urllib.parse import parse_qs, quote, unquote, urljoin, urlsplit

from .metin import ApiError

HOSTLAR = frozenset(("maps.app.goo.gl", "goo.gl", "g.co", "google.com", "www.google.com", "maps.google.com", "www.google.com.tr", "consent.google.com"))
KISALTICI = {"goo.gl": "/maps/", "g.co": "/kgs/"}  # bu adresler başka işlere de bakar; yalnızca harita linkleri
MERKEZ, EN_UZAK_KM = (39.92, 32.85), 120  # bütün mekanlar Ankara'da: merkezden bundan uzak konum yanlış linktir
LINK_UZUN, ADIM_UZUN = 2000, 8000  # yazılan link; Google'ın yönlendirdiği adres (içinde bir adres daha taşıyabilir)
ADIM, SURE, SAYFA = 5, 6.0, 1000000  # en çok beş yönlendirme, toplam altı saniye, sayfanın ilk 1 MB'ı
BASLIK = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
          "Accept": "text/html", "Accept-Encoding": "gzip", "Accept-Language": "tr-TR,tr;q=0.9"}

NE_YAPMALI = "Google Haritalar’da mekanı aç, Paylaş’a bas, “Bağlantıyı kopyala” ile gelen linki yapıştır."
LINK_YOK = "Google Haritalar linki gerekli. " + NE_YAPMALI
LINK_DEGIL = "Bu bir Google Haritalar linki değil. " + NE_YAPMALI
OKUNMADI = "Bu linkten konum okunamadı. Bilgisayarda Google Haritalar’da mekanı aç, adres çubuğundaki uzun linki yapıştır."
AG_YOK = "Google’a ulaşılamadı, konum okunamadı. Birazdan yeniden dene."

SAYI = r"(-?\d{1,3}(?:\.\d+)?)"
IGNE = re.compile(r"!3d" + SAYI + r"!4d" + SAYI)  # mekanın kendi iğnesi
ORTA = re.compile(r"@" + SAYI + "," + SAYI)  # ekranda açık olan haritanın ortası
IKILI = re.compile(r"^(?:loc:)?\s*" + SAYI + r"\s*,\s*" + SAYI + r"\s*(?:\(.*\))?$")
YOLDA = re.compile(r"/(?:search|place)/" + SAYI + r",[\s+]*" + SAYI + r"(?=[/?&]|$)")
NUMARA = re.compile(r"(0x[0-9a-f]{1,16}):(0x[0-9a-f]{1,16})(?![0-9a-f])", re.I)  # mekanın Google numarası; ikinci yarısı "cid"
GOMULU = "https://www.google.com/maps/embed?pb=!1m4!3m3!1m2!1s%s:%s!2s"
ONBELLEK, ONBELLEK_SURE = {}, 600  # {link: (saat, sonuç)}: kaydederken ve istek baştan çalışınca Google'a ikinci kez gidilmez


class Ulasilamadi(Exception):
    """Google'a bağlanılamadı ya da süre doldu."""


def gecerli(m):
    """Eşleşen iki sayı; yeryüzünde bir yer değilse None."""
    if not m:
        return None
    lat, lng = float(m.group(1)), float(m.group(2))
    return (lat, lng) if abs(lat) <= 90 and abs(lng) <= 180 else None


def link_ayir(link, uzun=LINK_UZUN):
    """Linki denetler, parçalarını döner; kabul edilmeyen linkte None. Adres listedekiyle birebir aynı olmalı: kapı, kullanıcı adı, IP hepsi burada elenir."""
    if not isinstance(link, str) or not link or len(link) > uzun or re.search(r"[\x00-\x20\x7f\\]", link):
        return None
    try:
        u = urlsplit(link)
    except ValueError:
        return None
    host = u.netloc.lower()
    if u.scheme != "https" or host not in HOSTLAR or not u.path.startswith(KISALTICI.get(host, "")):
        return None
    return u


def linkteki_sayilar(link, derin=0):
    """Linkin içinde yazan konum: (enlem, boylam, iğne mi), yoksa None. Güven sırası: mekanın iğnesi, haritanın ortası, sorgudaki sayılar, yoldaki sayılar."""
    u = urlsplit(link)
    duz = unquote(link)
    yer = gecerli(IGNE.search(duz))
    if yer:
        return yer + (True,)
    sorgu = parse_qs(u.query)
    if sorgu.get("continue") and derin < 2:  # onay ya da "robot değilim" sayfası; asıl adres burada
        return linkteki_sayilar(sorgu["continue"][0], derin + 1)
    yer = gecerli(ORTA.search(duz))
    if yer:
        return yer + (False,)
    for ad in ("q", "query", "ll", "destination", "center"):
        yer = gecerli(IKILI.match(sorgu.get(ad, [""])[0].strip()))
        if yer:
            return yer + (ad not in ("ll", "center"),)
    yer = gecerli(YOLDA.search(unquote(u.path)))
    return yer + (True,) if yer else None


def numara(link):
    """Linkte yazan Google numarası (iki yarısı), yoksa None. cid=… biçiminde yalnızca ikinci yarı yazar."""
    m = NUMARA.search(unquote(unquote(link)))
    if m:
        return m.group(1).lower(), m.group(2).lower()
    cid = parse_qs(urlsplit(link).query).get("cid", [""])[0]
    return ("0x0", hex(int(cid))) if re.match(r"^\d{1,20}$", cid) and 0 < int(cid) < 2 ** 64 else None


def numaranin_yeri(no, son, ag):
    """Mekanın iğnesi, Google'ın gömülü haritasından; numara tanınmıyorsa None. Yanıtta "numara","ad ve adres",[enlem,boylam] diye yazar."""
    durum, _yeni, oku, kapat = ag(GOMULU % no, max(0.5, son - time.monotonic()))
    try:
        govde = oku(son).decode("utf-8", "replace") if durum == 200 else ""
    finally:
        kapat()
    yer = gecerli(re.search(r'"0x[0-9a-f]+:%s","(?:[^"\\]|\\.)*",\[%s,%s\]' % (no[1], SAYI, SAYI), govde))
    return yer + (True,) if yer else None


def sayfadaki_sayilar(govde):
    """Sayfanın içinde yazan ilk iğne, yoksa ilk harita ortası."""
    metin = unquote(unescape(govde.decode("utf-8", "replace"))).replace("\\u003d", "=").replace("\\u0026", "&")
    for kalip, igne in ((IGNE, True), (ORTA, False)):
        for m in kalip.finditer(metin):
            yer = gecerli(m)
            if yer and "." in m.group(1) and "." in m.group(2):  # tam sayı olan ikili konum değil, sayfanın kendi kodudur
                return yer + (igne,)
    return None


def asil_adres(link):
    """Google'ın onay sayfası (consent.google.com) açılmaz; içinde yazan asıl adres kullanılır."""
    u = urlsplit(link)
    asil = parse_qs(u.query).get("continue", [""])[0] if u.netloc.lower() == "consent.google.com" else ""
    return asil if link_ayir(asil, ADIM_UZUN) else link


def ac(link, kalan):
    """Tek istek; yönlendirmeyi izlemez. (durum, yeni adres, sayfayı okuyan işlev, kapatan işlev) döner. Çerez, vekil ve https dışında yol yok."""
    kapi = urllib.request.OpenerDirector()  # build_opener değil: http, ftp, file ve yönlendirme izleyen parçalar hiç eklenmez
    kapi.add_handler(urllib.request.HTTPSHandler())
    try:
        r = kapi.open(urllib.request.Request(quote(link, safe=string.punctuation), headers=BASLIK), timeout=kalan)
    except (OSError, ValueError) as e:  # bağlantı, sertifika, süre; bozuk adres
        raise Ulasilamadi(type(e).__name__)

    def oku(son):
        govde = b""
        try:
            while len(govde) < SAYFA and time.monotonic() < son:
                parca = r.read(min(65536, SAYFA - len(govde)))
                if not parca:
                    break
                govde += parca
            if r.headers.get("Content-Encoding") == "gzip":
                govde = zlib.decompressobj(31).decompress(govde, SAYFA)
        except (OSError, ValueError, zlib.error):
            pass  # gelen kadarına bakılır
        return govde

    return r.status, r.headers.get("Location"), oku, r.close


def izle(link, son, ag):
    """Linki vardığı yere kadar izler: adresteki sayılar, yoksa adresteki Google numarasının yeri, o da yoksa son sayfanın içi."""
    link = asil_adres(link)
    for _ in range(ADIM + 1):
        no = numara(link)
        yer = numaranin_yeri(no, son, ag) if no else None
        if yer:
            return yer
        kalan = son - time.monotonic()
        if kalan <= 0:
            raise Ulasilamadi("süre")
        durum, yeni, oku, kapat = ag(link, kalan)
        try:
            if durum in (301, 302, 303, 307, 308) and yeni:
                yeni = quote(urljoin(link, yeni), encoding="iso-8859-1", errors="replace", safe=string.punctuation)  # başlıkta boşluk ya da Türkçe harf kalmışsa
                if not link_ayir(yeni, ADIM_UZUN):  # listede olmayan yere gidilmez
                    return None
                yer = linkteki_sayilar(yeni)
                if yer:
                    return yer
                link = asil_adres(yeni)
                continue
            return sayfadaki_sayilar(oku(son)) if durum == 200 else None
        finally:
            kapat()
    return None


def uzaklik_km(a, b):
    f1, f2, dl = math.radians(a[0]), math.radians(b[0]), math.radians(b[1] - a[1])
    h = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def konum_oku(link, ag=ac):
    """Linkin gösterdiği yer: {"link", "lat", "lng", "kesin"}; kesin değilse sayılar haritanın ortasıdır, iğne değil. Okunamazsa ne yapılacağını söyleyen ApiError."""
    link = link.strip() if isinstance(link, str) else ""
    if not link:
        raise ApiError(400, LINK_YOK, "link_yok")
    if not link_ayir(link):
        raise ApiError(400, LINK_DEGIL, "link_degil")
    eski = ONBELLEK.get(link)
    if eski and time.monotonic() - eski[0] < ONBELLEK_SURE:
        return dict(eski[1])
    yer, son = linkteki_sayilar(link), time.monotonic() + SURE
    try:
        yer = yer or izle(link, son, ag)
        if yer and not yer[2] and numara(link):  # haritanın ortası var, iğne yok ama mekan belli: iğnesi sorulur
            yer = numaranin_yeri(numara(link), son, ag) or yer
    except Ulasilamadi:
        if not yer:
            raise ApiError(503, AG_YOK, "ag_yok")
    if not yer:
        raise ApiError(400, OKUNMADI, "konum_yok")
    uzak = uzaklik_km(MERKEZ, yer)
    if uzak > EN_UZAK_KM:
        raise ApiError(400, "Bu link Ankara’dan %d kilometre uzakta bir yeri gösteriyor. Mekanın linkini yeniden kopyala." % round(uzak), "konum_uzak")
    sonuc = {"link": link, "lat": yer[0], "lng": yer[1], "kesin": yer[2]}
    if len(ONBELLEK) >= 200:
        ONBELLEK.clear()
    ONBELLEK[link] = (time.monotonic(), dict(sonuc))
    return sonuc
