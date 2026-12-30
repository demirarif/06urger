/* Panelde mekanın logosu: seçilen resmi sitedeki plakaya yerleştirir, yükler, zeminini seçtirir, kaldırır.
   Kural onaylı logolarınkiyle aynıdır: resim 560 x 320 plakanın ortasında durur (iki katı çizilir), uzatılmaz, kesilmez, yatan hapın yuvarlak uçlarına değmez.
   Kenarındaki boşluk kırpılır. Beyaz zemin saydamlaşır, plakanın kendi rengi görünür; başka tek renk zemin plakayı doldurur. İkisi de kutu gibi durmaz.
   @gerek panel/cekirdek panel/medya panel/sor ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    esc = P.esc,
    $ = P.$,
    $$ = P.$$,
    api = P.api,
    toast = P.toast,
    fail = P.fail;
  var EN = 560,
    BOY = 320,
    KAT = 2,
    YUVA = { key: 'logo', kind: 'photo', label: 'Logo' };

  function tuval(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  /* sunucu da ilk baytlara bakar (sunucu/medya.py); burada bakılması yüklemeden önce söylemek için */
  function tanidik(file) {
    return file
      .slice(0, 12)
      .arrayBuffer()
      .then(function (b) {
        var s = String.fromCharCode.apply(null, new Uint8Array(b));
        return /^(\x89PNG|\xff\xd8\xff|RIFF[\s\S]{4}WEBP)/.test(s);
      });
  }
  function resimAc(file) {
    return new Promise(function (tamam, olmadi) {
      var u = URL.createObjectURL(file),
        i = new Image();
      i.onload = function () {
        URL.revokeObjectURL(u);
        tamam(i);
      };
      i.onerror = function () {
        URL.revokeObjectURL(u);
        olmadi(new Error('Bu resim açılamadı. Başka bir dosya dene.'));
      };
      i.src = u;
    });
  }
  /* resmin kenarına bakar: saydam mı, tek renk mi, dolu mu. Tek renkse o rengi [r, g, b] olarak döndürür */
  function zemin(d, w, h) {
    var p = [],
      i;
    for (i = 0; i < w; i++) p.push(i, (h - 1) * w + i);
    for (i = 0; i < h; i++) p.push(i * w, i * w + w - 1);
    function say(f) {
      return p.filter(f).length / p.length;
    }
    if (
      say(function (n) {
        return d[n * 4 + 3] < 16;
      }) > 0.1
    )
      return 'saydam';
    var renk = [0, 1, 2].map(function (k) {
      return p
        .map(function (n) {
          return d[n * 4 + k];
        })
        .sort(function (a, b) {
          return a - b;
        })[p.length >> 1];
    });
    return say(function (n) {
      return uzak(d, n * 4, renk) < 24;
    }) > 0.92
      ? renk
      : 'dolu';
  }
  function uzak(d, n, r) {
    return Math.max(Math.abs(d[n] - r[0]), Math.abs(d[n + 1] - r[1]), Math.abs(d[n + 2] - r[2]));
  }
  /* beyaz zemin saydam olur, renkler beyaz üstündeki görünüşünü korur */
  function beyaziSil(d, r) {
    for (var n = 0; n < d.length; n += 4) {
      var a = 1 - Math.min(1, d[n] / r[0], d[n + 1] / r[1], d[n + 2] / r[2]);
      if (a < 0.05) a = 0;
      for (var k = 0; a && k < 3; k++) d[n + k] = Ortak.sinir((d[n + k] - (1 - a) * r[k]) / a, 0, 255);
      d[n + 3] = Math.round(a * d[n + 3]);
    }
  }
  /* plakadaki boyu (560 x 320 ölçeğinde): kare ve dik logo yükseklikle, yatık logo enle sınırlanır; köşeleri yuvarlak uçlara değmeyene kadar küçülür */
  function olcu(w, h) {
    var o = w / h,
      en = o <= 1.25 ? BOY * 0.9 * o : Math.min(448, 262.4 * o);
    while (Math.hypot(Math.max(0, en / 2 - 120), en / o / 2) > 140.8) en *= 0.985;
    return [en, en / o];
  }
  /* dosyadan plakaya: {blob, url, kendi: resmin kendi zemini kaldı mı} */
  function hazirla(file) {
    if (file.size > 600 * 1024 * 1024) return Promise.reject(new Error('Dosya 600 MB sınırını aşıyor.'));
    return tanidik(file)
      .then(function (ok) {
        if (!ok) throw new Error('Logo PNG, JPEG ya da WebP olmalı.');
        return resimAc(file);
      })
      .then(function (img) {
        var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)),
          w = Math.max(1, Math.round(img.naturalWidth * k)),
          h = Math.max(1, Math.round(img.naturalHeight * k)),
          c = tuval(w, h),
          x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        var g = x.getImageData(0, 0, w, h),
          d = g.data,
          z = zemin(d, w, h),
          renk = Array.isArray(z) ? z : null;
        if (renk && Math.min.apply(null, renk) > 235) {
          beyaziSil(d, renk);
          x.putImageData(g, 0, 0);
          z = 'saydam';
          renk = null;
        }
        var kutu = [w, h, -1, -1];
        for (var y = 0; y < h; y++)
          for (var n = 0; n < w; n++) {
            var q = (y * w + n) * 4;
            if (renk ? uzak(d, q, renk) > 28 : z === 'dolu' || d[q + 3] > 16)
              kutu = [Math.min(kutu[0], n), Math.min(kutu[1], y), Math.max(kutu[2], n), Math.max(kutu[3], y)];
          }
        if (kutu[2] < 0) throw new Error('Bu resimde logo görünmüyor, dosya boş.');
        var kw = kutu[2] - kutu[0] + 1,
          kh = kutu[3] - kutu[1] + 1,
          b = olcu(kw, kh),
          t = tuval(EN * KAT, BOY * KAT),
          tx = t.getContext('2d');
        if (renk) {
          tx.fillStyle = 'rgb(' + renk.join(',') + ')';
          tx.fillRect(0, 0, t.width, t.height);
        }
        tx.imageSmoothingQuality = 'high';
        tx.drawImage(
          c,
          kutu[0],
          kutu[1],
          kw,
          kh,
          (EN - b[0]) * 0.5 * KAT,
          (BOY - b[1]) * 0.5 * KAT,
          b[0] * KAT,
          b[1] * KAT
        );
        return new Promise(function (tamam, olmadi) {
          t.toBlob(function (blob) {
            if (!blob) return olmadi(new Error('Bu resim açılamadı. Başka bir dosya dene.'));
            blob.name = 'logo.png';
            tamam({ blob: blob, url: URL.createObjectURL(blob), kendi: !!renk });
          }, 'image/png');
        });
      });
  }

  /* ---- kart ----
     p: kayıtlı mekan ya da null; l: yeni mekanda seçilen, henüz yüklenmemiş logo ({blob, url, ton}) ya da null */
  function plaka(url, ton) {
    return (
      '<span class="pul' +
      (ton === 'koyu' ? ' koyu' : '') +
      '"><img src="' +
      esc(url) +
      '" alt="" width="560" height="320"></span>'
    );
  }
  function kart(p, l) {
    var url = l ? l.url : p ? p.logo_url : '',
      ton = l ? l.ton : p && p.logo,
      onayli = !!(p && p.logo_onayli);
    return (
      '<h2>Logo</h2>' +
      (url
        ? '<fieldset class="lg-zemin"><legend>Hangi zeminde dursun?</legend>' +
          [
            ['acik', 'Açık'],
            ['koyu', 'Koyu']
          ]
            .map(function (o) {
              return (
                '<label><input type="radio" name="logo_ton" value="' +
                o[0] +
                '"' +
                (ton === o[0] ? ' checked' : '') +
                '>' +
                plaka(url, o[0]) +
                '<span>' +
                o[1] +
                '</span></label>'
              );
            })
            .join('') +
          '</fieldset>'
        : '<div class="lg-simdi">' +
          (p ? P.plaka(p) : '') +
          '<p>' +
          (onayli ? 'Sitede onaylı logosu var.' : 'Logosu yok, yerinde adının ilk harfi durur.') +
          '</p></div>') +
      '<div class="lg-is"><label class="dugme ikincil k"><input type="file" hidden data-logo accept="' +
      P.KABUL.photo +
      '">' +
      Ortak.ik('foto') +
      '<span>' +
      (url ? 'Logoyu değiştir' : 'Logo yükle') +
      '</span></label>' +
      (url ? '<button type="button" class="dugme yazi k" data-logosil>Logoyu kaldır</button>' : '') +
      '</div><p class="lg-not" role="status"></p><p class="ad-soluk ad-kucuk">PNG, JPEG ya da WebP. Kenarındaki boşluk kırpılır, logo plakanın ortasına oturur, uzatılmaz.' +
      (onayli ? ' Yüklediğin logo sitedeki onaylı logonun yerine geçer, kaldırınca onaylı logo geri gelir.' : '') +
      '</p>'
    );
  }

  /* kok: kartın kendisi (section). Kayıtlı mekanda her iş hemen sunucuya gider; yeni mekanda seçilen logo taslakta (d.logo) bekler, mekan kaydedilince yüklenir */
  function bagla(kok, p, d, degisti) {
    function ciz(not) {
      if (!kok.isConnected) return;
      if (p) p = P.place(p.id) || p;
      kok.innerHTML = kart(p, d.logo);
      $('.lg-not', kok).textContent = not || '';
      bag();
    }
    function yaz(t) {
      var n = $('.lg-not', kok);
      if (n) n.textContent = t;
    }
    function sonra(mesaj, not) {
      return P.loadOverview().then(function () {
        ciz(not);
        toast(mesaj, 'ok');
        if (degisti) degisti();
      });
    }
    function sec(file) {
      if (!file) return;
      yaz('Logo hazırlanıyor…');
      hazirla(file)
        .then(function (l) {
          var not = l.kendi ? 'Bu logonun kendi zemini var, zemin seçimi onu değiştirmez.' : '';
          if (!p) {
            d.logo = { blob: l.blob, url: l.url, ton: 'acik' };
            ciz(not);
            degisti();
            return;
          }
          return P.upload(p.id, YUVA, l.blob, function (f) {
            yaz('Yükleniyor… %' + Math.round(f * 100));
          }).then(function () {
            URL.revokeObjectURL(l.url);
            return sonra('Logo yüklendi.', not);
          });
        })
        .catch(function (e) {
          yaz('');
          fail(e);
        });
    }
    function bag() {
      $('[data-logo]', kok).addEventListener('change', function () {
        sec(this.files[0]);
        this.value = '';
      });
      $$('[name=logo_ton]', kok).forEach(function (r) {
        r.addEventListener('change', function () {
          if (!p) {
            d.logo.ton = r.value;
            degisti();
            return;
          }
          api('PUT', '/api/admin/places/' + p.id, { logo_ton: r.value })
            .then(function () {
              return sonra('Logonun zemini değişti.');
            })
            .catch(function (e) {
              ciz();
              fail(e);
            });
        });
      });
      var sil = $('[data-logosil]', kok);
      if (!sil) return;
      sil.addEventListener('click', function () {
        if (!p) {
          d.logo = null;
          ciz();
          return;
        }
        Sor({
          baslik: 'Logo kaldırılsın mı?',
          yazi: p.logo_onayli ? 'Yerine sitedeki onaylı logo geri gelir.' : 'Yerinde mekanın ilk harfi durur.',
          evet: 'Logoyu kaldır',
          sil: true
        }).then(function (c) {
          if (c !== 'evet') return;
          api('DELETE', '/api/admin/media/' + p.logo_no)
            .then(function () {
              return sonra('Logo kaldırıldı.');
            })
            .catch(fail);
        });
      });
    }
    ciz();
  }
  /* yeni mekan kaydedildikten sonra: seçilen logoyu ve zeminini gönderir */
  function yolla(id, l) {
    return P.upload(id, YUVA, l.blob).then(function () {
      return l.ton === 'koyu' ? api('PUT', '/api/admin/places/' + id, { logo_ton: 'koyu' }) : null;
    });
  }

  P.logoBagla = bagla;
  P.logoYolla = yolla;
})();
