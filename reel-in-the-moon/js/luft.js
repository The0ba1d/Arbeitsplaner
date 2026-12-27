// Was in der Luft liegt: Schnee, Funken, Glitzer, Blütenstaub. Jedes Gebiet hat seine eigene Sorte.
// Die Teilchen rechnet allein die Grafikkarte: ein Kasten voller Punkte wandert mit und schließt sich an den Rändern.
import * as THREE from 'three';
import { U, scene, quality } from './gfx.js';
import { clamp, rng } from './util.js';

const N = [240, 600, 1100, 1700], BOX = [84, 30, 84];
// c Farbe, s Größe, v Richtung je Sekunde, w Schwanken, a Deckkraft, g 1 leuchtet, k Funkeln, n Anteil, nacht Deckkraft bei Nacht
const LUFT = [
  { c: '#fff6cf', s: 0.05, v: [0.5, 0.05, 0.2], w: 0.7, a: 0.5, g: 0, k: 0, n: 0.4, nacht: 0 },
  null,
  { c: '#ffd9ec', s: 0.055, v: [0.2, 0.22, 0], w: 0.6, a: 0.45, g: 0, k: 0.2, n: 0.4 },
  { c: '#e9ffb0', s: 0.06, v: [0.25, -0.12, 0.1], w: 1, a: 0.55, g: 0.4, k: 0.3, n: 0.6, nacht: 1 },
  { c: '#f3dfb8', s: 0.05, v: [0.7, 0, 0.15], w: 0.5, a: 0.4, g: 0, k: 0, n: 0.5 },
  { c: '#7df0ff', s: 0.07, v: [0.05, 0.3, 0.05], w: 0.9, a: 0.55, g: 1, k: 0.5, n: 0.6, nacht: 1 },
  { c: '#fff3f8', s: 0.05, v: [0.6, 0.02, 0.1], w: 0.6, a: 0.9, g: 0.7, k: 1, n: 0.8 },
  { c: '#ff9a3c', s: 0.07, v: [0.25, 1.5, 0.1], w: 1.3, a: 0.95, g: 1, k: 0.5, n: 0.7, nacht: 1 },
  { c: '#ffffff', s: 0.095, v: [0.7, -1.9, 0.35], w: 0.9, a: 0.92, g: 0, k: 0, n: 1 },
  { c: '#ffe2a0', s: 0.055, v: [0.18, 0.1, 0.05], w: 0.8, a: 0.7, g: 0.5, k: 0.4, n: 0.7 },
  { c: '#dff4ff', s: 0.075, v: [0.45, -0.18, 0.2], w: 1.4, a: 0.6, g: 0.1, k: 0, n: 0.5 },
  { c: '#fff0b8', s: 0.075, v: [0.06, 0.4, 0.05], w: 1.1, a: 0.95, g: 1, k: 0.9, n: 0.9, nacht: 1 },
];
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { time: U.time, mitte: { value: new THREE.Vector3() }, weg: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...BOX) }, col: { value: new THREE.Color() }, k: { value: new THREE.Vector4() }, gr: { value: 0.05 }, sicht: { value: 1 } },
  vertexShader: `attribute vec4 a;uniform float time,gr;uniform vec3 mitte,weg,box;uniform vec4 k;varying vec2 u;varying float al;
  void main(){
    vec3 q=a.xyz*box+weg*(.7+.6*a.w)+k.x*vec3(sin(time*.9+a.w*40.),.5*sin(time*.7+a.w*71.),cos(time*.8+a.w*53.));
    q=mod(q-mitte,box)-.5*box;vec3 r=abs(q)/(.5*box);float rand=smoothstep(1.,.7,max(r.x,r.z))*smoothstep(1.,.75,r.y);
    vec4 v=viewMatrix*vec4(mitte+q,1.);float z=-v.z,s=gr*(.55+.9*fract(a.w*17.));s=max(s,z*.0019);v.xy+=position.xy*s*2.;u=position.xy*2.;
    float f=mix(1.,.25+.75*pow(.5+.5*sin(time*(2.+3.*a.w)+a.w*90.),3.),k.z);al=k.y*rand*f*smoothstep(.35,1.4,z);gl_Position=projectionMatrix*v;
  }`,
  fragmentShader: 'uniform vec3 col;uniform vec4 k;uniform float sicht;varying vec2 u;varying float al;void main(){float d=dot(u,u);if(d>1.)discard;float s=(1.-d)*(1.-d),b=al*sicht*mix(smoothstep(1.,.45,d),s,k.w);gl_FragColor=vec4(col*b*mix(.95,2.6,k.w),b*(1.-k.w));}',
});
const r = rng(77), A = new Float32Array(N[3] * 4).map(() => r()), P = new THREE.PlaneGeometry(1, 1), G = new THREE.InstancedBufferGeometry(); G.index = P.index; G.attributes.position = P.attributes.position; G.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); G.instanceCount = 0;
const netz = new THREE.Mesh(G, mat); netz.frustumCulled = false; netz.renderOrder = 4; netz.visible = false; scene.add(netz);

let jetzt = -1, an = 0;
export function tickLuft(dt, mitte, region, aktiv) {
  const V = mat.uniforms, soll = aktiv && LUFT[region] ? region : -1; an = clamp(an + dt * (jetzt === soll && soll >= 0 ? 0.7 : -1.2), 0, 1); if (an === 0 && soll !== jetzt) { jetzt = soll; if (soll >= 0) { const L = LUFT[soll]; V.col.value.set(L.c); V.gr.value = L.s; V.k.value.set(L.w, L.a, L.k, L.g); } }
  const L = LUFT[jetzt]; netz.visible = an > 0 && !!L; if (!netz.visible) return;
  G.instanceCount = Math.round(N[quality.level] * L.n); V.sicht.value = an * (L.nacht === undefined ? 1 : L.nacht ? 0.35 + 0.65 * U.night.value : 1 - U.night.value);
  for (const [i, x] of ['x', 'y', 'z'].entries()) V.weg.value[x] = (V.weg.value[x] + L.v[i] * dt) % (BOX[i] * 1000); V.mitte.value.copy(mitte); V.mitte.value.y = mitte.y + 9;
}
