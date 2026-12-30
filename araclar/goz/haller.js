/* Gözün baktığı haller. Yeni bir bölüm, pencere ya da panel ekranı yapınca buraya da ekle.
   ad       kaydın adı; panel p-, misafir m- ile başlar
   yol      açılan adres
   panel    yonetim. adresinde açılır
   oturum   önce deneme hesabıyla girilir (yalnızca deneme verisinde bulunan hesap)
   boy      yalnızca bu boylarda (verilmezse üçünde de)
   adimlar  sayfa durulunca sırayla çalışan kodlar; $(seçici) ve bekle(ms) hazırdır
   once     sayfanın kendi kodundan önce çalışan kod
   beklenen konsolda olması sorun sayılmayan satırlar */
'use strict';

const yaz = (sec, deger) =>
  `{ const e = $('${sec}'); e.value = ${JSON.stringify(deger)}; e.dispatchEvent(new Event('input', { bubbles: true })); }`;
const sekme = (k) => `$('.sekme[data-sira=${k}]').click();`;
const yanit = `const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }), f = window.fetch.bind(window);`;
/* ilk şifresiyle giren kişi: hesap açmadan, sunucunun yanıtı sayfada değiştirilir */
const ILK_SIFRE = `(() => { ${yanit} window.fetch = (u, o) => u === '/api/admin/state' ? Promise.resolve(J({ setup_needed: false, site: '', logo: 'cizim', user: { id: 9, username: 'deneme', ad: 'Deneme', rol: 'ekip', sifre_degis: true } })) : f(u, o); })()`;
/* misafir: kod açmadan, sunucunun yanıtları sayfada üretilir */
const MISAFIR = `(() => { ${yanit} window.fetch = async (u, o) => {
  if (u === '/api/misafir/durum') return J({ misafir: { ad: 'Deneme' }, site: '', logo: 'cizim' });
  if (u === '/api/misafir/mekanlar') { const d = await (await f('/api/public/benchmark')).json();
    return J({ tadim: d.tadim, places: d.places.map((p, i) => ({ id: p.id, name: p.name, slug: p.slug, benim: i === 2 ? { notlar: { kofte: 8, ekmek: 7.5 }, burger: 'Deneme Burger', yorum: 'Deneme', puan: 35, dahil: false } : null })) }); }
  return f(u, o); }; })()`;

