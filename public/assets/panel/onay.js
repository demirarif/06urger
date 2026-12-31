/* Panel, Onay ekranı: misafirlerin gönderdiği değerlendirmeler. İki hesap da görür, birinin onayı yeter; misafirin adını sunucu yalnızca sahibe gönderir.
   #/onay liste (Bekleyen, Yayında) · #/onay/<no> tek değerlendirme: fotoğrafları, notları, yazıları; sitede görüneceklerin seçimi, onaylama, yayından kaldırma, silme
   @gerek panel/cekirdek panel/puan panel/medya panel/kabuk panel/sor ortak/ortak ortak/yuzluk */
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
  /* listede ve panoda bir değerlendirme; n: fotoğraf sayısı, bilinmiyorsa yazılmaz */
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
      (n == null ? '' : '<span class="on-say" title="' + n + ' fotoğraf">' + ik('foto', 'k') + n + '</span>') +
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
    var x = l.filter(function (y) {
      return String(y.id) === String(no);
    })[0];
    function sira(f) {
      return S.ov.slots.findIndex(function (s) {
        return s.key === f.slot;
      });
    }
    if (x)
      x.media.sort(function (a, b) {
        return sira(a) - sira(b) || a.id - b.id; // aynı alanın fotoğrafları yan yana
      });
    return x;
  }
  function secililer(x) {
    return x.media
      .filter(function (f) {
        return f.secili;
      })
      .map(function (f) {
        return f.id;
      });
  }
  function yok() {
    document.body.classList.remove('ad-kayit'); // iş çubuğu yok, alt çubuk yerinde dursun
    main(head('Değerlendirme bulunamadı') + bos('<a class="ad-link" href="#/onay">Listeye dön</a>'));
  }
  function fotolar(x, secili) {
    var ek = S.ov.slots.filter(function (s) {
      return (
        s.required &&
        !x.media.some(function (f) {
          return f.slot === s.key;
        })
      );
    });
    return (
      '<h2>Fotoğraflar</h2>' +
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
        ? '<ul class="ft-dizi">' +
          x.media
            .map(function (f) {
              return P.foto(f, secili.indexOf(f.id) >= 0, f.slot_label);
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
  /* d: ekranda düzeltilen yazılar, sitede görünecek fotoğrafların numaraları ve yazının açık olup olmadığı; gelmeyeni sunucudaki halidir (bekleyende öneri) */
  function ciz(x, d) {
    var p = place(x.place_id) || { id: x.place_id, name: x.mekan },
      yazili = !!(x.yorum || x.artilar || x.eksiler);
    d = Object.assign({ yazi: x.yazi, dosyalar: secililer(x) }, d);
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
        '</span></header><section class="ad-card on-foto">' +
        fotolar(x, d.dosyalar) +
        '</section><section class="ad-card"><h2>Puan</h2>' +
        alan('burger', 'Yediği hamburger') +
        '<div class="on-puan"><dl class="on-not">' +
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
        '</div></div></section><section class="ad-card on-yazi"><div class="ad-cardhead"><h2>Değerlendirme</h2>' +
        (yazili
          ? '<label class="ad-switch"><input type="checkbox" data-yazi' +
            (d.yazi ? ' checked' : '') +
            '><i></i><span>Sitede</span></label>'
          : '') +
        '</div>' +
        alan('yorum', 'Yorum', 5) +
        '<div class="ad-grid">' +
        alan('artilar', 'Artılar', 3) +
        alan('eksiler', 'Eksiler', 3) +
        '</div></section><div class="ad-savebar cam on-is">' +
        (x.dahil
          ? (x.onaylayan ? '<span class="on-kim">' + esc(x.onaylayan) + ' onayladı</span>' : '') +
            '<button type="button" class="dugme ikincil" data-is="geri">Yayından kaldır</button><button type="button" class="dugme" data-is="kaydet" hidden>Kaydet</button>'
          : '<button type="button" class="dugme tehlike" data-is="sil" aria-label="Sil"><span class="genis">Sil</span><span class="dar">' +
            ik('sil') +
            '</span></button>' +
            (yazili || x.media.length
              ? '<button type="button" class="dugme ikincil" data-is="puan"><span class="genis">Yalnızca puanı yayınla</span><span class="dar">Yalnızca puan</span></button>'
              : '') +
            '<button type="button" class="dugme" data-is="kaydet"><span class="genis">Onayla ve yayınla</span><span class="dar">Yayınla</span></button>') +
        '</div>' +
        (x.dahil
          ? '<p class="ed-sil"><button type="button" class="dugme yazi" data-is="sil">Değerlendirmeyi sil</button></p>'
          : '') +
        '</div>'
    ).firstChild;
    var kaydetDug = $('[data-is="kaydet"]', m);
    function kirli() {
      S.dirty =
        d.yazi !== x.yazi ||
        d.dosyalar.slice().sort().join() !== secililer(x).sort().join() ||
        YAZI.some(function (k) {
          return d[k].trim() !== x[k];
        });
      if (x.dahil) kaydetDug.hidden = !S.dirty;
    }
    kirli();
    function alani(no) {
      return x.media.filter(function (f) {
        return f.id === no;
      })[0].slot;
    }
    function isaretle(no) {
      var vardi = d.dosyalar.indexOf(no) >= 0;
      d.dosyalar = d.dosyalar.filter(function (n) {
        return n !== no && !(alani(no) === P.KAPAK && alani(n) === P.KAPAK); // kapak tektir
      });
      if (!vardi) d.dosyalar.push(no);
      $$('[data-sec]', m).forEach(function (b) {
        b.setAttribute('aria-pressed', String(d.dosyalar.indexOf(Number(b.getAttribute('data-sec'))) >= 0));
      });
      kirli();
    }
    if (yazili)
      $('[data-yazi]', m).addEventListener('change', function (e) {
        d.yazi = e.target.checked;
        kirli();
      });
    $$('[data-y]', m).forEach(function (i) {
      i.addEventListener('input', function () {
        d[i.getAttribute('data-y')] = i.value;
        kirli();
      });
    });
    // yalnızca elle bakılan ekranın sürümü onaylanır: arada değiştiyse yeni hali gelir, burada düzeltilen yazılar kalır. secili: verilirse işaretler de kalır
    function yenile(secili) {
      return al().then(function (l) {
        var y = bul(l, x.id);
        if (!y) return yok();
        var e = { yazi: d.yazi };
        if (secili) e.dosyalar = secili;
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
    /* yalnizPuan: not ortalamaya girer, fotoğraflar ve yazı panelde kalır */
    function kaydet(dug, yalnizPuan) {
      yolla(dug, x.dahil ? 'Kaydediliyor' : 'Yayınlanıyor', function () {
        var g = {
          dahil: true,
          surum: x.surum,
          dosyalar: yalnizPuan ? [] : d.dosyalar,
          yazi: !yalnizPuan && d.yazi
        };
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
          (x.media.length ? ', ' + x.media.length + ' fotoğraf' : '') +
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
    function fotoSil(no) {
      P.sorSil().then(function (evet) {
        if (!evet) return;
        api('DELETE', '/api/admin/media/' + no)
          .then(loadOverview)
          .then(function () {
            var secili = d.dosyalar.filter(function (n) {
                return n !== no;
              }),
              kapaklar = x.media.filter(function (m) {
                return m.slot === P.KAPAK;
              }),
              oteki = kapaklar.filter(function (m) {
                return m.id !== no;
              });
            // onay bekleyende seçili kapak silinince yerine öteki kapakların en yenisi seçilir; yayındakini sunucu tamamlar
            if (!x.dahil && oteki.length && oteki.length < kapaklar.length && secili.length < d.dosyalar.length)
              secili.push(oteki[oteki.length - 1].id);
            return yenile(secili);
          })
          .then(function () {
            toast('Fotoğraf silindi.', 'ok');
          })
          .catch(fail);
      });
    }
    m.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-buyut')) P.buyut(x.media, b.getAttribute('data-buyut'));
      else if (b.hasAttribute('data-sec')) isaretle(Number(b.getAttribute('data-sec')));
      else if (b.hasAttribute('data-fsil')) fotoSil(Number(b.getAttribute('data-fsil')));
      else if (b.getAttribute('data-is') === 'kaydet') kaydet(b);
      else if (b.getAttribute('data-is') === 'puan') kaydet(b, true);
      else if (b.getAttribute('data-is') === 'geri') geri(b);
      else if (b.getAttribute('data-is') === 'sil') sil(b);
    });
  }

  P.onaySatiri = satir;
  P.viewOnay = function (no) {
    if (no) tek(no);
    else liste();
  };
})();
