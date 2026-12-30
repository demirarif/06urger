/* 06urger misafir sayfası: giriş, mekan seçimi, puanlama. Kriterler ve oranlar API'den gelir.
   @gerek ortak/brand ortak/ortak ortak/veri panel/sor */
(function () {
  'use strict';
  var kok = document.getElementById('ms');
  var S = { ad: '', tadim: [], yerler: [], ara: '', listeY: 0, gonderilen: null, uyari: '' };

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
      return t ? JSON.parse(t) : null;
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
  function bos(p) {
    var b = p.benim || {};
    return { notlar: Object.assign({}, b.notlar), burger: b.burger || '', yorum: b.yorum || '' };
  }
  function ozet(d) {
    return JSON.stringify([
      S.tadim.map(function (c) {
        return d.notlar[c.key] == null ? null : d.notlar[c.key];
      }),
      d.burger.trim(),
      d.yorum.trim()
    ]);
  }

  function toplam(d) {
    return S.tadim.reduce(function (t, c) {
      return t + ((d.notlar[c.key] || 0) * c.max) / 10;
    }, 0);
  }
  function dolu(d) {
    return S.tadim.filter(function (c) {
      return d.notlar[c.key] != null;
    }).length;
  }

  function ciz(html, sinif) {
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
    });
  }
  function oturumBitti(h) {
    if (h.durum !== 401) return false;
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
      var kalan = S.yerler.some(function (p) {
        return taslakOku(p.id);
      });
      if (!kalan) {
        cik();
        return;
      }
      Sor({
        baslik: 'Göndermediğin notlar var.',
        yazi: 'Bu telefonda dururlar, aynı adla girince devam edersin.',
        evet: 'Çık'
      }).then(function (c) {
        if (c === 'evet') cik();
      });
    });
    function cik() {
      api('POST', '/api/misafir/cikis')
        .then(function () {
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
    return l
      ? '<span class="pul' +
          (l === 'koyu' ? ' koyu' : '') +
          '" aria-hidden="true"><img src="' +
          esc(Veri.logoYolu(p.slug)) +
          '" alt="" width="560" height="320" loading="lazy" decoding="async"></span>'
      : '<span class="pul harf" aria-hidden="true"><b>' + esc(p.name.charAt(0)) + '</b></span>';
  }
  function logoAl(sonra) {
    if (logolar) return;
    logolar = {};
    Ortak.al()
      .then(function (d) {
        d.places.forEach(function (p) {
          logolar[p.slug] = p.logo;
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
    if (!l.length) return '<li class="ms-yok">Bu adla mekan bulunamadı.</li>';
    return l
      .map(function (p) {
        var t = taslakOku(p.id);
        return (
          '<li><a href="#/puan/' +
          encodeURIComponent(p.slug) +
          '">' +
          plaka(p) +
          '<span class="ms-ad">' +
          esc(p.name) +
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
        '.</span> <span>Puanlayacağın mekanı seç.</span></p></div>' +
        '<div class="ms-ara"><div class="ara"><label for="ara" aria-label="Mekan ara">' +
        ik('ara') +
        '</label><input id="ara" type="search" placeholder="Mekan ara" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="' +
        esc(S.ara) +
        '"></div></div>' +
        '<ul class="ms-liste">' +
        satirlar() +
        '</ul>',
      'ms-secim'
    );
    bagCikis();
    var ul = $('.ms-liste', kok);
    $('#ara').addEventListener('input', function () {
      S.ara = this.value;
      ul.innerHTML = satirlar();
    });
    ul.addEventListener('click', function (e) {
      if (e.target.closest('a')) S.listeY = window.scrollY;
    });
    logoAl(function () {
      if (ul.isConnected) ul.innerHTML = satirlar();
    });
    odak('h1');
    window.scrollTo(0, S.listeY);
  }

  /* ---- 3. puanlama ---- */
  function kriter(c, d) {
    var n = d.notlar[c.key],
      k = esc(c.key),
      ad = esc(c.label);
    return (
      '<div class="ms-not" data-k="' +
      k +
      '"><label for="n-' +
      k +
      '">' +
      ad +
      ' <small class="ms-pay"></small></label><output class="ms-sayi" for="n-' +
      k +
      '"></output><button type="button" class="ms-sil" aria-label="' +
      ad +
      ' notunu sil" title="Notu sil">' +
      ik('kapat', 'k') +
      '</button>' +
      '<p class="ms-acik" id="a-' +
      k +
      '">' +
      esc(c.desc) +
      '</p>' +
      '<div class="ms-ayar"><button type="button" class="dugme ikincil ikon" data-adim="-0.5" aria-label="' +
      ad +
      ': yarım azalt">' +
      ik('eksi', 'b') +
      '</button><input type="range" id="n-' +
      k +
      '" min="0" max="10" step="0.5" value="' +
      (n || 0) +
      '" aria-describedby="a-' +
      k +
      '"><button type="button" class="dugme ikincil ikon" data-adim="0.5" aria-label="' +
      ad +
      ': yarım artır">' +
      ik('arti', 'b') +
      '</button></div></div>'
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
  function puanla(p) {
    var ilk = ozet(bos(p)),
      d = taslakOku(p.id) || bos(p);
    ciz(
      ust('<a class="ms-geri" href="#/">' + ik('geri') + '<span>Mekanlar</span></a>') +
        '<form class="ms-puan" novalidate><div class="ms-ic"><h1 tabindex="-1">' +
        esc(p.name) +
        '</h1><p class="ms-alt"><span>Her kritere 0 ile 10 arası not ver.</span> <span>Fikrin yoksa boş bırak.</span></p></div>' +
        '<div class="ms-alan"><label for="burger">Hangi hamburgeri yedin? <small>İsteğe bağlı</small></label><input id="burger" type="text" maxlength="60" autocomplete="off" placeholder="Prime Burger" value="' +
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
        '<div class="ms-alan"><label for="yorum">Kısa yorumun <small>İsteğe bağlı</small></label><textarea id="yorum" rows="3" maxlength="500">' +
        esc(d.yorum) +
        '</textarea></div>' +
        '<div class="ms-cubuk cam koyu"><p class="ms-hata" role="alert"></p><p class="ms-toplam"><b></b><span>/ 100</span><small></small></p><button class="dugme" type="submit">Gönder</button></div></form>',
      'ms-puanlama'
    );
    bagCikis();
    var f = $('form', kok),
      dug = $('.ms-cubuk .dugme', f),
      hata = $('.ms-cubuk .ms-hata', f);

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
        })[0],
        r = $('input', el);
      function goster() {
        var n = d.notlar[k],
          yok = n == null;
        el.classList.toggle('is-bos', yok);
        r.value = n || 0;
        r.style.setProperty('--p', (n || 0) * 10 + '%');
        r.setAttribute('aria-valuetext', yok ? 'Boş' : fmt(n));
        $('output', el).textContent = yok ? 'Boş' : fmt(n);
        $('.ms-pay', el).textContent = yok
          ? 'En çok ' + fmt(c.max) + ' puan'
          : fmt(c.max) + ' üzerinden ' + fmt((n * c.max) / 10) + ' puan';
        $('.ms-sil', el).hidden = yok;
      }
      function ver(n) {
        if (n == null) delete d.notlar[k];
        else d.notlar[k] = Math.max(0, Math.min(10, n));
        goster();
        degisti();
      }
      r.addEventListener('input', function () {
        ver(Number(r.value));
      });
      // boşken 0'a dokunmak değeri değiştirmez, "input" gelmez; yine de 0 notu sayılır
      r.addEventListener('click', function () {
        if (d.notlar[k] == null) ver(Number(r.value));
      });
      r.addEventListener('keydown', function (e) {
        if (d.notlar[k] == null && /^(Home|ArrowLeft|ArrowDown|PageDown)$/.test(e.key)) {
          e.preventDefault();
          ver(0);
        }
      });
      $$('[data-adim]', el).forEach(function (b) {
        // boşken ilk dokunuş ortadan başlar, panelde olduğu gibi
        b.addEventListener('click', function () {
          ver(d.notlar[k] == null ? 5 : d.notlar[k] + Number(b.getAttribute('data-adim')));
        });
      });
      $('.ms-sil', el).addEventListener('click', function () {
        ver(null);
        r.focus({ preventScroll: true });
      });
      goster();
    });
    $('#burger').addEventListener('input', function () {
      d.burger = this.value;
      degisti();
    });
    $('#yorum').addEventListener('input', function () {
      d.yorum = this.value;
      degisti();
    });
    yaz();
    odak('h1');

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (dug.disabled) return;
      if (!dolu(d)) {
        hata.textContent = 'En az bir kritere not ver.';
        return;
      }
      dug.disabled = true;
      var bitti = Ortak.mesgul(dug, 'Gönderiliyor');
      hata.textContent = '';
      api('PUT', '/api/misafir/puan/' + p.id, { notlar: d.notlar, burger: d.burger.trim(), yorum: d.yorum.trim() })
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
          bitti();
          dug.disabled = false;
          hata.textContent = h.message;
        });
    });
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
        '<p><span>Notların kaydedildi.</span> <span>Arif onaylayınca sitedeki puana katılır.</span></p>' +
        '<a class="dugme" href="#/">Başka mekan puanla</a><a class="ms-duzelt" href="#/puan/' +
        encodeURIComponent(p.slug) +
        '">Notumu düzelt</a></div>',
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
    if (p) puanla(p);
    else if (h === '#/tamam' && S.gonderilen) tamam();
    else liste();
  }
  window.addEventListener('hashchange', yonlendir);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function basla() {
    api('GET', '/api/misafir/durum')
      .then(function (r) {
        Brand.hal(r.logo);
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
