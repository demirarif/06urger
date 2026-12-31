/* 06urger misafir sayfası: giriş, mekan seçimi, değerlendirme (fotoğraflar, notlar, yazılar), onaya gönderme. Kriterler, oranlar ve çekim alanları API'den gelir.
   Değerlendirme panelde onaylanınca yayınlanır; yayındayken burada yalnızca okunur.
   @gerek ortak/brand ortak/ortak ortak/veri ortak/yuzluk panel/sor misafir/dosya */
(function () {
  'use strict';
  var kok = document.getElementById('ms');
  var S = { ad: '', site: '', tadim: [], yerler: [], ara: '', listeY: 0, gonderilen: null, uyari: '' };

  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  var esc = Ortak.esc,
    ik = Ortak.ik;
  function yuvarla(n) {
    return Math.round(n * 10 + 1e-6) / 10;
  }
  function fmt(n) {
    return yuvarla(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  }
  // arama Türkçe harfe takılmasın: "sogan" yazan "Soğan"ı bulur. Taslağın telefondaki adı da bundan çıkar (anahtar), bu yüzden Ortak.sade ile birleşmez: o kesme işaretini de siler, eski taslaklar bulunamazdı
  function sade(t) {
    return String(t)
      .toLocaleLowerCase('tr')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function api(yontem, yol, govde) {
    var o = { method: yontem, credentials: 'same-origin', headers: {} };
    if (yontem !== 'GET') {
      o.headers['X-Requested-With'] = '06urger';
      o.headers['Content-Type'] = 'application/json';
      o.body = JSON.stringify(govde || {});
    }
    return fetch(yol, o).then(
      function (r) {
        return r
          .json()
          .catch(function () {
            return {};
          })
          .then(function (j) {
            if (r.ok) return j;
            var e = new Error(j.error || 'Bir sorun oldu. Yeniden dene.');
            e.durum = r.status;
            e.kod = j.kod;
            throw e;
          });
      },
      function () {
        throw new Error('Bağlantı kurulamadı. Yeniden dene.');
      }
    );
  }

  /* ---- gönderilmemiş notlar: kişi ve mekan başına telefonda durur ---- */
  var yedek = {}; // tarayıcı saklamaya izin vermezse sayfa açık kaldıkça burada
  function anahtar(id) {
    return '06urger-misafir:' + sade(S.ad) + ':' + id;
  }
  function taslakOku(id) {
    var k = anahtar(id),
      t = yedek[k];
    try {
      t = localStorage.getItem(k) || t;
    } catch (e) {
      /* kapalı */
    }
    try {
      return t ? Object.assign(bos({}), JSON.parse(t)) : null;
    } catch (e) {
      return null;
    }
  }
  function taslakYaz(id, d) {
    var k = anahtar(id);
    if (d) yedek[k] = JSON.stringify(d);
    else delete yedek[k];
    try {
      if (d) localStorage.setItem(k, yedek[k]);
      else localStorage.removeItem(k);
    } catch (e) {
      /* kapalı */
    }
  }
  var YAZI = ['burger', 'yorum', 'artilar', 'eksiler'];
  function bos(p) {
    var b = p.benim || {},
      d = { notlar: Object.assign({}, b.notlar) };
    YAZI.forEach(function (k) {
      d[k] = b[k] || '';
    });
    return d;
  }
  function ozet(d) {
    return JSON.stringify([
      S.tadim.map(function (c) {
        return d.notlar[c.key] == null ? null : d.notlar[c.key];
      }),
      YAZI.map(function (k) {
        return d[k].trim();
      })
    ]);
  }

  function toplam(d) {
    return Ortak.tadimToplam(d.notlar, S.tadim);
  }
  function dolu(d) {
    return S.tadim.filter(function (c) {
      return d.notlar[c.key] != null;
    }).length;
  }

  function yarim(p) {
    return !!taslakOku(p.id) || (!!p.benim && p.benim.durum === 'taslak') || Dosya.suren(p.id) + Dosya.kalan(p.id) > 0;
  }

  function ciz(html, sinif) {
    Dosya.kapat();
    kok.className = 'ms ' + sinif;
    document.body.className = sinif.split(' ')[0] + '-sayfa';
    kok.innerHTML = html;
    window.scrollTo(0, 0);
  }
  function odak(sec) {
    var e = $(sec, kok);
    if (e) e.focus({ preventScroll: true });
  }

  /* ---- 1. giriş ---- */
  function giris() {
    ciz(
      '<form class="ms-form cam koyu" novalidate>' +
        Brand.logo({ height: 48, koyu: true }) +
        '<h1 tabindex="-1">Hamburgeri sen de puanla.</h1>' +
        '<p class="ms-uyari" role="status">' +
        esc(S.uyari) +
        '</p>' +
        '<div class="ms-alan"><label for="kod">Misafir kodu</label><input id="kod" name="kod" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="60" enterkeyhint="next" aria-describedby="kod-hata"><p class="ms-hata" id="kod-hata" role="alert"></p></div>' +
        '<div class="ms-alan"><label for="ad">Adın</label><input id="ad" name="ad" type="text" autocomplete="given-name" autocapitalize="words" maxlength="40" enterkeyhint="go" aria-describedby="ad-not ad-hata"><p class="ms-hata" id="ad-hata" role="alert"></p><p class="ms-ipucu" id="ad-not">Adını yalnızca Arif görür.</p></div>' +
        '<button class="dugme" type="submit">Başla</button></form>',
      'ms-giris isinli'
    );
    S.uyari = '';
    var f = $('form', kok),
      dug = $('button', f);
    function hata(alan, t) {
      $('#' + alan + '-hata').textContent = t;
      if (t) {
        f[alan].setAttribute('aria-invalid', 'true');
        f[alan].focus();
      } else f[alan].removeAttribute('aria-invalid');
    }
    ['kod', 'ad'].forEach(function (a) {
      f[a].addEventListener('input', function () {
        hata(a, '');
      });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (dug.disabled) return;
      var kod = f.kod.value.trim(),
        ad = f.ad.value.trim();
      hata('ad', ad.length < 2 ? 'Adını yaz, en az 2 harf.' : '');
      hata('kod', kod ? '' : 'Misafir kodunu yaz.');
      if (!kod || ad.length < 2) return;
      dug.disabled = true;
      var bitti = Ortak.mesgul(dug, 'Giriliyor');
      api('POST', '/api/misafir/giris', { kod: kod, ad: ad })
        .then(function (r) {
          S.ad = r.misafir.ad;
          return yukle();
        })
        .then(yonlendir)
        .catch(function (h) {
          bitti();
          dug.disabled = false;
          hata(h.durum === 400 ? 'ad' : 'kod', h.message);
        });
    });
  }

  function yukle() {
    return api('GET', '/api/misafir/mekanlar').then(function (r) {
      S.tadim = r.tadim;
      S.yerler = r.places.sort(function (a, b) {
        return a.name.localeCompare(b.name, 'tr');
      });
      Dosya.kur({
        api: api,
        alanlar: r.slots.sort(function (a, b) {
          return b.required - a.required;
        }),
        mekan: function (no) {
          return S.yerler.filter(function (p) {
            return p.id === no;
          })[0];
        },
        kapandi: function () {
          oturumBitti({ durum: 401 });
        }
      });
    });
  }
  function oturumBitti(h) {
    if (h.durum !== 401) return false;
    Dosya.birak();
    S.ad = '';
    S.uyari = 'Oturumun kapandı. Kodunla yeniden gir.';
    giris();
    return true;
  }

  function ust(sol) {
    return '<header class="ms-ust">' + sol + '<button type="button" class="ms-cikis">Çıkış</button></header>';
  }
  function bagCikis() {
    $('.ms-cikis', kok).addEventListener('click', function () {
      if (!S.yerler.some(yarim)) {
        cik();
        return;
      }
      Sor({
        baslik: 'Göndermediğin değerlendirme var.',
        evet: 'Çık'
      }).then(function (c) {
        if (c === 'evet') cik();
      });
    });
    function cik() {
      api('POST', '/api/misafir/cikis')
        .then(function () {
          Dosya.birak();
          S.ad = '';
          S.yerler = [];
          S.ara = '';
          S.listeY = 0;
          S.gonderilen = null;
          history.replaceState(null, '', location.pathname);
          giris();
          odak('h1');
        })
        .catch(function (h) {
          if (!oturumBitti(h)) Ortak.bildir(h.message, 'uyari');
        });
    }
  }

  /* ---- 2. mekan seçimi ---- */
  /* plakaların zemini (açık ya da koyu) açık listeden gelir; o inene kadar ve inmezse baş harf durur */
  var logolar = null;
  function plaka(p) {
    var l = logolar && logolar[p.slug];
    return l && l.logo
      ? '<span class="pul' +
          (l.logo === 'koyu' ? ' koyu' : '') +
          '" aria-hidden="true"><img src="' +
          esc(Veri.logoYolu(l)) +
          '" alt="" width="560" height="320" loading="lazy" decoding="async"></span>'
      : '<span class="pul harf" aria-hidden="true"><b>' + esc(p.name.charAt(0)) + '</b></span>';
  }
  function logoAl(sonra) {
    if (logolar) return;
    logolar = {};
    Ortak.al()
      .then(function (d) {
        d.places.forEach(function (p) {
          logolar[p.slug] = p;
        });
        sonra();
      })
      .catch(function () {
        logolar = null;
      });
  }
  function satirlar() {
    var a = sade(S.ara).trim();
    var l = S.yerler.filter(function (p) {
      return !a || sade(p.name).indexOf(a) > -1;
    });
    if (!l.length) return '<ul class="ms-liste"><li class="ms-yok">Bu adla mekan bulunamadı.</li></ul>';
    // başladıkları ve gönderdikleri üstte, kendi başlığıyla; aramada tek liste
    var benim = a
      ? []
      : l.filter(function (p) {
          return p.benim || yarim(p);
        });
    if (!benim.length) return '<ul class="ms-liste">' + satir(l) + '</ul>';
    return (
      '<h2 class="ms-oncesi">Değerlendirmelerin</h2><ul class="ms-liste">' +
      satir(benim) +
      '</ul><h2 class="ms-oncesi">Mekanlar</h2><ul class="ms-liste">' +
      satir(
        l.filter(function (p) {
          return benim.indexOf(p) < 0;
        })
      ) +
      '</ul>'
    );
  }
  function satir(l) {
    return l
      .map(function (p) {
        var t = yarim(p),
          hal = !t && p.benim ? (p.benim.durum === 'yayinda' ? ' is-yayin">Yayında' : '">Onay bekliyor') : '';
        return (
          '<li><a href="#/puan/' +
          encodeURIComponent(p.slug) +
          '">' +
          plaka(p) +
          '<span class="ms-ad">' +
          esc(p.name) +
          (hal ? '<small class="ms-hal' + hal + '</small>' : '') +
          '</span>' +
          (t
            ? '<span class="ms-taslak">Gönderilmedi</span>'
            : p.benim
              ? '<span class="ms-benim"><span class="gizli">Verdiğin puan: </span>' + fmt(p.benim.puan) + '</span>'
              : '') +
          '</a></li>'
        );
      })
      .join('');
  }
  function liste() {
    ciz(
      ust(Brand.logo({ height: 40, koyu: true })) +
        '<div class="ms-ic"><h1 tabindex="-1">Nerede yedin?</h1><p class="ms-alt"><span>Merhaba ' +
        esc(S.ad) +
        '</span></p></div>' +
        '<div class="ms-ara"><div class="ara"><label for="ara" aria-label="Mekan ara">' +
        ik('ara') +
        '</label><input id="ara" type="search" placeholder="Mekan ara" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="' +
        esc(S.ara) +
        '"></div></div>' +
        '<div class="ms-yerler">' +
        satirlar() +
        '</div>',
      'ms-secim'
    );
    bagCikis();
    var yerler = $('.ms-yerler', kok);
    $('#ara').addEventListener('input', function () {
      S.ara = this.value;
      yerler.innerHTML = satirlar();
    });
    yerler.addEventListener('click', function (e) {
      if (e.target.closest('a')) S.listeY = window.scrollY;
    });
    logoAl(function () {
      if (yerler.isConnected) yerler.innerHTML = satirlar();
    });
    odak('h1');
    window.scrollTo(0, S.listeY);
  }

  /* ---- 3. puanlama ---- */
  function kriter(c, d) {
    var k = esc(c.key),
      ad = esc(c.label),
      y = Yuzluk.parcalar('n-' + k, c.label, d.notlar[c.key], 'dugme ikincil ikon');
    return (
      '<div class="ms-not" data-k="' +
      k +
      '"><label for="n-' +
      k +
      '">' +
      ad +
      ' <small class="ms-pay"></small></label>' +
      y.alan +
      '<button type="button" class="ms-sil" aria-label="' +
      ad +
      ' notunu sil" title="Notu sil">' +
      ik('kapat', 'k') +
      '</button>' +
      y.uyari +
      '<p class="ms-acik">' +
      esc(c.desc) +
      '</p>' +
      '<div class="ms-ayar">' +
      y.eksi +
      y.cubuk +
      y.arti +
      '</div></div>'
    );
  }
  /* on kriter iki öbekte: önce burgerin kendisi (tadim.json'da burger), sonra mekan */
  function obek(ad, l, d) {
    return (
      '<section class="ms-obek"><h2>' +
      ad +
      '</h2><div class="ms-notlar">' +
      l
        .map(function (c) {
          return kriter(c, d);
        })
        .join('') +
      '</div></section>'
    );
  }
  function yaziAlani(k, ad, satir, uzun, d) {
    return (
      '<div class="ms-alan"><label for="' +
      k +
      '">' +
      ad +
      ' <small>İsteğe bağlı</small></label><textarea id="' +
      k +
      '" data-yazi="' +
      k +
      '" rows="' +
      satir +
      '" maxlength="' +
      uzun +
      '">' +
      esc(d[k]) +
      '</textarea></div>'
    );
  }
  function geriUst() {
    return ust('<a class="ms-geri" href="#/">' + ik('geri') + '<span>Mekanlar</span></a>');
  }
  function puanla(p) {
    var ilk = ozet(bos(p)),
      d = taslakOku(p.id) || bos(p);
    ciz(
      geriUst() +
        '<form class="ms-puan" novalidate><div class="ms-ic"><h1 tabindex="-1">' +
        esc(p.name) +
        '</h1></div>' +
        Dosya.karolar() +
        '<div class="ms-alan"><label for="burger">Hangi hamburgeri yedin? <small>İsteğe bağlı</small></label><input id="burger" data-yazi="burger" type="text" maxlength="60" autocomplete="off" placeholder="Prime Burger" value="' +
        esc(d.burger) +
        '"></div>' +
        obek(
          'Hamburger',
          S.tadim.filter(function (c) {
            return c.burger;
          }),
          d
        ) +
        obek(
          'Mekan',
          S.tadim.filter(function (c) {
            return !c.burger;
          }),
          d
        ) +
        '<div class="ms-yazilar">' +
        yaziAlani('yorum', 'Yorumun', 4, 3000, d) +
        yaziAlani('artilar', 'Artılar', 3, 1500, d) +
        yaziAlani('eksiler', 'Eksiler', 3, 1500, d) +
        '</div><div class="ms-cubuk cam koyu koyuda"><p class="ms-hata" role="alert"></p><p class="ms-toplam"><b></b><span>/ 100</span><small></small></p><button class="dugme" type="submit">Onaya gönder</button></div></form>',
      'ms-puanlama'
    );
    bagCikis();
    var f = $('form', kok),
      dug = $('.ms-cubuk .dugme', f),
      hata = $('.ms-cubuk .ms-hata', f);
    Dosya.bagla(f, p);

    function yaz() {
      var b = S.tadim.length - dolu(d);
      $('.ms-toplam b', f).textContent = fmt(toplam(d));
      $('.ms-toplam small', f).textContent = b ? b + ' kriter boş' : 'Hepsi tamam';
    }
    function degisti() {
      hata.textContent = '';
      taslakYaz(p.id, ozet(d) === ilk ? null : d);
      yaz();
    }

    $$('[data-k]', f).forEach(function (el) {
      var k = el.getAttribute('data-k'),
        c = S.tadim.filter(function (x) {
          return x.key === k;
        })[0];
      function pay() {
        var n = d.notlar[k];
        $('.ms-pay', el).textContent =
          n == null
            ? 'En çok ' + c.max + ' puan'
            : c.max + ' üzerinden ' + Ortak.sayi(Yuzluk.puan(Yuzluk.goster(n), c.max)) + ' puan';
      }
      var koy = Yuzluk.bagla(
        el,
        function () {
          return d.notlar[k];
        },
        function (n) {
          if (n == null) delete d.notlar[k];
          else d.notlar[k] = n;
          pay();
          degisti();
        }
      );
      pay();
      $('.ms-sil', el).addEventListener('click', function () {
        koy(null);
        $('input[type=range]', el).focus({ preventScroll: true });
      });
    });
    $$('[data-yazi]', f).forEach(function (i) {
      i.addEventListener('input', function () {
        d[i.getAttribute('data-yazi')] = i.value;
        degisti();
      });
    });
    yaz();
    odak('h1');

    /* gönderme: önce notlar, sonra yüklemeler, sonra eksik fotoğraflar sorulur */
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (dug.disabled) return;
      var b = S.tadim.filter(function (c) {
        return d.notlar[c.key] == null;
      });
      if (b.length) {
        hata.textContent =
          b.length > 3
            ? 'Bütün kriterlere not ver.'
            : 'Boş kalan: ' +
              b
                .map(function (c) {
                  return c.label;
                })
                .join(', ') +
              '.';
        var ilkBos = $('[data-k="' + b[0].key + '"] [data-yuzluk]', f);
        ilkBos.scrollIntoView({ block: 'center' });
        ilkBos.focus({ preventScroll: true });
        return;
      }
      hata.textContent = '';
      dug.disabled = true;
      var bitti = Dosya.suren(p.id) ? Ortak.mesgul(dug, 'Yükleniyor') : function () {};
      Dosya.bekle(p.id).then(function () {
        if (!f.isConnected) return;
        bitti();
        dug.disabled = false;
        if (Dosya.kalan(p.id)) {
          hata.textContent = 'Yüklenemeyen fotoğraf var.';
          $('.ms-karolar .is-hata', f).focus();
          return;
        }
        var ek = Dosya.eksik(p);
        if (!ek.length) return yolla();
        Sor({
          baslik: ek.length + ' fotoğraf eksik.',
          yazi:
            ek
              .map(function (a) {
                return a.label;
              })
              .join(', ') + '.',
          evet: 'Yine de gönder',
          hayir: 'Geri dön'
        }).then(function (c) {
          if (c === 'evet') yolla();
        });
      });
    });
    function yolla() {
      var g = { notlar: d.notlar };
      YAZI.forEach(function (k) {
        g[k] = d[k].trim();
      });
      dug.disabled = true;
      var bitti = Ortak.mesgul(dug, 'Gönderiliyor');
      api('PUT', '/api/misafir/puan/' + p.id, g)
        .then(function (r) {
          p.benim = r.benim;
          taslakYaz(p.id, null);
          S.gonderilen = p;
          S.ara = '';
          S.listeY = 0;
          history.replaceState(null, '', '#/tamam');
          tamam();
        })
        .catch(function (h) {
          if (oturumBitti(h)) return;
          // bu sırada onaylandı: ekran okunur haline döner
          if (h.durum === 409) {
            taslakYaz(p.id, null);
            Ortak.bildir(h.message, 'uyari');
            return yukle().then(yonlendir);
          }
          bitti();
          dug.disabled = false;
          hata.textContent = h.message;
        });
    }
  }

  /* ---- yayındaki değerlendirme: yalnızca okunur ---- */
  function yayinda(p) {
    var b = p.benim;
    function yazi(ad, t) {
      return t ? '<section class="ms-obek"><h2>' + ad + '</h2><p class="ms-okunan">' + esc(t) + '</p></section>' : '';
    }
    ciz(
      geriUst() +
        '<div class="ms-puan"><div class="ms-ic"><h1 tabindex="-1">' +
        esc(p.name) +
        '</h1><p class="ms-alt"><small class="ms-hal is-yayin">Yayında</small></p></div><div class="ms-ozet"><p class="ms-ozet-puan"><b>' +
        fmt(b.puan) +
        '</b><span>/ 100</span></p>' +
        (b.burger ? '<p>' + esc(b.burger) + '</p>' : '') +
        '<a class="dugme ikincil" href="' +
        esc(S.site) +
        '/m/' +
        encodeURIComponent(p.slug) +
        '" target="_blank" rel="noopener">' +
        ik('dis') +
        '<span>Sitede gör</span></a></div>' +
        (b.media.length
          ? '<ul class="ms-resimler">' +
            b.media
              .map(function (m) {
                return '<li title="' + esc(m.slot_label) + '">' + Dosya.resim(Dosya.adresi(m)) + '</li>';
              })
              .join('') +
            '</ul>'
          : '') +
        '<section class="ms-obek"><h2>Notların</h2><dl class="ms-okunan-not">' +
        S.tadim
          .map(function (c) {
            return '<div><dt>' + esc(c.label) + '</dt><dd>' + Yuzluk.goster(b.notlar[c.key]) + '</dd></div>';
          })
          .join('') +
        '</dl></section>' +
        yazi('Yorumun', b.yorum) +
        yazi('Artılar', b.artilar) +
        yazi('Eksiler', b.eksiler) +
        '</div>',
      'ms-okuma'
    );
    bagCikis();
    odak('h1');
  }

  function tamam() {
    var p = S.gonderilen;
    ciz(
      ust(Brand.logo({ height: 40, koyu: true })) +
        '<div class="ms-son"><h1 tabindex="-1">Teşekkürler ' +
        esc(S.ad) +
        '.</h1>' +
        '<p class="ms-sonpuan"><b>' +
        fmt(p.benim.puan) +
        '</b><span>' +
        esc(p.name) +
        (p.benim.burger ? '<br>' + esc(p.benim.burger) : '') +
        '</span></p>' +
        '<p>Onaya gönderildi.</p>' +
        '<a class="dugme" href="#/">Başka mekan puanla</a><a class="ms-duzelt" href="#/puan/' +
        encodeURIComponent(p.slug) +
        '">Değerlendirmemi düzelt</a></div>',
      'ms-tamam'
    );
    bagCikis();
    odak('h1');
  }

  /* ---- yönlendirme: telefonun geri tuşu ekranlar arasında çalışsın ---- */
  function yonlendir() {
    if (!S.ad) return giris();
    var h = location.hash,
      m = /^#\/puan\/(.+)$/.exec(h),
      p = null;
    if (m) {
      try {
        var s = decodeURIComponent(m[1]);
        p = S.yerler.filter(function (x) {
          return x.slug === s;
        })[0];
      } catch (e) {
        /* bozuk adres */
      }
    }
    if (p && p.benim && p.benim.durum === 'yayinda') yayinda(p);
    else if (p) puanla(p);
    else if (h === '#/tamam' && S.gonderilen) tamam();
    else liste();
  }
  window.addEventListener('hashchange', yonlendir);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function basla() {
    api('GET', '/api/misafir/durum')
      .then(function (r) {
        Brand.hal(r.logo);
        S.site = r.site || '';
        if (!r.misafir) return giris();
        S.ad = r.misafir.ad;
        return yukle().then(yonlendir);
      })
      .catch(function (h) {
        if (oturumBitti(h)) return;
        ciz(
          '<div class="ms-son"><p role="alert">' +
            esc(h.message) +
            '</p><button type="button" class="dugme">Yeniden dene</button></div>',
          'ms-tamam'
        );
        $('.dugme', kok).addEventListener('click', basla);
      });
  }
  basla();
})();
