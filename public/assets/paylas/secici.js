/* Tasarım ekranının "Mekan" grubu: mekan, hamburger ya da liste seçimi.
   Secici.yaz(st, data)        grubun içi (html); st tasarim.js'teki durum
   Secici.satirlar(st, data)   yalnızca listenin satırları (arama yazılırken)
   Secici.burgeri(data, slug)  mekanın en yüksek puanlı hamburgerinin anahtarı, yoksa ''
   Basılan düğmeleri tasarim.js dinler (data-is).
   @verir Secici
   @gerek ortak/ortak ortak/veri paylas/kareler */
(function () {
  'use strict';
  var K = Kareler,
    esc = Ortak.esc,
    ik = Ortak.ik;
  var SAYI = [
    [3, 'İlk 3'],
    [5, 'İlk 5'],
    [10, 'İlk 10'],
    [0, 'Hepsi']
  ];

  function pul(p) {
    return p && p.logo
      ? '<span class="pul' +
          (p.logo === 'koyu' ? ' koyu' : '') +
          '" aria-hidden="true"><img src="' +
          esc(Veri.logoYolu(p.slug)) +
          '" alt="" width="560" height="320" loading="lazy" decoding="async"></span>'
      : '<span class="pul harf" aria-hidden="true"><b>' + esc(String((p && p.name) || '?').charAt(0)) + '</b></span>';
  }
  function satir(is, v, p, ad, alt, puan, secili) {
    return (
      '<button type="button" class="ts-oge" data-is="' +
      is +
      '" data-v="' +
      esc(v) +
      '" aria-pressed="' +
      secili +
      '">' +
      pul(p) +
      '<span class="ts-isim">' +
      esc(ad) +
      (alt ? '<small>' + esc(alt) + '</small>' : '') +
      '</span><span class="ts-puan">' +
      esc(puan) +
      '</span></button>'
    );
  }
  function satirlar(st, data) {
    var s = Ortak.sade(st.ara.trim()),
      secili = st.tasarim === 'ikili' && st.taraf ? st.slug2 : st.slug,
      l = [];
    if (st.tasarim === 'hamburger')
      l = K.burgers(data).map(function (b) {
        return {
          ara: b.name + ' ' + b.note,
          h: satir('burger', b.id, b.p, b.name, b.note, b.value, b.id === st.burger)
        };
      });
    l = l.concat(
      K.ranked(data).map(function (p) {
        return {
          ara: p.name + ' ' + (p.semt || ''),
          h: satir(
            'slug',
            p.slug,
            p,
            p.name,
            [p.rank + '. sıra', p.semt].filter(Boolean).join(', '),
            K.fmt(p.total),
            p.slug === secili && !(st.tasarim === 'hamburger' && st.burger)
          )
        };
      })
    );
    l = l.filter(function (x) {
      return !s || Ortak.sade(x.ara).indexOf(s) >= 0;
    });
    return l.length
      ? l
          .map(function (x) {
            return x.h;
          })
          .join('')
      : '<p class="ts-not">Eşleşen mekan yok.</p>';
  }
  function burgeri(data, slug) {
    var b = K.burgers(data).filter(function (x) {
      return x.b.slug === slug;
    })[0];
    return b ? b.id : '';
  }
  function dugmeler(is, etiket, l, deger, sinif) {
    return (
      '<div class="' +
      sinif +
      '" role="group" aria-label="' +
      esc(etiket) +
      '">' +
      l
        .map(function (x) {
          return (
            '<button type="button"' +
            (sinif === 'secim' ? '' : ' class="dugme ikincil k"') +
            ' data-is="' +
            is +
            '" data-v="' +
            esc(x[0]) +
            '" aria-pressed="' +
            (String(x[0]) === String(deger)) +
            '">' +
            esc(x[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function yaz(st, data) {
    if (st.tasarim === 'liste')
      return (
        '<h3>Hangi liste?</h3>' +
        dugmeler('key', 'Hangi liste?', K.categories(data), st.key, 'ts-cipler') +
        '<h3>Kaç sıra?</h3>' +
        dugmeler('count', 'Kaç sıra?', SAYI, st.count, 'secim') +
        '<label class="ts-anahtar"><span>Kapak karesi</span><input type="checkbox" role="switch" data-parca="kapak"' +
        (K.slides('liste', st, data)[0].tur === 'kapak' ? ' checked' : '') +
        '><i aria-hidden="true"></i></label>'
      );
    var s = st.tasarim === 'ikili' ? K.slides('ikili', st, data)[0] : null;
    return (
      (s && s.q
        ? dugmeler(
            'taraf',
            'Değişecek mekan',
            [
              [0, s.p.name],
              [1, s.q.name]
            ],
            st.taraf,
            'secim'
          )
        : '') +
      '<div class="ara"><label for="ts-ara"><span class="gizli">Mekan ara</span>' +
      ik('ara') +
      '</label><input type="search" id="ts-ara" data-ara placeholder="Mekan ara" autocomplete="off" value="' +
      esc(st.ara) +
      '"></div><div class="ts-liste">' +
      satirlar(st, data) +
      '</div>'
    );
  }

  window.Secici = { yaz: yaz, satirlar: satirlar, burgeri: burgeri };
})();
