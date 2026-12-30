/* Panel, ziyaret modu: mekandayken adım adım çekim, not ve yorum; tam ekran açılır (#vz).
   @gerek panel/cekirdek panel/puan panel/medya panel/kabuk panel/duzenle panel/sor ortak/ortak */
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
    placeMedia = P.placeMedia,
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
    KABUL = P.KABUL,
    upload = P.upload,
    makeDraft = P.makeDraft,
    area = P.area;

  function closeVisit(silent) {
    if (vz.hidden) return;
    vz.hidden = true;
    vz.innerHTML = '';
    document.body.classList.remove('vz-open');
    S.visit = null;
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
    if (!S.visit || S.visit.id !== p.id) {
      S.visit = { id: p.id, d: makeDraft(p), skipped: {}, saved: { puan: false, yorum: false } };
    }
    var steps = slotsOrdered()
      .map(function (s) {
        return { t: 'slot', s: s };
      })
      .concat([{ t: 'puan' }, { t: 'yorum' }]);
    var n = parseInt(step, 10);
    if (!(n >= 1)) {
      n = 1;
      for (var i = 0; i < steps.length; i++) {
        if (steps[i].t !== 'slot' || !placeMedia(p, steps[i].s.key).length) {
          n = i + 1;
          break;
        }
      }
    }
    if (n > steps.length) visitSummary(p, steps);
    else visitStep(p, steps, n);
  }
  function vzFrame(p, steps, n, body, foot) {
    var done = n > steps.length;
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
          var ok = st.t === 'slot' ? placeMedia(p, st.s.key).length > 0 : S.visit.saved[st.t];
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
  /* Düzenleme ekranında açık kalan taslak, ziyarette kaydedileni eski değerle ezmesin */
  function syncDraft(id, f) {
    if (S.draft && String(S.draft.id) === String(id)) Object.assign(S.draft, f);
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
      '<form class="vz-new" id="vnew"><label class="ad-field"><span>Listede yok mu? Yeni mekan oluştur</span><input name="name" placeholder="Mekan adı" required></label>' +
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

  function visitStep(p, steps, n) {
    var st = steps[n - 1],
      v = S.visit;
    var back = n > 1 ? '<button type="button" class="dugme ikincil" data-vb>Geri</button>' : '';
    if (st.t === 'slot') {
      var s = st.s,
        files = placeMedia(p, s.key),
        video = s.kind === 'video';
      vzFrame(
        p,
        steps,
        n,
        '<div class="vz-kicker"><span class="ad-kind">' +
          (video ? 'Video' : 'Fotoğraf') +
          '</span>' +
          (s.required
            ? '<span class="ad-badge ad-badge--eksik">Zorunlu</span>'
            : '<span class="ad-badge">İsteğe bağlı</span>') +
          (files.length ? '<span class="ad-badge ad-badge--ok">' + files.length + ' dosya yüklü</span>' : '') +
          '</div>' +
          '<h1 class="vz-h">' +
          esc(s.label) +
          '</h1>' +
          (s.hint ? '<p class="vz-hint">' + esc(s.hint) + '</p>' : '') +
          '<div class="vz-guide"><div class="vz-phone' +
          (video ? ' is-video' : '') +
          '" aria-hidden="true"><i class="vz-rec"></i><svg viewBox="0 0 64 48" width="56"><path d="M8 22c0-10 11-16 24-16s24 6 24 16z" fill="var(--kehribar)"/><rect x="6" y="24" width="52" height="8" rx="4" fill="var(--murekkep)"/><path d="M8 35h48c0 5-4 8-8 8H16c-4 0-8-3-8-8z" fill="var(--kehribar)"/></svg><em>' +
          (video ? '9:16 dikey' : '4:5 dikey') +
          '</em></div>' +
          '<ul class="vz-tips">' +
          (s.tips || [])
            .map(function (t, i) {
              return (
                '<li><label><input type="checkbox" id="tip' + i + '"><i></i><span>' + esc(t) + '</span></label></li>'
              );
            })
            .join('') +
          '</ul></div>' +
          '<div class="vz-preview" id="vprev" hidden></div>' +
          '<div class="vz-actions" id="vact">' +
          '<label class="dugme b"><input type="file" hidden id="vcam" accept="' +
          KABUL[s.kind] +
          '" capture="environment">' +
          ik('kamera') +
          '<span>' +
          (files.length ? 'Bir daha çek' : 'Şimdi çek') +
          '</span></label>' +
          '<label class="dugme ikincil b"><input type="file" hidden id="vgal" accept="' +
          KABUL[s.kind] +
          '">Galeriden seç</label></div>' +
          (files.length
            ? '<div class="ad-thumbs vz-thumbs">' +
              files
                .map(function (m) {
                  return (
                    '<figure class="ad-thumb">' +
                    (m.kind === 'video'
                      ? '<video src="' + esc(m.url) + '" preload="metadata" muted playsinline></video>'
                      : '<img src="' + esc(m.url) + '" alt="">') +
                    '</figure>'
                  );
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
          url = URL.createObjectURL(f);
        prev.hidden = false;
        prev.innerHTML =
          (video
            ? '<video src="' + url + '" controls muted playsinline></video>'
            : '<img src="' + url + '" alt="Seçilen dosya">') +
          '<div class="ad-prog"><i style="width:2%"></i></div><p class="vz-upmsg" id="vmsg">Yükleniyor… %0</p>';
        $('#vact').hidden = true;
        upload(p.id, s, f, function (fr) {
          var pc = Math.round(fr * 100);
          $('.ad-prog i', prev).style.width = pc + '%';
          var m = $('#vmsg');
          if (m) m.textContent = 'Yükleniyor… %' + pc;
        })
          .then(function () {
            return loadOverview();
          })
          .then(function () {
            if (!S.visit) return;
            var m = $('#vmsg');
            if (m) {
              m.innerHTML = ik('onay') + 'Yüklendi';
              m.classList.add('is-ok');
            }
            $('.ad-prog i', prev).style.width = '100%';
            $('#vact').hidden = false;
            var nb = $('[data-vn]', vz);
            nb.textContent = 'Sıradaki';
            nb.classList.remove('ikincil');
            toast('Yüklendi: ' + s.label, 'ok');
          })
          .catch(function (e) {
            var m = $('#vmsg');
            if (m) {
              m.textContent = 'Yüklenemedi. Tekrar dene ya da sonra yükle.';
              m.classList.add('is-hata');
            }
            var a = $('#vact');
            if (a) a.hidden = false;
            fail(e);
          });
      };
      $('#vcam').addEventListener('change', function () {
        pick(this);
      });
      $('#vgal').addEventListener('change', function () {
        pick(this);
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        if (!placeMedia(place(p.id), s.key).length) v.skipped[s.key] = true;
        goStep(p, n + 1);
      });
    } else if (st.t === 'puan') {
      vzFrame(
        p,
        steps,
        n,
        '<h1 class="vz-h">Puanla</h1><p class="vz-hint">Her kritere 100 üzerinden not ver. Oranlar farklı, toplam kendiliğinden hesaplanır.</p>' +
          '<div class="ad-notlar">' +
          burgerAlan(v.d) +
          notRows(v.d, 'vz') +
          '</div>',
        '<div class="vz-canli"><div><small>Bizim puanımız</small><b data-total>' +
          toplamYazi(v.d) +
          '</b></div><p><span data-rank>' +
          siraYazi(v.d) +
          '</span><span class="ad-ben" data-ben>' +
          benYazi(v.d) +
          '</span></p></div>' +
          back +
          '<button type="button" class="dugme" data-vn>Kaydet, sıradaki</button>'
      );
      bindNotes(vz, v.d, function () {
        refreshTotals(vz, v.d);
      });
      $('[data-burger]', vz).addEventListener('input', function (e) {
        v.d.burger = e.target.value;
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        if (!notVar(v.d) && !p.tadim) {
          toast('Not vermedin, puan değişmedi.');
          goStep(p, n + 1);
          return;
        }
        if (p.status === 'yayinda' && ortBos(v.d))
          Sor(bosSoru(v.d, 'Yine de kaydet')).then(function (c) {
            if (c === 'evet') kaydet();
          });
        else kaydet();
      });
      var kaydet = function () {
        var body = { tadim: notVar(v.d) ? v.d.tadim : null, burger: v.d.burger.trim(), kaynak: 'tadim' };
        if (!v.d.ziyaret_tarihi) body.ziyaret_tarihi = bugun();
        api('PUT', '/api/admin/places/' + p.id, body)
          .then(function () {
            v.saved.puan = true;
            syncDraft(p.id, { tadim: Object.assign({}, v.d.tadim), burger: v.d.burger, kaynak: 'tadim' });
            return loadOverview();
          })
          .then(function () {
            toast('Puan kaydedildi.', 'ok');
            goStep(p, n + 1);
          })
          .catch(fail);
      };
    } else {
      vzFrame(
        p,
        steps,
        n,
        '<h1 class="vz-h">Yorumunu yaz</h1><p class="vz-hint">Sıcağı sıcağına yaz; sonra editörden düzeltebilirsin.</p>' +
          area('Bizim yorumumuz', 'notlar', v.d, 6) +
          area('Artılar', 'artilar', v.d, 3, 'Maddeleri noktalı virgülle ayır') +
          area('Eksiler', 'eksiler', v.d, 3, 'Maddeleri noktalı virgülle ayır'),
        back + '<button type="button" class="dugme" data-vn>Kaydet, özete geç</button>'
      );
      $$('[data-f]', vz).forEach(function (i) {
        i.addEventListener('input', function () {
          v.d[i.getAttribute('data-f')] = i.value;
        });
      });
      $('[data-vn]', vz).addEventListener('click', function () {
        api('PUT', '/api/admin/places/' + p.id, {
          notlar: v.d.notlar.trim(),
          artilar: v.d.artilar.trim(),
          eksiler: v.d.eksiler.trim()
        })
          .then(function () {
            v.saved.yorum = true;
            syncDraft(p.id, { notlar: v.d.notlar, artilar: v.d.artilar, eksiler: v.d.eksiler });
            return loadOverview();
          })
          .then(function () {
            toast('Yorum kaydedildi.', 'ok');
            goStep(p, n + 1);
          })
          .catch(fail);
      });
    }
    var bb = $('[data-vb]', vz);
    if (bb)
      bb.addEventListener('click', function () {
        goStep(p, n - 1);
      });
  }

  function visitSummary(p, steps) {
    var v = S.visit,
      miss = missing(p);
    var opt = S.ov.slots.filter(function (s) {
      return !s.required && !placeMedia(p, s.key).length;
    });
    var kayit = makeDraft(p); // yayına giden, kaydedilmiş notlardır
    vzFrame(
      p,
      steps,
      steps.length + 1,
      '<h1 class="vz-h">Ziyaret özeti</h1>' +
        totalBox(kayit) +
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
        (!String(v.d.notlar || '').trim() ? '<p class="ad-soluk ad-kucuk">Yorum henüz yazılmadı.</p>' : '') +
        (ortBos(kayit)
          ? '<p class="ad-soluk ad-kucuk">' +
            bosUyari(kayit) +
            ' <a class="ad-link" href="#/ziyaret/' +
            p.id +
            '/' +
            (steps.length - 1) +
            '">Puanla</a></p>'
          : ''),
      '<button type="button" class="dugme ikincil" data-fin="taslak">Taslak olarak bırak</button><button type="button" class="dugme" data-fin="yayinda">Yayınla</button>'
    );
    $$('[data-fin]', vz).forEach(function (b) {
      b.addEventListener('click', function () {
        var st = b.getAttribute('data-fin');
        if (st !== 'yayinda' || !(miss.length || ortBos(kayit))) {
          bitir(st);
          return;
        }
        var q = bosSoru(kayit, 'Yine de yayınla');
        if (miss.length) {
          q.baslik = 'Zorunlu içerik eksik.';
          q.yazi =
            miss.length +
            ' dosya henüz yüklenmedi: ' +
            miss
              .map(function (k) {
                return slot(k).label;
              })
              .join(', ') +
            '.' +
            (ortBos(kayit) ? ' ' + bosUyari(kayit) : '');
        }
        Sor(q).then(function (c) {
          if (c === 'evet') bitir(st);
        });
      });
    });
    function bitir(st) {
      api('PUT', '/api/admin/places/' + p.id, { status: st })
        .then(loadOverview)
        .then(function () {
          toast(st === 'yayinda' ? 'Yayında. Liste güncellendi.' : 'Taslak olarak bırakıldı.', 'ok');
          S.draft = null;
          S.dirty = false;
          location.hash = '#/mekan/' + p.id;
        })
        .catch(fail);
    }
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !vz.hidden && !$('dialog[open]')) {
      if (S.visit) location.hash = '#/mekan/' + S.visit.id;
      else closeVisit();
    }
  });

  P.closeVisit = closeVisit;
  P.viewVisit = viewVisit;
})();
