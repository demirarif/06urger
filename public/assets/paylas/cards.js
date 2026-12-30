/* 06urger paylaşım görselleri: Gönderi, Kare ve Hikaye yerleşimleri. Ne yazacağını kareler.js, zemini zemin.js, ortak çizim parçalarını tuval.js verir; Yatay yatay.js'te.
   DOM arayüzü yoktur (bkz. studio.js açık sitedeki pencere, tasarim.js paneldeki tasarım ekranı).
   Cards.render(tuval, slayt, o)   gerekenleri indirir, sonra çizer (Promise)
   Cards.ciz(tuval, slayt, o)      hemen çizer; gerekenler Cards.hazirla(slayt, o) ile inmiş olmalı (fotoğraf sürüklenirken)
   o: { format, zemin, desen, logo, hal, data,
        ac     { logo, sira, semt, tarih, serit, ad, site }  kapatılan parça false
        yazi   { alt, cumle, baslik, ust, metin, son, tarih, sol, sag, burger }  verilmeyen (null) veriden gelir
        foto   { resim, x, y, z, isik, karartma, cerceve, kes }  kes: zemini saydam resmin dolu yeri [x, y, w, h]
        alanlar []  verilirse çizilen yazıların yeri buraya yazılır: { ad, x, y, w, h } }
   Puan, sıra ve AI etiketi veriden gelir, o ile değiştirilemez.
   Ölçüler tuval pikselidir. Yeni tasarım: OLCU'ya ölçülerini, CIZ'e çizimini, kareler.js'e slaytını yaz.
   @verir Cards
   @gerek ortak/brand ortak/ortak ortak/veri paylas/tuval paylas/zemin paylas/kareler paylas/yatay */
