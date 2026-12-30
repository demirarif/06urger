/* 06urger ana sahnesi: Atakule ve onun yerinde duran burger. Kütüphanesiz WebGL2.
   İlk ekranı bir açılış parçası çizer (varsayılan durbun.js); burası ortak işleri yapar: tuval, görseller, yazılar, yerleşim, imleç, döngü,
   ekran bütünüyle mavi dünyaya geçince de yalnızca zemini, yazıyı ve burgeri çizer (kareYalin), burgeri katmanlarına katman.js ayırır.
   Kullanım: Kule.baslat({acilis, tuval, renkler, yazi, metin, boy, bosluk, ilerleme, katman}) → Promise<sahne>. WebGL yoksa reddeder, sayfa duran görselle kalır.
   acilis: {burger, katman, kur(arac)}; burger ve katman img/ içindeki görsellerin adı, kur açılışın işlevlerini döndürür:
     kare(dt) bir kareyi çizer · boyut() tuval boyu değişti · gelis(ortada, gecis, logoGelsin) sayfa açılırken · bitti() geliş bitti mi
     birak() sıra burgere geçti · zemin(x, y) nokta mavi dünyadaysa zeminin adı, değilse '' · delik() logonun üstüne gelen açıklık · yokEt()
   katman: Katman (katman.js) verilirse burger sahne.katman({...}) ile katmanlarına ayrılır.
   metin: {a: {sol, sag}, b: {sol, sag}, hiza, ic, olcu}; a kule, b burger görünürken yazılan satırlar.
   @verir Kule */
