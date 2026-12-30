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

  /* ---------- listenin adı, bir satır açıklaması ve sütun başlıkları ---------- */
  function not() {
    var k = kriter(sira),
      fiyat = sira === 'fiyat',
      hacim = sira === 'hacim',
      toplam = sira === 'genel' || sira === 'smash',
      bosken = sira === 'burger' && !Veri.burgerler(D).length,
      bilgi =
        ' <a href="/nasil-puanliyoruz#ai" data-neye="ai" aria-label="AI neye göre puanladı?">' +
        Ortak.ik('bilgi', 'k') +
        '</a>',
      h;
    $('kat').classList.toggle('bosken', bosken);
    $('sutunlar').hidden = bosken;
    $('b-paylas').hidden = sira === 'burger';
    $('kat-ad').textContent = Veri.KAT[sira] || (k ? k.label : '');
    if (sira === 'genel')
      h =
        tam(D.places.length) +
        ' burgerci, ' +
        tam(D.stats.reviews_total) +
        ' Google yorumuna göre. Altı kriterin toplamı, 100 üzerinden.' +
        bilgi;
    else if (sira === 'burger') h = 'Mekanlarda yediğimiz hamburgerler, verdiğimiz puana göre.';
    else if (fiyat)
      h =
        'İncelediğimiz Google yorumlarının en az ' +
        Veri.FIYAT_ESIK +
        '’unda fiyatından söz edilen ' +
        sirala().filter(function (x) {
          return !x.az;
        }).length +
        ' mekan, memnun olanların oranına göre.';
    else if (hacim) h = 'Google’daki yorum sayısına göre sıralı.';
    else
      h =
        (sira === 'smash'
          ? 'Menüsünde smash burger olan ' + sirala().length + ' mekan, genel puana göre.'
          : esc(k.desc || '')) +
        ' <span class="kat-ai">' +
        Veri.AI +
        (sira === 'liste' ? 'Listelerin ve tavsiyelerin analizi.' : 'Google yorumlarının analizi.') +
        bilgi +
        '</span>';
    // bilgi işareti son kelimeyle birlikte alt satıra iner, satırda tek başına kalmaz
    $('kat-not').className = '';
    $('kat-not').innerHTML = h.replace(/(\S+ <a .*?<\/a>)/, '<span class="b-son">$1</span>');
    $('su-dagilim').classList.toggle('yok', !toplam);
    $('su-google').classList.toggle('yok', fiyat || sira === 'burger');
    $('su-puan').classList.toggle('yok', fiyat || hacim);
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
      li.className = 'satir';
      li.innerHTML =
        '<a href="/m/' +
        encodeURIComponent(p.slug) +
        '" data-slug="' +
        esc(p.slug) +
        '"><span class="s-no"></span>' +
        Ust.pul(p) +
        '<strong class="s-ad">' +
        esc(p.name) +
        (tadildi(p) ? ' <small class="s-tat">' + Ortak.ik('onay') + 'Tattık</small>' : '') +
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
        '</span><span class="s-son"><small class="et-ai">AI</small><b class="s-puan"></b></span>' +
        Ortak.ik('ileri', 's-ok') +
        '</a>';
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
      W = icEn(),
      dar = window.innerWidth <= 900,
      ust = enBuyuk(W, dar),
      alt = dar ? 21 : 23,
      en = L.length ? L[0].puan : 0,
      az = L.length ? L[L.length - 1].puan : 0;
    olcek.font = '400 100px Gloock';
    ol.classList.remove('fiyat');
    if (!L.length) {
      ol.innerHTML =
        '<li class="bos"><img class="bos-burger" src="/assets/img/burger-tek-m.webp" alt="" width="692" height="1384">Bu liste henüz boş.<small>Mekanlarda yediğimiz hamburgerleri tek tek puanladıkça dolacak.</small></li>';
      return;
    }
    L.forEach(function (b, i) {
      if (!i || L[i - 1].puan !== b.puan) no = i + 1;
      if (q && sade(b.ad + ' ' + b.place).indexOf(q) < 0) return;
      var yer = W - (dar ? 160 : 320),
        boy = Math.min(
          alt + (ust - alt) * Math.pow((b.puan - az) / Math.max(en - az, 0.001), 2),
          (yer / olcek.measureText(b.ad).width) * 98
        );
      h +=
        '<li class="satir tek" style="--b:' +
        Math.max(boy, 19).toFixed(1) +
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
        '</small></strong><span class="s-son"><b class="s-puan">' +
        sayi(b.puan) +
        '</b></span>' +
        Ortak.ik('ileri', 's-ok') +
        '</a></li>';
    });
    ol.innerHTML = h;
    aramaYaz(ol.children.length);
    if (!h) ol.appendChild(yokYaz());
  }
  /* aramanın sonucu: sayısı kutunun içinde, boşsa listenin yerinde bir cümle ve temizleme düğmesi */
  function aramaYaz(n) {
    $('ara-sil').hidden = !arama;
    $('ara-say').textContent = arama.trim() && n && sira !== 'burger' ? tam(n) + ' mekan' : '';
  }
  function yokYaz() {
    var li = document.createElement('li'),
      q = arama.trim();
    li.className = 'bos';
    li.innerHTML = '<p></p><button class="dugme yazi" type="button" data-ara-sil><span>Aramayı temizle</span></button>';
    li.firstChild.textContent =
      '“' +
      q +
      '” ' +
      (sira === 'smash' ? 'smash listesinde yok.' : sira === 'burger' ? 'için sonuç yok.' : 'diye bir mekan yok.');
    return li;
  }
  function aramaSil() {
    arama = $('ara').value = '';
    if (D) diz(false);
    $('ara').focus();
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
      var son = null;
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
        b.classList.toggle('bos', o < 0.4);
        b.classList.remove('son');
        if (o >= 0.4) son = b;
        if (key !== 'fiyat')
          b.title = k
            ? k.label + (sira === 'hacim' ? '' : ': ' + sayi(v) + ' / ' + k.max)
            : d
              ? d.ad + ': ' + sayi(d.puan) + ' / ' + d.max
              : '';
      });
      if (son) son.classList.add('son');
      if (x.az && !s.li.hidden && !azBas) {
        azBas = document.createElement('li');
        azBas.className = 'az-bas';
        azBas.innerHTML = '<h2>Fiyat yorumu ' + Veri.FIYAT_ESIK + '’dan az, sıralamaya girmedi</h2>';
        f.appendChild(azBas);
      }
      f.appendChild(s.li);
    });
    ol.innerHTML = '';
    if (!gor) f.appendChild(yokYaz());
    ol.appendChild(f);
    aramaYaz(gor);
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
        li.style.transition = 'transform .48s cubic-bezier(.16,1,.3,1)';
        li.style.transform = '';
        setTimeout(function () {
          li.style.transition = '';
        }, 520);
      });
  }
  /* adın boyu listenin iç genişliğinden: masaüstünde 42 (birinci) ile 21 arası, telefonda 27 ile 19 arası; aradaki eğri karesel, ilk sıralar belirgin büyür.
     Dar telefonda 19 boyunda da tek satıra sığmayan ad küçülmez, iki satıra bölünür (.iki-kat) */
  function icEn() {
    var s = getComputedStyle($('satirlar'));
    return $('satirlar').clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  }
  function enBuyuk(W, dar) {
    return dar ? 27 : sinir(W * 0.0285, 28, 48);
  }
  /* ad iki satıra en dengeli yerinden bölününce uzun satırın eni */
  function ikiEn(ad) {
    var k = ad.split(' ');
    return Math.min.apply(
      null,
      k.slice(1).map(function (_, i) {
        return Math.max(
          olcek.measureText(k.slice(0, i + 1).join(' ')).width,
          olcek.measureText(k.slice(i + 1).join(' ')).width
        );
      })
    );
  }
  function boy() {
    if (sira === 'burger') {
      dizBurger();
      return;
    } // ad boyu: puana göre, ama sütununa sığacak kadar
    var dar = window.innerWidth <= 900,
      ust = enBuyuk(icEn(), dar),
      alt = dar ? 19 : 21,
      en = 0;
    olcek.font = '400 100px Gloock';
    Object.keys(satirlar).forEach(function (k) {
      var s = satirlar[k];
      s.yer = s.li.hidden ? 0 : s.ad.clientWidth;
      if (!en) en = s.yer;
    }); // dar ekranda puanın genişliği satırdan satıra değişir
    Object.keys(satirlar).forEach(function (k) {
      var s = satirlar[k],
        b = alt + (ust - alt) * (s.t || 0),
        yer = s.yer || en,
        et = tadildi(s.p) ? 84 : 0, // adın yanındaki "Tattık"
        alta = false,
        iki = false;
      if (!s.en) s.en = olcek.measureText(s.p.name).width;
      if (en) {
        alta = dar && et > 0 && ((yer - et) / s.en) * 98.5 < b * 0.9; // etikete yer açmak adı küçültecekse etiket alt satıra iner
        if (!alta) yer -= et;
        iki = dar && (yer / s.en) * 98.5 < alt && s.p.name.indexOf(' ') > 0;
        b = Math.min(b, (yer / (iki ? ikiEn(s.p.name) : s.en)) * 98.5);
      }
      s.li.classList.toggle('iki-kat', iki || alta);
      s.li.style.setProperty('--b', b.toFixed(1) + 'px');
    });
  }
  function secKat(k) {
    if (k === sira) return;
    sira = k;
    Kategori.sec(k);
    if ($('siralama').getBoundingClientRect().top < 70) $('siralama').scrollIntoView(); // liste ortasındayken yeni sıralamanın başına dönülür (scroll-margin-top)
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
    if (e.target.closest('[data-ara-sil], #ara-sil')) aramaSil();
    else if (n) {
      if (!D || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      Neye.ac(D, n.getAttribute('data-neye'));
    } else if (s) secKat(s.getAttribute('data-sira'));
  });
  $('b-paylas').addEventListener('click', function () {
    if (!D) return;
    var bitti = Ortak.mesgul(this, 'Hazırlanıyor');
    Paylas.yukle().then(bitti.bind(null, null), bitti.bind(null, null));
    Paylas.ac(sira === 'genel' ? { kind: 'benchmark', data: D } : { kind: 'criterion', criterion: sira, data: D });
  });
  $('ara').addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !arama) return;
    e.preventDefault();
    aramaSil();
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
        acik: function (slug) {
          // penceresi açık mekanın satırı işaretli kalır
          Object.keys(satirlar).forEach(function (s) {
            satirlar[s].li.classList.toggle('acik', s === slug);
          });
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
      Ortak.altYaz(d);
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