(function () {
  'use strict';
  var T = Tuval,
    K = Kareler,
    fmt = K.fmt,
    plain = K.plain;

  var FORMATS = {
    post: { w: 1080, h: 1350, label: 'Gönderi', dosya: 'gonderi' },
    kare: { w: 1080, h: 1080, label: 'Kare', dosya: 'kare' },
    hikaye: { w: 1080, h: 1920, label: 'Hikaye', dosya: 'hikaye' },
    yatay: { w: 1920, h: 1080, label: 'Yatay', dosya: 'yatay' }
  };
  // en: 06'nın boyuna göre yükseklik. Sıra, seçim düğmelerinin sırasıdır (üç küçük, iki geniş düğme)
  var LOGOS = {
    yazi: { label: 'Yazı', en: 0.62 },
    durbun: { label: 'Dürbün', en: 1 },
    daire: { label: 'Daire', en: 1.25 },
    'durbun-yazi': { label: 'Dürbün + yazı', en: 1.1953 },
    'daire-yazi': { label: 'Daire + yazı', en: 1.25 }
  };

  /* Ortak çerçeve. Profil ızgarası 4 : 5 gönderinin iki yanından 34 piksel keser, 72 pay bunun için; karede ızgara iki yandan 135 keser.
     Hikayenin üstünde ve altında 250 piksel Instagram'ın düğmelerine kalır. ust, alt: yerleşimin kullandığı yer */
  var CERCEVE = {
    post: { logo: 84, logoY: 60, tarih: 28, ust: 150, alt: 1226, dip: 1290, yazi: 30, serit: 22 },
    kare: { logo: 76, logoY: 52, tarih: 26, ust: 132, alt: 968, dip: 1022, yazi: 28, serit: 20 },
    hikaye: { logo: 99, logoY: 262, tarih: 32, ust: 376, alt: 1560, dip: 1640, yazi: 34, serit: 28 }
  };
  var KARE_PAY = 166; // profil ızgarası kareyi 3:4 gösterir, iki yandan 135 keser; yazı kesiğe değmesin

  var DOSYA = {
    kat: '/assets/img/detay-katman-2.webp',
    katMavi: '/assets/img/detay-katman-2-mavi.webp',
    kapak: '/assets/img/burger-sef-2.webp',
    tek: '/assets/img/burger-tek-2.webp'
  };
  // resimlerin içinde burgerin durduğu yer: [x, y, w, h]
  var YER = { kapak: [168, 370, 995, 1014], tek: [166, 409, 999, 934] };

  /* ---------- zemin ve desenin başlangıcı ---------- */
  var LISTE_ZEMIN = {
    genel: 'acik',
    burger: 'lacivert',
    ozgunluk: 'kehribar',
    smash: 'mavi',
    fiyat: 'acik',
    et: 'lacivert',
    denge: 'mavi',
    memnuniyet: 'aksam',
    liste: 'kehribar',
    hacim: 'acik'
  };
  function varsayilan(s) {
    var z =
      s.tur === 'liste' || s.tur === 'kapak'
        ? LISTE_ZEMIN[s.key] || 'mavi'
        : s.tur === 'duyuru' || s.tur === 'soru'
          ? 'aksam'
          : s.p
            ? Zemin.sec(s.p.slug)
            : 'mavi';
    return {
      zemin: z,
      desen:
        s.tur === 'mekan' && Zemin.sokakVar(s.p) ? 'sokak' : s.tur === 'duyuru' || s.tur === 'soru' ? 'isin' : 'duz',
      serit: s.tur === 'mekan'
    };
  }

  /* ---------- yerleşimlerin ölçüleri ---------- */
  var OLCU = {
    mekan: {
      // plaka: en, boy, ortasının y'si · kucuk: fotoğraf varken adın üstündeki plaka · perde: fotoğrafın üstünde zemin renginin başladığı ve koyulaştığı y
      post: {
        ad: 1064,
        boy: 88,
        puan: 150,
        not: 34,
        cumle: 32,
        plaka: [560, 320, 460],
        kucuk: [196, 112],
        perde: [560, 940]
      },
      kare: {
        ad: 848,
        boy: 76,
        puan: 118,
        not: 30,
        cumle: 28,
        plaka: [440, 251, 366],
        kucuk: [168, 96],
        perde: [400, 720]
      },
      hikaye: {
        ad: 1440,
        boy: 96,
        puan: 172,
        not: 38,
        cumle: 36,
        plaka: [640, 366, 740],
        kucuk: [224, 128],
        perde: [860, 1300]
      }
    },
    skor: {
      // bas: plakanın üstü · kat: katmanların üstü · w: katmanların eni · sx: sayıların solu · son: AI satırı
      post: {
        bas: 196,
        pl: [168, 96],
        ad: 72,
        puan: 104,
        kat: 352,
        w: 540,
        sx: 684,
        et: 27,
        sayi: 42,
        son: 1232,
        satir: 100,
        cerceve: 520
      },
      kare: {
        bas: 158,
        pl: [140, 80],
        ad: 60,
        puan: 88,
        kat: 262,
        w: 424,
        sx: 586,
        et: 25,
        sayi: 36,
        son: 962,
        satir: 82,
        cerceve: 360
      },
      hikaye: {
        bas: 412,
        pl: [196, 112],
        ad: 84,
        puan: 120,
        kat: 568,
        w: 600,
        sx: 732,
        et: 31,
        sayi: 48,
        son: 1566,
        satir: 118,
        cerceve: 620
      }
    },
    liste: {
      post: { baslik: 272, boy: 84, alt: 30, ilk: 352, bant: [470, 330] },
      kare: { baslik: 232, boy: 72, alt: 26, ilk: 300, bant: [330, 330] },
      hikaye: { baslik: 484, boy: 88, alt: 34, ilk: 580, bant: [700, 620] }
    },
    hamburger: {
      post: { orta: 474, R: 236, ad: 904, boy: 80, pl: [140, 80], mekan: 36, puan: 132, puanY: 1186, not: 30 },
      kare: { orta: 344, R: 170, ad: 684, boy: 64, pl: [112, 64], mekan: 30, puan: 104, puanY: 902, not: 26 },
      hikaye: { orta: 700, R: 256, ad: 1170, boy: 92, pl: [168, 96], mekan: 42, puan: 160, puanY: 1500, not: 36 }
    },
    duyuru: {
      post: { boy: 108, kucuk: 58, ust: 34, son: 38, foto: 700 },
      kare: { boy: 92, kucuk: 50, ust: 30, son: 34, foto: 560 },
      hikaye: { boy: 120, kucuk: 64, ust: 38, son: 44, foto: 1000 }
    },
    ikili: {
      post: { pl: [196, 112], plY: 206, ad: 396, boy: 50, puan: 118, puanY: 566, ilk: 664, ara: 92, hap: 46, not: 28 },
      kare: { pl: [168, 96], plY: 162, ad: 318, boy: 44, puan: 100, puanY: 452, ilk: 530, ara: 78, hap: 42, not: 26 },
      hikaye: {
        pl: [252, 144],
        plY: 418,
        ad: 656,
        boy: 58,
        puan: 140,
        puanY: 852,
        ilk: 972,
        ara: 106,
        hap: 52,
        not: 32
      }
    },
    neden: {
      post: { bas: 196, pl: [140, 80], ad: 72, kat: 344, baslik: 48, boy: 43, enAz: 26, coz: [3, 2] },
      kare: { bas: 158, pl: [126, 72], ad: 60, kat: 280, baslik: 42, boy: 38, enAz: 24, coz: [3, 2] },
      hikaye: { bas: 412, pl: [168, 96], ad: 84, kat: 588, baslik: 58, boy: 50, enAz: 30, coz: [4, 3] }
    },
    kapak: {
      post: { boy: 132, resim: 700, hap: 60 },
      kare: { boy: 104, resim: 470, hap: 48 },
      hikaye: { boy: 140, resim: 640, hap: 66 }
    }
  };

  /* ---------- küçük yardımcılar ---------- */
  function acik(o, ad) {
    return !o.ac || o.ac[ad] !== false;
  }
  /* elle yazılan ya da veriden gelen yazı; boş bırakılan yazı çizilmez */
  function yazi(o, ad, veriden) {
    var y = o.yazi && o.yazi[ad];
    return plain(y == null ? veriden : y);
  }
  function isaret(o, ad, x, y, w, h) {
    if (o.alanlar) o.alanlar.push({ ad: ad, x: x, y: y, w: w, h: h });
  }
  function parcalar(o, p) {
    return K.dilimler(o.data, p).map(function (d) {
      return [d.k, d.puan / 100];
    });
  }
  function siraYazi(o, p) {
    return p.rank != null && acik(o, 'sira') ? p.rank + '. sıra' : '';
  }
  function birlestir() {
    return Array.prototype.filter.call(arguments, Boolean).join(', ');
  }
  /* AI etiketi ve yanındaki yazı; hiza sağsa y'nin sağ ucu x'tir. Toplam eni döndürür */
  function kaynakYaz(ctx, k, x, y, z, renk, hiza) {
    if (!k) return 0;
    T.metin(ctx, z, 600);
    var w = T.en(ctx, k.yazi),
      ew = k.ai ? T.etiketEni(ctx, 'AI', z * 0.82) + Math.round(z * 0.4) : 0,
      sol = hiza === 'right' ? x - w - ew : hiza === 'center' ? x - (w + ew) / 2 : x;
    if (k.ai) T.etiketAI(ctx, sol, y, z * 0.82, renk);
    T.metin(ctx, z, 600);
    T.yaz(ctx, k.yazi, sol + ew, y, renk);
    return w + ew;
  }
  function puanKaynagi(p) {
    return K.tasted(p) ? { yazi: 'Bizim puanımız' } : { ai: true, yazi: 'AI puanı' };
  }
  function puanAciklamasi(p) {
    return K.tasted(p) ? { yazi: 'Bizim puanımız' } : { ai: true, yazi: 'puanı, Google yorumlarına göre' };
  }

  /* ---------- fotoğraf ve üstündeki perde ---------- */
  function parlak(r, g, b) {
    function k(v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
  }
  /* yazının okunması (4,5 : 1) için bu bölgede zemin renginin ne kadar örtmesi gerektiği: 0..0,92 */
  function gerekenPerde(ctx, x, y, w, h, t) {
    var c = T.yeni(24, 8),
      ct = c.getContext('2d', { willReadFrequently: true }),
      z = parseInt(t.bg.slice(1), 16),
      r = z >> 16,
      g = (z >> 8) & 255,
      b = z & 255,
      n = parseInt(t.yazi.slice(1), 16),
      yp = parlak(n >> 16, (n >> 8) & 255, n & 255),
      l = [],
      v,
      i,
      a;
    ct.drawImage(ctx.canvas, x, y, w, h, 0, 0, 24, 8);
    try {
      v = ct.getImageData(0, 0, 24, 8).data;
    } catch (e) {
      return 0.7;
    }
    for (i = 0; i < v.length; i += 4) {
      for (a = 0; a < 0.92; a += 0.04) {
        var p = parlak(v[i] * (1 - a) + r * a, v[i + 1] * (1 - a) + g * a, v[i + 2] * (1 - a) + b * a);
        if ((Math.max(p, yp) + 0.05) / (Math.min(p, yp) + 0.05) >= 4.5) break;
      }
      l.push(a);
    }
    l.sort(function (p, q) {
      return p - q;
    });
    return l[Math.floor(l.length * 0.94)];
  }
  function perde(ctx, W, y0, y1, duraklar, renk) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    duraklar.forEach(function (d) {
      g.addColorStop(d[0], T.saydam(renk, d[1]));
    });
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
  }
  /* logonun ve tarihin arkası: fotoğraf ne kadar açıksa o kadar örtülür */
  function ustPerde(ctx, L) {
    var t = L.Z.ust,
      y = L.C.logoY + L.C.logo * 1.2,
      a = Math.max(0.4, gerekenPerde(ctx, L.pad, L.C.logoY, L.W - 2 * L.pad, L.C.logo, t));
    perde(
      ctx,
      L.W,
      0,
      y * 1.75,
      [
        [0, a],
        [0.5, a],
        [0.72, a * 0.55],
        [1, 0]
      ],
      t.bg
    );
  }
  function karart(ctx, f, t, x, y, w, h) {
    if (!f.karartma) return;
    ctx.fillStyle = T.saydam(t.bg, f.karartma);
    ctx.fillRect(x, y, w, h);
  }
  /* köşeleri yuvarlak kutuda fotoğraf */
  function fotoKutu(ctx, f, t, x, y, w, h, r) {
    ctx.save();
    T.kutu(ctx, x, y, w, h, r);
    ctx.clip();
    T.fotoCiz(ctx, f, x, y, w, h);
    karart(ctx, f, t, x, y, w, h);
    ctx.restore();
  }
  /* fotoğrafın sürüklenince hareket ettiği yer: ekran kod bunu okuyup tekerlek ve parmağı çevirir */
  function fotoAlani(L, x, y, w, h) {
    L.fotoAlani = { x: x, y: y, w: w, h: h };
  }

  /* ---------- çizimler: CIZ[tur](ctx, L, slayt, o, plan) ---------- */
  var CIZ = {},
    PLAN = {};

  /* 1. Mekan: fotoğrafsız, plakası haritada iğne gibi durur; iğnenin ucu şubesinin gerçek yeridir, yollar onun çevresidir */
  function mekanPin(L) {
    var M = OLCU.mekan[L.b].plaka;
    return M[2] + M[1] / 2 + 26;
  }
  CIZ.mekan = function (ctx, L, s, o) {
    var M = OLCU.mekan[L.b],
      p = s.p,
      f = o.foto,
      t = L.ton(M.ad),
      cumle = yazi(o, 'cumle', ''),
      taban = M.ad - (cumle ? 76 : 0),
      puan = fmt(p.total),
      pw,
      a,
      tepe,
      ara,
      nw,
      alt,
      altY = taban + 82 * (M.not / 34),
      l;
    T.bas(ctx, M.puan);
    pw = T.en(ctx, puan);
    a = T.adSigdir(ctx, p.name, M.boy, 46, L.sag - L.pad - pw - 36);
    ara = a.boy * 1.3;
    T.bas(ctx, a.boy);
    tepe = taban - (a.satir.length - 1) * ara - T.boy(ctx, a.satir[0]);
    var logo = acik(o, 'logo'),
      kucukY = tepe - 38 - M.kucuk[1],
      sahneAlt = logo ? kucukY : tepe - 10;

    if (!f) {
      var y = M.plaka[2],
        w = M.plaka[0],
        h = M.plaka[1],
        uc = mekanPin(L),
        z = L.Z.ust;
      if (L.desen === 'sokak') {
        Zemin.digerSubeler(L.W, L.H, p, L.W / 2, uc).forEach(function (n) {
          if (n[1] > (L.iki ? L.bolme : tepe) - 20) return;
          nokta(ctx, n[0], n[1], 8, 2.5, z);
        });
        T.cizgi(ctx, L.W / 2, logo ? y + h / 2 : uc, L.W / 2, uc, z.yazi, 6);
        nokta(ctx, L.W / 2, uc, 14, 4, z);
      }
      if (logo) T.plaka(ctx, p, (L.W - w) / 2, y - h / 2, w, h, z);
    } else {
      if (f.kes) {
        // zemini saydam resim zeminin üstünde durur
        fotoAlani(L, L.pad, L.ust, L.W - 2 * L.pad, sahneAlt - 34 - L.ust);
        durur(ctx, L, f, sahneAlt - 34);
      } else if (f.cerceve === 'cerceve') {
        fotoAlani(L, L.pad, L.ust + 14, L.W - 2 * L.pad, sahneAlt - 40 - L.ust - 14);
        l = L.fotoAlani;
        fotoKutu(ctx, f, L.Z.ust, l.x, l.y, l.w, l.h, 40);
      } else if (f.cerceve === 'durbun') {
        var bos = sahneAlt - 34 - L.ust,
          R = Math.round(Math.min(bos / 2.36, 246));
        durbunFoto(ctx, L, f, L.W / 2, L.ust + bos / 2, R);
      } else {
        // fotoğraf yazının başladığı yere kadar iner, altı zemin rengidir: ortadaki burger yazının üstünde kalır
        var fh = Math.round(tepe + (taban - tepe) * 0.9),
          p0 = M.perde[0] - (M.perde[1] - kucukY),
          boy = fh - p0;
        fotoAlani(L, 0, 0, L.W, fh);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, L.W, fh);
        ctx.clip();
        T.fotoCiz(ctx, f, 0, 0, L.W, fh);
        karart(ctx, f, t, 0, 0, L.W, fh);
        ctx.restore();
        ctx.fillStyle = t.bg;
        ctx.fillRect(0, fh - 1, L.W, L.H - fh + 1);
        ustPerde(ctx, L);
        perde(
          ctx,
          L.W,
          p0,
          fh,
          [
            [0, 0],
            [((kucukY - p0) * 0.45) / boy, 0.2],
            [(kucukY - p0) / boy, 0.68],
            [(tepe - p0) / boy, 0.92],
            [1, 1]
          ],
          t.bg
        );
        L.dolu = true;
      }
      if (logo)
        T.plaka(ctx, p, L.pad, kucukY, M.kucuk[0], M.kucuk[1], f.kes || f.cerceve !== 'tam' ? L.ton(kucukY) : t);
    }
    T.bas(ctx, a.boy);
    a.satir.forEach(function (x, i) {
      T.yaz(ctx, x, L.pad - a.boy * 0.035, taban - (a.satir.length - 1 - i) * ara, t.yazi);
    });
    T.bas(ctx, M.puan);
    T.yaz(ctx, puan, L.sag + M.puan * 0.02, taban, t.vurgu, 'right');
    nw = kaynakYaz(ctx, puanKaynagi(p), L.sag, altY, M.not * 0.9, t.ikinci, 'right');
    alt = birlestir(siraYazi(o, p), yazi(o, 'alt', acik(o, 'semt') ? p.semt : ''));
    T.metin(ctx, M.not, 600);
    T.yaz(ctx, T.kes(ctx, alt, L.sag - L.pad - nw - 40), L.pad, altY, t.ikinci);
    isaret(o, 'alt', L.pad, altY - M.not * 1.1, L.sag - L.pad - nw - 40, M.not * 1.6);
    if (cumle) {
      T.metin(ctx, M.cumle, 500);
      l = T.esit(ctx, cumle, L.sag - L.pad);
      if (l.length > 2) o.sigmadi = 'cumle';
      l = l.length > 2 ? [l[0], T.kes(ctx, l.slice(1).join(' '), L.sag - L.pad)] : l;
      l.forEach(function (x, i) {
        T.yaz(ctx, x, L.pad, altY + M.cumle * (1.9 + i * 1.3), t.yazi);
      });
      isaret(o, 'cumle', L.pad, altY + M.cumle * 0.9, L.sag - L.pad, M.cumle * 2.7);
    }
  };
  function nokta(ctx, x, y, r, kal, t) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = t.vurgu;
    ctx.fill();
    ctx.lineWidth = kal;
    ctx.strokeStyle = t.yazi;
    ctx.stroke();
  }
  /* zemini saydam resim, çerçevesiz */
  function durur(ctx, L, f, taban) {
    var A = L.fotoAlani;
    T.duranCiz(ctx, f.resim, f.kes, A.x + A.w / 2 + (0.5 - f.x) * A.w, taban + (0.5 - f.y) * A.h, A.w, A.h, f.z);
  }
  function durbunFoto(ctx, L, f, x, y, R) {
    var t = L.ton(y);
    T.durbunCiz(ctx, x, y, R, t.cember, function (ct, w, h) {
      if (f.kes) {
        gok(ct, w, h, t);
        T.duranCiz(ct, f.resim, f.kes, w / 2 + (0.5 - f.x) * w, h * 0.8 + (0.5 - f.y) * h, w * 0.7, h * 0.58, f.z);
      } else {
        T.fotoCiz(ct, f, 0, 0, w, h);
        karart(ct, f, t, 0, 0, w, h);
      }
      fotoAlani(L, x - w / 2, y - h / 2, w, h);
    });
  }
  /* dürbünün içindeki gök; açık zeminde düz mavi */
  function gok(ct, w, h, t) {
    var g = ct.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, t.bg === '#F2F0EB' ? '#0D4E92' : '#2C74BE');
    g.addColorStop(1, t.bg === '#F2F0EB' ? '#0D4E92' : '#BFD8EE');
    ct.fillStyle = g;
    ct.fillRect(0, 0, w, h);
  }

  /* Plaka, yanında ad, sağda puan: skor kartının ve artı eksinin başı. Taban çizgisini döndürür */
  function bas(ctx, L, o, p, M, puan) {
    var t = L.Z.ust,
      logo = acik(o, 'logo'),
      x = L.pad + (logo ? M.pl[0] + 28 : 0),
      orta = M.bas + M.pl[1] / 2,
      pw = 0,
      a,
      y;
    if (logo) T.plaka(ctx, p, L.pad, M.bas, M.pl[0], M.pl[1], t);
    if (puan) {
      T.bas(ctx, M.puan);
      pw = T.en(ctx, puan) + 36;
    }
    a = T.adSigdir(ctx, p.name, M.ad, 40, L.sag - x - pw);
    T.bas(ctx, a.boy);
    y = orta + (T.boy(ctx, 'H') + (a.satir.length - 1) * a.boy * 1.25) / 2;
    a.satir.forEach(function (s, i) {
      T.yaz(ctx, s, x - a.boy * 0.035, y - (a.satir.length - 1 - i) * a.boy * 1.25, t.yazi);
    });
    if (puan) {
      T.bas(ctx, M.puan);
      T.yaz(ctx, puan, L.sag + M.puan * 0.02, orta + T.boy(ctx, 'H') * 0.5 * (M.ad / M.puan) + 6, t.vurgu, 'right');
    }
    return y;
  }

  /* 2. Skor kartı: puanı kadar dolan burger katmanları. Fotoğraf varsa çerçevede durur, puanlar altında çubuk olur */
  var ADIM = { hacim: 96, denge: 212, ozgunluk: 112, et: 126, liste: 96, memnuniyet: 100, toplam: 104 }; // katmanın satırı, 540 enindeki burgere göre
  PLAN.skor = function (ctx, L) {
    var M = OLCU.skor[L.b];
    return { bolme: (M.bas + M.pl[1] + M.kat) / 2 - 4 };
  };
  CIZ.skor = function (ctx, L, s, o) {
    var M = OLCU.skor[L.b],
      p = s.p,
      t = L.ton(M.kat + 10),
      crit = {},
      dil = K.dilimler(o.data, p),
      f = o.foto,
      y = M.kat;
    bas(ctx, L, o, p, M, fmt(p.total));
    kaynakYaz(ctx, puanAciklamasi(p), L.pad, M.son, M.et, t.ikinci);
    T.metin(ctx, M.et, 600);
    T.yaz(ctx, siraYazi(o, p), L.sag, M.son, t.ikinci, 'right');
    if (f) {
      // altı çubuk iki sütunda, fotoğraf kalan yerde
      var n = Math.ceil(dil.length / 2),
        cw = (L.sag - L.pad - 56) / 2,
        ilk = M.son - M.et * 1.5 - n * M.satir,
        fh = ilk - 34 - (M.kat - 22);
      fotoAlani(L, L.pad, M.kat - 22, L.sag - L.pad, fh);
      if (f.kes) durur(ctx, L, f, M.kat - 22 + fh - 10);
      else fotoKutu(ctx, f, t, L.pad, M.kat - 22, L.sag - L.pad, fh, 40);
      dil.forEach(function (d, i) {
        var x = L.pad + (i < n ? 0 : cw + 56),
          yy = ilk + (i % n) * M.satir,
          sol;
        T.metin(ctx, M.et * 0.93, 600);
        T.yaz(ctx, ' / ' + d.max, x + cw, yy + M.satir * 0.42, t.ikinci, 'right');
        sol = x + cw - T.en(ctx, ' / ' + d.max);
        T.bas(ctx, M.sayi * 0.78);
        T.yaz(ctx, fmt(d.puan), sol, yy + M.satir * 0.42, t.vurgu, 'right');
        sol -= T.en(ctx, fmt(d.puan)) + 14;
        T.metin(ctx, M.et * 0.96, 700);
        T.yaz(ctx, T.kes(ctx, d.ad, sol - x), x, yy + M.satir * 0.42, t.yazi);
        T.cubuk(ctx, x, yy + M.satir * 0.56, cw, 14, [[d.k, d.puan / d.max]], t, { kay: i });
      });
      return;
    }
    dil.forEach(function (d) {
      crit[d.k] = d;
    });
    var k0 = M.w / 790,
      kat = M.w / 540,
      dolu = T.hazir(DOSYA.kat),
      bos = T.hazir(DOSYA.katMavi);
    Object.keys(Veri.KATMAN).forEach(function (k) {
      var son = k === 'toplam',
        d = son ? { ad: 'Toplam', puan: p.total, max: 100 } : crit[k],
        q = Veri.KATMAN[k];
      if (!d) return;
      var h = ADIM[k] * kat,
        orta = y + h / 2,
        kh = q[1] * k0,
        ust = orta - kh / 2,
        pay = Ortak.sinir(d.puan / d.max, 0, 1),
        x = Math.round(pay > 0 ? (q[2] + (q[3] - q[2]) * pay) * 790 : 0),
        ad = d.ad,
        z = M.et,
        nw,
        ax,
        ay;
      if (dolu && bos) {
        if (x < 790) ctx.drawImage(bos, x, q[0], 790 - x, q[1], L.pad + x * k0, ust, (790 - x) * k0, kh);
        if (x > 0) ctx.drawImage(dolu, 0, q[0], x, q[1], L.pad, ust, x * k0, kh);
      }
      T.cizgi(ctx, L.pad + M.w + 20, orta, M.sx - 20, orta, T.saydam(t.yazi, 0.3), 2);
      T.bas(ctx, M.sayi);
      nw = T.en(ctx, fmt(d.puan));
      if (L.b === 'kare') {
        // karede sayı ve ad tek satırda
        ay = orta + T.boy(ctx, '7') / 2;
        T.yaz(ctx, fmt(d.puan), M.sx, ay, t.vurgu);
        ax = M.sx + 160;
      } else {
        T.yaz(ctx, fmt(d.puan), M.sx - 2, orta + 32 * (M.sayi / 42), t.vurgu);
        ay = orta - 20 * (M.sayi / 42);
        ax = M.sx;
      }
      T.metin(ctx, M.et * 0.96, 500);
      T.yaz(ctx, '/ ' + d.max, M.sx + nw + 10, L.b === 'kare' ? ay : orta + 32 * (M.sayi / 42), t.ikinci);
      T.metin(ctx, z, 700);
      while (z > 19 && T.en(ctx, ad) > L.sag - ax) T.metin(ctx, --z, 700);
      T.yaz(ctx, T.kes(ctx, ad, L.sag - ax), ax, ay, t.yazi);
      y += h;
    });
  };

  /* 3. Sıralama: plaka, ad, puan, beş satıra kadar altında çubuk. Fotoğraf varsa ilk karede üst bant olur */
  PLAN.liste = function (ctx, L, s, o) {
    var M = OLCU.liste[L.b],
      f = o.foto && s.index === 1 && !o.foto.kes ? o.foto : null,
      n = s.rows.length,
      bant = f ? M.bant[n > 5 ? 1 : 0] : 0,
      b = T.sigdir(ctx, yazi(o, 'baslik', s.baslik), M.boy, Math.round(M.boy * 0.72), L.sag - L.pad, 1),
      altlar = [s.ne ? { yazi: s.ne } : null, s.kaynak].filter(Boolean),
      y;
    if (b.tasti) b = T.sigdir(ctx, yazi(o, 'baslik', s.baslik), Math.round(M.boy * 0.8), 40, L.sag - L.pad, 2);
    if (b.tasti) o.sigmadi = 'baslik';
    y = f
      ? bant - 34 - (altlar.length - 1) * M.alt * 1.35 - M.alt * 1.7 - (b.satir.length - 1) * b.boy * 1.3
      : M.baslik;
    var son = y + (b.satir.length - 1) * b.boy * 1.3 + (altlar.length - 1) * M.alt * 1.35 + M.alt * 1.75;
    return {
      baslik: b,
      altlar: altlar,
      y: y,
      foto: f,
      bant: bant,
      ilk: f ? bant + 20 : son + 38,
      bolme: f ? bant : son + 26
    };
  };
  CIZ.liste = function (ctx, L, s, o, P) {
    var M = OLCU.liste[L.b],
      u = L.Z.ust,
      t = L.ton(P.ilk + 20),
      n = s.rows.length,
      y = P.y;
    if (P.foto) {
      fotoAlani(L, 0, 0, L.W, P.bant);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, L.W, P.bant);
      ctx.clip();
      T.fotoCiz(ctx, P.foto, 0, 0, L.W, P.bant);
      karart(ctx, P.foto, u, 0, 0, L.W, P.bant);
      ustPerde(ctx, L);
      var a = Math.max(0.6, gerekenPerde(ctx, L.pad, P.y - 90, L.W - 2 * L.pad, P.bant - P.y + 90, u)),
        g0 = P.y - P.baslik.boy * 1.9;
      perde(
        ctx,
        L.W,
        g0,
        P.bant,
        [
          [0, 0],
          [0.42, a],
          [1, Math.min(0.96, a + 0.1)]
        ],
        u.bg
      );
      ctx.restore();
    }
    T.bas(ctx, P.baslik.boy);
    P.baslik.satir.forEach(function (x, i) {
      y = P.y + i * P.baslik.boy * 1.3;
      T.yaz(ctx, x, L.pad - P.baslik.boy * 0.035, y, u.yazi);
    });
    isaret(o, 'baslik', L.pad, P.y - P.baslik.boy, L.sag - L.pad, y - P.y + P.baslik.boy * 1.3);
    P.altlar.forEach(function (k, i) {
      kaynakYaz(ctx, k, L.pad, y + M.alt * (1.75 + i * 1.35), M.alt, u.ikinci);
    });

    var yer = L.alt - P.ilk,
      buyuk = n <= 3,
      sade = n > 5,
      ilkH = n > 3 && !sade ? yer * 0.243 : 0,
      h = sade ? Math.min(L.b === 'hikaye' ? 104 : 90, yer / n) : (yer - ilkH) / (n - (ilkH ? 1 : 0)),
      karisik =
        s.rows.some(function (r) {
          return r.tasted;
        }) &&
        s.rows.some(function (r) {
          return r.ai;
        }),
      sirali = 0;
    if (!sade) h = Math.min(h, buyuk ? 300 : 190);
    if (ilkH) ilkH = Math.min(ilkH, h * 1.32);
    y = P.ilk + (sade ? 0 : Math.max(0, yer - ilkH - h * (n - (ilkH ? 1 : 0))) * 0.35);
    T.metin(ctx, 30, 600);
    s.rows.forEach(function (r) {
      sirali = Math.max(sirali, T.en(ctx, String(r.rank)));
    });
    var px = L.pad + sirali + 24;
    s.rows.forEach(function (r, i) {
      var sh = i === 0 && ilkH ? ilkH : h,
        bas_ = buyuk || (i === 0 && ilkH),
        oy = y + sh / 2,
        ph = sade ? Math.min(56, sh * 0.72) : bas_ ? Math.min(112, sh * 0.54) : Math.min(80, sh * 0.5),
        pw = ph * 1.75,
        ab = sade ? Math.min(36, sh * 0.42) : bas_ ? Math.min(68, sh * 0.33) : Math.min(48, sh * 0.3),
        vb = sade ? ab * 1.1 : bas_ ? ab * 1.12 : ab * 1.08,
        cub = sade ? 0 : bas_ ? 16 : 12,
        x = px + (r.p && acik(o, 'logo') ? pw + (sade ? 22 : 28) : 0),
        taban = sade ? oy + ab * 0.45 : oy + ab * 0.3,
        sol,
        a,
        not = plain(r.note),
        nw = 0,
        nz = Math.max(20, ab * 0.52),
        ek = 0;
      T.metin(ctx, sade ? 28 : 34, 600);
      T.yaz(ctx, String(r.rank), px - 24, sade ? taban : oy - (cub ? 12 : 0) + 12, t.ikinci, 'right');
      if (r.p && acik(o, 'logo')) T.plaka(ctx, r.p, px, oy - ph / 2 - (cub ? 12 : 0), pw, ph, t);
      T.bas(ctx, vb);
      sol = L.sag - T.en(ctx, r.value);
      T.yaz(ctx, r.value, L.sag, taban, t.vurgu, 'right');
      if (karisik && r.ai) {
        ek = T.etiketEni(ctx, 'AI', nz * 0.86) + 12;
        T.etiketAI(ctx, sol - ek, taban, nz * 0.86, t.ikinci);
      } else if (karisik && r.tasted) {
        ek = T.etiketEni(ctx, 'Tattık', nz * 0.86) + 12;
        T.etiketTattik(ctx, sol - ek, taban, nz * 0.86, t.vurgu, t.vurguda);
      }
      sol -= ek;
      if (not && sade) {
        // sık satırda açıklama puanın soluna geçer
        T.metin(ctx, nz, 600);
        nw = Math.min(T.en(ctx, not), (sol - x) * 0.52);
        T.yaz(ctx, T.kes(ctx, not, nw), sol - 18, taban, t.ikinci, 'right');
        nw += 18;
      }
      a = T.adSigdir(ctx, r.name, ab, Math.max(24, ab * 0.62), sol - x - nw - 22, true);
      T.bas(ctx, a.boy);
      T.yaz(ctx, a.satir[0], x - a.boy * 0.035, taban, t.yazi);
      if (cub) {
        if (not) {
          T.metin(ctx, nz, 600);
          nw = Math.min(T.en(ctx, not), (L.sag - x) * 0.6);
          T.yaz(ctx, T.kes(ctx, not, nw), L.sag, taban + 26 + cub * 0.9, t.ikinci, 'right');
          nw += 22;
        }
        T.cubuk(ctx, x, taban + 26, L.sag - x - nw, cub, r.parts, t, { kay: i });
      }
      y += sh;
      if (i < n - 1) T.cizgi(ctx, L.pad, y, L.sag, y, t.cizgi, 2);
    });
  };

  /* Çok kareli listenin ilk karesi */
  PLAN.kapak = function (ctx, L, s, o) {
    var M = OLCU.kapak[L.b],
      w = L.sag - L.pad,
      el = o.yazi && o.yazi.baslik,
      satir = !el && s.satirlar,
      f = satir
        ? T.sigdir(ctx, satir[2], M.boy, 60, w, 1)
        : T.sigdir(ctx, yazi(o, 'baslik', s.baslik), M.boy, 60, w, 3);
    if (satir) f.satir = satir;
    T.bas(ctx, f.boy);
    var y = L.ust + (L.b === 'kare' ? 34 : 46) + T.boy(ctx, f.satir[0]),
      son = y + (f.satir.length - 1) * f.boy * 1.26;
    return { f: f, y: y, son: son, bolme: son + f.boy * 0.55 };
  };
  CIZ.kapak = function (ctx, L, s, o, P) {
    var M = OLCU.kapak[L.b],
      f = o.foto,
      u = L.Z.ust,
      t = L.ton(L.alt),
      im = T.hazir(DOSYA.kapak),
      taban = L.alt - M.hap * 0.9, // altında kaynak satırı
      bh = Math.min(M.resim, taban - P.son - 30),
      ny,
      nh = M.hap * 1.86,
      nw;
    if (f && !f.kes) {
      // başlık düz zeminde kalır, fotoğraf onun altından başlar
      var y0 = Math.round(P.son - P.f.boy * 0.9);
      fotoAlani(L, 0, y0, L.W, L.H - y0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y0, L.W, L.H - y0);
      ctx.clip();
      T.fotoCiz(ctx, f, 0, y0, L.W, L.H - y0);
      karart(ctx, f, u, 0, y0, L.W, L.H - y0);
      ctx.restore();
      ctx.fillStyle = u.bg;
      ctx.fillRect(0, 0, L.W, y0 + 1);
      perde(
        ctx,
        L.W,
        y0,
        P.son + 170,
        [
          [0, 1],
          [(P.son + 24 - y0) / (P.son + 170 - y0), 0.86],
          [1, 0]
        ],
        u.bg
      );
      perde(
        ctx,
        L.W,
        L.dip - 260,
        L.H,
        [
          [0, 0],
          [0.6, 0.8],
          [1, 0.94]
        ],
        t.bg
      );
      L.dolu = true;
    } else {
      fotoAlani(L, L.W / 2 - 40, P.son + 40, L.W / 2, bh);
      if (f)
        T.duranCiz(
          ctx,
          f.resim,
          f.kes,
          L.sag - bh / 2 + 20 + (0.5 - f.x) * bh,
          taban + (0.5 - f.y) * bh,
          bh * 1.1,
          bh,
          f.z
        );
      else if (im) T.duranCiz(ctx, im, YER.kapak, L.sag - bh / 2 + 16, taban, bh, bh);
    }
    T.bas(ctx, P.f.boy);
    P.f.satir.forEach(function (x, i) {
      T.yaz(ctx, x, L.pad - P.f.boy * 0.035, P.y + i * P.f.boy * 1.26, u.yazi);
    });
    isaret(o, 'baslik', L.pad, P.y - P.f.boy, L.sag - L.pad, P.son - P.y + P.f.boy * 1.3);
    T.bas(ctx, M.hap);
    nw = T.en(ctx, s.hap) + M.hap * 1.3;
    ny = L.alt - nh - M.hap;
    ctx.fillStyle = t.vurgu;
    T.kutu(ctx, L.pad, ny, nw, nh, nh / 2);
    ctx.fill();
    T.yaz(ctx, s.hap, L.pad + nw / 2, ny + nh / 2 + T.boy(ctx) / 2, t.vurguda, 'center');
    kaynakYaz(ctx, s.kaynak, L.pad, L.alt - 4, M.hap * 0.46, t.ikinci);
  };

  /* 4. Hamburger: dürbünden bakınca görünen burger. Kendi fotoğrafı yoksa genel resim durur ve altta "Temsili görsel" yazar */
  PLAN.hamburger = function (ctx, L, s, o) {
    var M = OLCU.hamburger[L.b],
      ad = s.b ? s.b.ad : yazi(o, 'burger', ''),
      ek = s.b ? 0 : Math.round(M.R * (ad ? 0.24 : 0.42)), // puansız karede dürbün büyür, yazı aşağı iner
      R = M.R + Math.round(ek * 0.12);
    return { ad: ad, ek: ek, R: R, orta: M.orta + ek * 0.55, bolme: M.orta + ek * 0.55 + R * 1.155 + 26 };
  };
  CIZ.hamburger = function (ctx, L, s, o, P) {
    var M = OLCU.hamburger[L.b],
      f = o.foto,
      x = L.W / 2,
      t = L.ton(M.ad),
      taban = M.ad + P.ek,
      p = s.p,
      a,
      ust,
      gw,
      ad;
    if (f) durbunFoto(ctx, L, f, x, P.orta, P.R);
    else {
      T.durbunCiz(ctx, x, P.orta, P.R, L.ton(P.orta).cember, function (ct, w, h) {
        var im = T.hazir(DOSYA.tek);
        gok(ct, w, h, L.ton(P.orta));
        if (im) T.duranCiz(ct, im, YER.tek, w / 2, h * 0.8, w, h * 0.6);
      });
      L.temsili = true;
    }
    if (P.ad) {
      a = T.sigdir(ctx, P.ad, M.boy, 44, L.sag - L.pad, 1);
      if (a.boy < M.boy * 0.66 || a.tasti) a = T.sigdir(ctx, P.ad, Math.round(M.boy * 0.78), 40, L.sag - L.pad, 2);
      if (a.tasti && !s.b) o.sigmadi = 'burger';
      if (a.satir.length > 1) taban += a.boy * 0.34;
      T.bas(ctx, a.boy);
      a.satir.forEach(function (y, i) {
        T.yaz(ctx, y, x, taban - (a.satir.length - 1 - i) * a.boy * 1.26, t.yazi, 'center');
      });
      if (!s.b) isaret(o, 'burger', L.pad, taban - a.boy * 1.2, L.sag - L.pad, a.boy * 1.6);
    } else taban -= M.pl[1] * 0.6;
    // plaka ve mekanın adı tek satırda, ortada
    ust = taban + M.boy * 0.5;
    ad = (s.b && s.b.place) || (p && p.name) || '';
    T.metin(ctx, M.mekan, 600);
    ad = T.kes(ctx, ad, L.sag - L.pad - M.pl[0] - 22);
    gw = T.en(ctx, ad) + (p && acik(o, 'logo') ? M.pl[0] + 22 : 0);
    if (p && acik(o, 'logo')) T.plaka(ctx, p, x - gw / 2, ust, M.pl[0], M.pl[1], t);
    T.metin(ctx, M.mekan, 600);
    T.yaz(ctx, ad, x + gw / 2, ust + M.pl[1] / 2 + M.mekan * 0.34, t.yazi, 'right');
    if (!s.b) return;
    T.bas(ctx, M.puan);
    T.yaz(ctx, fmt(s.b.puan), x, M.puanY, t.vurgu, 'center');
    T.metin(ctx, M.not, 600);
    T.yaz(
      ctx,
      birlestir(
        'Bizim puanımız',
        Number(s.b.kisi) > 1 ? Ortak.tam(s.b.kisi) + ' kişinin ortalaması' : '',
        s.kac > 1 && acik(o, 'sira') ? 'hamburgerlerde ' + s.sira + '. sıra' : ''
      ),
      x,
      M.puanY + M.not * 1.6,
      t.ikinci,
      'center'
    );
  };

  /* 5. Duyuru: serbest yazı; fotoğraf alt yarıya girer */
  function duyuruVarsayilan(o) {
    var st = (o.data && o.data.stats) || {};
    return {
      ust: 'Ankara’nın hamburger listesi',
      metin: 'Bu burger nereden görünüyor?',
      son:
        st.places_examined && st.reviews_total
          ? Ortak.tam(st.places_examined) +
            ' mekan, ' +
            Ortak.tam(st.reviews_total) +
            ' Google yorumu, altı kriter. Listenin tamamı 06urger.com’da.'
          : 'Listenin tamamı 06urger.com’da.'
    };
  }
  PLAN.duyuru = function (ctx, L, s, o) {
    var M = OLCU.duyuru[L.b],
      v = duyuruVarsayilan(o),
      f = o.foto,
      w = L.sag - L.pad,
      alt = f ? M.foto - 30 : L.alt,
      P = { ust: yazi(o, 'ust', v.ust), son: yazi(o, 'son', v.son), foto: f, bolmeFoto: M.foto },
      enBuyuk = f ? Math.round(M.boy * 0.8) : M.boy,
      metin = yazi(o, 'metin', v.metin),
      sl,
      h;
    T.metin(ctx, M.son, 500);
    sl = P.son ? T.bol(ctx, P.son, w * 0.96) : [];
    if (sl.length > 3) {
      o.sigmadi = 'son';
      sl = sl.slice(0, 2).concat(T.kes(ctx, sl.slice(2).join(' '), w * 0.96));
    }
    P.sonSatir = sl;
    for (; enBuyuk >= M.kucuk; enBuyuk -= 4) {
      P.f = metin ? T.sigdir(ctx, metin, enBuyuk, M.kucuk, w, 5) : { boy: enBuyuk, satir: [] };
      h =
        (P.ust ? M.ust * 1.9 : 0) + P.f.satir.length * P.f.boy * 1.34 + (sl.length ? 26 + sl.length * M.son * 1.34 : 0);
      if (h <= alt - L.ust) break;
    }
    if (P.f.tasti) o.sigmadi = 'metin';
    P.y = Math.max(L.ust + 10, L.ust + (alt - L.ust - h) * 0.5);
    P.bolme = f ? M.foto : P.y + (P.ust ? M.ust * 1.9 : 0) + P.f.satir.length * P.f.boy * 1.34 + 6;
    return P;
  };
  CIZ.duyuru = function (ctx, L, s, o, P) {
    var M = OLCU.duyuru[L.b],
      u = L.Z.ust,
      y = P.y,
      f = P.foto,
      t = f ? u : L.ton(P.bolme + 20);
    if (f) {
      fotoAlani(L, 0, M.foto, L.W, L.H - M.foto);
      if (f.kes) {
        L.fotoAlani.h = L.alt - M.foto;
        durur(ctx, L, f, L.alt - 10);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, M.foto, L.W, L.H - M.foto);
        ctx.clip();
        T.fotoCiz(ctx, f, 0, M.foto, L.W, L.H - M.foto);
        karart(ctx, f, L.Z.alt, 0, M.foto, L.W, L.H - M.foto);
        var a = Math.max(0.5, gerekenPerde(ctx, L.pad, L.dip - 40, L.W - 2 * L.pad, 60, L.Z.alt));
        perde(
          ctx,
          L.W,
          L.dip - 200,
          L.H,
          [
            [0, 0],
            [(200 - 50) / (L.H - L.dip + 200), a],
            [1, a]
          ],
          L.Z.alt.bg
        );
        ctx.restore();
      }
    }
    if (P.ust) {
      T.metin(ctx, M.ust, 700);
      y += M.ust;
      T.yaz(ctx, T.kes(ctx, P.ust, L.sag - L.pad), L.pad, y, u.vurgu);
      isaret(o, 'ust', L.pad, y - M.ust * 1.2, L.sag - L.pad, M.ust * 1.8);
      y += M.ust * 0.9;
    }
    T.bas(ctx, P.f.boy);
    isaret(o, 'metin', L.pad, y, L.sag - L.pad, P.f.satir.length * P.f.boy * 1.34);
    P.f.satir.forEach(function (x) {
      T.yaz(ctx, x, L.pad - P.f.boy * 0.035, y + P.f.boy * 1.02, u.yazi);
      y += P.f.boy * 1.34;
    });
    y += 26;
    T.metin(ctx, M.son, 500);
    isaret(o, 'son', L.pad, y, L.sag - L.pad, Math.max(1, P.sonSatir.length) * M.son * 1.34);
    P.sonSatir.forEach(function (x) {
      T.yaz(ctx, x, L.pad, y + M.son, t.ikinci);
      y += M.son * 1.34;
    });
  };

  /* 6. Karşılaştırma: solda mavi, sağda kehribar; yalnızca aynı ölçekteki iki mekan (kareler.js denetler) */
  CIZ.ikili = function (ctx, L, s, o) {
    var M = OLCU.ikili[L.b],
      sol = Zemin.tonlar('mavi').ust,
      sag = Zemin.tonlar('kehribar').ust,
      x0 = L.W / 2,
      en = K.dilimler(o.data, s.p),
      boyun = K.dilimler(o.data, s.q),
      uzun = L.W * 0.19;
    ctx.fillStyle = sol.bg;
    ctx.fillRect(0, 0, x0, L.H);
    ctx.fillStyle = sag.bg;
    ctx.fillRect(x0, 0, x0, L.H);
    [
      [s.p, L.W / 4, sol],
      [s.q, (L.W * 3) / 4, sag]
    ].forEach(function (y) {
      var a;
      if (acik(o, 'logo')) T.plaka(ctx, y[0], y[1] - M.pl[0] / 2, M.plY, M.pl[0], M.pl[1], y[2]);
      a = T.sigdir(ctx, y[0].name, M.boy, 32, x0 - 80, 1);
      T.bas(ctx, a.boy);
      T.yaz(ctx, a.satir[0], y[1], M.ad, y[2].yazi, 'center');
      T.bas(ctx, M.puan);
      T.yaz(ctx, fmt(y[0].total), y[1], M.puanY, y[2].vurgu, 'center');
    });
    en.forEach(function (d, i) {
      var e = boyun.filter(function (b) {
          return b.k === d.k;
        })[0] || { puan: 0, max: d.max },
        y = M.ilk + i * M.ara,
        z = M.not * 0.94;
      [
        [-1, d, e, sol],
        [1, e, d, sag]
      ].forEach(function (v) {
        var az = v[1].puan < v[2].puan,
          uz = Math.max(18, (uzun * v[1].puan) / v[1].max),
          bx = x0 + v[0] * 150,
          t = v[3];
        ctx.fillStyle = az ? T.saydam(t.yazi, 0.36) : t.vurgu;
        T.kutu(ctx, v[0] < 0 ? bx - uz : bx, y - 9, uz, 18, 9);
        ctx.fill();
        T.metin(ctx, M.not * 1.14, 700);
        T.yaz(
          ctx,
          fmt(v[1].puan),
          bx + v[0] * (uz + 18),
          y + M.not * 0.4,
          az ? T.saydam(t.yazi, 0.72) : t.yazi,
          v[0] < 0 ? 'right' : 'left'
        );
      });
      ctx.fillStyle = '#FFFEFA';
      T.kutu(ctx, x0 - 138, y - M.hap / 2, 276, M.hap, M.hap / 2);
      ctx.fill();
      T.metin(ctx, z, 600);
      while (z > 18 && T.en(ctx, d.ad) > 246) T.metin(ctx, --z, 600);
      T.yaz(ctx, d.ad, x0, y + z * 0.33, '#1B1D24', 'center');
    });
    L.not = K.tasted(s.p) ? { yazi: 'Bizim puanlarımız' } : { ai: true, yazi: 'puanları' };
  };

  /* 7. Artılar ve eksiler */
  PLAN.neden = function (ctx, L, s) {
    var M = OLCU.neden[L.b],
      w = L.sag - L.pad - 58,
      gr = [
        ['Artılar', s.arti.slice(0, M.coz[0]), 'arti'],
        ['Eksiler', s.eksi.slice(0, M.coz[1]), 'eksi']
      ].filter(function (g) {
        return g[1].length;
      }),
      z = M.boy,
      h;
    for (; ; z -= 1) {
      h = 0;
      T.metin(ctx, z, 500);
      gr.forEach(function (g) {
        g.satir = g[1].map(function (m) {
          return T.esit(ctx, m, w);
        });
        g.boy =
          M.baslik * 1.9 +
          g.satir.reduce(function (t, l) {
            return t + l.length * z * 1.32 + z * 0.55;
          }, 0);
        h += g.boy;
      });
      if (h + 50 <= L.alt - M.kat || z <= M.enAz) break;
    }
    var bos = Math.max(0, L.alt - M.kat - h - 50),
      y = M.kat + bos * 0.2;
    return {
      gr: gr,
      z: z,
      y: y,
      ara: 50 + bos * 0.3,
      bolme: gr.length > 1 ? y + gr[0].boy + (50 + bos * 0.3) / 2 - 8 : M.kat - 20
    };
  };
  CIZ.neden = function (ctx, L, s, o, P) {
    var M = OLCU.neden[L.b],
      y = P.y,
      z = P.z;
    bas(ctx, L, o, s.p, M, '');
    P.gr.forEach(function (g) {
      var t = L.ton(y + 30),
        arti = g[2] === 'arti';
      T.bas(ctx, M.baslik);
      T.yaz(ctx, g[0], L.pad - 1, y + M.baslik, t.vurgu);
      y += M.baslik * 1.9;
      g.satir.forEach(function (l) {
        var q = z * 0.36,
          cy = y + z * 0.52;
        ctx.lineCap = 'round';
        T.cizgi(ctx, L.pad + 2, cy, L.pad + 2 + 2 * q, cy, t.vurgu, z * 0.13);
        if (arti) T.cizgi(ctx, L.pad + 2 + q, cy - q, L.pad + 2 + q, cy + q, t.vurgu, z * 0.13);
        ctx.lineCap = 'butt';
        T.metin(ctx, z, 500);
        l.forEach(function (x) {
          T.yaz(ctx, x, L.pad + 58, y + z * 0.84, t.yazi);
          y += z * 1.32;
        });
        y += z * 0.55;
      });
      y += P.ara;
    });
    L.not = s.kaynak;
  };

  /* 8. Soru: hikayeye Instagram'ın kendi anket ya da soru kutusu konsun diye ortası boş kalır */
  CIZ.soru = function (ctx, L, s, o) {
    var t = L.Z.ust,
      a = T.sigdir(ctx, yazi(o, 'metin', 'Sen hangisine puan verirdin?'), 104, 60, L.sag - L.pad, 4),
      n = a.satir.length,
      y = L.b === 'hikaye' ? 700 : (L.ust + L.alt + (n - 1) * a.boy * 1.3 + a.boy * 0.86) / 2;
    if (a.tasti) o.sigmadi = 'metin';
    T.bas(ctx, a.boy);
    a.satir.forEach(function (x, i) {
      T.yaz(ctx, x, L.W / 2, y - (n - 1 - i) * a.boy * 1.3, t.yazi, 'center');
    });
    isaret(o, 'metin', L.pad, y - n * a.boy * 1.3, L.sag - L.pad, n * a.boy * 1.4);
    if (o.onizleme && L.b === 'hikaye') {
      // yalnızca önizlemede: kutunun konacağı yer
      ctx.strokeStyle = T.saydam(L.Z.alt.yazi, 0.5);
      ctx.lineWidth = 3;
      T.kutu(ctx, 108, y + 80, 864, 520, 40);
      ctx.stroke();
    }
  };

  CIZ.bos = function (ctx, L, s) {
    var t = L.Z.ust,
      a = T.sigdir(ctx, s.baslik || s.not, 80, 40, L.sag - L.pad, 3);
    T.bas(ctx, a.boy);
    a.satir.forEach(function (x, i) {
      T.yaz(ctx, x, L.pad, L.ust + 120 + i * a.boy * 1.3, t.yazi);
    });
  };

  /* ---------- ortak çerçeve: logo, tarih, alt satır, imza şeridi ---------- */
  function cerceve(ctx, L, s, o) {
    var C = L.C,
      ust = L.Z.ust,
      alt = L.ton(L.dip),
      kare2 = s.tur === 'ikili',
      sagUst = kare2 ? Zemin.tonlar('kehribar').ust : ust,
      sagAlt = kare2 ? sagUst : alt,
      taban = Math.round(C.logoY + C.logo * 0.976),
      orta = [],
      x,
      m;
    if (kare2) ust = alt = Zemin.tonlar('mavi').ust;
    Brand.draw(ctx, L.pad, C.logoY, C.logo * LOGOS[L.tur].en, { version: ust.logo, tur: L.tur, hal: o.hal });
    if (acik(o, 'tarih') && (m = yazi(o, 'tarih', K.edition(o.data)))) {
      T.metin(ctx, C.tarih, 600);
      T.yaz(ctx, m, L.sag, taban, sagUst.ikinci, 'right');
      x = T.en(ctx, m);
      isaret(o, 'tarih', L.sag - x, taban - C.tarih, x, C.tarih * 1.4);
    }
    m = K.handle(o.data);
    T.metin(ctx, C.yazi, 600);
    x = L.pad;
    if (acik(o, 'ad')) {
      m = yazi(o, 'sol', m);
      if (m) {
        T.yaz(ctx, m, x, L.dip, alt.ikinci);
        isaret(o, 'sol', x, L.dip - C.yazi, T.en(ctx, m), C.yazi * 1.4);
        x += T.en(ctx, m) + 26;
      } else if (!(o.yazi && o.yazi.sol != null)) {
        T.bas(ctx, C.yazi * 0.86);
        T.yaz(ctx, 'Bu burger nereden görünüyor?', x, L.dip, alt.ikinci);
      }
    }
    if (L.not) kaynakYaz(ctx, L.not, x, L.dip, C.yazi * 0.9, alt.ikinci);
    T.metin(ctx, C.yazi, 600);
    m = s.total > 1 ? s.index + ' / ' + s.total : acik(o, 'site') ? yazi(o, 'sag', '06urger.com') : '';
    if (m) {
      T.yaz(ctx, m, L.sag, L.dip, sagAlt.ikinci, 'right');
      if (s.total < 2) isaret(o, 'sag', L.sag - T.en(ctx, m), L.dip - C.yazi, T.en(ctx, m), C.yazi * 1.4);
    }
    if (L.temsili) orta.push('Temsili görsel');
    if (L.desen === 'sokak') orta.push((orta.length ? 'yollar' : 'Yollar') + ' © OpenStreetMap');
    if (orta.length) {
      T.metin(ctx, 20, 500);
      T.yaz(ctx, orta.join(', '), L.W / 2 + 14, L.dip, T.saydam(alt.yazi, 0.66), 'center');
    }
    if (s.p && !kare2 && (o.ac && o.ac.serit != null ? o.ac.serit : varsayilan(s).serit))
      T.cubuk(ctx, 0, L.H - C.serit, L.W, C.serit, parcalar(o, s.p), alt, { tam: true, duz: true });
  }

  /* ---------- çizim ---------- */
  function secim(s, o) {
    var v = varsayilan(s);
    return {
      zemin: Zemin.ZEMIN[o.zemin] ? o.zemin : v.zemin,
      desen: Zemin.DESEN[o.desen] ? o.desen : v.desen
    };
  }
  function ciz(canvas, s, o) {
    var b = FORMATS[o.format] ? o.format : 'post',
      F = FORMATS[b],
      ctx = canvas.getContext('2d'),
      S = secim(s, o),
      tur = LOGOS[o.logo] ? o.logo : 'durbun-yazi',
      L,
      P;
    if (canvas.width !== F.w || canvas.height !== F.h) {
      canvas.width = F.w;
      canvas.height = F.h;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
    ctx.imageSmoothingQuality = 'high';
    if (o.alanlar) o.alanlar.length = 0;
    o.sigmadi = '';
    if (b === 'yatay') {
      Yatay.ciz(ctx, s, o, {
        zemin: S.zemin,
        tur: tur,
        logoEn: LOGOS[tur].en,
        DOSYA: DOSYA,
        YER: YER,
        puanAciklamasi: puanAciklamasi
      });
      return null;
    }
    var C = CERCEVE[b],
      pad = b === 'kare' && s.tur !== 'liste' && s.tur !== 'skor' && s.tur !== 'ikili' ? KARE_PAY : 72;
    L = {
      W: F.w,
      H: F.h,
      b: b,
      C: C,
      pad: pad,
      sag: F.w - pad,
      ust: C.ust,
      alt: C.alt,
      dip: C.dip,
      tur: tur,
      Z: Zemin.tonlar(S.zemin),
      iki: S.zemin === 'iki',
      bolme: Math.round(F.h * Zemin.BOLME),
      desen: 'duz',
      temsili: false,
      not: null,
      fotoAlani: null
    };
    L.ton = function (y) {
      return y > L.bolme ? L.Z.alt : L.Z.ust;
    };
    P = PLAN[s.tur] ? PLAN[s.tur](ctx, L, s, o) : {};
    if (P.bolme && S.zemin !== 'aksam') L.bolme = Math.round(P.bolme);
    Zemin.boya(ctx, F.w, F.h, S.zemin, L.bolme);
    if (s.tur !== 'ikili')
      L.desen = Zemin.desen(ctx, F.w, F.h, S.desen, {
        zemin: S.zemin,
        bolme: L.bolme,
        p: s.p,
        x: F.w / 2,
        y: s.tur === 'mekan' ? mekanPin(L) : F.h / 2
      });
    (CIZ[s.tur] || CIZ.bos)(ctx, L, s, o, P);
    if (L.dolu) L.desen = 'duz'; // fotoğraf bütün zemini kapladı, yol görünmüyor
    cerceve(ctx, L, s, o);
    return L;
  }

  /* ---------- gerekenler ---------- */
  function adresler(s, o) {
    var l = [T.DOKU];
    (s.rows || []).forEach(function (r) {
      l.push(T.plakaResmi(r.p));
    });
    l.push(T.plakaResmi(s.p), T.plakaResmi(s.q));
    if (s.tur === 'skor') l.push(DOSYA.kat, DOSYA.katMavi);
    if (s.tur === 'kapak') l.push(DOSYA.kapak);
    if (s.tur === 'hamburger') l.push(DOSYA.tek);
    return l.filter(function (x, i) {
      return x && l.indexOf(x) === i;
    });
  }
  var yazilar = null;
  function hazirla(s, o) {
    var S = secim(s, o),
      isler;
    if (!yazilar)
      yazilar =
        document.fonts && document.fonts.load
          ? Promise.all(
              ['400 40px Gloock', '500 24px Newsreader', '600 24px Newsreader', '700 24px Newsreader'].map(
                function (f) {
                  return document.fonts.load(f, 'Ağş7');
                }
              )
            ).catch(function () {})
          : Promise.resolve();
    isler = adresler(s, o).map(T.resim);
    isler.push(
      yazilar,
      Brand.load(LOGOS[o.logo] ? o.logo : 'durbun-yazi', { hal: o.hal, version: Zemin.tonlar(S.zemin).ust.logo })
    );
    if (S.desen === 'sokak') isler.push(Zemin.yollar());
    return Promise.race([
      Promise.all(isler),
      new Promise(function (r) {
        setTimeout(r, 9000); // bir dosya inmezse görsel onsuz çizilir
      })
    ]);
  }
  function render(canvas, s, o) {
    return hazirla(s, o || {}).then(function () {
      ciz(canvas, s, o || {});
      return canvas;
    });
  }

  window.Cards = {
    FORMATS: FORMATS,
    LOGOS: LOGOS,
    slides: K.slides,
    categories: K.categories,
    leaders: K.leaders,
    burgers: K.burgers,
    dilimler: K.dilimler,
    varsayilan: varsayilan,
    duyuruVarsayilan: duyuruVarsayilan,
    hazirla: hazirla,
    ciz: ciz,
    render: render,
    fmt: fmt,
    edition: K.edition
  };
})();
