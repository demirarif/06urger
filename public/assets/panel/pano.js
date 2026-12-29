/* Panel, Pano ekranı: sayılar ve sıradaki çekimler.
   @gerek panel/cekirdek panel/kabuk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmtDate = P.fmtDate,
    adim = P.adim,
    missing = P.missing,
    main = P.main,
    head = P.head,
    chips = P.chips;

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

  P.viewPano = viewPano;
})();
