/* Panel, Çekim listesi ekranı.
   @gerek panel/cekirdek panel/kabuk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    $$ = P.$$,
    toast = P.toast,
    slot = P.slot,
    missing = P.missing,
    copyText = P.copyText,
    main = P.main,
    head = P.head;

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

  P.viewShots = viewShots;
})();
