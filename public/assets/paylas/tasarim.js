/* Paneldeki tasarım ekranı: Instagram gönderisini kurar. Solda beş grup (Tasarım, Mekan, Fotoğraf, Yazılar, Renk ve zemin), sağda sahne; telefonda sahne üstte, gruplar sekme.
     var t = Tasarim.mount(kutu, { data, tur, slug, key, kopyala });  t.destroy();
       data     /api/public/benchmark biçiminde veri (panel/paylas.js hazırlar)
       tur      'mekan' ya da 'liste'; slug, key: açılışta seçili gelen
       kopyala  function (yazi) → Promise, panoya yazar
   Çizim cards.js'te, zeminler zemin.js'te, mekan ve liste seçimi secici.js'te, fotoğrafın açılması foto.js'te.
   Puan, sıra ve AI etiketi veriden gelir; burada değiştirilemez, kapatılamaz.
   Zemin, desen ve anahtarlar tarayıcıda kalır (localStorage, 06studyo); yazılar ve fotoğraf saklanmaz, fotoğraf hiçbir yere gönderilmez.
   Yeni tasarım: cards.js'te çizimini yaz, buradaki TASARIM listesine ekle.
   @verir Tasarim
   @gerek ortak/brand ortak/ortak ortak/veri paylas/tuval paylas/zemin paylas/kareler paylas/cards paylas/foto paylas/secici paylas/izgara */
