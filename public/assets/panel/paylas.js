/* Panel, Paylaş ekranı: tasarım ekranını açık sitedeki veriyle açar.
   @gerek panel/cekirdek panel/kabuk paylas/tasarim */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    $ = P.$,
    main = P.main;

  /* Görseller açık sitedeki veriyle çizilir: alanlar tek tek sayılır, kişilerin notu ve adı buraya girmez. Sitede seçilmemiş fotoğraflar da gelir, gönderiye onlar da konabilir */
  var ACIK = [
    'id',
    'slug',
    'name',
    'semt',
    'adres',
    'etiket',
    'artilar',
    'eksiler',
    'notlar',
    'kaynak',
    'smash',
    'fiyat',
    'scores',
    'kat',
    'tattik',
    'total',
    'rank',
    'cover',
    'google',
    'instagram',
    'logo',
    'logo_url',
    'branches',
    'ziyaret_tarihi',
    'updated_at'
  ];
  function acikVeri() {
    var places = S.ov.places
      .filter(function (p) {
        return p.status === 'yayinda';
      })
      .map(function (p) {
        var o = {};
        ACIK.forEach(function (k) {
          if (p[k] !== undefined) o[k] = p[k];
        });
        o.media = p.media.map(function (m) {
          return { slot_label: m.slot_label, url: m.url, kucuk: m.kucuk };
        });
        o.tadim = p.kaynak === 'tadim' && p.ortalama ? p.ortalama : null;
        return Object.assign(o, p.yayin); // yorum, artılar ve eksiler sitedeki gibi: ekibin yazdığı, ardından onaylanan misafirlerinki
      });
    var last =
      places
        .map(function (x) {
          return String(x.updated_at || '').slice(0, 10);
        })
        .sort()
        .pop() || '';
    return {
      site: {
        title: '06urger',
        tagline: S.ov.settings.tagline || '',
        instagram: S.ov.settings.instagram || '',
        logo: S.ov.settings.logo,
        updated_at: last
      },
      stats: Object.assign({ date: last }, S.ov.stats, {
        places: places.length,
        tasted: places.filter(function (x) {
          return x.tadim;
        }).length
      }),
      criteria: S.ov.criteria,
      tadim: S.ov.tadim,
      places: places,
      burgerler: S.ov.burgerler || []
    };
  }
  var studyo = null;
  function studyoKapat() {
    var s = studyo;
    studyo = null;
    if (s && s.destroy)
      try {
        s.destroy();
      } catch (e) {
        console.error(e);
      }
  }
  function viewShare(tur, ne) {
    var m = main('<div id="studyo"></div>'),
      kutu = $('#studyo', m),
      o = { data: acikVeri(), kopyala: P.copyText };
    try {
      ne = ne ? decodeURIComponent(ne) : '';
    } catch (e) {
      ne = '';
    }
    if (tur === 'liste' || tur === 'mekan') {
      o.tur = tur;
      if (ne) o[tur === 'liste' ? 'key' : 'slug'] = ne;
    }
    try {
      studyo = Tasarim.mount(kutu, o);
    } catch (e) {
      console.warn(e);
      kutu.innerHTML = '<p class="ad-bos">Paylaşım ekranı yüklenemedi.</p>';
    }
  }

  P.studyoKapat = studyoKapat;
  P.viewShare = viewShare;
})();
