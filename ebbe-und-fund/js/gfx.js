// Rendering: Material, Licht, Tageslauf, Nachbearbeitung, Vorschaubilder.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { lerp, smooth, TAU } from './util.js';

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

export const NOISE = `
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
