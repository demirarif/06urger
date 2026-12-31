/* Panel, mekan düzenleme ekranı: alanlar, şubeler, kaydetme (Ctrl+S). Doldurduğu taslak panel/taslak.js içinde.
   @gerek panel/cekirdek panel/puan panel/medya panel/konum panel/logo panel/kabuk panel/taslak panel/sor ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    vz = P.vz,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    $ = P.$,
    $$ = P.$$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    place = P.place,
    total = P.total,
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
    touch = P.taslakDegisti,
    main = P.main,
    head = P.head;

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
    var d = P.taslak(id);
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
          : '') +
        '<form id="edform" class="ad-editor" novalidate>' +
        '<section class="ad-card"><h2>Bilgiler</h2>' +
        (p
          ? '<div class="ad-grid ed-bilgi">' + field('Mekan adı', 'name', d, 'required')
          : '<div class="kn-ilk">' +
            field('Mekan adı', 'name', d, 'required') +
            P.konumAlani(d.maps_url) +
            '</div><div class="ad-grid">') +
        field('Semt', 'semt', d) +
        field('Adres', 'adres', d) +
        field('Instagram', 'instagram', d, 'placeholder="kullaniciadi" autocapitalize="none"') +
        field('Menü linki', 'menu', d, 'type="url" placeholder="https://…" autocapitalize="none"') +
        field('Ziyaret tarihi', 'ziyaret_tarihi', d, 'type="date"') +
        field('Etiket', 'etiket', d) +
        field('Google puanı', 'g_rating', d, 'type="number" inputmode="decimal" min="0" max="5" step="0.01"') +
        field('Google yorum sayısı', 'g_reviews', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        '</div><fieldset class="ad-fiyat"><legend>Fiyat yorumları</legend>' +
        field('Memnun', 'f_iyi', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        field('Memnun değil', 'f_kotu', d, 'type="number" inputmode="numeric" min="0" step="1"') +
        '</fieldset>' +
        '<div class="ad-switches">' +
        '<label class="ad-switch"><input type="checkbox" data-c="smash"' +
        (d.smash ? ' checked' : '') +
        '><i></i><span>Smash burger yapıyor</span></label></div></section>' +
        '<section class="ad-card" id="logo-kart"></section>' +
        '<section class="ad-card"><h2>Puan</h2>' +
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
        '</b>' +
        ik('asagi') +
        '</summary><div class="ad-scores">' +
        scoreRows(d) +
        '</div></details></section>' +
        '<section class="ad-card"><h2>Değerlendirme</h2>' +
        area('Bizim yorumumuz', 'notlar', d, 4) +
        '<div class="ad-grid">' +
        area('Artılar', 'artilar', d, 3) +
        area('Eksiler', 'eksiler', d, 3) +
        '</div></section>' +
        // şubeler ve fotoğraflar kayıtlı mekana eklenir; yeni mekanda bu iki kart yoktur
        (p
          ? '<section class="ad-card"><div class="ad-cardhead"><h2>Şubeler</h2><button type="button" class="dugme ikincil k" id="br-add">' +
            ik('arti') +
            '<span>Şube ekle</span></button></div><div id="branches">' +
            branchRows(d) +
            '</div></section><section class="ad-card"><h2>Fotoğraflar</h2><div class="ad-mediagrid" id="media">' +
            mediaCards(d) +
            '</div></section>'
          : '') +
        '<div class="ad-savebar cam" id="kayit"' +
        (S.dirty ? '' : ' hidden') +
        '><span class="ad-dirty"><span class="genis">Kaydedilmemiş değişiklik var</span><span class="dar">Kaydedilmedi</span></span>' +
        '<button type="button" class="dugme ikincil" id="btn-vaz">Vazgeç</button>' +
        '<button type="submit" class="dugme">Kaydet</button></div></form>' +
        (p ? '<p class="ed-sil"><button type="button" class="dugme yazi" id="btn-del">Mekanı sil</button></p>' : '')
    );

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
      P.notDegisti();
      $('[name=kaynak][value=' + d.kaynak + ']', m).checked = true;
      refreshTotals(m, d);
    });
    $('[data-burger]', m).addEventListener('input', function (e) {
      d.burger = e.target.value;
      d.touched.not = true;
      touch();
    });
    $$('[name=kaynak]', m).forEach(function (r) {
      r.addEventListener('change', function () {
        d.kaynak = r.value;
        d.touched.yayin = d.touched.kaynak = true;
        puanla();
      });
    });
    P.logoBagla($('#logo-kart'), p, d, function () {
      var es = $('.ed-bas .pul', m);
      if (es) es.outerHTML = P.plaka(place(p.id));
      P.taslakHali();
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
      d.konum = function () {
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
      d.konum = function () {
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
      kaydet();
    });
    $('#btn-vaz').addEventListener('click', function () {
      var foto = P.gidecek(d);
      Sor({
        baslik: 'Değişiklikler silinsin mi?',
        yazi: p
          ? 'Mekan son kaydedilen haline döner' + (foto ? ', ' + foto + ' silinir.' : '.')
          : 'Yeni mekan boş haline döner.',
        evet: 'Değişiklikleri sil',
        hayir: 'Geri dön',
        sil: true
      }).then(function (c) {
        if (c !== 'evet') return;
        P.taslakBirak();
        yerinde(id);
      });
    });
    function sil() {
      api('DELETE', '/api/admin/places/' + p.id)
        .then(function () {
          P.taslakBitti(d);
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
    bindMedia($('#media', m), d);
  }
  /* ekranı yeniden çizer, sayfa kaldığı yerde durur */
  function yerinde(id) {
    var y = window.scrollY;
    viewEditor(id);
    window.scrollTo(0, y);
  }

  function kaydet() {
    P.saveDraft($('#kayit [type=submit]')).then(function (r) {
      if (!r) return;
      if (location.hash === '#/mekan/' + r.place.id) return yerinde(r.place.id);
      S.lastHash = '';
      location.hash = '#/mekan/' + r.place.id;
    });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && $('#edform') && vz.hidden && !$('dialog[open]')) {
      e.preventDefault();
      kaydet();
    }
  });

  P.viewEditor = viewEditor;
  P.area = area;
})();
