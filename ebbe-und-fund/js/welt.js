// Himmel, Mond, Wolken, Gelände und Wasser.
import * as THREE from 'three';
import { REGIONS } from './data.js';
import { B, NX, NZ, H, CELL, weights, edge, height, regionAt, randomSpot, SPOTS, FIND_POS, PLACES } from './world.js';
import { clamp, lerp, smooth, fbm, noise, rng, TAU } from './util.js';
import * as M from './models.js';
import { U, scene, camera, clay, NOISE } from './gfx.js';

// ---- Himmel, Mond, Wolken
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: U.skyTop, hor: U.skyHor, sd: U.sunDir, sc: U.sunCol, night: U.night, time: U.time },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 top,hor,sd,sc;uniform float night,time;varying vec3 d;${NOISE}
  void main(){vec3 n=normalize(d);float h=clamp(n.y,0.,1.);vec3 c=mix(hor,top,pow(h,.55));
    float s=max(dot(n,sd),0.);c+=sc*(pow(s,14.)*.07+pow(s,900.)*2.)*(1.-night*.8);
    vec2 q=vec2(atan(n.x,n.z)*42.,n.y*60.);float st=step(.985,h21(floor(q)))*smoothstep(.35,.0,length(fract(q)-.5));c+=st*night*smoothstep(.05,.3,h)*(.6+.4*sin(time*2.+h21(floor(q)+3.)*40.));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

export const moon = new THREE.Group();
{
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'), r = rng(8);
  g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.16; g.fillStyle = '#e9c79a'; g.beginPath(); g.ellipse(r() * 1024, 60 + r() * 390, 30 + r() * 80, 20 + r() * 50, r() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 70; i++) { const x = r() * 1024, y = 40 + r() * 430, s = 5 + r() * r() * 34; g.globalAlpha = 0.5; g.fillStyle = '#f1d6ab'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.globalAlpha = 0.55; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x - s * 0.16, y - s * 0.18, s * 0.82, 0, TAU); g.fill(); g.fillStyle = '#f6dfb8'; g.beginPath(); g.arc(x, y, s * 0.72, 0, TAU); g.fill(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tx }, hor: U.skyHor, night: U.night }, fog: false,
    vertexShader: 'varying vec2 vUv;varying vec3 n,w;void main(){vUv=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D map;uniform vec3 hor;uniform float night;varying vec2 vUv;varying vec3 n,w;
      void main(){vec3 c=texture2D(map,vUv).rgb;float f=max(dot(normalize(n),normalize(w)),0.);float l=.55+.45*smoothstep(-.5,.8,dot(normalize(n),normalize(vec3(-.45,.5,.75))));
      c=mix(hor*1.02,c*l*mix(1.0,1.25,night),mix(.72,1.,night)*smoothstep(0.,.35,f)*.35+mix(.5,.65,night));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); ball.renderOrder = -8; ball.frustumCulled = false; moon.add(ball);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { night: U.night }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float night;varying vec2 u;void main(){float r=length(u);float a=smoothstep(1.,.36,r);gl_FragColor=vec4(vec3(1.,.93,.78)*a*a*mix(.16,.34,night),1.);}' }));
  halo.renderOrder = 5; halo.material.depthTest = false; halo.frustumCulled = false; moon.add(halo); moon.ball = ball; scene.add(moon);
}
export const clouds = (() => {
  const g = new M.Geo(), r = rng(3); for (let i = 0; i < 8; i++) g.add(M.sph(5 + r() * 5, 14, 10), '#ffffff', { p: [(i - 3.5) * 5.2, r() * 3 - Math.abs(i - 3.5) * 0.8, r() * 6 - 3], s: [1, 0.72, 0.9], glow: 0.25 });
  const m = new THREE.InstancedMesh(g.build(), clay(0, { roughness: 1 }), 16); m.frustumCulled = false; m.userData.s = [];
  for (let i = 0; i < 16; i++) m.userData.s.push([r() * TAU, 330 + r() * 420, 90 + r() * 80, 0.8 + r() * 1.3]);
  scene.add(m); return m;
})();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function tickSky(focus) {
  sky.position.copy(camera.position);
  clouds.userData.s.forEach(([a, d, y, s], i) => { const b = a + U.time.value * 0.004; _p.set(focus.x + Math.cos(b) * d, y + U.level.value * 0.4, focus.z + Math.sin(b) * d); clouds.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(_up, -b + Math.PI / 2), _s.set(s, s, s))); });
  clouds.instanceMatrix.needsUpdate = true;
}

