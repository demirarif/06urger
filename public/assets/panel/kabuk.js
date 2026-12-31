/* Panelin kabuğu: yan menü, telefonda alt çubuk ve Diğer çekmecesi, sayfa başlığı, adrese göre ekran seçme (route).
   @gerek panel/cekirdek panel/sor ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    app = P.app,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    $$ = P.$$,
    logo = P.logo,
    sahip = P.sahip,
    adim = P.adim,
    slot = P.slot,
    missing = P.missing,
    tattik = P.tattik,
    ik = Ortak.ik;

  /* onay bekleyen misafir değerlendirmeleri */
  function bekleyenNot(l) {
    return l.reduce(function (n, p) {
      return (
        n +
        (p.puanlar || []).filter(function (x) {
          return x.tur === 'misafir' && !x.dahil;
        }).length
      );
    }, 0);
  }
  /* Bölümler. say: satırın sonundaki sessiz sayı; 0 ise yazılmaz. sahip: yalnızca sahip görür */
  var NAV = [
    { id: 'pano', ad: 'Pano', ik: 'pano' },
    { id: 'onay', ad: 'Onay', ik: 'onay', ne: 'değerlendirme onay bekliyor', say: bekleyenNot },
    {
      id: 'mekanlar',
      ad: 'Mekanlar',
      ik: 'burger',
      ne: 'taslak',
      say: function (l) {
        return l.filter(function (p) {
          return p.status !== 'yayinda';
        }).length;
      }
    },
    {
      id: 'cekim',
      ad: 'Çekim listesi',
      ik: 'cekim',
      ne: 'mekanda zorunlu fotoğraf eksik',
      say: function (l) {
        return l.filter(function (p) {
          return missing(p).length;
        }).length;
      }
    },
    { id: 'paylas', ad: 'Paylaş', ik: 'paylas' },
    { id: 'misafirler', ad: 'Misafirler', ik: 'kisiler', sahip: true },
    { id: 'ayarlar', ad: 'Ayarlar', ik: 'ayar' }
  ];
  /* Telefondaki çubukta duranlar; ötekiler Diğer çekmecesinde */
  var CUBUK = ['pano', 'mekanlar', 'paylas'];
  function bolum(n, boy) {
    return (
      '<a href="#/' +
      n.id +
      '" data-nav="' +
      n.id +
      '" aria-label="' +
      n.ad +
      '" title="' +
      n.ad +
      '">' +
      ik(n.ik, boy) +
      '<span>' +
      n.ad +
      '</span>' +
      (n.say ? '<small data-say="' + n.id + '"></small>' : '') +
      '</a>'
    );
  }
  function renderShell() {
    var l = NAV.filter(function (n) {
        return !n.sahip || sahip();
      }),
      site = esc(S.site) + '/" target="_blank" rel="noopener"';
    function cubuktan(id) {
      return bolum(
        l.filter(function (n) {
          return n.id === id;
        })[0],
        'b'
      ).replace(/<small.*<\/small>/, '');
    }
    app.className = 'ad-shell';
    app.innerHTML =
      '<aside class="ad-side koyuda"><a class="ad-brand" href="#/pano" aria-label="06urger yönetim">' +
      logo(40, true) +
      '<span>Yönetim</span></a>' +
      '<a class="dugme ad-basla" href="#/ziyaret" title="Ziyarete başla">' +
      ik('ziyaret') +
      '<span>Ziyarete başla</span></a>' +
      '<nav class="ad-nav" aria-label="Bölümler">' +
      l
        .map(function (n) {
          return bolum(n);
        })
        .join('') +
      '</nav>' +
      '<div class="ad-sidefoot"><span class="ad-kim">' +
      esc(adim()) +
      '</span><a href="' +
      site +
      ' title="Siteyi aç">' +
      ik('dis') +
      '<span>Siteyi aç</span></a><button type="button" data-cikis title="Çıkış">' +
      ik('cikis') +
      '<span>Çıkış</span></button></div></aside>' +
      '<main class="ad-main" id="main" tabindex="-1"></main>' +
      '<nav class="ad-alt cam koyu" aria-label="Bölümler">' +
      cubuktan(CUBUK[0]) +
      cubuktan(CUBUK[1]) +
      '<a class="ad-alt-ana" href="#/ziyaret"><i>' +
      ik('ziyaret', 'bb') +
      '</i><span>Ziyaret</span></a>' +
      cubuktan(CUBUK[2]) +
      '<button type="button" id="diger" aria-haspopup="dialog">' +
      ik('liste', 'b') +
      '<span>Diğer</span></button></nav>' +
      '<dialog class="ad-diger" id="diger-p" tabindex="-1" aria-label="Diğer bölümler">' +
      l
        .filter(function (n) {
          return CUBUK.indexOf(n.id) < 0;
        })
        .map(function (n) {
          return bolum(n, 'b');
        })
        .join('') +
      '<a href="' +
      site +
      '>' +
      ik('dis', 'b') +
      '<span>Siteyi aç</span></a><button type="button" data-cikis>' +
      ik('cikis', 'b') +
      '<span>Çıkış</span></button></dialog>';
    var p = $('#diger-p');
    $('#diger').addEventListener('click', function () {
      p.showModal();
      p.focus(); // ilk satır seçili görünmesin
    });
    p.addEventListener('click', function () {
      p.close();
    }); // satıra da pencerenin dışına da basınca kapanır
    $$('[data-cikis]').forEach(function (b) {
      b.addEventListener('click', function () {
        P.cikis();
      });
    });
  }
  function setNav(id) {
    $$('[data-nav]').forEach(function (a) {
      var on = a.getAttribute('data-nav') === id;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#diger').classList.toggle('is-on', CUBUK.indexOf(id) < 0);
    sayilar();
  }
  function sayilar() {
    $('#diger').classList.toggle('is-bekleyen', bekleyenNot(S.ov.places) > 0);
    NAV.forEach(function (n) {
      if (!n.say) return;
      var k = n.say(S.ov.places);
      $$('[data-say="' + n.id + '"]').forEach(function (e) {
        e.textContent = k || '';
        e.title = k ? k + ' ' + n.ne : '';
      });
    });
  }
  /* Klavye açıkken telefonun alt çubuğu çekilir: yazılan alanın üstünde durmasın. scale: iki parmakla büyütme klavye sanılmasın */
  var gor = window.visualViewport;
  if (gor)
    gor.addEventListener('resize', function () {
      document.body.classList.toggle('ad-klavye', gor.height * gor.scale < window.innerHeight * 0.7);
    });
  function main(html) {
    var m = $('#main');
    m.innerHTML = html;
    window.scrollTo(0, 0);
    return m;
  }
  function head(title, sub, actions) {
    return (
      '<header class="ad-head"><div><h1>' +
      title +
      '</h1>' +
      (sub ? '<p class="ad-soluk">' + sub + '</p>' : '') +
      '</div>' +
      (actions ? '<div class="ad-headact">' + actions + '</div>' : '') +
      '</header>'
    );
  }
  function chips(p) {
    return missing(p)
      .map(function (k) {
        var s = slot(k);
        return '<span class="ad-chip ad-chip--eksik">' + esc(s.label) + '</span>';
      })
      .join('');
  }
  /* mekanın hali: Tattık (sitedeki etiket), Yayında ya da Taslak */
  function statusBadge(p) {
    return p.status !== 'yayinda'
      ? '<span class="ad-hal">Taslak</span>'
      : tattik(p)
        ? '<small class="s-tat">' + ik('onay') + 'Tattık</small>'
        : '<span class="ad-hal is-yayin">Yayında</span>';
  }

  /* Kaydedilmemiş değişiklik varken ve onay ekranında telefonda alt çubuğun yerini iş çubuğu alır (duzenle.css) */
  function kayitVar() {
    document.body.classList.toggle(
      'ad-kayit',
      /^#\/onay\/./.test(location.hash) || (S.dirty && /^#\/mekan\//.test(location.hash))
    );
  }

  /* ---------- yönlendirme ---------- */
  /* açık taslağın ekranları: düzenleme ve ziyaret */
  function taslakta(h) {
    var b = h.split('/');
    return (b[1] === 'mekan' || b[1] === 'ziyaret') && b[2] === String(S.draftId);
  }
  function route() {
    if (!S.user || !S.ov) return;
    var h = location.hash.replace(/^#\/?/, '') || 'pano';
    var parts = h.split('/');
    if (
      S.dirty &&
      S.lastHash &&
      S.lastHash !== location.hash &&
      (/^#\/onay\//.test(S.lastHash) || (taslakta(S.lastHash) && !taslakta(location.hash)))
    ) {
      var hedef = location.hash,
        onay = /^#\/onay/.test(S.lastHash), // orada kaydetmek yayınlamaktır, çıkarken yapılmaz
        foto = onay ? '' : P.gidecek(S.draft);
      history.replaceState(null, '', S.lastHash); // karar verilene kadar ekran ve adres yerinde kalır
      Sor({
        baslik: 'Değişiklikler kaydedilmedi.',
        yazi: foto && 'Kaydetmeden çıkarsan ' + foto + ' silinir.',
        evet: onay ? 'Geri dön' : 'Kaydet',
        hayir: 'Kaydetmeden çık',
        odak: 'evet'
      }).then(function (c) {
        if (c === 'evet' && !onay)
          P.saveDraft().then(function (r) {
            if (r) location.hash = hedef;
          });
        if (c !== 'hayir') return;
        if (onay) S.dirty = false;
        else P.taslakBirak();
        location.hash = hedef;
      });
      return;
    }
    S.lastHash = location.hash;
    if ($('#diger-p').open) $('#diger-p').close();
    kayitVar();
    P.studyoKapat();
    if (parts[0] !== 'ziyaret') P.closeVisit(true);
    if (parts[0] === 'mekanlar') {
      setNav('mekanlar');
      P.viewPlaces();
    } else if (parts[0] === 'mekan') {
      setNav('mekanlar');
      P.viewEditor(parts[1] || 'yeni');
    } else if (parts[0] === 'ziyaret') {
      setNav('pano');
      P.viewVisit(parts[1], parts[2]);
    } else if (parts[0] === 'onay') {
      setNav('onay');
      P.viewOnay(parts[1]);
    } else if (parts[0] === 'cekim') {
      setNav('cekim');
      P.viewShots();
    } else if (parts[0] === 'paylas') {
      setNav('paylas');
      P.viewShare(parts[1], parts[2]);
    } else if (parts[0] === 'misafirler' && sahip()) {
      setNav('misafirler');
      P.viewGuests();
    } else if (parts[0] === 'ayarlar') {
      setNav('ayarlar');
      P.viewSettings();
    } else {
      setNav('pano');
      P.viewPano();
    }
  }
  window.addEventListener('hashchange', route);
  /* sekmeye geri dönülünce liste yenilenir: bu arada gelen değerlendirme sayıda ve panoda görünür. Açık duran başka ekrana dokunulmaz */
  var sonBakis = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !S.user || !S.ov || Date.now() - sonBakis < 20000) return;
    sonBakis = Date.now();
    P.loadOverview()
      .then(function () {
        if (!$('#diger')) return;
        if (/^(#\/?(pano|onay)?)?$/.test(location.hash)) route();
        else sayilar();
      })
      .catch(function () {});
  });
  window.addEventListener('beforeunload', function (e) {
    if (S.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  P.renderShell = renderShell;
  P.route = route;
  P.main = main;
  P.head = head;
  P.chips = chips;
  P.statusBadge = statusBadge;
  P.kayitVar = kayitVar;
})();
