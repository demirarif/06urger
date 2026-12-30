/* Açık listenin kuralları: kategori adları ve sırası, burger katmanları, puan dilimleri, sıralama. D: GET /api/public/benchmark yanıtı (Ortak.al).
   Kategori eklemek ya da adını değiştirmek: KAT (ad ve sıra), IKON (simge), sirala() (kural). Paylaşım görselleri ve panel de buradan okur.
   Saf işlevlerdir, sayfaya dokunmazlar; denemeleri tests/birim/veri.test.js içinde.
   @verir Veri
   @gerek ortak/ortak */
(function () {
  'use strict';
  var sayi = Ortak.sayi,
    tam = Ortak.tam;

  function kriter(D, k) {
    return (
      D.criteria.filter(function (c) {
        return c.key === k;
      })[0] || null
    );
  }
  function bul(D, slug) {
    return D
      ? D.places.filter(function (p) {
          return p.slug === slug;
        })[0] || null
      : null;
  }
  function skor(p, k) {
    return Number(p.scores && p.scores[k]) || 0;
  }
  function katPuan(p, k) {
    var s = p.kat || p.scores;
    return Number(s && s[k]) || 0;
  } // kategori listelerinin değeri; tadılmış mekanda sunucu notlardan çevirir
  function tadildi(D, p) {
    return !!(p.kaynak === 'tadim' && p.tadim && D.tadim);
  }
  /* mekanın altı burger katmanı: [{ k: katman anahtarı, ad, puan, max }] */
  function dilimler(D, p) {
    if (tadildi(D, p)) {
      var g = {},
        out = [];
      D.tadim.forEach(function (c) {
        var d = g[c.katman];
        if (!d) {
          d = g[c.katman] = { k: c.katman, ad: c.grup || c.label, puan: 0, max: 0 };
          out.push(d);
        }
        // kayan noktanın artığı silinir: 21,75 yerine 21,7499 kalıp 21,7 görünmesin
        d.puan = Math.round((d.puan + ((Number(p.tadim[c.key]) || 0) * c.max) / 10) * 1e6) / 1e6;
        d.max += c.max;
      });
      return out;
    }
    return D.criteria.map(function (c) {
      return { k: c.key, ad: c.label, puan: skor(p, c.key), max: c.max };
    });
  }

  /* ---------- kategoriler ---------- */
  // smash ve fiyat puan kriteri değil: smash menüye, fiyat okunan yorumlara bakar; 100 puana katılmazlar
  var KAT = {
    genel: 'En iyi hamburgerci',
    burger: 'En iyi hamburger',
    ozgunluk: 'En özgün',
    smash: 'En iyi smash',
    fiyat: 'En iyi fiyat performans',
    et: 'En iyi et',
    denge: 'En dengeli',
    memnuniyet: 'En istikrarlı',
    liste: 'En çok önerilen',
    hacim: 'En çok yorumlanan'
  };
  // fiyat listesine girmek için en az bu kadar yorumda fiyattan söz edilmeli
  var FIYAT_ESIK = 10;
  // cubuk-3.webp içindeki doku satırı
  var DOKU = { et: 0, denge: 1, ozgunluk: 2, memnuniyet: 3, liste: 4, hacim: 5 };
  function doku(k, i) {
    return DOKU[k] != null ? DOKU[k] : i % 6;
  }
  /* detay-katman-3.webp içindeki yerler, yukarıdan aşağı: [y, boy, sol, sağ]; sol ve sağ, katmanın dolu kısmı (0..1).
     Resmi ve bu tabloyu araclar/katman/detay.py yazar */
  var KATMAN_RESIM = [790, 1176]; // resmin eni ve boyu
  var KATMAN = {
    hacim: [0, 71, 0.114, 0.868],
    denge: [79, 281, 0.085, 0.919],
    ozgunluk: [368, 148, 0.052, 0.957],
    et: [524, 144, 0.058, 0.944],
    liste: [676, 144, 0.091, 0.91],
    memnuniyet: [828, 169, 0.014, 0.992],
    toplam: [1005, 163, 0.084, 0.92]
  };
  var IKON = {
    genel: 0,
    burger: 1,
    ozgunluk: 2,
    smash: 3,
    fiyat: 4,
    et: 5,
    denge: 6,
    memnuniyet: 7,
    liste: 8,
    hacim: 9
  }; // kategori-3.webp içindeki sıra; 10: En istikrarlı’nın ikinci oyuncusu
  /* mekan logoları 560 x 320 plaka tuvalinde, yerleri ve boyları dosyanın içinde ayarlı. Çizim olanlar svg; resim olanlar burada sayılır.
     Yeni bir resim (webp) logo eklenince mekanın kısa adı bu listeye de yazılır. */
  var RESIM_LOGO = {
    aloha: 1,
    bromo: 1,
    bunbro: 1,
    bunzilla: 1,
    etoile: 1,
    herds: 1,
    jammin: 1,
    kenneth: 1,
    'piel-roja': 1,
    rakun: 1,
    'smash-nout': 1,
    thats: 1,
    'the-juicy-lucy': 1,
    volkies: 1
  };
  /* mekanın logo dosyası: panelden yüklenen varsa o (logo_url), yoksa onaylı olan. p: listedeki mekan; p.logo boşsa çağrılmaz */
  function logoYolu(p) {
    if (/^\/uploads\/[\w./-]+$/.test(p.logo_url || '')) return p.logo_url;
    return '/assets/logo/plaka/' + encodeURIComponent(p.slug) + (RESIM_LOGO[p.slug] === 1 ? '.webp' : '.svg');
  }
  function fiyatSay(p) {
    return p.fiyat ? (Number(p.fiyat.iyi) || 0) + (Number(p.fiyat.kotu) || 0) : 0;
  }
  function katVar(D, k) {
    return (
      k === 'genel' ||
      k === 'burger' ||
      (k === 'smash'
        ? D.places.some(function (p) {
            return p.smash;
          })
        : k === 'fiyat'
          ? D.places.some(fiyatSay)
          : !!kriter(D, k))
    );
  }
  // sayfada gösterilecek kategoriler, sırasıyla: verisi olmayan listelenmez, panelden eklenen kriter sona gelir
  function katlar(D) {
    return Object.keys(KAT)
      .concat(
        D.criteria
          .map(function (c) {
            return c.key;
          })
          .filter(function (k) {
            return !KAT[k];
          })
      )
      .filter(function (k) {
        return katVar(D, k);
      });
  }
  function fiyatYaz(p) {
    // “15 yorumun 14’ü olumlu”
    var n = fiyatSay(p),
      iyi = n ? Number(p.fiyat.iyi) || 0 : 0;
    return !n
      ? ''
      : n === 1
        ? '1 yorum var, ' + (iyi ? 'olumlu' : 'olumsuz')
        : tam(n) + ' yorumun ' + (iyi ? Ortak.ekli(iyi) + ' olumlu' : 'hiçbiri olumlu değil');
  }
  var AI = '<small class="et-ai">AI</small>';
  /* mekanın altı katmanı, puanı kadar uzun parçalar halinde; tam boy 100 puan. i satırın sırası: doku her satırda başka yerinden başlar.
     Ekran okuyucu için gizlidir, sayılar satırın kendi yazısındadır */
  function cubuk(D, p, i) {
    var l = dilimler(D, p).filter(function (d) {
      return d.puan > 0;
    });
    return (
      '<span class="s-cubuk" aria-hidden="true">' +
      l
        .map(function (d, n) {
          return (
            '<i class="doku' +
            (n === l.length - 1 ? ' son' : '') +
            '" style="--n:' +
            doku(d.k, n) +
            ';--k:' +
            (i % 7) +
            ';--o:' +
            Ortak.sinir(d.puan, 0, 100).toFixed(2) +
            '%"></i>'
          );
        })
        .join('') +
      '</span>'
    );
  }
  /* bu listede mekanın puanı yapay zekadan mı geliyor; istikrar ve tavsiye tadımla değişmez, fiyat ve yorum sayısı zaten sayımdır */
  function aiMi(D, sira, p) {
    return sira === 'memnuniyet' || sira === 'liste' || (sira !== 'fiyat' && sira !== 'hacim' && !tadildi(D, p));
  }
  // tek tek hamburgerler (ortak notla), listede olan mekanlarınki
  function burgerler(D) {
    return (D.burgerler || []).filter(function (b) {
      return bul(D, b.slug);
    });
  }

  /* sıralama: her mekan için değer, çubuk oranı ve sıra numarası */
  function sirala(D, sira) {
    var k = kriter(D, sira),
      hacim = sira === 'hacim',
      l;
    if (sira === 'fiyat') {
      l = D.places.map(function (p) {
        var n = fiyatSay(p),
          v = n ? (Number(p.fiyat.iyi) || 0) / n : 0,
          az = n < FIYAT_ESIK;
        return { p: p, n: n, v: v, az: az, no: null, yaz: az ? '' : '%' + Math.round(v * 100) };
      });
      l.sort(function (a, b) {
        return a.az - b.az || (a.az ? 0 : b.v - a.v) || b.n - a.n || b.p.total - a.p.total;
      });
      l.forEach(function (x, i) {
        var o = l[i - 1];
        if (!x.az) x.no = o && o.v === x.v && o.n === x.n && o.p.total === x.p.total ? o.no : i + 1;
      });
      return l;
    }
    if (sira === 'smash') {
      l = D.places
        .filter(function (p) {
          return p.smash;
        })
        .map(function (p) {
          return { p: p, v: p.total, yaz: sayi(p.total) };
        });
      l.sort(function (a, b) {
        return b.v - a.v || (a.p.rank || 999) - (b.p.rank || 999);
      });
      l.forEach(function (x, i) {
        x.no = i && l[i - 1].v === x.v ? l[i - 1].no : i + 1;
      });
      return l;
    }
    if (!k)
      return D.places.map(function (p) {
        return { p: p, v: p.total, no: p.rank, yaz: sayi(p.total) };
      });
    l = D.places.map(function (p) {
      var y = p.google && p.google.reviews;
      return hacim
        ? { p: p, v: y || 0, yaz: y ? tam(y) : '0' }
        : { p: p, v: Math.round(katPuan(p, k.key) * 10) / 10, yaz: sayi(katPuan(p, k.key)) };
    });
    l.sort(function (a, b) {
      return b.v - a.v || (a.p.rank || 999) - (b.p.rank || 999);
    });
    l.forEach(function (x, i) {
      x.no = i && l[i - 1].v === x.v ? l[i - 1].no : i + 1;
    });
    return l;
  }

  window.Veri = {
    KAT: KAT,
    IKON: IKON,
    DOKU: DOKU,
    KATMAN: KATMAN,
    KATMAN_RESIM: KATMAN_RESIM,
    FIYAT_ESIK: FIYAT_ESIK,
    AI: AI,
    kriter: kriter,
    bul: bul,
    skor: skor,
    katPuan: katPuan,
    tadildi: tadildi,
    dilimler: dilimler,
    doku: doku,
    cubuk: cubuk,
    logoYolu: logoYolu,
    katlar: katlar,
    fiyatSay: fiyatSay,
    fiyatYaz: fiyatYaz,
    aiMi: aiMi,
    burgerler: burgerler,
    sirala: sirala
  };
})();
