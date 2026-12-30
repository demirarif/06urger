/* Panelde fotoğraf ve video: küçültme, yükleme, sıraya dizme, silme.
   @gerek panel/cekirdek panel/sor ortak/ortak ortak/yukle */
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
    KABUL = Yukle.KABUL;

  function mediaCards(p) {
    return slotsOrdered()
      .map(function (s) {
        var files = placeMedia(p, s.key);
        var ok = files.length > 0;
        return (
          '<div class="ad-media" data-slot="' +
          s.key +
          '"><div class="ad-mediahead"><h3>' +
          esc(s.label) +
          '</h3>' +
          (ok
            ? '<span class="ad-badge ad-badge--ok">Tamam</span>'
            : s.required
              ? '<span class="ad-badge ad-badge--eksik">Eksik</span>'
              : '<span class="ad-badge">İsteğe bağlı</span>') +
          '</div>' +
          '<label class="ad-drop" data-drop="' +
          s.key +
          '">' +
          Ortak.ik(s.kind === 'video' ? 'video' : 'kamera', 'bb') +
          '<input type="file" hidden accept="' +
          KABUL[s.kind] +
          '" data-up="' +
          s.key +
          '">' +
          '<span>' +
          (s.kind === 'video' ? 'Video' : 'Fotoğraf') +
          ' seç</span></label>' +
          '<div class="ad-prog" hidden><i></i></div>' +
          '<div class="ad-thumbs">' +
          files
            .map(function (m) {
              return (
                '<figure class="ad-thumb">' +
                (m.kind === 'video'
                  ? '<video src="' + esc(m.url) + '" preload="metadata" muted playsinline controls></video>'
                  : '<img src="' + esc(m.url) + '" alt="' + esc(s.label) + '" loading="lazy">') +
                '<button type="button" data-mdel="' +
                m.id +
                '" aria-label="Dosyayı sil" title="Dosyayı sil">' +
                Ortak.ik('sil') +
                '</button></figure>'
              );
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('');
  }

  /* söz döner; yüklenen dosya { media } içindedir */
  function upload(placeId, s, file, onProgress) {
    return Yukle({
      yer: '/api/admin/places/' + placeId + '/media/' + encodeURIComponent(s.key),
      tur: s.kind,
      dosya: file,
      api: api,
      enCok: 600,
      ilerle: onProgress,
      kapandi: function () {
        S.user = null;
        P.renderAuth('login');
      }
    }).soz;
  }
  function bindMedia(root, p) {
    function go(key, file, card) {
      if (!file) return;
      var bar = $('.ad-prog', card),
        fill = $('i', bar);
      bar.hidden = false;
      fill.style.width = '2%';
      upload(p.id, slot(key), file, function (f) {
        fill.style.width = Math.round(f * 100) + '%';
      })
        .then(function () {
          toast('Yüklendi: ' + slot(key).label, 'ok');
          return loadOverview();
        })
        .then(function () {
          var np = place(p.id);
          if (np && $('#media')) {
            $('#media').innerHTML = mediaCards(np);
            bindMedia(root, np);
          }
        })
        .catch(function (e) {
          bar.hidden = true;
          fail(e);
        });
    }
    $$('[data-up]', root).forEach(function (i) {
      i.addEventListener('change', function () {
        go(i.getAttribute('data-up'), i.files[0], i.closest('.ad-media'));
        i.value = '';
      });
    });
    $$('[data-drop]', root).forEach(function (z) {
      ['dragenter', 'dragover'].forEach(function (ev) {
        z.addEventListener(ev, function (e) {
          e.preventDefault();
          z.classList.add('is-over');
        });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        z.addEventListener(ev, function (e) {
          e.preventDefault();
          z.classList.remove('is-over');
        });
      });
      z.addEventListener('drop', function (e) {
        go(z.getAttribute('data-drop'), e.dataTransfer.files[0], z.closest('.ad-media'));
      });
    });
    $$('[data-mdel]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        Sor({
          baslik: 'Bu dosya silinsin mi?',
          evet: 'Dosyayı sil',
          sil: true
        }).then(function (c) {
          if (c === 'evet') sil(b.getAttribute('data-mdel'));
        });
      });
    });
    function sil(no) {
      api('DELETE', '/api/admin/media/' + no)
        .then(loadOverview)
        .then(function () {
          var np = place(p.id);
          if (np && $('#media')) {
            $('#media').innerHTML = mediaCards(np);
            bindMedia(root, np);
          }
          toast('Dosya silindi.', 'ok');
        })
        .catch(fail);
    }
  }

  P.mediaCards = mediaCards;
  P.bindMedia = bindMedia;
  P.KABUL = KABUL;
  P.upload = upload;
})();