// ---- Gelände
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
terrainMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uTime: U.time, uLevel: U.level, uGrid: U.grid, uFocus: U.focus, uRing: U.ring, uNight: U.night });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vW;uniform float uTime,uLevel,uGrid,uNight;uniform vec3 uFocus;uniform vec4 uRing;float gWet;${NOISE}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    float n1=vn(vW.xz*.55),n2=vn(vW.xz*5.5),n3=vn(vW.xz*.09+3.);
    diffuseColor.rgb*=.94+.1*n1+.05*(n2-.5);
    float rip=sin(vW.z*1.9+vW.x*.5+n1*4.5+n3*9.);diffuseColor.rgb*=1.+rip*.022*smoothstep(.3,.7,n3);
    float ab=vW.y-uLevel;
    gWet=smoothstep(1.5+n1*.9,.05,ab);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.69,.73),gWet);
    if(ab<.0){vec2 q=vW.xz*.42;float t=uTime*.5;float a=abs(vn(q+vec2(t,t*.4))-vn(q*1.3-vec2(t*.6,t)));float ca=smoothstep(.13,.0,a);diffuseColor.rgb+=ca*.3*exp(ab*.28)*vec3(.8,1.,.95);}
    float cl=smoothstep(.52,.78,vn(vW.xz*.011+vec2(uTime*.012,uTime*.006))*.7+vn(vW.xz*.03+vec2(uTime*.02,0.))*.3);diffuseColor.rgb*=1.-cl*.2*(1.-uNight*.7);
    if(uGrid>.01){vec2 g=abs(fract(vW.xz/${CELL.toFixed(2)})-.5);float d=distance(vW.xz,uFocus.xz);vec2 fw=fwidth(vW.xz/${CELL.toFixed(2)});float ln=1.-min(smoothstep(0.,fw.x*1.3+.008,g.x),smoothstep(0.,fw.y*1.3+.008,g.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),ln*uGrid*.5*smoothstep(42.,8.,d));}
    if(uRing.w>.01){float d=distance(vW.xz,uRing.xy);float e=smoothstep(.16,.0,abs(d-uRing.z))+.16*smoothstep(uRing.z,uRing.z-1.4,d)*0.+.12*step(d,uRing.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.98,.9),e*uRing.w);}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.42,gWet);');
};
export function buildTerrain() {
  const C1 = REGIONS.map(r => new THREE.Color(r.sand)), C2 = REGIONS.map(r => new THREE.Color(r.sand2));
  const grass = new THREE.Color('#a9c56f'), grass2 = new THREE.Color('#86ad5c'), floor = new THREE.Color('#3f6b78'), rock = new THREE.Color('#9b8b80');
  const col = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3), c = new THREE.Color(), c2 = new THREE.Color();
  const h = (i, j) => H[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = B.x0 + i * 2, z = B.z0 + j * 2;
    const nx = h(i - 1, j) - h(i + 1, j), nz = h(i, j - 1) - h(i, j + 1), l = Math.hypot(nx, 4, nz), ny = 4 / l;
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz / l;
    const w = weights(x + noise(x * 0.06, z * 0.06) * 9, z + noise(z * 0.06, x * 0.06) * 9), m = smooth(-0.25, 0.35, fbm(x * 0.045 + 20, z * 0.045));
    c.setRGB(0, 0, 0); for (let r = 0; r < w.length; r++) { c2.copy(C1[r]).lerp(C2[r], m); c.r += c2.r * w[r]; c.g += c2.g * w[r]; c.b += c2.b * w[r]; }
    if (w[0] > 0.4) { const y = H[k], d = Math.hypot(x - 6, z - 2), g = smooth(0.1, 0.42, fbm(x * 0.05 + 3, z * 0.05 + 8) + (d > 34 ? 0.25 : -0.1) + smooth(4, 6, y)) * smooth(1.3, 2.3, y); c.lerp(c2.copy(grass).lerp(grass2, m), g * 0.9 * smooth(0.4, 0.8, w[0])); }
    c.lerp(rock, smooth(0.9, 0.68, ny) * 0.55); c.lerp(floor, smooth(2, 34, edge(x, z)) * 0.85);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  const CX = 10, CZ = 10, sx = (NX - 1) / CX, sz = (NZ - 1) / CZ;
  for (let a = 0; a < CX; a++) for (let b = 0; b < CZ; b++) {
    const P = [], N = [], Q = [], I = [];
    for (let j = 0; j <= sz; j++) for (let i = 0; i <= sx; i++) { const gi = a * sx + i, gj = b * sz + j, k = gj * NX + gi; P.push(B.x0 + gi * 2, H[k], B.z0 + gj * 2); N.push(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]); Q.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]); }
    for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) { const k = j * (sx + 1) + i, n = k + sx + 1; I.push(k, n, k + 1, k + 1, n, n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, terrainMat); m.receiveShadow = true; scene.add(m);
  }
  return { col };
}

