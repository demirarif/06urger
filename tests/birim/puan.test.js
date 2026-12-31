/* Tadım toplamı ve ortalaması: sayfaların hesabı sunucununkiyle aynı sonucu verir. node tests/birim/puan.test.js
   Örnekler ortaktır (tests/fixtures/yuvarlama.json); sunucu aynı dosyayı tests/birim/puanlama_dene.py içinde geçer. */
'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { Ortak, Yuzluk } = require('./yukle')('ortak/yuzluk');
const ORNEK = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'yuvarlama.json'), 'utf8'));
const T = ORNEK.tadim;

test('tam ortadaki toplam yukarı gider', () => {
  const yedi = Object.fromEntries(T.map((c) => [c.key, 7]));
  assert.equal(Ortak.tadimToplam({ ...yedi, malzeme: 7.5 }, T), 70.4); // 70,35
  assert.equal(Ortak.tadimToplam({ ...yedi, kofte: 7.1 }, T), 70.3); // 70,25
  assert.equal(Ortak.tadimToplam({ ...yedi, yanlar: 7.5 }, T), 70.2); // 70,15
  assert.equal(Ortak.tadimToplam({}, T), 0);
  assert.equal(Ortak.tadimToplam({ kofte: null, ekmek: 10 }, T), 20);
});

test('not 100 üzerinden görünür, 10 üzerinden saklanır', () => {
  assert.equal(Yuzluk.goster(8.7), 87);
  assert.equal(Yuzluk.sakla(87), 8.7);
  assert.equal(Yuzluk.goster(0), 0);
  assert.equal(Yuzluk.goster(10), 100);
  assert.equal(Yuzluk.goster(null), null); // boş, sıfır değildir
  assert.equal(Yuzluk.goster(undefined), null);
  assert.equal(Yuzluk.sakla(null), null);
  for (let y = 0; y <= 100; y++) {
    const n = Yuzluk.sakla(y);
    assert.equal(Yuzluk.goster(n), y);
    assert.match(JSON.stringify(n), /^(\d|10|\d\.\d)$/); // sunucuya en çok bir ondalık gider
  }
});

test('yazılan not: boş, tam sayı, virgüllü, geçersiz', () => {
  const oku = (s) => ({ ...Yuzluk.oku(s) });
  assert.deepEqual(oku(''), { bos: true });
  assert.deepEqual(oku('  '), { bos: true });
  assert.deepEqual(oku('0'), { y: 0 });
  assert.deepEqual(oku(' 87 '), { y: 87 });
  assert.deepEqual(oku('100'), { y: 100 });
  assert.deepEqual(oku('87,'), { y: 87 }); // yazarken
  assert.deepEqual(oku('87,0'), { y: 87 });
  assert.deepEqual(oku('87,5'), { y: 88, yazilan: '87,5' });
  assert.deepEqual(oku('87.4'), { y: 87, yazilan: '87,4' });
  assert.deepEqual(oku('99,6'), { y: 100, yazilan: '99,6' });
  for (const s of ['101', '100,4', '870', '-5', '1e2', 'iyi', '87%', '8,7,1'])
    assert.equal(Yuzluk.oku(s).hata, '0 ile 100 arası bir sayı yaz.');
});

test('kriterin kazandırdığı puan sunucunun toplamıyla aynı', () => {
  assert.equal(Yuzluk.puan(87, 25), 21.8); // 21,75
  assert.equal(Yuzluk.puan(0, 25), 0);
  assert.equal(Yuzluk.puan(100, 25), 25);
  for (const c of T)
    for (let y = 0; y <= 100; y++)
      assert.equal(Yuzluk.puan(y, c.max), Ortak.tadimToplam({ [c.key]: Yuzluk.sakla(y) }, T), c.key + ' ' + y);
});

test('kişinin toplamı sunucununkiyle aynı', () => {
  for (const o of ORNEK.kisi) assert.equal(Ortak.tadimToplam(o.notlar, T), o.toplam, JSON.stringify(o.notlar));
});

test('ortalamada kimin payı ne kadar', () => {
  const pay = (ekip, misafir) => {
    const [a, b] = Ortak.agirlik(ekip, misafir),
      n = a * ekip + b * misafir;
    return [(100 * a) / n, (100 * b) / n].map((x) => Math.round(x * 10) / 10);
  };
  assert.deepEqual(pay(1, 1), [60, 40]);
  assert.deepEqual(pay(1, 2), [50, 25]);
  assert.deepEqual(pay(2, 1), [37.5, 25]);
  assert.deepEqual(pay(2, 2), [30, 20]);
  assert.deepEqual(pay(2, 3), [25, 16.7]);
  assert.deepEqual(pay(2, 4), [25, 12.5]);
  assert.equal(pay(2, 0)[0], 50);
  assert.equal(pay(0, 4)[1], 25);
});

test('ortalama ve toplamı sunucununkiyle aynı', () => {
  for (const o of ORNEK.ortak) {
    const ort = {};
    for (const c of T) {
      const [e, m] = [o.kisiler.slice(0, o.ekip), o.kisiler.slice(o.ekip)].map((l) =>
        l.map((k) => k[c.key]).filter((n) => n != null)
      );
      if (e.length + m.length) ort[c.key] = Ortak.notOrtalama(e, m);
    }
    assert.deepEqual(ort, o.ortalama, JSON.stringify(o.kisiler));
    assert.equal(Ortak.tadimToplam(ort, T), o.toplam, JSON.stringify(o.kisiler));
  }
});
