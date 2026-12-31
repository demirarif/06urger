/* Panelde puan: toplam ve ortalama hesabı (sunucuyla aynı kurallar), not satırları, puanın kaynağı. Düzenleme ekranı ve ziyaret modu ortak kullanır.
   @gerek panel/cekirdek ortak/ortak ortak/yuzluk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    fmt = P.fmt,
    num = P.num,
    fmtDate = P.fmtDate,
    $ = P.$,
    $$ = P.$$,
    place = P.place;

  function total(scores) {
    var sum = 0;
    S.ov.criteria.forEach(function (c) {
      sum += Number((scores || {})[c.key]) || 0;
    });
    return Math.round(sum * 10) / 10;
  }
  /* Bir kişinin toplamı: saklanan notlar (0 ile 10 arası, sayfada 100 üzerinden görünür), her kriterin oranıyla 100 üzerinden toplanır. Hesap sunucudakinin aynısı (Ortak.tadimToplam). */
  function notToplam(d) {
    return Ortak.tadimToplam(d.tadim, S.ov.tadim);
  }
  function bosNot(d) {
    return S.ov.tadim.filter(function (c) {
      return d.tadim[c.key] == null;
    }).length;
  }
  function notVar(d) {
    return bosNot(d) < S.ov.tadim.length;
  }
  /* Sitedeki puan: ortalamaya katılan notlar ile ekrandaki kendi notumun kriter kriter ağırlıklı ortalaması. Boş bırakan o kriterin hesabına girmez. */
  function ortalama(d) {
    var p = d.id ? place(d.id) : null,
      out = {};
    var hepsi = ((p && p.puanlar) || [])
      .filter(function (x) {
        return x.dahil && !x.ben;
      })
      .concat([{ tur: 'ekip', notlar: d.tadim }]);
    S.ov.tadim.forEach(function (c) {
      function notu(tur) {
        return hepsi
          .filter(function (x) {
            return x.tur === tur && x.notlar[c.key] != null;
          })
          .map(function (x) {
            return x.notlar[c.key];
          });
      }
      var e = notu('ekip'),
        m = notu('misafir');
      if (e.length + m.length) out[c.key] = Ortak.notOrtalama(e, m);
    });
    return out;
  }
  function ortToplam(d) {
    return notToplam({ tadim: ortalama(d) });
  }
  function ortBos(d) {
    return S.ov.tadim.length - Object.keys(ortalama(d)).length;
  }
  function ortVar(d) {
    return ortBos(d) < S.ov.tadim.length;
  }
  /* Listede geçen puan; not girilene kadar AI puanı kalır (sunucuyla aynı kural) */
  function gecerliPuan(d) {
    return d.kaynak === 'tadim' && ortVar(d) ? ortToplam(d) : total(d.scores);
  }
  /* hiç not yokken listede ne kalır; yeni eklenen mekanın AI puanı da yoktur */
  function notsuzKalan(d) {
    return total(d.scores) ? 'Listede AI puanı kalır.' : 'Listede 0,0 görünür.';
  }
  function bosUyari(d) {
    return ortVar(d) ? ortBos(d) + ' kritere not verilmedi, 0 sayılır.' : 'Hiç not verilmedi. ' + notsuzKalan(d);
  }
  /* aynı uyarı onay penceresinde */
  function bosSoru(d, evet) {
    return {
      baslik: ortVar(d) ? ortBos(d) + ' kritere not verilmedi.' : 'Hiç not verilmedi.',
      yazi: ortVar(d) ? 'Toplamda 0 sayılır.' : notsuzKalan(d),
      evet: evet,
      hayir: 'Geri dön'
    };
  }
  function rankFor(id, t) {
    var n = 1;
    S.ov.places.forEach(function (p) {
      if (p.status === 'yayinda' && String(p.id) !== String(id) && Number(p.total) > t) n++;
    });
    return n;
  }
  function scoreRows(d) {
    return S.ov.criteria
      .map(function (c) {
        var v = d.scores[c.key];
        return (
          '<div class="ad-score"><div class="ad-scorehead"><label for="sc-' +
          c.key +
          '">' +
          esc(c.label) +
          '</label><span class="ad-mono ad-soluk">/ ' +
          c.max +
          '</span></div>' +
          '<div class="ad-scorectl"><input type="range" id="sc-' +
          c.key +
          '" data-k="' +
          c.key +
          '" min="0" max="' +
          c.max +
          '" step="0.5" value="' +
          v +
          '" style="--p:' +
          (v / c.max) * 100 +
          '%">' +
          '<input type="number" inputmode="decimal" data-kn="' +
          c.key +
          '" min="0" max="' +
          c.max +
          '" step="0.1" value="' +
          Math.round(v * 1000) / 1000 +
          '" aria-label="' +
          esc(c.label) +
          ' puanı"></div></div>'
        );
      })
      .join('');
  }
  /* On tadım kriteri: not (0 ile 100 arası görünür, Yuzluk) ve kriterin oranından kazandırdığı puan */
  function notPuan(c, n) {
    return n == null
      ? 'Not yok, en çok ' + c.max + ' puan'
      : Ortak.sayi(Yuzluk.puan(Yuzluk.goster(n), c.max)) + ' / ' + c.max;
  }
  function notRows(d, on) {
    // on: ziyaret ekranı düzenleme ekranının üstünde açılır, kimlikler çakışmasın
    return S.ov.tadim
      .map(function (c) {
        var id = (on || 'not') + '-' + esc(c.key),
          y = Yuzluk.parcalar(id, c.label, d.tadim[c.key]);
        return (
          '<div class="ad-not" data-not="' +
          esc(c.key) +
          '"><label class="ad-notad" for="' +
          id +
          '">' +
          esc(c.label) +
          '</label><span class="ad-notpuan"></span>' +
          y.alan +
          y.uyari +
          y.eksi +
          y.cubuk +
          y.arti +
          '</div>'
        );
      })
      .join('');
  }
  function bindNotes(root, d, onChange) {
    $$('[data-not]', root).forEach(function (el) {
      var key = el.getAttribute('data-not'),
        c = S.ov.tadim.filter(function (x) {
          return x.key === key;
        })[0];
      function puanYaz() {
        $('.ad-notpuan', el).textContent = notPuan(c, d.tadim[key]);
      }
      Yuzluk.bagla(
        el,
        function () {
          return d.tadim[key];
        },
        function (n) {
          if (n == null) delete d.tadim[key];
          else d.tadim[key] = n;
          puanYaz();
          onChange();
        }
      );
      puanYaz();
    });
  }
  function burgerAlan(d) {
    return (
      '<label class="ad-field ad-burger"><span>Hangi hamburgeri yedin?</span><input data-burger maxlength="60" placeholder="Prime Burger" value="' +
      esc(d.burger) +
      '"></label>'
    );
  }
  function toplamYazi(d) {
    return ortVar(d) ? fmt(ortToplam(d)) : '0';
  }
  function siraYazi(d) {
    if (!ortVar(d)) return 'Henüz not yok';
    return (
      'Bu puanla ' + rankFor(d.id, ortToplam(d)) + '. sırada' + (ortBos(d) ? '\n' + ortBos(d) + ' kriter boş' : '')
    );
  }
  function benYazi(d) {
    return notVar(d) ? 'Senin notun ' + fmt(notToplam(d)) : 'Sen not vermedin';
  }
  function totalBox(d) {
    return (
      '<div class="ad-totalbox"><div><small>Bizim puanımız</small><span class="ad-totalnum" data-total>' +
      toplamYazi(d) +
      '</span><span class="ad-totalmax">/ 100</span></div><p><span data-rank>' +
      siraYazi(d) +
      '</span><span class="ad-ben" data-ben>' +
      benYazi(d) +
      '</span></p></div>'
    );
  }
  /* Bu mekana not verenler, her birinin ortalamadaki payıyla; misafirin adını sunucu yalnızca sahibe gönderir */
  function verenler(p) {
    var l = (p && p.puanlar) || [],
      n = { ekip: 0, misafir: 0 };
    l.forEach(function (x) {
      if (x.dahil) n[x.tur]++;
    });
    var a = Ortak.agirlik(n.ekip, n.misafir),
      hepsi = a[0] * n.ekip + a[1] * n.misafir;
    function pay(x) {
      return ' %' + Ortak.kisa((100 * a[x.tur === 'ekip' ? 0 : 1]) / hepsi);
    }
    return (
      '<h3 class="ad-altbaslik">Not verenler</h3>' +
      (l.length
        ? '<ul class="ad-verenler">' +
          l
            .map(function (x) {
              var misafir = x.tur === 'misafir';
              return (
                '<li><div class="ad-rowmain">' +
                (misafir
                  ? '<a class="ad-rowname" href="#/onay/' + x.id + '">' + esc(x.ad) + '</a>'
                  : '<b>' + esc(x.ad) + (x.ben ? ' (sen)' : '') + '</b>') +
                '<span class="ad-soluk">' +
                [fmtDate(x.tarih), esc(x.burger || '')].filter(Boolean).join(' · ') +
                '</span><div class="ad-chips">' +
                (misafir && x.ad !== 'Misafir' ? '<span class="ad-chip">Misafir</span>' : '') +
                (x.dahil
                  ? '<span class="ad-chip ad-chip--ok">Ortalamada' + pay(x) + '</span>'
                  : '<span class="ad-chip">' + (misafir ? 'Onay bekliyor' : 'Ortalamaya girmiyor') + '</span>') +
                '</div></div><span class="ad-total">' +
                fmt(x.puan) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="ad-bos">Henüz kimse not vermedi.</p>')
    );
  }
  function refreshTotals(root, d) {
    function yaz(sel, t) {
      $$(sel, root).forEach(function (e) {
        e.textContent = t;
      });
    }
    yaz('[data-total]', toplamYazi(d));
    yaz('[data-rank]', siraYazi(d));
    yaz('[data-ben]', benYazi(d));
    yaz('[data-biz]', ortVar(d) ? fmt(ortToplam(d)) : 'not yok');
    yaz('[data-ai]', fmt(total(d.scores)));
    yaz('[data-kaynaknot]', kaynakNot(d));
  }
  function kaynakNot(d) {
    var t = gecerliPuan(d);
    return 'Listede ' + fmt(t) + ' puanla ' + rankFor(d.id, t) + '. sırada.';
  }
  function kaynakSec(d) {
    return (
      '<fieldset class="ad-kaynak"><legend>Listedeki puan</legend>' +
      [
        ['arastirma', 'AI puanı', 'ai', fmt(total(d.scores))],
        ['tadim', 'Bizim puanımız', 'biz', ortVar(d) ? fmt(ortToplam(d)) : 'not yok']
      ]
        .map(function (o) {
          return (
            '<label><input type="radio" name="kaynak" value="' +
            o[0] +
            '"' +
            (d.kaynak === o[0] ? ' checked' : '') +
            '><span>' +
            o[1] +
            '<b data-' +
            o[2] +
            '>' +
            o[3] +
            '</b></span></label>'
          );
        })
        .join('') +
      '<p data-kaynaknot>' +
      kaynakNot(d) +
      '</p></fieldset>'
    );
  }
  function bindScores(root, d, onChange) {
    function upd(k, v, src) {
      var c = S.ov.criteria.filter(function (x) {
        return x.key === k;
      })[0];
      v = Math.max(0, Math.min(c.max, v));
      d.scores[k] = v;
      var r = $('[data-k="' + k + '"]', root),
        n = $('[data-kn="' + k + '"]', root);
      if (src !== r) r.value = v;
      r.style.setProperty('--p', (v / c.max) * 100 + '%');
      if (src !== n) n.value = Math.round(v * 10) / 10;
      if (onChange) onChange();
    }
    $$('[data-k]', root).forEach(function (r) {
      r.addEventListener('input', function () {
        upd(r.getAttribute('data-k'), num(r.value), r);
      });
    });
    $$('[data-kn]', root).forEach(function (n) {
      n.addEventListener('input', function () {
        if (n.value !== '') upd(n.getAttribute('data-kn'), num(n.value), n);
      });
      n.addEventListener('blur', function () {
        var k = n.getAttribute('data-kn');
        n.value = Math.round(d.scores[k] * 1000) / 1000;
      });
    });
  }

  P.total = total;
  P.rankFor = rankFor;
  P.notVar = notVar;
  P.ortBos = ortBos;
  P.bosUyari = bosUyari;
  P.bosSoru = bosSoru;
  P.scoreRows = scoreRows;
  P.notRows = notRows;
  P.bindNotes = bindNotes;
  P.burgerAlan = burgerAlan;
  P.totalBox = totalBox;
  P.verenler = verenler;
  P.refreshTotals = refreshTotals;
  P.kaynakSec = kaynakSec;
  P.bindScores = bindScores;
  P.toplamYazi = toplamYazi;
  P.siraYazi = siraYazi;
  P.benYazi = benYazi;
})();
