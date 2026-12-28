# -*- coding: utf-8 -*-
"""Neon ve Vercel Blob bağlantısını dener. Proje klasöründe, Vercel girişi açıkken:
    vercel env run -e production -- python tests/bulut_dene.py
İki sunucuyu yan yana açar (Vercel'de olduğu gibi), her şeyi ayrı bir şemada kurar ve sonunda siler; canlı veriye dokunmaz.
psycopg gerekir (requirements.txt). 8681 ve 8682 kapılarını kullanır."""
import http.client, json, os, secrets, shutil, subprocess, sys, tempfile, threading, time, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
sys.path.insert(0, ROOT); sys.stdout.reconfigure(encoding='utf-8')
import psycopg
KOK = os.environ['DATABASE_URL_UNPOOLED']; SEMA = 'deneme_' + secrets.token_hex(4)
yonet = psycopg.connect(KOK, autocommit=True); yonet.execute('CREATE SCHEMA ' + SEMA)
os.environ['DATABASE_URL'] = KOK + ('&' if '?' in KOK else '?') + 'options=-csearch_path%3D' + SEMA
import bulut, server
hata, sayac, sil, KLASOR = [], [0], [], tempfile.mkdtemp(prefix='06urger-bulut-')
def bekle(ad, kosul, ek=''):
    sayac[0] += 1
    if not kosul: hata.append(ad); print('HATA', ad, str(ek)[:400])
def ac(port):
    p = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server.py'), '--port', str(port), '--data', KLASOR], env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    while p.poll() is None:
        try: c = http.client.HTTPConnection('127.0.0.1', port, timeout=15); c.request('GET', '/robots.txt'); c.getresponse().read(); return p
        except OSError: time.sleep(.2)
    raise SystemExit('sunucu acilmadi: ' + p.stdout.read(2000).decode('utf-8', 'replace'))
class K:
    def __init__(s, port): s.port, s.c = port, {}
    def __call__(s, m, yol, govde=None, port=None):
        h = {'X-Requested-With': '06urger'}
        if s.c: h['Cookie'] = '; '.join('%s=%s' % x for x in s.c.items())
        c = http.client.HTTPConnection('127.0.0.1', port or s.port, timeout=60)
        c.request(m, yol, json.dumps(govde).encode() if govde is not None else None, h); r = c.getresponse(); v = r.read()
        for k, x in r.getheaders():
            if k.lower() == 'set-cookie': ad, d = x.split(';')[0].split('=', 1); s.c[ad] = d
        try: return r.status, json.loads(v)
        except ValueError: return r.status, v.decode('utf-8', 'replace')
