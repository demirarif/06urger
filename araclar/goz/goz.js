/* Siteye bakan göz: sayfaların hallerini kaydeder, iki kaydı karşılaştırır. Bağımlılığı yok (Node 22, bilgisayardaki Chrome).

   node araclar/goz/goz.js al    --adres http://127.0.0.1:8651 --ad yeni     halleri kaydeder: yapı, hesaplanan stiller, resim
   node araclar/goz/goz.js kiyas --eski eski --yeni yeni                     iki kaydı karşılaştırır (Chrome açmaz)
   node araclar/goz/goz.js cek   --adres http://127.0.0.1:8651 --ad bakis    yalnızca resim çeker
   node araclar/goz/goz.js liste                                             tanımlı halleri yazar

   --hal liste,p-        yalnızca adı böyle başlayan haller (haller.js)
   --boy genis,orta,dar  1536 x 730, 820 x 700, 390 x 844 (telefon)
   --cikti <klasör>      kayıt yeri; verilmezse yedekler/goz (git'e girmez)
   --webgl               3B sahne açık (verilmezse kapalı: sahne her karede başka)
   --hareket             hareketler açık (verilmezse "hareketi azalt")
   --port 10100          Chrome'un hata ayıklama kapısı
   --eksik               yalnızca kayıt klasöründe henüz olmayan haller (yarıda kalan kaydı sürdürür)
   --varsa eski          yalnızca adı verilen kayıtta bulunan haller
   GOZ_KIM, GOZ_SIFRE    panel hallerini açan deneme hesabı (ortam değişkeni; hiçbir dosyaya yazılmaz)
   --kilit <klasör>      sıra klasörü; aynı anda tek Chrome açılsın diye bütün araçlar aynısını kullanır (GOZ_KILIT)

   Kayıtlar yinelenebilir olsun diye: hareket kapalı, fare yok, üç saniye ve üzeri zamanlayıcılar çalışmaz (nöbetleşen iki
   oyuncu ikonu), yazı tipleri ve resimler beklenir, sayfanın boyu ve yapısı durulunca kaydedilir.
   Chrome en çok 50 saniye açık kalır, sonra sırayı bırakıp yeniden sıraya girer. */
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KOK = path.resolve(__dirname, '..', '..');
const [is, ...arg] = process.argv.slice(2);
const secenek = (ad, yoksa) => (arg.includes('--' + ad) ? arg[arg.indexOf('--' + ad) + 1] : yoksa);
const var_mi = (ad) => arg.includes('--' + ad);
const CIKTI = path.resolve(secenek('cikti', process.env.GOZ_CIKTI || path.join(KOK, 'yedekler', 'goz')));
const KILIT = path.resolve(secenek('kilit', process.env.GOZ_KILIT || path.join(os.tmpdir(), '06urger-goz')));
const PORT = Number(secenek('port', 10100));
const BOYLAR = { genis: [1536, 730, false], orta: [820, 700, false], dar: [390, 844, true] };
const boylar = secenek('boy', 'genis,orta,dar').split(',');
const suz = secenek('hal', '').split(',').filter(Boolean);
const SURE = 50000;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const HALLER = require('./haller.js').filter(
  (h) => !suz.length || suz.some((s) => h.ad === s || (s.endsWith('-') && h.ad.startsWith(s)))
);

/* ---------- sıra ve yük ---------- */
function canli(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}
/* Chrome'u açmadan önce en az 900 MB boş bellek ve en çok %93 işlemci beklenir. Dört dakikada yer açılmazsa Chrome hiç
   açılmaz: araç 3 koduyla biter, kalan haller sonra aynı komuta --eksik eklenerek alınır. */
