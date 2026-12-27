// Rendering: Auflösung und Stufen, Licht, Tageslauf, Vorschaubilder. Material in knete.js, Nachbearbeitung in bild.js.
import * as THREE from 'three';
import { U, GFX, LAMP, LAMPC, NOISE, RANGE, clay, shadowTarget, useShadowMaps } from './knete.js';
import { GRADE, finalPass, freePost, renderPost, sizePost } from './bild.js';
import { lerp, smooth, TAU } from './util.js';

export { U, NOISE, clay, finalPass };
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(36, 1, 1, 2600); // hängt in der Szene, weil sie in der Egoperspektive Hände trägt
scene.fog = new THREE.Fog('#fff', 80, 340);
export let renderer;
export const quality = { level: 2, ratio: 1 }; // 3 Kino, 2 schön, 1 mittel, 0 schnell
// Je Stufe: Bildpunkte pro CSS-Punkt höchstens, innere Überabtastung je Achse, Obergrenze innerer Bildpunkte, Größe der nahen und fernen Schattenkarte
const STUFE = [
  { dpr: 1, ss: 1, max: 4e6, near: 1024, far: 0 },
  { dpr: 1.5, ss: 1, max: 5e6, near: 2048, far: 0 },
  { dpr: 9, ss: 1, max: 9e6, near: 4096, far: 2048 },
  { dpr: 9, ss: 1.5, max: 16e6, near: 8192, far: 4096 },
];
let direct = false; // Stufe 0 zeichnet ohne Umweg auf die Leinwand

