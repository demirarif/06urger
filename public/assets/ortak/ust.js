/* 06urger üst çubuğu, bütün açık sayfalarda ortak: barsız duran üç boyutlu logo, altındaki zemine göre renk değiştiren cam menü,
   menüde kayan kehribar iz, telefon menüsü ve alt bölümdeki logo. Zemin, bölümlerin data-zemin özniteliğinden okunur.
   window.Ust.pul(mekan): mekanın logosu, yatan hap biçimindeki plakada
   window.Ust.logo(hal): sitedeki logonun hali, cizim ya da gercek (panelde seçilir, /api/public/benchmark yanıtında site.logo)
   window.Ust.tazele(): zemin kaydırma olmadan değişince (ana sayfa sahnesi) çağrılır
   window.Ust.yereDon(bitti): içerik yerleşince çağrılır, yenilenen sayfayı kaldığı yere götürür
   @verir Ust */
(function () {
  'use strict';
  var d = document,
    kok = d.documentElement,
    ust = d.getElementById('ust'),
    logo = d.getElementById('logo'),
    menu = d.getElementById('menu'),
    md = d.getElementById('menu-dugme');
  if (!ust) return;
  var ana = d.body.getAttribute('data-sayfa') === 'ana',
    tema = d.querySelector('meta[name="theme-color"]'),
    RENK = {
      acik: '#F2F0EB',
      sahne: '#F2F0EB',
      mavi: '#0D4E92',
      lacivert: '#083866',
      kehribar: '#FFBE3D',
      sut: '#FFFEFA'
    },
    bolge = [],
    kutu = [],
    bekle = false,
    altAm = d.querySelector('.alt .am'),
    harf = logo.querySelector('.ad'),
    isaret = logo.querySelector('.am');
  function sinif(el, ad, var_) {
    if (el.classList.contains(ad) !== var_) el.classList.toggle(ad, var_);
  }

  /* logonun ve menünün altına gelen her şey bölümün kendi renginde erir; ana sayfanın sabit ekranının erimesi index.html içinde (.yol > .erime) */
  Array.prototype.forEach.call(d.querySelectorAll('[data-zemin]'), function (b) {
    if (b.matches('.hero, .alt-serit, .yok')) return;
    var e = d.createElement('span');
    e.className = 'erime';
    e.setAttribute('aria-hidden', 'true');
    b.insertBefore(e, b.firstChild);
  });

  /* ---------- zemin ---------- */
  function olc() {
    // bölümlerin ekrandaki yeri kaydırma başına bir kez okunur
    bolge = d.querySelectorAll('[data-zemin]');
    kutu = Array.prototype.map.call(bolge, function (b) {
      return b.getBoundingClientRect();
    });
  }
  function zemin(x, y) {
    for (var i = bolge.length - 1; i >= 0; i--) {
      var r = kutu[i];
      if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return bolge[i].getAttribute('data-zemin');
    }
    return null;
  }
  function koyu(z) {
    return z === 'mavi' || z === 'lacivert';
  }
  function kehribar(z) {
    return z === 'kehribar';
  }
  /* zemin sınırı logonun üstünden geçerken renk tam o çizgide değişir: üstte kalan parça üstteki zeminin, altta kalan alttakinin rengindedir.
     nasil(zemin) harflerde koyu mu, kenarda kehribar mı diye bakar. Sınır logonun içinde değilse kesik sınıfı yoktur (kabuk.css) */
  function kes(x, ust, boy, nasil, renk, kesik, yer) {
    var a = ust,
      b = ust + boy,
      u = zemin(x, a),
      v = zemin(x, b),
      o;
    if (!u || !v) {
      u = v = u || v || zemin(x, ust + boy / 2);
      if (!u) return;
    }
    sinif(logo, renk, nasil(u));
    sinif(logo, kesik, nasil(u) !== nasil(v));
    if (nasil(u) === nasil(v)) return;
    while (b - a > 0.4) {
      o = (a + b) / 2;
      if (nasil(zemin(x, o)) === nasil(u)) a = o;
      else b = o;
    }
    logo.style.setProperty(yer, (b - ust).toFixed(1) + 'px');
  }
  function tazele() {
    bekle = false;
    olc();
    var y = window.scrollY,
      H = window.innerHeight,
      camlar = d.querySelectorAll('[data-cam]:not(.logo)'),
      oku = [],
      i,
      r,
      z,
      ilk;
    sinif(ust, 'toplu', y > (ana && !kok.classList.contains('duran-hal') ? 0.2 * H : 36));
    sinif(kok, 'kaydi', y > 6);
    for (i = 0; i < camlar.length; i++) {
      r = camlar[i].getBoundingClientRect();
      z = r.width
        ? zemin(
            r.left + r.width / 2,
            camlar[i] === menu && menu.classList.contains('acik') ? r.top + 24 : r.top + r.height / 2
          )
        : null;
      oku.push(z);
    }
    ilk = zemin(window.innerWidth / 2, 1);
    r = harf.getBoundingClientRect();
    z = [logo.getBoundingClientRect(), isaret.offsetTop, isaret.offsetWidth, isaret.offsetHeight];
    for (i = 0; i < camlar.length; i++) if (oku[i]) sinif(camlar[i], 'koyu', koyu(oku[i]));
    kes(r.left + r.width / 2, r.top, r.height, koyu, 'koyu', 'kesik', '--k');
    kes(z[0].left + z[2] / 2, z[0].top + z[1], z[3], kehribar, 'sari', 'kesik-on', '--ko');
    r = altAm && altAm.getBoundingClientRect();
    sinif(logo, 'altta', !!r && r.height > 0 && r.top + r.height * 0.4 < H); // alttaki büyük logo görününce üstteki çekilir, ekranda iki logo durmaz
    cubukBoya(H);
    if (ilk && tema && tema.getAttribute('content') !== RENK[ilk]) {
      tema.setAttribute('content', RENK[ilk]);
      if (ana) kok.style.background = RENK[ilk];
    }
  }
  /* kaydırma çubuğunun yatağı ekrandaki bölümlerin rengini alır, tutamağı da altındaki renge göre açılıp koyulaşır; yüzen çubuklarda (telefon, Mac) gerek yok */
  var cubuk = '',
    govde = d.body;
  function cubukBoya(H) {
    var W = kok.clientWidth,
      s = [0, H],
      a = [],
      i,
      r,
      g,
      z;
    if (window.innerWidth - W < 4) return;
    for (i = 0; i < bolge.length; i++) {
      r = kutu[i];
      if (r.right < W - 2) continue;
      if (r.top > 0 && r.top < H) s.push(Math.round(r.top));
      if (r.bottom > 0 && r.bottom < H) s.push(Math.round(r.bottom));
    }
    s.sort(function (p, q) {
      return p - q;
    });
    for (i = 1; i < s.length; i++)
      if (s[i] > s[i - 1]) {
        z = zemin(W - 3, (s[i] + s[i - 1]) / 2);
        a.push((z === 'sahne' ? '#DAD9D5' : RENK[z] || RENK.acik) + ' ' + s[i - 1] + 'px ' + s[i] + 'px');
      } // ilk ekranın kenarı kremden biraz koyudur
    g = 'linear-gradient(' + (a.length > 1 ? a : a.concat(a)).join(',') + ')';
    if (g !== cubuk) govde.style.setProperty('--cubuk', (cubuk = g));
    z = zemin(W - 3, ((window.scrollY + H / 2) / kok.scrollHeight) * H);
    z = koyu(z) ? 'mavi' : z === 'kehribar' ? z : 'acik';
    if (govde.getAttribute('data-cubuk') !== z) govde.setAttribute('data-cubuk', z);
  }
  function iste() {
    if (!bekle) {
      bekle = true;
      requestAnimationFrame(tazele);
    }
  }
  window.addEventListener('scroll', iste, { passive: true });
  window.addEventListener('resize', iste);
  window.addEventListener('load', iste);
  if (window.ResizeObserver) new ResizeObserver(iste).observe(govde); // liste ve yazılar sonradan yerleşip sayfayı uzatınca renkler yeniden ölçülür
  logo.addEventListener('transitionend', iste); // logo küçülürken altındaki zemin değişmiş olabilir

  /* ---------- yenilenince kaldığın yere dönme: liste ve sahne sonradan yerleştiği için tarayıcı kendi başına bulamıyor ---------- */
  function yerAdi() {
    return 'ust-yer ' + location.pathname + location.search;
  }
  var hedef = null;
  try {
    var gez = performance.getEntriesByType('navigation')[0],
      kayit = sessionStorage.getItem(yerAdi());
    if (kayit && gez && gez.type !== 'navigate') hedef = Number(kayit);
  } catch (e) {}
  if (hedef != null)
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (o) {
      window.addEventListener(
        o,
        function () {
          hedef = null;
        },
        { passive: true, once: true }
      );
    }); // ziyaretçi kendisi kaydırdıysa karışılmaz
  window.addEventListener('pagehide', function () {
    try {
      sessionStorage.setItem(yerAdi(), String(Math.round(window.scrollY)));
    } catch (e) {}
  });
  function yereDon(bitti) {
    if (hedef != null && Math.abs(window.scrollY - hedef) > 2)
      window.scrollTo({ top: hedef, left: 0, behavior: 'instant' });
    if (bitti) hedef = null;
  }

  /* ---------- menüdeki iz: bulunduğun sayfada durur, sayfa değişince eski yerinden yenisine kayar ---------- */
  var iz = d.createElement('span'),
    yer = menu.querySelector('a[aria-current]');
  iz.className = 'menu-iz hemen';
  iz.setAttribute('aria-hidden', 'true');
  menu.insertBefore(iz, menu.firstChild);
  menu.classList.add('izli');
  function izKoy(hemen) {
    var gizliydi = !iz.classList.contains('var');
    sinif(iz, 'var', !!yer);
    if (!yer) return;
    sinif(iz, 'hemen', !!hemen || gizliydi);
    iz.style.setProperty('--x', yer.offsetLeft + 'px');
    iz.style.setProperty('--w', yer.offsetWidth + 'px');
    if (iz.classList.contains('hemen')) {
      iz.getBoundingClientRect();
      if (!hemen)
        requestAnimationFrame(function () {
          iz.classList.remove('hemen');
        });
    }
  }
  var eski = null,
    kayiyor = false;
  try {
    eski = JSON.parse(sessionStorage.getItem('ust-iz'));
    sessionStorage.removeItem('ust-iz');
  } catch (e) {}
  window.addEventListener('pagehide', function () {
    try {
      if (yer && yer.offsetWidth)
        sessionStorage.setItem('ust-iz', JSON.stringify([yer.offsetLeft, yer.offsetWidth, Date.now()]));
    } catch (e) {}
  });
  izKoy(true);
  if (yer && eski && Date.now() - eski[2] < 5000 && Math.abs(eski[0] - yer.offsetLeft) > 4) {
    kayiyor = true;
    iz.style.setProperty('--x', eski[0] + 'px');
    iz.style.setProperty('--w', eski[1] + 'px');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        izKoy();
        setTimeout(function () {
          kayiyor = false;
        }, 600);
      });
    });
  }
  if (d.fonts)
    d.fonts.ready.then(function () {
      izKoy(!kayiyor);
    });
  window.addEventListener('resize', function () {
    izKoy(true);
  });

  /* ---------- telefon menüsü: düğmenin içinden açılan cam pencere ---------- */
  var acikY = 0;
  function menuAyar(ac) {
    sinif(menu, 'acik', ac);
    md.setAttribute('aria-expanded', String(ac));
    md.setAttribute('aria-label', ac ? 'Menüyü kapat' : 'Menüyü aç');
    acikY = window.scrollY;
    if (ac) menu.querySelector('a').focus({ preventScroll: true });
    else if (menu.contains(d.activeElement)) md.focus({ preventScroll: true });
    tazele();
  }
  function menuAcik() {
    return menu.classList.contains('acik');
  }
  md.addEventListener('click', function () {
    menuAyar(!menuAcik());
  });
  d.addEventListener('pointerdown', function (e) {
    if (menuAcik() && !ust.contains(e.target)) menuAyar(false);
  });
  menu.addEventListener('click', function (e) {
    if (menuAcik() && e.target.closest('a')) menuAyar(false);
  });
  menu.addEventListener('focusout', function (e) {
    if (menuAcik() && e.relatedTarget && !ust.contains(e.relatedTarget)) menuAyar(false);
  });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menuAcik()) {
      menuAyar(false);
      md.focus({ preventScroll: true });
    }
  });
  window.addEventListener(
    'scroll',
    function () {
      if (menuAcik() && Math.abs(window.scrollY - acikY) > 60) menuAyar(false);
    },
    { passive: true }
  );
  window.addEventListener('pageshow', function (e) {
    if (menuAcik()) menuAyar(false);
    if (e.persisted) izKoy(true);
  }); // geri tuşuyla dönülünce menü açık, iz basılan bağlantıda kalmasın
  window.addEventListener('resize', function () {
    if (menuAcik() && window.innerWidth > 760) menuAyar(false);
  });

  /* ---------- logonun hali: seçilen hal hatırlanır, sonraki sayfada baştan o görünür ---------- */
  var hal = 'cizim';
  function logoHal(h) {
    h = h === 'gercek' ? h : 'cizim';
    if (h === hal) return;
    hal = h;
    try {
      localStorage.setItem('logo-hal', h);
    } catch (e) {}
    Array.prototype.forEach.call(d.querySelectorAll('.am-ic'), function (i) {
      i.src = '/assets/logo/06-' + h + '.webp';
    });
  }
  try {
    logoHal(localStorage.getItem('logo-hal'));
  } catch (e) {}

  /* ---------- logoların derinliği: camlar tüpün dibinde kalır; imleç gezdikçe, telefonda kaydırdıkça hafifçe döner ---------- */
  var telefon = window.matchMedia('(hover: none)').matches;
  function sikistir(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function donen(el) {
    var hx = 0,
      hy = 0,
      x = 0,
      y = 0,
      donuyor = false;
    function don() {
      x += (hx - x) * 0.12;
      y += (hy - y) * 0.12;
      el.style.setProperty('--dx', x.toFixed(2) + 'deg');
      el.style.setProperty('--dy', y.toFixed(2) + 'deg');
      el.style.setProperty('--sx', x.toFixed(2));
      el.style.setProperty('--sy', y.toFixed(2));
      if (Math.abs(hx - x) + Math.abs(hy - y) > 0.02) requestAnimationFrame(don);
      else donuyor = false;
    }
    return function (a, b) {
      hx = a;
      hy = b;
      if (!donuyor) {
        donuyor = true;
        requestAnimationFrame(don);
      }
    };
  }
  var alt = d.querySelector('.alt'),
    al = alt && alt.querySelector('.am'),
    ustDon = donen(logo),
    altDon = al && donen(al),
    sonY = window.scrollY,
    dur = 0;
  if (telefon)
    window.addEventListener(
      'scroll',
      function () {
        var y = window.scrollY,
          hiz = y - sonY,
          r;
        sonY = y;
        ustDon(sikistir(hiz * 0.5, -14, 14), sikistir(hiz * -0.55, -17, 17));
        clearTimeout(dur);
        dur = setTimeout(function () {
          ustDon(0, 0);
        }, 110); // kaydırınca eğilir, durunca doğrulur
        if (al) {
          r = al.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0)
            altDon(
              0,
              sikistir(((r.top + r.height / 2 - window.innerHeight * 0.55) / window.innerHeight) * 44, -16, 16)
            );
        }
      },
      { passive: true }
    );
  else {
    window.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = logo.getBoundingClientRect(),
          a = (e.clientX - r.left - r.width / 2) / r.width,
          b = (e.clientY - r.top - r.height / 2) / r.height;
        if (Math.abs(a) < 0.6 && Math.abs(b) < 0.6)
          ustDon(b * -26, a * 34); // üstündeyken imlecin olduğu yana yatar
        else
          ustDon(
            sikistir(5 - (e.clientY / window.innerHeight) * 14, -9, 5),
            sikistir((e.clientX / window.innerWidth) * 26 - 9, -9, 17)
          );
      },
      { passive: true }
    );
    kok.addEventListener('pointerleave', function () {
      ustDon(0, 0);
    });
    if (al) {
      alt.addEventListener(
        'pointermove',
        function (e) {
          if (e.pointerType !== 'mouse') return;
          var r = al.getBoundingClientRect(),
            a = (e.clientX - r.left - r.width / 2) / window.innerWidth,
            b = (e.clientY - r.top - r.height / 2) / window.innerHeight;
          altDon(sikistir(-b * 26, -14, 14), sikistir(a * 34, -18, 18));
        },
        { passive: true }
      );
      alt.addEventListener('pointerleave', function () {
        altDon(0, 0);
      });
    }
  }

  /* mekanın plakası; logosu olmayan mekanda adının ilk harfi. p: GET /api/public/benchmark yanıtındaki mekan (logo: acik, koyu ya da boş) */
  function pul(p) {
    return (
      '<span class="pul' +
      (p.logo === 'koyu' ? ' koyu' : p.logo ? '' : ' harf') +
      '" aria-hidden="true">' +
      (p.logo
        ? '<img src="' +
          window.Veri.logoYolu(p.slug) +
          '" alt="" width="560" height="320" loading="lazy" decoding="async">'
        : '<b>' +
          String(p.name || '')
            .charAt(0)
            .replace(/[<>&"]/g, '') +
          '</b>') +
      '</span>'
    );
  }

  tazele();
  window.Ust = {
    pul: pul,
    logo: logoHal,
    tazele: tazele,
    yereDon: yereDon,
    menuKapat: function () {
      if (menuAcik()) menuAyar(false);
    }
  };
})();
