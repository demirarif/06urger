# -*- coding: utf-8 -*-
"""Yayına göndermeden önceki denetim listesi ve gönderme. main dalına giden her şey canlı siteye girer.

    python araclar/yayin/gonder.py             denetler, hiçbir şey göndermez
    python araclar/yayin/gonder.py --gonder    denetler; hepsi tamamsa gönderir, sonra canlıya bakar
    python araclar/yayin/gonder.py --canli     yalnızca canlı siteye bakar: gönderilmiş son hal orada mı, sayfalar ve liste açılıyor mu

Sırasıyla bakılanlar:
  dal      main dalında mısın, kaydedilmemiş değişiklik var mı, uzaktaki main senin bildiğin gibi mi
  kimlik   gidecek kayıtlarda yalnızca GitHub'ın noreply adresi mi var (adres hiçbir zaman yazılmaz)
  istek    açık pull request var mı
  gizli    gidecek her kaydın eklediği satırlarda gizli kalıp var mı (kalıplar yedekler/yayin/gizli-kaliplar.txt; dosya yoksa gönderilmez)
  resim    var olan bir resmin üstüne yazılmış mı; yeni resimler canlıda açılıyor mu
  denetim  python araclar/kontrol.py --tam (yayın provası dahil)

Resim kuralı: tarayıcılar resimleri bir gün saklar. Bu yüzden değişen resim yeni adla konur ve önce tek başına gönderilir; canlıda açıldıktan
sonra onu kullanan sayfa, stil ve betikler ikinci gönderimle gider. Yoksa ilk gelenler resmi bulamaz ve bunu da bir gün hatırlar.

Bulut denemesi (tests/bulut_dene.py) canlı anahtarları istediği için burada çalışmaz; bulut.py değiştiyse ayrıca çalıştırılır."""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "araclar"))
import kontrol  # noqa: E402

SITE, PANEL = "https://06urger.com", "https://yonetim.06urger.com"
RESIM = re.compile(r"^public/.*\.(webp|png|jpe?g|svg|ico|woff2)$")
GONDER = ["git", "-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential", "push", "origin", "main"]


