/* Panel, Misafirler ekranı (yalnızca sahip görür): kodlar, notlar, ortalamaya katma.
   @gerek panel/cekirdek panel/kabuk panel/sor ortak/ortak ortak/yuzluk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    fmtDate = P.fmtDate,
    $ = P.$,
    $$ = P.$$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    copyText = P.copyText,
    main = P.main,
    head = P.head;

  function viewGuests() {
    var m = main(
      head('Misafirler', 'Misafirlerin adını yalnızca sen görürsün. Ekipte de sitede de görünmez.') +
        '<div id="misafir"><p class="ad-bos">Yükleniyor…</p></div>'
    );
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
        (k ? ' required' : '') +
        '>' +
        '<small>' +
        (k ? 'Kaydedince eski kod çalışmaz, verilen notlar durur.' : 'Boş bırakırsan rastgele bir kod üretilir.') +
        '</small></label><div class="ad-kodis">' +
        '<button type="submit" class="dugme k">' +
        (k ? 'Kaydet' : 'Ekle') +
        '</button>' +
        (k ? '<button type="button" class="dugme ikincil k" data-yenile="' + k.id + '">Rastgele üret</button>' : '') +
        '<button type="button" class="dugme ikincil k" data-vazgec>Vazgeç</button>' +
        (k
          ? '<button type="button" class="dugme tehlike k" data-kodsil="' +
            k.id +
            '"' +
            (k.puan_sayisi ? ' disabled' : '') +
            '>Kodu sil</button>'
          : '') +
        '</div>' +
        (k && k.puan_sayisi ? '<small>Bu kodla not verildi, silinemez. Kapatabilirsin.</small>' : '') +
        '</form></li>'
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
      var acik = $$('details[open]', el).map(function (x) {
        return x.getAttribute('data-id');
      });
      el.innerHTML =
        '<section class="ad-card"><div class="ad-cardhead"><h2>Kodlar</h2><button type="button" class="dugme ikincil k" data-ekle>Kod ekle</button></div><p class="ad-kodnot">Misafir <b>' +
        esc(misafirAdres()) +
        '</b> adresinde kodu ve adını yazıp girer.</p><ul class="ad-kodlar">' +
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
              (k.puan_sayisi ? ' · ' + k.puan_sayisi + ' not' : '') +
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
        '</ul></section>' +
        '<section class="ad-card"><h2>Misafir notları</h2><p class="ad-kodnot">Bir not, sen katana kadar ortalamaya girmez. Misafir notunu değiştirirse yeniden katman gerekir.</p>' +
        ((D.puanlar || []).length
          ? '<ul class="ad-mnotlar">' +
            D.puanlar
              .map(function (x) {
                return (
                  '<li><div class="ad-mnotust"><div class="ad-rowmain"><a class="ad-rowname" href="#/mekan/' +
                  x.place_id +
                  '">' +
                  esc(x.mekan) +
                  '</a><span><b>' +
                  esc(x.ad) +
                  '</b> · ' +
                  fmtDate(x.tarih) +
                  '</span>' +
                  (x.burger ? '<span class="ad-soluk">' + esc(x.burger) + '</span>' : '') +
                  '</div><span class="ad-total">' +
                  fmt(x.puan) +
                  '</span></div>' +
                  (x.yorum ? '<p class="ad-myorum">' + esc(x.yorum) + '</p>' : '') +
                  '<details class="ad-mdetay" data-id="' +
                  x.id +
                  '"' +
                  (acik.indexOf(String(x.id)) >= 0 ? ' open' : '') +
                  '><summary>Notları gör</summary><dl>' +
                  S.ov.tadim
                    .map(function (c) {
                      var n = (x.notlar || {})[c.key];
                      return (
                        '<div><dt>' +
                        esc(c.label) +
                        '</dt><dd>' +
                        (n == null ? 'boş' : Yuzluk.goster(n)) +
                        '</dd></div>'
                      );
                    })
                    .join('') +
                  '</dl></details>' +
                  '<div class="ad-mis"><label class="ad-switch"><input type="checkbox" data-kat="' +
                  x.id +
                  '"' +
                  (x.dahil ? ' checked' : '') +
                  '><i></i><span>Ortalamaya kat</span></label><button type="button" class="dugme tehlike k" data-msil="' +
                  x.id +
                  '">Sil</button></div></li>'
                );
              })
              .join('') +
            '</ul>'
          : '<p class="ad-bos">Henüz misafir notu yok. Kodu paylaşınca burada görünür.</p>') +
        '</section>';
    }
    function yenile(mesaj) {
      return loadOverview()
        .then(yukle)
        .then(function () {
          toast(mesaj, 'ok');
        });
    }
    function puan(id) {
      return D.puanlar.filter(function (x) {
        return String(x.id) === String(id);
      })[0];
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
          yazi: 'Bu kodla girenler bir daha giremez. Geri alınamaz.',
          evet: 'Kodu sil',
          sil: true
        }).then(function (c) {
          if (c === 'evet') kodIsi('DELETE', '/' + b.getAttribute('data-kodsil'), {}, 'Kod silindi.');
        });
        return;
      }
      if (b.hasAttribute('data-msil')) {
        var x = puan(b.getAttribute('data-msil'));
        if (!x) return;
        Sor({
          baslik: x.ad + ' adlı misafirin notu silinsin mi?',
          yazi: x.mekan + ', ' + fmt(x.puan) + ' puan. Geri alınamaz.',
          evet: 'Notu sil',
          sil: true
        }).then(function (c) {
          if (c !== 'evet') return;
          api('DELETE', '/api/admin/puan/' + x.id)
            .then(function () {
              return yenile('Not silindi.');
            })
            .catch(fail);
        });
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
    $('#misafir', m).addEventListener('change', function (e) {
      var i = e.target,
        id = i.getAttribute('data-kat');
      if (id == null) return;
      var kat = i.checked;
      api('PUT', '/api/admin/puan/' + id, { dahil: kat })
        .then(function (r) {
          var ai = kat && r.place && r.place.kaynak !== 'tadim';
          return yenile(
            kat
              ? 'Ortalamaya katıldı.' + (ai ? ' Bu mekanda listede şimdilik AI puanı geçerli.' : '')
              : 'Ortalamadan çıkarıldı.'
          );
        })
        .catch(function (er) {
          i.checked = !kat;
          fail(er);
        });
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
