# -*- coding: utf-8 -*-
"""Sayfa adresleri ve dosyalar.

Yeni sayfa: public/<ad>.html ve ayar.SAYFA içine adresi. Canlı sitede sayfaları Vercel verir (cleanUrls: /<ad> kendiliğinden açılır; adı dosyadan farklıysa vercel.json, rewrites)."""
import os
import sys
from urllib.parse import unquote, urlsplit

from . import ayar
from .ayar import ALAN, PUBLIC, SAYFA
from .istek import safe_join


class Sayfalar:
    """Adres hangi sayfayı ya da dosyayı açar. /api altı api.py içindedir."""

    # ---------- yönlendirme ----------
    def do_GET(self):
        self.route()

    def do_HEAD(self):
        self.route()

    def do_POST(self):
        self.route()

    def do_PUT(self):
        self.route()

    def do_DELETE(self):
        self.route()

    def route(self):
        self.govde, self.yazilan = None, ()
        try:
            adres = urlsplit(self.path)
            raw_path, sorgu = adres.path, "?" + adres.query if adres.query else ""
            path = unquote(raw_path)
            if path.startswith("/api/") or path == "/api":
                return self.api(path)
            # API dışındaki istek gövdeleri okunmaz
            if self.command not in ("GET", "HEAD"):
                self.close_connection = True
                return self.send_plain(405, "Yönteme izin yok")
            if "\x00" in path or "\\" in path or ".." in path.split("/") or "%" in path and ".." in unquote(path):
                return self.send_plain(404, "Bulunamadı")
            yer = path.rstrip("/") or "/"
            if yer in ("/admin.html", "/misafir.html"):
                yer = yer[:-5]
            sayfa = "benchmark.html" if path.startswith("/m/") else SAYFA.get(yer)
            if self.panel_adresi():
                if yer == "/admin":
                    return self.yonlendir("/")
                if yer in ("/", "/misafir"):
                    return self.send_file(os.path.join(PUBLIC, "admin.html" if yer == "/" else "misafir.html"))
                if sayfa:  # sitenin kendi sayfaları yönetim adresinde açılmaz
                    return self.yonlendir(self.site() + raw_path + sorgu)
            else:
                if ALAN and self.adres().split(":")[0] == "www." + ALAN:
                    return self.yonlendir("https://" + ALAN + raw_path + sorgu)
                if yer in ("/admin", "/misafir"):
                    if ALAN:
                        return self.yonlendir("https://yonetim.%s%s" % (ALAN, "/" if yer == "/admin" else yer))
                    return self.send_file(os.path.join(PUBLIC, yer[1:] + ".html"))
                if sayfa:
                    return self.send_file(os.path.join(PUBLIC, sayfa))
            if path.startswith("/uploads/"):
                full = safe_join(ayar.UPLOADS, path[len("/uploads/"):])
                if not full:
                    return self.send_plain(404, "Bulunamadı")
                return self.send_file(full, cache="private, max-age=3600")
            full = safe_join(PUBLIC, path.lstrip("/")) if path.startswith("/") and not path.startswith("//") else None
            if not full or not os.path.isfile(full):
                return self.send_plain(404, "Bulunamadı") if path.startswith("/assets/") else self.yok()
            return self.send_file(full)
        except (ConnectionError, BrokenPipeError):
            self.close_connection = True
        except Exception as e:  # beklenmeyen hata
            sys.stderr.write("HATA %s %s: %r\n" % (self.command, self.path, e))
            try:
                self.close_connection = True
                self.send_json(500, {"error": "Sunucu hatası."})
            except Exception:
                pass
