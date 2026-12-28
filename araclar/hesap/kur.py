# -*- coding: utf-8 -*-
"""İlk hesapları (arif, ugur) ve dört misafir kodunu açar, ilk şifreleri bir kez ekrana yazar.

Proje klasöründe:  python araclar/hesap/kur.py [--data ./data]
Şifre unutulursa:  python araclar/hesap/kur.py --sifre ugur

Var olan hesaba ve kodlara dokunmaz. Şifreler veritabanında yalnızca özet olarak durur, hiçbir dosyaya yazılmaz.
İlk şifreyle giren kişi panelden önce kendi şifresini belirler.
"""
import argparse
import os
import secrets
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.dont_write_bytecode = True
sys.path.insert(0, ROOT)
import server  # noqa: E402

KISILER = (("arif", "Arif", "sahip"), ("ugur", "Uğur", "ekip"))
MISAFIR = 4


def ilk_sifre():
    return "%s%d" % (secrets.choice(server.KOD_KELIME), 1000 + secrets.randbelow(9000))


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="06urger hesapları")
    ap.add_argument("--data", default=os.path.join(ROOT, "data"))
    ap.add_argument("--sifre", metavar="KULLANICI", help="bu hesaba yeni bir ilk şifre ver")
    args = ap.parse_args()
    server.veri_klasoru(args.data)
    con = server.db()
    try:
        if args.sifre:
            r = con.execute("SELECT id, username FROM users WHERE username=? COLLATE NOCASE", (args.sifre,)).fetchone()
            if not r:
                raise SystemExit("Böyle bir hesap yok: %s" % args.sifre)
            sifre, salt = ilk_sifre(), secrets.token_bytes(16)
            con.execute("UPDATE users SET pass_hash=?, salt=?, sifre_degis=1 WHERE id=?", (server.hash_pw(sifre, salt), salt.hex(), r["id"]))
            con.execute("DELETE FROM sessions WHERE user_id=?", (r["id"],))
            con.commit()
            print("%s: yeni ilk şifre %s" % (r["username"], sifre))
            return
        for username, ad, rol in KISILER:
            if con.execute("SELECT 1 FROM users WHERE username=? COLLATE NOCASE", (username,)).fetchone():
                print("%s: hesap zaten var, dokunulmadı" % username)
                continue
            sifre = ilk_sifre()
            server.hesap_ac(con, username, sifre, ad, rol, True)
            print("%s: ilk şifre %s" % (username, sifre))
        kalan = list(server.KOD_KELIME)
        for _ in range(MISAFIR - con.execute("SELECT COUNT(*) FROM misafir_kod").fetchone()[0]):
            kelime = secrets.choice(kalan)
            kalan.remove(kelime)
            con.execute("INSERT INTO misafir_kod(kod, aktif, created_at) VALUES(?,1,?)", (server.yeni_kod(con, [kelime]), server.now_iso()))
        con.commit()
        print("Misafir kodları: " + ", ".join(r["kod"] for r in con.execute("SELECT kod FROM misafir_kod ORDER BY id")))
    finally:
        con.close()


if __name__ == "__main__":
    main()
