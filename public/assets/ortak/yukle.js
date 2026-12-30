/* Fotoğraf ve video yükleme. Panel ve misafir sayfası aynı yolu kullanır: önce sunucudan adres istenir; adres gelirse dosya doğrudan depoya gider, gelmezse sunucunun kendisine yüklenir.
   var is = Yukle({ yer, tur, dosya, api, enCok, ilerle, kapandi }); is.soz → { media }, is.dur() yarıda keser
   yer: '/api/…/places/<no>/media/<alan>' · tur: 'photo' ya da 'video' · api(yöntem, yol, gövde): sayfanın kendi istek işlevi · enCok: MB · ilerle(0 ile 1 arası) · kapandi(): oturum bitmiş
   @verir Yukle
   @gerek ortak/ortak */
(function () {
  'use strict';
  var KABUL = { photo: 'image/jpeg,image/png,image/webp', video: 'video/*' }; // image/* yazılırsa iPhone HEIC gönderir; böyle yazılınca JPEG'e kendisi çevirir
  var TURLER = {
    photo: ['image/jpeg', 'image/png', 'image/webp'],
    video: ['video/mp4', 'video/quicktime', 'video/webm']
  };
  // bazı telefonlar videonun türünü boş bırakır
  function turu(f) {
    if (f.type) return f.type;
    return /\.mov$/i.test(f.name || '') ? 'video/quicktime' : /\.mp4$/i.test(f.name || '') ? 'video/mp4' : '';
  }
  // büyük fotoğraf uzun kenarı 2400 olana kadar küçülür
  function kucult(file) {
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
            b.name = String(file.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg';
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

  function Yukle(o) {
    var f = o.dosya,
      type = turu(f),
      x = null,
      durdu = false;
    // dosyanın kendisi alınmıyor: yeniden denemek sonucu değiştirmez
    function alinmaz(m) {
      var e = new Error(m);
      e.alinmaz = true;
      return Promise.reject(e);
    }
    function kesildi() {
      var e = new Error('Yükleme durduruldu.');
      e.durdu = true;
      return e;
    }
    function basla() {
      if (TURLER[o.tur].indexOf(type) < 0)
        return alinmaz(
          o.tur === 'video'
            ? 'Bu alan MP4, MOV ya da WebM video kabul eder.'
            : 'Bu alan JPEG, PNG ya da WebP fotoğraf kabul eder.'
        );
      if (o.tur === 'video' && f.size > o.enCok * 1024 * 1024)
        return alinmaz('Dosya ' + o.enCok + ' MB sınırını aşıyor.');
      return (o.tur === 'photo' ? kucult(f) : Promise.resolve(f)).then(function (body) {
        if (durdu) throw kesildi();
        return o.api('POST', o.yer + '/adres', { tur: body.type || type, boyut: body.size }).then(function (r) {
          if (durdu) throw kesildi();
          return gonder(body, r);
        });
      });
    }
    function gonder(body, r) {
      var ad = body.name || f.name || 'dosya',
        dis = r.yukle;
      return new Promise(function (res, rej) {
        x = new XMLHttpRequest();
        x.open('PUT', dis || o.yer);
        if (!dis) {
          x.withCredentials = true;
          x.setRequestHeader('X-Requested-With', '06urger');
          x.setRequestHeader('X-Filename', encodeURIComponent(ad));
        }
        x.setRequestHeader('Content-Type', body.type || type);
        x.upload.onprogress = function (e) {
          if (e.lengthComputable && o.ilerle) o.ilerle(e.loaded / e.total);
        };
        x.onload = function () {
          var j = {};
          try {
            j = JSON.parse(x.responseText || '{}');
          } catch (e) {
            j = {};
          }
          if (x.status >= 200 && x.status < 300) return res(j);
          if (x.status === 401 && !dis && o.kapandi) o.kapandi();
          var e = new Error((!dis && j.error) || 'Yükleme başarısız (' + x.status + ')');
          if (!dis) e.kod = j.kod;
          rej(e);
        };
        x.onerror = function () {
          rej(new Error('Bağlantı koptu. Dosya duruyor, yeniden dene.'));
        };
        x.onabort = function () {
          rej(kesildi());
        };
        x.send(body);
      }).then(function (j) {
        x = null;
        return dis ? o.api('POST', o.yer + '/tamam', { yol: r.yol, ad: ad }) : j;
      });
    }
    return {
      soz: basla().catch(function (e) {
        if (e.kod === 'dosya') e.alinmaz = true; // sunucu da dosyanın kendisini almadı
        throw e;
      }),
      dur: function () {
        durdu = true;
        if (x) x.abort();
      }
    };
  }

  Yukle.KABUL = KABUL;
  window.Yukle = Yukle;
})();
