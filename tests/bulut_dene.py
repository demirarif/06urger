# -*- coding: utf-8 -*-
"""Neon ve Vercel Blob bağlantısını dener. Proje klasöründe, Vercel girişi açıkken:
    vercel env run -e production -- python tests/bulut_dene.py
İki sunucuyu yan yana açar (Vercel'de olduğu gibi), her şeyi ayrı bir şemada kurar ve sonunda siler; canlı veriye dokunmaz.
psycopg ve Pillow gerekir (requirements.txt). 8681 ve 8682 kapılarını kullanır."""
import http.client, json, os, secrets, shutil, subprocess, sys, tempfile, threading, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
sys.path[:0] = [ROOT, os.path.join(ROOT, 'tests')]; sys.stdout.reconfigure(encoding='utf-8')
import foto, psycopg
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
        c.request(m, yol, govde if isinstance(govde, bytes) else json.dumps(govde).encode() if govde is not None else None, h); r = c.getresponse(); v = r.read()
        for k, x in r.getheaders():
            if k.lower() == 'set-cookie': ad, d = x.split(';')[0].split('=', 1); s.c[ad] = d
        try: return r.status, json.loads(v)
        except ValueError: return r.status, v.decode('utf-8', 'replace')
P = []
try:
    con = server.db(); server.hesap_ac(con, 'deneme', 'deneme-1234', '', 'sahip'); con.commit(); con.close()
    P = [ac(8681), ac(8682)]; a, b = K(8681), K(8682)
    s, v = a('GET', '/api/public/benchmark'); bekle('baslangic verisi', s == 200 and len(v['places']) == 45, v if s != 200 else '')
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
    def yukle(kim, yer, veri, port):
        s, v = kim('PUT', yer, veri, port=port)
        if s == 201: sil.extend(sorted({v['media'][k][len('/uploads/'):] for k in ('url', 'kucuk')}))
        return s, v
    # misafir: fotoğrafı sunucu depoya yazar, değerlendirmesi onaylanınca iki sunucuda da görünür
    s, v = a('POST', '/api/admin/misafir/kod', {'kod': 'bulutkod1'}); bekle('kod ekle', s == 201, v)
    g = K(8682); s, v = g('POST', '/api/misafir/giris', {'kod': 'Bulut Kod 1', 'ad': 'Ali'}); bekle('misafir girisi', s == 200, v)
    myer, mpuan = '/api/misafir/places/%d/media/' % ids[20], '/api/misafir/puan/%d' % ids[20]
    def mekan(): return [p for p in b('GET', '/api/public/benchmark')[1]['places'] if p['id'] == ids[20]][0]
    def misafirin(): return [p['benim'] for p in g('GET', '/api/misafir/mekanlar')[1]['places'] if p['id'] == ids[20]][0]
    ILK = mekan(); tam = {c['key']: 9 for c in g('GET', '/api/misafir/mekanlar')[1]['tadim']}
    s, v = g('PUT', myer + 'kapak', b'bu bir resim degil' * 9); bekle('misafirin yukleyemedikleri', s == 400 and v['kod'] == 'dosya' and g('PUT', myer + 'logo', foto.foto())[0] == 404 and g('PUT', myer + 'giris_video', foto.foto())[0] == 404 and misafirin() is None, v)
    son = {}; T = [threading.Thread(target=lambda i=i: son.update({i: yukle(g, myer + ('kesit' if i else 'kapak'), foto.foto(renk=(200, 60 * i, 30)), 8681 + i % 2)})) for i in range(4)]; [t.start() for t in T]; [t.join() for t in T]
    d = misafirin(); bekle('ayni anda dort dosya', [r[0] for r in son.values()] == [201] * 4 and d['durum'] == 'taslak' and sorted(m['slot'] for m in d['media']) == ['kapak'] + ['kesit'] * 3, (son, d))
    bekle('taslak panelde yok', a('GET', '/api/admin/puan')[1] == {'puanlar': []})
    s, v = g('PUT', mpuan, {'notlar': {'kofte': 9}}, port=8681); bekle('eksik notla gonderilmez', s == 400, v)
    s, v = g('PUT', mpuan, {'notlar': tam, 'yorum': 'Deneme yorumu.'}, port=8681); bekle('onaya gonderildi', s == 200 and v['benim']['durum'] == 'bekliyor' and mekan() == ILK, v)
    x = a('GET', '/api/admin/puan', port=8682)[1]['puanlar']; bekle('panele dustu', len(x) == 1 and x[0]['ad'] == 'Ali' and x[0]['puan'] == 90 and len(x[0]['media']) == 4, x)
    s, v = a('PUT', '/api/admin/puan/%d' % x[0]['id'], {'dahil': True, 'surum': x[0]['surum']}); q = mekan(); bekle('onaylaninca yayinda', s == 200 and q['kaynak'] == 'tadim' and q['total'] == 90 and len(q['media']) == 4 and q['cover']['url'].startswith('/uploads/') and q['notlar'].endswith('Deneme yorumu.') and misafirin()['durum'] == 'yayinda', q)
    bekle('yayindayken kilitli', g('PUT', mpuan, {'notlar': tam})[0] == 409 and g('PUT', myer + 'menu', foto.foto())[0] == 409)
    # hatalı giriş sayacı iki sunucuda ortak
    kodlar = [K(8681 + i % 2)('POST', '/api/admin/login', {'username': 'deneme', 'password': 'yanlis-%d' % i})[0] for i in range(7)]; bekle('hatali giris siniri', kodlar == [401] * 5 + [429] * 2, kodlar)
    # yeniden açılınca veri durur
    P[0].terminate(); P[0].wait(); P[0] = ac(8681); s, v = a('GET', '/api/admin/misafir'); y = a('GET', '/api/admin/puan')[1]['puanlar']; bekle('yeniden acilis', s == 200 and v['kodlar'][-1]['kod'] == 'bulutkod1' and [(r['id'], r['dahil'], len(r['media'])) for r in y] == [(x[0]['id'], True, 4)], (v, y))
    s, v = a('DELETE', '/api/admin/puan/%d' % x[0]['id'], {}); q = mekan(); bekle('degerlendirme depodaki dosyalariyla silinir', s == 200 and q['kaynak'] == ILK['kaynak'] and q['total'] == ILK['total'] and q['media'] == [] and misafirin() is None and not any(bulut.dosya(u) for u in sil), v)
    # ekibin fotoğrafı: iki boyu da depoda WebP olarak açılır, sitede mekan kaydedilince görünür, silinince iki dosyası da gider
    yer = '/api/admin/places/%d/media/' % ids[0]; bekle('olmayan alan', a('PUT', yer + 'yok', foto.foto())[0] == 404)
    s, v = yukle(a, yer + 'kapak', foto.foto(boy=(2400, 1600)), 8681); bekle('fotograf', s == 201 and len(set(sil[-2:])) == 2, v); no = v.get('media', {}).get('id')
    for yol, boy in zip(sil[-2:], ((1200, 800), (2000, 1333))):
        with urllib.request.urlopen('https://%s.public.blob.vercel-storage.com/%s' % (os.environ['BLOB_READ_WRITE_TOKEN'].split('_')[3], yol), timeout=30) as r:
            bekle('dosya acilir', foto.ac(r.read()).size == boy and r.headers['Content-Type'] == 'image/webp' and 'max-age=31536000' in r.headers['Cache-Control'], (yol, dict(r.headers)))
    def kapagi(): return [p['cover'] for p in b('GET', '/api/public/benchmark')[1]['places'] if p['id'] == ids[0]]
    bekle('kaydedilmeden sitede yok', kapagi() == [None], kapagi())
    s, _ = a('PUT', '/api/admin/places/%d' % ids[0], {'medya': {str(no): True}}); bekle('kaydedilince oteki sunucuda kapak', s == 200 and kapagi() == [{k: v['media'][k] for k in ('url', 'kucuk')}], kapagi())
    s, v = a('DELETE', '/api/admin/media/%s' % no); bekle('fotograf silinir', s == 200 and not any(bulut.dosya(y) for y in sil[-2:]), v)
    n = yonet.execute('SELECT count(*), max(surum), pg_size_pretty(sum(length(veri))) FROM %s.depo' % SEMA).fetchone(); print('surumler', n)
finally:
    for p in P: p.terminate()
    shutil.rmtree(KLASOR, ignore_errors=True); bulut.kapat(); yonet.execute('DROP SCHEMA %s CASCADE' % SEMA); yonet.close()
    try: bulut.dosya_sil([y for y in sil if bulut.dosya(y)])
    except Exception as e: print('temizlik', e)
print('%d denetim, %d hata' % (sayac[0], len(hata))); sys.exit(1 if hata else 0)