// ---- Renderer
export function initRenderer(canvas, level = 2) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: level === 0, powerPreference: 'high-performance' });
  direct = renderer.getContext().getContextAttributes().antialias;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.06;
  setQuality(level);
  addEventListener('resize', resize);
}
export function resize() {
  const w = innerWidth, h = innerHeight, q = STUFE[quality.level], cap = renderer.capabilities.maxTextureSize, own = devicePixelRatio || 1;
  let r = Math.min(own, q.dpr) * quality.ratio; r = Math.min(r, Math.sqrt(q.max / (w * h)), cap / w, cap / h);
  const s = Math.max(1, Math.min(q.ss, Math.sqrt(q.max / (w * h)) / r, cap / (w * r), cap / (h * r)));
  renderer.setPixelRatio(r); renderer.setSize(w, h, false);
  const cw = renderer.domElement.width, ch = renderer.domElement.height;
  if (quality.level > 0 || !direct) sizePost(quality.level, Math.round(cw * s), Math.round(ch * s), cw, ch, s > 1.2 && cw * ch > 5e6 ? 2 : 4); else freePost();
  camera.aspect = w / h; camera.fov = w < h ? 50 : 36; camera.updateProjectionMatrix();
}
export function setQuality(q) {
  quality.level = q; quality.ratio = 1; GFX[0].x = q; const S = STUFE[q], cap = renderer.capabilities.maxTextureSize;
  for (const [l, n] of [[sun, Math.min(S.near, cap)], [far, Math.min(S.far || 16, cap)]]) { l.shadow.mapSize.set(n, n); if (l.shadow.map) l.shadow.map.setSize(n, n); else l.shadow.map = shadowTarget(n); }
  for (const l of [sun, far]) renderer.initRenderTarget(l.shadow.map); // auch die unbenutzte Karte muss als Tiefentextur bestehen, sonst verweigert WebGL das Zeichnen
  useShadowMaps(sun.shadow.map, far.shadow.map); far.visible = S.far > 0; farT = 0;
  const an = Math.min(renderer.capabilities.getMaxAnisotropy(), [2, 4, 8, 16][q]);
  scene.traverse(o => { const m = o.material, t = m?.map || m?.uniforms?.map?.value; if (t?.isTexture && t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; } });
  resize();
}
// Was in der Szene leuchtet, wirft nachts auch Licht: Schwerpunkt der Leuchtflächen je Modell
const glowOf = new WeakMap(), lamps = [], _w = new THREE.Vector3(); let seen = '';
function glowSpot(g) {
  if (glowOf.has(g)) return glowOf.get(g);
  const a = g.attributes, e = a.glow, r = { p: new THREE.Vector3(), c: new THREE.Color(0, 0, 0), a: 0 }; let w = 0;
  if (e && a.color && !a.position.isInterleavedBufferAttribute) { const p = a.position.array, c = a.color.array; for (let i = 0; i < e.count; i += 3) { const k = e.array[i]; if (k < 0.45) continue; const j = i * 3, ux = p[j + 3] - p[j], uy = p[j + 4] - p[j + 1], uz = p[j + 5] - p[j + 2], vx = p[j + 6] - p[j], vy = p[j + 7] - p[j + 1], vz = p[j + 8] - p[j + 2], s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * k; w += s; r.p.x += p[j] * s; r.p.y += p[j + 1] * s; r.p.z += p[j + 2] * s; r.c.r += c[j] * s; r.c.g += c[j + 1] * s; r.c.b += c[j + 2] * s; } }
  if (w > 0.12) { r.p.divideScalar(w); r.c.multiplyScalar(1 / w); r.a = Math.min(1, 0.45 + w * 0.12); }
  glowOf.set(g, r); return r;
}
function findLamps() { lamps.length = 0; scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.glow || o.geometry.attributes.position.count > 2e5) return; const r = glowSpot(o.geometry); if (r.a) lamps.push({ o, r }); }); }
function tickLamps() { // die acht nächsten, am Rand weich eingeblendet
  const n = smooth(0.3, 0.9, U.night.value), f = U.focus.value; let k = 0; LAMP[0].w = 0;
  if (n > 0) {
    LAMP[k].set(f.x + 0.8, f.y + 3.2, f.z + 1.6, n * 2.4); LAMPC[k++].set(1, 0.72, 0.42, 9); // Ole trägt sein eigenes kleines Licht
    for (const l of lamps) { _w.copy(l.r.p); l.o.localToWorld(_w); l.x = _w.x; l.y = _w.y; l.z = _w.z; l.d = l.o.visible ? Math.hypot(_w.x - f.x, _w.z - f.z) : 1e9; }
    lamps.sort((a, b) => a.d - b.d); const far = Math.min(80, lamps[7]?.d ?? 80);
    for (const l of lamps) { if (k > 7 || l.d >= far) break; const c = l.r.c, m = Math.max(c.r, c.g, c.b, 1e-3); LAMP[k].set(l.x, l.y - 0.4, l.z, n * l.r.a * 8 * smooth(far, far * 0.75, l.d)); LAMPC[k++].set(c.r / m, c.g / m * 0.86, c.b / m * 0.62, 13); }
  }
  for (; k < 8; k++) LAMP[k].w = 0;
}
export function render() {
  const now = scene.children.length + '/' + scene.children.at(-1).id; if (now !== seen) { seen = now; farT = 0; findLamps(); scene.traverse(o => { const d = o.material?.userData?.depth; if (d) o.customDepthMaterial = d; }); }
  tickLamps();
  if (quality.level > 0 || !direct) renderPost(renderer, scene, camera, sun, far); else renderer.render(scene, camera);
}

// ---- Licht & Tageslauf
export const hemi = new THREE.HemisphereLight('#fff', '#fff', 1.4);
export const sun = new THREE.DirectionalLight('#fff', 3);
// Zweites Richtungslicht ohne eigene Helligkeit: trägt die ferne Schattenkarte, die nur gelegentlich neu gezeichnet wird
export const far = new THREE.DirectionalLight('#fff', 0); far.name = 'fern'; const FAR = 150;
for (const l of [sun, far]) { l.castShadow = true; l.shadow.normalBias = l === sun ? 0.035 : 0.2; Object.assign(l.shadow.camera, { near: 10, far: 10 + RANGE }); }
Object.assign(far.shadow.camera, { left: -FAR, right: FAR, top: FAR, bottom: -FAR }); far.shadow.camera.updateProjectionMatrix(); far.shadow.autoUpdate = false; GFX[0].z = FAR * 2;
let farT = 0, half = 0; const farP = new THREE.Vector3(), farD = new THREE.Vector3();
scene.add(hemi, sun, sun.target, far, far.target);

