/* Panelde fotoğraflar: yükleme, silme, sitede görünecekleri seçme, büyütme. Fotoğraf kartını (foto) Onay ekranı da kullanır.
   @gerek panel/cekirdek panel/sor ortak/ortak ortak/yukle ortak/buyut */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    $$ = P.$$,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    place = P.place,
    slotsOrdered = P.slotsOrdered,
    slot = P.slot,
    placeMedia = P.placeMedia,
    ik = Ortak.ik;
  var KAPAK = 'kapak'; // sitede tek fotoğraf gösterilen alan, sunucudaki eşi sunucu/degerlendirme.py

  /* fotoğraf sitede görünsün mü */
  function isaret(m, secili) {
    return (
      '<button type="button" class="ft-sec" data-sec="' +
      m.id +
      '" aria-pressed="' +
      secili +
      '" aria-label="Sitede göster" title="Sitede göster">' +
      ik('onay', 'k') +
      '</button>'
    );
  }
  /* seçilebilen fotoğraf: resme basınca büyür, köşesinde işareti durur. alt: resmin altındaki yazı */
  function foto(m, secili, alt) {
    return (
      '<li class="ft"><button type="button" class="ft-resim" data-buyut="' +
      m.id +
      '" aria-label="' +
      esc(m.slot_label) +
      ', büyüt"><img src="' +
      esc(m.kucuk) +
      '" alt="" loading="lazy"></button>' +
      isaret(m, secili) +
      '<div><span>' +
      esc(alt) +
      '</span><button type="button" class="ft-sil" data-fsil="' +
      m.id +
      '" aria-label="Fotoğrafı sil" title="Fotoğrafı sil">' +
      ik('sil', 'k') +
      '</button></div></li>'
    );
  }
  function sorSil() {
    return Sor({ baslik: 'Bu fotoğraf silinsin mi?', evet: 'Fotoğrafı sil', sil: true }).then(function (c) {
      return c === 'evet';
    });
  }

  /* bir alanın mekana yüklenmiş bütün fotoğrafları: ekibinkiler ve yayındaki misafirlerinkiler */
  function alandakiler(p, key) {
    return p.media.filter(function (m) {
      return m.slot === key;
    });
  }
  function alanKarti(p, s) {
    var l = alandakiler(p, s.key);
    return (
      '<div class="ad-media" data-slot="' +
      s.key +
      '"><div class="ad-mediahead"><h3>' +
      esc(s.label) +
      '</h3>' +
      (placeMedia(p, s.key).length
        ? '<span class="ad-badge ad-badge--ok">Tamam</span>'
        : s.required
          ? '<span class="ad-badge ad-badge--eksik">Eksik</span>'
          : '<span class="ad-badge">İsteğe bağlı</span>') +
      '</div>' +
      (l.length
        ? '<ul class="ft-dizi">' +
          l
            .map(function (m) {
              return foto(m, m.secili, m.ad);
            })
            .join('') +
          '</ul>'
        : '') +
      '<label class="ad-drop">' +
      ik('kamera', 'bb') +
      '<input type="file" hidden accept="' +
      Yukle.KABUL +
      '"><span>Fotoğraf seç</span></label><div class="ad-prog" hidden><i></i></div></div>'
    );
  }
  function mediaCards(p) {
    return slotsOrdered()
      .map(function (s) {
        return alanKarti(p, s);
      })
      .join('');
  }

  /* söz döner; yüklenen fotoğraf { media } içindedir */
  function upload(placeId, s, file, onProgress) {
    return Yukle({
      yer: '/api/admin/places/' + placeId + '/media/' + encodeURIComponent(s.key),
      dosya: file,
      ilerle: onProgress,
      kapandi: function () {
        S.user = null;
        P.renderAuth('login');
      }
    }).soz.then(function (r) {
      P.siteyiTazele();
      return r;
    });
  }
  /* kok: düzenleme ekranında alan kartlarının kutusu. Her işten sonra yalnızca o alanın kartı yeniden yazılır, ötekilerde süren yükleme görünür kalır */
  function bindMedia(kok, p) {
    function karti(key) {
      return $('[data-slot="' + key + '"]', kok);
    }
    function alani(e) {
      return e.target.closest('[data-slot]').getAttribute('data-slot');
    }
    function yenile(key) {
      return loadOverview().then(function () {
        p = place(p.id);
        if (p && kok.isConnected) karti(key).outerHTML = alanKarti(p, slot(key));
      });
    }
    function yukle(key, file) {
      if (!file) return;
      var bar = $('.ad-prog', karti(key)),
        fill = $('i', bar);
      bar.hidden = false;
      fill.style.width = '2%';
      upload(p.id, slot(key), file, function (f) {
        fill.style.width = Math.round(f * 100) + '%';
      })
        .then(function () {
          toast('Yüklendi: ' + slot(key).label, 'ok');
          return yenile(key);
        })
        .catch(function (e) {
          bar.hidden = true;
          fail(e);
        });
    }
    function sec(key, b) {
      var no = b.getAttribute('data-sec'),
        secili = b.getAttribute('aria-pressed') !== 'true';
      // yanıt beklenmez; kaydedilemezse yenile() eski haline döndürür
      if (secili && key === KAPAK)
        $$('[data-sec]', karti(key)).forEach(function (x) {
          x.setAttribute('aria-pressed', 'false');
        });
      b.setAttribute('aria-pressed', String(secili));
      b.disabled = true;
      api('PUT', '/api/admin/media/' + no, { secili: secili })
        .catch(fail)
        .then(function () {
          return yenile(key);
        })
        .then(function () {
          var yeni = $('[data-sec="' + no + '"]', kok);
          if (yeni) yeni.focus({ preventScroll: true });
        })
        .catch(fail);
    }
    function sil(key, no) {
      sorSil().then(function (evet) {
        if (!evet) return;
        api('DELETE', '/api/admin/media/' + no)
          .then(function () {
            return yenile(key);
          })
          .then(function () {
            toast('Fotoğraf silindi.', 'ok');
          })
          .catch(fail);
      });
    }
    kok.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-sec')) sec(alani(e), b);
      else if (b.hasAttribute('data-fsil')) sil(alani(e), b.getAttribute('data-fsil'));
      else if (b.hasAttribute('data-buyut')) buyut(alandakiler(p, alani(e)), b.getAttribute('data-buyut'));
    });
    kok.addEventListener('change', function (e) {
      yukle(alani(e), e.target.files[0]);
      e.target.value = '';
    });
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (ev) {
      kok.addEventListener(ev, function (e) {
        var z = e.target.closest('.ad-drop');
        if (!z) return;
        e.preventDefault();
        z.classList.toggle('is-over', ev === 'dragenter' || ev === 'dragover');
        if (ev === 'drop') yukle(alani(e), e.dataTransfer.files[0]);
      });
    });
  }

  /* büyük hali; başlığındaki işaret, altındaki ekranda o fotoğrafın işaretine basar */
  function buyut(l, no) {
    Buyut(
      l,
      l.findIndex(function (m) {
        return String(m.id) === no;
      }),
      function (m) {
        function alttaki() {
          return $('[data-sec="' + m.id + '"]', P.app);
        }
        var k = document.createElement('div');
        k.innerHTML = isaret(m, alttaki().getAttribute('aria-pressed') === 'true');
        k.firstChild.addEventListener('click', function () {
          alttaki().click();
          this.setAttribute('aria-pressed', alttaki().getAttribute('aria-pressed'));
        });
        return k.firstChild;
      }
    );
  }

  P.KAPAK = KAPAK;
  P.foto = foto;
  P.sorSil = sorSil;
  P.buyut = buyut;
  P.mediaCards = mediaCards;
  P.bindMedia = bindMedia;
  P.upload = upload;
})();
