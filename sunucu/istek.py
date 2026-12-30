# -*- coding: utf-8 -*-
"""İstek ve yanıt: JSON, dosya gönderme, çerez, oturum, giriş sınırı."""
import gzip
import json
import mimetypes
import os
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler

import bulut
from .ayar import ALAN, BULUT, MAX_JSON, MISAFIR_GUN, PUBLIC, SESSION_DAYS, UZAK, VEKIL
from .hesap import hesap
from .metin import ApiError, anahtar

STATIC_MIME = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
    ".ttf": "font/ttf", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
    ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json",
}
FAILS = {}
FAILS_LOCK = threading.Lock()
SIKISAN = (".html", ".css", ".js", ".json", ".svg", ".txt")
SIKISIK = {}  # {dosya: (etag, gzip'li içerik)}


def sikistir(full, etag):
    v = SIKISIK.get(full)
    if not v or v[0] != etag:
        with open(full, "rb") as f:
            v = SIKISIK[full] = (etag, gzip.compress(f.read(), 6))
    return v[1]


def safe_join(base, rel):
    """rel: çözülmüş (unquote edilmiş) göreli yol. Güvenli değilse None."""
    if not rel or "\x00" in rel or "\\" in rel or ":" in rel or rel.startswith("/"):
        return None
    parts = rel.split("/")
    if any(p in ("", ".", "..") or p.startswith(".") for p in parts):
        return None
    full = os.path.realpath(os.path.join(base, *parts))
    base_real = os.path.realpath(base)
    try:
        if os.path.commonpath([full, base_real]) != base_real or full == base_real:
            return None
    except ValueError:
        return None
    if not os.path.isfile(full):
        return None
    return full


