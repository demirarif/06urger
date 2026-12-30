/* Panelde fotoğraf ve video: küçültme, yükleme, sıraya dizme, silme.
   @gerek panel/cekirdek panel/sor ortak/ortak */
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
    placeMedia = P.placeMedia;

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
          (s.hint ? '<p class="ad-soluk ad-kucuk">' + esc(s.hint) + '</p>' : '') +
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
          ' seç<span class="ad-surukle"> ya da buraya sürükle</span></span></label>' +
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

  function downscale(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return Promise.resolve(file);
    return new Promise(function (res) {
      var url = URL.createObjectURL(file),
        img = new Image();
      img.onload = function () {
        var long = Math.max(img.naturalWidth, img.naturalHeight);
        if (long <= 2400) {
          URL.revokeObjectURL(url);
          res(file);
          return;
        }
        var k = 2400 / long,
          c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(
          function (b) {
            if (!b) {
              res(file);
              return;
            }
            b.name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            res(b);
          },
          'image/jpeg',
          0.88
        );
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        res(file);
      };
      img.src = url;
    });
  }
  var KABUL = { photo: 'image/jpeg,image/png,image/webp', video: 'video/*' }; // image/* yazılırsa iPhone HEIC gönderir; böyle yazılınca JPEG'e kendisi çevirir
  var MIMES = {
    photo: ['image/jpeg', 'image/png', 'image/webp'],
    video: ['video/mp4', 'video/quicktime', 'video/webm']
  };
  function upload(placeId, s, file, onProgress) {
    var type = file.type;
    if (!type && /\.mov$/i.test(file.name || '')) type = 'video/quicktime';
    if (!type && /\.mp4$/i.test(file.name || '')) type = 'video/mp4';
    if (MIMES[s.kind].indexOf(type) < 0) {
      return Promise.reject(
        new Error(
          s.kind === 'video'
            ? 'Bu alan MP4, MOV ya da WebM video kabul eder.'
            : 'Bu alan JPEG, PNG ya da WebP fotoğraf kabul eder.'
        )
      );
    }
    if (file.size > 600 * 1024 * 1024) return Promise.reject(new Error('Dosya 600 MB sınırını aşıyor.'));
    var yer = '/api/admin/places/' + placeId + '/media/' + encodeURIComponent(s.key);
    return (s.kind === 'photo' ? downscale(file) : Promise.resolve(file)).then(function (body) {
      // Sunucu bir adres verirse dosya doğrudan depoya gider; vermezse sunucunun kendisine yüklenir
      return api('POST', yer + '/adres', { tur: body.type || type, boyut: body.size }).then(function (r) {
        return gonder(body, r);
      });
    });
    function gonder(body, r) {
      var ad = body.name || file.name || 'dosya',
        dis = r.yukle;
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.open('PUT', dis || yer);
        if (!dis) {
          x.withCredentials = true;
          x.setRequestHeader('X-Requested-With', '06urger');
          x.setRequestHeader('X-Filename', encodeURIComponent(ad));
        }
        x.setRequestHeader('Content-Type', body.type || type);
        x.upload.onprogress = function (e) {
          if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
        };
        x.onload = function () {
          var j = {};
          try {
            j = JSON.parse(x.responseText || '{}');
          } catch (e) {
            j = {};
          }
          if (x.status === 401 && !dis) {
            S.user = null;
            P.renderAuth('login');
            rej(new Error(j.error || 'Oturum kapandı.'));
          } else if (x.status >= 200 && x.status < 300) res(j);
          else rej(new Error((!dis && j.error) || 'Yükleme başarısız (' + x.status + ')'));
        };
        x.onerror = function () {
          rej(new Error('Bağlantı koptu. Dosya duruyor, yeniden dene.'));
        };
        x.send(body);
      }).then(function (j) {
        return dis ? api('POST', yer + '/tamam', { yol: r.yol, ad: ad }) : j;
      });
    }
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
          yazi: 'Mekanın sayfasından da kalkar.',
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
