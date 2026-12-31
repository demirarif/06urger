# -*- coding: utf-8 -*-
"""Hesap, misafir, not, hamburger listesi ve adres davranışını dener: python tests/hesap_dene.py
Kendi geçici verisini kurar ve siler; gerçek data/ klasörüne dokunmaz. 8671 ve 8672 kapılarını kullanır."""
import http.client, json, os, shutil, sqlite3, subprocess, sys, tempfile, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SUNUCU = os.path.join(ROOT, 'server.py')
sys.dont_write_bytecode = True; sys.path[:0] = [ROOT, os.path.join(ROOT, 'tests')]; sys.stdout.reconfigure(encoding='utf-8')
import server
from foto import foto
veri = tempfile.mkdtemp(prefix='06urger-dene-'); server.veri_klasoru(veri)
ilk = server.db(); server.hesap_ac(ilk, 'deneme', 'deneme-1234', '', 'sahip'); ilk.commit(); ilk.close()
hata, sayac = [], [0]
def bekle(ad, kosul, ek=''):
    sayac[0] += 1
    if not kosul: hata.append(ad); print('HATA', ad, str(ek)[:300])
def ac(port, **ortam):
    p = subprocess.Popen([sys.executable, SUNUCU, '--port', str(port), '--data', veri], env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1', **ortam), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(80):
        try:
            c = http.client.HTTPConnection('127.0.0.1', port, timeout=3); c.request('GET', '/robots.txt'); c.getresponse().read(); return p
        except OSError: time.sleep(.1)
    raise SystemExit('sunucu acilmadi: ' + p.stdout.read(2000).decode('utf-8', 'replace'))
class K:  # bir tarayıcı
    def __init__(s, port, host=None): s.port, s.host, s.c = port, host or '127.0.0.1:%d' % port, {}
    def __call__(s, m, yol, govde=None, baslik=None, xrw=True):
        h = {'Host': s.host}
        if s.c: h['Cookie'] = '; '.join('%s=%s' % x for x in s.c.items())
        if m != 'GET' and xrw: h['X-Requested-With'] = '06urger'
        h.update(baslik or {})
        c = http.client.HTTPConnection('127.0.0.1', s.port, timeout=15)
        c.request(m, yol, govde if isinstance(govde, bytes) else json.dumps(govde).encode() if govde is not None else None, h); r = c.getresponse(); v = r.read()
        for k, x in r.getheaders():
            if k.lower() == 'set-cookie':
                ad, d = x.split(';')[0].split('=', 1); s.son = x
                if d: s.c[ad] = d
                else: s.c.pop(ad, None)
        s.h = dict((k.lower(), x) for k, x in r.getheaders())
        try: return r.status, json.loads(v)
        except ValueError: return r.status, v.decode('utf-8', 'replace')
P = 8671; p = ac(P)
try:
    con = sqlite3.connect(veri + '/06urger.db'); con.row_factory = sqlite3.Row
    a = K(P); s, v = a('GET', '/api/admin/state'); bekle('durum', s == 200 and v == {'setup_needed': False, 'site': '', 'logo': 'cizim', 'user': None}, v)
    bekle('basliksiz istek', a('POST', '/api/admin/login', {}, xrw=False)[0] == 403)
    s, v = a('POST', '/api/admin/login', {'username': 'deneme', 'password': 'deneme-1234'}); bekle('sahip giris', s == 200 and v['user'] == {'id': 1, 'username': 'deneme', 'ad': 'deneme', 'rol': 'sahip', 'sifre_degis': False}, v)
    # yeni hesap: ilk şifre ve değiştirme
    s, v = a('POST', '/api/admin/users', {'username': 'ugurd', 'password': 'ilk12345', 'ad': 'Uğur D'}); bekle('hesap ac', s == 201 and v['user']['rol'] == 'ekip' and v['user']['sifre_degis'] is True and v['user']['ad'] == 'Uğur D', v)
    bekle('ayni ad', a('POST', '/api/admin/users', {'username': 'UGURD', 'password': 'ilk12345'})[0] == 409)
    bekle('kisa sifre', a('POST', '/api/admin/users', {'username': 'x1', 'password': '123'})[0] == 400)
    bekle('turkce kullanici adi', a('POST', '/api/admin/users', {'username': 'uğur', 'password': 'ilk12345'})[0] == 400)
    u = K(P); s, v = u('POST', '/api/admin/login', {'username': 'ugurd', 'password': 'ilk12345'}); bekle('ekip giris', s == 200 and v['user']['sifre_degis'] is True, v)
    for m, y, g in (('GET', '/api/admin/overview', None), ('PUT', '/api/admin/places/1', {}), ('GET', '/api/admin/users', None), ('GET', '/api/admin/misafir', None)):
        s, v = u(m, y, g); bekle('ilk sifreyle kapali ' + y, s == 403 and v.get('kod') == 'sifre_degis' and v['error'] == 'Önce yeni şifreni belirle.', v)
    bekle('durum acik', u('GET', '/api/admin/state')[1]['user']['sifre_degis'] is True)
    bekle('ayni sifre olmaz', u('POST', '/api/admin/password', {'new': 'ilk12345'})[0] == 400)
    bekle('kisa yeni sifre', u('POST', '/api/admin/password', {'new': 'kisa'})[0] == 400)
    s, v = u('POST', '/api/admin/password', {'new': 'yeni sifrem 1'}); bekle('yeni sifre', s == 200 and v['user']['sifre_degis'] is False, v)
    bekle('panel acildi', u('GET', '/api/admin/overview')[0] == 200)
    bekle('eski sifre gecmez', K(P)('POST', '/api/admin/login', {'username': 'ugurd', 'password': 'ilk12345'})[0] == 401)
    bekle('yeni sifre gecer', K(P)('POST', '/api/admin/login', {'username': 'ugurd', 'password': 'yeni sifrem 1'})[0] == 200)
    bekle('current gerekir', u('POST', '/api/admin/password', {'new': 'baska sifre 2'})[0] == 400)
    bekle('current ile', u('POST', '/api/admin/password', {'current': 'yeni sifrem 1', 'new': 'baska sifre 2'})[0] == 200)
    # ekip yetkisi
    for m, y, g in (('GET', '/api/admin/users', None), ('POST', '/api/admin/users', {}), ('GET', '/api/admin/misafir', None), ('PUT', '/api/admin/misafir/kod/1', {'aktif': False})):
        s, v = u(m, y, g); bekle('ekibe kapali %s %s' % (m, y), s == 403 and 'kod' not in v, v)
    # kodlar
    for k in ('cheddar1111', 'tursu2222'): con.execute("insert into misafir_kod(kod,created_at) values(?,'x')", (k,))
    con.commit()
    s, o = a('GET', '/api/admin/overview'); yer = {x['slug']: x for x in o['places']}; F = yer['fourway']; Y = yer['frydam']
    bekle('genel bakis', set(('criteria', 'tadim', 'slots', 'burgerler', 'stats', 'settings', 'places')) <= set(o) and o['burgerler'] == [] and o['stats']['tasted'] == 0 and o['stats']['places'] == 45, o['stats'])
    b = a('GET', '/api/public/benchmark')[1]; bekle('sayilar listeden toplanir', b['stats']['places'] == len(b['places']) == 45 and b['stats']['reviews_total'] == sum(p['google']['reviews'] for p in b['places']) == o['stats']['reviews_total'] and not {'frydam', 'piel-roja'} & {p['slug'] for p in b['places']}, b['stats'])
    bekle('mekan alanlari', F['tadim'] is None and F['ortalama'] is None and F['puanlar'] == [] and F['burger'] == '', F)
    g = K(P); bekle('misafir durum', g('GET', '/api/misafir/durum') == (200, {'misafir': None, 'site': '', 'logo': 'cizim'}))
    # logonun hali: panelde seçilir, dört yanıtta da görünür
    AY = '/api/admin/settings'; insta = o['settings']['instagram']
    def haller(): return [a('GET', '/api/public/benchmark')[1]['site']['logo'], a('GET', '/api/admin/overview')[1]['settings']['logo'], a('GET', '/api/admin/state')[1]['logo'], g('GET', '/api/misafir/durum')[1]['logo']]
    bekle('logo baslangicta cizim', haller() == ['cizim'] * 4, haller())
    bekle('logo oturumsuz degismez', g('PUT', AY, {'logo': 'gercek'})[0] == 401 and haller() == ['cizim'] * 4)
    s, v = a('PUT', AY, {'logo': 'gercek'}); bekle('logo gercek', s == 200 and v['settings']['logo'] == 'gercek' and v['settings']['instagram'] == insta and haller() == ['gercek'] * 4, (s, v, haller()))
    for x in ('baska', '', None, ['cizim'], {'hal': 'cizim'}, 1, True):
        s, v = a('PUT', AY, {'logo': x, 'instagram': 'degismemeli'}); bekle('olmayan logo %r' % (x,), s == 400 and v.get('error') and haller() == ['gercek'] * 4 and a('GET', '/api/admin/overview')[1]['settings']['instagram'] == insta, (s, v))
    s, v = a('PUT', AY, {'instagram': '@deneme'}); bekle('instagram logoyu degistirmez', s == 200 and v['settings']['instagram'] == 'deneme' and v['settings']['logo'] == 'gercek', v)
    s, v = a('PUT', AY, {'instagram': insta, 'logo': 'cizim'}); bekle('logo geri', s == 200 and v['settings']['instagram'] == insta and haller() == ['cizim'] * 4, (s, v))
    con.execute("insert or replace into settings values('logo','[\"cizim\"]')"); con.commit(); bekle('bozuk kayitta cizim', haller() == ['cizim'] * 4, haller())
    con.execute("delete from settings where key='logo'"); con.commit()
    bekle('oturumsuz', g('GET', '/api/misafir/mekanlar')[0] == 401)
    bekle('adsiz', g('POST', '/api/misafir/giris', {'kod': 'cheddar1111', 'ad': ' '})[0] == 400)
    bekle('yanlis kod', g('POST', '/api/misafir/giris', {'kod': 'cheddar9999', 'ad': 'Ali'})[0] == 401)
    bekle('bos kod', g('POST', '/api/misafir/giris', {'kod': '', 'ad': 'Ali'})[0] == 401)
    s, v = g('POST', '/api/misafir/giris', {'kod': ' TURŞU 2222', 'ad': '  Ali   Can '}); bekle('kod gevsek yazim', s == 200 and v == {'misafir': {'ad': 'Ali Can'}}, v)
    bekle('misafir cerezi', g.son.startswith('mid=') and 'HttpOnly' in g.son and 'Max-Age=172800' in g.son, g.son)
    s, v = g('GET', '/api/misafir/mekanlar'); bekle('misafir mekanlar', s == 200 and len(v['places']) == 45 and len(v['tadim']) == 10 and set(v['places'][0]) == {'id', 'name', 'slug', 'benim'} and v['slots'] == o['slots'], v if s != 200 else '')
    fid, yid = F['id'], Y['id']
    bekle('notsuz', g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': {}})[0] == 400)
    bekle('bilinmeyen kriter', g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': {'xx': 3}})[0] == 400)
    bekle('olmayan mekan', g('PUT', '/api/misafir/puan/99999', {'notlar': {'kofte': 3}})[0] == 404)
    mn = {c['key']: 10 if c.get('burger') else 5 for c in o['tadim']}
    s, v = g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': {k: x for k, x in mn.items() if k not in ('sos', 'fiyat')}}); bekle('eksik notla gonderilmez', s == 400 and v['error'] == 'Bütün kriterlere not ver. Boş kalan: Sos, Fiyat.', v)
    s, v = g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': mn, 'yorum': 'güzel', 'burger': 'Prime  Burger'}); bekle('misafir notu', s == 200 and v['benim']['puan'] == 88.5 and v['benim']['burger'] == 'Prime Burger' and v['benim']['yorum'] == 'güzel', v)
    bekle('misafir panele giremez', g('GET', '/api/admin/overview')[0] == 401)
    s, v = a('GET', '/api/admin/misafir'); bekle('sahip kodlari gorur', s == 200 and set(v) == {'kodlar'} and v['kodlar'][1]['kullananlar'] == ['Ali Can'] and v['kodlar'][1]['puan_sayisi'] == 1 and v['kodlar'][1]['son_kullanim'], v)
    def gelen(kim=a): return kim('GET', '/api/admin/puan')[1]['puanlar']
    x = gelen(); pid = x[0]['id']; bekle('sahip gorur', len(x) == 1 and (x[0]['ad'], x[0]['mekan'], x[0]['dahil'], x[0]['yorum']) == ('Ali Can', 'Fourway', False, 'güzel'), x)
    # kendi notum, ortalama
    an = {c['key']: 8 for c in o['tadim']}
    s, v = a('PUT', '/api/admin/places/%d' % fid, {'tadim': an, 'burger': 'prime burger', 'kaynak': 'tadim'}); q = v['place']; bekle('sahip notu', s == 200 and q['tadim'] == an and q['total'] == 80.0 and q['burger'] == 'prime burger' and q['kaynak'] == 'tadim', q)
    bekle('misafir katilmadi', q['ortalama'] == {k: 8.0 for k in an} and [x['tur'] for x in q['puanlar']] == ['ekip', 'misafir'] and q['puanlar'][0]['ben'] is True and q['puanlar'][1]['ad'] == 'Ali Can', q['puanlar'])
    s, v = u('PUT', '/api/admin/places/%d' % fid, {'tadim': {'kofte': 6, 'fiyat': None}}); q = v['place']; bekle('ekip notu', q['tadim'] == {'kofte': 6.0} and q['ortalama']['kofte'] == 7.0 and q['ortalama']['ekmek'] == 8.0 and q['total'] == 77.5, (q['tadim'], q['ortalama'], q['total']))
    gz = [x for x in q['puanlar'] if x['tur'] == 'misafir'][0]; bekle('ekip misafirin adini gormez', gz['ad'] == 'Misafir' and 'yorum' not in gz and gz['notlar'] == mn, gz)
    bekle('ekibin cevabinda ad yok', 'Ali' not in json.dumps(u('GET', '/api/admin/overview')[1], ensure_ascii=False))
    s, v = a('GET', '/api/admin/overview'); q = [x for x in v['places'] if x['id'] == fid][0]; bekle('sahibin kendi notu durur', q['tadim'] == {k: 8.0 for k in an} and len(q['puanlar']) == 3 and v['stats']['tasted'] == 1, q['tadim'])
    s, pub = a('GET', '/api/public/benchmark'); q = [x for x in pub['places'] if x['id'] == fid][0]
    bekle('acik yanit', q['kaynak'] == 'tadim' and q['tadim']['kofte'] == 7.0 and q['total'] == 77.5 and not {'puanlar', 'ortalama', 'burger', 'tattik', 'status', 'missing'} & set(q) and 'Ali' not in json.dumps(pub, ensure_ascii=False) and pub['stats']['tasted'] == 1, list(q))
    bekle('hamburger listesi', len(pub['burgerler']) == 1 and pub['burgerler'][0] == {'ad': 'prime burger', 'place': 'Fourway', 'slug': 'fourway', 'puan': 80.0, 'kisi': 1}, pub['burgerler'])
    # misafirin değerlendirmesi onaylanınca ortalamaya girer (dosyaları, iki hesabın onayı ve kilit: tests/misafir_dene.py)
    s, v = a('PUT', '/api/admin/puan/%d' % pid, {'dahil': True, 'surum': gelen()[0]['surum']}); q = v['place']; bekle('onay, agirlikli ortalama', s == 200 and q['ortalama']['kofte'] == 7.75 and q['ortalama']['ekmek'] == 8.8 and q['ortalama']['tutum'] == 6.8, v)  # köftede iki ekip bir misafir, ötekilerde bir ve bir
    pub = a('GET', '/api/public/benchmark')[1]; bekle('hamburger iki kisi', pub['burgerler'][0]['kisi'] == 2 and pub['burgerler'][0]['puan'] == 88.0 and 'Ali' not in json.dumps(pub, ensure_ascii=False), pub['burgerler'])
    s, v = g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': dict(mn, kofte=1), 'burger': 'Prime Burger'}); x = gelen(); bekle('yayindaki degismez', s == 409 and len(x) == 1 and x[0]['dahil'] is True and x[0]['notlar'] == mn, (s, v, x))
    a('PUT', '/api/admin/puan/%d' % pid, {'dahil': False}); s, v = g('PUT', '/api/misafir/puan/%d' % fid, {'notlar': dict(mn, kofte=1), 'burger': 'Prime Burger'}); x = gelen(); bekle('yayindan kalkinca degisir', s == 200 and len(x) == 1 and x[0]['dahil'] is False and x[0]['notlar']['kofte'] == 1.0, x)
    g2 = K(P); g2('POST', '/api/misafir/giris', {'kod': 'tursu2222', 'ad': 'ali can'}); v = g2('GET', '/api/misafir/mekanlar')[1]; bekle('ayni ad ayni not', [x['benim'] for x in v['places'] if x['id'] == fid][0]['notlar']['kofte'] == 1.0)
    g3 = K(P); g3('POST', '/api/misafir/giris', {'kod': 'tursu2222', 'ad': 'Veli'}); v = g3('GET', '/api/misafir/mekanlar')[1]; bekle('baskasinin notunu gormez', all(x['benim'] is None for x in v['places']))
    bekle('hesap notu misafir ucundan silinmez', a('DELETE', '/api/admin/puan/%d' % [x for x in q['puanlar'] if x['tur'] == 'ekip'][0]['id'])[0] == 404)
    # kod kapatma, yenileme
    s, v = a('PUT', '/api/admin/misafir/kod/2', {'aktif': False}); bekle('kod kapandi', s == 200 and v['kod']['aktif'] is False and g('GET', '/api/misafir/mekanlar')[0] == 401, v)
    bekle('kapali kodla giris', K(P)('POST', '/api/misafir/giris', {'kod': 'tursu2222', 'ad': 'Ali'})[0] == 401)
    s, v = a('PUT', '/api/admin/misafir/kod/2', {'yenile': True}); yk = v['kod']['kod']; bekle('kod yenilendi', yk != 'tursu2222' and yk.isalnum() and v['kod']['aktif'] is True and v['kod']['puan_sayisi'] == 1, v)
    bekle('yeni kodla notu durur', g('POST', '/api/misafir/giris', {'kod': yk, 'ad': 'Ali Can'})[0] == 200 and [x['benim'] for x in g('GET', '/api/misafir/mekanlar')[1]['places'] if x['id'] == fid][0] is not None)
    bekle('kod gövdesi', a('PUT', '/api/admin/misafir/kod/2', {})[0] == 400 and a('PUT', '/api/admin/misafir/kod/77', {'aktif': True})[0] == 404)
    # kodu elle değiştirme, ekleme, silme
    KOD = '/api/admin/misafir/kod'
    s, v = a('PUT', KOD + '/2', {'kod': '  Ali  Usta 06 '}); bekle('kod elle degisti', s == 200 and v['kod']['kod'] == 'Ali Usta 06' and v['kod']['puan_sayisi'] == 1 and g('GET', '/api/misafir/mekanlar')[0] == 401, v)
    bekle('eski kod calismaz', K(P)('POST', '/api/misafir/giris', {'kod': yk, 'ad': 'Ali Can'})[0] == 401)
    bekle('elle yazilan kodla giris', g('POST', '/api/misafir/giris', {'kod': 'aliusta06', 'ad': 'Ali Can'})[0] == 200)
    a('PUT', KOD + '/2', {'kod': 'ALI USTA 06'}); bekle('yalniz harf boyu degisince oturum surer', g('GET', '/api/misafir/mekanlar')[0] == 200)
    bekle('kod dogrulama', [a('PUT', KOD + '/2', {'kod': x})[0] for x in ('', 'abc', '!!!!!!', 'a' * 25, None)] == [400] * 5 and a('PUT', KOD + '/1', {'kod': 'ali usta 06'})[0] == 409 and a('PUT', KOD + '/77', {'kod': 'yepyeni1'})[0] == 404)
    s, v = a('POST', KOD, {}); y1 = v['kod']; bekle('rastgele kod ekle', s == 201 and len(y1['kod']) >= 7 and y1['aktif'] is True, v)
    s, v = a('POST', KOD, {'kod': 'dostlar06'}); y2 = v['kod']; bekle('elle kod ekle', s == 201 and y2['kod'] == 'dostlar06' and a('POST', KOD, {'kod': 'Dostlar 06'})[0] == 409)
    g4 = K(P); bekle('eklenen kodla giris', g4('POST', '/api/misafir/giris', {'kod': 'dostlar06', 'ad': 'Ayla'})[0] == 200)
    bekle('kod sil', a('DELETE', KOD + '/%d' % y2['id'], {}) == (200, {'ok': True}) and g4('GET', '/api/misafir/mekanlar')[0] == 401 and a('DELETE', KOD + '/%d' % y2['id'], {})[0] == 404)
    bekle('notu olan kod silinmez', a('DELETE', KOD + '/2', {})[0] == 409 and a('DELETE', KOD + '/%d' % y1['id'], {})[0] == 200)
    bekle('kod islerini yalniz sahip yapar', u('POST', KOD, {})[0] == 403 and u('DELETE', KOD + '/1', {})[0] == 403)
    a('PUT', KOD + '/2', {'kod': yk}); g('POST', '/api/misafir/giris', {'kod': yk, 'ad': 'Ali Can'})
    # panel ve misafir aynı tarayıcıda
    a('POST', '/api/misafir/giris', {'kod': yk, 'ad': 'Arif'}); bekle('iki oturum birlikte', set(a.c) == {'sid', 'mid'} and a('GET', '/api/admin/overview')[0] == 200 and a('GET', '/api/misafir/durum')[1]['misafir'] == {'ad': 'Arif'})
    a('POST', '/api/misafir/cikis', {}); bekle('misafir cikis', a('GET', '/api/misafir/durum')[1]['misafir'] is None and a('GET', '/api/admin/overview')[0] == 200)
    bekle('misafir notu sil', a('DELETE', '/api/admin/puan/%d' % pid)[0] == 200 and gelen() == [])
    # kendi notunu silme
    s, v = a('PUT', '/api/admin/places/%d' % fid, {'tadim': None}); q = v['place']; bekle('kendi notum silindi', q['tadim'] is None and len(q['puanlar']) == 1 and q['ortalama'] == {'kofte': 6.0}, q['puanlar'])
    s, v = u('PUT', '/api/admin/places/%d' % fid, {'tadim': {}}); s, v = a('PUT', '/api/admin/places/%d' % fid, {'kaynak': 'arastirma'}); q = v['place']; bekle('basa dondu', q['total'] == F['total'] and q['rank'] == F['rank'] and q['ortalama'] is None and q['puanlar'] == [], (q['total'], F['total']))
    bekle('hamburger yine bos', a('GET', '/api/public/benchmark')[1]['burgerler'] == [])
    # not 0 ile 100 arası görünür, onda biri saklanır: 87 yazan 8.7 gönderir; saklanan sayı ve puan değişmez
    s, v = a('PUT', '/api/admin/places/%d' % fid, {'tadim': {'kofte': 8.7, 'ekmek': 0, 'denge': 10}, 'kaynak': 'tadim'}); q = v['place']; bekle('87, 0 ve 100', q['tadim'] == {'kofte': 8.7, 'ekmek': 0.0, 'denge': 10.0} and q['total'] == 36.8, (q['tadim'], q['total']))
    s, v = a('PUT', '/api/admin/places/%d' % fid, {'tadim': {'kofte': 'iyi'}}); bekle('sayi olmayan not', s == 400 and v['error'] == 'Not 0 ile 100 arası bir sayı olmalı.', v)
    a('PUT', '/api/admin/places/%d' % fid, {'tadim': None, 'kaynak': 'arastirma'})
    # yeni mekan: Google Haritalar linki zorunlu, konum linkten gelir (ağa çıkmayan uzun link)
    YER = '/api/admin/places'; LINK = 'https://www.google.com/maps/place/Deneme/@39.93,32.76,11z/data=!4m6!3m5!1s0x14d3:0x72a2!8m2!3d39.9201!4d32.8541!16s'
    def adet(): return con.execute('select count(*) from places').fetchone()[0]
    once = adet(); s, v = a('POST', YER, {'name': 'Linksiz Yer'}); bekle('linksiz mekan acilmaz', s == 400 and v['kod'] == 'link_yok' and adet() == once, v)
    for x, kod in (('https://ornek.com/maps/@39.92,32.85,15z', 'link_degil'), ('http://www.google.com/maps/@39.92,32.85,15z', 'link_degil'), ('https://www.google.com/maps/@41.01,28.97,15z', 'konum_uzak'), (['x'], 'link_yok')):
        s, v = a('POST', YER, {'name': 'Kötü Linkli', 'maps_url': x}); bekle('kotu linkle mekan acilmaz %s' % (x,), s == 400 and v['kod'] == kod and adet() == once, v)
    bekle('adsiz mekan', a('POST', YER, {'name': '  ', 'maps_url': LINK}) == (400, {'error': 'Mekan adı gerekli.'}) and adet() == once)
    s, v = a('POST', '/api/admin/konum', {'link': LINK}); bekle('konum sorulur', s == 200 and v['konum'] == {'link': LINK, 'lat': 39.9201, 'lng': 32.8541, 'kesin': True} and adet() == once, v)
    bekle('konum oturum ister', g('POST', '/api/admin/konum', {'link': LINK})[0] == 401 and a('POST', '/api/admin/konum', {})[0] == 400 and a('GET', '/api/admin/konum')[0] == 404)
    s, v = a('POST', YER, {'name': 'Deneme  Yeri', 'maps_url': LINK, 'tadim': {'kofte': 5}, 'burger': 'X'}); n = v['place']; bekle('yeni mekan notla', s == 201 and n['tadim'] == {'kofte': 5.0} and n['burger'] == 'X' and n['status'] == 'taslak', n)
    bekle('ilk konum linkten', [(x['name'], x['adres'], x['maps_url'], x['lat'], x['lng']) for x in n['branches']] == [('Deneme Yeri', '', LINK, 39.9201, 32.8541)] and n['semt'] == n['adres'] == '', n['branches'])
    from sunucu.ayar import MENULER
    # menü linki: ilk veride db/menuler.json'dan gelir, panelde değişir, silinir; yalnızca https
    def acik(k): return [x for x in a('GET', '/api/public/benchmark')[1]['places'] if x['id'] == k][0]
    bekle('menu linkleri listede', {x['slug']: x['menu'] for x in a('GET', '/api/public/benchmark')[1]['places'] if x['menu']} == MENULER and n['menu'] == '', n['menu'])
    s, v = a('PUT', '%s/%d' % (YER, fid), {'menu': '  https://ornek.com/menu?a=1&b=2  '}); bekle('menu linki degisti', s == 200 and v['place']['menu'] == acik(fid)['menu'] == 'https://ornek.com/menu?a=1&b=2', v)
    bekle('kotu menu linki', [a('PUT', '%s/%d' % (YER, fid), {'menu': x})[0] for x in ('http://ornek.com', 'javascript:alert(1)', 'ornek.com/menu', ['x'])] == [400] * 4 and acik(fid)['menu'] == 'https://ornek.com/menu?a=1&b=2')
    s, v = a('PUT', '%s/%d' % (YER, fid), {'menu': ''}); bekle('menu linki silindi', s == 200 and acik(fid)['menu'] == '' and a('PUT', '%s/%d' % (YER, fid), {'semt': F['semt']})[1]['place']['menu'] == '', v)
    a('PUT', '%s/%d' % (YER, fid), {'menu': F['menu']}); bekle('menu linki geri', acik(fid)['menu'] == F['menu'] == MENULER['fourway'])
    # yüklenen logo: yükle, değiştir, sil; yanlış tür, sahte uzantı, çok büyük
    LG = '%s/%d/media/logo' % (YER, n['id']); PNG = foto('PNG', (112, 64), (200, 30, 30, 0)); WEBP = foto('WEBP', (112, 64)); SAHTE = b'\x89PNG\r\n\x1a\n' + b'0' * 40
    def yolla(govde, tur, boy=None, kim=a, yol=LG): return kim('PUT', yol, govde, dict({'Content-Type': tur}, **({'Content-Length': str(boy)} if boy else {})))
    def benim(k=None): return [x for x in a('GET', '/api/admin/overview')[1]['places'] if x['id'] == (k or n['id'])][0]
    def dosya(u): return K(P)('GET', u)[0]
    bekle('logosuz mekan', (n['logo'], n['logo_url'], n['logo_no'], n['logo_onayli']) == (None, '', None, False), n)
    bekle('logo turu', [yolla(b'<svg xmlns="http://www.w3.org/2000/svg"/>', t)[0] for t in ('image/svg+xml', 'image/png')] == [400] * 2 and yolla(SAHTE, 'image/png') == (400, {'error': 'Dosya açılamadı. Logo JPEG, PNG ya da WebP olmalı.', 'kod': 'dosya'}) and yolla(b'', 'image/png')[0] == 400 and benim()['logo_url'] == '')
    s, v = yolla(b'', 'image/png', 600 * 1024 * 1024 + 1); bekle('logo cok buyuk', s == 413 and benim()['logo_url'] == '', v)
    bekle('logo oturum ister', yolla(PNG, 'image/png', kim=g)[0] == 401)
    s, v = yolla(PNG, 'image/png'); x = benim(); u1 = x['logo_url']; bekle('logo yuklendi', s == 201 and u1 == v['media']['url'] and u1.startswith('/uploads/deneme-yeri/logo-') and u1.endswith('.webp') and x['logo'] == 'acik' and x['logo_no'] == v['media']['id'] and x['media'] == [] and dosya(u1) == 200, (v, x['logo']))
    s, v = a('PUT', '%s/%d' % (YER, n['id']), {'logo_ton': 'koyu', 'status': 'yayinda'}); bekle('logo zemini', v['place']['logo'] == 'koyu' and a('PUT', '%s/%d' % (YER, n['id']), {'logo_ton': 'mor'})[0] == 400, v)
    s, v = yolla(WEBP, 'image/webp'); x = benim(); u2 = x['logo_url']; bekle('logo degisti', s == 201 and u2 != u1 and u2.endswith('.webp') and dosya(u2) == 200 and dosya(u1) == 404 and con.execute("select count(*) from media where slot='logo'").fetchone()[0] == 1, (u1, u2))
    q = [x for x in a('GET', '/api/public/benchmark')[1]['places'] if x['id'] == n['id']][0]; bekle('acik listede logo', q['logo'] == 'koyu' and q['logo_url'] == u2 and q['media'] == [] and not {'logo_no', 'logo_onayli', 'logo_ton'} & set(q), q)
    s, v = yolla(PNG, 'image/png', yol='%s/%d/media/logo' % (YER, fid)); x = benim(fid); bekle('yuklenen logo onaylinin onune gecer', x['logo_url'] == v['media']['url'] and x['logo_onayli'] is True and x['logo'] == 'acik')
    a('DELETE', '/api/admin/media/%d' % x['logo_no']); x = benim(fid); bekle('silinince onayli logo doner', x['logo_url'] == '' and x['logo'] == F['logo'] and x['logo_no'] is None, x['logo'])
    a('DELETE', '/api/admin/media/%d' % benim()['logo_no']); x = benim(); bekle('logo silinince zemin secimi de gider', (x['logo'], x['logo_url']) == (None, '') and dosya(u2) == 404, x['logo'])
    s, v = yolla(PNG, 'image/png'); x = benim(); u2 = x['logo_url']; bekle('yeni logo acik zeminde baslar', x['logo'] == 'acik' and dosya(u2) == 200, x['logo'])
    a('PUT', '%s/%d' % (YER, n['id']), {'status': 'taslak'})
    bekle('taslak misafire gorunmez', all(x['name'] != 'Deneme Yeri' for x in g('GET', '/api/misafir/mekanlar')[1]['places']) and g('PUT', '/api/misafir/puan/%d' % n['id'], {'notlar': {'kofte': 3}})[0] == 404)
    bekle('mekanla not ve logo silinir', a('DELETE', '/api/admin/places/%d' % n['id'])[0] == 200 and con.execute('select count(*) from puan where place_id=?', (n['id'],)).fetchone()[0] == 0 and con.execute('select count(*) from media where place_id=?', (n['id'],)).fetchone()[0] == 0 and dosya(u2) == 404)
    # adresler
    for y, kac in (('/', 200), ('/benchmark', 200), ('/harita', 200), ('/nasil-puanliyoruz', 200), ('/nasil-puanliyoruz/', 200), ('/m/fourway', 200), ('/admin', 200), ('/misafir', 200), ('/yok', 404), ('/../server.py', 404), ('/%2e%2e/server.py', 404)):
        bekle('sayfa ' + y, K(P)('GET', y)[0] == kac)
    y = K(P, 'yonetim.localhost:%d' % P); bekle('alt alan panel', 'admin.js' in y('GET', '/')[1] and 'misafir.js' in y('GET', '/misafir')[1])
    s, v = y('GET', '/harita?yer=fourway'); bekle('alt alandan siteye', s == 302 and y.h['location'] == 'http://localhost:%d/harita?yer=fourway' % P, y.h)
    s, v = y('GET', '/admin'); bekle('alt alanda admin', s == 302 and y.h['location'] == '/')
    bekle('alt alan site', y('GET', '/api/admin/state')[1]['site'] == 'http://localhost:%d' % P)
    bekle('bozuk host', K(P, 'yonetim.<x>')('GET', '/api/admin/state')[1]['site'] == '')
    # deneme sınırı
    z = K(P); kod = [z('POST', '/api/admin/login', {'username': 'deneme', 'password': 'yanlis'})[0] for _ in range(6)]; bekle('sinir', kod[-1] == 429, kod)
    bekle('misafir sayaci ayri', z('POST', '/api/misafir/giris', {'kod': yk, 'ad': 'Ali Can'})[0] == 200)
finally: p.terminate(); p.wait()
p = ac(P + 1, ALAN='ornek.com', VEKIL='1')
try:
    a = K(P + 1, 'ornek.com'); s, v = a('GET', '/admin'); bekle('yayinda admin yonlenir', s == 302 and a.h['location'] == 'https://yonetim.ornek.com/', a.h)
    s, v = a('GET', '/misafir'); bekle('yayinda misafir yonlenir', a.h.get('location') == 'https://yonetim.ornek.com/misafir')
    bekle('yayinda admin.html', a('GET', '/admin.html')[0] == 302)
    bekle('sitede panel ucu kapali', a('GET', '/api/admin/state')[0] == 404 and a('GET', '/api/misafir/durum')[0] == 404 and a('POST', '/api/admin/login', {'username': 'deneme', 'password': 'deneme-1234'})[0] == 404)
    bekle('site acik', a('GET', '/')[0] == 200 and a('GET', '/api/public/benchmark')[0] == 200)
    w = K(P + 1, 'www.ornek.com'); s, v = w('GET', '/benchmark?x=1'); bekle('www', s == 302 and w.h['location'] == 'https://ornek.com/benchmark?x=1')
    y = K(P + 1, 'yonetim.ornek.com'); bekle('panel', 'admin.js' in y('GET', '/')[1] and y('GET', '/api/admin/state')[1]['site'] == 'https://ornek.com')
    s, v = y('POST', '/api/admin/login', {'username': 'deneme', 'password': 'deneme-1234'}); bekle('guvenli cerez', s == 200 and 'Secure' in y.son, y.son)
    bekle('baska adresten panel yok', K(P + 1, 'yonetim.baska.com')('GET', '/api/admin/state')[0] == 404)
    bekle('uzaktan kurulum olmaz', K(P + 1, 'yonetim.ornek.com')('POST', '/api/admin/setup', {'username': 'x2', 'password': '12345678'})[0] == 409)
finally: p.terminate(); p.wait()
con.close(); shutil.rmtree(veri, ignore_errors=True)
print('%d denetim, %d hata' % (sayac[0], len(hata)))
sys.exit(1 if hata else 0)
