/* Fotoğraf yükleme. Panel ve misafir sayfası aynı yolu kullanır: fotoğraf burada isteğe sığacak boya iner, sunucu WebP'ye çevirip saklar (sunucu/resim.py).
   var is = Yukle({ yer, dosya, ilerle, kapandi }); is.soz → { media }, is.dur() yarıda keser
   yer: '/api/…/places/<no>/media/<alan>' · ilerle(0 ile 1 arası) · kapandi(): oturum bitmiş
   @verir Yukle */
(function () {
  'use strict';
  var TURLER = ['image/jpeg', 'image/png', 'image/webp'], // image/* yazılırsa iPhone HEIC gönderir; böyle yazılınca JPEG'e kendisi çevirir
    UZUN = 2400, // sitedeki büyük hali 2000: son küçültmeyi sunucu yapar
    EN_COK = 4 * 1024 * 1024, // sunucu/ayar.py, MAX_UPLOAD
    NITELIK = [0.92, 0.84, 0.72, 0.55]; // ilki yeter; çok ayrıntılı resim sığmazsa sıradaki

  function hata(yazi, ne) {
    var e = new Error(yazi);
    if (ne) e[ne] = true;
    return e;
  }
  /* Türü ve boyu uygun dosya olduğu gibi gider. Ötekini tarayıcı açar, küçültür, JPEG yapar; açamazsa dosya alınmaz */
  function hazirla(f) {
    return new Promise(function (tamam, olmadi) {
      var url = URL.createObjectURL(f),
        img = new Image(),
        uygun = TURLER.indexOf(f.type) >= 0 && f.size <= EN_COK;
      function bitti(b) {
        URL.revokeObjectURL(url);
        if (b) tamam(b);
        else olmadi(hata('Dosya açılamadı. Fotoğraf JPEG, PNG ya da WebP olmalı.', 'alinmaz'));
      }
      img.onerror = function () {
        bitti(uygun && f); // sunucu da bakar
      };
      img.onload = function () {
        var k = Math.min(1, UZUN / Math.max(img.naturalWidth, img.naturalHeight));
        if (uygun && k === 1) return bitti(f);
        var c = document.createElement('canvas'),
          x = c.getContext('2d');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        x.fillStyle = '#fff'; // saydam yerler JPEG'de siyah kalmasın
        x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, c.width, c.height);
        (function dene(i) {
          c.toBlob(
            function (b) {
              if (b && b.size > EN_COK && i + 1 < NITELIK.length) return dene(i + 1);
              c.width = c.height = 0; // iPhone tuvallere ayırdığı belleği kendisi hemen bırakmaz
              bitti(b && b.size <= EN_COK ? b : uygun && f);
            },
            'image/jpeg',
            NITELIK[i]
          );
        })(0);
      };
      img.src = url;
    });
  }

  function Yukle(o) {
    var x = null,
      durdu = false;
    function gonder(b) {
      return new Promise(function (tamam, olmadi) {
        if (durdu) return olmadi(hata('Yükleme durduruldu.', 'durdu'));
        x = new XMLHttpRequest();
        x.open('PUT', o.yer);
        x.setRequestHeader('X-Requested-With', '06urger');
        x.setRequestHeader('X-Filename', encodeURIComponent(o.dosya.name || 'foto'));
        x.setRequestHeader('Content-Type', b.type);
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
          if (x.status >= 200 && x.status < 300) return tamam(j);
          if (x.status === 401 && o.kapandi) o.kapandi();
          // kod dosya ise sunucu dosyanın kendisini almadı: yeniden denemek sonucu değiştirmez
          olmadi(hata(j.error || 'Yükleme başarısız (' + x.status + ')', j.kod === 'dosya' && 'alinmaz'));
        };
        x.onerror = function () {
          olmadi(hata('Bağlantı koptu. Fotoğraf duruyor, yeniden dene.'));
        };
        x.onabort = function () {
          olmadi(hata('Yükleme durduruldu.', 'durdu'));
        };
        x.send(b);
      });
    }
    return {
      soz: hazirla(o.dosya).then(gonder),
      dur: function () {
        durdu = true;
        if (x) x.abort();
      }
    };
  }

  Yukle.KABUL = TURLER.join();
  window.Yukle = Yukle;
})();
