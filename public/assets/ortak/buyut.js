/* Fotoğrafın büyük hali: ekranı kaplar, parmakla kaydırarak ya da oklarla ötekilere geçilir. Mekan penceresi ve panel açar.
   Buyut(l, i, ek)   l: [{ url, slot_label }] · i: açılanın sırası · ek(m): başlığa, kapatma düğmesinin önüne konacak öğe (panelde seçim işareti)
   @verir Buyut
   @gerek ortak/ortak */
(function () {
  'use strict';
  var esc = Ortak.esc,
    ik = Ortak.ik;

  window.Buyut = function (l, i, ek) {
    var d = document.createElement('dialog');
    d.className = 'buyut koyuda';
    d.setAttribute('aria-label', 'Fotoğraflar');
    d.innerHTML =
      '<header><b></b><span></span><div></div><button type="button" class="dugme ikincil ikon k" data-kapat autofocus aria-label="Kapat" title="Kapat">' +
      ik('kapat') +
      '</button></header><div class="buyut-serit">' +
      l
        .map(function (m) {
          return '<div><img src="' + esc(m.url) + '" alt="' + esc(m.slot_label) + '" loading="lazy"></div>';
        })
        .join('') +
      '</div>' +
      (l.length > 1
        ? '<nav><button type="button" class="dugme ikincil ikon" data-git="-1" aria-label="Önceki" title="Önceki">' +
          ik('geri') +
          '</button><button type="button" class="dugme ikincil ikon" data-git="1" aria-label="Sonraki" title="Sonraki">' +
          ik('ileri') +
          '</button></nav>'
        : '');
    var serit = d.querySelector('.buyut-serit'),
      bas = d.querySelector('header');
    function yaz() {
      bas.children[0].textContent = l[i].slot_label;
      bas.children[1].textContent = l.length > 1 ? i + 1 + ' / ' + l.length : '';
      bas.children[2].textContent = '';
      if (ek) bas.children[2].appendChild(ek(l[i]));
    }
    function git(a) {
      i = (i + a + l.length) % l.length;
      serit.scrollLeft = i * serit.clientWidth;
      yaz();
    }
    serit.addEventListener(
      'scroll',
      function () {
        var n = Math.round(serit.scrollLeft / serit.clientWidth);
        if (n === i || !l[n]) return;
        i = n;
        yaz();
      },
      { passive: true }
    );
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-git]');
      if (b) git(Number(b.getAttribute('data-git')));
      else if (e.target.closest('[data-kapat]') || !e.target.closest('img, header, nav')) d.close(); // fotoğrafın dışına basmak da kapatır
    });
    d.addEventListener('keydown', function (e) {
      if (l.length < 2 || !/^Arrow(Left|Right)$/.test(e.key)) return;
      e.preventDefault();
      git(e.key === 'ArrowLeft' ? -1 : 1);
    });
    d.addEventListener('close', function () {
      d.remove();
    });
    document.body.appendChild(d);
    d.showModal();
    git(0);
  };
})();
