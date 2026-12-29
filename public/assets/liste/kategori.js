/* Benchmark: ekranın altında yüzen kategori çubuğu. Hangi kategoriler var, adları ve sırası ortak/veri.js'te; burası düğmeleri yazar, izi kaydırır.
   Kategori.yaz(D, sira)     düğmeleri baştan yazar
   Kategori.sec(k)           seçili düğmeyi değiştirir (basma olayını liste.js dinler)
   Kategori.iz / kaydir / sigdir / gor   kehribar iz, seçiliyi ortaya kaydırma, sığmayınca yana kayma, listenin dışında saklanma
   @verir Kategori
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';
  var $ = Ortak.id,
    esc = Ortak.esc,
    hazir = false; // liste gelene kadar çubuk görünmez
  function yaz(D, sira) {
    hazir = true;
    $('sekmeler').innerHTML =
      '<span class="dock-iz hemen" id="dock-iz" aria-hidden="true"></span>' +
      Veri.katlar(D)
        .map(function (key) {
          var c = Veri.kriter(D, key);
          return (
            '<button type="button" class="sekme" data-sira="' +
            esc(key) +
            '" aria-pressed="' +
            (key === sira) +
            '"><i' +
            (key === 'memnuniyet' ? ' class="iki"' : '') +
            ' aria-hidden="true" style="--n:' +
            (Veri.IKON[key] == null ? 1 : Veri.IKON[key]) +
            '"></i><span>' +
            esc(Veri.KAT[key] || c.short || c.label) +
            '</span></button>'
          );
        })
        .join('');
    dockIz(true);
    kaydir(false);
    sekmeOk();
    dockGor();
    if (olcer) {
      olcer.disconnect();
      Array.prototype.forEach.call($('sekmeler').querySelectorAll('.sekme'), function (b) {
        olcer.observe(b);
      });
    }
  }
  var olcer =
    window.ResizeObserver &&
    new ResizeObserver(function () {
      dockIz(true);
      kaydir(false);
      sekmeOk();
    }); // düğmenin eni yazıya bağlı: yazı tipi gelince ve ekran değişince yeniden ölçülür
  setInterval(function () {
    var i = $('sekmeler').querySelector('.iki');
    if (i && !document.hidden) i.classList.toggle('nobet');
  }, 5000); // En istikrarlı: iki oyuncu arada yer değişir
  function seciliSekme() {
    return $('sekmeler').querySelector('[aria-pressed="true"]');
  }
  function dockIz(hemen) {
    var b = seciliSekme(),
      z = $('dock-iz');
    if (!b || !z) return;
    if (hemen) z.classList.add('hemen');
    z.style.setProperty('--x', b.offsetLeft + 'px');
    z.style.setProperty('--w', b.offsetWidth + 'px');
    if (hemen) {
      z.getBoundingClientRect();
      requestAnimationFrame(function () {
        z.classList.remove('hemen');
      });
    }
  }
  function kaydir(yumusak) {
    var s = $('sekmeler'),
      b = seciliSekme();
    if (b && s.scrollWidth > s.clientWidth + 1)
      s.scrollTo({ left: b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2, behavior: yumusak ? 'smooth' : 'auto' });
  }
  function sekmeOk() {
    // sığmıyorsa yana kayar, devamı olan kenar erir
    var s = $('sekmeler'),
      d = $('dock');
    s.classList.remove('bir');
    var dar = s.scrollWidth > d.clientWidth + 1;
    s.classList.toggle('bir', dar);
    s.classList.toggle('sol', dar && s.scrollLeft > 8);
    s.classList.toggle('sag', dar && s.scrollWidth - s.clientWidth - s.scrollLeft > 8);
  }
  /* çubuk yalnızca liste ekrandayken durur; sonraki bölüme geçince aşağı çekilir */
  function dockGor() {
    var r = $('siralama').getBoundingClientRect(),
      H = window.innerHeight;
    $('dock').classList.toggle(
      'gizli',
      !hazir || r.bottom < H - 60 || r.top > H - 60 || (document.activeElement === $('ara') && window.innerWidth <= 760)
    );
  }
  function sec(k) {
    Array.prototype.forEach.call($('sekmeler').querySelectorAll('.sekme'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-sira') === k));
    });
    dockIz();
    kaydir(true);
  }

  $('sekmeler').addEventListener('scroll', sekmeOk, { passive: true });
  window.addEventListener('scroll', dockGor, { passive: true });
  $('ara').addEventListener('focus', dockGor);
  $('ara').addEventListener('blur', function () {
    setTimeout(dockGor, 80);
  }); // telefonda klavye açıkken çubuk listenin önünde durmaz
  /* imlece yakın simge büyür, komşuları da biraz */
  $('dock').addEventListener(
    'pointermove',
    function (e) {
      if (e.pointerType === 'mouse' && !$('sekmeler').classList.contains('bir'))
        Array.prototype.forEach.call(this.querySelectorAll('.sekme'), function (s) {
          var r = s.getBoundingClientRect(),
            u = (e.clientX - r.left - r.width / 2) / 84;
          s.firstChild.style.setProperty('--b', (1 + 0.44 * Math.exp(-u * u)).toFixed(3));
        });
    },
    { passive: true }
  );
  $('dock').addEventListener('pointerleave', function () {
    Array.prototype.forEach.call(this.querySelectorAll('.sekme i'), function (i) {
      i.style.removeProperty('--b');
    });
  });

  window.Kategori = { yaz: yaz, sec: sec, iz: dockIz, kaydir: kaydir, sigdir: sekmeOk, gor: dockGor };
})();
