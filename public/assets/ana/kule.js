/* 06urger ana sahne: Atakule, imlecin geçtiği yerde erimiş cheddar gibi açılır; kulenin yuvarlak kısmının yerinde havada duran burger çıkar.
   Kütüphanesiz WebGL2. Üç geçiş: iz (sıvı alan) → maske (iz + akan perde) → görüntü.
   Kullanım: Kule.baslat({tuval, renkler, yazi, metin, burger, bosluk, ilerleme, katman}) → Promise<sahne>. WebGL yoksa reddeder, sayfa duran görselle kalır.
   katman: Katman (katman.js) verilirse burger sahne.katman({...}) ile katmanlarına ayrılır.
   metin: {a: {sol, sag}, b: {sol, sag}, hiza, ic, olcu}; a kule, b burger görünürken yazılan satırlar.
   @verir Kule */
(function () {
  'use strict';

  var IMG = { w: 1330, h: 2661, cx: 665, anten: 42, tepe: 396, dip: 1357, bas: 1012 }; // görsellerin ortak ölçüleri (piksel): kubbenin tepesi, yuvarlak kısmın dibi ve eni
  var SORU = ['Bu burger', 'nereden', 'görünüyor?'],
    METIN = { a: { sol: SORU }, b: { sol: SORU, sag: ['Ankara’dan.'] }, hiza: 'son' };
  var DELTA = 0.1; // peynir şeridinin maske aralığı

  var KOSE = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var ORTAK =
    '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;\n' +
    'float h1(float n){return fract(sin(n*127.1)*43758.5453);}\n' +
    'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    'float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n';

  // 1) iz: imlecin bıraktığı sıvı; sütun sütun aşağı süzülür, yavaşça kapanır
  var IZ =
    ORTAK +
    'uniform sampler2D uOnce;uniform vec2 uTx;uniform float uEn,uYar,uGuc,uSon,uKap,uZ,uDt;uniform vec4 uIz;\n' +
    'float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,r=b-a;float k=clamp(dot(q,r)/max(dot(r,r),1e-7),0.,1.);return length(q-r*k);}\n' +
    'void main(){vec2 p=vec2(v.x*uEn,1.-v.y);' +
    'float a=gn(vec2(p.x*12.,3.)),b=gn(vec2(p.x*29.,11.));' +
    'float dus=.0004+.0058*a*a*a+.0030*b*b*b*b;' +
    'vec2 w=vec2(gn(p*4.+vec2(uZ*.2,0.)),gn(p*4.+vec2(9.,-uZ*.17)))-.5;' +
    'vec2 s=p-vec2(0.,dus)*uDt+w*.0022*uDt;vec2 t=vec2(s.x/uEn,1.-s.y);' +
    'float f=texture(uOnce,t).r;' +
    'float m=.25*(texture(uOnce,t+vec2(uTx.x,0)).r+texture(uOnce,t-vec2(uTx.x,0)).r+texture(uOnce,t+vec2(0,uTx.y)).r+texture(uOnce,t-vec2(0,uTx.y)).r);' +
    'f=mix(f,m,.42);f=f*pow(uSon,uDt)-uKap*uDt;' +
    'float d=seg(p,uIz.xy,uIz.zw);d+=(gn(p*9.+uZ*.35)-.5)*.045;' +
    'f=max(f,uGuc*exp(-d*d/(uYar*uYar)));' +
    'o=vec4(clamp(f,0.,1.),0.,0.,1.);}';

  // 2) maske: iz + kaydırınca yukarıdan akan cheddar + açılış perdesi
  var MASKE =
    ORTAK +
    'uniform sampler2D uAlan;uniform float uEn,uSel,uSelUz,uBant,uPerde,uPerdeUz;const float D=' +
    DELTA.toFixed(2) +
    ';\n' +
    'float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}\n' +
    'float damla(vec2 p,float y0,float uz,float t){' +
    'float d=p.y-y0-.012*sin(p.x*7.+t)-.008*sin(p.x*17.+t*2.);float w=.082,id=floor(p.x/w);' +
    'for(int i=-2;i<=2;i++){float c=id+float(i),a=h1(c+t),b=h1(c*1.71+t+4.7);' +
    'float cx=(c+.5+(b-.5)*.6)*w,L=uz*(.1+a*a),r=w*(.10+.17*b);' +
    'float k=clamp((p.y-y0)/max(L,.001),0.,1.);' +
    'vec2 q=vec2(p.x-cx,p.y-clamp(p.y,y0-.2,y0+L));d=smin(d,length(q)-r*mix(.62,1.08,k*k*k),.055);}return d;}\n' +
    'void main(){vec2 p=vec2(v.x*uEn,1.-v.y);float m=texture(uAlan,v).r;' +
    'if(uSel>-1.5){float s=damla(p,uSel,uSelUz,1.3);float f=clamp(.5-D*.62-(s>0.?s*5.:s/uBant*1.62*D),0.,1.);float h=max(.1-abs(m-f),0.)/.1;m=max(m,f)+h*h*.025;}' +
    'float g=0.;if(uPerde>-1.5){g=clamp(.5-damla(p,uPerde,uPerdeUz,7.7)*4.,0.,1.);}' +
    'o=vec4(m,g,0.,1.);}';

  // 3) görüntü
  var GORUNTU =
    ORTAK +
    'uniform sampler2D uMaske,uYazi,uA,uB;uniform vec2 uBoy,uMTx;uniform vec4 uKonum,uKay;' +
    'uniform float uSatir,uOrta,uOn,uYaziAlfa,uPerdeAcik,uSis,uZ,uSal;uniform vec3 cGok,cAtes,cVurgu,cKrem;const float D=' +
    DELTA.toFixed(2) +
    ';\n' +
    'vec3 peynir(float t,vec2 yon,vec2 px){float s=2.*t-1.;float z=pow(max(1.-pow(abs(s),2.6),0.),.3846);' +
    'float pr=gn(px*.021)-.5,pr2=gn(px*.006+7.)-.5;vec3 n=normalize(vec3(yon*s*.92+vec2(pr,pr2)*.16*(1.-step(.9999,z)),z+.0001));' +
    'vec3 L=normalize(vec3(-.42,.78,.62));float f=dot(n,L);' +
    'vec3 koyu=cVurgu*vec3(.93,.66,.34);vec3 c=mix(koyu,cVurgu,smoothstep(-.35,.5,f));' +
    'c=mix(c,mix(cVurgu,vec3(1.),.30),smoothstep(.62,1.,f)*.55);' +
    'float sp=max(dot(n,normalize(L+vec3(0.,0.,1.))),0.);float ken=1.-step(.9999,z);' +
    'c=mix(c,vec3(1.,.992,.955),(smoothstep(.976,.994,sp)*.82+pow(sp,26.)*.14)*ken*smoothstep(.3,.62,gn(px*.013+3.)+.18));' +
    'float r=max(dot(n,normalize(vec3(.55,-.6,.35))),0.);c+=cVurgu*pow(r,5.)*.16*ken;return c;}\n' +
    'vec4 al(sampler2D s,vec2 t){float i=step(0.,t.x)*step(t.x,1.)*step(0.,t.y);return texture(s,vec2(t.x,min(t.y,.996)))*i;}\n' +
    'void main(){vec2 px=vec2(v.x,1.-v.y)*uBoy;vec4 ms=texture(uMaske,v);float m=ms.r;' +
    'vec2 e=uMTx*1.6;vec4 ax=texture(uMaske,v+vec2(e.x,0.)),bx=texture(uMaske,v-vec2(e.x,0.)),ay=texture(uMaske,v+vec2(0.,e.y)),by=texture(uMaske,v-vec2(0.,e.y));' +
    'vec2 g=vec2(ax.r-bx.r,ay.r-by.r);float gl=length(g);vec2 yon=g/max(gl,.010);' +
    'float kal=mix(.42,1.2,smoothstep(-.9,.9,yon.y))*(.82+.36*gn(px*.011+uZ*.12));float D0=D*kal,D1=D*mix(.55,.95,smoothstep(-.9,.9,yon.y));' +
    'float aa=max(fwidth(m)*.9,.0015);float a=smoothstep(.5-D0-aa,.5-D0+aa,m),b=smoothstep(.5+D1-aa,.5+D1+aa,m);' +
    // metin
    'float sol=step(px.x,uOrta),ust=step(px.y,uSatir);' +
    'float kx=mix(uKay.y,uKay.x,ust),ky=mix(uKay.w,uKay.z,ust);vec2 yp=px+vec2(mix(-kx,kx,sol),-ky);' +
    'float tamam=mix(step(uOrta,yp.x),step(yp.x,uOrta),sol);if(uOn>.5)tamam=1.;' +
    'vec3 yz=texture(uYazi,yp/uBoy).rgb*tamam*uYaziAlfa;' +
    // kule
    'vec2 t=(px-uKonum.xy)/uKonum.zw;vec4 kA=al(uA,t),kB=al(uB,t+vec2(0.,uSal));' +
    'float yer=smoothstep(uBoy.y,uBoy.y*.55,px.y);float sis=1.-uSis*(1.-yer);kA*=sis;kB*=sis;' +
    // dünya A: Ankara
    'float par=1.-.10*smoothstep(.25,1.15,length((px-vec2(uOrta,uBoy.y*.42))/uBoy.y));vec3 gA=cGok*par;' +
    'vec3 A=mix(gA,cKrem,max(yz.r,yz.b*(1.-uOn)));A=A*(1.-kA.a)+kA.rgb;A=mix(A,mix(cKrem,gA,kA.a),yz.b*uOn);' +
    // dünya B: 06urger
    'vec3 gB=cAtes;vec3 B=mix(gB,cVurgu,max(yz.g,yz.b*(1.-uOn)));B=B*(1.-kB.a)+kB.rgb;B=mix(B,mix(cVurgu,gB,kB.a),yz.b*uOn);' +
    // gölgeler: peynir A'nın üstünde durur, B'nin içine düşer
    'float gd=texture(uMaske,v+vec2(-6.,14.)/uBoy).r;A*=1.-.30*smoothstep(.5-D0-.045,.5-D0+.012,gd);' +
    'float gi=texture(uMaske,v+vec2(-4.,12.)/uBoy).r;B*=1.-.45*(1.-smoothstep(.5+D1-.02,.5+D1+.13,gi));' +
    'vec3 c=mix(A,peynir(clamp((m-.5+D0)/(D0+D1),0.,1.),yon,px),a);c=mix(c,B,b);' +
    // açılış perdesi
    'if(uPerdeAcik>.5){vec2 g2=vec2(ax.g-bx.g,ay.g-by.g);vec2 y2=g2/max(length(g2),.02);float a2=max(fwidth(ms.g)*.9,.002);' +
    'float gs=texture(uMaske,v+vec2(-6.,16.)/uBoy).g;c*=1.-.32*smoothstep(.22,.5,gs);' +
    'c=mix(c,peynir(clamp((ms.g-.5)/.3,0.,1.)*.5,y2,px),smoothstep(.5-a2,.5+a2,ms.g));}' +
    'o=vec4(c,1.);}';

  // ekran bütünüyle eridikten sonra: yalnız ikinci dünya (zemin, yazı, burger); iz ve maske hesaplanmaz
  var YALIN =
    ORTAK +
    'uniform sampler2D uYazi,uB;uniform vec2 uBoy;uniform vec4 uKonum,uKay;uniform float uOrta,uOn,uSal,uBur;uniform vec3 cAtes,cVurgu;\n' +
    'void main(){vec2 px=vec2(v.x,1.-v.y)*uBoy;float sol=step(px.x,uOrta);vec2 yp=px+vec2(mix(-uKay.x,uKay.x,sol),-uKay.z);' +
    'float tamam=mix(step(uOrta,yp.x),step(yp.x,uOrta),sol);if(uOn>.5)tamam=1.;float y=texture(uYazi,yp/uBoy).g*tamam*step(0.,yp.x)*step(yp.x,uBoy.x)*step(0.,yp.y);' +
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
    var yarim = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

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
    var P1, P2, P3, P4;
    try {
      P1 = program(IZ);
      P2 = program(MASKE);
      P3 = program(GORUNTU);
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
    function hedef(w, h) {
      var t = gl.createTexture(),
        f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (yarim) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { t: t, f: f, w: w, h: h };
    }
    function sil(x) {
      if (x) {
        gl.deleteTexture(x.t);
        gl.deleteFramebuffer(x.f);
      }
    }

    var kucuk =
      Math.min(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) < 1000 &&
      window.innerWidth < 800;
    var ek = kucuk ? '-m' : '',
      yol = o.yol || '/assets/img/';
    var isler = [yukle(yol + 'kule-aksam' + ek + '.webp'), yukle(yol + 'burger-' + (o.burger || 'sef') + ek + '.webp')],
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
        alan: null,
        alan2: null,
        maske: null,
        kaydir: 0,
        perde: 1.3,
        perdeUz: 0.34,
        giris: 0,
        renk: null,
        yazi: o.yazi,
        metin: o.metin || METIN,
        dik: false,
        kule: null,
        satir: 0,
        fare: { x: 0, y: 0, hx: 0, hy: 0, var: false },
        iz: null,
        guc: 0,
        gercek: null,
        bekle: 0,
        kal: [0.989, 0.001], // kal: açılan yerin kapanma hızı
        ac: 0,
        calisiyor: false,
        gorunur: true,
        kayip: false,
        z: 0,
        once: 0,
        kalite: Math.min(window.devicePixelRatio || 1, 1.5),
        olcum: [],
        olctu: false
      };
      var tA = doku(g[0], true),
        tB = doku(g[1], true),
        tY = doku(null, false),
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
        c.height = Math.round(H * k);
        x = c.getContext('2d');
        x.setTransform(k, 0, 0, k, 0, 0);
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = '#000';
        x.fillRect(0, 0, W, H);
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
        gl.bindTexture(gl.TEXTURE_2D, tY);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }

      function boyut(zorla) {
        var W = tuval.clientWidth,
          H = tuval.clientHeight;
        if (!W || !H) return;
        if (!zorla && W === S.W && Math.abs(H - S.H) < 1 && S.maske) return;
        S.W = W;
        S.H = H;
        tuval.width = Math.round(W * S.kalite);
        tuval.height = Math.round(H * S.kalite);
        sil(S.alan);
        sil(S.alan2);
        sil(S.maske);
        var ah = Math.min(260, Math.round(H / 3.6)),
          aw = Math.round((ah * W) / H);
        S.alan = hedef(aw, ah);
        S.alan2 = hedef(aw, ah);
        S.maske = hedef(Math.round(tuval.width / 2), Math.round(tuval.height / 2));
        S.iz = null;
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
        var W = S.W,
          H = S.H,
          K = S.kule,
          F = S.fare,
          n = S.z,
          u,
          d = Math.min(dt * 60, 3),
          p = S.kaydir;
        if (p >= 0.5495 && S.perde <= -0.7 && S.giris >= 1) return kareYalin(dt);
        // delik yalnızca imleci izler; imleç yokken kulenin üstünde kendi kendine ağır ağır gezer
        var gercek = F.var,
          hx = gercek ? F.hx : W / 2 + Math.sin(n * 0.47) * K.bas * 0.3,
          hy = gercek ? F.hy : K.cy + Math.sin(n * 0.71 + 1.2) * K.by * 0.24;
        if (gercek !== S.gercek) {
          // sahibi değişen delik uçup gitmez: eskisi yerinde kapanır, yenisi yerinde açılır
          S.bekle = gercek || S.gercek === null ? 0 : 2.5;
          S.gercek = gercek;
          S.guc = 0;
          S.iz = null;
          F.x = hx;
          F.y = hy;
        }
        S.bekle = Math.max(0, S.bekle - dt);
        if (S.bekle) {
          F.x = hx;
          F.y = hy;
          S.iz = null;
        }
        var yak = 1 - Math.pow(gercek ? 0.72 : 0.95, d);
        F.x += (hx - F.x) * yak;
        F.y += (hy - F.y) * yak;
        S.guc += ((S.giris > 0.55 && !S.bekle ? 1 : 0) - S.guc) * (1 - Math.pow(gercek ? 0.88 : 0.95, d));
        var nx = F.x / H,
          ny = F.y / H;
        if (!S.iz) S.iz = [nx, ny];
        var hiz = Math.min((Math.hypot(nx - S.iz[0], ny - S.iz[1]) / Math.max(d, 0.2)) * 14, 1);
        var yar = (S.dik ? 0.118 : 0.186) * (1 + 0.05 * Math.sin(n * 1.7) + 0.16 * hiz) * (0.4 + 0.6 * S.guc);

        gl.disable(gl.BLEND);
        gl.useProgram(P1.p);
        u = P1.u;
        bagla(0, S.alan.t, u.uOnce);
        gl.uniform2f(u.uTx, 1 / S.alan.w, 1 / S.alan.h);
        gl.uniform1f(u.uEn, W / H);
        gl.uniform1f(u.uYar, yar);
        gl.uniform1f(u.uGuc, S.guc * 1.02);
        gl.uniform1f(u.uSon, S.kal[0]);
        gl.uniform1f(u.uKap, S.kal[1]);
        gl.uniform1f(u.uZ, n);
        gl.uniform1f(u.uDt, d);
        gl.uniform4f(u.uIz, S.iz[0], S.iz[1], nx, ny);
        ciz(S.alan2.f, S.alan2.w, S.alan2.h);
        var t = S.alan;
        S.alan = S.alan2;
        S.alan2 = t;
        S.iz = [nx, ny];

        var kSel = ara(p, 0, 0.5),
          selUz = 0.3,
          bant = 0.15;
        gl.useProgram(P2.p);
        u = P2.u;
        bagla(0, S.alan.t, u.uAlan);
        gl.uniform1f(u.uEn, W / H);
        gl.uniform1f(u.uSel, p > 0.0005 ? -0.4 + kSel * 1.75 : -9);
        gl.uniform1f(u.uSelUz, selUz);
        gl.uniform1f(u.uBant, bant);
        gl.uniform1f(u.uPerde, S.perde > -0.7 ? S.perde : -9);
        gl.uniform1f(u.uPerdeUz, S.perdeUz);
        ciz(S.maske.f, S.maske.w, S.maske.h);

        // sahne hareketi: önce hafif yaklaş, sonra kule yere iner, harfler iki yana açılır
        var yk = 1 + 0.07 * yumusa(ara(p, 0, 0.6)) + 0.06 * (1 - S.giris),
          in1 = ara(p, 0.64, 0.96),
          inis = in1 * in1 * (3 - 2 * in1) * H * 1.12 + (1 - S.giris) * H * 0.1;
        var ac = ara(p, 0.6, 0.88);
        ac = ac * ac;
        gl.useProgram(P3.p);
        u = P3.u;
        bagla(0, S.maske.t, u.uMaske);
        bagla(1, tY, u.uYazi);
        bagla(2, tA, u.uA);
        bagla(3, tB, u.uB);
        gl.uniform2f(u.uBoy, W, H);
        gl.uniform2f(u.uMTx, 1 / S.maske.w, 1 / S.maske.h);
        gl.uniform4f(u.uKonum, W / 2 - (W / 2 - K.x) * yk, K.cy - (K.cy - K.y) * yk + inis, K.w * yk, K.h * yk);
        var gx = (1 - S.giris) * W * 0.12;
        if (S.dik) gl.uniform4f(u.uKay, 0, 0, -ac * H * 0.4 - (1 - S.giris) * 60, ac * H * 0.55 + (1 - S.giris) * 60);
        else gl.uniform4f(u.uKay, ac * W * 0.56 + gx, ac * W * 0.72 + gx * 1.6, 0, 0);
        gl.uniform1f(u.uSatir, S.satir);
        gl.uniform1f(u.uOrta, W / 2);
        gl.uniform1f(u.uOn, S.dik ? 1 : 0);
        gl.uniform1f(u.uYaziAlfa, 1);
        gl.uniform1f(u.uPerdeAcik, S.perde > -0.7 ? 1 : 0);
        gl.uniform1f(u.uZ, n);
        gl.uniform1f(u.uSis, 0);
        gl.uniform1f(u.uSal, Math.sin(n * 1.25) * 0.0035);
        gl.uniform3fv(u.cGok, S.renk.gok);
        gl.uniform3fv(u.cAtes, S.renk.ates);
        gl.uniform3fv(u.cVurgu, S.renk.vurgu);
        gl.uniform3fv(u.cKrem, S.renk.metin);
        ciz(null, tuval.width, tuval.height);
      }

      /* ekran tamamen eridi: yazılar iki yana çekilir, burger katmanlarına ayrılır */
      function kareYalin(dt) {
        var W = S.W,
          H = S.H,
          K = S.kule,
          n = S.z,
          u,
          yk = 1 + 0.07 * yumusa(ara(S.kaydir, 0, 0.6)),
          sal = Math.sin(n * 1.25) * 0.0035,
          ac = S.ac * S.ac,
          acik;
        acik = kat && kat.adim(dt, n, W, H, { s: K.s * yk, cx: W / 2, cy: K.cy - sal * K.h * yk }, S.fare);
        S.iz = null;
        S.guc = 0;
        S.fare.x = S.fare.hx;
        S.fare.y = S.fare.hy;
        gl.disable(gl.BLEND);
        gl.useProgram(P4.p);
        u = P4.u;
        bagla(0, tY, u.uYazi);
        bagla(1, tB, u.uB);
        gl.uniform2f(u.uBoy, W, H);
        gl.uniform4f(u.uKonum, W / 2 - (W / 2 - K.x) * yk, K.cy - (K.cy - K.y) * yk, K.w * yk, K.h * yk);
        if (S.dik) gl.uniform4f(u.uKay, 0, 0, -ac * H * 0.5, 0);
        else gl.uniform4f(u.uKay, ac * W * 0.56, 0, 0, 0);
        gl.uniform1f(u.uOrta, W / 2);
        gl.uniform1f(u.uOn, S.dik ? 1 : 0);
        gl.uniform1f(u.uSal, sal);
        gl.uniform1f(u.uBur, acik ? 0 : 1);
        gl.uniform3fv(u.cAtes, S.renk.ates);
        gl.uniform3fv(u.cVurgu, S.renk.vurgu);
        ciz(null, tuval.width, tuval.height);
        if (acik) kat.ciz(W, H, n, tuval, S.renk, tB);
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
          ist = requestAnimationFrame(dongu);
        }
      }

      function hareket(e) {
        var r = tuval.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top;
        S.fare.var = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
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
      } // parmak kalkınca delik kapanır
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

      boyut(true);
      // katmanlar sonradan yüklenir, açılışı bekletmez
      var katYuk = o.katman
        ? o.katman.kur(gl, { program: program, doku: doku, yukle: yukle, yol: yol, ek: ek }).then(function (k) {
            if (S.kayip) return null;
            kat = k;
            return k;
          })
        : null;
      return {
        durum: S,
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
            gl.deleteTexture(tB);
            tB = y;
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
          sil(S.alan);
          sil(S.alan2);
          sil(S.maske);
          [tA, tB, tY].forEach(function (t) {
            gl.deleteTexture(t);
          });
          if (kat) kat.yokEt();
          [P1, P2, P3, P4].forEach(function (p) {
            gl.deleteProgram(p.p);
          });
          gl.deleteBuffer(kare);
          var k = gl.getExtension('WEBGL_lose_context');
          if (k) k.loseContext();
        }
      };
    });
  }

  window.Kule = { baslat: baslat, olcu: IMG };
})();
