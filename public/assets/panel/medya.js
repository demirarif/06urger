/* Panelde fotoğraflar: yükleme, silme, sitede görünecekleri seçme, büyütme. Fotoğraf kartını (foto) Onay ekranı da kullanır.
   Yüklenen fotoğraf sunucuya hemen gider ama sitede görünmez: işareti mekanın taslağında durur (panel/taslak.js), Kaydet'e basılınca geçer.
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

  /* ---- taslaktaki fotoğraflar; d: panel/taslak.js, makeDraft ----
     mekana yüklenmiş bütün fotoğraflar: ekibinkiler ve yayındaki misafirlerinkiler. Bu taslakta yüklenen, listeye daha gelmemiş olabilir */
  function fotolar(d) {
    var p = place(d.id),
      l = p ? p.media : [];
    return d.yeni
      .filter(function (y) {
        return !l.some(function (m) {
          return m.id === y.id;
        });
      })
      .concat(l);
  }
  function alandakiler(d, key) {
    return fotolar(d).filter(function (m) {
      return m.slot === key;
    });
  }
  function secili(d, m) {
    return m.id in d.medya ? d.medya[m.id] : m.secili;
  }
  /* taslak kaydedilince alanda görünecekler */
  function gorunecek(d, key) {
    return alandakiler(d, key).filter(function (m) {
      return secili(d, m);
    });
  }
  /* taslak kaydedilince fotoğrafsız kalacak zorunlu alanlar */
  function eksikler(d) {
    return S.ov.slots
      .filter(function (s) {
        return s.required && !gorunecek(d, s.key).length;
      })
      .map(function (s) {
        return s.key;
      });
  }
  function isaretle(d, m, evet) {
    if (evet && m.slot === KAPAK)
      alandakiler(d, KAPAK).forEach(function (x) {
        d.medya[x.id] = false;
      });
    d.medya[m.id] = evet;
  }
  /* kaydedilmiş halinden farklı işaretler, yoksa null */
  function medyaFarki(d) {
    var f = {};
    fotolar(d).forEach(function (m) {
      if (secili(d, m) !== m.secili) f[m.id] = !m.secili;
    });
    return Object.keys(f).length ? f : null;
  }
  /* silinen fotoğraf taslaktan çıkar; seçili kapaksa öteki kapaklar kaydedilmiş haline döner */
  function taslaktanCik(d, m) {
    if (m.slot === KAPAK && secili(d, m))
      alandakiler(d, KAPAK).forEach(function (x) {
        delete d.medya[x.id];
      });
    delete d.medya[m.id];
    d.yeni = d.yeni.filter(function (y) {
      return y.id !== m.id;
    });
  }
  /* süren yüklemeler bitince söz döner: hepsi yüklendiyse evet */
  function yuklemeler(d) {
    if (!d.suren.length) return Promise.resolve(true);
    return Promise.all(d.suren).then(function (l) {
      return l.every(Boolean) && yuklemeler(d);
    });
  }
  /* yükler ve taslakta işaretler. Söz: yüklenen fotoğraf; bu arada taslaktan vazgeçildiyse null, fotoğraf da silinir */
  var ekran = null; // açık düzenleme ekranındaki kartları yenileyen işlev, bindMedia koyar
  function taslagaYukle(d, key, file, ilerle) {
    function cik() {
      d.suren.splice(d.suren.indexOf(bekleyen), 1);
    }
    var is = upload(d.id, slot(key), file, ilerle).then(
        function (r) {
          cik();
          if (S.draft !== d) {
            api('DELETE', '/api/admin/media/' + r.media.id).catch(function () {});
            return null;
          }
          var m = Object.assign({ secili: false, ad: P.adim() }, r.media);
          d.yeni.unshift(m);
          isaretle(d, m, true);
          if (ekran) ekran(d, key);
          P.taslakHali();
          return m;
        },
        function (h) {
          cik();
          if (S.draft === d) P.taslakHali();
          throw h;
        }
      ),
      bekleyen = is.then(Boolean, function () {
        return false;
      });
    d.suren.push(bekleyen);
    P.taslakHali();
    return is;
  }

  function alanKarti(d, s) {
    var l = alandakiler(d, s.key);
    return (
      '<div class="ad-media" data-slot="' +
      s.key +
      '"><div class="ad-mediahead"><h3>' +
      esc(s.label) +
      '</h3>' +
      (gorunecek(d, s.key).length
        ? '<span class="ad-badge ad-badge--ok">Tamam</span>'
        : s.required
          ? '<span class="ad-badge ad-badge--eksik">Eksik</span>'
          : '<span class="ad-badge">İsteğe bağlı</span>') +
      '</div>' +
      (l.length
        ? '<ul class="ft-dizi">' +
          l
            .map(function (m) {
              return foto(m, secili(d, m), m.ad);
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
  function mediaCards(d) {
    return slotsOrdered()
      .map(function (s) {
        return alanKarti(d, s);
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
    }).soz;
  }
  /* kok: düzenleme ekranında alan kartlarının kutusu */
  function bindMedia(kok, d) {
    function karti(key) {
      return $('[data-slot="' + key + '"]', kok);
    }
    function alani(e) {
      return e.target.closest('[data-slot]').getAttribute('data-slot');
    }
    /* yalnızca o alanın kartı yeniden yazılır; süren yüklemenin çubuğu ve duran fotoğraflar yeni karta taşınır (yeniden inen resim bir an boş görünür) */
    function yenile(key) {
      if (!kok.isConnected) return;
      var eski = karti(key),
        yeni = document.createElement('div');
      yeni.innerHTML = alanKarti(d, slot(key));
      yeni = yeni.firstChild;
      $('.ad-prog', yeni).replaceWith($('.ad-prog', eski));
      $$('[data-sec]', yeni).forEach(function (b) {
        var ayni = $('[data-sec="' + b.getAttribute('data-sec') + '"]', eski);
        if (!ayni) return;
        ayni.setAttribute('aria-pressed', b.getAttribute('aria-pressed'));
        b.closest('.ft').replaceWith(ayni.closest('.ft'));
      });
      eski.replaceWith(yeni);
    }
    function bul(key, no) {
      return alandakiler(d, key).filter(function (m) {
        return String(m.id) === no;
      })[0];
    }
    ekran = function (t, key) {
      if (t === d) yenile(key);
    };
    function yukle(key, file) {
      if (!file) return;
      var bar = $('.ad-prog', karti(key)),
        fill = $('i', bar);
      bar.hidden = false;
      fill.style.width = '2%';
      taslagaYukle(d, key, file, function (f) {
        bar.hidden = false;
        fill.style.width = Math.round(f * 100) + '%';
      })
        .then(function (m) {
          bar.hidden = true;
          if (m) toast('Yüklendi: ' + slot(key).label, 'ok');
        })
        .catch(function (e) {
          bar.hidden = true;
          fail(e);
        });
    }
    function sec(key, no) {
      var m = bul(key, no);
      isaretle(d, m, !secili(d, m));
      yenile(key);
      P.taslakHali();
      $('[data-sec="' + no + '"]', kok).focus({ preventScroll: true });
    }
    function sil(key, no) {
      var m = bul(key, no);
      sorSil().then(function (evet) {
        if (!evet) return;
        api('DELETE', '/api/admin/media/' + no)
          .then(loadOverview)
          .then(function () {
            taslaktanCik(d, m);
            yenile(key);
            if (S.draft === d) P.taslakHali();
            toast('Fotoğraf silindi.', 'ok');
          })
          .catch(fail);
      });
    }
    kok.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-sec')) sec(alani(e), b.getAttribute('data-sec'));
      else if (b.hasAttribute('data-fsil')) sil(alani(e), b.getAttribute('data-fsil'));
      else if (b.hasAttribute('data-buyut')) buyut(alandakiler(d, alani(e)), b.getAttribute('data-buyut'));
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
  P.fotolar = fotolar;
  P.gorunecek = gorunecek;
  P.eksikler = eksikler;
  P.medyaFarki = medyaFarki;
  P.yuklemeler = yuklemeler;
  P.taslagaYukle = taslagaYukle;
  P.mediaCards = mediaCards;
  P.bindMedia = bindMedia;
  P.upload = upload;
})();
