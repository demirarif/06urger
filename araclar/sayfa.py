# -*- coding: utf-8 -*-
"""Sayfaların ortak parçalarını sablon/ klasöründen public/*.html içine yazar.

    python araclar/sayfa.py                  bütün sayfalar
    python araclar/sayfa.py harita yontem    yalnızca bu sayfalar
    python araclar/sayfa.py --bak            hiçbir şey yazmaz; güncel olmayan sayfa varsa söyler ve 1 döner

Sayfada ortak parça iki işaretin arasındadır; arası elle değiştirilmez, sablon/<ad>.html değiştirilip bu araç çalıştırılır:

    <!-- ortak:ust -->  ...  <!-- /ortak:ust -->

    ortak:bas     yol="/harita"            karakter kümesi, ölçek, geçiş satırı; yol sayfanın adresi (menüde seçili görünen)
    ortak:baglar  stil="liste/liste" veri  paylaşım bilgisi (sayfanın title, description ve canonical satırlarından), simgeler,
                                           stiller (ortak dördü kendiliğinden gelir), veri: listeyi önceden ister;
                  panel                    panel ve misafir sayfası: paylaşım bilgisi yok, ortak stillerden üçü
    ortak:ust, ortak:alt, ortak:detay      üst çubuk, alt bölüm, mekan penceresinin boş kabı
    ortak:betik   giris="liste/liste"      betikler; gerekenler dosyaların başındaki @gerek satırından bulunur ve sıraya konur
                  ertele                   defer ile

Betiklerin başındaki açıklamada iki satır okunur:   @verir Liste    @gerek ortak/ortak ortak/veri
Şablonda {{ad}} değer, {{#ad}}..{{/ad}} varsa, {{^ad}}..{{/ad}} yoksa, {{> marka gec=1}} başka parça demektir."""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
SABLON = os.path.join(ROOT, "sablon")
ORTAK_STIL = ["ortak/jeton", "ortak/taban", "ortak/bilesen", "ortak/kabuk"]
PANEL_STIL = ORTAK_STIL[:3]  # panelde ve misafir sayfasında sitenin üst çubuğu ve alt bölümü yok
ISARET = re.compile(r"(<!-- ortak:([\w-]+)([^>]*?) -->\n)(.*?)(<!-- /ortak:\2 -->)", re.S)


class Hata(Exception):
    pass


def oku(yol):
    with open(yol, encoding="utf-8", newline="") as f:
        return f.read()


def doldur(metin, d):
    metin = re.sub(r"^[ \t]*(\{\{[#^/][\w-]+\}\})[ \t]*\n", r"\1", metin, flags=re.M)  # tek başına duran koşul satırı iz bırakmaz
    kosul = re.compile(r"\{\{([#^])([\w-]+)\}\}((?:(?!\{\{[#^]).)*?)\{\{/\2\}\}", re.S)  # en içteki önce
    while kosul.search(metin):
        metin = kosul.sub(lambda m: m[3] if bool(d.get(m[2])) == (m[1] == "#") else "", metin)

    def parca(m):
        ek = dict((k, d.get(v, v) if v != "1" else True) for k, v in re.findall(r"([\w-]+)=([\w-]+)", m[2]))
        return doldur(oku(os.path.join(SABLON, m[1] + ".html")).rstrip("\n"), ek)

    metin = re.sub(r"\{\{> ([\w-]+)([^}]*)\}\}", parca, metin)

    def deger(m):
        if m[1] not in d:
            raise Hata("şablonda bilinmeyen değer: " + m[1])
        return str(d[m[1]])

    return re.sub(r"\{\{([\w-]+)\}\}", deger, metin)


def basligi(ad):
    """Betiğin ilk açıklamasındaki @verir ve @gerek adları."""
    yol = os.path.join(PUBLIC, "assets", ad + ".js")
    if not os.path.isfile(yol):
        raise Hata("betik yok: assets/%s.js" % ad)
    m = re.match(r"\s*/\*(.*?)\*/", oku(yol), re.S)
    ilk = m[1] if m else ""
    al = lambda k: [x for s in re.findall(r"(?m)^[ \t*]*@%s[ \t]+([^\n]*)" % k, ilk) for x in s.split()]  # noqa: E731
    return al("verir"), al("gerek")


