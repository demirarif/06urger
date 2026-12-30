/* "AI neye göre puanladı?" ve "Biz neye göre puanlayacağız?": açılan pencere ve kriter listeleri. Stil: neye.css
   Neye.ac(veri, 'ai' | 'biz')      pencereyi açar; veri: GET /api/public/benchmark yanıtı
   Neye.liste(veri, 'ai' | 'biz', aciklama)   kriter satırlarının HTML'i; iki listenin çubukları aynı ölçektedir
   @verir Neye
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';
  var esc = Ortak.esc,
    SORU = { ai: 'AI neye göre puanladı?', biz: 'Biz neye göre puanlayacağız?' },
    pencere = null;
  function kriterler(veri, k) {
    return (k === 'ai' ? veri.criteria : veri.tadim) || [];
  }
  function liste(veri, hangi, aciklama) {
    var en = Math.max.apply(
      null,
      [1].concat(kriterler(veri, 'ai'), kriterler(veri, 'biz')).map(function (c) {
        return Number(c.max || c);
      })
    );
    return (
      '<ol class="ny-liste' +
      (aciklama ? '' : ' kisa') +
      '">' +
      kriterler(veri, hangi)
        .map(function (c) {
          return (
            '<li style="--m:' +
            Number(c.max) +
            ';--w:' +
            ((c.max / en) * 100).toFixed(2) +
            '%;--n:' +
            (Veri.DOKU[c.katman || c.key] || 0) +
            '"><b>' +
            esc(c.max) +
            '</b><h3>' +
            esc(c.label) +
            '</h3><i class="doku" aria-hidden="true"></i>' +
            (aciklama ? '<p>' + esc(c.desc || '') + '</p>' : '') +
            '</li>'
          );
        })
        .join('') +
      '</ol>'
    );
  }
  function sec(k) {
    Array.prototype.forEach.call(pencere.querySelectorAll('.ny-sutun'), function (s) {
      s.classList.toggle('secili', s.getAttribute('data-k') === k);
    });
  }
  function ac(veri, hangi) {
    if (!pencere) {
      pencere = document.createElement('dialog');
      pencere.className = 'neye';
      document.body.appendChild(pencere);
      pencere.addEventListener('click', function (e) {
        // boşluğa ya da kapat düğmesine basınca kapanır, öbür sütuna basınca o öne çıkar
        var s = e.target.closest('.ny-sutun');
        if (e.target === pencere || e.target.closest('.ny-kapat')) pencere.close();
        else if (s) sec(s.getAttribute('data-k'));
      });
      pencere.addEventListener(
        'touchmove',
        function (e) {
          if (e.target === pencere) e.preventDefault(); // iPhone'da pencerenin dışındaki boşluktan arkadaki sayfa kaymasın
        },
        { passive: false }
      );
    }
    pencere.setAttribute('aria-label', SORU[hangi]);
    pencere.innerHTML =
      '<div class="ny-ic"><button class="ny-kapat cam koyu" type="button" aria-label="Kapat">' +
      Ortak.ik('kapat', 'b') +
      '</button><div class="ny-sutunlar">' +
      ['ai', 'biz']
        .map(function (k) {
          return (
            '<section class="ny-sutun ny-' +
            k +
            '" data-k="' +
            k +
            '"><h2>' +
            SORU[k] +
            '</h2>' +
            liste(veri, k) +
            '</section>'
          );
        })
        .join('') +
      '</div><p class="ny-son"><a href="/nasil-puanliyoruz">Ayrıntılı anlatım</a></p></div>';
    sec(hangi === 'biz' ? 'biz' : 'ai');
    if (!pencere.open) pencere.showModal();
    pencere.scrollTop = 0; // odak tuzağı, Escape ve odağın geri dönmesi <dialog>'dan gelir
  }
  window.Neye = { ac: ac, liste: liste };
})();
