/* Ortak yardımcılar: seçme, metin, sayı, tarih, kısa bildirim, açık listeyi alma. Her betik bunları buradan kullanır, kendi kopyasını yazmaz.
   @verir Ortak */
(function () {
  'use strict';
  function id(i) {
    return document.getElementById(i);
  }
  function sinir(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- sayı ve tarih: Türkçe yazım, ondalık virgül ---------- */
  // 79,2 (hep bir ondalık); değer yoksa boş
  function sayi(n) {
    return n == null || isNaN(n)
      ? ''
      : Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  // 79 ya da 79,2
  function kisa(n) {
    return Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  }
  // 50.592
  function tam(n) {
    return Number(n || 0).toLocaleString('tr-TR');
  }
  /* ---------- tadım puanı: sunucudaki hesabın aynısı (sunucu/puanlama.py: tadim_puan, ortalama, yuvarla) ----------
     Kayan noktanın artığı sonucu değiştirmesin diye tam sayıyla toplanır; tam ortadaki sayı yukarı gider (63,55 her yerde 63,6).
     İki taraf aynı örneklerle denenir: tests/fixtures/yuvarlama.json */
  // sayının kat katı, tam sayı olarak: 7,3 için 73 (çarpım 72.99999999999999 çıksa da)
  function tamKat(x, kat) {
    return Math.round(Number(((Number(x) || 0) * kat).toFixed(3)));
  }
  // notlardan (0 ile 10 arası; ortalamalar dört haneli olabilir) 100 üzerinden toplam, tek haneli
  function tadimToplam(notlar, tadim) {
    var t = 0;
    tadim.forEach(function (c) {
      t += tamKat(notlar[c.key], 10000) * c.max;
    });
    return Math.floor((t + 5000) / 10000) / 10;
  }
  // bir kişinin ortalamadaki ağırlığı, [ekipten birinin, bir misafirin]; kural sunucudaki agirlik() içinde yazar
  function agirlik(ekip, misafir) {
    if (!ekip || !misafir) return [1, 1];
    return 3 * ekip >= 2 * misafir ? [3, 2] : [misafir, ekip];
  }
  // tek haneli notların ağırlıklı ortalaması, dört haneli; ekibin ve misafirlerin notları ayrı listelerde gelir
  function notOrtalama(ekip, misafir) {
    var a = agirlik(ekip.length, misafir.length),
      n = a[0] * ekip.length + a[1] * misafir.length,
      t = 0;
    [ekip, misafir].forEach(function (l, i) {
      l.forEach(function (x) {
        t += tamKat(x, 10) * a[i];
      });
    });
    return Math.floor((t * 2000 + n) / (2 * n)) / 10000;
  }
  /* sayıya iyelik eki: 14’ü, 6’sı, 20’si, 90’ı */
  function ekli(n) {
    var e =
      n % 10
        ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10]
        : n % 100
          ? ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][(n % 100) / 10]
          : n % 1000
            ? 'ü'
            : n
              ? 'i'
              : 'ı';
    return tam(n) + '’' + e;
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
  // 25 Aralık 2026; gün yoksa Aralık 2026
  function tarih(s) {
    var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s || '');
    return m ? (m[3] ? Number(m[3]) + ' ' : '') + AYLAR[Number(m[2]) - 1] + ' ' + m[1] : '';
  }

  /* ---------- metin ---------- */
  // aramada karşılaştırmak için: küçük harf, şapkasız ve noktasız, kesme işaretsiz
  function sade(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .replace(/[’'`]/g, '');
  }
  // “iyi köfte; bol sos” ya da alt alta yazılmış alan: madde madde, baş harfi büyük
  function maddeler(s) {
    return String(s || '')
      .split(/[;\n]/)
      .map(function (x) {
        x = x.trim();
        return x.charAt(0).toLocaleUpperCase('tr-TR') + x.slice(1);
      })
      .filter(Boolean);
  }
  // yalnızca web adresi ya da kendi yüklediğimiz dosya
  function guvenli(u) {
    return /^https?:\/\//i.test(u || '') || /^\/uploads\//.test(u || '') ? u : '';
  }

  /* ---------- sayfa ---------- */
  // simge: takım assets/ikon.svg içinde (ara, kapat, ileri, paylas, bilgi …); boy: '' 20, 'k' 18, 'b' 22, 'bb' 24
  function ik(ad, boy) {
    return (
      '<svg class="ik' +
      (boy ? ' ' + boy : '') +
      '" aria-hidden="true"><use href="/assets/ikon.svg#i-' +
      ad +
      '"/></svg>'
    );
  }
  // ekranın altında kısa bildirim; aynı anda bir tane. simge: onay, uyari ya da bilgi
  function bildir(m, simge) {
    var t = document.querySelector('.bildirim');
    if (t) t.remove();
    t = document.createElement('div');
    t.className = 'bildirim';
    t.setAttribute('role', 'status');
    t.innerHTML = ik(simge || 'bilgi') + '<span></span>';
    t.lastChild.textContent = m;
    document.body.appendChild(t);
    setTimeout(function () {
      t.remove();
    }, 3200);
  }
  /* çalışan düğme: eni donar, yazısı değişir, önüne dönen halka gelir, basılmaz. İş 250 ms'den kısa sürerse hiç görünmez.
     var bitti = Ortak.mesgul(dugme, 'Kaydediliyor'); … bitti();  ya da  bitti('Kaydedildi')  1,6 saniye onay gösterir */
  function mesgul(dugme, yazi) {
    var ici = dugme.innerHTML,
      acildi = false,
      bek = setTimeout(function () {
        acildi = true;
        dugme.style.minWidth = dugme.offsetWidth + 'px';
        dugme.setAttribute('aria-busy', 'true');
        dugme.innerHTML = '<span></span>';
        dugme.firstChild.textContent = yazi;
      }, 250);
    function geri() {
      dugme.innerHTML = ici;
      dugme.style.minWidth = '';
    }
    return function (son) {
      clearTimeout(bek);
      dugme.removeAttribute('aria-busy');
      if (!son) {
        if (acildi) geri();
        return;
      }
      dugme.style.minWidth = dugme.offsetWidth + 'px';
      dugme.innerHTML = ik('onay') + '<span></span>';
      dugme.lastChild.textContent = son;
      setTimeout(geri, 1600);
    };
  }
  /* alt bölümdeki tarih açık listeden gelir (sablon/alt.html); liste gelene kadar görünmez */
  function altYaz(d) {
    var t = id('alt-tarih'),
      gun = tarih((d.site && d.site.updated_at) || (d.stats || {}).date);
    if (t && gun) {
      t.textContent = 'Son güncelleme: ' + gun;
      t.hidden = false;
    }
  }
  // betik dosyası yükler (sonradan gerekenler)
  function betik(u) {
    return new Promise(function (r, h) {
      var s = document.createElement('script');
      s.src = u;
      s.onload = r;
      s.onerror = function () {
        h(new Error(u));
      };
      document.body.appendChild(s);
    });
  }
  /* açık liste: GET /api/public/benchmark. Ek başlık verilmez, yoksa sayfanın <head> bölümündeki ön yükleme kullanılmaz ve liste iki kez iner */
  function al() {
    return fetch('/api/public/benchmark')
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || !Array.isArray(d.places) || !Array.isArray(d.criteria)) throw new Error('biçim');
        return d;
      });
  }
  // liste alınamadı: sayfanın yerine özür ve yeniden dene düğmesi; et: 'li' ya da 'div'
  function acilmadi(hata, kap, et) {
    if (window.console) console.error(hata);
    kap.innerHTML =
      '<' +
      et +
      ' class="hata">Sayfa açılamadı.<br><button class="dugme ikincil" type="button">Yeniden dene</button></' +
      et +
      '>';
    kap.querySelector('button').addEventListener('click', function () {
      location.reload();
    });
  }

  window.Ortak = {
    id: id,
    sinir: sinir,
    esc: esc,
    sayi: sayi,
    kisa: kisa,
    tam: tam,
    ekli: ekli,
    tadimToplam: tadimToplam,
    agirlik: agirlik,
    notOrtalama: notOrtalama,
    AYLAR: AYLAR,
    tarih: tarih,
    sade: sade,
    maddeler: maddeler,
    guvenli: guvenli,
    ik: ik,
    bildir: bildir,
    mesgul: mesgul,
    altYaz: altYaz,
    betik: betik,
    al: al,
    acilmadi: acilmadi
  };
})();