// sun, top, hor, sky, gnd Licht und Himmel; sh Farbe im Schatten; lo/hi2 Farbstimmung in Tiefen und Lichtern
const K = (t, o) => ({ t, si: o.si, hi: o.hi, n: o.n, el: o.el, sat: o.sat, c: ['sun', 'top', 'hor', 'sky', 'gnd', 'sh', 'lo', 'li'].map(k => new THREE.Color(o[k])) });
const FRUEH = { sun: '#ffd29a', si: 3.25, top: '#79bfe8', hor: '#ffe0bd', sky: '#abc8ff', gnd: '#d9ab86', sh: '#6552a6', lo: '#1c1430', li: '#fff6e8', hi: 1.02, n: 0.12, el: 0.62, sat: 1.17 };
const NACHT = { sun: '#b4c2ff', si: 1.5, top: '#2c3a7c', hor: '#9a92cf', sky: '#9fabf0', gnd: '#6f6a9c', sh: '#4a4a92', lo: '#18153c', li: '#f4f2ff', hi: 1.05, n: 1, el: 0.75, sat: 1.17 };
const DAY = [
  K(0.00, FRUEH),
  K(0.25, { sun: '#ffeccb', si: 3.4, top: '#4faae6', hor: '#d3f1f7', sky: '#a9cdff', gnd: '#d8b78e', sh: '#5f58b0', lo: '#14142e', li: '#fffaf0', hi: 1.02, n: 0, el: 1.0, sat: 1.17 }),
  K(0.50, { sun: '#ffd79e', si: 3.35, top: '#5aa3dd', hor: '#ffe8c6', sky: '#b0caff', gnd: '#dcae88', sh: '#6554a8', lo: '#1a1430', li: '#fff7ea', hi: 1.02, n: 0.05, el: 0.72, sat: 1.17 }),
  K(0.64, { sun: '#ffb277', si: 3.3, top: '#7f8fd6', hor: '#ffc9a0', sky: '#c4b6f8', gnd: '#d99a88', sh: '#6e4ca8', lo: '#26143a', li: '#fff0e2', hi: 1.12, n: 0.35, el: 0.42, sat: 1.17 }),
  K(0.74, NACHT),
  K(0.90, { ...NACHT, hor: '#8f95d2', el: 0.85 }),
  K(1.00, FRUEH),
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color(), _t = new THREE.Color(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _p = new THREE.Vector3();
export function setDay(t, focus, tint) {
  t = ((t % 1) + 1) % 1; let i = 0; while (DAY[i + 1].t < t) i++;
  const a = DAY[i], b = DAY[i + 1], f = smooth(0, 1, (t - a.t) / (b.t - a.t));
  const col = (k, out) => out.copy(a.c[k]).lerp(b.c[k], f);
  col(0, sun.color); sun.intensity = lerp(a.si, b.si, f); col(3, hemi.color); col(4, hemi.groundColor); hemi.intensity = lerp(a.hi, b.hi, f);
  col(4, U.skyGnd.value).multiplyScalar(0.62); col(5, _c); GFX[1].set(_c.r, _c.g, _c.b, 0); col(6, GRADE.low.value); col(7, GRADE.high.value); GRADE.sat.value = lerp(a.sat, b.sat, f);
  const n = lerp(a.n, b.n, f), el = lerp(a.el, b.el, f), az = 0.75 + Math.sin(t * TAU) * 0.5;
  U.night.value = n; U.sunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
  col(1, U.skyTop.value); col(2, U.skyHor.value); if (tint) { U.skyHor.value.multiply(tint); U.skyTop.value.multiply(_t.copy(tint).lerp(_c.set('#fff'), 0.5)); }
  U.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity); U.amb.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  U.rim.value.copy(U.skyHor.value).lerp(_c.set('#ffffff'), 0.3);
  U.fogCol.value.copy(U.skyHor.value); scene.fog.color.copy(U.skyHor.value); scene.fog.near = U.fogR.value.x; scene.fog.far = U.fogR.value.y;
  // Nahe Schatten dort, wo die Kamera hinsieht, so eng wie der Abstand es erlaubt
  camera.getWorldDirection(_f); _p.copy(focus); const D = _d.copy(focus).sub(camera.position).length(); if (_d.dot(_f) < D * 0.96 && !U.ego.value) _p.copy(camera.position).addScaledVector(_f, 34);
  const S = D < 38 ? 32 : D < 62 ? 46 : 66; if (S !== half) { half = S; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S }); sun.shadow.camera.updateProjectionMatrix(); GFX[0].y = S * 2; }
  aim(sun, _p, S * 2);
  const now = performance.now(); if (far.visible && (now > farT || farP.distanceToSquared(_p) > 64 || farD.distanceToSquared(U.sunDir.value) > 4e-5)) { farT = now + 2000; farP.copy(_p); farD.copy(U.sunDir.value); aim(far, _p, FAR * 2); far.shadow.needsUpdate = true; }
}
function aim(l, focus, size) { // am Raster ausrichten, damit Kanten nicht flimmern
  const d = U.sunDir.value, tx = size / l.shadow.mapSize.x;
  _a.set(0, 1, 0).cross(d).normalize(); _b.copy(d).cross(_a);
  const u = Math.round(focus.dot(_a) / tx) * tx, v = Math.round(focus.dot(_b) / tx) * tx, w = focus.dot(d);
  l.target.position.set(0, 0, 0).addScaledVector(_a, u).addScaledVector(_b, v).addScaledVector(d, w);
  l.position.copy(l.target.position).addScaledVector(d, 130);
}