def git(*a):
    p = subprocess.run(["git", *a], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8", errors="replace")
    if p.returncode:
        raise SystemExit("git %s: %s" % (a[0], p.stderr.strip()[:300]))
    return p.stdout.strip()


def al(adres, yontem="GET"):
    """(durum, gövde); ara belleğe takılmamak için adrese her seferinde değişen bir sorgu eklenmez, sunucunun verdiği hal okunur."""
    try:
        with urllib.request.urlopen(urllib.request.Request(adres, method=yontem, headers={"User-Agent": "06urger-gonder"}), timeout=30) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except OSError as e:
        return 0, str(e).encode()


# ---------- göndermeden önce ----------
def dal(aralik):
    out = []
    if git("rev-parse", "--abbrev-ref", "HEAD") != "main":
        out.append("main dalında değilsin: %s" % git("rev-parse", "--abbrev-ref", "HEAD"))
    if git("status", "--porcelain", "--untracked-files=no"):
        out.append("kaydedilmemiş değişiklik var (git status)")
    uzak = git("ls-remote", "origin", "refs/heads/main").split("\t")[0]
    if uzak != git("rev-parse", "origin/main"):
        out.append("uzaktaki main değişmiş; önce: git fetch origin")
    elif subprocess.run(["git", "merge-base", "--is-ancestor", uzak, aralik.split("..")[1]], cwd=ROOT).returncode:
        out.append("uzaktaki main bu dalın geçmişinde yok; önce birleştir")
    return out


def kimlik(aralik):
    out = []
    if git("config", "user.email").count("users.noreply.github.com") != 1:
        out.append("git kimliği noreply adresi değil (git config user.email)")
    for k in git("log", "--format=%h %ae %ce", aralik).splitlines():
        if k.count("users.noreply.github.com") + k.count(" noreply@github.com") != 2:
            out.append("%s: kaydın yazarında ya da göndereninde noreply olmayan bir adres var" % k.split()[0])
    return out


def istek(aralik):
    p = subprocess.run(["gh", "pr", "list", "--state", "open", "--json", "number,title"], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8")
    if p.returncode:
        return ["gh pr list çalışmadı: " + p.stderr.strip()[:200]]
    return ["açık pull request: #%d %s" % (x["number"], x["title"]) for x in json.loads(p.stdout)]


def gizli(aralik):
    """Son halde silinmiş bile olsa ara kayıtlardan biri depoya girerse herkes görür; bu yüzden kayıt kayıt bakılır."""
    if not os.path.isfile(kontrol.KALIPLAR):
        return ["yedekler/yayin/gizli-kaliplar.txt yok; bu dosya olmadan gönderilmez"]
    kalip, out, kayit, yol = kontrol.kaliplar(), [], "", ""
    for x in git("log", "-p", "--no-color", "--no-ext-diff", "--format=kayit:%h", aralik).splitlines():
        if x.startswith("kayit:"):
            kayit = x[6:]
        elif x.startswith("+++ b/"):
            yol = x[6:]
            if kontrol.YASAK_YOL.match(yol):
                out.append("%s: %s depoya girmemeli" % (kayit, yol))
        elif x.startswith("+") and not x.startswith("+++"):
            out += ["%s: %s içinde gizli kalıp (%s)" % (kayit, yol, ad) for ad, r in kalip if r.search(x[1:])]  # bulunan metin yazılmaz
    for x in git("log", "--format=%h%x09%B%x00", aralik).split("\0"):
        k, _, metin = x.strip().partition("\t")
        out += ["%s: kaydın açıklamasında gizli kalıp (%s)" % (k, ad) for ad, r in kalip if r.search(metin)]
    return sorted(set(out))


def resim(aralik):
    yeni, ustune, baska = [], [], []
    for x in git("diff", "--name-status", "--no-renames", *aralik.split("..")).splitlines():
        hal, yol = x.split("\t", 1)
        if RESIM.match(yol):
            if hal == "A":
                yeni.append(yol)
            elif hal == "M":
                ustune.append(yol)
        elif yol.startswith("public/") and hal != "D":
            baska.append(yol)
    out = ["%s: var olan resmin üstüne yazılmış; yeni bir adla koy, yoksa ziyaretçiler bir gün eskisini görür" % y for y in ustune]
    if baska:  # yalnızca resim gidiyorsa ilk gönderimdir, beklenecek bir şey yok
        eksik = [y for y in yeni if al(SITE + y[len("public"):], "HEAD")[0] != 200]
        if eksik:
            out.append("%d yeni resim canlıda yok: önce yalnızca resimleri içeren kaydı gönder, açıldığını gör, sonra kalanını gönder\n          %s" % (len(eksik), "\n          ".join(eksik[:12])))
    return out


def denetim(aralik):
    p = subprocess.run([sys.executable, os.path.join(ROOT, "araclar", "kontrol.py"), "--tam"], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8", errors="replace")
    return [] if p.returncode == 0 else [x for x in p.stdout.splitlines() if x.strip() and not x.startswith("tamam")]


# ---------- gönderdikten sonra ----------
def canli(kayit, sure=300):
    """Canlı site bu kaydı veriyor mu (sayfa, stil ve betikler bayt bayt), sayfalar, liste ve panel açılıyor mu."""
    dosya = [y for y in git("ls-tree", "-r", "--name-only", kayit, "public").splitlines() if re.search(r"\.(html|css|js)$", y)]
    son, kalan = time.time() + sure, dosya
    while True:
        fark = []
        for y in kalan:
            yerel = subprocess.run(["git", "show", "%s:%s" % (kayit, y)], cwd=ROOT, stdout=subprocess.PIPE).stdout
            adres = y[len("public"):]
            if y.endswith(("/admin.html", "/misafir.html")):
                adres = PANEL + adres[:-5]
            else:
                adres = SITE + (adres[:-5] if adres.endswith(".html") else adres)
            d, govde = al(adres.replace("/index", "/"))
            if govde != yerel and not (y.endswith("/404.html") and d == 404):
                fark.append(y)
        if not fark or time.time() > son:
            break
        kalan = fark
        time.sleep(15)
    out = ["canlıda eski ya da eksik: " + y for y in fark[:20]]
    d, govde = al(SITE + "/api/public/benchmark")
    try:
        yerler = json.loads(govde)["places"]
    except (ValueError, KeyError):
        yerler = []
    if d != 200 or not yerler:
        return out + ["açık liste gelmedi: %d" % d]
    for ad, adres, beklenen in (("mekan sayfası", SITE + "/m/" + yerler[0]["slug"], 200), ("olmayan sayfa", SITE + "/boyle-bir-sayfa-yok", 404),
                                ("panel durumu", PANEL + "/api/admin/state", 200), ("oturumsuz panel", PANEL + "/api/admin/overview", 401),
                                ("panelin site adresinde kapalı olması", SITE + "/api/admin/state", 404)):
        d = al(adres)[0]
        if d != beklenen:
            out.append("%s: %d geldi, %d bekleniyordu" % (ad, d, beklenen))
    print("        %d dosya aynı, listede %d mekan" % (len(dosya) - len(fark), len(yerler)))
    return out


def yaz(ad, sorun):
    print("%s  %s" % ("HATA " if sorun else "tamam", ad), flush=True)
    for s in sorun:
        print("        " + s)
    return bool(sorun)


def main():
    for akis in (sys.stdout, sys.stderr):
        akis.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Yayına gönderme denetimi")
    ap.add_argument("--gonder", action="store_true", help="hepsi tamamsa gönder")
    ap.add_argument("--canli", action="store_true", help="yalnızca canlı siteye bak")
    a = ap.parse_args()
    if a.canli:
        return yaz("canlı site, origin/main ile", canli("origin/main", 0))
    aralik = "origin/main..HEAD"
    kayitlar = git("log", "--format=%h %s", aralik).splitlines()
    if not kayitlar:
        print("Gönderilecek kayıt yok.")
        return 0
    print("Gidecek kayıtlar (%d):\n  %s\n" % (len(kayitlar), "\n  ".join(kayitlar[:30])))
    hata = [ad for ad, f in (("dal", dal), ("kimlik", kimlik), ("istek", istek), ("gizli", gizli), ("resim", resim), ("denetim", denetim)) if yaz(ad, f(aralik))]
    if hata:
        print("\nGönderilmedi. Düzeltilecek: " + ", ".join(hata))
        return 1
    if not a.gonder:
        print("\nHepsi tamam, hiçbir şey gönderilmedi. Görünüşü değiştiren iş Arif'e gösterilip onaylandıysa: python araclar/yayin/gonder.py --gonder")
        return 0
    if subprocess.run(GONDER, cwd=ROOT).returncode:
        print("\nGönderme başarısız.")
        return 1
    print("\nGönderildi. Canlı sitenin yenilenmesi bekleniyor, en çok beş dakika.")
    return yaz("canlı site", canli("HEAD"))


if __name__ == "__main__":
    sys.exit(main())
