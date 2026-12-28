/* 06urger haritası: yollar OpenStreetMap verisinden (harita.json, ODbL), iğneler mekanların Google Haritalar konumundan.
   Kural sloganın kendisi: puanı yüksek olan daha uzaktan görünür. Uzakta yalnızca en iyilerin adı yazar, yaklaştıkça diğerleri çıkar.
   window.Harita.kur({kutu, tuval, yerler, ac}) -> Promise<{odakla(slug, sube), yakinlas(kat)}> */
(function () {
  'use strict';
  var RENK = { zemin: '#0D4E92', su: '#2C74BE', park: '#125AA3', yol: ['rgba(255,254,250,.62)', 'rgba(255,254,250,.40)', 'rgba(255,254,250,.25)', 'rgba(255,254,250,.15)'], yer: 'rgba(255,254,250,.74)', igne: '#FFBE3D', murekkep: '#1B1D24', sut: '#FFFEFA' };
  function sinir(x, a, b) { return x < a ? a : x > b ? b : x; }
  function puan(n) { return Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function yolYap(L, kapali) { // [x, y, dx, dy, dx, dy...]
    var p = new Path2D(); L.forEach(function (d) { var x = d[0], y = d[1], i; p.moveTo(x, y); for (i = 2; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; p.lineTo(x, y); } if (kapali) p.closePath(); }); return p;
  }

  function kur(o) {
    return Promise.all([fetch('/assets/harita.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), document.fonts.load('400 16px Gloock', 'Aş1').catch(function () {}), document.fonts.load('600 16px Newsreader', 'Aş1').catch(function () {})]).then(function (y) {
      var V = y[0], K = V.k, tuval = o.tuval, c = tuval.getContext('2d'), yol = V.yol.map(function (l) { return yolYap(l); }), su = yolYap(V.su, true), park = yolYap(V.park, true);
      var pmax = Math.max.apply(null, o.yerler.map(function (p) { return p.total; })), pmin = Math.min.apply(null, o.yerler.map(function (p) { return p.total; }));
      var igne = [];
      o.yerler.forEach(function (p) { (p.branches || []).forEach(function (b, i) { if (typeof b.lat === 'number' && typeof b.lng === 'number') igne.push({ p: p, b: b, i: i, x: (b.lng - K[0]) * K[2], y: (K[1] - b.lat) * K[3], t: Math.pow((p.total - pmin) / Math.max(pmax - pmin, 1), 1.6), k: 0 }); }); });
      igne.sort(function (a, b) { return b.p.total - a.p.total || a.i - b.i; });
      if (!igne.length) throw new Error('konum yok');
      var W = 1, H = 1, dpr = 1, G = { x: K[4] / 2, y: K[5] / 2, s: 0.05 }, enAz = 0.02, EN = 0.95, anim = null, bekle = false, uzerinde = null, giris = 0, girisT = 0, kutular = [], ILK = 0.05;

      function sahne() { // bütün iğneleri alan ilk bakış; başlığın altı boş kalır
        var xs = igne.map(function (n) { return n.x; }).sort(function (a, b) { return a - b; }), ys = igne.map(function (n) { return n.y; }).sort(function (a, b) { return a - b; });
        var x0 = xs[0], x1 = xs[xs.length - 1], y0 = ys[0], y1 = ys[ys.length - 1], kb = W < 700 ? 30 : 60, s = Math.min((W - 2 * kb) / (x1 - x0), (H - 2 * kb - 10) / (y1 - y0));
        enAz = s * 0.72; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: s };
      }
      function boyut(ilk) {
        var r = tuval.getBoundingClientRect(), oran = r.width / Math.max(W, 1); W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2); tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
        var g = sahne(); ILK = g.s; if (ilk) G = g; else G.s = sinir(G.s * (oran || 1), enAz, EN); iste();
      }
      function sinirla(g) { g.s = sinir(g.s, enAz, EN); g.x = sinir(g.x, K[4] * 0.12, K[4] * 0.88); g.y = sinir(g.y, K[5] * 0.12, K[5] * 0.88); return g; }
      function ex(X) { return (X - G.x) * G.s + W / 2; } function ey(Y) { return (Y - G.y) * G.s + H / 2; }
      function iste() { if (!bekle) { bekle = true; requestAnimationFrame(ciz); } }
      function carpisir(L, a) { for (var i = 0; i < L.length; i++) { var b = L[i]; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) return true; } return false; }

      function ciz(ms) {
        bekle = false; var s = G.s, dk = false, i;
        if (anim) { var k = sinir((ms - anim.t0) / anim.sure, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; G.s = s = anim.a.s * Math.pow(anim.b.s / anim.a.s, e); var u = Math.abs(anim.b.s - anim.a.s) < 1e-6 ? e : (1 / anim.a.s - 1 / s) / (1 / anim.a.s - 1 / anim.b.s); G.x = anim.a.x + (anim.b.x - anim.a.x) * u; G.y = anim.a.y + (anim.b.y - anim.a.y) * u; if (k >= 1) { var son = anim.son; anim = null; if (son) son(); } else dk = true; }
        if (girisT && giris < 1) { giris = sinir((ms - girisT) / 1500, 0, 1); dk = true; }
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = RENK.zemin; c.fillRect(0, 0, W, H);
        c.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - G.x * s), dpr * (H / 2 - G.y * s)); c.lineJoin = c.lineCap = 'round';
        c.fillStyle = RENK.park; c.fill(park); c.fillStyle = RENK.su; c.fill(su);
        var kalin = Math.pow(s / 0.05, 0.42); [1, 0.85, 1.15, 1.75].forEach(function (w, j) { var n = 3 - j; if (n === 3 && s < 0.075) return; c.strokeStyle = RENK.yol[n]; c.lineWidth = w * kalin / s; c.stroke(yol[n]); });
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textBaseline = 'middle';

        // iğneler: önce yer ayrılır (en iyiden başlayarak), sonra tersten çizilir ki en iyi en üstte kalsın
        var dolu = [], yazi = [], buyu = Math.pow(sinir(s / 0.06, 0.6, 6), 0.22), esik = 12 * Math.pow(s / ILK, 1.55); // esik: bu uzaklıktan adı okunan son sıra
        for (i = 0; i < igne.length; i++) {
          var n = igne[i]; n.X = ex(n.x); n.Y = ey(n.y); n.gor = giris >= 1 ? 1 : sinir((giris * 1.5 - i / igne.length) / 0.5, 0, 1); n.r = (6.5 + 11 * n.t) * buyu * (n === uzerinde ? 1.12 : 1);
          n.ic = n.X > -40 && n.X < W + 40 && n.Y > -40 && n.Y < H + 40; n.ad = null; if (!n.ic) continue;
          n.ezik = carpisir(dolu, [n.X - n.r * 0.55, n.Y - n.r * 0.55, n.X + n.r * 0.55, n.Y + n.r * 0.55]); // üstüne daha iyi biri oturmuşsa küçük nokta olur
          if (n.p.rank > esik && n !== uzerinde) n.ezik = true; if (n.ezik) n.r = Math.min(n.r, 5); dolu.push([n.X - n.r * 0.8, n.Y - n.r * 0.8, n.X + n.r * 0.8, n.Y + n.r * 0.8]);
        }
        kutular = dolu.slice();
        for (i = 0; i < igne.length; i++) {
          n = igne[i]; if (!n.ic || (n.ezik && n !== uzerinde)) continue; var b = 14.5 + 7.5 * n.t; c.font = '400 ' + b + 'px Gloock'; var en = c.measureText(n.p.name).width, h = b * 0.72, aday = [[n.X + n.r + 6, 1], [n.X - n.r - 6 - en, -1]];
          for (var j = 0; j < 2; j++) { var q = [aday[j][0] - 2, n.Y - h, aday[j][0] + en + 2, n.Y + h]; if (q[2] > W - 4 || q[0] < 4) continue; var baska = kutular.filter(function (z, zi) { return !(Math.abs((z[0] + z[2]) / 2 - n.X) < 0.5 && Math.abs((z[1] + z[3]) / 2 - n.Y) < 0.5); }); if (n === uzerinde || (!carpisir(baska, q) && !carpisir(yazi, q))) { n.ad = [aday[j][0], b]; yazi.push(q); break; } }
        }
        // semt adları: iğne ve mekan adlarına değmeyenler
        var yerK = []; c.textAlign = 'center'; c.fillStyle = RENK.yer;
        V.ad.forEach(function (a) {
          if (a[3] === 2 && s < 0.085 || a[3] === 3 && s < 0.19) return; var X = ex(a[1]), Y = ey(a[2]), b = (a[3] === 1 ? 15 : 14) * Math.pow(buyu, 0.5); if (X < -60 || X > W + 60 || Y < -20 || Y > H + 20) return;
          c.font = '600 ' + b + 'px Newsreader'; var e2 = c.measureText(a[0]).width / 2 + 5, q = [X - e2, Y - b * 0.62, X + e2, Y + b * 0.62]; if (carpisir(yazi, q) || carpisir(kutular, q) || carpisir(yerK, q)) return; yerK.push(q); c.fillText(a[0], X, Y);
        });
        c.textAlign = 'left';
        for (i = igne.length - 1; i >= 0; i--) if (igne[i] !== uzerinde) igneCiz(igne[i]);
        if (uzerinde) igneCiz(uzerinde);
        if (dk) iste();
      }
      function igneCiz(n) {
        if (!n.ic || n.gor <= 0) return; var r = n.r * (n.gor < 1 ? 1 - Math.pow(1 - n.gor, 3) : 1), ust = n === uzerinde;
        c.beginPath(); c.arc(n.X, n.Y, r + 1.6, 0, 7); c.fillStyle = RENK.zemin; c.fill(); c.beginPath(); c.arc(n.X, n.Y, r, 0, 7); c.fillStyle = ust ? RENK.sut : RENK.igne; c.fill();
        if (n.r >= 10 && n.gor > 0.6) { c.fillStyle = RENK.murekkep; c.font = '400 ' + (n.r * (n.p.rank > 9 ? 0.92 : 1.08)).toFixed(1) + 'px Gloock'; c.textAlign = 'center'; c.fillText(n.p.rank, n.X, n.Y + n.r * 0.06); c.textAlign = 'left'; }
        if (n.ad && n.gor > 0.75) {
          c.font = '400 ' + n.ad[1] + 'px Gloock'; c.lineWidth = 4; c.strokeStyle = RENK.zemin; c.lineJoin = 'round'; c.strokeText(n.p.name, n.ad[0], n.Y + 1); c.fillStyle = ust ? RENK.igne : RENK.sut; c.fillText(n.p.name, n.ad[0], n.Y + 1);
          if (ust) { var alt = puan(n.p.total) + ' puan' + (n.b.name && n.p.branches.length > 1 ? ' · ' + n.b.name : ''); c.font = '600 15px Newsreader'; var y2 = n.Y + n.ad[1] * 0.72 + 10, x2 = Math.min(n.ad[0], W - c.measureText(alt).width - 8); c.strokeText(alt, x2, y2); c.fillStyle = RENK.sut; c.fillText(alt, x2, y2); }
        }
      }
      function git(b, sure, son) { b = sinirla({ x: b.x, y: b.y, s: b.s }); anim = { a: { x: G.x, y: G.y, s: G.s }, b: b, t0: performance.now(), sure: sure || 420, son: son }; iste(); }
      function kat(f, X, Y) { var s = sinir(G.s * f, enAz, EN); X = X == null ? W / 2 : X; Y = Y == null ? H / 2 : Y; var wx = G.x + (X - W / 2) / G.s, wy = G.y + (Y - H / 2) / G.s; return { s: s, x: wx - (X - W / 2) / s, y: wy - (Y - H / 2) / s }; }
      function bul(X, Y, pay) { var en = null, ed = 1e9; igne.forEach(function (n) { if (!n.ic) return; var d = Math.hypot(n.X - X, n.Y - Y) - n.r; if (d < pay && d < ed - 0.5) { ed = d; en = n; } if (n.ad && !en) { c.font = '400 ' + n.ad[1] + 'px Gloock'; var w = c.measureText(n.p.name).width; if (X > n.ad[0] - 3 && X < n.ad[0] + w + 3 && Math.abs(Y - n.Y) < n.ad[1] * 0.7) { en = n; ed = 0; } } }); return en; }

      // sürükle, iki parmakla yakınlaştır, Ctrl + tekerlek; tek parmakla dikey hareket sayfayı kaydırır
      var parmak = {}, son = null, tasindi = 0;
      function noktalar() { return Object.keys(parmak).map(function (k) { return parmak[k]; }); }
      function yer(e) { var r = tuval.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function ozet() { var n = noktalar(); return n.length > 1 ? { x: (n[0].x + n[1].x) / 2, y: (n[0].y + n[1].y) / 2, d: Math.hypot(n[0].x - n[1].x, n[0].y - n[1].y) } : n.length ? { x: n[0].x, y: n[0].y, d: 0 } : null; }
      tuval.addEventListener('pointerdown', function (e) { if (e.button > 0) return; parmak[e.pointerId] = yer(e); if (noktalar().length === 1) tasindi = 0; son = ozet(); anim = null; try { tuval.setPointerCapture(e.pointerId); } catch (x) {} });
      tuval.addEventListener('pointermove', function (e) {
        var p = yer(e); if (!parmak[e.pointerId]) { if (e.pointerType === 'mouse') { var u = bul(p.x, p.y, 4); if (u !== uzerinde) { uzerinde = u; tuval.style.cursor = u ? 'pointer' : 'grab'; iste(); } } return; }
        parmak[e.pointerId] = p; var z = ozet(); if (!son) { son = z; return; } tasindi += Math.hypot(z.x - son.x, z.y - son.y); if (tasindi > 5 || z.d) { var g = z.d && son.d ? kat(z.d / son.d, son.x, son.y) : { s: G.s, x: G.x, y: G.y }; g.x -= (z.x - son.x) / g.s; g.y -= (z.y - son.y) / g.s; G = sinirla(g); if (uzerinde) uzerinde = null; tuval.style.cursor = 'grabbing'; iste(); } son = z;
      });
      function birak(e, iptal) { if (!parmak[e.pointerId]) return; var p = parmak[e.pointerId]; delete parmak[e.pointerId]; son = ozet(); if (noktalar().length) { tasindi = 99; return; } tuval.style.cursor = 'grab'; if (!iptal && tasindi <= 5) { var n = bul(p.x, p.y, e.pointerType === 'mouse' ? 4 : 12); if (n) o.ac(n.p.slug); } }
      tuval.addEventListener('pointerup', function (e) { birak(e); }); tuval.addEventListener('pointercancel', function (e) { birak(e, true); });
      tuval.addEventListener('pointerleave', function () { if (uzerinde && !noktalar().length) { uzerinde = null; iste(); } });
      tuval.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); var p = yer(e); anim = null; G = sinirla(kat(Math.exp(-sinir(e.deltaY, -60, 60) * 0.011), p.x, p.y)); iste(); }, { passive: false });
      tuval.addEventListener('dblclick', function (e) { var p = yer(e); if (!bul(p.x, p.y, 4)) git(kat(2.2, p.x, p.y)); });
      tuval.style.cursor = 'grab';

      boyut(true); var eski = 0; new ResizeObserver(function () { var r = tuval.getBoundingClientRect(); if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) boyut(Math.abs(r.width - W) > 200); }).observe(tuval);
      var goz = new IntersectionObserver(function (g) { if (g[0].isIntersecting) { goz.disconnect(); girisT = performance.now(); iste(); } }, { threshold: 0.25 }); goz.observe(tuval);
      return {
        yakinlas: function (f) { git(kat(f), 380); },
        odakla: function (slug, sube) { var n = igne.filter(function (q) { return q.p.slug === slug && (sube == null || q.i === sube); })[0]; if (!n) return false; giris = 1; uzerinde = n; git({ x: n.x, y: n.y, s: Math.max(G.s, 0.26) }, 1100, function () { uzerinde = n; }); return true; },
        durum: function () { return { x: G.x, y: G.y, s: G.s, W: W, H: H, igne: igne.map(function (n) { return { slug: n.p.slug, x: n.X, y: n.Y, r: n.r, ad: !!n.ad }; }) }; }
      };
    });
  }
  window.Harita = { kur: kur };
})();
