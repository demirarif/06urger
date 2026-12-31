/* Panel, Mekanlar ekranı: arama, süzme, liste.
   @gerek panel/cekirdek panel/kabuk ortak/veri */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    $ = P.$,
    $$ = P.$$,
    missing = P.missing,
    tattik = P.tattik,
    ik = Ortak.ik,
    main = P.main,
    head = P.head,
    statusBadge = P.statusBadge;

  var SUZ = [
    [
      'hepsi',
      'Hepsi',
      function () {
        return true;
      }
    ],
    ['tattik', 'Tattık', tattik],
    [
      'taslak',
      'Taslak',
      function (p) {
        return p.status !== 'yayinda';
      }
    ],
    [
      'eksik',
      'Eksik',
      function (p) {
        return missing(p).length > 0;
      }
    ]
  ];

  function viewPlaces() {
    main(
      head('Mekanlar', '', '<a class="dugme" href="#/mekan/yeni">' + ik('arti') + '<span>Yeni mekan</span></a>') +
        '<div class="ad-tools"><div class="ara"><label for="q" aria-label="Mekan ara">' +
        ik('ara') +
        '</label><input id="q" type="search" placeholder="Mekan ara" autocomplete="off" enterkeyhint="search" value="' +
        esc(S.filter.q) +
        '"></div>' +
        '<div class="secim" role="group" aria-label="Süzgeç">' +
        SUZ.map(function (o) {
          return (
            '<button type="button" data-st="' +
            o[0] +
            '" aria-pressed="' +
            (S.filter.status === o[0]) +
            '">' +
            o[1] +
            ' ' +
            S.ov.places.filter(o[2]).length +
            '</button>'
          );
        }).join('') +
        '</div></div><div id="plist"></div>'
    );
    $('#q').addEventListener('input', function (e) {
      S.filter.q = e.target.value;
      drawPlaces();
    });
    $$('[data-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        suz(b.getAttribute('data-st'));
      });
    });
    $('#plist').addEventListener('click', function (e) {
      if (!e.target.closest('[data-temizle]')) return;
      S.filter.q = $('#q').value = '';
      suz('hepsi');
    });
    drawPlaces();
  }
  function suz(st) {
    S.filter.status = st;
    $$('[data-st]').forEach(function (x) {
      x.setAttribute('aria-pressed', String(x.getAttribute('data-st') === st));
    });
    drawPlaces();
  }
  /* fotoğraf alanları küçük çubuklar halinde: dolu mavi, zorunlu ve eksik kırmızı çizgi, isteğe bağlı ve eksik soluk */
  function dosyalar(p) {
    var bos = [],
      var_ = 0,
      h = P.slotsOrdered()
        .map(function (s) {
          var v = P.placeMedia(p, s.key).length > 0;
          if (v) var_++;
          else if (s.required) bos.push(s.label);
          return '<i class="' + (v ? 'is-var' : s.required ? 'is-eksik' : '') + '"></i>';
        })
        .join('');
    return { html: h, var: var_, not: bos.length ? bos.join(', ') + ' eksik' : 'Zorunlu fotoğraflar tamam' };
  }
  function drawPlaces() {
    var q = Ortak.sade(S.filter.q),
      uyar = SUZ.filter(function (o) {
        return o[0] === S.filter.status;
      })[0][2];
    var ps = S.ov.places.filter(function (p) {
      return uyar(p) && (!q || Ortak.sade(p.name + ' ' + (p.semt || '')).indexOf(q) >= 0);
    });
    $('#plist').innerHTML = ps.length
      ? '<ul class="ad-list ad-card">' +
        ps
          .map(function (p) {
            var d = dosyalar(p),
              hal = statusBadge(p);
            return (
              '<li><a class="mk" href="#/mekan/' +
              p.id +
              '"><span class="mk-no">' +
              (p.rank || '') +
              '</span>' +
              P.plaka(p) +
              '<span class="mk-ad"><b>' +
              esc(p.name) +
              '</b>' +
              (p.semt ? '<small class="mk-genis">' + esc(p.semt) + '</small>' : '') +
              '<small class="mk-dar">' +
              hal +
              '<span>' +
              d.var +
              ' / ' +
              S.ov.slots.length +
              ' foto</span></small></span><span class="mk-hal">' +
              hal +
              '</span><span class="mk-dosya" title="' +
              esc(d.not) +
              '">' +
              d.html +
              '</span><span class="mk-puan">' +
              (Number(p.total) ? (tattik(p) ? '' : Veri.AI) + fmt(p.total) : '') +
              '</span>' +
              ik('ileri') +
              '</a></li>'
            );
          })
          .join('') +
        '</ul>'
      : '<p class="ad-bos">Bu filtreyle mekan yok.<br><button type="button" class="dugme yazi" data-temizle>Filtreyi temizle</button></p>';
  }

  P.viewPlaces = viewPlaces;
})();
