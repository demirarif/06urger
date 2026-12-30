/* Misafir sayfasında fotoğraf ve video: karolar, karoya basınca açılan pencere, arkada süren yükleme.
   Dosya seçilir seçilmez yüklenir, misafir o sırada puan vermeyi sürdürür. Yüklenenler p.benim.media içindedir; süren ve yarıda kalan işler burada durur.
   Dosya.kur({ api, alanlar, mekan(no), kapandi }) bir kez; sonra karolar(p), bagla(kok, p), eksik(p), suren(no), kalan(no), bekle(no), kapat(), birak()
   @verir Dosya
   @gerek ortak/ortak ortak/yukle panel/sor */
(function () {
  'use strict';
  var EN_COK = 5, // bir alandaki dosya ve bir dosyanın MB sınırı; sunucudaki eşi sunucu/ayar.py
    MB = 200,
    AYNI_ANDA = 2;
  var O = null, // kur() ile gelenler
    isler = [], // { no: mekan, alan, dosya, url, oran, is, hata }
    yerel = {}, // yüklenen dosyanın telefondaki kopyası: kendi fotoğrafını yeniden indirmesin
    kap = null, // ekrandaki karolar ve mekanı
    acik = null; // açık pencere: { d, a }
  var ik = Ortak.ik,
    esc = Ortak.esc;

  function kur(o) {
    O = o;
  }
  function alan(k) {
    return O.alanlar.filter(function (a) {
      return a.key === k;
    })[0];
  }
  function dosyalar(p, k) {
    return ((p.benim && p.benim.media) || []).filter(function (m) {
      return m.slot === k;
    });
  }
  function isleri(no, k) {
    return isler.filter(function (i) {
      return i.no === no && (!k || i.alan === k);
    });
  }
  function suren(no) {
    return isler.filter(function (i) {
      return !i.hata && (no == null || i.no === no);
    }).length;
  }
  /* yüklenemeyip bekleyenler */
  function kalan(no) {
    return isleri(no).length - suren(no);
  }
  /* hiç dosyası olmayan zorunlu alanlar */
  function eksik(p) {
    return O.alanlar.filter(function (a) {
      return a.required && !dosyalar(p, a.key).length;
    });
  }
  function goruntu(kind, url) {
    return kind === 'video'
      ? '<video src="' + esc(url) + '#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video>'
      : '<img src="' + esc(url) + '" alt="">';
  }
  function adresi(m) {
    return yerel[m.id] || m.url;
  }

  /* ---- karolar ---- */
  function karoIci(p, a) {
    var l = dosyalar(p, a.key),
      s = isleri(p.id, a.key),
      yuk = s.filter(function (i) {
        return !i.hata;
      }),
      ilk = l[0] ? adresi(l[0]) : s[0] && s[0].url,
      n = l.length;
    return (
      (ilk ? goruntu(a.kind, ilk) : '') +
      '<i class="ms-karo-hal">' +
      (yuk.length
        ? '<span class="halka"></span>'
        : s.length
          ? ik('uyari', 'k')
          : n > 1
            ? n
            : ik(n ? 'onay' : a.kind === 'video' ? 'video' : 'kamera', n ? 'k' : '')) +
      '</i><span class="ms-karo-ad">' +
      esc(a.label) +
      (a.required || ilk ? '' : '<small>İsteğe bağlı</small>') +
      '</span>' +
      (yuk.length ? '<i class="ms-karo-yuk"></i>' : '')
    );
  }
  function karoYaz(b, p, a) {
    var n = dosyalar(p, a.key).length,
      s = isleri(p.id, a.key),
      yuk = s.some(function (i) {
        return !i.hata;
      });
    b.className = 'ms-karo' + (n || s.length ? ' is-dolu' : '') + (s.length && !yuk ? ' is-hata' : '');
    b.setAttribute(
      'aria-label',
      a.label +
        (yuk
          ? ', yükleniyor'
          : s.length
            ? ', yüklenemedi'
            : n
              ? ', ' + n + ' dosya'
              : a.required
                ? ''
                : ', isteğe bağlı')
    );
    b.innerHTML = karoIci(p, a);
    oranYaz(p.id, a.key);
  }
  function karolar() {
    return (
      '<section class="ms-obek"><h2>Fotoğraf ve video</h2><div class="ms-karolar">' +
      O.alanlar
        .map(function (a) {
          return (
            '<button type="button" class="ms-karo" data-alan="' + esc(a.key) + '" aria-haspopup="dialog"></button>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }
  function bagla(kok, p) {
    kap = { kok: kok.querySelector('.ms-karolar'), no: p.id };
    O.alanlar.forEach(function (a) {
      karoYaz(karosu(a.key), p, a);
    });
    kap.kok.addEventListener('click', function (e) {
      var b = e.target.closest('[data-alan]');
      if (b) ac(b.getAttribute('data-alan'));
    });
  }
  function karosu(k) {
    return kap && kap.kok.isConnected ? kap.kok.querySelector('[data-alan="' + k + '"]') : null;
  }
  /* bir alanın dosyaları değişti: karosu ve açıksa penceresi yeniden yazılır */
  function tazele(no, k) {
    var p = O.mekan(no),
      b = kap && kap.no === no ? karosu(k) : null;
    if (b && p) karoYaz(b, p, alan(k));
    if (acik && acik.no === no && acik.a.key === k) pencereYaz();
  }
  /* yükleme ilerledikçe yalnızca çizgiler uzar, resimler yeniden yazılmaz */
  function oranYaz(no, k) {
    var s = isleri(no, k).filter(function (i) {
        return !i.hata;
      }),
      b = kap && kap.no === no ? karosu(k) : null,
      c = b && b.querySelector('.ms-karo-yuk');
    if (c && s.length)
      c.style.width =
        (s.reduce(function (t, i) {
          return t + i.oran;
        }, 0) /
          s.length) *
          100 +
        '%';
    if (acik)
      s.forEach(function (i) {
        var t = acik.d.querySelector('[data-is="' + i.sira + '"] .ms-resim-yuk');
        if (t) t.style.width = i.oran * 100 + '%';
      });
  }

  /* ---- pencere ---- */
  function ac(k) {
    var a = alan(k),
      p = O.mekan(kap.no);
    if (!a || !p) return;
    if (!acik) {
      var d = document.createElement('dialog');
      d.className = 'ms-pencere';
      d.setAttribute('aria-labelledby', 'ms-p-ad');
      d.addEventListener('click', tik);
      d.addEventListener('change', secildi);
      d.addEventListener('close', pencereKapandi);
      document.body.appendChild(d);
      acik = { d: d };
    }
    acik.a = a;
    acik.no = p.id;
    acik.uyari = '';
    pencereYaz();
    if (!acik.d.open) acik.d.showModal();
    acik.d.scrollTop = 0;
    acik.d.querySelector('h2').focus({ preventScroll: true });
  }
  function pencereKapandi() {
    if (!acik) return;
    var k = acik.a.key;
    acik.d.remove();
    acik = null;
    var b = karosu(k);
    if (b) b.focus({ preventScroll: true });
  }
  function kapat() {
    if (acik) acik.d.close();
  }
  /* sıradaki boş alan: önce bundan sonrakiler, sonra baştakiler */
  function siradaki(p, k) {
    var i = O.alanlar.indexOf(alan(k));
    return O.alanlar
      .slice(i + 1)
      .concat(O.alanlar.slice(0, i))
      .filter(function (a) {
        return !dosyalar(p, a.key).length && !isleri(p.id, a.key).length;
      })[0];
  }
  var dokunmatik = window.matchMedia('(pointer: coarse)').matches;
  function secici(a, yazi, simge, sinif, kamera) {
    return (
      '<label class="dugme' +
      sinif +
      '"><input type="file" class="gizli" accept="' +
      Yukle.KABUL[a.kind] +
      '"' +
      (kamera ? ' capture="environment"' : ' multiple') +
      '>' +
      ik(simge) +
      '<span>' +
      yazi +
      '</span></label>'
    );
  }
  function pencereYaz() {
    var a = acik.a,
      p = O.mekan(acik.no),
      l = dosyalar(p, a.key),
      s = isleri(p.id, a.key),
      n = l.length + s.length,
      dolu = n >= EN_COK,
      sira = siradaki(p, a.key);
    acik.d.innerHTML =
      '<header><h2 id="ms-p-ad" tabindex="-1">' +
      esc(a.label) +
      '</h2>' +
      (n ? '<span>' + n + ' / ' + EN_COK + '</span>' : '') +
      '<button type="button" class="dugme ikincil ikon k" data-kapat aria-label="Kapat" title="Kapat">' +
      ik('kapat') +
      '</button></header>' +
      (a.hint ? '<p class="ms-p-ipucu">' + esc(a.hint) + '</p>' : '') +
      (n
        ? '<ul class="ms-resimler">' +
          l
            .map(function (m) {
              return (
                '<li>' +
                goruntu(m.kind, adresi(m)) +
                '<button type="button" class="ms-resim-sil" data-sil="' +
                m.id +
                '" aria-label="Dosyayı sil" title="Dosyayı sil">' +
                ik('sil') +
                '</button></li>'
              );
            })
            .join('') +
          s
            .map(function (i) {
              return (
                '<li class="' +
                (i.hata ? 'is-hata' : 'is-yuk') +
                '" data-is="' +
                i.sira +
                '">' +
                goruntu(a.kind, i.url) +
                (i.hata
                  ? '<button type="button" class="ms-resim-yeni" data-yeniden="' +
                    i.sira +
                    '" aria-label="Yeniden dene" title="Yeniden dene">' +
                    ik('yenile') +
                    '</button>'
                  : '<i class="ms-resim-yuk"></i>') +
                '<button type="button" class="ms-resim-sil" data-birak="' +
                i.sira +
                '" aria-label="Vazgeç" title="Vazgeç">' +
                ik('kapat') +
                '</button></li>'
              );
            })
            .join('') +
          '</ul>'
        : '') +
      '<p class="ms-hata" role="alert"></p>' +
      (dolu
        ? ''
        : '<div class="ms-p-is">' +
          (dokunmatik
            ? secici(
                a,
                n ? 'Bir daha çek' : 'Şimdi çek',
                a.kind === 'video' ? 'video' : 'kamera',
                n ? ' ikincil' : '',
                1
              ) + secici(a, 'Galeriden seç', 'galeri', ' ikincil')
            : secici(a, n ? 'Bir daha seç' : 'Dosya seç', 'galeri', n ? ' ikincil' : '')) +
          '</div>') +
      (n ? '<button type="button" class="dugme" data-sira>' + (sira ? 'Sıradaki' : 'Tamam') + '</button>' : '');
    uyar(acik.uyari);
    oranYaz(p.id, a.key);
    if (acik.d.open && !acik.d.contains(document.activeElement))
      acik.d.querySelector('h2').focus({ preventScroll: true }); // basılan düğme yeniden yazıldı
  }
  function uyar(m) {
    if (!acik) return;
    acik.uyari = m || '';
    acik.d.querySelector('.ms-hata').textContent = acik.uyari;
  }
  function tik(e) {
    if (e.target === acik.d) return kapat(); // pencerenin dışı
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-kapat')) kapat();
    else if (b.hasAttribute('data-sira')) {
      var a = siradaki(O.mekan(acik.no), acik.a.key);
      if (a) ac(a.key);
      else kapat();
    } else if (b.hasAttribute('data-sil')) sil(Number(b.getAttribute('data-sil')), b);
    else if (b.hasAttribute('data-birak')) isiBirak(Number(b.getAttribute('data-birak')));
    else if (b.hasAttribute('data-yeniden')) {
      var i = isi(Number(b.getAttribute('data-yeniden')));
      i.hata = '';
      i.oran = 0;
      uyar('');
      tazele(i.no, i.alan);
      sirala();
    }
  }
  function secildi(e) {
    var l = Array.prototype.slice.call(e.target.files || []),
      no = acik.no,
      k = acik.a.key,
      yer = EN_COK - dosyalar(O.mekan(no), k).length - isleri(no, k).length;
    if (!l.length) return;
    uyar(l.length > yer ? 'Bu alana en fazla ' + EN_COK + ' dosya yüklenir.' : '');
    l.slice(0, yer).forEach(function (f) {
      isler.push({
        sira: ++sayac,
        no: no,
        alan: k,
        dosya: f,
        url: URL.createObjectURL(f),
        oran: 0,
        is: null,
        hata: ''
      });
    });
    tazele(no, k);
    sirala();
  }
  function sil(no, b) {
    var yer = acik.no,
      k = acik.a.key;
    Sor({ baslik: 'Bu dosya silinsin mi?', evet: 'Dosyayı sil', sil: true }).then(function (c) {
      if (c !== 'evet') return;
      b.disabled = true;
      O.api('DELETE', '/api/misafir/media/' + no)
        .then(function (r) {
          var p = O.mekan(yer);
          if (p) p.benim = r.benim;
          unut(no);
          uyar('');
          tazele(yer, k);
        })
        .catch(function (h) {
          b.disabled = false;
          if (h.durum === 401) O.kapandi();
          else uyar(h.message);
        });
    });
  }

  /* ---- yükleme sırası ---- */
  var sayac = 0,
    bekleyenler = [];
  function isi(sira) {
    return isler.filter(function (i) {
      return i.sira === sira;
    })[0];
  }
  function sirala() {
    var acikIs = isler.filter(function (i) {
      return i.is;
    }).length;
    isler.forEach(function (i) {
      if (i.is || i.hata || acikIs >= AYNI_ANDA) return;
      acikIs++;
      yolla(i);
    });
    bekleyenler = bekleyenler.filter(function (b) {
      if (suren(b.no)) return true;
      b.tamam();
      return false;
    });
  }
  function yolla(i) {
    i.is = Yukle({
      yer: '/api/misafir/places/' + i.no + '/media/' + encodeURIComponent(i.alan),
      tur: alan(i.alan).kind,
      dosya: i.dosya,
      api: O.api,
      enCok: MB,
      kapandi: O.kapandi,
      ilerle: function (oran) {
        i.oran = oran;
        oranYaz(i.no, i.alan);
      }
    });
    i.is.soz
      .then(function (r) {
        var p = O.mekan(i.no);
        // son anda vazgeçildi, dosya yine de kaydedildi: geri silinir
        if (i.vazgec)
          return O.api('DELETE', '/api/misafir/media/' + r.media.id).then(function (c) {
            if (p) p.benim = c.benim;
          });
        if (isler.indexOf(i) < 0) return;
        yerel[r.media.id] = i.url;
        if (p) {
          if (!p.benim)
            p.benim = {
              notlar: {},
              puan: 0,
              burger: '',
              yorum: '',
              artilar: '',
              eksiler: '',
              media: [],
              durum: 'taslak'
            };
          p.benim.media.push(r.media);
        }
        cikar(i);
      })
      .catch(function (h) {
        if (h.durdu || isler.indexOf(i) < 0) return;
        i.is = null;
        if (h.durum === 401) return O.kapandi();
        if (h.alinmaz) {
          URL.revokeObjectURL(i.url);
          cikar(i);
        } else i.hata = h.message;
        tazele(i.no, i.alan);
        if (acik && acik.no === i.no && acik.a.key === i.alan) uyar(h.message);
        else Ortak.bildir(h.message, 'uyari');
      })
      .then(sirala);
  }
  function cikar(i) {
    isler = isler.filter(function (x) {
      return x !== i;
    });
    tazele(i.no, i.alan);
  }
  function isiBirak(sira) {
    var i = isi(sira);
    if (!i) return;
    i.vazgec = true;
    if (i.is) i.is.dur();
    URL.revokeObjectURL(i.url);
    uyar('');
    cikar(i);
    sirala();
  }
  function unut(no) {
    if (yerel[no]) URL.revokeObjectURL(yerel[no]);
    delete yerel[no];
  }
  /* mekanın süren yüklemeleri bitince gerçekleşen söz */
  function bekle(no) {
    return new Promise(function (r) {
      if (!suren(no)) r();
      else bekleyenler.push({ no: no, tamam: r });
    });
  }
  /* çıkışta ve oturum bitince: süren yüklemeler durur, telefondaki kopyalar bırakılır */
  function birak() {
    kapat();
    isler.forEach(function (i) {
      if (i.is) i.is.dur();
      URL.revokeObjectURL(i.url);
    });
    isler = [];
    bekleyenler = [];
    Object.keys(yerel).forEach(unut);
  }
  window.addEventListener('beforeunload', function (e) {
    if (!suren()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  window.Dosya = {
    kur: kur,
    karolar: karolar,
    bagla: bagla,
    goruntu: goruntu,
    adresi: adresi,
    eksik: eksik,
    suren: suren,
    kalan: kalan,
    bekle: bekle,
    kapat: kapat,
    birak: birak
  };
})();
