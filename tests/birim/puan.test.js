/* Tadım toplamı ve ortalaması: sayfaların hesabı sunucununkiyle aynı sonucu verir. node tests/birim/puan.test.js
   Örnekler ortaktır (tests/fixtures/yuvarlama.json); sunucu aynı dosyayı tests/birim/puanlama_dene.py içinde geçer. */
'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { Ortak } = require('./yukle')('ortak/ortak');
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

test('kişinin toplamı sunucununkiyle aynı', () => {
  for (const o of ORNEK.kisi) assert.equal(Ortak.tadimToplam(o.notlar, T), o.toplam, JSON.stringify(o.notlar));
});

test('ortalama ve toplamı sunucununkiyle aynı', () => {
  for (const o of ORNEK.ortak) {
    const ort = {};
    for (const c of T) {
      const v = o.kisiler.map((k) => k[c.key]).filter((n) => n != null);
      if (v.length) ort[c.key] = Ortak.notOrtalama(v);
    }
    assert.deepEqual(ort, o.ortalama, JSON.stringify(o.kisiler));
    assert.equal(Ortak.tadimToplam(ort, T), o.toplam, JSON.stringify(o.kisiler));
  }
});