class Istek(BaseHTTPRequestHandler):
    """Bir isteğin okunması ve yanıtlanması: JSON, dosya, çerez, oturum, hatalı giriş sınırı."""

    protocol_version = "HTTP/1.1"
    server_version = "06urger"
    sys_version = ""
    govde = None  # okunan istek gövdesi; istek baştan çalışırsa yeniden gerekir

    def log_message(self, fmt, *args):
        pass

    # ---------- yanıt yardımcıları ----------
    def gzip_olur(self):
        return not BULUT and "gzip" in (self.headers.get("Accept-Encoding") or "")

    def send_json(self, status, obj, extra=None, cache="no-store"):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        gz = len(data) > 2048 and self.gzip_olur()
        if gz:
            data = gzip.compress(data, 5)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or []):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_plain(self, status, text):
        data = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def yonlendir(self, adres):
        self.send_response(302)
        self.send_header("Location", adres)
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def yok(self):
        """Bilinmeyen adres: sitenin kendi sayfası (Vercel aynı dosyayı kendisi gösterir)."""
        try:
            with open(os.path.join(PUBLIC, "404.html"), "rb") as f:
                govde = f.read()
        except OSError:
            return self.send_plain(404, "Bulunamadı")
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(govde)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(govde)

    def send_file(self, full, ranged=False, cache="no-cache"):
        ext = os.path.splitext(full)[1].lower()
        ctype = STATIC_MIME.get(ext) or mimetypes.guess_type(full)[0] or "application/octet-stream"
        try:
            st = os.stat(full)
            size, etag = st.st_size, '"%x-%x"' % (st.st_mtime_ns, st.st_size)
            f = open(full, "rb")
        except OSError:
            return self.send_plain(404, "Bulunamadı")
        if etag in (self.headers.get("If-None-Match") or "") and not self.headers.get("Range"):
            f.close()  # tarayıcıdaki kopya güncel
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache)
            self.end_headers()
            return
        if ext in SIKISAN and size > 1024 and not ranged and self.gzip_olur():
            f.close()
            data = sikistir(full, etag)
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", cache)
            self.send_header("ETag", etag)
            self.send_header("Vary", "Accept-Encoding")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)
            return
        with f:
            start, end, status = 0, size - 1, 200
            rng = self.headers.get("Range") if ranged else None
            if rng:
                m = re.match(r"^bytes=(\d*)-(\d*)$", rng.strip())
                if m and (m.group(1) or m.group(2)):
                    if m.group(1):
                        start = int(m.group(1))
                        if m.group(2):
                            end = min(int(m.group(2)), size - 1)
                    else:
                        start = max(0, size - int(m.group(2)))
                    if start > end or start >= size:
                        self.send_response(416)
                        self.send_header("Content-Range", "bytes */%d" % size)
                        self.send_header("Content-Length", "0")
                        self.end_headers()
                        return
                    status = 206
            length = end - start + 1 if size else 0
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(length))
            self.send_header("Cache-Control", cache)
            self.send_header("ETag", etag)
            if ext in SIKISAN:
                self.send_header("Vary", "Accept-Encoding")
            self.send_header("X-Content-Type-Options", "nosniff")
            if ranged:
                self.send_header("Accept-Ranges", "bytes")
            if status == 206:
                self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
            self.end_headers()
            if self.command == "HEAD":
                return
            f.seek(start)
            left = length
            try:
                while left > 0:
                    chunk = f.read(min(256 * 1024, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (ConnectionError, OSError):
                self.close_connection = True

    # ---------- istek yardımcıları ----------
    def read_json(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = 0
        if n > MAX_JSON:
            self.close_connection = True
            raise ApiError(413, "İstek çok büyük.")
        if self.govde is None:
            self.govde = self.rfile.read(n) if n > 0 else b""
        raw = self.govde
        if not raw.strip():
            return {}
        try:
            obj = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, "Geçersiz JSON.")
        if not isinstance(obj, dict):
            raise ApiError(400, "Geçersiz istek gövdesi.")
        return obj

    def istemci(self):
        """Hatalı giriş sayacı için ziyaretçinin adresi."""
        if VEKIL:
            ip = self.headers.get("X-Real-IP") or (self.headers.get("X-Forwarded-For") or "").split(",")[-1]
            if ip.strip():
                return ip.strip()[:64]
        return self.client_address[0]

    def bu_bilgisayar(self):
        return not VEKIL and not self.headers.get("X-Forwarded-For") and self.client_address[0] in ("127.0.0.1", "::1")

    def https_mi(self):
        return VEKIL or (self.headers.get("X-Forwarded-Proto") or "").lower() == "https"

    def adres(self):
        """İsteğin geldiği adres (kapısıyla); tanınmayan biçimde boş."""
        h = (self.headers.get("Host") or "").strip().lower()
        return h if re.match(r"^[a-z0-9.-]+(:\d+)?$", h) else ""

    def panel_adresi(self):
        """İstek yonetim. alt alan adına mı geldi?"""
        h = self.adres().split(":")[0]
        return h == "yonetim." + ALAN if ALAN else h.startswith("yonetim.")

    def site(self):
        """Açık sitenin adresi; panel siteyle aynı adresteyse boş."""
        if not self.panel_adresi():
            return ""
        return "https://" + ALAN if ALAN else "%s://%s" % ("https" if self.https_mi() else "http", self.adres()[len("yonetim."):])

    # Panel (sid) ve misafir (mid) oturumları ayrı çerezde durur; aynı tarayıcıda birbirini kapatmaz.
    def cerez(self, ad, deger, sure):
        return ("Set-Cookie", "%s=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d%s" % (ad, deger, sure, "; Secure" if self.https_mi() else ""))

    def cookie(self, ad):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == ad and v:
                return v
        return None

    def current_user(self, con):
        r = con.execute("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id "
                        "WHERE s.token=? AND s.expires_at>?", (self.cookie("sid") or "", int(time.time()))).fetchone()
        return hesap(r) if r else None

    def current_guest(self, con):
        r = con.execute("SELECT s.kod_id, s.ad FROM sessions s JOIN misafir_kod k ON k.id=s.kod_id "
                        "WHERE s.token=? AND s.expires_at>? AND k.aktif=1", (self.cookie("mid") or "", int(time.time()))).fetchone()
        return {"kod_id": r["kod_id"], "ad": r["ad"], "anahtar": anahtar(r["ad"]) or r["ad"]} if r else None

    def new_session(self, con, uid=None, kod_id=None, ad=None):
        token, age = secrets.token_urlsafe(32), (SESSION_DAYS if uid else MISAFIR_GUN) * 86400
        con.execute("INSERT INTO sessions(token, user_id, expires_at, kod_id, ad) VALUES(?,?,?,?,?)",
                    (token, uid, int(time.time()) + age, kod_id, ad))
        return self.cerez("sid" if uid else "mid", token, age)

    def deneme_siniri(self, tur):
        """Aynı adresten 5 dakikada en çok 5 hatalı giriş."""
        if UZAK:
            if bulut.hatali_sayisi(tur, self.istemci()) >= 5:
                raise ApiError(429, "Çok fazla hatalı deneme. 5 dakika sonra tekrar dene.")
            return
        k, now = (tur, self.istemci()), time.time()
        with FAILS_LOCK:
            FAILS[k] = [t for t in FAILS.get(k, []) if now - t < 300]
            if len(FAILS[k]) >= 5:
                raise ApiError(429, "Çok fazla hatalı deneme. 5 dakika sonra tekrar dene.")

    def hatali_deneme(self, tur):
        if UZAK:
            return bulut.hatali_ekle(tur, self.istemci())
        with FAILS_LOCK:
            FAILS.setdefault((tur, self.istemci()), []).append(time.time())