def betikler(girisler):
    """Giriş betikleri ve bütün gerekenleri; gereken her zaman önce."""
    sira, yolda = [], []

    def gez(ad):
        if ad in sira:
            return
        if ad in yolda:
            raise Hata("betikler birbirini bekliyor: " + " → ".join(yolda + [ad]))
        yolda.append(ad)
        for g in basligi(ad)[1]:
            gez(g)
        yolda.pop()
        sira.append(ad)

    for ad in girisler:
        gez(ad)
    return sira


def nitelikler(metin):
    return dict((k, v if e else True) for k, e, v in re.findall(r"([\w-]+)(=\"([^\"]*)\")?", metin))


def tek(sayfa, kalip):
    m = re.search(kalip, sayfa)
    return m[1] if m else ""


def uret(sayfa):
    """Sayfanın metnini, ortak parçaları güncel olarak döndürür."""
    if "\r\n" in sayfa:
        raise Hata("satır sonları CRLF, işaretler tanınmaz; dosyayı LF olarak kaydet")
    acik, tam = re.findall(r"<!--\s*/?ortak:[^>]*>", sayfa), sum(2 for _ in ISARET.finditer(sayfa))
    if len(acik) != tam:  # tanınmayan işaret sessizce atlanırsa parça eskir ve kimse görmez
        raise Hata("%d ortak işaretinden %d tanesi tanınmadı; açılış işareti satırın sonunda olmalı, kapanışı aynı adı taşımalı" % (len(acik), len(acik) - tam))
    # değerler sayfanın kendi satırlarından okunur, işaretlerin arasından değil
    kendi = ISARET.sub("", sayfa)
    genel = {"yol": ""}
    for m in ISARET.finditer(sayfa):
        if m[2] == "bas":
            genel.update(nitelikler(m[3]))
    genel["ana"] = genel["yol"] == "/"
    genel["baslik"] = tek(kendi, r"<title>([^<]*)</title>")
    genel["aciklama"] = tek(kendi, r'<meta name="description" content="([^"]*)">')
    genel["adres"] = tek(kendi, r'<link rel="canonical" href="([^"]*)">')

    def parca(m):
        ad, n = m[2], nitelikler(m[3])
        if ad == "betik":
            ek = " defer" if n.get("ertele") else ""
            govde = "".join('<script src="/assets/%s.js"%s></script>\n' % (b, ek) for b in betikler(str(n.get("giris") or "").split()))
        else:
            d = dict(genel, **n)
            if ad == "baglar":
                liste = (PANEL_STIL if n.get("panel") else ORTAK_STIL) + str(n.get("stil") or "").split()
                d["stiller"] = "\n".join('<link rel="stylesheet" href="/assets/%s.css">' % s for s in liste)
            sablon = "baglar-panel" if ad == "baglar" and n.get("panel") else ad
            yol = os.path.join(SABLON, sablon + ".html")
            if not os.path.isfile(yol):
                raise Hata("sablon/%s.html yok" % sablon)
            govde = doldur(oku(yol), d)
            if ad in ("ust", "alt") and genel["yol"]:
                govde = govde.replace('<a href="%s">' % genel["yol"], '<a href="%s" aria-current="page">' % genel["yol"])
        return m[1] + govde + m[5]

    return ISARET.sub(parca, sayfa)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    bak = "--bak" in sys.argv
    adlar = [a[:-5] if a.endswith(".html") else a for a in sys.argv[1:] if not a.startswith("--")]
    adlar = adlar or sorted(f[:-5] for f in os.listdir(PUBLIC) if f.endswith(".html"))
    eski, yazilan = [], []
    for ad in adlar:
        yol = os.path.join(PUBLIC, ad + ".html")
        try:
            simdi = oku(yol)
            yeni = uret(simdi)
        except (Hata, OSError) as e:
            raise SystemExit("%s.html: %s" % (ad, e))
        if yeni != simdi:
            eski.append(ad)
            if not bak:
                with open(yol, "w", encoding="utf-8", newline="") as f:
                    f.write(yeni)
                yazilan.append(ad)
    if bak and eski:
        print("Güncel değil: %s. Çalıştır: python araclar/sayfa.py" % ", ".join(eski))
        sys.exit(1)
    print("Yazıldı: " + ", ".join(yazilan) if yazilan else "Bütün sayfalar güncel (%d)" % len(adlar))


if __name__ == "__main__":
    main()
