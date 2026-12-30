/* Paylaşım görsellerinde ne yazacağı: açık listeden (GET /api/public/benchmark) slayt listesi çıkarır. Çizmez, sayfaya dokunmaz; çizim cards.js ve yatay.js'te.
   Kareler.slides(tür, seçenekler, data) → [{ tur, …, dosya, index, total }]
     mekan { slug }          mekanın kendi gönderisi          tur: mekan
     skor { slug }           katmanlarıyla skor kartı         tur: skor
     neden { slug }          artılar ve eksiler               tur: neden
     kart { slug }           açık sitedeki pencere: skor kartı, varsa ardından artılar ve eksiler
     liste { key, count, kapak, format }                      tur: kapak, liste
     hamburger { burger } ya da { slug }                      tur: hamburger (puanlanmış hamburger yoksa b: null)
     ikili { slug, slug2 }   iki mekan yan yana               tur: ikili
     duyuru, soru            yalnızca yazı                    tur: duyuru, soru
   Gösterilecek bir şey yoksa tek slayt: { tur: 'bos', baslik, not }.
   Puan, sıra ve AI işareti yalnızca buradan gelir; paylaşım ekranı onları değiştiremez.
   @verir Kareler
   @gerek ortak/ortak ortak/veri */
(function () {
  'use strict';

  var TITLES = Veri.KAT; // liste adları ve sırası benchmark sayfasındakilerle aynıdır
  var FREE = ['genel', 'burger', 'smash', 'fiyat']; // AI kriteri olmayan listeler
  var EMPTY = {
    genel: 'Yayında mekan yok.',
    burger: 'Hamburger puanlandıkça burada çıkar.',
    smash: 'Smash burger yapan mekan işaretlenmemiş.',
    fiyat: 'Yeterince fiyat yorumu olan mekan yok.'
  };
  var MIN_FIYAT = Veri.FIYAT_ESIK; // bundan az fiyat yorumu olan mekan fiyat listesine girmez
  var whole = Ortak.tam;

  function fmt(n) {
    return (Math.round((Number(n) || 0) * 10) / 10).toFixed(1).replace('.', ',');
  }
  function edition(data) {
    var m = /^(\d{4})-(\d{2})/.exec((data && data.site && data.site.updated_at) || '');
    return m ? Ortak.AYLAR[Number(m[2]) - 1] + ' ' + m[1] : '';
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
  /* mekanın altı burger katmanı (ortak/veri.js); adlardaki tire ve şapkalı harf görsele geçmez */
  function dilimler(D, p) {
    return Veri.dilimler(D, p).map(function (d) {
      d.ad = plain(d.ad);
      return d;
    });
  }
  function tasted(p) {
    return p.kaynak === 'tadim' && !!p.tadim;
  }

  /* ---------- sıralamalar ---------- */
  function row(data, p) {
    return {
      p: p,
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
          p: p,
          name: p.name,
          iyi: iyi,
          n: n,
          value: n ? '%' + Math.round((iyi / n) * 100) : '',
          note: whole(n) + ' yorumun ' + Ortak.ekli(iyi) + ' olumlu',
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
        p: mekanBul(data, b.slug),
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
  /* Benchmark sayfasındaki sıralamanın aynısı; yorum hacmi yorum sayısına göre dizilir.
     Veri.sirala ile ayrı durur: burada satır görsele hazır gelir (yazı, parça, tadım işareti) ve yalnızca sırası olan mekanlar girer. İkisinin aynı sırayı verdiğini tests/birim/veri.test.js dener */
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
          p: p,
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
  /* Paylaşılabilen listeler: [anahtar, ad]. Veri.katlar’dan farkı: verisi olmayan smash ve fiyat listesi de sayılır, boş kare çizilir */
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
  var PER = { hikaye: 12, post: 12, kare: 5, yatay: 10 };
  // eski çağrılar da çalışır: benchmark, podium, criterion, place
  var OLD = { benchmark: 'liste', podium: 'liste', criterion: 'liste', place: 'kart', burger: 'hamburger' };
  function mekanBul(data, slug) {
    return (
      ((data && data.places) || []).filter(function (x) {
        return x.slug === slug;
      })[0] || null
    );
  }
  function nedenler(p) {
    return {
      tur: 'neden',
      p: p,
      arti: points(p.artilar),
      eksi: points(p.eksiler),
      kaynak: tasted(p) ? null : { ai: true, yazi: 'analizi, Google yorumlarına göre' }
    };
  }
  /* listenin altındaki kaynak satırı; ai: başına AI etiketi gelir */
  function kaynak(key, rows) {
    if (key === 'hacim') return { yazi: 'Google’daki yorum sayısı' };
    if (key === 'burger') return { yazi: 'Bizim puanımız' };
    if (key === 'liste') return { ai: true, yazi: 'analizi, listelere ve tavsiyelere göre' };
    if (key === 'fiyat') return { ai: true, yazi: 'analizi, Google yorumlarına göre' };
    var n = rows.filter(function (r) {
      return r.ai;
    }).length;
    return n === rows.length
      ? { ai: true, yazi: 'puanları, Google yorumlarına göre' }
      : { yazi: n ? 'AI ve tadım puanları' : 'Bizim puanımız' };
  }
  function listeKareleri(key, count, opts, data) {
    var c = criterion(data, key),
      t = TITLES[key] || (c && plain(c.label)) || '',
      all = leaders(data, key),
      list = count ? all.slice(0, count) : all,
      out = [],
      per = PER[opts.format] || 10,
      n = Math.ceil(list.length / per),
      at = 0,
      src,
      what,
      take;
    if (!list.length) return [{ tur: 'bos', baslik: t, not: EMPTY[key] || 'Yayında mekan yok.' }];
    list.forEach(function (r) {
      r.ai = key !== 'burger' && Veri.aiMi(data, key, r.p);
    });
    src = kaynak(key, list);
    what =
      key === 'smash'
        ? 'Menüsünde smash burger olanlar'
        : key === 'fiyat'
          ? 'Fiyattan söz eden yorumların yüzde kaçı memnun'
          : c && key !== 'hacim'
            ? plain(c.label) + ', ' + c.max + ' puan üzerinden'
            : '';
    if (opts.kapak == null ? n > 1 : opts.kapak)
      out.push({
        tur: 'kapak',
        key: key,
        baslik: t,
        satirlar:
          key === 'genel'
            ? ['Ankara’nın', 'en iyi', 'hamburgercileri']
            : key === 'burger'
              ? ['Ankara’nın', 'en iyi', 'hamburgerleri']
              : null,
        kaynak: src,
        hap:
          list.length < all.length ? 'İlk ' + list.length : list.length + (key === 'burger' ? ' hamburger' : ' mekan')
      });
    for (var i = 0; i < n; i++) {
      // son karede tek başına satır kalmasın diye eşit bölünür
      take = Math.ceil((list.length - at) / (n - i));
      out.push({ tur: 'liste', key: key, baslik: t, ne: what, kaynak: src, rows: list.slice(at, at + take) });
      at += take;
    }
    return out;
  }
  function slides(kind, opts, data) {
    opts = opts || {};
    data = data || {};
    var out = [],
      name = '',
      key = opts.key || (kind === 'criterion' && opts.criterion) || 'genel',
      count = kind === 'podium' ? 3 : Number(opts.count) || 0,
      p,
      q,
      bl,
      b;
    kind = OLD[kind] || kind;
    if (kind === 'duyuru' || kind === 'soru') {
      name = kind;
      out.push({ tur: kind });
    } else if (kind === 'liste') {
      name = slugOf(TITLES[key] || (criterion(data, key) || {}).label);
      out = listeKareleri(key, count, opts, data);
    } else if (kind === 'hamburger') {
      bl = burgers(data);
      b =
        bl.filter(function (x) {
          return x.id === opts.burger;
        })[0] || (opts.slug ? null : bl[0]);
      p = b ? mekanBul(data, b.b.slug) : mekanBul(data, opts.slug);
      if (b || p) {
        name = b ? slugOf(b.b.ad + ' ' + b.b.place) : p.slug;
        out.push({ tur: 'hamburger', b: b ? b.b : null, p: p, sira: b ? b.rank : null, kac: bl.length });
      } else out.push({ tur: 'bos', baslik: TITLES.burger, not: EMPTY.burger });
    } else {
      p = mekanBul(data, opts.slug) || ranked(data)[0];
      if (!p) out.push({ tur: 'bos', baslik: 'Mekan bulunamadı', not: 'Yayında mekan yok.' });
      else {
        name = p.slug || slugOf(p.name);
        if (kind === 'ikili') {
          q = mekanBul(data, opts.slug2);
          if (!q || q === p)
            q = ranked(data).filter(function (x) {
              return x !== p && tasted(x) === tasted(p);
            })[0];
          if (!q) out.push({ tur: 'bos', baslik: '', not: 'Karşılaştıracak ikinci mekan yok.' });
          else if (tasted(q) !== tasted(p))
            out.push({
              tur: 'bos',
              baslik: '',
              not: 'Birini tattık, birini tatmadık. Puanlar aynı ölçekte değil, yan yana konmaz.'
            });
          else {
            name += '-' + q.slug;
            out.push({ tur: 'ikili', p: p, q: q });
          }
        } else if (kind === 'skor' || kind === 'kart') {
          out.push({ tur: 'skor', p: p });
          q = nedenler(p);
          if (kind === 'kart' && (q.arti.length || q.eksi.length)) out.push(q);
        } else if (kind === 'neden') {
          q = nedenler(p);
          out.push(
            q.arti.length || q.eksi.length
              ? q
              : { tur: 'bos', baslik: p.name, not: 'Bu mekana artı ya da eksi yazılmamış.' }
          );
        } else out.push({ tur: 'mekan', p: p });
      }
    }
    out.forEach(function (s, n) {
      s.dosya = name;
      s.index = n + 1;
      s.total = out.length;
    });
    return out;
  }

  window.Kareler = {
    slides: slides,
    categories: categories,
    leaders: leaders,
    burgers: burgers,
    dilimler: dilimler,
    ranked: ranked,
    tasted: tasted,
    mekanBul: mekanBul,
    fmt: fmt,
    plain: plain,
    edition: edition,
    handle: handle
  };
})();
