/* Peynirli açılış: 29 Aralık 2026'da onaylanan ilk ekran. İmlecin geçtiği yer erimiş cheddar gibi açılır, kaydırınca cheddar ekranı yukarıdan örter.
   Adresi /?acilis=peynir; varsayılan açılış durbun.js. Görünüşü ve davranışı kule.js'ten ayrılırken değişmedi, eski burger görselleriyle çalışır.
   Üç geçiş: iz (sıvı alan) → maske (iz + akan perde) → görüntü. Ortak işleri (tuval, görseller, yazılar, kaydırma) kule.js yapar.
   Bu açılış seçilmezse silinecekler: bu dosya; ana.js, giris.css ve index.html içinde "peynirli açılış" diye işaretli yerler; img/burger-sef(-m).webp ve img/burger-katman(-m).webp.
   @verir Peynir */
(function () {
  'use strict';

  var DELTA = 0.1; // peynir şeridinin maske aralığı

  function kur(A) {
    var gl = A.gl,
      S = A.S,
      tuval = A.tuval,
      ORTAK = A.ortak,
      ara = A.ara,
      sinir = A.sinir,
      yumusa = A.yumusa,
      bagla = A.bagla,
      ciz = A.ciz,
      yarim = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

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

    var P = { iz: A.program(IZ), maske: A.program(MASKE), goruntu: A.program(GORUNTU) };
    S.perde = 1.3;
    S.perdeUz = 0.34;
    S.kal = [0.989, 0.001]; // açılan yerin kapanma hızı
    S.guc = 0;
    S.iz = S.gercek = null;
    S.salGuc = 1; // burger baştan beri havada hafifçe salınır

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

    function boyut() {
      sil(S.alan);
      sil(S.alan2);
      sil(S.maske);
      var ah = Math.min(260, Math.round(S.H / 3.6)),
        aw = Math.round((ah * S.W) / S.H);
      S.alan = hedef(aw, ah);
      S.alan2 = hedef(aw, ah);
      S.maske = hedef(Math.round(tuval.width / 2), Math.round(tuval.height / 2));
      S.iz = null;
    }

    function kare(dt) {
      var W = S.W,
        H = S.H,
        K = S.kule,
        F = S.fare,
        n = S.z,
        u,
        d = Math.min(dt * 60, 3),
        p = S.kaydir;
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
      gl.useProgram(P.iz.p);
      u = P.iz.u;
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
      gl.useProgram(P.maske.p);
      u = P.maske.u;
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
      gl.useProgram(P.goruntu.p);
      u = P.goruntu.u;
      bagla(0, S.maske.t, u.uMaske);
      bagla(1, A.doku.yazi, u.uYazi);
      bagla(2, A.doku.kule, u.uA);
      bagla(3, A.doku.burger, u.uB);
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

    return {
      boyut: boyut,
      kare: kare,
      /* kehribar perde eriyip kuleyi bırakır; sayfa ortasından açıldıysa perde beklenmez */
      gelis: function (ortada, gecis, logoGelsin) {
        var perde = document.getElementById('perde');
        S.perde = 1.35;
        S.giris = 0;
        if (ortada) {
          perde.hidden = true;
          S.perde = -1;
          S.giris = 1;
          logoGelsin();
          return;
        }
        setTimeout(function () {
          perde.hidden = true;
          gecis(2000, 0, function (k) {
            S.perde = 1.35 - 2.1 * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
          });
          gecis(1800, 550, function (k) {
            S.giris = 1 - Math.pow(1 - k, 3);
          });
          setTimeout(logoGelsin, 1150);
        }, 120);
      },
      bitti: function () {
        return S.perde <= -0.7 && S.giris >= 1;
      },
      /* ekran bütünüyle eridi, sırayı burger aldı: iz unutulur, geri kaydırınca delik imlecin yerinde baştan açılır */
      birak: function () {
        S.iz = null;
        S.guc = 0;
        S.fare.x = S.fare.hx;
        S.fare.y = S.fare.hy;
      },
      /* ekrandaki nokta mavi dünyada mı: cheddar yukarıdan aktığı için üst köşeler kaydırmanın başında maviye geçer */
      zemin: function () {
        return S.kaydir > 0.12 ? 'mavi' : '';
      },
      /* ilk ekranda delik logonun üstünden geçerken logo da o kadar mavi dünyaya geçer */
      delik: function () {
        if (S.dik || S.guc <= 0.02 || S.kaydir > 0.12) return null;
        return { x: S.fare.x, y: S.fare.y, x2: S.fare.x, r: 0.186 * (0.4 + 0.6 * S.guc) * S.H * 0.95 };
      },
      yokEt: function () {
        sil(S.alan);
        sil(S.alan2);
        sil(S.maske);
        gl.deleteProgram(P.iz.p);
        gl.deleteProgram(P.maske.p);
        gl.deleteProgram(P.goruntu.p);
      }
    };
  }

  window.Peynir = { kur: kur, burger: 'sef', katman: 'katman' };
})();
