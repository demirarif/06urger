/* Panelde Google Haritalar linki: yapıştırılan linkin konumunu sunucuya sorar (POST /api/admin/konum), sonucu kaydetmeden önce alanın altında gösterir.
   Yeni mekan formu, ziyaretteki yeni mekan ve şube satırları ortak kullanır. Linki okuyan sunucudur (sunucu/konum.py); tarayıcı Google'a gitmez.
   @gerek panel/cekirdek ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    esc = P.esc,
    api = P.api,
    ik = Ortak.ik;

  // telefondan paylaşınca linkin yanında mekanın adı da gelebilir: yazının içindeki ilk adres alınır
  function linkBul(t) {
    var m = /https:\/\/[^\s<>"“”]+/i.exec(t || '');
    return m ? m[0] : String(t || '').trim();
  }
  // 39,90964
  function derece(n) {
    return Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 5, maximumFractionDigits: 5 });
  }
  function yer(k) {
    return (
      '<span class="kn-yer">Enlem ' +
      derece(k.lat) +
      ' · Boylam ' +
      derece(k.lng) +
      '</span> <a class="ad-link" href="https://www.google.com/maps/search/?api=1&amp;query=' +
      Number(k.lat) +
      ',' +
      Number(k.lng) +
      '" target="_blank" rel="noopener">Haritada aç</a>'
    );
  }
  function bulundu(k) {
    return (
      '<p class="kn-ok">' +
      ik('onay', 'k') +
      '<b>Konum bulundu.</b> ' +
      yer(k) +
      '</p>' +
      (k.kesin ? '' : '<p>Linkte mekanın iğnesi yok, haritanın ortası alındı. “Haritada aç” ile yeri kontrol et.</p>')
    );
  }
  /* link yazılmadan önce duran satır: kayıtlı konum ya da yokluğu */
  function kayitli(b) {
    return b.lat != null && b.lng != null
      ? '<p>' + yer(b) + '</p>'
      : '<p>Konumu yok, haritada görünmez. Google Haritalar linkini yapıştırınca konum gelir.</p>';
  }

  /* linkin alanı ve sonucun yazılacağı yer; yeni mekanda zorunludur */
  function alan(deger) {
    return (
      '<label class="ad-field"><span>Google Haritalar linki</span><input type="url" data-konum required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://maps.app.goo.gl/…" value="' +
      esc(deger || '') +
      '"><small>Google Haritalar’da mekanı aç, Paylaş’a bas, “Bağlantıyı kopyala” ile gelen linki yapıştır.</small></label>' +
      '<div class="kn-sonuc" role="status"></div>'
    );
  }

  /* i: linkin alanı, kutu: sonucun yeri. sonuc(konum ya da null, link): her yeni sonuçta çağrılır; konum yokken dönen yazı hatanın yanına eklenir.
     Dönen nesne: bekle() kaydederken süren soruyu bekler ve konumu (yoksa null) verir; değişmeyen alan için sormaz, zorunlu ise sorar. link() alandaki link */
  function bagla(i, kutu, sonuc, zorunlu) {
    var son = null,
      zaman = 0,
      degisti = !!zorunlu;
    function sor() {
      clearTimeout(zaman);
      var link = linkBul(i.value),
        bu;
      if (son && son.link === link) return son.soz;
      bu = son = { link: link };
      if (!link) {
        kutu.innerHTML = '';
        sonuc(null, link);
        bu.soz = Promise.resolve(null);
        return bu.soz;
      }
      kutu.innerHTML = '<p>Konum okunuyor…</p>';
      bu.soz = api('POST', '/api/admin/konum', { link: link }).then(
        function (r) {
          if (son !== bu) return null; // bu arada başka link yazıldı
          kutu.innerHTML = bulundu(r.konum);
          i.removeAttribute('aria-invalid');
          sonuc(r.konum, link);
          return r.konum;
        },
        function (e) {
          if (son !== bu) return null;
          son = null; // kaydete basınca yeniden sorulur
          var ek = sonuc(null, link);
          kutu.innerHTML = '<p class="kn-hata">' + esc(e.message) + (ek ? ' ' + esc(ek) : '') + '</p>';
          i.setAttribute('aria-invalid', 'true');
          return null;
        }
      );
      return bu.soz;
    }
    i.addEventListener('input', function () {
      clearTimeout(zaman);
      degisti = true;
      son = null;
      kutu.innerHTML = '';
      i.removeAttribute('aria-invalid');
      // yarım yazılmış link sorulmaz; alandan çıkınca nasılsa sorulur
      if (/^https:\/\/\S{12,}/.test(i.value.trim())) zaman = setTimeout(sor, 600);
    });
    i.addEventListener('paste', function () {
      setTimeout(function () {
        i.value = linkBul(i.value);
        sor();
      });
    });
    i.addEventListener('change', function () {
      i.value = linkBul(i.value);
      sor();
    });
    if (zorunlu && i.value.trim()) sor(); // taslağa dönünce sonuç yeniden görünür
    return {
      bekle: function () {
        return degisti ? sor() : Promise.resolve(null);
      },
      link: function () {
        return linkBul(i.value);
      }
    };
  }

  P.konumAlani = alan;
  P.konumBagla = bagla;
  P.konumKayitli = kayitli;
})();
