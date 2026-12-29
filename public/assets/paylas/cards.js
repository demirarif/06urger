/* 06urger paylaşım görselleri: sitedeki renkler, yazılar ve burger katmanlarıyla tuvale çizilir.
   DOM arayüzü yoktur (bkz. studio.js). Önce Cards.ready(), sonra Cards.render(tuval, slayt, { format, theme, logo, hal, data }); hal: logonun camları, cizim ya da gercek.
   Slaytlar: Cards.slides('liste', { key, count, kapak, format }, data), Cards.slides('mekan', { slug }, data), Cards.slides('hamburger', { burger }, data)
   @verir Cards
   @gerek ortak/brand */
(function () {
  'use strict';

  var FORMATS = {
    hikaye: { w: 1080, h: 1920, label: 'Hikaye', dosya: 'hikaye' },
    post: { w: 1080, h: 1350, label: 'Gönderi', dosya: 'gonderi' },
    kare: { w: 1080, h: 1080, label: 'Kare', dosya: 'kare' },
    yatay: { w: 1920, h: 1080, label: 'Yatay', dosya: 'yatay' }
  };
  var THEMES = {
    mavi: {
      label: 'Mavi',
      logo: 'mavi',
      bg: '#0D4E92',
      text: '#FFFEFA',
      soft: 'rgba(255,254,250,.82)',
      faint: 'rgba(255,254,250,.15)',
      line: 'rgba(255,254,250,.28)',
      accent: '#FFBE3D'
    },
    acik: {
      label: 'Açık',
      logo: 'acik',
      bg: '#F2F0EB',
      text: '#1B1D24',
      soft: 'rgba(27,29,36,.76)',
      faint: 'rgba(27,29,36,.09)',
      line: 'rgba(27,29,36,.2)',
      accent: '#0D4E92'
    },
    kehribar: {
      label: 'Kehribar',
      logo: 'erkek',
      bg: '#FFBE3D',
      text: '#1B1D24',
      soft: 'rgba(27,29,36,.82)',
      faint: 'rgba(27,29,36,.12)',
      line: 'rgba(27,29,36,.28)',
      accent: '#0D4E92'
    }
  };
  // en: tuvaldeki yükseklik katsayısı. Sıra, seçim düğmelerinin sırasıdır (üç küçük, iki geniş düğme)
  var LOGOS = {
    yazi: { label: 'Yazı', en: 0.6 },
    durbun: { label: 'Dürbün', en: 1.3 },
    daire: { label: 'Daire', en: 1.3 },
    'durbun-yazi': { label: 'Dürbün + yazı', en: 1.3 },
    'daire-yazi': { label: 'Daire + yazı', en: 1.3 }
  };
  // Liste adları ve sırası benchmark sayfasındakilerle aynıdır (ortak/veri.js, KAT)
  var TITLES = {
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
  var FREE = ['genel', 'burger', 'smash', 'fiyat']; // AI kriteri olmayan listeler
  var EMPTY = {
    genel: 'Yayında mekan yok.',
    burger: 'Hamburger puanlandıkça burada çıkar.',
    smash: 'Smash burger yapan mekan işaretlenmemiş.',
    fiyat: 'Yeterince fiyat yorumu olan mekan yok.'
  };
  var MIN_FIYAT = 10; // bundan az fiyat yorumu olan mekan fiyat listesine girmez
  // cubuk.webp satırları ve detay-katman.webp içindeki yerler: [y, boy, dolu kısmın solu, sağı]
  var TEXTURE = { et: 0, denge: 1, ozgunluk: 2, memnuniyet: 3, liste: 4, hacim: 5 };
  var LAYERS = [
    ['hacim', 0, 78, 0.1, 0.92],
    ['denge', 86, 320, 0.032, 0.969],
    ['ozgunluk', 414, 120, 0.014, 0.988],
    ['et', 542, 142, 0.031, 0.972],
    ['liste', 692, 46, 0.034, 0.965],
    ['memnuniyet', 746, 87, 0.001, 0.999],
    ['toplam', 841, 121, 0.046, 0.953]
  ];
  var FILES = {
    bar: '/assets/img/cubuk.webp',
    real: '/assets/img/detay-katman.webp',
    blue: '/assets/img/detay-katman-mavi.webp',
    burger: '/assets/img/burger-sef.webp',
    tek: '/assets/img/burger-tek.webp'
  };
  var HEAD = 'Gloock, Georgia, serif',
    TEXT = 'Newsreader, Georgia, serif';
  var MONTHS = [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık'
  ];

  function fmt(n) {
    return (Math.round((Number(n) || 0) * 10) / 10).toFixed(1).replace('.', ',');
  }
  function whole(n) {
    return Number(n || 0).toLocaleString('tr-TR');
  }
  function edition(data) {
    var m = /^(\d{4})-(\d{2})/.exec((data && data.site && data.site.updated_at) || '');
    return m ? MONTHS[Number(m[2]) - 1] + ' ' + m[1] : '';
  }
  function handle(data) {
    var h = String((data && data.site && data.site.instagram) || '')
      .trim()
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
      .replace(/[\/?#].*$/, '')
      .replace(/^@/, '');
    return h ? '@' + h : '';
  }
  /* Görseldeki yazıda şapkalı harf ve tire olmaz; mekan ve hamburger adlarına dokunulmaz */
  function plain(s) {
    return String(s == null ? '' : s)
      .replace(/[âîûÂÎÛ]/g, function (c) {
        return { â: 'a', î: 'i', û: 'u', Â: 'A', Î: 'İ', Û: 'U' }[c];
      })
      .replace(/(\d)\s*[–—-]\s*(?=\d)/g, '$1 ile ')
      .replace(/\s+[–—-]+\s+|\s*[–—]+\s*/g, ', ')
      .trim();
  }
  function points(s) {
    return plain(s)
      .split(';')
      .map(function (x) {
        x = x.trim();
        return x.charAt(0).toLocaleUpperCase('tr-TR') + x.slice(1);
      })
      .filter(Boolean);
  }
  function slugOf(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f’'`]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
  function ranked(data) {
    return ((data && data.places) || [])
      .filter(function (p) {
        return p.rank != null;
      })
      .slice()
      .sort(function (a, b) {
        return a.rank - b.rank || String(a.name).localeCompare(String(b.name), 'tr');
      });
  }
  /* Sayıya gelen iyelik eki okunuşa göre: 14’ü, 10’u, 6’sı, 90’ı */
  function ek(n) {
    var bir = ['', '’i', '’si', '’ü', '’ü', '’i', '’sı', '’si', '’i', '’u'],
      on = ['', '’u', '’si', '’u', '’ı', '’si', '’ı', '’i', '’i', '’ı'];
    n = Math.round(Number(n) || 0);
    if (!n) return '’ı';
    return n % 10 ? bir[n % 10] : n % 100 ? on[(n % 100) / 10] : n % 1000 ? '’ü' : n % 1e6 ? '’i' : '’u';
  }
  function score(p, k) {
    return Number(p.scores && p.scores[k]) || 0;
  }

  /* mekanın altı burger katmanı: [{ k: katman anahtarı, ad, puan, max }]; ortak/veri.js'teki ile aynıdır */
  function dilimler(D, p) {
    if (tasted(p) && D.tadim) {
      var g = {},
        out = [];
      D.tadim.forEach(function (c) {
        var d = g[c.katman];
        if (!d) {
          d = g[c.katman] = { k: c.katman, ad: plain(c.grup || c.label), puan: 0, max: 0 };
          out.push(d);
        }
        d.puan += ((Number(p.tadim[c.key]) || 0) * c.max) / 10;
        d.max += c.max;
      });
      return out;
    }
    return (D.criteria || []).map(function (c) {
      return { k: c.key, ad: plain(c.label), puan: score(p, c.key), max: c.max };
    });
  }
  function tasted(p) {
    return p.kaynak === 'tadim' && !!p.tadim;
  }
  /* Puanlar nereden geliyor: görselde duran satırlara bakar */
  function source(key, rows) {
    if (key === 'hacim') return 'Google’daki yorum sayısı';
    if (key === 'burger') return 'Bizim puanımız';
    if (key === 'liste') return 'AI analizi, listelere ve tavsiyelere göre';
    var n = rows.filter(function (r) {
      return r.tasted;
    }).length;
    return !n ? 'AI analizi, Google yorumlarına göre' : n < rows.length ? 'AI ve tadım puanları' : 'Bizim puanımız';
  }
  function scoreNote(p) {
    return tasted(p) ? 'Bizim puanımız' : 'AI puanı, Google yorumlarına göre';
  }

  /* ---------- yazı ---------- */
  function head(ctx, size) {
    ctx.font = '400 ' + size + 'px ' + HEAD;
  }
  function text(ctx, size, weight) {
    ctx.font = (weight || 500) + ' ' + size + 'px ' + TEXT;
  }
  function put(ctx, s, x, y, color, align) {
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(s, x, y);
    ctx.textAlign = 'left';
  }
  function width(ctx, s) {
    return ctx.measureText(s).width;
  }
  function rise(ctx, s) {
    return ctx.measureText(s || 'H').actualBoundingBoxAscent;
  }
  function cut(ctx, s, max) {
    if (width(ctx, s) <= max) return s;
    while (s.length > 1 && width(ctx, s + '…') > max) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '…';
  }
  function wrap(ctx, s, max) {
    var out = [],
      cur = '';
    String(s)
      .split(/\s+/)
      .filter(Boolean)
      .forEach(function (w) {
        var t = cur ? cur + ' ' + w : w;
        if (!cur || width(ctx, t) <= max) cur = t;
        else {
          out.push(cur);
          cur = w;
        }
      });
    if (cur) out.push(cur);
    return out;
  }
  /* Satırları eşitler: son satırda tek kelime kalmaz */
  function even(ctx, s, max) {
    var l = wrap(ctx, s, max),
      n = l.length,
      t;
    if (n < 2) return l;
    for (
      max -= 6;
      max > 60 &&
      (t = wrap(ctx, s, max)).length === n &&
      t.every(function (x) {
        return width(ctx, x) <= max;
      });
      max -= 6
    )
      l = t;
    return l;
  }
  /* Başlığı en çok n satıra sığan en büyük boyda böler */
  function fit(ctx, s, max, min, w, n) {
    for (var size = max; size >= min; size -= 2) {
      head(ctx, size);
      var l = wrap(ctx, s, w);
      if (
        l.length <= n &&
        l.every(function (x) {
          return width(ctx, x) <= w;
        })
      )
        return { size: size, lines: l };
    }
    head(ctx, min);
    return {
      size: min,
      lines: wrap(ctx, s, w)
        .slice(0, n)
        .map(function (x) {
          return cut(ctx, x, w);
        })
    };
  }

  /* Mekan adı: önce küçülür, yer varsa iki satıra iner, en son kısalır */
  function nameFit(ctx, s, room, size, two) {
    var z = size,
      l;
    head(ctx, z);
    while (z > size * 0.72 && width(ctx, s) > room) {
      z -= 1;
      head(ctx, z);
    }
    if (width(ctx, s) <= room) return { size: z, lines: [s] };
    if (two && size * 0.56 >= 26) {
      for (z = Math.round(size * 0.66); z >= size * 0.52; z -= 1) {
        head(ctx, z);
        l = even(ctx, s, room);
        if (
          l.length < 3 &&
          l.every(function (x) {
            return width(ctx, x) <= room;
          })
        )
          return { size: z, lines: l };
      }
    }
    for (z = size * 0.72; z > size * 0.56 && width(ctx, s) > room; z -= 1) head(ctx, z);
    return { size: z, lines: [cut(ctx, s, room)] };
  }

  /* ---------- görseller ---------- */
  var images = {},
    art = {};
  function image(url) {
    if (!images[url])
      images[url] = new Promise(function (ok) {
        var im = new Image();
        im.onload = function () {
          ok(im);
        };
        im.onerror = function () {
          delete images[url];
          ok(null);
        };
        im.src = url;
      });
    return images[url];
  }
  function bevel(ctx, x, y, w, h, c) {
    // köşeler logodaki harfler gibi pahlı
    c = Math.min(c, w / 2, h / 2);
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
  /* Burger dokusundan çubuk. parts: [[kriter, 0..1 arası pay]] */
  function bar(ctx, T, x, y, w, h, parts, shift) {
    ctx.save();
    bevel(ctx, x, y, w, h, Math.max(5, h * 0.2));
    ctx.clip();
    ctx.fillStyle = T.faint;
    ctx.fillRect(x, y, w, h);
    var at = x,
      k = h / 52;
    parts.forEach(function (p) {
      var len = w * Math.max(0, Math.min(1, p[1])),
        row = TEXTURE[p[0]],
        from = ((shift || 0) * 97) % 500,
        dx = 0,
        n;
      if (len < 1) return;
      if (art.bar && row != null) {
        while (dx < len) {
          n = Math.min((1024 - from) * k, len - dx);
          ctx.drawImage(art.bar, from, row * 60 + 4, n / k, 52, at + dx, y, n + 0.5, h);
          dx += n;
          from = 0;
        }
      } else {
        ctx.fillStyle = T.accent;
        ctx.fillRect(at, y, len, h);
      }
      at += len;
      ctx.fillStyle = T.bg;
      ctx.fillRect(at - 2, y, 4, h);
    });
    ctx.restore();
  }
  function stack(data, p) {
    return dilimler(data, p).map(function (d) {
      return [d.k, d.puan / 100];
    });
  }

  /* ---------- üst ve alt satır ---------- */
  function chrome(ctx, L, slide, data) {
    var T = L.T,
      y = L.yan ? 60 : L.safeTop + 52,
      base = L.H - L.safeBottom - (L.yan ? 68 : 58),
      ed = edition(data),
      yer = 'Ankara' + (ed ? ', ' + ed : ''),
      h = handle(data),
      n = slide.total > 1 ? slide.index + ' / ' + slide.total : '';
    if (window.Brand) Brand.draw(ctx, L.pad, y, L.logo, { version: T.logo, tur: L.tur, hal: L.hal });
    if (L.yan) {
      text(ctx, 34, 600);
      put(ctx, yer, L.pad, base - 54, T.text);
      if (n) put(ctx, n, L.pad + L.sw, base - 54, T.text, 'right');
    } else {
      text(ctx, 32, 600);
      put(ctx, yer, L.W - L.pad, y + (L.tur === 'yazi' ? L.logo * 0.88 : 44), T.text, 'right');
      if (slide.type === 'cover') {
        text(ctx, 28, 500);
        put(ctx, slide.source, L.W - L.pad, y + (L.tur === 'yazi' ? L.logo * 0.88 : 44) + 40, T.soft, 'right');
        return;
      }
      text(ctx, 32, 600);
      if (n) put(ctx, n, L.W - L.pad, base, T.text, 'right');
    }
    if (h) {
      text(ctx, L.yan ? 36 : 32, 600);
      put(ctx, h, L.pad, base, T.text);
    } else {
      for (var z = L.yan ? 32 : 27; head(ctx, z), z > 20 && width(ctx, 'Bu burger nereden görünüyor?') > L.sw; z--);
      put(ctx, 'Bu burger nereden görünüyor?', L.pad, base, T.text);
    }
  }
  /* Başlık ve altındaki açıklamalar; altındaki boş y'yi döndürür. Yatayda sol sütunun dibine oturur, sağ taraf boş kalır. */
  function title(ctx, L, s, subs, max) {
    var w = L.sw,
      z = L.yan ? 36 : L.fmt === 'kare' ? 29 : 32,
      T = L.T,
      f,
      y,
      lines = [];
    text(ctx, z, 500);
    (subs || []).filter(Boolean).forEach(function (t, k) {
      even(ctx, t, w).forEach(function (l, i) {
        lines.push([l, !lines.length ? 1.9 : L.yan && !i && k ? 1.75 : 1.3]);
      });
    });
    if (L.yan) {
      f = fit(ctx, s, max, 48, w, 4);
      y =
        L.sb -
        lines.reduce(function (t, l) {
          return t + l[1] * z;
        }, 0) -
        (f.lines.length - 1) * f.size * 1.24;
    } else {
      f = fit(ctx, s, max, 60, w, 1);
      if (width(ctx, f.lines[0]) > w || f.lines[0] !== s) f = fit(ctx, s, max, 44, w, 2);
      y = L.top + Math.max(rise(ctx), rise(ctx, f.lines[0]));
    }
    head(ctx, f.size);
    f.lines.forEach(function (l, i) {
      y += i ? f.size * (L.yan ? 1.24 : 1.3) : 0;
      put(ctx, l, L.pad - f.size * 0.03, y, T.text);
    });
    text(ctx, z, 500);
    lines.forEach(function (l) {
      y += l[1] * z;
      put(ctx, l[0], L.pad, y, T.soft);
    });
    return L.yan ? L.top : y + (L.fmt === 'kare' ? 26 : 44) + (lines.length ? 0 : 14);
  }
  function onAccent(T) {
    return T.accent === '#FFBE3D' ? '#1B1D24' : '#FFFEFA';
  }

  var draw = {};

  draw.cover = function (ctx, L, s) {
    var T = L.T,
      story = L.fmt === 'hikaye',
      kare = L.fmt === 'kare',
      y,
      f,
      w = L.sw,
      max = L.yan ? 164 : 150;
    if (s.lines) {
      f = fit(ctx, s.lines[2], max, 60, w, 1);
      f = { size: f.size, lines: s.lines };
    } else f = fit(ctx, s.title, max, 60, w, 3);
    var lh = f.size * 1.24,
      size = kare ? 74 : 96,
      H = L.H + (story ? -60 : 40),
      nh = size * 1.72;
    head(ctx, f.size);
    y = L.yan ? L.logoAlt + 46 + rise(ctx) : L.top + (story ? 30 : 0) + rise(ctx);
    f.lines.forEach(function (l, i) {
      put(ctx, l, L.pad - f.size * 0.03, y + i * lh, T.text);
    });
    y += (f.lines.length - 1) * lh;
    var top = L.yan ? 72 : y + (kare ? 26 : 56);
    if (art.burger) {
      // burger-sef.webp içindeki burger: 168..1163 x 370..1384
      var bh = L.yan ? Math.min(L.H - 144, (L.w * 1014) / 995) : Math.min(H - top, 900),
        bw = (bh * 995) / 1014;
      if (L.yan) ctx.drawImage(art.burger, 168, 370, 995, 1014, L.x + (L.w - bw) / 2, (L.H - bh) / 2, bw, bh);
      else ctx.drawImage(art.burger, 168, 370, 995, 1014, L.W - L.pad + 26 - bw, H - bh, bw, bh);
    }
    if (L.yan) {
      text(ctx, 36, 500);
      put(ctx, s.source, L.pad, L.sb, T.soft);
      size = 80;
      nh = size * 1.6;
    }
    head(ctx, size);
    var nw = width(ctx, s.chip) + size * 0.9,
      ny = L.yan ? L.sb - 70 - nh : H - (story ? 170 : 130) - nh;
    bevel(ctx, L.pad, ny, nw, nh, 24);
    ctx.fillStyle = T.accent;
    ctx.fill();
    put(ctx, s.chip, L.pad + nw / 2, ny + nh / 2 + rise(ctx) / 2, onAccent(T), 'center');
  };

  function chip(ctx, T, x, base, z) {
    // tadılmış mekanın adının yanındaki küçük etiket
    text(ctx, z, 700);
    var w = width(ctx, 'Tattık') + z * 1.1;
    bevel(ctx, x, base - z * 1.2, w, z * 1.55, 7);
    ctx.fillStyle = T.accent;
    ctx.fill();
    put(ctx, 'Tattık', x + w / 2, base - z * 0.12, onAccent(T), 'center');
  }
  draw.list = function (ctx, L, s) {
    var T = L.T,
      n = s.rows.length,
      big = n <= 3,
      W = L.w,
      X = L.x,
      y0 = title(ctx, L, s.title, s.subs, L.yan ? 104 : n > 6 ? 88 : 108);
    var rowH = Math.min(big ? 300 : n <= 5 ? 210 : 158, (L.bottom - y0) / n),
      note = s.rows.some(function (r) {
        return r.note;
      }),
      under = s.under;
    y0 += Math.max(0, L.bottom - y0 - rowH * n) * (L.yan ? 0.5 : 0.3);
    var some =
        s.rows.some(function (r) {
          return r.tasted;
        }) && !s.allTasted,
      wide = L.yan && rowH < 150,
      yanda = note && !wide && rowH < 104; // sık satırda not, puanın soluna geçer
    if (yanda) note = false;
    var ns = Math.round(
      wide ? Math.min(54, rowH * (note ? 0.43 : 0.5)) : Math.min(big ? 92 : 66, rowH * (note ? 0.32 : 0.39))
    );
    var nz = Math.round(Math.max(wide ? 26 : 23, Math.min(big ? 40 : 32, rowH * 0.18)));
    head(ctx, ns);
    var vw = Math.max.apply(
        null,
        s.rows.map(function (r) {
          return width(ctx, r.value);
        })
      ),
      rw =
        Math.max.apply(
          null,
          s.rows.map(function (r) {
            return width(ctx, String(r.rank));
          })
        ) + (big ? 34 : 26),
      yw = 0;
    if (yanda) {
      text(ctx, nz, 600);
      yw =
        Math.min(
          W * 0.36,
          Math.max.apply(
            null,
            s.rows.map(function (r) {
              return width(ctx, r.note || '');
            })
          )
        ) + 24;
    }
    var tz = Math.round(Math.max(22, ns * 0.5));
    s.rows.forEach(function (r, i) {
      var y = y0 + i * rowH,
        tw = 0,
        base,
        by,
        bh,
        bx,
        bw,
        room,
        f;
      if (some && r.tasted) {
        text(ctx, tz, 700);
        tw = width(ctx, 'Tattık') + tz * 1.1;
      }
      if (wide) {
        // yatayda tek satır: sıra, ad, çubuk, puan
        head(ctx, ns);
        bw = (W - rw - vw) * 0.47;
        bx = X + W - vw - 36 - bw;
        bh = Math.round(rowH * (note && !under ? 0.3 : 0.42));
        room = bx - X - rw - 34;
        base = y + rowH / 2 + rise(ctx) / 2 - (under ? nz * 0.62 : 0);
        by = y + (rowH - bh) / 2 - (note && !under ? nz * 0.6 : 0);
      } else {
        bh = Math.round(Math.min(big ? 52 : 36, rowH * (note ? 0.15 : 0.2)));
        bx = X + rw;
        bw = W - rw;
        room = W - rw - vw - 30 - yw;
        base = y + rowH * (note ? 0.36 : 0.47);
        by =
          under && note
            ? base + nz * 1.2 + rowH * 0.09
            : base + Math.max(rowH * (note ? 0.105 : 0.13), ns * (note ? 0.42 : 0.5)); // harflerin kuyruğu çubuğa değmesin
      }
      head(ctx, ns);
      var vb = wide ? y + rowH / 2 + rise(ctx) / 2 : base;
      put(ctx, String(r.rank), X, vb, T.soft);
      put(ctx, r.value, X + W, vb, T.accent === '#FFBE3D' ? T.accent : T.text, 'right');
      f = nameFit(ctx, r.name, room - (tw ? tw + 18 : 0), ns, true);
      head(ctx, f.size);
      var nw = width(ctx, f.lines[f.lines.length - 1]),
        nb = base + (wide && f.lines.length > 1 ? f.size * 0.56 : 0);
      f.lines.forEach(function (l, k) {
        put(ctx, l, X + rw, nb - (f.lines.length - 1 - k) * f.size * 1.18, T.text);
      });
      if (tw) chip(ctx, T, X + rw + nw + 18, nb, tz);
      bar(ctx, T, bx, by, bw, bh, r.parts, i);
      if (r.note) {
        text(ctx, nz, 600);
        if (yanda) put(ctx, cut(ctx, r.note, yw - 24), X + W - vw - 26, base, T.soft, 'right');
        else if (under)
          put(
            ctx,
            cut(ctx, r.note, room),
            X + rw,
            base + nz * 1.25 + (wide && f.lines.length > 1 ? f.size * 0.56 : 0),
            T.soft
          );
        else put(ctx, cut(ctx, r.note, bw), bx, by + bh + nz * 1.15, T.soft);
      }
    });
  };

  /* Mekan kartı: puanı kadar dolan katmanlar, detay ekranındaki gibi */
  draw.place = function (ctx, L, s, data, photo) {
    var T = L.T,
      p = s.place,
      w = L.sw,
      kare = L.fmt === 'kare',
      total = fmt(p.total),
      meta = [p.rank != null ? 'Ankara’da ' + p.rank + '. sıra' : 'Taslak', plain(p.etiket), plain(p.semt)]
        .filter(Boolean)
        .join(' · '),
      f,
      y;
    if (L.yan) {
      text(ctx, 38, 600);
      put(ctx, scoreNote(p), L.pad, L.sb, T.soft);
      head(ctx, 230);
      y = L.sb - 82;
      put(ctx, total, L.pad - 8, y, T.accent);
      y -= rise(ctx, '7') + 62;
      var free = y - L.logoAlt - 40 - 70,
        k = 3;
      for (var z = 132; z > 56; z -= 2) {
        f = fit(ctx, p.name, z, 40, w, k);
        if (f.lines.length * f.size * 1.2 <= free) break;
      }
      head(ctx, f.size);
      f.lines.forEach(function (l, i) {
        put(ctx, l, L.pad - f.size * 0.03, y - (f.lines.length - 1 - i) * f.size * 1.2, T.text);
      });
      y -= (f.lines.length - 1) * f.size * 1.2 + rise(ctx) + 34;
      text(ctx, 38, 600);
      put(ctx, cut(ctx, meta, w), L.pad, y, T.soft);
      if (photo) photoCard(ctx, L, p, data, photo, L.top);
      else layers(ctx, L, p, data, L.top);
      return;
    }
    y = L.top - (kare ? 14 : 30);
    text(ctx, kare ? 27 : 31, 600);
    put(ctx, cut(ctx, meta, w), L.pad, y + 22, T.soft);
    var ts = kare ? 124 : 184;
    head(ctx, ts);
    var tw = width(ctx, total),
      base = y + 22 + (kare ? 14 : 26) + rise(ctx, '7');
    put(ctx, total, L.W - L.pad + ts * 0.02, base, T.accent, 'right');
    // ad tek satıra sığmazsa iki satır; iki satır sıra yazısına değmeyecek kadar büyür
    var room = w - tw - 44,
      two = Math.floor((base - y - 34) / 2.32);
    f = fit(ctx, p.name, kare ? 92 : 122, two * 0.8, room, 1);
    if (f.lines[0] !== p.name) f = fit(ctx, p.name, two, 34, room, 2);
    head(ctx, f.size);
    f.lines.forEach(function (l, i) {
      put(ctx, l, L.pad - f.size * 0.03, base - (f.lines.length - 1 - i) * f.size * 1.24, T.text);
    });
    y = base + (kare ? 46 : 66);
    text(ctx, kare ? 27 : 31, 600);
    put(ctx, scoreNote(p), L.W - L.pad, y, T.soft, 'right');
    y += kare ? 22 : 36;
    if (photo) photoCard(ctx, L, p, data, photo, y);
    else layers(ctx, L, p, data, y);
  };
  /* Katmanlar kendi boyunda üst üste, yazılar eşit aralıkla yanında; ikisini ince bir çizgi bağlar */
  function layers(ctx, L, p, data, y) {
    var T = L.T,
      kare = L.fmt === 'kare',
      crit = {},
      room = L.bottom - y,
      most = kare ? 480 : L.yan ? 620 : 580,
      sum,
      bw,
      k0,
      gap,
      step,
      rows;
    dilimler(data, p).forEach(function (d) {
      crit[d.k] = d;
    });
    rows = LAYERS.filter(function (k) {
      return k[0] === 'toplam' || crit[k[0]];
    });
    sum = rows.reduce(function (t, k) {
      return t + k[2];
    }, 0);
    bw = Math.min(most, ((room - 10 * (rows.length - 1)) * 790) / sum);
    k0 = bw / 790;
    gap = Math.min(kare ? 16 : 26, (room - sum * k0) / (rows.length - 1));
    var all = sum * k0 + gap * (rows.length - 1),
      h0 = Math.min(room, Math.max(all, rows.length * (kare ? 58 : L.yan ? 124 : 106)));
    y += (room - h0) * (L.yan ? 0.5 : 0.3);
    step = h0 / rows.length;
    var iy = y + (h0 - all) / 2,
      link = kare ? 46 : 64,
      tx = L.x + bw + link + 14,
      ls = Math.round(Math.min(L.yan ? 34 : 29, step * 0.28)),
      vs = Math.round(kare ? Math.min(40, step * 0.72) : Math.min(L.yan ? 52 : 44, step * 0.42));
    if (kare) ls = 27;
    rows.forEach(function (k, i) {
      var h = k[2] * k0,
        sumRow = k[0] === 'toplam',
        c = crit[k[0]],
        v = sumRow ? p.total : c.puan,
        max = sumRow ? 100 : c.max;
      var o = Math.max(0, Math.min(1, v / max)),
        x = Math.round(o > 0 ? (k[3] + (k[4] - k[3]) * o) * 790 : 0),
        mid = y + step * (i + 0.5);
      if (art.real && art.blue) {
        if (x < 790) ctx.drawImage(art.blue, x, k[1], 790 - x, k[2], L.x + x * k0, iy, (790 - x) * k0, h);
        if (x > 0) ctx.drawImage(art.real, 0, k[1], x, k[2], L.x, iy, x * k0, h);
      }
      ctx.strokeStyle = T.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(L.x + k[4] * bw + 10, iy + h / 2);
      ctx.lineTo(L.x + bw + 12, iy + h / 2);
      ctx.lineTo(tx - 14, mid);
      ctx.stroke();
      iy += h + gap;
      var name = sumRow ? 'Toplam' : c.ad,
        vb,
        nx = tx + (kare ? 188 : 0),
        wide = L.x + L.w - nx,
        z = ls,
        nw;
      head(ctx, vs);
      vb = kare ? mid + rise(ctx, '7') / 2 : mid + step * 0.04 + rise(ctx, '7');
      put(ctx, fmt(v), tx, vb, sumRow ? T.accent : T.text);
      nw = width(ctx, fmt(v));
      text(ctx, ls, 600);
      put(ctx, '/ ' + max, tx + nw + 10, vb, T.soft);
      while (z > 20 && width(ctx, name) > wide) {
        z -= 1;
        text(ctx, z, 600);
      }
      put(ctx, cut(ctx, name, wide), nx, kare ? vb : mid - step * 0.1, T.text); // karede tek satır
    });
  }
  /* Kapak fotoğrafı varsa: fotoğraf, dokulu çubuk, iki sütun kriter */
  function photoCard(ctx, L, p, data, photo, y) {
    var T = L.T,
      w = L.w,
      crit = dilimler(data, p),
      kare = L.fmt === 'kare',
      rowH = kare ? 46 : 64,
      half = Math.ceil(crit.length / 2),
      bh = kare ? 44 : 60;
    var tail = bh + 26 + half * rowH,
      h = L.bottom - y - tail - (kare ? 22 : 34),
      k = Math.max(w / photo.width, h / photo.height);
    ctx.save();
    bevel(ctx, L.x, y, w, h, 26);
    ctx.clip();
    ctx.drawImage(
      photo,
      L.x + (w - photo.width * k) / 2,
      y + (h - photo.height * k) / 2,
      photo.width * k,
      photo.height * k
    );
    ctx.restore();
    y += h + (kare ? 22 : 34);
    bar(ctx, T, L.x, y, w, bh, stack(data, p), 0);
    y += bh + 26;
    crit.forEach(function (c, i) {
      var col = i < half ? 0 : 1,
        cw = (w - 56) / 2,
        x = L.x + col * (cw + 56),
        base = y + (i % half) * rowH + rowH * 0.62;
      text(ctx, kare ? 26 : 30, 600);
      var m = ' / ' + c.max,
        mw = width(ctx, m),
        v = fmt(c.puan);
      put(ctx, m, x + cw, base, T.soft, 'right');
      put(ctx, v, x + cw - mw, base, T.text, 'right');
      put(ctx, cut(ctx, c.ad, cw - mw - width(ctx, v) - 16), x, base, T.text);
    });
  }

  /* Artı ve eksi karesi */
  draw.why = function (ctx, L, s) {
    var T = L.T,
      y0 = title(ctx, L, s.place.name, [s.source], L.yan ? 120 : 104) + (L.yan ? 0 : 24),
      w = L.w,
      X = L.x,
      room = L.bottom - y0,
      size,
      plan,
      hz = L.yan ? 58 : 50;
    var groups = [
      ['Artılar', s.plus],
      ['Eksiler', s.minus]
    ].filter(function (g) {
      return g[1].length;
    });
    function lay(z, most) {
      var h = 0,
        lh = z * 1.3,
        sep = Math.max(34, z);
      var out = groups.map(function (g) {
        text(ctx, z, 500);
        var it = g[1].slice(0, most || 99).map(function (t) {
          return even(ctx, t, w - z * 1.1);
        });
        h +=
          hz * 2.1 +
          it.reduce(function (t, l) {
            return t + l.length * lh + z * 0.42;
          }, 0) +
          sep;
        return { g: g, it: it };
      });
      return { h: h - sep, lh: lh, z: z, sep: sep, out: out };
    }
    for (size = L.fmt === 'hikaye' || L.yan ? 62 : 56; size >= 24; size -= 1) {
      plan = lay(size);
      if (plan.h <= room) break;
    }
    for (var most = 9; plan.h > room && most > 0; most--) plan = lay(24, most);
    var y = y0 + Math.max(0, room - plan.h) * (L.yan ? 0.5 : 0.3);
    plan.out.forEach(function (o, n) {
      head(ctx, hz);
      put(ctx, o.g[0], X, y + hz, T.accent);
      ctx.fillStyle = T.line;
      ctx.fillRect(X, y + hz * 1.48, w, 3);
      y += hz * 2.1;
      o.it.forEach(function (lines) {
        var q = plan.z * 0.4;
        bevel(ctx, X, y + plan.z * 0.4, q, q, q * 0.28);
        ctx.fillStyle = T.accent;
        ctx.fill();
        text(ctx, plan.z, 500);
        lines.forEach(function (l) {
          put(ctx, l, X + plan.z * 1.1, y + plan.z * 0.86, T.text);
          y += plan.lh;
        });
        y += plan.z * 0.42;
      });
      y += plan.sep;
    });
  };

  /* Tek hamburger: adı büyük, altında mekan, yanında puan */
  draw.burger = function (ctx, L, s) {
    var T = L.T,
      b = s.b,
      kare = L.fmt === 'kare',
      w = L.sw,
      total = fmt(b.puan),
      y,
      f,
      bw,
      bh,
      k = 999 / 934; // burger-tek.webp içindeki burger: 166..1165 x 409..1343
    var meta = s.of > 1 ? 'En iyi hamburger listesinde ' + s.rank + '. sıra' : '',
      kisi = Number(b.kisi) > 1 ? whole(b.kisi) + ' kişinin ortalaması' : '',
      ps = L.yan ? 230 : kare ? 150 : 200,
      z = L.yan ? 38 : kare ? 29 : 33,
      pz = L.yan ? 60 : kare ? 46 : 58;
    function name(max, lines, from) {
      f = fit(ctx, b.ad, max, 44, w, lines);
      head(ctx, f.size);
      f.lines.forEach(function (l, i) {
        put(ctx, l, L.pad - f.size * 0.03, from + i * f.size * 1.18, T.text);
      });
      return from + (f.lines.length - 1) * f.size * 1.18;
    }
    function points(x, base) {
      // puan ve altındaki açıklama
      var note = [kisi].concat('Bizim puanımız').filter(Boolean);
      text(ctx, z, 600);
      note.reverse().forEach(function (t, i) {
        put(ctx, t, x, base - (note.length - 1 - i) * z * 1.35, T.soft);
      });
      head(ctx, ps);
      put(ctx, total, x - ps * 0.03, base - (note.length - 1) * z * 1.35 - z * 2.05, T.accent);
      return base - (note.length - 1) * z * 1.35 - z * 2.05 - rise(ctx, '7');
    }
    if (L.yan) {
      if (b.ad.length > 24) ps = 170;
      var top = points(L.pad, L.sb),
        free;
      y = L.logoAlt + 50;
      text(ctx, z, 600);
      if (meta) {
        put(ctx, meta, L.pad, y + z * 0.7, T.soft);
        y += z * 1.9;
      }
      for (head(ctx, pz); pz > 40 && width(ctx, b.place) > w; head(ctx, pz)) pz -= 2;
      free = top - 34 - pz * 2 - y;
      for (var m = 150; m > 40; m -= 2) {
        f = fit(ctx, b.ad, m, 38, w, 3);
        if (f.lines.length * f.size * 1.18 <= free) break;
      }
      head(ctx, f.size);
      y = name(f.size, 3, y + Math.max(rise(ctx), rise(ctx, f.lines[0])));
      head(ctx, pz);
      put(ctx, cut(ctx, b.place, w), L.pad, y + pz * 1.7, T.soft);
      bh = Math.min(L.H - 190, L.w / k);
      bw = bh * k;
      if (art.tek) ctx.drawImage(art.tek, 166, 409, 999, 934, L.x + (L.w - bw) / 2, (L.H - bh) / 2, bw, bh);
      return;
    }
    y = L.top - (kare ? 14 : 24);
    if (meta) {
      text(ctx, z, 600);
      put(ctx, meta, L.pad, y + 22, T.soft);
      y += kare ? 54 : 74;
    }
    f = fit(ctx, b.ad, kare ? 118 : 156, 44, w, kare ? 2 : 3);
    head(ctx, f.size);
    y = name(f.size, kare ? 2 : 3, y + Math.max(rise(ctx), rise(ctx, f.lines[0])));
    for (head(ctx, pz); pz > 34 && width(ctx, b.place) > w; head(ctx, pz)) pz -= 2;
    y += pz * 1.7;
    put(ctx, cut(ctx, b.place, w), L.pad, y, T.soft);
    y += kare ? 26 : 56;
    head(ctx, ps);
    var sw = Math.max(width(ctx, total), (text(ctx, z, 600), width(ctx, kisi || 'Bizim puanımız'))),
      h = L.bottom - y,
      side = Math.min(L.W - L.pad - sw - 46, h * k),
      foot = ps * 0.78 + z * 3.8 + 30,
      tall = Math.min(w, (h - foot) * k);
    if (tall > side) {
      // hikayede burger üstte, puan altında
      if (art.tek)
        ctx.drawImage(
          art.tek,
          166,
          409,
          999,
          934,
          L.pad + (w - tall) / 2,
          y + (h - foot - tall / k) / 2,
          tall,
          tall / k
        );
      points(L.pad, L.bottom - 18);
    } else {
      if (art.tek)
        ctx.drawImage(
          art.tek,
          166,
          409,
          999,
          934,
          L.pad + Math.max(w - side, sw + 30),
          L.bottom - side / k,
          side,
          side / k
        );
      points(L.pad, L.bottom - 14);
    }
  };

  draw.empty = function (ctx, L, s) {
    title(ctx, L, s.title || 'Gösterilecek veri yok', [s.note], 80);
  };

  /* ---------- slayt listeleri ---------- */
  function row(data, p) {
    return {
      rank: p.rank,
      name: p.name,
      tasted: tasted(p),
      value: fmt(p.total),
      parts: dilimler(data, p).map(function (d) {
        return [d.k, d.puan / 100];
      })
    };
  }
  /* Smash yapanlar, genel puana göre; eşit puan aynı sırayı paylaşır */
  function smashRows(data) {
    var l = ranked(data)
      .filter(function (p) {
        return p.smash;
      })
      .map(function (p) {
        return row(data, p);
      });
    l.forEach(function (x, i) {
      x.general = x.rank;
      x.rank = i && l[i - 1].general === x.general ? l[i - 1].rank : i + 1;
    });
    return l;
  }
  /* Fiyattan memnun olanların payı; eşitse yorum sayısı, o da eşitse genel puan */
  function fiyatRows(data) {
    function order(a, b) {
      return b.iyi * a.n - a.iyi * b.n || b.n - a.n || a.general - b.general;
    }
    var l = ranked(data)
      .map(function (p) {
        var iyi = Number(p.fiyat && p.fiyat.iyi) || 0,
          n = iyi + (Number(p.fiyat && p.fiyat.kotu) || 0);
        return {
          name: p.name,
          iyi: iyi,
          n: n,
          value: n ? '%' + Math.round((iyi / n) * 100) : '',
          note: whole(n) + ' yorumun ' + whole(iyi) + ek(iyi) + ' olumlu',
          parts: [['fiyat', n ? iyi / n : 0]],
          general: p.rank
        };
      })
      .filter(function (x) {
        return x.n >= MIN_FIYAT;
      })
      .sort(order);
    l.forEach(function (x, i) {
      x.rank = i && !order(l[i - 1], x) ? l[i - 1].rank : i + 1;
    });
    return l;
  }
  /* Tek tek hamburgerler: { ad, place, slug, puan, kisi }, puana göre sıralı */
  function burgers(data) {
    var l = ((data && data.burgerler) || [])
      .filter(function (b) {
        return b && b.ad && b.puan != null;
      })
      .slice()
      .sort(function (a, b) {
        return b.puan - a.puan;
      });
    return l.map(function (b, i) {
      var r = i + 1;
      while (r > 1 && fmt(l[r - 2].puan) === fmt(b.puan)) r--;
      return {
        b: b,
        rank: r,
        id: slugOf(b.ad) + '|' + b.slug,
        name: b.ad,
        note: b.place,
        value: fmt(b.puan),
        parts: [['et', b.puan / 100]],
        tasted: true
      };
    });
  }
  /* Benchmark sayfasındaki sıralamanın aynısı; yorum hacmi yorum sayısına göre dizilir */
  function leaders(data, key) {
    if (key === 'genel')
      return ranked(data).map(function (p) {
        return row(data, p);
      });
    if (key === 'burger') return burgers(data);
    if (key === 'smash') return smashRows(data);
    if (key === 'fiyat') return fiyatRows(data);
    var c = criterion(data, key),
      byCount = key === 'hacim';
    if (!c) return [];
    function kat(p) {
      return Number((p.kat || p.scores || {})[key]) || 0;
    } // tadılmış mekanda et, denge ve özgünlük tadımdan gelir
    var l = ranked(data)
      .map(function (p) {
        var v = byCount ? Number(p.google && p.google.reviews) || 0 : Math.round(kat(p) * 10) / 10;
        return {
          name: p.name,
          tasted: tasted(p) && ['et', 'denge', 'ozgunluk'].indexOf(key) >= 0,
          v: v,
          value: byCount ? whole(v) : fmt(v),
          parts: [[key, kat(p) / c.max]],
          general: p.rank
        };
      })
      .sort(function (a, b) {
        return b.v - a.v || a.general - b.general;
      });
    l.forEach(function (x, i) {
      x.rank = i && l[i - 1].v === x.v ? l[i - 1].rank : i + 1;
      if (byCount) x.parts[0][1] = l[0].v ? x.v / l[0].v : 0;
    });
    return l;
  }
  function criterion(data, key) {
    return (
      ((data && data.criteria) || []).filter(function (c) {
        return c.key === key;
      })[0] || null
    );
  }
  /* Paylaşılabilen listeler: [anahtar, ad] */
  function categories(data) {
    var crit = (data && data.criteria) || [],
      known = Object.keys(TITLES).filter(function (k) {
        return FREE.indexOf(k) >= 0 || criterion(data, k);
      });
    return known
      .map(function (k) {
        return [k, TITLES[k]];
      })
      .concat(
        crit
          .filter(function (c) {
            return !TITLES[c.key];
          })
          .map(function (c) {
            return [c.key, plain(c.label)];
          })
      );
  }
  /* Bir karede en çok kaç satır okunur */
  var PER = { hikaye: 10, post: 10, kare: 5, yatay: 10 };
  // Eski çağrılar da çalışır: benchmark, podium, criterion, place
  var OLD = { benchmark: 'liste', podium: 'liste', criterion: 'liste', place: 'mekan', burger: 'hamburger' };
  function slides(kind, opts, data) {
    opts = opts || {};
    data = data || {};
    var out = [],
      name = '',
      key = opts.key || (kind === 'criterion' && opts.criterion) || 'genel',
      count = kind === 'podium' ? 3 : Number(opts.count) || 0;
    kind = OLD[kind] || kind;
    if (kind === 'mekan') {
      var p =
        (data.places || []).filter(function (x) {
          return x.slug === opts.slug;
        })[0] || ranked(data)[0];
      if (!p) out.push({ type: 'empty', title: 'Mekan bulunamadı', note: 'Yayında mekan yok.' });
      else {
        var plus = points(p.artilar),
          minus = points(p.eksiler);
        name = slugOf(p.name);
        out.push({ type: 'place', place: p });
        if (plus.length || minus.length)
          out.push({
            type: 'why',
            place: p,
            plus: plus,
            minus: minus,
            source: tasted(p) ? '' : 'AI analizi, Google yorumlarına göre'
          });
      }
    } else if (kind === 'hamburger') {
      var bl = burgers(data),
        b =
          bl.filter(function (x) {
            return x.id === opts.burger;
          })[0] || bl[0];
      if (b) {
        name = slugOf(b.b.ad + ' ' + b.b.place);
        out.push({ type: 'burger', b: b.b, rank: b.rank, of: bl.length });
      } else out.push({ type: 'empty', title: TITLES.burger, note: EMPTY.burger });
    } else {
      var c = criterion(data, key),
        t = TITLES[key] || (c && plain(c.label)) || '',
        all = leaders(data, key),
        list = count ? all.slice(0, count) : all,
        src = source(key, list),
        per = PER[opts.format] || 10,
        n = Math.ceil(list.length / per),
        at = 0,
        i;
      name = slugOf(t);
      if (!list.length) out.push({ type: 'empty', title: t, note: EMPTY[key] || 'Yayında mekan yok.' });
      else {
        var what =
          key === 'smash'
            ? 'Menüsünde smash burger olanlar'
            : key === 'fiyat'
              ? 'Fiyattan söz eden yorumların yüzde kaçı memnun'
              : c && key !== 'hacim'
                ? plain(c.label) + ', ' + c.max + ' puan üzerinden'
                : '';
        if (opts.kapak == null ? n > 1 : opts.kapak)
          out.push({
            type: 'cover',
            title: t,
            lines:
              key === 'genel'
                ? ['Ankara’nın', 'en iyi', 'hamburgercileri']
                : key === 'burger'
                  ? ['Ankara’nın', 'en iyi', 'hamburgerleri']
                  : null,
            source: src,
            chip:
              list.length < all.length
                ? 'İlk ' + list.length
                : list.length + (key === 'burger' ? ' hamburger' : ' mekan')
          });
        for (i = 0; i < n; i++) {
          // son karede tek başına satır kalmasın diye eşit bölünür
          var take = Math.ceil((list.length - at) / (n - i));
          out.push({
            type: 'list',
            title: t,
            subs: [what, src],
            under: key === 'burger',
            allTasted: src === 'Bizim puanımız',
            rows: list.slice(at, at + take)
          });
          at += take;
        }
      }
    }
    out.forEach(function (s, n) {
      s.dosya = name;
      s.index = n + 1;
      s.total = out.length;
    });
    return out;
  }

  var SIDE = { list: 520, why: 600, place: 720, cover: 860, burger: 800, empty: 1200 }; // yatayda soldaki sütunun eni
  function paint(canvas, slide, o, photo) {
    var key = FORMATS[o.format] ? o.format : 'post',
      F = FORMATS[key],
      T = THEMES[o.theme] || THEMES.mavi,
      story = key === 'hikaye',
      kare = key === 'kare',
      yan = key === 'yatay',
      tur = LOGOS[o.logo] ? o.logo : 'durbun-yazi',
      ctx = canvas.getContext('2d');
    canvas.width = F.w;
    canvas.height = F.h;
    var L = {
      W: F.w,
      H: F.h,
      pad: yan ? 72 : 64,
      T: T,
      fmt: key,
      yan: yan,
      tur: tur,
      hal: o.hal,
      logo: Math.round((kare ? 88 : 112) * LOGOS[tur].en),
      safeTop: story ? 210 : 0,
      safeBottom: story ? 300 : 0
    };
    L.sw = yan ? SIDE[slide.type] || 600 : L.W - L.pad * 2; // başlığın eni
    L.x = yan ? L.pad + L.sw + 80 : L.pad;
    L.w = L.W - L.pad - L.x; // içeriğin yeri
    L.logoAlt = (yan ? 60 : L.safeTop + 52) + L.logo;
    L.sb = L.H - 210; // yatayda sol sütundaki yazının son satırı
    L.top = yan ? 72 : L.logoAlt + (kare ? 26 : 52) + (tur === 'yazi' ? 22 : 0);
    L.bottom = yan ? L.H - 72 : L.H - L.safeBottom - 58 - (kare ? 46 : 62);
    ctx.textBaseline = 'alphabetic';
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, F.w, F.h);
    (draw[slide.type] || draw.empty)(ctx, L, slide, o.data || {}, photo);
    chrome(ctx, L, slide, o.data || {});
  }
  function render(canvas, slide, o) {
    o = o || {};
    var c = slide && slide.type === 'place' && slide.place && slide.place.cover,
      url = c && c.kind !== 'video' && c.url;
    var logo = window.Brand
      ? Brand.load(LOGOS[o.logo] ? o.logo : 'durbun-yazi', {
          hal: o.hal,
          version: (THEMES[o.theme] || THEMES.mavi).logo
        })
      : null;
    return Promise.all([url ? image(url) : null, logo]).then(function (r) {
      var im = r[0];
      try {
        paint(canvas, slide, o, im);
      } catch (e) {
        if (window.console) console.error('Cards.render', e);
        if (im) paint(canvas, slide, o, null);
      }
      return canvas;
    });
  }
  function ready() {
    var fonts =
      document.fonts && document.fonts.load
        ? [
            document.fonts.load('400 40px Gloock', 'Ağş7'),
            document.fonts.load('500 24px Newsreader', 'Ağş7'),
            document.fonts.load('600 24px Newsreader', 'Ağş7')
          ]
        : [];
    var pics = Object.keys(FILES).map(function (k) {
      return image(FILES[k]).then(function (im) {
        art[k] = im;
      });
    });
    var all = Promise.all(fonts.concat(pics)).catch(function () {});
    return Promise.race([
      all,
      new Promise(function (r) {
        setTimeout(r, 8000);
      })
    ]);
  }

  window.Cards = {
    FORMATS: FORMATS,
    THEMES: THEMES,
    LOGOS: LOGOS,
    slides: slides,
    categories: categories,
    leaders: leaders,
    burgers: burgers,
    dilimler: dilimler,
    render: render,
    ready: ready,
    fmt: fmt,
    edition: edition
  };
})();
