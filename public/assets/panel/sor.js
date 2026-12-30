/* Onay penceresi: tarayıcının kendi kutusunun yerine. Panel ve misafir sayfası ortak kullanır.
   Sor({ baslik, yazi, evet, hayir, sil }) → söz: 'evet', 'hayir' ya da '' (Escape, pencerenin dışı)
   hayir verilmezse "Vazgeç" yazar. Odak hayir düğmesindedir (Enter yanlışlıkla silmesin); odak: 'evet' verilirse öbüründe. sil doğruysa işin düğmesi kırmızıdır.
   @verir Sor
   @gerek ortak/ortak */
(function () {
  'use strict';
  var acik = null;

  function Sor(o) {
    if (acik) acik('');
    return new Promise(function (r) {
      var d = document.createElement('dialog'),
        e = Ortak.esc;
      d.className = 'sor';
      d.setAttribute('aria-labelledby', 'sor-ad');
      d.innerHTML =
        '<h2 id="sor-ad">' +
        e(o.baslik) +
        '</h2>' +
        (o.yazi ? '<p>' + e(o.yazi) + '</p>' : '') +
        '<div class="sor-alt"><button type="button" class="dugme ikincil" data-c="hayir">' +
        e(o.hayir || 'Vazgeç') +
        '</button><button type="button" class="dugme' +
        (o.sil ? ' tehlike dolu' : '') +
        '" data-c="evet">' +
        e(o.evet) +
        '</button></div>';
      function bitir(c) {
        if (acik !== bitir) return;
        acik = null;
        d.close();
        d.remove();
        r(c);
      }
      acik = bitir;
      d.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (b) bitir(b.getAttribute('data-c'));
        else if (ev.target === d) bitir('');
      });
      d.addEventListener('cancel', function (ev) {
        ev.preventDefault();
        bitir('');
      });
      document.body.appendChild(d);
      d.showModal();
      d.querySelector('[data-c="' + (o.odak || 'hayir') + '"]').focus();
    });
  }

  window.Sor = Sor;
})();
