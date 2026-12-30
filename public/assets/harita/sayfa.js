/* Harita sayfası: haritayı kurar, düğmeleri bağlar, noktaya basınca mekan detayını açar. Adres: /harita, /harita?yer=<mekan>&sube=<n>.
   Tuvalin içini harita.js çizer.
   @verir Bench
   @gerek ortak/ust ortak/ortak liste/detay harita/harita */
(function () {
  'use strict';
  var $ = Ortak.id,
    D = null,
    harita = null;
  /* ---------- harita ---------- */
  function haritaHazir() {
    if (!harita)
      harita = window.Harita
        ? Harita.kur({
            kutu: $('h-kutu'),
            tuval: $('h-tuval'),
            yerler: D.places.filter(function (p) {
              return p.rank != null;
            }),
            ac: function (s) {
              Detay.ac(s);
            },
            pay: haritaPay,
            engel: haritaEngel,
            oynadi: function (v) {
              document.querySelector('.harita').classList.toggle('oynadi', v);
            }
          })
        : Promise.reject(new Error('harita.js yok'));
    harita.catch(function () {
      if (!document.querySelector('.h-yok'))
        $('h-kutu').insertAdjacentHTML('beforeend', '<p class="h-yok">Harita açılamadı.</p>');
    });
    return harita;
  }
  $('h-arti').addEventListener('click', function () {
    haritaHazir().then(
      function (h) {
        h.yakinlas(1.9);
      },
      function () {}
    );
  });
  $('h-eksi').addEventListener('click', function () {
    haritaHazir().then(
      function (h) {
        h.yakinlas(1 / 1.9);
      },
      function () {}
    );
  });
  function haritaGoster(slug, sube) {
    haritaHazir().then(
      function (h) {
        if (!h.odakla(slug, sube)) Ortak.bildir('Bu mekan haritada yok.');
      },
      function () {}
    );
  }
  function haritaEngel() {
    // başlığın, düğmelerin ve kaynak yazısının altına ad yazılmaz; logonun ve menünün altına da (sayfa en üstteyken durdukları yer)
    var t = $('h-tuval').getBoundingClientRect(),
      l = ['.h-dugme', '.h-kaynak'];
    if (getComputedStyle($('h-ust')).visibility !== 'hidden') l.push('#h-ust h1', '#h-ust p');
    return l
      .map(function (s) {
        var r = document.querySelector(s).getBoundingClientRect();
        return [r.left - t.left - 6, r.top - t.top - 4, r.right - t.left + 6, r.bottom - t.top + 4];
      })
      .concat(
        ['logo', 'menu-dugme', 'menu']
          .filter(function (s) {
            return $(s).offsetWidth && getComputedStyle($(s)).visibility !== 'hidden';
          })
          .map(function (s) {
            var r = $(s).getBoundingClientRect();
            return [r.left - 6, r.top - 4, r.right + 6, r.bottom + 4];
          })
      );
  }
  function haritaPay() {
    // ilk bakışta iğneler başlığın ve çubuğun altında kalmasın
    var u = $('h-ust'),
      dar = window.innerWidth <= 760 && window.innerHeight > 459;
    return dar
      ? { ust: u.offsetTop + u.offsetHeight + 4, alt: 64, sol: 0, sag: 0 }
      : { ust: 84, alt: 24, sol: Math.min(u.offsetWidth * 0.62, window.innerWidth * 0.2), sag: 0 };
  }

  Ortak.al()
    .then(function (d) {
      D = d;
      if (d.site) Ust.logo(d.site.logo);
      Ortak.altYaz(d);
      var q = new URLSearchParams(location.search);
      Detay.kur(D, {
        adres: function () {
          return '/harita';
        },
        haritada: haritaGoster
      });
      haritaHazir().catch(function () {});
      if (q.get('yer')) haritaGoster(q.get('yer'), q.get('sube') ? Number(q.get('sube')) : null);
    })
    .catch(function (e) {
      Ortak.acilmadi(e, document.querySelector('.harita'), 'div');
    });

  window.Bench = {
    harita: function () {
      return harita;
    }
  }; // sınama için
})();
