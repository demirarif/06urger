/* Dürbünlü açılış, ilk ekranın varsayılanı: logodaki dürbün kulenin önünde kehribar laklı bir nesne olarak durur ve imleci izler.
   Dışında sayfanın kendisi, camının içinde aynı kule mavi saatte: başı burgerdir, burger platformun üstünde durur.
   Kaydırınca dürbün göze yaklaşır, çember ekrandan çıkar, kulenin gövdesi maviye batar, burger yalnız kalır; gerisini kule.js çizer.
   Tek geçiş, sıvı benzetimi yok: gölge ve kenar yalnızca nesnenin o anki yerinden çıkar, arkasında iz kalmaz.
   Ölçüler tasarım kararındandır (30 Aralık 2026, bölüm 4). Uzunluklar R (bir camın yarıçapı) cinsindendir.
   @verir Durbun */
(function () {
  'use strict';

  var KOL = 0.76, // camın ortasının nesnenin ortasına uzaklığı
    KALIN = 0.155, // çemberin kalınlığı, camın dışında
    GEZI = 9, // imleç yokken bir arayış kaç saniye
    DURAK = 2; // başın önünde kaç saniye durur

  var CAM =
    'uniform sampler2D uYazi,uA,uB,uG;uniform vec2 uBoy,uEgim,uParil,uLod;uniform vec4 uKonum,uDur,uBurg;' +
    'uniform float uH,uKav,uGece,uInce,uSal,uKen,uPik,uZemin;uniform vec3 cGok,cAtes,cVurgu,cKrem;\n' +
    'const vec3 LAC=vec3(.0314,.2196,.4);\n' +
    'float kare(float x){return x*x;}\n' +
    'vec4 al(sampler2D s,vec2 t,float l){float i=step(0.,t.x)*step(t.x,1.)*step(0.,t.y);return textureLod(s,vec2(t.x,min(t.y,.996)),l)*i;}\n' +
    // iki daire, belleri hafifçe yumuşak: uzaklık (içeride eksi) ve dışarı bakan yön (belde kısalır, kırılma orada yumuşar)
    'float sekiz(vec2 p,float r,out vec2 n){float R=uDur.z,k=.10*R;vec2 a=p+vec2(' +
    KOL +
    '*R,0.),b=p-vec2(' +
    KOL +
    '*R,0.);float la=length(a),lb=length(b),da=la-r,db=lb-r,h=max(k-abs(da-db),0.)/k;' +
    'vec2 na=a/max(la,.001),nb=b/max(lb,.001);n=da<db?mix(na,nb,h*.5):mix(nb,na,h*.5);return min(da,db)-h*h*k*.25;}\n' +
    // dünya A: sayfa
    'vec3 dunyaA(vec2 p){float par=1.-.10*smoothstep(.25,1.15,length((p-vec2(uBoy.x*.5,uH*.42))/uH));' +
    'vec3 c=mix(cGok*par,cKrem,textureLod(uYazi,p/uBoy,0.).r);vec4 k=al(uA,(p-uKonum.xy)/uKonum.zw,uLod.x);return c*(1.-k.a)+k.rgb;}\n' +
    // dünya B: mavi saat. uKav 1 iken burger kulenin başıdır, 0 iken düz mavide kendi ışığıyla yalnızdır (kule.js'in çizdiği kareyle aynı)
    'vec3 dunyaB(vec2 p){float y=p.y/uH,f=(uLod.y-uLod.x);' +
    'vec3 g=mix(LAC*.92,cAtes,smoothstep(0.,.62,y))+(vec3(.36,.52,.80)-cAtes)*(.34*exp(-kare((y-1.02)/.26)))+vec3(1.,.74,.24)*(.10*exp(-kare((y-1.06)/.13)));' +
    'vec3 c=mix(mix(cAtes,g,uKav),cVurgu,textureLod(uYazi,p/uBoy,f).g);vec2 t=(p-uKonum.xy)/uKonum.zw;' +
    'if(uGece>.001){float yy=(p.y-uBurg.x-uBurg.y)/max(uBoy.y-uBurg.x-uBurg.y,1.);' + // gövde aşağıdan yukarı maviye batar
    'vec4 k=al(uG,t,uLod.y)*(uGece*(1.-smoothstep(uKav*1.3-.3,uKav*1.3,yy)));c=c*(1.-k.a)+k.rgb;}' +
    'vec4 b=al(uB,t+vec2(0.,uSal),uLod.y);if(uKav>.001){float u=(p.y-uBurg.x)/uBurg.y;' + // burger de kulenin ışığında: serin gökyüzü, altta platformun sıcak camları
    'b.rgb=mix(b.rgb,b.rgb*vec3(.70,.78,1.),uKav*(.10+.42*smoothstep(.55,1.02,u)));b.rgb*=1.-.40*uKav*smoothstep(.90,1.03,u);' +
    'b.rgb+=b.a*vec3(1.,.62,.18)*(.10*uKav*exp(-kare((u-.985)/.045))*exp(-kare((p.x-uBurg.z)/(300.*uBurg.w))));}' +
    'return c*(1.-b.a)+b.rgb;}\n' +
    // her camın üstünde tek yay, ışığın geldiği yanda: dışı keskin, içi yumuşak
    'float yay(vec2 q,float yon){float r=length(q);return smoothstep(.70,.815,r)*(1.-smoothstep(.825,.85,r))*exp(-kare((atan(q.y,q.x+1e-5)-yon)/.40));}\n' +
    'float gol(vec2 p,vec2 kay,float yum){float R=uDur.z;vec2 q=p-kay*R;q.x=abs(q.x)-' +
    KOL +
    '*R;return 1.-smoothstep(-yum*R,yum*R,length(q)-R-uDur.w);}\n' +
    'void main(){vec2 px=vec2(v.x,1.-v.y)*uBoy,p=px-uDur.xy,n;float R=uDur.z,w=uDur.w,d=sekiz(p,R,n),aa=.7*uPik;vec3 c=vec3(0.);' +
    'if(d>-2.*aa){c=dunyaA(px);' +
    // gölge: biri temas gibi yakın ve dar, biri geniş; ikisi de nesnenin şimdiki yerinden
    'if(d<w+.5*R)c*=(1.-.28*gol(p,vec2(.035,.12),.25))*(1.-.26*gol(p,vec2(.012,.035),.055));' +
    // çember: yarım tüp, kehribar lak. Tek ışık sol üstte; kenarlarında sayfanın açık zemini azıcık yansır
    'if(d<w+2.*aa){float u=clamp((d-w*.5)/(w*.5),-1.,1.),z=sqrt(max(1.-u*u*.94,0.));vec3 N=normalize(vec3(n/max(length(n),.001)*u,z)),L=normalize(vec3(-.38,-.80,.52)),H=normalize(L+vec3(0.,0.,1.));' +
    'float t=.5+.5*dot(N,L),s=max(dot(N,H),0.),f=kare(kare(1.-z));vec3 k=mix(vec3(.40,.215,.012),vec3(.815,.50,.05),smoothstep(.08,.44,t));k=mix(k,cVurgu,smoothstep(.36,.70,t));k=mix(k,vec3(1.,.855,.52),smoothstep(.74,1.,t)*.8);' +
    'k+=(1.-k)*(smoothstep(.960,.991,s)*.50+pow(s,60.)*.26+pow(s,12.)*.10);k+=vec3(.62,.70,.88)*(.13*pow(max(dot(N,vec3(.30,.86,.30)),0.),3.));k=mix(k,u>0.?vec3(.95,.94,.92):vec3(.25,.14,.02),f*(u>0.?.9:.7));' +
    'c=mix(c,k,smoothstep(-aa,aa,w-d));}}' +
    'if(d<2.*aa){float ic=clamp(1.+d/R,0.,1.),kir=kare(smoothstep(.70,1.,ic))*.34*w*uKen,fr=.9*smoothstep(.74,1.,ic)*uKen*uInce;vec3 b;' +
    // camın kalın kenarı görüntüyü büker, renkleri de azıcık ayırır; nesne büyürken bükme çemberin kalınlığı kadar büyür
    'if(fr>.02)b=vec3(dunyaB(px-n*(kir+fr)).r,dunyaB(px-n*kir).g,dunyaB(px-n*(kir-fr)).b);else b=dunyaB(px-n*kir);' +
    'b*=1.-.46*uKen*pow(smoothstep(.74,1.,ic),1.5);' +
    // tüpün iç duvarı: bakılan yere göre kayar, uzak yanında daha çok görünür
    'vec2 m;float di=sekiz(p+uEgim*R,.955*R,m),dv=smoothstep(-aa,aa,di);vec3 du=mix(vec3(.369,.224,.039),vec3(.659,.412,.059),clamp(di/(.085*R),0.,1.))*(.80+.34*n.y);' +
    'if(uInce>.5){float y=yay((p+vec2(' +
    KOL +
    '*R,0.))/R-uParil,-2.25)+.7*yay((p-vec2(' +
    KOL +
    '*R,0.))/R-uParil,-1.85);b+=(1.-b)*(.36*y*uKen);}' +
    'b=mix(b,du,dv*uKen);c=mix(c,b,smoothstep(-aa,aa,-d));}' +
    // ince ve kıpırdamayan tane: koyu gökyüzünde basamak görünmesin
    'c+=(h2(floor(v*uBoy/uPik))-.5)*.014*uZemin;o=vec4(c,1.);}';

  function kur(A) {
    var gl = A.gl,
      S = A.S,
      T = A.doku,
      tuval = A.tuval,
      sinir = A.sinir,
      yumusa = A.yumusa,
      P = A.program(A.ortak + CAM),
      tam = S.kalite,
      gece = null, // mavi saatteki gövde sonradan iner, açılışı bekletmez
      D = {
        x: 0,
        y: 0,
        R: 1,
        w: 0,
        sahip: null, // imleç mi tutuyor
        tut: 1,
        bekle: 0,
        t: 0,
        vx: 0,
        vy: 0,
        net: 0,
        gece: 0,
        ox: 0,
        oy: 0,
        yazi: -1,
        cizilen: ''
      };
    A.yukle('kule-gece').then(
      function (t) {
        gece = t;
      },
      function () {}
    );

    function r0() {
      return S.dik ? Math.min(0.215 * S.W, 0.3 * S.kule.bas) : Math.min(0.188 * S.H, 0.105 * S.W);
    }
    /* dinlenme yeri: cam başın üstünde, platform altında görünür */
    function ev() {
      return { x: S.W / 2, y: S.kule.tepe + (S.dik ? 0.3 : 0.278) * S.kule.by };
    }

    /* nesnenin gideceği yer: yalnızca imleç. İmleç yokken kulenin başında arar: yatık bir sekiz çizer, ortada durur. */
    function izle(dt, d) {
      var F = S.fare,
        e = ev(),
        hx,
        hy,
        yak;
      if (F.var !== D.sahip) {
        // elde tutulan nesne kaybolup başka yerde belirmez: yeni yerine kayarak gider, bırakılınca 2,5 saniye olduğu yerde kalır
        if (D.sahip === null) {
          F.x = e.x;
          F.y = e.y;
        }
        D.bekle = F.var || D.sahip === null ? 0 : 2.5;
        D.sahip = F.var;
        D.tut = 0;
        D.t = 0;
      }
      D.tut = Math.min(1, D.tut + dt / 0.5);
      if (F.var) {
        hx = F.hx;
        hy = F.hy - (F.parmak ? 1.2 * r0() : 0); // parmak camın önünü kapatmasın diye üstünde durur
        yak = 0.94 - 0.22 * yumusa(D.tut);
      } else if (D.bekle > 0) {
        D.bekle -= dt;
        hx = F.x;
        hy = F.y;
        yak = 0.95;
      } else {
        D.t = (D.t + dt) % (GEZI + DURAK);
        var s = sinir((D.t - DURAK) / GEZI, 0, 1),
          a = 2 * Math.PI * s - Math.sin(2 * Math.PI * s);
        hx = e.x + Math.sin(a) * S.kule.bas * 0.3;
        hy = e.y + Math.sin(2 * a) * S.kule.by * 0.12;
        yak = 0.95;
      }
      yak = 1 - Math.pow(yak, d);
      F.x += (hx - F.x) * yak;
      F.y += (hy - F.y) * yak;
      if (Math.abs(hx - F.x) + Math.abs(hy - F.y) < 0.06) {
        F.x = hx;
        F.y = hy;
      }
    }

    function kare(dt) {
      var W = S.W,
        H = S.H,
        K = S.kule,
        p = S.kaydir,
        d = Math.min(dt * 60, 3),
        R0 = r0(),
        x0 = D.x,
        y0 = D.y,
        u = P.u;
      izle(dt, d);
      // geliş: alt kenardan kulenin başına kalkar
      D.x = S.fare.x;
      D.y = S.giris < 1 ? S.fare.y + (S.B + 1.3 * R0 - S.fare.y) * Math.pow(2, -10 * S.giris) : S.fare.y;
      if (S.giris <= 0) D.y = S.B + 1.3 * R0;

      // kaydırınca göze yaklaşır: yarısında çember ekranın dışındadır, ortası imlecin olduğu yerde kalır
      var dx = Math.max(D.x, W - D.x),
        dy = Math.max(D.y, S.B - D.y),
        Rson = Math.max(Math.hypot(dx, dy) / 0.7, dy / 0.45, R0),
        R = (D.R = R0 * Math.exp(Math.log(Rson / R0) * yumusa(sinir(p / 0.5, 0, 1)))),
        w = (D.w = KALIN * R0 * Math.pow(R / R0, 0.62)),
        kav = 1 - yumusa(A.ara(p, 0.3, 0.54)),
        ken = 1 - yumusa(A.ara(p, 0.4, 0.5)),
        yk = 1 + 0.07 * yumusa(A.ara(p, 0, 0.6)); // kule.js'teki kareYalin ile aynı yaklaşma

      // hız: nesne gittiği yana azıcık yatar, camın netliği de geride kalır
      var ilk = !D.cizilen,
        hx = ilk ? 0 : (D.x - x0) / Math.max(dt, 0.004) / R0,
        hy = ilk ? 0 : (D.y - y0) / Math.max(dt, 0.004) / R0,
        hiz = Math.hypot(hx, hy),
        yum = 1 - Math.pow(0.8, d);
      D.vx += (sinir(hx / 9, -1, 1) - D.vx) * yum;
      D.vy += (sinir(hy / 9, -1, 1) - D.vy) * yum;
      if (Math.abs(D.vx) + Math.abs(D.vy) < 0.004) D.vx = D.vy = 0;
      D.net = Math.max(D.net - dt / 0.25, sinir((hiz - 2.5) / 7, 0, 1), 0);
      D.ox = (D.x / W - 0.5) * 0.1 + D.vx * 0.045;
      D.oy = sinir((D.y / H - 0.5) * 0.1, -0.05, 0.05) - 0.035 + D.vy * 0.045;
      if (gece && D.gece < 1) D.gece = Math.min(1, D.gece + dt / 0.35);
      S.salGuc *= Math.pow(0.94, d);
      if (S.salGuc < 0.01) S.salGuc = 0;
      var sal = Math.sin(S.z * 1.25) * 0.0035 * S.salGuc;

      // hiçbir şey kıpırdamıyorsa ekrandaki kare durur, ekran kartı dinlenir
      var simdi = [D.x, D.y, R, p * 1e3, D.net, D.ox * 1e3, D.oy * 1e3, D.gece, sal * 1e5].map(yuvar).join();
      if (S.olctu && !S.degisti && simdi === D.cizilen) return;
      D.cizilen = simdi;
      if (S.degisti) {
        // hızda bulanan yazı için küçük boyları da hazır olsun
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, T.yazi);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        S.degisti = false;
      }

      var lod = Math.max(0, Math.log(S.gorselEn / (K.w * yk * S.kalite)) / Math.LN2);
      gl.disable(gl.BLEND);
      gl.useProgram(P.p);
      A.bagla(0, T.yazi, u.uYazi);
      A.bagla(1, T.kule, u.uA);
      A.bagla(2, T.burger, u.uB);
      A.bagla(3, gece || T.burger, u.uG);
      gl.uniform2f(u.uBoy, W, S.B);
      gl.uniform1f(u.uH, H);
      gl.uniform4f(u.uKonum, W / 2 - (W / 2 - K.x) * yk, K.cy - (K.cy - K.y) * yk, K.w * yk, K.h * yk);
      gl.uniform4f(u.uDur, D.x, D.y, R, w);
      gl.uniform4f(u.uBurg, K.cy - (K.cy - K.tepe) * yk, K.by * yk, W / 2, K.s * yk);
      gl.uniform2f(u.uEgim, D.ox, D.oy);
      gl.uniform2f(u.uParil, -(D.x / W - 0.5) * 0.08, -(D.y / H - 0.5) * 0.08);
      gl.uniform2f(u.uLod, lod, lod + 2 * D.net);
      gl.uniform1f(u.uKav, kav);
      gl.uniform1f(u.uKen, ken);
      gl.uniform1f(u.uGece, D.gece);
      gl.uniform1f(u.uInce, S.kalite < 0.8 * tam ? 0 : 1); // zorlanan cihazda camın ince işleri kapanır
      gl.uniform1f(u.uSal, sal);
      gl.uniform1f(u.uPik, 1 / S.kalite);
      gl.uniform1f(u.uZemin, kav);
      gl.uniform3fv(u.cGok, S.renk.gok);
      gl.uniform3fv(u.cAtes, S.renk.ates);
      gl.uniform3fv(u.cVurgu, S.renk.vurgu);
      gl.uniform3fv(u.cKrem, S.renk.metin);
      A.ciz(null, tuval.width, tuval.height);
    }
    function yuvar(x) {
      return Math.round(x * 50) / 50;
    }

    return {
      boyut: function () {
        S.degisti = true;
      },
      kare: kare,
      /* kule ile soru ilk resimde yerindedir, perde yoktur; yalnızca dürbün gelir */
      gelis: function (ortada, gecis, logoGelsin) {
        logoGelsin();
        S.giris = ortada ? 1 : 0;
        if (!ortada)
          gecis(700, 250, function (k) {
            S.giris = k;
          });
      },
      bitti: function () {
        return S.giris >= 1;
      },
      /* sıra burgere geçti: geri kaydırınca dürbün imlecin olduğu yerden iner */
      birak: function () {
        if (S.fare.var) {
          S.fare.x = S.fare.hx;
          S.fare.y = S.fare.hy;
        }
        D.cizilen = '';
        S.degisti = true;
      },
      /* camın içindeki noktada mavi saatin zemini: gökyüzü açılana kadar lacivert, sonra mavi */
      zemin: function (x, y) {
        if (S.kaydir < 0.5 && Math.hypot(Math.abs(x - D.x) - KOL * D.R, y - D.y) >= D.R) return '';
        return S.kaydir < 0.44 ? 'lacivert' : 'mavi';
      },
      delik: function () {
        return S.kaydir >= 0.5 || S.giris <= 0 ? null : { x: D.x - KOL * D.R, y: D.y, x2: D.x + KOL * D.R, r: D.R };
      },
      durum: D,
      yokEt: function () {
        if (gece) gl.deleteTexture(gece);
        gl.deleteProgram(P.p);
      }
    };
  }

  window.Durbun = { kur: kur, burger: 'sef-2', katman: 'katman-2' };
})();
