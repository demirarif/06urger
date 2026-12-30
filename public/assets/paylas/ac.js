/* Paylaşım ekranını açar. Dosyaları ilk basışta iner, sayfanın açılışını bekletmez.
   Paylas.ac({ kind, slug, criterion, data })   ekranı açar; açılamazsa bildirim gösterir
   Paylas.yukle()                               dosyaları önceden indirir (adreste ?studyo varsa)
   @verir Paylas
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';
  // sırayla yüklenir; kontrol.py bu sırayı dosyaların @gerek satırlarıyla karşılaştırır
  var STIL = '/assets/paylas/studio.css',
    BETIK = [
      '/assets/ortak/brand.js',
      '/assets/paylas/tuval.js',
      '/assets/paylas/zemin.js',
      '/assets/paylas/kareler.js',
      '/assets/paylas/yatay.js',
      '/assets/paylas/cards.js',
      '/assets/paylas/studio.js'
    ],
    soz = null;
  function yukle() {
    if (!soz) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = STIL;
      document.head.appendChild(l);
      soz = BETIK.reduce(function (once, u) {
        return once.then(function () {
          return Ortak.betik(u);
        });
      }, Promise.resolve());
      soz.catch(function () {
        soz = null;
      });
    }
    return soz;
  }
  function ac(o) {
    yukle()
      .then(function () {
        window.Studio.open(o);
      })
      .catch(function () {
        Ortak.bildir('Paylaşım ekranı şu an açılamadı.');
      });
  }
  window.Paylas = { ac: ac, yukle: yukle };
})();
