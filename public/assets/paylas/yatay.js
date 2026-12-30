/* Yatay paylaşım görseli (1920 x 1080): solda başlık sütunu, sağda içerik. Yalnızca sıralama, skor kartı, artı eksi, hamburger ve kapak; ötekiler skor kartına düşer.
   Yatay.ciz(ctx, slayt, o, { zemin, tur, logoEn, DOSYA, BURGER, puanAciklamasi }); cards.js çağırır. İki renkli zeminde sol sütun üst renk, sağ taraf alt renktir.
   @verir Yatay
   @gerek ortak/brand ortak/ortak ortak/veri paylas/tuval paylas/zemin paylas/kareler */
(function () {
  'use strict';
  var T = Tuval,
    K = Kareler,
    fmt = K.fmt,
    KAT_EN = Veri.KATMAN_RESIM[0],
    W = 1920,
    H = 1080,
    PAY = 72,
    LOGO = 112, // 06'nın boyu
    LOGO_ALT = 60 + LOGO * 1.2,
    SOL_ALT = 870, // sol sütundaki yazının son satırı
    UST = 72,
    ALT = 1008,
    SUTUN = { liste: 520, neden: 600, skor: 720, kapak: 860, hamburger: 800, bos: 1200 };

  function kaynakYaz(ctx, k, x, y, z, renk) {
    var ew = 0;
    if (k.ai) {
      ew = T.etiketAI(ctx, x, y, z * 0.82, renk) + Math.round(z * 0.4);
      T.metin(ctx, z, 600);
    }
    T.yaz(ctx, k.yazi, x + ew, y, renk);
  }
  /* sol sütunun dibine oturan başlık ve altındaki satırlar */
  function baslik(ctx, L, s, altlar, enBuyuk, enCok) {
    var t = L.sol,
      z = 36,
      f = T.sigdir(ctx, s, enBuyuk, 48, L.sw, enCok || 4),
      y = SOL_ALT - altlar.length * z * 1.75 - (f.satir.length - 1) * f.boy * 1.24;
    T.bas(ctx, f.boy);
    f.satir.forEach(function (x, i) {
      T.yaz(ctx, x, PAY - f.boy * 0.03, y + i * f.boy * 1.24, t.yazi);
    });
    y += (f.satir.length - 1) * f.boy * 1.24;
    altlar.forEach(function (k, i) {
      T.metin(ctx, z, 600);
      y += z * (i ? 1.45 : 1.9);
      var l = k.ai ? [k.yazi] : T.esit(ctx, k.yazi, L.sw);
      l.forEach(function (x, n) {
        if (n) y += z * 1.3;
        var kz = z;
        // etiketli satır bölünmez, sığana kadar küçülür
        for (T.metin(ctx, kz, 600); k.ai && kz > 24 && T.en(ctx, x) > L.sw - kz * 1.9;) T.metin(ctx, --kz, 600);
        kaynakYaz(ctx, { ai: k.ai && !n, yazi: x }, PAY, y, kz, t.ikinci);
      });
    });
  }

  var CIZ = {};
  CIZ.kapak = function (ctx, L, s, o, B) {
    var t = L.sol,
      f = s.satirlar ? T.sigdir(ctx, s.satirlar[2], 164, 60, L.sw, 1) : T.sigdir(ctx, s.baslik, 164, 60, L.sw, 3),
      satir = s.satirlar || f.satir,
      im = T.hazir(B.DOSYA.burger),
      bh = Math.min(H - 144, (L.w * 1014) / 995),
      nh = 80 * 1.6,
      ny = SOL_ALT - 70 - nh,
      nw;
    T.bas(ctx, f.boy);
    var y = LOGO_ALT + 46 + T.boy(ctx);
    satir.forEach(function (x, i) {
      T.yaz(ctx, x, PAY - f.boy * 0.03, y + i * f.boy * 1.24, t.yazi);
    });
    if (im) T.duranCiz(ctx, im, B.BURGER, L.x + L.w / 2, (H + bh) / 2, bh, bh);
    T.bas(ctx, 72);
    nw = T.en(ctx, s.hap) + 72;
    ctx.fillStyle = t.vurgu;
    T.kutu(ctx, PAY, ny, nw, nh, nh / 2);
    ctx.fill();
    T.yaz(ctx, s.hap, PAY + nw / 2, ny + nh / 2 + T.boy(ctx) / 2, t.vurguda, 'center');
    T.metin(ctx, 34, 600);
    kaynakYaz(ctx, s.kaynak, PAY, SOL_ALT, 34, t.ikinci);
  };

  CIZ.liste = function (ctx, L, s) {
    var t = L.sag,
      n = s.rows.length,
      h = Math.min(n <= 3 ? 300 : n <= 5 ? 200 : 158, (ALT - UST) / n),
      y = UST + (ALT - UST - h * n) / 2,
      tek = h < 150, // tek satır: sıra, plaka, ad, çubuk, puan
      b = Math.round(tek ? Math.min(50, h * 0.46) : Math.min(n <= 3 ? 88 : 62, h * 0.31)),
      ph = Math.min(tek ? 60 : 118, h * (tek ? 0.64 : 0.56)),
      pw = ph * 1.75,
      z = Math.round(Math.max(24, Math.min(34, b * 0.5))),
      vw = 0,
      sw = 0;
    baslik(ctx, L, s.baslik, [s.ne ? { yazi: s.ne } : null, s.kaynak].filter(Boolean), 104);
    var karisik =
      s.rows.some(function (r) {
        return r.tasted;
      }) &&
      s.rows.some(function (r) {
        return r.ai;
      });
    T.bas(ctx, b);
    s.rows.forEach(function (r) {
      vw = Math.max(vw, T.en(ctx, r.value));
    });
    T.metin(ctx, 34, 600);
    s.rows.forEach(function (r) {
      sw = Math.max(sw, T.en(ctx, String(r.rank)));
    });
    s.rows.forEach(function (r, i) {
      var oy = y + i * h + h / 2,
        sag = L.x + L.w,
        px = L.x + sw + 22,
        x = px + (r.p ? pw + 28 : 0),
        not = K.plain(r.note),
        taban = tek ? oy + b * 0.44 - (not ? z * 0.5 : 0) : oy + b * 0.12,
        cw = tek ? (sag - x - vw) * 0.46 : sag - x,
        cx = tek ? sag - vw - 40 - cw : x,
        ch = tek ? Math.round(Math.min(30, h * 0.3)) : n <= 3 ? 30 : 20,
        cy = tek ? oy - ch / 2 : taban + b * 0.62,
        ek = 0,
        a;
      T.metin(ctx, 34, 600);
      T.yaz(ctx, String(r.rank), px - 22, tek ? oy + 11 : taban, t.ikinci, 'right');
      if (r.p) T.plaka(ctx, r.p, px, oy - ph / 2, pw, ph, t);
      T.bas(ctx, b);
      T.yaz(ctx, r.value, sag, tek ? oy + b * 0.44 : taban, t.vurgu, 'right');
      if (karisik)
        ek = (r.ai ? T.etiketEni(ctx, 'AI', z * 0.8) : r.tasted ? T.etiketEni(ctx, 'Tattık', z * 0.8) : 0) + 18;
      a = T.adSigdir(ctx, r.name, b, Math.max(26, b * 0.6), (tek ? cx - 28 : sag - vw - 30) - x - ek, true);
      T.bas(ctx, a.boy);
      T.yaz(ctx, a.satir[0], x, taban, t.yazi);
      if (karisik) {
        ek = x + T.en(ctx, a.satir[0]) + 16;
        if (r.ai) T.etiketAI(ctx, ek, taban, z * 0.8, t.ikinci);
        else if (r.tasted) T.etiketTattik(ctx, ek, taban, z * 0.8, t.vurgu, t.vurguda);
      }
      if (not) {
        T.metin(ctx, z, 600);
        if (tek) T.yaz(ctx, T.kes(ctx, not, cx - 28 - x), x, taban + z * 1.2, t.ikinci);
        else {
          ek = Math.min(T.en(ctx, not), cw * 0.6);
          T.yaz(ctx, T.kes(ctx, not, ek), sag, cy + ch * 0.8, t.ikinci, 'right');
          cw -= ek + 24;
        }
      }
      T.cubuk(ctx, cx, cy, cw, ch, r.parts, t, { kay: i });
    });
  };

  CIZ.skor = function (ctx, L, s, o, B) {
    var t = L.sol,
      p = s.p,
      y = SOL_ALT,
      f,
      z;
    T.metin(ctx, 34, 600);
    kaynakYaz(ctx, B.puanAciklamasi(p), PAY, y, 34, t.ikinci);
    T.bas(ctx, 220);
    y -= 82;
    T.yaz(ctx, fmt(p.total), PAY - 8, y, t.vurgu);
    y -= T.boy(ctx, '7') + 56;
    for (z = 124; z > 52; z -= 2) {
      f = T.sigdir(ctx, p.name, z, 40, L.sw, 2);
      if (f.satir.length * f.boy * 1.2 <= y - LOGO_ALT - 200) break;
    }
    T.bas(ctx, f.boy);
    f.satir.forEach(function (x, i) {
      T.yaz(ctx, x, PAY - f.boy * 0.03, y - (f.satir.length - 1 - i) * f.boy * 1.2, t.yazi);
    });
    y -= (f.satir.length - 1) * f.boy * 1.2 + T.boy(ctx) + 40;
    T.plaka(ctx, p, PAY, y - 112, 196, 112, t);
    T.metin(ctx, 38, 600);
    T.yaz(
      ctx,
      T.kes(ctx, [p.rank != null ? p.rank + '. sıra' : '', K.plain(p.semt)].filter(Boolean).join(', '), L.sw - 224),
      PAY + 224,
      y - 44,
      t.ikinci
    );
    katmanlar(ctx, L, p, o.data, B);
  };
  function katmanlar(ctx, L, p, data, B) {
    var t = L.sag,
      crit = {},
      rows,
      toplam,
      bw,
      k0,
      ara,
      hepsi,
      adim,
      iy,
      dolu = T.hazir(B.DOSYA.kat),
      bos = T.hazir(B.DOSYA.katMavi);
    K.dilimler(data, p).forEach(function (d) {
      crit[d.k] = d;
    });
    crit.toplam = { ad: 'Toplam', puan: p.total, max: 100 };
    rows = Object.keys(Veri.KATMAN).filter(function (k) {
      return crit[k];
    });
    toplam = rows.reduce(function (n, k) {
      return n + Veri.KATMAN[k][1];
    }, 0);
    bw = Math.min(600, ((ALT - UST - 10 * (rows.length - 1)) * KAT_EN) / toplam);
    k0 = bw / KAT_EN;
    ara = Math.min(26, (ALT - UST - toplam * k0) / (rows.length - 1));
    hepsi = toplam * k0 + ara * (rows.length - 1);
    adim = Math.max(hepsi, rows.length * 124) / rows.length;
    iy = (H - hepsi) / 2;
    rows.forEach(function (k, i) {
      var q = Veri.KATMAN[k],
        d = crit[k],
        h = q[1] * k0,
        pay = Ortak.sinir(d.puan / d.max, 0, 1),
        x = Math.round(pay > 0 ? (q[2] + (q[3] - q[2]) * pay) * KAT_EN : 0),
        orta = H / 2 + adim * (i + 0.5 - rows.length / 2),
        tx = L.x + bw + 78,
        nw;
      if (dolu && bos) {
        if (x < KAT_EN) ctx.drawImage(bos, x, q[0], KAT_EN - x, q[1], L.x + x * k0, iy, (KAT_EN - x) * k0, h);
        if (x > 0) ctx.drawImage(dolu, 0, q[0], x, q[1], L.x, iy, x * k0, h);
      }
      ctx.strokeStyle = T.saydam(t.yazi, 0.3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(L.x + q[3] * bw + 10, iy + h / 2);
      ctx.lineTo(L.x + bw + 12, iy + h / 2);
      ctx.lineTo(tx - 14, orta);
      ctx.stroke();
      iy += h + ara;
      T.bas(ctx, 50);
      T.yaz(ctx, fmt(d.puan), tx, orta + 46, t.vurgu);
      nw = T.en(ctx, fmt(d.puan));
      T.metin(ctx, 32, 500);
      T.yaz(ctx, '/ ' + d.max, tx + nw + 10, orta + 46, t.ikinci);
      for (nw = 32; T.metin(ctx, nw, 700), nw > 22 && T.en(ctx, d.ad) > L.x + L.w - tx; nw--);
      T.yaz(ctx, T.kes(ctx, d.ad, L.x + L.w - tx), tx, orta - 14, t.yazi);
    });
  }

  CIZ.neden = function (ctx, L, s) {
    var t = L.sag,
      gr = [
        ['Artılar', s.arti, true],
        ['Eksiler', s.eksi, false]
      ].filter(function (g) {
        return g[1].length;
      }),
      z = 54,
      h,
      y;
    baslik(ctx, L, s.p.name, s.kaynak ? [s.kaynak] : [], 120);
    T.plaka(ctx, s.p, PAY, LOGO_ALT + 60, 196, 112, L.sol);
    for (; ; z -= 1) {
      T.metin(ctx, z, 500);
      h = 0;
      gr.forEach(function (g) {
        g.satir = g[1].map(function (m) {
          return T.esit(ctx, m, L.w - z * 1.6);
        });
        h += 116;
        g.satir.forEach(function (l) {
          h += l.length * z * 1.3 + z * 0.5;
        });
      });
      if (h + 40 <= ALT - UST) break;
      if (z <= 28) {
        gr.forEach(function (g) {
          if (g[1].length > 2) g[1] = g[1].slice(0, -1);
        });
        if (
          gr.every(function (g) {
            return g[1].length <= 2;
          })
        )
          break;
      }
    }
    y = UST + Math.max(0, ALT - UST - h - 40) / 2;
    gr.forEach(function (g) {
      T.bas(ctx, 56);
      T.yaz(ctx, g[0], L.x, y + 56, t.vurgu);
      y += 116;
      g.satir.forEach(function (l) {
        var q = z * 0.36,
          cy = y + z * 0.52;
        ctx.lineCap = 'round';
        T.cizgi(ctx, L.x + 2, cy, L.x + 2 + 2 * q, cy, t.vurgu, z * 0.13);
        if (g[2]) T.cizgi(ctx, L.x + 2 + q, cy - q, L.x + 2 + q, cy + q, t.vurgu, z * 0.13);
        ctx.lineCap = 'butt';
        T.metin(ctx, z, 500);
        l.forEach(function (x) {
          T.yaz(ctx, x, L.x + z * 1.6, y + z * 0.84, t.yazi);
          y += z * 1.3;
        });
        y += z * 0.5;
      });
      y += 40;
    });
  };

  CIZ.hamburger = function (ctx, L, s, o, B) {
    var t = L.sol,
      im = T.hazir(B.DOSYA.burger),
      b = s.b,
      ad = K.plain(o.yazi && o.yazi.burger),
      bh = Math.min(H - 190, (L.w * B.BURGER[3]) / B.BURGER[2]),
      y = SOL_ALT,
      f,
      kisi = b && Number(b.kisi) > 1 ? ', ' + Ortak.tam(b.kisi) + ' kişinin ortalaması' : '';
    if (b) {
      T.metin(ctx, 34, 600);
      T.yaz(ctx, 'Bizim puanımız' + kisi, PAY, y, t.ikinci);
      T.bas(ctx, 200);
      y -= 80;
      T.yaz(ctx, fmt(b.puan), PAY - 6, y, t.vurgu);
      y -= T.boy(ctx, '7') + 60;
    }
    if (s.p) T.plaka(ctx, s.p, PAY, y - 72, 140, 80, t);
    T.metin(ctx, 42, 600);
    T.yaz(ctx, T.kes(ctx, (b && b.place) || s.p.name, L.sw - 170), PAY + 164, y - 18, t.ikinci);
    if (b || ad) {
      f = T.sigdir(ctx, b ? b.ad : ad, 130, 44, L.sw, 3);
      T.bas(ctx, f.boy);
      f.satir.forEach(function (x, i) {
        T.yaz(ctx, x, PAY - f.boy * 0.03, y - 124 - (f.satir.length - 1 - i) * f.boy * 1.2, t.yazi);
      });
    }
    if (im) T.duranCiz(ctx, im, B.BURGER, L.x + L.w / 2, (H + bh) / 2 - 10, bh, bh);
    T.metin(ctx, 22, 500);
    T.yaz(ctx, 'Temsili görsel', L.x + L.w, H - 40, L.sag.ikinci, 'right');
  };

  CIZ.bos = function (ctx, L, s) {
    baslik(ctx, L, s.baslik || s.not, s.baslik ? [{ yazi: s.not }] : [], 80);
  };

  function ciz(ctx, s, o, B) {
    var tur = CIZ[s.tur] ? s.tur : s.p ? 'skor' : 'bos',
      Z = Zemin.tonlar(B.zemin),
      L = { sw: SUTUN[tur], sol: Z.ust, sag: Z.alt },
      ed = K.edition(o.data),
      h = K.handle(o.data),
      z;
    L.x = PAY + L.sw + 80;
    L.w = W - PAY - L.x;
    Zemin.boya(ctx, W, H, B.zemin, H);
    if (B.zemin === 'iki') {
      ctx.fillStyle = Z.alt.bg;
      ctx.fillRect(L.x - 40, 0, W - L.x + 40, H);
    }
    CIZ[tur](ctx, L, s, o, B);
    Brand.draw(ctx, PAY, 60, LOGO * B.logoEn, { version: Z.ust.logo, tur: B.tur, hal: o.hal });
    T.metin(ctx, 32, 600);
    T.yaz(ctx, 'Ankara' + (ed ? ', ' + ed : ''), PAY, H - 122, Z.ust.yazi);
    if (s.total > 1) T.yaz(ctx, s.index + ' / ' + s.total, PAY + L.sw, H - 122, Z.ust.yazi, 'right');
    if (h) {
      T.metin(ctx, 34, 600);
      T.yaz(ctx, h, PAY, H - 68, Z.ust.yazi);
    } else {
      for (z = 32; T.bas(ctx, z), z > 20 && T.en(ctx, 'Bu burger nereden görünüyor?') > L.sw; z--);
      T.yaz(ctx, 'Bu burger nereden görünüyor?', PAY, H - 68, Z.ust.yazi);
    }
  }

  window.Yatay = { ciz: ciz };
})();
