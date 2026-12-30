/* Panel, Misafirler ekranı (yalnızca sahip görür): kodlar. Misafirlerin gönderdikleri Onay ekranında (panel/onay.js).
   @gerek panel/cekirdek panel/kabuk panel/sor ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmtDate = P.fmtDate,
    $ = P.$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    copyText = P.copyText,
    main = P.main,
    head = P.head;

  function viewGuests() {
    var m = main(head('Misafirler') + '<div id="misafir"><p class="ad-bos">Yükleniyor…</p></div>');
    var D = null,
      duzen = null; // duzen: düzenlenen kodun numarası, yeni kod eklenirken 0
    function yukle() {
      return api('GET', '/api/admin/misafir').then(function (r) {
        D = r;
        ciz();
      });
    }
    function kodFormu(k) {
      return (
        '<li><form class="ad-kodform" id="kodform"><label class="ad-field"><span>' +
        (k ? 'Kod' : 'Yeni kod') +
        '</span><input class="ad-kod" name="kod" value="' +
        esc(k ? k.kod : '') +
        '" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false"' +
        (k ? ' required' : ' placeholder="Rastgele"') +
        '></label><div class="ad-kodis">' +
        '<button type="submit" class="dugme k">' +
        (k ? 'Kaydet' : 'Ekle') +
        '</button>' +
        (k ? '<button type="button" class="dugme ikincil k" data-yenile="' + k.id + '">Rastgele üret</button>' : '') +
        '<button type="button" class="dugme ikincil k" data-vazgec>Vazgeç</button>' +
        // değerlendirmesi olan kod silinmez, kapatılır
        (k && !k.puan_sayisi
          ? '<button type="button" class="dugme tehlike k" data-kodsil="' + k.id + '">Kodu sil</button>'
          : '') +
        '</div></form></li>'
      );
    }
    function duzenle(id) {
      duzen = id;
      ciz();
      var i = $('#kodform input', m);
      if (i) {
        i.focus();
        i.select();
      }
    }
    function ciz() {
      var el = $('#misafir', m);
      if (!el) return;
      el.innerHTML =
        '<section class="ad-card"><div class="ad-cardhead"><h2>Kodlar</h2><button type="button" class="dugme ikincil k" data-ekle>Kod ekle</button></div><p class="ad-kodnot"><b>' +
        esc(misafirAdres()) +
        '</b></p><ul class="ad-kodlar">' +
        (duzen === 0 ? kodFormu(null) : '') +
        (D.kodlar || [])
          .map(function (k) {
            if (duzen === k.id) return kodFormu(k);
            return (
              '<li class="' +
              (k.aktif ? '' : 'is-kapali') +
              '"><div class="ad-rowmain"><b class="ad-kod">' +
              esc(k.kod) +
              '</b><span class="ad-soluk">' +
              (k.aktif ? '' : 'Kapalı · ') +
              (k.son_kullanim ? 'Son giriş ' + fmtDate(k.son_kullanim) : 'Henüz kullanılmadı') +
              (k.puan_sayisi ? ' · ' + k.puan_sayisi + ' değerlendirme' : '') +
              '</span>' +
              ((k.kullananlar || []).length ? '<span>' + k.kullananlar.map(esc).join(', ') + '</span>' : '') +
              '</div><div class="ad-kodis">' +
              (k.aktif
                ? '<button type="button" class="dugme ikincil k" data-kopya="' +
                  esc(k.kod) +
                  '">' +
                  Ortak.ik('kopya') +
                  '<span>Kopyala</span></button>'
                : '') +
              '<button type="button" class="dugme ikincil k" data-duzen="' +
              k.id +
              '">Düzenle</button>' +
              '<button type="button" class="dugme ikincil k" data-aktif="' +
              k.id +
              '" data-v="' +
              (k.aktif ? 0 : 1) +
              '">' +
              (k.aktif ? 'Kapat' : 'Aç') +
              '</button></div></li>'
            );
          })
          .join('') +
        '</ul></section>';
    }
    $('#misafir', m).addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-kopya')) {
        copyText(b.getAttribute('data-kopya')).then(
          function () {
            toast('Kod kopyalandı.', 'ok');
          },
          function () {
            toast('Kopyalanamadı.', 'hata');
          }
        );
        return;
      }
      if (b.hasAttribute('data-aktif')) {
        var ac = b.getAttribute('data-v') === '1';
        api('PUT', '/api/admin/misafir/kod/' + b.getAttribute('data-aktif'), { aktif: ac })
          .then(yukle)
          .then(function () {
            toast(ac ? 'Kod açıldı.' : 'Kod kapatıldı.', 'ok');
          })
          .catch(fail);
        return;
      }
      if (b.hasAttribute('data-ekle')) {
        duzenle(0);
        return;
      }
      if (b.hasAttribute('data-duzen')) {
        duzenle(+b.getAttribute('data-duzen'));
        return;
      }
      if (b.hasAttribute('data-vazgec')) {
        duzen = null;
        ciz();
        return;
      }
      if (b.hasAttribute('data-yenile')) {
        kodIsi('PUT', '/' + b.getAttribute('data-yenile'), { yenile: true }, 'Yeni kod hazır.');
        return;
      }
      if (b.hasAttribute('data-kodsil')) {
        Sor({
          baslik: 'Kod silinsin mi?',
          yazi: 'Geri alınamaz.',
          evet: 'Kodu sil',
          sil: true
        }).then(function (c) {
          if (c === 'evet') kodIsi('DELETE', '/' + b.getAttribute('data-kodsil'), {}, 'Kod silindi.');
        });
        return;
      }
    });
    function kodIsi(is, yol, govde, mesaj) {
      return api(is, '/api/admin/misafir/kod' + yol, govde)
        .then(function () {
          duzen = null;
          return yukle();
        })
        .then(function () {
          toast(mesaj, 'ok');
        })
        .catch(fail);
    }
    $('#misafir', m).addEventListener('submit', function (e) {
      e.preventDefault();
      var kod = e.target.kod.value.trim();
      if (duzen) kodIsi('PUT', '/' + duzen, { kod: kod }, 'Kod değişti.');
      else kodIsi('POST', '', { kod: kod }, 'Kod eklendi.');
    });
    yukle().catch(function (e) {
      var el = $('#misafir', m);
      if (el) el.innerHTML = '<p class="ad-bos">Misafirler yüklenemedi.</p>';
      fail(e);
    });
  }
  function misafirAdres() {
    return (S.site ? S.site.replace(/^https?:\/\//, '') : location.host) + '/misafir';
  }

  P.viewGuests = viewGuests;
})();
