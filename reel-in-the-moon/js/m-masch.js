// Förderbänder und Maschinen. Laufrichtung +z, Feld 2,4 × 2,4, Bandhöhe 0,62
import * as THREE from 'three';
import { C, K } from './geo.js';
import { noise, TAU } from './util.js';
import { N, F, mix, ton, stufe, misch, strang, latte, dreh, rolle, ring, kugel, kuppel, flaeche, kiste, zahn, biege, stein, rr, q, detail, netz, platte } from './formen.js';

const S = 2.4, H = S / 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
export const BELT_Y = 0.62;
const HOLZ = '#a3683a', HOLZL = '#dba869', MESS = '#e6a637', MESSL = '#ffdf86', BAND = '#46566a';
const bau = (g, o) => g.build({ zelle: 0.1, weit: 0.9, stark: 0.85, boden: -0.02, fuss: 0.5, ...o });
const schiene = (c, x, y, z, u, v) => { c.lerp(F('#ffe07a'), stufe(-0.02, 0.14, y)).lerp(F('#c9760f'), 1 - stufe(-0.15, -0.03, y)); };
const maser = (a, b, n = 7) => (c, x, y, z, u, v) => { c.lerp(F(v >= 2 ? '#ffe1b0' : a), v >= 2 ? 0.6 : 0.45 * (0.5 + 0.5 * noise(u * n * 2, v * 3 + x * 4 + z * 3))).lerp(F(b), 0.2 * v); };

// ---- Kleinteile
const niet = (g, x, y, z, r = 0.05, o = {}) => g.add(kugel(r, 8, 5), MESSL, { p: [x, y, z], k: K.metall, ...o });
const pfeile = (g, zs, col = '#a9bed0', y = 0.59, w = 0.72) => { for (const z of zs) g.add(flaeche((u, v) => [(u - 0.5) * w, 0, z - Math.abs(u - 0.5) * 0.5 + (1 - v) * 0.13], 2, 1), col, { p: [0, y, 0], k: K.stoff }); return g; };
const boden = (g, z = 2.38, w = 1.56) => g.add(kiste(w, 0.1, z, 0.03, { k: 1 }), BAND, { p: [0, 0.535, 0], k: K.stoff });
const fuss = (g, x, z, col = HOLZ, h = 0.95) => g.add(dreh([[0.12, -h + 0.62], [0.2, -0.25, 0.06], [0.13, 0.05, 0.05], [0.17, 0.32]], 12, { k: 2 }), col, { p: [x, 0, z], k: K.holz, top: '#e0ab6c' });
const fuesse = (g, d = 0.95) => { for (const x of [-1, 1]) for (const z of [-1, 1]) fuss(g, x * 0.96, z * d); return g; };
const uhr = (g, p, r, s = 0.17, w = 0.7) => { const m = { p, r }; g.add(dreh([[0, 0], [s, 0, 0.02], [s * 1.18, 0.05, 0.03], [s * 1.02, 0.1, 0.02], [s * 0.96, 0.06]], 18, { k: 2 }), MESS, { ...m, k: K.metall, top: MESSL }).add(dreh([[s, 0.055], [0, 0.062]], 18), '#fff8e6', { ...m, k: K.glas, glow: 0.25, mal: (c, x, y, z) => { if (Math.atan2(z, x) > 1.2 && Math.hypot(x, z) > s * 0.6) c.set('#ff7a66'); } });
  const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)); g.add(latte([0, 0.075, 0], [cos(w) * s * 0.8, 0.075, -sin(w) * s * 0.8], 0.03, 0.015, { ende: 'offen' }), '#c4392f', { m: M }).add(kugel(0.03, 8, 5), C.navy, { p: [0, 0.075, 0], m: M }); return g; };
const rohr = (g, pts, r = 0.07, col = MESS, o = {}) => g.add(strang(pts, r, { n: (pts.length - 1) * 5, rs: 10, ende: 'offen' }), col, { k: K.metall, top: MESSL, ...o });
const muffe = (g, p, r = [0, 0, 0], s = 0.11, col = MESSL) => g.add(rolle(s, 0.08, 0.025, 12), col, { p, r, k: K.metall });
const birne = (g, p, s = 0.11, col = '#ffd873', glow = 1.1) => g.add(dreh([[s * 0.7, -s * 1.1], [s * 0.8, -s * 0.5, 0.01], [0, -s * 0.5]], 10, { k: 1 }), MESS, { p, k: K.metall }).add(kugel(s, 12, 8), col, { p, k: K.glas, glow });
// Portal: gerundeter Bogen über dem Band, Öffnung in Laufrichtung
const portal = (g, o, mal) => { // w,h außen, iw,ih innen, d Tiefe, r Rundung
  const f = (w, h, r) => { const p = [], k = q(o.k ?? 5, 2); p.push([w, 0.32]); for (let i = 0; i <= k; i++) { const a = i / k * PI / 2; p.push([w - r + cos(a) * r, h - r + sin(a) * r]); } return p.concat(p.slice().reverse().map(([x, y]) => [-x, y])); }, A = f(o.w, o.h, o.r), B = f(o.iw, o.ih, o.ir ?? o.r * 0.7), d = o.d / 2, e = o.fase ?? 0.07, n = A.length, L = [], M = (t, z) => A.map((a, i) => [misch(a[0], B[i][0], t), misch(a[1], B[i][1], t), z]), ef = e / Math.max(0.12, o.w - o.iw);
  L.push(M(1, -d + e), M(1 - ef * 0.35, -d + e * 0.3), M(1 - ef, -d), M(ef, -d), M(ef * 0.35, -d + e * 0.3), M(0, -d + e), M(0, -d + 0.2), M(0, -d + 0.215), M(0, 0), M(0, d - 0.215), M(0, d - 0.2), M(0, d - e), M(ef * 0.35, d - e * 0.3), M(ef, d), M(1 - ef, d), M(1 - ef * 0.35, d - e * 0.3), M(1, d - e), M(1, 0));
  return g.add(netz(L, { zv: true }), o.col, { k: K.lack, mal });
};
const verlauf = (a, b, y0, y1, band) => (c, x, y, z, u, v) => { c.copy(F(a)).lerp(F(b), stufe(y0, y1, y)); band?.(c, x, y, z); };

