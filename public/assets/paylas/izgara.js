/* Tasarım ekranında profilin görünüşü: yeni gönderi ilk sırada, arkasında bu tarayıcıdan son indirilen sekiz gönderi (3 : 4 küçük kopyalar, localStorage 06studyo-izgara).
   Izgara.ekle(tuval, zemin, fotolu)   indirilen gönderiyi başa koyar
   Izgara.yaz(kutu, tuval)             dokuz kareyi kutuya çizer, ilki tuvaldeki tasarım
   Izgara.oner(zemin)                  yanındakine ve altındakine benzemeyen zeminin adı
   @verir Izgara
   @gerek ortak/ortak paylas/tuval paylas/zemin */
(function () {
  'use strict';
  var DEPO = '06studyo-izgara',
    W = 162,
    H = 216;
  function oku() {
    try {
      var l = JSON.parse(localStorage.getItem(DEPO));
      return Array.isArray(l) ? l : [];
    } catch (e) {
      return [];
    }
  }
  /* profil her gönderiyi 3 : 4 gösterir, fazlası ortadan kesilir */
  function kucuk(cv) {
    var c = Tuval.yeni(W, H),
      ct = c.getContext('2d'),
      k = Math.max(W / cv.width, H / cv.height),
      w = cv.width * k,
      h = cv.height * k;
    ct.imageSmoothingQuality = 'high';
    ct.drawImage(cv, (W - w) / 2, (H - h) / 2, w, h);
    return c;
  }
  function ekle(cv, zemin, fotolu) {
    var l = oku();
    l.unshift({ r: kucuk(cv).toDataURL('image/jpeg', 0.72), z: zemin, f: fotolu ? 1 : 0 });
    try {
      localStorage.setItem(DEPO, JSON.stringify(l.slice(0, 8)));
    } catch (e) {
      /* yer yoksa ızgara eskisiyle kalır */
    }
  }
  function yaz(kutu, cv) {
    var l = oku(),
      h = '',
      i,
      ilk = kucuk(cv);
    for (i = 0; i < 8; i++) h += l[i] ? '<img src="' + Ortak.esc(l[i].r) + '" alt="">' : '<span></span>';
    kutu.innerHTML = h;
    kutu.insertBefore(ilk, kutu.firstChild);
  }
  /* yeni gönderi sol üste gelir: sağında bir önceki, altında üç önceki durur; üç gönderide en çok bir kehribar */
  function oner(simdi) {
    var l = oku().map(function (x) {
        return x.z;
      }),
      say = {},
      uygun;
    l.forEach(function (z, i) {
      say[z] = (say[z] || 0) + 1 / (i + 1);
    });
    uygun = Object.keys(Zemin.ZEMIN).filter(function (z) {
      return (
        z !== simdi &&
        z !== l[0] &&
        z !== l[2] &&
        !((z === 'kehribar' || z === 'iki') && (l[0] === 'kehribar' || l[1] === 'kehribar'))
      );
    });
    return uygun.sort(function (a, b) {
      return (say[a] || 0) - (say[b] || 0);
    })[0];
  }
  window.Izgara = { ekle: ekle, yaz: yaz, oner: oner };
})();