async function yukBekle() {
  const olc = () =>
    os.cpus().reduce((t, c) => [t[0] + c.times.idle, t[1] + Object.values(c.times).reduce((a, b) => a + b)], [0, 0]);
  for (const bas = Date.now(); ;) {
    const a = olc();
    await bekle(1500);
    const b = olc();
    const yuk = Math.round(100 - (100 * (b[0] - a[0])) / (b[1] - a[1] || 1));
    const bos = Math.round(os.freemem() / 1048576);
    if (bos >= 900 && yuk <= 93) return '';
    if (Date.now() - bas > 240000) return `SURE DOLDU bos_mb=${bos} cpu=${yuk}`;
    await bekle(3000);
  }
}
/* Önce gelen önce açar; ölmüş bekleyenler atlanır. Klasör düzeni bak.js ile aynıdır, birlikte sıraya girerler. */
async function siraAl() {
  const sd = path.join(KILIT, 'bekleyen');
  const ben = String(Date.now()).padStart(14, '0') + '-' + process.pid;
  fs.mkdirSync(sd, { recursive: true });
  fs.writeFileSync(path.join(sd, ben), '');
  const cik = () => fs.rmSync(path.join(sd, ben), { force: true });
  process.once('exit', cik);
  const onde = () => {
    for (const f of fs.readdirSync(sd).sort()) {
      if (f === ben) return false;
      if (canli(Number(f.split('-')[1]))) return true;
      fs.rmSync(path.join(sd, f), { force: true });
    }
    return false;
  };
  const d = path.join(KILIT, 'kilit0');
  for (;;) {
    if (!onde()) {
      try {
        fs.mkdirSync(d);
        fs.writeFileSync(path.join(d, 'pid'), String(process.pid));
        cik();
        return () => fs.rmSync(d, { recursive: true, force: true });
      } catch (e) {
        let bos = false;
        try {
          bos = !canli(Number(fs.readFileSync(path.join(d, 'pid'), 'utf8')));
        } catch (e2) {
          try {
            bos = Date.now() - fs.statSync(d).mtimeMs > 15000;
          } catch (e3) {}
        }
        if (bos) fs.rmSync(d, { recursive: true, force: true });
      }
    }
    await bekle(400);
  }
}

/* ---------- Chrome ---------- */
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((p) => p && fs.existsSync(p));

async function tarayici() {
  const profil = path.join(CIKTI, '.chrome' + PORT);
  fs.rmSync(profil, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
  const gl = var_mi('webgl')
    ? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-angle=d3d11']
    : ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'];
  const c = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-first-run',
      '--hide-scrollbars',
      ...gl,
      '--remote-debugging-port=' + PORT,
      '--user-data-dir=' + profil,
      '--window-size=1536,730',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );
  let l;
  for (let i = 0; i < 150; i++) {
    try {
      l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      if (l.some((t) => t.type === 'page')) break;
    } catch (e) {}
    await bekle(200);
  }
  if (!l || !l.some((t) => t.type === 'page')) {
    c.kill();
    throw new Error('Chrome açılmadı');
  }
  const ws = new WebSocket(l.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const T = { olay: [], id: 0, bek: new Map() };
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && T.bek.has(m.id)) {
      T.bek.get(m.id)(m);
      T.bek.delete(m.id);
    } else if (m.method === 'Page.javascriptDialogOpening') T.S('Page.handleJavaScriptDialog', { accept: true });
    else if (m.method === 'Runtime.exceptionThrown')
      T.olay.push(
        'HATA ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400)
      );
    else if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type))
      T.olay.push(
        m.params.type +
          ': ' +
          m.params.args
            .map((a) => a.value ?? a.description ?? '')
            .join(' ')
            .slice(0, 400)
      );
    else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400)
      T.olay.push('HTTP ' + m.params.response.status + ' ' + new URL(m.params.response.url).pathname);
  });
  T.S = (method, params = {}) =>
    new Promise((r) => {
      const i = ++T.id;
      T.bek.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  T.E = async (kod) => {
    const r = await T.S('Runtime.evaluate', { expression: kod, awaitPromise: true, returnByValue: true });
    if (r.error || r.result.exceptionDetails)
      throw new Error(
        'sayfada hata: ' +
          JSON.stringify(
            r.error || r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text
          ).slice(0, 500)
      );
    return r.result.result.value;
  };
  T.kapat = async () => {
    ws.close();
    c.kill();
    await bekle(400);
    try {
      fs.rmSync(profil, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 });
    } catch (e) {}
  };
  for (const alan of ['Page', 'Runtime', 'Network']) await T.S(alan + '.enable');
  await T.S('Emulation.setFocusEmulationEnabled', { enabled: true });
  await T.S('Page.addScriptToEvaluateOnNewDocument', { source: `(${sabitle})()` });
  return T;
}
/* sayfanın kendi kodundan önce çalışır */
function sabitle() {
  const s = window.setInterval;
  window.setInterval = (f, t, ...a) => (t >= 3000 ? 0 : s(f, t, ...a));
}

