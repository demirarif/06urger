/* Kategori, sıra ve metin kurallarının denemeleri: node tests/birim/veri.test.js
   Kuralı bilerek değiştirdiysen beklenen değeri de burada değiştir. */
'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { Ortak, Veri, Cards } = require('./yukle')('ortak/veri', 'paylas/cards');
const db = (ad) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'db', ad), 'utf8'));
const TADIM = db('tadim.json');
const KRITER = db('seed.json').criteria;
const duz = (x) => JSON.parse(JSON.stringify(x)); // başka bağlamdan gelen nesneyi buradakiyle karşılaştırabilmek için

const KISALTMA = { et: 0, denge: 0, ozgunluk: 0, memnuniyet: 0, liste: 0, hacim: 0 };
const mekan = (slug, total, rank, ek) =>
  Object.assign({ slug, name: slug, total, rank, kaynak: 'arastirma', scores: { ...KISALTMA }, tadim: null }, ek);
const liste = (places, ek) => Object.assign({ criteria: KRITER, tadim: TADIM, places, burgerler: [] }, ek);
const sira = (D, k) => duz(Veri.sirala(D, k)).map((x) => [x.no, x.p.slug, x.yaz]);

test('logonun yolu: yüklenen logo onaylının önüne geçer', () => {
  assert.equal(Veri.logoYolu({ slug: 'etmanyak', logo_url: '' }), '/assets/logo/plaka/etmanyak.svg');
  assert.equal(Veri.logoYolu({ slug: 'bunzilla' }), '/assets/logo/plaka/bunzilla.webp');
  const yuk = '/uploads/etmanyak/logo-1a2b.png';
  assert.equal(Veri.logoYolu({ slug: 'etmanyak', logo_url: yuk }), yuk);
  for (const kotu of ['https://ornek.com/a.png', '/uploads/a"onerror=1', '//ornek.com/a.png'])
    assert.equal(Veri.logoYolu({ slug: 'etmanyak', logo_url: kotu }), '/assets/logo/plaka/etmanyak.svg');
});

test('mekan penceresindeki kriter puanı paneldekiyle aynı yuvarlanır', () => {
  for (const c of TADIM)
    for (let y = 0; y <= 100; y++) {
      const p = { kaynak: 'tadim', tadim: { [c.key]: y / 10 } };
      const d = Veri.dilimler({ tadim: TADIM, criteria: [] }, p).find((x) => x.k === c.katman);
      assert.equal(Ortak.sayi(d.puan), Ortak.sayi(Ortak.tadimToplam(p.tadim, [c])), c.key + ' ' + y); // köfte 87: 21,8
    }
});

test('genel liste sunucunun sırasını kullanır', () => {
  const D = liste([mekan('a', 80, 1), mekan('b', 70.55, 2)]);
  assert.deepEqual(sira(D, 'genel'), [
    [1, 'a', '80,0'],
    [2, 'b', '70,6']
  ]);
});

test('eşit puan aynı sırayı paylaşır: 1, 2, 2, 4', () => {
  const D = liste([30, 28, 28, 20].map((et, i) => mekan('abcd'[i], 50 - i, i + 1, { scores: { ...KISALTMA, et } })));
  assert.deepEqual(
    sira(D, 'et').map((x) => x[0]),
    [1, 2, 2, 4]
  );
});

test('tadılmış mekanın kategori puanı kat alanından gelir', () => {
  const D = liste([
    mekan('a', 60, 1, { kat: { et: 12.34 }, scores: { ...KISALTMA, et: 30 } }),
    mekan('b', 50, 2, { scores: { ...KISALTMA, et: 20 } })
  ]);
  assert.deepEqual(sira(D, 'et'), [
    [1, 'b', '20,0'],
    [2, 'a', '12,3']
  ]);
});

test('en çok yorumlanan, yorum sayısına göre', () => {
  const D = liste([
    mekan('a', 60, 1, { google: { reviews: 900 } }),
    mekan('b', 50, 2, { google: { reviews: 6556 } }),
    mekan('c', 40, 3, { google: null })
  ]);
  assert.deepEqual(sira(D, 'hacim'), [
    [1, 'b', '6.556'],
    [2, 'a', '900'],
    [3, 'c', '0']
  ]);
});

