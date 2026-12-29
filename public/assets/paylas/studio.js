/* 06urger paylaşım ekranı: listeyi, mekanı ya da tek bir hamburgeri istenen biçimde görsele çevirir, indirir, paylaşır.
   Sayfaya yerleşir:   var s = Studio.mount(kutu, { data, site, kind, key, slug, burger, format, theme, logo, hal, count });  s.destroy();
     data    /api/public/benchmark yanıtı; verilmezse site + '/api/public/benchmark' okunur
     kind    'liste' | 'mekan' | 'hamburger' (eski adlar da olur: benchmark, podium, criterion, place)
     key     liste anahtarı (genel, burger, smash …), slug: mekan, burger: { ad, slug } ya da hamburgerin adı
   Pencerede açılır:   Studio.open({ aynı seçenekler });  Studio.close();
   Çizim cards.js'tedir. Renk ve yazılar ortak/jeton.css'ten gelir; panele bağlı değildir.
   @verir Studio
   @gerek ortak/brand paylas/cards */
(function () {
  'use strict';

  var KINDS = [
    ['liste', 'Liste'],
    ['mekan', 'Mekan'],
    ['hamburger', 'Hamburger']
  ];
  var OLD = { benchmark: 'liste', podium: 'liste', criterion: 'liste', place: 'mekan', burger: 'hamburger' };
  var COUNTS = [
    [3, 'İlk 3'],
    [5, 'İlk 5'],
    [10, 'İlk 10'],
    [0, 'Hepsi']
  ];
  var HALLER = { cizim: 'Çizim', gercek: 'Gerçek görüntülü' }; // logonun camları
  var serial = 0,
    modal = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f’'`]/g, '')
      .replace(/ı/g, 'i');
  }
  function wait(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }
  function save(blob, name) {
    var a = document.createElement('a'),
      url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 4000);
  }
  function canShare() {
    try {
      return !!(
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [new File(['a'], 'a.png', { type: 'image/png' })] })
      );
    } catch (e) {
      return false;
    }
  }

  function mount(kutu, o) {
    o = o || {};
    var C = window.Cards;
    if (!C) throw new Error('Paylaşım: cards.js yüklenmemiş');
    var id = 'st' + ++serial,
      dead = false,
      token = 0,
      shareable = canShare(),
      touch = shareable && window.matchMedia('(pointer: coarse)').matches,
      root = document.createElement('div');
    var kind = OLD[o.kind] || o.kind;
    var st = {
      kind: KINDS.some(function (k) {
        return k[0] === kind;
      })
        ? kind
        : 'liste',
      key: o.key || (o.kind === 'criterion' && o.criterion) || 'genel',
      slug: o.slug || '',
      burger: '',
      count:
        o.kind === 'podium'
          ? 3
          : COUNTS.some(function (c) {
                return c[0] === Number(o.count);
              }) &&
              o.count != null &&
              o.count !== ''
            ? Number(o.count)
            : 10,
      kapak: null,
      format: C.FORMATS[o.format] ? o.format : 'post',
      theme: C.THEMES[o.theme] ? o.theme : 'mavi',
      logo: C.LOGOS[o.logo] ? o.logo : 'durbun-yazi',
      hal: HALLER[o.hal] ? o.hal : '',
      ara: ''
    };
    var data = null,
      slides = [],
      canvases = [],
      rendering = Promise.resolve();

    root.className = 'st-kok';
    root.innerHTML =
      '<div class="st-turler" role="group" aria-label="Ne paylaşılacak"></div>' +
      '<div class="st-govde"><div class="st-ayar"><div class="st-ayar-ic"></div></div>' +
      '<section class="st-onizleme" aria-label="Önizleme"><div class="st-ust"><p class="st-olcu"></p><div class="st-eylem">' +
      '<button type="button" class="st-dugme" data-is="' +
      (touch ? 'paylas' : 'indir') +
      '"></button>' +
      (shareable
        ? '<button type="button" class="st-bag" data-is="' + (touch ? 'indir' : 'paylas') + '"></button>'
        : '') +
      '</div></div>' +
      '<p class="st-durum" role="status" aria-live="polite"></p>' +
      '<div class="st-kareler"><p class="st-bos">Görseller hazırlanıyor.</p></div></section></div>';
    kutu.appendChild(root);
    function q(s) {
      return root.querySelector(s);
    }
    function say(m) {
      if (!dead) q('.st-durum').textContent = m || '';
    }

    /* ---------- seçenekler ---------- */
    function seg(name, items, value, cls) {
      // items: [değer, içerik html, kapalı]
      return (
        '<div class="st-sec ' +
        (cls || '') +
        '" role="group" aria-labelledby="' +
        id +
        name +
        '">' +
        items
          .map(function (it) {
            var on = String(it[0]) === String(value);
            return (
              '<button type="button" class="st-b' +
              (on ? ' st-on' : '') +
              '" data-ad="' +
              name +
              '" data-v="' +
              esc(it[0]) +
              '" aria-pressed="' +
              on +
              '"' +
              (it[2] ? ' disabled' : '') +
              '>' +
              it[1] +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    function field(name, label, body) {
      return '<div class="st-alan"><h3 class="st-ad" id="' + id + name + '">' + label + '</h3>' + body + '</div>';
    }
    function picker(label, rows) {
      return (
        '<input class="st-ara" type="search" placeholder="' +
        label +
        '" aria-label="' +
        label +
        '" autocomplete="off" value="' +
        esc(st.ara) +
        '"><div class="st-liste">' +
        rows +
        '</div>'
      );
    }
    function options() {
      var s = norm(st.ara.trim()),
        isPlace = st.kind === 'mekan',
        l;
      if (isPlace)
        l = (data.places || [])
          .slice()
          .sort(function (a, b) {
            return (a.rank || 999) - (b.rank || 999);
          })
          .map(function (p) {
            return { v: p.slug, no: p.rank, ad: p.name, alt: '', puan: C.fmt(p.total), on: p.slug === st.slug };
          });
      else
        l = C.burgers(data).map(function (b) {
          return { v: b.id, no: b.rank, ad: b.name, alt: b.note, puan: b.value, on: b.id === st.burger };
        });
      l = l.filter(function (x) {
        return !s || norm(x.ad + ' ' + x.alt).indexOf(s) >= 0;
      });
      return l.length
        ? l
            .map(function (x) {
              return (
                '<button type="button" class="st-oge' +
                (x.on ? ' st-on' : '') +
                '" data-ad="' +
                (isPlace ? 'slug' : 'burger') +
                '" data-v="' +
                esc(x.v) +
                '" aria-pressed="' +
                x.on +
                '"><span class="st-no">' +
                (x.no == null ? '' : x.no) +
                '</span><span class="st-isim">' +
                esc(x.ad) +
                (x.alt ? '<small>' + esc(x.alt) + '</small>' : '') +
                '</span><span class="st-puan">' +
                x.puan +
                '</span></button>'
              );
            })
            .join('')
        : '<p class="st-yok">Eşleşen ' + (isPlace ? 'mekan' : 'hamburger') + ' yok.</p>';
    }
    function controls() {
      var h = '',
        bos = !C.burgers(data).length;
      if (st.kind === 'liste') {
        h += field(
          'key',
          'Hangi liste?',
          seg(
            'key',
            C.categories(data).map(function (c) {
              return [c[0], esc(c[1])];
            }),
            st.key
          )
        );
        if (!(st.key === 'burger' && bos)) {
          h += field('count', 'Kaç sıra?', seg('count', COUNTS, st.count));
          h += field(
            'kapak',
            'Kapak karesi',
            seg(
              'kapak',
              [
                ['1', 'Olsun'],
                ['0', 'Olmasın']
              ],
              slides.some(function (s) {
                return s.type === 'cover';
              })
                ? '1'
                : '0'
            )
          );
        }
      } else if (st.kind === 'mekan') h += field('slug', 'Hangi mekan?', picker('Mekan ara', options()));
      else if (!bos) h += field('burger', 'Hangi hamburger?', picker('Hamburger ara', options()));
      h += field(
        'format',
        'Biçim',
        seg(
          'format',
          Object.keys(C.FORMATS).map(function (k) {
            var f = C.FORMATS[k],
              z = 30 / Math.max(f.w, f.h);
            return [
              k,
              '<i class="st-sekil" style="width:' +
                Math.round(f.w * z) +
                'px;height:' +
                Math.round(f.h * z) +
                'px"></i><span>' +
                esc(f.label) +
                '<small>' +
                f.w +
                ' × ' +
                f.h +
                '</small></span>'
            ];
          }),
          st.format,
          'st-iki'
        )
      );
      h += field(
        'theme',
        'Renk',
        seg(
          'theme',
          Object.keys(C.THEMES).map(function (k) {
            var t = C.THEMES[k];
            return [k, '<i class="st-renk" style="background:' + t.bg + '"></i>' + esc(t.label)];
          }),
          st.theme
        )
      );
      h += field(
        'logo',
        'Logo',
        seg(
          'logo',
          Object.keys(C.LOGOS).map(function (k) {
            return [
              k,
              (window.Brand ? Brand.kucuk(k, { hal: st.hal, version: C.THEMES[st.theme].logo }) : '') +
                '<span>' +
                esc(C.LOGOS[k].label) +
                '</span>'
            ];
          }),
          st.logo,
          'st-logolar" style="--zemin:' +
            C.THEMES[st.theme].bg +
            ';--yazi:' +
            C.THEMES[st.theme].text +
            ';--ad:' +
            (st.theme === 'mavi' ? C.THEMES.mavi.text : C.THEMES.mavi.bg)
        ) +
          (st.logo === 'yazi'
            ? ''
            : '<span class="gizli" id="' +
              id +
              'hal">Logonun görüntüsü</span>' +
              seg(
                'hal',
                Object.keys(HALLER).map(function (k) {
                  return [k, HALLER[k]];
                }),
                st.hal,
                'st-haller'
              ))
      );
      return h;
    }
    function refresh() {
      // seçenekleri yeniden yazar; odak ve listedeki yer durur
      var box = q('.st-ayar-ic'),
        act = document.activeElement,
        sel = null,
        l = q('.st-liste'),
        top = l ? l.scrollTop : 0,
        el;
      if (act && root.contains(act) && act.getAttribute('data-ad'))
        sel = [act.getAttribute('data-ad'), act.getAttribute('data-v')];
      q('.st-turler').innerHTML = KINDS.map(function (k) {
        var on = k[0] === st.kind;
        return (
          '<button type="button" class="st-tur' +
          (on ? ' st-on' : '') +
          '" data-ad="kind" data-v="' +
          k[0] +
          '" aria-pressed="' +
          on +
          '">' +
          k[1] +
          '</button>'
        );
      }).join('');
      box.innerHTML = controls();
      if ((l = q('.st-liste'))) l.scrollTop = top;
      if (sel) {
        el = Array.prototype.filter.call(root.querySelectorAll('[data-ad]'), function (b) {
          return b.getAttribute('data-ad') === sel[0] && b.getAttribute('data-v') === sel[1];
        })[0];
        if (el) el.focus({ preventScroll: true });
      }
    }

    /* ---------- önizleme ---------- */
    function fileName(i) {
      return '06urger-' + (slides[i].dosya || st.kind) + '-' + C.FORMATS[st.format].dosya + '-' + (i + 1) + '.png';
    }
    function draw() {
      var my = ++token,
        F = C.FORMATS[st.format],
        wrap = q('.st-kareler'),
        empty,
        n;
      slides = C.slides(
        st.kind,
        { key: st.key, count: st.count, kapak: st.kapak, slug: st.slug, burger: st.burger, format: st.format },
        data
      );
      empty = slides[0].type === 'empty';
      n = slides.length;
      canvases = [];
      refresh();
      say('');
      q('.st-ust').hidden = q('.st-durum').hidden = empty;
      q('.st-onizleme').classList.toggle('st-sabit', !empty && n < 3);
      wrap.className = 'st-kareler st-f-' + st.format + (n === 1 ? ' st-tekli' : '');
      if (empty) {
        wrap.innerHTML = '<p class="st-bos">' + esc(slides[0].note) + '</p>';
        slides = [];
        return;
      }
      q('.st-olcu').textContent = (n > 1 ? n + ' kare, ' : '') + F.w + ' × ' + F.h;
      Array.prototype.forEach.call(root.querySelectorAll('.st-eylem [data-is]'), function (b) {
        b.textContent = b.getAttribute('data-is') === 'paylas' ? 'Paylaş' : n > 1 ? 'Hepsini indir' : 'İndir';
      });
      wrap.innerHTML = '';
      slides.forEach(function (s, i) {
        var fig = document.createElement('figure'),
          cv = document.createElement('canvas'),
          cap;
        fig.className = 'st-kare';
        cv.width = F.w;
        cv.height = F.h;
        cv.style.background = C.THEMES[st.theme].bg; // resimler inene kadar kart kendi renginde durur
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', n > 1 ? n + ' karenin ' + (i + 1) + '. karesi' : 'Hazırlanan görsel');
        fig.appendChild(cv);
        canvases.push(cv);
        if (n > 1) {
          cap = document.createElement('figcaption');
          cap.innerHTML =
            '<span>' +
            (i + 1) +
            '</span><button type="button" class="st-bag" data-is="indir" data-i="' +
            i +
            '" aria-label="' +
            (i + 1) +
            '. kareyi indir">İndir</button>' +
            (shareable
              ? '<button type="button" class="st-bag" data-is="paylas" data-i="' +
                i +
                '" aria-label="' +
                (i + 1) +
                '. kareyi paylaş">Paylaş</button>'
              : '');
          fig.appendChild(cap);
        }
        wrap.appendChild(fig);
      });
      var look = { format: st.format, theme: st.theme, logo: st.logo, hal: st.hal, data: data },
        cvs = canvases,
        sl = slides;
      rendering = C.ready().then(function () {
        if (dead || my !== token) return;
        return Promise.all(
          sl.map(function (s, i) {
            return C.render(cvs[i], s, look);
          })
        );
      });
      var yazi = 'Görseller hazırlanıyor.',
        gec = setTimeout(function () {
          if (my === token) say(yazi);
        }, 300); // yavaş bağlantıda beklediğini söyler
      function bitti() {
        clearTimeout(gec);
        if (my === token && q('.st-durum').textContent === yazi) say('');
      }
      rendering.then(bitti, bitti);
    }

    /* ---------- indir, paylaş ---------- */
    function pick(i) {
      // seçilen kareler ve adları baştan alınır: hazırlanırken seçim değişebilir
      var l =
        i == null
          ? canvases.map(function (_, n) {
              return n;
            })
          : [Number(i)];
      return l.map(function (n) {
        return { cv: canvases[n], ad: fileName(n) };
      });
    }
    function blobs(l) {
      return rendering.then(function () {
        return l.reduce(function (p, x) {
          return p.then(function (out) {
            return new Promise(function (ok, no) {
              x.cv.toBlob(function (b) {
                if (b) {
                  out.push(b);
                  ok(out);
                } else no(new Error('PNG'));
              }, 'image/png');
            });
          });
        }, Promise.resolve([]));
      });
    }
    function saveAll(l, bs) {
      return bs.reduce(function (p, b, k) {
        return p.then(function () {
          save(b, l[k].ad);
          return wait(k < bs.length - 1 ? 350 : 0);
        });
      }, Promise.resolve());
    }
    function download(i) {
      var l = pick(i);
      if (!l.length) return;
      say('Hazırlanıyor.');
      blobs(l)
        .then(function (bs) {
          return saveAll(l, bs);
        })
        .then(
          function () {
            say(l.length > 1 ? l.length + ' görsel indirildi.' : 'Görsel indirildi.');
          },
          function () {
            say('Görsel hazırlanamadı.');
          }
        );
    }
    function share(i) {
      var l = pick(i);
      if (!l.length) return;
      say('Hazırlanıyor.');
      blobs(l)
        .then(function (bs) {
          var files = bs.map(function (b, k) {
            return new File([b], l[k].ad, { type: 'image/png' });
          });
          function fallback(m) {
            return saveAll(l, bs).then(function () {
              say(m);
            });
          }
          if (!navigator.canShare({ files: files }))
            return fallback('Bu cihaz bu kadar görseli paylaşamıyor, görseller indirildi.');
          return navigator.share({ files: files, title: '06urger' }).then(
            function () {
              say('Paylaşıldı.');
            },
            function (e) {
              if (e && e.name === 'AbortError') {
                say('');
                return;
              }
              return fallback('Paylaşım açılamadı, görsel indirildi.');
            }
          );
        })
        .catch(function () {
          say('Görsel hazırlanamadı.');
        });
    }

    /* ---------- olaylar ---------- */
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null,
        name,
        v;
      if (!b || !data || !root.contains(b)) return;
      if (b.hasAttribute('data-is')) {
        (b.getAttribute('data-is') === 'paylas' ? share : download)(
          b.hasAttribute('data-i') ? b.getAttribute('data-i') : null
        );
        return;
      }
      name = b.getAttribute('data-ad');
      if (!name) return;
      v = b.getAttribute('data-v');
      if (name === 'kind' && v !== st.kind) st.ara = '';
      if (name === 'kind' || name === 'key' || name === 'count') st.kapak = null; // kapak yeniden kendiliğinden belirlenir
      st[name] = name === 'count' ? Number(v) : name === 'kapak' ? v === '1' : v;
      draw();
    });
    root.addEventListener('input', function (e) {
      if (!e.target.classList.contains('st-ara')) return;
      st.ara = e.target.value;
      q('.st-liste').innerHTML = options();
    });

    (o.data
      ? Promise.resolve(o.data)
      : fetch((typeof o.site === 'string' ? o.site : '') + '/api/public/benchmark', {
          credentials: 'same-origin'
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
    )
      .then(function (d) {
        if (dead) return;
        data = d;
        if (!st.hal) st.hal = d.site && HALLER[d.site.logo] ? d.site.logo : 'cizim'; // önce sitede seçili olan
        var ps = (d.places || []).slice().sort(function (a, b) {
            return (a.rank || 999) - (b.rank || 999);
          }),
          bl = C.burgers(d),
          want = o.burger,
          hit;
        if (
          !ps.some(function (p) {
            return p.slug === st.slug;
          })
        )
          st.slug = ps[0] ? ps[0].slug : '';
        if (
          !C.categories(d).some(function (c) {
            return c[0] === st.key;
          })
        )
          st.key = 'genel';
        if (want)
          hit = bl.filter(function (b) {
            return typeof want === 'object'
              ? b.b.ad === want.ad && b.b.slug === want.slug
              : b.id === want || b.b.ad === want;
          })[0];
        if (!hit && o.slug && st.kind === 'hamburger')
          hit = bl.filter(function (b) {
            return b.b.slug === o.slug;
          })[0];
        st.burger = (hit || bl[0] || { id: '' }).id;
        draw();
        var on = q('.st-oge.st-on'),
          box = q('.st-liste');
        if (on && box) box.scrollTop = on.offsetTop - box.offsetTop - 60;
      })
      .catch(function (e) {
        if (dead) return;
        if (window.console) console.error(e);
        q('.st-ust').hidden = true;
        q('.st-kareler').innerHTML =
          '<p class="st-bos">Liste yüklenemedi. Bağlantını kontrol edip bu ekranı yeniden aç.</p>';
      });

    return {
      destroy: function () {
        if (dead) return;
        dead = true;
        token++;
        root.remove();
        canvases = [];
        slides = [];
      }
    };
  }

  /* ---------- pencere ---------- */
  function onKey(e) {
    if (!modal) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(modal.root.querySelectorAll('button, input, a[href]'), function (el) {
      return !el.disabled && el.offsetParent !== null;
    });
    if (!f.length) return;
    var first = f[0],
      last = f[f.length - 1],
      act = document.activeElement;
    if (!modal.root.contains(act)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && act === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && act === last) {
      e.preventDefault();
      first.focus();
    }
  }
  function open(o) {
    if (!window.Cards) {
      if (window.console) console.error('Paylaşım: cards.js yüklenmemiş');
      return;
    }
    close();
    var root = document.createElement('div');
    modal = { root: root, focus: document.activeElement, overflow: document.body.style.overflow };
    document.body.style.overflow = 'hidden';
    root.className = 'st-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Paylaşım görselleri');
    root.innerHTML =
      '<div class="st-panel"><header class="st-head"><div class="st-title">' +
      (window.Brand ? Brand.logo({ koyu: true }) : '') +
      '<span class="st-title-t">Paylaş</span></div>' +
      '<button type="button" class="st-close cam koyu" aria-label="Paylaşım ekranını kapat"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></header><div class="st-body"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      if (e.target === root || (e.target.closest && e.target.closest('.st-close'))) close();
    });
    document.addEventListener('keydown', onKey, true);
    modal.view = mount(root.querySelector('.st-body'), o);
    root.querySelector('.st-close').focus();
  }
  function close() {
    if (!modal) return;
    var m = modal;
    modal = null;
    document.removeEventListener('keydown', onKey, true);
    if (m.view) m.view.destroy();
    m.root.remove();
    document.body.style.overflow = m.overflow;
    if (m.focus && m.focus.focus) {
      try {
        m.focus.focus();
      } catch (e) {
        /* yok say */
      }
    }
  }

  // Derin bağlantı: /?studyo=<tür>&slug=&kriter=&format=&tema=&adet=
  function fromQuery() {
    var p = new URLSearchParams(location.search),
      k = p.get('studyo');
    if (!k) return false;
    open({
      kind: k,
      slug: p.get('slug'),
      key: p.get('kriter'),
      format: p.get('format'),
      theme: p.get('tema'),
      logo: p.get('logo'),
      hal: p.get('hal'),
      count: p.get('adet')
    });
    return true;
  }
  window.Studio = { mount: mount, open: open, close: close, fromQuery: fromQuery };
  function boot() {
    try {
      fromQuery();
    } catch (e) {
      if (window.console) console.error(e);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
