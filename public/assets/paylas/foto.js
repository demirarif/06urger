/* Tasarım ekranının fotoğrafı: dosyayı açar, küçültür, saydam zemini tanır, çevirir; sahnede sürüklenmesini ve büyütülmesini yönetir. Fotoğraf tarayıcıda kalır, hiçbir yere gönderilmez.
   Foto.ac(dosya)          Promise → { resim, x, y, z, isik, karartma, cerceve, kes, ad }   x, y: fotoğrafın çerçevenin ortasına gelen yeri (0..1), z: büyütme (1..4)
                           kes: zemini saydam resmin dolu yeri [x, y, w, h]; o zaman çerçeve yoktur, burger zeminin üstünde durur
   Foto.indir(adres)       Promise → dosya (panele daha önce yüklenen fotoğraf)
   Foto.cevir(foto)        çeyrek tur, saat yönünde
   Foto.tut(tuval, ne)     tuvalde sürükleme, iki parmak, tekerlek, çift basma, oklar; dönen işlev hepsini bırakır
                           ne: { foto(), alan(), oynadi(), bas(x, y), dosya(dosya) }  alan ve bas tuval pikseliyle
   @verir Foto
   @gerek ortak/ortak paylas/tuval */
(function () {
  'use strict';
  var EN_COK = 2400, // uzun kenar; bundan büyüğü görselde fark etmez, telefonu yorar
    sinir = Ortak.sinir;

  /* zemini saydamsa dolu yeri, değilse null. Küçültülmüş kopyada bakılır */
  function dolu(cv) {
    var k = Math.min(1, 300 / Math.max(cv.width, cv.height)),
      w = Math.max(1, Math.round(cv.width * k)),
      h = Math.max(1, Math.round(cv.height * k)),
      c = Tuval.yeni(w, h),
      ct = c.getContext('2d', { willReadFrequently: true }),
      v,
      bos = 0,
      a = [w, h, 0, 0],
      x,
      y;
    ct.drawImage(cv, 0, 0, w, h);
    v = ct.getImageData(0, 0, w, h).data;
    for (y = 0; y < h; y++)
      for (x = 0; x < w; x++) {
        if (v[(y * w + x) * 4 + 3] < 24) bos++;
        else a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x + 1), Math.max(a[3], y + 1)];
      }
    if (bos < w * h * 0.06 || a[2] <= a[0]) return null;
    return [a[0] / k, a[1] / k, (a[2] - a[0]) / k, (a[3] - a[1]) / k];
  }
  function ac(dosya) {
    if (!dosya || !/^image\/(jpeg|png|webp)$/.test(dosya.type)) return Promise.reject(new Error('tür'));
    return createImageBitmap(dosya, { imageOrientation: 'from-image' }).then(function (b) {
      var k = Math.min(1, EN_COK / Math.max(b.width, b.height)),
        cv = Tuval.yeni(Math.round(b.width * k), Math.round(b.height * k)),
        ct = cv.getContext('2d');
      ct.imageSmoothingQuality = 'high';
      ct.drawImage(b, 0, 0, cv.width, cv.height);
      if (b.close) b.close();
      return {
        resim: cv,
        x: 0.5,
        y: 0.5,
        z: 1,
        isik: 0,
        karartma: 0,
        cerceve: 'tam',
        kes: dosya.type === 'image/jpeg' ? null : dolu(cv),
        ad: dosya.name || 'Fotoğraf'
      };
    });
  }
  function indir(adres) {
    return fetch(adres)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      })
      .then(function (b) {
        return new File([b], 'Mekanın fotoğrafı', { type: b.type });
      });
  }
  function cevir(f) {
    var a = f.resim,
      cv = Tuval.yeni(a.height, a.width),
      ct = cv.getContext('2d'),
      x = f.x;
    ct.translate(cv.width, 0);
    ct.rotate(Math.PI / 2);
    ct.drawImage(a, 0, 0);
    f.resim = cv;
    if (f.kes) f.kes = [a.height - f.kes[1] - f.kes[3], f.kes[0], f.kes[3], f.kes[2]];
    else {
      f.x = 1 - f.y;
      f.y = x;
    }
  }

  function tut(tuval, ne) {
    var parmak = {},
      ara = 0,
      yol = 0,
      ilk = null,
      sonBas = 0;
    function yer(e) {
      var r = tuval.getBoundingClientRect(),
        k = tuval.width / r.width;
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    }
    function icinde(a, p) {
      return a && p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h;
    }
    /* çerçeve hep dolu kalsın diye yer sınırlanır */
    function oyna(dx, dy, carp) {
      var f = ne.foto(),
        a = ne.alan(),
        r,
        px,
        py;
      if (!f || !a) return;
      if (carp) f.z = sinir(f.z * carp, 1, 4);
      if (f.kes) {
        f.x = sinir(f.x - dx / a.w, -0.2, 1.2);
        f.y = sinir(f.y - dy / a.h, -0.2, 1.2);
      } else {
        r = Tuval.fotoYeri(f, a.w, a.h);
        px = a.w / 2 / r.w;
        py = a.h / 2 / r.h;
        f.x = sinir(sinir(f.x, px, 1 - px) - dx / r.w, px, 1 - px);
        f.y = sinir(sinir(f.y, py, 1 - py) - dy / r.h, py, 1 - py);
      }
      ne.oynadi();
    }
    function sifirla() {
      var f = ne.foto();
      if (!f) return;
      f.x = f.y = 0.5;
      f.z = 1;
      ne.oynadi();
    }
    function basla(e) {
      var p = yer(e);
      if (e.button) return;
      yol = 0;
      ilk = p;
      if (!ne.foto() || !icinde(ne.alan(), p)) return;
      parmak[e.pointerId] = p;
      ara = 0;
      tuval.setPointerCapture(e.pointerId);
      tuval.classList.add('ts-tutuyor');
    }
    function yuru(e) {
      var eski = parmak[e.pointerId],
        p,
        l,
        a;
      if (!eski) return;
      p = yer(e);
      parmak[e.pointerId] = p;
      l = Object.keys(parmak).map(function (k) {
        return parmak[k];
      });
      yol += Math.abs(p.x - eski.x) + Math.abs(p.y - eski.y);
      if (l.length > 1) {
        a = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y);
        oyna((p.x - eski.x) / 2, (p.y - eski.y) / 2, ara ? a / ara : 1);
        ara = a;
      } else oyna(p.x - eski.x, p.y - eski.y);
    }
    function birak(e) {
      var tuttu = parmak[e.pointerId];
      delete parmak[e.pointerId];
      ara = 0;
      if (!Object.keys(parmak).length) tuval.classList.remove('ts-tutuyor');
      if (e.type !== 'pointerup' || !ilk || yol > 14) return;
      if (tuttu && Date.now() - sonBas < 320) {
        sonBas = 0;
        sifirla();
        return;
      }
      sonBas = Date.now();
      ne.bas(ilk.x, ilk.y);
    }
    function teker(e) {
      if (!ne.foto() || !icinde(ne.alan(), yer(e))) return;
      e.preventDefault();
      oyna(0, 0, Math.exp(-e.deltaY * 0.0014));
    }
    function tus(e) {
      var k = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!ne.foto()) return;
      if (k) oyna(k[0], k[1]);
      else if (e.key === '+' || e.key === '-') oyna(0, 0, e.key === '+' ? 1.08 : 1 / 1.08);
      else return;
      e.preventDefault();
    }
    function dosyali(e) {
      return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
    }
    // dosya sayfanın neresine bırakılırsa bırakılsın alınır; tarayıcı onu açıp panelden çıkmaz
    function ustunde(e) {
      if (!dosyali(e)) return;
      e.preventDefault();
      tuval.parentNode.classList.toggle('ts-birak', e.type === 'dragover');
    }
    function dustu(e) {
      if (!dosyali(e)) return;
      e.preventDefault();
      tuval.parentNode.classList.remove('ts-birak');
      if (e.dataTransfer.files[0]) ne.dosya(e.dataTransfer.files[0]);
    }
    function yapistir(e) {
      var f = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0];
      if (!f) return;
      e.preventDefault();
      ne.dosya(f);
    }
    var olay = [
      [tuval, 'pointerdown', basla],
      [tuval, 'pointermove', yuru],
      [tuval, 'pointerup', birak],
      [tuval, 'pointercancel', birak],
      [tuval, 'wheel', teker, { passive: false }],
      [tuval, 'keydown', tus],
      [document, 'dragover', ustunde],
      [document, 'dragleave', ustunde],
      [document, 'drop', dustu],
      [document, 'paste', yapistir]
    ];
    olay.forEach(function (o) {
      o[0].addEventListener(o[1], o[2], o[3]);
    });
    return function () {
      olay.forEach(function (o) {
        o[0].removeEventListener(o[1], o[2], o[3]);
      });
    };
  }

  window.Foto = { ac: ac, indir: indir, cevir: cevir, tut: tut };
})();