P = []
try:
    con = server.db(); server.hesap_ac(con, 'deneme', 'deneme-1234', '', 'sahip'); con.commit(); con.close()
    P = [ac(8681), ac(8682)]; a, b = K(8681), K(8682)
    s, v = a('GET', '/api/public/benchmark'); bekle('baslangic verisi', s == 200 and len(v['places']) == 47, v if s != 200 else '')
    s, v = a('POST', '/api/admin/login', {'username': 'deneme', 'password': 'deneme-1234'}); bekle('giris', s == 200, v)
    s, v = a('GET', '/api/admin/overview', port=8682); bekle('oturum oteki sunucuda gecerli', s == 200, v); ids = [p['id'] for p in v['places']]
    s, v = a('PUT', '/api/admin/places/%d' % ids[0], {'kaynak': 'tadim', 'tadim': {'kofte': 8, 'ekmek': 7}, 'burger': 'Deneme Burger'}); bekle('not', s == 200, v)
    s, v = b('GET', '/api/public/benchmark'); q = [p for p in v['places'] if p['id'] == ids[0]][0]; bekle('not oteki sunucuda gorunur', q['tadim'] == {'kofte': 8.0, 'ekmek': 7.0}, q)
    # aynı anda iki sunucuya 16 ayrı kayıt: hiçbiri kaybolmamalı
    son = {}
    def yaz(i): son[i] = a('PUT', '/api/admin/places/%d' % ids[i], {'kaynak': 'tadim', 'tadim': {'kofte': i % 10 + .5}}, port=8681 + i % 2)
    t0 = time.time(); T = [threading.Thread(target=yaz, args=(i,)) for i in range(1, 17)]; [t.start() for t in T]; [t.join() for t in T]
    print('16 es zamanli kayit %.1f sn' % (time.time() - t0)); bekle('es zamanli kayitlar', all(r[0] == 200 for r in son.values()), [r for r in son.values() if r[0] != 200])
    s, v = b('GET', '/api/public/benchmark'); d = {p['id']: p['tadim'] for p in v['places']}; bekle('hicbiri kaybolmadi', all(d[ids[i]] == {'kofte': i % 10 + .5} for i in range(1, 17)), d)
    # misafir
    s, v = a('POST', '/api/admin/misafir/kod', {'kod': 'bulutkod1'}); bekle('kod ekle', s == 201, v)
    g = K(8682); s, v = g('POST', '/api/misafir/giris', {'kod': 'Bulut Kod 1', 'ad': 'Ali'}); bekle('misafir girisi', s == 200, v)
    s, v = g('PUT', '/api/misafir/puan/%d' % ids[20], {'notlar': {'kofte': 9}}, port=8681); bekle('misafir notu', s == 200, v)
    # hatalı giriş sayacı iki sunucuda ortak
    kodlar = [K(8681 + i % 2)('POST', '/api/admin/login', {'username': 'deneme', 'password': 'yanlis-%d' % i})[0] for i in range(7)]; bekle('hatali giris siniri', kodlar == [401] * 5 + [429] * 2, kodlar)
    # yeniden açılınca veri durur
    P[0].terminate(); P[0].wait(); P[0] = ac(8681); s, v = a('GET', '/api/admin/misafir'); bekle('yeniden acilis', s == 200 and len(v['puanlar']) == 1 and v['kodlar'][-1]['kod'] == 'bulutkod1', v)
    # fotoğraf: adres al, doğrudan yükle, tamamla, sil
    yer = '/api/admin/places/%d/media/' % ids[0]; foto = bytes.fromhex('ffd8ffe000104a46494600010100000100010000ffd9') + secrets.token_bytes(4000)
    bekle('tur denetimi', a('POST', yer + 'kapak/adres', {'tur': 'text/html', 'boyut': 10})[0] == 400 and a('POST', yer + 'yok/adres', {'tur': 'image/jpeg', 'boyut': 10})[0] == 404 and a('PUT', yer + 'kapak', {})[0] == 400)
    s, v = a('POST', yer + 'kapak/adres', {'tur': 'image/jpeg', 'boyut': len(foto)}); bekle('yukleme adresi', s == 200 and v['yukle'].startswith('https://'), v); yol = v['yol']; sil.append(yol)
    bekle('yuklenmeden tamam olmaz', a('POST', yer + 'kapak/tamam', {'yol': yol})[0] == 400)
    def koy(url, veri, tur='image/jpeg'):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=veri, method='PUT', headers={'Content-Type': tur}), timeout=30) as r: return r.status, r.read()[:300]
        except urllib.error.HTTPError as e: return e.code, e.read()[:300]
    bekle('buyuk dosya geri cevrilir', koy(v['yukle'], foto + b'x' * 50)[0] >= 400)
    r = koy(v['yukle'], foto); bekle('dogrudan yukleme', r[0] == 200, r)
    bekle('baska alana yazilamaz', a('POST', yer.replace('/%d/' % ids[0], '/%d/' % ids[1]) + 'kapak/tamam', {'yol': yol})[0] == 400)
    s, v = a('POST', yer + 'kapak/tamam', {'yol': yol, 'ad': 'ön yüz.jpg'}); bekle('tamam', s == 201 and v['media']['url'] == '/uploads/' + yol, v); mid = v.get('media', {}).get('id')
    bekle('iki kez yazilmaz', a('POST', yer + 'kapak/tamam', {'yol': yol})[0] == 400)
    with urllib.request.urlopen('https://%s.public.blob.vercel-storage.com/%s' % (os.environ['BLOB_READ_WRITE_TOKEN'].split('_')[3], yol), timeout=30) as r: bekle('dosya acilir', r.read() == foto and r.headers['Content-Type'] == 'image/jpeg', r.headers)
    s, v = a('DELETE', '/api/admin/media/%s' % mid); bekle('medya sil', s == 200 and bulut.dosya(yol) is None, v)
    n = yonet.execute('SELECT count(*), max(surum), pg_size_pretty(sum(length(veri))) FROM %s.depo' % SEMA).fetchone(); print('surumler', n)
finally:
    for p in P: p.terminate()
    shutil.rmtree(KLASOR, ignore_errors=True); bulut.kapat(); yonet.execute('DROP SCHEMA %s CASCADE' % SEMA); yonet.close()
    try: bulut.dosya_sil([y for y in sil if bulut.dosya(y)])
    except Exception as e: print('temizlik', e)
print('%d denetim, %d hata' % (sayac[0], len(hata))); sys.exit(1 if hata else 0)
