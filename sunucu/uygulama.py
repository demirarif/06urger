# -*- coding: utf-8 -*-
"""Sunucunun başlatılması."""
import argparse
import os
import socket
import sys
from http.server import ThreadingHTTPServer

from . import ayar
from .api import Api
from .api_misafir import MisafirApi
from .api_panel import PanelApi
from .ayar import ALAN, ROOT
from .istek import Istek
from .medya import Medya
from .sayfalar import Sayfalar
from .veritabani import veri_klasoru


class Handler(Sayfalar, Api, PanelApi, MisafirApi, Medya, Istek):
    """Sunucunun işleyicisi; her parçası kendi dosyasında."""


def lan_addresses():
    found = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("10.255.255.255", 1))
            found.append(s.getsockname()[0])
        finally:
            s.close()
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip not in found:
                found.append(ip)
    except OSError:
        pass
    return [ip for ip in found if not ip.startswith("127.") and not ip.startswith("169.254.") and ip != "0.0.0.0"]


def main():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="06urger sunucusu")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT") or 8606))
    ap.add_argument("--host", default=os.environ.get("HOST") or "127.0.0.1")
    ap.add_argument("--data", default=os.path.join(ROOT, "data"))
    args = ap.parse_args()
    veri_klasoru(args.data)
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer.request_queue_size = 128  # sayfa aynı anda çok dosya isteyince bağlantı reddedilmesin
    try:
        httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    except OSError as e:
        print("06urger başlatılamadı: %s:%d kullanılamıyor (%s)" % (args.host, args.port, e), flush=True)
        sys.exit(1)
    pid_file = os.path.join(ayar.DATA, "server.pid")
    with open(pid_file, "w", encoding="utf-8") as f:
        f.write(str(os.getpid()))
    shown = "127.0.0.1" if args.host in ("0.0.0.0", "") else args.host
    print("06urger çalışıyor: http://%s:%d (pid %d)" % (shown, args.port, os.getpid()), flush=True)
    if args.host in ("0.0.0.0", ""):
        ips = lan_addresses()
        for ip in ips:
            print("Telefondan: http://%s:%d" % (ip, args.port), flush=True)
        if not ips:
            print("Telefondan: ağ adresi bulunamadı; Wi-Fi bağlantısını kontrol et.", flush=True)
    print("Yönetim paneli: %s   Durdurmak için Ctrl+C" % ("https://yonetim.%s/" % ALAN if ALAN else "http://%s:%d/admin" % (shown, args.port)), flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        try:
            os.remove(pid_file)
        except OSError:
            pass
