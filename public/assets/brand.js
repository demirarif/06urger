/* 06urger logosu. Çizimin tek kaynağı /assets/logo/*.svg dosyalarıdır; burada yalnızca sayfaya ya da tuvale yerleştirilir.
   Sürümler: acik (açık zemin), mavi (mavi zemin), koyu (koyu zemin), erkek (tek renk koyu), disi (tek renk beyaz).
   Türler: yazi (yalnızca yazı), tam, kuleli. Tür verilmezse yazi.
   Sayfada: Brand.svg({ height, version, tur }). Tuvalde: Brand.ready() bitince Brand.draw(ctx, x, y, h, { version });
   öteki türler için önce Brand.load(version, tur), sonra Brand.draw(ctx, x, y, h, { version, tur }). */
(function () {
  'use strict';
  var VERSIONS = ['acik', 'mavi', 'koyu', 'erkek', 'disi'], TUR = ['yazi', 'tam', 'kuleli'], parts = {}, loading = {};
  function pick(v) { return VERSIONS.indexOf(v) >= 0 ? v : 'acik'; }
  function ad(v, t) { return (TUR.indexOf(t) >= 0 ? t : 'yazi') + '-' + pick(v); }
  function src(v, t) { return '/assets/logo/' + ad(v, t) + '.svg'; }

  function svg(o) {
    o = o || {};
    var v = pick(o.version), one = v === 'erkek' || v === 'disi', h = o.height || 40, buyuk = o.tur === 'tam' || o.tur === 'kuleli';
    return '<img class="logo-06urger" src="' + src(v, o.tur) + '" alt="06urger" width="' + Math.round(h * (buyuk ? 1295 / 1150 : one ? 1255 / 541 : 1295 / 595)) + '" height="' + h + '">';
  }

  // SVG'yi çizim yollarına ayırır; tuvalde her boyda keskin kalır
  function load(v, t) {
    v = ad(v, t);
    if (!loading[v]) {
      loading[v] = fetch('/assets/logo/' + v + '.svg').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) {
        var d = new DOMParser().parseFromString(t, 'image/svg+xml'), box = d.documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
        var k = Number((/scale\(([\d.]+)\)/.exec(d.querySelector('g').getAttribute('transform') || '') || [0, 1])[1]);
        parts[v] = { w: box[2], h: box[3], k: k, list: Array.prototype.map.call(d.querySelectorAll('path'), function (p) { return { fill: p.getAttribute('fill'), path: new Path2D(p.getAttribute('d')) }; }) };
      }).catch(function () { delete loading[v]; });
    }
    return loading[v];
  }
  function ready() { return Promise.all(['acik', 'mavi', 'erkek'].map(function (v) { return load(v); })); }

  // Sol üst köşe (x, y), yükseklik h; çizilen genişliği döndürür. Yüklenmediyse çizmez, 0 döner.
  function draw(ctx, x, y, h, o) {
    var p = parts[ad(o && o.version, o && o.tur)], s;
    if (!p) return 0;
    s = h / p.h;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * p.k, s * p.k);
    p.list.forEach(function (q) { ctx.fillStyle = q.fill; ctx.fill(q.path); });
    ctx.restore();
    return p.w * s;
  }

  window.Brand = { svg: svg, src: src, load: load, ready: ready, draw: draw };
})();
