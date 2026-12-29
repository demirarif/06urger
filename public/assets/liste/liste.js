/* Benchmark sayfası: liste satırları, arama, kategori değişince sıralama. Adres: /benchmark, /benchmark?sira=<liste>, /m/<mekan> (detay açık gelir).
   Kategoriler ve sıralama kuralı ortak/veri.js'te, alttaki çubuk kategori.js'te, mekan penceresi detay.js'te.
   @verir Bench
   @gerek ortak/ust ortak/ortak ortak/veri yontem/neye paylas/ac liste/kategori liste/detay */
(function () {
  'use strict';
  var $ = Ortak.id,
    esc = Ortak.esc,
    sayi = Ortak.sayi,
    tam = Ortak.tam,
    sade = Ortak.sade,
    sinir = Ortak.sinir,
    D = null,
    sira = 'genel',
    arama = '';
  function kriter(k) {
    return Veri.kriter(D, k);
  }
  function tadildi(p) {
    return Veri.tadildi(D, p);
  }
  function aiMi(p) {
    return Veri.aiMi(D, sira, p);
  }
  function sirala() {
    return Veri.sirala(D, sira);
  }

  /* ---------- seçili kategorinin açıklaması ---------- */
  function not() {
    var k = kriter(sira),
      h,
      ai =
        sira === 'liste'
          ? 'Listelerin ve tavsiyelerin analizi.'
          : sira === 'memnuniyet'
            ? 'Google yorumlarının analizi.'
            : 'Google yorumlarının analizi, biz tadınca değişecek.';
    $('kat').hidden = sira === 'burger' && !Veri.burgerler(D).length;
    $('b-paylas').hidden = sira === 'burger';
    $('kat-ai').hidden = sira === 'fiyat' || sira === 'hacim' || sira === 'burger';
    $('kat-ai').innerHTML =
      Veri.AI +
      ' ' +
      ai +
      ' <a href="/nasil-puanliyoruz#ai" data-neye="ai" aria-label="AI neye göre puanladı?"><span class="ny-i" aria-hidden="true">i</span></a>';
    if (sira === 'burger') h = 'Mekanlarda yediğimiz hamburgerler, verdiğimiz puana göre.';
    else if (sira === 'smash') h = 'Menüsünde smash burger olan ' + sirala().length + ' mekan, genel puana göre.';
    else if (sira === 'fiyat')
      h =
        'İncelediğimiz Google yorumlarının en az ' +
        Veri.FIYAT_ESIK +
        '’unda fiyatından söz edilen ' +
        sirala().filter(function (x) {
          return !x.az;
        }).length +
        ' mekan, memnun olanların oranına göre.';
    else if (!k) h = '<strong>Genel sıralama, 100 puan.</strong> <span>Altı kriterin toplamı.</span>';
    else if (sira === 'hacim')
      h =
        '<strong>' +
        esc(k.label) +
        ', ' +
        esc(k.max) +
        ' puan.</strong> <span>Google’daki yorum sayısına göre sıralı.</span>';
    else h = '<strong>' + esc(k.label) + ', ' + esc(k.max) + ' puan.</strong> <span>' + esc(k.desc || '') + '</span>';
    $('kat-not').innerHTML = h;
  }

  /* ---------- liste ---------- */
  var satirlar = {},
    olcek = document.createElement('canvas').getContext('2d');
  function kurSatirlar() {
    var ol = $('satirlar');
    ol.innerHTML = '';
    D.places.forEach(function (p, i) {
      var li = document.createElement('li'),
        g = p.google,
        dl = {};
      Veri.dilimler(D, p).forEach(function (d) {
        dl[d.k] = d;
      });
      li.className = 'satir' + (/[gjpqyçğş]/.test(p.name) ? ' kuy' : '');
      li.innerHTML =
        '<a href="/m/' +
        encodeURIComponent(p.slug) +
        '" data-slug="' +
        esc(p.slug) +
        '"><span class="s-no"></span>' +
        Ust.pul(p) +
        '<strong class="s-ad">' +
        esc(p.name) +
        (tadildi(p) ? ' <em class="s-tat">Tattık</em>' : '') +
        (p.semt ? '<small>' + esc(p.semt) + '</small>' : '') +
        '</strong><span class="s-cubuk" aria-hidden="true">' +
        D.criteria
          .map(function (c, n) {
            return (
              '<i class="doku" data-k="' +
              esc(c.key) +
              '" style="--n:' +
              Veri.doku(c.key, n) +
              ';--k:' +
              (i % 7) +
              '"></i>'
            );
          })
          .join('') +
        '<i class="f-cubuk" data-k="fiyat"></i></span>' +
        '<span class="s-g s-f">' +
        (Veri.fiyatYaz(p) || 'Fiyat yorumu yok') +
        '</span><span class="s-g">' +
        (g && g.rating
          ? '<em>Google </em>' +
            sayi(g.rating) +
            (g.reviews != null ? ' <small>' + tam(g.reviews) + ' yorum</small>' : '')
          : '') +
        '</span><small class="et-ai">AI</small><b class="s-puan"></b></a>';
      satirlar[p.slug] = {
        li: li,
        p: p,
        dl: dl,
        no: li.querySelector('.s-no'),
        ad: li.querySelector('.s-ad'),
        puan: li.querySelector('.s-puan'),
        ai: li.querySelector('.et-ai'),
        cubuk: li.querySelectorAll('.s-cubuk i')
      };
    });
  }
  function dizBurger() {
    // tek tek hamburgerler: ad büyük, altında mekan
    var ol = $('satirlar'),
      L = Veri.burgerler(D),
      q = sade(arama.trim()),
      h = '',
      no = 0,
      W = window.innerWidth,
      dar = W <= 900,
      ust = dar ? sinir(W * 0.094, 30, 56) : sinir(W * 0.037, 40, 68),
      alt = dar ? 24 : 28,
      en = L.length ? L[0].puan : 0,
      az = L.length ? L[L.length - 1].puan : 0;
    olcek.font = '400 100px Gloock';
    ol.classList.remove('fiyat');
    if (!L.length) {
      ol.innerHTML =
        '<li class="bos"><span class="bos-burger"></span>Bu liste henüz boş.<br><small>Mekanlarda yediğimiz hamburgerleri tek tek puanladıkça dolacak.</small></li>';
      return;
    }
    L.forEach(function (b, i) {
      if (!i || L[i - 1].puan !== b.puan) no = i + 1;
      if (q && sade(b.ad + ' ' + b.place).indexOf(q) < 0) return;
      var yer = W - (dar ? 200 : 430),
        boy = Math.min(
          alt + (ust - alt) * Math.pow((b.puan - az) / Math.max(en - az, 0.001), 2),
          (yer / olcek.measureText(b.ad).width) * 98
        );
      h +=
        '<li class="satir tek" style="--b:' +
        Math.max(boy, dar ? 23 : 28).toFixed(1) +
        'px"><a href="/m/' +
        encodeURIComponent(b.slug) +
        '" data-slug="' +
        esc(b.slug) +
        '" aria-label="' +
        no +
        '. ' +
        esc(b.ad) +
        ', ' +
        esc(b.place) +
        ', ' +
        sayi(b.puan) +
        ' puan"><span class="s-no">' +
        no +
        '</span>' +
        Ust.pul(Veri.bul(D, b.slug)) +
        '<strong class="s-ad">' +
        esc(b.ad) +
        '<small>' +
        esc(b.place) +
        '</small></strong><b class="s-puan">' +
        sayi(b.puan) +
        '</b></a></li>';
    });
    ol.innerHTML = h || '<li class="bos">“' + esc(arama.trim()) + '” için sonuç yok.</li>';
  }
  function diz(hareket) {
    if (sira === 'burger') {
      dizBurger();
      return;
    }
    var ol = $('satirlar'),
      L = sirala(),
      k = kriter(sira),
      q = sade(arama.trim()),
      eski = {},
      H = window.innerHeight,
      gor = 0,
      S = L.filter(function (x) {
        return !x.az;
      }),
      enCok = S.length ? S[0].v : 1,
      enAz = S.length ? S[S.length - 1].v : 0,
      fiyat = sira === 'fiyat',
      azBas = null;
    ol.classList.toggle('fiyat', fiyat);
    if (hareket)
      L.forEach(function (x) {
        var s = satirlar[x.p.slug];
        if (s.li.parentNode && !s.li.hidden) eski[x.p.slug] = s.li.getBoundingClientRect().top;
      });
    var f = document.createDocumentFragment();
    L.forEach(function (x) {
      var s = satirlar[x.p.slug],
        t = Math.pow(sinir((x.v - enAz) / Math.max(enCok - enAz, 0.001), 0, 1), sira === 'hacim' ? 0.9 : 2);
      s.t = x.az ? 0 : t;
      s.ai.hidden = !aiMi(x.p);
      s.li.classList.toggle('az', !!x.az);
      s.li.hidden = !!q && sade(x.p.name + ' ' + (x.p.semt || '') + ' ' + (x.p.etiket || '')).indexOf(q) < 0;
      if (!s.li.hidden) gor++;
      s.no.textContent = x.no == null ? '' : x.no;
      s.puan.textContent = x.yaz;
      s.li.firstChild.setAttribute(
        'aria-label',
        (x.no ? x.no + '. ' : '') +
          x.p.name +
          (tadildi(x.p) ? ', tattık, ' : ', ') +
          (fiyat
            ? (x.az ? 'sırasız, ' : 'yüzde ' + Math.round(x.v * 100) + ', ') +
              (x.n ? 'fiyattan söz eden ' : '') +
              (Veri.fiyatYaz(x.p) || 'fiyat yorumu yok')
            : x.yaz + (sira === 'hacim' ? ' yorum' : ' puan') + (aiMi(x.p) ? ', AI analizi' : ''))
      );
      Array.prototype.forEach.call(s.cubuk, function (b) {
        var key = b.getAttribute('data-k'),
          d = s.dl[key],
          v = k ? Veri.katPuan(x.p, key) : d ? d.puan : 0,
          o = fiyat
            ? key === 'fiyat' && !x.az
              ? x.v * 100
              : 0
            : !k
              ? v
              : key !== sira
                ? 0
                : sira === 'hacim'
                  ? (x.v / enCok) * 100
                  : (v / k.max) * 100;
        b.style.setProperty('--o', sinir(o, 0, 100).toFixed(2) + '%');
        b.style.boxShadow = o < 0.4 ? 'none' : '';
        if (key !== 'fiyat')
          b.title = k
            ? k.label + (sira === 'hacim' ? '' : ': ' + sayi(v) + ' / ' + k.max)
            : d
              ? d.ad + ': ' + sayi(d.puan) + ' / ' + d.max
              : '';
      });
      if (x.az && !s.li.hidden && !azBas) {
        azBas = document.createElement('li');
        azBas.className = 'az-bas';
        azBas.innerHTML = '<h2>Fiyat yorumu ' + Veri.FIYAT_ESIK + '’dan az, sıralamaya girmedi</h2>';
        f.appendChild(azBas);
      }
      f.appendChild(s.li);
    });
    ol.innerHTML = '';
    if (!gor) {
      var bos = document.createElement('li');
      bos.className = 'bos';
      bos.textContent = '“' + arama.trim() + '” ' + (sira === 'smash' ? 'smash listesinde yok.' : 'için sonuç yok.');
      f.appendChild(bos);
    }
    ol.appendChild(f);
    boy();
    if (hareket)
      L.forEach(function (x) {
        var li = satirlar[x.p.slug].li;
        if (li.hidden || eski[x.p.slug] == null) return;
        var y = li.getBoundingClientRect().top,
          d = sinir(eski[x.p.slug] - y, -H, H);
        if (!d || (y > H * 1.1 && y + d > H * 1.1)) return;
        li.style.transition = 'none';
        li.style.transform = 'translateY(' + d + 'px)';
        li.getBoundingClientRect();
        li.style.transition = 'transform .65s cubic-bezier(.16,1,.3,1)';
        li.style.transform = '';
        setTimeout(function () {
          li.style.transition = '';
        }, 700);
      });
  }
  function boy() {
    if (sira === 'burger') {
      dizBurger();
      return;
    } // ad boyu: puana göre, ama sütununa sığacak kadar
    var dar = window.innerWidth <= 900,
      W = window.innerWidth,
      ust = dar ? sinir(W * 0.103, 34, 62) : sinir(W * 0.041, 42, 76),
      alt = dar ? 21 : 22,
      en = 0;
    olcek.font = '400 100px Gloock';
    Object.keys(satirlar).forEach(function (k) {
      var s = satirlar[k];
      s.yer = s.li.hidden ? 0 : s.ad.clientWidth;
      if (!en) en = s.yer;
    }); // dar ekranda puanın genişliği satırdan satıra değişir
    Object.keys(satirlar).forEach(function (k) {
      var s = satirlar[k],
        b = alt + (ust - alt) * (s.t || 0);
      if (!s.en) s.en = olcek.measureText(s.p.name).width;
      if (en) b = Math.min(b, (((s.yer || en) - (tadildi(s.p) ? 84 : 0)) / s.en) * 100 * 0.985);
      s.li.style.setProperty('--b', b.toFixed(1) + 'px');
    });
  }
  function secKat(k) {
    if (k === sira) return;
    sira = k;
    Kategori.sec(k);
    var r = $('siralama').getBoundingClientRect();
    if (r.top < 70) window.scrollTo(0, window.scrollY + r.top - 84); // liste ortasındayken yeni sıralamanın başına dönülür
    not();
    diz(true);
    try {
      history.replaceState(history.state, '', listeYolu());
    } catch (e) {}
  }
  function listeYolu() {
    return '/benchmark' + (sira === 'genel' ? '' : '?sira=' + encodeURIComponent(sira));
  }

  /* ---------- olaylar ---------- */
  document.addEventListener('click', function (e) {
    var n = e.target.closest('[data-neye]'),
      s = e.target.closest('.sekme');
    if (n) {
      if (!D || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      Neye.ac(D, n.getAttribute('data-neye'));
    } else if (s) secKat(s.getAttribute('data-sira'));
  });
  $('b-paylas').addEventListener('click', function () {
    if (D)
      Paylas.ac(sira === 'genel' ? { kind: 'benchmark', data: D } : { kind: 'criterion', criterion: sira, data: D });
  });
  $('ara').addEventListener('input', function (e) {
    arama = e.target.value;
    if (D) diz(false);
  });
  var bek = 0;
  window.addEventListener('resize', function () {
    clearTimeout(bek);
    bek = setTimeout(function () {
      if (!D) return;
      boy();
      Kategori.sigdir();
      Kategori.iz(true);
      Kategori.gor();
    }, 120);
  });

  /* ---------- açılış ---------- */
  Ortak.al()
    .then(function (d) {
      D = d;
      if (d.site) Ust.logo(d.site.logo);
      var q = new URLSearchParams(location.search),
        k = q.get('sira');
      Detay.kur(D, {
        adres: listeYolu,
        odak: function (slug) {
          return satirlar[slug] ? satirlar[slug].li.firstChild : null;
        },
        yol: function () {
          // adresteki kategori ile ekrandaki aynı kalsın (sayfa yenilenip geri dönülünce ayrışıyordu)
          var k = new URLSearchParams(location.search).get('sira') || 'genel';
          if (k !== sira && Veri.katlar(D).indexOf(k) >= 0) {
            sira = k;
            Kategori.yaz(D, sira);
            not();
            diz(false);
          }
        }
      });
      if (k && Veri.katlar(D).indexOf(k) >= 0) sira = k;
      $('b-ozet').textContent =
        tam(d.places.length) + ' burgerci, ' + tam(d.stats.reviews_total) + ' Google yorumuna göre.';
      if (d.stats && d.stats.tasted) {
        $('b-not').firstElementChild.textContent = 'Şimdiye kadar ' + tam(d.stats.tasted) + ' mekanı tattık.';
        $('b-not').lastElementChild.textContent = 'Kalanların puanı AI analizi.';
      }
      Kategori.yaz(D, sira);
      not();
      kurSatirlar();
      diz(false);
      Kategori.gor();
      Detay.yolIsle();
      Ust.yereDon();
      if (q.get('studyo')) Paylas.yukle().catch(function () {});
      document.fonts.load('400 100px Gloock', 'Aş1').then(
        function () {
          Object.keys(satirlar).forEach(function (s) {
            satirlar[s].en = 0;
          });
          boy();
          Kategori.kaydir(false);
          Kategori.sigdir();
          Kategori.iz(true);
          Ust.yereDon(true);
        },
        function () {}
      );
    })
    .catch(function (e) {
      Ortak.acilmadi(e, $('satirlar'), 'li');
    });

  window.Bench = {
    sira: function () {
      return sira;
    }
  }; // sınama için
})();
