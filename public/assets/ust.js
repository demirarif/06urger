/* 06urger üst çubuğu, dört sayfada ortak: kaydırınca küçülen logo, altındaki zemine göre renk değiştiren cam, menüde kayan
   kehribar iz, telefon menüsü ve alt bölümdeki iki katmanlı logo. Zemin, bölümlerin data-zemin özniteliğinden okunur.
   window.Ust.tazele(): zemin kaydırma olmadan değişince (ana sayfa sahnesi) çağrılır
   window.Ust.yereDon(bitti): içerik yerleşince çağrılır, yenilenen sayfayı kaldığı yere götürür */
(function () {
  'use strict';
  var d = document, kok = d.documentElement, ust = d.getElementById('ust'), logo = d.getElementById('logo'), menu = d.getElementById('menu'), md = d.getElementById('menu-dugme');
  if (!ust) return;
  var ana = d.body.getAttribute('data-sayfa') === 'ana', tema = d.querySelector('meta[name="theme-color"]'), RENK = { acik: '#F2F0EB', sahne: '#F2F0EB', mavi: '#0D4E92', lacivert: '#083866', kehribar: '#FFBE3D' }, bolge = [], bekle = false;
  function sinif(el, ad, var_) { if (el.classList.contains(ad) !== var_) el.classList.toggle(ad, var_); }

  /* ---------- zemin ---------- */
  function zemin(x, y) { for (var i = bolge.length - 1; i >= 0; i--) { var r = bolge[i].getBoundingClientRect(); if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return bolge[i].getAttribute('data-zemin'); } return null; }
  function koyu(z) { return z === 'mavi' || z === 'lacivert'; }
  function tazele() {
    bekle = false; bolge = d.querySelectorAll('[data-zemin]');
    var y = window.scrollY, H = window.innerHeight, camlar = d.querySelectorAll('[data-cam]'), oku = [], i, r, z, ilk;
    sinif(ust, 'toplu', y > (ana && !kok.classList.contains('duran-hal') ? 0.2 * H : 36));
    for (i = 0; i < camlar.length; i++) { r = camlar[i].getBoundingClientRect(); z = r.width ? zemin(r.left + r.width / 2, camlar[i] === logo ? r.bottom - 20 : camlar[i] === menu && menu.classList.contains('acik') ? r.top + 24 : r.top + r.height / 2) : null; oku.push(z); }
    ilk = zemin(window.innerWidth / 2, 1);
    for (i = 0; i < camlar.length; i++) if (oku[i]) sinif(camlar[i], 'koyu', koyu(oku[i]));
    cubukBoya(H);
    if (ilk && tema && tema.getAttribute('content') !== RENK[ilk]) { tema.setAttribute('content', RENK[ilk]); if (ana) kok.style.background = RENK[ilk]; }
  }
  /* kaydırma çubuğunun yatağı ekrandaki bölümlerin rengini alır, tutamağı da altındaki renge göre açılıp koyulaşır; yüzen çubuklarda (telefon, Mac) gerek yok */
  var cubuk = '', govde = d.body;
  function cubukBoya(H) {
    var W = kok.clientWidth, s = [0, H], a = [], i, r, g, z; if (window.innerWidth - W < 4) return;
    for (i = 0; i < bolge.length; i++) { r = bolge[i].getBoundingClientRect(); if (r.right < W - 2) continue; if (r.top > 0 && r.top < H) s.push(Math.round(r.top)); if (r.bottom > 0 && r.bottom < H) s.push(Math.round(r.bottom)); }
    s.sort(function (p, q) { return p - q; });
    for (i = 1; i < s.length; i++) if (s[i] > s[i - 1]) { z = zemin(W - 3, (s[i] + s[i - 1]) / 2); a.push((z === 'sahne' ? '#DAD9D5' : RENK[z] || RENK.acik) + ' ' + s[i - 1] + 'px ' + s[i] + 'px'); } // ilk ekranın kenarı kremden biraz koyudur
    g = 'linear-gradient(' + (a.length > 1 ? a : a.concat(a)).join(',') + ')'; if (g !== cubuk) govde.style.setProperty('--cubuk', cubuk = g);
    z = zemin(W - 3, (window.scrollY + H / 2) / kok.scrollHeight * H); z = koyu(z) ? 'mavi' : z === 'kehribar' ? z : 'acik'; if (govde.getAttribute('data-cubuk') !== z) govde.setAttribute('data-cubuk', z);
  }
  function iste() { if (!bekle) { bekle = true; requestAnimationFrame(tazele); } }
  window.addEventListener('scroll', iste, { passive: true }); window.addEventListener('resize', iste); window.addEventListener('load', iste);
  if (window.ResizeObserver) new ResizeObserver(iste).observe(govde); // liste ve yazılar sonradan yerleşip sayfayı uzatınca renkler yeniden ölçülür
  logo.addEventListener('transitionend', iste); // logo küçülürken altındaki zemin değişmiş olabilir

  /* ---------- yenilenince kaldığın yere dönme: liste ve sahne sonradan yerleştiği için tarayıcı kendi başına bulamıyor ---------- */
  function yerAdi() { return 'ust-yer ' + location.pathname + location.search; }
  var hedef = null; try { var gez = performance.getEntriesByType('navigation')[0], kayit = sessionStorage.getItem(yerAdi()); if (kayit && gez && gez.type !== 'navigate') hedef = Number(kayit); } catch (e) {}
  if (hedef != null) ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (o) { window.addEventListener(o, function () { hedef = null; }, { passive: true, once: true }); }); // ziyaretçi kendisi kaydırdıysa karışılmaz
  window.addEventListener('pagehide', function () { try { sessionStorage.setItem(yerAdi(), String(Math.round(window.scrollY))); } catch (e) {} });
  function yereDon(bitti) { if (hedef != null && Math.abs(window.scrollY - hedef) > 2) window.scrollTo({ top: hedef, left: 0, behavior: 'instant' }); if (bitti) hedef = null; }

  /* ---------- menüdeki iz: bulunduğun sayfada durur, üstüne geldiğin bağlantıya kayar ---------- */
  var iz = d.createElement('span'), yer = menu.querySelector('a[aria-current]'), simdi = null; iz.className = 'menu-iz hemen'; iz.setAttribute('aria-hidden', 'true'); menu.insertBefore(iz, menu.firstChild); menu.classList.add('izli');
  function izKoy(a, hemen) {
    if (simdi) simdi.classList.remove('ustunde'); var gizliydi = !iz.classList.contains('var'); simdi = a; sinif(iz, 'var', !!a); if (!a) return;
    a.classList.add('ustunde'); sinif(iz, 'hemen', !!hemen || gizliydi); iz.style.setProperty('--x', a.offsetLeft + 'px'); iz.style.setProperty('--w', a.offsetWidth + 'px');
    if (iz.classList.contains('hemen')) { iz.getBoundingClientRect(); if (!hemen) requestAnimationFrame(function () { iz.classList.remove('hemen'); }); }
  }
  function izYerine() { izKoy(yer); }
  menu.addEventListener('pointerover', function (e) { var a = e.target.closest('a'); if (a && e.pointerType === 'mouse' && a !== simdi) izKoy(a); });
  menu.addEventListener('pointerleave', izYerine);
  menu.addEventListener('focusin', function (e) { if (e.target.matches('a:focus-visible')) izKoy(e.target); }); menu.addEventListener('focusout', function (e) { if (!menu.contains(e.relatedTarget)) izYerine(); });
  /* sayfa değişince iz eski sayfadaki yerinden yenisine kayar */
  var eski = null, kayiyor = false; try { eski = JSON.parse(sessionStorage.getItem('ust-iz')); sessionStorage.removeItem('ust-iz'); } catch (e) {}
  window.addEventListener('pagehide', function () { try { if (yer && yer.offsetWidth) sessionStorage.setItem('ust-iz', JSON.stringify([yer.offsetLeft, yer.offsetWidth, Date.now()])); } catch (e) {} });
  izKoy(yer, true);
  if (yer && eski && Date.now() - eski[2] < 5000 && Math.abs(eski[0] - yer.offsetLeft) > 4) {
    kayiyor = true; iz.style.setProperty('--x', eski[0] + 'px'); iz.style.setProperty('--w', eski[1] + 'px');
    requestAnimationFrame(function () { requestAnimationFrame(function () { izKoy(simdi); setTimeout(function () { kayiyor = false; }, 600); }); });
  }
  if (d.fonts) d.fonts.ready.then(function () { izKoy(simdi, !kayiyor); }); window.addEventListener('resize', function () { izKoy(simdi, true); });

  /* ---------- telefon menüsü: düğmenin içinden açılan cam pencere ---------- */
  var acikY = 0;
  function menuAyar(ac) { sinif(menu, 'acik', ac); md.setAttribute('aria-expanded', String(ac)); md.querySelector('span').textContent = ac ? 'Kapat' : 'Menü'; acikY = window.scrollY; tazele(); }
  function menuAcik() { return menu.classList.contains('acik'); }
  md.addEventListener('click', function () { menuAyar(!menuAcik()); });
  d.addEventListener('pointerdown', function (e) { if (menuAcik() && !ust.contains(e.target)) menuAyar(false); });
  menu.addEventListener('click', function (e) { if (menuAcik() && e.target.closest('a')) menuAyar(false); });
  menu.addEventListener('focusout', function (e) { if (menuAcik() && e.relatedTarget && !ust.contains(e.relatedTarget)) menuAyar(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuAcik()) { menuAyar(false); md.focus(); } });
  window.addEventListener('scroll', function () { if (menuAcik() && Math.abs(window.scrollY - acikY) > 60) menuAyar(false); }, { passive: true });
  window.addEventListener('pageshow', function (e) { if (menuAcik()) menuAyar(false); if (e.persisted) izKoy(yer, true); }); // geri tuşuyla dönülünce menü açık, iz basılan bağlantıda kalmasın
  window.addEventListener('resize', function () { if (menuAcik() && window.innerWidth > 760) menuAyar(false); });

  /* ---------- alt bölümdeki logo: ışınlar arkada, kule önde; imleç gezdikçe derinliği görünür ---------- */
  var alt = d.querySelector('.alt'), al = alt && alt.querySelector('.alt-logo span'), hx = 0, hy = 0, x = 0, y = 0, donuyor = false;
  function don() { x += (hx - x) * 0.12; y += (hy - y) * 0.12; al.style.setProperty('--dx', x.toFixed(2) + 'deg'); al.style.setProperty('--dy', y.toFixed(2) + 'deg'); if (Math.abs(hx - x) + Math.abs(hy - y) > 0.02) requestAnimationFrame(don); else donuyor = false; }
  function egil(a, b) { hx = a; hy = b; if (!donuyor) { donuyor = true; requestAnimationFrame(don); } }
  if (al) {
    alt.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var r = al.getBoundingClientRect(), a = (e.clientX - r.left - r.width / 2) / window.innerWidth, b = (e.clientY - r.top - r.height / 2) / window.innerHeight; egil(Math.max(-14, Math.min(14, -b * 26)), Math.max(-18, Math.min(18, a * 34))); }, { passive: true });
    alt.addEventListener('pointerleave', function () { egil(0, 0); });
    if (window.matchMedia('(hover: none)').matches) window.addEventListener('scroll', function () { var r = al.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) egil(0, Math.max(-16, Math.min(16, (r.top + r.height / 2 - window.innerHeight * 0.55) / window.innerHeight * 44))); }, { passive: true }); // telefonda kaydırdıkça döner
  }

  tazele(); window.Ust = { tazele: tazele, yereDon: yereDon, menuKapat: function () { if (menuAcik()) menuAyar(false); } };
})();