// ---- Band
export const beltFrame = () => {
  const g = N(), hi = detail() > 0;
  for (const s of [-1, 1]) {
    g.add(strang([[0, 0, -H - 0.01], [0, 0, H + 0.01]], 1, { profil: rr(0.17, 0.3, 0.07, 2), oben: [0, 1, 0], ende: 'offen' }), C.yellowD, { p: [s * 0.86, 0.56, 0], k: K.lack, mal: schiene });
    g.add(strang([[s * 0.98, -0.42, 0.62], [s * 0.86, 0.44, 0.55]], [1, 0.8], { profil: rr(0.17, 0.2, 0.05, 1), oben: [0, 0, 1], ende: 'offen' }), '#7d4a28', { k: K.holz, top: '#c98b52' });
    if (hi) for (const z of [-0.8, 0, 0.8]) g.add(dreh([[0.085, 0], [0.06, 0.035], [0, 0.045]], 7, { k: 1 }), '#fff0cf', { p: [s * 0.94, 0.56, z], r: [0, 0, -s * PI / 2], k: K.metall });
  }
  g.add(latte([-0.9, 0.08, 0.59], [0.9, 0.08, 0.59], 0.12, 0.1, { ende: 'offen' }), '#8d5630', { k: K.holz }).add(flaeche((u, v) => [(u - 0.5) * 1.56, 0, (0.5 - v) * S], 1, 1, { zwei: 0.1, min: 1 }), C.greyD, { p: [0, 0.52, 0], k: K.metall });
  if (hi) for (const z of [-H + 0.06, H - 0.06]) g.add(rolle(0.055, 1.56, 0.01, 8), '#cfd8de', { p: [0, 0.5, z], r: [0, 0, PI / 2], k: K.metall });
  return bau(g, { stark: 0.6 });
};
export function beltCurveFrame(side) { // side 1: Ware kommt von +x, -1: von -x
  const g = N(), c = [side * H, H], a0 = side > 0 ? PI : PI * 1.5, bog = (r, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * PI / 2; return [c[0] + cos(a) * r, 0, c[1] + sin(a) * r]; });
  for (const [r, n] of [[H - 0.86, 6], [H + 0.86, 12]]) g.add(strang(bog(r), 1, { profil: rr(0.17, 0.3, 0.07, 2), oben: [0, 1, 0], ende: 'offen', n }), C.yellowD, { p: [0, 0.56, 0], k: K.lack, mal: schiene });
  g.add(flaeche((u, v) => { const a = a0 + v * PI / 2, r = H - 0.79 + u * 1.58; return [c[0] + cos(a) * r, 0, c[1] + sin(a) * r]; }, 1, 8, { zwei: 0.1, min: 1, kehr: true }), C.greyD, { p: [0, 0.52, 0], k: K.metall });
  for (const [a, r] of [[0.5, 2.1], [0.12, 2.07], [0.88, 2.07], [0.5, 0.4]]) { const w = a0 + a * PI / 2, x = c[0] + cos(w) * r, z = c[1] + sin(w) * r; if (detail() || a === 0.5) g.add(strang([[x + cos(w) * 0.05, -0.42, z + sin(w) * 0.05], [x, 0.46, z]], [1, 0.8], { profil: rr(0.17, 0.2, 0.05, 1), ende: 'offen' }), '#7d4a28', { k: K.holz, top: '#c98b52' }); }
  if (detail()) for (const a of [0.12, 0.31, 0.5, 0.69, 0.88]) { const w = a0 + a * PI / 2; g.add(dreh([[0.085, 0], [0.06, 0.035], [0, 0.045]], 7, { k: 1 }), '#fff0cf', { p: [c[0] + cos(w) * 2.14, 0.56, c[1] + sin(w) * 2.14], r: [0, -w, -PI / 2], k: K.metall }); }
  return bau(g, { stark: 0.6 });
}
export function beltTop(kind) { // 0 gerade, 1/-1 Kurve. uv.y läuft in Bandrichtung
  const n = kind ? 16 : 1, pos = [], uv = [], nor = [], idx = [], w = 0.79;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    for (const s of [-1, 1]) {
      if (!kind) pos.push(s * w, BELT_Y - 0.06, -H + t * S);
      else { const a = t * PI / 2, r = H + s * w; pos.push(kind * (H - sin(a) * r), BELT_Y - 0.06, H - cos(a) * r); }
      uv.push(s * 0.5 + 0.5, t); nor.push(0, 1, 0);
    }
    if (i < n) { const k = i * 2; if (kind === 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// ---- Marktrampe: Rutsche in eine Fischkiste, Rückwand mit Münze
export const rampGeo = () => {
  const g = N(); g.add(kiste(2.16, 0.46, 2.25, 0.12, { oben: 0.97 }), '#d98a1c', { p: [0, 0.3, 0], top: C.yellow, k: K.holz }).add(flaeche((u, v) => [(u - 0.5) * 1.56, 0.6 - 0.16 * v * v, 1.16 - v * 1.95], 4, 6), BAND, { k: K.stoff });
  for (const s of [-1, 1]) g.add(strang([[s * 0.9, 0.62, 1.14], [s * 0.92, 0.66, 0.2], [s * 0.95, 0.92, -0.55], [s * 0.95, 1.2, -0.95]], 1, { profil: rr(0.16, 0.26, 0.06, 2), oben: [0, 1, 0], n: 10 }), C.yellowD, { k: K.lack, mal: (c, x, y, z) => c.lerp(F('#ffe07a'), stufe(0.55, 1.1, y)) && undefined }), birne(g, [s * 0.95, 1.52, -0.98], 0.1), g.add(dreh([[0.1, 0.9], [0.075, 1.38, 0.03], [0.1, 1.44]], 10), HOLZ, { p: [s * 0.95, 0, -0.98], k: K.holz });
  for (let i = 0; i < 5; i++) g.add(latte([-0.98 + i * 0.4 + 0.18, 0.18, -1.06], [-0.98 + i * 0.4 + 0.18, 1.2 + 0.1 * sin((i + 0.5) / 5 * PI) + (i % 2) * 0.03, -1.06], 0.39, 0.13, { oben: [0, 0, 1], k: 2, r: 0.05 }), ton(i % 2 ? '#f2ae2b' : '#ffc34a', 0, 0, (i % 3 - 1) * 0.02), { k: K.holz, mal: maser('#b86d15', '#ffd877') });
  for (const y of [0.4, 0.98]) g.add(latte([-1.02, y, -1.14], [1.02, y, -1.14], 0.05, 0.14, { k: 1 }), '#fff0cf', { k: K.holz });
  g.add(rolle(0.31, 0.09, 0.03, 26), '#ffbf2e', { p: [0, 0.72, -1.19], r: [PI / 2, 0, 0], k: K.metall, glow: 0.35, mal: (c, x, y, z) => { if (Math.hypot(x, z) > 0.24) c.set('#ffe48c'); } }).add(biege(kugel(0.13, 14, 8), (x, y, z) => [x * 1.25, y * 0.9 - 0.02, z * 0.35]), '#c97a12', { p: [-0.03, 0.72, -1.24], k: K.metall }).add(flaeche((u, v) => [0.12 + v * 0.11, (u - 0.5) * 0.2 * v + 0.0, 0], 2, 1, { zwei: 0.03 }), '#c97a12', { p: [0, 0.71, -1.25], k: K.metall });
  g.add(kiste(1.5, 0.5, 0.36, 0.05, { k: 1 }), '#8a5630', { p: [0, 0.62, -0.72], k: K.holz, top: HOLZL }); return bau(fuesse(g, 0.92));
};

// ---- Maschinen
export const machineGeo = {
  hopper: () => {
    const g = N(), r = '#e8503f'; g.add(kiste(2.08, 0.5, 2.3, 0.14, { bauch: 0.03, n: 2 }), '#c93c30', { p: [0, 0.34, 0], top: '#ff7a5e', k: K.lack }); boden(g); pfeile(g, [0.62, 1.02]);
    // Trichter mit gestreiften Bahnen, innen dunkel, dicker Rand
    g.add(dreh([[0.58, 0.95], [0.6, 1.12, 0.05], [0.72, 1.35, 0.15], [1.2, 1.95, 0.25], [1.34, 2.32, 0.03]], 40, { form: u => 1 + 0.025 * Math.abs(sin(u * 8 * PI)) }), r, { k: K.lack, mal: (c, x, y, z, u) => { const w = u * 16 % 2 < 1; c.copy(F(w ? '#d83e31' : '#ffe3c2')).lerp(F(w ? '#ff8468' : '#fff8ea'), stufe(1, 2.2, y)); } });
    g.add(dreh([[1.3, 2.32], [1.14, 1.98, 0.2], [0.62, 1.32, 0.15], [0.5, 0.9]], 32), '#8c2c2a', { k: K.lack, mal: (c, x, y) => { c.lerp(F('#3a1626'), 1 - stufe(1, 1.9, y)); } }).add(ring(1.33, 0.085, 40, 8), MESS, { p: [0, 2.33, 0], r: [PI / 2, 0, 0], k: K.metall, mal: (c, x, y, z) => { c.lerp(F(MESSL), stufe(0.02, -0.08, z)); } });
    g.add(ring(0.63, 0.07, 26, 7), MESS, { p: [0, 1.08, 0], r: [PI / 2, 0, 0], k: K.metall });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(strang([[x * 0.92, 0.5, z * 0.96], [x * 1.0, 1.1, z * 0.98], [x * 0.86, 1.72, z * 0.86]], [0.1, 0.075, 0.07], { n: 6, rs: 8 }), HOLZ, { k: K.holz, top: HOLZL }), niet(g, x * 0.95, 0.68, z * 1.02, 0.06);
    uhr(g, [1.06, 0.36, 0.55], [0, 0, -PI / 2], 0.17, 2); g.add(dreh([[0.36, 0.62], [0.47, 0.76, 0.05], [0.5, 0.98]], 20), '#5b2430', {}); return bau(fuesse(g));
  },
  collector: () => {
    const g = N(); g.add(dreh([[1.12, -0.25], [1.24, 0.12, 0.08], [1.14, 0.42, 0.08], [0.6, 0.5], [0, 0.5]], 36), C.tealD, { k: K.lack, mal: verlauf('#156b68', '#4fd3c2', -0.2, 0.45) }).add(ring(1.13, 0.065, 38, 7), MESS, { p: [0, 0.42, 0], r: [PI / 2, 0, 0], k: K.metall });
    for (let i = 0; i < 9; i++) if (i !== 2) niet(g, cos(i / 9 * TAU + 0.17) * 1.21, 0.14, sin(i / 9 * TAU + 0.17) * 1.21, 0.055);
    g.add(kiste(1.5, 0.2, 1.0, 0.05), BAND, { p: [0, 0.5, 0.72], k: K.stoff }); pfeile(g, [0.75, 1.05], undefined, 0.61); for (const s of [-1, 1]) g.add(latte([s * 0.82, 0.58, 0.3], [s * 0.82, 0.58, 1.21], 0.15, 0.28, { k: 2 }), C.yellow, { k: K.lack, top: '#ffe07a' });
    // Taucherglocke mit Bullauge
    g.add(dreh([[0.78, 0.48], [0.84, 0.62, 0.05], [0.72, 0.74, 0.05], [0.83, 1.15, 0.25], [0.7, 1.72, 0.3], [0.3, 1.98, 0.15], [0, 2.0]], 36), '#fff', { p: [0, 0, -0.14], k: K.lack, mal: (c, x, y) => { c.copy(F('#ffd9a8')).lerp(F('#fffaf0'), stufe(0.6, 1.7, y)); if (y < 0.75) c.set(MESS); } });
    g.add(dreh([[0.56, 0], [0.6, 0.1, 0.03], [0.5, 0.17, 0.03], [0.44, 0.1]], 30), MESS, { p: [0, 1.22, 0.56], r: [PI / 2 - 0.06, 0, 0], k: K.metall, top: MESSL }).add(kuppel(0.46, 26, 6), '#173b56', { p: [0, 1.22, 0.63], r: [PI / 2 - 0.06, 0, 0], s: [1, 0.35, 1], k: K.glas, mal: (c, x, y, z) => { c.lerp(F('#3f86a8'), stufe(0.1, -0.35, z)); } });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; niet(g, cos(a) * 0.55, 1.22 + sin(a) * 0.55, 0.71, 0.045); }
    for (const s of [-1, 1]) g.add(biege(kugel(0.1, 12, 9), (x, y, z) => [x * 0.85, y * 1.35, z * 0.5]), '#a5fbff', { p: [s * 0.17, 1.24, 0.79], k: K.glas, glow: 1.3 }).add(strang([[s * 0.72, 0.8, -0.35], [s * 1.0, 1.0, -0.45], [s * 0.95, 1.45, -0.4], [s * 0.7, 1.5, -0.35]], 0.08, { n: 9, rs: 9, ende: 'offen' }), MESS, { k: K.metall, top: MESSL });
    g.add(strang([[-0.13, 0.05, -0.015], [0, 0, 0], [0.13, 0.05, -0.015]], 0.022, { n: 6, rs: 5 }), '#a5fbff', { p: [0, 1.03, 0.775], glow: 0.9 });
    g.add(strang([[0, 1.96, -0.14], [0.03, 2.18, -0.14], [0.02, 2.36, -0.12]], [0.05, 0.03, 0.03], { rs: 7 }), C.navy, { k: K.metall }); birne(g, [0.02, 2.44, -0.12], 0.12, '#ff8a70', 1);
    g.add(dreh([[0.15, 0], [0.13, 0.42, 0.02], [0.2, 0.5, 0.03], [0.18, 0.58, 0.02], [0.1, 0.5]], 14), C.navy, { p: [-0.42, 1.68, -0.45], r: [-0.2, 0, 0.18], k: K.metall, top: '#6c8dab' }); return bau(g);
  },
  cross: () => {
    const g = N(); g.add(kiste(2.38, 0.14, 2.38, 0.05, { k: 1 }), C.greyD, { p: [0, 0.45, 0], k: K.metall }).add(kiste(2.42, 0.06, 1.56, 0.02, { k: 1 }), BAND, { p: [0, 0.535, 0], k: K.stoff }).add(kiste(1.56, 0.06, 2.42, 0.02, { k: 1 }), '#52647a', { p: [0, 0.545, 0], k: K.stoff });
    pfeile(g, [-0.72, 0.95]); for (let i = 0; i < 4; i++) g.add(flaeche((u, v) => [(u - 0.5) * 0.3 * (1 - v), 0, -0.3 * v - 0.18], 1, 1), '#ffd873', { p: [0, 0.582, 0], r: [0, i * PI / 2, 0] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      g.add(dreh([[0.24, 0.3], [0.25, 0.7, 0.07], [0.12, 0.8, 0.04], [0.1, 1.02, 0.03], [0.15, 1.07, 0.02], [0, 1.08]], 16, { k: 2 }), C.yellowD, { p: [x * 1.0, 0, z * 1.0], k: K.lack, mal: verlauf('#d9861a', '#ffd95f', 0.3, 0.8) }); birne(g, [x * 1.0, 1.22, z * 1.0], 0.12, '#ffe49a', 0.9);
      g.add(dreh([[0.09, -0.45], [0.13, 0.32]], 10), HOLZ, { p: [x * 0.98, 0, z * 0.98], k: K.holz });
    } return bau(g);
  },
  splitter: () => {
    const g = N(); g.add(kiste(2.3, 0.44, 2.3, 0.3, { k: 4, bauch: 0.02, n: 2 }), '#6b46c1', { p: [0, 0.32, 0], top: '#b79aff', k: K.lack }).add(rolle(1.02, 0.1, 0.03, 40), BAND, { p: [0, 0.53, 0], k: K.metall }).add(ring(1.03, 0.055, 42, 7), MESS, { p: [0, 0.565, 0], r: [PI / 2, 0, 0], k: K.metall });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; g.add(flaeche((u, v) => [(u - 0.5) * 0.42 * (1 - v), 0, -0.24 * v - 0.76], 1, 1), '#ffe49a', { p: [0, 0.592, 0], r: [0, a, 0], glow: 0.4 });
      const x = cos(a + PI / 4), z = sin(a + PI / 4); g.add(strang([[x * 1.38, 0.35, z * 1.38], [x * 1.42, 1.1, z * 1.42], [x * 0.95, 1.78, z * 0.95], [x * 0.2, 1.98, z * 0.2]], [0.1, 0.075, 0.065, 0.06], { n: 12, rs: 9 }), '#8a63dd', { k: K.lack, top: '#d9c8ff' }); niet(g, x * 1.4, 0.62, z * 1.4, 0.1); }
    g.add(dreh([[0.16, 1.9], [0.24, 1.98, 0.04], [0.2, 2.1, 0.04], [0, 2.12]], 18), MESS, { k: K.metall, top: MESSL }); return bau(fuesse(g, 0.9));
  },
  washer: () => {
    const g = N(); boden(g); pfeile(g, [-1.0, 1.05]);
    portal(g, { w: 1.16, h: 2.12, iw: 0.8, ih: 1.78, d: 2.1, r: 0.42, col: C.blue }, (c, x, y, z) => { c.copy(F('#2574c4')).lerp(F('#7cc8ff'), stufe(0.4, 2.1, y)); if (Math.abs(z) > 0.84) c.lerp(F('#f2fbff'), 0.9); });
    for (const s of [-1, 1]) { g.add(kiste(0.4, 0.42, 2.26, 0.12), '#f6fbff', { p: [s * 0.99, 0.32, 0], k: K.lack }); for (const z of [-0.5, 0.5]) g.add(dreh([[0.27, 0], [0.29, 0.05, 0.02], [0.23, 0.09, 0.02], [0.21, 0.04], [0, 0.05]], 22), MESS, { p: [s * 1.13, 1.2, z], r: [0, 0, -s * PI / 2], k: K.metall, mal: (c, x, y, z) => { if (Math.hypot(x, z) < 0.21) { c.set('#bdf0ff'); return 0.35; } } }); 
      for (let i = 0; i < 7; i++) g.add(strang([[0, 0, 0], [0.01, -0.28, 0.03], [0, -0.52 - 0.08 * (i % 2), 0]], [0.105, 0.1, 0.085], { n: 3, rs: 6, kr: 1 }), i % 2 ? '#ff8fb0' : '#fff4f8', { p: [-0.66 + i * 0.22, 1.8, s * 0.98], s: [1, 1, 0.5], k: K.stoff }); }
    // Badewanne auf dem Dach
    g.add(dreh([[0, 2.2], [0.55, 2.2, 0.12], [0.86, 2.42, 0.2], [0.98, 2.86, 0.03]], 34), '#fff', { s: [0.94, 1, 1.12], k: K.lack, mal: verlauf('#cfe2f2', '#ffffff', 2.2, 2.7) }).add(ring(0.985, 0.065, 36, 7), '#ffffff', { p: [0, 2.87, 0], r: [PI / 2, 0, 0], s: [0.94, 1.12, 1], k: K.lack }).add(dreh([[0.95, 2.86], [0.92, 2.72], [0, 2.76]], 30), '#7fd8f5', { s: [0.94, 1, 1.12], k: K.glas, glow: 0.15 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(strang([[x * 0.52, 2.32, z * 0.66], [x * 0.72, 2.24, z * 0.82], [x * 0.68, 2.1, z * 0.8]], [0.06, 0.08, 0.1], { n: 5, rs: 7 }), MESS, { k: K.metall, top: MESSL });
    for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.2 + 0.62 * Math.sqrt((i % 9) / 9), s = 0.15 + 0.09 * ((i * 7) % 5) / 4; g.add(kugel(s, 11, 7), '#e3f4ff', { p: [cos(a) * r * 0.9, 2.84 + (1 - r) * 0.16, sin(a) * r * 1.05], top: '#ffffff', k: K.haut, glow: 0.12 }); }
    for (const [x, y, z, s] of [[0.93, 2.72, 0.3, 0.13], [0.97, 2.52, 0.36, 0.1], [-0.72, 2.8, 0.78, 0.13], [-0.76, 2.6, 0.84, 0.09]]) g.add(kugel(s, 9, 6), '#f4fbff', { p: [x, y, z], k: K.haut, glow: 0.1 });
    // Quietscheente
    g.add(biege(kugel(0.22, 14, 9), (x, y, z) => [x * 0.85, y * 0.75 + Math.max(0, -z) * 0.35, z * 1.15]), '#ffc928', { p: [0.2, 3.05, 0.28], r: [0, 0.5, 0], k: K.lack, top: '#ffe676' }).add(kugel(0.15, 12, 9), '#ffd23c', { p: [0.28, 3.27, 0.42], k: K.lack, top: '#ffe676' }).add(kugel(0.07, 8, 5), '#ff8a2b', { p: [0.36, 3.25, 0.56], s: [1.1, 0.5, 1.1], r: [0, 0.5, 0], k: K.lack }); for (const s of [-1, 1]) g.add(kugel(0.025, 6, 5), C.ink, { p: [0.355 + s * 0.075, 3.31, 0.535 - s * 0.04] });
    rohr(g, [[-1.12, 0.7, -0.8], [-1.3, 0.9, -0.8], [-1.28, 2.7, -0.8], [-1.1, 3.25, -0.72], [-0.68, 3.25, -0.55], [-0.6, 3.02, -0.5]], 0.075); muffe(g, [-1.29, 1.1, -0.8]); muffe(g, [-1.28, 2.3, -0.8]); g.add(dreh([[0.06, 0], [0.15, -0.09, 0.02], [0, -0.1]], 14), MESSL, { p: [-0.59, 3.04, -0.49], k: K.metall });
    uhr(g, [1.17, 1.72, 0], [0, 0, -PI / 2 + 0.2], 0.15, 0.8); return bau(fuesse(g));
  },
  polisher: () => {
    const g = N(), y = '#f2a51f'; boden(g); pfeile(g, [-0.95, 1.0]);
    for (const s of [-1, 1]) {
      g.add(kiste(0.42, 0.62, 2.28, 0.14), '#d9861a', { p: [s * 0.99, 0.44, 0], top: '#ffcb45', k: K.lack });
      g.add(strang([[s * 1.0, 0.6, -0.82], [s * 1.0, 1.25, -0.42], [s * 1.0, 1.66, 0], [s * 1.0, 1.25, 0.42], [s * 1.0, 0.6, 0.82]], 1, { profil: rr(0.24, 0.24, 0.08, 2), oben: [1, 0, 0], n: 16 }), y, { k: K.lack, top: '#ffdf70' }).add(dreh([[0.32, 0], [0.34, 0.1, 0.04], [0.22, 0.17, 0.03], [0, 0.17]], 24), MESS, { p: [s * 1.02, 1.55, 0], r: [0, 0, -s * PI / 2], k: K.metall, top: MESSL });
      for (const z of [-0.75, 0, 0.75]) niet(g, s * 1.2, 0.48, z, 0.055); g.add(latte([s * 1.21, 0.24, -1.05], [s * 1.21, 0.24, 1.05], 0.03, 0.1, { k: 1 }), '#fff3d2', { k: K.lack });
    }
    // Motor mit Treibriemen
    g.add(dreh([[0, 0], [0.27, 0, 0.05], [0.27, 0.5, 0.05], [0.12, 0.56], [0.1, 0.62]], 20, { form: u => 1 + 0.05 * Math.sign(sin(u * 12 * TAU)) }), '#2f6f86', { p: [0.62, 2.18, -0.72], r: [0, 0, -PI / 2], k: K.metall, top: '#5fb2c4' }).add(kiste(0.7, 0.14, 0.6, 0.05), HOLZ, { p: [0.92, 1.88, -0.72], k: K.holz, top: HOLZL }).add(strang([[1.0, 1.2, -0.62], [0.98, 1.84, -0.74]], 0.08, { rs: 8 }), y, { k: K.lack });
    g.add(strang([[1.27, 2.3, -0.82], [1.27, 2.32, -0.62], [1.27, 1.78, 0.2], [1.27, 1.5, 0.3], [1.27, 1.32, 0.05], [1.27, 2.0, -0.86]], 1, { profil: rr(0.03, 0.1, 0.012, 1), oben: [1, 0, 0], ring: true, n: 26 }), '#5b3a2c', { k: K.stoff });
    uhr(g, [-1.23, 0.62, 0.4], [0, 0, PI / 2], 0.15, 1.2); g.add(dreh([[0.17, 0], [0.19, 0.42, 0.04], [0.09, 0.52, 0.04], [0.09, 0.62, 0.02], [0, 0.64]], 16), '#ff8fb0', { p: [-1.0, 0.74, -0.86], k: K.glas, top: '#ffd3df' });
    g.add(strang([[-1.0, 1.7, 0], [-1.02, 2.2, 0], [-0.96, 2.62, 0]], [0.06, 0.045, 0.04], { rs: 8 }), MESS, { k: K.metall }); for (const a of [0, PI / 2, PI / 4, -PI / 4]) g.add(biege(kugel(a % (PI / 2) ? 0.17 : 0.34, 4, 6), (X, Y, Z) => [X * 0.22, Y, Z * 0.22]), '#fff1b0', { p: [-0.95, 2.86, 0], r: [0, 0, a], glow: 1.2 }); return bau(fuesse(g));
  },
  packer: () => {
    const g = N(); boden(g); pfeile(g, [-1.02, 1.05]);
    portal(g, { w: 1.16, h: 2.3, iw: 0.82, ih: 1.95, d: 2.16, r: 0.3, col: C.coral }, (c, x, y, z) => { c.copy(F('#d23f35')).lerp(F('#ff8a70'), stufe(0.3, 2.2, y)); if (Math.abs(z) > 0.87) c.copy(F('#ffe6c4')).lerp(F('#fff8ea'), stufe(0.4, 1.8, y)); });
    g.add(kiste(2.44, 0.95, 2.36, 0.22, { k: 3, bauch: 0.04, n: 3, nx: 2 }), '#ffe0b0', { p: [0, 2.55, 0], top: '#fffaf0', k: K.stoff }).add(kiste(2.6, 0.22, 2.52, 0.09), '#fff0d2', { p: [0, 3.02, 0], top: '#fffdf6', k: K.stoff });
    for (const o of [[0.52, 1.0, 2.46], [2.54, 1.0, 0.52]]) g.add(kiste(o[0], o[1], o[2], 0.1, { bauch: 0.03, n: 3 }), '#d83a35', { p: [0, 2.56, 0], top: '#ff7763', k: K.stoff }).add(kiste(o[0] + 0.02, 0.25, o[2] + 0.12, 0.08), '#f0544a', { p: [0, 3.025, 0], top: '#ff9382', k: K.stoff });
    for (const [x, z, s, r] of [[0.7, 0.62, 0.11, 0], [-0.72, 0.7, 0.09, 0], [0.66, -0.7, 0.1, 0], [-0.62, -0.62, 0.11, 0]]) g.add(rolle(s, 0.03, 0.01, 14), '#ffc25a', { p: [x, 3.14, z], k: K.stoff }); for (const s of [-1, 1]) for (const [y, z, f] of [[2.72, 0.72, '#ffc25a'], [2.4, 0.95, '#6fd0c4'], [2.38, 0.5, '#ff9eb0'], [2.7, -0.75, '#6fd0c4'], [2.42, -0.55, '#ffc25a']]) g.add(rolle(0.09, 0.03, 0.01, 12), f, { p: [s * 1.245, y, z], r: [0, 0, PI / 2], k: K.stoff });
    for (const s of [-1, 1]) g.add(strang([[0, 0.02, 0], [s * 0.4, 0.42, 0.04], [s * 0.88, 0.5, 0.06], [s * 0.92, 0.14, 0.05], [s * 0.42, 0.04, 0.02], [0, 0.02, 0]], 1, { profil: rr(0.09, 0.46, 0.04, 2), oben: [0, 0, 1], n: 20, ende: 'offen' }), '#e8483f', { p: [0, 3.14, 0], k: K.stoff, mal: (c, x, y) => { c.lerp(F('#ffa48f'), stufe(0.1, 0.52, y)); } }).add(strang([[0, 0.04, 0], [s * 0.32, 0.1, 0.45], [s * 0.42, 0.04, 0.95], [s * 0.5, -0.1, 1.28]], 1, { profil: rr(0.34, 0.06, 0.025, 1), oben: [0, 1, 0], n: 9 }), '#d9403a', { p: [0, 3.15, 0], k: K.stoff });
    g.add(biege(kugel(0.24, 16, 10), (x, y, z) => [x, y * 0.85, z * 1.15]), '#ff7a66', { p: [0, 3.28, 0], k: K.stoff, top: '#ffb09f' });
    // Papierrolle und Schleifenspule an der Seite
    g.add(rolle(0.24, 1.0, 0.03, 20), '#ffeccb', { p: [1.36, 1.35, -0.3], r: [PI / 2, 0, 0], k: K.stoff, mal: (c, x, y, z) => { if (Math.abs(y) > 0.47) c.lerp(F('#b5814d'), Math.hypot(x, z) < 0.12 ? 1 : 0.25); else if (((y * 9 + 20) | 0) % 2) c.copy(F('#7ad3c8')); } }); for (const z of [-0.86, 0.26]) g.add(strang([[1.1, 1.0, z], [1.38, 1.12, z], [1.36, 1.35, z]], 0.05, { n: 6, rs: 7 }), MESS, { k: K.metall });
    for (const y of [-0.16, 0.16]) g.add(rolle(0.27, 0.05, 0.02, 18), HOLZL, { p: [-1.34 - y, 1.45, 0.35], r: [0, 0, PI / 2], k: K.holz }); g.add(rolle(0.2, 0.28, 0.03, 16), '#e8483f', { p: [-1.34, 1.45, 0.35], r: [0, 0, PI / 2], k: K.stoff }); uhr(g, [-1.17, 1.35, -0.45], [0, 0, PI / 2], 0.17, 2.2); return bau(fuesse(g));
  },
  balloon: () => {
    const g = N(); for (let i = 0; i < 9; i++) { const x = -1.02 + i * 0.255, l = Math.sqrt(1.22 - x * x * 0.98) * 1.06; g.add(latte([x, 0.24, -l], [x, 0.24, l], 0.245, 0.13, { k: 1 }), ton(HOLZL, 0, 0, (i * 7 % 5 - 2) * 0.025), { k: K.holz, mal: maser('#b57b45', '#f1c68c') }); }
    g.add(ring(1.14, 0.09, 40, 8), C.yellowD, { p: [0, 0.27, 0], r: [PI / 2, 0, 0], k: K.lack }).add(dreh([[1.1, -0.4], [1.12, 0.2]], 28), '#8a5630', { k: K.holz }).add(rolle(0.6, 0.03, 0.01, 34), '#ff7a66', { p: [0, 0.32, 0], k: K.lack }).add(rolle(0.44, 0.03, 0.01, 30), '#fff3d6', { p: [0, 0.33, 0], k: K.lack }).add(rolle(0.26, 0.03, 0.01, 26), '#ff7a66', { p: [0, 0.34, 0], k: K.lack });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = cos(a) * 1.12, z = sin(a) * 1.12; g.add(dreh([[0.09, 0.1], [0.1, 0.6, 0.03], [0.15, 0.64, 0.03], [0.13, 0.74, 0.03], [0, 0.75]], 12), C.navy, { p: [x, 0, z], k: K.metall, top: '#6c8dab' }).add(ring(0.12, 0.035, 14, 6), C.rope, { p: [x, 0.52, z], r: [PI / 2, 0, 0], k: K.stoff }).add(strang([[x, 0.52, z], [x * 0.8, 0.5, z * 0.8], [x * 0.5, 1.15, z * 0.5]], 0.028, { n: 6, rs: 5 }), C.rope, { k: K.stoff }); }
    g.add(kiste(0.36, 0.3, 0.36, 0.04), '#ffe2b8', { p: [0.86, 0.46, 0.05], r: [0, 0.4, 0], k: K.stoff }).add(kiste(0.37, 0.31, 0.1, 0.03), C.coral, { p: [0.86, 0.46, 0.05], r: [0, 0.4, 0], k: K.stoff }); return bau(g);
  },
};
const borsten = (r, l, w, d, a, b) => (u, v) => { const t = u * TAU, k = r * (1 + d * cos(t * w + v * 9)) * (0.55 + 0.45 * Math.pow(sin(Math.min(1, Math.max(0, v * 0.92 + 0.04)) * PI), 0.25)) * (v < 0.001 || v > 0.999 ? 0.3 : 1); return [cos(t) * k, (v - 0.5) * l, -sin(t) * k]; };
export const machineMove = { // bewegte Teile
  collector: () => { // drei Arme mit Schaufeln
    const g = N(); for (let i = 0; i < 3; i++) {
      const a = -i / 3 * TAU, o = { r: [0, a, 0], k: K.lack }; g.add(strang([[0.95, 0.6, 0], [1.25, 1.02, 0], [1.62, 0.98, 0], [1.82, 0.6, 0]], [0.09, 0.1, 0.09, 0.07], { n: 12, rs: 9 }), '#ffb92e', { ...o, top: '#ffe07a' });
      const M = new THREE.Matrix4().makeRotationY(a); g.add(rolle(0.13, 0.26, 0.04, 14), C.navy, { p: [1.26, 1.0, 0], r: [PI / 2, 0, 0], m: M, k: K.metall }).add(rolle(0.055, 0.3, 0.02, 10), MESSL, { p: [1.26, 1.0, 0], r: [PI / 2, 0, 0], m: M, k: K.metall });
      g.add(flaeche((u, v) => { const b = (u - 0.5) * PI * 1.15, r = 0.3 * (0.35 + 0.65 * sin(v * PI * 0.62 + 0.3)); return [cos(b) * r - 0.1, 0.32 - v * 0.6 + 0.06 * cos(u * 5 * TAU) * stufe(0.8, 1, v), sin(b) * r]; }, 15, 6, { zwei: 0.045, rand: true, kehr: true }), '#8fa3b0', { p: [1.84, 0.3, 0], r: [0, 0, 0.25], m: M, k: K.metall, top: '#e4edf2' });
    } return bau(g, { stark: 0.6, boden: -1 });
  },
  splitter: () => { // Pfeil oben, Zeiger auf der Drehscheibe
    const g = N(), pf = (y, s, h) => { const P = [[0.13, -0.75], [0.13, 0.2], [0.38, 0.2], [0, 0.82], [-0.38, 0.2], [-0.13, 0.2], [-0.13, -0.75], [0, -0.6]], sh = new THREE.Shape(P.map(p => new THREE.Vector2(p[0], p[1]))), e = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: q(2, 1), steps: 1 }); e.translate(0, 0, -h / 2); return e; };
    g.add(pf(0, 1, 0.12), '#ffb21f', { p: [0, 2.32, 0], r: [PI / 2, 0, 0], s: 1.05, k: K.lack, glow: 0.25 }).add(dreh([[0.09, 2.05], [0.1, 2.2, 0.02], [0.17, 2.22, 0.02], [0.17, 2.42, 0.03], [0.09, 2.46, 0.02], [0.09, 2.56, 0.03], [0, 2.6]], 16), MESS, { k: K.metall, top: MESSL });
    g.add(pf(0, 1, 0.03), '#ffcf52', { p: [0, 0.6, 0], r: [PI / 2, 0, 0], s: [0.95, 0.95, 0.5], k: K.lack, glow: 0.15 }); return bau(g, { stark: 0.4, boden: 0 });
  },
  washer: () => bau(N().add(flaeche(borsten(0.5, 1.56, 7, 0.17), 42, 14, { zu: true }), '#fff', { k: K.fell, mal: (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * cos(u * TAU * 7 + v * 9); c.copy(F('#ff6f9c')).lerp(F('#fff3f8'), stufe(0.35, 0.85, w)); if (((v * 4) | 0) % 2) c.lerp(F('#6fc6ff'), 0.55 * w); } }), { stark: 0.35, boden: -9 }),
  polisher: () => bau(N().add(biege(flaeche(borsten(0.8, 0.86, 16, 0.07), 96, 12, { zu: true }), (x, y, z) => [y, x, -z]), '#fff', { k: K.fell, mal: (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * cos(u * TAU * 16 + v * 9); c.copy(F('#ff9d6b')).lerp(F('#fff6dc'), stufe(0.1, 0.7, w)).lerp(F('#ff7fa8'), 0.7 * stufe(0.12, 0, Math.abs(v - 0.5) - 0.06)); } }).add(rolle(0.13, 1.9, 0.03, 14), MESS, { r: [0, 0, PI / 2], k: K.metall }), { stark: 0.35, boden: -9 }),
  packer: () => { const g = N().add(kiste(1.36, 0.24, 1.5, 0.08), '#2f8f8a', { top: '#5fcfc0', k: K.lack }).add(kiste(1.26, 0.09, 1.4, 0.04), '#fff1d8', { p: [0, -0.15, 0], k: K.stoff }).add(rolle(0.14, 0.95, 0.03, 16), '#d5dee4', { p: [0, 0.55, 0], k: K.metall }); for (const x of [-1, 1]) for (const z of [-1, 1]) niet(g, x * 0.52, 0.13, z * 0.58, 0.06); return bau(g, { boden: -9, stark: 0.5 }); },
  balloon: () => {
    const g = N(), gr = 12, cols = ['#ee5547', '#fff0d4', '#ffb52e', '#fff0d4'];
    g.add(dreh([[0.5, 2.92], [0.66, 3.1, 0.1], [1.5, 4.0, 0.5], [1.92, 5.1, 0.7], [1.55, 6.35, 0.6], [0.7, 6.98, 0.3], [0, 7.05]], gr * 6, { k: 6, form: (u, v) => 1 + 0.035 * Math.pow(Math.abs(sin(u * gr * PI)), 0.8) * stufe(0, 0.15, v) }), '#fff', { p: [0, -0.35, 0], k: K.stoff, mal: (c, x, y, z, u, v) => { const i = Math.min(gr - 1, u * gr | 0); c.copy(F(cols[i % 4])).lerp(F(['#b32c33', '#e9b98c', '#d97716', '#e9b98c'][i % 4]), 0.6 * (1 - stufe(3.2, 5.4, y))); if (y > 4.95 && y < 5.25) c.copy(F('#2f9c97')); return 0.12; } });
    g.add(ring(1.955, 0.05, 48, 6), MESSL, { p: [0, 4.93, 0], r: [PI / 2, 0, 0], k: K.stoff }).add(ring(1.955, 0.05, 48, 6), MESSL, { p: [0, 4.58, 0], r: [PI / 2, 0, 0], k: K.stoff }).add(dreh([[0.12, 6.68], [0.14, 6.76, 0.03], [0, 6.82]], 14), MESS, { k: K.metall });
    // Briefumschlag als Wappen, vorn und hinten
    for (const s of [0, PI]) g.add(kiste(0.95, 0.66, 0.1, 0.05), '#fffaf0', { p: [sin(s) * 1.98, 4.76, cos(s) * 1.98], r: [0, s, 0], k: K.stoff, glow: 0.12 }).add(strang([[-0.42, 0.27, 0.06], [0, -0.04, 0.09], [0.42, 0.27, 0.06]], 0.03, { n: 8, rs: 5 }), '#d9a066', { p: [sin(s) * 1.98, 4.76, cos(s) * 1.98], r: [0, s, 0] }).add(kugel(0.1, 12, 7), '#e8483f', { p: [sin(s) * 2.06, 4.72, cos(s) * 2.06], s: [1, 1, 0.5], k: K.lack });
    // Korb mit Flechtmuster
    const kr = (u, v) => 1 + 0.03 * sin(u * 28 * PI) * (((v * 6) | 0) % 2 ? 1 : -1); g.add(dreh([[0, 0.7], [0.56, 0.7, 0.1], [0.66, 1.1], [0.7, 1.5, 0.05], [0.6, 1.5], [0.55, 0.95], [0, 0.95]], 28, { form: kr }), '#fff', { k: K.stoff, mal: (c, x, y, z, u, v) => { c.copy(F('#8d5526')).lerp(F('#e9b670'), 0.5 + 0.5 * sin(u * 28 * PI) * sin(y * 26)); } }).add(ring(0.67, 0.075, 30, 8), '#a5673a', { p: [0, 1.52, 0], r: [PI / 2, 0, 0], k: K.stoff, top: '#e0a868' });
    g.add(kiste(0.42, 0.36, 0.42, 0.05), '#ffe2b8', { p: [-0.2, 1.42, 0.12], r: [0, 0.4, 0.1], k: K.stoff }).add(kiste(0.44, 0.38, 0.12, 0.03), '#e8483f', { p: [-0.2, 1.42, 0.12], r: [0, 0.4, 0.1], k: K.stoff }).add(kiste(0.34, 0.3, 0.34, 0.05), '#7ad3c8', { p: [0.26, 1.42, -0.12], r: [0, 0.8, 0], k: K.stoff }).add(kiste(0.4, 0.04, 0.28, 0.015), '#fffaf0', { p: [0.2, 1.6, 0.24], r: [0.4, 0.5, 0.3], k: K.stoff });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(strang([[cos(a) * 0.66, 1.54, sin(a) * 0.66], [cos(a) * 0.52, 2.2, sin(a) * 0.52], [cos(a) * 0.56, 2.66, sin(a) * 0.56]], 0.018, { n: 3, rs: 4 }), C.rope, { k: K.stoff }); if (i % 2) g.add(dreh([[0, -0.2], [0.11, -0.18, 0.05], [0.13, 0, 0.06], [0.03, 0.14, 0.02], [0.05, 0.19]], 11), '#caa06a', { p: [cos(a) * 0.8, 1.22, sin(a) * 0.8], k: K.stoff, top: '#efd2a0' }); }
    g.add(dreh([[0.1, 1.95], [0.13, 2.12, 0.02], [0.08, 2.16]], 12), MESS, { k: K.metall }).add(biege(kugel(0.13, 12, 9), (x, y, z) => [x * (1 - y * 2.2), y * 1.8, z * (1 - y * 2.2)]), '#ffb347', { p: [0, 2.32, 0], glow: 1.7, top: '#fff2b0' }); return bau(g, { stark: 0.55, boden: -9, zelle: 0.14 });
  },
};
// Zahnrad außen am Gehäuse, dreht um x: Ort je Maschine
export const machineGear = { hopper: [1.18, 0.42, -0.42, 0.34], washer: [1.24, 0.62, -0.62, 0.32], packer: [1.26, 0.6, 0.62, 0.36] };
export const gearGeo = () => { const g = N().add(zahn(1, 11, 0.22, 0.36, 0.42, { f: 0.05 }), MESS, { r: [0, PI / 2, 0], k: K.metall, mal: (c, x, y) => { c.lerp(F(MESSL), Math.hypot(x, y) > 0.72 ? 0.75 : 0.1); } }).add(rolle(0.22, 0.6, 0.06, 14), '#c4702a', { r: [0, 0, PI / 2], k: K.metall }); for (let i = 0; i < 4; i++) g.add(latte([0, cos(i * PI / 2) * 0.15, sin(i * PI / 2) * 0.15], [0, cos(i * PI / 2) * 0.46, sin(i * PI / 2) * 0.46], 0.16, 0.14, { oben: [1, 0, 0], ende: 'offen' }), '#d98f2c', { k: K.metall }); return bau(g, { boden: -9, stark: 0.4 }); };
export { portal, boden, pfeile, fuesse, niet, rohr, muffe, uhr, birne, bau };
