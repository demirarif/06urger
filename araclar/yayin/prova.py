# -*- coding: utf-8 -*-
"""Yayın provası: git'teki son kayıt canlı sitede çalışır mı? Hiçbir şey göndermez, vercel komutu kullanmaz, gerçek veriye bakmaz.

    python araclar/yayin/prova.py [--kayit HEAD]

1. Kaydı geçici bir klasöre çıkarır ve hızlı denetimleri orada çalıştırır: bu bilgisayarda duran ama git'e eklenmemiş dosya burada yoktur.
2. .vercelignore satırlarına ve vercel.json içindeki excludeFiles kalıplarına uyan dosyaları siler; kalan, canlı sitedeki Python
   işlevinin gördüğü klasördür.
3. api/index.py dosyasını oradan, Vercel'in yaptığı gibi yükler, boş bir geçici veriyle birkaç isteğe yanıt aldırır. Proje klasöründen
   tek bir dosya bile açılırsa ya da beklenen yanıt gelmezse hata verir."""
import argparse
import fnmatch
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# İşlevin içinde çalışan bölüm: ayrı bir Python sürecinde, proje klasörünü bilmeden (-I)
ISLEV = r'''
import http.client, importlib.util, json, os, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
klasor, gecici, yasak = [os.path.realpath(p) for p in sys.argv[1:4]]
sys.dont_write_bytecode = True
disari = []
def izle(olay, bilgi):
    if olay == "open" and isinstance(bilgi[0], str):
        y = os.path.realpath(bilgi[0])
        if y.startswith(yasak + os.sep): disari.append(y)
sys.addaudithook(izle)
tam = os.path.abspath  # api/index.py geçici veriyi /tmp içine kurar; provada o da geçici klasörde kalır
os.path.abspath = lambda y: tam(os.path.join(gecici, y[5:]) if str(y).startswith("/tmp/") else y)
s = importlib.util.spec_from_file_location("index", os.path.join(klasor, "api", "index.py"))
m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
assert issubclass(m.handler, BaseHTTPRequestHandler), "api/index.py: handler sınıfı yok"
for ad, x in list(sys.modules.items()):
    if ad.split(".")[0] in ("server", "sunucu", "bulut"): assert os.path.realpath(x.__file__).startswith(klasor + os.sep), ad + " başka yerden geldi"
srv = ThreadingHTTPServer(("127.0.0.1", 0), m.handler); threading.Thread(target=srv.serve_forever, daemon=True).start()
def iste(yontem, yol, govde=None, **b):
    c = http.client.HTTPConnection("127.0.0.1", srv.server_address[1], timeout=20)
    c.request(yontem, yol, json.dumps(govde) if govde is not None else None, {k.replace("_", "-"): v for k, v in b.items()})
    r = c.getresponse(); v = r.read(); c.close()
    return r.status, dict((k.lower(), x) for k, x in r.getheaders()), json.loads(v) if v else None
hata = []
def bak(ad, kosul, ek=""):
    if not kosul: hata.append("%s %s" % (ad, str(ek)[:200]))
d, b, v = iste("GET", "/api/public/benchmark")
bak("açık liste", d == 200 and len(v["places"]) > 10 and v["criteria"] and v["tadim"] and any(p["logo"] for p in v["places"]), (d, v if d != 200 else ""))
bak("açık listenin Vercel saklama başlığı", "stale-while-revalidate" in b.get("vercel-cdn-cache-control", ""), b)
X = {"X_Requested_With": "06urger"}
for ad, istek, beklenen in (
    ("panel durumu", ("GET", "/api/admin/state"), 200), ("oturumsuz panel", ("GET", "/api/admin/overview"), 401), ("misafir durumu", ("GET", "/api/misafir/durum"), 200),
    ("başlıksız istek", ("POST", "/api/admin/login", {}), 403), ("olmayan adres", ("GET", "/api/yok"), 404)):
    d, b, v = iste(*istek); bak(ad, d == beklenen, (d, v))
d, b, v = iste("POST", "/api/admin/login", {"username": "yok", "password": "yok"}, **X); bak("yanlış şifre", d == 401, (d, v))
d, b, v = iste("POST", "/api/admin/setup", {"username": "x", "password": "deneme-1234"}, **X); bak("kurulum dışarıdan kapalı", d == 403, (d, v))
bak("proje klasöründen okunan dosya", not disari, disari[:5])
print(json.dumps({"hata": hata, "mekan": len(iste("GET", "/api/public/benchmark")[2]["places"]), "modul": sorted(a for a in sys.modules if a.split(".")[0] in ("server", "sunucu", "bulut"))}))
'''


