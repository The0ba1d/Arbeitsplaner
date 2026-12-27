// Himmel, Mond, Wolken, Gelände und Wasser.
import * as THREE from 'three';
import { REGIONS } from './data.js';
import { B, NX, NZ, H, E, CELL, mix } from './world.js';
import { spur } from './weg.js';
import { clamp, lerp, smooth, fbm, noise, rng, TAU } from './util.js';
import { U, scene, camera, quality, NOISE } from './gfx.js';
import { bake, GROUND, CLOUDS } from './welt-tex.js';

// Gebackene Texturen (welt-tex.js), Mondrichtung (w Winkelradius), Polarlicht
const T = { noise: { value: null }, waves: { value: null }, soil: { value: null }, relief: { value: null }, clouds: { value: null }, moon: { value: null } };
const V = { moon: { value: new THREE.Vector4(0, 0.3, -1, 0.1) }, aur: { value: 0 }, lag: { value: 1e9 }, focus: { value: new THREE.Vector3() } };
const mats = []; // bekommen Q (Qualitätsstufe) als Konstante und werden beim Wechsel neu übersetzt
const staged = m => { m.defines = { ...m.defines, Q: 2 }; mats.push(m); return m; };
const DITHER = 'gl_FragColor.rgb+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/160.*(.25+gl_FragColor.rgb);';
const TAIL = `${DITHER}
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;

// ---- Himmel. Wird nach allem Festen gezeichnet, damit verdeckte Punkte nichts kosten
const skyMat = staged(new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: U.skyTop, hor: U.skyHor, sd: U.sunDir, sc: U.sunCol, night: U.night, time: U.time, nz: T.noise, aur: V.aur, mo: V.moon },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `uniform vec3 top,hor,sd,sc;uniform float night,time,aur;uniform vec4 mo;uniform sampler2D nz;varying vec3 d;${NOISE}
  vec3 stars(vec2 q,float dens,float r0){vec2 i=floor(q),f=fract(q)-.5;float a=h21(i),b=h21(i+7.7),c=h21(i+3.1);if(a>dens)return vec3(0.);f-=vec2(b,c)*.6-.3;float r=length(f),s=r0*(.4+1.3*b*b*b);
    float tw=.65+.35*sin(time*(1.+b*2.5)+c*40.);float x=smoothstep(s,s*.15,r)+.22*smoothstep(s*4.5,0.,r)*b;return mix(vec3(.72,.84,1.25),vec3(1.2,1.,.78),c)*x*tw*(.35+1.1*b);}
  void main(){vec3 n=normalize(d);float h=max(n.y,0.);
    float k=pow(h,.52);vec3 c=mix(hor,top,k);c=mix(c,mix(hor,top,.45)*vec3(1.07,1.,1.05),.5*smoothstep(0.,.28,h)*smoothstep(.75,.2,h));
    c=mix(c,hor*vec3(1.05,1.02,.98),.5*exp(-h*13.));
    float s=max(dot(n,sd),0.),mm=dot(n,mo.xyz);float day=1.-night*.85;
    c+=sc*(pow(s,6.)*.035+pow(s,40.)*.10)*day+sc*smoothstep(.99955,.99985,s)*2.2*day;
    c+=vec3(1.,.86,.66)*(pow(max(mm,0.),9.)*.16+pow(max(mm,0.),50.)*.06)*mix(.35,.8,night);
    #if Q>0
    { vec2 q=n.xz/(h+.16);vec2 a=vec2(q.x*.045+q.y*.02,q.y*.11-q.x*.03)+vec2(time*.0009,0.); // Federwolken als breite Pinselstriche
      float w=texture2D(nz,a).r*.7+texture2D(nz,a*vec2(2.3,3.1)+.3).r*.3;float ci=smoothstep(.5,.74,w)*smoothstep(.03,.22,h);
      c=mix(c,mix(mix(hor,top,.2),sc*.33+hor*.12,.6),ci*mix(.42,.16,night));}
    #endif
    if(night>.02){float vis=night*night*smoothstep(.0,.22,h);vec2 q=n.xz/(1.+n.y);
      vec3 st=stars(q*40.,.17,.055)+stars(q*95.+5.,.3,.07)*.55;
      #if Q>0
      float bd=dot(n,normalize(vec3(.76,.36,.54))),wb=texture2D(nz,q*.8).r-.5;bd+=wb*.16;float g=exp(-bd*bd*26.);float du=texture2D(nz,q*1.7+.2).r*.6+texture2D(nz,q*3.9).g*.4; // Milchstraße mit dunklen Bändern
      float lane=smoothstep(.36,.62,du+.55*exp(-bd*bd*420.)*(.5+wb));c+=vis*g*mix(vec3(.20,.24,.52),vec3(.72,.56,.62),smoothstep(.4,1.,g*du*1.7))*(1.-lane*.62)*.62;st+=stars(q*170.,.5*g,.12)*g*.6;
      #endif
      c+=st*vis;}
    #if Q>0
    if(aur>.01){float a=atan(n.x,-n.z);vec3 l=vec3(0.); // Polarlicht als wehende Vorhänge
      for(int i=0;i<3;i++){float f=float(i);float wv=texture2D(nz,vec2(a*.16+f*.37+time*.0022,f*.21+time*.003)).r-.5;float y0=.07+f*.075+wv*.32;float x=h-y0;float ry=texture2D(nz,vec2(a*.9+wv*1.5+f*.3-time*.004,.13*f+time*.005)).g;float r2=texture2D(nz,vec2(a*3.1+wv*3.,f*.4)).g;
        float it=smoothstep(-.012,.03,x)*exp(-max(x,0.)*(5.+4.*ry))*smoothstep(.22,.8,ry*.75+r2*.35);l+=it*mix(vec3(.10,.95,.62),vec3(.62,.28,1.),smoothstep(.0,.26,x))*(.9-.2*f);}
      c+=l*aur*smoothstep(-1.5,-.3,a)*smoothstep(2.3,1.2,a);}
    #endif
    gl_FragColor=vec4(c,1.);${TAIL}
  }`,
}));
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 20), skyMat);
sky.renderOrder = 10; sky.frustumCulled = false; scene.add(sky);

// ---- Mond: Wahrzeichen mit gemalten Meeren und Kratern
export const moon = new THREE.Group();
{
  const mat = staged(new THREE.ShaderMaterial({
    uniforms: { kt: T.moon, hor: U.skyHor, top: U.skyTop, night: U.night }, fog: false,
    vertexShader: 'varying vec2 vUv;varying vec3 n,w,t,b;void main(){vUv=uv;vec3 o=normalize(position);vec3 e=normalize(vec3(o.z,0.,-o.x)+1e-5);n=normalize(mat3(modelMatrix)*o);t=normalize(mat3(modelMatrix)*e);b=normalize(cross(n,t));if(b.y<0.)b=-b;vec4 p=modelMatrix*vec4(position,1.);w=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z=gl_Position.w*.999995;}',
    fragmentShader: `uniform sampler2D kt;uniform vec3 hor,top;uniform float night;varying vec2 vUv;varying vec3 n,w,t,b;
      void main(){vec4 m=texture2D(kt,vUv);vec2 s=(m.gb*2.-1.);vec3 N0=normalize(n),W=normalize(w);vec3 N=normalize(N0-(normalize(t)*s.x+normalize(b)*s.y)*1.05);
      vec3 L=normalize(vec3(-.52,.56,.65));float f=max(dot(N0,W),0.);
      float l0=smoothstep(-.35,.9,dot(N0,L)),l=smoothstep(-.25,.95,dot(N,L));float rl=clamp(l-l0,-.5,.5);
      vec3 a=mix(vec3(.62,.40,.36),vec3(1.,.82,.58),smoothstep(.16,.72,m.r));a=mix(a,vec3(1.,.93,.78),smoothstep(.72,1.,m.r));
      vec3 c=a*mix(vec3(.60,.52,.68),vec3(1.,.97,.93),clamp(l0*.7+.28+rl*1.1,0.,1.));
      c*=mix(vec3(.80,.72,.82),vec3(1.),smoothstep(.0,.42,f)); // Rand etwas dunkler, sonst wirkt die Kugel gläsern
      c*=mix(.93,1.0,smoothstep(.2,1.,night));
      vec3 pale=mix(hor,top,.12)*1.02;float vis=mix(.66,1.,smoothstep(0.,.25,night)); // am Tag blass wie hinter Dunst
      c=mix(pale+c*.12,c,vis);gl_FragColor=vec4(c,smoothstep(.0,.05,f));${TAIL}
      }`, transparent: true, depthWrite: false,
  }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat); ball.renderOrder = -8; ball.frustumCulled = false; moon.add(ball);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { night: U.night }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float night;varying vec2 u;void main(){float r=length(u)*3.;float o=max(r-1.,0.),e=smoothstep(3.,1.9,r);float a=(exp(-o*1.25)*.55+exp(-o*5.)*.45)*mix(.10,1.,smoothstep(.93,1.03,r));a+=.05*exp(-pow((r-2.1)/.14,2.));gl_FragColor=vec4(vec3(1.,.90,.72)*a*e*mix(.13,.3,night),1.);}' }));
  halo.renderOrder = 5; halo.material.depthTest = false; halo.frustumCulled = false; moon.add(halo); moon.ball = ball; scene.add(moon);
}

// ---- Wolken: gebackene Haufen mit Normale und Tiefe, im Bild neu beleuchtet
const cloudMat = staged(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  uniforms: { kt: T.clouds, nz: T.noise, time: U.time, level: U.level, focus: V.focus, top: U.skyTop, hor: U.skyHor, sc: U.sunCol, sd: U.sunDir, night: U.night, mo: V.moon },
  vertexShader: `attribute vec4 a,k;uniform float time,level;uniform vec3 focus,sd;uniform vec4 mo;varying vec2 u,v;varying vec3 L,M;varying vec4 q;
  void main(){float b=a.x+time*k.z;vec3 o=mix(focus,cameraPosition,k.w);vec3 c=vec3(o.x+sin(b)*a.y,a.z+level*.4*(1.-k.w)+cameraPosition.y*k.w,o.z-cos(b)*a.y);
    vec3 f=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)),r=vec3(f.z,0.,-f.x);vec3 p=c+r*position.x*a.w+vec3(0.,(position.y+.34)*a.w*.5,0.);
    float vr=floor(k.x),fl=k.y;v=uv;vec2 cell=vec2(mod(vr,2.),floor(vr/2.));vec2 t=uv;t.x=fl>0.?t.x:1.-t.x;u=(cell+t)*vec2(.5,.25);
    L=vec3(dot(sd,r),sd.y,dot(sd,f));M=vec3(dot(mo.xyz,r),mo.y,dot(mo.xyz,f));q=vec4(fl,k.w,a.x*3.7,normalize(p-cameraPosition).y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}`,
  fragmentShader: `uniform sampler2D kt,nz;uniform float time,night;uniform vec3 top,hor,sc,sd;uniform vec4 mo;varying vec2 u,v;varying vec3 L,M;varying vec4 q;
  void main(){vec2 uv=u;
    #if Q>0
    vec4 n=texture2D(nz,v*vec2(1.1,.55)+q.z+time*.0016),m=texture2D(nz,v*vec2(3.4,1.7)+q.z-time*.002);uv+=((n.rg-.5)*.016+(m.rg-.5)*.008)*vec2(1.,.5);
    #endif
    vec4 t=texture2D(kt,uv);float a=t.a;
    #if Q>0
    a*=smoothstep(.05,.42,a+(m.b-.45)*.55*(1.-a*.7));a*=mix(1.,smoothstep(.10,.30,v.y+(n.r-.5)*.16),.75);
    #endif
    if(a<.004)discard;
    vec3 N=vec3((t.r*2.-1.)*q.x,t.g*2.-1.,0.);N.z=sqrt(max(.02,1.-dot(N.xy,N.xy)));
    float ao=t.b,hg=smoothstep(.12,.85,v.y);float d=dot(N,normalize(L));float l=smoothstep(-.35,.85,d)*(.35+.65*ao);l=l*(.62+.38*hg);
    vec3 sh=mix(top,hor,.40)*mix(vec3(.84,.82,.98),vec3(.60,.60,.84),night)*(.72+.28*ao),li=mix(sc,vec3(max(sc.r,max(sc.g,sc.b))),.3)*.325+hor*mix(.10,.0,night);
    vec3 c=mix(sh,li,l);c+=sc*.10*pow(max(d,0.),5.)*ao;c=mix(c,sh*vec3(1.05,.95,1.02)*.96,.35*(1.-smoothstep(.10,.42,v.y)));
    float thin=1.-smoothstep(.1,.95,t.a*(1.-.45*(1.-N.z)));float back=pow(max(-L.z,0.),2.),mb=smoothstep(.82,1.,-M.z);
    c+=(sc*.55*back*(1.-night)+vec3(1.,.84,.62)*mb*mix(.25,.75,night))*thin;                      // Silberrand im Gegenlicht
    float hz=smoothstep(.0,.13,q.w)*(1.-.25*q.y);c=mix(hor*1.01,c,mix(.52,1.,hz));a*=mix(.0,1.,smoothstep(-.03,.03,q.w))*mix(.93,.72,night);
    gl_FragColor=vec4(c,a);${TAIL}
  }`,
}));
export const clouds = (() => {
  const r = rng(5), A = [], K = [], add = (az, d, y, w, v, par, sp) => { A.push(az, d, y, w); K.push(v, r() < 0.5 ? 1 : -1, sp, par); };
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + 0.62 + r() * 0.12, m = i === 14; add(a, 1650, m ? -14 : 4 + r() * 26, m ? 300 : 420 + r() * 380, m ? 6 : r() * 4 | 0, 1, 0.0003); } // ferne Türme am Horizont, vor dem Mond flach
  for (let i = 0; i < 9; i++) add(i / 9 * TAU + 0.35 + r() * 0.3, 1250, 190 + r() * 170, 330 + r() * 260, 4 + r() * 4 | 0, 1, 0.0007); // Bänke darüber
  for (let i = 0; i < 9; i++) add(i / 9 * TAU - 0.28 + r() * 0.2, 600 + r() * 260, 92 + r() * 130, 130 + r() * 130, r() * 6 | 0, 0.35, 0.0013); // nah, mit Parallaxe
  const p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = p.index; g.attributes.position = p.attributes.position; g.attributes.uv = p.attributes.uv;
  g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('k', new THREE.InstancedBufferAttribute(new Float32Array(K), 4)); g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, cloudMat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m;
})();

let stage = -1, more = null, last = 0, lt = 0;
export function tickSky(focus) {
  if (more && !more()) more = null; // je Bild ein weiterer Boden
  if (stage !== quality.level) { stage = quality.level; for (const m of mats) { m.defines.Q = stage; m.needsUpdate = true; } if (water) water.geometry = water.grids[Math.min(stage, 2)]; }
  sky.position.copy(camera.position); V.focus.value.copy(focus);
  const m = V.moon.value; m.set(moon.position.x - camera.position.x, moon.position.y - camera.position.y, moon.position.z - camera.position.z, 0); const d = Math.hypot(m.x, m.y, m.z) || 1; m.set(m.x / d, m.y / d, m.z / d, moon.scale.x / d);
  const g = V.lag, lv = U.level.value, now = U.time.value; g.value = lv > g.value || lv < last - 1 || g.value > 1e8 ? lv : lv + (g.value - lv) * Math.exp((lt - now) * 0.16); last = lv; lt = now; // Grund trocknet langsam, wenn das Meer weicht
  V.aur.value = U.night.value * smooth(-27, -35, U.level.value) * (0.45 + 0.55 * Math.max(smooth(-50, -42, U.level.value), smooth(-70, -81, U.level.value)));
  if (water) { const s = water.snap; water.position.x = Math.round(camera.position.x / s) * s; water.position.z = Math.round(camera.position.z / s) * s; }
}

// ---- Gelände: gemalte Böden je Gebiet, gemischt nach Gewichten im Punktattribut
export const terrainMat = staged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
const f1 = n => n.toFixed(5);
terrainMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uTime: U.time, uLevel: U.level, uGrid: U.grid, uFocus: U.focus, uRing: U.ring, uNight: U.night, uSd: U.sunDir, uTop: U.skyTop, uHor: U.skyHor, tSoil: T.soil, tRel: T.relief, tNz: T.noise, uLag: V.lag });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wa,wb,wc;attribute vec2 gp;varying vec4 vA,vB,vC;varying vec2 vG;varying vec3 vW,vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position+modelMatrix[3].xyz;vNw=normal;vA=wa;vB=wb;vC=wc;vG=gp;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    precision highp sampler2DArray;
    varying vec4 vA,vB,vC;varying vec2 vG;varying vec3 vW,vNw;uniform float uTime,uLevel,uLag,uGrid,uNight;uniform vec3 uFocus,uSd,uTop,uHor;uniform vec4 uRing;uniform sampler2DArray tSoil,tRel;uniform sampler2D tNz;
    float gRg,gDry;vec3 gEm,gNw;${NOISE}
    const float INV[${GROUND.size.length}]=float[${GROUND.size.length}](${GROUND.size.map(v => f1(1 / v)).join()});
    const float GL[12]=float[12](0.,0.,0.,0.,0.,1.,0.,1.7,0.,0.,0.,.8),SN[12]=float[12](1.,0.,1.,0.,0.,1.,1.,0.,1.,.7,0.,1.); // Leuchten und Glitzern je Gebiet
    const vec3 GC[12]=vec3[12](vec3(0.),vec3(0.),vec3(0.),vec3(0.),vec3(0.),vec3(.35,1.,.92),vec3(0.),vec3(1.,.42,.1),vec3(0.),vec3(0.),vec3(0.),vec3(.78,.82,1.));
    void smp(int l,vec2 p,vec2 dx,vec2 dy,float k,float cm,out vec4 c,out vec4 r){float v=INV[l],f=float(l);vec2 u=p*v;dx*=v;dy*=v;float i=floor(k);
      #if Q>0
      float m=smoothstep(.38,.62,k-i);
      if(m<.99){vec3 t=vec3(u+fract(vec2(.371,.713)*i),f);c=textureGrad(tSoil,t,dx,dy);r=textureGrad(tRel,t,dx,dy);}else{c=vec4(0.);r=c;}
      if(m>.01){vec3 t=vec3(u+fract(vec2(.371,.713)*(i+1.)),f);c=mix(c,textureGrad(tSoil,t,dx,dy),m);r=mix(r,textureGrad(tRel,t,dx,dy),m);}
      if(cm>.01){vec4 a=textureLod(tSoil,vec3(u,f),7.);float d=dot(c.rgb-a.rgb,c.rgb-a.rgb);c=mix(c,vec4(a.rgb,c.a),cm*smoothstep(.09,.02,d));r.rgb=mix(r.rgb,vec3(.5,.5,mix(r.b,.9,.7)),cm*.8);} // ruhige Flecken: Muster tritt zurück, einzelne Teile bleiben
      #else
      float lo=log2(max(length(dx),length(dy))*float(textureSize(tSoil,0).x)*.8);c=textureLod(tSoil,vec3(u,f),lo);r=textureLod(tRel,vec3(u,f),lo+.5);
      #endif
    }`)
    .replace('#include <color_fragment>', `
    vec2 P=vW.xz,dx=dFdx(P),dy=dFdy(P);float px=max(length(dx),length(dy));vec4 z1=texture2D(tNz,P*.0131),z2=texture2D(tNz,P*.047+.3);
    vec2 q=P+vec2(sin(P.y*.083+1.7*sin(P.x*.047)),sin(P.x*.071+1.9*sin(P.y*.039+2.)))*2.6;float kk=z1.b*4.+z2.r*3.,cm=.12+.68*smoothstep(.40,.60,z1.g*.75+z2.g*.25);
    // Zwei stärkste Gebiete, Grenze folgt Rauschen und Höhe der Muster
    float w[12]=float[12](vA.x,vA.y,vA.z,vA.w,vB.x,vB.y,vB.z,vB.w,vC.x,vC.y,vC.z,vC.w);int i1=0,i2=1;float a1=-1.,a2=-1.;for(int i=0;i<12;i++){float v=w[i];if(v>a1){a2=a1;i2=i1;a1=v;i1=i;}else if(v>a2){a2=v;i2=i;}}
    int b1=i1<6?i1:i1+2,b2=i2<6?i2:i2+2;vec4 c1,r1;smp(b1,q,dx,dy,kk,cm,c1,r1);float ed=a1-a2;float gl=GL[i1],sn=SN[i1];vec3 gc=GC[i1];
    if(ed<.5){vec4 c2,r2;smp(b2,q,dx,dy,kk,cm,c2,r2);float t=clamp(.5+ed*1.3+((c1.a-c2.a)*1.1)*(1.-ed*2.),0.,1.);t=smoothstep(.12,.88,t);c1=mix(c2,c1,t);r1=mix(r2,r1,t);if(GL[i2]>0.){float g=mix(GL[i2],gl,t);gc=mix(gc,GC[i2],GL[i2]*(1.-t)/max(g,.001));gl=g;}else gl*=t;}
    if(vG.x>.02){vec4 c2,r2;smp(6,P,dx,dy,kk,cm*.45,c2,r2);float g=smoothstep(.36,.62,vG.x+(c2.a-.5)*.7+(z2.r-.5)*.55+(z2.g-.5)*.2);c1=mix(c1,c2,g);r1=mix(r1,r2,g);sn*=1.-g;}
    if(vG.y>.05){float e=vG.y+(z2.r-.5)*.42+(z2.g-.5)*.16,p=smoothstep(.44,.70,e),ra=smoothstep(.20,.42,e)*(1.-p);vec3 f=textureLod(tSoil,vec3(P*INV[i1<6?0:b1],i1<6?0.:float(b1)),i1<6?4.:5.).rgb*(i1<6?1.:i1==7?1.35:1.03); // Weg: festgetreten und hell, am Rand aufgeworfen
      c1.rgb=mix(c1.rgb,mix(c1.rgb,f,.8)*1.13,p)*(1.-.14*ra);r1.rg=mix(r1.rg,vec2(.5),p*.72);r1.b=mix(r1.b,.92,p*.6);gl*=1.-p*.8;}
    float rk=smoothstep(.18,.34,1.-vNw.y+(z2.r-.5)*.1);if(rk>.01){vec4 c2,r2;smp(7,q,dx,dy,kk,0.,c2,r2);rk=smoothstep(.25,.75,rk+(c2.a-c1.a)*.5);c1=mix(c1,c2,rk);r1=mix(r1,r2,rk);sn*=1.-rk;gl*=1.-rk;}
    vec3 col=c1.rgb*c1.rgb*vColor.rgb;
    col*=mix(vec3(.90,.91,1.0),vec3(1.09,1.05,.96),smoothstep(.3,.7,z1.r))*(.93+.14*z2.r);
    #if Q>0
    // Körnung, nur nah: gedrehte Kacheln ohne grobe Anteile, sonst zeichnet sich bei tiefer Sonne ein Raster ab
    float k1=smoothstep(.07,.03,px),k2=smoothstep(.028,.011,px);float g1=k1>0.?(texture2D(tNz,mat2(.788,.616,-.616,.788)*P*.71).g-.5)*k1:0.,g2=k2>0.?(texture2D(tNz,mat2(.454,-.891,.891,.454)*P*2.3).g-.5)*k2:0.;col*=1.+(g1+g2*.8)*.22;
    #endif
    float ab=vW.y-uLevel;vec2 sl=(r1.rg-.5)*2.5;
    #if Q>0
    sl+=vec2(g1+g2,g2-g1)*.36*(1.-vG.x);
    #endif
    float base=mix(.3,.97,r1.b);
    float cool=(1.-r1.b);col=mix(col,mix(uTop,uHor,.35)*.62,cool*mix(.12,.24,vA.y));        // nasse Rinnen spiegeln Himmel
    float wet=smoothstep(1.15+z2.r*.9,.10,ab),film=smoothstep(.24+z2.r*.12,.02,ab);wet=max(wet*.8,film);wet=max(wet,.85*smoothstep(uLag+.5,uLag-1.2,vW.y)*smoothstep(.1,.8,uLag-uLevel));
    col*=mix(vec3(1.),vec3(.60,.565,.60),wet);gRg=mix(base,.30,wet);gRg=mix(gRg,.13,film);sl*=1.-film*.6;gDry=sn*(1.-wet);
    if(ab<.05){float dp=max(-ab,0.);col*=exp(-dp*vec3(.16,.045,.035));                 // unter Wasser: Blaustich und Lichtkringel
      vec2 cq=P*.075;float t=uTime*.012;float ca=min(texture2D(tNz,cq+vec2(t,t*.7)).a,texture2D(tNz,cq*1.31+vec2(-t*.8,t)).a);
      #if Q>1
      ca+=.45*min(texture2D(tNz,cq*2.3-vec2(t*1.6,t)).a,texture2D(tNz,cq*2.9+vec2(t,-t*1.7)).a);
      #endif
      col*=1.+ca*2.6*smoothstep(-.05,.35,dp)*exp(-dp*.24)*mix(vec3(.9,1.,.92),vec3(.55,.8,1.),uNight);}
    #if Q>0
    float cl=smoothstep(.53,.69,texture2D(tNz,P*.0028+vec2(uTime*.003,uTime*.0015)).r*.72+texture2D(tNz,P*.0085+vec2(uTime*.005,0.)).r*.28);
    #else
    float cl=smoothstep(.52,.70,texture2D(tNz,P*.0028+vec2(uTime*.003,uTime*.0015)).r);
    #endif
    col*=mix(vec3(1.),vec3(.76,.80,.90),cl*(1.-uNight*.7)); // Wolkenschatten
    gEm=vec3(0.);if(gl>.01){float v=r1.a;float pu=.55+.45*sin(uTime*.9-z1.r*26.);gEm=mix(gc*gc*.8,gc,v)*v*gl*pu*mix(.42,1.25,uNight);}
    if(uGrid>.01){vec2 g=abs(fract(P/${CELL.toFixed(2)})-.5);float d=distance(P,uFocus.xz);vec2 fw=fwidth(P/${CELL.toFixed(2)})*1.4+.006;vec2 e=1.-smoothstep(vec2(0.),fw,g);float ln=max(e.x,e.y),kn=smoothstep(.13,.05,length(g)); // Raster beim Bauen: Linien mit runden Knoten
      col=mix(col,vec3(1.,.99,.94),clamp(ln*.42+kn*.4,0.,.7)*uGrid*smoothstep(42.,8.,d));}
    if(uRing.w>.01){vec2 v=P-uRing.xy;float d=length(v),o=d-uRing.z,aw=max(px,.02);float a=atan(v.y,v.x);float e=smoothstep(.075+aw,.055,abs(o)); // Sammelring: feine Linie, weicher Schein, wandernde Striche
      float ds=smoothstep(.28,.36,abs(fract(a*uRing.z*.42+uTime*.12)-.5))*smoothstep(.05+aw,.03,abs(o-.24));e=max(e,ds*.8)+.30*exp(-abs(o)*3.2)*step(o,0.)+.14*exp(-abs(o)*5.)*step(0.,o)+.07*step(o,0.);
      col=mix(col,vec3(1.,.97,.86),min(e,1.)*uRing.w);}
    diffuseColor.rgb=col;gNw=normalize(normalize(vNw)-vec3(sl.x,0.,sl.y)*.85);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRg;')
    .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
    .replace('#include <opaque_fragment>', `
    #if Q>0
    if(gDry>.05&&px<.14){vec3 Vv=normalize(cameraPosition-vW),Hh=normalize(uSd+Vv);float lg=log2(max(px,.004)*2.6),l0=floor(lg),gs=0.; // Glitzern: Körner etwa bildpunktgroß, wandern mit dem Blick
      for(int i=0;i<2;i++){float ce=exp2(l0+float(i));vec2 g=vW.xz/ce,id=floor(g);float a=h21(id+float(i)*17.),b=h21(id+31.7),c=h21(id+57.3);vec3 gn=normalize(gNw+(vec3(a,.5,b)-.5)*1.5);float s=pow(max(dot(gn,Hh),0.),260.)*step(.74,c)*smoothstep(.5,.15,length(fract(g)-.5));gs+=s*(i==0?1.-(lg-l0):lg-l0);}
      outgoingLight+=reflectedLight.directDiffuse*gs*3.6*gDry*smoothstep(.14,.05,px);}
    #endif
    #include <opaque_fragment>`);
};
function blur(a, r) { // Mittel über ein Quadrat, zweimal eindimensional
  const o = new Float32Array(a.length), t = new Float32Array(a.length), n = 2 * r + 1;
  for (let j = 0; j < NZ; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * NX + clamp(i, 0, NX - 1)]; for (let i = 0; i < NX; i++) { t[j * NX + i] = s / n; s += a[j * NX + Math.min(i + r + 1, NX - 1)] - a[j * NX + Math.max(i - r, 0)]; } }
  for (let i = 0; i < NX; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, NZ - 1) * NX + i]; for (let j = 0; j < NZ; j++) { o[j * NX + i] = s / n; s += t[Math.min(j + r + 1, NZ - 1) * NX + i] - t[Math.max(j - r, 0) * NX + i]; } }
  return o;
}
export function buildTerrain() {
  const X = bake(); for (const k in T) T[k].value = X[k]; more = X.more;
  const C1 = REGIONS.map(r => new THREE.Color(r.sand)), C2 = REGIONS.map(r => new THREE.Color(r.sand2)), CR = C1.map((c, i) => [C2[i].r / c.r, C2[i].g / c.g, C2[i].b / c.b]);
  const grass = new THREE.Color('#a9c56f'), grass2 = new THREE.Color('#86ad5c'), floor = new THREE.Color('#3f6b78'), rock = new THREE.Color('#9b8b80');
  const N = NX * NZ, col = new Float32Array(N * 3), tint = new Float32Array(N * 3), nor = new Float32Array(N * 3), wa = new Uint8Array(N * 4), wb = new Uint8Array(N * 4), wc = new Uint8Array(N * 4), gp = new Uint8Array(N * 2), c = new THREE.Color(), c2 = new THREE.Color(), b1 = blur(H, 3), b2 = blur(H, 11);
  const h = (i, j) => H[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = B.x0 + i * 2, z = B.z0 + j * 2;
    const nx = h(i - 1, j) - h(i + 1, j), nz = h(i, j - 1) - h(i, j + 1), l = Math.hypot(nx, 4, nz), ny = 4 / l;
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz / l;
    if (E[k] > 64) { nor.set([0, 1, 0], k * 3); const c0 = C1[1]; tint.set([floor.r / c0.r, floor.g / c0.g, floor.b / c0.b], k * 3); col.set([floor.r, floor.g, floor.b], k * 3); wa[k * 4 + 1] = 255; continue; } // offene See
    const w = mix(x, z), w0 = w[0], pf = spur[k], m = smooth(-0.25, 0.35, fbm(x * 0.045 + 20, z * 0.045));
    { let s = 0; for (let r = 0; r < w.length; r++) s += w[r] = Math.pow(w[r], 0.6); for (let r = 0; r < w.length; r++) w[r] /= s; } // Farben laufen weit ineinander
    // Verdeckung in Mulden, kühle Senken, warme Kuppen
    const rel = clamp((H[k] - b1[k]) * 1.1 + (H[k] - b2[k]) * 0.42, -1, 1), ao = 1 + (rel < 0 ? rel * 0.34 : rel * 0.07), lo = Math.max(0, -rel), hi = Math.max(0, rel), far = smooth(2, 34, E[k]) * 0.85;
    c.setRGB(0, 0, 0); let tr = 0, tg = 0, tb = 0;
    for (let r = 0; r < w.length; r++) { if (w[r] < 1e-4) continue; c2.copy(C1[r]).lerp(C2[r], m); c.r += c2.r * w[r]; c.g += c2.g * w[r]; c.b += c2.b * w[r]; tr += lerp(1, CR[r][0], m * 0.62) * w[r]; tg += lerp(1, CR[r][1], m * 0.62) * w[r]; tb += lerp(1, CR[r][2], m * 0.62) * w[r]; }
    tr *= ao * (1 - 0.10 * lo + 0.05 * hi); tg *= ao * (1 - 0.05 * lo + 0.02 * hi); tb *= ao * (1 + 0.10 * lo - 0.06 * hi);
    let g = 0;
    if (w0 > 0.4) { const y = H[k], d = Math.hypot(x - 6, z - 2); g = smooth(0.1, 0.42, fbm(x * 0.05 + 3, z * 0.05 + 8) + (d > 34 ? 0.25 : -0.1) + smooth(4, 6, y)) * smooth(1.3, 2.3, y); c.lerp(c2.copy(grass).lerp(grass2, m), g * 0.9 * smooth(0.4, 0.8, w0)); }
    g *= smooth(0.4, 0.8, w0); tr = lerp(tr, ao * lerp(1.06, 0.92, m), g); tg = lerp(tg, ao * lerp(1.04, 0.97, m), g); tb = lerp(tb, ao, g);
    tr = lerp(tr, floor.r / c.r, far); tg = lerp(tg, floor.g / c.g, far); tb = lerp(tb, floor.b / c.b, far);
    c.lerp(rock, smooth(0.9, 0.68, ny) * 0.55); c.lerp(floor, far); if (pf > 0.4) c.lerp(c2.set('#fff0d2'), 0.45); const q = lerp(1, ao, 0.7);
    col[k * 3] = c.r * q; col[k * 3 + 1] = c.g * q; col[k * 3 + 2] = c.b * q; tint[k * 3] = tr; tint[k * 3 + 1] = tg; tint[k * 3 + 2] = tb;
    for (let r = 0; r < 4; r++) { wa[k * 4 + r] = w[r] * 255; wb[k * 4 + r] = w[4 + r] * 255; wc[k * 4 + r] = w[8 + r] * 255; } gp[k * 2] = clamp(g, 0, 1) * 255; gp[k * 2 + 1] = clamp(pf, 0, 1) * 255;
  }
  const CX = 15, CZ = 14, sx = (NX - 1) / CX, sz = (NZ - 1) / CZ, I = [];
  for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) { const k = j * (sx + 1) + i, n = k + sx + 1; I.push(k, n, k + 1, k + 1, n, n + 1); }
  for (let a = 0; a < CX; a++) for (let b = 0; b < CZ; b++) {
    const g = new THREE.BufferGeometry(), n = (sx + 1) * (sz + 1), src = { normal: [nor, 3], color: [tint, 3], wa: [wa, 4], wb: [wb, 4], wc: [wc, 4], gp: [gp, 2] }, P = new Float32Array(n * 3), D = {}; for (const k in src) D[k] = new src[k][0].constructor(n * src[k][1]);
    const mx = B.x0 + (a + 0.5) * sx * 2, mz = B.z0 + (b + 0.5) * sz * 2; // eigener Mittelpunkt, damit von vorn nach hinten gezeichnet wird
    for (let j = 0, o = 0; j <= sz; j++) for (let i = 0; i <= sx; i++, o++) { const gi = a * sx + i, gj = b * sz + j, k = gj * NX + gi; P[o * 3] = B.x0 + gi * 2 - mx; P[o * 3 + 1] = H[k]; P[o * 3 + 2] = B.z0 + gj * 2 - mz; for (const e in src) { const [s, m] = src[e]; for (let v = 0; v < m; v++) D[e][o * m + v] = s[k * m + v]; } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const e in src) g.setAttribute(e, new THREE.BufferAttribute(D[e], src[e][1], D[e] instanceof Uint8Array)); g.setIndex(I);
    const m = new THREE.Mesh(g, terrainMat); m.position.set(mx, 0, mz); m.renderOrder = 5; m.receiveShadow = true; scene.add(m);
  }
  return { col };
}

