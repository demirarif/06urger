/* Panel, mekan düzenleme ekranı: taslak, alanlar, şubeler, kaydetme (Ctrl+S).
   @gerek panel/cekirdek panel/puan panel/medya panel/konum panel/logo panel/kabuk panel/sor ortak/ortak */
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
    bosSoru = P.bosSoru,
    ik = Ortak.ik,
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
    d.maps_url = ''; // yalnızca yeni mekanda: ilk konum bu linkten gelir
    d.logo = null; // yalnızca yeni mekanda: seçilen logo, mekan kaydedilince yüklenir
    return d;
  }
  function fiyatOf(d) {
    if (d.f_iyi === '' && d.f_kotu === '') return null;
    return { iyi: Math.max(0, Math.round(num(d.f_iyi))), kotu: Math.max(0, Math.round(num(d.f_kotu))) };
  }
  function payload(d) {
    var b = { scores: {}, smash: d.smash, fiyat: fiyatOf(d) };
    if (!d.id) b.maps_url = d.maps_url;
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
            '<button type="button" class="dugme tehlike k" data-brm="' +
            i +
            '" aria-label="Şubeyi kaldır">Kaldır</button><div class="kn-sonuc" role="status">' +
            P.konumKayitli(b) +
            '</div></div>'
          );
        })
        .join('') || '<p class="ad-bos">Henüz şube yok.</p>'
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
      '<header class="ed-bas"><a class="dugme ikincil ikon ed-geri" href="#/mekanlar" aria-label="Mekanlara dön" title="Mekanlara dön">' +
        ik('geri') +
        '</a>' +
        (p ? P.plaka(p) : '') +
        '<div class="ed-ad"><h1>' +
        (p ? esc(p.name) : 'Yeni mekan') +
        '</h1>' +
        (p ? '<p>' + P.puanSatiri(p) + '</p>' : '') +
        '</div><label class="ad-switch ed-yayin"><input type="checkbox" data-c="status" aria-label="Yayında"' +
        (d.status === 'yayinda' ? ' checked' : '') +
        '><i></i><span data-stlabel>' +
        (d.status === 'yayinda' ? 'Yayında' : 'Taslak') +
        '</span></label></header>' +
        (p
          ? '<div class="ed-isler"><a class="dugme ikincil k" href="#/ziyaret/' +
            p.id +
            '">' +
            ik('ziyaret') +
            '<span>Ziyaret</span></a>' +
            (p.status === 'yayinda'
              ? '<a class="dugme ikincil k" href="#/paylas/mekan/' +
                esc(p.slug) +
                '">' +
                ik('paylas') +
                '<span>Paylaş</span></a><a class="dugme ikincil k" href="' +
                esc(S.site) +
                '/m/' +
                encodeURIComponent(p.slug) +
                '" target="_blank" rel="noopener">' +
                ik('dis') +
                '<span>Sitede gör</span></a>'
              : '') +
            '</div>'
          : '<p class="ed-ilk">Adı ve Google Haritalar linki yeter, kalanını sonra da doldurursun. Fotoğraf ve video kayıttan sonra yüklenir.</p>') +
        '<form id="edform" class="ad-editor" novalidate>' +
        '<section class="ad-card"><h2>Bilgiler</h2>' +
        (p
          ? '<div class="ad-grid">' + field('Mekan adı', 'name', d, 'required')
          : '<div class="kn-ilk">' +
            field('Mekan adı', 'name', d, 'required') +
            P.konumAlani(d.maps_url) +
            '</div><div class="ad-grid">') +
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
        '<div class="ad-switches">' +
        '<label class="ad-switch"><input type="checkbox" data-c="smash"' +
        (d.smash ? ' checked' : '') +
        '><i></i><span>Smash burger yapıyor</span></label></div></section>' +
        '<section class="ad-card" id="logo-kart"></section>' +
        '<section class="ad-card"><h2>Puan</h2>' +
        kaynakSec(d) +
        '<h3 class="ad-altbaslik">Senin notun</h3><p class="ad-notaciklama">Her kritere 100 üzerinden not ver. Oranlar farklı, toplam kendiliğinden hesaplanır.</p><div class="ad-scorewrap"><div class="ad-notlar">' +
        burgerAlan(d) +
        notRows(d) +
        '</div>' +
        totalBox(d) +
        '</div>' +
        (p ? verenler(p) : '') +
        '<details class="ad-ai"><summary>AI puanı<b data-ai>' +
        fmt(total(d.scores)) +
        '</b>' +
        ik('asagi') +
        '</summary><div class="ad-scores">' +
        scoreRows(d) +
        '</div></details></section>' +
        '<section class="ad-card"><h2>Değerlendirme</h2>' +
        area('Bizim yorumumuz', 'notlar', d, 4) +
        '<div class="ad-grid">' +
        area('Artılar', 'artilar', d, 3, 'Maddeleri noktalı virgülle ayır') +
        area('Eksiler', 'eksiler', d, 3, 'Maddeleri noktalı virgülle ayır') +
        '</div></section>' +
        '<section class="ad-card">' +
        (p
          ? '<div class="ad-cardhead"><h2>Şubeler</h2><button type="button" class="dugme ikincil k" id="br-add">' +
            ik('arti') +
            '<span>Şube ekle</span></button></div><div id="branches">' +
            branchRows(d) +
            '</div>'
          : '<h2>Şubeler</h2><p class="ad-bos">İlk konum yukarıdaki linkten gelir. Başka şubesi varsa kaydettikten sonra eklersin.</p>') +
        '</section>' +
        '<section class="ad-card"><h2>Medya</h2>' +
        (p
          ? '<div class="ad-mediagrid" id="media">' + mediaCards(p) + '</div>'
          : '<p class="ad-bos">Medya yüklemek için önce mekanı kaydet.</p>') +
        '</section>' +
        '<div class="ad-savebar cam" id="kayit"' +
        (S.dirty ? '' : ' hidden') +
        '><span class="ad-dirty"><span class="genis">Kaydedilmemiş değişiklik var</span><span class="dar">Kaydedilmedi</span></span>' +
        '<button type="button" class="dugme ikincil" id="btn-vaz">Vazgeç</button>' +
        '<button type="submit" class="dugme">Kaydet</button></div></form>' +
        (p ? '<p class="ed-sil"><button type="button" class="dugme yazi" id="btn-del">Mekanı sil</button></p>' : '')
    );

    function touch() {
      S.dirty = true;
      $('#kayit').hidden = false;
      P.kayitVar();
    }
    P.kayitVar();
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
    P.logoBagla($('#logo-kart'), p, d, function () {
      if (!p) return touch();
      var es = $('.ed-bas .pul', m);
      if (es) es.outerHTML = P.plaka(place(p.id));
    });
    if (p) subeler();
    else {
      var link = $('[data-konum]', m),
        ilk = P.konumBagla(
          link,
          $('.kn-ilk .kn-sonuc', m),
          function (k, l) {
            d.maps_url = l;
          },
          true
        );
      link.addEventListener('input', function () {
        d.maps_url = link.value;
        touch();
      });
      // konumu okunamayan yeni mekan kaydedilmez
      konumBekle = function () {
        return ilk.bekle().then(function (k) {
          if (k) return true;
          toast(ilk.link() ? 'Konum okunamadı, mekan kaydedilmedi.' : 'Google Haritalar linki gerekli.', 'hata');
          link.focus();
          return false;
        });
      };
    }
    function subeler() {
      var br = $('#branches'),
        linkler = [];
      konumBekle = function () {
        return Promise.all(
          linkler.map(function (l) {
            return l.bekle();
          })
        ).then(function () {
          return true;
        });
      };
      // şubenin linki değişince konumu da gelir; okunamazsa eski konum kalır
      function bagla() {
        linkler = $$('[data-bf="maps_url"]', br).map(function (i) {
          var b = d.branches[Number(i.getAttribute('data-b'))];
          return P.konumBagla(i, $('.kn-sonuc', i.parentNode), function (k, l) {
            b.maps_url = l;
            if (k) {
              b.lat = k.lat;
              b.lng = k.lng;
            }
            d.touched.branches = true;
            touch();
            return b.lat != null && b.lng != null ? 'Eski konum duruyor.' : '';
          });
        });
      }
      function ciz() {
        d.touched.branches = true;
        touch();
        br.innerHTML = branchRows(d);
        bagla();
      }
      bagla();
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
        ciz();
      });
      $('#br-add').addEventListener('click', function () {
        d.branches.push({ name: '', adres: '', maps_url: '' });
        ciz();
        var ins = $$('[data-bf="name"]', br);
        ins[ins.length - 1].focus();
      });
    }
    $('#edform').addEventListener('submit', function (e) {
      e.preventDefault();
      saveDraft();
    });
    $('#btn-vaz').addEventListener('click', function () {
      Sor({
        baslik: 'Yazdıkların silinsin mi?',
        yazi: p ? 'Mekan son kaydedilen haline döner.' : 'Yeni mekan boş haline döner.',
        evet: 'Değişiklikleri sil',
        hayir: 'Geri dön',
        sil: true
      }).then(function (c) {
        if (c !== 'evet') return;
        S.dirty = false;
        S.draft = null;
        yerinde(id);
      });
    });
    function sil() {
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
    }
    if (!p) return;
    $('#btn-del').addEventListener('click', function () {
      Sor({
        baslik: p.name + ' silinsin mi?',
        yazi: 'Fotoğrafları, notları ve puanı da silinir. Geri alınamaz.',
        evet: 'Mekanı sil',
        sil: true
      }).then(function (c) {
        if (c === 'evet') sil();
      });
    });
    bindMedia(m, p);
  }
  /* ekranı yeniden çizer, sayfa kaldığı yerde durur */
  function yerinde(id) {
    var y = window.scrollY;
    viewEditor(id);
    window.scrollTo(0, y);
  }

  /* açık ekranda okunmakta olan konumlar; kaydetmek onları bekler, false gelirse kayıt durur */
  var konumBekle = null,
    suruyor = false;
  function saveDraft() {
    var d = S.draft,
      dugme = $('#kayit [type=submit]');
    if (!d || suruyor) return Promise.resolve(); // kayıt sürerken ikinci kez basılırsa mekan iki kez açılmasın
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
    suruyor = true;
    var okundu = dugme ? Ortak.mesgul(dugme, 'Konum okunuyor') : function () {};
    return konumBekle()
      .then(function (tamam) {
        okundu();
        if (!tamam) return;
        if (d.touched.yayin && d.status === 'yayinda' && d.kaynak === 'tadim' && ortBos(d))
          return Sor(bosSoru(d, 'Yine de kaydet')).then(function (c) {
            return c === 'evet' ? yolla(d) : undefined;
          });
        return yolla(d);
      })
      .then(function () {
        suruyor = false;
      });
  }
  function yolla(d) {
    var dugme = $('#kayit [type=submit]'),
      bitti = dugme ? Ortak.mesgul(dugme, 'Kaydediliyor') : function () {};
    var isNew = !d.id;
    var req = isNew
      ? api('POST', '/api/admin/places', payload(d))
      : api('PUT', '/api/admin/places/' + d.id, payload(d));
    return req
      .then(function (r) {
        S.dirty = false;
        S.draft = null;
        if (!isNew || !d.logo) {
          toast(isNew ? 'Mekan eklendi.' : 'Kaydedildi.', 'ok');
          return r;
        }
        return P.logoYolla(r.place.id, d.logo).then(
          function () {
            toast('Mekan ve logosu eklendi.', 'ok');
            return r;
          },
          function () {
            toast('Mekan eklendi, logosu yüklenemedi. Logoyu bu ekrandan yeniden yükle.', 'hata');
            return r;
          }
        );
      })
      .then(function (r) {
        return loadOverview().then(function () {
          var id = r.place && r.place.id ? r.place.id : d.id;
          if (isNew) {
            S.lastHash = '';
            location.hash = id ? '#/mekan/' + id : '#/mekanlar';
          } else yerinde(id);
        });
      })
      .catch(function (e) {
        bitti();
        fail(e);
      });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && $('#edform') && vz.hidden && !$('dialog[open]')) {
      e.preventDefault();
      saveDraft();
    }
  });

  P.viewEditor = viewEditor;
  P.saveDraft = saveDraft;
  P.makeDraft = makeDraft;
  P.area = area;
})();
