# -*- coding: utf-8 -*-
"""Bütün denetimler tek komutta. Bir şeyi değiştirdikten sonra ve göndermeden önce çalıştırılır.

    python araclar/kontrol.py                    hızlı denetimler: birkaç saniye, hiçbir şey kurmaz
    python araclar/kontrol.py --tam              hepsi: biçim ve betik denetimi (npx, sürümler araclar/surumler.json),
                                                 birim denemeleri, hesap denemesi, yayın provası
    python araclar/kontrol.py yazim varliklar    yalnızca adı verilenler
    python araclar/kontrol.py --liste            denetimlerin adları ve neye baktıkları

Sorun varsa dosyasını ve satırını yazar, 1 döner. Yeni denetim: @denetim ile bir işlev; sorunları liste olarak döndürür."""
import glob
import json
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
sys.path.insert(0, os.path.join(ROOT, "araclar"))
import sayfa  # noqa: E402

PANEL = {"admin.html", "misafir.html"}  # açık sitenin üst çubuğu, alt bölümü ve sayfa geçişi bunlarda yok
YASAK_YOL = re.compile(r"^(data/|yedekler/|\.env|\.vercel(/|$)|CLAUDE\.md$|CONTRACT\.md$|araclar/listeler/|public/tasarim/|atakule\.jpg$|node_modules/)")
YASAK_SAYI = re.compile(r"13[.,]?481|(?<!\d)9[.,]?394(?!\d)")  # eski araştırmanın geçersiz sayıları
KALIPLAR = os.path.join(ROOT, "yedekler", "yayin", "gizli-kaliplar.txt")  # depoya girmez
# baştan beri CRLF duran dosyalar; satır sonu değişirse bütün dosya değişmiş görünür, geçmişi okunmaz olur
ESKI_CRLF = {"araclar/harita/h2.py", "araclar/katman/k2.py", "araclar/katman/k3b.py", "araclar/katman/k4.py", "araclar/katman/k5.py", "araclar/katman/k8.py",
             "tests/fixtures/admin-overview.json", "tests/fixtures/benchmark.json", "tests/hesap_dene.py"}
DENETIM = []


def denetim(ad, tam=False):
    def ekle(f):
        DENETIM.append((ad, f, tam))
        return f

    return ekle


# ---------- yardımcılar ----------
def oku(yol):
    with open(os.path.join(ROOT, yol), encoding="utf-8", newline="") as f:
        return f.read()


def dosyalar(*kalip):
    """Depodaki dosyalar (gönderilmeyen klasörler hariç), kökten yolu ve / ile."""
    out = []
    for k in kalip:
        for y in glob.glob(os.path.join(ROOT, k), recursive=True):
            r = os.path.relpath(y, ROOT).replace("\\", "/")
            if os.path.isfile(y) and not YASAK_YOL.match(r) and "__pycache__" not in r:
                out.append(r)
    return sorted(set(out))


def satir(metin, i):
    return metin.count("\n", 0, i) + 1


def js_parcala(s):
    """Betiği (açıklamalar, dizgiler) olarak ayırır: [(konum, metin)]. Düzenli ifadeler atlanır."""
    yorum, dizgi, i, n, son = [], [], 0, len(s), ""
    while i < n:
        c = s[i]
        if c == "/" and s[i + 1 : i + 2] == "/":
            j = s.find("\n", i)
            j = n if j < 0 else j
            yorum.append((i, s[i:j]))
            i = j
        elif c == "/" and s[i + 1 : i + 2] == "*":
            j = s.index("*/", i) + 2
            yorum.append((i, s[i:j]))
            i = j
        elif c in "'\"`":
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == "\\" else 1
            dizgi.append((i, s[i + 1 : j]))
            i, son = j + 1, "x"
        elif c == "/" and (son in "(,=:[!&|?{};+-*%~^<>" or re.search(r"\b(return|typeof|case)\s*$", s[max(0, i - 12) : i])):
            j, sinif = i + 1, False
            while j < n and (s[j] != "/" or sinif):
                if s[j] == "\\":
                    j += 1
                elif s[j] == "[":
                    sinif = True
                elif s[j] == "]":
                    sinif = False
                j += 1
            i, son = j + 1, "x"
        else:
            if not c.isspace():
                son = c
            i += 1
    return yorum, dizgi


