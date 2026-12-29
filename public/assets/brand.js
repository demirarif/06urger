/* 06urger logosu.
   Sayfada: Brand.amblem({ height, koyu }), dürbün ve altında ad. Seçim düğmelerinde: Brand.kucuk(tur).
   Tuvalde: Brand.load(tur) bitince Brand.draw(ctx, x, y, h, { version, tur }).
   tur: yazi, durbun, durbun-yazi, daire, daire-yazi. version (yazının rengi): acik, mavi, erkek */
(function () {
  'use strict';
  var RENK = { acik: '#0D4E92', mavi: '#FFFEFA', erkek: '#1B1D24' }, foto = {}, soz = {};
  var RESIM = { durbun: { src: '/assets/logo/amblem-tek-parca.webp', w: 647, h: 420 }, daire: { src: '/assets/logo/amblem-daire.webp', w: 480, h: 480 } };
  function resmi(tur) { return String(tur).split('-')[0]; } // yazi türünde resim yok
  function yazili(tur) { return /yazi$/.test(tur); }
  function img(r) { return '<img src="' + r.src + '" alt="" width="' + r.w + '" height="' + r.h + '">'; }

  /* dürbün, altında ad (stil temel.css'te). height: amblemin boyu, koyu: mavi zemin */
  function amblem(o) { o = o || {}; return '<span class="amblem' + (o.koyu ? ' koyu' : '') + '" role="img" aria-label="06urger" style="--l:' + (o.height || 110) + 'px">' + img(RESIM.durbun) + '<b aria-hidden="true">06urger</b></span>'; }
  function kucuk(tur) { var r = RESIM[resmi(tur)]; return '<span class="lk" aria-hidden="true">' + (r ? img(r) : '') + (yazili(tur) ? '<b>06urger</b>' : '') + '</span>'; }

  function load(tur) {
    var k = resmi(tur), r = RESIM[k]; if (!r) return Promise.resolve();
    return soz[k] || (soz[k] = new Promise(function (bitti) { var i = new Image(); i.onload = function () { foto[k] = i; bitti(); }; i.onerror = function () { delete soz[k]; bitti(); }; i.src = r.src; }));
  }

  // Sol üst köşe (x, y), yükseklik h; çizilen genişliği döndürür
  function draw(ctx, x, y, h, o) {
    var tur = o.tur, i = foto[resmi(tur)], en = 0, z = i ? h * 0.38 : h;
    ctx.save();
    if (i) { en = h * i.width / i.height; ctx.drawImage(i, x, y, en, h); }
    if (yazili(tur) || !i) {
      if (i) en += h * 0.1;
      ctx.font = '400 ' + z + 'px Gloock'; ctx.fillStyle = RENK[o.version] || RENK.acik; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = (z * -0.025) + 'px';
      ctx.fillText('06urger', x + en, y + (i ? h * 0.633 : h * 0.88)); en += ctx.measureText('06urger').width;
    }
    ctx.restore(); return en;
  }

  window.Brand = { amblem: amblem, kucuk: kucuk, load: load, draw: draw };
})();
