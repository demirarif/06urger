/* Mekan detayı penceresinin içi: başlık, puan, katman katman burger, tek tek puanlar, artılar ve eksiler, Google, şubeler, galeri.
   DetayIc.yaz(D, p)   HTML döner; pencerenin açılıp kapanması detay.js'te. Verisi olmayan bölüm yazılmaz.
   @verir DetayIc
   @gerek ortak/ust ortak/ortak ortak/veri */
(function () {
  'use strict';
  var esc = Ortak.esc,
    sayi = Ortak.sayi,
    kisa = Ortak.kisa,
    tam = Ortak.tam,
    tarih = Ortak.tarih,
    guvenli = Ortak.guvenli,
    sinir = Ortak.sinir;

  // detay-katman.webp içindeki yerler (790 x 970): [y, boy, sol, sağ]; sol ve sağ, katmanın dolu kısmı (0..1)
  var KATMAN = {
    hacim: [0, 78, 0.1, 0.92],
    denge: [86, 320, 0.032, 0.969],
    ozgunluk: [414, 120, 0.014, 0.988],
    et: [542, 142, 0.031, 0.972],
    liste: [692, 46, 0.034, 0.965],
    memnuniyet: [746, 87, 0.001, 0.999],
    toplam: [841, 121, 0.046, 0.953]
  };
  function katHtml(anahtar, o, i, ad, v, max) {
    var k = KATMAN[anahtar],
      y = k ? (k[0] / (970 - k[1])) * 100 : 0;
    return (
      '<div class="kt' +
      (anahtar === 'toplam' ? ' kt-toplam' : '') +
      '">' +
      (k
        ? '<div class="kt-g" style="aspect-ratio:790/' +
          k[1] +
          ';--y:' +
          y.toFixed(3) +
          '%"><i style="--i:' +
          i +
          ';--d:' +
          ((k[2] + (k[3] - k[2]) * sinir(o, 0, 1)) * 100 * (o > 0 ? 1 : 0)).toFixed(2) +
          '"></i></div>'
        : '<div></div>') +
      '<div><p>' +
      esc(ad) +
      '</p><b>' +
      sayi(v) +
      ' <small>/ ' +
      esc(max) +
      '</small></b></div></div>'
    );
  }
  function yaz(D, p) {
    var tadildi = Veri.tadildi(D, p),
      sirali = ['hacim', 'denge', 'ozgunluk', 'et', 'liste', 'memnuniyet'],
      kr = Veri.dilimler(D, p).sort(function (a, b) {
        return sirali.indexOf(a.k) - sirali.indexOf(b.k);
      }),
      a = Ortak.maddeler(p.artilar),
      e = Ortak.maddeler(p.eksiler),
      g = p.google,
      h,
      k,
      insta = (p.instagram || '').replace(/^@/, '').trim();
    if (!/^[\w.]+$/.test(insta)) insta = '';
    h =
      '<div class="d-tepe"><div class="d-ozet cam koyu" aria-hidden="true"><span>' +
      esc(p.name) +
      '</span><b>' +
      sayi(p.total) +
      '</b></div><button class="d-kapat cam koyu" type="button" id="d-kapat" aria-label="Kapat"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div><div class="d-ust">' +
      '<p class="d-sira">' +
      Ust.pul(p) +
      '<span>' +
      (p.rank != null ? esc(p.rank) + '. sıra' : 'Taslak') +
      ' ' +
      (tadildi
        ? '<em class="s-tat">Tattık</em> Puanı biz verdik'
        : Veri.AI + ' Google yorumlarının analizi, biz tadınca değişecek') +
      '</span></p>' +
      '<div class="d-bas"><h2 id="d-ad">' +
      esc(p.name) +
      '</h2><b class="d-puan">' +
      sayi(p.total) +
      '</b>' +
      (insta
        ? '<a class="insta cam koyu" href="https://www.instagram.com/' +
          esc(insta) +
          '/" target="_blank" rel="noopener" aria-label="Instagram: @' +
          esc(insta) +
          '"><img src="/assets/img/insta.svg" width="34" height="34" alt=""><span>@' +
          esc(insta) +
          '</span></a>'
        : '') +
      '</div>' +
      (p.etiket || p.semt
        ? '<p class="d-adres">' + [p.etiket, p.semt].filter(Boolean).map(esc).join(' · ') + '</p>'
        : '') +
      (p.smash ? '<p class="d-adres">Menüsünde smash burger var.</p>' : '') +
      (p.adres ? '<p class="d-adres">' + esc(p.adres) + '</p>' : '') +
      (p.ziyaret_tarihi ? '<p class="d-adres">Ziyaret: ' + esc(tarih(p.ziyaret_tarihi)) + '</p>' : '') +
      (p.cover && p.cover.kind === 'photo' && guvenli(p.cover.url)
        ? '<img class="d-kapak" src="' + esc(p.cover.url) + '" alt="' + esc(p.name) + '">'
        : '') +
      '<div class="d-burger">' +
      kr
        .map(function (c, i) {
          return katHtml(c.k, c.puan / c.max, i, c.ad, c.puan, c.max);
        })
        .join('') +
      katHtml('toplam', p.total / 100, kr.length, 'Toplam', p.total, 100) +
      '</div></div><div class="d-ic">';
    if (tadildi)
      h +=
        '<section class="d-blok"><h3>Tek tek puanlar</h3><ul class="d-tadim">' +
        D.tadim
          .map(function (c) {
            var n = p.tadim[c.key],
              v = ((Number(n) || 0) * c.max) / 10,
              en = Math.max.apply(
                null,
                D.tadim.map(function (x) {
                  return x.max;
                })
              );
            return (
              '<li><span>' +
              esc(c.label) +
              '</span><i style="--w:' +
              ((c.max / en) * 100).toFixed(1) +
              '%;--o:' +
              sinir((v / c.max) * 100, 0, 100).toFixed(1) +
              '%"></i><b>' +
              (n == null ? '<small>not yok</small>' : kisa(v) + ' <small>/ ' + esc(c.max) + '</small>') +
              '</b></li>'
            );
          })
          .join('') +
        '</ul></section>';
    if (p.notlar)
      h +=
        '<section class="d-blok d-yorum"><h3>06urger yorumu</h3><p>' +
        esc(p.notlar).replace(/\n/g, '<br>') +
        '</p></section>';
    if (a.length || e.length)
      h +=
        '<section class="d-blok d-ae">' +
        (a.length
          ? '<div><h3>Artılar</h3><ul>' +
            a
              .map(function (x) {
                return '<li>' + esc(x) + '</li>';
              })
              .join('') +
            '</ul></div>'
          : '') +
        (e.length
          ? '<div><h3>Eksiler</h3><ul class="eksi">' +
            e
              .map(function (x) {
                return '<li>' + esc(x) + '</li>';
              })
              .join('') +
            '</ul></div>'
          : '') +
        '</section>';
    var fy = Veri.fiyatSay(p) ? '<p class="g-fiyat">Fiyattan söz eden ' + Veri.fiyatYaz(p) + '.</p>' : '';
    if (g && g.rating != null) {
      var tp = 0;
      if (g.stars) for (k = 5; k >= 1; k--) tp += Number(g.stars[k] || 0);
      h +=
        '<section class="d-blok"><h3>Google’da</h3><div class="g-ic"><div class="g-puan"><b>' +
        sayi(g.rating) +
        '</b>' +
        (g.reviews != null ? '<span>' + tam(g.reviews) + ' yorum</span>' : '') +
        '</div>';
      if (tp) {
        h += '<div>';
        for (k = 5; k >= 1; k--) {
          var n = Number(g.stars[k] || 0);
          h +=
            '<div class="g-sat"><span>' +
            k +
            '</span><i style="--o:' +
            ((n / tp) * 100).toFixed(1) +
            '%"></i><span>' +
            tam(n) +
            '</span></div>';
        }
        h += '</div>';
      }
      h += '</div>' + fy + '</section>';
    } else if (fy) h += '<section class="d-blok"><h3>Google’da</h3>' + fy + '</section>';
    if ((p.branches || []).length)
      h +=
        '<section class="d-blok"><h3>' +
        (p.branches.length > 1 ? 'Şubeler' : 'Konum') +
        '</h3><ul class="d-konum">' +
        p.branches
          .map(function (b, i) {
            return (
              '<li><span><strong>' +
              esc(b.name) +
              '</strong>' +
              (b.rating != null
                ? '<br><small>Google ' +
                  sayi(b.rating) +
                  (b.reviews != null ? ', ' + tam(b.reviews) + ' yorum' : '') +
                  '</small>'
                : '') +
              '</span><div>' +
              (typeof b.lat === 'number'
                ? '<a class="bag" data-yer="' +
                  i +
                  '" href="/harita?yer=' +
                  encodeURIComponent(p.slug) +
                  '&amp;sube=' +
                  i +
                  '">Haritada göster</a>'
                : '') +
              (/^https:\/\//.test(b.maps_url || '')
                ? '<a class="bag" href="' +
                  esc(b.maps_url) +
                  '" target="_blank" rel="noopener">Google Haritalar’da aç</a>'
                : '') +
              '</div>' +
              (b.adres ? '<p>' + esc(b.adres) + '</p>' : '') +
              '</li>'
            );
          })
          .join('') +
        '</ul></section>';
    var med = (p.media || []).filter(function (m) {
      return guvenli(m.url);
    });
    if (med.length)
      h +=
        '<section class="d-blok"><h3>Fotoğraf ve video</h3><div class="d-galeri">' +
        med
          .map(function (m) {
            return (
              '<figure>' +
              (m.kind === 'video'
                ? '<video controls preload="metadata" playsinline src="' + esc(m.url) + '"></video>'
                : '<img loading="lazy" src="' +
                  esc(m.url) +
                  '" alt="' +
                  esc(p.name + ', ' + (m.slot_label || 'fotoğraf')) +
                  '">') +
              (m.slot_label ? '<figcaption>' + esc(m.slot_label) + '</figcaption>' : '') +
              '</figure>'
            );
          })
          .join('') +
        '</div></section>';
    var veri = g && tarih(g.as_of);
    h +=
      '<div class="d-eylem"><button class="dugme mavi" type="button" id="d-paylas">Skor kartını paylaş</button></div>';
    if (veri) h += '<p class="dipnot">Google verisi: ' + esc(veri) + '.</p>';
    return h + '</div>';
  }

  window.DetayIc = { yaz: yaz };
})();
