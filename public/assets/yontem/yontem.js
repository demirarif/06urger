/* Nasıl puanlıyoruz sayfası (/nasil-puanliyoruz): iki kriter listesi ve verinin tarihi. Listeyi neye.js yazar.
   @gerek ortak/ust ortak/ortak yontem/neye */
(function () {
  'use strict';
  var $ = Ortak.id,
    tam = Ortak.tam;
  /* ---------- yöntem ---------- */
  function yaz(D) {
    var st = D.stats || {},
      gun = Ortak.tarih((D.site && D.site.updated_at) || st.date);
    $('ai-metin').textContent =
      'Başlangıç puanı AI analizi: ' +
      (st.reviews_total
        ? (st.places_examined ? tam(st.places_examined) + ' mekanın ' : '') +
          tam(st.reviews_total) +
          ' Google yorumundaki yıldızlar'
        : 'Google yorumlarındaki yıldızlar') +
      ' ve en yeni yorumların metni.' +
      (gun ? ' Son güncelleme: ' + gun.replace(/ /g, '\u00a0') + '.' : '');
    $('ai-liste').innerHTML = Neye.liste(D, 'ai', true);
    $('biz-liste').innerHTML = Neye.liste(D, 'biz', true);
    if (location.hash === '#ai' || location.hash === '#biz') $(location.hash.slice(1)).scrollIntoView();
  }

  Ortak.al()
    .then(function (d) {
      if (d.site) Ust.logo(d.site.logo);
      Ortak.altYaz(d);
      yaz(d);
      Ust.yereDon(true);
    })
    .catch(function (e) {
      Ortak.acilmadi(e, $('ai'), 'div');
    });
})();
