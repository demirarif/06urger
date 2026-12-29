/* Panel, mekan düzenleme ekranı: taslak, alanlar, şubeler, kaydetme (Ctrl+S).
   @gerek panel/cekirdek panel/puan panel/medya panel/kabuk */
(function () {
  'use strict';
  var P = Panel,
    vz = P.vz,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    num = P.num,
    $ = P.$,
    $$ = P.$$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    place = P.place,
    total = P.total,
    notVar = P.notVar,
    ortBos = P.ortBos,
    bosUyari = P.bosUyari,
    scoreRows = P.scoreRows,
    notRows = P.notRows,
    bindNotes = P.bindNotes,
    burgerAlan = P.burgerAlan,
    totalBox = P.totalBox,
    verenler = P.verenler,
    refreshTotals = P.refreshTotals,
    kaynakSec = P.kaynakSec,
    bindScores = P.bindScores,
    mediaCards = P.mediaCards,
    bindMedia = P.bindMedia,
    main = P.main,
    head = P.head;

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
            S.lastHash = '';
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

  P.viewEditor = viewEditor;
  P.makeDraft = makeDraft;
  P.area = area;
})();
