/* Paylaşım görsellerinin tuval yardımcıları: yazı ölçme ve bölme, resim yükleme, mekan plakası, burger dokulu çubuk, AI ve Tattık etiketi, dürbün çerçevesi, fotoğraf yerleştirme.
   Hiçbiri yerleşimi bilmez (o cards.js ve yatay.js), zemini de bilmez (zemin.js). Renkler hep dışarıdan gelir: ton (bkz. zemin.js).
   Yazı boyları ctx.font içindeki değerdir; Gloock bunun 1,25 katı büyük çizilir (jeton.css, size-adjust).
   @verir Tuval
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';
  var BASLIK = 'Gloock, Georgia, serif',
    METIN = 'Newsreader, Georgia, serif',
    sinir = Ortak.sinir;

  function yeni(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  /* '#0D4E92', .8 → rgba(13,78,146,.8) */
  function saydam(renk, a) {
    var n = parseInt(renk.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---------- yazı ---------- */
  function bas(ctx, boy) {
    ctx.font = '400 ' + boy + 'px ' + BASLIK;
  }
  function metin(ctx, boy, kalin) {
    ctx.font = (kalin || 500) + ' ' + boy + 'px ' + METIN;
  }
  function yaz(ctx, s, x, y, renk, hiza) {
    ctx.fillStyle = renk;
    ctx.textAlign = hiza || 'left';
    ctx.fillText(s, x, y);
    ctx.textAlign = 'left';
  }
  function en(ctx, s) {
    return ctx.measureText(s).width;
  }
  /* harflerin taban çizgisinden yukarısı */
  function boy(ctx, s) {
    return ctx.measureText(s || 'H').actualBoundingBoxAscent;
  }
  function kes(ctx, s, enCok) {
    if (en(ctx, s) <= enCok) return s;
    while (s.length > 1 && en(ctx, s + '…') > enCok) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '…';
  }
  function bol(ctx, s, enCok) {
    var out = [],
      son = '';
    String(s)
      .split(/\s+/)
      .filter(Boolean)
      .forEach(function (k) {
        var t = son ? son + ' ' + k : k;
        if (!son || en(ctx, t) <= enCok) son = t;
        else {
          out.push(son);
          son = k;
        }
      });
    if (son) out.push(son);
    return out;
  }
  function sigar(ctx, l, enCok) {
    return l.every(function (x) {
      return en(ctx, x) <= enCok;
    });
  }
  /* satırları eşitler: son satırda tek kelime kalmaz */
  function esit(ctx, s, enCok) {
    var l = bol(ctx, s, enCok),
      n = l.length,
      t;
    if (n < 2) return l;
    for (enCok -= 6; enCok > 60 && (t = bol(ctx, s, enCok)).length === n && sigar(ctx, t, enCok); enCok -= 6) l = t;
    return l;
  }
  /* en çok n satıra sığan en büyük boy; en küçükte de sığmazsa son satır … ile kesilir (tasti: true) */
  function sigdir(ctx, s, enBuyuk, enKucuk, w, n) {
    var b, l;
    for (b = enBuyuk; b >= enKucuk; b -= 2) {
      bas(ctx, b);
      l = bol(ctx, s, w);
      if (l.length <= n && sigar(ctx, l, w)) return { boy: b, satir: n > 1 ? esit(ctx, s, w) : l };
    }
    bas(ctx, enKucuk);
    l = bol(ctx, s, w);
    if (l.length > n) l = l.slice(0, n - 1).concat(l.slice(n - 1).join(' '));
    return {
      boy: enKucuk,
      tasti: true,
      satir: l.map(function (x) {
        return kes(ctx, x, w);
      })
    };
  }
  /* mekan ve hamburger adı: önce tek satırda küçülür, çok küçülecekse iki satıra iner */
  function adSigdir(ctx, s, enBuyuk, enKucuk, w, tek) {
    var f = sigdir(ctx, s, enBuyuk, Math.max(enKucuk, Math.round(enBuyuk * 0.7)), w, 1);
    if (!f.tasti) return f;
    return sigdir(ctx, s, tek ? enBuyuk : Math.round(enBuyuk * 0.8), enKucuk, w, tek ? 1 : 2);
  }

  /* ---------- resim ---------- */
  var resimler = {};
  /* resmi bir kez indirir; açılamazsa null verir, görsel onsuz çizilir */
  function resim(adres) {
    if (!resimler[adres])
      resimler[adres] = new Promise(function (bitti) {
        var i = new Image();
        i.onload = function () {
          resimler[adres].hazir = i;
          bitti(i);
        };
        i.onerror = function () {
          delete resimler[adres];
          bitti(null);
        };
        i.src = adres;
      });
    return resimler[adres];
  }
  function hazir(adres) {
    return (resimler[adres] && resimler[adres].hazir) || null;
  }

  /* ---------- şekiller ---------- */
  function kutu(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /* etiketlerin kesik köşesi */
  function kesik(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }
  function cizgi(ctx, x1, y1, x2, y2, renk, kalin) {
    ctx.strokeStyle = renk;
    ctx.lineWidth = kalin || 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /* ---------- etiketler: sitedeki .et-ai ve .s-tat ---------- */
  function etiketEni(ctx, s, z) {
    metin(ctx, z, 700);
    return Math.round(en(ctx, s) + z * 0.86);
  }
  /* x sol kenar, y yanındaki yazının taban çizgisi; çizilen eni döndürür */
  function etiketAI(ctx, x, y, z, renk) {
    var w = etiketEni(ctx, 'AI', z),
      h = Math.round(z * 1.3),
      k = Math.max(1.5, z * 0.075),
      ust = Math.round(y - z * 0.98);
    ctx.strokeStyle = renk;
    ctx.lineWidth = k;
    ctx.lineJoin = 'miter';
    kesik(ctx, x + k / 2, ust + k / 2, w - k, h - k, z * 0.27);
    ctx.stroke();
    metin(ctx, z, 700);
    yaz(ctx, 'AI', x + w / 2, y, renk, 'center');
    return w;
  }
  function etiketTattik(ctx, x, y, z, dolgu, yazi) {
    var w = etiketEni(ctx, 'Tattık', z);
    ctx.fillStyle = dolgu;
    kesik(ctx, x, Math.round(y - z * 1.02), w, Math.round(z * 1.4), z * 0.27);
    ctx.fill();
    yaz(ctx, 'Tattık', x + w / 2, y, yazi, 'center');
    return w;
  }

  /* ---------- mekanın plakası: sitedeki .pul ----------
     Logo 560 x 320 tuvalde yerleştirilmiş gelir (Veri.logoYolu); burada büyütülmez, boyanmaz, kesilmez. Logosu olmayan mekanda baş harfi durur. */
  function plakaResmi(p) {
    return p && p.logo ? Veri.logoYolu(p) : '';
  }
  function plaka(ctx, p, x, y, w, h, ton) {
    var i = plakaResmi(p) && hazir(plakaResmi(p)),
      ince = Math.max(1.5, h / 90);
    ctx.save();
    kutu(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = i && p.logo === 'koyu' ? '#1B1D24' : '#FFFEFA';
    ctx.fill();
    ctx.clip();
    if (i) {
      // panelden yüklenen logo başka oranda olsa da uzamaz: sığdırılır, ortalanır
      var k = Math.min(w / i.width, h / i.height);
      ctx.drawImage(i, x + (w - i.width * k) / 2, y + (h - i.height * k) / 2, i.width * k, i.height * k);
    } else {
      bas(ctx, h * 0.42);
      yaz(ctx, String(p.name || '?').charAt(0), x + w / 2, y + h / 2 + boy(ctx) / 2, '#0D4E92', 'center');
    }
    ctx.restore();
    kutu(ctx, x + ince / 2, y + ince / 2, w - ince, h - ince, h / 2);
    ctx.strokeStyle = ton.koyu ? 'rgba(255,254,250,.22)' : 'rgba(27,29,36,.12)';
    ctx.lineWidth = ince;
    ctx.stroke();
  }

  /* ---------- burger dokulu çubuk: sitedeki .s-cubuk ----------
     parcalar: [[kriter, 0..1 arası pay]]; o.tam: parçalar çubuğu doldurur (imza şeridi); o.duz: uçları köşeli; o.kay: doku her satırda başka yerinden başlar */
  var DOKU = '/assets/img/cubuk-3.webp';
  function cubuk(ctx, x, y, w, h, parcalar, ton, o) {
    o = o || {};
    parcalar = parcalar.filter(function (p) {
      return p[1] > 0;
    });
    var im = hazir(DOKU),
      toplam = parcalar.reduce(function (t, p) {
        return t + p[1];
      }, 0),
      kat = o.tam && toplam ? 1 / toplam : 1,
      ara = Math.max(2, Math.round(h * 0.16)),
      k = h / 44,
      son = x,
      bitis = x + w * Math.min(1, toplam * kat),
      g;
    ctx.save();
    if (o.duz) {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
    } else kutu(ctx, x, y, w, h, h / 2);
    ctx.clip();
    if (bitis < x + w) {
      // boş kalan yol; son parçanın yuvarlak ucunun arkasından başlar
      ctx.fillStyle = ton.soluk;
      ctx.fillRect(Math.max(x, bitis - h / 2), y, x + w - bitis + h, h);
    }
    parcalar.forEach(function (p, i) {
      var len = Math.min(w * p[1] * kat, x + w - son),
        ucta = i === parcalar.length - 1,
        dolu = Math.max(2, len - (ucta ? 0 : ara)), // aralarda zemin görünür
        sira = Veri.doku(p[0], i),
        bas0 = ((o.kay || 0) * 97) % 500,
        dx = 0,
        n;
      ctx.save();
      if (ucta && !o.duz) kutu(ctx, son - h, y, dolu + h, h, h / 2);
      else {
        ctx.beginPath();
        ctx.rect(son, y, dolu, h);
      }
      ctx.clip();
      ctx.fillStyle = '#5B2A1C';
      ctx.fillRect(son, y, dolu, h);
      while (im && dx < dolu) {
        n = Math.min((1024 - bas0) * k, dolu - dx);
        ctx.drawImage(im, bas0, sira * 60 + 8, Math.max(1, n / k), 44, son + dx, y, n + 0.5, h);
        dx += n;
        bas0 = 0;
      }
      g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(255,255,255,.2)');
      g.addColorStop(0.45, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(27,29,36,.16)');
      ctx.fillStyle = g;
      ctx.fillRect(son, y, dolu, h);
      ctx.restore();
      son += len;
    });
    ctx.restore();
  }

  /* ---------- fotoğraf ----------
     f: { resim, x, y, z } · x, y ortaya gelen noktanın fotoğraftaki yeri (0..1), z yakınlık (1: çerçeveyi tam doldurur). Oranla tutulur: biçim değişince de doğru kalır */
  function fotoYeri(f, w, h) {
    var k = Math.max(w / f.resim.width, h / f.resim.height) * (f.z || 1),
      bw = f.resim.width * k,
      bh = f.resim.height * k;
    return { k: k, x: sinir(w / 2 - f.x * bw, w - bw, 0), y: sinir(h / 2 - f.y * bh, h - bh, 0), w: bw, h: bh };
  }
  /* geçerli yolun (clip) içine, x, y, w, h çerçevesini dolduracak biçimde; f.isik -0,2..0,2 */
  function fotoCiz(ctx, f, x, y, w, h) {
    var r = fotoYeri(f, w, h);
    ctx.drawImage(f.resim, x + r.x, y + r.y, r.w, r.h);
    if (!f.isik) return;
    // ışık: orta tonlar açılır ya da koyulur, siyah ve beyaz yerinde kalır
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = saydam(f.isik > 0 ? '#FFFFFF' : '#000000', sinir(Math.abs(f.isik) * 3.4, 0, 1));
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  /* zemini saydam resim (kesilmiş hamburger): çerçevesiz, altında temas gölgesiyle durur; taban: burgerin oturduğu y */
  function duranCiz(ctx, resim_, kes_, x, taban, w, h, z) {
    var k = Math.min(w / kes_[2], h / kes_[3]) * (z || 1),
      bw = kes_[2] * k,
      bh = kes_[3] * k;
    temas(ctx, x, taban - bh * 0.02, bw * 0.86, 0.34);
    ctx.drawImage(resim_, kes_[0], kes_[1], kes_[2], kes_[3], x - bw / 2, taban - bh, bw, bh);
  }
  function temas(ctx, x, y, w, koyu) {
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, 'rgba(2,14,32,' + koyu * 1.5 + ')');
    g.addColorStop(0.45, 'rgba(2,14,32,' + koyu + ')');
    g.addColorStop(1, 'rgba(2,14,32,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.13);
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -w / 2, w, w);
    ctx.restore();
  }

  /* ---------- dürbün çerçevesi: logodaki 06'nın iki halkası, kalın yuvarlak kenarıyla ----------
     Her noktanın iki daireye uzaklığından hesaplanır (halkanın yuvarlaklığı ve ışığı buradan gelir); bir kez çizilir, saklanır.
     R halkanın yarıçapı, merkezler ortanın ± 0,76 R yanında, kenar 0,155 R kalın. Dönen: { w, h, cerceve, ic, kenar, golge } hepsi aynı boyda tuval */
  var durbunler = {};
  function adimla(a, b, x) {
    x = sinir((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  }
  function durbun(R, renk) {
    var ad = R + renk;
    if (durbunler[ad]) return durbunler[ad];
    var m = Math.round(R * 0.4),
      w = Math.round(2 * R * 1.76) + 2 * m,
      h = 2 * R + 2 * m,
      cx = w / 2,
      cy = h / 2,
      kal = 0.155 * R,
      yum = 0.1 * R,
      d = new Float32Array(w * h),
      renkler =
        renk === 'mavi'
          ? [
              [6, 43, 80],
              [27, 98, 174],
              [141, 188, 235]
            ]
          : [
              [138, 82, 7],
              [255, 190, 61],
              [255, 227, 160]
            ],
      L = [-0.38, -0.8, 0.52],
      l = Math.hypot(L[0], L[1], L[2]),
      x,
      y,
      i;
    L = [L[0] / l, L[1] / l, L[2] / l];
    var Y = [L[0], L[1], L[2] + 1];
    l = Math.hypot(Y[0], Y[1], Y[2]);
    Y = [Y[0] / l, Y[1] / l, Y[2] / l];
    for (y = 0, i = 0; y < h; y++)
      for (x = 0; x < w; x++, i++) {
        var d1 = Math.hypot(x - (cx - 0.76 * R), y - cy) - R,
          d2 = Math.hypot(x - (cx + 0.76 * R), y - cy) - R,
          q = Math.max(yum - Math.abs(d1 - d2), 0) / yum;
        d[i] = Math.min(d1, d2) - q * q * yum * 0.25;
      }
    var kat = ['cerceve', 'ic', 'kenar', 'golge'].map(function () {
      var c = yeni(w, h),
        ct = c.getContext('2d');
      return { c: c, ct: ct, v: ct.createImageData(w, h) };
    });
    for (y = 0, i = 0; y < h; y++)
      for (x = 0; x < w; x++, i++) {
        var u = d[i],
          p = i * 4,
          icte = adimla(-0.7, 0.7, -u);
        kat[1].v.data[p + 3] = icte * 255;
        kat[2].v.data[p] = kat[3].v.data[p] = 2;
        kat[2].v.data[p + 1] = kat[3].v.data[p + 1] = 14;
        kat[2].v.data[p + 2] = kat[3].v.data[p + 2] = 32;
        kat[2].v.data[p + 3] = adimla(0.74, 1, sinir(1 + u / R, 0, 1)) * icte * 120;
        kat[3].v.data[p + 3] = adimla(0, 0.42 * R, kal + 0.3 * R - u) * 70;
        var ag = adimla(-0.7, 0.7, kal - u) * (1 - icte);
        if (ag <= 0) continue;
        var gx = (d[i + (x < w - 1 ? 1 : 0)] - d[i - (x > 0 ? 1 : 0)]) / 2,
          gy = (d[i + (y < h - 1 ? w : 0)] - d[i - (y > 0 ? w : 0)]) / 2,
          gl = Math.hypot(gx, gy) + 1e-6,
          s = sinir((u - kal / 2) / (kal / 2), -1, 1),
          nx = (gx / gl) * s,
          ny = (gy / gl) * s,
          nz = Math.sqrt(1 - s * s * 0.94),
          nl = Math.hypot(nx, ny, nz),
          f = (nx * L[0] + ny * L[1] + nz * L[2]) / nl,
          sp = Math.max(0, (nx * Y[0] + ny * Y[1] + nz * Y[2]) / nl),
          a = adimla(-0.55, 0.42, f),
          b = adimla(0.6, 1, f) * 0.62,
          par = Math.pow(sp, 70) * 0.7 + Math.pow(sp, 12) * 0.08;
        for (var n = 0; n < 3; n++) {
          var c = renkler[0][n] * (1 - a) + renkler[1][n] * a;
          c = c * (1 - b) + renkler[2][n] * b;
          kat[0].v.data[p + n] = c + (255 - c) * par;
        }
        kat[0].v.data[p + 3] = ag * 255;
      }
    kat.forEach(function (k) {
      k.ct.putImageData(k.v, 0, 0);
    });
    return (durbunler[ad] = { w: w, h: h, cerceve: kat[0].c, ic: kat[1].c, kenar: kat[2].c, golge: kat[3].c });
  }
  /* Dürbünü ortası x, y olacak biçimde çizer; ic(ct, w, h) camın arkasını doldurur (gök, fotoğraf) */
  function durbunCiz(ctx, x, y, R, renk, ic) {
    var D = durbun(R, renk),
      c = yeni(D.w, D.h),
      ct = c.getContext('2d'),
      sx = Math.round(x - D.w / 2),
      sy = Math.round(y - D.h / 2);
    ct.imageSmoothingQuality = 'high';
    ic(ct, D.w, D.h);
    ct.globalCompositeOperation = 'destination-in';
    ct.drawImage(D.ic, 0, 0);
    ctx.drawImage(D.golge, sx, sy + Math.round(R * 0.11));
    ctx.drawImage(c, sx, sy);
    ctx.drawImage(D.kenar, sx, sy);
    ctx.drawImage(D.cerceve, sx, sy);
  }

  window.Tuval = {
    yeni: yeni,
    saydam: saydam,
    bas: bas,
    metin: metin,
    yaz: yaz,
    en: en,
    boy: boy,
    kes: kes,
    bol: bol,
    esit: esit,
    sigdir: sigdir,
    adSigdir: adSigdir,
    resim: resim,
    hazir: hazir,
    kutu: kutu,
    kesik: kesik,
    cizgi: cizgi,
    etiketEni: etiketEni,
    etiketAI: etiketAI,
    etiketTattik: etiketTattik,
    plaka: plaka,
    plakaResmi: plakaResmi,
    DOKU: DOKU,
    cubuk: cubuk,
    fotoYeri: fotoYeri,
    fotoCiz: fotoCiz,
    duranCiz: duranCiz,
    temas: temas,
    durbunCiz: durbunCiz
  };
})();
