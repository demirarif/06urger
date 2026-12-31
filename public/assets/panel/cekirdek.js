/* Panelin çekirdeği: durum (S), sunucuyla konuşma (api), bildirim, sık kullanılan bulucular. Panelin öteki dosyaları buradan alır, kendi dışa açtıklarını da Panel'e ekler.
   Bir dosya, kendinden önce yüklenen (başındaki gerek satırında yazan) dosyaların işlevlerini en üstte adıyla alır; sonra yüklenenleri P.ad() diye çağırır.
   Yeni ekran: kendi dosyasını aç (panel/<ekran>.js, @gerek panel/cekirdek panel/kabuk), kabuk.js'te NAV'a ve route()'a ekle, admin.js'in gerek satırına yaz, python araclar/sayfa.py çalıştır.
   @verir Panel
   @gerek ortak/ortak ortak/brand ortak/veri */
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
    lastHash: '' // kaydedilmemiş taslaktan çıkarken sormak için son adres (kabuk.js, route)
  };
  var esc = Ortak.esc;
  function fmt(n) {
    return (Math.round((Number(n) || 0) * 10) / 10).toFixed(1).replace('.', ',');
  }
  function num(v) {
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : 0;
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

  /* kısa bildirim; kind: ok, hata ya da boş */
  function toast(msg, kind) {
    Ortak.bildir(msg, kind === 'ok' ? 'onay' : kind === 'hata' ? 'uyari' : 'bilgi');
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
          window.Panel.renderAuth('login');
          throw new Error(j.error || 'Oturum kapandı, tekrar giriş yap.');
        }
        if (r.status === 403 && j.kod === 'sifre_degis') {
          if (S.user) S.user.sifre_degis = true;
          window.Panel.renderSifre();
        }
        if (!r.ok) {
          var h = new Error(j.error || 'İstek başarısız (' + r.status + ')');
          h.kod = j.kod;
          throw h;
        }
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
      })[0] || { key: key, label: key, tips: [] }
    );
  }
  function missing(p) {
    return (p && p.missing) || [];
  }
  /* puanı biz verdik: listede geçen puan bizim notlarımızdan */
  function tattik(p) {
    return p.kaynak === 'tadim' && !!p.ortalama;
  }
  /* "1. sıra, AI puanı 79,2" */
  function puanSatiri(p) {
    if (!Number(p.total)) return 'Henüz puanı yok';
    return (p.rank ? p.rank + '. sıra, ' : '') + (tattik(p) ? 'bizim puanımız ' : 'AI puanı ') + fmt(p.total);
  }
  /* mekanın logo plakası; logosu yoksa baş harfi */
  function plaka(p) {
    return p.logo
      ? '<span class="pul' +
          (p.logo === 'koyu' ? ' koyu' : '') +
          '" aria-hidden="true"><img src="' +
          esc(Veri.logoYolu(p)) +
          '" alt="" width="560" height="320" loading="lazy" decoding="async"></span>'
      : '<span class="pul harf" aria-hidden="true"><b>' + esc(String(p.name || '?').charAt(0)) + '</b></span>';
  }
  /* alanın sitede görünen fotoğrafları; kaydedilmemiş ve seçilmemiş olanlar yalnızca düzenleme ekranında ve ziyarettedir (panel/medya.js) */
  function placeMedia(p, key) {
    return ((p && p.media) || []).filter(function (m) {
      return m.slot === key && m.secili;
    });
  }
  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr-TR');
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

  function bugun() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  } // buradaki gün: gece yarısından sonra bir önceki güne kaymaz

  window.Panel = {
    S: S,
    esc: esc,
    fmt: fmt,
    num: num,
    fmtDate: fmtDate,
    $: $,
    $$: $$,
    place: place,
    toast: toast,
    api: api,
    siteyiTazele: siteyiTazele,
    fail: fail,
    loadOverview: loadOverview,
    slotsOrdered: slotsOrdered,
    slot: slot,
    placeMedia: placeMedia,
    app: app,
    logo: logo,
    sahip: sahip,
    adim: adim,
    missing: missing,
    tattik: tattik,
    puanSatiri: puanSatiri,
    plaka: plaka,
    norm: norm,
    vz: vz,
    copyText: copyText,
    bugun: bugun
  };
})();
