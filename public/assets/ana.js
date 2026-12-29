/* 06urger ana sayfa: giriş sahnesi, katmanlarına ayrılan burger, ilk 5 ve araştırma.
   Çizimi kule.js ile katman.js yapar; burası kaydırmayı evrelere çevirir ve yazıları yerleştirir. Veri: GET /api/public/benchmark */
(function () {
  'use strict';
  function $(i) {
    return document.getElementById(i);
  }
  function sinir(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function ara(x, a) {
    return sinir((x - a[0]) / (a[1] - a[0]), 0, 1);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function puan(n) {
    return Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  function tam(n) {
    return Number(n || 0).toLocaleString('tr-TR');
  }
  var AYLAR = [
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
  function tarih(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
    return m ? Number(m[3]) + ' ' + AYLAR[Number(m[2]) - 1] + ' ' + m[1] : '';
  }

  var kok = document.documentElement,
    hero = $('hero'),
    tuval = $('tuval'),
    sahne = null;
  var SORU = ['Bu burger', 'nereden', 'görünüyor?'],
    CEVAP = ['Bahçeli’den.', 'Çankaya’dan.', 'Ankara’dan.'],
    cevap = 2;
  var YAZI = { aile: "'Gloock'", agirlik: 400, genislik: false, aralik: -0.02, buyuk: false };
  function metin() {
    return { a: { sol: SORU }, b: { sol: SORU, sag: [CEVAP[cevap]] }, hiza: 'son', olcu: CEVAP };
  }

  /* Evreler, ekran boyu cinsinden: 0, kulenin bütünüyle eridiği andır. giris.css'teki .yol boyu = 2 + uzun */
  var EV = {
    cekil: [0.16, 0.6],
    ac: [0.3, 1.36],
    bas: [0.74, 1.62],
    ilk: 1.66,
    adim: 0.38,
    topla: [4.34, 4.9],
    son: 4.64,
    uzun: 5.1
  };
  var GRUP = [['k1', 'k2'], ['ekmek', 'sos', 'alt'], ['ch1', 'ch2'], ['marul'], ['domates'], ['susam']]; // kriterlerin katmanları (sıra: ac-kriter)

  /* sahnedeki kule ile burgerin yeri, ilk logonun boyuna göre onaylandı: logo büyüse de aynı boşluk ayrılır */
  var logo = $('logo'),
    ad = logo.querySelector('.ad'),
    ust = $('ust');
  function logoAlt() {
    var W = window.innerWidth,
      dik = W / window.innerHeight < 0.86;
    return dik ? 12 + (sinir(W * 0.3, 112, 180) * 595) / 1295 : 18 + (sinir(W * 0.11, 118, 190) * 595) / 1295;
  }

  /* ---------- kaydırma ---------- */
  var kayma = 0,
    q = 0,
    once = 0,
    donuyor = false,
    maske = '';
  function yer() {
    return window.scrollY / Math.max(hero.offsetHeight, 1);
  }
  function erime() {
    return sinir(yer() / 0.88, 0, 1) * 0.55;
  }
  function sinif(el, ad, var_) {
    if (el.classList.contains(ad) !== var_) el.classList.toggle(ad, var_);
  }
  function durum() {
    var S = sahne && sahne.durum,
      m = kayma > 0.12,
      z = m ? 'mavi' : sahne ? 'sahne' : 'acik',
      y = '';
    sinif(hero, 'alt-acik', kayma > 0.38 && q < 0.15);
    if (hero.getAttribute('data-zemin') !== z) {
      hero.setAttribute('data-zemin', z);
      if (window.Ust) Ust.tazele();
    }
    if (!m && S && S.guc > 0.02) {
      // ilk ekranda delik logonun üstünden geçerken logo da o kadar mavi dünyaya geçer
      var r = 0.186 * (0.4 + 0.6 * S.guc) * S.H * 0.95,
        x = S.fare.x - logo.offsetLeft,
        yy = S.fare.y - logo.offsetTop;
      if (!S.dik && x > -r && yy > -r && x < logo.offsetWidth + r && yy < logo.offsetHeight + r)
        y = r.toFixed(0) + 'px at ' + (x - ad.offsetLeft).toFixed(0) + 'px ' + (yy - ad.offsetTop).toFixed(0) + 'px';
    }
    if (y !== maske) {
      maske = y;
      sinif(logo, 'delik', !!y);
      logo.style.setProperty('--delik', y || '0px at 0 0');
    }
  }

  /* ---------- açılan burger ---------- */
  var kr = $('ac-kriter'),
    bas = document.querySelector('.ac-bas'),
    hesap = $('ac-hesap'),
    cizgi = $('ac-cizgi'),
    cyol = cizgi.querySelector('path'),
    son = $('ac-son'),
    yuz = $('ac-yuz');
  var KR = [],
    adim = null,
    uzerinde = -1,
    uzerQ = 0,
    capa = null,
    alan = null,
    toplam = 0,
    toplamHedef = 0;
  function kriterler() {
    // satırlar tek kaynaktan: sayfadaki liste
    KR = Array.prototype.map.call(kr.querySelectorAll('[data-k]'), function (li) {
      return {
        li: li,
        b: li.querySelector('b'),
        max: Number(li.querySelector('b').textContent) || 0,
        ad: li.querySelector('h3').textContent
      };
    });
    hesap.innerHTML =
      KR.map(function (k, i) {
        return (
          '<div data-i="' + i + '" style="--p:' + k.max + '"><span>' + esc(k.ad) + '</span><b>' + k.max + '</b></div>'
        );
      }).join('') + '<div class="ac-toplam"><span>Toplam</span><b id="ac-toplam">0</b></div>';
  }
  function olc() {
    // yazıların yeri: çizgi ve burgerin sığacağı alan buradan çıkar
    capa = null;
    alan = null;
    if (!sahne) return;
    var W = hero.clientWidth,
      H = hero.clientHeight;
    if (sahne.durum.dik) alan = { ust: logoAlt() + 4, alt: Math.min(kr.offsetTop, bas.offsetTop) - 16, en: W * 0.9 };
    else alan = { ust: Math.max(0.1 * H, 38), alt: 0.975 * H, en: W * 0.36 };
  }
  function ciz(k) {
    // sayıdan katmanlara uzanan, köşeleri pahlı çizgi
    var c = sahne.kutular();
    if (!c || sahne.durum.dik) return;
    if (!capa || capa.i !== k) {
      var x = KR[k],
        b = x.b;
      capa = {
        i: k,
        x: kr.offsetLeft + x.li.offsetLeft + b.offsetLeft + b.offsetWidth + 20,
        y: kr.offsetTop - kr.offsetHeight / 2 + x.li.offsetTop + b.offsetTop + b.offsetHeight * 0.5
      };
    }
    var l = GRUP[k].map(function (a) {
        var r = c[a];
        return { x: r.sol - 12, y: (r.ust + r.alt) / 2 };
      }),
      xm = Math.max(
        Math.min.apply(
          null,
          l
            .map(function (p) {
              return p.x;
            })
            .concat(c.ekmek.sol - 12)
        ) - 34,
        capa.x + 14
      ),
      p = 11;
    cyol.setAttribute(
      'd',
      l
        .map(function (n) {
          var d = n.y - capa.y,
            y = d < 0 ? -1 : 1,
            x1 = Math.max(n.x, xm + p + 2);
          if (Math.abs(d) < 2 * p)
            return (
              'M' +
              capa.x +
              ' ' +
              capa.y +
              'H' +
              (xm - Math.abs(d) / 2).toFixed(1) +
              'L' +
              (xm + Math.abs(d) / 2).toFixed(1) +
              ' ' +
              n.y.toFixed(1) +
              'H' +
              x1.toFixed(1)
            );
          return (
            'M' +
            capa.x +
            ' ' +
            capa.y.toFixed(1) +
            'H' +
            (xm - p).toFixed(1) +
            'L' +
            xm.toFixed(1) +
            ' ' +
            (capa.y + y * p).toFixed(1) +
            'V' +
            (n.y - y * p).toFixed(1) +
            'L' +
            (xm + p).toFixed(1) +
            ' ' +
            n.y.toFixed(1) +
            'H' +
            x1.toFixed(1)
          );
        })
        .join('')
    );
  }
  function evre() {
    // q'nun düştüğü an
    var S = sahne.durum;
    if (kayma < 0.5495 || S.perde > -0.7 || S.giris < 1) return ''; // baştaki soru ekrandan çekilmeden sıradaki yazı gelmez
    if (q >= EV.bas[0] && q < EV.bas[1]) return 'bas';
    if (q >= EV.ilk && q < EV.ilk + 6 * EV.adim) return sinir(Math.floor((q - EV.ilk) / EV.adim), 0, 5);
    if (q >= EV.ilk + 6 * EV.adim && q < EV.topla[0]) return 'hepsi';
    return q >= EV.son ? 'son' : '';
  }
  function acilimDurum() {
    if (uzerinde >= 0 && (Math.abs(q - uzerQ) > 0.06 || q < 1.2 || q > EV.topla[0])) uzerinde = -1;
    var e = evre(),
      k = uzerinde >= 0 ? uzerinde : typeof e === 'number' ? e : -1,
      i,
      t = 0,
      sec = [0, 0, 0, 0, 0, 0],
      anahtar = e + '/' + k;
    if (k >= 0) sec[k] = 1;
    sahne.katman({
      ac: q < 3 ? ara(q, EV.ac) : 1 - ara(q, EV.topla),
      sec: sec,
      sonuk: k >= 0 ? 1 : 0,
      alan: alan,
      yazi: ara(q, EV.cekil)
    });
    if (anahtar !== adim) {
      adim = anahtar;
      sinif(bas, 'gor', e === 'bas' && k < 0);
      sinif(bas, 'gec', q > EV.bas[1]);
      sinif(son, 'gor', e === 'son');
      sinif(yuz, 'gor', e === 'hepsi' && k < 0);
      sinif(yuz, 'gec', q > EV.topla[0]);
      for (i = 0; i < KR.length; i++) {
        var bitti = e === 'hepsi' || e === 'son' || (typeof e === 'number' && i < e),
          simdi = typeof e === 'number' && i === e;
        if (bitti || simdi) t += KR[i].max;
        sinif(KR[i].li, 'gor', i === k);
        sinif(KR[i].li, 'gec', i < (k < 0 ? (e === 'hepsi' || e === 'son' ? 9 : 0) : k));
        sinif(hesap.children[i], 'oldu', bitti && i !== k);
        sinif(hesap.children[i], 'simdi', i === k);
      }
      toplamHedef = t;
      sinif(hesap, 'gor', typeof e === 'number' || e === 'hepsi' || (e === 'bas' && k >= 0));
      cizgi.classList.remove('gor');
      cyol.getBoundingClientRect();
      if (k >= 0) {
        capa = null;
        ciz(k);
        sinif(cizgi, 'gor', true);
      }
    } else if (k >= 0) ciz(k);
    if (toplam !== toplamHedef) {
      var f = toplamHedef - toplam;
      toplam = Math.abs(f) < 0.6 ? toplamHedef : toplam + f * 0.16;
      $('ac-toplam').textContent = Math.round(toplam);
    }
  }
  function uzerineGel(k) {
    if (k !== uzerinde) {
      uzerinde = k;
      uzerQ = q;
      uyan();
    } else if (k >= 0) uzerQ = q;
  }
  hero.addEventListener(
    'pointermove',
    function (e) {
      if (!sahne || q < 1.3 || q > EV.topla[0] || (e.pointerType !== 'mouse' && !e.isPrimary)) return;
      var s = e.target.closest('#ac-hesap [data-i]'),
        r = tuval.getBoundingClientRect();
      uzerineGel(s ? Number(s.getAttribute('data-i')) : sahne.grup(e.clientX - r.left, e.clientY - r.top));
    },
    { passive: true }
  );
  hero.addEventListener(
    'pointerdown',
    function (e) {
      if (sahne && e.pointerType !== 'mouse' && q > 1.3 && q < EV.topla[0]) {
        var r = tuval.getBoundingClientRect();
        uzerineGel(sahne.grup(e.clientX - r.left, e.clientY - r.top));
      }
    },
    { passive: true }
  );

  function dongu(ms) {
    var S = sahne.durum;
    if (!S.gorunur && !document.hidden && once) {
      donuyor = false;
      once = 0;
      return;
    }
    var dt = once ? Math.min(ms - once, 60) / 16.7 : 1,
      h = erime(),
      hq = Math.max(0, yer() - 1),
      yak = 1 - Math.pow(0.885, dt);
    once = ms;
    kayma += (h - kayma) * yak;
    if (Math.abs(h - kayma) < 0.0004) kayma = h;
    if (Math.abs(hq - q) > 2.5) q = hq;
    q += (hq - q) * yak;
    if (Math.abs(hq - q) < 0.0006) q = hq; // uzak atlamada aradaki katmanlar oynatılmaz
    sahne.kaydir(kayma);
    acilimDurum();
    durum();
    requestAnimationFrame(dongu);
  }
  function uyan() {
    if (sahne && !donuyor) {
      donuyor = true;
      once = 0;
      requestAnimationFrame(dongu);
    }
  }
  window.addEventListener('scroll', uyan, { passive: true });

  /* henüz görünmeyen bir bağlantıya klavyeyle gelinirse sahne o ana kayar */
  hero.addEventListener('focusin', function (e) {
    if (sahne && e.target.closest('.kars .gelen') && !hero.classList.contains('alt-acik'))
      window.scrollTo(0, hero.offsetHeight);
  });
  ust.addEventListener('focusin', function (e) {
    if (sahne && !logo.contains(e.target) && !ust.classList.contains('toplu')) window.scrollTo(0, hero.offsetHeight);
  });

  /* ---------- açılış ---------- */
  var kalan = 2;
  function yerlesti() {
    if (window.Ust) Ust.yereDon(--kalan <= 0);
  } // sahne ve liste yerleşince, yenilenen sayfa kaldığı yere döner
  function gecis(ms, gecik, f) {
    var g = -gecik,
      o = 0;
    function a(t) {
      if (o) g += (t - o) * (yer() > 0.6 ? 8 : 1);
      o = t;
      var k = sinir(g / ms, 0, 1);
      f(k);
      if (k < 1) requestAnimationFrame(a);
    }
    requestAnimationFrame(a);
  } // açılış sürerken aşağı kaydırılırsa kalanı hızla biter, yoksa sorunun üstüne sonraki yazı biner
  function perdeAc() {
    $('perde').hidden = true;
  }
  function duranHal() {
    kok.classList.add('duran-hal');
    hero.setAttribute('data-zemin', 'acik');
    $('acilim').setAttribute('data-zemin', 'mavi');
    if (window.Ust) Ust.tazele();
  } // sahne yoksa kule açık, katmanlar mavi zeminde durur
  function yaziHazir() {
    return Promise.race([
      document.fonts.load("400 100px 'Gloock'", SORU.concat(CEVAP).join(' ')).catch(function () {}),
      new Promise(function (r) {
        setTimeout(r, 4000);
      })
    ]);
  }
  kriterler();
  yaziHazir()
    .then(function () {
      if (!window.Kule) throw new Error('kule.js yüklenemedi');
      return Kule.baslat({
        tuval: tuval,
        renkler: { gok: '#F2F0EB', ates: '#0D4E92', vurgu: '#FFBE3D', krem: '#FFFEFA', murekkep: '#1B1D24' },
        yazi: YAZI,
        metin: metin(),
        burger: 'sef',
        katman: window.Katman,
        bosluk: function () {
          return { ust: logoAlt() + 10, alt: document.querySelector('.tanitim').offsetHeight };
        },
        kayip: function () {
          kok.classList.remove('canli');
          sahne = null;
          duranHal();
        }
      });
    })
    .then(function (s) {
      var S = s.durum,
        ortada = yer() > 0.05;
      sahne = s;
      kok.classList.add('canli', 'kurulur');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          kok.classList.remove('kurulur');
        });
      });
      if (location.hash === '#ilk5') $('ilk5').scrollIntoView();
      yerlesti();
      kayma = erime();
      q = Math.max(0, yer() - 1);
      S.perde = 1.35;
      S.giris = 0;
      s.kaydir(kayma);
      olc();
      s.baslat();
      uyan();
      window.addEventListener('resize', function () {
        setTimeout(function () {
          olc();
          uyan();
        }, 160);
      });
      setInterval(function () {
        if (!document.hidden && S.gorunur && q < EV.cekil[1]) {
          cevap = (cevap + 1) % CEVAP.length;
          s.metin(metin());
        }
      }, 2000);
      if (ortada || yer() > 0.05) {
        perdeAc();
        S.perde = -1;
        S.giris = 1;
        kok.classList.add('acildi');
        return;
      } // sayfa ortasından açıldıysa perde beklenmez
      setTimeout(function () {
        perdeAc();
        gecis(2000, 0, function (k) {
          S.perde = 1.35 - 2.1 * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
        });
        gecis(1800, 550, function (k) {
          S.giris = 1 - Math.pow(1 - k, 3);
        });
        setTimeout(function () {
          kok.classList.add('acildi');
        }, 1150);
      }, 120);
    })
    .catch(function (e) {
      perdeAc();
      kok.classList.add('acildi');
      duranHal();
      yerlesti();
      if (window.console) console.info('06urger: duran görsel gösteriliyor (' + (e && e.message) + ')');
    });

  /* ---------- veri ---------- */
  var tablo = $('tablo');
  function veri() {
    fetch('/api/public/benchmark', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(yaz)
      .then(yerlesti)
      .catch(function () {
        tablo.innerHTML =
          '<li class="tablo-hata">Liste açılamadı.<br><button class="dugme" type="button">Yeniden dene</button></li>';
        tablo.querySelector('button').addEventListener('click', veri);
      });
  }
  function tattik(p) {
    return p.kaynak === 'tadim' && p.tadim ? ' <small class="tattik">Tattık</small>' : '';
  }
  function ai(p) {
    return tattik(p) ? '' : ' <small class="et-ai">AI<span class="gizli"> puanı</span></small>';
  } // henüz gitmediğimiz yerin puanı yapay zekanın
  /* kriterler ve oranları: iki kartta satır sayısı eşit, çubuklar aynı ölçekte (--m puan) */
  function oranlar(kutu, kriter) {
    kutu.innerHTML = kriter
      .map(function (c) {
        return (
          '<li style="--m:' +
          Number(c.max) +
          '"><b>' +
          esc(c.max) +
          '</b><span>' +
          esc(c.label) +
          '</span><i aria-hidden="true"></i></li>'
        );
      })
      .join('');
  }
  function yaz(d) {
    var l = d.places.filter(function (p) {
        return p.rank != null;
      }),
      b = l[0],
      st = d.stats || {},
      site = d.site || {};
    if (window.Ust) Ust.logo(site.logo);
    if (b) {
      $('zirve-ad').textContent = b.name;
      $('zirve-puan').textContent = puan(b.total);
      $('zirve').href = '/m/' + encodeURIComponent(b.slug);
      $('zirve').hidden = false;
      $('zirve-ust').innerHTML = 'Şu an zirvede' + (tattik(b) || ai(b));
      if (b.total < 100) {
        son.querySelector('span').innerHTML = '100 alan<br>burgerci<br>henüz yok.';
        $('ac-yakin').innerHTML = 'En yakını <br>' + puan(b.total) + '.';
        son.hidden = false;
      }
    }
    d.criteria.forEach(function (c) {
      // ağırlıklar ve açıklamalar yönetimden değişirse sayfa da değişir
      var li = kr.querySelector('[data-k="' + c.key + '"]');
      if (!li) return;
      li.querySelector('b').textContent = c.max;
      li.querySelector('h3').textContent = c.label;
      if (c.desc) li.querySelector('p').textContent = c.desc;
    });
    kriterler();
    adim = null;
    olc();
    tablo.innerHTML = l
      .slice(0, 5)
      .map(function (p, i) {
        return (
          '<li><a' +
          (KUYRUK.test(p.name) ? ' class="kuy"' : '') +
          ' href="/m/' +
          encodeURIComponent(p.slug) +
          '"><i>' +
          (i + 1) +
          '</i>' +
          Ust.pul(p) +
          '<strong><span>' +
          esc(p.name) +
          '</span>' +
          tattik(p) +
          '</strong><em>' +
          puan(p.total) +
          ai(p) +
          '</em></a></li>'
        );
      })
      .join('');
    tabloOlc();
    $('ilk5-not').textContent = l.length + ' mekanın tamamı benchmark sayfasında.';
    $('ilk5-etiket').hidden = !tablo.querySelector('.et-ai');
    if (st.tasted > 0)
      $('ilk5-kim').innerHTML =
        '<span>İlk puanlar AI analizi.</span> <span>Şimdiye kadar ' + tam(st.tasted) + ' mekanı tattık.</span>';
    oranlar($('ar-ai'), d.criteria);
    oranlar($('ar-biz'), d.tadim);
    $('ar-iki').style.setProperty('--sat', Math.max(d.criteria.length, Math.ceil(d.tadim.length / 2)));
    if (st.places_examined && st.reviews_total)
      $('ar-buyuk').textContent =
        'Ankara’daki ' +
        tam(st.places_examined) +
        ' hamburgercinin ' +
        tam(st.reviews_total) +
        ' Google yorumunda verilen yıldızları ve en yeni yorumların metnini yapay zekayla analiz ettik.';
    var gun = tarih(site.updated_at || st.date);
    $('ar-tarih').textContent = gun ? ' Son\u00a0güncelleme:\u00a0' + gun.replace(/ /g, '\u00a0') + '.' : '';
  }
  /* göz tablosu: her satır bir öncekinden küçük, uzun ad satıra sığacak kadar küçülür */
  var ORAN = [1, 0.79, 0.63, 0.51, 0.42],
    KUYRUK = /[gjpqyçğş]/; // kuyruklu harf varsa satırın altında daha çok yer kalır
  function tabloOlc() {
    var x = document.createElement('canvas').getContext('2d'),
      a = tablo.querySelectorAll('a');
    if (!a.length) return;
    var dik = window.innerWidth / window.innerHeight < 0.86,
      W = tablo.clientWidth,
      taban = dik ? W * 0.172 : Math.min(W * 0.127, Math.max(window.innerHeight, 640) * 0.137),
      lg = dik ? 42 : taban * 0.88,
      once = 1e9;
    tablo.style.setProperty('--lk1', lg.toFixed(1) + 'px');
    x.font = '400 100px Gloock';
    Array.prototype.forEach.call(a, function (s, i) {
      var ad = s.querySelector('strong span'),
        et = s.querySelector('.tattik'),
        en = x.measureText(ad.textContent).width * (1 - 0.0) - 2.5 * ad.textContent.length,
        yer =
          W -
          (dik ? 3.3 : 2.8) * parseFloat(getComputedStyle(s).fontSize) -
          (dik ? 0.06 * window.innerWidth + lg + 12 : 0.09 * window.innerWidth + 2 * lg) -
          (et && !dik ? 2 * et.offsetWidth + 28 : 0); // etiket adın sağında durur, ad ortada kalsın diye iki yandan pay
      var b = Math.min(taban * ORAN[i], (yer / Math.max(en, 1)) * 100, once * 0.88);
      once = b;
      s.style.setProperty('--b', b.toFixed(1) + 'px');
      s.style.setProperty('--lg', Math.max(lg * ORAN[i], dik ? 28 : 46).toFixed(1) + 'px');
    });
  }
  window.addEventListener('resize', tabloOlc);
  document.fonts.ready.then(tabloOlc);
  document.fonts.load('400 100px Gloock').then(tabloOlc, function () {});
  veri();

  window.Ornek = {
    sahne: function () {
      return sahne;
    },
    kayma: function () {
      return kayma;
    },
    q: function () {
      return q;
    },
    evre: evre
  }; // sınama için
})();