(function () {
  'use strict';

  var IMG = { w: 1330, h: 2661, cx: 665, anten: 42, tepe: 396, dip: 1357, bas: 1012 }; // görsellerin ortak ölçüleri (piksel): kubbenin tepesi, yuvarlak kısmın dibi ve eni
  var SORU = ['Bu burger', 'nereden', 'görünüyor?'],
    METIN = { a: { sol: SORU }, b: { sol: SORU, sag: ['Ankara’dan.'] }, hiza: 'son' };

  var KOSE = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var ORTAK =
    '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;\n' +
    'float h1(float n){return fract(sin(n*127.1)*43758.5453);}\n' +
    'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    'float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n';

  // ekran bütünüyle mavi dünyaya geçince: yalnızca zemin, yazı ve burger
  var YALIN =
    ORTAK +
    'uniform sampler2D uYazi,uB;uniform vec2 uBoy;uniform vec4 uKonum,uKay;uniform float uOrta,uOn,uSal,uBur;uniform vec3 cAtes,cVurgu;\n' +
    'void main(){vec2 px=vec2(v.x,1.-v.y)*uBoy;float sol=step(px.x,uOrta);vec2 yp=px+vec2(mix(-uKay.x,uKay.x,sol),-uKay.z);' +
    'float tamam=mix(step(uOrta,yp.x),step(yp.x,uOrta),sol);if(uOn>.5)tamam=1.-uKay.w;float y=texture(uYazi,yp/uBoy).g*tamam*step(0.,yp.x)*step(yp.x,uBoy.x)*step(0.,yp.y);' +
    'vec3 c=mix(cAtes,cVurgu,y);if(uBur>.5){vec2 t=(px-uKonum.xy)/uKonum.zw+vec2(0.,uSal);float i=step(0.,t.x)*step(t.x,1.)*step(0.,t.y)*step(t.y,1.);vec4 k=texture(uB,t)*i;c=c*(1.-k.a)+k.rgb;}o=vec4(c,1.);}';

  function renk(h) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(h).trim());
    return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [1, 0, 1];
  }
  function parlaklik(c) {
    var k = c.map(function (x) {
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
  }
  function karsitlik(a, b) {
    a = parlaklik(a);
    b = parlaklik(b);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  function yukle(src) {
    return new Promise(function (ok, no) {
      var i = new Image();
      i.decoding = 'async';
      i.onload = function () {
        (i.decode ? i.decode().catch(function () {}) : Promise.resolve()).then(function () {
          ok(i);
        });
      };
      i.onerror = function () {
        no(new Error('görsel yüklenemedi: ' + src));
      };
      i.src = src;
    });
  }
  function sinir(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function ara(p, a, b) {
    return sinir((p - a) / (b - a), 0, 1);
  }
  function yumusa(k) {
    return k * k * (3 - 2 * k);
  }

  function olc(ctx, t, spec, boy) {
    ctx.font =
      (spec.agirlik || 900) +
      ' ' +
      (typeof spec.genislik === 'string' ? spec.genislik : 'normal') +
      ' ' +
      boy +
      'px ' +
      spec.aile;
    try {
      ctx.letterSpacing = (spec.aralik || 0) * boy + 'px';
    } catch (e) {
      /* eski tarayıcı */
    }
    return ctx.measureText(t);
  }

  function baslat(o) {
    var tuval = o.tuval;
    var gl = tuval.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!o.sakla
    });
    if (!gl) return Promise.reject(new Error('webgl2 yok'));

    function sader(tip, kod) {
      var s = gl.createShader(tip);
      gl.shaderSource(s, kod);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    }
    function program(fr, ks) {
      var p = gl.createProgram();
      gl.attachShader(p, sader(gl.VERTEX_SHADER, ks || KOSE));
      gl.attachShader(p, sader(gl.FRAGMENT_SHADER, fr));
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
      var u = {},
        n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS),
        i,
        a;
      for (i = 0; i < n; i++) {
        a = gl.getActiveUniform(p, i);
        u[a.name] = gl.getUniformLocation(p, a.name);
      }
      return { p: p, u: u };
    }
    var P4;
    try {
      P4 = program(YALIN);
    } catch (e) {
      return Promise.reject(e);
    }
    var kare = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, kare);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function doku(kaynak, mip) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (kaynak) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kaynak);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mip && kaynak) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    var kucuk =
      Math.min(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) < 1000 &&
      window.innerWidth < 800;
    var ek = kucuk ? '-m' : '',
      yol = o.yol || '/assets/img/';
    var isler = [yukle(yol + 'kule-aksam' + ek + '.webp'), yukle(yol + 'burger-' + o.acilis.burger + ek + '.webp')],
      biten = 0;
    isler.forEach(function (i) {
      i.then(
        function () {
          biten++;
          if (o.ilerleme) o.ilerleme(biten / isler.length);
        },
        function () {}
      );
    });

    return Promise.all(isler).then(function (g) {
      var S = {
        W: 0,
        H: 0,
        dpr: 1,
        kaydir: 0,
        giris: 0,
        renk: null,
        yazi: o.yazi,
        metin: o.metin || METIN,
        dik: false,
        kule: null,
        B: 0, // tuvalin boyu. H yerleşimin boyudur: telefonda adres çubuğu açıkken görünen kadar; tuval çubuk kapanınca açılan yeri de doldurur
        gorselEn: g[0].naturalWidth, // iki boy var: masaüstü ve telefon (-m)
        satir: 0,
        fare: { x: 0, y: 0, hx: 0, hy: 0, var: false, parmak: false },
        bekle: 0,
        ac: 0,
        salGuc: 0, // havada duran burgerin salınması: kulenin üstünde dururken 0
        degisti: true, // ekranda duran kare eskidi, hiçbir şey kıpırdamasa da yeniden çizilsin
        calisiyor: false,
        gorunur: true,
        kayip: false,
        z: 0,
        once: 0,
        kalite: Math.min(window.devicePixelRatio || 1, 1.5),
        olcum: [],
        olctu: false
      };
      var resim = { kule: doku(g[0], true), burger: doku(g[1], true), yazi: doku(null, false) },
        ilkEkran = null, // açılış parçası
        kat = null;
      var yaziTuvali = document.createElement('canvas');

      function renkler(r) {
        S.renk = { gok: renk(r.gok), ates: renk(r.ates), vurgu: renk(r.vurgu), krem: renk(r.krem) };
        S.renk.koyu = S.renk.ates.map(function (x) {
          return x * 0.46;
        });
        S.renk.acik = S.renk.ates.map(function (x, i) {
          return x + (1 - x) * [0.36, 0.52, 0.86][i];
        }); // seçilmeyen katmanların iki tonu
        S.renk.metin =
          r.murekkep &&
          karsitlik(S.renk.krem, S.renk.gok) < 3.2 &&
          karsitlik(renk(r.murekkep), S.renk.gok) > karsitlik(S.renk.krem, S.renk.gok)
            ? renk(r.murekkep)
            : S.renk.krem;
      }
      renkler(o.renkler);

      function yerlestir() {
        var W = S.W,
          H = S.H,
          dik = (S.dik = W / H < 0.86);
        var b = dik && o.bosluk ? o.bosluk(W, H) : null; // dik ekranda üst çubuk ve alt panel için ayrılan yer (piksel)
        var bas = dik
          ? b
            ? Math.min(0.74 * W, 0.342 * H)
            : Math.min(0.82 * W, 0.37 * H)
          : Math.min(0.32 * W, 0.53 * H);
        var s = bas / IMG.bas,
          by = (IMG.dip - IMG.tepe) * s,
          tepe = b ? 0.97 * H - b.alt - by : (dik ? 0.385 : 0.205) * H;
        S.ya = b ? b.ust : 0.05 * H;
        S.kule = {
          s: s,
          x: W / 2 - IMG.cx * s,
          y: tepe - IMG.tepe * s,
          w: IMG.w * s,
          h: IMG.h * s,
          bas: bas,
          tepe: tepe,
          anten: tepe - (IMG.tepe - IMG.anten) * s,
          cy: tepe + by * 0.5,
          by: by
        };
      }

      /* metin: kule ve burger dünyasının satırları aynı ölçü ve yerle çizilir, ortak sözler üst üste gelir */
      function yaziCiz() {
        var W = S.W,
          H = S.H,
          k = S.kalite,
          c = yaziTuvali,
          x,
          sp = S.yazi,
          K = S.kule,
          T = S.metin,
          R = 200,
          en = 0.01,
          ust = 0.1,
          alt = 0,
          boy,
          M,
          adim;
        c.width = Math.round(W * k);
        c.height = Math.round(S.B * k);
        x = c.getContext('2d');
        x.setTransform(k, 0, 0, k, 0, 0);
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = '#000';
        x.fillRect(0, 0, W, S.B);
        x.globalCompositeOperation = 'lighter';
        function bic(t) {
          return sp.buyuk === false ? t : t.toLocaleUpperCase('tr');
        }
        function satirlar(d, yan) {
          return ((d || {})[yan] || []).map(bic);
        }
        var as = satirlar(T.a, 'sol'),
          ag = satirlar(T.a, 'sag'),
          bs = satirlar(T.b, 'sol'),
          bg = satirlar(T.b, 'sag');
        as.concat(ag, bs, bg, (T.olcu || []).map(bic)).forEach(function (t) {
          var m = olc(x, t, sp, R);
          en = Math.max(en, (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / R);
          ust = Math.max(ust, m.actualBoundingBoxAscent / R);
          alt = Math.max(alt, m.actualBoundingBoxDescent / R);
        });
        adim = ust + alt + 0.06;
        function blok(l, px, y, hiza, renkli) {
          x.fillStyle = renkli;
          l.forEach(function (t, i) {
            var m = olc(x, t, sp, boy),
              sol = m.actualBoundingBoxLeft,
              g = sol + m.actualBoundingBoxRight;
            x.fillText(t, px + sol - (hiza === 'sag' ? g : hiza === 'orta' ? g / 2 : 0), y + (ust + i * adim) * boy);
          });
        }
        if (!S.dik) {
          M = Math.max(20, 0.0222 * W);
          var ara2 = (T.ic ? 0.042 : 0.02) * W,
            kol = W / 2 - K.bas / 2 - ara2 - M,
            n = Math.max(as.length, ag.length, bs.length, bg.length, 1);
          boy = Math.min(kol / en, 0.2 * H, (1.02 * K.by) / (n * adim));
          var y0 = K.cy - ((n * adim - 0.06) * boy) / 2;
          var yer = function (l) {
            return y0 + (T.hiza === 'son' ? n - l.length : T.hiza === 'ust' ? 0 : (n - l.length) / 2) * adim * boy;
          };
          var sx = T.ic ? M + kol : M,
            gx = T.ic ? W - M - kol : W - M,
            sh = T.ic ? 'sag' : 'sol',
            gh = T.ic ? 'sol' : 'sag';
          blok(as, sx, yer(as), sh, '#f00');
          blok(bs, sx, yer(bs), sh, '#0f0');
          blok(ag, gx, yer(ag), gh, '#f00');
          blok(bg, gx, yer(bg), gh, '#0f0');
        } else {
          M = Math.max(14, 0.045 * W);
          var ya = S.ya,
            al = as.concat(ag),
            bl = bs.concat(bg);
          boy = Math.min(
            (W - 2 * M) / en,
            0.13 * H,
            (K.anten - ya) / (Math.max(al.length, 1) * adim),
            (K.tepe - 0.015 * H - ya) / (Math.max(bl.length, 1) * adim)
          );
          blok(al, W / 2, ya, 'orta', '#f00');
          blok(bl, W / 2, ya, 'orta', '#0f0');
        }
        S.satir = 9 * H; // bütün satırlar birlikte kayar
        gl.bindTexture(gl.TEXTURE_2D, resim.yazi);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        S.degisti = true;
      }

      function boyut(zorla) {
        var W = tuval.clientWidth,
          B = tuval.clientHeight,
          H = o.boy ? Math.min(o.boy(), B) : B;
        if (!W || !B) return;
        if (!zorla && W === S.W && Math.abs(H - S.H) < 1 && Math.abs(B - S.B) < 1) return;
        S.W = W;
        S.H = H;
        S.B = B;
        tuval.width = Math.round(W * S.kalite);
        tuval.height = Math.round(B * S.kalite);
        ilkEkran.boyut();
        yerlestir();
        yaziCiz();
      }

      function bagla(birim, t, yer) {
        gl.activeTexture(gl.TEXTURE0 + birim);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(yer, birim);
      }
      function ciz(f, w, h) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.viewport(0, 0, w, h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      function kare1(dt) {
        if (S.kaydir >= 0.5495 && ilkEkran.bitti()) {
          ilkEkran.birak();
          S.salGuc += (1 - S.salGuc) * (1 - Math.pow(0.97, dt * 60)); // yalnız kalan burger yavaş yavaş salınmaya başlar
          return kareYalin(dt);
        }
        ilkEkran.kare(dt);
      }

      /* ekran bütünüyle mavi dünyada: yazılar iki yana çekilir, burger katmanlarına ayrılır */
      function kareYalin(dt) {
        var W = S.W,
          H = S.H,
          K = S.kule,
          n = S.z,
          u,
          yk = 1 + 0.07 * yumusa(ara(S.kaydir, 0, 0.6)),
          sal = Math.sin(n * 1.25) * 0.0035 * S.salGuc,
          ac = S.ac * S.ac,
          acik;
        acik = kat && kat.adim(dt, n, W, H, { s: K.s * yk, cx: W / 2, cy: K.cy - sal * K.h * yk }, S.fare);
        gl.disable(gl.BLEND);
        gl.useProgram(P4.p);
        u = P4.u;
        bagla(0, resim.yazi, u.uYazi);
        bagla(1, resim.burger, u.uB);
        gl.uniform2f(u.uBoy, W, S.B);
        gl.uniform4f(u.uKonum, W / 2 - (W / 2 - K.x) * yk, K.cy - (K.cy - K.y) * yk, K.w * yk, K.h * yk);
        // dik ekranda yazı logonun altına girmeden, olduğu yerde solar
        if (S.dik) gl.uniform4f(u.uKay, 0, 0, -ac * H * 0.04, yumusa(ara(S.ac, 0, 0.55)));
        else gl.uniform4f(u.uKay, ac * W * 0.56, 0, 0, 0);
        gl.uniform1f(u.uOrta, W / 2);
        gl.uniform1f(u.uOn, S.dik ? 1 : 0);
        gl.uniform1f(u.uSal, sal);
        gl.uniform1f(u.uBur, acik ? 0 : 1);
        gl.uniform3fv(u.cAtes, S.renk.ates);
        gl.uniform3fv(u.cVurgu, S.renk.vurgu);
        ciz(null, tuval.width, tuval.height);
        if (acik) kat.ciz(W, S.B, n, tuval, S.renk, resim.burger);
      }

      // ekran kartı zorlanıyorsa çözünürlüğü düşür
      function olcumYap(dt) {
        if (S.olctu || S.giris < 1) return;
        S.olcum.push(dt);
        if (S.olcum.length >= 50) {
          var s = S.olcum.slice().sort(function (a, b) {
              return a - b;
            }),
            orta = s[25];
          if (orta > 0.024 && S.kalite > 0.8) {
            S.kalite = Math.max(0.75, S.kalite * 0.72);
            boyut(true);
            S.olcum = [];
          } else S.olctu = true;
        }
      }
      var ist = 0;
      function dongu(ms) {
        ist = 0;
        if (!S.calisiyor || !S.gorunur || S.kayip || document.hidden) {
          S.once = 0;
          return;
        }
        var dt = S.once ? Math.min((ms - S.once) / 1000, 0.1) : 1 / 60;
        S.once = ms;
        S.z += dt;
        kare1(dt);
        olcumYap(dt);
        ist = requestAnimationFrame(dongu);
      }
      function uyan() {
        if (!ist && S.calisiyor && S.gorunur && !document.hidden && !S.kayip) {
          S.once = 0;
          S.degisti = true;
          ist = requestAnimationFrame(dongu);
        }
      }

      function hareket(e) {
        var r = tuval.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top;
        S.fare.var = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
        S.fare.parmak = e.pointerType !== 'mouse';
        if (S.fare.var) {
          S.fare.hx = x;
          S.fare.hy = y;
        }
      }
      function ayrildi() {
        S.fare.var = false;
      }
      function birakti(e) {
        if (e.pointerType !== 'mouse') ayrildi();
      } // parmak kalkınca imleç yok sayılır
      window.addEventListener('pointermove', hareket, { passive: true });
      window.addEventListener('pointerdown', hareket, { passive: true });
      window.addEventListener('pointerup', birakti);
      window.addEventListener('pointercancel', birakti);
      document.documentElement.addEventListener('pointerleave', ayrildi);
      document.addEventListener('visibilitychange', uyan);
      var io =
        'IntersectionObserver' in window
          ? new IntersectionObserver(function (l) {
              S.gorunur = l[l.length - 1].isIntersecting;
              uyan();
            })
          : null;
      if (io) io.observe(tuval);
      var bz = 0;
      function yenidenBoyut() {
        clearTimeout(bz);
        bz = setTimeout(function () {
          if (!S.kayip) boyut();
        }, 120);
      }
      window.addEventListener('resize', yenidenBoyut);
      tuval.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        S.kayip = true;
        if (o.kayip) o.kayip();
      });

      try {
        ilkEkran = o.acilis.kur({
          gl: gl,
          S: S,
          tuval: tuval,
          doku: resim,
          ortak: ORTAK,
          program: program,
          bagla: bagla,
          ciz: ciz,
          ara: ara,
          sinir: sinir,
          yumusa: yumusa,
          yukle: function (ad) {
            return yukle(yol + ad + ek + '.webp').then(function (i) {
              return S.kayip ? null : doku(i, true);
            });
          }
        });
      } catch (e) {
        return Promise.reject(e);
      }
      boyut(true);
      // katmanlar sonradan yüklenir, açılışı bekletmez
      var katYuk = o.katman
        ? o.katman
            .kur(gl, { program: program, doku: doku, yukle: yukle, yol: yol, ad: o.acilis.katman, ek: ek })
            .then(function (k) {
              if (S.kayip) return null;
              kat = k;
              return k;
            })
        : null;
      return {
        durum: S,
        gelis: ilkEkran.gelis,
        bitti: ilkEkran.bitti,
        zemin: ilkEkran.zemin,
        delik: ilkEkran.delik,
        katmanlar: katYuk,
        /* h: {ac, sec, sonuk, alan, yazi}; yazi: soru ile cevabın iki yana çekilmesi (0..1) */
        katman: function (h) {
          S.ac = h.yazi || 0;
          if (kat) {
            kat.hal.ac = h.ac;
            kat.hal.sec = h.sec;
            kat.hal.sonuk = h.sonuk;
            kat.hal.alan = h.alan;
          }
        },
        kutular: function () {
          return kat ? kat.kutular() : null;
        },
        grup: function (x, y) {
          return kat ? kat.grup(x, y) : -1;
        },
        baslat: function () {
          S.calisiyor = true;
          uyan();
        },
        dur: function () {
          S.calisiyor = false;
        },
        kaydir: function (p) {
          S.kaydir = p;
        },
        renkler: renkler,
        yazi: function (y) {
          S.yazi = y;
          yaziCiz();
        },
        metin: function (m) {
          S.metin = m;
          yaziCiz();
        },
        burger: function (ad) {
          return yukle(yol + 'burger-' + ad + ek + '.webp').then(function (i) {
            var y = doku(i, true);
            gl.deleteTexture(resim.burger);
            resim.burger = y;
            S.degisti = true;
          });
        },
        tekKare: function (dt) {
          S.z += dt || 1 / 60;
          kare1(dt || 1 / 60);
        },
        yokEt: function () {
          S.calisiyor = false;
          cancelAnimationFrame(ist);
          if (io) io.disconnect();
          window.removeEventListener('pointermove', hareket);
          window.removeEventListener('pointerdown', hareket);
          window.removeEventListener('pointerup', birakti);
          window.removeEventListener('pointercancel', birakti);
          window.removeEventListener('resize', yenidenBoyut);
          document.documentElement.removeEventListener('pointerleave', ayrildi);
          document.removeEventListener('visibilitychange', uyan);
          Object.keys(resim).forEach(function (a) {
            gl.deleteTexture(resim[a]);
          });
          ilkEkran.yokEt();
          if (kat) kat.yokEt();
          gl.deleteProgram(P4.p);
          gl.deleteBuffer(kare);
          var k = gl.getExtension('WEBGL_lose_context');
          if (k) k.loseContext();
        }
      };
    });
  }

  window.Kule = { baslat: baslat, olcu: IMG };
})();
