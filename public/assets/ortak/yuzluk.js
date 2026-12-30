/* Notun sayfadaki yüzü: 0 ile 100 arası tam sayı. Saklanan ve sunucuya giden not değişmedi (0 ile 10 arası, tek ondalık: 87 için 8.7), taslaklar da o ölçekte durur; çevirme yalnızca burada yapılır.
   Panel ve misafir sayfası bir kriterin satırını aynı kurallarla işletir: çubuk, elle yazma, bir azalt, bir artır.
   @verir Yuzluk
   @gerek ortak/ortak */
(function () {
  'use strict';
  // saklanan not → görünen: 8.7 için 87; boş, boş kalır (sıfır değildir)
  function goster(n) {
    return n == null ? null : Math.round(Number((n * 10).toFixed(3)));
  }
  // görünen not → saklanan: 87 için 8.7
  function sakla(y) {
    return y == null ? null : y / 10;
  }
  // görünen notun, kriterin oranından kazandırdığı puan: 87 ve 25 için 21.8. Tam sayıyla hesaplanır, tam ortadaki yukarı gider
  function puan(y, max) {
    return Math.floor((y * max + 5) / 10) / 10;
  }
  /* Elle yazılan ya da yapıştırılan not. Boş: {bos: true}; tam sayı: {y: 87}; virgüllü sayı en yakın tam sayıya gider: {y: 88, yazilan: '87,5'};
     0 ile 100 dışı ve sayı olmayan alınmaz: {hata: '…'} */
  function oku(s) {
    s = String(s == null ? '' : s).replace(/\s/g, '');
    if (!s) return { bos: true };
    var m = /^(\d{1,3})(?:[.,](\d*))?$/.exec(s),
      v = m ? Number(m[1] + '.' + (m[2] || '0')) : NaN;
    if (!(v >= 0 && v <= 100)) return { hata: '“' + s + '” alınmadı. 0 ile 100 arası bir sayı yaz.' };
    return Number(m[2]) ? { y: Math.round(v), yazilan: s.replace('.', ',') } : { y: Number(m[1]) };
  }

  /* Bir kriterin satırındaki parçalar; yerlerini ve görünüşlerini sayfa verir. id: çubuğun kimliği, ad: kriterin adı, n: saklanan not, sinif: düğmelerin sınıfı */
  function parcalar(id, ad, n, sinif) {
    var y = goster(n);
    ad = Ortak.esc(ad);
    function dugme(a, is) {
      return (
        '<button type="button"' +
        (sinif ? ' class="' + sinif + '"' : '') +
        ' data-adim="' +
        a +
        '" aria-label="' +
        ad +
        ' notunu bir ' +
        is +
        '">' +
        Ortak.ik(a < 0 ? 'eksi' : 'arti', 'b') +
        '</button>'
      );
    }
    return {
      cubuk: '<input type="range" id="' + id + '" min="0" max="100" step="1" value="' + (y || 0) + '">',
      // type=number değil: Türkçe olmayan tarayıcı yapıştırılan 87,5 sayısını 875 yapar
      alan:
        '<input type="text" class="yuzluk" data-yuzluk inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="next" placeholder="Boş" value="' +
        (y == null ? '' : y) +
        '" aria-label="' +
        ad +
        ' notu, 100 üzerinden">',
      eksi: dugme(-1, 'azalt'),
      arti: dugme(1, 'artır'),
      uyari: '<p class="yuzluk-uyari" role="status"></p>'
    };
  }

  /* Satırı çalıştırır. al(): saklanan not ya da boş; ver(n): yeni notu saklar, null siler. Dönen işlev satıra dışarıdan not koyar (saklanan ölçekte) */
  function bagla(kok, al, ver) {
    var cubuk = kok.querySelector('input[type=range]'),
      alan = kok.querySelector('[data-yuzluk]'),
      uyari = kok.querySelector('.yuzluk-uyari');

    function ciz(yaziyor) {
      var y = goster(al());
      kok.classList.toggle('is-bos', y == null);
      cubuk.value = y || 0;
      cubuk.style.setProperty('--p', (y || 0) + '%');
      cubuk.setAttribute('aria-valuetext', y == null ? 'Boş' : y);
      if (!yaziyor) alan.value = y == null ? '' : y;
    }
    function soyle(yazi, hata) {
      uyari.textContent = yazi;
      uyari.classList.toggle('is-hata', !!hata);
      if (hata) alan.setAttribute('aria-invalid', 'true');
      else alan.removeAttribute('aria-invalid');
    }
    function koy(n) {
      ver(n);
      soyle('');
      ciz();
    }
    // boş kriterde ilk dokunuş ortadan başlar
    function adim(a) {
      var y = goster(al());
      koy(sakla(y == null ? 50 : Ortak.sinir(y + a, 0, 100)));
    }

    cubuk.addEventListener('input', function () {
      koy(sakla(Number(cubuk.value)));
    });
    // boşken 0'a dokunmak değeri değiştirmez, "input" gelmez; yine de 0 notu sayılır
    cubuk.addEventListener('click', function () {
      if (al() == null) koy(sakla(Number(cubuk.value)));
    });
    cubuk.addEventListener('keydown', function (e) {
      if (al() == null && /^(Home|ArrowLeft|ArrowDown|PageDown)$/.test(e.key)) {
        e.preventDefault();
        koy(0);
      }
    });

    // alınmayan yazıda son geçerli not durur; alandan çıkınca o not yeniden görünür, nedeni satırda kalır
    alan.addEventListener('input', function () {
      var o = oku(alan.value);
      if (o.hata) return soyle(o.hata, true);
      ver(o.bos ? null : sakla(o.y));
      soyle(o.yazilan ? 'Not tam sayıdır: ' + o.yazilan + ' yerine ' + o.y + ' yazıldı.' : '');
      ciz(true);
    });
    alan.addEventListener('focus', function () {
      setTimeout(function () {
        if (document.activeElement === alan) alan.select(); // yazılan sayı eskisinin yerine geçer
      });
    });
    alan.addEventListener('blur', function () {
      alan.removeAttribute('aria-invalid');
      ciz();
    });
    alan.addEventListener('keydown', function (e) {
      var a = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (a) {
        e.preventDefault();
        adim(a);
        alan.select();
      } else if (e.key === 'Enter') {
        // formu göndermez, sıradaki kritere geçer
        e.preventDefault();
        var kap = kok.closest('form, #vz') || document,
          hepsi = Array.prototype.slice.call(kap.querySelectorAll('[data-yuzluk]')),
          s = hepsi[hepsi.indexOf(alan) + 1];
        if (s) s.focus();
        else alan.blur();
      }
    });

    // düğme: dokununca bir, basılı tutunca birer birer akar
    Array.prototype.forEach.call(kok.querySelectorAll('[data-adim]'), function (b) {
      var a = Number(b.getAttribute('data-adim')),
        bekle = 0,
        akis = 0,
        tutuldu = false;
      function birak() {
        clearTimeout(bekle);
        clearInterval(akis);
      }
      b.addEventListener('pointerdown', function (e) {
        birak();
        tutuldu = false;
        if (e.button) return;
        bekle = setTimeout(function () {
          tutuldu = true;
          akis = setInterval(function () {
            if (b.isConnected) adim(a);
            else birak();
          }, 70);
        }, 400);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (o) {
        b.addEventListener(o, birak);
      });
      b.addEventListener('contextmenu', function (e) {
        e.preventDefault(); // telefonda uzun basış menü açmasın
      });
      b.addEventListener('click', function (e) {
        if (!tutuldu || !e.detail) adim(a);
        tutuldu = false;
      });
    });

    ciz();
    return koy;
  }

  window.Yuzluk = { goster: goster, sakla: sakla, puan: puan, oku: oku, parcalar: parcalar, bagla: bagla };
})();
