/* 06urger iç sayfaları: <body data-sayfa> hangisiyse o bölüm çalışır. Veri: GET /api/public/benchmark
   benchmark: /benchmark, /benchmark?sira=<liste>, /m/<mekan> (detay açık gelir)
   harita: /harita, /harita?yer=<mekan>&sube=<n>
   yontem: /nasil-puanliyoruz */
(function () {
  'use strict';
  var D = null, sira = 'genel', arama = '', acik = null, oncekiOdak = null, harita = null, kapanma = 0, SAYFA = document.body.getAttribute('data-sayfa'), BASLIK = document.title;
  function $(i) { return document.getElementById(i); }
  function sinir(x, a, b) { return x < a ? a : x > b ? b : x; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sayi(n) { return n == null || isNaN(n) ? '' : Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function kisa(n) { return Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 }); }
  function tam(n) { return Number(n || 0).toLocaleString('tr-TR'); }
  function sade(s) { return String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’'`]/g, ''); }
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function tarih(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s || ''); return m ? (m[3] ? Number(m[3]) + ' ' : '') + AYLAR[Number(m[2]) - 1] + ' ' + m[1] : ''; }
  function maddeler(s) { return String(s || '').split(';').map(function (x) { x = x.trim(); return x.charAt(0).toLocaleUpperCase('tr-TR') + x.slice(1); }).filter(Boolean); }
  function guvenli(u) { return /^https?:\/\//i.test(u || '') || /^\/uploads\//.test(u || '') ? u : ''; }
  function kriter(k) { return D.criteria.filter(function (c) { return c.key === k; })[0] || null; }
  function bul(slug) { return D ? D.places.filter(function (p) { return p.slug === slug; })[0] || null : null; }
  function skor(p, k) { return Number(p.scores && p.scores[k]) || 0; }
  function katPuan(p, k) { var s = p.kat || p.scores; return Number(s && s[k]) || 0; } // kategori listelerinin değeri; tadılmış mekanda sunucu notlardan çevirir
  function tadildi(p) { return !!(p.kaynak === 'tadim' && p.tadim && D.tadim); }
  /* mekanın altı burger katmanı: [{ k: katman anahtarı, ad, puan, max }]; cards.js'te aynısı var */
  function dilimler(D, p) {
    if (p.kaynak === 'tadim' && p.tadim && D.tadim) {
      var g = {}, out = [];
      D.tadim.forEach(function (c) {
        var d = g[c.katman];
        if (!d) { d = g[c.katman] = { k: c.katman, ad: c.grup || c.label, puan: 0, max: 0 }; out.push(d); }
        d.puan += (Number(p.tadim[c.key]) || 0) * c.max / 10; d.max += c.max;
      });
      return out;
    }
    return D.criteria.map(function (c) { return { k: c.key, ad: c.label, puan: skor(p, c.key), max: c.max }; });
  }
  function bildir(m) { var t = document.createElement('div'); t.className = 'bildirim'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800); }

  /* ---------- kategoriler ---------- */
  // smash ve fiyat puan kriteri değil: smash menüye, fiyat okunan yorumlara bakar; 100 puana katılmazlar
  var KAT = { genel: 'En iyi hamburgerci', burger: 'En iyi hamburger', ozgunluk: 'En özgün', smash: 'En iyi smash', fiyat: 'En iyi fiyat performans', et: 'En iyi et', denge: 'En dengeli', memnuniyet: 'En istikrarlı', liste: 'En çok önerilen', hacim: 'En çok yorumlanan' };
  var FIYAT_ESIK = 10;
  var DOKU = { et: 0, denge: 1, ozgunluk: 2, memnuniyet: 3, liste: 4, hacim: 5 };
  function doku(k, i) { return DOKU[k] != null ? DOKU[k] : i % 6; }
  function fiyatSay(p) { return p.fiyat ? (Number(p.fiyat.iyi) || 0) + (Number(p.fiyat.kotu) || 0) : 0; }
  function katVar(k) { return k === 'genel' || k === 'burger' || (k === 'smash' ? D.places.some(function (p) { return p.smash; }) : k === 'fiyat' ? D.places.some(fiyatSay) : !!kriter(k)); }
  function katlar() { return Object.keys(KAT).concat(D.criteria.map(function (c) { return c.key; }).filter(function (k) { return !KAT[k]; })).filter(katVar); }
  function sekmeler() {
    $('sekmeler').innerHTML = katlar().map(function (key) {
      var c = kriter(key); return '<button type="button" class="sekme" data-sira="' + esc(key) + '" aria-pressed="' + (key === sira) + '">' + (c ? '<i class="doku" style="--n:' + doku(key, D.criteria.indexOf(c)) + '"></i>' : '') + esc(KAT[key] || c.short || c.label) + '</button>';
    }).join('');
    kaydir(false); sekmeOk();
  }
  function kaydir(yumusak) { var s = $('sekmeler'), b = s.querySelector('[aria-pressed="true"]'); if (b && s.scrollWidth > s.clientWidth) s.scrollTo({ left: b.offsetLeft - 60, behavior: yumusak ? 'smooth' : 'auto' }); }
  function sekmeOk() { var s = $('sekmeler'); $('sekme-ok').hidden = s.scrollWidth - s.clientWidth - s.scrollLeft < 8; } // dar ekranda sağda düğme kaldıysa ok görünür
  /* sayıya iyelik eki: 14’ü, 6’sı, 20’si, 90’ı */
  function ekli(n) {
    var e = n % 10 ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10] : n % 100 ? ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n % 100 / 10] : n % 1000 ? 'ü' : n ? 'i' : 'ı';
    return tam(n) + '’' + e;
  }
  function fiyatYaz(p) { // “15 yorumun 14’ü olumlu”
    var n = fiyatSay(p), iyi = n ? Number(p.fiyat.iyi) || 0 : 0;
    return !n ? '' : n === 1 ? '1 yorum var, ' + (iyi ? 'olumlu' : 'olumsuz') : tam(n) + ' yorumun ' + (iyi ? ekli(iyi) + ' olumlu' : 'hiçbiri olumlu değil');
  }
  var AI = '<small class="et-ai">AI</small>';
  /* bu listede mekanın puanı yapay zekadan mı geliyor; istikrar ve tavsiye tadımla değişmez, fiyat ve yorum sayısı zaten sayımdır */
  function aiMi(p) { return sira === 'memnuniyet' || sira === 'liste' || (sira !== 'fiyat' && sira !== 'hacim' && !tadildi(p)); }
  function burgerler() { return (D.burgerler || []).filter(function (b) { return bul(b.slug); }); }
  function not() {
    var k = kriter(sira), h, ai = sira === 'liste' ? 'Listelerin ve tavsiyelerin analizi.' : sira === 'memnuniyet' ? 'Google yorumlarının analizi.' : 'Google yorumlarının analizi, biz tadınca değişecek.';
    $('kat').hidden = sira === 'burger' && !burgerler().length; $('b-paylas').hidden = sira === 'burger';
    $('kat-ai').hidden = sira === 'fiyat' || sira === 'hacim' || sira === 'burger'; $('kat-ai').innerHTML = AI + ' ' + ai + ' <a href="/nasil-puanliyoruz#ai" data-neye="ai" aria-label="AI neye göre puanladı?"><span class="ny-i" aria-hidden="true">i</span></a>';
    if (sira === 'burger') h = 'Mekanlarda yediğimiz hamburgerler, verdiğimiz puana göre.';
    else if (sira === 'smash') h = 'Menüsünde smash burger olan ' + sirala().length + ' mekan, genel puana göre.';
    else if (sira === 'fiyat') h = 'İncelediğimiz Google yorumlarının en az ' + FIYAT_ESIK + '’unda fiyatından söz edilen ' + sirala().filter(function (x) { return !x.az; }).length + ' mekan, memnun olanların oranına göre.';
    else if (!k) h = '<strong>Genel sıralama, 100 puan.</strong> <span>Altı kriterin toplamı.</span>';
    else if (sira === 'hacim') h = '<strong>' + esc(k.label) + ', ' + esc(k.max) + ' puan.</strong> <span>Google’daki yorum sayısına göre sıralı.</span>';
    else h = '<strong>' + esc(k.label) + ', ' + esc(k.max) + ' puan.</strong> <span>' + esc(k.desc || '') + '</span>';
    $('kat-not').innerHTML = h; $('b-paylas').textContent = 'Listeyi paylaş';
  }
  /* sıralama: her mekan için değer, çubuk oranı ve sıra numarası */
  function sirala() {
    var k = kriter(sira), hacim = sira === 'hacim', l;
    if (sira === 'fiyat') {
      l = D.places.map(function (p) { var n = fiyatSay(p), v = n ? (Number(p.fiyat.iyi) || 0) / n : 0, az = n < FIYAT_ESIK; return { p: p, n: n, v: v, az: az, no: null, yaz: az ? '' : '%' + Math.round(v * 100) }; });
      l.sort(function (a, b) { return a.az - b.az || (a.az ? 0 : b.v - a.v) || b.n - a.n || b.p.total - a.p.total; });
      l.forEach(function (x, i) { var o = l[i - 1]; if (!x.az) x.no = o && o.v === x.v && o.n === x.n && o.p.total === x.p.total ? o.no : i + 1; });
      return l;
    }
    if (sira === 'smash') {
      l = D.places.filter(function (p) { return p.smash; }).map(function (p) { return { p: p, v: p.total, yaz: sayi(p.total) }; });
      l.sort(function (a, b) { return b.v - a.v || (a.p.rank || 999) - (b.p.rank || 999); });
      l.forEach(function (x, i) { x.no = i && l[i - 1].v === x.v ? l[i - 1].no : i + 1; });
      return l;
    }
    if (!k) return D.places.map(function (p) { return { p: p, v: p.total, no: p.rank, yaz: sayi(p.total) }; });
    l = D.places.map(function (p) { var y = p.google && p.google.reviews; return hacim ? { p: p, v: y || 0, yaz: y ? tam(y) : '0' } : { p: p, v: Math.round(katPuan(p, k.key) * 10) / 10, yaz: sayi(katPuan(p, k.key)) }; });
    l.sort(function (a, b) { return b.v - a.v || (a.p.rank || 999) - (b.p.rank || 999); });
    l.forEach(function (x, i) { x.no = i && l[i - 1].v === x.v ? l[i - 1].no : i + 1; });
    return l;
  }

  /* ---------- liste ---------- */
  var satirlar = {}, olcek = document.createElement('canvas').getContext('2d');
  function kurSatirlar() {
    var ol = $('satirlar'); ol.innerHTML = '';
    D.places.forEach(function (p, i) {
      var li = document.createElement('li'), g = p.google, dl = {}; dilimler(D, p).forEach(function (d) { dl[d.k] = d; }); li.className = 'satir';
      li.innerHTML = '<a href="/m/' + encodeURIComponent(p.slug) + '" data-slug="' + esc(p.slug) + '"><span class="s-no"></span><strong class="s-ad">' + esc(p.name) + (tadildi(p) ? ' <em class="s-tat">Tattık</em>' : '') + (p.semt ? '<small>' + esc(p.semt) + '</small>' : '') + '</strong><span class="s-cubuk" aria-hidden="true">' +
        D.criteria.map(function (c, n) { return '<i class="doku" data-k="' + esc(c.key) + '" style="--n:' + doku(c.key, n) + ';--k:' + (i % 7) + '"></i>'; }).join('') + '<i class="f-cubuk" data-k="fiyat"></i></span>' +
        '<span class="s-g s-f">' + (fiyatYaz(p) || 'Fiyat yorumu yok') + '</span><span class="s-g">' + (g && g.rating ? '<em>Google </em>' + sayi(g.rating) + (g.reviews != null ? ' <small>' + tam(g.reviews) + ' yorum</small>' : '') : '') + '</span><small class="et-ai">AI</small><b class="s-puan"></b></a>';
      satirlar[p.slug] = { li: li, p: p, dl: dl, no: li.querySelector('.s-no'), ad: li.querySelector('.s-ad'), puan: li.querySelector('.s-puan'), ai: li.querySelector('.et-ai'), cubuk: li.querySelectorAll('.s-cubuk i') };
    });
  }
  function dizBurger() { // tek tek hamburgerler: ad büyük, altında mekan
    var ol = $('satirlar'), L = burgerler(), q = sade(arama.trim()), h = '', no = 0, W = window.innerWidth, dar = W <= 900, ust = dar ? sinir(W * 0.094, 30, 56) : sinir(W * 0.037, 40, 68), alt = dar ? 24 : 28, en = L.length ? L[0].puan : 0, az = L.length ? L[L.length - 1].puan : 0; olcek.font = '400 100px Gloock';
    ol.classList.remove('fiyat'); if (!L.length) { ol.innerHTML = '<li class="bos">Bu liste henüz boş.<br><small>Mekanlarda yediğimiz hamburgerleri tek tek puanladıkça dolacak.</small></li>'; return; }
    L.forEach(function (b, i) {
      if (!i || L[i - 1].puan !== b.puan) no = i + 1; if (q && sade(b.ad + ' ' + b.place).indexOf(q) < 0) return;
      var yer = W - (dar ? 185 : 330), boy = Math.min(alt + (ust - alt) * Math.pow((b.puan - az) / Math.max(en - az, 0.001), 2), yer / olcek.measureText(b.ad).width * 98);
      h += '<li class="satir tek" style="--b:' + Math.max(boy, dar ? 23 : 28).toFixed(1) + 'px"><a href="/m/' + encodeURIComponent(b.slug) + '" data-slug="' + esc(b.slug) + '" aria-label="' + no + '. ' + esc(b.ad) + ', ' + esc(b.place) + ', ' + sayi(b.puan) + ' puan"><span class="s-no">' + no + '</span><strong class="s-ad">' + esc(b.ad) + '<small>' + esc(b.place) + '</small></strong><b class="s-puan">' + sayi(b.puan) + '</b></a></li>';
    });
    ol.innerHTML = h || '<li class="bos">“' + esc(arama.trim()) + '” için sonuç yok.</li>';
  }
  function diz(hareket) {
    if (sira === 'burger') { dizBurger(); return; }
    var ol = $('satirlar'), L = sirala(), k = kriter(sira), q = sade(arama.trim()), eski = {}, H = window.innerHeight, gor = 0, S = L.filter(function (x) { return !x.az; }), enCok = S.length ? S[0].v : 1, enAz = S.length ? S[S.length - 1].v : 0, fiyat = sira === 'fiyat', azBas = null;
    ol.classList.toggle('fiyat', fiyat);
    if (hareket) L.forEach(function (x) { var s = satirlar[x.p.slug]; if (s.li.parentNode && !s.li.hidden) eski[x.p.slug] = s.li.getBoundingClientRect().top; });
    var f = document.createDocumentFragment();
    L.forEach(function (x) {
      var s = satirlar[x.p.slug], t = Math.pow(sinir((x.v - enAz) / Math.max(enCok - enAz, 0.001), 0, 1), sira === 'hacim' ? 0.9 : 2);
      s.t = x.az ? 0 : t; s.ai.hidden = !aiMi(x.p); s.li.classList.toggle('az', !!x.az); s.li.hidden = !!q && sade(x.p.name + ' ' + (x.p.semt || '') + ' ' + (x.p.etiket || '')).indexOf(q) < 0; if (!s.li.hidden) gor++;
      s.no.textContent = x.no == null ? '' : x.no; s.puan.textContent = x.yaz; s.li.firstChild.setAttribute('aria-label', (x.no ? x.no + '. ' : '') + x.p.name + (tadildi(x.p) ? ', tattık, ' : ', ') + (fiyat ? (x.az ? 'sırasız, ' : 'yüzde ' + Math.round(x.v * 100) + ', ') + (x.n ? 'fiyattan söz eden ' : '') + (fiyatYaz(x.p) || 'fiyat yorumu yok') : x.yaz + (sira === 'hacim' ? ' yorum' : ' puan') + (aiMi(x.p) ? ', AI analizi' : '')));
      Array.prototype.forEach.call(s.cubuk, function (b) {
        var key = b.getAttribute('data-k'), d = s.dl[key], v = k ? katPuan(x.p, key) : d ? d.puan : 0, o = fiyat ? (key === 'fiyat' && !x.az ? x.v * 100 : 0) : !k ? v : key !== sira ? 0 : sira === 'hacim' ? x.v / enCok * 100 : v / k.max * 100; b.style.setProperty('--o', sinir(o, 0, 100).toFixed(2) + '%'); b.style.boxShadow = o < 0.4 ? 'none' : '';
        if (key !== 'fiyat') b.title = k ? k.label + (sira === 'hacim' ? '' : ': ' + sayi(v) + ' / ' + k.max) : d ? d.ad + ': ' + sayi(d.puan) + ' / ' + d.max : '';
      });
      if (x.az && !s.li.hidden && !azBas) { azBas = document.createElement('li'); azBas.className = 'az-bas'; azBas.innerHTML = '<h2>Fiyat yorumu ' + FIYAT_ESIK + '’dan az, sıralamaya girmedi</h2>'; f.appendChild(azBas); }
      f.appendChild(s.li);
    });
    ol.innerHTML = ''; if (!gor) { var bos = document.createElement('li'); bos.className = 'bos'; bos.textContent = '“' + arama.trim() + '” ' + (sira === 'smash' ? 'smash listesinde yok.' : 'için sonuç yok.'); f.appendChild(bos); } ol.appendChild(f); boy();
    if (hareket) L.forEach(function (x) {
      var li = satirlar[x.p.slug].li; if (li.hidden || eski[x.p.slug] == null) return; var y = li.getBoundingClientRect().top, d = sinir(eski[x.p.slug] - y, -H, H); if (!d || (y > H * 1.1 && y + d > H * 1.1)) return;
      li.style.transition = 'none'; li.style.transform = 'translateY(' + d + 'px)'; li.getBoundingClientRect(); li.style.transition = 'transform .65s cubic-bezier(.16,1,.3,1)'; li.style.transform = '';
      setTimeout(function () { li.style.transition = ''; }, 700);
    });
  }
  function boy() {
    if (sira === 'burger') { dizBurger(); return; } // ad boyu: puana göre, ama sütununa sığacak kadar
    var dar = window.innerWidth <= 900, W = window.innerWidth, ust = dar ? sinir(W * 0.103, 34, 62) : sinir(W * 0.041, 42, 76), alt = dar ? 21 : 22, en = 0; olcek.font = '400 100px Gloock';
    Object.keys(satirlar).forEach(function (k) { var s = satirlar[k]; s.yer = s.li.hidden ? 0 : s.ad.clientWidth; if (!en) en = s.yer; }); // dar ekranda puanın genişliği satırdan satıra değişir
    Object.keys(satirlar).forEach(function (k) { var s = satirlar[k], b = alt + (ust - alt) * (s.t || 0); if (!s.en) s.en = olcek.measureText(s.p.name).width; if (en) b = Math.min(b, ((s.yer || en) - (tadildi(s.p) ? 84 : 0)) / s.en * 100 * 0.985); s.li.style.setProperty('--b', b.toFixed(1) + 'px'); });
  }
  function secKat(k) {
    if (k === sira) return; sira = k; Array.prototype.forEach.call($('sekmeler').children, function (b) { var a = b.getAttribute('data-sira') === k; b.setAttribute('aria-pressed', String(a)); }); kaydir(true);
    var r = $('siralama').getBoundingClientRect(); if (r.top < -4) window.scrollTo(0, window.scrollY + r.top); // liste ortasındayken yeni sıralamanın başına dönülür
    not(); diz(true); try { history.replaceState(history.state, '', listeYolu()); } catch (e) {}
  }
  function listeYolu() { return '/benchmark' + (sira === 'genel' ? '' : '?sira=' + encodeURIComponent(sira)); }

  /* ---------- yöntem ---------- */
  function yontem() {
    var st = D.stats || {}, gun = tarih((D.site && D.site.updated_at) || st.date);
    $('ai-metin').textContent = 'Başlangıç puanı AI analizi: ' + (st.reviews_total ? (st.places_examined ? tam(st.places_examined) + ' mekanın ' : '') + tam(st.reviews_total) + ' Google yorumundaki yıldızlar' : 'Google yorumlarındaki yıldızlar') + ' ve en yeni yorumların metni.' + (gun ? ' Son güncelleme: ' + gun.replace(/ /g, '\u00a0') + '.' : '');
    $('ai-liste').innerHTML = Neye.liste(D, 'ai', true); $('biz-liste').innerHTML = Neye.liste(D, 'biz', true);
    if (location.hash === '#ai' || location.hash === '#biz') $(location.hash.slice(1)).scrollIntoView();
  }

  /* ---------- harita ---------- */
  function haritaHazir() {
    if (!harita) harita = window.Harita ? Harita.kur({ kutu: $('h-kutu'), tuval: $('h-tuval'), yerler: D.places.filter(function (p) { return p.rank != null; }), ac: function (s) { ac(s); } }) : Promise.reject(new Error('harita.js yok'));
    harita.catch(function () { if (!document.querySelector('.h-yok')) $('h-kutu').insertAdjacentHTML('beforeend', '<p class="h-yok">Harita açılamadı.</p>'); });
    return harita;
  }
  if ($('h-kutu')) {
  $('h-arti').addEventListener('click', function () { haritaHazir().then(function (h) { h.yakinlas(1.9); }, function () {}); });
  $('h-eksi').addEventListener('click', function () { haritaHazir().then(function (h) { h.yakinlas(1 / 1.9); }, function () {}); });
  }
  function haritaGoster(slug, sube) { haritaHazir().then(function (h) { if (!h.odakla(slug, sube)) bildir('Bu mekan haritada yok.'); }, function () {}); }
  function haritaBoyu() { if ($('h-kutu')) document.documentElement.style.setProperty('--ust', document.querySelector('.bant').offsetHeight + 'px'); } // harita, başlıktan kalan ekranı doldurur
  haritaBoyu();

  /* ---------- detay ---------- */
  // detay-katman.webp içindeki yerler (790 x 970): [y, boy, sol, sağ]; sol ve sağ, katmanın dolu kısmı (0..1)
  var KATMAN = { hacim: [0, 78, 0.10, 0.92], denge: [86, 320, 0.032, 0.969], ozgunluk: [414, 120, 0.014, 0.988], et: [542, 142, 0.031, 0.972], liste: [692, 46, 0.034, 0.965], memnuniyet: [746, 87, 0.001, 0.999], toplam: [841, 121, 0.046, 0.953] };
  function katHtml(anahtar, o, i, ad, v, max) {
    var k = KATMAN[anahtar], y = k ? k[0] / (970 - k[1]) * 100 : 0;
    return '<div class="kt' + (anahtar === 'toplam' ? ' kt-toplam' : '') + '">' + (k ? '<div class="kt-g" style="aspect-ratio:790/' + k[1] + ';--y:' + y.toFixed(3) + '%"><i style="--i:' + i + ';--d:' + ((k[2] + (k[3] - k[2]) * sinir(o, 0, 1)) * 100 * (o > 0 ? 1 : 0)).toFixed(2) + '"></i></div>' : '<div></div>') + '<div><p>' + esc(ad) + '</p><b>' + sayi(v) + ' <small>/ ' + esc(max) + '</small></b></div></div>';
  }
  function detayHtml(p) {
    var sirali = ['hacim', 'denge', 'ozgunluk', 'et', 'liste', 'memnuniyet'], kr = dilimler(D, p).sort(function (a, b) { return sirali.indexOf(a.k) - sirali.indexOf(b.k); }), a = maddeler(p.artilar), e = maddeler(p.eksiler), g = p.google, h, k;
    h = '<button class="d-kapat" type="button" id="d-kapat" aria-label="Kapat"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.6"/></svg></button><div class="d-ust">' +
      '<p class="d-sira"><span>' + (p.rank != null ? esc(p.rank) + '. sıra' : 'Taslak') + ' ' + (tadildi(p) ? '<em class="s-tat">Tattık</em> Puanı biz verdik' : AI + ' Google yorumlarının analizi, biz tadınca değişecek') + '</span></p>' +
      '<div class="d-bas"><h2 id="d-ad">' + esc(p.name) + '</h2><b class="d-puan">' + sayi(p.total) + '</b></div>' +
      (p.etiket || p.semt ? '<p class="d-adres">' + [p.etiket, p.semt].filter(Boolean).map(esc).join(' · ') + '</p>' : '') + (p.smash ? '<p class="d-adres">Menüsünde smash burger var.</p>' : '') + (p.adres ? '<p class="d-adres">' + esc(p.adres) + '</p>' : '') + (p.ziyaret_tarihi ? '<p class="d-adres">Ziyaret: ' + esc(tarih(p.ziyaret_tarihi)) + '</p>' : '') +
      (p.cover && p.cover.kind === 'photo' && guvenli(p.cover.url) ? '<img class="d-kapak" src="' + esc(p.cover.url) + '" alt="' + esc(p.name) + '">' : '') +
      '<div class="d-burger">' + kr.map(function (c, i) { return katHtml(c.k, c.puan / c.max, i, c.ad, c.puan, c.max); }).join('') + katHtml('toplam', p.total / 100, kr.length, 'Toplam', p.total, 100) + '</div></div><div class="d-ic">';
    if (tadildi(p)) h += '<section class="d-blok"><h3>Tek tek puanlar</h3><ul class="d-tadim">' + D.tadim.map(function (c) {
      var n = p.tadim[c.key], v = (Number(n) || 0) * c.max / 10, en = Math.max.apply(null, D.tadim.map(function (x) { return x.max; }));
      return '<li><span>' + esc(c.label) + '</span><i style="--w:' + (c.max / en * 100).toFixed(1) + '%;--o:' + sinir(v / c.max * 100, 0, 100).toFixed(1) + '%"></i><b>' + (n == null ? '<small>not yok</small>' : kisa(v) + ' <small>/ ' + esc(c.max) + '</small>') + '</b></li>';
    }).join('') + '</ul></section>';
    if (p.notlar) h += '<section class="d-blok d-yorum"><h3>06urger yorumu</h3><p>' + esc(p.notlar).replace(/\n/g, '<br>') + '</p></section>';
    if (a.length || e.length) h += '<section class="d-blok d-ae">' + (a.length ? '<div><h3>Artılar</h3><ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') + (e.length ? '<div><h3>Eksiler</h3><ul class="eksi">' + e.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') + '</section>';
    var fy = fiyatSay(p) ? '<p class="g-fiyat">Fiyattan söz eden ' + fiyatYaz(p) + '.</p>' : '';
    if (g && g.rating != null) {
      var tp = 0; if (g.stars) for (k = 5; k >= 1; k--) tp += Number(g.stars[k] || 0);
      h += '<section class="d-blok"><h3>Google’da</h3><div class="g-ic"><div class="g-puan"><b>' + sayi(g.rating) + '</b>' + (g.reviews != null ? '<span>' + tam(g.reviews) + ' yorum</span>' : '') + '</div>';
      if (tp) { h += '<div>'; for (k = 5; k >= 1; k--) { var n = Number(g.stars[k] || 0); h += '<div class="g-sat"><span>' + k + '</span><i style="--o:' + (n / tp * 100).toFixed(1) + '%"></i><span>' + tam(n) + '</span></div>'; } h += '</div>'; }
      h += '</div>' + fy + '</section>';
    } else if (fy) h += '<section class="d-blok"><h3>Google’da</h3>' + fy + '</section>';
    if ((p.branches || []).length) h += '<section class="d-blok"><h3>' + (p.branches.length > 1 ? 'Şubeler' : 'Konum') + '</h3><ul class="d-konum">' + p.branches.map(function (b, i) {
      return '<li><span><strong>' + esc(b.name) + '</strong>' + (b.rating != null ? '<br><small>Google ' + sayi(b.rating) + (b.reviews != null ? ', ' + tam(b.reviews) + ' yorum' : '') + '</small>' : '') + '</span><div>' + (typeof b.lat === 'number' ? '<a class="bag" data-yer="' + i + '" href="/harita?yer=' + encodeURIComponent(p.slug) + '&amp;sube=' + i + '">Haritada göster</a>' : '') + (/^https:\/\//.test(b.maps_url || '') ? '<a class="bag" href="' + esc(b.maps_url) + '" target="_blank" rel="noopener">Google Haritalar’da aç</a>' : '') + '</div>' + (b.adres ? '<p>' + esc(b.adres) + '</p>' : '') + '</li>';
    }).join('') + '</ul></section>';
    var med = (p.media || []).filter(function (m) { return guvenli(m.url); });
    if (med.length) h += '<section class="d-blok"><h3>Fotoğraf ve video</h3><div class="d-galeri">' + med.map(function (m) { return '<figure>' + (m.kind === 'video' ? '<video controls preload="metadata" playsinline src="' + esc(m.url) + '"></video>' : '<img loading="lazy" src="' + esc(m.url) + '" alt="' + esc(p.name + ', ' + (m.slot_label || 'fotoğraf')) + '">') + (m.slot_label ? '<figcaption>' + esc(m.slot_label) + '</figcaption>' : '') + '</figure>'; }).join('') + '</div></section>';
    var insta = (p.instagram || '').replace(/^@/, '').trim(), veri = g && tarih(g.as_of);
    h += '<div class="d-eylem"><button class="dugme" type="button" id="d-paylas">Skor kartını paylaş</button>' + (/^[\w.]+$/.test(insta) ? '<a class="bag" href="https://www.instagram.com/' + esc(insta) + '/" target="_blank" rel="noopener">Instagram: @' + esc(insta) + '</a>' : '') + '</div>';
    if (veri) h += '<p class="dipnot">Google verisi: ' + esc(veri) + '.</p>';
    return h + '</div>';
  }
  function ac(slug, gecmis) {
    var p = bul(slug), c = $('detay'), ilk = !acik; if (!p) return;
    clearTimeout(kapanma); if (ilk) oncekiOdak = gecmis === false && document.activeElement === document.body && satirlar[slug] ? satirlar[slug].li.firstChild : document.activeElement; acik = slug; c.classList.remove('dolu'); c.innerHTML = detayHtml(p); c.hidden = false; $('golge').hidden = false; c.scrollTop = 0; $('sayfa').inert = true;
    c.getBoundingClientRect(); c.classList.add('acik'); $('golge').classList.add('acik'); setTimeout(function () { c.classList.add('dolu'); }, 60);
    document.title = p.name + ' · ' + sayi(p.total) + ' puan · 06urger';
    if (gecmis !== false && location.pathname !== '/m/' + slug) { try { history.pushState({ ac: slug }, '', '/m/' + encodeURIComponent(slug)); } catch (e) {} }
    $('d-kapat').addEventListener('click', function () { cik(); }); $('d-paylas').addEventListener('click', function () { studyo({ kind: 'place', slug: slug }); });
    if (SAYFA === 'harita') Array.prototype.forEach.call(c.querySelectorAll('[data-yer]'), function (b) { b.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); try { history.replaceState({}, '', b.getAttribute('href')); } catch (x) {} oncekiOdak = $('h-arti'); kapat(); window.scrollTo(0, 0); haritaGoster(slug, Number(b.getAttribute('data-yer'))); }); });
    c.focus({ preventScroll: true });
  }
  function kapat() {
    if (!acik) return; acik = null; var c = $('detay'); c.classList.remove('acik'); $('golge').classList.remove('acik'); $('sayfa').inert = false;
    Array.prototype.forEach.call(c.querySelectorAll('video'), function (v) { try { v.pause(); } catch (e) {} });
    kapanma = setTimeout(function () { c.hidden = true; $('golge').hidden = true; c.innerHTML = ''; }, 600); document.title = BASLIK;
    if (oncekiOdak && oncekiOdak.focus && document.contains(oncekiOdak)) try { oncekiOdak.focus({ preventScroll: true }); } catch (e) {}
  }
  function cik() { if (history.state && history.state.ac) history.back(); else { try { history.replaceState({}, '', SAYFA === 'harita' ? '/harita' : listeYolu()); } catch (e) {} kapat(); } } // listeden açıldıysa geri, doğrudan gelindiyse listeye
  function yolIsle() {
    var m = /^\/m\/([^\/]+)\/?$/.exec(location.pathname); if (!m) { // adresteki kategori ile ekrandaki aynı kalsın (sayfa yenilenip geri dönülünce ayrışıyordu)
      var k = new URLSearchParams(location.search).get('sira') || 'genel'; if (SAYFA === 'benchmark' && k !== sira && katlar().indexOf(k) >= 0) { sira = k; sekmeler(); not(); diz(false); }
      kapat(); return;
    }
    var s = m[1]; try { s = decodeURIComponent(s); } catch (e) {} if (bul(s)) ac(s, false); else { try { history.replaceState({}, '', '/benchmark'); } catch (e) {} bildir('Bu mekan listede yok.'); }
  }

  /* ---------- paylaşım görselleri (Stüdyo) istenince yüklenir ---------- */
  var studyoSoz = null;
  function js(u) { return new Promise(function (r, h) { var s = document.createElement('script'); s.src = u; s.onload = r; s.onerror = function () { h(new Error(u)); }; document.body.appendChild(s); }); }
  function studyoYukle() {
    if (!studyoSoz) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/studio.css'; document.head.appendChild(l); studyoSoz = js('/assets/brand.js').then(function () { return js('/assets/cards.js'); }).then(function () { return js('/assets/studio.js'); }); studyoSoz.catch(function () { studyoSoz = null; }); }
    return studyoSoz;
  }
  function studyo(o) { o.data = D; studyoYukle().then(function () { Studio.open(o); }).catch(function () { bildir('Paylaşım ekranı şu an açılamadı.'); }); }

  /* ---------- olaylar ---------- */
  document.addEventListener('click', function (e) {
    var n = e.target.closest('[data-neye]'); if (n && D && window.Neye && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); Neye.ac(D, n.getAttribute('data-neye')); return; }
    var a = e.target.closest('a[data-slug]'), s = e.target.closest('.sekme');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); ac(a.getAttribute('data-slug')); } else if (s) secKat(s.getAttribute('data-sira'));
  });
  if (SAYFA === 'benchmark') {
  $('b-paylas').addEventListener('click', function () { if (D) studyo(sira === 'genel' ? { kind: 'benchmark' } : { kind: 'criterion', criterion: sira }); });
  $('ara').addEventListener('input', function (e) { arama = e.target.value; if (D) diz(false); });
  $('sekmeler').addEventListener('scroll', sekmeOk, { passive: true });
  $('sekme-ok').addEventListener('click', function () { $('sekmeler').scrollBy({ left: $('sekmeler').clientWidth * 0.7, behavior: 'smooth' }); });
  }
  if ($('golge')) { $('golge').addEventListener('click', cik); $('golge').addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false }); $('golge').addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false }); }
  if (SAYFA !== 'yontem') window.addEventListener('popstate', function () { if (D) yolIsle(); });
  /* menü (telefon) */
  var menu = $('menu'), md = $('menu-dugme');
  function menuAyar(a) { menu.classList.toggle('acik', a); md.setAttribute('aria-expanded', String(a)); md.textContent = a ? 'Kapat' : 'Menü'; document.documentElement.style.overflow = a ? 'hidden' : ''; $('ana').inert = a; document.querySelector('.alt').inert = a; }
  md.addEventListener('click', function () { menuAyar(md.getAttribute('aria-expanded') !== 'true'); });
  window.addEventListener('pageshow', function () { if (menu.classList.contains('acik')) menuAyar(false); }); // geri tuşuyla dönülünce açık kalmasın
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('acik')) { menuAyar(false); md.focus(); } });
  document.addEventListener('keydown', function (e) {
    if (!acik || document.querySelector('.st-root')) return; // stüdyo açıkken tuşlar onundur
    if (e.key === 'Escape') { e.preventDefault(); cik(); return; } if (e.key !== 'Tab') return;
    var c = $('detay'), f = Array.prototype.filter.call(c.querySelectorAll('a[href], button, video[controls]'), function (x) { return x.offsetParent !== null; }), i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  var bek = 0; window.addEventListener('resize', function () { clearTimeout(bek); bek = setTimeout(function () { haritaBoyu(); if (menu.classList.contains('acik') && window.innerWidth > 760) menuAyar(false); if (D && SAYFA === 'benchmark') { boy(); sekmeOk(); } }, 120); });

  /* ---------- açılış ---------- */
  function yukle() {
    fetch('/api/public/benchmark', { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      if (!d || !Array.isArray(d.places) || !Array.isArray(d.criteria)) throw new Error('biçim'); D = d;
      var q = new URLSearchParams(location.search), k = q.get('sira'), h = (d.site && d.site.instagram || '').replace(/^@/, '').trim(); if (/^[\w.]+$/.test(h)) $('alt-insta').innerHTML = '<a href="https://www.instagram.com/' + esc(h) + '/" target="_blank" rel="noopener">Instagram</a>';
      if (SAYFA === 'yontem') { yontem(); return; }
      if (SAYFA === 'harita') { document.fonts.ready.then(haritaBoyu); haritaHazir().catch(function () {}); if (q.get('yer')) haritaGoster(q.get('yer'), q.get('sube') ? Number(q.get('sube')) : null); return; }
      if (k && katlar().indexOf(k) >= 0) sira = k;
      var yorum = d.places.reduce(function (t, p) { return t + (Number(p.google && p.google.reviews) || 0); }, 0);
      $('b-ozet').textContent = tam(d.places.length) + ' burgerci, ' + tam(yorum) + ' Google yorumuna göre.';
      if (d.stats && d.stats.tasted) { $('b-not').firstElementChild.textContent = 'Şimdiye kadar ' + tam(d.stats.tasted) + ' mekanı tattık.'; $('b-not').lastElementChild.textContent = 'Kalanların puanı AI analizi.'; }
      sekmeler(); not(); kurSatirlar(); diz(false); yolIsle(); if (q.get('studyo')) studyoYukle().catch(function () {});
      document.fonts.load('400 100px Gloock', 'Aş1').then(function () { Object.keys(satirlar).forEach(function (s) { satirlar[s].en = 0; }); boy(); kaydir(false); sekmeOk(); }, function () {});
    }).catch(function (e) { if (window.console) console.error(e); 
      var kap = $('satirlar') || document.querySelector('.harita') || $('ai'), et = SAYFA === 'benchmark' ? 'li' : 'div';
      kap.innerHTML = '<' + et + ' class="hata">Sayfa açılamadı.<br><button class="dugme" type="button">Yeniden dene</button></' + et + '>'; kap.querySelector('button').addEventListener('click', function () { location.reload(); });
    });
  }
  yukle();
  window.Bench = { sira: function () { return sira; }, harita: function () { return harita; } }; // sınama için
})();
