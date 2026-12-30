# -*- coding: utf-8 -*-
"""API girişi: yeniden deneme, hata yanıtı, kapılar (adres, başlık, oturum, ilk şifre, yetki), hesap işlemleri."""
import random
import secrets
import sqlite3
import sys
import time

import bulut
from .ayar import ALAN, BULUT
from .hesap import hash_pw, hesap, hesap_ac, sifre_dogru
from .listeler import get_settings, public_benchmark
from .metin import ApiError
from .veritabani import WRITE_LOCK, db


class Api:
    """Bütün /api istekleri buradan geçer. api_inner içindeki kapıların sırası önemlidir."""

    def api(self, path):
        son = time.monotonic() + 25
        while time.monotonic() < son:
            try:
                return self.api_dene(path)
            except bulut.Cakisma:  # aynı anda başka bir kayıt yapıldı; istek yeni veriyle baştan çalışır
                time.sleep(random.uniform(0.01, 0.25))
            except bulut.Ulasilamadi as e:
                sys.stderr.write("VERİTABANI %s %s: %s\n" % (self.command, path, e))
                break
        self.close_connection = True
        self.send_json(503, {"error": "Veritabanına ulaşılamadı. Birazdan yeniden dene."})

    def api_dene(self, path):
        con = db(bayat=path.startswith("/api/public/"))
        try:
            try:
                self.api_inner(con, path)
            except ApiError as e:
                con.rollback()
                extra = None
                if self.command in ("POST", "PUT") and e.status in (401, 403, 413, 400, 404, 411):
                    # gövde okunmamış olabilir; bağlantıyı kapat
                    self.close_connection = True
                    extra = [("Connection", "close")]
                self.send_json(e.status, {"error": e.message, "kod": e.kod} if e.kod else {"error": e.message}, extra)
            except sqlite3.IntegrityError:
                con.rollback()
                self.send_json(409, {"error": "Bu kayıt zaten var."})
        finally:
            con.close()

    def api_inner(self, con, path):
        m = self.command
        parts = [p for p in path.split("/") if p][1:]  # 'api' sonrası
        if m in ("GET", "HEAD") and parts == ["public", "benchmark"]:
            return self.acik_liste(con)
        # ALAN varken panel ve misafir uçları sitenin kendi adresinde kapalıdır
        if not parts or parts[0] not in ("admin", "misafir") or ALAN and not self.panel_adresi() and not (BULUT and self.adres().endswith(".vercel.app")):
            raise ApiError(404, "Böyle bir adres yok.")
        if m in ("POST", "PUT", "DELETE") and self.headers.get("X-Requested-With") != "06urger":
            raise ApiError(403, "Bu istek kabul edilmedi (X-Requested-With eksik).")
        sub = parts[1:]
        if parts[0] == "misafir":
            return self.misafir_api(con, m, sub)

        if m == "GET" and sub == ["state"]:
            n = con.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            return self.send_json(200, {"setup_needed": n == 0, "site": self.site(), "logo": get_settings(con)["logo"], "user": self.current_user(con)})
        if m == "POST" and sub == ["setup"]:
            return self.ilk_kurulum(con)
        if m == "POST" and sub == ["login"]:
            return self.giris(con)

        user = self.current_user(con)
        if not user:
            raise ApiError(401, "Oturum açman gerekiyor.")
        if m == "POST" and sub == ["logout"]:
            return self.cikis(con)
        if m == "POST" and sub == ["password"]:
            return self.sifre_degistir(con, user)
        if user["sifre_degis"]:
            raise ApiError(403, "Önce yeni şifreni belirle.", "sifre_degis")
        if sub[:1] in (["misafir"], ["puan"], ["users"]) and user["rol"] != "sahip":
            raise ApiError(403, "Bu bölüm yalnızca site sahibine açık.")

        kaynak = self.KAYNAK.get(sub[0]) if sub else None
        if kaynak:
            return getattr(self, kaynak)(con, m, sub, user)
        raise ApiError(404, "Böyle bir adres yok.")

    def acik_liste(self, con):
        """Sitenin okuduğu liste: GET /api/public/benchmark"""
        if BULUT:
            # Herkese aynı yanıt. Vercel son kopyayı saklar ve hemen verir, yenisini arkada ister: kimse sunucunun uyanmasını beklemez.
            # Panel her kayıttan sonra bu adresi bir kez ister (panel/cekirdek.js, siteyiTazele); kopya o anda yenilenir.
            ek = [("Vercel-CDN-Cache-Control", "max-age=1, stale-while-revalidate=2592000, stale-if-error=2592000")]
            if ALAN:
                ek.append(("Access-Control-Allow-Origin", "https://yonetim." + ALAN))
            return self.send_json(200, public_benchmark(con), ek, "public, max-age=0, must-revalidate")
        return self.send_json(200, public_benchmark(con))

    # ---------- hesap: ilk kurulum, giriş, çıkış, şifre ----------
    def ilk_kurulum(self, con):
        """POST /api/admin/setup"""
        body = self.read_json()
        with WRITE_LOCK:
            if con.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
                raise ApiError(409, "Kurulum zaten yapılmış. Giriş yap.")
            if not self.bu_bilgisayar():  # yoksa siteyi ilk bulan yönetici olurdu
                raise ApiError(403, "İlk hesap yalnızca sitenin çalıştığı bilgisayarda açılabilir.")
            uid = hesap_ac(con, body.get("username"), body.get("password"), body.get("ad"), "sahip")
            cookie = self.new_session(con, uid)
            con.commit()
        return self.send_json(200, {"user": hesap(con.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone())}, [cookie])

    def giris(self, con):
        """POST /api/admin/login"""
        self.deneme_siniri("hesap")
        body = self.read_json()
        username = str(body.get("username") or "").strip()
        password = str(body.get("password") or "")
        r = con.execute("SELECT * FROM users WHERE username=? COLLATE NOCASE", (username,)).fetchone()
        if not r:
            hash_pw(password, b"0" * 16)  # hesap yokken de aynı süre geçsin
        if not r or not sifre_dogru(r, password):
            self.hatali_deneme("hesap")
            raise ApiError(401, "Kullanıcı adı ya da şifre hatalı.")
        cookie = self.new_session(con, r["id"])
        con.commit()
        return self.send_json(200, {"user": hesap(r)}, [cookie])

    def cikis(self, con):
        """POST /api/admin/logout"""
        self.read_json()
        con.execute("DELETE FROM sessions WHERE token=?", (self.cookie("sid"),))
        con.commit()
        return self.send_json(200, {"ok": True}, [self.cerez("sid", "", 0)])

    def sifre_degistir(self, con, user):
        """POST /api/admin/password"""
        body = self.read_json()
        r = con.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone()
        if not user["sifre_degis"] and not sifre_dogru(r, str(body.get("current") or "")):
            raise ApiError(400, "Şimdiki şifren hatalı.")
        new = str(body.get("new") or "")
        if len(new) < 8:
            raise ApiError(400, "Yeni şifre en az 8 karakter olmalı.")
        if sifre_dogru(r, new):
            raise ApiError(400, "Yeni şifre eskisinden farklı olmalı.")
        salt = secrets.token_bytes(16)
        with WRITE_LOCK:
            con.execute("UPDATE users SET pass_hash=?, salt=?, sifre_degis=0 WHERE id=?", (hash_pw(new, salt), salt.hex(), user["id"]))
            con.execute("DELETE FROM sessions WHERE user_id=? AND token<>?", (user["id"], self.cookie("sid")))
            con.commit()
        return self.send_json(200, {"user": self.current_user(con)})
