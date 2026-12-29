/* Panel, Ayarlar ekranı.
   @gerek panel/cekirdek panel/kabuk */
(function () {
  'use strict';
  var P = Panel,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    $$ = P.$$,
    sahip = P.sahip,
    adim = P.adim,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    main = P.main,
    head = P.head;

  function viewSettings() {
    var st = S.ov.settings;
    var m = main(
      head('Ayarlar', 'Oturum: ' + esc(adim())) +
        '<form class="ad-card ad-form" id="f-set"><h2>Site</h2><label class="ad-field"><span>Instagram kullanıcı adı</span><input name="instagram" value="' +
        esc(st.instagram) +
        '" placeholder="06urger" autocapitalize="none"><small>Başında @ olmadan yaz. Paylaşım kartlarında görünür.</small></label>' +
        '<button class="ad-btn ad-btn--ana" type="submit">Kaydet</button></form>' +
        '<div class="ad-card ad-form"><h2 id="logo-ad">Logo</h2><div class="ad-logolar" id="logolar" role="group" aria-labelledby="logo-ad">' +
        [
          ['cizim', 'Çizim'],
          ['gercek', 'Gerçek görüntülü']
        ]
          .map(function (x) {
            return (
              '<button type="button" data-hal="' +
              x[0] +
              '" aria-pressed="' +
              (st.logo === x[0]) +
              '">' +
              Brand.logo({ koyu: true, hal: x[0] }) +
              '<span>' +
              x[1] +
              '</span></button>'
            );
          })
          .join('') +
        '</div><small>Sitede, panelde ve misafir sayfasında görünür. Paylaşım görselinde ayrıca seçebilirsin.</small></div>' +
        '<form class="ad-card ad-form" id="f-pass"><h2>Şifre değiştir</h2><input type="text" name="username" value="' +
        esc(S.user.username || '') +
        '" autocomplete="username" hidden><label class="ad-field"><span>Mevcut şifre</span><input name="current" type="password" required autocomplete="current-password"></label>' +
        '<label class="ad-field"><span>Yeni şifre</span><input name="new" type="password" required minlength="8" autocomplete="new-password"><small>En az 8 karakter.</small></label>' +
        '<button class="ad-btn" type="submit">Şifreyi değiştir</button></form>' +
        (sahip()
          ? '<form class="ad-card ad-form" id="f-user"><h2>Ekip üyesi ekle</h2><ul class="ad-users" id="users"></ul><label class="ad-field"><span>Adı</span><input name="ad" required maxlength="40" autocomplete="off"></label><label class="ad-field"><span>Kullanıcı adı</span><input name="username" required autocapitalize="none" autocomplete="off"></label>' +
            '<label class="ad-field"><span>İlk şifre</span><input name="password" type="text" required minlength="8" autocapitalize="none" autocomplete="off"><small>En az 8 karakter. İlk girişte şifresini kendisi değiştirir.</small></label>' +
            '<button class="ad-btn" type="submit">Üye ekle</button></form>'
          : '') +
        '<div class="ad-card ad-form"><h2>Oturum</h2><button class="ad-btn ad-btn--tehlike" type="button" id="logout">Çıkış yap</button></div>'
    );
    function users() {
      api('GET', '/api/admin/users')
        .then(function (r) {
          var u = $('#users');
          if (!u) return;
          u.innerHTML = (r.users || [])
            .map(function (x) {
              return '<li>' + esc(x.ad || x.username) + '</li>';
            })
            .join('');
        })
        .catch(function () {});
    }
    if (sahip()) users();
    $('#f-set', m).addEventListener('submit', function (e) {
      e.preventDefault();
      api('PUT', '/api/admin/settings', { instagram: e.target.instagram.value.trim().replace(/^@/, '') })
        .then(function (r) {
          if (r.settings) S.ov.settings = r.settings;
          toast('Ayarlar kaydedildi.', 'ok');
        })
        .catch(fail);
    });
    $('#logolar', m).addEventListener('click', function (e) {
      // basınca kaydeder
      var b = e.target.closest('button'),
        hal = b && b.getAttribute('data-hal');
      if (!hal || hal === S.ov.settings.logo) return;
      api('PUT', '/api/admin/settings', { logo: hal })
        .then(function (r) {
          S.ov.settings = r.settings;
          Brand.hal(hal);
          $('.ad-side .am-ic').src = '/assets/logo/06-' + hal + '.webp';
          $$('#logolar button').forEach(function (x) {
            x.setAttribute('aria-pressed', String(x.getAttribute('data-hal') === hal));
          });
          toast('Logo değişti.', 'ok');
        })
        .catch(fail);
    });
    $('#f-pass', m).addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.new.value.length < 8) {
        toast('Yeni şifre en az 8 karakter olmalı.', 'hata');
        return;
      }
      api('POST', '/api/admin/password', { current: f.current.value, new: f.new.value })
        .then(function () {
          f.reset();
          toast('Şifre değişti.', 'ok');
        })
        .catch(fail);
    });
    if (sahip())
      $('#f-user', m).addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        api('POST', '/api/admin/users', {
          username: f.username.value.trim(),
          password: f.password.value,
          ad: f.ad.value.trim()
        })
          .then(function () {
            f.reset();
            toast('Ekip üyesi eklendi.', 'ok');
            users();
          })
          .catch(fail);
      });
    $('#logout', m).addEventListener('click', P.cikis);
  }

  P.viewSettings = viewSettings;
})();
