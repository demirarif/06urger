/* Panel, Mekanlar ekranı: arama, süzme, liste.
   @gerek panel/cekirdek panel/kabuk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    $ = P.$,
    $$ = P.$$,
    missing = P.missing,
    norm = P.norm,
    main = P.main,
    head = P.head,
    statusBadge = P.statusBadge;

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

  P.viewPlaces = viewPlaces;
})();
