// Rendering: Licht, Himmel, Wasser, Gelände, Nachbearbeitung.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { REGIONS } from './data.js';
import { B, NX, NZ, H, CELL, weights, edge, height, regionAt, randomSpot, SPOTS, FIND_POS, PLACES } from './world.js';
import { clamp, lerp, smooth, fbm, noise, rng, TAU } from './util.js';
import * as M from './models.js';

export const U = {
  time: { value: 0 }, night: { value: 0 }, level: { value: 0 }, rim: { value: new THREE.Color('#fff') },
  grid: { value: 0 }, focus: { value: new THREE.Vector3() }, ring: { value: new THREE.Vector4(0, 0, 2, 0) },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() },
  skyTop: { value: new THREE.Color() }, skyHor: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogR: { value: new THREE.Vector2(80, 340) },
  belt: { value: 0 }, bfocus: { value: 0 },
};
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(36, 1, 1, 2600);
scene.fog = new THREE.Fog('#fff', 80, 340);
export let renderer, composer, bloom, finalPass;
export const quality = { level: 2, ratio: 1 }; // 2 schön, 1 mittel, 0 schnell

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

// ---- Material „Knete“: matt, weich, mit Randlicht und Leuchtattribut
const cache = {};
export function clay(sway = 0, opt = {}, fade = false) {
  const key = 'clay' + sway + JSON.stringify(opt) + fade; if (cache[key]) return cache[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = U.time; s.uniforms.uNight = U.night; s.uniforms.uRim = U.rim; s.uniforms.uFocus = U.focus;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;varying float vGlow;uniform float uTime;varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow=glow;
        ${sway ? `#ifdef USE_INSTANCING
        vec3 ip=instanceMatrix[3].xyz;
        #else
        vec3 ip=modelMatrix[3].xyz;
        #endif
        float sw=pow(max(position.y,0.),1.35)*${sway.toFixed(3)};
        transformed.x+=sin(uTime*1.1+ip.x*.12+position.y*.35)*sw; transformed.z+=cos(uTime*.9+ip.z*.14+position.y*.3)*sw*.7;` : ''}
        ${fade ? `#ifdef USE_INSTANCING
        vWp=(instanceMatrix*vec4(transformed,1.)).xyz;
        #endif` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;uniform float uNight;uniform vec3 uRim;uniform vec3 uFocus;varying vec3 vWp;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${fade ? `{vec3 f=uFocus+vec3(0.,1.4,0.),ab=cameraPosition-f;float t=clamp(dot(vWp-f,ab)/dot(ab,ab),0.,1.);float d=distance(vWp,f+ab*t);float a=mix(smoothstep(1.6,4.6,d),1.,1.-smoothstep(.015,.06,t));
      ivec2 q=ivec2(gl_FragCoord.xy)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);if(a*16.5<float(m[q.y*4+q.x])+.9)discard;}` : ''}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vGlow*mix(.42,1.5,uNight);')
      .replace('#include <opaque_fragment>', 'float rimF=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2);outgoingLight+=uRim*rimF*.3*(.35+diffuseColor.rgb);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => key;
  return cache[key] = m;
}

// ---- Renderer
export function initRenderer(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.1;
  buildComposer(); resize();
  addEventListener('resize', resize);
}
const Final = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, tilt: { value: 1 }, warm: { value: 0 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 px;uniform float tilt;varying vec2 vUv;
  void main(){
    float d=abs(vUv.y-.46);float b=smoothstep(.2,.56,d)*tilt;
    vec3 c=texture2D(tDiffuse,vUv).rgb;
    if(b>.01){ // Miniatur-Unschärfe oben und unten
      vec3 s=c;float w=1.;
      for(int i=0;i<14;i++){float a=float(i)*2.39996,r=sqrt(float(i)+.6)*.95*b;s+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*px).rgb;w+=1.;}
      c=s/w;}
    float l=dot(c,vec3(.3,.59,.11));
    c=mix(vec3(l),c,1.1);
    c=mix(c,c*c*(3.-2.*c),.16);
    c+=vec3(.012,.004,.018)*(1.-l);
    vec2 q=vUv-.5;c*=1.-dot(q,q)*.3;
    gl_FragColor=vec4(c,1.);
  }`,
};
function buildComposer() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.7, 0.92); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  finalPass = new ShaderPass(Final); composer.addPass(finalPass);
}
export function resize() {
  const w = innerWidth, h = innerHeight, max = [1, 1.35, 2][quality.level];
  const r = Math.min(devicePixelRatio || 1, max) * quality.ratio;
  renderer.setPixelRatio(r); renderer.setSize(w, h, false);
  composer.setPixelRatio(r); composer.setSize(w, h);
  finalPass.uniforms.px.value.set(1 / w * 1.15, 1 / h * 1.15);
  camera.aspect = w / h; camera.fov = w < h ? 50 : 36; camera.updateProjectionMatrix();
}
export function setQuality(q) {
  quality.level = q; quality.ratio = 1;
  const s = q === 2 ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  resize();
}
export function render() { if (quality.level > 0) composer.render(); else renderer.render(scene, camera); }

// ---- Licht & Tageslauf
export const hemi = new THREE.HemisphereLight('#fff', '#fff', 1.4);
export const sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { near: 10, far: 260, left: -52, right: 52, top: 52, bottom: -52 });
scene.add(hemi, sun, sun.target);

const K = (t, o) => ({ t, si: o.si, hi: o.hi, n: o.n, el: o.el, c: ['sun', 'top', 'hor', 'sky', 'gnd'].map(k => new THREE.Color(o[k])) });
const DAY = [
  K(0.00, { sun: '#ffd9a6', si: 2.9, top: '#79bfe8', hor: '#ffe0bd', sky: '#d4eaff', gnd: '#e8c294', hi: 1.5, n: 0.12, el: 0.62 }),
  K(0.25, { sun: '#fff0d2', si: 3.2, top: '#4faae6', hor: '#d3f1f7', sky: '#d9f0ff', gnd: '#e6cfa6', hi: 1.6, n: 0, el: 1.0 }),
  K(0.50, { sun: '#ffdca8', si: 3.1, top: '#5aa3dd', hor: '#ffe8c6', sky: '#dcecff', gnd: '#e8c294', hi: 1.5, n: 0.05, el: 0.72 }),
  K(0.64, { sun: '#ffbd85', si: 2.7, top: '#7f8fd6', hor: '#ffc9a0', sky: '#ecdcf6', gnd: '#e3b09a', hi: 1.6, n: 0.35, el: 0.42 }),
  K(0.74, { sun: '#c9d0ff', si: 1.45, top: '#2c3a7c', hor: '#9a92cf', sky: '#b9c0f2', gnd: '#8f86ab', hi: 1.6, n: 1, el: 0.75 }),
  K(0.90, { sun: '#c9d0ff', si: 1.45, top: '#2c3a7c', hor: '#8f95d2', sky: '#b9c0f2', gnd: '#8f86ab', hi: 1.6, n: 1, el: 0.85 }),
  K(1.00, { sun: '#ffd9a6', si: 2.9, top: '#79bfe8', hor: '#ffe0bd', sky: '#d4eaff', gnd: '#e8c294', hi: 1.5, n: 0.12, el: 0.62 }),
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color(), _t = new THREE.Color();
export function setDay(t, focus, tint) {
  t = ((t % 1) + 1) % 1; let i = 0; while (DAY[i + 1].t < t) i++;
  const a = DAY[i], b = DAY[i + 1], f = smooth(0, 1, (t - a.t) / (b.t - a.t));
  const col = (k, out) => out.copy(a.c[k]).lerp(b.c[k], f);
  col(0, sun.color); sun.intensity = lerp(a.si, b.si, f); col(3, hemi.color); col(4, hemi.groundColor); hemi.intensity = lerp(a.hi, b.hi, f);
  const n = lerp(a.n, b.n, f), el = lerp(a.el, b.el, f), az = 0.75 + Math.sin(t * TAU) * 0.5;
  U.night.value = n; U.sunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
  col(1, U.skyTop.value); col(2, U.skyHor.value); if (tint) { U.skyHor.value.multiply(tint); U.skyTop.value.multiply(_t.copy(tint).lerp(_c.set('#fff'), 0.5)); }
  U.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity); U.amb.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  U.rim.value.copy(U.skyHor.value).lerp(_c.set('#ffffff'), 0.3);
  U.fogCol.value.copy(U.skyHor.value); scene.fog.color.copy(U.skyHor.value); scene.fog.near = U.fogR.value.x; scene.fog.far = U.fogR.value.y;
  // Schattenkamera am Raster ausrichten, damit Kanten nicht flimmern
  const d = U.sunDir.value, tx = 104 / sun.shadow.mapSize.x;
  _a.set(0, 1, 0).cross(d).normalize(); _b.copy(d).cross(_a);
  const u = Math.round(focus.dot(_a) / tx) * tx, v = Math.round(focus.dot(_b) / tx) * tx, w = focus.dot(d);
  sun.target.position.set(0, 0, 0).addScaledVector(_a, u).addScaledVector(_b, v).addScaledVector(d, w);
  sun.position.copy(sun.target.position).addScaledVector(d, 130);
}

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

// ---- Dekoration
export const obstacles = []; // { x, z, r }
const decoCells = new Map(); // Feld → Dekoration, die beim Bauen weichen darf
const ck = (x, z) => Math.round(x / CELL) * 4096 + Math.round(z / CELL);
export function clearDeco(x, z) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const k = ck(x + a * CELL, z + b * CELL), l = decoCells.get(k); if (!l) continue;
    decoCells.set(k, l.filter(d => { if (Math.hypot(d.x - x, d.z - z) > 1.9 + d.r) return true; d.m.setMatrixAt(d.i, _m.makeScale(0, 0, 0)); d.m.instanceMatrix.needsUpdate = true; if (d.o) d.o.r = 0; return false; }));
  }
}
export const swirls = { mesh: null };
const puddleMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { time: U.time, top: U.skyTop, hor: U.skyHor, sc: U.sunCol, sd: U.sunDir, fr: U.fogR },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv*2.-1.;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform float time;uniform vec3 top,hor,sc,sd;uniform vec2 fr;varying vec2 u;varying vec3 w;${NOISE}
  void main(){float n=vn(w.xz*1.3)*.5+vn(w.xz*.5+7.)*.5;float r=length(u)+(n-.5)*.75;float a=smoothstep(.86,.74,r);float wet=smoothstep(1.02,.8,r);vec3 V=normalize(cameraPosition-w);float f=pow(1.-V.y,2.);
  float rp=vn(w.xz*2.2+time*.35);vec3 c=mix(mix(top,vec3(.42,.72,.74),.45)*.8,hor,clamp(f*1.1+rp*.18,0.,1.));vec3 H=normalize(sd+V+vec3(rp-.5,0.,vn(w.zx*2.+time*.3)-.5)*.22);c+=sc*pow(max(H.y,0.),500.)*.8;
  c=mix(vec3(.32,.24,.2),c,a);float al=mix(wet*.3,.86,a)*(1.-smoothstep(fr.x,fr.y,distance(cameraPosition,w)));gl_FragColor=vec4(c,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
export function buildDecor() {
  const r = rng(99), D = M.decoGeo;
  for (const k in PLACES) obstacles.push({ x: PLACES[k].x, z: PLACES[k].z, r: PLACES[k].solid });
  const free = (x, z, pad) => !SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + pad) && !FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 2 + pad) && Math.hypot(x - 10, z + 4) > 30 && !obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad);
  const place = (geo, region, n, o = {}) => {
    const g = D[geo](), list = [];
    let cx = 0, cz = 0;
    for (let t = 0; list.length < n && t < n * 12; t++) {
      let p;
      if (o.clump && list.length % o.clump) p = [cx + (r() - 0.5) * (o.spread || 9), cz + (r() - 0.5) * (o.spread || 9)];
      else { p = randomSpot(region, r, REGIONS[region].level + (o.min ?? 0.4), o.pad || 1.04); if (!p) continue; cx = p[0]; cz = p[1]; }
      if (!free(p[0], p[1], o.solid || 0.6)) continue;
      const s = lerp(o.s?.[0] ?? 0.8, o.s?.[1] ?? 1.3, r()), y = height(p[0], p[1]);
      if (o.minH && y < o.minH) continue;
      list.push([p[0], y - (o.sink || 0.05) * s, p[1], s, r() * TAU, (r() - 0.5) * (o.tilt || 0.12)]);
      let ob = null; if (o.solid) obstacles.push(ob = { x: p[0], z: p[1], r: o.solid * s });
      list[list.length - 1].ob = ob;
    }
    // In vier Vierteln je Gebiet, damit nur Sichtbares gezeichnet wird
    const R = REGIONS[region], q = [[], [], [], []], e = new THREE.Euler(), tint = new THREE.Color();
    for (const l of list) q[(l[0] > R.x ? 1 : 0) + (l[2] > R.z ? 2 : 0)].push(l);
    for (const part of q) {
      if (!part.length) continue; const m = new THREE.InstancedMesh(g, clay(o.sway || 0, {}, true), part.length);
      part.forEach((l, i) => {
        m.setMatrixAt(i, _m.compose(_p.set(l[0], l[1], l[2]), _q.setFromEuler(e.set(l[5], l[4], l[5] * 0.7)), _s.setScalar(l[3]))); const v = 0.9 + r() * 0.18; m.setColorAt(i, tint.setRGB(v, v * (0.97 + r() * 0.06), v));
        if (l.ob && l.ob.r > 0.9) return; const k = ck(l[0], l[2]); if (!decoCells.has(k)) decoCells.set(k, []); decoCells.get(k).push({ m, i, x: l[0], z: l[2], r: o.solid ? 0.2 : 0.35 * l[3], o: l.ob });
      });
      m.castShadow = o.shadow !== false; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    }
  };
  place('grass', 0, 260, { clump: 9, spread: 11, s: [0.8, 1.6], sway: 0.05, minH: 1.4 }); place('rock', 0, 26, { s: [0.5, 1.5], min: -2.5 }); place('starfish', 0, 26, { s: [0.7, 1.2], shadow: false }); place('post', 0, 12, { clump: 6, spread: 6 });
  place('post', 1, 90, { clump: 9, spread: 12, s: [0.7, 1.4], tilt: 0.3 }); place('rock', 1, 60, { s: [0.4, 1.5], clump: 3 }); place('starfish', 1, 70, { s: [0.7, 1.4], shadow: false }); place('grass', 1, 120, { clump: 8, spread: 7, s: [0.5, 1], sway: 0.05 });
  place('fan', 2, 95, { clump: 4, s: [0.9, 2.1], sway: 0.02 }); place('tubes', 2, 90, { clump: 3, s: [0.8, 2.2] }); place('brain', 2, 80, { clump: 3, s: [0.6, 2.4] }); place('anemone', 2, 120, { clump: 5, s: [0.7, 1.8], sway: 0.05 }); place('rock', 2, 40, { s: [0.8, 2.2] }); place('starfish', 2, 50, { s: [0.8, 1.5], shadow: false });
  place('kelp', 3, 210, { clump: 6, spread: 15, s: [0.75, 1.35], sway: 0.022, solid: 0.25 }); place('fern', 3, 220, { clump: 6, s: [0.8, 1.9], sway: 0.03 }); place('mossrock', 3, 42, { s: [0.7, 2.1], solid: 1.5 });
  place('wreck', 4, 9, { s: [0.95, 1.5], solid: 4.2, tilt: 0.3, sink: 0.6, pad: 0.85 }); place('anchor', 4, 18, { s: [0.8, 1.7], tilt: 0.9, sink: 0.4 }); place('container', 4, 22, { clump: 2, s: [0.9, 1.15], solid: 2.6, tilt: 0.35, sink: 0.4 }); place('barrel', 4, 90, { clump: 5, spread: 5, tilt: 0.5 }); place('rock', 4, 60, { s: [0.7, 2.2] }); place('fern', 4, 60, { clump: 4, s: [0.6, 1.1], sway: 0.03 });
  place('shroom', 5, 85, { clump: 3, spread: 13, s: [0.7, 2.6], solid: 0.4 }); place('spire', 5, 70, { clump: 3, spread: 16, s: [0.8, 2.6], solid: 1.0 }); place('glowgrass', 5, 300, { clump: 9, s: [0.8, 1.7], sway: 0.05 }); place('rock', 5, 30, { s: [0.6, 1.6] });
  { const x = 192, z = -352, m = new THREE.Mesh(D.whale(), clay()); m.position.set(x, height(x, z) - 0.2, z); m.rotation.y = 0.7; m.scale.setScalar(1.25); m.castShadow = m.receiveShadow = true; scene.add(m); }
  // Pfützen im Watt
  { const g = D.puddle(), n = 80, m = new THREE.InstancedMesh(g, puddleMat, n); let i = 0; for (let t = 0; i < n && t < 900; t++) { const p = randomSpot(1, r, REGIONS[1].level + 0.6); if (!p || !free(p[0], p[1], 1)) continue; const s = 0.9 + r() * 2.4, q = s * (0.5 + r() * 0.4); let y = -99; for (const [a, b] of [[0, 0], [s, 0], [-s, 0], [0, q], [0, -q]]) y = Math.max(y, height(p[0] + a, p[1] + b)); if (y - height(p[0], p[1]) > 0.22) continue; m.setMatrixAt(i++, _m.compose(_p.set(p[0], y + 0.015, p[1]), _q.identity(), _s.set(s, 1, q))); } m.count = i; m.receiveShadow = true; scene.add(m); }
  // Strudel auf den Fundstellen
  { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { time: U.time, night: U.night, fc: U.fogCol, fr: U.fogR }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float time,night;uniform vec2 fr;varying vec2 u;varying float d;void main(){float r=length(u),a=atan(u.y,u.x);float s=smoothstep(.45,1.,sin(a*3.+r*11.-time*1.1)*.5+.5)*smoothstep(1.,.75,r)*smoothstep(.05,.3,r);float k=smoothstep(.05,.0,abs(r-.94));gl_FragColor=vec4(mix(vec3(1.,.93,.72),vec3(1.3,1.1,.8),night),(s*.42+k*.75)*(1.-smoothstep(fr.x,fr.y,d)));}' }), SPOTS.length);
    SPOTS.forEach((s, i) => { const e = 2.2, nx = height(s.x - e, s.z) - height(s.x + e, s.z), nz = height(s.x, s.z - e) - height(s.x, s.z + e); _q.setFromUnitVectors(_up, _p.set(nx, 2 * e, nz).normalize()); let y = height(s.x, s.z); m.setMatrixAt(i, _m.compose(_p.set(s.x, y + 0.3, s.z), _q, _s.set(s.r, 1, s.r))); }); m.renderOrder = 1; scene.add(m); swirls.mesh = m; }
}

// ---- Vorschaubilder aus den echten 3D-Modellen
export function makeThumbs(list, size = 144) {
  const cv = document.createElement('canvas'); let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch { return {}; }
  r.setSize(size, size, false); r.toneMapping = THREE.NeutralToneMapping;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100), out = {}, k = new THREE.DirectionalLight('#fff1d8', 3); k.position.set(2, 4, 3); s.add(k, new THREE.HemisphereLight('#dff0ff', '#f0cfa5', 2));
  const n = U.night.value; U.night.value = 0.4;
  for (const [id, geos, yaw = 0.6, zoom = 1, dy = 0] of list) {
    const g = new THREE.Group(); for (const e of geos) { if (!e) continue; const [geo, p, rot] = e.isBufferGeometry ? [e] : e; const m = new THREE.Mesh(geo, clay()); if (p) m.position.set(...p); if (rot) m.rotation.set(...rot); g.add(m); }
    g.rotation.y = yaw; s.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), rad = b.getSize(new THREE.Vector3()).length() / 2;
    const d = rad / Math.sin(12 * Math.PI / 180) * 0.92 * zoom; c.y += rad * dy; cam.position.set(c.x, c.y + d * 0.42, c.z + d * 0.9); cam.lookAt(c); r.render(s, cam); out[id] = cv.toDataURL('image/png'); s.remove(g);
  }
  U.night.value = n; r.dispose(); r.forceContextLoss(); return out;
}
export { THREE };
