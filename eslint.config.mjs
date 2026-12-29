// Betik denetimi: tanımsız ad, kullanılmayan değişken, iki kez tanım. Çalıştırma: python araclar/kontrol.py --tam
// Her betik yalnızca başındaki açıklamada @gerek ile yazdığı dosyaların @verir adlarını (ve dolaylı gerekenleri) kullanabilir.
import fs from 'node:fs';
import path from 'node:path';

const KOK = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ASSETS = path.join(KOK, 'public', 'assets');
const dosyalar = fs
  .readdirSync(ASSETS, { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => f.slice(0, -3));
const baslik = (ad) => {
  const m = /^\/\*[\s\S]*?\*\//.exec(fs.readFileSync(path.join(ASSETS, ad + '.js'), 'utf8'));
  const oku = (k) =>
    (((m && m[0].match(new RegExp('^[\\s/*]*@' + k + ' +([^\\n*]+)', 'm'))) || [])[1] || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  return { verir: oku('verir'), gerek: oku('gerek') };
};
const B = Object.fromEntries(dosyalar.map((ad) => [ad, baslik(ad)]));
const TARAYICI = (
  'window document navigator location history console fetch setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame ' +
  'getComputedStyle matchMedia Image Audio URL URLSearchParams FormData File FileReader Blob XMLHttpRequest AbortController ResizeObserver IntersectionObserver ' +
  'MutationObserver CustomEvent Event FontFace Path2D createImageBitmap ImageData performance sessionStorage localStorage confirm alert Element HTMLElement Node NodeFilter CSS crypto atob btoa structuredClone OffscreenCanvas'
).split(' ');
const adlar = (l) => Object.fromEntries(l.map((a) => [a, 'readonly']));
const KURAL = {
  'no-undef': 'error',
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
  'no-redeclare': 'error',
  'no-dupe-keys': 'error',
  'no-dupe-args': 'error',
  'no-func-assign': 'error',
  'no-unreachable': 'error',
  'no-self-assign': 'error',
  'no-use-before-define': 'off'
};
const gerekenler = (ad, s = new Set()) => {
  for (const g of B[ad].gerek) if (!s.has(g)) gerekenler(g, s.add(g));
  return s;
};

export default [
  { ignores: ['public/tasarim/**', 'yedekler/**', 'data/**'] },
  ...dosyalar.map((ad) => ({
    files: ['public/assets/' + ad + '.js'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'script',
      globals: { ...adlar(TARAYICI), ...adlar([...gerekenler(ad)].flatMap((g) => B[g].verir)) }
    },
    rules: KURAL
  }))
];