/* sayfada çalışır: yazı tipi, resim, düzen ve süren geçişler durulana kadar bekler (sonu olmayan hareketler sayılmaz) */
async function durul() {
  const uyu = (ms) => new Promise((r) => setTimeout(r, ms));
  await document.fonts.ready;
  const suren = () =>
    document
      .getAnimations()
      .some(
        (a) =>
          a.playState === 'running' && a.timeline === document.timeline && a.effect.getComputedTiming().endTime < 9000
      );
  let once = '';
  for (let i = 0, ayni = 0; i < 60 && ayni < 4; i++) {
    await uyu(100);
    const simdi =
      document.body.innerHTML.length +
      '/' +
      document.documentElement.scrollHeight +
      '/' +
      [...document.images].filter((x) => x.loading !== 'lazy' && !x.complete).length;
    ayni = simdi === once && !suren() ? ayni + 1 : 0;
    once = simdi;
  }
}
/* sayfada çalışır: yapı (yorumsuz) ve her öğenin hesaplanan stilleri; adresin kendisi HOST olur */
function dok() {
  const ev = (s) => s.split(location.host).join('HOST').split(location.host.replace('yonetim.', '')).join('SITE');
  const k = document.body.cloneNode(true);
  k.querySelectorAll('script, link, style').forEach((x) => x.remove());
  const y = document.createTreeWalker(k, NodeFilter.SHOW_COMMENT);
  const sil = [];
  while (y.nextNode()) sil.push(y.currentNode);
  sil.forEach((x) => x.remove());
  const html = ev(k.outerHTML)
    .replace(/>\s+</g, '>\n<')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/blob:[^"' )]+/g, 'blob:');
  const nerede = new Map();
  const no = (t) => {
    if (!nerede.has(t)) nerede.set(t, nerede.size);
    return nerede.get(t);
  };
  const oku = (el, sozde) => {
    const c = getComputedStyle(el, sozde);
    if (sozde && (c.content === 'none' || c.content === 'normal')) return -1;
    let t = '';
    for (let i = 0; i < c.length; i++) t += c[i] + ':' + c.getPropertyValue(c[i]) + '\n';
    return no(ev(t).replace(/blob:[^"' )]+/g, 'blob:'));
  };
  const ogeler = [];
  document.querySelectorAll('html, body, body *').forEach((el) => {
    if (/^(script|style|link|noscript|template|head)$/i.test(el.tagName)) return;
    const ad =
      el.tagName.toLowerCase() +
      (el.id ? '#' + el.id : '') +
      (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    ogeler.push([ad, oku(el), oku(el, '::before'), oku(el, '::after')]);
  });
  return JSON.stringify({ html, ogeler, stiller: [...nerede.keys()] });
}

async function halAl(T, hal, boy, kok, adres) {
  const [w, h, telefon] = BOYLAR[boy];
  const u = new URL(adres);
  const yer = hal.panel ? `http://yonetim.localhost:${u.port}` : adres.replace(/\/$/, '');
  await T.S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: telefon });
  await T.S('Emulation.setTouchEmulationEnabled', { enabled: telefon });
  await T.S('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value: var_mi('hareket') ? 'no-preference' : 'reduce' },
      ...(telefon
        ? [
            { name: 'hover', value: 'none' },
            { name: 'pointer', value: 'coarse' }
          ]
        : [])
    ]
  });
  T.olay.length = 0;
  let sahte;
  if (hal.once) sahte = (await T.S('Page.addScriptToEvaluateOnNewDocument', { source: hal.once })).result.identifier;
  const git = async (yol) => {
    // yalnızca # sonrası değişince sayfa yeniden yüklenmesin diye araya boş sayfa girer
    await T.S('Page.navigate', { url: 'about:blank' });
    await T.S('Page.navigate', { url: yer + yol });
    for (let i = 0; i < 100; i++) {
      await bekle(100);
      if (await T.E(`location.href !== 'about:blank' && document.readyState === 'complete'`).catch(() => false)) return;
    }
  };
  if (hal.oturum && T.oturum !== u.port) {
    await git('/misafir');
    if (!process.env.GOZ_KIM || !process.env.GOZ_SIFRE)
      throw new Error('panel halleri için deneme hesabı ortamdan okunur: GOZ_KIM ve GOZ_SIFRE');
    const kim = JSON.stringify({ username: process.env.GOZ_KIM, password: process.env.GOZ_SIFRE });
    const s = await T.E(
      `fetch('/api/admin/login', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Requested-With': '06urger'}, body: ${JSON.stringify(kim)}}).then((r) => r.status)`
    );
    if (s !== 200) throw new Error('deneme hesabıyla girilemedi: ' + s);
    T.oturum = u.port;
  }
  if (hal.panel && !hal.oturum && T.oturum) {
    await T.S('Network.clearBrowserCookies');
    T.oturum = null;
  }
  await git(hal.yol);
  await T.E(`(${durul})()`);
  for (const a of hal.adimlar || []) {
    await T.E(
      `(async () => { const $ = (s) => document.querySelector(s), bekle = (ms) => new Promise((r) => setTimeout(r, ms)); ${a} })()`
    );
    await T.E(`(${durul})()`);
  }
  const ad = path.join(kok, hal.ad + '@' + boy);
  if (is === 'al') fs.writeFileSync(ad + '.json', await T.E(`(${dok})()`));
  /* Sayfanın tamamı çekilirken Chrome görünen alanı bir an değiştirir; telefon boyunda logonun boy geçişi o anda başlar ve resim
     yarı yolda çıkar. Kayıt alındıktan sonra geçişler kapatılır. */
  if (!var_mi('hareket'))
    await T.E(
      `document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { transition: none !important }</style>')`
    );
  const boyu =
    is === 'al' || var_mi('tam')
      ? await T.E('Math.min(9000, Math.max(innerHeight, document.documentElement.scrollHeight))')
      : h;
  const r = await T.S('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: is === 'al' || var_mi('tam') ? 0 : await T.E('scrollY'), width: w, height: boyu, scale: 1 }
  });
  if (r.result) fs.writeFileSync(ad + '.png', Buffer.from(r.result.data, 'base64'));
  if (sahte) await T.S('Page.removeScriptToEvaluateOnNewDocument', { identifier: sahte });
  const olay = T.olay.filter((o) => !(hal.beklenen && hal.beklenen.test(o)));
  fs.writeFileSync(ad + '.txt', olay.join('\n'));
  return olay;
}