def html_yazilar(s):
    """Sayfada görünen ya da okunan yazılar: metin, title, alt, aria-label, placeholder, content."""
    bos = lambda m: re.sub(r"[^\n]", " ", m[0])  # noqa: E731
    s = re.sub(r"(?s)<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<svg\b.*?</svg>", bos, s)
    for m in re.finditer(r'\b(?:title|alt|aria-label|placeholder|content)="([^"]*)"', s):
        yield m.start(1), m[1]
    for m in re.finditer(r">([^<]+)<", s):
        if m[1].strip():
            yield m.start(1), m[1]


def calistir(komut, **k):
    ortam = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
    if os.name == "nt" and komut[0] in ("npx",):
        komut = ["cmd", "/c"] + komut
    p = subprocess.run(komut, cwd=ROOT, env=ortam, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8", errors="replace", **k)
    return p.returncode, p.stdout


def arac(ad):
    return "%s@%s" % (ad, json.loads(oku("araclar/surumler.json"))[ad])


# ---------- hızlı denetimler ----------
@denetim("parcalar")
def parcalar():
    """Ortak parçalar (sablon/) bütün sayfalarda güncel mi"""
    out = []
    for y in dosyalar("public/*.html"):
        try:
            if sayfa.uret(oku(y)) != oku(y):
                out.append("%s: ortak parçalar eski; python araclar/sayfa.py çalıştır" % y)
        except sayfa.Hata as e:
            out.append("%s: %s" % (y, e))
    return out


@denetim("varliklar")
def varliklar():
    """Sayfalarda, stillerde, betiklerde ve belgelerde adı geçen her dosya yerinde mi"""
    out = []
    kaynak = dosyalar("public/*.html", "public/assets/**/*.css", "public/assets/**/*.js", "public/assets/**/*.json", "sablon/*.html",
                      "tests/*.html", "tests/*.py", "araclar/onizleme/*.html", "README.md", "*.bat", "*.py", "sunucu/*.py", "api/*.py", "db/*.json")
    for y in kaynak:
        s = oku(y)
        for m in re.finditer(r"/assets/[\w./-]+\.(?:js|css|webp|jpe?g|png|svg|json|woff2|ico)\b", s):
            if not os.path.isfile(os.path.join(PUBLIC, m[0][1:])):
                out.append("%s:%d: %s yok" % (y, satir(s, m.start()), m[0]))
        if y.endswith(".css"):
            for m in re.finditer(r"url\(\s*['\"]?(?!data:|#|/|https?:)([^'\")]+)", s):
                if not os.path.isfile(os.path.normpath(os.path.join(ROOT, os.path.dirname(y), m[1]))):
                    out.append("%s:%d: %s yok" % (y, satir(s, m.start()), m[1]))
        if y == "README.md" or y.endswith(".bat"):
            for m in re.finditer(r"(?<![\w/.:-])((?:araclar|tests|db|api|sablon|sunucu|public)/[\w./-]*\w|[\w-]+\.(?:py|bat))\b", s):
                if not os.path.exists(os.path.join(ROOT, m[1])) and not glob.glob(os.path.join(ROOT, "**", m[1]), recursive=True):
                    out.append("%s:%d: %s yok" % (y, satir(s, m.start()), m[1]))
    return out


@denetim("betikler")
def betikler():
    """Betiklerin başındaki @verir ve @gerek satırları doğru mu; panel adları ve sonradan inen paylaşım dosyaları tamam mı"""
    out, ad_listesi = [], [y[len("public/assets/") : -3] for y in dosyalar("public/assets/**/*.js")]
    for ad in ad_listesi:
        y = "public/assets/%s.js" % ad
        s = oku(y)
        verir, gerek = sayfa.basligi(ad)
        out += ["%s: @gerek %s diye bir betik yok" % (y, g) for g in gerek if g not in ad_listesi]
        kod = s
        for i, t in js_parcala(s)[0]:
            kod = kod[:i] + " " * len(t) + kod[i + len(t) :]
        for g in re.findall(r"(?m)^\s*window\.([A-Z]\w*) = ", kod):
            if g not in verir and not g.isupper():
                out.append("%s: window.%s açıyor ama başında @verir %s yok" % (y, g, g))
        for g in verir:
            if not re.search(r"\bwindow\.%s\b" % g, kod):
                out.append("%s: @verir %s yazıyor ama window.%s yok" % (y, g, g))
    # panel: P.ad diye okunan her şey bir dosyada dışa açılmış olmalı
    acik, okunan = set(), {}
    for y in dosyalar("public/assets/panel/*.js"):
        s = oku(y)
        for i, t in js_parcala(s)[0]:
            s = s[:i] + re.sub(r"[^\n]", " ", t) + s[i + len(t) :]
        m = re.search(r"window\.Panel = \{(.*?)\};", s, re.S)
        acik |= set(re.findall(r"([\w$]+):", m[1])) if m else set()
        acik |= set(re.findall(r"(?m)^\s*P\.([\w$]+) = ", s))
        for m in re.finditer(r"\b(?:P|Panel)\.([\w$]+)", s):
            okunan.setdefault(m[1], "%s:%d" % (y, satir(s, m.start())))
    out += ["%s: Panel.%s hiçbir dosyada dışa açılmamış" % (yer, k) for k, yer in okunan.items() if k not in acik]
    # paylaşım ekranı sonradan iner: ac.js içindeki sıra, dosyaların @gerek satırlarına uymalı
    s = oku("public/assets/paylas/ac.js")
    var = sayfa.betikler(["paylas/ac"])
    for b in re.findall(r"'/assets/([\w/-]+)\.js'", s):
        eksik = [g for g in sayfa.basligi(b)[1] if g not in var]
        out += ["public/assets/paylas/ac.js: %s, %s dosyasından önce gelmeli" % (g, b) for g in eksik]
        var.append(b)
    return out


@denetim("jetonlar")
def jetonlar():
    """var(--ad) diye okunan her değer bir yerde tanımlı mı, jeton dosyalarında kullanılmayan kalmış mı"""
    out, tanim, okunan, kok, kokte = [], set(), {}, set(), []
    for y in dosyalar("public/*.html", "public/assets/**/*.css", "public/assets/**/*.js", "sablon/*.html"):
        s = re.sub(r"(?s)/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m[0]), oku(y)) if y.endswith(".css") else oku(y)
        tanim |= set(re.findall(r"(--[\w-]+)\s*:", s)) | set(re.findall(r"['\"](--[\w-]+)['\"]", s))
        if y.endswith(".css"):
            for m in re.finditer(r":root\s*\{([^}]*)\}", s):
                for t in re.finditer(r"(--[\w-]+)\s*:([^;]*);", m[1]):
                    kok.add(t[1])
                    kokte.append((y, satir(s, m.start(1) + t.start()), t[1], re.findall(r"var\(\s*(--[\w-]+)", t[2])))
        for m in re.finditer(r"var\(\s*(--[\w-]+)\s*(,?)", s):
            okunan.setdefault(m[1], []).append((y, satir(s, m.start()), m[2]))
    for k, yerler in okunan.items():
        out += ["%s:%d: %s hiçbir yerde tanımlı değil" % (y, n, k) for y, n, yedek in yerler if k not in tanim and not yedek]
    # :root'taki bir değer yalnızca :root'ta duran başka bir değere bakabilir; yerel olanı görmez, kural sessizce düşer
    out += ["%s:%d: %s, :root'ta olmayan %s değerine bakıyor" % (y, n, k, v) for y, n, k, vl in kokte for v in vl if v not in kok]
    for y in dosyalar("public/assets/**/jeton.css"):
        s = re.sub(r"(?s)/\*.*?\*/", "", oku(y))
        out += ["%s: %s kullanılmıyor" % (y, k) for k in sorted(set(re.findall(r"(--(?:y|bosluk|boy)-[\w-]+)\s*:", s))) if k not in okunan]
    return out


@denetim("bolumler")
def bolumler():
    """Açık sayfalarda her bölüm data-zemin taşıyor mu (cam üst çubuk ve kaydırma çubuğu rengini oradan alır), sayfa geçişi satırı var mı"""
    out = []
    for y in dosyalar("public/*.html"):
        if os.path.basename(y) in PANEL:
            continue
        s = re.sub(r"(?s)<!--.*?-->", lambda m: re.sub(r"[^\n]", " ", m[0]), oku(y))
        for m in re.finditer(r"<(section|footer)\b[^>]*>|<div class=\"bant\b[^>]*>", s):
            if "data-zemin=" not in m[0]:
                out.append("%s:%d: %s bölümünde data-zemin yok" % (y, satir(s, m.start()), m[0][:60]))
        if "@view-transition" not in s.split("</head>")[0]:
            out.append("%s: sayfa geçişi satırı yok; <!-- ortak:bas --> işaretini koy" % y)
    return out


@denetim("yazim")
def yazim():
    """Görünen yazılarda şapkalı harf, tire, Atakule adı ve geçersiz araştırma sayıları"""
    out = []

    def bak(y, s, i, t):
        yer = "%s:%d" % (y, satir(s, i))
        kisa = " ".join(t.split())[:70]
        if re.search("[âîûÂÎÛ]", t):
            out.append("%s: şapkalı harf: %s" % (yer, kisa))
        if re.search(r"[–—]|(?<=\w) - (?=\w)", t):
            out.append("%s: tire: %s" % (yer, kisa))
        if "Atakule" in t:
            out.append("%s: Atakule yazılmaz, “kule” denir: %s" % (yer, kisa))

    for y in dosyalar("public/*.html", "sablon/*.html"):
        s = oku(y)
        for i, t in html_yazilar(s):
            bak(y, s, i, t)
    for y in dosyalar("public/assets/**/*.js"):
        s = oku(y)
        for i, t in js_parcala(s)[1]:
            if y.endswith("paylas/cards.js") and re.fullmatch(r"[âîûÂÎÛaiuAİU]", t):
                continue  # plain(): şapkalıyı düz harfe çeviren tablo
            bak(y, s, i, t)
    for y in dosyalar("public/*.html", "public/assets/**/*.js", "public/assets/**/*.css", "sablon/*.html", "db/*.json", "README.md", "server.py", "sunucu/*.py"):
        s = oku(y)
        out += ["%s:%d: geçersiz sayı %s" % (y, satir(s, m.start()), m[0]) for m in YASAK_SAYI.finditer(s) if not y.endswith("harita.json")]
    return out


@denetim("sozdizimi")
def sozdizimi():
    """Python, JavaScript ve JSON dosyaları okunuyor mu, satır sonları LF mi, tadım oranları 100 ediyor mu"""
    out = []
    for y in dosyalar("*.py", "api/*.py", "sunucu/**/*.py", "tests/**/*.py", "araclar/**/*.py"):
        try:
            compile(oku(y), y, "exec")
        except SyntaxError as e:
            out.append("%s:%s: %s" % (y, e.lineno, e.msg))
    for y in dosyalar("db/*.json", "vercel.json", "araclar/surumler.json", "public/assets/**/*.json"):
        try:
            json.loads(oku(y))
        except ValueError as e:
            out.append("%s: %s" % (y, e))
    js = dosyalar("public/assets/**/*.js")
    kod = ("const fs=require('fs'),vm=require('vm');for(const f of process.argv.slice(1)){try{new vm.Script(fs.readFileSync(f,'utf8'),{filename:f})}"
           "catch(e){console.log(String(e.stack).split('\\n')[0]+': '+e.message)}}")
    d, cikti = calistir(["node", "-e", kod] + js)
    out += [x for x in cikti.splitlines() if x.strip()]
    for y in dosyalar("*.py", "api/*.py", "sunucu/**/*.py", "tests/**/*.*", "araclar/**/*.*", "public/*.html", "public/assets/**/*.css", "public/assets/**/*.js", "sablon/*", "db/*.json", "*.json", "*.md"):
        with open(os.path.join(ROOT, y), "rb") as f:
            if b"\r\n" in f.read() and y not in ESKI_CRLF:
                out.append("%s: satır sonları CRLF, LF olmalı" % y)
    toplam = sum(c["max"] for c in _tadim())
    if toplam != 100:
        out.append("db/tadim.json: oranların toplamı %s, 100 olmalı" % toplam)
    return out


def _tadim():
    t = json.loads(oku("db/tadim.json"))
    return t if isinstance(t, list) else t.get("tadim") or t.get("criteria") or t.get("kriterler")


@denetim("depo")
def depo():
    """Herkese açık depoya girmemesi gereken dosya izleniyor mu, gizli kalıplardan biri geçiyor mu"""
    d, cikti = calistir(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    if d:
        return []  # git yoksa (ör. arşivden açılmış kopya)
    izlenen = [y for y in cikti.split("\0") if y]
    out = ["%s depoya girmemeli" % y for y in izlenen if YASAK_YOL.match(y)]
    if not os.path.isfile(KALIPLAR):
        print("        (gizli kalıp dosyası bu bilgisayarda yok, o arama atlandı: yedekler/yayin/gizli-kaliplar.txt)")
        return out
    k = kaliplar()
    metin = [y for y in izlenen if os.path.isfile(os.path.join(ROOT, y)) and not re.search(r"\.(webp|png|jpe?g|woff2|ico|glb)$", y)]
    for y in metin:
        with open(os.path.join(ROOT, y), encoding="utf-8", errors="replace") as f:
            s = f.read()
        for ad, r in k:
            for m in r.finditer(s):
                out.append("%s:%d: gizli kalıp (%s)" % (y, satir(s, m.start()), ad))  # bulunan metin yazılmaz
    return out


def kaliplar():
    """Her satır: ad <sekme> düzenli ifade. # ile başlayan satır açıklama."""
    out = []
    with open(KALIPLAR, encoding="utf-8") as f:
        for n, x in enumerate(f.read().splitlines(), 1):
            if x.strip() and not x.startswith("#"):
                ad, _, r = x.partition("\t")
                if not r:
                    raise SystemExit("gizli-kaliplar.txt:%d: ad ile kalıp arasında sekme yok" % n)
                out.append((ad.strip(), re.compile(r.strip())))
    return out


# ---------- uzun denetimler (--tam) ----------
@denetim("bicim", tam=True)
def bicim():
    """Stiller ve betikler Prettier biçiminde mi (düzeltmek için: npx prettier --write)"""
    d, c = calistir(["npx", "--yes", arac("prettier"), "--check", "public/assets/**/*.{js,css}", "araclar/goz/*.js", "tests/birim/*.js", "eslint.config.mjs", "--no-error-on-unmatched-pattern"])
    return [] if d == 0 else [x for x in c.splitlines() if "warn" in x or "error" in x.lower()][:40] or ["prettier çalışmadı: " + c.strip()[-300:]]


@denetim("lint", tam=True)
def lint():
    """Betiklerde tanımsız ya da kullanılmayan ad, @gerek satırında yazmayan bağımlılık (ESLint)"""
    d, c = calistir(["npx", "--yes", arac("eslint"), "public/assets", "--format", "unix"])
    if d and "unix" in c and "formatter" in c:
        d, c = calistir(["npx", "--yes", arac("eslint"), "public/assets"])
    return [] if d == 0 else [x for x in c.splitlines() if x.strip() and "EBADENGINE" not in x][:60] or ["eslint çalışmadı"]


@denetim("birim", tam=True)
def birim():
    """Puan, sıra, kategori ve metin kurallarının denemeleri (tests/birim)"""
    out = []
    for y in dosyalar("tests/birim/*.py", "tests/birim/*.test.js"):
        d, c = calistir([sys.executable if y.endswith(".py") else "node", y])
        if d:
            out.append("%s:\n%s" % (y, "\n".join("          " + x for x in c.strip().splitlines()[-25:])))
    return out


def _deneme(yol):
    d, c = calistir([sys.executable, yol])
    return [] if d == 0 else [yol + ":\n" + "\n".join("          " + x for x in c.strip().splitlines()[-25:])]


@denetim("hesap", tam=True)
def hesap():
    """Hesap, misafir, puan ve adres denemesi (tests/hesap_dene.py; geçici veriyle)"""
    return _deneme("tests/hesap_dene.py")


@denetim("misafir", tam=True)
def misafir():
    """Misafirin değerlendirmesi: dosyaları, onaya gönderme, iki hesabın onayı, yayın, silme (tests/misafir_dene.py; geçici veriyle)"""
    return _deneme("tests/misafir_dene.py")


@denetim("prova", tam=True)
def prova():
    """git'teki son kayıt canlı sitedeki dosyalarla çalışıyor mu (araclar/yayin/prova.py; kaydedilmemiş değişiklik görülmez)"""
    d, c = calistir([sys.executable, "araclar/yayin/prova.py"])
    return [] if d == 0 else [c.strip()]


def main(argv):
    for akis in (sys.stdout, sys.stderr):
        try:
            akis.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    if "--liste" in argv:
        for ad, f, tam in DENETIM:
            print("%-11s%s%s" % (ad, "(--tam) " if tam else "", f.__doc__))
        return 0
    secili = [a for a in argv if not a.startswith("--")]
    bilinmeyen = set(secili) - {ad for ad, _, _ in DENETIM}
    if bilinmeyen:
        print("bilinmeyen denetim: " + ", ".join(sorted(bilinmeyen)) + "; adlar: python araclar/kontrol.py --liste")
        return 2
    hata = 0
    for ad, f, tam in DENETIM:
        if (secili and ad not in secili) or (not secili and tam and "--tam" not in argv):
            continue
        sorun = f()
        print("%s  %-11s%s" % ("HATA " if sorun else "tamam", ad, "" if sorun else f.__doc__), flush=True)
        for s in sorun:
            print("        " + s)
        hata += len(sorun)
    print("\n%s" % ("%d sorun var" % hata if hata else "Hepsi tamam"))
    return 1 if hata else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
