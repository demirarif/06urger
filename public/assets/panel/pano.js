/* Panel, Pano ekranı: onay bekleyen değerlendirmeler, sıradaki durak, bekleyen işler, tadılan mekanların duvarı.
   @gerek panel/cekirdek panel/kabuk ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    missing = P.missing,
    tattik = P.tattik,
    ik = Ortak.ik,
    main = P.main;

  function viewPano() {
    var ps = S.ov.places,
      yayin = ps.filter(function (p) {
        return p.status === 'yayinda';
      }),
      son =
        ps
          .map(function (p) {
            return String(p.updated_at || '').slice(0, 10);
          })
          .sort()
          .pop() || '';
    main(
      P.head('Merhaba ' + esc(P.adim()), '') +
        '<div class="pn">' +
        onaylar(ps) +
        durak(
          yayin.filter(function (p) {
            return !tattik(p);
          })[0]
        ) +
        duvar(yayin) +
        bekleyen(ps) +
        (son ? '<p class="pn-son">Son güncelleme ' + P.fmtDate(son) + '</p>' : '') +
        '</div>'
    );
    // taslak satırı Mekanlar'ı taslaklar süzülmüş açar
    var t = $('[data-suz]');
    if (t)
      t.addEventListener('click', function () {
        S.filter.q = '';
        S.filter.status = t.getAttribute('data-suz');
      });
  }
  /* Misafirlerin gönderdikleri: en yeni üçü; bekleyen yoksa bölüm de yoktur */
  function onaylar(ps) {
    var l = [];
    ps.forEach(function (p) {
      (p.puanlar || []).forEach(function (x) {
        if (x.tur === 'misafir' && !x.dahil) l.push({ p: p, x: x });
      });
    });
    if (!l.length) return '';
    l.sort(function (a, b) {
      return a.x.tarih < b.x.tarih ? 1 : a.x.tarih > b.x.tarih ? -1 : b.x.id - a.x.id;
    });
    return (
      '<section class="ad-card pn-onay"><div class="ad-cardhead"><h2>' +
      l.length +
      ' onay bekliyor</h2>' +
      (l.length > 3 ? '<a class="ad-link" href="#/onay">Hepsi</a>' : '') +
      '</div><ul class="ad-list">' +
      l
        .slice(0, 3)
        .map(function (o) {
          return P.onaySatiri(o.p, o.x);
        })
        .join('') +
      '</ul></section>'
    );
  }
  /* Sıradaki durak: listede en üstte olup henüz tadılmamış mekan */
  function durak(p) {
    if (!p)
      return '<section class="pn-durak koyuda"><h2>Listedeki her mekanı tattık.</h2><div class="pn-is"><a class="dugme b" href="#/ziyaret">Mekan seç</a></div></section>';
    return (
      '<section class="pn-durak koyuda" aria-label="Sıradaki durak">' +
      P.plaka(p) +
      '<div class="pn-ad"><h2>' +
      esc(p.name) +
      '</h2><p>' +
      P.puanSatiri(p) +
      '</p></div><ul class="pn-dosya" aria-label="Dosyalar">' +
      P.slotsOrdered()
        .map(function (s) {
          var v = P.placeMedia(p, s.key).length > 0,
            ad = esc(s.label) + (v ? '' : s.required ? ', eksik' : ', isteğe bağlı');
          return (
            '<li class="' +
            (v ? 'is-var' : '') +
            '" title="' +
            ad +
            '"><span class="gizli">' +
            ad +
            '</span>' +
            ik(v ? 'onay' : s.kind === 'video' ? 'video' : 'kamera', 'k') +
            '</li>'
          );
        })
        .join('') +
      '</ul><div class="pn-is"><a class="dugme b" href="#/ziyaret/' +
      p.id +
      '">' +
      ik('ziyaret') +
      '<span>Ziyareti başlat</span></a><a class="dugme yazi" href="#/ziyaret">Başka mekan seç</a></div></section>'
    );
  }
  /* Duvar: yayındaki bütün mekanlar liste sırasıyla; tadılan tam renkte, ötekiler soluk */
  function duvar(l) {
    var n = l.filter(tattik).length;
    return (
      '<section class="ad-card pn-duvar"><h2>' +
      n +
      ' / ' +
      l.length +
      ' mekan tattık</h2><div class="pn-cizgi" aria-hidden="true"><i style="width:' +
      (l.length ? (n / l.length) * 100 : 0) +
      '%"></i></div><ul>' +
      l
        .map(function (p) {
          var ad = esc(p.name) + (tattik(p) ? ', tattık' : '');
          return (
            '<li><a' +
            (tattik(p) ? ' class="is-tat"' : '') +
            ' href="#/mekan/' +
            p.id +
            '" title="' +
            ad +
            '" aria-label="' +
            ad +
            '">' +
            P.plaka(p) +
            '</a></li>'
          );
        })
        .join('') +
      '</ul></section>'
    );
  }
  /* Bekleyen işler: her tür tek satır, yalnızca iş varsa */
  function bekleyen(ps) {
    var l = [],
      taslak = ps.filter(function (p) {
        return p.status !== 'yayinda';
      }).length,
      eksik = ps.filter(function (p) {
        return (p.ziyaret_tarihi || tattik(p)) && missing(p).length;
      });
    if (taslak) l.push(['#/mekanlar', taslak + ' mekan taslakta', ' data-suz="taslak"']);
    if (eksik.length === 1)
      l.push([
        '#/ziyaret/' + eksik[0].id,
        esc(eksik[0].name) + ': ' + missing(eksik[0]).length + ' zorunlu dosya eksik'
      ]);
    else if (eksik.length) l.push(['#/cekim', 'Gidilen ' + eksik.length + ' mekanda zorunlu dosya eksik']);
    return (
      '<section class="ad-card pn-bekleyen"><h2>Bekleyen işler</h2>' +
      (l.length
        ? '<ul class="ad-list">' +
          l
            .map(function (x) {
              return (
                '<li><a href="' + x[0] + '"' + (x[2] || '') + '><span>' + x[1] + '</span>' + ik('ileri') + '</a></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="ad-bos">Bekleyen iş yok.</p>') +
      '</section>'
    );
  }

  P.viewPano = viewPano;
})();
