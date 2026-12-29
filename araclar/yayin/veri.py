# -*- coding: utf-8 -*-
"""Canlı sitenin veritabanını indirir ya da bu bilgisayardakini canlıya koyar. Proje klasöründe:

    vercel env run -e production -- python araclar/yayin/veri.py indir    yedekler/canli-<tarih>.db olarak indirir
    vercel env run -e production -- python araclar/yayin/veri.py yukle --canlidaki-silinsin
                                                                          data/06urger.db dosyasını canlıya koyar

yukle canlıdaki notların, şifrelerin ve kodların yerine geçer; site açıldıktan sonra kullanılmaz. psycopg gerekir (requirements.txt).
Neon'daki eski sürümler silinmez: son 100 kayıt ve son 60 günün her gününden birer kopya durur (depo tablosu).
"""
import os
import sqlite3
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.dont_write_bytecode = True
sys.path.insert(0, ROOT)
import bulut  # noqa: E402


def ozet(con):
    say = lambda t: con.execute("SELECT COUNT(*) FROM %s" % t).fetchone()[0]  # noqa: E731
    return "%d mekan, %d hesap, %d misafir kodu, %d not, %d dosya" % tuple(say(t) for t in ("places", "users", "misafir_kod", "puan", "media"))


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    is_ = " ".join(sys.argv[1:])
    if is_ not in ("indir", "yukle --canlidaki-silinsin"):
        raise SystemExit(__doc__)
    surum, veri = bulut.cek()
    if is_ == "indir":
        if veri is None:
            raise SystemExit("Canlıda henüz veri yok.")
        yol = os.path.join(ROOT, "yedekler", time.strftime("canli-%Y-%m-%d-%H%M.db"))
        os.makedirs(os.path.dirname(yol), exist_ok=True)
        with open(yol, "wb") as f:
            f.write(veri)
        con = sqlite3.connect(yol)
        print("İndirildi, sürüm %d: %s (%s)" % (surum, yol, ozet(con)))
        return con.close()
    kaynak = sqlite3.connect("file:%s?mode=ro" % os.path.join(ROOT, "data", "06urger.db").replace("\\", "/"), uri=True)
    con = sqlite3.connect(":memory:", factory=bulut.Baglanti)
    kaynak.backup(con)
    kaynak.close()
    con.execute("DELETE FROM sessions")  # bu bilgisayardaki oturumlar canlıya taşınmaz
    con.surum = surum
    con.commit()
    print("Canlıya kondu, sürüm %d (%s)" % (con.surum, ozet(con)))


if __name__ == "__main__":
    main()
