/* 06urger katman sahnesi: kule.js'in çizdiği burgeri aynı tuvalde katmanlarına ayırır.
   Kapalı hali ekrandaki burgerin kendisidir: burger-sef-3 bu katmanların üst üste konmuş halidir. Katmanlar hafif yukarıdan görünür, her birinin üst yüzü vardır;
   kapalıyken üstteki o yüzü örter, bu yüzden arkadan öne çizmek yeter.
   Kule.baslat({..., katman: Katman}) ile bağlanır; sayfa sahne.katman({ac, sec, sonuk, alan}) ile sürer.
   ac: 0 kapalı, 1 açık · sec: altı kriterin vurgusu (0..1) · sonuk: seçilmeyenlerin maviye dönmesi · alan: {ust, alt} açık burgerin sığacağı yer (piksel)
   @verir Katman */
(function () {
  'use strict';

  // burger-katman-3.webp: [dosyada x, y, en, boy, sahnede x, y]; sahne 1330x2661. Susamlar 'susam' şeridinin içindedir.
  var BOY = [1031, 2080],
    MX = 665, // burgerin ekseni
    MY = 876.5, // sahnede ekrandaki yere oturan nokta (kule.js: K.cy)
    UST = 338,
    DIP = 1383, // kapalı burgerin tepesi ve dibi
    OLCEK = 0.965; // yeni burger eskisinden biraz uzun: kapalıyken eskisinin boyunda dursun diye küçülür, dibi yerinde kalır (burger-sef-3 de bu ölçekte)
  var KAT = {
    ekmek: [6, 6, 866, 364, 232, 342],
    susam: [6, 382, 988, 82, 355, 335],
    sos: [6, 476, 870, 156, 219, 634],
    ch1: [6, 644, 941, 191, 199, 694],
    k1: [6, 847, 921, 189, 206, 709],
    ch2: [6, 1048, 955, 169, 190, 840],
    k2: [6, 1229, 930, 193, 203, 859],
    domates: [6, 1434, 852, 184, 240, 948],
    marul: [6, 1630, 1019, 218, 158, 1046],
    alt: [6, 1860, 869, 214, 233, 1169]
  };
  /* açık burger bilerek düzgün durmaz (Arif, 30 Aralık 2026: "dikey ayrılsın ama böyle çok düzgün olmasın"). Her katman:
     [eğimi (derece), yana kayması, altındaki katmandan uzaklaşması (piksel)]. Kapanınca üçü de sıfır olur */
  var ACIK = {
    ekmek: [-1.8, -10, 86],
    sos: [1.3, 14, 106],
    ch1: [-1.1, -8, 142],
    k1: [1.6, 10, 76],
    ch2: [-0.9, -14, 126],
    k2: [1.4, 6, 118],
    domates: [-2.1, -12, 98],
    marul: [1.2, 8, 106],
    alt: [-0.9, -4, 0]
  };
  var SUSAM = [
    [0, 0, 45, 21, 634, 336],
    [49, 0, 36, 24, 595, 335],
    [89, 0, 30, 17, 677, 338],
    [123, 0, 25, 16, 698, 339],
    [152, 0, 51, 29, 665, 350],
    [207, 0, 36, 20, 736, 356],
    [247, 0, 31, 18, 500, 358],
    [282, 0, 28, 21, 607, 361],
    [314, 0, 27, 20, 713, 364],
    [345, 0, 31, 21, 460, 371],
    [380, 0, 34, 21, 487, 373],
    [418, 0, 33, 17, 648, 374],
    [455, 0, 33, 20, 529, 379],
    [492, 0, 27, 25, 591, 380],
    [523, 0, 31, 21, 800, 388],
    [558, 0, 33, 23, 418, 390],
    [595, 0, 44, 43, 852, 372],
    [643, 0, 35, 20, 733, 394],
    [682, 0, 34, 23, 881, 391],
    [720, 0, 37, 23, 638, 396],
    [761, 0, 37, 23, 436, 402],
    [802, 0, 26, 28, 514, 403],
    [832, 0, 28, 23, 836, 403],
    [864, 0, 34, 22, 756, 410],
    [902, 0, 23, 24, 915, 416],
    [929, 0, 24, 30, 840, 432],
    [0, 47, 28, 26, 934, 433],
    [32, 47, 29, 30, 401, 443],
    [65, 47, 26, 28, 447, 463],
    [95, 47, 34, 16, 736, 345],
    [133, 47, 39, 20, 537, 347],
    [176, 47, 39, 21, 771, 351],
    [219, 47, 30, 21, 571, 352],
    [253, 47, 38, 26, 812, 361],
    [295, 47, 37, 27, 845, 373],
    [336, 47, 29, 23, 390, 415],
    [369, 47, 33, 28, 355, 442],
    [406, 47, 23, 18, 557, 345],
    [433, 47, 27, 18, 762, 348],
    [464, 47, 18, 14, 522, 353],
    [486, 47, 35, 24, 543, 355],
    [525, 47, 30, 25, 811, 363],
    [559, 47, 33, 35, 369, 416]
  ];
  // katmanların 24 satırdaki yarım genişliği: kendi ekseninde dönerken kenarı yerinde kalsın diye
  var YAR = {
    ekmek: [
      71, 157, 208, 244, 274, 302, 322, 340, 357, 371, 383, 394, 402, 410, 416, 421, 426, 429, 432, 433, 432, 430, 420,
      336
    ],
    sos: [
      225, 340, 371, 393, 416, 432, 439, 444, 445, 445, 444, 436, 417, 380, 370, 350, 310, 308, 309, 311, 311, 311, 309,
      303
    ],
    ch1: [
      156, 328, 393, 414, 430, 442, 451, 456, 460, 466, 471, 474, 475, 475, 474, 471, 465, 464, 461, 455, 336, 329, 204,
      194
    ],
    k1: [
      111, 339, 381, 408, 424, 433, 439, 447, 451, 452, 453, 457, 461, 462, 461, 458, 453, 447, 444, 443, 434, 417, 345,
      173
    ],
    ch2: [
      108, 386, 432, 447, 456, 463, 467, 470, 473, 476, 479, 480, 479, 476, 470, 372, 368, 364, 361, 357, 353, 345, 259,
      248
    ],
    k2: [
      75, 249, 373, 402, 410, 430, 448, 459, 463, 466, 467, 464, 464, 467, 467, 466, 462, 460, 457, 451, 444, 425, 396,
      257
    ],
    domates: [
      151, 257, 310, 351, 378, 399, 414, 422, 426, 426, 426, 426, 424, 423, 423, 421, 415, 405, 389, 368, 340, 300, 254,
      181
    ],
    marul: [
      394, 459, 479, 483, 488, 505, 508, 510, 505, 512, 511, 497, 493, 493, 468, 478, 478, 471, 321, 230, 104, 92, 81,
      61
    ],
    alt: [
      206, 373, 423, 433, 435, 436, 437, 437, 437, 437, 436, 434, 432, 429, 425, 420, 414, 406, 397, 384, 366, 331, 253,
      133
    ]
  };

  var DIZI = ['ekmek', 'sos', 'ch1', 'k1', 'ch2', 'k2', 'domates', 'marul', 'alt'], // yukarıdan aşağı
    ARA = DIZI.slice(0, -1).map(function (ad) {
      return ACIK[ad][2];
    });
  var GRUP = { k1: 0, k2: 0, ekmek: 1, sos: 1, alt: 1, ch1: 2, ch2: 2, marul: 3, domates: 4, susam: 5 }; // sıra: et, denge, özgünlük, memnuniyet, liste, hacim

  var KOSE =
    '#version 300 es\nlayout(location=0) in vec2 k;out vec2 q;uniform vec4 uKut,uKam;uniform vec2 uBuyuk,uEkran;uniform float uEg,uPay;' +
    'void main(){q=k*uKut.zw;q.x+=(k.x*2.-1.)*uPay;vec2 m=uKut.xy+uKut.zw*.5,d=(q-uKut.zw*.5)*uBuyuk;float c=cos(uEg),s=sin(uEg);d=vec2(d.x*c-d.y*s,d.x*s+d.y*c);' +
    'vec2 e=(m+d-vec2(665.,876.5))*uKam.x+uKam.yz;gl_Position=vec4(e.x/uEkran.x*2.-1.,1.-e.y/uEkran.y*2.,0.,1.);}';
  var DUO =
    'vec4 duo(vec4 c,float k){float l=dot(c.rgb,vec3(.34,.52,.14))/max(c.a,.001);vec3 d=mix(uKoyu,uAcik,smoothstep(.02,.92,l))*c.a;return vec4(mix(c.rgb,d,k),c.a);}\n';
  /* katman: silindir gibi kendi ekseninde döner, kenarları yerinde kalır. Üst komşusunun alt kenarı hemen altına yumuşak gölge düşürür:
     gölge komşunun kendi biçiminden okunur (uUst: komşunun dosyadaki yeri, uFark: bu katmanın köşesi ona göre nerede), uzaklaşınca söner */
  var KATMAN =
    '#version 300 es\nprecision highp float;in vec2 q;out vec4 o;uniform sampler2D uDoku;uniform vec4 uYer,uUst;uniform vec2 uBoy,uFark;uniform float uDon,uEks,uSonuk,uIsik,uAlfa,uGolge,uR[24];uniform vec3 uKoyu,uAcik;\n' +
    DUO +
    'float ust(float d){vec2 p=q+uFark-vec2(0.,d);return p.x<0.||p.y<0.||p.x>uUst.z||p.y>uUst.w?0.:textureLod(uDoku,(uUst.xy+p)/uBoy,1.5).a;}\n' +
    'void main(){float f=clamp(q.y/uYer.w,0.,1.)*23.;int i=int(f);float R=mix(uR[i],uR[min(i+1,23)],fract(f)),dx=q.x-uEks;' +
    'float x=q.x-sqrt(max(R*R-dx*dx,0.))*uDon;vec4 c=texture(uDoku,(uYer.xy+vec2(clamp(x,-5.,uYer.z+5.),q.y))/uBoy);' +
    'float g=uGolge>.004?uGolge*(.31*ust(9.)+.238*(ust(1.)+ust(17.))+.107*(ust(-7.)+ust(25.))):0.;' +
    'c.rgb*=(1.-g)*uIsik;o=duo(c,uSonuk)*uAlfa;}';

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
    return arac.yukle(arac.yol + 'burger-katman-3' + arac.ek + '.webp').then(function (gorsel) {
      var PK = arac.program(KATMAN, KOSE),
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
      DIZI.forEach(function (a) {
        R[a] = new Float32Array(
          YAR[a].map(function (v) {
            return v + 8;
          })
        );
      });
      var susam = SUSAM.map(function (s, i) {
        return { k: s, x: s[4] + s[2] / 2, y: s[5] + s[3] / 2, r: [rast(i, 1), rast(i, 2), rast(i, 3), rast(i, 4)] };
      });

      var H = { ac: 0, sec: [0, 0, 0, 0, 0, 0], sonuk: 0, alan: null },
        D = {
          y: [],
          v: [],
          don: [],
          dag: [],
          sec: [0, 0, 0, 0, 0, 0],
          sonuk: 0,
          imlec: 0,
          acik: 0,
          kam: null,
          toplam: 0
        };
      DIZI.forEach(function () {
        D.y.push(0);
        D.v.push(0);
        D.don.push(0);
        D.dag.push(0);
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
            D.y[i] = D.v[i] = D.don[i] = D.dag[i] = 0;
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
            (i % 2 ? -1 : 1) * 0.1 * Math.sin(Math.PI * a) +
            yumusa(a) * (0.02 * Math.sin(n * 0.52 + i * 0.85) + D.imlec * (0.1 - i * 0.005));
          D.don[i] += (don - D.don[i]) * (1 - Math.pow(0.9 - 0.006 * i, dt * 60));
          D.dag[i] += (yumusa5(a) - D.dag[i]) * k1;
          y += g[i] || 0;
        }
        var acik = 0;
        for (i = 1; i < D.y.length; i++) acik += Math.abs(D.y[i] - D.y[i - 1]);
        D.acik = acik + (hiz > 2 ? 0.5 : 0);
        D.toplam = top;
        // sahnedeki yer: kapalıyken burgerin kendi yeri, açıldıkça ayrılan alanın ortası
        var e = yumusa(sinir(ac / 0.85, 0, 1)),
          boy = DIP - UST + top + 70 * e,
          tam =
            DIP -
            UST +
            ARA.reduce(function (p, q) {
              return p + q;
            }, 0) +
            96,
          al = H.alan || { ust: 0.1 * Hh, alt: 0.97 * Hh };
        var sA = temel.s * OLCEK,
          cA = temel.cy + (DIP - MY) * (temel.s - sA),
          sB = Math.min((al.alt - al.ust) / tam, temel.s * 1.02, (al.en || W) / 1050),
          cB = (al.ust + al.alt) / 2 + 43 * sB;
        D.kam = {
          s: sA + (sB - sA) * e,
          cx: temel.cx + ((al.x || temel.cx) - temel.cx) * e,
          cy: cA + (cB - cA) * e,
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
      function sal(i, n) {
        return D.kam.e * 5.5 * Math.sin(n * 1.05 + i * 0.6);
      }
      /* katmanın dağınıklığı: {x: yana kayma, eg: eğim (radyan)}; ekrandaki burger çözülürken (kal) sıfırdır */
      function dag(i) {
        var a = ACIK[DIZI[i]],
          t = D.dag[i] * yumusa(sinir(D.acik / 40 - 0.45, 0, 1));
        return { x: a[1] * t, eg: (a[0] * t * Math.PI) / 180 };
      }

      function ciz(W, Hh, n, tuval, r, kapali) {
        var u = bagla(PK, W, Hh, r),
          e = D.kam.e,
          kal = 1 - yumusa(sinir(D.acik / 18, 0, 1)); // kal: ekrandaki burgerin kendisinin payı
        gl.bindVertexArray(vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, tuval.width, tuval.height);
        gl.activeTexture(gl.TEXTURE0);
        function katman(ad, i) {
          var k = KAT[ad],
            d = dag(i),
            s = D.sec[GRUP[ad]],
            b = 1 + 0.045 * s,
            u0 = i ? KAT[DIZI[i - 1]] : k,
            ara = i ? D.y[i] - D.y[i - 1] : 1e3;
          gl.uniform4f(u.uKut, k[4] + d.x, k[5] + D.y[i] + sal(i, n), k[2], k[3]);
          gl.uniform2f(u.uBuyuk, b, b);
          gl.uniform1f(u.uEg, d.eg + e * 0.0055 * Math.sin(n * 0.66 + i * 1.9));
          gl.uniform4f(u.uYer, k[0], k[1], k[2], k[3]);
          gl.uniform4f(u.uUst, u0[0], u0[1], u0[2], u0[3]);
          gl.uniform2f(u.uFark, k[4] - u0[4], k[5] - u0[5] + ara);
          gl.uniform1f(u.uDon, Math.sin(D.don[i]) * (1 - kal));
          gl.uniform1f(u.uEks, MX - k[4]);
          gl.uniform1fv(u['uR[0]'], R[ad]);
          gl.uniform1f(u.uSonuk, 0.97 * D.sonuk * (1 - s));
          gl.uniform1f(u.uIsik, 1 + 0.05 * s);
          gl.uniform1f(u.uAlfa, 1);
          gl.uniform1f(u.uPay, 16);
          gl.uniform1f(u.uGolge, 0.45 * Math.exp(-Math.max(ara, 0) / 40));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        function susamlar() {
          var s = D.sec[5],
            a = yumusa5(sinir(H.ac / 0.62, 0, 1)),
            S = KAT.susam,
            E = KAT.ekmek,
            d = dag(0), // ekmekle birlikte eğilir ve kayar
            dn = Math.sin(D.don[0]) * (1 - kal);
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
              f = sinir((t.y - E[5]) / E[3], 0, 1) * 23,
              Ry = YAR.ekmek[Math.floor(f)],
              c = a * (0.55 + 0.45 * t.r[3]),
              b = 1 + 0.28 * s;
            var x =
              d.x -
              (t.y - E[5] - E[3] / 2) * d.eg +
              dx * (0.05 * a + 0.16 * s) +
              (t.r[1] - 0.5) * 34 * a +
              Math.sqrt(Math.max(Ry * Ry - dx * dx, 0)) * dn * (1 - 0.5 * a);
            var y =
              D.y[0] +
              dx * d.eg +
              sal(0, n) * (1 - a) -
              (16 + 64 * t.r[0]) * c -
              (22 + 46 * t.r[2]) * s +
              5.5 * a * Math.sin(n * (0.8 + t.r[0]) + t.r[1] * 6.28);
            gl.uniform4f(u.uKut, k[4] + x, k[5] + y, k[2], k[3]);
            gl.uniform2f(u.uBuyuk, b, b);
            gl.uniform1f(u.uEg, d.eg + (t.r[2] - 0.5) * 2.6 * a + 0.35 * s * Math.sin(n * 0.9 + i));
            gl.uniform4f(u.uYer, S[0] + k[0], S[1] + k[1], k[2], k[3]);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
        gl.bindTexture(gl.TEXTURE_2D, tK);
        gl.uniform1i(u.uDoku, 0);
        gl.uniform2f(u.uBoy, BOY[0], BOY[1]);
        for (var i = DIZI.length - 1; i >= 0; i--) katman(DIZI[i], i); // alttan üste
        susamlar();
        // ilk kıpırtıda ekrandaki burgerin kendisi üstte durur ve çözülür: geçiş görünmez
        if (kal > 0.002) {
          var b0 = 1 / OLCEK; // resim zaten küçük, sahne de OLCEK kadar küçülüyor: iki kez küçülmesin, dibi (DIP) yerinde kalsın
          gl.bindTexture(gl.TEXTURE_2D, kapali);
          gl.uniform4f(u.uKut, 0, 300 + (DIP - 880) * (1 - b0), 1330, 1160);
          gl.uniform2f(u.uBuyuk, b0, b0);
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
          var k = KAT[ad],
            d = dag(i),
            ust = K.cy + (k[5] + D.y[i] - MY) * K.s;
          c[ad] = {
            sol: K.cx + (k[4] + d.x - MX) * K.s,
            sag: K.cx + (k[4] + d.x + k[2] - MX) * K.s,
            ust: ust,
            alt: ust + k[3] * K.s,
            yan: ust + (k[3] / 2 - (k[2] / 2) * d.eg) * K.s // sol ucunun yüksekliği: sayıdan gelen çizgi oraya bağlanır
          };
        });
        c.susam = {
          sol: K.cx - 240 * K.s,
          sag: K.cx + 240 * K.s,
          ust: K.cy + (KAT.susam[5] + D.y[0] - 90 - MY) * K.s,
          alt: K.cy + (KAT.susam[5] + D.y[0] + 40 - MY) * K.s,
          yan: K.cy + (KAT.susam[5] + D.y[0] - 25 - MY) * K.s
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
          if (ad === 'ekmek' && y < c.susam.alt) d = Math.max(d, 2); // susamların önceliği var; burgerin üstündeki boşluk ekmek sayılmaz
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
        }
      };
    });
  }

  window.Katman = { kur: kur, dizi: DIZI, grup: GRUP };
})();
