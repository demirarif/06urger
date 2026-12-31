/* Mekan detayı: listeden ve haritadan açılan pencere, adresi /m/<mekan>. Bağlantı: <a data-slug="..."> basılınca kendiliğinden açılır.
   Detay.kur(D, ayar)     liste gelince bir kez çağrılır. ayar:
     adres()              pencere kapanınca gidilecek adres (listenin ya da haritanın kendisi)
     odak(slug)           doğrudan /m/... ile gelindiyse kapanınca odağın döneceği öğe
     acik(slug)           pencere açılınca mekanla, kapanınca null ile çağrılır (satır işaretli kalsın diye)
     yol()                adres değişip pencere kapanırken sayfanın kendi işi
     haritada(slug, n)    harita sayfasında: "Haritada göster" sayfayı yenilemeden götürür
   Detay.ac(slug), Detay.kapat(), Detay.yolIsle()   aç, kapat, adresteki mekanı aç
   Pencerenin içindekiler detay-ic.js'te yazılır.
   @verir Detay
   @gerek ortak/ortak ortak/veri ortak/buyut paylas/ac liste/detay-ic */
(function () {
  'use strict';
  var $ = Ortak.id,
    D = null,
    A = {},
    acik = null,
    oncekiOdak = null,
    kapanma = 0,
    sirada = false,
    BASLIK = document.title;

  function ac(slug, gecmis) {
    var p = Veri.bul(D, slug),
      c = $('detay'),
      ilk = !acik;
    if (!p) return;
    clearTimeout(kapanma);
    if (ilk)
      oncekiOdak =
        (gecmis === false && document.activeElement === document.body && A.odak && A.odak(slug)) ||
        document.activeElement;
    acik = slug;
    if (A.acik) A.acik(slug);
    c.classList.remove('dolu');
    c.innerHTML = DetayIc.yaz(D, p);
    c.hidden = false;
    $('golge').hidden = false;
    adSigdir();
    c.scrollTop = 0;
    $('sayfa').inert = true;
    c.getBoundingClientRect();
    c.classList.add('acik');
    $('golge').classList.add('acik');
    setTimeout(function () {
      c.classList.add('dolu');
    }, 60);
    document.title = p.name + ' · ' + Ortak.sayi(p.total) + ' puan · 06urger';
    if (gecmis !== false && location.pathname !== '/m/' + slug) {
      try {
        history.pushState({ ac: slug }, '', '/m/' + encodeURIComponent(slug));
      } catch (e) {}
    }
    $('d-kapat').addEventListener('click', function () {
      cik();
    });
    Array.prototype.forEach.call(c.querySelectorAll('[data-foto]'), function (b) {
      b.addEventListener('click', function () {
        Buyut(DetayIc.fotolar(p), Number(b.getAttribute('data-foto')));
      });
    });
    $('d-paylas').addEventListener('click', function () {
      var bitti = Ortak.mesgul(this, 'Hazırlanıyor');
      Paylas.yukle().then(bitti.bind(null, null), bitti.bind(null, null));
      Paylas.ac({ kind: 'place', slug: slug, data: D });
    });
    if (A.haritada)
      Array.prototype.forEach.call(c.querySelectorAll('[data-yer]'), function (b) {
        b.addEventListener('click', function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          try {
            history.replaceState({}, '', b.getAttribute('href'));
          } catch (x) {}
          oncekiOdak = $('h-arti');
          kapat();
          window.scrollTo(0, 0);
          A.haritada(slug, Number(b.getAttribute('data-yer')));
        });
      });
    detayCam();
    c.focus({ preventScroll: true });
  }
  /* adın en uzun kelimesi puanın yanına sığmazsa (dar telefon: "Etmanyak", "Burgerdinho") kelime ortasından bölünmez, ad o kadar küçülür */
  function adSigdir() {
    var h = $('d-ad');
    if (!h) return;
    h.style.fontSize = '';
    if (h.scrollWidth > h.clientWidth)
      h.style.fontSize = 'calc(var(--y-detay-ad) * ' + (h.clientWidth / h.scrollWidth - 0.005).toFixed(3) + ')';
  }
  window.addEventListener('resize', adSigdir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(adSigdir);
  /* detayın kendi cam çubuğu: altındaki zemine göre renk değiştirir, ad kaybolunca özeti gösterir */
  function detayCam() {
    var c = $('detay'),
      u = c.querySelector('.d-ust'),
      o = c.querySelector('.d-ozet'),
      k = c.querySelector('.d-kapat');
    if (!u) return;
    var t = c.getBoundingClientRect().top,
      alt = u.getBoundingClientRect().bottom - t,
      koyu = alt > 40;
    c.style.setProperty('--sinir', Math.max(0, Math.round(alt)) + 'px'); // kaydırma çubuğunun arkası da maviyle biter
    o.classList.toggle('koyu', koyu);
    k.classList.toggle('koyu', koyu);
    var v = $('d-ad').getBoundingClientRect().bottom - t < 40;
    o.classList.toggle('var', v);
    c.classList.toggle('ozetli', v);
    c.classList.toggle('mavide', koyu);
    c.classList.toggle(
      'kremde',
      alt < ((c.scrollTop + c.clientHeight / 2) / Math.max(c.scrollHeight, 1)) * c.clientHeight
    ); // çubuğun tutamağı hangi zeminin üstünde
  }
  // telefonda aşağı çekince kapanır
  (function () {
    var c = $('detay'),
      y0 = 0,
      dy = 0,
      cek = false;
    c.addEventListener(
      'scroll',
      function () {
        if (sirada) return;
        sirada = true;
        requestAnimationFrame(function () {
          sirada = false;
          detayCam();
        });
      },
      { passive: true }
    );
    c.addEventListener(
      'touchstart',
      function (e) {
        cek = window.innerWidth <= 640 && c.scrollTop <= 0 && e.touches.length === 1;
        y0 = e.touches[0].clientY;
        dy = 0;
      },
      { passive: true }
    );
    c.addEventListener(
      'touchmove',
      function (e) {
        if (!cek) return;
        dy = e.touches[0].clientY - y0;
        if (dy <= 0 || c.scrollTop > 0) {
          cek = dy > 0;
          c.style.transform = '';
          c.style.transition = '';
          return;
        }
        e.preventDefault();
        c.style.transition = 'none';
        c.style.transform = 'translateY(' + (dy * 0.85).toFixed(1) + 'px)';
      },
      { passive: false }
    );
    function birak() {
      if (!cek) return;
      cek = false;
      c.style.transition = '';
      c.style.transform = '';
      if (dy > 110) cik();
    }
    c.addEventListener('touchend', birak);
    c.addEventListener('touchcancel', function () {
      dy = 0;
      birak();
    });
  })();
  function kapat() {
    if (!acik) return;
    acik = null;
    if (A.acik) A.acik(null);
    var c = $('detay');
    c.classList.remove('acik');
    $('golge').classList.remove('acik');
    $('sayfa').inert = false;
    kapanma = setTimeout(function () {
      c.hidden = true;
      $('golge').hidden = true;
      c.innerHTML = '';
    }, 600);
    document.title = BASLIK;
    if (oncekiOdak && oncekiOdak.focus && document.contains(oncekiOdak))
      try {
        oncekiOdak.focus({ preventScroll: true });
      } catch (e) {}
  }
  function cik() {
    if (history.state && history.state.ac) history.back();
    else {
      try {
        history.replaceState({}, '', A.adres());
      } catch (e) {}
      kapat();
    }
  } // listeden açıldıysa geri, doğrudan gelindiyse listeye
  function yolIsle() {
    var m = /^\/m\/([^\/]+)\/?$/.exec(location.pathname);
    if (!m) {
      if (A.yol) A.yol();
      kapat();
      return;
    }
    var s = m[1];
    try {
      s = decodeURIComponent(s);
    } catch (e) {}
    if (Veri.bul(D, s)) ac(s, false);
    else {
      try {
        history.replaceState({}, '', '/benchmark');
      } catch (e) {}
      Ortak.bildir('Bu mekan listede yok.');
    }
  }

  /* ---------- olaylar ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-slug]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      ac(a.getAttribute('data-slug'));
    }
  });
  $('golge').addEventListener('click', cik);
  $('golge').addEventListener(
    'wheel',
    function (e) {
      e.preventDefault();
    },
    { passive: false }
  );
  $('golge').addEventListener(
    'touchmove',
    function (e) {
      e.preventDefault();
    },
    { passive: false }
  );
  window.addEventListener('popstate', function () {
    if (window.Studio) window.Studio.close();
    if (D) yolIsle();
  }); // geri tuşu açık paylaşım ekranını da kapatır
  document.addEventListener('keydown', function (e) {
    if (!acik || document.querySelector('.st-root, dialog[open]')) return; // stüdyo ya da büyük fotoğraf açıkken tuşlar onundur
    if (e.key === 'Escape') {
      e.preventDefault();
      cik();
      return;
    }
    if (e.key !== 'Tab') return;
    var c = $('detay'),
      f = Array.prototype.filter.call(c.querySelectorAll('a[href], button'), function (x) {
        return x.offsetParent !== null;
      }),
      i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      f[f.length - 1].focus();
    } else if (!e.shiftKey && i === f.length - 1) {
      e.preventDefault();
      f[0].focus();
    }
  });

  window.Detay = {
    kur: function (veri, ayar) {
      D = veri;
      A = ayar;
    },
    ac: ac,
    kapat: kapat,
    yolIsle: yolIsle
  };
})();