async function al() {
  if (!CHROME) throw new Error('Chrome bulunamadı; CHROME değişkeniyle yolunu ver');
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
  const adres = secenek('adres', 'http://127.0.0.1:8606');
  const kok = path.join(CIKTI, secenek('ad', 'yeni'));
  fs.mkdirSync(kok, { recursive: true });
  const kalan = [];
  const kayitli = (hal, boy) =>
    (var_mi('eksik') && fs.existsSync(path.join(kok, hal.ad + '@' + boy + '.txt'))) ||
    (var_mi('varsa') && !fs.existsSync(path.join(CIKTI, secenek('varsa'), hal.ad + '@' + boy + '.txt')));
  for (const boy of boylar)
    for (const hal of HALLER) if ((!hal.boy || hal.boy.includes(boy)) && !kayitli(hal, boy)) kalan.push([hal, boy, 0]);
  const toplam = kalan.length;
  let kotu = 0;
  while (kalan.length) {
    const dolu = await yukBekle();
    if (dolu) {
      console.log(`${dolu}: Chrome açılmadı, ${kalan.length} hal kaldı; aynı komut --eksik ile sürer`);
      process.exit(3);
    }
    const birak = await siraAl();
    process.once('exit', birak);
    let T;
    try {
      T = await tarayici();
      for (const bas = Date.now(); kalan.length && Date.now() - bas < SURE;) {
        const [hal, boy, kac] = kalan.shift();
        const t = Date.now();
        try {
          const olay = await Promise.race([
            halAl(T, hal, boy, kok, adres),
            bekle(40000).then(() => Promise.reject(new Error('40 saniyede bitmedi')))
          ]);
          console.log(
            `${toplam - kalan.length}/${toplam} ${hal.ad}@${boy} ${((Date.now() - t) / 1000).toFixed(1)} sn` +
              (olay.length ? '\n   ' + olay.slice(0, 5).join('\n   ') : '')
          );
          if (olay.length) kotu++;
        } catch (e) {
          console.log(`   ${hal.ad}@${boy}: ${e.message}`);
          if (kac < 1) kalan.push([hal, boy, kac + 1]);
          else kotu++;
          break; // tarayıcı takılmış olabilir, yenisiyle sürer
        }
      }
    } finally {
      if (T) await T.kapat();
      birak();
    }
  }
  console.log(kotu ? kotu + ' halde sorun var' : 'konsol temiz, ' + toplam + ' hal kaydedildi: ' + kok);
  process.exit(kotu ? 1 : 0);
}