test('smash listesinde yalnızca menüsünde smash olanlar', () => {
  const D = liste([mekan('a', 60, 1), mekan('b', 50, 2, { smash: true }), mekan('c', 40, 3, { smash: true })]);
  assert.deepEqual(sira(D, 'smash'), [
    [1, 'b', '50,0'],
    [2, 'c', '40,0']
  ]);
});

test('fiyat listesi: az yorumlu mekan numara almaz, eşit oranda çok yorumlu öne geçer', () => {
  const f = (iyi, kotu) => ({ fiyat: { iyi, kotu } });
  const D = liste([
    mekan('az', 90, 1, f(9, 0)),
    mekan('bol', 60, 2, f(18, 2)),
    mekan('es', 50, 3, f(9, 1)),
    mekan('yok', 40, 4),
    mekan('iyi', 30, 5, f(10, 0))
  ]);
  assert.equal(Veri.FIYAT_ESIK, 10);
  assert.deepEqual(sira(D, 'fiyat'), [
    [1, 'iyi', '%100'],
    [2, 'bol', '%90'],
    [3, 'es', '%90'],
    [null, 'az', ''],
    [null, 'yok', '']
  ]);
});

test('verisi olmayan kategori listelenmez, panelden eklenen kriter sona gelir', () => {
  const D = liste([mekan('a', 60, 1)]);
  assert.deepEqual(duz(Veri.katlar(D)), ['genel', 'burger', 'ozgunluk', 'et', 'denge', 'memnuniyet', 'liste', 'hacim']);
  D.places[0].smash = true;
  D.places[0].fiyat = { iyi: 1, kotu: 0 };
  D.criteria = KRITER.concat({ key: 'patates', label: 'Patates', max: 5 });
  assert.equal(Veri.katlar(D).length, 11);
  assert.equal(Veri.katlar(D)[10], 'patates');
});

test('yapay zeka etiketi: gidilince kalkar, istikrar ve tavsiyede hep durur, sayımlarda hiç yok', () => {
  const D = liste([]);
  const once = mekan('a', 60, 1);
  const sonra = mekan('a', 60, 1, { kaynak: 'tadim', tadim: { kofte: 8 } });
  for (const k of ['genel', 'et', 'denge', 'ozgunluk', 'smash']) {
    assert.equal(Veri.aiMi(D, k, once), true, k);
    assert.equal(Veri.aiMi(D, k, sonra), false, k);
  }
  for (const k of ['memnuniyet', 'liste']) assert.equal(Veri.aiMi(D, k, sonra), true, k);
  for (const k of ['fiyat', 'hacim']) assert.equal(Veri.aiMi(D, k, once), false, k);
});

test('burgerin altı katmanı: tadılmışta notlardan 100, tadılmamışta kriterlerden', () => {
  const tam = {};
  TADIM.forEach((c) => (tam[c.key] = 10));
  const d = duz(Veri.dilimler(liste([]), mekan('a', 100, 1, { kaynak: 'tadim', tadim: tam })));
  assert.deepEqual(
    d.map((x) => [x.k, x.ad, x.max]),
    [
      ['et', 'Köfte', 25],
      ['denge', 'Ekmek', 20],
      ['ozgunluk', 'Denge', 15],
      ['liste', 'Sos ve malzeme', 17],
      ['memnuniyet', 'Özgünlük', 10],
      ['hacim', 'Küçük detaylar', 13]
    ]
  );
  assert.ok(d.every((x) => Math.abs(x.puan - x.max) < 1e-9));
  const y = duz(Veri.dilimler(liste([]), mekan('a', 50, 1, { scores: { ...KISALTMA, et: 21 } })));
  assert.deepEqual([y.length, y[0]], [6, { k: 'et', ad: KRITER[0].label, puan: 21, max: 35 }]);
});

test('kategori, simge, doku ve katman tabloları db/ ile uyuşur', () => {
  for (const c of KRITER) {
    assert.ok(Veri.KAT[c.key], c.key + ' için kategori adı yok');
    assert.ok(c.key in Veri.DOKU, c.key + ' için doku yok');
  }
  for (const k of Object.keys(Veri.KAT)) assert.ok(k in Veri.IKON, k + ' için simge yok');
  for (const c of TADIM) assert.ok(Veri.KATMAN[c.katman], c.key + ' olmayan bir katmana bağlı: ' + c.katman);
});

