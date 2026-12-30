/* Paylaşım görsellerinin zemini: altı renk ve üç desen. Her mekan hep aynı renkle başlar (kısa adından seçilir), deseni kendi sokaklarıdır.
   Yeni zemin: TON ve ZEMIN'e yaz, sıra seçim düğmelerinin sırasıdır; mekanların başlangıç rengi sıraya bağlıdır, araya ekleme, sona ekle.
   Zemin.boya(ctx, W, H, ad, bolme)  zemini boyar · Zemin.tonlar(ad): { ust, alt } yazı renkleri; "iki" dışında ikisi aynı okunur
   Zemin.desen(ctx, W, H, ad, { zemin, bolme, p, x, y }): sokak desende p mekanı x, y noktasında durur; Zemin.yollar() bitmiş olmalı
   Yol verisi assets/harita.json (OpenStreetMap); desen çizilince görselin altında kaynağı yazar.
   @verir Zemin
   @gerek paylas/tuval */
(function () {
  'use strict';
  var T = Tuval;

  /* ton: o zeminin üstündeki her şeyin rengi. logo: Brand.draw'un zemin adı; cember: dürbün çerçevesinin rengi */
  function ton(bg, koyu, ikinci, logo, cember) {
    var yazi = koyu ? '#FFFEFA' : '#1B1D24';
    return {
      bg: bg,
      koyu: koyu,
      yazi: yazi,
      vurgu: koyu ? '#FFBE3D' : '#0D4E92',
      vurguda: koyu ? '#1B1D24' : '#FFFEFA', // vurgu renginin üstündeki yazı
      ikinci: T.saydam(yazi, ikinci),
      cizgi: T.saydam(yazi, 0.16),
      soluk: T.saydam(yazi, 0.13),
      logo: logo,
      cember: cember
    };
  }
  var TON = {
    mavi: ton('#0D4E92', true, 0.8, 'mavi', 'kehribar'),
    lacivert: ton('#083866', true, 0.8, 'mavi', 'kehribar'),
    kehribar: ton('#FFBE3D', false, 0.78, 'erkek', 'mavi'),
    acik: ton('#F2F0EB', false, 0.74, 'acik', 'kehribar'),
    aksamAlt: ton('#2368B2', true, 0.84, 'mavi', 'kehribar')
  };
  var ZEMIN = {
    mavi: { ad: 'Mavi', ust: 'mavi' },
    lacivert: { ad: 'Lacivert', ust: 'lacivert' },
    kehribar: { ad: 'Kehribar', ust: 'kehribar' },
    acik: { ad: 'Açık', ust: 'acik' },
    aksam: { ad: 'Akşam', ust: 'lacivert', alt: 'aksamAlt' },
    iki: { ad: 'İkiye bölünmüş', ust: 'kehribar', alt: 'mavi' }
  };
  /* akşam: haritadaki suyun mavisine açılır; dipte kehribar denendi, çamurlaşıyor */
  var AKSAM = [
    [0, '#083866'],
    [0.55, '#0D4E92'],
    [1, '#2C74BE']
  ];
  var DESEN = { duz: 'Düz', sokak: 'Sokaklar', isin: 'Işınlar' };
  var BOLME = 0.58; // iki renkli zeminde üst rengin payı; yerleşim başka bir yer verebilir

  function tonlar(ad) {
    var z = ZEMIN[ad] || ZEMIN.mavi;
    return { ust: TON[z.ust], alt: TON[z.alt || z.ust] };
  }
  function css(ad) {
    // seçim düğmesindeki daire
    return ad === 'iki'
      ? 'linear-gradient(' + TON.kehribar.bg + ' 58%,' + TON.mavi.bg + ' 58%)'
      : ad === 'aksam'
        ? 'linear-gradient(' +
          AKSAM.map(function (d) {
            return d[1] + ' ' + d[0] * 100 + '%';
          }).join() +
          ')'
        : tonlar(ad).ust.bg;
  }
  /* kısa adın harflerinden: aynı mekan hep aynı zeminle başlar. Çarpan, listede yan yana duran mekanlar ayrı renge düşsün diye denenerek seçildi */
  function sec(slug) {
    for (var t = 0, i = 0; i < String(slug).length; i++) t = (t * 276 + String(slug).charCodeAt(i)) % 997;
    return Object.keys(ZEMIN)[t % 6];
  }
  function boya(ctx, W, H, ad, bolme) {
    var g;
    if (ad === 'aksam') {
      g = ctx.createLinearGradient(0, 0, 0, H);
      AKSAM.forEach(function (d) {
        g.addColorStop(d[0], d[1]);
      });
      ctx.fillStyle = g;
    } else ctx.fillStyle = tonlar(ad).ust.bg;
    ctx.fillRect(0, 0, W, H);
    if (ad === 'iki') {
      ctx.fillStyle = TON.mavi.bg;
      ctx.fillRect(0, bolme, W, H - bolme);
    }
  }

  /* ---------- sokaklar ----------
     harita.json: k [boylam0, enlem0, x katsayısı, y katsayısı]; yol: dört sınıf, ana yoldan ara sokağa; her çizgi [x, y, dx, dy, …] */
  var harita = null,
    soz = null,
    YOL = [
      [7, 0.2],
      [4.5, 0.15],
      [3, 0.11],
      [2, 0.08]
    ],
    OLCEK = 0.675; // tuvaldeki 540 piksel 1,6 km
  function yollar() {
    if (!soz)
      soz = fetch('/assets/harita.json')
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(function (d) {
          harita = { k: d.k, yol: d.yol.map(sinifla) };
        })
        .catch(function () {
          soz = null; // yol verisi inmezse zemin düz kalır, bir sonraki çizimde yeniden denenir
        });
    return soz;
  }
  function sinifla(l) {
    return l.map(function (c) {
      var n = new Float32Array(c.length),
        x = c[0],
        y = c[1],
        a = x,
        b = y,
        e = x,
        f = y;
      n[0] = x;
      n[1] = y;
      for (var i = 2; i < c.length; i += 2) {
        n[i] = x += c[i];
        n[i + 1] = y += c[i + 1];
        a = Math.min(a, x);
        b = Math.min(b, y);
        e = Math.max(e, x);
        f = Math.max(f, y);
      }
      return { n: n, k: [a, b, e, f] };
    });
  }
  /* mekanın haritadaki şubeleri; konumu bilinmeyen şube sayılmaz */
  function subeler(p) {
    return ((p && p.branches) || []).filter(function (b) {
      return Number(b.lat) && Number(b.lng);
    });
  }
  function sokakVar(p) {
    return subeler(p).length > 0;
  }
  var saklanan = {},
    sirada = []; // son çizilen birkaç desen: yazı değişirken yollar yeniden çizilmez
  function sokak(W, H, p, x0, y0, renk) {
    var ad = [W, H, p.slug, x0, y0, renk].join();
    if (saklanan[ad]) return saklanan[ad];
    var c = T.yeni(W, H),
      ctx = c.getContext('2d'),
      s = subeler(p)[0],
      bx = (s.lng - harita.k[0]) * harita.k[2],
      by = (harita.k[1] - s.lat) * harita.k[3],
      sol = bx - x0 / OLCEK - 10,
      ust = by - y0 / OLCEK - 10,
      sag = bx + (W - x0) / OLCEK + 10,
      alt = by + (H - y0) / OLCEK + 10;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = renk;
    // ara sokaktan ana yola: kalın yol altındakini siler, üst üste binen çizgi koyulaşmaz
    for (var i = 3; i >= 0; i--) {
      ctx.beginPath();
      harita.yol[i].forEach(function (l) {
        if (l.k[2] < sol || l.k[0] > sag || l.k[3] < ust || l.k[1] > alt) return;
        ctx.moveTo(x0 + (l.n[0] - bx) * OLCEK, y0 + (l.n[1] - by) * OLCEK);
        for (var j = 2; j < l.n.length; j += 2) ctx.lineTo(x0 + (l.n[j] - bx) * OLCEK, y0 + (l.n[j + 1] - by) * OLCEK);
      });
      ctx.lineWidth = YOL[i][0];
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = YOL[i][1];
      ctx.stroke();
    }
    saklanan[ad] = c;
    sirada.push(ad);
    if (sirada.length > 4) delete saklanan[sirada.shift()];
    return c;
  }
  /* aynı görselin içine düşen öteki şubeler: [[x, y], …] */
  function digerSubeler(W, H, p, x0, y0) {
    var l = subeler(p),
      s = l[0];
    return !s || !harita
      ? []
      : l
          .slice(1)
          .map(function (b) {
            return [x0 + (b.lng - s.lng) * harita.k[2] * OLCEK, y0 - (b.lat - s.lat) * harita.k[3] * OLCEK];
          })
          .filter(function (n) {
            return n[0] > 0 && n[0] < W && n[1] > 0 && n[1] < H;
          });
  }

  /* ---------- ışınlar: 404 sayfasındaki gibi, sağ altta bir noktadan yayılır; sekizde biri vurgu renginde ---------- */
  function isin(ctx, W, H, t) {
    var x = W * 0.8,
      y = H * 0.875,
      r = Math.hypot(W, H);
    for (var i = 0; i < 32; i++) {
      var a = (i * Math.PI) / 16;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      ctx.lineTo(x + r * Math.cos(a + Math.PI / 32), y + r * Math.sin(a + Math.PI / 32));
      ctx.closePath();
      ctx.fillStyle = i % 8 === 5 ? T.saydam(t.vurgu, t.koyu ? 0.2 : 0.12) : T.saydam(t.yazi, i % 2 ? 0.09 : 0.05);
      ctx.fill();
    }
  }

  /* çizilen deseni döndürür: sokak istenip yol verisi ya da konum yoksa 'duz' */
  function desen(ctx, W, H, ad, o) {
    var t = tonlar(o.zemin).ust;
    if (ad === 'sokak' && (!harita || !sokakVar(o.p))) ad = 'duz';
    if (ad === 'duz') return ad;
    ctx.save();
    if (o.zemin === 'iki') {
      ctx.beginPath();
      ctx.rect(0, 0, W, o.bolme);
      ctx.clip();
    }
    if (ad === 'sokak') ctx.drawImage(sokak(W, H, o.p, o.x, o.y, t.yazi), 0, 0);
    else isin(ctx, W, H, t);
    ctx.restore();
    return ad;
  }

  window.Zemin = {
    ZEMIN: ZEMIN,
    DESEN: DESEN,
    BOLME: BOLME,
    tonlar: tonlar,
    css: css,
    sec: sec,
    boya: boya,
    desen: desen,
    yollar: yollar,
    sokakVar: sokakVar,
    digerSubeler: digerSubeler
  };
})();
