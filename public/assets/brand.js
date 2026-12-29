/* 06urger logosu. Ana logo dürbün amblem: Brand.amblem({ height, koyu }). Aşağıdaki kuleli yazı logosu paylaşım görsellerinde kullanılır.
   Çizimin tek kaynağı /assets/logo/*.svg dosyalarıdır; burada yalnızca sayfaya ya da tuvale yerleştirilir.
   Sürümler: acik (açık zemin), mavi (mavi zemin), koyu (koyu zemin), erkek (tek renk koyu), disi (tek renk beyaz).
   Türler: yazi (yalnızca yazı), tam, kuleli, amblem (dürbün ve ad; yalnızca tuvalde). Tür verilmezse yazi.
   Sayfada: Brand.svg({ height, version, tur }). Tuvalde: Brand.ready() bitince Brand.draw(ctx, x, y, h, { version });
   öteki türler için önce Brand.load(version, tur), sonra Brand.draw(ctx, x, y, h, { version, tur }). */
(function () {
  'use strict';
  var VERSIONS = ['acik', 'mavi', 'koyu', 'erkek', 'disi'], TUR = ['yazi', 'tam', 'kuleli'], parts = {}, loading = {}, foto = null;
  var AMBLEM = '/assets/logo/amblem-tek-parca.webp', RENK = { acik: '#0D4E92', mavi: '#FFFEFA', koyu: '#FFFEFA', erkek: '#1B1D24', disi: '#FFFEFA' }; // tür 'amblem': resim, yanında ad
  function pick(v) { return VERSIONS.indexOf(v) >= 0 ? v : 'acik'; }
  function ad(v, t) { return (TUR.indexOf(t) >= 0 ? t : 'yazi') + '-' + pick(v); }
  function src(v, t) { return t === 'amblem' ? AMBLEM : '/assets/logo/' + ad(v, t) + '.svg'; }

  function svg(o) {
    o = o || {};
    var v = pick(o.version), one = v === 'erkek' || v === 'disi', h = o.height || 40, buyuk = o.tur === 'tam' || o.tur === 'kuleli';
    return '<img class="logo-06urger" src="' + src(v, o.tur) + '" alt="06urger" width="' + Math.round(h * (buyuk ? 1295 / 1150 : one ? 1255 / 541 : 1295 / 595)) + '" height="' + h + '">';
  }

  /* sitenin ana logosu: dürbün amblem, altında ad (stil temel.css'te). height: amblemin boyu, koyu: mavi zemin */
  function amblem(o) { o = o || {}; return '<span class="amblem' + (o.koyu ? ' koyu' : '') + '" role="img" aria-label="06urger" style="--l:' + (o.height || 110) + 'px"><img src="/assets/logo/amblem-tek-parca.webp" alt="" width="647" height="420"><b aria-hidden="true">06urger</b></span>'; }

  // SVG'yi çizim yollarına ayırır; tuvalde her boyda keskin kalır
  function load(v, t) {
    if (t === 'amblem') return loading.amblem || (loading.amblem = new Promise(function (r) { var i = new Image(); i.onload = function () { foto = i; r(); }; i.onerror = function () { delete loading.amblem; r(); }; i.src = AMBLEM; }));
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
    if (o && o.tur === 'amblem') {
      if (!foto) return 0; var en = h * foto.width / foto.height;
      ctx.save(); ctx.drawImage(foto, x, y, en, h); ctx.font = '400 ' + (h * 0.3) + 'px Gloock'; ctx.fillStyle = RENK[pick(o.version)]; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = (h * -0.0075) + 'px';
      ctx.fillText('06urger', x + en + h * 0.1, y + h * 0.6); en += h * 0.1 + ctx.measureText('06urger').width; ctx.restore(); return en;
    }
    var p = parts[ad(o && o.version, o && o.tur)], s;
    if (!p) return 0;
    s = h / p.h;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * p.k, s * p.k);
    p.list.forEach(function (q) { ctx.fillStyle = q.fill; ctx.fill(q.path); });
    ctx.restore();
    return p.w * s;
  }

  window.Brand = { amblem: amblem, svg: svg, src: src, load: load, ready: ready, draw: draw };
})();