// ---- Wasser
export let water;
const SWELL = `uniform sampler2D hm,nz;uniform float time,level;uniform vec4 org;
  float swash(vec2 p){float n=texture2D(nz,p*.0045).r*15.;return sin(time*.62+n)*.6+sin(time*.41+n*.7+2.)*.4;} // Auflaufen und Zurückziehen am Strand
  vec4 swell(vec2 p){vec3 r=vec3(0.);vec2 d;float a,f; // y Höhe, xz Neigung, w Kamm
    #define SW(DX,DZ,K,S,A) d=vec2(DX,DZ);f=dot(p,d)*K+time*S;a=A;r+=vec3(cos(f)*d.x*K*a,sin(f)*a,cos(f)*d.y*K*a);
    SW(.28,.96,.21,.85,.17) SW(-.45,.89,.31,1.05,.10) SW(.75,.66,.47,1.3,.055) SW(-.92,.39,.13,.6,.12)
    return vec4(r,clamp(r.y*2.6+.4,0.,1.));}`;
function grid(n, near) { // Netz: nah fein, nach außen immer gröber, ohne Löcher bis zum Horizont
  const P = [], I = [], f = t => { const a = Math.abs(t); return Math.sign(t) * (a * n / 2 * near + Math.pow(a, 5) * (2300 - n / 2 * near)); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(f(i / n * 2 - 1), 0, f(j / n * 2 - 1));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, m = k + n + 1; I.push(k, m, k + 1, k + 1, m, m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
export function buildWater() {
  // Höhenkarte: r Höhe, gb geglättete Neigung (für den Abstand zum Ufer)
  const d = new Uint16Array(NX * NZ * 4), f = THREE.DataUtils.toHalfFloat, s = blur(H, 2);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, a = Math.max(i - 1, 0), b = Math.min(i + 1, NX - 1), e = Math.max(j - 1, 0), g = Math.min(j + 1, NZ - 1); d[k * 4] = f(H[k]); d[k * 4 + 1] = f((s[j * NX + b] - s[j * NX + a]) / ((b - a) * 2)); d[k * 4 + 2] = f((s[g * NX + i] - s[e * NX + i]) / ((g - e) * 2)); d[k * 4 + 3] = f(s[k]); }
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  water = new THREE.Mesh(undefined, staged(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { hm: { value: t }, nz: T.noise, wt: T.waves, time: U.time, level: U.level, sd: U.sunDir, sc: U.sunCol, amb: U.amb, top: U.skyTop, hor: U.skyHor, fc: U.fogCol, fr: U.fogR, night: U.night, mo: V.moon, org: { value: new THREE.Vector4(B.x0 - 1, B.z0 - 1, 1 / (NX * 2), 1 / (NZ * 2)) }, tx: { value: new THREE.Vector4(NX, NZ, 1 / NX, 1 / NZ) } },
    vertexShader: `${SWELL}
    varying vec3 w;varying vec4 sw;varying float lift;
    void main(){vec4 p=modelMatrix*vec4(position,1.);vec2 u=(p.xz-org.xy)*org.zw;float h=texture2D(hm,clamp(u,.002,.998)).r;float dep=max(p.y-h,0.);if(any(greaterThan(abs(u-.5),vec2(.498))))dep=50.;
      float nr=smoothstep(260.,90.,distance(cameraPosition,p.xyz)),am=smoothstep(.4,7.,dep)*nr;sw=swell(p.xz)*vec4(am,am,am,1.);sw.w=mix(.4,sw.w,am);
      lift=swash(p.xz)*.13*(1.-smoothstep(0.,2.6,dep))*nr;p.y+=sw.y+lift;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform sampler2D hm,nz,wt;uniform float time,level,night;uniform vec3 sd,sc,amb,top,hor,fc;uniform vec2 fr;uniform vec4 org,tx,mo;varying vec3 w;varying vec4 sw;varying float lift;${NOISE}
    vec4 hAt(vec2 p){vec2 u=(p-org.xy)*org.zw;if(any(greaterThan(abs(u-.5),vec2(.498))))return vec4(-105.,0.,0.,0.);
      #if Q<1
      return texture2D(hm,u);
      #endif
      vec2 q=u*tx.xy-.5,f=fract(q);q-=f;vec2 a=f*f,b=a*f;vec2 w0=(1.-3.*f+3.*a-b)/6.,w1=(4.-6.*a+3.*b)/6.,w3=b/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3; // weiche Abtastung statt Knicken im Raster
      vec2 p0=(q+w1/g0-.5)*tx.zw,p1=(q+w3/g1+1.5)*tx.zw;return g0.y*(g0.x*texture2D(hm,p0)+g1.x*texture2D(hm,vec2(p1.x,p0.y)))+g1.y*(g0.x*texture2D(hm,vec2(p0.x,p1.y))+g1.x*texture2D(hm,p1));}
    vec3 skyC(vec3 r){float h=max(r.y,0.);return mix(hor,top,pow(h,.52));}
    void main(){
      vec2 p=w.xz;vec3 Ve=cameraPosition-w;float dist=length(Ve);vec3 V=Ve/dist;
      vec4 m=hAt(p);float dep=w.y-m.r;vec4 n1=texture2D(nz,p*.0092);
      dep+=(texture2D(nz,p*.11).r-.5)*.05*smoothstep(1.,.0,dep);                                        // Ufersaum leicht unruhig
      if(dep<=0.)discard;
      float gl=clamp(length(m.gb),.045,1.2),s=dep/gl;float nr=smoothstep(230.,60.,dist);
      // Oberfläche: Dünung aus dem Punktversatz, darüber drei Lagen gemalter Wellen
      vec4 a=texture2D(wt,p*.043+vec2(time*.006,time*.013)),b=texture2D(wt,mat2(.8,.6,-.6,.8)*p*.101-vec2(time*.017,-time*.012));
      vec2 sl=(a.rg-.5)*1.2+(b.rg-.5)*.8;float ht=a.a*.6+b.a*.4;
      #if Q>1
      vec4 e=texture2D(wt,mat2(.6,-.8,.8,.6)*p*.27+vec2(time*.03,time*.021));sl+=(e.rg-.5)*.45*nr;
      #endif
      sl*=mix(.35,1.,smoothstep(.0,2.5,dep));vec2 fl=sl*.45+sw.xz;vec3 N=normalize(vec3(-fl.x,1.,-fl.y));
      // Farbe: glasklar, türkis, tiefblau
      vec3 li=amb*.40+sc*.21*max(sd.y,0.);float path=dep*(1.+.35/max(V.y,.25));
      vec3 c=mix(vec3(.34,.88,.80),vec3(.055,.56,.62),smoothstep(.1,3.4,path));c=mix(c,vec3(.02,.23,.42),smoothstep(3.,20.,path));c=mix(c,vec3(.03,.13,.31),smoothstep(16.,46.,path)*.6);
      c*=li*.72*(.86+.28*n1.r);float al=1.-exp(-path*.40);al=mix(.10,.985,al);
      float cr=smoothstep(.55,1.,sw.w)*smoothstep(1.,6.,dep);c+=vec3(.05,.36,.32)*li*.5*cr*(.4+ht);           // Licht scheint durch die Kämme
      c*=mix(1.,.82+.4*ht,.7*nr);
      // Wellen, die auf den Strand zulaufen
      float fo=0.;
      #if Q>0
      float zone=smoothstep(15.,5.,s)*smoothstep(.2,1.8,s)*smoothstep(4.2,1.4,dep)*nr;
      if(zone>.01){float ph=s/6.5+time*.105+n1.r*3.4+n1.g*.5,ff=fract(ph),id=floor(ph);float sd1=textureLod(nz,vec2(id*.137,0.)+p*.013,2.).r;float br=smoothstep(.36,.62,sd1);
        float fr0=smoothstep(.93,.995,ff),tr=exp(-ff*5.5);float bodyL=smoothstep(.72,.97,ff)*(1.-fr0);c=mix(c,c*vec3(.72,.9,.93),bodyL*zone*.55);c+=vec3(.10,.42,.36)*li*.30*(fr0+tr*.35)*zone;
        fl+=normalize(m.gb+1e-4)*bodyL*zone*.35;float lace=b.b*.55+texture2D(wt,p*.21+vec2(0.,time*.006)).b*.6;fo=(fr0+smoothstep(1.-tr*1.05,1.35-tr*.9,lace+.12))*zone*br;al=max(al,zone*(fr0+tr*.4)*.55*br);}
      #endif
      // Spiegelung: Himmel, Sonne, Mond
      float pmF=0.;
      N=normalize(vec3(-fl.x,1.,-fl.y));float nv=max(dot(N,V),0.);float fz=.02+.98*pow(1.-nv,5.);fz=min(fz,.64);vec3 R=reflect(-V,N);R.y=abs(R.y)+.02;vec3 sk=skyC(R)*vec3(.90,.99,1.03);
      #if Q>1
      sk=mix(sk,mix(hor,sc*.33+hor*.12,.6),smoothstep(.52,.75,texture2D(nz,R.xz/(R.y+.25)*.09+time*.0009).r)*.5*smoothstep(0.,.2,R.y));
      #endif
      c=mix(c,sk,fz);al=max(al,fz);
      vec3 Hh=normalize(sd+V);float day=1.-night;float sp=pow(max(dot(N,Hh),0.),mix(90.,380.,nr));c+=sc*sp*mix(.35,1.1,nr);
      #if Q>0
      { // Glitzerpfad: waagerechte Lichtstriche im Azimut des Gestirns, bis zum Horizont
        vec2 vd=normalize(-V.xz);float lo=1.-smoothstep(.05,.55,V.y),az=atan(vd.x,-vd.y),ly=log(V.y+.012);
        float g1=texture2D(nz,vec2(az*1.3,ly*1.7+time*.006)).g,g2=texture2D(nz,vec2(az*2.9+.4,ly*3.9-time*.009)).g,gx=g1*.6+g2*.4;gx=mix(gx,gx*.5+ht*.55,.55*smoothstep(260.,30.,dist));
        float d1=acos(clamp(dot(vd,normalize(mo.xz)),-1.,1.))/(mo.w*.8+.035+.10*smoothstep(.0,.3,V.y)),pm=exp(-d1*d1*1.1)*lo;
        float bk=smoothstep(.74-.30*pm,.80-.24*pm,gx)*smoothstep(.02,.35,pm);pmF=bk*.75+pm*.16;
        c+=vec3(1.,.85,.62)*pmF*mix(.30,.80,night);al=max(al,bk*.85);
        float d2=acos(clamp(dot(vd,normalize(sd.xz)),-1.,1.))/.22,ps=exp(-d2*d2)*lo*day;c+=sc*smoothstep(.74-.3*ps,.80-.24*ps,gx)*smoothstep(.02,.4,ps)*.6;
        c*=1.+(gx-.5)*.22*smoothstep(60.,260.,dist);
        float tw=smoothstep(.75,.95,texture2D(nz,p*.31+time*.011).g*texture2D(nz,p*.27-time*.013).g*2.6);c+=(sc*.5+hor*.3)*tw*nr*smoothstep(.45,.7,ht)*.6;}
      #endif
      // Schaum: Saum am Ufer, Schleier beim Zurückziehen, Kronen auf offener See
      float up=lift*7.7,lc=texture2D(wt,p*.17+vec2(time*.004,0.)).b,wd=.045+.05*gl+.035*n1.g;
      float ed=1.-smoothstep(wd*.35,wd*(1.1+lc),dep);float veil=smoothstep(.62,.86,lc+.30*(1.-smoothstep(0.,2.6,s))+.12*up)*(1.-smoothstep(.8,3.8,s));
      float cap=smoothstep(.80,.97,sw.w*.55+ht*.62+(n1.g-.5)*.5)*smoothstep(.45,.75,lc+.25)*smoothstep(4.,9.,dep)*nr;
      fo=clamp(max(fo,max(ed,veil*.75))*nr+ed*(1.-nr)*.7+cap*.7,0.,1.);
      vec3 fcol=(amb*.37+sc*.235)*mix(vec3(.90,.97,1.),vec3(1.,.99,.96),fo);c=mix(c,fcol,fo*.94);al=max(al,fo*.94);al*=smoothstep(0.,.022,dep);
      float fg=smoothstep(fr.x,fr.y,dist);vec3 fw=mix(fc,mix(hor,top,.55)*vec3(.84,.92,.98),.34);c=mix(c,fw,fg*.93);
      #if Q>0
      c+=mix(vec3(1.,.85,.62),hor,.25)*pmF*fg*mix(.22,.6,night);
      #endif
      al=mix(al,1.,fg);
      gl_FragColor=vec4(c,al);${TAIL}
    }`,
  })));
  water.grids = [grid(90, 1.1), grid(180, 0.75), grid(300, 0.55)]; water.geometry = water.grids[2]; water.snap = 0.55;
  water.renderOrder = 2; water.frustumCulled = false; scene.add(water);
}
