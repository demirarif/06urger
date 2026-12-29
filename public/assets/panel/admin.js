/* 06urger yönetim paneli. Klasik script, bağımlılık yok.
   @gerek ortak/brand paylas/cards paylas/studio */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var vz = document.getElementById('vz');
  var S = {
    user: null,
    site: '',
    ov: null,
    draft: null,
    draftId: null,
    dirty: false,
    filter: { q: '', status: 'hepsi' },
    slotFilter: 'hepsi',
    visit: null
  };

  /* ---------- yardımcılar ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    return (Math.round((Number(n) || 0) * 10) / 10).toFixed(1).replace('.', ',');
  }
  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : 0;
  }
  function upper(s) {
    return String(s || '').toLocaleUpperCase('tr-TR');
  }
  function fmtDate(d) {
    if (!d) return '';
    var p = String(d).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : d;
  }
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function logo(h, koyu) {
    return window.Brand ? Brand.logo({ height: h, koyu: koyu }) : '<strong class="ad-logo-fallback">06urger</strong>';
  }

  function sahip() {
    return !!S.user && S.user.rol === 'sahip';
  }
  function adim() {
    return S.user ? S.user.ad || S.user.username || '' : '';
  }

  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'ad-toast' + (kind ? ' is-' + kind : '');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(function () {
      t.classList.add('is-out');
    }, 3600);
    setTimeout(function () {
      t.remove();
    }, 4100);
  }

  function api(method, path, body) {
    var opt = { method: method, credentials: 'same-origin', headers: {} };
    if (method !== 'GET') opt.headers['X-Requested-With'] = '06urger';
    if (body !== undefined) {
      opt.headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    return fetch(path, opt).then(function (r) {
      return r.text().then(function (txt) {
        var j = {};
        try {
          j = txt ? JSON.parse(txt) : {};
        } catch (e) {
          j = {};
        }
        if (r.status === 401 && !/\/(login|setup)$/.test(path)) {
          S.user = null;
          renderAuth('login');
          throw new Error(j.error || 'Oturum kapandı, tekrar giriş yap.');
        }
        if (r.status === 403 && j.kod === 'sifre_degis') {
          if (S.user) S.user.sifre_degis = true;
          renderSifre();
        }
        if (!r.ok) throw new Error(j.error || 'İstek başarısız (' + r.status + ')');
        if (method !== 'GET' && /^\/api\/admin\/(places|puan|media|settings)/.test(path)) siteyiTazele();
        return j;
      });
    });
  }
  /* Açık site listeyi yayın ağının sakladığı kopyadan okur; kayıttan sonra kopya hemen yenilenir, değişiklik ilk ziyaretçiyi beklemez */
  var tazele = 0;
  function siteyiTazele() {
    clearTimeout(tazele);
    tazele = setTimeout(function () {
      fetch((S.site || '') + '/api/public/benchmark', {
        credentials: 'omit',
        cache: 'no-store',
        keepalive: true
      }).catch(function () {});
    }, 300);
  }
  function fail(e) {
    toast(e && e.message ? e.message : 'Bir şeyler ters gitti.', 'hata');
  }

  function loadOverview() {
    return api('GET', '/api/admin/overview').then(function (ov) {
      ov.criteria = ov.criteria || [];
      ov.slots = ov.slots || [];
      ov.places = ov.places || [];
      ov.settings = ov.settings || {};
      ov.tadim = ov.tadim || [];
      if (window.Brand) Brand.hal(ov.settings.logo);
      S.ov = ov;
      return ov;
    });
  }
  function place(id) {
    return (
      (S.ov.places || []).filter(function (p) {
        return String(p.id) === String(id);
      })[0] || null
    );
  }
  function slotsOrdered() {
    var s = S.ov.slots.slice();
    return s
      .filter(function (x) {
        return x.required;
      })
      .concat(
        s.filter(function (x) {
          return !x.required;
        })
      );
  }
  function slot(key) {
    return (
      S.ov.slots.filter(function (s) {
        return s.key === key;
      })[0] || { key: key, label: key, kind: 'photo', tips: [] }
    );
  }
  function missing(p) {
    return (p && p.missing) || [];
  }
  function total(scores) {
    var sum = 0;
    S.ov.criteria.forEach(function (c) {
      sum += Number((scores || {})[c.key]) || 0;
    });
    return Math.round(sum * 10) / 10;
  }
  /* Bir kişinin toplamı: 0 ile 10 arası notlar, her kriterin oranıyla 100 üzerinden toplanır */
  /* Sunucudaki yuvarlamanın aynısı: tam ortadaysa çift haneye gider */
  function tekHane(x) {
    x = Number(x.toFixed(6));
    if ((x * 4) % 2 !== 1) return Number(x.toFixed(1));
    var f = Math.floor(x * 10);
    return (f % 2 ? f + 1 : f) / 10;
  }
  function notToplam(d) {
    var sum = 0;
    S.ov.tadim.forEach(function (c) {
      sum += ((Number(d.tadim[c.key]) || 0) * c.max) / 10;
    });
    return tekHane(sum);
  }
  function bosNot(d) {
    return S.ov.tadim.filter(function (c) {
      return d.tadim[c.key] == null;
    }).length;
  }
  function notVar(d) {
    return bosNot(d) < S.ov.tadim.length;
  }
  /* Sitedeki puan: ortalamaya katılan notlar ile ekrandaki kendi notumun kriter kriter ortalaması. Boş bırakan o kriterin hesabına girmez. */
  function ortalama(d) {
    var p = d.id ? place(d.id) : null,
      out = {};
    var hepsi = ((p && p.puanlar) || [])
      .filter(function (x) {
        return x.dahil && !x.ben;
      })
      .map(function (x) {
        return x.notlar || {};
      })
      .concat([d.tadim]);
    S.ov.tadim.forEach(function (c) {
      var v = hepsi
        .map(function (n) {
          return n[c.key];
        })
        .filter(function (n) {
          return n != null;
        });
      if (v.length)
        out[c.key] =
          v.reduce(function (a, b) {
            return a + Number(b);
          }, 0) / v.length;
    });
    return out;
  }
  function ortToplam(d) {
    return notToplam({ tadim: ortalama(d) });
  }
  function ortBos(d) {
    return S.ov.tadim.length - Object.keys(ortalama(d)).length;
  }
  function ortVar(d) {
    return ortBos(d) < S.ov.tadim.length;
  }
  /* Listede geçen puan; not girilene kadar AI puanı kalır (sunucuyla aynı kural) */
  function gecerliPuan(d) {
    return d.kaynak === 'tadim' && ortVar(d) ? ortToplam(d) : total(d.scores);
  }
  function bosUyari(d) {
    return ortVar(d)
      ? ortBos(d) + ' kritere kimse not vermedi. Not gelene kadar toplamda 0 kalır.'
      : 'Hiç not verilmedi. Listede AI puanı kalır.';
  }
  function kisa(n) {
    return String(Math.round(n * 10) / 10).replace('.', ',');
  }
  function rankFor(id, t) {
    var n = 1;
    S.ov.places.forEach(function (p) {
      if (p.status === 'yayinda' && String(p.id) !== String(id) && Number(p.total) > t) n++;
    });
    return n;
  }
  function placeMedia(p, key) {
    return ((p && p.media) || []).filter(function (m) {
      return m.slot === key;
    });
  }

  /* ---------- giriş ve kurulum ---------- */
  function renderAuth(mode) {
    closeVisit(true);
    var setup = mode === 'setup';
    studyoKapat();
    app.className = 'ad-auth isinli';
    app.innerHTML =
      '<form class="ad-authcard cam" id="authform" autocomplete="on">' +
      '<div class="ad-authlogo">' +
      logo(62) +
      '</div>' +
      '<h1>' +
      (setup ? 'İlk kurulum' : 'Yönetim girişi') +
      '</h1>' +
      '<p class="ad-soluk">' +
      (setup
        ? 'İlk yönetici hesabını oluştur. Şifre en az 8 karakter olmalı.'
        : 'Mekan ekle, puanla, çekimleri yükle.') +
      '</p>' +
      '<label class="ad-field"><span>Kullanıcı adı</span><input name="username" required autocomplete="username" autocapitalize="none"></label>' +
      '<label class="ad-field"><span>Şifre</span><input name="password" type="password" required minlength="' +
      (setup ? 8 : 1) +
      '" autocomplete="' +
      (setup ? 'new-password' : 'current-password') +
      '"></label>' +
      '<button class="ad-btn ad-btn--ana ad-btn--blok" type="submit">' +
      (setup ? 'Hesabı oluştur' : 'Giriş yap') +
      '</button>' +
      '<div class="ad-authalt">' +
      (setup ? '' : '<a class="ad-link" href="/misafir">Misafir kodum var</a>') +
      '<a class="ad-link" href="' +
      esc(S.site) +
      '/">Siteye dön</a></div>' +
      '</form>';
    $('#authform').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      api('POST', '/api/admin/' + (setup ? 'setup' : 'login'), {
        username: f.username.value.trim(),
        password: f.password.value
      })
        .then(function (r) {
          S.user = r.user || { username: f.username.value.trim() };
          return gir();
        })
        .catch(fail);
    });
  }
  /* Oturum açıldıktan sonra: ilk şifreyle gelen önce kendi şifresini belirler */
  function gir() {
    if (S.user.sifre_degis) {
      renderSifre();
      return Promise.resolve();
    }
    if (S.kim !== S.user.username) {
      S.draft = null;
      S.draftId = null;
      S.dirty = false;
      S.kim = S.user.username;
    } // taslaktaki notlar başkasının olmasın
    return loadOverview().then(function () {
      renderShell();
      route();
    });
  }
  function renderSifre() {
    closeVisit(true);
    S.ov = null;
    studyoKapat();
    app.className = 'ad-auth isinli';
    app.innerHTML =
      '<form class="ad-authcard cam" id="sifreform"><div class="ad-authlogo">' +
      logo(62) +
      '</div><h1>Yeni şifreni belirle</h1>' +
      '<p class="ad-soluk">Merhaba ' +
      esc(adim()) +
      '. Sana verilen ilk şifre yalnızca bu giriş içindi.</p>' +
      '<input type="text" name="username" value="' +
      esc((S.user && S.user.username) || '') +
      '" autocomplete="username" hidden>' +
      '<label class="ad-field"><span>Yeni şifre</span><input name="yeni" type="password" required minlength="8" autocomplete="new-password"><small>En az 8 karakter.</small></label>' +
      '<label class="ad-field"><span>Yeni şifre, bir daha</span><input name="tekrar" type="password" required minlength="8" autocomplete="new-password"></label>' +
      '<button class="ad-btn ad-btn--ana ad-btn--blok" type="submit">Kaydet ve panele geç</button>' +
      '<div class="ad-authalt"><button type="button" class="ad-link" id="sifrecik">Çıkış yap</button></div></form>';
    $('#sifreform').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.yeni.value !== f.tekrar.value) {
        toast('İki şifre aynı değil.', 'hata');
        f.tekrar.focus();
        return;
      }
      api('POST', '/api/admin/password', { new: f.yeni.value })
        .then(function (r) {
          S.user = r.user || Object.assign({}, S.user, { sifre_degis: false });
          toast('Yeni şifren kaydedildi.', 'ok');
          return gir();
        })
        .catch(fail);
    });
    $('#sifrecik').addEventListener('click', cikis);
  }
  function cikis() {
    api('POST', '/api/admin/logout')
      .then(function () {
        S.user = null;
        S.ov = null;
        S.draft = null;
        S.dirty = false;
        lastHash = '';
        history.replaceState(null, '', '#/pano');
        renderAuth('login');
      })
      .catch(fail);
  }

  /* ---------- kabuk ---------- */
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
  var lastHash = '';
  function route() {
    if (!S.user || !S.ov) return;
    var h = location.hash.replace(/^#\/?/, '') || 'pano';
    var parts = h.split('/');
    if (
      S.dirty &&
      lastHash &&
      lastHash !== location.hash &&
      /^#\/mekan\//.test(lastHash) &&
      !/^#\/ziyaret/.test(location.hash)
    ) {
      if (!confirm('Kaydedilmemiş değişiklikler var. Çıkmak istiyor musun?')) {
        var back = lastHash;
        lastHash = '';
        location.hash = back;
        lastHash = back;
        return;
      }
      S.dirty = false;
      S.draft = null;
    }
    lastHash = location.hash;
    studyoKapat();
    if (parts[0] !== 'ziyaret') closeVisit(true);
    if (parts[0] === 'mekanlar') {
      setNav('mekanlar');
      viewPlaces();
    } else if (parts[0] === 'mekan') {
      setNav('mekanlar');
      viewEditor(parts[1] || 'yeni');
    } else if (parts[0] === 'ziyaret') {
      setNav('pano');
      viewVisit(parts[1], parts[2]);
    } else if (parts[0] === 'cekim') {
      setNav('cekim');
      viewShots();
    } else if (parts[0] === 'paylas') {
      setNav('paylas');
      viewShare(parts[1], parts[2]);
    } else if (parts[0] === 'misafirler' && sahip()) {
      setNav('misafirler');
      viewGuests();
    } else if (parts[0] === 'ayarlar') {
      setNav('ayarlar');
      viewSettings();
    } else {
      setNav('pano');
      viewPano();
    }
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', function (e) {
    if (S.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  /* ---------- Pano ---------- */
  function viewPano() {
    var ps = S.ov.places;
    var pub = ps.filter(function (p) {
      return p.status === 'yayinda';
    });
    var draft = ps.length - pub.length;
    var miss = ps.reduce(function (n, p) {
      return n + missing(p).length;
    }, 0);
    var last =
      ps
        .map(function (p) {
          return String(p.updated_at || '').slice(0, 10);
        })
        .sort()
        .pop() || '';
    var next = pub
      .filter(function (p) {
        return missing(p).length;
      })
      .slice(0, 6);
    main(
      head(
        'Pano',
        'Merhaba ' + esc(adim()) + '. Bugün nereye gidiyoruz?',
        '<a class="ad-btn" href="' +
          esc(S.site) +
          '/" target="_blank" rel="noopener">Siteyi aç</a><a class="ad-btn" href="#/paylas">Paylaş</a>'
      ) +
        '<section class="ad-hero"><div><h2>Ziyarete başla</h2><p>Mekanı seç; ne çekeceğini adım adım söyleyelim, puanını ve yorumunu orada yaz.</p></div>' +
        '<div class="ad-heroact"><a class="ad-btn ad-btn--ana ad-btn--buyuk" href="#/ziyaret">Ziyarete başla</a><a class="ad-btn ad-btn--buyuk" href="#/mekan/yeni">Yeni mekan</a></div></section>' +
        '<section class="ad-stats">' +
        stat(pub.length, 'Yayında') +
        stat(draft, 'Taslak') +
        stat(miss, 'Eksik zorunlu içerik', miss ? 'uyari' : '') +
        stat(fmtDate(last) || 'yok', 'Son güncelleme', 'kucuk') +
        '</section>' +
        '<section class="ad-card"><div class="ad-cardhead"><h2>Sıradaki çekimler</h2><a class="ad-link" href="#/cekim">Tüm liste</a></div>' +
        (next.length
          ? '<ul class="ad-list">' +
            next
              .map(function (p) {
                return (
                  '<li class="ad-row"><span class="ad-rank">' +
                  (p.rank || '') +
                  '</span><div class="ad-rowmain"><a class="ad-rowname" href="#/mekan/' +
                  p.id +
                  '">' +
                  esc(p.name) +
                  '</a><div class="ad-chips">' +
                  chips(p) +
                  '</div></div>' +
                  '<a class="ad-btn ad-btn--kucuk ad-btn--ana" href="#/ziyaret/' +
                  p.id +
                  '">Çek</a></li>'
                );
              })
              .join('') +
            '</ul>'
          : '<p class="ad-bos">Zorunlu içeriği eksik yayınlanmış mekan yok. Eline sağlık.</p>') +
        '</section>'
    );
  }
  function stat(v, l, mod) {
    return '<div class="ad-stat' + (mod ? ' is-' + mod : '') + '"><b>' + esc(v) + '</b><span>' + l + '</span></div>';
  }

  /* ---------- Mekanlar ---------- */
  function viewPlaces() {
    main(
      head(
        'Mekanlar',
        S.ov.places.length + ' mekan',
        '<a class="ad-btn ad-btn--ana" href="#/mekan/yeni">Yeni mekan</a>'
      ) +
        '<div class="ad-tools"><input class="ad-search" id="q" type="search" placeholder="Mekan ara" value="' +
        esc(S.filter.q) +
        '" aria-label="Mekan ara">' +
        '<div class="ad-seg" role="group" aria-label="Durum">' +
        [
          ['hepsi', 'Hepsi'],
          ['yayinda', 'Yayında'],
          ['taslak', 'Taslak'],
          ['eksik', 'Eksikli']
        ]
          .map(function (o) {
            return (
              '<button type="button" data-st="' +
              o[0] +
              '" class="' +
              (S.filter.status === o[0] ? 'is-on' : '') +
              '">' +
              o[1] +
              '</button>'
            );
          })
          .join('') +
        '</div></div><div id="plist"></div>'
    );
    $('#q').addEventListener('input', function (e) {
      S.filter.q = e.target.value;
      drawPlaces();
    });
    $$('[data-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.filter.status = b.getAttribute('data-st');
        $$('[data-st]').forEach(function (x) {
          x.classList.toggle('is-on', x === b);
        });
        drawPlaces();
      });
    });
    drawPlaces();
  }
  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr-TR');
  }
  function drawPlaces() {
    var q = norm(S.filter.q),
      st = S.filter.status;
    var ps = S.ov.places.filter(function (p) {
      if (q && norm(p.name + ' ' + (p.semt || '')).indexOf(q) < 0) return false;
      if (st === 'eksik') return missing(p).length > 0;
      return st === 'hepsi' || p.status === st;
    });
    $('#plist').innerHTML = ps.length
      ? '<ul class="ad-list ad-card">' +
        ps
          .map(function (p) {
            var m = missing(p).length;
            return (
              '<li><a class="ad-row ad-row--link" href="#/mekan/' +
              p.id +
              '"><span class="ad-rank">' +
              (p.rank || '') +
              '</span>' +
              '<div class="ad-rowmain"><span class="ad-rowname">' +
              esc(p.name) +
              '</span><div class="ad-chips">' +
              statusBadge(p) +
              (p.semt ? '<span class="ad-chip">' + esc(p.semt) + '</span>' : '') +
              (m
                ? '<span class="ad-chip ad-chip--eksik">' + m + ' eksik içerik</span>'
                : '<span class="ad-chip ad-chip--ok">İçerik tamam</span>') +
              '</div></div>' +
              '<span class="ad-total">' +
              fmt(p.total) +
              '</span></a></li>'
            );
          })
          .join('') +
        '</ul>'
      : '<p class="ad-bos">Bu filtreyle mekan bulunamadı.</p>';
  }

  /* ---------- Editör ---------- */
  var TEXT_FIELDS = [
    'name',
    'semt',
    'adres',
    'instagram',
    'artilar',
    'eksiler',
    'notlar',
    'etiket',
    'kaynak',
    'status',
    'ziyaret_tarihi'
  ];
  function makeDraft(p) {
    var d = { id: p ? p.id : null, scores: {}, touched: {} };
    TEXT_FIELDS.forEach(function (f) {
      d[f] = p && p[f] != null ? p[f] : '';
    });
    if (!p) {
      d.kaynak = 'tadim';
      d.status = 'taslak';
    }
    S.ov.criteria.forEach(function (c) {
      d.scores[c.key] = p && p.scores ? Number(p.scores[c.key]) || 0 : 0;
    });
    d.g_rating = p && p.google && p.google.rating != null ? String(p.google.rating) : '';
    d.g_reviews = p && p.google && p.google.reviews != null ? String(p.google.reviews) : '';
    d.tadim = Object.assign({}, p && p.tadim); // giriş yapan kişinin kendi notu
    d.burger = (p && p.burger) || '';
    d.smash = !!(p && p.smash);
    d.f_iyi = p && p.fiyat ? String(p.fiyat.iyi) : '';
    d.f_kotu = p && p.fiyat ? String(p.fiyat.kotu) : '';
    d.branches = JSON.parse(JSON.stringify((p && p.branches) || []));
    return d;
  }
  function fiyatOf(d) {
    if (d.f_iyi === '' && d.f_kotu === '') return null;
    return { iyi: Math.max(0, Math.round(num(d.f_iyi))), kotu: Math.max(0, Math.round(num(d.f_kotu))) };
  }
  function payload(d) {
    var b = { scores: {}, smash: d.smash, fiyat: fiyatOf(d) };
    if (d.touched.not) {
      b.tadim = notVar(d) ? d.tadim : null;
      b.burger = d.burger.trim();
    }
    TEXT_FIELDS.forEach(function (f) {
      b[f] = typeof d[f] === 'string' ? d[f].trim() : d[f];
    });
    S.ov.criteria.forEach(function (c) {
      b.scores[c.key] = d.scores[c.key];
    });
    if (d.touched.google && (d.g_rating !== '' || d.g_reviews !== '')) {
      b.google = {
        rating: Math.max(0, Math.min(5, num(d.g_rating))),
        reviews: Math.max(0, Math.round(num(d.g_reviews)))
      };
    }
    if (d.touched.branches) {
      b.branches = d.branches
        .filter(function (x) {
          return (x.name || '').trim();
        })
        .map(function (x) {
          var o = {
            name: x.name.trim(),
            adres: (x.adres || '').trim(),
            maps_url: (x.maps_url || '').trim(),
            lat: x.lat == null ? null : x.lat,
            lng: x.lng == null ? null : x.lng
          };
          if (x.reviews != null) o.reviews = x.reviews;
          if (x.rating != null) o.rating = x.rating;
          return o;
        });
    }
    return b;
  }
  function field(label, f, d, attrs, hint) {
    return (
      '<label class="ad-field"><span>' +
      label +
      '</span><input data-f="' +
      f +
      '" value="' +
      esc(d[f]) +
      '" ' +
      (attrs || '') +
      '>' +
      (hint ? '<small>' + hint + '</small>' : '') +
      '</label>'
    );
  }
  function area(label, f, d, rows, hint) {
    return (
      '<label class="ad-field"><span>' +
      label +
      '</span><textarea data-f="' +
      f +
      '" rows="' +
      rows +
      '">' +
      esc(d[f]) +
      '</textarea>' +
      (hint ? '<small>' + hint + '</small>' : '') +
      '</label>'
    );
  }
  function scoreRows(d) {
    return S.ov.criteria
      .map(function (c) {
        var v = d.scores[c.key];
        return (
          '<div class="ad-score"><div class="ad-scorehead"><label for="sc-' +
          c.key +
          '">' +
          esc(c.label) +
          '</label><span class="ad-mono ad-soluk">/ ' +
          c.max +
          '</span></div>' +
          (c.desc ? '<p class="ad-scoredesc">' + esc(c.desc) + '</p>' : '') +
          '<div class="ad-scorectl"><input type="range" id="sc-' +
          c.key +
          '" data-k="' +
          c.key +
          '" min="0" max="' +
          c.max +
          '" step="0.5" value="' +
          v +
          '" style="--p:' +
          (v / c.max) * 100 +
          '%">' +
          '<input type="number" inputmode="decimal" data-kn="' +
          c.key +
          '" min="0" max="' +
          c.max +
          '" step="0.1" value="' +
          Math.round(v * 1000) / 1000 +
          '" aria-label="' +
          esc(c.label) +
          ' puanı"></div></div>'
        );
      })
      .join('');
  }
  /* On tadım kriteri: not (0-10), oranı ve kazandırdığı puan */
  function notPuan(c, n) {
    return n == null ? 'Not yok, en çok ' + c.max + ' puan' : kisa(n) + ' → ' + kisa((n * c.max) / 10) + ' / ' + c.max;
  }
  function notRows(d, on) {
    // on: ziyaret ekranı düzenleme ekranının üstünde açılır, kimlikler çakışmasın
    return S.ov.tadim
      .map(function (c) {
        var n = d.tadim[c.key],
          k = esc(c.key),
          id = (on || 'not') + '-' + k,
          ad = esc(c.label);
        return (
          '<div class="ad-not' +
          (n == null ? ' is-bos' : '') +
          '" data-not="' +
          k +
          '"><label class="ad-notad" for="' +
          id +
          '">' +
          ad +
          '</label><span class="ad-notpuan">' +
          notPuan(c, n) +
          '</span>' +
          '<input type="number" inputmode="decimal" min="0" max="10" step="0.5" value="' +
          (n == null ? '' : n) +
          '" aria-label="' +
          ad +
          ' notu, 10 üzerinden">' +
          (c.desc ? '<p class="ad-scoredesc">' + esc(c.desc) + '</p>' : '') +
          '<button type="button" data-adim="-0.5" aria-label="' +
          ad +
          ' notunu yarım azalt">−</button>' +
          '<input type="range" id="' +
          id +
          '" min="0" max="10" step="0.5" value="' +
          (n || 0) +
          '" style="--p:' +
          (n || 0) * 10 +
          '%">' +
          '<button type="button" data-adim="0.5" aria-label="' +
          ad +
          ' notunu yarım artır">+</button></div>'
        );
      })
      .join('');
  }
  function bindNotes(root, d, onChange) {
    $$('[data-not]', root).forEach(function (el) {
      var key = el.getAttribute('data-not'),
        c = S.ov.tadim.filter(function (x) {
          return x.key === key;
        })[0];
      var r = $('input[type=range]', el),
        i = $('input[type=number]', el);
      function upd(v, src) {
        if (v != null) v = Math.round(Math.max(0, Math.min(10, v)) * 10) / 10;
        if (v == null) delete d.tadim[key];
        else d.tadim[key] = v;
        if (src !== r) r.value = v || 0;
        if (src !== i) i.value = v == null ? '' : v;
        r.style.setProperty('--p', (v || 0) * 10 + '%');
        el.classList.toggle('is-bos', v == null);
        $('.ad-notpuan', el).textContent = notPuan(c, v);
        onChange();
      }
      r.addEventListener('input', function () {
        upd(num(r.value), r);
      });
      i.addEventListener('input', function () {
        upd(i.value === '' ? null : num(i.value), i);
      });
      i.addEventListener('blur', function () {
        i.value = d.tadim[key] == null ? '' : d.tadim[key];
      });
      $$('[data-adim]', el).forEach(function (b) {
        // boş kriterde ilk dokunuş ortadan başlar
        b.addEventListener('click', function () {
          upd(d.tadim[key] == null ? 5 : d.tadim[key] + Number(b.getAttribute('data-adim')));
        });
      });
    });
  }
  function burgerAlan(d) {
    return (
      '<label class="ad-field ad-burger"><span>Hangi hamburgeri yedin?</span><input data-burger maxlength="60" placeholder="Prime Burger" value="' +
      esc(d.burger) +
      '"><small>Köfte, ekmek, denge, sos ve malzeme notu dolunca En iyi hamburger listesine girer.</small></label>'
    );
  }
  function toplamYazi(d) {
    return ortVar(d) ? fmt(ortToplam(d)) : '0';
  }
  function siraYazi(d) {
    if (!ortVar(d)) return 'Henüz not yok';
    return (
      'Bu puanla ' + rankFor(d.id, ortToplam(d)) + '. sırada' + (ortBos(d) ? '\n' + ortBos(d) + ' kriter boş' : '')
    );
  }
  function benYazi(d) {
    return notVar(d) ? 'Senin notun ' + fmt(notToplam(d)) : 'Sen not vermedin';
  }
  function totalBox(d) {
    return (
      '<div class="ad-totalbox"><div><small>Bizim puanımız</small><span class="ad-totalnum" data-total>' +
      toplamYazi(d) +
      '</span><span class="ad-totalmax">/ 100</span></div><p><span data-rank>' +
      siraYazi(d) +
      '</span><span class="ad-ben" data-ben>' +
      benYazi(d) +
      '</span></p></div>'
    );
  }
  /* Bu mekana not verenler; misafirin adını sunucu yalnızca sahibe gönderir */
  function verenler(p) {
    var l = (p && p.puanlar) || [];
    return (
      '<h3 class="ad-altbaslik">Not verenler</h3>' +
      (l.length
        ? '<ul class="ad-verenler">' +
          l
            .map(function (x) {
              var misafir = x.tur === 'misafir';
              return (
                '<li><div class="ad-rowmain"><b>' +
                esc(x.ad) +
                (x.ben ? ' (sen)' : '') +
                '</b><span class="ad-soluk">' +
                [fmtDate(x.tarih), esc(x.burger || '')].filter(Boolean).join(' · ') +
                '</span><div class="ad-chips">' +
                (misafir && x.ad !== 'Misafir' ? '<span class="ad-chip">Misafir</span>' : '') +
                (x.dahil
                  ? '<span class="ad-chip ad-chip--ok">Ortalamada</span>'
                  : '<span class="ad-chip">Ortalamaya girmiyor</span>') +
                '</div></div><span class="ad-total">' +
                fmt(x.puan) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="ad-bos">Henüz kimse not vermedi.</p>')
    );
  }
  function refreshTotals(root, d) {
    function yaz(sel, t) {
      $$(sel, root).forEach(function (e) {
        e.textContent = t;
      });
    }
    yaz('[data-total]', toplamYazi(d));
    yaz('[data-rank]', siraYazi(d));
    yaz('[data-ben]', benYazi(d));
    yaz('[data-biz]', ortVar(d) ? fmt(ortToplam(d)) : 'not yok');
    yaz('[data-ai]', fmt(total(d.scores)));
    yaz('[data-kaynaknot]', kaynakNot(d));
  }
  function kaynakNot(d) {
    var t = gecerliPuan(d);
    return (
      (d.kaynak === 'tadim' && !ortVar(d) ? 'Not girilene kadar AI puanı geçerli. ' : '') +
      'Listede ' +
      fmt(t) +
      ' puanla ' +
      rankFor(d.id, t) +
      '. sırada.'
    );
  }
  function kaynakSec(d) {
    return (
      '<fieldset class="ad-kaynak"><legend>Listede hangi puan geçerli?</legend>' +
      [
        ['arastirma', 'AI puanı', 'ai', fmt(total(d.scores))],
        ['tadim', 'Bizim puanımız', 'biz', ortVar(d) ? fmt(ortToplam(d)) : 'not yok']
      ]
        .map(function (o) {
          return (
            '<label><input type="radio" name="kaynak" value="' +
            o[0] +
            '"' +
            (d.kaynak === o[0] ? ' checked' : '') +
            '><span>' +
            o[1] +
            '<b data-' +
            o[2] +
            '>' +
            o[3] +
            '</b></span></label>'
          );
        })
        .join('') +
      '<p data-kaynaknot>' +
      kaynakNot(d) +
      '</p></fieldset>'
    );
  }
  function bindScores(root, d, onChange) {
    function upd(k, v, src) {
      var c = S.ov.criteria.filter(function (x) {
        return x.key === k;
      })[0];
      v = Math.max(0, Math.min(c.max, v));
      d.scores[k] = v;
      var r = $('[data-k="' + k + '"]', root),
        n = $('[data-kn="' + k + '"]', root);
      if (src !== r) r.value = v;
      r.style.setProperty('--p', (v / c.max) * 100 + '%');
      if (src !== n) n.value = Math.round(v * 10) / 10;
      if (onChange) onChange();
    }
    $$('[data-k]', root).forEach(function (r) {
      r.addEventListener('input', function () {
        upd(r.getAttribute('data-k'), num(r.value), r);
      });
    });
    $$('[data-kn]', root).forEach(function (n) {
      n.addEventListener('input', function () {
        if (n.value !== '') upd(n.getAttribute('data-kn'), num(n.value), n);
      });
      n.addEventListener('blur', function () {
        var k = n.getAttribute('data-kn');
        n.value = Math.round(d.scores[k] * 1000) / 1000;
      });
    });
  }
  function branchRows(d) {
    return (
      d.branches
        .map(function (b, i) {
          return (
            '<div class="ad-branch"><input data-b="' +
            i +
            '" data-bf="name" placeholder="Şube adı" value="' +
            esc(b.name) +
            '" aria-label="Şube adı">' +
            '<input data-b="' +
            i +
            '" data-bf="adres" placeholder="Adres" value="' +
            esc(b.adres) +
            '" aria-label="Adres">' +
            '<input data-b="' +
            i +
            '" data-bf="maps_url" type="url" placeholder="https://maps.google.com/…" value="' +
            esc(b.maps_url) +
            '" aria-label="Harita linki">' +
            '<button type="button" class="ad-btn ad-btn--kucuk ad-btn--tehlike" data-brm="' +
            i +
            '" aria-label="Şubeyi kaldır">Kaldır</button></div>'
          );
        })
        .join('') || '<p class="ad-bos">Henüz konum yok.</p>'
    );
  }
  function mediaCards(p) {
    return slotsOrdered()
      .map(function (s) {
        var files = placeMedia(p, s.key);
        var ok = files.length > 0;
        return (
          '<div class="ad-media" data-slot="' +
          s.key +
          '"><div class="ad-mediahead"><h3>' +
          esc(s.label) +
          '</h3>' +
          (ok
            ? '<span class="ad-badge ad-badge--ok">Tamam</span>'
            : s.required
              ? '<span class="ad-badge ad-badge--eksik">Eksik</span>'
              : '<span class="ad-badge">İsteğe bağlı</span>') +
          '</div>' +
          (s.hint ? '<p class="ad-soluk ad-kucuk">' + esc(s.hint) + '</p>' : '') +
          '<label class="ad-drop" data-drop="' +
          s.key +
          '"><input type="file" hidden accept="' +
          KABUL[s.kind] +
          '" data-up="' +
          s.key +
          '">' +
          '<span>' +
          (s.kind === 'video' ? 'Video' : 'Fotoğraf') +
          ' seç ya da buraya sürükle</span></label>' +
          '<div class="ad-prog" hidden><i></i></div>' +
          '<div class="ad-thumbs">' +
          files
            .map(function (m) {
              return (
                '<figure class="ad-thumb">' +
                (m.kind === 'video'
                  ? '<video src="' + esc(m.url) + '" preload="metadata" muted playsinline controls></video>'
                  : '<img src="' + esc(m.url) + '" alt="' + esc(s.label) + '" loading="lazy">') +
                '<button type="button" data-mdel="' +
                m.id +
                '" aria-label="Dosyayı sil">Sil</button></figure>'
              );
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('');
  }

  function viewEditor(id) {
    var p = id === 'yeni' ? null : place(id);
    if (id !== 'yeni' && !p) {
      main(head('Mekan bulunamadı') + '<p class="ad-bos"><a class="ad-link" href="#/mekanlar">Listeye dön</a></p>');
      return;
    }
    if (!S.draft || String(S.draftId) !== String(id)) {
      S.draft = makeDraft(p);
      S.draftId = id;
      S.dirty = false;
    }
    var d = S.draft;
    var m = main(
      head(
        p ? esc(p.name) : 'Yeni mekan',
        p
          ? '<span class="ad-mono">' + (p.rank ? p.rank + '. sıra' : 'Taslak') + ' · ' + fmt(p.total) + '</span>'
          : 'Önce adı yazıp kaydet; medya yüklemek için kayıt gerekir.',
        '<a class="ad-btn" href="#/mekanlar">Geri</a>' +
          (p
            ? '<a class="ad-btn" href="#/ziyaret/' +
              p.id +
              '">Ziyaret modu</a>' +
              (p.status === 'yayinda' ? '<a class="ad-btn" href="#/paylas/mekan/' + esc(p.slug) + '">Paylaş</a>' : '')
            : '')
      ) +
        '<form id="edform" class="ad-editor" novalidate>' +
        '<section class="ad-card"><h2>Bilgiler</h2><div class="ad-grid">' +
        field('Mekan adı', 'name', d, 'required') +
        field('Semt', 'semt', d) +
        field('Adres', 'adres', d) +
        field('Instagram', 'instagram', d, 'placeholder="kullaniciadi" autocapitalize="none"') +
        field('Ziyaret tarihi', 'ziyaret_tarihi', d, 'type="date"') +
        field('Etiket', 'etiket', d) +
        field('Google puanı', 'g_rating', d, 'type="number" inputmode="decimal" min="0" max="5" step="0.01"') +
        field('Google yorum sayısı', 'g_reviews', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        '</div><fieldset class="ad-fiyat"><legend>Fiyat yorumları</legend>' +
        field('Memnun', 'f_iyi', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        field('Memnun değil', 'f_kotu', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        '<small>Google yorumlarında fiyattan söz eden kişi sayısı. Bilinmiyorsa ikisi de boş kalsın.</small></fieldset>' +
        '<div class="ad-switches"><label class="ad-switch"><input type="checkbox" data-c="status"' +
        (d.status === 'yayinda' ? ' checked' : '') +
        '><i></i><span data-stlabel>' +
        (d.status === 'yayinda' ? 'Yayında' : 'Taslak') +
        '</span></label>' +
        '<label class="ad-switch"><input type="checkbox" data-c="smash"' +
        (d.smash ? ' checked' : '') +
        '><i></i><span>Smash burger yapıyor</span></label></div></section>' +
        '<section class="ad-card"><h2>Puanlama</h2>' +
        kaynakSec(d) +
        '<h3 class="ad-altbaslik">Senin notun</h3><div class="ad-scorewrap"><div class="ad-notlar">' +
        burgerAlan(d) +
        notRows(d) +
        '</div>' +
        totalBox(d) +
        '</div>' +
        (p ? verenler(p) : '') +
        '<details class="ad-ai"><summary>AI puanı<b data-ai>' +
        fmt(total(d.scores)) +
        '</b></summary><div class="ad-scores">' +
        scoreRows(d) +
        '</div></details></section>' +
        '<section class="ad-card"><h2>Değerlendirme</h2>' +
        area('Bizim yorumumuz', 'notlar', d, 4) +
        '<div class="ad-grid">' +
        area('Artılar', 'artilar', d, 3, 'Maddeleri noktalı virgülle ayır') +
        area('Eksiler', 'eksiler', d, 3, 'Maddeleri noktalı virgülle ayır') +
        '</div></section>' +
        '<section class="ad-card"><div class="ad-cardhead"><h2>Konumlar</h2><button type="button" class="ad-btn ad-btn--kucuk" id="br-add">Konum ekle</button></div><div id="branches">' +
        branchRows(d) +
        '</div></section>' +
        '<section class="ad-card"><h2>Medya</h2>' +
        (p
          ? '<div class="ad-mediagrid" id="media">' + mediaCards(p) + '</div>'
          : '<p class="ad-bos">Medya yüklemek için önce mekanı kaydet.</p>') +
        '</section>' +
        '<div class="ad-savebar cam"><span class="ad-dirty" id="dirty">' +
        (S.dirty ? 'Kaydedilmemiş değişiklik var' : '') +
        '</span>' +
        (p ? '<button type="button" class="ad-btn ad-btn--tehlike" id="btn-del">Sil</button>' : '') +
        '<button type="submit" class="ad-btn ad-btn--ana">Kaydet</button></div></form>'
    );

    function touch() {
      S.dirty = true;
      var e = $('#dirty');
      if (e) e.textContent = 'Kaydedilmemiş değişiklik var';
    }
    $$('[data-f]', m).forEach(function (i) {
      i.addEventListener('input', function () {
        var f = i.getAttribute('data-f');
        d[f] = i.value;
        if (f === 'g_rating' || f === 'g_reviews') d.touched.google = true;
        touch();
      });
    });
    $$('[data-c]', m).forEach(function (i) {
      i.addEventListener('change', function () {
        if (i.getAttribute('data-c') === 'smash') d.smash = i.checked;
        else {
          d.touched.yayin = true;
          d.status = i.checked ? 'yayinda' : 'taslak';
          $('[data-stlabel]', m).textContent = i.checked ? 'Yayında' : 'Taslak';
        }
        touch();
      });
    });
    function puanla() {
      refreshTotals(m, d);
      touch();
    }
    bindScores(m, d, puanla);
    bindNotes(m, d, function () {
      d.touched.yayin = d.touched.not = true;
      puanla();
    });
    $('[data-burger]', m).addEventListener('input', function (e) {
      d.burger = e.target.value;
      d.touched.not = true;
      touch();
    });
    $$('[name=kaynak]', m).forEach(function (r) {
      r.addEventListener('change', function () {
        d.kaynak = r.value;
        d.touched.yayin = true;
        puanla();
      });
    });
    var br = $('#branches');
    br.addEventListener('input', function (e) {
      var i = e.target.getAttribute('data-b');
      if (i == null) return;
      d.branches[i][e.target.getAttribute('data-bf')] = e.target.value;
      d.touched.branches = true;
      touch();
    });
    br.addEventListener('click', function (e) {
      var i = e.target.getAttribute('data-brm');
      if (i == null) return;
      d.branches.splice(Number(i), 1);
      d.touched.branches = true;
      touch();
      br.innerHTML = branchRows(d);
    });
    $('#br-add').addEventListener('click', function () {
      d.branches.push({ name: '', adres: '', maps_url: '' });
      d.touched.branches = true;
      touch();
      br.innerHTML = branchRows(d);
      var ins = $$('[data-bf="name"]', br);
      ins[ins.length - 1].focus();
    });
    $('#edform').addEventListener('submit', function (e) {
      e.preventDefault();
      saveDraft();
    });
    if (p) {
      $('#btn-del').addEventListener('click', function () {
        if (!confirm('"' + p.name + '" ve tüm medyası silinsin mi? Bu geri alınamaz.')) return;
        api('DELETE', '/api/admin/places/' + p.id)
          .then(function () {
            S.dirty = false;
            S.draft = null;
            toast('Mekan silindi.');
            return loadOverview();
          })
          .then(function () {
            location.hash = '#/mekanlar';
          })
          .catch(fail);
      });
      bindMedia(m, p);
    }
  }

  function saveDraft() {
    var d = S.draft;
    if (!d) return Promise.resolve();
    if (!String(d.name).trim()) {
      toast('Mekan adı gerekli.', 'hata');
      var n = $('[data-f="name"]');
      if (n) n.focus();
      return Promise.resolve();
    }
    for (var i = 0; i < d.branches.length; i++) {
      var u = (d.branches[i].maps_url || '').trim();
      if (u && u.indexOf('https://') !== 0) {
        toast('Harita linki https:// ile başlamalı.', 'hata');
        return Promise.resolve();
      }
    }
    if (
      d.touched.yayin &&
      d.status === 'yayinda' &&
      d.kaynak === 'tadim' &&
      ortBos(d) &&
      !confirm(bosUyari(d) + ' Yine de kaydedilsin mi?')
    )
      return Promise.resolve();
    var isNew = !d.id;
    var req = isNew
      ? api('POST', '/api/admin/places', payload(d))
      : api('PUT', '/api/admin/places/' + d.id, payload(d));
    return req
      .then(function (r) {
        S.dirty = false;
        S.draft = null;
        toast(isNew ? 'Mekan eklendi.' : 'Kaydedildi.', 'ok');
        return loadOverview().then(function () {
          var id = r.place && r.place.id ? r.place.id : d.id;
          if (isNew) {
            lastHash = '';
            location.hash = id ? '#/mekan/' + id : '#/mekanlar';
          } else viewEditor(id);
        });
      })
      .catch(fail);
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && $('#edform') && vz.hidden) {
      e.preventDefault();
      saveDraft();
    }
  });

  /* ---------- Paylaş ---------- */
  /* Görseller açık sitedeki veriyle çizilir: alanlar tek tek sayılır, kişilerin notu ve adı buraya girmez */
  var ACIK = [
    'id',
    'slug',
    'name',
    'semt',
    'adres',
    'etiket',
    'artilar',
    'eksiler',
    'notlar',
    'kaynak',
    'smash',
    'fiyat',
    'scores',
    'kat',
    'tattik',
    'total',
    'rank',
    'cover',
    'media',
    'google',
    'instagram',
    'branches',
    'ziyaret_tarihi',
    'updated_at'
  ];
  function acikVeri() {
    var places = S.ov.places
      .filter(function (p) {
        return p.status === 'yayinda';
      })
      .map(function (p) {
        var o = {};
        ACIK.forEach(function (k) {
          if (p[k] !== undefined) o[k] = p[k];
        });
        o.tadim = p.kaynak === 'tadim' && p.ortalama ? p.ortalama : null;
        return o;
      });
    var last =
      places
        .map(function (x) {
          return String(x.updated_at || '').slice(0, 10);
        })
        .sort()
        .pop() || '';
    return {
      site: {
        title: '06urger',
        tagline: S.ov.settings.tagline || '',
        instagram: S.ov.settings.instagram || '',
        logo: S.ov.settings.logo,
        updated_at: last
      },
      stats: Object.assign({ date: last }, S.ov.stats, {
        places: places.length,
        tasted: places.filter(function (x) {
          return x.tadim;
        }).length
      }),
      criteria: S.ov.criteria,
      tadim: S.ov.tadim,
      places: places,
      burgerler: S.ov.burgerler || []
    };
  }
  var studyo = null;
  function studyoKapat() {
    var s = studyo;
    studyo = null;
    if (s && s.destroy)
      try {
        s.destroy();
      } catch (e) {
        console.error(e);
      }
  }
  function viewShare(tur, ne) {
    var m = main(
      head('Paylaş', 'Listeyi, bir mekanı ya da bir hamburgeri istediğin biçimde görsele çevir.') +
        '<div id="studyo"></div>'
    );
    var kutu = $('#studyo', m),
      o = { data: acikVeri(), site: S.site };
    try {
      ne = ne ? decodeURIComponent(ne) : '';
    } catch (e) {
      ne = '';
    }
    if (tur === 'liste' || tur === 'mekan') {
      o.kind = tur;
      if (ne) o[tur === 'liste' ? 'key' : 'slug'] = ne;
    }
    try {
      studyo = window.Studio.mount(kutu, o);
    } catch (e) {
      console.warn(e);
      kutu.innerHTML = '<p class="ad-bos">Paylaşım ekranı yüklenemedi.</p>';
    }
  }

  /* ---------- yükleme ---------- */
  function downscale(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return Promise.resolve(file);
    return new Promise(function (res) {
      var url = URL.createObjectURL(file),
        img = new Image();
      img.onload = function () {
        var long = Math.max(img.naturalWidth, img.naturalHeight);
        if (long <= 2400) {
          URL.revokeObjectURL(url);
          res(file);
          return;
        }
        var k = 2400 / long,
          c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(
          function (b) {
            if (!b) {
              res(file);
              return;
            }
            b.name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            res(b);
          },
          'image/jpeg',
          0.88
        );
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        res(file);
      };
      img.src = url;
    });
  }
  var KABUL = { photo: 'image/jpeg,image/png,image/webp', video: 'video/*' }; // image/* yazılırsa iPhone HEIC gönderir; böyle yazılınca JPEG'e kendisi çevirir
  var MIMES = {
    photo: ['image/jpeg', 'image/png', 'image/webp'],
    video: ['video/mp4', 'video/quicktime', 'video/webm']
  };
  function upload(placeId, s, file, onProgress) {
    var type = file.type;
    if (!type && /\.mov$/i.test(file.name || '')) type = 'video/quicktime';
    if (!type && /\.mp4$/i.test(file.name || '')) type = 'video/mp4';
    if (MIMES[s.kind].indexOf(type) < 0) {
      return Promise.reject(
        new Error(
          s.kind === 'video'
            ? 'Bu alan MP4, MOV ya da WebM video kabul eder.'
            : 'Bu alan JPEG, PNG ya da WebP fotoğraf kabul eder.'
        )
      );
    }
    if (file.size > 600 * 1024 * 1024) return Promise.reject(new Error('Dosya 600 MB sınırını aşıyor.'));
    var yer = '/api/admin/places/' + placeId + '/media/' + encodeURIComponent(s.key);
    return (s.kind === 'photo' ? downscale(file) : Promise.resolve(file)).then(function (body) {
      // Sunucu bir adres verirse dosya doğrudan depoya gider; vermezse sunucunun kendisine yüklenir
      return api('POST', yer + '/adres', { tur: body.type || type, boyut: body.size }).then(function (r) {
        return gonder(body, r);
      });
    });
    function gonder(body, r) {
      var ad = body.name || file.name || 'dosya',
        dis = r.yukle;
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.open('PUT', dis || yer);
        if (!dis) {
          x.withCredentials = true;
          x.setRequestHeader('X-Requested-With', '06urger');
          x.setRequestHeader('X-Filename', encodeURIComponent(ad));
        }
        x.setRequestHeader('Content-Type', body.type || type);
        x.upload.onprogress = function (e) {
          if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
        };
        x.onload = function () {
          var j = {};
          try {
            j = JSON.parse(x.responseText || '{}');
          } catch (e) {
            j = {};
          }
          if (x.status === 401 && !dis) {
            S.user = null;
            renderAuth('login');
            rej(new Error(j.error || 'Oturum kapandı.'));
          } else if (x.status >= 200 && x.status < 300) res(j);
          else rej(new Error((!dis && j.error) || 'Yükleme başarısız (' + x.status + ')'));
        };
        x.onerror = function () {
          rej(new Error('Bağlantı koptu, yükleme tamamlanamadı.'));
        };
        x.send(body);
      }).then(function (j) {
        return dis ? api('POST', yer + '/tamam', { yol: r.yol, ad: ad }) : j;
      });
    }
  }
  function bindMedia(root, p) {
    function go(key, file, card) {
      if (!file) return;
      var bar = $('.ad-prog', card),
        fill = $('i', bar);
      bar.hidden = false;
      fill.style.width = '2%';
      upload(p.id, slot(key), file, function (f) {
        fill.style.width = Math.round(f * 100) + '%';
      })
        .then(function () {
          toast('Yüklendi: ' + slot(key).label, 'ok');
          return loadOverview();
        })
        .then(function () {
          var np = place(p.id);
          if (np && $('#media')) {
            $('#media').innerHTML = mediaCards(np);
            bindMedia(root, np);
          }
        })
        .catch(function (e) {
          bar.hidden = true;
          fail(e);
        });
    }
    $$('[data-up]', root).forEach(function (i) {
      i.addEventListener('change', function () {
        go(i.getAttribute('data-up'), i.files[0], i.closest('.ad-media'));
        i.value = '';
      });
    });
    $$('[data-drop]', root).forEach(function (z) {
      ['dragenter', 'dragover'].forEach(function (ev) {
        z.addEventListener(ev, function (e) {
          e.preventDefault();
          z.classList.add('is-over');
        });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        z.addEventListener(ev, function (e) {
          e.preventDefault();
          z.classList.remove('is-over');
        });
      });
      z.addEventListener('drop', function (e) {
        go(z.getAttribute('data-drop'), e.dataTransfer.files[0], z.closest('.ad-media'));
      });
    });
    $$('[data-mdel]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Bu dosya silinsin mi?')) return;
        api('DELETE', '/api/admin/media/' + b.getAttribute('data-mdel'))
          .then(loadOverview)
          .then(function () {
            var np = place(p.id);
            if (np && $('#media')) {
              $('#media').innerHTML = mediaCards(np);
              bindMedia(root, np);
            }
            toast('Dosya silindi.');
          })
          .catch(fail);
      });
    });
  }

  /* ---------- Çekim listesi ---------- */
  function shotGroups() {
    var f = S.slotFilter;
    return S.ov.places
      .map(function (p) {
        return {
          p: p,
          miss: missing(p).filter(function (k) {
            return f === 'hepsi' || k === f;
          })
        };
      })
      .filter(function (g) {
        return g.miss.length;
      });
  }
  function viewShots() {
    var req = S.ov.slots.filter(function (s) {
      return s.required;
    });
    var groups = shotGroups();
    var count = groups.reduce(function (n, g) {
      return n + g.miss.length;
    }, 0);
    main(
      head(
        'Çekim listesi',
        count + ' eksik zorunlu dosya, ' + groups.length + ' mekan',
        '<button class="ad-btn ad-btn--ana" type="button" id="copy">Listeyi kopyala</button>'
      ) +
        '<div class="ad-tools"><div class="ad-seg ad-seg--kaydir" role="group" aria-label="İçerik türü">' +
        [{ key: 'hepsi', label: 'Hepsi' }]
          .concat(req)
          .map(function (s) {
            return (
              '<button type="button" data-sf="' +
              s.key +
              '" class="' +
              (S.slotFilter === s.key ? 'is-on' : '') +
              '">' +
              esc(s.label) +
              '</button>'
            );
          })
          .join('') +
        '</div></div>' +
        (groups.length
          ? '<div class="ad-shots">' +
            groups
              .map(function (g) {
                return (
                  '<article class="ad-card ad-shot"><div class="ad-cardhead"><div class="ad-shotname"><span class="ad-rank">' +
                  (g.p.rank || '') +
                  '</span><a class="ad-rowname" href="#/mekan/' +
                  g.p.id +
                  '">' +
                  esc(g.p.name) +
                  '</a></div>' +
                  '<a class="ad-btn ad-btn--kucuk ad-btn--ana" href="#/ziyaret/' +
                  g.p.id +
                  '">Çek</a></div>' +
                  g.miss
                    .map(function (k) {
                      var s = slot(k);
                      return (
                        '<details class="ad-tipbox"><summary><span class="ad-kind">' +
                        (s.kind === 'video' ? 'Video' : 'Foto') +
                        '</span>' +
                        esc(s.label) +
                        '</summary>' +
                        (s.hint ? '<p class="ad-soluk ad-kucuk">' + esc(s.hint) + '</p>' : '') +
                        ((s.tips || []).length
                          ? '<ul>' +
                            s.tips
                              .map(function (t) {
                                return '<li>' + esc(t) + '</li>';
                              })
                              .join('') +
                            '</ul>'
                          : '') +
                        '</details>'
                      );
                    })
                    .join('') +
                  '</article>'
                );
              })
              .join('') +
            '</div>'
          : '<p class="ad-bos">Eksik zorunlu içerik yok.</p>')
    );
    var sg = $('.ad-seg--kaydir'),
      sb = sg.querySelector('.is-on');
    function sk() {
      sg.classList.toggle('sol', sg.scrollLeft > 8);
      sg.classList.toggle('sag', sg.scrollWidth - sg.clientWidth - sg.scrollLeft > 8);
    } // sığmayan süzgeçlerin devamı kenarda erir
    if (sb) sg.scrollLeft = sb.offsetLeft - (sg.clientWidth - sb.offsetWidth) / 2;
    sk();
    sg.addEventListener('scroll', sk, { passive: true });
    $$('[data-sf]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.slotFilter = b.getAttribute('data-sf');
        viewShots();
      });
    });
    $('#copy').addEventListener('click', function () {
      var txt =
        '06urger çekim listesi\n\n' +
        shotGroups()
          .map(function (g) {
            return (
              (g.p.rank ? g.p.rank + '. ' : '') +
              g.p.name +
              '\n' +
              g.miss
                .map(function (k) {
                  return '  - ' + slot(k).label;
                })
                .join('\n')
            );
          })
          .join('\n\n');
      copyText(txt).then(
        function () {
          toast('Liste panoya kopyalandı.', 'ok');
        },
        function () {
          toast('Kopyalanamadı.', 'hata');
        }
      );
    });
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var a = document.createElement('textarea');
      a.value = t;
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.appendChild(a);
      a.select();
      try {
        document.execCommand('copy') ? res() : rej();
      } catch (e) {
        rej(e);
      }
      a.remove();
    });
  }

  /* ---------- Ayarlar ---------- */
  function viewSettings() {
    var st = S.ov.settings;
    var m = main(
      head('Ayarlar', 'Oturum: ' + esc(adim())) +
        '<form class="ad-card ad-form" id="f-set"><h2>Site</h2><label class="ad-field"><span>Instagram kullanıcı adı</span><input name="instagram" value="' +
        esc(st.instagram) +
        '" placeholder="06urger" autocapitalize="none"><small>Başında @ olmadan yaz. Paylaşım kartlarında görünür.</small></label>' +
        '<button class="ad-btn ad-btn--ana" type="submit">Kaydet</button></form>' +
        '<div class="ad-card ad-form"><h2 id="logo-ad">Logo</h2><div class="ad-logolar" id="logolar" role="group" aria-labelledby="logo-ad">' +
        [
          ['cizim', 'Çizim'],
          ['gercek', 'Gerçek görüntülü']
        ]
          .map(function (x) {
            return (
              '<button type="button" data-hal="' +
              x[0] +
              '" aria-pressed="' +
              (st.logo === x[0]) +
              '">' +
              Brand.logo({ koyu: true, hal: x[0] }) +
              '<span>' +
              x[1] +
              '</span></button>'
            );
          })
          .join('') +
        '</div><small>Sitede, panelde ve misafir sayfasında görünür. Paylaşım görselinde ayrıca seçebilirsin.</small></div>' +
        '<form class="ad-card ad-form" id="f-pass"><h2>Şifre değiştir</h2><input type="text" name="username" value="' +
        esc(S.user.username || '') +
        '" autocomplete="username" hidden><label class="ad-field"><span>Mevcut şifre</span><input name="current" type="password" required autocomplete="current-password"></label>' +
        '<label class="ad-field"><span>Yeni şifre</span><input name="new" type="password" required minlength="8" autocomplete="new-password"><small>En az 8 karakter.</small></label>' +
        '<button class="ad-btn" type="submit">Şifreyi değiştir</button></form>' +
        (sahip()
          ? '<form class="ad-card ad-form" id="f-user"><h2>Ekip üyesi ekle</h2><ul class="ad-users" id="users"></ul><label class="ad-field"><span>Adı</span><input name="ad" required maxlength="40" autocomplete="off"></label><label class="ad-field"><span>Kullanıcı adı</span><input name="username" required autocapitalize="none" autocomplete="off"></label>' +
            '<label class="ad-field"><span>İlk şifre</span><input name="password" type="text" required minlength="8" autocapitalize="none" autocomplete="off"><small>En az 8 karakter. İlk girişte şifresini kendisi değiştirir.</small></label>' +
            '<button class="ad-btn" type="submit">Üye ekle</button></form>'
          : '') +
        '<div class="ad-card ad-form"><h2>Oturum</h2><button class="ad-btn ad-btn--tehlike" type="button" id="logout">Çıkış yap</button></div>'
    );
    function users() {
      api('GET', '/api/admin/users')
        .then(function (r) {
          var u = $('#users');
          if (!u) return;
          u.innerHTML = (r.users || [])
            .map(function (x) {
              return '<li>' + esc(x.ad || x.username) + '</li>';
            })
            .join('');
        })
        .catch(function () {});
    }
    if (sahip()) users();
    $('#f-set', m).addEventListener('submit', function (e) {
      e.preventDefault();
      api('PUT', '/api/admin/settings', { instagram: e.target.instagram.value.trim().replace(/^@/, '') })
        .then(function (r) {
          if (r.settings) S.ov.settings = r.settings;
          toast('Ayarlar kaydedildi.', 'ok');
        })
        .catch(fail);
    });
    $('#logolar', m).addEventListener('click', function (e) {
      // basınca kaydeder
      var b = e.target.closest('button'),
        hal = b && b.getAttribute('data-hal');
      if (!hal || hal === S.ov.settings.logo) return;
      api('PUT', '/api/admin/settings', { logo: hal })
        .then(function (r) {
          S.ov.settings = r.settings;
          Brand.hal(hal);
          $('.ad-side .am-ic').src = '/assets/logo/06-' + hal + '.webp';
          $$('#logolar button').forEach(function (x) {
            x.setAttribute('aria-pressed', String(x.getAttribute('data-hal') === hal));
          });
          toast('Logo değişti.', 'ok');
        })
        .catch(fail);
    });
    $('#f-pass', m).addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.new.value.length < 8) {
        toast('Yeni şifre en az 8 karakter olmalı.', 'hata');
        return;
      }
      api('POST', '/api/admin/password', { current: f.current.value, new: f.new.value })
        .then(function () {
          f.reset();
          toast('Şifre değişti.', 'ok');
        })
        .catch(fail);
    });
    if (sahip())
      $('#f-user', m).addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        api('POST', '/api/admin/users', {
          username: f.username.value.trim(),
          password: f.password.value,
          ad: f.ad.value.trim()
        })
          .then(function () {
            f.reset();
            toast('Ekip üyesi eklendi.', 'ok');
            users();
          })
          .catch(fail);
      });
    $('#logout', m).addEventListener('click', cikis);
  }

  /* ---------- Misafirler (yalnızca sahip) ---------- */
  function viewGuests() {
    var m = main(
      head('Misafirler', 'Misafirlerin adını yalnızca sen görürsün. Ekipte de sitede de görünmez.') +
        '<div id="misafir"><p class="ad-bos">Yükleniyor…</p></div>'
    );
    var D = null,
      duzen = null; // duzen: düzenlenen kodun numarası, yeni kod eklenirken 0
    function yukle() {
      return api('GET', '/api/admin/misafir').then(function (r) {
        D = r;
        ciz();
      });
    }
    function kodFormu(k) {
      return (
        '<li><form class="ad-kodform" id="kodform"><label class="ad-field"><span>' +
        (k ? 'Kod' : 'Yeni kod') +
        '</span><input class="ad-kod" name="kod" value="' +
        esc(k ? k.kod : '') +
        '" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false"' +
        (k ? ' required' : '') +
        '>' +
        '<small>' +
        (k ? 'Kaydedince eski kod çalışmaz, verilen notlar durur.' : 'Boş bırakırsan rastgele bir kod üretilir.') +
        '</small></label><div class="ad-kodis">' +
        '<button type="submit" class="ad-btn ad-btn--kucuk ad-btn--ana">' +
        (k ? 'Kaydet' : 'Ekle') +
        '</button>' +
        (k
          ? '<button type="button" class="ad-btn ad-btn--kucuk" data-yenile="' + k.id + '">Rastgele üret</button>'
          : '') +
        '<button type="button" class="ad-btn ad-btn--kucuk" data-vazgec>Vazgeç</button>' +
        (k
          ? '<button type="button" class="ad-btn ad-btn--kucuk ad-btn--tehlike" data-kodsil="' +
            k.id +
            '">Kodu sil</button>'
          : '') +
        '</div></form></li>'
      );
    }
    function duzenle(id) {
      duzen = id;
      ciz();
      var i = $('#kodform input', m);
      if (i) {
        i.focus();
        i.select();
      }
    }
    function ciz() {
      var el = $('#misafir', m);
      if (!el) return;
      var acik = $$('details[open]', el).map(function (x) {
        return x.getAttribute('data-id');
      });
      el.innerHTML =
        '<section class="ad-card"><div class="ad-cardhead"><h2>Kodlar</h2><button type="button" class="ad-btn ad-btn--kucuk" data-ekle>Kod ekle</button></div><p class="ad-kodnot">Misafir <b>' +
        esc(misafirAdres()) +
        '</b> adresinde kodu ve adını yazıp girer.</p><ul class="ad-kodlar">' +
        (duzen === 0 ? kodFormu(null) : '') +
        (D.kodlar || [])
          .map(function (k) {
            if (duzen === k.id) return kodFormu(k);
            return (
              '<li class="' +
              (k.aktif ? '' : 'is-kapali') +
              '"><div class="ad-rowmain"><b class="ad-kod">' +
              esc(k.kod) +
              '</b><span class="ad-soluk">' +
              (k.aktif ? '' : 'Kapalı · ') +
              (k.son_kullanim ? 'Son giriş ' + fmtDate(k.son_kullanim) : 'Henüz kullanılmadı') +
              (k.puan_sayisi ? ' · ' + k.puan_sayisi + ' not' : '') +
              '</span>' +
              ((k.kullananlar || []).length ? '<span>' + k.kullananlar.map(esc).join(', ') + '</span>' : '') +
              '</div><div class="ad-kodis">' +
              (k.aktif
                ? '<button type="button" class="ad-btn ad-btn--kucuk ad-btn--ana" data-kopya="' +
                  esc(k.kod) +
                  '">Kopyala</button>'
                : '') +
              '<button type="button" class="ad-btn ad-btn--kucuk" data-duzen="' +
              k.id +
              '">Düzenle</button>' +
              '<button type="button" class="ad-btn ad-btn--kucuk" data-aktif="' +
              k.id +
              '" data-v="' +
              (k.aktif ? 0 : 1) +
              '">' +
              (k.aktif ? 'Kapat' : 'Aç') +
              '</button></div></li>'
            );
          })
          .join('') +
        '</ul></section>' +
        '<section class="ad-card"><h2>Misafir notları</h2><p class="ad-kodnot">Bir not, sen katana kadar ortalamaya girmez. Misafir notunu değiştirirse yeniden katman gerekir.</p>' +
        ((D.puanlar || []).length
          ? '<ul class="ad-mnotlar">' +
            D.puanlar
              .map(function (x) {
                return (
                  '<li><div class="ad-mnotust"><div class="ad-rowmain"><a class="ad-rowname" href="#/mekan/' +
                  x.place_id +
                  '">' +
                  esc(x.mekan) +
                  '</a><span><b>' +
                  esc(x.ad) +
                  '</b> · ' +
                  fmtDate(x.tarih) +
                  '</span>' +
                  (x.burger ? '<span class="ad-soluk">' + esc(x.burger) + '</span>' : '') +
                  '</div><span class="ad-total">' +
                  fmt(x.puan) +
                  '</span></div>' +
                  (x.yorum ? '<p class="ad-myorum">' + esc(x.yorum) + '</p>' : '') +
                  '<details class="ad-mdetay" data-id="' +
                  x.id +
                  '"' +
                  (acik.indexOf(String(x.id)) >= 0 ? ' open' : '') +
                  '><summary>Notları gör</summary><dl>' +
                  S.ov.tadim
                    .map(function (c) {
                      var n = (x.notlar || {})[c.key];
                      return '<div><dt>' + esc(c.label) + '</dt><dd>' + (n == null ? 'boş' : kisa(n)) + '</dd></div>';
                    })
                    .join('') +
                  '</dl></details>' +
                  '<div class="ad-mis"><label class="ad-switch"><input type="checkbox" data-kat="' +
                  x.id +
                  '"' +
                  (x.dahil ? ' checked' : '') +
                  '><i></i><span>Ortalamaya kat</span></label><button type="button" class="ad-btn ad-btn--kucuk ad-btn--tehlike" data-msil="' +
                  x.id +
                  '">Sil</button></div></li>'
                );
              })
              .join('') +
            '</ul>'
          : '<p class="ad-bos">Henüz misafir notu yok.</p>') +
        '</section>';
    }
    function yenile(mesaj) {
      return loadOverview()
        .then(yukle)
        .then(function () {
          toast(mesaj, 'ok');
        });
    }
    function puan(id) {
      return D.puanlar.filter(function (x) {
        return String(x.id) === String(id);
      })[0];
    }
    $('#misafir', m).addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-kopya')) {
        copyText(b.getAttribute('data-kopya')).then(
          function () {
            toast('Kod kopyalandı.', 'ok');
          },
          function () {
            toast('Kopyalanamadı.', 'hata');
          }
        );
        return;
      }
      if (b.hasAttribute('data-aktif')) {
        var ac = b.getAttribute('data-v') === '1';
        api('PUT', '/api/admin/misafir/kod/' + b.getAttribute('data-aktif'), { aktif: ac })
          .then(yukle)
          .then(function () {
            toast(ac ? 'Kod açıldı.' : 'Kod kapatıldı.', 'ok');
          })
          .catch(fail);
        return;
      }
      if (b.hasAttribute('data-ekle')) {
        duzenle(0);
        return;
      }
      if (b.hasAttribute('data-duzen')) {
        duzenle(+b.getAttribute('data-duzen'));
        return;
      }
      if (b.hasAttribute('data-vazgec')) {
        duzen = null;
        ciz();
        return;
      }
      if (b.hasAttribute('data-yenile')) {
        kodIsi('PUT', '/' + b.getAttribute('data-yenile'), { yenile: true }, 'Yeni kod hazır.');
        return;
      }
      if (b.hasAttribute('data-kodsil')) {
        if (confirm('Kod silinsin mi? Bu geri alınamaz.'))
          kodIsi('DELETE', '/' + b.getAttribute('data-kodsil'), {}, 'Kod silindi.');
        return;
      }
      if (b.hasAttribute('data-msil')) {
        var x = puan(b.getAttribute('data-msil'));
        if (!x || !confirm(x.ad + ' adlı misafirin ' + x.mekan + ' notu silinsin mi? Bu geri alınamaz.')) return;
        api('DELETE', '/api/admin/puan/' + x.id)
          .then(function () {
            return yenile('Not silindi.');
          })
          .catch(fail);
      }
    });
    function kodIsi(is, yol, govde, mesaj) {
      return api(is, '/api/admin/misafir/kod' + yol, govde)
        .then(function () {
          duzen = null;
          return yukle();
        })
        .then(function () {
          toast(mesaj, 'ok');
        })
        .catch(fail);
    }
    $('#misafir', m).addEventListener('submit', function (e) {
      e.preventDefault();
      var kod = e.target.kod.value.trim();
      if (duzen) kodIsi('PUT', '/' + duzen, { kod: kod }, 'Kod değişti.');
      else kodIsi('POST', '', { kod: kod }, 'Kod eklendi.');
    });
    $('#misafir', m).addEventListener('change', function (e) {
      var i = e.target,
        id = i.getAttribute('data-kat');
      if (id == null) return;
      var kat = i.checked;
      api('PUT', '/api/admin/puan/' + id, { dahil: kat })
        .then(function (r) {
          var ai = kat && r.place && r.place.kaynak !== 'tadim';
          return yenile(
            kat
              ? 'Ortalamaya katıldı.' + (ai ? ' Bu mekanda listede şimdilik AI puanı geçerli.' : '')
              : 'Ortalamadan çıkarıldı.'
          );
        })
        .catch(function (er) {
          i.checked = !kat;
          fail(er);
        });
    });
    yukle().catch(function (e) {
      var el = $('#misafir', m);
      if (el) el.innerHTML = '<p class="ad-bos">Misafirler yüklenemedi.</p>';
      fail(e);
    });
  }
  function misafirAdres() {
    return (S.site ? S.site.replace(/^https?:\/\//, '') : location.host) + '/misafir';
  }

  /* ---------- Ziyaret modu ---------- */
  function closeVisit(silent) {
    if (vz.hidden) return;
    vz.hidden = true;
    vz.innerHTML = '';
    document.body.classList.remove('vz-open');
    S.visit = null;
    if (!silent) location.hash = '#/pano';
  }
  function viewVisit(id, step) {
    if (!$('#main').innerHTML) viewPano();
    document.body.classList.add('vz-open');
    vz.hidden = false;
    var p = id ? place(id) : null;
    if (!p) {
      visitPicker();
      return;
    }
    if (!S.visit || S.visit.id !== p.id) {
      S.visit = { id: p.id, d: makeDraft(p), skipped: {}, saved: { puan: false, yorum: false } };
    }
    var steps = slotsOrdered()
      .map(function (s) {
        return { t: 'slot', s: s };
      })
      .concat([{ t: 'puan' }, { t: 'yorum' }]);
    var n = parseInt(step, 10);
    if (!(n >= 1)) {
      n = 1;
      for (var i = 0; i < steps.length; i++) {
        if (steps[i].t !== 'slot' || !placeMedia(p, steps[i].s.key).length) {
          n = i + 1;
          break;
        }
      }
    }
    if (n > steps.length) visitSummary(p, steps);
    else visitStep(p, steps, n);
  }
  function vzFrame(p, steps, n, body, foot) {
    var done = n > steps.length;
    vz.innerHTML =
      '<div class="vz-top"><button type="button" class="vz-x" data-vx aria-label="Ziyaret modunu kapat">✕</button>' +
      '<div class="vz-title"><span>Ziyaret</span><b>' +
      esc(p.name) +
      '</b></div>' +
      '<span class="vz-count ad-mono">' +
      (done ? 'Özet' : n + ' / ' + steps.length) +
      '</span></div>' +
      '<div class="vz-bar"><i style="width:' +
      (Math.min(n, steps.length) / steps.length) * 100 +
      '%"></i></div>' +
      '<ol class="vz-dots">' +
      steps
        .map(function (st, i) {
          var ok = st.t === 'slot' ? placeMedia(p, st.s.key).length > 0 : S.visit.saved[st.t];
          var lab = st.t === 'slot' ? st.s.label : st.t === 'puan' ? 'Puanla' : 'Yorumunu yaz';
          return (
            '<li><a href="#/ziyaret/' +
            p.id +
            '/' +
            (i + 1) +
            '" class="' +
            (i + 1 === n ? 'is-on ' : '') +
            (ok ? 'is-ok' : '') +
            '" title="' +
            esc(lab) +
            '" aria-label="' +
            (i + 1) +
            '. adım: ' +
            esc(lab) +
            (ok ? ' (tamam)' : '') +
            '">' +
            (ok ? '✓' : i + 1) +
            '</a></li>'
          );
        })
        .join('') +
      '</ol>' +
      '<div class="vz-body">' +
      body +
      '</div><div class="vz-foot cam">' +
      foot +
      '</div>';
    $('[data-vx]', vz).addEventListener('click', function () {
      location.hash = '#/mekan/' + p.id;
    });
    vz.scrollTop = 0;
  }
  /* Düzenleme ekranında açık kalan taslak, ziyarette kaydedileni eski değerle ezmesin */
  function syncDraft(id, f) {
    if (S.draft && String(S.draft.id) === String(id)) Object.assign(S.draft, f);
  }
  function goStep(p, n) {
    location.hash = '#/ziyaret/' + p.id + '/' + n;
  }

  function visitPicker() {
    vz.innerHTML =
      '<div class="vz-top"><button type="button" class="vz-x" data-vx aria-label="Kapat">✕</button><div class="vz-title"><span>Ziyaret</span><b>Mekanı seç</b></div><span></span></div>' +
      '<div class="vz-body"><h1 class="vz-h">Nereye gidiyoruz?</h1>' +
      '<input class="ad-search" id="vq" type="search" placeholder="Mekan ara" aria-label="Mekan ara">' +
      '<ul class="vz-pick" id="vlist"></ul>' +
      '<form class="vz-new" id="vnew"><label class="ad-field"><span>Listede yok mu? Yeni mekan oluştur</span><input name="name" placeholder="Mekan adı" required></label><button class="ad-btn ad-btn--ana" type="submit">Oluştur ve başla</button></form></div>';
    function draw() {
      var q = norm($('#vq').value);
      var ps = S.ov.places.filter(function (p) {
        return !q || norm(p.name).indexOf(q) >= 0;
      });
      ps = ps
        .filter(function (p) {
          return missing(p).length;
        })
        .concat(
          ps.filter(function (p) {
            return !missing(p).length;
          })
        )
        .slice(0, 40);
      $('#vlist').innerHTML =
        ps
          .map(function (p) {
            var m = missing(p).length;
            return (
              '<li><a href="#/ziyaret/' +
              p.id +
              '"><span class="ad-rank">' +
              (p.rank || '') +
              '</span><b>' +
              esc(p.name) +
              '</b>' +
              (m
                ? '<span class="ad-chip ad-chip--eksik">' + m + ' eksik</span>'
                : '<span class="ad-chip ad-chip--ok">Tamam</span>') +
              '</a></li>'
            );
          })
          .join('') || '<li class="ad-bos">Bulunamadı.</li>';
    }
    draw();
    $('#vq').addEventListener('input', draw);
    $('[data-vx]', vz).addEventListener('click', function () {
      closeVisit();
    });
    $('#vnew').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = e.target.name.value.trim();
      if (!name) return;
      api('POST', '/api/admin/places', { name: name, ziyaret_tarihi: bugun() })
        .then(function (r) {
          return loadOverview().then(function () {
            if (r.place && r.place.id) location.hash = '#/ziyaret/' + r.place.id;
            else (toast('Mekan oluşturuldu; listeden seç.', 'ok'), draw());
          });
        })
        .catch(fail);
    });
  }

  function bugun() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  } // buradaki gün: gece yarısından sonra bir önceki güne kaymaz

  function visitStep(p, steps, n) {
    var st = steps[n - 1],
      v = S.visit;
    var back = n > 1 ? '<button type="button" class="ad-btn" data-vb>Geri</button>' : '<span></span>';
    if (st.t === 'slot') {
      var s = st.s,
        files = placeMedia(p, s.key),
        video = s.kind === 'video';
      vzFrame(
        p,
        steps,
        n,
        '<div class="vz-kicker"><span class="ad-kind">' +
          (video ? 'Video' : 'Fotoğraf') +
          '</span>' +
          (s.required
            ? '<span class="ad-badge ad-badge--eksik">Zorunlu</span>'
            : '<span class="ad-badge">İsteğe bağlı</span>') +
          (files.length ? '<span class="ad-badge ad-badge--ok">✓ ' + files.length + ' dosya yüklü</span>' : '') +
          '</div>' +
          '<h1 class="vz-h">' +
          esc(s.label) +
          '</h1>' +
          (s.hint ? '<p class="vz-hint">' + esc(s.hint) + '</p>' : '') +
          '<div class="vz-guide"><div class="vz-phone' +
          (video ? ' is-video' : '') +
          '" aria-hidden="true"><i class="vz-rec"></i><svg viewBox="0 0 64 48" width="56"><path d="M8 22c0-10 11-16 24-16s24 6 24 16z" fill="var(--kehribar)"/><rect x="6" y="24" width="52" height="8" rx="4" fill="var(--murekkep)"/><path d="M8 35h48c0 5-4 8-8 8H16c-4 0-8-3-8-8z" fill="var(--kehribar)"/></svg><em>' +
          (video ? '9:16 dikey' : '4:5 dikey') +
          '</em></div>' +
          '<ul class="vz-tips">' +
          (s.tips || [])
            .map(function (t, i) {
              return (
                '<li><label><input type="checkbox" id="tip' + i + '"><i></i><span>' + esc(t) + '</span></label></li>'
              );
            })
            .join('') +
          '</ul></div>' +
          '<div class="vz-preview" id="vprev" hidden></div>' +
          '<div class="vz-actions" id="vact">' +
          '<label class="ad-btn ad-btn--ana ad-btn--dev"><input type="file" hidden id="vcam" accept="' +
          KABUL[s.kind] +
          '" capture="environment">Şimdi çek</label>' +
          '<label class="ad-btn ad-btn--dev"><input type="file" hidden id="vgal" accept="' +
          KABUL[s.kind] +
          '">Galeriden seç</label></div>' +
          (files.length
            ? '<div class="ad-thumbs vz-thumbs">' +
              files
                .map(function (m) {
                  return (
                    '<figure class="ad-thumb">' +
                    (m.kind === 'video'
                      ? '<video src="' + esc(m.url) + '" preload="metadata" muted playsinline></video>'
                      : '<img src="' + esc(m.url) + '" alt="">') +
                    '</figure>'
                  );
                })
                .join('') +
              '</div>'
            : ''),
        back +
          '<button type="button" class="ad-btn' +
          (files.length ? ' ad-btn--ana' : '') +
          '" data-vn>' +
          (files.length ? 'Tamam, sıradaki' : 'Sonra yüklerim') +
          '</button>'
      );
      var pick = function (inp) {
        var f = inp.files[0];
        inp.value = '';
        if (!f) return;
        var prev = $('#vprev'),
          url = URL.createObjectURL(f);
        prev.hidden = false;
        prev.innerHTML =
          (video
            ? '<video src="' + url + '" controls muted playsinline></video>'
            : '<img src="' + url + '" alt="Seçilen dosya">') +
          '<div class="ad-prog"><i style="width:2%"></i></div><p class="vz-upmsg" id="vmsg">Yükleniyor… %0</p>';
        $('#vact').hidden = true;
        upload(p.id, s, f, function (fr) {
          var pc = Math.round(fr * 100);
          $('.ad-prog i', prev).style.width = pc + '%';
          var m = $('#vmsg');
          if (m) m.textContent = 'Yükleniyor… %' + pc;
        })
          .then(function () {
            return loadOverview();
          })
          .then(function () {
            if (!S.visit) return;
            var m = $('#vmsg');
            if (m) {
              m.textContent = '✓ Yüklendi';
              m.classList.add('is-ok');
            }
            $('.ad-prog i', prev).style.width = '100%';
            $('#vact').hidden = false;
            var nb = $('[data-vn]', vz);
            nb.textContent = 'Tamam, sıradaki';
            nb.classList.add('ad-btn--ana');
            toast('Yüklendi: ' + s.label, 'ok');
          })
          .catch(function (e) {
            var m = $('#vmsg');
            if (m) {
              m.textContent = 'Yüklenemedi. Tekrar dene ya da sonra yükle.';
              m.classList.add('is-hata');
            }
            var a = $('#vact');
            if (a) a.hidden = false;
            fail(e);
          });
      };
      $('#vcam').addEventListener('change', function () {
        pick(this);
      });
      $('#vgal').addEventListener('change', function () {
        pick(this);
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        if (!placeMedia(place(p.id), s.key).length) v.skipped[s.key] = true;
        goStep(p, n + 1);
      });
    } else if (st.t === 'puan') {
      vzFrame(
        p,
        steps,
        n,
        '<h1 class="vz-h">Puanla</h1><p class="vz-hint">Her kritere 10 üzerinden not ver. Oranlar farklı, toplam kendiliğinden hesaplanır.</p>' +
          '<div class="ad-notlar">' +
          burgerAlan(v.d) +
          notRows(v.d, 'vz') +
          '</div>',
        '<div class="vz-canli"><div><small>Bizim puanımız</small><b data-total>' +
          toplamYazi(v.d) +
          '</b></div><p><span data-rank>' +
          siraYazi(v.d) +
          '</span><span class="ad-ben" data-ben>' +
          benYazi(v.d) +
          '</span></p></div>' +
          back +
          '<button type="button" class="ad-btn ad-btn--ana" data-vn>Kaydet, sıradaki</button>'
      );
      bindNotes(vz, v.d, function () {
        refreshTotals(vz, v.d);
      });
      $('[data-burger]', vz).addEventListener('input', function (e) {
        v.d.burger = e.target.value;
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        if (!notVar(v.d) && !p.tadim) {
          toast('Not vermedin, puan değişmedi.');
          goStep(p, n + 1);
          return;
        }
        if (
          p.status === 'yayinda' &&
          ortBos(v.d) &&
          !confirm(bosUyari(v.d) + ' Mekan yayında, puan hemen listeye geçer. Yine de kaydedilsin mi?')
        )
          return;
        var body = { tadim: notVar(v.d) ? v.d.tadim : null, burger: v.d.burger.trim(), kaynak: 'tadim' };
        if (!v.d.ziyaret_tarihi) body.ziyaret_tarihi = bugun();
        api('PUT', '/api/admin/places/' + p.id, body)
          .then(function () {
            v.saved.puan = true;
            syncDraft(p.id, { tadim: Object.assign({}, v.d.tadim), burger: v.d.burger, kaynak: 'tadim' });
            return loadOverview();
          })
          .then(function () {
            toast('Puan kaydedildi.', 'ok');
            goStep(p, n + 1);
          })
          .catch(fail);
      });
    } else {
      vzFrame(
        p,
        steps,
        n,
        '<h1 class="vz-h">Yorumunu yaz</h1><p class="vz-hint">Sıcağı sıcağına yaz; sonra editörden düzeltebilirsin.</p>' +
          area('Bizim yorumumuz', 'notlar', v.d, 6) +
          area('Artılar', 'artilar', v.d, 3, 'Maddeleri noktalı virgülle ayır') +
          area('Eksiler', 'eksiler', v.d, 3, 'Maddeleri noktalı virgülle ayır'),
        back + '<button type="button" class="ad-btn ad-btn--ana" data-vn>Kaydet, özete geç</button>'
      );
      $$('[data-f]', vz).forEach(function (i) {
        i.addEventListener('input', function () {
          v.d[i.getAttribute('data-f')] = i.value;
        });
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        api('PUT', '/api/admin/places/' + p.id, {
          notlar: v.d.notlar.trim(),
          artilar: v.d.artilar.trim(),
          eksiler: v.d.eksiler.trim()
        })
          .then(function () {
            v.saved.yorum = true;
            syncDraft(p.id, { notlar: v.d.notlar, artilar: v.d.artilar, eksiler: v.d.eksiler });
            return loadOverview();
          })
          .then(function () {
            toast('Yorum kaydedildi.', 'ok');
            goStep(p, n + 1);
          })
          .catch(fail);
      });
    }
    var bb = $('[data-vb]', vz);
    if (bb)
      bb.addEventListener('click', function () {
        goStep(p, n - 1);
      });
  }

  function visitSummary(p, steps) {
    var v = S.visit,
      miss = missing(p);
    var opt = S.ov.slots.filter(function (s) {
      return !s.required && !placeMedia(p, s.key).length;
    });
    var kayit = makeDraft(p); // yayına giden, kaydedilmiş notlardır
    vzFrame(
      p,
      steps,
      steps.length + 1,
      '<h1 class="vz-h">Ziyaret özeti</h1>' +
        totalBox(kayit) +
        (miss.length
          ? '<div class="vz-miss"><h2>Eksik kalan zorunlu içerik</h2><ul>' +
            miss
              .map(function (k) {
                var i = steps
                  .map(function (x) {
                    return x.t === 'slot' ? x.s.key : '';
                  })
                  .indexOf(k);
                return (
                  '<li><a href="#/ziyaret/' +
                  p.id +
                  '/' +
                  (i + 1) +
                  '">' +
                  esc(slot(k).label) +
                  '<span>Şimdi yükle</span></a></li>'
                );
              })
              .join('') +
            '</ul></div>'
          : '<p class="vz-allok">✓ Zorunlu içeriklerin hepsi yüklü.</p>') +
        (opt.length
          ? '<p class="ad-soluk ad-kucuk">İsteğe bağlı, yüklenmemiş: ' +
            opt
              .map(function (s) {
                return esc(s.label);
              })
              .join(', ') +
            '</p>'
          : '') +
        (!String(v.d.notlar || '').trim() ? '<p class="ad-soluk ad-kucuk">Yorum henüz yazılmadı.</p>' : '') +
        (ortBos(kayit)
          ? '<p class="ad-soluk ad-kucuk">' +
            bosUyari(kayit) +
            ' <a class="ad-link" href="#/ziyaret/' +
            p.id +
            '/' +
            (steps.length - 1) +
            '">Puanla</a></p>'
          : ''),
      '<button type="button" class="ad-btn" data-fin="taslak">Taslak olarak bırak</button><button type="button" class="ad-btn ad-btn--ana" data-fin="yayinda">Yayınla</button>'
    );
    $$('[data-fin]', vz).forEach(function (b) {
      b.addEventListener('click', function () {
        var st = b.getAttribute('data-fin');
        var uyari = (miss.length ? ['Zorunlu içerik eksik.'] : []).concat(ortBos(kayit) ? [bosUyari(kayit)] : []);
        if (st === 'yayinda' && uyari.length && !confirm(uyari.join(' ') + ' Yine de yayınlansın mı?')) return;
        api('PUT', '/api/admin/places/' + p.id, { status: st })
          .then(loadOverview)
          .then(function () {
            toast(st === 'yayinda' ? 'Yayında. Liste güncellendi.' : 'Taslak olarak bırakıldı.', 'ok');
            S.draft = null;
            S.dirty = false;
            location.hash = '#/mekan/' + p.id;
          })
          .catch(fail);
      });
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !vz.hidden && !document.querySelector('.st-dialog, [class^="st-"][open]')) {
      if (S.visit) location.hash = '#/mekan/' + S.visit.id;
      else closeVisit();
    }
  });

  /* ---------- başlangıç ---------- */
  api('GET', '/api/admin/state')
    .then(function (st) {
      S.site = st.site || '';
      if (window.Brand) Brand.hal(st.logo);
      if (st.setup_needed) {
        renderAuth('setup');
        return;
      }
      if (!st.user) {
        renderAuth('login');
        return;
      }
      S.user = st.user;
      return gir();
    })
    .catch(function (e) {
      if (S.user === null && $('#authform')) return;
      studyoKapat();
      app.className = 'ad-auth isinli';
      app.innerHTML =
        '<div class="ad-authcard cam"><h1>Panel yüklenemedi</h1><p class="ad-soluk">' +
        esc(e.message) +
        '</p><button class="ad-btn ad-btn--ana" type="button" onclick="location.reload()">Tekrar dene</button></div>';
    });
})();
