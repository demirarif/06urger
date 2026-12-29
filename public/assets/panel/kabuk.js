/* Panelin kabuğu: menü, sayfa başlığı, adrese göre ekran seçme (route).
   @gerek panel/cekirdek */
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
    missing = P.missing;

  var NAV = [
    { id: 'pano', label: 'Pano', icon: '<path d="M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z"/>' },
    {
      id: 'mekanlar',
      label: 'Mekanlar',
      kisa: 'Mekan',
      icon: '<path d="M4 9c0-4 3.6-6 8-6s8 2 8 6H4zM3 11h18v3H3zM4 16h16c0 3-2 5-4 5H8c-2 0-4-2-4-5z"/>'
    },
    {
      id: 'cekim',
      label: 'Çekim listesi',
      kisa: 'Çekim',
      icon: '<path d="M3 6h12a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H3z"/>'
    },
    { id: 'paylas', label: 'Paylaş', icon: '<path d="M12 2l6 6h-4v8h-4V8H6zM3 13h4v5h10v-5h4v9H3z"/>' },
    {
      id: 'misafirler',
      label: 'Misafirler',
      kisa: 'Misafir',
      sahip: true,
      icon: '<path d="M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM1 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5zM16 5.2a3.5 3.5 0 0 1 0 6.6zM18.6 20H23c0-3-1.9-5.2-5-6 .4 1.5.6 3.7.6 6z"/>'
    },
    {
      id: 'ayarlar',
      label: 'Ayarlar',
      icon: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 4l-2.2-.9.3-2.4-2.3-.9-1-2.2-2.4.4L12 2l-1.4 2-2.4-.4-1 2.2-2.3.9.3 2.4L3 12l2.2.9-.3 2.4 2.3.9 1 2.2 2.4-.4L12 22l1.4-2 2.4.4 1-2.2 2.3-.9-.3-2.4z" fill-rule="evenodd"/>'
    }
  ];
  function renderShell() {
    app.className = 'ad-shell';
    app.innerHTML =
      '<aside class="ad-side"><a class="ad-brand" href="#/pano" aria-label="06urger yönetim">' +
      logo(44, true) +
      '<span>Yönetim</span></a>' +
      '<nav class="ad-nav" aria-label="Bölümler">' +
      NAV.filter(function (n) {
        return !n.sahip || sahip();
      })
        .map(function (n) {
          return (
            '<a href="#/' +
            n.id +
            '" data-nav="' +
            n.id +
            '"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">' +
            n.icon +
            '</svg><span' +
            (n.kisa ? ' data-kisa="' + n.kisa + '"' : '') +
            '><span>' +
            n.label +
            '</span></span></a>'
          );
        })
        .join('') +
      '</nav>' +
      '<div class="ad-sidefoot"><span class="ad-soluk">' +
      esc(adim()) +
      '</span><a class="ad-link" href="' +
      esc(S.site) +
      '/" target="_blank" rel="noopener">Siteyi aç</a></div></aside>' +
      '<main class="ad-main" id="main" tabindex="-1"></main>';
  }
  function setNav(id) {
    $$('[data-nav]').forEach(function (a) {
      var on = a.getAttribute('data-nav') === id;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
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
  function statusBadge(p) {
    return p.status === 'yayinda'
      ? '<span class="ad-badge ad-badge--ok">Yayında</span>'
      : '<span class="ad-badge">Taslak</span>';
  }

  /* ---------- yönlendirme ---------- */
  function route() {
    if (!S.user || !S.ov) return;
    var h = location.hash.replace(/^#\/?/, '') || 'pano';
    var parts = h.split('/');
    if (
      S.dirty &&
      S.lastHash &&
      S.lastHash !== location.hash &&
      /^#\/mekan\//.test(S.lastHash) &&
      !/^#\/ziyaret/.test(location.hash)
    ) {
      if (!confirm('Kaydedilmemiş değişiklikler var. Çıkmak istiyor musun?')) {
        var back = S.lastHash;
        S.lastHash = '';
        location.hash = back;
        S.lastHash = back;
        return;
      }
      S.dirty = false;
      S.draft = null;
    }
    S.lastHash = location.hash;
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
})();