// ---- Vorschaubilder aus den echten 3D-Modellen
export function makeThumbs(list, size = 256) {
  const cv = document.createElement('canvas'); let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch { return {}; }
  r.setSize(size, size, false); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.06;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100), out = {}, k = new THREE.DirectionalLight('#fff1d8', 3); k.position.set(2, 4, 3); s.add(k, new THREE.HemisphereLight('#dff0ff', '#f0cfa5', 2));
  const n = U.night.value, sk = [U.skyTop, U.skyHor, U.skyGnd, U.rim].map(u => [u, u.value.clone()]), lv = GFX[0].x; U.night.value = 0.4; ['#8fc4ea', '#fff0dc', '#b08c6c', '#fff4e6'].forEach((c, i) => sk[i][0].value.set(c)); GFX[0].x = 2;
  for (const [id, geos, yaw = 0.6, zoom = 1, dy = 0, auf = 0.42] of list) {
    const g = new THREE.Group(); for (const e of geos) { if (!e) continue; const [geo, p, rot] = e.isBufferGeometry || e.isObject3D ? [e] : e; const m = geo.isObject3D ? geo : new THREE.Mesh(geo, clay()); if (p) m.position.set(...p); if (rot) m.rotation.set(...rot); g.add(m); }
    g.rotation.y = yaw; s.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), rad = b.getSize(new THREE.Vector3()).length() / 2;
    const d = rad / Math.sin(12 * Math.PI / 180) * 0.92 * zoom; c.y += rad * dy; cam.position.set(c.x, c.y + d * auf, c.z + d * 0.9); cam.lookAt(c); r.render(s, cam); out[id] = cv.toDataURL('image/png'); s.remove(g);
  }
  U.night.value = n; for (const [u, c] of sk) u.value.copy(c); GFX[0].x = lv; r.dispose(); r.forceContextLoss(); return out;
}
export { THREE };
