/* Benchmark: kategori düğmeleri; geniş ekranda altta yüzen çubuk, telefonda listenin sağında yuvarlak düğmeler. Hangi kategoriler var, adları ve sırası
   ortak/veri.js'te; burası düğmeleri yazar, izi kaydırır.
   Kategori.yaz(D, sira)     düğmeleri baştan yazar
   Kategori.sec(k)           seçili düğmeyi değiştirir (basma olayını liste.js dinler); telefonda adını yanında kısa süre gösterir
   Kategori.iz / kaydir / sigdir / gor   kehribar iz, seçiliyi ortaya kaydırma, sığmayınca yana kayma, listenin dışında saklanma
   @verir Kategori
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';
  var $ = Ortak.id,
    esc = Ortak.esc,
    KISA = { fiyat: 'Fiyat performans' }, // çubukta yeri dar olan ad; tam adı listenin üstünde yazar
    RAY = window.matchMedia('(max-width: 760px) and (min-height: 544px)'), // telefonda düğmeler listenin kendi sütunundadır (kategori.css): saklanmaz
    hazir = false; // liste gelene kadar düğmeler görünmez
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
            esc(KISA[key] || Veri.KAT[key] || c.short || c.label) +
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
    z.style.setProperty('--y', b.offsetTop + 'px');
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
  /* çubuk yalnızca liste ekrandayken durur; sonraki bölüme geçince aşağı çekilir. Basık dar ekranda son satır ekrana girince çekilir ki o satırın üstünde durmasın ve
     altında çubuk için boş yer kalmasın; ekranı doldurmayan kısa listede (arama, boş liste) hep durur */
  function dockGor() {
    beklenen = false;
    var r = $('siralama').getBoundingClientRect(),
      H = window.innerHeight,
      dar = window.innerWidth <= 760,
      son = dar && $('satirlar').lastElementChild,
      alt = son ? son.getBoundingClientRect().bottom : 0;
    $('dock').classList.toggle(
      'gizli',
      !hazir ||
        (!RAY.matches &&
          (r.bottom < H - 60 ||
            r.top > H - 60 ||
            (dar && document.activeElement === $('ara')) ||
            (dar && alt < H - 8 && alt - r.top > H - 90)))
    );
  }
  var beklenen = false;
  function dockIste() {
    if (!beklenen) {
      beklenen = true;
      requestAnimationFrame(dockGor);
    }
  }
  var adSaat = 0;
  function sec(k) {
    clearTimeout(adSaat);
    Array.prototype.forEach.call($('sekmeler').querySelectorAll('.sekme'), function (b) {
      var bu = b.getAttribute('data-sira') === k;
      b.setAttribute('aria-pressed', String(bu));
      b.classList.toggle('adli', bu);
    });
    adSaat = setTimeout(function () {
      var b = $('sekmeler').querySelector('.adli');
      if (b) b.classList.remove('adli');
    }, 1500); // ad yalnızca telefonda düğmenin yanında çıkar ve kalmaz
    dockIz();
    kaydir(true);
  }

  $('sekmeler').addEventListener(
    'scroll',
    function () {
      requestAnimationFrame(sekmeOk);
    },
    { passive: true }
  );
  window.addEventListener('scroll', dockIste, { passive: true });
  $('ara').addEventListener('focus', dockGor);
  $('ara').addEventListener('blur', function () {
    setTimeout(dockGor, 80);
  }); // telefonda klavye açıkken çubuk listenin önünde durmaz
  window.Kategori = { yaz: yaz, sec: sec, iz: dockIz, kaydir: kaydir, sigdir: sekmeOk, gor: dockGor };
})();