module.exports = [
  /* ---------- açık site ---------- */
  { ad: 'ana', yol: '/' },
  { ad: 'ana-menu', yol: '/', boy: 'dar', adimlar: [`$('#menu-dugme').click();`] },
  { ad: 'liste', yol: '/benchmark' },
  { ad: 'liste-burger', yol: '/benchmark', adimlar: [sekme('burger')] },
  { ad: 'liste-smash', yol: '/benchmark?sira=smash' },
  { ad: 'liste-fiyat', yol: '/benchmark', boy: 'genis,dar', adimlar: [sekme('fiyat')] },
  { ad: 'liste-hacim', yol: '/benchmark', boy: 'genis', adimlar: [sekme('hacim')] },
  { ad: 'liste-memnuniyet', yol: '/benchmark', boy: 'genis', adimlar: [sekme('memnuniyet')] },
  { ad: 'liste-ara', yol: '/benchmark', boy: 'genis,dar', adimlar: [yaz('#ara', 'BUR')] },
  { ad: 'liste-yok', yol: '/benchmark', boy: 'genis', adimlar: [yaz('#ara', 'qqqq')] },
  { ad: 'liste-menu', yol: '/benchmark', boy: 'dar', adimlar: [`$('#menu-dugme').click();`] },
  { ad: 'neye-ai', yol: '/benchmark', adimlar: [`$('[data-neye=ai]').click();`] },
  { ad: 'neye-biz', yol: '/benchmark', boy: 'genis', adimlar: [`$('[data-neye=biz]').click();`] },
  { ad: 'detay', yol: '/m/etmanyak' },
  {
    ad: 'detay-tikla',
    yol: '/benchmark',
    boy: 'genis,dar',
    adimlar: [`document.querySelectorAll('#satirlar a[data-slug]')[4].click();`, `$('#detay').scrollTop = 420;`]
  },
  {
    ad: 'detay-kapat',
    yol: '/m/etmanyak',
    boy: 'genis',
    adimlar: [`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));`]
  },
  { ad: 'paylas', yol: '/benchmark', adimlar: [`$('#b-paylas').click();`, `await bekle(1500);`] },
  {
    ad: 'paylas-smash',
    yol: '/benchmark?sira=smash',
    boy: 'genis',
    adimlar: [`$('#b-paylas').click();`, `await bekle(1500);`]
  },
  {
    ad: 'paylas-detay',
    yol: '/m/etmanyak',
    boy: 'genis,dar',
    adimlar: [`$('#d-paylas').click();`, `await bekle(1500);`]
  },
  /* iğnelerin girişi ve mekana uçuş tuvalde kare kare çizilir; göz tuvaldeki hareketi göremediği için bekler */
  { ad: 'harita', yol: '/harita', adimlar: [`await bekle(2000);`] },
  { ad: 'harita-yer', yol: '/harita?yer=fourway', boy: 'genis,dar', adimlar: [`await bekle(3000);`] },
  { ad: 'yontem', yol: '/nasil-puanliyoruz' },
  { ad: 'yok', yol: '/boyle-bir-sayfa-yok', beklenen: /HTTP 404 \/boyle-bir-sayfa-yok/ },
  /* ---------- misafir ---------- */
  { ad: 'm-giris', yol: '/misafir', panel: true },
  { ad: 'm-liste', yol: '/misafir', panel: true, once: MISAFIR },
  { ad: 'm-ara', yol: '/misafir', panel: true, boy: 'dar', once: MISAFIR, adimlar: [yaz('#ara', 'ŞEF')] },
  {
    ad: 'm-puan',
    yol: '/misafir',
    panel: true,
    once: MISAFIR,
    adimlar: [`document.querySelectorAll('main li a, main li button')[2].click();`, `$('[data-adim="0.5"]').click();`]
  },
  /* ---------- panel ---------- */
  { ad: 'p-giris', yol: '/', panel: true },
  { ad: 'p-sifre', yol: '/', panel: true, once: ILK_SIFRE },
  { ad: 'p-pano', yol: '/#/pano', panel: true, oturum: true },
  { ad: 'p-mekanlar', yol: '/#/mekanlar', panel: true, oturum: true },
  {
    ad: 'p-mekanlar-ara',
    yol: '/#/mekanlar',
    panel: true,
    oturum: true,
    boy: 'genis',
    adimlar: [`$('[data-st=eksik]').click();`, yaz('#q', 'bur')]
  },
  { ad: 'p-mekan', yol: '/#/mekan/1', panel: true, oturum: true },
  {
    ad: 'p-mekan-not',
    yol: '/#/mekan/1',
    panel: true,
    oturum: true,
    boy: 'genis,dar',
    adimlar: [
      `for (const [i, r] of [...document.querySelectorAll('[data-not] input[type=range]')].entries()) { r.value = 5 + (i % 9) / 2; r.dispatchEvent(new Event('input', { bubbles: true })); }`,
      `$('[name=kaynak][value=tadim]').click(); $('details.ad-ai summary').click(); $('#br-add').click();`,
      `{ const r = $('[data-k]'); r.value = 12.5; r.dispatchEvent(new Event('input', { bubbles: true })); }`
    ]
  },
  { ad: 'p-yeni', yol: '/#/mekan/yeni', panel: true, oturum: true, boy: 'genis,dar' },
  { ad: 'p-cekim', yol: '/#/cekim', panel: true, oturum: true, adimlar: [`$('.ad-tipbox summary').click();`] },
  { ad: 'p-paylas', yol: '/#/paylas', panel: true, oturum: true, adimlar: [`await bekle(1500);`] },
  {
    ad: 'p-paylas-mekan',
    yol: '/#/paylas/mekan/etmanyak',
    panel: true,
    oturum: true,
    boy: 'genis,dar',
    adimlar: [`await bekle(1500);`]
  },
  { ad: 'p-misafirler', yol: '/#/misafirler', panel: true, oturum: true, adimlar: [`$('[data-ekle]').click();`] },
  { ad: 'p-ayarlar', yol: '/#/ayarlar', panel: true, oturum: true },
  { ad: 'p-ziyaret', yol: '/#/ziyaret', panel: true, oturum: true, boy: 'genis,dar', adimlar: [yaz('#vq', 'bur')] },
  {
    ad: 'p-ziyaret-foto',
    yol: '/#/ziyaret/1/1',
    panel: true,
    oturum: true,
    boy: 'genis,dar',
    adimlar: [`$('.vz-tips input').click();`]
  },
  { ad: 'p-ziyaret-video', yol: '/#/ziyaret/1/3', panel: true, oturum: true, boy: 'dar' },
  {
    ad: 'p-ziyaret-puan',
    yol: '/#/ziyaret/1/8',
    panel: true,
    oturum: true,
    boy: 'genis,dar',
    adimlar: [`$('#vz [data-adim="0.5"]').click(); $('#vz [data-adim="0.5"]').click();`]
  },
  { ad: 'p-ziyaret-yorum', yol: '/#/ziyaret/1/9', panel: true, oturum: true, boy: 'dar' },
  { ad: 'p-ziyaret-ozet', yol: '/#/ziyaret/1/10', panel: true, oturum: true, boy: 'genis,dar' }
];