(function () {
  'use strict';
  var C = Cards,
    K = Kareler,
    esc = Ortak.esc,
    ik = Ortak.ik;

  /* ac: açılıp kapanan parçalar · yazi: elle değişen yazılar · foto: fotoğraf alır mı · cerceve: çerçevesi seçilir mi · yatay: 1920 x 1080 hali var mı */
  var TASARIM = {
    mekan: { ad: 'Mekan', ac: ['logo', 'sira', 'semt', 'serit'], yazi: ['alt', 'cumle'], foto: true, cerceve: true },
    skor: { ad: 'Skor kartı', ac: ['logo', 'sira', 'serit'], yazi: [], foto: true, yatay: true },
    liste: { ad: 'Sıralama', ac: ['logo'], yazi: ['baslik'], foto: true, yatay: true },
    hamburger: { ad: 'Hamburger', ac: ['logo', 'sira', 'serit'], yazi: ['burger'], foto: true, yatay: true },
    duyuru: { ad: 'Duyuru', ac: [], yazi: ['ust', 'metin', 'son'], foto: true },
    ikili: { ad: 'Karşılaştırma', ac: ['logo'], yazi: [] },
    neden: { ad: 'Artılar ve eksiler', ac: ['logo', 'serit'], yazi: [], yatay: true },
    soru: { ad: 'Soru', ac: [], yazi: ['metin'] }
  };
  var GRUPLAR = [
    ['tasarim', 'Tasarım'],
    ['mekan', 'Mekan'],
    ['foto', 'Fotoğraf'],
    ['yazi', 'Yazılar'],
    ['renk', 'Renk ve zemin']
  ];
  // yazının adı, en çok kaç harf, kaç satırlık alan
  var YAZI = {
    alt: ['Adın altındaki satır', 60],
    cumle: ['Cümle', 120, 2],
    baslik: ['Başlık', 40],
    burger: ['Hamburgerin adı', 60],
    ust: ['Üst satır', 40],
    metin: ['Büyük yazı', 140, 3],
    son: ['Alt yazı', 200, 3],
    tarih: ['Tarih', 24],
    sol: ['Alt satır, solda', 24],
    sag: ['Alt satır, sağda', 24]
  };
  var ORTAK = ['tarih', 'sol', 'sag']; // her tasarımda olan yazılar
  var PARCA = {
    logo: 'Mekanın logosu',
    sira: 'Sıra',
    semt: 'Semt',
    tarih: 'Tarih',
    serit: 'İmza şeridi',
    ad: 'Kullanıcı adı',
    site: 'Site adresi'
  };
  var LOGO = [
    ['durbun-yazi', 'Dürbün ve yazı'],
    ['durbun', 'Dürbün']
  ];
  var HAL = [
    ['cizim', 'Çizim'],
    ['gercek', 'Gerçek görüntülü']
  ];
  var CERCEVE = [
    ['tam', 'Tam'],
    ['cerceve', 'Çerçeve'],
    ['durbun', 'Dürbün']
  ];
  var DEPO = '06studyo';

  function oku() {
    try {
      return JSON.parse(localStorage.getItem(DEPO)) || {};
    } catch (e) {
      return {};
    }
  }
  function secim(ad, etiket, secenekler, deger, sinif) {
    return (
      '<div class="secim ' +
      (sinif || '') +
      '" role="group" aria-label="' +
      esc(etiket) +
      '">' +
      secenekler
        .map(function (s) {
          return (
            '<button type="button" data-is="' +
            ad +
            '" data-v="' +
            esc(s[0]) +
            '" aria-pressed="' +
            (String(s[0]) === String(deger)) +
            '"' +
            (s[2] ? ' disabled' : '') +
            '>' +
            esc(s[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function anahtar(ad, yazi, acik, kilit) {
    return (
      '<label class="ts-anahtar"><span>' +
      esc(yazi) +
      '</span><input type="checkbox" role="switch" data-parca="' +
      ad +
      '"' +
      (acik ? ' checked' : '') +
      (kilit ? ' disabled' : '') +
      '><i aria-hidden="true"></i></label>'
    );
  }
  function surgu(ad, yazi, enAz, enCok, deger, birim) {
    return (
      '<label class="ts-surgu"><span>' +
      esc(yazi) +
      '</span><output>' +
      deger +
      birim +
      '</output><input type="range" data-surgu="' +
      ad +
      '" min="' +
      enAz +
      '" max="' +
      enCok +
      '" step="1" value="' +
      deger +
      '" style="--p:' +
      ((deger - enAz) / (enCok - enAz)) * 100 +
      '%"></label>'
    );
  }
  function paylasir() {
    try {
      return !!(
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] })
      );
    } catch (e) {
      return false;
    }
  }
  function kaydet(blob, ad) {
    var a = document.createElement('a'),
      url = URL.createObjectURL(blob);
    a.href = url;
    a.download = ad;
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 4000);
  }
  /* soru eki, son ünlüye göre: Etmanyak mı, 100 Burger mi */
  function mi(ad) {
    var u = Ortak.sade(ad).length
      ? String(ad)
          .toLocaleLowerCase('tr')
          .replace(/[^aeıioöuü]/g, '')
          .slice(-1)
      : '';
    return ad + ' m' + ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[u] || 'i');
  }

  function mount(kutu, o) {
    var data = o.data,
      hafiza = oku(),
      ilk = K.ranked(data)[0],
      kapali = false,
      sira = 0,
      slaytlar = [],
      gorunum = null, // son çizimin bilgisi: fotoğrafın hareket ettiği yer
      alanlar = [],
      bekleyen = 0,
      kucukSira = 0,
      kucukSaat = 0,
      altYazi = null, // elle değiştirilen gönderi yazısı
      izgarada = false,
      kok = document.createElement('div');
    var st = {
      tasarim: o.tur === 'liste' ? 'liste' : 'mekan',
      slug: K.mekanBul(data, o.slug) ? o.slug : ilk ? ilk.slug : '',
      slug2: '',
      taraf: 0,
      key: K.categories(data).some(function (c) {
        return c[0] === o.key;
      })
        ? o.key
        : 'genel',
      count: 5,
      kapak: null,
      burger: '',
      kare: 0,
      format: 'post',
      logo: hafiza.logo === 'durbun' ? 'durbun' : 'durbun-yazi',
      hal: hafiza.hal || (data.site && data.site.logo) || 'cizim',
      zemin: '',
      desen: '',
      yazilar: {},
      foto: null,
      grup: 'tasarim',
      ara: ''
    };

    function yazZemin() {
      // hatırlanan zemin: tasarım ve mekan (ya da liste) başına
      var z = (hafiza.zemin || {})[st.tasarim + ':' + (st.tasarim === 'liste' ? st.key : st.slug)] || {};
      st.zemin = z.z || '';
      st.desen = z.d || '';
    }
    function sakla() {
      hafiza.logo = st.logo;
      hafiza.hal = st.hal;
      hafiza.zemin = hafiza.zemin || {};
      hafiza.zemin[st.tasarim + ':' + (st.tasarim === 'liste' ? st.key : st.slug)] = { z: st.zemin, d: st.desen };
      try {
        localStorage.setItem(DEPO, JSON.stringify(hafiza));
      } catch (e) {
        /* saklanamazsa ekran yine çalışır */
      }
    }
    function parcalar() {
      hafiza.ac = hafiza.ac || {};
      return hafiza.ac[st.tasarim] || (hafiza.ac[st.tasarim] = {});
    }

    /* ---------- iskelet ---------- */
    kok.className = 'ts-kok';
    kok.innerHTML =
      '<div class="ts-ayar"><h1 class="ts-baslik">Paylaş</h1>' +
      GRUPLAR.map(function (g) {
        return (
          '<section class="ts-grup" data-grup="' +
          g[0] +
          '"><h2><button type="button" data-is="grup" data-v="' +
          g[0] +
          '" aria-expanded="false" aria-controls="ts-' +
          g[0] +
          '"><span>' +
          g[1] +
          '</span><small></small>' +
          ik('asagi', 'k') +
          '</button></h2><div class="ts-ic" id="ts-' +
          g[0] +
          '" hidden></div></section>'
        );
      }).join('') +
      '</div><section class="ts-sahne" aria-label="Önizleme"><div class="ts-ust"></div>' +
      '<div class="ts-tuval"><canvas role="img" tabindex="0"></canvas><div class="ts-izgara" hidden></div><span class="halka" hidden></span><button type="button" class="dugme ikincil ikon ts-ekle" data-is="fotosec" aria-label="Fotoğraf ekle" title="Fotoğraf ekle">' +
      ik('foto') +
      '</button></div>' +
      '<div class="ts-kareler" hidden><button type="button" class="dugme ikincil ikon k" data-is="kare" data-v="-1" aria-label="Önceki tasarım" title="Önceki tasarım">' +
      ik('geri', 'k') +
      '</button><span></span><button type="button" class="dugme ikincil ikon k" data-is="kare" data-v="1" aria-label="Sonraki tasarım" title="Sonraki tasarım">' +
      ik('ileri', 'k') +
      '</button></div><div class="ts-eylem"><button type="button" class="dugme" data-is="indir">' +
      ik('indir') +
      '<span>İndir</span></button>' +
      (paylasir()
        ? '<button type="button" class="dugme ikincil" data-is="paylas">' +
          ik('paylas') +
          '<span>Paylaş</span></button>'
        : '') +
      '<button type="button" class="dugme yazi" data-is="kopyala"><span>Gönderi yazısını kopyala</span></button>' +
      '<button type="button" class="dugme yazi" data-is="izgara" aria-pressed="false"><span>Izgarada gör</span></button></div>' +
      '<p class="ts-ipucu" hidden></p></section>' +
      '<input type="file" class="gizli ts-dosya" accept="image/jpeg,image/png,image/webp" tabindex="-1" aria-label="Fotoğraf ekle">';
    kutu.appendChild(kok);
    function q(s) {
      return kok.querySelector(s);
    }
    var tuval = q('.ts-tuval canvas'),
      halka = q('.ts-tuval .halka'),
      dosya = q('.ts-dosya');

    /* ---------- durumdan çizim ---------- */
    function T_() {
      return TASARIM[st.tasarim];
    }
    function mekan() {
      return K.mekanBul(data, st.slug);
    }
    function istek(tasarim) {
      return {
        slug: st.slug,
        slug2: st.slug2,
        key: st.key,
        count: st.count,
        kapak: st.kapak,
        burger: st.burger,
        format: st.format
      };
    }
    function yazi() {
      return Object.assign({}, st.yazilar.ortak, st.yazilar[st.tasarim]);
    }
    function bakis(onizleme) {
      return {
        format: st.format,
        zemin: st.zemin,
        desen: st.desen,
        logo: st.logo,
        hal: st.hal,
        data: data,
        ac: parcalar(),
        yazi: yazi(),
        foto: T_().foto ? st.foto : null,
        alanlar: onizleme ? alanlar : null,
        onizleme: onizleme
      };
    }
    function slayt() {
      return slaytlar[st.kare];
    }
    function secili() {
      // çizimde geçerli olan zemin ve desen (seçilmemişse tasarımın başlangıcı)
      var v = C.varsayilan(slayt());
      return { zemin: st.zemin || v.zemin, desen: st.desen || v.desen, serit: v.serit };
    }
    /* seçim değişince: kareler yeniden kurulur, gerekenler inince çizilir; o ana kadar eski görsel durur */
    function yenile(grupDa) {
      var ben = ++sira,
        s;
      slaytlar = C.slides(st.tasarim, istek(), data);
      st.kare = Ortak.sinir(st.kare, 0, slaytlar.length - 1);
      s = slayt();
      if (st.format === 'yatay' && !T_().yatay) st.format = 'post';
      if (grupDa !== false) grupYaz();
      basliklar();
      clearTimeout(bekleyen);
      bekleyen = setTimeout(function () {
        halka.hidden = false;
      }, 300);
      return C.hazirla(s, bakis(true)).then(function () {
        if (kapali || ben !== sira) return;
        clearTimeout(bekleyen);
        halka.hidden = true;
        cizim();
        kucukler();
      });
    }
    var istendi = false;
    function cizSonra() {
      if (istendi) return;
      istendi = true;
      requestAnimationFrame(function () {
        istendi = false;
        if (!kapali) cizim();
      });
    }
    function cizim() {
      var b = bakis(true),
        s = slayt(),
        F = C.FORMATS[st.format];
      gorunum = C.ciz(tuval, s, b);
      tuval.style.setProperty('--oran', F.w / F.h);
      tuval.setAttribute('aria-label', T_().ad + ', ' + F.label + ' önizlemesi');
      tuval.classList.toggle('ts-tut', !!(b.foto && gorunum && gorunum.fotoAlani));
      Array.prototype.forEach.call(kok.querySelectorAll('[data-hata]'), function (e) {
        var var_ = e.getAttribute('data-hata') === b.sigmadi;
        e.hidden = !var_;
        e.parentNode.querySelector('.alan').setAttribute('aria-invalid', var_);
      });
    }

    /* ---------- grupların başlıkları ve sahnenin üstü ---------- */
    function basliklar() {
      var p = mekan(),
        s = secili(),
        n = slaytlar.length,
        kareler = q('.ts-kareler'),
        deger = {
          tasarim: T_().ad,
          mekan:
            st.tasarim === 'liste'
              ? (K.categories(data).filter(function (c) {
                  return c[0] === st.key;
                })[0] || [])[1]
              : p
                ? p.name
                : '',
          foto: st.foto && T_().foto ? st.foto.ad : 'Fotoğrafsız',
          yazi: '',
          renk: Zemin.ZEMIN[s.zemin].ad
        };
      GRUPLAR.forEach(function (g) {
        var e = q('[data-grup="' + g[0] + '"]'),
          acik = st.grup === g[0];
        e.classList.toggle('ts-acik', acik);
        e.querySelector('h2 button').setAttribute('aria-expanded', acik);
        e.querySelector('h2 small').textContent = deger[g[0]] || '';
        e.querySelector('.ts-ic').hidden = !acik;
        if (g[0] === 'mekan') {
          e.hidden = st.tasarim === 'duyuru' || st.tasarim === 'soru';
          e.querySelector('h2 span').textContent = st.tasarim === 'liste' ? 'Liste' : 'Mekan';
        }
      });
      odakla(function () {
        q('.ts-ust').innerHTML =
          secim(
            'format',
            'Biçim',
            Object.keys(C.FORMATS)
              .filter(function (k) {
                return k !== 'yatay' || T_().yatay;
              })
              .map(function (k) {
                return [k, C.FORMATS[k].label];
              }),
            st.format
          ) +
          '<span class="ts-olcu">' +
          C.FORMATS[st.format].w +
          ' × ' +
          C.FORMATS[st.format].h +
          '</span>';
      });
      kareler.hidden = n < 2 || izgarada;
      q('.ts-ekle').hidden = !!st.foto || !T_().foto || izgarada;
      kareler.querySelector('span').textContent = st.kare + 1 + ' / ' + n;
      q('[data-is="indir"] span').textContent = n > 1 ? 'Hepsini indir' : 'İndir';
    }
    /* içini yeniden yazınca odak aynı düğmede kalır */
    function odakla(yaz) {
      var e = document.activeElement,
        ad = e && kok.contains(e) && e.getAttribute('data-is'),
        v = ad && e.getAttribute('data-v');
      yaz();
      if (!ad || kok.contains(e)) return;
      e = Array.prototype.filter.call(kok.querySelectorAll('[data-is="' + ad + '"]'), function (b) {
        return b.getAttribute('data-v') === v;
      })[0];
      if (e) e.focus({ preventScroll: true });
    }

    /* ---------- grupların içi ---------- */
    var IC = {};
    IC.tasarim = function () {
      return (
        '<div class="ts-tasarimlar" role="group" aria-label="Tasarım">' +
        Object.keys(TASARIM)
          .map(function (k) {
            return (
              '<button type="button" class="ts-tasarim" data-is="tasarim" data-v="' +
              k +
              '" aria-pressed="' +
              (k === st.tasarim) +
              '"><canvas width="144" height="180" aria-hidden="true"></canvas><span>' +
              TASARIM[k].ad +
              '</span></button>'
            );
          })
          .join('') +
        '</div>'
      );
    };
    IC.mekan = function () {
      return Secici.yaz(st, data);
    };
    IC.foto = function () {
      var f = st.foto,
        p = mekan(),
        l = ((p && p.media) || []).filter(function (m) {
          return m.kind === 'photo' && m.url;
        }),
        h = '';
      if (!T_().foto) return '<p class="ts-not">Bu tasarımda fotoğraf yok.</p>';
      if (!f)
        h +=
          '<p class="ts-not">Kendi hamburger fotoğrafını ekle. Eklemezsen mekanın logosu ve sokakları çizilir.</p><button type="button" class="dugme ikincil" data-is="fotosec">' +
          ik('foto') +
          '<span>Fotoğraf ekle</span></button><p class="ts-not ts-genis">Dosyayı sahneye sürükleyebilir ya da Ctrl V ile yapıştırabilirsin.</p>';
      else {
        h +=
          '<div class="ts-sira"><button type="button" class="dugme ikincil k" data-is="fotosec">' +
          ik('foto') +
          '<span>Değiştir</span></button><button type="button" class="dugme ikincil k" data-is="fotosil">' +
          ik('sil') +
          '<span>Kaldır</span></button><button type="button" class="dugme ikincil k" data-is="cevir">' +
          ik('dondur') +
          '<span>Çevir</span></button></div><p class="ts-not">Yerini görselin üstünde sürükleyerek ayarla.</p>';
        if (T_().cerceve && !f.kes) h += secim('cerceve', 'Çerçeve', CERCEVE, f.cerceve);
        h += surgu('yakinlik', 'Yakınlık', 100, 400, Math.round(f.z * 100), '%');
        if (!f.kes)
          h +=
            surgu('isik', 'Işık', -20, 20, Math.round(f.isik * 100), '%') +
            surgu('karartma', 'Karartma', 0, 60, Math.round(f.karartma * 100), '%');
      }
      if (l.length)
        h +=
          '<h3>Mekanın fotoğraflarından seç</h3><div class="ts-medya">' +
          l
            .map(function (m) {
              return (
                '<button type="button" data-is="medya" data-v="' +
                esc(m.url) +
                '" aria-label="' +
                esc(m.slot_label || 'Fotoğraf') +
                '" title="' +
                esc(m.slot_label || 'Fotoğraf') +
                '"><img src="' +
                esc(m.url) +
                '" alt="" loading="lazy"></button>'
              );
            })
            .join('') +
          '</div>';
      return h;
    };
    function veriden(ad) {
      var p = mekan(),
        d = C.duyuruVarsayilan({ data: data });
      return (
        {
          alt: (p && p.semt) || '',
          baslik: slaytlar[0].baslik || '',
          ust: d.ust,
          metin: st.tasarim === 'soru' ? 'Sen hangisine puan verirdin?' : d.metin,
          son: d.son,
          tarih: K.edition(data),
          sol: K.handle(data),
          sag: '06urger.com'
        }[ad] || ''
      );
    }
    function yaziAlani(ad) {
      var Y = YAZI[ad],
        yer = st.yazilar[ORTAK.indexOf(ad) >= 0 ? 'ortak' : st.tasarim] || {},
        elle = yer[ad] != null,
        deger = elle ? yer[ad] : veriden(ad),
        id = 'ts-y-' + ad,
        oz = ' id="' + id + '" class="alan" data-yazi="' + ad + '" maxlength="' + Y[1] + '" autocomplete="off"';
      return (
        '<div class="ts-alan"><div class="ts-alan-ust"><label class="alan-ad" for="' +
        id +
        '">' +
        Y[0] +
        '</label><button type="button" class="dugme yazi" data-is="veriye" data-v="' +
        ad +
        '"' +
        (elle ? '' : ' hidden') +
        '>Veriye dön</button></div>' +
        (Y[2]
          ? '<textarea' + oz + ' rows="' + Y[2] + '">' + esc(deger) + '</textarea>'
          : '<input type="text"' + oz + ' value="' + esc(deger) + '">') +
        '<small class="alan-hata" data-hata="' +
        ad +
        '" role="alert" hidden>' +
        ik('uyari', 'k') +
        'Bu kadar uzun yazı sığmıyor.</small></div>'
      );
    }
    IC.yazi = function () {
      var t = T_(),
        ac = parcalar(),
        s = slayt(),
        v = secili(),
        ai = s.p ? !K.tasted(s.p) : s.kaynak && s.kaynak.ai;
      return (
        t.yazi
          .filter(function (ad) {
            return ad !== 'burger' || !s.b; // puanlanmış hamburgerin adı veriden gelir
          })
          .concat(ORTAK)
          .map(yaziAlani)
          .join('') +
        '<div class="ts-anahtarlar">' +
        t.ac
          .concat(['tarih', 'ad', 'site'])
          .filter(function (k) {
            return k !== 'semt' || veriden('alt') || (yazi().alt || '') !== '';
          })
          .map(function (k) {
            return anahtar(k, PARCA[k], ac[k] == null ? (k === 'serit' ? v.serit : true) : ac[k]);
          })
          .join('') +
        (ai
          ? anahtar('ai', 'AI etiketi', true, true) + '<p class="ts-not">Tatmadığımız yerde bu etiket durur.</p>'
          : '') +
        '</div><div class="ts-alan"><label class="alan-ad" for="ts-gonderi">Gönderi yazısı</label><textarea class="alan" id="ts-gonderi" data-gonderi rows="4">' +
        esc(gonderiYazisi()) +
        '</textarea></div><button type="button" class="dugme ikincil k" data-is="kopyala">' +
        ik('kopya') +
        '<span>Gönderi yazısını kopyala</span></button>'
      );
    };
    IC.renk = function () {
      var s = secili(),
        ikili = st.tasarim === 'ikili';
      return (
        (ikili
          ? '<p class="ts-not">Karşılaştırmada solda mavi, sağda kehribar durur.</p>'
          : '<div class="ts-zeminler" role="group" aria-label="Zemin">' +
            Object.keys(Zemin.ZEMIN)
              .map(function (k) {
                return (
                  '<button type="button" data-is="zemin" data-v="' +
                  k +
                  '" aria-pressed="' +
                  (k === s.zemin) +
                  '"><i style="background:' +
                  Zemin.css(k) +
                  '" aria-hidden="true"></i><span>' +
                  Zemin.ZEMIN[k].ad +
                  '</span></button>'
                );
              })
              .join('') +
            '</div><h3>Desen</h3>' +
            secim(
              'desen',
              'Desen',
              Object.keys(Zemin.DESEN).map(function (k) {
                return [k, Zemin.DESEN[k], k === 'sokak' && !Zemin.sokakVar(slayt().p)];
              }),
              s.desen
            )) +
        '<h3>Logo</h3>' +
        secim('logo', 'Logo', LOGO, st.logo) +
        secim('hal', 'Logonun görüntüsü', HAL, st.hal) +
        '<button type="button" class="dugme ikincil k" data-is="oner">' +
        ik('renk') +
        '<span>Renk öner</span></button>'
      );
    };
    function grupYaz() {
      var e = q('[data-grup="' + st.grup + '"] .ts-ic'),
        l = e.querySelector('.ts-liste'),
        ust = l ? l.scrollTop : 0;
      odakla(function () {
        e.innerHTML = IC[st.grup]();
      });
      if ((l = e.querySelector('.ts-liste'))) l.scrollTop = ust;
    }

    /* küçük tasarım resimleri: aynı mekanla, sırayla ve boş zamanda çizilir */
    function kucukler() {
      clearTimeout(kucukSaat);
      var ben = ++kucukSira;
      kucukSaat = setTimeout(function () {
        if (kapali || st.grup !== 'tasarim') return;
        var buyuk = Tuval.yeni(1080, 1350),
          l = Object.keys(TASARIM);
        (function sonraki() {
          var k = l.shift();
          if (!k || kapali || ben !== kucukSira) return;
          var s = C.slides(k, Object.assign(istek(), { format: 'post', count: 5, kapak: false }), data)[0],
            z = (hafiza.zemin || {})[k + ':' + (k === 'liste' ? st.key : st.slug)] || {},
            b = {
              format: 'post',
              logo: st.logo,
              hal: st.hal,
              data: data,
              zemin: z.z,
              desen: z.d,
              foto: TASARIM[k].foto ? st.foto : null
            };
          C.hazirla(s, b).then(function () {
            var e = q('.ts-tasarim[data-v="' + k + '"] canvas');
            if (!e || kapali || ben !== kucukSira) return;
            C.ciz(buyuk, s, b);
            var ct = e.getContext('2d');
            ct.imageSmoothingQuality = 'high';
            ct.drawImage(buyuk, 0, 0, e.width, e.height);
            e.classList.add('ts-hazir');
            setTimeout(sonraki, 30);
          });
        })();
      }, 250);
    }

    /* ---------- gönderi yazısı ---------- */
    function gonderiYazisi() {
      if (altYazi != null) return altYazi;
      var s = slaytlar[0],
        p = s.p,
        site = 'Listenin tamamı 06urger.com’da.',
        hesap = p && p.instagram ? ' @' + String(p.instagram).replace(/^@/, '') : '',
        n = s.b
          ? 1
          : slaytlar.reduce(function (t, x) {
              return t + ((x.rows && x.rows.length) || 0);
            }, 0);
      if (st.tasarim === 'liste')
        return st.key === 'genel'
          ? 'Ankara’nın en iyi ' + n + ' hamburgercisi. Sen hangisine puan verirdin? ' + site
          : s.baslik + ': Ankara’dan ilk ' + n + '. Sen hangisine puan verirdin? ' + site;
      if (st.tasarim === 'duyuru' || st.tasarim === 'soru') return [yazi().metin || veriden('metin'), site].join(' ');
      if (!p) return site;
      if (st.tasarim === 'ikili' && s.q)
        return (
          mi(p.name) +
          ', ' +
          mi(s.q.name) +
          '? Altı kriterde yan yana. ' +
          (K.tasted(p) ? 'Puanlar bizim.' : 'Puanlar AI analizi.')
        );
      if (st.tasarim === 'hamburger') {
        if (s.b) return p.name + ', ' + s.b.ad + ': ' + K.fmt(s.b.puan) + ' puan. Tattık, puanı biz verdik.' + hesap;
        return p.name + (yazi().burger ? ', ' + yazi().burger : '') + '. ' + site + hesap;
      }
      return (
        p.name +
        ', Ankara’nın en iyi hamburgercileri listesinde ' +
        p.rank +
        '. sırada: ' +
        K.fmt(p.total) +
        ' puan. ' +
        (K.tasted(p) ? 'Tattık, puanı biz verdik. ' : 'Puan şimdilik AI analizi, gidip tadınca değişecek. ') +
        site +
        hesap
      );
    }

    /* ---------- indir, paylaş ---------- */
    function dosyaAdi(i) {
      return (
        '06urger-' +
        slaytlar[i].dosya +
        '-' +
        C.FORMATS[st.format].dosya +
        (slaytlar.length > 1 ? '-' + (i + 1) : '') +
        '.jpg'
      );
    }
    /* her kare kendi tuvalinde yeniden çizilir; önizlemeye özel işaret dosyaya girmez */
    function dosyalar() {
      var b = bakis(false);
      return slaytlar.reduce(function (soz, s, i) {
        return soz.then(function (l) {
          var F = C.FORMATS[st.format],
            ad = dosyaAdi(i);
          return C.render(Tuval.yeni(F.w, F.h), s, b).then(function (cv) {
            return new Promise(function (tamam, hata) {
              cv.toBlob(
                function (d) {
                  if (!d) return hata(new Error('JPEG'));
                  l.push({ blob: d, ad: ad });
                  if (!i) Izgara.ekle(cv, secili().zemin, !!b.foto);
                  tamam(l);
                },
                'image/jpeg',
                0.92
              );
            });
          });
        });
      }, Promise.resolve([]));
    }
    function indir(dugme) {
      var bitti = Ortak.mesgul(dugme, 'Hazırlanıyor');
      dosyalar().then(
        function (l) {
          l.forEach(function (d, i) {
            setTimeout(kaydet, i * 350, d.blob, d.ad);
          });
          bitti('İndirildi');
        },
        function (e) {
          console.error(e);
          bitti();
          Ortak.bildir('Görsel hazırlanamadı.', 'uyari');
        }
      );
    }
    function paylas(dugme) {
      var bitti = Ortak.mesgul(dugme, 'Hazırlanıyor');
      dosyalar()
        .then(function (l) {
          var f = l.map(function (d) {
            return new File([d.blob], d.ad, { type: 'image/jpeg' });
          });
          if (navigator.canShare({ files: f })) return navigator.share({ files: f });
          l.forEach(function (d, i) {
            setTimeout(kaydet, i * 350, d.blob, d.ad);
          });
          Ortak.bildir('Bu cihaz bu kadar görseli paylaşamıyor, görseller indirildi.', 'bilgi');
        })
        .catch(function (e) {
          if (e && e.name === 'AbortError') return;
          Ortak.bildir('Paylaşım açılamadı.', 'uyari');
        })
        .then(function () {
          bitti();
        });
    }

    /* ---------- fotoğraf ---------- */
    function fotoAl(dosya_) {
      halka.hidden = false;
      Foto.ac(dosya_).then(
        function (f) {
          if (kapali) return;
          halka.hidden = true;
          if (!T_().foto) st.tasarim = 'mekan';
          st.foto = f;
          st.grup = 'foto';
          yenile();
          ipucu();
        },
        function () {
          halka.hidden = true;
          Ortak.bildir('Bu fotoğraf açılamadı. JPEG, PNG ya da WebP dene.', 'uyari');
        }
      );
    }
    function ipucu() {
      if (hafiza.ipucu) return;
      hafiza.ipucu = 1;
      sakla();
      var e = q('.ts-ipucu');
      // telefonda tekerlek yok
      e.textContent =
        'Sürükleyerek yerini, iki parmakla ' +
        (window.matchMedia('(hover: none)').matches ? '' : 'ya da tekerlekle ') +
        'boyunu ayarla.';
      e.hidden = false;
      setTimeout(function () {
        e.hidden = true;
      }, 9000);
    }
    function fotoTasindi() {
      // sürgü ile sahne aynı değeri gösterir
      var e = q('[data-surgu="yakinlik"]');
      if (e && st.foto) {
        e.value = Math.round(st.foto.z * 100);
        surguYaz(e, '%');
      }
      cizSonra();
    }
    function surguYaz(e, birim) {
      e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min)) * 100 + '%');
      e.parentNode.querySelector('output').textContent = e.value + birim;
    }

    /* ---------- seçimler ---------- */
    function mekanDegisti() {
      // elle yazılanlar o mekana aitti
      ['alt', 'cumle', 'burger'].forEach(function (k) {
        Object.keys(st.yazilar).forEach(function (t) {
          delete st.yazilar[t][k];
        });
      });
      altYazi = null;
      yazZemin();
    }
    var IS = {
      grup: function (v) {
        st.grup = v;
        grupYaz();
        basliklar();
        if (v === 'tasarim') kucukler();
        cizSonra();
      },
      tasarim: function (v) {
        st.tasarim = v;
        st.kare = 0;
        altYazi = null;
        if (v === 'hamburger') st.burger = Secici.burgeri(data, st.slug);
        yazZemin();
        yenile();
      },
      format: function (v) {
        st.format = v;
        yenile(false);
      },
      slug: function (v) {
        if (st.tasarim === 'ikili' && st.taraf) st.slug2 = v;
        else st.slug = v;
        st.burger = Secici.burgeri(data, st.slug);
        mekanDegisti();
        yenile();
      },
      burger: function (v) {
        st.burger = v;
        st.slug = v.split('|').pop();
        mekanDegisti();
        yenile();
      },
      taraf: function (v) {
        st.taraf = Number(v);
        grupYaz();
      },
      key: function (v) {
        st.key = v;
        st.kare = 0;
        st.kapak = null;
        altYazi = null;
        if (st.yazilar.liste) delete st.yazilar.liste.baslik;
        yazZemin();
        yenile();
      },
      count: function (v) {
        st.count = Number(v);
        st.kare = 0;
        st.kapak = null;
        altYazi = null;
        yenile();
      },
      kare: function (v) {
        st.kare = (st.kare + Number(v) + slaytlar.length) % slaytlar.length;
        yenile(false);
      },
      zemin: function (v) {
        st.zemin = v;
        sakla();
        yenile();
      },
      desen: function (v) {
        st.desen = v;
        sakla();
        yenile();
      },
      logo: function (v) {
        st.logo = v;
        sakla();
        yenile();
      },
      hal: function (v) {
        st.hal = v;
        sakla();
        yenile();
      },
      oner: function () {
        st.zemin = Izgara.oner(secili().zemin);
        sakla();
        yenile();
      },
      fotosec: function () {
        dosya.value = '';
        dosya.click();
      },
      fotosil: function () {
        st.foto = null;
        yenile();
      },
      cevir: function () {
        Foto.cevir(st.foto);
        yenile();
      },
      cerceve: function (v) {
        st.foto.cerceve = v;
        yenile();
      },
      medya: function (v) {
        halka.hidden = false;
        Foto.indir(v).then(fotoAl, function () {
          halka.hidden = true;
          Ortak.bildir('Bu fotoğraf açılamadı. JPEG, PNG ya da WebP dene.', 'uyari');
        });
      },
      veriye: function (v) {
        var yer = st.yazilar[ORTAK.indexOf(v) >= 0 ? 'ortak' : st.tasarim];
        if (yer) delete yer[v];
        altYazi = null;
        yenile();
        var e = q('[data-yazi="' + v + '"]');
        if (e) e.focus();
      },
      indir: function (v, b) {
        indir(b);
      },
      paylas: function (v, b) {
        paylas(b);
      },
      kopyala: function (v, b) {
        o.kopyala(gonderiYazisi()).then(
          function () {
            Ortak.mesgul(b)('Kopyalandı');
          },
          function () {
            Ortak.bildir('Kopyalanamadı.', 'uyari');
          }
        );
      },
      izgara: function (v, b) {
        izgarada = !izgarada;
        b.setAttribute('aria-pressed', izgarada);
        b.querySelector('span').textContent = izgarada ? 'Tasarıma dön' : 'Izgarada gör';
        q('.ts-izgara').hidden = !izgarada;
        tuval.hidden = izgarada;
        if (izgarada) Izgara.yaz(q('.ts-izgara'), tuval);
        basliklar();
      }
    };
    function tikla(e) {
      var b = e.target.closest ? e.target.closest('[data-is]') : null;
      if (b && kok.contains(b) && !b.disabled) IS[b.getAttribute('data-is')](b.getAttribute('data-v'), b);
    }
    function girdi(e) {
      var t = e.target,
        ad;
      if (t === dosya) {
        if (e.type === 'change' && t.files[0]) fotoAl(t.files[0]);
      } else if (t.hasAttribute('data-ara')) {
        st.ara = t.value;
        q('.ts-liste').innerHTML = Secici.satirlar(st, data);
      } else if ((ad = t.getAttribute('data-yazi'))) {
        var yer = ORTAK.indexOf(ad) >= 0 ? 'ortak' : st.tasarim;
        st.yazilar[yer] = st.yazilar[yer] || {};
        if (t.value === veriden(ad)) delete st.yazilar[yer][ad];
        else st.yazilar[yer][ad] = t.value;
        q('[data-is="veriye"][data-v="' + ad + '"]').hidden = st.yazilar[yer][ad] == null;
        cizSonra();
      } else if (t.hasAttribute('data-gonderi')) altYazi = t.value;
      else if ((ad = t.getAttribute('data-parca'))) {
        if (e.type !== 'change') return;
        if (ad === 'kapak') st.kapak = t.checked;
        else parcalar()[ad] = t.checked;
        sakla();
        yenile(ad === 'kapak');
      } else if ((ad = t.getAttribute('data-surgu')) && st.foto) {
        if (ad === 'yakinlik') st.foto.z = t.value / 100;
        else st.foto[ad] = t.value / 100;
        surguYaz(t, '%');
        cizSonra();
      }
    }
    function tus(e) {
      if (e.target.closest && e.target.closest('.ara') && e.key === 'Escape' && st.ara) {
        e.preventDefault();
        st.ara = e.target.value = '';
        q('.ts-liste').innerHTML = Secici.satirlar(st, data);
      }
    }
    kok.addEventListener('click', tikla);
    kok.addEventListener('input', girdi);
    kok.addEventListener('change', girdi);
    kok.addEventListener('keydown', tus);

    /* sahnede: fotoğrafı tut, sürükle, büyüt; yazıya basınca alanı açılır */
    var birak = Foto.tut(tuval, {
      foto: function () {
        return T_().foto && gorunum && gorunum.fotoAlani ? st.foto : null;
      },
      alan: function () {
        return gorunum && gorunum.fotoAlani;
      },
      oynadi: fotoTasindi,
      bas: function (x, y) {
        var a = alanlar.filter(function (r) {
          return x >= r.x - 12 && x <= r.x + r.w + 12 && y >= r.y - 12 && y <= r.y + r.h + 12;
        })[0];
        if (!a) return;
        IS.grup('yazi');
        var e = q('[data-yazi="' + a.ad + '"]');
        if (e) e.focus();
      },
      dosya: fotoAl
    });

    yazZemin();
    yenile();
    return {
      destroy: function () {
        kapali = true;
        clearTimeout(bekleyen);
        clearTimeout(kucukSaat);
        birak();
        kok.remove();
      }
    };
  }
  window.Tasarim = { mount: mount };
})();
