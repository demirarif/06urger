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
  // “iyi köfte; bol sos” gibi yazılmış alan: madde madde, baş harfi büyük
  function maddeler(s) {
    return String(s || '')
      .split(';')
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
  // ekranın altında kısa bildirim
  function bildir(m) {
    var t = document.createElement('div');
    t.className = 'bildirim';
    t.setAttribute('role', 'status');
    t.textContent = m;
    document.body.appendChild(t);
    setTimeout(function () {
      t.remove();
    }, 2800);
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
      ' class="hata">Sayfa açılamadı.<br><button class="dugme" type="button">Yeniden dene</button></' +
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
    AYLAR: AYLAR,
    tarih: tarih,
    sade: sade,
    maddeler: maddeler,
    guvenli: guvenli,
    bildir: bildir,
    betik: betik,
    al: al,
    acilmadi: acilmadi
  };
})();