/* Özel değişkenler (--...) öğe öğe karşılaştırılmaz: kendileri görünmez, kullanıldıkları yer zaten hesaplanmış stilde
   ortaya çıkar. Değişen ve kalkanların adı sonda bir kez yazılır. Yazılış farkı (#FFF ya da #fff, .5 ya da 0.5, boşluk) sayılmaz. */
const duz = (d) =>
  String(d)
    .toLowerCase()
    .replace(/(^|[^\d.])0+(?=\.\d)/g, '$1')
    .replace(/\s*([,()/])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
/* Saate bağlı ayrıntılar fark sayılmaz: menüdeki izin "hemen" sınıfı (yazı tipi ne zaman geldiyse ona göre kalır) ve
   biten bir geçişin son yarım noktası (transform: none ile matrix(1, 0, 0, 1, 0, 0.3) aynı yerdir) */
const izsiz = (h) => h.replace(/class="menu-iz[^"]*"/g, 'class="menu-iz"');
const saatli = (ad, p, s, t) => {
  if (ad.startsWith('span.menu-iz') && p.startsWith('transition')) return true;
  if (p === 'opacity') return Math.abs(s - t) < 0.02;
  if (p === 'clip-path') {
    // yıldızların dolma geçişi: kalıp aynı, yüzdeler en çok 0.05 ayrı
    const oku = (d) => (String(d).match(/[\d.]+/g) || []).map(Number);
    const a = oku(s),
      b = oku(t);
    const kalip = (d) => String(d).replace(/[\d.]+/g, '#');
    return kalip(s) === kalip(t) && a.every((x, i) => Math.abs(x - b[i]) < 0.05);
  }
  if (p !== 'transform') return false;
  const sayi = (m) =>
    m === 'none' ? [1, 0, 0, 1, 0, 0] : (String(m).match(/^matrix\((.*)\)$/) || ['', ''])[1].split(',').map(Number);
  const a = sayi(s),
    b = sayi(t);
  return a.length === 6 && b.length === 6 && a.every((x, i) => Math.abs(x - b[i]) < (i < 4 ? 0.002 : 0.7));
};
// kayıttaki "özellik:değer" satırları; birkaç satıra yayılmış değer öncekine eklenir
function ozellikler(z) {
  const m = new Map();
  let son;
  for (const r of (z || '').split('\n').filter(Boolean)) {
    const t = /^(-{0,2}[a-z][\w-]*):(.*)$/i.exec(r);
    if (t) m.set((son = t[1]), t[2]);
    else if (son) m.set(son, m.get(son) + ' ' + r);
  }
  return m;
}
function kiyas() {
  const a = path.resolve(CIKTI, secenek('eski', 'eski'));
  const b = path.resolve(CIKTI, secenek('yeni', 'yeni'));
  const dosyalar = fs
    .readdirSync(a)
    .filter(
      (f) =>
        f.endsWith('.json') &&
        (!suz.length || suz.some((s) => f.startsWith(s.endsWith('-') ? s : s + '@'))) &&
        boylar.includes(f.split('@')[1].slice(0, -5))
    );
  let yapi = 0,
    stil = 0,
    eksik = 0;
  const degisken = new Set();
  for (const f of dosyalar) {
    if (!fs.existsSync(path.join(b, f))) {
      eksik++;
      console.log('YOK    ' + f);
      continue;
    }
    const x = JSON.parse(fs.readFileSync(path.join(a, f)));
    const y = JSON.parse(fs.readFileSync(path.join(b, f)));
    const ad = f.slice(0, -5);
    x.html = izsiz(x.html);
    y.html = izsiz(y.html);
    if (x.html !== y.html) {
      yapi++;
      const p = x.html.split('\n'),
        q = y.html.split('\n');
      const i = p.findIndex((s, n) => s !== q[n]);
      console.log(
        `YAPI   ${ad}: satır ${i + 1} / ${p.length}\n   eski ${String(p[i]).slice(0, 260)}\n   yeni ${String(q[i]).slice(0, 260)}`
      );
    }
    const fark = new Map();
    if (x.ogeler.length !== y.ogeler.length) fark.set(`öğe sayısı ${x.ogeler.length} → ${y.ogeler.length}`, 1);
    else
      x.ogeler.forEach((e, i) => {
        for (let k = 1; k < 4; k++) {
          const s = x.stiller[e[k]],
            t = y.stiller[y.ogeler[i][k]];
          if (s === t) continue;
          const S = ozellikler(s),
            U = ozellikler(t);
          for (const [p, d] of S)
            if (p.startsWith('--')) {
              if (duz(U.get(p)) !== duz(d)) degisken.add(p + (U.has(p) ? '' : ' (kalktı)'));
            } else if (U.get(p) !== d && !saatli(e[0], p, d, U.get(p))) {
              const n = `${e[0]}${['', '', '::before', '::after'][k]} { ${p}: ${d.slice(0, 80)} → ${String(U.get(p)).slice(0, 80)} }`;
              fark.set(n, (fark.get(n) || 0) + 1);
            }
          if (!s || !t) fark.set(`${e[0]}${['', '', '::before', '::after'][k]} ${s ? 'kalktı' : 'çıktı'}`, 1);
        }
      });
    if (fark.size) {
      stil++;
      console.log(`STİL   ${ad}: ${fark.size} fark`);
      [...fark].slice(0, 12).forEach(([n, k]) => console.log('   ' + n + (k > 1 ? '  x' + k : '')));
    }
  }
  if (degisken.size) console.log('değeri değişen özel değişkenler: ' + [...degisken].sort().slice(0, 40).join(', '));
  console.log(`${dosyalar.length} hal karşılaştırıldı: yapısı farklı ${yapi}, stili farklı ${stil}, eksik ${eksik}`);
  const r = spawnSync(
    process.platform === 'win32' ? 'python' : 'python3',
    [path.join(__dirname, 'fark.py'), a, b, path.join(CIKTI, 'fark'), ...dosyalar.map((f) => f.slice(0, -5))],
    { stdio: 'inherit' }
  );
  process.exit(yapi || stil || eksik || r.status ? 1 : 0);
}

if (is === 'al' || is === 'cek')
  al().catch((e) => {
    console.error(e.message);
    process.exit(2);
  });
else if (is === 'kiyas') kiyas();
else if (is === 'liste')
  HALLER.forEach((h) =>
    console.log(h.ad.padEnd(22) + (h.panel ? 'panel ' : 'site  ') + h.yol + (h.boy ? '  (' + h.boy + ')' : ''))
  );
else console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]);
