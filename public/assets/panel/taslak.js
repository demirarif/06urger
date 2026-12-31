/* Panel, mekanın taslağı: düzenleme ekranı ile ziyaret aynı taslağı doldurur, Kaydet'e basılana kadar siteye hiçbir şey çıkmaz.
   Yüklenen fotoğraf sunucuda görünmeden bekler (panel/medya.js), seçilen logo tarayıcıda (panel/logo.js); ikisi de bu kayıtla geçer.
   @gerek panel/cekirdek panel/puan panel/medya panel/logo panel/kabuk panel/sor ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    vz = P.vz,
    S = P.S,
    num = P.num,
    $ = P.$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    place = P.place,
    notVar = P.notVar,
    ortBos = P.ortBos,
    bosSoru = P.bosSoru,
    fotolar = P.fotolar,
    medyaFarki = P.medyaFarki,
    yuklemeler = P.yuklemeler;

  var TEXT_FIELDS = [
    'name',
    'semt',
    'adres',
    'instagram',
    'menu',
    'artilar',
    'eksiler',
    'notlar',
    'etiket',
    'kaynak',
    'status',
    'ziyaret_tarihi'
  ];
  function makeDraft(p) {
    var d = { id: p ? p.id : null, scores: {}, touched: {} };
    TEXT_FIELDS.forEach(function (f) {
      d[f] = p && p[f] != null ? p[f] : '';
    });
    if (!p) {
      d.kaynak = 'tadim';
      d.status = 'taslak';
    }
    S.ov.criteria.forEach(function (c) {
      d.scores[c.key] = p && p.scores ? Number(p.scores[c.key]) || 0 : 0;
    });
    d.g_rating = p && p.google && p.google.rating != null ? String(p.google.rating) : '';
    d.g_reviews = p && p.google && p.google.reviews != null ? String(p.google.reviews) : '';
    d.tadim = Object.assign({}, p && p.tadim); // giriş yapan kişinin kendi notu
    d.burger = (p && p.burger) || '';
    d.smash = !!(p && p.smash);
    d.f_iyi = p && p.fiyat ? String(p.fiyat.iyi) : '';
    d.f_kotu = p && p.fiyat ? String(p.fiyat.kotu) : '';
    d.branches = JSON.parse(JSON.stringify((p && p.branches) || []));
    d.maps_url = ''; // yalnızca yeni mekanda: ilk konum bu linkten gelir
    d.konum = null; // düzenleme ekranında okunmakta olan konumlar: işlev, söz döner; false gelirse kayıt durur
    d.logo = null; // seçilen logo { blob, url, ton }
    d.logo_ton = ''; // yüklü logonun değişen zemini
    d.medya = {}; // değişen işaretler: fotoğraf no → sitede görünsün mü
    d.yeni = []; // bu taslakta yüklenen, daha kaydedilmemiş fotoğraflar
    d.suren = []; // süren yüklemeler
    d.ilk = Object.assign({}, d, { scores: Object.assign({}, d.scores) }); // kaydedilmiş hali
    return d;
  }
  function fiyatOf(d) {
    if (d.f_iyi === '' && d.f_kotu === '') return null;
    return { iyi: Math.max(0, Math.round(num(d.f_iyi))), kotu: Math.max(0, Math.round(num(d.f_kotu))) };
  }
  /* kayıtlı mekandan yalnızca değişenler gider: o sırada öteki hesabın yazdığı, burada açık duran eski haliyle ezilmez */
  function govde(d) {
    var b = {},
      isaretler = medyaFarki(d);
    function degisen(f) {
      return !d.id || d[f] !== d.ilk[f];
    }
    TEXT_FIELDS.forEach(function (f) {
      if (degisen(f)) b[f] = d[f].trim();
    });
    S.ov.criteria.forEach(function (c) {
      if (d.id && d.scores[c.key] === d.ilk.scores[c.key]) return;
      b.scores = b.scores || {};
      b.scores[c.key] = d.scores[c.key];
    });
    if (degisen('smash')) b.smash = d.smash;
    if (degisen('f_iyi') || degisen('f_kotu')) b.fiyat = fiyatOf(d);
    if (!d.id) b.maps_url = d.maps_url;
    if (d.logo || d.logo_ton) b.logo_ton = d.logo ? d.logo.ton : d.logo_ton;
    if (isaretler) b.medya = isaretler;
    if (d.touched.not) {
      b.tadim = notVar(d) ? d.tadim : null;
      b.burger = d.burger.trim();
    }
    if (d.touched.google && (d.g_rating !== '' || d.g_reviews !== '')) {
      b.google = {
        rating: Math.max(0, Math.min(5, num(d.g_rating))),
        reviews: Math.max(0, Math.round(num(d.g_reviews)))
      };
    }
    if (d.touched.branches) {
      b.branches = d.branches
        .filter(function (x) {
          return (x.name || '').trim();
        })
        .map(function (x) {
          var o = {
            name: x.name.trim(),
            adres: (x.adres || '').trim(),
            maps_url: (x.maps_url || '').trim(),
            lat: x.lat == null ? null : x.lat,
            lng: x.lng == null ? null : x.lng
          };
          if (x.reviews != null) o.reviews = x.reviews;
          if (x.rating != null) o.rating = x.rating;
          return o;
        });
    }
    return b;
  }

  /* ---- yarım kalan ziyaret ----
     Ziyaret mekanda, telefonda yapılır: tarayıcı sayfayı kapatırsa kaydedilmemiş not, yazı ve işaretler bu cihazda durur, mekan iki gün içinde açılınca geri gelir */
  var IKI_GUN = 1728e5,
    SAKLANAN = ['notlar', 'artilar', 'eksiler', 'kaynak', 'ziyaret_tarihi'];
  function anahtar(d) {
    return '06urger-ziyaret:' + S.user.id + ':' + d.id;
  }
  function sakla(d) {
    var k = { an: Date.now(), medya: d.medya, yeni: d.yeni };
    SAKLANAN.forEach(function (f) {
      if (d[f] !== d.ilk[f]) k[f] = d[f];
    });
    if (d.touched.not) {
      k.tadim = d.tadim;
      k.burger = d.burger;
    }
    try {
      localStorage.setItem(anahtar(d), JSON.stringify(k));
    } catch (e) {
      /* kapalı */
    }
  }
  function unut(d) {
    try {
      localStorage.removeItem(anahtar(d));
    } catch (e) {
      /* kapalı */
    }
  }
  function geriGetir(d) {
    var k = null;
    try {
      k = JSON.parse(localStorage.getItem(anahtar(d)));
    } catch (e) {
      /* kapalı ya da bozuk */
    }
    if (!k) return;
    if (Date.now() - k.an > IKI_GUN) return unut(d);
    delete k.an;
    k.yeni = k.yeni.filter(function (y) {
      return fotolar(d).some(function (m) {
        return m.id === y.id;
      });
    });
    d.touched.not = d.touched.yayin = !!k.tadim;
    d.touched.alan = Object.keys(k).length > 2; // medya ile yeni hep var; işaretlere hal() kendisi bakar
    Object.assign(d, k);
  }

  /* ---- açık taslak: S.draft, mekanı S.draftId, kaydedilmemiş bir şey varsa S.dirty ---- */
  function taslak(id) {
    if (!S.draft || !S.dirty || String(S.draftId) !== String(id)) {
      S.draft = makeDraft(place(id));
      S.draftId = id;
      if (S.draft.id) geriGetir(S.draft);
      hal();
    }
    return S.draft;
  }
  /* kaydedilmemiş bir şey var mı; kaydetme çubuğu buna göre görünür */
  function hal() {
    var d = S.draft,
      cubuk = $('#kayit');
    S.dirty = !!d && !!(d.touched.alan || d.logo || d.logo_ton || d.suren.length || medyaFarki(d));
    if (cubuk) cubuk.hidden = !S.dirty;
    P.kayitVar();
    if (!d || !d.id) return;
    if (!S.dirty) unut(d);
    else if (!vz.hidden) sakla(d);
  }
  function degisti() {
    S.draft.touched.alan = true;
    hal();
  }
  /* ilk not girilince listedeki puan AI'dan bizimkine geçer; kaynağı elle seçen seçtiğinde kalır */
  function notDegisti() {
    var d = S.draft;
    d.touched.yayin = d.touched.not = true;
    if (!d.touched.kaynak && notVar(d)) d.kaynak = 'tadim';
    degisti();
  }
  function bitti(d) {
    if (d.id) unut(d);
    S.draft = null;
    S.dirty = false;
  }
  /* kaydetmeden çıkınca silinecek fotoğraflar, soruda söylenir: "yüklediğin 2 fotoğraf" */
  function gidecek(d) {
    var n = d.yeni.length + d.suren.length;
    return n ? 'yüklediğin ' + (n > 1 ? n + ' ' : '') + 'fotoğraf' : '';
  }
  /* kaydetmeden çıkmak: yazılanlar gider, bu taslakta yüklenen fotoğraflar silinir; bu arada başkasının siteye koyduğu kalır */
  function birak() {
    var d = S.draft,
      p = place(d.id),
      giden = fotolar(d).filter(function (m) {
        return (
          !m.secili &&
          d.yeni.some(function (y) {
            return y.id === m.id;
          })
        );
      });
    bitti(d);
    if (!p) return;
    p.media = p.media.filter(function (m) {
      return giden.indexOf(m) < 0;
    });
    giden.reduce(function (once, m) {
      return once
        .then(function () {
          return api('DELETE', '/api/admin/media/' + m.id);
        })
        .catch(function () {}); // silinemeyen panelde kalır, sitede zaten görünmez
    }, Promise.resolve());
  }

  /* ---- kaydetme ---- */
  function denetle(d) {
    var ad = $('[data-f="name"]');
    if (!d.name.trim()) {
      toast('Mekan adı gerekli.', 'hata');
      if (ad) ad.focus();
      return false;
    }
    if (
      d.branches.some(function (b) {
        var u = (b.maps_url || '').trim();
        return u && u.indexOf('https://') !== 0;
      })
    ) {
      toast('Harita linki https:// ile başlamalı.', 'hata');
      return false;
    }
    return true;
  }
  function bosSor(d) {
    if (!d.touched.yayin || d.status !== 'yayinda' || d.kaynak !== 'tadim' || !ortBos(d)) return true;
    return Sor(bosSoru(d, 'Yine de kaydet')).then(function (c) {
      return c === 'evet';
    });
  }
  /* kayıtlı mekanın logosu önce gider: yüklenemezse hiçbir şey kaydedilmemiş olur. Yeni mekanın logosu mekan açılınca yüklenir */
  function yolla(d) {
    var yeni = !d.id,
      yayin = d.status !== d.ilk.status,
      istek = yeni
        ? api('POST', '/api/admin/places', govde(d))
        : (d.logo ? P.logoYolla(d.id, d.logo) : Promise.resolve()).then(function () {
            return api('PUT', '/api/admin/places/' + d.id, govde(d));
          });
    function soyle(yazi, tur) {
      toast(yazi, tur || 'ok');
    }
    return istek
      .then(function (r) {
        bitti(d);
        if (yeni && d.logo)
          return P.logoYolla(r.place.id, d.logo).then(
            function () {
              soyle('Mekan ve logosu eklendi.');
              return r;
            },
            function () {
              soyle('Mekan eklendi, logosu yüklenemedi.', 'hata');
              return r;
            }
          );
        soyle(
          yeni
            ? 'Mekan eklendi.'
            : !yayin
              ? 'Kaydedildi.'
              : d.status === 'yayinda'
                ? 'Yayında. Liste güncellendi.'
                : 'Taslak olarak kaydedildi.'
        );
        return r;
      })
      .then(function (r) {
        return loadOverview().then(function () {
          return r;
        });
      });
  }
  /* Süren yükleme ve okunmakta olan konum beklenir; biri olmazsa hiçbir şey kaydedilmez. Söz: kaydedildiyse sunucunun yanıtı, yoksa null.
     dugme: işin adı bunda yazar. soru(d): kaydetmeden önce sorulan; verilmezse yalnızca boş kriter sorulur */
  var suruyor = false; // kayıt sürerken ikinci kez basılırsa mekan iki kez açılmasın
  function saveDraft(dugme, soru) {
    var d = S.draft;
    if (!d || suruyor || !denetle(d)) return Promise.resolve(null);
    suruyor = true;
    function adim(yazi, is) {
      var birakDug = dugme ? Ortak.mesgul(dugme, yazi) : function () {};
      return is(d).then(
        function (x) {
          birakDug();
          return x;
        },
        function (h) {
          birakDug();
          throw h;
        }
      );
    }
    return adim('Fotoğraf yükleniyor', yuklemeler)
      .then(function (t) {
        return t && (!d.konum || adim('Konum okunuyor', d.konum));
      })
      .then(function (t) {
        return t && (soru || bosSor)(d);
      })
      .then(function (t) {
        return t ? adim('Kaydediliyor', yolla) : null;
      })
      .catch(function (h) {
        fail(h);
        return null;
      })
      .then(function (r) {
        suruyor = false;
        return r;
      });
  }

  P.taslak = taslak;
  P.taslakHali = hal;
  P.taslakDegisti = degisti;
  P.notDegisti = notDegisti;
  P.taslakBitti = bitti;
  P.taslakBirak = birak;
  P.gidecek = gidecek;
  P.saveDraft = saveDraft;
})();