test('fiyat yorumlarının cümlesi', () => {
  const yaz = (iyi, kotu) => Veri.fiyatYaz({ fiyat: { iyi, kotu } });
  assert.equal(yaz(14, 1), '15 yorumun 14’ü olumlu');
  assert.equal(yaz(1, 0), '1 yorum var, olumlu');
  assert.equal(yaz(0, 1), '1 yorum var, olumsuz');
  assert.equal(yaz(0, 3), '3 yorumun hiçbiri olumlu değil');
  assert.equal(yaz(0, 0), '');
});

test('sayı, ek, tarih ve arama metni', () => {
  assert.deepEqual([79.25, 80, null, 'x'].map(Ortak.sayi), ['79,3', '80,0', '', '']);
  assert.deepEqual([80, 79.25].map(Ortak.kisa), ['80', '79,3']);
  assert.deepEqual(
    [0, 1, 2, 3, 6, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000, 12345].map((n) => Ortak.ekli(n)),
    '0’ı 1’i 2’si 3’ü 6’sı 9’u 10’u 20’si 30’u 40’ı 50’si 60’ı 70’i 80’i 90’ı 100’ü 1.000’i 12.345’i'.split(' ')
  );
  assert.deepEqual(['2026-12-25', '2026-12', '', null].map(Ortak.tarih), ['25 Aralık 2026', 'Aralık 2026', '', '']);
  assert.equal(Ortak.sade('That’s IŞIK Étoile'), 'thats isik etoile');
  assert.deepEqual(duz(Ortak.maddeler('iyi köfte; bol sos;;')), ['İyi köfte', 'Bol sos']);
  assert.deepEqual(duz(Ortak.maddeler('iyi köfte\n\nbol sos; ince patates\n')), [
    'İyi köfte',
    'Bol sos',
    'İnce patates'
  ]);
  assert.equal(Ortak.esc('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  assert.deepEqual(['https://a', '/uploads/a.jpg', 'javascript:x', '/baska', null].map(Ortak.guvenli), [
    'https://a',
    '/uploads/a.jpg',
    '',
    '',
    ''
  ]);
});

/* Cards.leaders ile Veri.sirala ayrı yazılmıştır (cards.js içinde nedeni var): aynı veriye aynı sırayı vermeliler */
test('paylaşım görselindeki sıra benchmark sayfasındakiyle aynı', () => {
  let tohum = 1;
  const r = () => (tohum = (tohum * 1103515245 + 12345) % 2147483648) / 2147483648;
  let bakilan = 0;
  for (let n = 0; n < 60; n++) {
    const yerler = [];
    for (let i = 0; i < 25; i++) {
      const scores = {};
      KRITER.forEach((c) => (scores[c.key] = Math.round(r() * 8) * (c.max / 8)));
      yerler.push(
        mekan('m' + i, Math.round(r() * 12) * 5 + 30, 0, {
          scores,
          kat: r() < 0.5 ? scores : { ...scores, et: Math.round(r() * 350) / 10 },
          smash: r() < 0.4,
          google: r() < 0.1 ? null : { reviews: Math.round(r() * 20) * 100 },
          fiyat: r() < 0.3 ? null : { iyi: Math.round(r() * 5) * 4, kotu: Math.round(r() * 3) * 4 }
        })
      );
    }
    yerler.sort((a, b) => b.total - a.total);
    yerler.forEach((p, i) => (p.rank = i && yerler[i - 1].total === p.total ? yerler[i - 1].rank : i + 1));
    const D = liste(yerler);
    for (const k of Veri.katlar(D).filter((x) => x !== 'burger')) {
      const a = duz(Veri.sirala(D, k)).filter((x) => x.no != null);
      const b = duz(Cards.leaders(D, k));
      const anahtar = (no, ad, yaz) => String(no).padStart(3, '0') + ' ' + ad + ' ' + yaz;
      assert.deepEqual(
        b.map((x) => anahtar(x.rank, x.name, x.value)).sort(),
        a.map((x) => anahtar(x.no, x.p.name, x.yaz)).sort(),
        k + ', veri ' + n
      );
      bakilan++;
    }
  }
  assert.ok(bakilan > 400, 'bakılan liste ' + bakilan);
});
