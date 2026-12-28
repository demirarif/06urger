"""Geliştirme için sahte sunucu: public/ klasörünü ve örnek API yanıtlarını verir. Kullanım: python tests/mock_server.py 8620"""
import sys, json, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public'); FX = os.path.join(ROOT, 'tests', 'fixtures')
class H(SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=PUB, **k)
    def translate_path(s, path):
        p = path.split('?')[0].split('#')[0]
        if p.startswith('/tests/'):
            return os.path.join(ROOT, *[x for x in p.split('/') if x and x != '..'])
        return super().translate_path(path)
    def _json(s, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        s.send_response(code); s.send_header('Content-Type', 'application/json; charset=utf-8')
        s.send_header('Content-Length', str(len(b))); s.send_header('Cache-Control', 'no-store'); s.end_headers(); s.wfile.write(b)
    def _fx(s, n): return json.load(open(os.path.join(FX, n), encoding='utf-8'))
    def end_headers(s):
        if not s.path.startswith('/api/'): s.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def do_GET(s):
        p = s.path.split('?')[0]
        if p == '/api/public/benchmark': return s._json(s._fx('benchmark.json'))
        if p == '/api/admin/state': return s._json({'setup_needed': False, 'site': '', 'user': {'id': 1, 'username': 'demo', 'ad': 'Demo', 'rol': 'sahip', 'sifre_degis': False}})
        if p == '/api/admin/overview': return s._json(s._fx('admin-overview.json'))
        if p == '/api/admin/users': return s._json({'users': [{'id': 1, 'username': 'demo', 'ad': 'Demo', 'rol': 'sahip', 'sifre_degis': False}]})
        if p.startswith('/api/'): return s._json({'error': 'Bulunamadı'}, 404)
        if p == '/': s.path = '/index.html'
        elif p in ('/benchmark', '/benchmark/') or p.startswith('/m/'): s.path = '/benchmark.html'
        elif p in ('/harita', '/admin', '/misafir'): s.path = p + '.html'
        elif p == '/nasil-puanliyoruz': s.path = '/yontem.html'
        return super().do_GET()
    def _mut(s):
        n = int(s.headers.get('Content-Length') or 0)
        if n: s.rfile.read(n)
        s._json({'ok': True, 'mock': True})
    do_POST = do_PUT = do_DELETE = _mut
    def log_message(s, *a): pass
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8620
os.makedirs(os.path.join(ROOT, '.qa'), exist_ok=True)
open(os.path.join(ROOT, '.qa', 'mock-%d.pid' % port), 'w').write(str(os.getpid()))
print('mock: http://127.0.0.1:%d (pid %d)' % (port, os.getpid()), flush=True)
ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
