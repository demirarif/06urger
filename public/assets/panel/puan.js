/* Panelde puan: toplam ve ortalama hesabı (sunucuyla aynı kurallar), not satırları, puanın kaynağı. Düzenleme ekranı ve ziyaret modu ortak kullanır.
   @gerek panel/cekirdek ortak/ortak */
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
    place = P.place,
    kisa = P.kisa;

  function total(scores) {
    var sum = 0;
    S.ov.criteria.forEach(function (c) {
      sum += Number((scores || {})[c.key]) || 0;
    });
    return Math.round(sum * 10) / 10;
  }
  /* Bir kişinin toplamı: 0 ile 10 arası notlar, her kriterin oranıyla 100 üzerinden toplanır */
  /* Sunucudaki yuvarlamanın aynısı: tam ortadaysa çift haneye gider */
  function tekHane(x) {
    x = Number(x.toFixed(6));
    if ((x * 4) % 2 !== 1) return Number(x.toFixed(1));
    var f = Math.floor(x * 10);
    return (f % 2 ? f + 1 : f) / 10;
  }
  function notToplam(d) {
    var sum = 0;
    S.ov.tadim.forEach(function (c) {
      sum += ((Number(d.tadim[c.key]) || 0) * c.max) / 10;
    });
    return tekHane(sum);
  }
  function bosNot(d) {
    return S.ov.tadim.filter(function (c) {
      return d.tadim[c.key] == null;
    }).length;
  }
  function notVar(d) {
    return bosNot(d) < S.ov.tadim.length;
  }
  /* Sitedeki puan: ortalamaya katılan notlar ile ekrandaki kendi notumun kriter kriter ortalaması. Boş bırakan o kriterin hesabına girmez. */
  function ortalama(d) {
    var p = d.id ? place(d.id) : null,
      out = {};
    var hepsi = ((p && p.puanlar) || [])
      .filter(function (x) {
        return x.dahil && !x.ben;
      })
      .map(function (x) {
        return x.notlar || {};
      })
      .concat([d.tadim]);
    S.ov.tadim.forEach(function (c) {
      var v = hepsi
        .map(function (n) {
          return n[c.key];
        })
        .filter(function (n) {
          return n != null;
        });
      if (v.length)
        out[c.key] =
          v.reduce(function (a, b) {
            return a + Number(b);
          }, 0) / v.length;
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
  function bosUyari(d) {
    return ortVar(d)
      ? ortBos(d) + ' kritere kimse not vermedi. Not gelene kadar toplamda 0 kalır.'
      : 'Hiç not verilmedi. Listede AI puanı kalır.';
  }
  /* aynı uyarı onay penceresinde */
  function bosSoru(d, evet) {
    return {
      baslik: ortVar(d) ? ortBos(d) + ' kritere kimse not vermedi.' : 'Hiç not verilmedi.',
      yazi: ortVar(d) ? 'Not gelene kadar toplamda 0 kalır, puan listeye böyle geçer.' : 'Listede AI puanı kalır.',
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
          (c.desc ? '<p class="ad-scoredesc">' + esc(c.desc) + '</p>' : '') +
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
  /* On tadım kriteri: not (0-10), oranı ve kazandırdığı puan */
  function notPuan(c, n) {
    return n == null ? 'Not yok, en çok ' + c.max + ' puan' : kisa((n * c.max) / 10) + ' / ' + c.max;
  }
  function notRows(d, on) {
    // on: ziyaret ekranı düzenleme ekranının üstünde açılır, kimlikler çakışmasın
    return S.ov.tadim
      .map(function (c) {
        var n = d.tadim[c.key],
          k = esc(c.key),
          id = (on || 'not') + '-' + k,
          ad = esc(c.label);
        return (
          '<div class="ad-not' +
          (n == null ? ' is-bos' : '') +
          '" data-not="' +
          k +
          '"><label class="ad-notad" for="' +
          id +
          '">' +
          ad +
          '</label><span class="ad-notpuan">' +
          notPuan(c, n) +
          '</span>' +
          '<input type="number" inputmode="decimal" min="0" max="10" step="0.5" value="' +
          (n == null ? '' : n) +
          '" aria-label="' +
          ad +
          ' notu, 10 üzerinden">' +
          (c.desc ? '<p class="ad-scoredesc">' + esc(c.desc) + '</p>' : '') +
          '<button type="button" data-adim="-0.5" aria-label="' +
          ad +
          ' notunu yarım azalt">' +
          Ortak.ik('eksi', 'b') +
          '</button>' +
          '<input type="range" id="' +
          id +
          '" min="0" max="10" step="0.5" value="' +
          (n || 0) +
          '" style="--p:' +
          (n || 0) * 10 +
          '%">' +
          '<button type="button" data-adim="0.5" aria-label="' +
          ad +
          ' notunu yarım artır">' +
          Ortak.ik('arti', 'b') +
          '</button></div>'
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
      var r = $('input[type=range]', el),
        i = $('input[type=number]', el);
      function upd(v, src) {
        if (v != null) v = Math.round(Math.max(0, Math.min(10, v)) * 10) / 10;
        if (v == null) delete d.tadim[key];
        else d.tadim[key] = v;
        if (src !== r) r.value = v || 0;
        if (src !== i) i.value = v == null ? '' : v;
        r.style.setProperty('--p', (v || 0) * 10 + '%');
        el.classList.toggle('is-bos', v == null);
        $('.ad-notpuan', el).textContent = notPuan(c, v);
        onChange();
      }
      r.addEventListener('input', function () {
        upd(num(r.value), r);
      });
      i.addEventListener('input', function () {
        upd(i.value === '' ? null : num(i.value), i);
      });
      i.addEventListener('blur', function () {
        i.value = d.tadim[key] == null ? '' : d.tadim[key];
      });
      $$('[data-adim]', el).forEach(function (b) {
        // boş kriterde ilk dokunuş ortadan başlar
        b.addEventListener('click', function () {
          upd(d.tadim[key] == null ? 5 : d.tadim[key] + Number(b.getAttribute('data-adim')));
        });
      });
    });
  }
  function burgerAlan(d) {
    return (
      '<label class="ad-field ad-burger"><span>Hangi hamburgeri yedin?</span><input data-burger maxlength="60" placeholder="Prime Burger" value="' +
      esc(d.burger) +
      '"><small>Köfte, ekmek, denge, sos ve malzeme notu dolunca En iyi hamburger listesine girer.</small></label>'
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
  /* Bu mekana not verenler; misafirin adını sunucu yalnızca sahibe gönderir */
  function verenler(p) {
    var l = (p && p.puanlar) || [];
    return (
      '<h3 class="ad-altbaslik">Not verenler</h3>' +
      (l.length
        ? '<ul class="ad-verenler">' +
          l
            .map(function (x) {
              var misafir = x.tur === 'misafir';
              return (
                '<li><div class="ad-rowmain"><b>' +
                esc(x.ad) +
                (x.ben ? ' (sen)' : '') +
                '</b><span class="ad-soluk">' +
                [fmtDate(x.tarih), esc(x.burger || '')].filter(Boolean).join(' · ') +
                '</span><div class="ad-chips">' +
                (misafir && x.ad !== 'Misafir' ? '<span class="ad-chip">Misafir</span>' : '') +
                (x.dahil
                  ? '<span class="ad-chip ad-chip--ok">Ortalamada</span>'
                  : '<span class="ad-chip">Ortalamaya girmiyor</span>') +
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
    return (
      (d.kaynak === 'tadim' && !ortVar(d) ? 'Not girilene kadar AI puanı geçerli. ' : '') +
      'Listede ' +
      fmt(t) +
      ' puanla ' +
      rankFor(d.id, t) +
      '. sırada.'
    );
  }
  function kaynakSec(d) {
    return (
      '<fieldset class="ad-kaynak"><legend>Listede hangi puan geçerli?</legend>' +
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
