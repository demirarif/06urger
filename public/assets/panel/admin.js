/* 06urger yönetim paneli, başlangıç: oturumu sorar, giriş ekranını ya da paneli açar. Klasik betik, bağımlılık yok.
   @gerek panel/sor panel/cekirdek panel/puan panel/medya panel/konum panel/logo panel/kabuk panel/giris panel/pano panel/onay panel/mekanlar panel/duzenle panel/cekim panel/paylas panel/ayarlar panel/misafirler panel/ziyaret */
(function () {
  'use strict';
  var P = Panel,
    app = P.app,
    S = P.S,
    esc = P.esc,
    $ = P.$,
    api = P.api;

  api('GET', '/api/admin/state')
    .then(function (st) {
      S.site = st.site || '';
      if (window.Brand) Brand.hal(st.logo);
      if (st.setup_needed) {
        P.renderAuth('setup');
        return;
      }
      if (!st.user) {
        P.renderAuth('login');
        return;
      }
      S.user = st.user;
      return P.gir();
    })
    .catch(function (e) {
      if (S.user === null && $('#authform')) return;
      P.studyoKapat();
      app.className = 'ad-auth isinli';
      app.innerHTML =
        '<div class="ad-authcard cam"><h1>Panel yüklenemedi</h1><p class="ad-soluk">' +
        esc(e.message) +
        '</p><button class="dugme" type="button" onclick="location.reload()">Tekrar dene</button></div>';
    });
})();
