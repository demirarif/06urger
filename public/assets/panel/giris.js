/* Panele giriş: ilk kurulum, oturum açma, ilk şifreyi değiştirme, çıkış.
   @gerek panel/cekirdek panel/kabuk ortak/ortak */
(function () {
  'use strict';
  var P = Panel,
    app = P.app,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    logo = P.logo,
    adim = P.adim,
    toast = P.toast,
    api = P.api,
    fail = P.fail,
    loadOverview = P.loadOverview,
    renderShell = P.renderShell,
    route = P.route;

  function renderAuth(mode) {
    P.closeVisit(true);
    var setup = mode === 'setup';
    P.studyoKapat();
    app.className = 'ad-auth isinli';
    app.innerHTML =
      '<form class="ad-authcard cam" id="authform" autocomplete="on">' +
      '<div class="ad-authlogo">' +
      logo(48) +
      '</div>' +
      '<h1>' +
      (setup ? 'İlk kurulum' : 'Yönetim girişi') +
      '</h1>' +
      '<p class="ad-soluk">' +
      (setup
        ? 'İlk yönetici hesabını oluştur. Şifre en az 8 karakter olmalı.'
        : 'Mekan ekle, puanla, çekimleri yükle.') +
      '</p>' +
      '<label class="ad-field"><span>Kullanıcı adı</span><input name="username" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>' +
      '<label class="ad-field"><span>Şifre</span><input name="password" type="password" required minlength="' +
      (setup ? 8 : 1) +
      '" autocomplete="' +
      (setup ? 'new-password' : 'current-password') +
      '"></label>' +
      '<button class="dugme tam" type="submit">' +
      (setup ? 'Hesabı oluştur' : 'Giriş yap') +
      '</button>' +
      '<div class="ad-authalt">' +
      (setup ? '' : '<a class="ad-link" href="/misafir">Misafir kodum var</a>') +
      '<a class="ad-link" href="' +
      esc(S.site) +
      '/">Siteye dön</a></div>' +
      '</form>';
    $('#authform').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target,
        bitti = Ortak.mesgul($('[type=submit]', f), setup ? 'Oluşturuluyor' : 'Giriliyor');
      api('POST', '/api/admin/' + (setup ? 'setup' : 'login'), {
        username: f.username.value.trim(),
        password: f.password.value
      })
        .then(function (r) {
          S.user = r.user || { username: f.username.value.trim() };
          return gir();
        })
        .catch(function (e) {
          bitti();
          fail(e);
        });
    });
  }
  /* Oturum açıldıktan sonra: ilk şifreyle gelen önce kendi şifresini belirler */
  function gir() {
    if (S.user.sifre_degis) {
      renderSifre();
      return Promise.resolve();
    }
    if (S.kim !== S.user.username) {
      S.draft = null;
      S.draftId = null;
      S.dirty = false;
      S.kim = S.user.username;
    } // taslaktaki notlar başkasının olmasın
    return loadOverview().then(function () {
      renderShell();
      route();
    });
  }
  function renderSifre() {
    P.closeVisit(true);
    S.ov = null;
    P.studyoKapat();
    app.className = 'ad-auth isinli';
    app.innerHTML =
      '<form class="ad-authcard cam" id="sifreform"><div class="ad-authlogo">' +
      logo(48) +
      '</div><h1>Yeni şifreni belirle</h1>' +
      '<p class="ad-soluk">Merhaba ' +
      esc(adim()) +
      '. Sana verilen ilk şifre yalnızca bu giriş içindi.</p>' +
      '<input type="text" name="username" value="' +
      esc((S.user && S.user.username) || '') +
      '" autocomplete="username" hidden>' +
      '<label class="ad-field"><span>Yeni şifre</span><input name="yeni" type="password" required minlength="8" autocomplete="new-password"><small>En az 8 karakter.</small></label>' +
      '<label class="ad-field"><span>Yeni şifre, bir daha</span><input name="tekrar" type="password" required minlength="8" autocomplete="new-password"></label>' +
      '<button class="dugme tam" type="submit">Kaydet ve panele geç</button>' +
      '<div class="ad-authalt"><button type="button" class="ad-link" id="sifrecik">Çıkış yap</button></div></form>';
    $('#sifreform').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.yeni.value !== f.tekrar.value) {
        toast('İki şifre aynı değil.', 'hata');
        f.tekrar.focus();
        return;
      }
      api('POST', '/api/admin/password', { new: f.yeni.value })
        .then(function (r) {
          S.user = r.user || Object.assign({}, S.user, { sifre_degis: false });
          toast('Yeni şifren kaydedildi.', 'ok');
          return gir();
        })
        .catch(fail);
    });
    $('#sifrecik').addEventListener('click', cikis);
  }
  function cikis() {
    api('POST', '/api/admin/logout')
      .then(function () {
        S.user = null;
        S.ov = null;
        S.draft = null;
        S.dirty = false;
        S.lastHash = '';
        history.replaceState(null, '', '#/pano');
        renderAuth('login');
      })
      .catch(fail);
  }

  P.renderAuth = renderAuth;
  P.renderSifre = renderSifre;
  P.cikis = cikis;
  P.gir = gir;
})();
