/* Mekanın taslağı: panelde Kaydet'e basılmadan siteye bir şey çıkmaz. node tests/birim/taslak.test.js
   Sunucu yerine giden istekleri yazan bir fetch, yükleme yerine elle bitirilen bir söz durur. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sayfa = require('./yukle')('panel/taslak');
const P = sayfa.Panel;
const S = P.S;

let giden = [];
const mekan = () => ({
  id: 1,
  name: 'Deneme',
  semt: 'Ulus',
  notlar: 'Eski yorum.',
  status: 'yayinda',
  kaynak: 'arastirma',
  scores: { et: 20 },
  branches: [{ name: 'Deneme', maps_url: 'https://maps.google.com/?q=1,1', lat: 1, lng: 1 }],
  puanlar: [],
  logo: null,
  logo_url: '',
  media: [
    { id: 5, slot: 'kapak', secili: true },
    { id: 6, slot: 'mekan', secili: false }
  ]
});
const liste = () => ({
  places: [mekan()],
  criteria: [{ key: 'et', max: 30 }],
  tadim: [{ key: 'kofte', max: 25 }],
  slots: [
    { key: 'kapak', label: 'Kapak', required: true },
    { key: 'mekan', label: 'Mekan', required: false }
  ]
});
sayfa.fetch = async (yol, o) => {
  if (yol.endsWith('/overview')) return { ok: true, text: async () => JSON.stringify(liste()) };
  if (o.method !== 'GET') giden.push([o.method, yol, o.body ? JSON.parse(o.body) : null]);
  return { ok: true, text: async () => JSON.stringify({ place: { id: 1 } }) };
};
/* yükleme elle bitirilir: bitir(no) ya da bozul() */
function yukleme() {
  const e = {};
  sayfa.Yukle = () => ({
    soz: new Promise((tamam, olmadi) => {
      e.bitir = (no) => tamam({ media: { id: no, slot: 'kapak', url: 'a', kucuk: 'b' } });
      e.bozul = () => olmadi(new Error('olmadı'));
    })
  });
  return e;
}
const nefes = () => new Promise((r) => setTimeout(r, 5));
function basla() {
  giden = [];
  S.ov = liste();
  S.user = { id: 1, ad: 'Arif' };
  S.draft = null;
  S.dirty = false;
  return P.taslak(1);
}

test('yüklenen fotoğraf Kaydet ile geçer', async () => {
  const d = basla(),
    y = yukleme(),
    is = P.taslagaYukle(d, 'kapak', {});
  assert.equal(S.dirty, true); // yüklenirken çıkana da sorulur
  y.bitir(9);
  await is;
  assert.deepEqual(giden, []);
  assert.equal(S.ov.places[0].media[0].secili, true); // sitedeki kapak yerinde
  assert.equal(P.gorunecek(d, 'kapak').map((m) => m.id) + '', '9');
  assert.ok(await P.saveDraft());
  assert.deepEqual(giden, [['PUT', '/api/admin/places/1', { medya: { 5: false, 9: true } }]]);
  assert.equal(S.dirty, false);
});

test('kaydetmeden çıkınca yüklenen silinir', async () => {
  const d = basla(),
    y = yukleme(),
    is = P.taslagaYukle(d, 'kapak', {});
  y.bitir(9);
  await is;
  d.semt = 'Çankaya';
  P.taslakDegisti();
  assert.equal(P.gidecek(d), 'yüklediğin fotoğraf');
  P.taslakBirak();
  await nefes();
  assert.deepEqual(giden, [['DELETE', '/api/admin/media/9', null]]);
  assert.equal(S.dirty, false);
  assert.equal(P.taslak(1).semt, 'Ulus');
});

test('yükleme sürerken çıkılırsa biten fotoğraf da silinir', async () => {
  const d = basla(),
    y = yukleme(),
    is = P.taslagaYukle(d, 'kapak', {});
  P.taslakBirak();
  y.bitir(9);
  assert.equal(await is, null);
  await nefes();
  assert.deepEqual(giden, [['DELETE', '/api/admin/media/9', null]]);
});

test('Kaydet süren yüklemeyi bekler', async () => {
  const d = basla(),
    y = yukleme();
  P.taslagaYukle(d, 'kapak', {});
  const kayit = P.saveDraft();
  await nefes();
  assert.deepEqual(giden, []);
  assert.equal(await P.saveDraft(), null); // ikinci basış
  y.bitir(9);
  assert.ok(await kayit);
  assert.deepEqual(giden, [['PUT', '/api/admin/places/1', { medya: { 5: false, 9: true } }]]);
});

test('yükleme olmazsa hiçbir şey kaydedilmez', async () => {
  const d = basla(),
    y = yukleme(),
    is = P.taslagaYukle(d, 'kapak', {}).catch(() => 'hata');
  d.semt = 'Çankaya';
  P.taslakDegisti();
  const kayit = P.saveDraft();
  y.bozul();
  assert.equal(await is, 'hata');
  assert.equal(await kayit, null);
  assert.deepEqual(giden, []);
  assert.equal(S.dirty, true); // yazılan duruyor, yeniden basılabilir
  assert.ok(await P.saveDraft());
  assert.deepEqual(giden, [['PUT', '/api/admin/places/1', { semt: 'Çankaya' }]]);
});

test('yalnızca değişen gider, ilk not puanı bize geçirir', async () => {
  const d = basla();
  assert.equal(S.dirty, false);
  d.tadim.kofte = 8.5;
  d.burger = ' Prime ';
  P.notDegisti();
  d.scores.et = 21;
  assert.ok(await P.saveDraft());
  assert.deepEqual(giden[0][2], { kaynak: 'tadim', scores: { et: 21 }, tadim: { kofte: 8.5 }, burger: 'Prime' });
});
