/* 06urger katman sahnesi: kule.js'in çizdiği burgeri aynı tuvalde katmanlarına ayırır.
   Kapalı hâli ekrandaki burgerin kendisidir: katmanların görünen yüzü o görselden kesildi, altta kalan yerleri tamamlandı.
   Kule.baslat({..., katman: Katman}) ile bağlanır; sayfa sahne.katman({ac, sec, sonuk, alan}) ile sürer.
   ac: 0 kapalı, 1 açık · sec: altı kriterin vurgusu (0..1) · sonuk: seçilmeyenlerin maviye dönmesi · alan: {ust, alt} açık burgerin sığacağı yer (piksel)
   @verir Katman */
(function () {
  'use strict';

  // burger-katman-2.webp (eskisiyle aynı yerleşim): [dosyada x, y, en, boy, sahnede x, y]; sahne 1330x2661, burgerin ortası (665, 876.5). Susamlar 'susam' şeridinin içindedir.
  var BOY = [1000, 2044],
    MX = 665,
    MY = 876.5,
    YUK = 1005;
  var KAT = {
    ekmek: [6, 6, 925, 400, 203, 380],
    susam: [6, 418, 988, 82, 337, 373],
    sos: [6, 512, 895, 53, 219, 749],
    ch1: [6, 577, 962, 150, 185, 773],
    ch1a: [6, 739, 870, 134, 231, 786],
    k1: [6, 885, 929, 177, 202, 790],
    ch2: [6, 1074, 955, 152, 188, 945],
    ch2a: [6, 1238, 867, 121, 233, 959],
    k2: [6, 1371, 937, 174, 197, 962],
    domates: [6, 1557, 919, 58, 205, 1124],
    marul: [6, 1627, 988, 109, 172, 1149],
    marula: [6, 1748, 985, 125, 173, 1125],
    alt: [6, 1885, 896, 151, 217, 1229]
  };
  var SUSAM = [
    [0, 0, 45, 21, 634, 370],
    [49, 0, 36, 24, 592, 372],
    [89, 0, 30, 17, 679, 376],
    [123, 0, 25, 16, 716, 376],
    [152, 0, 51, 29, 667, 390],
    [207, 0, 36, 20, 743, 396],
    [247, 0, 31, 18, 479, 398],
    [282, 0, 28, 21, 604, 402],
    [314, 0, 27, 20, 718, 405],
    [345, 0, 31, 21, 437, 413],
    [380, 0, 34, 21, 476, 415],
    [418, 0, 33, 17, 649, 416],
    [455, 0, 33, 20, 521, 422],
    [492, 0, 27, 25, 587, 423],
    [523, 0, 31, 21, 811, 432],
    [558, 0, 33, 23, 398, 434],
    [595, 0, 44, 43, 867, 415],
    [643, 0, 35, 20, 739, 438],
    [682, 0, 34, 23, 903, 435],
    [720, 0, 37, 23, 638, 441],
    [761, 0, 37, 23, 422, 447],
    [802, 0, 26, 28, 505, 448],
    [832, 0, 28, 23, 849, 448],
    [864, 0, 34, 22, 764, 456],
    [902, 0, 23, 24, 933, 463],
    [929, 0, 24, 30, 853, 480],
    [0, 47, 28, 26, 954, 481],
    [32, 47, 29, 30, 384, 493],
    [65, 47, 26, 28, 433, 514],
    [95, 47, 34, 16, 751, 384],
    [133, 47, 39, 20, 517, 386],
    [176, 47, 39, 21, 803, 391],
    [219, 47, 30, 21, 566, 392],
    [253, 47, 38, 26, 838, 402],
    [295, 47, 37, 27, 873, 415],
    [336, 47, 29, 23, 373, 461],
    [369, 47, 33, 28, 335, 491],
    [406, 47, 23, 18, 551, 384],
    [433, 47, 27, 18, 781, 387],
    [464, 47, 18, 14, 504, 393],
    [486, 47, 35, 24, 536, 396],
    [525, 47, 30, 25, 822, 404],
    [559, 47, 33, 35, 347, 463]
  ];
  var YAR = {
    ekmek: [
      11, 132, 185, 227, 260, 287, 313, 334, 352, 370, 385, 398, 411, 422, 431, 442, 449, 455, 459, 463, 465, 464, 461,
      461
    ],
    alt: [
      413, 446, 450, 451, 450, 449, 449, 448, 447, 446, 445, 444, 441, 439, 436, 433, 429, 424, 417, 410, 398, 385, 328,
      205
    ]
  };

  var DIZI = ['ekmek', 'sos', 'ch1', 'k1', 'ch2', 'k2', 'domates', 'marul', 'alt'],
    ARA = [84, 64, 126, 76, 126, 72, 62, 78]; // komşu iki katmanın açıkken arası
  var GRUP = { k1: 0, k2: 0, ekmek: 1, sos: 1, alt: 1, ch1: 2, ch2: 2, marul: 3, domates: 4, susam: 5 }; // sıra: et, denge, özgünlük, memnuniyet, liste, hacim
  var ARKA = { ch1a: 'ch1', ch2a: 'ch2', marula: 'marul' };
  // peynir ipleri: üstteki ve alttaki katman, bağlandıkları yer, [üst x, alt x, kalınlık, koptuğu boy]
  var IP = {
    a: {
      ust: 'ch1',
      alt: 'k1',
      yu: 822,
      ya: 802,
      ip: [
        [275, 288, 15, 64],
        [452, 436, 25, 118],
        [522, 531, 12, 50],
        [702, 690, 18, 86],
        [862, 878, 27, 190],
        [934, 926, 11, 44],
        [1050, 1038, 16, 74]
      ]
    },
    b: {
      ust: 'k1',
      alt: 'ch2',
      yu: 952,
      ya: 958,
      ip: [
        [292, 280, 17, 58],
        [402, 414, 22, 84],
        [548, 541, 12, 40],
        [636, 652, 24, 150],
        [772, 760, 14, 52],
        [908, 921, 21, 78],
        [1022, 1014, 13, 44]
      ]
    },
    c: {
      ust: 'ch2',
      alt: 'k2',
      yu: 1004,
      ya: 980,
      ip: [
        [262, 276, 14, 60],
        [330, 318, 24, 200],
        [566, 578, 20, 92],
        [640, 632, 12, 48],
        [792, 806, 26, 128],
        [958, 946, 17, 76],
        [1046, 1052, 12, 46]
      ]
    }
  };
  var SIRA = [
    'alt',
    'marula',
    'domates',
    'marul',
    'ch2a',
    '*c',
    'k2',
    '*b',
    'ch2',
    'ch1a',
    '*a',
    'k1',
    'ch1',
    'sos',
    'ekmek',
    '*susam'
  ]; // arkadan öne

  var KOSE =
    '#version 300 es\nlayout(location=0) in vec2 k;out vec2 q;uniform vec4 uKut,uKam;uniform vec2 uBuyuk,uEkran;uniform float uEg,uPay;' +
    'void main(){q=k*uKut.zw;q.x+=(k.x*2.-1.)*uPay;vec2 m=uKut.xy+uKut.zw*.5,d=(q-uKut.zw*.5)*uBuyuk;float c=cos(uEg),s=sin(uEg);d=vec2(d.x*c-d.y*s,d.x*s+d.y*c);' +
    'vec2 e=(m+d-vec2(665.,876.5))*uKam.x+uKam.yz;gl_Position=vec4(e.x/uEkran.x*2.-1.,1.-e.y/uEkran.y*2.,0.,1.);}';
  var DUO =
    'vec4 duo(vec4 c,float k){float l=dot(c.rgb,vec3(.34,.52,.14))/max(c.a,.001);vec3 d=mix(uKoyu,uAcik,smoothstep(.02,.92,l))*c.a;return vec4(mix(c.rgb,d,k),c.a);}\n';
  // katman: silindir gibi kendi ekseninde döner (kenarlar yerinde kalır), üst komşusu yakınken gölgelenir
  var KATMAN =
    '#version 300 es\nprecision highp float;in vec2 q;out vec4 o;uniform sampler2D uDoku;uniform vec4 uYer;uniform vec2 uBoy;uniform float uDon,uEks,uSonuk,uIsik,uAlfa,uGolge,uR[24];uniform vec3 uKoyu,uAcik;\n' +
    DUO +
    'void main(){float f=clamp(q.y/uYer.w,0.,1.)*23.;int i=int(f);float R=mix(uR[i],uR[min(i+1,23)],fract(f)),dx=q.x-uEks;' +
    'float x=q.x-sqrt(max(R*R-dx*dx,0.))*uDon;vec4 c=texture(uDoku,(uYer.xy+vec2(clamp(x,-5.,uYer.z+5.),q.y))/uBoy);' +
    'c.rgb*=(1.-uGolge*exp(-q.y/17.))*uIsik;o=duo(c,uSonuk)*uAlfa;}';
  // peynir ipi: gerildikçe incelir, boyunu aşınca kopar ve uçlarına çekilir
  var IPLER =
    '#version 300 es\nprecision highp float;in vec2 q;out vec4 o;uniform vec4 uIp[7],uKut;uniform float uB,uZ,uSonuk,uPik;uniform vec3 uKoyu,uAcik;\n' +
    DUO +
    'void main(){float en=-1e3,nx=0.,ty=0.;for(int i=0;i<7;i++){vec4 k=uIp[i];float s=uB/k.w,t=q.y/uB,a=q.y,b=uB-q.y,lam=5.+k.z*.62;' +
    'float xc=mix(k.x,k.y,t)+sin(t*3.1416)*k.z*.22*sin(uZ*1.3+float(i)*2.3);float hw;' +
    'if(s<1.)hw=k.z*(exp(-a/lam)+exp(-b/lam))+k.z*.40*pow(1.-s,.6)+.9;' +
    'else{float c=exp(-(s-1.)*4.2),u=mix(4.+k.z*.42,k.w*.50,c),d=k.w*.36*c;' +
    'float lu=min(lam,u*.42),ld=min(lam,d*.42),ru=min(k.z*.30,u*.5),rd=min(k.z*.22,d*.5);float hu=a<u?k.z*exp(-a/lu)*mix(.55,1.,c)+ru*sqrt(max(1.-pow(max(a-u+ru,0.)/ru,2.),0.)):-1e3,hd=b<d&&d>4.?k.z*exp(-b/ld)*c+rd*sqrt(max(1.-pow(max(b-d+rd,0.)/rd,2.),0.)):-1e3;hw=max(hu,hd);}' +
    'float e=hw-abs(q.x-xc);if(e>en){en=e;nx=clamp((q.x-xc)/max(hw,.5),-1.,1.);ty=t;}}' +
    'float al=clamp(en*uPik+.5,0.,1.);if(al<=0.)discard;float nz=sqrt(max(1.-nx*nx,0.));vec3 n=vec3(nx,.12,nz),L=normalize(vec3(-.45,.55,.7));float f=dot(n,L);' +
    'vec3 c=mix(vec3(.74,.36,.02),vec3(.99,.67,.10),smoothstep(-.25,.62,f));c=mix(c,vec3(1.,.87,.52),smoothstep(.70,1.,f)*.8);c+=vec3(.5,.45,.35)*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),40.);' +
    'o=duo(vec4(min(c,1.),1.),uSonuk)*al;}';

  function sinir(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function yumusa(k) {
    return k * k * (3 - 2 * k);
  }
  function yumusa5(k) {
    return k * k * k * (k * (6 * k - 15) + 10);
  }
  function rast(i, j) {
    var v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function kur(gl, arac) {
    return arac.yukle(arac.yol + 'burger-' + arac.ad + arac.ek + '.webp').then(function (gorsel) {
      var PK = arac.program(KATMAN, KOSE),
        PI = arac.program(IPLER, KOSE),
        tK = arac.doku(gorsel, true);
      var vao = gl.createVertexArray(),
        tampon = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      var R = {};
      Object.keys(KAT).forEach(function (a) {
        var k = KAT[a],
          v = YAR[a],
          d = [];
        for (var i = 0; i < 24; i++) d.push(v ? v[i] + 8 : Math.max(MX - k[4], k[4] + k[2] - MX) + 13);
        R[a] = new Float32Array(d);
      });
      var ipVeri = {};
      Object.keys(IP).forEach(function (a) {
        var d = [];
        IP[a].ip.forEach(function (p) {
          d.push(p[0] - 150, p[1] - 150, p[2], p[3]);
        });
        ipVeri[a] = new Float32Array(d);
      });
      var susam = SUSAM.map(function (s, i) {
        return { k: s, x: s[4] + s[2] / 2, y: s[5] + s[3] / 2, r: [rast(i, 1), rast(i, 2), rast(i, 3), rast(i, 4)] };
      });

      var H = { ac: 0, sec: [0, 0, 0, 0, 0, 0], sonuk: 0, alan: null },
        D = { y: [], v: [], don: [], sec: [0, 0, 0, 0, 0, 0], sonuk: 0, imlec: 0, acik: 0, kam: null, toplam: 0 };
      DIZI.forEach(function () {
        D.y.push(0);
        D.v.push(0);
        D.don.push(0);
      });

      function aralar(ac) {
        // iki komşunun arası; açılış yukarıdan aşağı sırayla olur
        var son = ARA.length - 1,
          g = [],
          i,
          t;
        for (i = 0; i <= son; i++) {
          t = sinir((ac - (0.42 * i) / son) / 0.58, 0, 1);
          g.push(ARA[i] * yumusa5(t) + 20 * Math.max(D.sec[GRUP[DIZI[i]]], D.sec[GRUP[DIZI[i + 1]]]) * t);
        }
        return g;
      }

      /* temel: kapalı burgerin ekrandaki yeri {s, cx, cy}; dönen değer: katmanlar çizilecek mi */
      function adim(dt, n, W, Hh, temel, fare) {
        var ac = H.ac,
          i,
          a,
          top = 0,
          g,
          k1 = 1 - Math.pow(0.86, dt * 60),
          hiz = 0;
        for (i = 0; i < 6; i++) D.sec[i] += (H.sec[i] - D.sec[i]) * k1;
        D.sonuk += (H.sonuk - D.sonuk) * k1;
        if (ac <= 0 && D.acik < 0.4) {
          D.acik = 0;
          for (i = 0; i < D.y.length; i++) {
            D.y[i] = D.v[i] = D.don[i] = 0;
          }
          return false;
        }
        g = aralar(ac);
        for (i = 0; i < g.length; i++) top += g[i];
        var y = -top / 2,
          w = 17,
          z = 0.66,
          alt = Math.max(1, Math.ceil(dt / 0.009)),
          h = dt / alt,
          j;
        D.imlec +=
          ((fare.var ? sinir((fare.hx - W / 2) / (W / 2), -1, 1) : 0) - D.imlec) * (1 - Math.pow(0.93, dt * 60));
        for (i = 0; i < DIZI.length; i++) {
          for (j = 0; j < alt; j++) {
            D.v[i] += (w * w * (y - D.y[i]) - 2 * z * w * D.v[i]) * h;
            D.y[i] += D.v[i] * h;
          }
          hiz = Math.max(hiz, Math.abs(D.v[i]));
          a = sinir((ac - (0.42 * i) / DIZI.length) / 0.58, 0, 1);
          var don =
            (i % 2 ? -1 : 1) * 0.17 * Math.sin(Math.PI * a) +
            yumusa(a) * (0.03 * Math.sin(n * 0.52 + i * 0.85) + D.imlec * (0.15 - i * 0.007));
          D.don[i] += (don - D.don[i]) * (1 - Math.pow(0.9 - 0.006 * i, dt * 60));
          y += g[i] || 0;
        }
        var acik = 0;
        for (i = 1; i < D.y.length; i++) acik += Math.abs(D.y[i] - D.y[i - 1]);
        D.acik = acik + (hiz > 2 ? 0.5 : 0);
        D.toplam = top;
        // sahnedeki yer: kapalıyken burgerin kendi yeri, açıldıkça ayrılan alanın ortası
        var e = yumusa(sinir(ac / 0.85, 0, 1)),
          boy = YUK + top + 70 * e,
          tam =
            YUK +
            ARA.reduce(function (p, q) {
              return p + q;
            }, 0) +
            96,
          al = H.alan || { ust: 0.1 * Hh, alt: 0.97 * Hh };
        var sB = Math.min((al.alt - al.ust) / tam, temel.s * 1.02, (al.en || W) / 1010),
          cB = (al.ust + al.alt) / 2 + 26 * sB;
        D.kam = {
          s: temel.s + (sB - temel.s) * e,
          cx: temel.cx + ((al.x || temel.cx) - temel.cx) * e,
          cy: temel.cy + (cB - temel.cy) * e,
          e: e,
          boy: boy
        };
        return true;
      }

      function bagla(P, W, Hh, r) {
        gl.useProgram(P.p);
        var u = P.u,
          K = D.kam;
        gl.uniform4f(u.uKam, K.s, K.cx, K.cy, 0);
        gl.uniform2f(u.uEkran, W, Hh);
        gl.uniform3fv(u.uKoyu, r.koyu);
        gl.uniform3fv(u.uAcik, r.acik);
        return u;
      }
      function sira(ad) {
        return DIZI.indexOf(ARKA[ad] || ad);
      }
      function sal(i, n) {
        return D.kam.e * 5.5 * Math.sin(n * 1.05 + i * 0.6);
      }

      function ciz(W, Hh, n, tuval, r, kapali) {
        var u = bagla(PK, W, Hh, r),
          e = D.kam.e,
          hangi = PK,
          kal = 1 - yumusa(sinir(D.acik / 18, 0, 1)); // kal: ekrandaki burgerin kendisinin payı
        gl.bindVertexArray(vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, tuval.width, tuval.height);
        gl.activeTexture(gl.TEXTURE0);
        function program(P) {
          if (hangi !== P) {
            u = bagla(P, W, Hh, r);
            hangi = P;
          }
        }
        function katman(ad) {
          program(PK);
          gl.bindTexture(gl.TEXTURE_2D, tK);
          gl.uniform1i(u.uDoku, 0);
          var k = KAT[ad],
            i = sira(ad),
            s = D.sec[GRUP[ARKA[ad] || ad]],
            b = 1 + 0.045 * s,
            ara = i > 0 ? D.y[i] - D.y[i - 1] : 99;
          gl.uniform4f(u.uKut, k[4], k[5] + D.y[i] + sal(i, n), k[2], k[3]);
          gl.uniform2f(u.uBuyuk, b, b);
          gl.uniform1f(u.uEg, e * 0.0055 * Math.sin(n * 0.66 + i * 1.9));
          gl.uniform4f(u.uYer, k[0], k[1], k[2], k[3]);
          gl.uniform2f(u.uBoy, BOY[0], BOY[1]);
          gl.uniform1f(u.uDon, Math.sin(D.don[i]) * (1 - kal));
          gl.uniform1f(u.uEks, MX - k[4]);
          gl.uniform1fv(u['uR[0]'], R[ad]);
          gl.uniform1f(u.uSonuk, 0.97 * D.sonuk * (1 - s));
          gl.uniform1f(u.uIsik, 1 + 0.05 * s);
          gl.uniform1f(u.uAlfa, 1);
          gl.uniform1f(u.uPay, 16);
          gl.uniform1f(u.uGolge, 0.5 * Math.exp(-Math.max(ara, 0) / 20));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        function ipler(ad) {
          var p = IP[ad],
            iu = DIZI.indexOf(p.ust),
            ia = DIZI.indexOf(p.alt),
            y0 = p.yu + D.y[iu] + sal(iu, n),
            boy = p.ya + D.y[ia] + sal(ia, n) - y0;
          if (boy < 3) return;
          program(PI);
          gl.uniform4f(u.uKut, 150, y0, 1030, boy);
          gl.uniform2f(u.uBuyuk, 1, 1);
          gl.uniform1f(u.uEg, 0);
          gl.uniform1f(u.uPay, 0);
          gl.uniform4fv(u['uIp[0]'], ipVeri[ad]);
          gl.uniform1f(u.uB, boy);
          gl.uniform1f(u.uZ, n);
          gl.uniform1f(u.uPik, (D.kam.s * tuval.width) / W);
          gl.uniform1f(u.uSonuk, 0.97 * D.sonuk * (1 - D.sec[2]));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        function susamlar() {
          program(PK);
          gl.bindTexture(gl.TEXTURE_2D, tK);
          gl.uniform1i(u.uDoku, 0);
          var s = D.sec[5],
            a = yumusa5(sinir(H.ac / 0.62, 0, 1)),
            S = KAT.susam,
            dn = Math.sin(D.don[0]) * (1 - kal);
          gl.uniform2f(u.uBoy, BOY[0], BOY[1]);
          gl.uniform1f(u.uPay, 0);
          gl.uniform1f(u.uDon, 0);
          gl.uniform1f(u.uEks, 0);
          gl.uniform1f(u.uGolge, 0);
          gl.uniform1f(u.uAlfa, 1);
          gl.uniform1f(u.uSonuk, 0.97 * D.sonuk * (1 - s));
          gl.uniform1f(u.uIsik, 1 + 0.06 * s);
          for (var i = 0; i < susam.length; i++) {
            var t = susam[i],
              k = t.k,
              dx = t.x - MX,
              f = sinir((t.y - KAT.ekmek[5]) / KAT.ekmek[3], 0, 1) * 23,
              Ry = YAR.ekmek[Math.floor(f)],
              c = a * (0.55 + 0.45 * t.r[3]),
              b = 1 + 0.28 * s;
            var x =
              dx * (0.05 * a + 0.16 * s) +
              (t.r[1] - 0.5) * 34 * a +
              Math.sqrt(Math.max(Ry * Ry - dx * dx, 0)) * dn * (1 - 0.5 * a);
            var y =
              D.y[0] +
              sal(0, n) * (1 - a) -
              (16 + 64 * t.r[0]) * c -
              (22 + 46 * t.r[2]) * s +
              5.5 * a * Math.sin(n * (0.8 + t.r[0]) + t.r[1] * 6.28);
            gl.uniform4f(u.uKut, k[4] + x, k[5] + y, k[2], k[3]);
            gl.uniform2f(u.uBuyuk, b, b);
            gl.uniform1f(u.uEg, (t.r[2] - 0.5) * 2.6 * a + 0.35 * s * Math.sin(n * 0.9 + i));
            gl.uniform4f(u.uYer, S[0] + k[0], S[1] + k[1], k[2], k[3]);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
        SIRA.forEach(function (ad) {
          if (ad === '*susam') susamlar();
          else if (ad.charAt(0) === '*') ipler(ad.charAt(1));
          else katman(ad);
        });
        // ilk kıpırtıda ekrandaki burgerin kendisi üstte durur ve çözülür: geçiş görünmez
        if (kal > 0.002) {
          program(PK);
          gl.bindTexture(gl.TEXTURE_2D, kapali);
          gl.uniform1i(u.uDoku, 0);
          gl.uniform4f(u.uKut, 0, 300, 1330, 1160);
          gl.uniform2f(u.uBuyuk, 1, 1);
          gl.uniform1f(u.uEg, 0);
          gl.uniform4f(u.uYer, 0, 300, 1330, 1160);
          gl.uniform2f(u.uBoy, 1330, 2661);
          gl.uniform1f(u.uPay, 0);
          gl.uniform1f(u.uDon, 0);
          gl.uniform1f(u.uEks, 0);
          gl.uniform1f(u.uGolge, 0);
          gl.uniform1f(u.uIsik, 1);
          gl.uniform1f(u.uSonuk, 0);
          gl.uniform1f(u.uAlfa, kal);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }

      /* katmanların ekrandaki yerleri (piksel); sayfa çizgileri ve imleci bununla bağlar */
      function kutular() {
        if (!D.kam) return null;
        var K = D.kam,
          c = {};
        DIZI.forEach(function (ad, i) {
          var k = KAT[ad];
          c[ad] = {
            sol: K.cx + (k[4] - MX) * K.s,
            sag: K.cx + (k[4] + k[2] - MX) * K.s,
            ust: K.cy + (k[5] + D.y[i] - MY) * K.s,
            alt: K.cy + (k[5] + k[3] + D.y[i] - MY) * K.s
          };
        });
        c.susam = {
          sol: K.cx - 240 * K.s,
          sag: K.cx + 240 * K.s,
          ust: K.cy + (KAT.susam[5] + D.y[0] - 90 - MY) * K.s,
          alt: K.cy + (KAT.susam[5] + D.y[0] + 40 - MY) * K.s
        };
        return c;
      }
      function grup(x, y) {
        // ekrandaki noktada hangi kriterin katmanı var
        var c = kutular(),
          en = 1e9,
          b = -1;
        if (!c || H.ac < 0.9) return -1;
        Object.keys(c).forEach(function (ad) {
          var k = c[ad];
          if (x < k.sol - 6 || x > k.sag + 6) return;
          var d = y < k.ust ? k.ust - y : y > k.alt ? y - k.alt : 0;
          if (ad === 'ekmek' && y < c.susam.alt) d = 2;
          if (d < en) {
            en = d;
            b = GRUP[ad];
          }
        });
        return en < 14 ? b : -1;
      }
      return {
        hal: H,
        durum: D,
        adim: adim,
        ciz: ciz,
        kutular: kutular,
        grup: grup,
        yokEt: function () {
          gl.deleteTexture(tK);
          gl.deleteBuffer(tampon);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(PK.p);
          gl.deleteProgram(PI.p);
        }
      };
    });
  }

  window.Katman = { kur: kur, dizi: DIZI, grup: GRUP };
})();