// ---- Wasser
export let water;
export function buildWater() {
  const d = new Uint16Array(NX * NZ); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const g = new THREE.PlaneGeometry(4200, 4200); g.rotateX(-Math.PI / 2);
  water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { hm: { value: t }, time: U.time, level: U.level, sd: U.sunDir, sc: U.sunCol, amb: U.amb, top: U.skyTop, hor: U.skyHor, fc: U.fogCol, fr: U.fogR, night: U.night, org: { value: new THREE.Vector4(B.x0 - 1, B.z0 - 1, 1 / (NX * 2), 1 / (NZ * 2)) }, surge: { value: 0 } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D hm;uniform float time,level,night,surge;uniform vec3 sd,sc,amb,top,hor,fc;uniform vec2 fr;uniform vec4 org;varying vec3 w;${NOISE}
    float hAt(vec2 p){vec2 u=(p-org.xy)*org.zw;vec2 c=clamp(u,.002,.998);return mix(-50.,texture2D(hm,c).r,step(distance(u,c),.0001));}
    void main(){
      vec2 p=w.xz;float dist=distance(cameraPosition,w);
      float n=vn(p*.22+time*.11),n2=vn(p*.6-time*.16);
      float dep=level-hAt(p+(vec2(n,n2)-.5)*1.1)+sin(time*.55+p.x*.03)*.06;
      if(dep<=0.)discard;
      float far=smoothstep(260.,60.,dist);
      vec2 e=vec2(.35,0.);vec2 s1=p*.5+vec2(time*.32,time*.2),s2=p*1.15-vec2(time*.26,-time*.34);
      float a0=vn(s1)+.5*vn(s2),ax=vn(s1+e.xy)+.5*vn(s2+e.xy),az=vn(s1+e.yx)+.5*vn(s2+e.yx);
      vec3 N=normalize(vec3((a0-ax)*.5*far,1.,(a0-az)*.5*far));
      vec3 V=normalize(cameraPosition-w);
      vec3 li=amb*.42+sc*.2*max(sd.y,0.);
      vec3 sh=vec3(.40,.88,.80),mi=vec3(.075,.52,.60),de=vec3(.03,.23,.40);
      vec3 c=mix(sh,mi,smoothstep(.0,3.2,dep));c=mix(c,de,smoothstep(3.,22.,dep));c*=li*.72;
      float fz=pow(1.-max(dot(N,V),0.),4.);c=mix(c,mix(hor,top,.35),clamp(fz,0.,.75));
      vec3 Hh=normalize(sd+V);float sp=pow(max(dot(N,Hh),0.),420.);c+=sc*sp*.9*far;
      float spk=smoothstep(.985,1.,vn(p*3.2+time*.5)*vn(p*2.7-time*.4)*1.55);c+=sc*spk*.12*far;
      float al=smoothstep(0.,.12,dep)*mix(.52,.985,1.-exp(-dep*.34));
      float edge=1.-smoothstep(.05,.30+.35*n,dep);
      float bd=smoothstep(.62,.95,sin(dep*4.2+time*1.05+n*5.)*.5+.5)*(1.-smoothstep(.2,2.6,dep))*smoothstep(.28,.62,n2+.12);
      float cap=smoothstep(.80,.86,vn(p*vec2(.16,.5)+vec2(time*.05,time*.3)))*smoothstep(3.,9.,dep)*.34*far;
      float fo=clamp(edge+bd*.75+cap,0.,1.);
      c=mix(c,(amb*.36+sc*.24)*vec3(1.,.99,.96),fo*.9);al=max(al,fo*.92*smoothstep(0.,.05,dep));
      c=mix(c,fc,smoothstep(fr.x,fr.y,dist));al=mix(al,1.,smoothstep(fr.x,fr.y,dist));
      gl_FragColor=vec4(c,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  water.renderOrder = 2; water.frustumCulled = false; scene.add(water);
}
