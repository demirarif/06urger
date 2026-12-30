/* Panel, Onay ekranı: misafirlerin gönderdiği değerlendirmeler. İki hesap da görür, birinin onayı yeter; misafirin adını sunucu yalnızca sahibe gönderir.
   #/onay liste (Bekleyen, Yayında) · #/onay/<no> tek değerlendirme: dosyaları, notları, yazıları; onaylama, yayından kaldırma, silme
   @gerek panel/cekirdek panel/puan panel/kabuk panel/sor ortak/ortak ortak/yuzluk */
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
    place = P.place,
    main = P.main,
    head = P.head,
    ik = Ortak.ik;
  var YAZI = ['burger', 'yorum', 'artilar', 'eksiler'];
  var hal = 'bekleyen'; // listede açık olan bölüm

  function al() {
    return api('GET', '/api/admin/puan').then(function (r) {
      return r.puanlar;
    });
  }
  function bos(t) {
    return '<p class="ad-bos">' + t + '</p>';
  }
  /* listede ve panoda bir değerlendirme; n: dosya sayısı, bilinmiyorsa yazılmaz */
  function satir(p, x, n) {
    return (
      '<li><a class="on" href="#/onay/' +
      x.id +
      '">' +
      P.plaka(p) +
      '<span class="on-ad"><b>' +
      esc(p.name) +
      '</b><small>' +
      esc(x.ad) +
      ' · ' +
      fmtDate(x.tarih) +
      '</small></span>' +
      (n == null ? '' : '<span class="on-say" title="' + n + ' dosya">' + ik('foto', 'k') + n + '</span>') +
      '<span class="ad-total">' +
      fmt(x.puan) +
      '</span>' +
      ik('ileri') +
      '</a></li>'
    );
  }

  /* ---------- liste ---------- */
  function liste() {
    var m = main(head('Onay') + '<div id="onay">' + bos('Yükleniyor…') + '</div>'),
      kutu = $('#onay', m),
      l = [];
    function ciz() {
      var b = l.filter(function (x) {
          return !x.dahil;
        }),
        y = l.filter(function (x) {
          return x.dahil;
        }),
        bu = hal === 'bekleyen' ? b : y;
      function sekme(k, ad, n) {
        return (
          '<button type="button" data-hal="' +
          k +
          '" aria-pressed="' +
          (hal === k) +
          '">' +
          ad +
          (n ? ' ' + n : '') +
          '</button>'
        );
      }
      kutu.innerHTML =
        '<div class="ad-tools"><div class="secim" role="group" aria-label="Değerlendirmenin hali">' +
        sekme('bekleyen', 'Bekleyen', b.length) +
        sekme('yayinda', 'Yayında', y.length) +
        '</div></div>' +
        (bu.length
          ? '<ul class="ad-list ad-card">' +
            bu
              .map(function (x) {
                return satir(place(x.place_id) || { name: x.mekan }, x, x.media.length);
              })
              .join('') +
            '</ul>'
          : bos(hal === 'bekleyen' ? 'Onay bekleyen değerlendirme yok.' : 'Yayında misafir değerlendirmesi yok.'));
    }
    kutu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hal]');
      if (!b) return;
      hal = b.getAttribute('data-hal');
      ciz();
      $('[data-hal="' + hal + '"]', kutu).focus();
    });
    al()
      .then(function (r) {
        l = r;
        if (kutu.isConnected) ciz();
      })
      .catch(function (e) {
        if (kutu.isConnected) kutu.innerHTML = bos('Değerlendirmeler yüklenemedi.');
        fail(e);
      });
  }

  /* ---------- tek değerlendirme ---------- */
  function tek(no) {
    var m = main(bos('Yükleniyor…')),
      ilk = m.firstChild;
    al()
      .then(function (l) {
        if (!ilk.isConnected) return; // bu arada başka ekrana geçildi
        var x = bul(l, no);
        if (x) ciz(x);
        else yok();
      })
      .catch(function (e) {
        if (ilk.isConnected) ilk.textContent = 'Değerlendirme yüklenemedi.';
        fail(e);
      });
  }
  function bul(l, no) {
    return l.filter(function (x) {
      return String(x.id) === String(no);
    })[0];
  }
  function yok() {
    document.body.classList.remove('ad-kayit'); // iş çubuğu yok, alt çubuk yerinde dursun
    main(head('Değerlendirme bulunamadı') + bos('<a class="ad-link" href="#/onay">Listeye dön</a>'));
  }
  function resim(x, f, i) {
    return (
      '<li><button type="button" class="on-resim" data-buyut="' +
      i +
      '" aria-label="' +
      esc(f.slot_label) +
      ', büyüt">' +
      (f.kind === 'video'
        ? '<video src="' +
          esc(f.url) +
          '#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video><i>' +
          ik('video') +
          '</i>'
        : '<img src="' + esc(f.url) + '" alt="" loading="lazy">') +
      '</button><div><span>' +
      esc(f.slot_label) +
      '</span><button type="button" class="on-sil" data-dsil="' +
      f.id +
      '" aria-label="Dosyayı sil" title="Dosyayı sil">' +
      ik('sil', 'k') +
      '</button></div></li>'
    );
  }
  function dosyalar(x) {
    var ek = S.ov.slots.filter(function (s) {
      return (
        s.required &&
        !x.media.some(function (f) {
          return f.slot === s.key;
        })
      );
    });
    return (
      '<h2>Fotoğraf ve video</h2>' +
      (ek.length
        ? '<div class="ad-chips">' +
          ek
            .map(function (s) {
              return '<span class="ad-chip ad-chip--eksik">' + esc(s.label) + ' yok</span>';
            })
            .join('') +
          '</div>'
        : '') +
      (x.media.length
        ? '<ul class="on-galeri">' +
          x.media
            .map(function (f, i) {
              return resim(x, f, i);
            })
            .join('') +
          '</ul>'
        : '')
    );
  }
  /* mekan listede şimdi nerede, bu değerlendirmeyle nerede olur */
  function sonuc(p, x) {
    function satiri(ad, t) {
      return '<div><dt>' + ad + '</dt><dd>' + t + '</dd></div>';
    }
    return (
      '<dl class="on-sonuc">' +
      satiri(x.dahil ? 'Listede' : 'Şimdi', P.puanSatiri(p)) +
      (x.dahil
        ? ''
        : satiri(
            'Onaylanınca',
            (p.status === 'yayinda' ? P.rankFor(p.id, x.sonuc) + '. sıra, ' : '') + 'bizim puanımız ' + fmt(x.sonuc)
          )) +
      '</dl>'
    );
  }
  function ciz(x, d) {
    var p = place(x.place_id) || { id: x.place_id, name: x.mekan };
    d = d || {};
    YAZI.forEach(function (k) {
      if (d[k] == null) d[k] = x[k];
    });
    function alan(k, ad, satir) {
      return (
        '<label class="ad-field"><span>' +
        ad +
        '</span>' +
        (satir
          ? '<textarea data-y="' +
            k +
            '" rows="' +
            satir +
            '" maxlength="' +
            (k === 'yorum' ? 3000 : 1500) +
            '">' +
            esc(d[k]) +
            '</textarea>'
          : '<input data-y="' + k + '" maxlength="60" value="' + esc(d[k]) + '">') +
        '</label>'
      );
    }
    var m = main(
      '<div class="on-tek"><header class="ed-bas"><a class="dugme ikincil ikon ed-geri" href="#/onay" aria-label="Listeye dön" title="Listeye dön">' +
        ik('geri') +
        '</a>' +
        P.plaka(p) +
        '<div class="ed-ad"><h1>' +
        esc(p.name) +
        '</h1><p>' +
        esc(x.ad) +
        ' · ' +
        fmtDate(x.tarih) +
        '</p></div><span class="ad-hal' +
        (x.dahil ? ' is-yayin">Yayında' : '">Onay bekliyor') +
        '</span></header><section class="ad-card" id="on-dosya">' +
        dosyalar(x) +
        '</section><section class="ad-card"><h2>Puan</h2><div class="on-puan"><dl class="on-not">' +
        S.ov.tadim
          .map(function (c) {
            return (
              '<div><dt>' +
              esc(c.label) +
              '</dt><dd>' +
              (x.notlar[c.key] == null ? 'boş' : Yuzluk.goster(x.notlar[c.key])) +
              '</dd></div>'
            );
          })
          .join('') +
        '</dl><div class="ad-totalbox"><div><small>Misafirin puanı</small><span class="ad-totalnum">' +
        fmt(x.puan) +
        '</span><span class="ad-totalmax">/ 100</span></div>' +
        sonuc(p, x) +
        '</div></div></section><section class="ad-card"><h2>Değerlendirme</h2>' +
        alan('burger', 'Yediği hamburger') +
        alan('yorum', 'Yorum', 5) +
        '<div class="ad-grid">' +
        alan('artilar', 'Artılar', 3) +
        alan('eksiler', 'Eksiler', 3) +
        '</div></section><div class="ad-savebar cam on-is">' +
        (x.dahil
          ? (x.onaylayan ? '<span class="on-kim">' + esc(x.onaylayan) + ' onayladı</span>' : '') +
            '<button type="button" class="dugme ikincil" data-is="geri">Yayından kaldır</button><button type="button" class="dugme" data-is="kaydet" hidden>Kaydet</button>'
          : '<button type="button" class="dugme tehlike" data-is="sil">Sil</button><button type="button" class="dugme" data-is="kaydet">Onayla ve yayınla</button>') +
        '</div>' +
        (x.dahil
          ? '<p class="ed-sil"><button type="button" class="dugme yazi" data-is="sil">Değerlendirmeyi sil</button></p>'
          : '') +
        '</div>'
    ).firstChild;
    var kaydetDug = $('[data-is="kaydet"]', m);
    function kirli() {
      S.dirty = YAZI.some(function (k) {
        return d[k].trim() !== x[k];
      });
      if (x.dahil) kaydetDug.hidden = !S.dirty;
    }
    kirli();
    $$('[data-y]', m).forEach(function (i) {
      i.addEventListener('input', function () {
        d[i.getAttribute('data-y')] = i.value;
        kirli();
      });
    });
    // yalnızca elle bakılan ekranın sürümü onaylanır: arada değiştiyse yeni hali gelir, burada düzeltilen yazılar kalır
    function yenile() {
      return al().then(function (l) {
        var y = bul(l, x.id);
        if (!y) return yok();
        var e = {};
        YAZI.forEach(function (k) {
          if (y[k] === x[k]) e[k] = d[k];
        });
        ciz(y, e);
      });
    }
    function bitti(yazi, tur) {
      S.dirty = false;
      return loadOverview().then(function () {
        toast(yazi, tur || 'ok');
        location.hash = '#/onay';
      });
    }
    var suruyor = false;
    function yolla(dug, yazi, istek) {
      if (suruyor) return;
      suruyor = true;
      var birak = Ortak.mesgul(dug, yazi);
      istek().catch(function (e) {
        suruyor = false;
        birak();
        fail(e);
        if (e.kod === 'degisti') yenile().catch(fail);
      });
    }
    function kaydet() {
      yolla(kaydetDug, x.dahil ? 'Kaydediliyor' : 'Yayınlanıyor', function () {
        var g = { dahil: true, surum: x.surum };
        YAZI.forEach(function (k) {
          g[k] = d[k].trim();
        });
        return api('PUT', '/api/admin/puan/' + x.id, g).then(function (r) {
          return bitti(
            x.dahil
              ? 'Kaydedildi.'
              : r.place.status === 'yayinda'
                ? 'Yayında. Liste güncellendi.'
                : 'Onaylandı. Mekan taslakta duruyor.'
          );
        });
      });
    }
    function geri(dug) {
      yolla(dug, 'Kaldırılıyor', function () {
        return api('PUT', '/api/admin/puan/' + x.id, { dahil: false }).then(function () {
          hal = 'bekleyen';
          return bitti('Yayından kalktı, yeniden onay bekliyor.');
        });
      });
    }
    function sil(dug) {
      Sor({
        baslik: (x.ad === 'Misafir' ? 'Misafirin' : x.ad + ' adlı misafirin') + ' değerlendirmesi silinsin mi?',
        yazi:
          x.mekan +
          ', ' +
          fmt(x.puan) +
          ' puan' +
          (x.media.length ? ', ' + x.media.length + ' dosya' : '') +
          '. Geri alınamaz.',
        evet: 'Değerlendirmeyi sil',
        sil: true
      }).then(function (c) {
        if (c !== 'evet') return;
        yolla(dug, 'Siliniyor', function () {
          return api('DELETE', '/api/admin/puan/' + x.id, {}).then(function () {
            return bitti('Değerlendirme silindi.');
          });
        });
      });
    }
    function dosyaSil(id) {
      Sor({ baslik: 'Bu dosya silinsin mi?', evet: 'Dosyayı sil', sil: true }).then(function (c) {
        if (c !== 'evet') return;
        api('DELETE', '/api/admin/media/' + id)
          .then(loadOverview)
          .then(yenile)
          .then(function () {
            toast('Dosya silindi.', 'ok');
          })
          .catch(fail);
      });
    }
    m.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-buyut')) buyut(x.media, Number(b.getAttribute('data-buyut')));
      else if (b.hasAttribute('data-dsil')) dosyaSil(b.getAttribute('data-dsil'));
      else if (b.getAttribute('data-is') === 'kaydet') kaydet();
      else if (b.getAttribute('data-is') === 'geri') geri(b);
      else if (b.getAttribute('data-is') === 'sil') sil(b);
    });
  }

  /* dosyanın büyük hali; oklarla ötekilere geçilir */
  function buyut(l, i) {
    var d = document.createElement('dialog');
    d.className = 'on-buyuk koyuda';
    d.setAttribute('aria-label', 'Dosya');
    function ciz() {
      var f = l[i];
      d.innerHTML =
        '<header><b>' +
        esc(f.slot_label) +
        '</b><span>' +
        (i + 1) +
        ' / ' +
        l.length +
        '</span><button type="button" class="dugme ikincil ikon k" data-kapat aria-label="Kapat" title="Kapat">' +
        ik('kapat') +
        '</button></header>' +
        (f.kind === 'video'
          ? '<video src="' + esc(f.url) + '" controls autoplay playsinline></video>'
          : '<img src="' + esc(f.url) + '" alt="' + esc(f.slot_label) + '">') +
        (l.length > 1
          ? '<nav><button type="button" class="dugme ikincil ikon" data-git="-1" aria-label="Önceki" title="Önceki">' +
            ik('geri') +
            '</button><button type="button" class="dugme ikincil ikon" data-git="1" aria-label="Sonraki" title="Sonraki">' +
            ik('ileri') +
            '</button></nav>'
          : '');
    }
    function git(a) {
      i = (i + a + l.length) % l.length;
      ciz();
      var b = $('[data-git="' + a + '"]', d);
      if (b) b.focus();
    }
    d.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (e.target === d || (b && b.hasAttribute('data-kapat'))) d.close();
      else if (b) git(Number(b.getAttribute('data-git')));
    });
    d.addEventListener('keydown', function (e) {
      if (l.length > 1 && e.target.tagName !== 'VIDEO' && /^Arrow(Left|Right)$/.test(e.key))
        git(e.key === 'ArrowLeft' ? -1 : 1);
    });
    d.addEventListener('close', function () {
      d.remove();
    });
    ciz();
    document.body.appendChild(d);
    d.showModal();
  }

  P.onaySatiri = satir;
  P.viewOnay = function (no) {
    if (no) tek(no);
    else liste();
  };
})();
