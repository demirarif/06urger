/* Sitenin betiklerini tarayıcı olmadan yükler: başlarındaki @gerek satırlarına bakar, sırasıyla çalıştırır, açtıkları adları döndürür.
     const { Veri, Ortak } = require('./yukle')('ortak/veri');
   Sayfa yerine boş bir nesne durur; bu yüzden yalnızca sayfaya dokunmayan işlevler denenebilir. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const KOK = path.join(__dirname, '..', '..', 'public', 'assets');

/* her özelliği ve her çağrısı yine kendisi olan nesne */
const bos = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? undefined : bos),
  set: () => true,
  apply: () => bos,
  construct: () => bos
});

module.exports = function (...betikler) {
  const pencere = {
    document: bos,
    navigator: bos,
    location: bos,
    addEventListener: bos,
    console,
    Promise,
    Intl,
    setTimeout,
    clearTimeout
  };
  pencere.window = pencere;
  const c = vm.createContext(pencere);
  const yuklenen = new Set();
  const yukle = (ad) => {
    if (yuklenen.has(ad)) return;
    yuklenen.add(ad);
    const kod = fs.readFileSync(path.join(KOK, ad + '.js'), 'utf8');
    const bas = /\/\*([\s\S]*?)\*\//.exec(kod)[1];
    for (const m of bas.matchAll(/^\s*@gerek\s+(.+)$/gm)) m[1].trim().split(/\s+/).forEach(yukle);
    vm.runInContext(kod, c, { filename: ad + '.js' });
  };
  betikler.forEach(yukle);
  return pencere;
};
