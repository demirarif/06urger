/* Panel, ziyaret modu: mekandayken adım adım çekim, not ve yorum; tam ekran açılır (#vz).
   Adımlar düzenleme ekranının taslağını doldurur (panel/taslak.js); hepsi özetteki son düğmeyle birlikte kaydedilir. Yarıda kapatılırsa düzenleme ekranında bekler.
   @gerek panel/cekirdek panel/puan panel/medya panel/konum panel/kabuk panel/taslak panel/duzenle panel/sor ortak/ortak ortak/yukle */
(function () {
  'use strict';
  var P = Panel,
    vz = P.vz,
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
    missing = P.missing,
    gorunecek = P.gorunecek,
    eksikler = P.eksikler,
    norm = P.norm,
    bugun = P.bugun,
    notVar = P.notVar,
    ortBos = P.ortBos,
    bosUyari = P.bosUyari,
    bosSoru = P.bosSoru,
    ik = Ortak.ik,
    notRows = P.notRows,
    bindNotes = P.bindNotes,
    burgerAlan = P.burgerAlan,
    toplamYazi = P.toplamYazi,
    siraYazi = P.siraYazi,
    benYazi = P.benYazi,
    totalBox = P.totalBox,
    refreshTotals = P.refreshTotals,
    area = P.area;

  function closeVisit(silent) {
    if (vz.hidden) return;
    vz.hidden = true;
    vz.innerHTML = '';
    document.body.classList.remove('vz-open');
    if (!silent) location.hash = '#/pano';
  }
  function viewVisit(id, step) {
    if (!$('#main').innerHTML) P.viewPano();
    document.body.classList.add('vz-open');
    vz.hidden = false;
    var p = id ? place(id) : null;
    if (!p) {
      visitPicker();
      return;
    }
    var d = P.taslak(p.id);
    var steps = slotsOrdered()
      .map(function (s) {
        return { t: 'slot', s: s };
      })
      .concat([{ t: 'puan' }, { t: 'yorum' }]);
    var n = parseInt(step, 10);
    if (!(n >= 1)) {
      n = 1;
      for (var i = 0; i < steps.length; i++) {
        if (steps[i].t !== 'slot' || !gorunecek(d, steps[i].s.key).length) {
          n = i + 1;
          break;
        }
      }
    }
    if (n > steps.length) visitSummary(p, d, steps);
    else visitStep(p, d, steps, n);
  }
  function vzFrame(p, d, steps, n, body, foot) {
    var done = n > steps.length;
    var dolu = { puan: notVar(d), yorum: !!d.notlar.trim() };
    vz.innerHTML =
      '<div class="vz-top"><button type="button" class="dugme ikincil ikon vz-x" data-vx aria-label="Ziyaret modunu kapat" title="Kapat">' +
      ik('kapat') +
      '</button>' +
      '<div class="vz-title"><span>Ziyaret</span><b>' +
      esc(p.name) +
      '</b></div>' +
      '<span class="vz-count ad-mono">' +
      (done ? 'Özet' : n + ' / ' + steps.length) +
      '</span></div>' +
      '<div class="vz-bar"><i style="width:' +
      (Math.min(n, steps.length) / steps.length) * 100 +
      '%"></i></div>' +
      '<ol class="vz-dots">' +
      steps
        .map(function (st, i) {
          var ok = st.t === 'slot' ? gorunecek(d, st.s.key).length > 0 : dolu[st.t];
          var lab = st.t === 'slot' ? st.s.label : st.t === 'puan' ? 'Puanla' : 'Yorumunu yaz';
          return (
            '<li><a href="#/ziyaret/' +
            p.id +
            '/' +
            (i + 1) +
            '" class="' +
            (i + 1 === n ? 'is-on ' : '') +
            (ok ? 'is-ok' : '') +
            '" title="' +
            esc(lab) +
            '" aria-label="' +
            (i + 1) +
            '. adım: ' +
            esc(lab) +
            (ok ? ' (tamam)' : '') +
            '">' +
            (ok ? ik('onay', 'k') : i + 1) +
            '</a></li>'
          );
        })
        .join('') +
      '</ol>' +
      '<div class="vz-body">' +
      body +
      '</div><div class="vz-foot cam">' +
      foot +
      '</div>';
    $('[data-vx]', vz).addEventListener('click', function () {
      location.hash = '#/mekan/' + p.id;
    });
    var bu = $('.vz-dots .is-on', vz),
      sira = $('.vz-dots', vz);
    if (bu) sira.scrollLeft = bu.offsetLeft - sira.offsetLeft - (sira.clientWidth - bu.offsetWidth) / 2; // sığmayan adımlar yana kayar, bulunulan adım ortada
    vz.scrollTop = 0;
  }
  function goStep(p, n) {
    location.hash = '#/ziyaret/' + p.id + '/' + n;
  }

  function visitPicker() {
    vz.innerHTML =
      '<div class="vz-top"><button type="button" class="dugme ikincil ikon vz-x" data-vx aria-label="Kapat" title="Kapat">' +
      ik('kapat') +
      '</button><div class="vz-title"><span>Ziyaret</span><b>Mekanı seç</b></div><span></span></div>' +
      '<div class="vz-body"><h1 class="vz-h">Nereye gidiyoruz?</h1>' +
      '<div class="ara"><label for="vq" aria-label="Mekan ara">' +
      ik('ara') +
      '</label><input id="vq" type="search" placeholder="Mekan ara" autocomplete="off" enterkeyhint="search"></div>' +
      '<ul class="vz-pick" id="vlist"></ul>' +
      '<form class="vz-new" id="vnew"><label class="ad-field"><span>Yeni mekan</span><input name="name" placeholder="Mekan adı" required></label>' +
      P.konumAlani('') +
      '<button class="dugme" type="submit">Oluştur ve başla</button></form></div>';
    function draw() {
      var q = norm($('#vq').value);
      var ps = S.ov.places.filter(function (p) {
        return !q || norm(p.name).indexOf(q) >= 0;
      });
      ps = ps
        .filter(function (p) {
          return missing(p).length;
        })
        .concat(
          ps.filter(function (p) {
            return !missing(p).length;
          })
        )
        .slice(0, 40);
      $('#vlist').innerHTML =
        ps
          .map(function (p) {
            var m = missing(p).length;
            return (
              '<li><a href="#/ziyaret/' +
              p.id +
              '">' +
              P.plaka(p) +
              '<b>' +
              esc(p.name) +
              '</b>' +
              (m ? '<span class="vz-eksik">' + m + ' eksik</span>' : ik('onay')) +
              '</a></li>'
            );
          })
          .join('') || '<li class="ad-bos">Bulunamadı.</li>';
    }
    draw();
    $('#vq').addEventListener('input', draw);
    $('[data-vx]', vz).addEventListener('click', function () {
      closeVisit();
    });
    var yeni = $('#vnew'),
      link = $('[data-konum]', yeni),
      dugme = $('button', yeni),
      konum = P.konumBagla(link, $('.kn-sonuc', yeni), function () {}, true);
    yeni.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = yeni.elements.name.value.trim();
      if (!name || dugme.disabled) return;
      dugme.disabled = true;
      var bitti = Ortak.mesgul(dugme, 'Konum okunuyor');
      function birak() {
        bitti();
        dugme.disabled = false;
      }
      konum
        .bekle()
        .then(function (k) {
          if (!k) {
            birak();
            if (!konum.link()) toast('Google Haritalar linki gerekli.', 'hata');
            link.focus();
            return;
          }
          return api('POST', '/api/admin/places', {
            name: name,
            maps_url: konum.link(),
            ziyaret_tarihi: bugun()
          }).then(function (r) {
            return loadOverview().then(function () {
              location.hash = '#/ziyaret/' + r.place.id;
            });
          });
        })
        .catch(function (h) {
          birak();
          fail(h);
        });
    });
  }

  function visitStep(p, d, steps, n) {
    var st = steps[n - 1];
    var back = n > 1 ? '<button type="button" class="dugme ikincil" data-vb>Geri</button>' : '';
    if (st.t === 'slot') {
      var s = st.s,
        files = gorunecek(d, s.key);
      vzFrame(
        p,
        d,
        steps,
        n,
        '<div class="vz-kicker">' +
          (s.required
            ? '<span class="ad-badge ad-badge--eksik">Zorunlu</span>'
            : '<span class="ad-badge">İsteğe bağlı</span>') +
          (files.length ? '<span class="ad-badge ad-badge--ok">' + files.length + ' fotoğraf yüklü</span>' : '') +
          '</div>' +
          '<h1 class="vz-h">' +
          esc(s.label) +
          '</h1>' +
          '<div class="vz-guide"><div class="vz-phone" aria-hidden="true"><svg viewBox="0 0 64 48" width="56"><path d="M8 22c0-10 11-16 24-16s24 6 24 16z" fill="var(--kehribar)"/><rect x="6" y="24" width="52" height="8" rx="4" fill="var(--murekkep)"/><path d="M8 35h48c0 5-4 8-8 8H16c-4 0-8-3-8-8z" fill="var(--kehribar)"/></svg><em>4:5 dikey</em></div>' +
          (s.hint ? '<p class="vz-hint">' + esc(s.hint) + '</p>' : '') +
          '</div>' +
          '<div class="vz-preview" id="vprev" hidden></div>' +
          '<div class="vz-actions" id="vact">' +
          '<label class="dugme b"><input type="file" hidden id="vcam" accept="' +
          Yukle.KABUL +
          '" capture="environment">' +
          ik('kamera') +
          '<span>' +
          (files.length ? 'Bir daha çek' : 'Şimdi çek') +
          '</span></label>' +
          '<label class="dugme ikincil b"><input type="file" hidden id="vgal" accept="' +
          Yukle.KABUL +
          '">Galeriden seç</label></div>' +
          (files.length
            ? '<div class="vz-thumbs">' +
              files
                .map(function (m) {
                  return '<img src="' + esc(m.kucuk) + '" alt="">';
                })
                .join('') +
              '</div>'
            : ''),
        back +
          '<button type="button" class="dugme' +
          (files.length ? '' : ' ikincil') +
          '" data-vn>' +
          (files.length ? 'Sıradaki' : 'Sonra yüklerim') +
          '</button>'
      );
      var pick = function (inp) {
        var f = inp.files[0];
        inp.value = '';
        if (!f) return;
        var prev = $('#vprev'),
          ileri = $('[data-vn]', vz),
          url = URL.createObjectURL(f);
        prev.hidden = false;
        prev.innerHTML =
          '<img src="' +
          url +
          '" alt="Seçilen fotoğraf"><div class="ad-prog"><i style="width:2%"></i></div><p class="vz-upmsg" id="vmsg">Yükleniyor… %0</p>';
        // yüklenirken sıradaki adıma geçilebilir, son düğme bitmesini bekler; buradan sonrası çıkılmış adımın kendi öğelerine yazar
        var msg = $('#vmsg'),
          act = $('#vact');
        function ilerlet(evet) {
          ileri.textContent = evet ? 'Sıradaki' : 'Sonra yüklerim';
          ileri.classList.toggle('ikincil', !evet);
        }
        act.hidden = true;
        ilerlet(true);
        P.taslagaYukle(d, s.key, f, function (fr) {
          var pc = Math.round(fr * 100);
          $('.ad-prog i', prev).style.width = pc + '%';
          msg.textContent = 'Yükleniyor… %' + pc;
        })
          .then(function (m) {
            if (!m) return;
            msg.innerHTML = ik('onay') + 'Yüklendi';
            msg.classList.add('is-ok');
            $('.ad-prog i', prev).style.width = '100%';
            act.hidden = false;
            toast('Yüklendi: ' + s.label, 'ok');
          })
          .catch(function (e) {
            prev.hidden = !!e.alinmaz; // dosyanın kendisi açılmıyorsa gösterilecek fotoğraf da yok
            msg.textContent = 'Yüklenemedi. Tekrar dene ya da sonra yükle.';
            msg.classList.add('is-hata');
            act.hidden = false;
            ilerlet(gorunecek(d, s.key).length);
            fail(e);
          });
      };
      $('#vcam').addEventListener('change', function () {
        pick(this);
      });
      $('#vgal').addEventListener('change', function () {
        pick(this);
      });
    } else if (st.t === 'puan') {
      vzFrame(
        p,
        d,
        steps,
        n,
        '<h1 class="vz-h">Puanla</h1>' + '<div class="ad-notlar">' + burgerAlan(d) + notRows(d, 'vz') + '</div>',
        '<div class="vz-canli"><div><small>Bizim puanımız</small><b data-total>' +
          toplamYazi(d) +
          '</b></div><p><span data-rank>' +
          siraYazi(d) +
          '</span><span class="ad-ben" data-ben>' +
          benYazi(d) +
          '</span></p></div>' +
          back +
          '<button type="button" class="dugme" data-vn>Sıradaki</button>'
      );
      bindNotes(vz, d, function () {
        if (!d.ziyaret_tarihi) d.ziyaret_tarihi = bugun();
        P.notDegisti();
        refreshTotals(vz, d);
      });
      $('[data-burger]', vz).addEventListener('input', function (e) {
        d.burger = e.target.value;
        d.touched.not = true;
        P.taslakDegisti();
      });
    } else {
      vzFrame(
        p,
        d,
        steps,
        n,
        '<h1 class="vz-h">Yorumunu yaz</h1>' +
          area('Bizim yorumumuz', 'notlar', d, 6) +
          area('Artılar', 'artilar', d, 3) +
          area('Eksiler', 'eksiler', d, 3),
        back + '<button type="button" class="dugme" data-vn>Özete geç</button>'
      );
      $$('[data-f]', vz).forEach(function (i) {
        i.addEventListener('input', function () {
          d[i.getAttribute('data-f')] = i.value;
          P.taslakDegisti();
        });
      });
    }
    $('[data-vn]', vz).addEventListener('click', function () {
      goStep(p, n + 1);
    });
    var bb = $('[data-vb]', vz);
    if (bb)
      bb.addEventListener('click', function () {
        goStep(p, n - 1);
      });
  }

  /* Son adım: buraya kadar yapılan her şey bu ekranın düğmesiyle birlikte kaydedilir. Yayındaki mekanda tek düğme vardır, durumu değişmez */
  function visitSummary(p, d, steps) {
    var miss = eksikler(d),
      yayinda = d.ilk.status === 'yayinda';
    var opt = S.ov.slots.filter(function (s) {
      return !s.required && !gorunecek(d, s.key).length;
    });
    vzFrame(
      p,
      d,
      steps,
      steps.length + 1,
      '<h1 class="vz-h">Ziyaret özeti</h1>' +
        totalBox(d) +
        (miss.length
          ? '<div class="vz-miss"><h2>Eksik kalan zorunlu içerik</h2><ul>' +
            miss
              .map(function (k) {
                var i = steps
                  .map(function (x) {
                    return x.t === 'slot' ? x.s.key : '';
                  })
                  .indexOf(k);
                return (
                  '<li><a href="#/ziyaret/' +
                  p.id +
                  '/' +
                  (i + 1) +
                  '">' +
                  esc(slot(k).label) +
                  '<span>Şimdi yükle</span></a></li>'
                );
              })
              .join('') +
            '</ul></div>'
          : '<p class="vz-allok">' + ik('onay') + 'Zorunlu içeriklerin hepsi yüklü.</p>') +
        (opt.length
          ? '<p class="ad-soluk ad-kucuk">İsteğe bağlı, yüklenmemiş: ' +
            opt
              .map(function (s) {
                return esc(s.label);
              })
              .join(', ') +
            '</p>'
          : '') +
        (!d.notlar.trim() ? '<p class="ad-soluk ad-kucuk">Yorum henüz yazılmadı.</p>' : '') +
        (ortBos(d)
          ? '<p class="ad-soluk ad-kucuk">' +
            bosUyari(d) +
            ' <a class="ad-link" href="#/ziyaret/' +
            p.id +
            '/' +
            (steps.length - 1) +
            '">Puanla</a></p>'
          : ''),
      yayinda
        ? '<button type="button" class="dugme" data-fin>Kaydet</button>'
        : '<button type="button" class="dugme ikincil" data-fin="taslak">Taslak olarak kaydet</button><button type="button" class="dugme" data-fin="yayinda">Yayınla</button>'
    );
    /* yayına girerken eksik fotoğraf ve boş kriter sorulur; bu ekran açıkken biten yükleme de sayılsın diye eksiklere yeniden bakılır */
    function sor() {
      var eksik = eksikler(d);
      if (d.status !== 'yayinda' || !(eksik.length || ortBos(d))) return true;
      var q = bosSoru(d, yayinda ? 'Yine de kaydet' : 'Yine de yayınla');
      if (eksik.length) {
        q.baslik = 'Zorunlu içerik eksik.';
        q.yazi =
          eksik.length +
          ' fotoğraf henüz yüklenmedi: ' +
          eksik
            .map(function (k) {
              return slot(k).label;
            })
            .join(', ') +
          '.' +
          (ortBos(d) ? ' ' + bosUyari(d) : '');
      }
      return Sor(q).then(function (c) {
        return c === 'evet';
      });
    }
    var govde = $('.vz-body', vz),
      basildi = false;
    /* süren yükleme bittiyse eksikler listesi eskimiştir */
    function yenile() {
      if (govde.isConnected && !basildi && eksikler(d).join() !== miss.join()) visitSummary(p, d, steps);
    }
    $$('[data-fin]', vz).forEach(function (b) {
      b.addEventListener('click', function () {
        if (basildi) return;
        basildi = true;
        var onceki = d.status;
        d.status = b.getAttribute('data-fin') || onceki;
        P.saveDraft(b, sor).then(function (r) {
          if (r) {
            location.hash = '#/mekan/' + p.id;
            return;
          }
          basildi = false;
          d.status = onceki;
          yenile();
        });
      });
    });
    if (d.suren.length) P.yuklemeler(d).then(yenile);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !vz.hidden && !$('dialog[open]')) $('[data-vx]', vz).click();
  });

  P.closeVisit = closeVisit;
  P.viewVisit = viewVisit;
})();