def kaliplar(klasor):
    """vercel.json, functions, api/index.py, excludeFiles: {a/**,*.md} biçimindeki kalıplar"""
    with open(os.path.join(klasor, "vercel.json"), encoding="utf-8") as f:
        k = json.load(f)["functions"]["api/index.py"]["excludeFiles"]
    return k.strip("{}").split(",")


def haric(yol, kalip):
    return any(yol.startswith(k[:-2]) if k.endswith("/**") else "/" not in yol and fnmatch.fnmatch(yol, k) for k in kalip)


def yoksay(klasor):
    """.vercelignore satırlarına uyan yolu bulan işlev: / ile başlayan satır kökten, başlamayan her klasörde aranır"""
    yol = os.path.join(klasor, ".vercelignore")
    if not os.path.isfile(yol):
        return lambda y: False
    with open(yol, encoding="utf-8") as f:
        satirlar = [x.strip().rstrip("/") for x in f if x.strip() and not x.startswith("#")]
    if any(x.startswith("!") for x in satirlar):
        raise SystemExit("prova.py .vercelignore içindeki ! satırlarını bilmiyor; yoksay() işlevine ekle")

    def uyar(y):
        p = y.split("/")
        for k in satirlar:
            n = k[1:].split("/")
            if k.startswith("/") and len(p) >= len(n) and all(map(fnmatch.fnmatch, p, n)) or any(fnmatch.fnmatch(a, k) for a in p):
                return True
        return False

    return uyar


def prova(kayit="HEAD"):
    """Sorunları liste olarak döndürür; ikinci değer kısa özet."""
    ortam = {k: v for k, v in os.environ.items() if k not in ("DATABASE_URL", "DATABASE_URL_UNPOOLED", "BLOB_READ_WRITE_TOKEN", "ALAN", "VEKIL", "PORT", "HOST")}
    ortam.update(PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1", PYTHONIOENCODING="utf-8", VERCEL="1")
    arsiv = subprocess.run(["git", "archive", "--format=tar", kayit], cwd=ROOT, stdout=subprocess.PIPE, check=True).stdout
    calisma = tempfile.mkdtemp(prefix="06urger-prova-")
    try:
        klasor = os.path.join(calisma, "site")
        with tarfile.open(fileobj=io.BytesIO(arsiv)) as t:
            t.extractall(klasor, filter="data")
        p = subprocess.run([sys.executable, os.path.join(klasor, "araclar", "kontrol.py")], cwd=klasor, env=ortam, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8")
        if p.returncode:
            return ["git'teki kayıt tek başına denetimden geçmiyor (eklenmemiş dosya olabilir):\n" + p.stdout], ""
        kalip, yoksayilir, kalan = kaliplar(klasor), yoksay(klasor), []
        for k, _, ds in os.walk(klasor):
            for f in ds:
                yol = os.path.relpath(os.path.join(k, f), klasor).replace(os.sep, "/")
                if haric(yol, kalip) or yoksayilir(yol):
                    os.remove(os.path.join(k, f))
                else:
                    kalan.append(yol)
        betik = os.path.join(calisma, "islev.py")
        with open(betik, "w", encoding="utf-8") as f:
            f.write(ISLEV)
        p = subprocess.run([sys.executable, "-I", "-X", "utf8", betik, klasor, calisma, ROOT], cwd=klasor, env=ortam, stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8", timeout=120)
        if p.returncode:
            return ["api/index.py canlı sitedeki dosyalarla çalışmadı:\n" + p.stderr[-2500:]], ""
        s = json.loads(p.stdout.strip().splitlines()[-1])
        return s["hata"], "%d dosyayla çalıştı, listede %d mekan, modüller: %s" % (len(kalan), s["mekan"], " ".join(s["modul"]))
    finally:
        shutil.rmtree(calisma, ignore_errors=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    a = argparse.ArgumentParser(description="Yayın provası")
    a.add_argument("--kayit", default="HEAD", help="hangi git kaydı (varsayılan HEAD)")
    sorun, ozet = prova(a.parse_args().kayit)
    print("\n".join(sorun) if sorun else "Yayın provası tamam: " + ozet)
    sys.exit(1 if sorun else 0)
