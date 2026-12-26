// Alle Modelle: runde Grundformen, zu je einem Mesh mit Vertexfarben verschmolzen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, noise, TAU } from './util.js';

export const C = {
  ink: '#2b3a4a', cream: '#fff4de', white: '#fffaf0', yellow: '#ffc53d', yellowD: '#f0a41f', coral: '#ff7a66', red: '#e8564f',
  teal: '#2fb3a8', tealD: '#1d8c89', blue: '#5aa9e6', navy: '#35506b', wood: '#c08a57', woodD: '#97663d', woodL: '#dcae7a',
  grey: '#a9b4bb', greyD: '#6f7d88', brass: '#e0a94a', green: '#7fb069', greenD: '#578a55', pink: '#ff9eb0', violet: '#9b7fe0', rope: '#e8d3a2',
};

// ---- Bausteine
export const box = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
export const dome = (r, a = 16) => new THREE.SphereGeometry(r, a, 8, 0, TAU, 0, Math.PI / 2);
export const cyl = (a, b, h, s = 16, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const cap = (r, l, s = 12) => new THREE.CapsuleGeometry(r, l, r < 0.2 ? 2 : 4, r < 0.2 ? Math.min(s, 8) : s);
export const tor = (r, t, arc = TAU, s = 20) => new THREE.TorusGeometry(r, t, 8, s, arc);
export const lathe = (pts, s = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s);
export const tube = (pts, r, seg = 16, rs = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs);
export function blob(r, amp, seed, sx = 1, sy = 1, sz = 1, d = 3) { // weicher Stein
  const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amp * (noise(x / r * 1.3 + seed, y / r * 1.3 + z / r * 0.9 + seed * 2) + 0.4 * noise(z / r * 2.4 + seed, x / r * 2.1));
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  const q = mergeVerts(g); q.computeVertexNormals(); return q;
}
function mergeVerts(g) { // IcosahedronGeometry ist nicht indiziert: gleiche Punkte zusammenfassen
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
    if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(map.get(k));
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color();
export class Geo {
  constructor() { this.parts = []; }
  // o: p Position, r Rotation, s Skalierung, glow Leuchten, top zweite Farbe nach oben hin
  add(g, color, o = {}) {
    g = g.index ? g.toNonIndexed() : g.clone();
    const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, yh = Math.max(1e-4, g.boundingBox.max.y - y0), n = g.attributes.position.count;
    const col = new Float32Array(n * 3), glow = new Float32Array(n).fill(o.glow || 0);
    _c.set(color); if (o.top) _c2.set(o.top);
    for (let i = 0; i < n; i++) {
      const t = o.top ? (g.attributes.position.getY(i) - y0) / yh : 0;
      col[i * 3] = _c.r + (o.top ? (_c2.r - _c.r) * t : 0); col[i * 3 + 1] = _c.g + (o.top ? (_c2.g - _c.g) * t : 0); col[i * 3 + 2] = _c.b + (o.top ? (_c2.b - _c.b) * t : 0);
    }
    _m.compose(new THREE.Vector3(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))), new THREE.Vector3(...s));
    g.applyMatrix4(_m);
    this.parts.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col, glow });
    return this;
  }
  build() {
    let n = 0; for (const p of this.parts) n += p.glow.length;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n);
    let o = 0;
    for (const p of this.parts) { pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); col.set(p.col, o * 3); glow.set(p.glow, o); o += p.glow.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    return g;
  }
}
const G = () => new Geo();

// ---- Fundstücke (etwa 0,8 Einheiten groß, Fuß auf y=0)
export const itemGeo = {
  holz: () => G().add(cap(0.17, 0.95), C.wood, { r: [0, 0.3, 1.5], p: [0, 0.19, 0], top: C.woodL }).add(cap(0.09, 0.3), C.woodD, { r: [0.5, 0, 0.7], p: [0.2, 0.36, 0.1] })
    .add(cyl(0.12, 0.12, 0.02), '#f0d0a0', { r: [0, 0.3, 1.5], p: [-0.62, 0.15, 0.19] }).build(),
  muschel: () => {
    const g = G(); g.add(sph(0.16), '#ffb59e', { p: [0, 0.14, 0.3], s: [1.3, 0.6, 0.8] });
    for (let i = -3; i <= 3; i++) g.add(cap(0.095, 0.42, 8), i % 2 ? '#ffd9c7' : '#ff9d8a', { p: [i * 0.13, 0.17 + 0.06 * Math.cos(i * 0.5), -0.02 + Math.abs(i) * 0.045], r: [1.35, 0, i * 0.24] });
    return g.build();
  },
  glas: () => G().add(blob(0.3, 0.25, 3, 1.2, 0.65, 0.9, 2), '#5fd6bb', { p: [0, 0.2, 0], glow: 0.18 }).add(blob(0.2, 0.25, 8, 1, 0.7, 1.1, 2), '#7cc6f2', { p: [0.36, 0.14, 0.2], glow: 0.18 }).add(blob(0.14, 0.2, 5, 1, 0.8, 1, 2), '#b7ecb0', { p: [-0.2, 0.1, 0.34], glow: 0.18 }).build(),
  bernstein: () => G().add(blob(0.34, 0.22, 12, 1.1, 0.9, 0.9, 2), '#ff9d1f', { p: [0, 0.27, 0], glow: 0.35, top: '#ffd05c' }).add(blob(0.15, 0.2, 2, 1, 1, 1, 2), '#ffb63d', { p: [0.38, 0.13, 0.15], glow: 0.35 }).build(),
  koralle: () => {
    const g = G();
    for (const [x, z, h, a] of [[0, 0, 0.7, 0], [0.2, 0.05, 0.5, -0.5], [-0.2, 0, 0.55, 0.5], [0.05, 0.2, 0.4, 0.1]]) g.add(cap(0.09, h, 8), '#ff6f7d', { p: [x, h / 2 + 0.06, z], r: [z * 2, 0, a], top: '#ffb4a8' });
    return g.add(blob(0.24, 0.2, 4, 1.4, 0.5, 1.2, 2), '#f5d9c4', { p: [0, 0.08, 0] }).build();
  },
  perle: () => G().add(sph(0.42, 16, 10), '#b58bd8', { p: [0, 0.14, 0.05], s: [1.15, 0.38, 1] }).add(sph(0.42, 16, 10), '#cda6ea', { p: [0, 0.42, -0.26], s: [1.15, 0.3, 1], r: [-0.95, 0, 0] }).add(sph(0.23), '#fff3f4', { p: [0, 0.36, 0.08], glow: 0.55 }).build(),
  kelp: () => G().add(sph(0.3), '#6f9e3f', { p: [0, 0.3, 0], s: [1, 1.1, 1], top: '#bfd75f' }).add(cap(0.06, 0.4), '#55803a', { p: [0.08, 0.68, 0], r: [0, 0, -0.4] }).add(sph(0.3, 10, 8), '#8fbf4d', { p: [0.36, 0.75, 0], s: [1, 0.12, 0.45], r: [0, 0, 0.5] }).add(sph(0.3, 10, 8), '#7aae45', { p: [-0.1, 0.86, 0.1], s: [0.9, 0.12, 0.4], r: [0, 0.8, -0.6] }).build(),
  ammonit: () => {
    const g = G(); for (let i = 0; i < 26; i++) { const a = i * 0.5, r = 0.05 + i * 0.0165; g.add(sph(0.05 + i * 0.0065, 8, 6), i % 2 ? '#c98f5e' : '#f1cf9d', { p: [Math.cos(a) * r, 0.48 + Math.sin(a) * r, 0] }); }
    return g.build();
  },
  zahnrad: () => {
    const g = G().add(tor(0.32, 0.1), C.brass, { p: [0, 0.5, 0] }).add(cyl(0.1, 0.1, 0.18), '#c07f35', { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(box(0.15, 0.14, 0.17, 0.03), '#f0c068', { p: [Math.cos(a) * 0.44, 0.5 + Math.sin(a) * 0.44, 0], r: [0, 0, a] }); }
    for (let i = 0; i < 3; i++) g.add(box(0.6, 0.07, 0.08, 0.03), '#c98d3c', { p: [0, 0.5, 0], r: [0, 0, i * Math.PI / 3] });
    return g.build();
  },
  truhe: () => G().add(box(0.9, 0.42, 0.6, 0.06), '#a5673f', { p: [0, 0.22, 0] }).add(cyl(0.3, 0.3, 0.88, 16), '#b87749', { p: [0, 0.42, 0], r: [0, 0, Math.PI / 2] }).add(tor(0.31, 0.04), C.brass, { p: [0.28, 0.42, 0], r: [0, Math.PI / 2, 0] }).add(tor(0.31, 0.04), C.brass, { p: [-0.28, 0.42, 0], r: [0, Math.PI / 2, 0] }).add(box(0.17, 0.2, 0.08, 0.03), '#ffd36b', { p: [0, 0.42, 0.31], glow: 0.3 }).build(),
  kristall: () => {
    const g = G(); for (const [x, z, h, a, b, c] of [[0, 0, 1.05, 0, 0, '#7df0ff'], [0.25, 0.05, 0.7, -0.45, 0, '#9aa8ff'], [-0.22, 0.1, 0.62, 0.5, 0.2, '#c79bff'], [0.02, 0.24, 0.45, 0, 0.6, '#8ffbe4']])
      g.add(new THREE.CylinderGeometry(0.02, 0.15, h, 6), c, { p: [x, h / 2, z], r: [b, 0, a], glow: 1.1 });
    return g.build();
  },
  mondstein: () => G().add(sph(0.36), '#fff2c9', { p: [0, 0.44, 0], glow: 0.9 }).add(sph(0.1, 10, 8), '#f0d79a', { p: [0.16, 0.6, 0.24], glow: 0.6 }).add(sph(0.07, 10, 8), '#f0d79a', { p: [-0.15, 0.4, 0.3], glow: 0.6 }).add(tor(0.52, 0.035, TAU, 28), '#ffd97a', { p: [0, 0.44, 0], r: [1.25, 0.3, 0], glow: 0.9 }).build(),
  gold: () => {
    const g = G(); for (let i = -3; i <= 3; i++) g.add(cap(0.11, 0.5, 8), i % 2 ? '#ffe28a' : '#ffbf2e', { p: [i * 0.15, 0.4 + 0.08 * Math.cos(i * 0.6), 0], r: [0.2, 0, i * -0.26], glow: 0.8 });
    return g.add(sph(0.18), '#ffcf4a', { p: [0, 0.12, 0], s: [1.4, 0.7, 0.8], glow: 0.8 }).build();
  },
};
export const parcelGeo = () => G().add(box(0.72, 0.56, 0.72, 0.08), '#fff0d6', { p: [0, 0.3, 0] }).add(box(0.16, 0.58, 0.74, 0.03), C.coral, { p: [0, 0.3, 0] }).add(box(0.74, 0.58, 0.16, 0.03), C.coral, { p: [0, 0.3, 0] }).add(tor(0.11, 0.045, TAU, 12), C.coral, { p: [-0.11, 0.66, 0], r: [0, 0, 0.5] }).add(tor(0.11, 0.045, TAU, 12), C.coral, { p: [0.11, 0.66, 0], r: [0, 0, -0.5] }).build();
export const findGeo = () => G().add(blob(0.8, 0.15, 6, 1.2, 0.45, 1.1, 3), '#f3d79f', { p: [0, 0.05, 0] }).add(sph(0.3), '#ffd152', { p: [0.1, 0.42, 0], glow: 0.9 }).add(tor(0.3, 0.05), '#fff0b0', { p: [0.1, 0.42, 0], r: [1.2, 0.3, 0], glow: 0.9 }).build();

// ---- Otter Ole
export function otter([coat, coatD, coatL] = [C.yellow, C.yellowD, '#ffd766']) {
  const fur = '#9c6b4a', furL = '#e9cba6';
  const M = {};
  M.body = G().add(lathe([[0.0, 0], [0.62, 0.02], [0.66, 0.12], [0.55, 0.5], [0.42, 0.95], [0.3, 1.14], [0, 1.18]], 20), coat, { p: [0, 0.3, 0], s: [1, 1, 0.92], top: coatL })
    .add(tor(0.63, 0.05), coatD, { p: [0, 0.38, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] })
    .add(box(0.05, 0.85, 0.05, 0.02), coatD, { p: [0, 0.84, 0.5], r: [-0.27, 0, 0] })
    .add(sph(0.05, 8, 6), C.white, { p: [0.09, 1.0, 0.45] }).add(sph(0.05, 8, 6), C.white, { p: [0.09, 0.78, 0.52] }).add(sph(0.05, 8, 6), C.white, { p: [0.09, 0.56, 0.58] })
    .add(tor(0.3, 0.1, TAU, 18), C.coral, { p: [0, 1.42, 0.01], r: [Math.PI / 2, 0, 0] }).add(box(0.18, 0.42, 0.08, 0.04), C.coral, { p: [0.2, 1.22, 0.36], r: [-0.3, 0, 0.15] }).build();
  M.head = G().add(sph(0.47, 20, 16), fur, { p: [0, 0.36, 0], s: [1.08, 0.94, 1] })
    .add(sph(0.27, 14, 10), furL, { p: [0, 0.24, 0.3], s: [1.25, 0.82, 0.85] }).add(sph(0.085, 10, 8), '#3a2a26', { p: [0, 0.35, 0.53], s: [1.35, 0.9, 0.8] })
    .add(sph(0.068, 10, 8), '#26201f', { p: [0.2, 0.44, 0.405] }).add(sph(0.068, 10, 8), '#26201f', { p: [-0.2, 0.44, 0.405] })
    .add(sph(0.022, 6, 5), '#ffffff', { p: [0.225, 0.47, 0.465], glow: 0.6 }).add(sph(0.022, 6, 5), '#ffffff', { p: [-0.175, 0.47, 0.465], glow: 0.6 })
    .add(sph(0.075, 8, 6), '#ffab9a', { p: [0.34, 0.29, 0.31], s: [1, 0.6, 0.6] }).add(sph(0.075, 8, 6), '#ffab9a', { p: [-0.34, 0.29, 0.31], s: [1, 0.6, 0.6] })
    .add(sph(0.12, 10, 8), fur, { p: [0.45, 0.5, -0.02] }).add(sph(0.12, 10, 8), fur, { p: [-0.45, 0.5, -0.02] })
    .add(sph(0.065, 8, 6), furL, { p: [0.5, 0.5, 0.05] }).add(sph(0.065, 8, 6), furL, { p: [-0.5, 0.5, 0.05] })
    .add(dome(0.45, 20), coat, { p: [0, 0.54, -0.02], s: [1.04, 0.86, 1.04], top: coatL }).add(cyl(0.52, 0.72, 0.09, 24), coat, { p: [0, 0.55, -0.1], r: [-0.12, 0, 0], s: [1, 1, 1.12] })
    .add(tor(0.47, 0.035), coatD, { p: [0, 0.6, -0.03], r: [Math.PI / 2, 0, 0] }).build();
  M.arm = G().add(cap(0.14, 0.38), coat, { p: [0, -0.24, 0] }).add(sph(0.14, 10, 8), fur, { p: [0, -0.54, 0.02] }).build();
  M.leg = G().add(cap(0.15, 0.12), C.tealD, { p: [0, -0.14, 0] }).add(box(0.28, 0.17, 0.44, 0.08), C.teal, { p: [0, -0.3, 0.07] }).build();
  M.tail = G().add(tube([[0, 0, 0], [0, -0.1, -0.4], [0, -0.05, -0.8], [0, 0.12, -1.1]], 0.16, 14, 9), fur).add(sph(0.16, 10, 8), fur, { p: [0, 0.12, -1.1], s: [0.95, 0.95, 1.3] }).build();
  M.pack = G().add(box(0.72, 0.78, 0.42, 0.16), '#c4824d', { p: [0, 0, 0] }).add(box(0.76, 0.3, 0.46, 0.12), '#a9683a', { p: [0, 0.3, 0] }).add(box(0.42, 0.28, 0.16, 0.07), '#d99a62', { p: [0, -0.12, -0.24] }).add(cap(0.13, 0.62), C.teal, { p: [0, 0.54, 0], r: [0, 0, Math.PI / 2] }).build();
  return M;
}
export const toolGeo = [
  () => null,
  () => { const g = G().add(cyl(0.045, 0.045, 1.9, 8), C.wood, { p: [0, 0.35, 0] }).add(box(1.0, 0.1, 0.1, 0.04), C.coral, { p: [0, -0.6, 0] }); for (let i = -4; i <= 4; i++) g.add(cap(0.025, 0.2, 6), C.greyD, { p: [i * 0.11, -0.74, 0.04], r: [-0.35, 0, 0] }); return g.build(); },
  () => { const g = G().add(cyl(0.045, 0.045, 1.8, 8), C.blue, { p: [0, 0.4, 0] }).add(tor(0.36, 0.045), C.white, { p: [0, -0.8, 0.05], r: [0.5, 0, 0] }); g.add(new THREE.ConeGeometry(0.34, 0.6, 12, 3, true), '#bfe6e0', { p: [0, -0.86, -0.28], r: [-1.1, 0, 0] }); return g.build(); },
  () => G().add(cyl(0.07, 0.07, 1.3, 10), C.greyD, { p: [0, -0.1, 0] }).add(box(0.62, 0.2, 0.34, 0.09), C.teal, { p: [0, -0.8, 0.08] }).add(sph(0.26), C.yellow, { p: [0, 0.35, -0.05], s: [1, 1.2, 1] }).add(tor(0.2, 0.05), C.white, { p: [0, 0.35, -0.05], r: [Math.PI / 2, 0, 0] }).build(),
  () => G().add(cyl(0.06, 0.06, 1.3, 10), C.navy, { p: [0, 0, 0] }).add(tor(0.32, 0.13, Math.PI, 14), C.red, { p: [0, -0.78, 0], r: [0, 0, 0] }).add(cyl(0.13, 0.13, 0.2), C.white, { p: [0.32, -0.88, 0] }).add(cyl(0.13, 0.13, 0.2), C.white, { p: [-0.32, -0.88, 0] }).build(),
  () => G().add(cyl(0.05, 0.05, 1.5, 10), '#6a5a9c', { p: [0, 0, 0] }).add(tor(0.36, 0.09, 4.4, 20), '#fff0b8', { p: [0, -0.75, 0], r: [0.2, 0, 0.9], glow: 1.2 }).add(sph(0.12), '#9fe8ff', { p: [0, -0.75, 0], glow: 1.4 }).build(),
];

// ---- Fahrzeuge. Blickrichtung +z
const wheel = (r, w, tyre = C.ink, hub = C.white) => G().add(tor(r * 0.72, r * 0.32, TAU, 22), tyre, { r: [0, Math.PI / 2, 0], s: [1, 1, w / (r * 0.64)] }).add(cyl(r * 0.5, r * 0.5, w * 0.7, 16), hub, { r: [0, 0, Math.PI / 2] }).add(cyl(r * 0.18, r * 0.18, w * 0.95, 12), C.yellow, { r: [0, 0, Math.PI / 2] });
export const wheelGeo = { wagen: () => wheel(0.36, 0.18, C.red, C.cream).build(), buggy: () => wheel(0.62, 0.5).build() };
export const vehicleGeo = {
  wagen: () => { const g = G().add(box(1.3, 0.12, 2.0, 0.05), C.woodD, { p: [0, 0.55, -1.9] }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.add(box(0.08, 0.17, 2.0, 0.04), i % 2 ? C.wood : C.woodL, { p: [s * 0.64, 0.7 + i * 0.19, -1.9] }); g.add(box(1.3, 0.5, 0.08, 0.04), C.woodL, { p: [0, 0.86, -1.9 + s * 0.98] }); } return g.add(cyl(0.04, 0.04, 1.5, 8), C.greyD, { p: [0, 0.75, -0.45], r: [1.25, 0, 0] }).build(); },
  buggy: () => G().add(box(1.7, 0.42, 3.1, 0.2), C.coral, { p: [0, 0.8, 0] }).add(box(1.5, 0.3, 0.9, 0.14), '#ff9a86', { p: [0, 1.02, 1.05] }).add(box(1.72, 0.12, 0.5, 0.06), C.cream, { p: [0, 0.68, 1.5] })
    .add(box(0.95, 0.28, 0.6, 0.12), C.cream, { p: [0, 1.05, -0.05] }).add(box(0.95, 0.7, 0.2, 0.1), C.cream, { p: [0, 1.36, -0.36], r: [-0.15, 0, 0] })
    .add(box(1.75, 0.5, 1.15, 0.08), C.woodL, { p: [0, 1.15, -1.15] }).add(box(1.5, 0.45, 0.95, 0.04), C.woodD, { p: [0, 1.22, -1.15] })
    .add(tube([[-0.75, 1, 0.5], [-0.72, 2.1, 0.1], [0.72, 2.1, 0.1], [0.75, 1, 0.5]], 0.06, 24), C.white).add(tube([[-0.75, 1, -0.5], [-0.72, 2.1, -0.45], [0.72, 2.1, -0.45], [0.75, 1, -0.5]], 0.06, 24), C.white)
    .add(box(1.7, 0.1, 1.0, 0.05), C.teal, { p: [0, 2.13, -0.18] }).add(sph(0.17, 12, 8), '#fff3c0', { p: [0.52, 1.02, 1.5], glow: 1 }).add(sph(0.17, 12, 8), '#fff3c0', { p: [-0.52, 1.02, 1.5], glow: 1 })
    .add(tor(0.2, 0.035, TAU, 14), C.ink, { p: [0, 1.35, 0.52], r: [-0.6, 0, 0] }).build(),
  gleiter: () => G().add(tor(1.5, 0.42, TAU, 30), C.navy, { p: [0, 0.45, 0], r: [Math.PI / 2, 0, 0], s: [0.9, 1.25, 1] }).add(cyl(1.3, 1.45, 0.4, 26), C.cream, { p: [0, 0.82, 0], s: [0.95, 1, 1.28] }).add(tor(1.32, 0.07, TAU, 30), C.teal, { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0], s: [0.95, 1.28, 1] })
    .add(box(0.95, 0.3, 0.7, 0.13), C.teal, { p: [0, 1.15, 0.1] }).add(box(0.95, 0.7, 0.2, 0.1), C.teal, { p: [0, 1.45, -0.25], r: [-0.15, 0, 0] }).add(tor(0.72, 0.09, TAU, 24), C.yellow, { p: [0, 1.75, -1.55] }).add(box(0.12, 0.7, 0.3, 0.05), C.yellow, { p: [0, 1.2, -1.5] })
    .add(box(1.4, 0.36, 0.8, 0.1), C.woodL, { p: [0, 1.12, -0.85] }).add(sph(0.18), '#fff3c0', { p: [0, 1.1, 1.62], glow: 1 }).add(box(1.1, 0.45, 0.06, 0.03), '#bfe9f2', { p: [0, 1.35, 0.95], r: [-0.5, 0, 0], glow: 0.15 }).build(),
  krabbler: () => G().add(sph(1.6, 26, 18), C.coral, { p: [0, 2.3, 0], s: [1.3, 0.62, 1], top: '#ff9d85' }).add(tor(1.52, 0.14, TAU, 30), C.cream, { p: [0, 2.15, 0], r: [Math.PI / 2, 0, 0], s: [1.32, 1.02, 1] })
    .add(cyl(0.8, 0.9, 0.4, 20), C.navy, { p: [0, 3.1, 0.1] }).add(box(0.9, 0.7, 0.2, 0.1), C.cream, { p: [0, 3.55, -0.42] }).add(box(2.2, 0.75, 1.0, 0.14), C.woodL, { p: [0, 3.0, -1.25] })
    .add(cyl(0.07, 0.07, 0.8, 8), C.coral, { p: [0.6, 3.1, 1.15], r: [0.2, 0, 0] }).add(cyl(0.07, 0.07, 0.8, 8), C.coral, { p: [-0.6, 3.1, 1.15], r: [0.2, 0, 0] }).add(sph(0.27), C.white, { p: [0.6, 3.55, 1.23], glow: 0.35 }).add(sph(0.27), C.white, { p: [-0.6, 3.55, 1.23], glow: 0.35 }).add(sph(0.13), C.ink, { p: [0.6, 3.57, 1.44] }).add(sph(0.13), C.ink, { p: [-0.6, 3.57, 1.44] })
    .add(tor(0.35, 0.05, 2.2, 14), '#b84338', { p: [0, 2.35, 1.5], r: [0.2, 0, Math.PI + 0.47] }).build(),
};
export const propGeo = () => { const g = G(); for (let i = 0; i < 4; i++) g.add(box(0.14, 0.62, 0.05, 0.02), C.white, { p: [Math.sin(i * TAU / 4) * 0.32, Math.cos(i * TAU / 4) * 0.32, 0], r: [0, 0.4, -i * TAU / 4] }); return g.build(); };
export const crabLeg = () => G().add(cap(0.16, 1.1), C.coral, { p: [0.65, 0.35, 0], r: [0, 0, -1.05] }).add(sph(0.2, 10, 8), C.cream, { p: [1.25, 0.62, 0] }).add(cap(0.13, 1.7), '#e8604f', { p: [1.65, -0.42, 0], r: [0, 0, 0.36] }).build();
export const crabClaw = () => G().add(cap(0.18, 0.9), C.coral, { p: [0, 0, 0.5], r: [Math.PI / 2, 0, 0] }).add(sph(0.52), C.coral, { p: [0, 0, 1.35], s: [0.8, 0.7, 1.1] }).add(sph(0.3), C.cream, { p: [0.2, 0, 1.95], s: [0.5, 0.6, 1.4], r: [0, -0.15, 0] }).add(sph(0.3), C.cream, { p: [-0.2, 0, 1.95], s: [0.5, 0.6, 1.4], r: [0, 0.15, 0] }).build();

// ---- Gebäude
export function lighthouse() {
  const g = G().add(cyl(4.2, 4.8, 1.1, 28), '#cfc3b2', { p: [0, 0.2, 0] });
  const R = y => 3.0 - y * 0.085;
  for (let i = 0; i < 6; i++) g.add(cyl(R(i * 2.6 + 2.6), R(i * 2.6), 2.6, 28), i % 2 ? C.white : C.red, { p: [0, 0.7 + i * 2.6 + 1.3, 0] });
  g.add(cyl(2.6, 2.2, 0.45, 28), C.cream, { p: [0, 16.4, 0] }).add(tor(2.45, 0.06, TAU, 30), C.ink, { p: [0, 17.5, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 14; i++) g.add(cyl(0.045, 0.045, 1.0, 6), C.ink, { p: [Math.cos(i / 14 * TAU) * 2.45, 17, Math.sin(i / 14 * TAU) * 2.45] });
  g.add(cyl(1.35, 1.35, 1.9, 20), '#ffe9a3', { p: [0, 17.5, 0], glow: 0.9 });
  for (let i = 0; i < 8; i++) g.add(box(0.12, 2, 0.12, 0.03), C.ink, { p: [Math.cos(i / 8 * TAU) * 1.4, 17.5, Math.sin(i / 8 * TAU) * 1.4] });
  g.add(dome(1.85, 24), C.red, { p: [0, 18.45, 0], s: [1, 0.85, 1], top: '#ff8a70' }).add(sph(0.26), C.brass, { p: [0, 20.2, 0] });
  g.add(box(1.4, 2.3, 0.4, 0.2), C.woodD, { p: [0, 1.8, 2.95] }).add(box(1.1, 2.0, 0.3, 0.16), C.teal, { p: [0, 1.75, 3.12] }).add(sph(0.08), C.brass, { p: [0.35, 1.75, 3.3] });
  for (const [y, a] of [[6, 0.3], [10.4, -0.4], [13, 0.5]]) g.add(box(0.75, 1.05, 0.3, 0.14), '#ffe7a6', { p: [Math.sin(a) * (R(y) - 0.02), y, Math.cos(a) * (R(y) - 0.02)], r: [0, a, 0], glow: 0.7 });
  // Anbau
  g.add(box(4, 2.7, 3.4, 0.2), C.cream, { p: [-4, 1.5, 0.5] }).add(new THREE.CylinderGeometry(0.05, 2.7, 1.8, 4), C.coral, { p: [-4, 3.7, 0.5], r: [0, Math.PI / 4, 0], s: [1.1, 1, 0.98] }).add(box(0.9, 0.9, 0.2, 0.1), '#ffe7a6', { p: [-4, 1.7, 2.2], glow: 0.7 });
  return g.build();
}
export const beamGeo = () => { const g = new THREE.ConeGeometry(5, 60, 20, 1, true); g.translate(0, -30, 0); g.rotateX(-Math.PI / 2); return g; };
function awning(g, w, d, y, z, a = C.coral, b = C.white, n = 8) { for (let i = 0; i < n; i++) g.add(box(w / n + 0.01, 0.14, d, 0.05), i % 2 ? a : b, { p: [-w / 2 + (i + 0.5) * w / n, y, z], r: [0.32, 0, 0] }).add(sph(w / n / 2, 10, 6), i % 2 ? a : b, { p: [-w / 2 + (i + 0.5) * w / n, y - d * 0.17, z + d * 0.47], s: [1, 0.8, 0.35] }); }
export function market() { // Blick nach +z
  const g = G().add(box(7.4, 0.3, 5, 0.1), C.woodD, { p: [0, 0.1, 0] }).add(box(6.6, 3, 2.4, 0.15), C.cream, { p: [0, 1.7, -1] }).add(box(6, 1.3, 0.8, 0.12), C.tealD, { p: [0, 0.85, 1.1] }).add(box(6.3, 0.16, 1.1, 0.06), C.woodL, { p: [0, 1.55, 1.1] });
  awning(g, 7, 2.6, 3.6, 1.1);
  g.add(box(7, 0.2, 2.9, 0.08), C.teal, { p: [0, 3.95, -1.1] });
  for (const s of [-1, 1]) g.add(cyl(0.09, 0.09, 3.2, 10), C.wood, { p: [s * 3.2, 1.7, 2.1] });
  for (let i = 0; i < 4; i++) g.add(box(1.15, 0.34, 0.75, 0.06), C.wood, { p: [-2.2 + i * 1.45, 1.72, 1.1] }).add(sph(0.2, 10, 8), [C.blue, C.pink, C.yellow, '#8fd0c0'][i], { p: [-2.45 + i * 1.45, 1.93, 1.1] }).add(sph(0.22, 10, 8), [C.blue, C.pink, C.yellow, '#8fd0c0'][i], { p: [-2.0 + i * 1.45, 1.94, 1.15] });
  // großer Fisch als Schild
  g.add(sph(0.75), C.blue, { p: [0, 5.05, -0.2], s: [1.5, 0.8, 0.4], top: '#9ed2ff' }).add(sph(0.42), C.blue, { p: [-1.35, 5.05, -0.2], s: [0.7, 1.1, 0.25] }).add(sph(0.1), C.ink, { p: [0.62, 5.2, 0.1] }).add(cyl(0.06, 0.06, 0.8), C.wood, { p: [0, 4.3, -0.2] });
  g.add(box(1.2, 0.9, 1.2, 0.08), C.woodL, { p: [4.4, 0.45, 1.2] }).add(box(1, 0.8, 1, 0.08), C.wood, { p: [4.2, 1.28, 1.2], r: [0, 0.3, 0] }).add(cyl(0.5, 0.42, 1.0, 16), C.wood, { p: [-4.4, 0.5, 1.4] }).add(tor(0.48, 0.05), C.greyD, { p: [-4.4, 0.7, 1.4], r: [Math.PI / 2, 0, 0] });
  return g.build();
}
export const rampGeo = () => G().add(box(2.1, 0.5, 2.2, 0.14), C.yellow, { p: [0, 0.32, 0] }).add(box(1.5, 0.14, 1.9, 0.05), C.ink, { p: [0, 0.6, 0.12] }).add(box(2.1, 1.1, 0.3, 0.12), C.yellowD, { p: [0, 0.8, -1] }).add(box(0.9, 0.16, 0.1, 0.04), C.white, { p: [0, 1.1, -0.83], glow: 0.4 }).build();
export function workshop() {
  const g = G().add(box(6.4, 0.3, 5.6, 0.1), '#cbbba4', { p: [0, 0.1, 0] }).add(box(5.6, 3.1, 4.6, 0.2), '#f6dcb4', { p: [0, 1.75, 0] });
  g.add(cyl(2.95, 2.95, 6.1, 28, false), C.tealD, { p: [0, 3.0, 0], r: [0, 0, Math.PI / 2], s: [0.72, 1, 0.98] }).add(cyl(2.4, 2.4, 6.14, 28), '#f6dcb4', { p: [0, 2.9, 0], r: [0, 0, Math.PI / 2], s: [0.72, 0.98, 0.95] });
  g.add(box(2.2, 2.4, 0.2, 0.12), C.wood, { p: [-0.9, 1.4, 2.35] }); for (let i = 0; i < 4; i++) g.add(box(0.06, 2.2, 0.06, 0.02), C.woodD, { p: [-1.65 + i * 0.5, 1.4, 2.47] });
  g.add(box(1.3, 1.1, 0.2, 0.12), '#ffe7a6', { p: [1.5, 1.8, 2.3], glow: 0.7 }).add(box(1.6, 0.14, 0.4, 0.06), C.white, { p: [1.5, 1.15, 2.45] });
  for (let i = 0; i < 8; i++) g.add(box(0.36, 0.3, 0.3, 0.06), C.brass, { p: [Math.cos(i / 8 * TAU) * 0.75, 4.0 + Math.sin(i / 8 * TAU) * 0.75, 2.75], r: [0, 0, i / 8 * TAU] });
  g.add(tor(0.52, 0.2), C.brass, { p: [0, 4.0, 2.75] }).add(cyl(0.35, 0.4, 2.2, 14), '#d2705c', { p: [1.8, 5.4, -1] }).add(cyl(0.48, 0.48, 0.25, 14), C.cream, { p: [1.8, 6.5, -1] });
  g.add(cyl(0.5, 0.5, 1.1, 16), C.coral, { p: [3.3, 0.7, 1.6] }).add(box(1.2, 0.8, 0.9, 0.08), C.woodL, { p: [-3.2, 0.6, 1.7] });
  return g.build();
}
export function garage() {
  const g = G().add(box(9, 0.26, 7, 0.1), '#c9bfae', { p: [0, 0.06, 0] });
  for (const x of [-4, 4]) for (const z of [-2.8, 2.8]) g.add(cyl(0.16, 0.2, 3.6, 10), C.wood, { p: [x, 1.9, z] });
  for (let i = 0; i < 9; i++) g.add(box(1.04, 0.16, 7.4, 0.06), i % 2 ? C.yellow : C.white, { p: [-4.16 + i * 1.04, 3.95 - Math.pow(Math.abs(i - 4) / 4, 2) * 0.5, 0], r: [0, 0, -(i - 4) * 0.06] });
  g.add(box(8.2, 2.8, 0.2, 0.08), '#a7d3cf', { p: [0, 1.6, -2.9] }).add(tor(0.5, 0.2), C.ink, { p: [-3, 0.7, -2.4] }).add(tor(0.5, 0.2), C.ink, { p: [-2, 0.45, -2.2], r: [1.5, 0, 0] }).add(box(1.4, 1, 0.8, 0.1), C.red, { p: [2.8, 0.7, -2.2] });
  return g.build();
}
export const winchBase = () => G().add(cyl(2.4, 2.6, 0.5, 26), '#cfc3b2', { p: [0, 0.2, 0] }).add(cyl(2.05, 2.05, 0.1, 26), C.navy, { p: [0, 0.47, 0] }).add(tor(1.5, 0.06, 4.6, 24), '#fff0b8', { p: [0, 0.54, 0], r: [Math.PI / 2, 0, 0.8], glow: 0.8 })
  .add(box(0.3, 2.6, 0.7, 0.12), C.wood, { p: [-1.05, 1.7, 0], r: [0, 0, -0.06] }).add(box(0.3, 2.6, 0.7, 0.12), C.wood, { p: [1.05, 1.7, 0], r: [0, 0, 0.06] }).build();
export const winchDrum = () => { const g = G().add(cyl(0.55, 0.55, 1.6, 20), C.rope, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 7; i++) g.add(tor(0.56, 0.09, TAU, 18), i % 2 ? '#d9bf86' : C.rope, { p: [-0.6 + i * 0.2, 0, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { g.add(cyl(0.85, 0.85, 0.12, 20), C.coral, { p: [s * 0.78, 0, 0], r: [0, 0, Math.PI / 2] }); g.add(box(0.12, 1.3, 0.16, 0.05), C.greyD, { p: [s * 1.36, 0.45, 0] }).add(cap(0.09, 0.4), C.yellow, { p: [s * 1.6, 1.05, 0], r: [0, 0, Math.PI / 2] }); } return g.build(); };
export const strandkorb = c => { const g = G().add(box(1.7, 0.7, 1.2, 0.12), C.white, { p: [0, 0.42, 0] }).add(box(1.7, 1.6, 0.35, 0.16), C.woodL, { p: [0, 1.35, -0.5], r: [-0.12, 0, 0] }); for (let i = 0; i < 6; i++) g.add(box(0.29, 0.12, 1.15, 0.05), i % 2 ? c : C.white, { p: [-0.72 + i * 0.29, 2.1, -0.05], r: [0.25, 0, 0] }).add(box(0.24, 1.0, 0.14, 0.06), i % 2 ? c : C.white, { p: [-0.6 + i * 0.24, 1.25, -0.27], r: [-0.12, 0, 0] }); for (const s of [-1, 1]) g.add(box(0.12, 1.3, 1.0, 0.08), C.woodL, { p: [s * 0.86, 1.3, -0.1] }); return g.build(); };
export const boatGeo = (a = C.blue) => { const g = lathe([[0, -0.6], [0.5, -0.55], [0.95, -0.1], [1.05, 0.35], [0.95, 0.35], [0.8, 0], [0, -0.2]], 22); return G().add(g, a, { p: [0, 0.6, 0], s: [1, 1, 2.3] }).add(tor(1.0, 0.08, TAU, 26), C.white, { p: [0, 0.95, 0], r: [Math.PI / 2, 0, 0], s: [1, 2.3, 1] }).add(box(1.7, 0.1, 0.5, 0.04), C.woodL, { p: [0, 0.75, -0.5] }).add(box(1.6, 0.1, 0.5, 0.04), C.woodL, { p: [0, 0.75, 0.8] }).build(); };
export const pierGeo = () => { const g = G(); for (let i = 0; i < 16; i++) g.add(box(3, 0.16, 0.92, 0.05), i % 3 ? C.woodL : C.wood, { p: [0, 0, i], r: [0, 0, (i % 5 - 2) * 0.006] }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(cyl(0.16, 0.2, 40, 9), C.woodD, { p: [s * 1.4, -19.2, 1 + i * 4.5] }); return g.build(); };
export const lampGeo = () => G().add(cyl(0.06, 0.09, 3, 8), C.navy, { p: [0, 1.5, 0] }).add(tor(0.4, 0.045, 2.2, 10), C.navy, { p: [0.38, 2.95, 0], r: [0, 0, 0.9] }).add(sph(0.24), '#ffe08a', { p: [0.72, 2.75, 0], glow: 1.3 }).add(new THREE.ConeGeometry(0.36, 0.25, 14), C.coral, { p: [0.72, 3.0, 0] }).build();
export const flagsGeo = (n, w) => { const g = G(); const cs = [C.coral, C.yellow, C.teal, C.white, C.blue]; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = -Math.sin(t * Math.PI) * w * 0.09; g.add(new THREE.ConeGeometry(0.24, 0.5, 3), cs[i % 5], { p: [(t - 0.5) * w, y - 0.26, 0], r: [Math.PI, 0, 0], s: [1, 1, 0.12] }); } const pts = []; for (let i = 0; i <= 8; i++) pts.push([(i / 8 - 0.5) * w, -Math.sin(i / 8 * Math.PI) * w * 0.09, 0]); return g.add(tube(pts, 0.025, 16, 4), C.cream).build(); };

// ---- Förderband & Maschinen. Laufrichtung +z, Feld 2,4 × 2,4, Bandhöhe 0,62
const S = 2.4;
export const BELT_Y = 0.62;
export const beltFrame = () => { const g = G(); for (const s of [-1, 1]) g.add(box(0.17, 0.3, S + 0.04, 0.06), C.yellow, { p: [s * 0.86, 0.56, 0] }).add(new THREE.BoxGeometry(0.18, 0.7, 0.2), C.navy, { p: [s * 0.8, 0.12, 0] }); return g.add(new THREE.BoxGeometry(1.6, 0.12, S), C.greyD, { p: [0, 0.46, 0] }).build(); };
export function beltCurveFrame(side) { // side 1: Ware kommt von +x, -1: von -x
  const g = G(), c = [side * S / 2, S / 2]; // Drehpunkt
  const arc = (r0, r1, y0, y1, col) => {
    const sh = new THREE.Shape(), a0 = side > 0 ? Math.PI : Math.PI * 1.5, a1 = side > 0 ? Math.PI * 1.5 : Math.PI * 2;
    sh.absarc(0, 0, r1, a0, a1, false); sh.absarc(0, 0, r0, a1, a0, true);
    const e = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 9 }); e.rotateX(Math.PI / 2); g.add(e, col, { p: [c[0], y1, c[1]] });
  };
  arc(S / 2 - 0.94, S / 2 - 0.77, 0.41, 0.71, C.yellow); arc(S / 2 + 0.77, S / 2 + 0.94, 0.41, 0.71, C.yellow); arc(S / 2 - 0.8, S / 2 + 0.8, 0.4, 0.52, C.greyD);
  g.add(box(0.2, 0.7, 0.2, 0.05), C.navy, { p: [-side * 0.25, 0.12, -0.25] });
  return g.build();
}
export function beltTop(kind) { // 0 gerade, 1/-1 Kurve. uv.y läuft in Bandrichtung
  const n = kind ? 10 : 1, pos = [], uv = [], nor = [], idx = [], w = 0.76;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    for (const s of [-1, 1]) {
      if (!kind) pos.push(s * w, BELT_Y - 0.06, -S / 2 + t * S);
      else { const a = t * Math.PI / 2, r = S / 2 + s * w; pos.push(kind * (S / 2 - Math.sin(a) * r), BELT_Y - 0.06, S / 2 - Math.cos(a) * r); }
      uv.push(s * 0.5 + 0.5, t); nor.push(0, 1, 0);
    }
    if (i < n) { const k = i * 2; if (kind === 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const legs = (g, h = 1) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.26, h, 0.26, 0.07), C.navy, { p: [x * 0.98, h / 2 - 0.45, z * 0.95] }); return g; };
const stripe = (g, y, w = 2.3, d = 2.2) => g.add(box(w + 0.06, 0.16, d + 0.06, 0.06), C.cream, { p: [0, y, 0] });
export const machineGeo = {
  hopper: () => legs(G().add(new THREE.CylinderGeometry(1.5, 0.75, 1.15, 4, 1, true), C.coral, { p: [0, 1.75, 0], r: [0, Math.PI / 4, 0], top: '#ff9d85' }).add(new THREE.CylinderGeometry(1.42, 0.7, 1.1, 4, 1, true), '#c04c40', { p: [0, 1.76, 0], r: [0, Math.PI / 4, 0], s: [-1, 1, 1] }).add(new THREE.TorusGeometry(1.5, 0.09, 6, 4), C.cream, { p: [0, 2.33, 0], r: [Math.PI / 2, 0, Math.PI / 4] }).add(box(1.9, 0.5, 2.3, 0.12), C.coral, { p: [0, 0.35, 0] }).add(box(1.3, 0.1, 2.32, 0.03), C.ink, { p: [0, 0.58, 0] }), 0.6).build(),
  collector: () => G().add(cyl(1.05, 1.18, 0.5, 22), C.teal, { p: [0, 0.2, 0] }).add(tor(1.08, 0.07, TAU, 24), C.cream, { p: [0, 0.44, 0], r: [Math.PI / 2, 0, 0] }).add(box(1.2, 0.16, 1.4, 0.05), C.ink, { p: [0, 0.52, 0.6] }).add(sph(0.7, 20, 14), C.cream, { p: [0, 1.2, -0.12], s: [1, 0.9, 1] }).add(sph(0.6, 18, 12), C.navy, { p: [0, 1.24, 0.06], s: [0.88, 0.62, 0.95] }).add(sph(0.11, 10, 8), '#8ff3ff', { p: [0.2, 1.28, 0.62], glow: 1.3 }).add(sph(0.11, 10, 8), '#8ff3ff', { p: [-0.2, 1.28, 0.62], glow: 1.3 }).add(cyl(0.03, 0.03, 0.5, 6), C.greyD, { p: [0, 1.95, -0.12] }).add(sph(0.1, 10, 8), C.coral, { p: [0, 2.22, -0.12], glow: 0.9 }).build(),
  cross: () => { const g = G().add(new THREE.BoxGeometry(2.36, 0.12, 2.36), C.greyD, { p: [0, 0.46, 0] }).add(new THREE.BoxGeometry(2.4, 0.04, 1.5), '#4a5a69', { p: [0, 0.54, 0] }).add(new THREE.BoxGeometry(1.5, 0.05, 2.4), '#55677a', { p: [0, 0.54, 0] }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.42, 0.44, 0.42, 0.1), C.yellow, { p: [x * 0.99, 0.56, z * 0.99] }).add(new THREE.BoxGeometry(0.2, 0.7, 0.2), C.navy, { p: [x * 0.95, 0.12, z * 0.95] }).add(sph(0.09, 8, 6), C.white, { p: [x * 0.99, 0.8, z * 0.99], glow: 0.5 }); return g.build(); },
  splitter: () => legs(G().add(box(2.2, 0.42, 2.2, 0.16), C.violet, { p: [0, 0.36, 0] }).add(cyl(0.9, 0.9, 0.1, 24), C.ink, { p: [0, 0.58, 0] }).add(tor(0.92, 0.07, TAU, 24), C.cream, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] }), 0.5).build(),
  washer: () => legs(stripe(stripe(G().add(box(0.36, 1.7, 2.2, 0.12), C.blue, { p: [-1, 1.1, 0] }).add(box(0.36, 1.7, 2.2, 0.12), C.blue, { p: [1, 1.1, 0] }).add(box(2.36, 0.85, 2.2, 0.26), C.blue, { p: [0, 2.2, 0], top: '#9bd0fb' }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 1.78), 0.42), 0.6).add(sph(0.3), '#e4f7ff', { p: [0.4, 2.75, 0.2], glow: 0.2 }).add(sph(0.2), '#e4f7ff', { p: [0.02, 2.72, -0.3], glow: 0.2 }).add(sph(0.24), '#e4f7ff', { p: [-0.42, 2.74, 0.35], glow: 0.2 }).add(cyl(0.12, 0.12, 0.9, 10), C.white, { p: [-0.75, 2.9, -0.7] }).build(),
  polisher: () => legs(stripe(G().add(box(0.36, 1.6, 2.2, 0.12), C.yellow, { p: [-1, 1.05, 0] }).add(box(0.36, 1.6, 2.2, 0.12), C.yellow, { p: [1, 1.05, 0] }).add(box(2.36, 0.5, 1.2, 0.18), C.yellow, { p: [0, 2.0, 0], top: '#ffe07f' }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 0.42), 0.6).add(cyl(0.3, 0.3, 0.6, 14), C.navy, { p: [0.95, 2.3, 0], r: [0, 0, Math.PI / 2] }).add(sph(0.12), '#fff6c9', { p: [-0.8, 2.35, 0.4], glow: 1.2 }).build(),
  packer: () => legs(stripe(G().add(box(0.36, 2.0, 2.2, 0.12), C.coral, { p: [-1, 1.25, 0] }).add(box(0.36, 2.0, 2.2, 0.12), C.coral, { p: [1, 1.25, 0] }).add(box(2.4, 0.9, 2.24, 0.24), C.cream, { p: [0, 2.45, 0] }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 0.42), 0.6).add(box(0.42, 0.94, 2.28, 0.1), C.coral, { p: [0, 2.45, 0] }).add(tor(0.36, 0.13, TAU, 18), C.coral, { p: [-0.36, 3.1, 0], r: [0, 0, 0.5] }).add(tor(0.36, 0.13, TAU, 18), C.coral, { p: [0.36, 3.1, 0], r: [0, 0, -0.5] }).add(sph(0.18), C.red, { p: [0, 3.0, 0] }).build(),
  balloon: () => G().add(cyl(1.15, 1.2, 0.35, 24), C.woodD, { p: [0, 0.1, 0] }).add(tor(1.1, 0.08, TAU, 24), C.yellow, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }).add(cyl(0.95, 0.95, 0.08, 24), C.cream, { p: [0, 0.3, 0] }).build(),
};
export const machineMove = { // bewegte Teile
  collector: () => { const g = G(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.add(cap(0.07, 0.9, 8), C.yellow, { p: [Math.cos(a) * 1.25, 0.72, Math.sin(a) * 1.25], r: [0, -a, 1.25] }).add(cap(0.07, 0.55, 8), C.yellowD, { p: [Math.cos(a) * 1.78, 0.4, Math.sin(a) * 1.78], r: [0, -a, 0.25] }).add(sph(0.2, 10, 8), C.greyD, { p: [Math.cos(a) * 1.82, 0.08, Math.sin(a) * 1.82], s: [1, 0.7, 1] }); } return g.build(); },
  splitter: () => G().add(box(0.24, 0.24, 1.2, 0.1), C.yellow, { p: [0, 0.8, 0.12] }).add(new THREE.ConeGeometry(0.34, 0.5, 4), C.yellow, { p: [0, 0.8, 0.8], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.5] }).add(cyl(0.2, 0.2, 0.36, 12), C.cream, { p: [0, 0.8, 0] }).build(),
  washer: () => { const g = G(); for (let i = 0; i < 7; i++) g.add(cap(0.09, 1.3, 8), i % 2 ? C.white : C.pink, { p: [Math.cos(i / 7 * TAU) * 0.2, 0, Math.sin(i / 7 * TAU) * 0.2] }); return g.build(); },
  polisher: () => { const g = G().add(cyl(0.6, 0.6, 0.5, 22), C.white, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 12; i++) g.add(cap(0.11, 0.34, 6), i % 2 ? '#ffe9b0' : C.pink, { p: [0, Math.cos(i / 12 * TAU) * 0.58, Math.sin(i / 12 * TAU) * 0.58], r: [0, 0, Math.PI / 2] }); return g.build(); },
  packer: () => G().add(box(1.3, 0.24, 1.3, 0.08), C.navy, { p: [0, 0, 0] }).add(cyl(0.13, 0.13, 0.9, 10), C.greyD, { p: [0, 0.5, 0] }).build(),
  balloon: () => {
    const g = G(); for (let i = 0; i < 10; i++) { const s = new THREE.SphereGeometry(1.75, 5, 18, i / 10 * TAU, TAU / 10); g.add(s, [C.coral, C.cream][i % 2], { p: [0, 4.9, 0], s: [1, 1.12, 1] }); }
    g.add(cyl(0.7, 0.42, 0.7, 16, true), C.coral, { p: [0, 3.0, 0] }).add(box(1.15, 0.8, 1.15, 0.16), C.wood, { p: [0, 1.15, 0] }).add(box(1.25, 0.18, 1.25, 0.08), C.woodL, { p: [0, 1.55, 0] }).add(sph(0.16, 10, 8), '#ffcf5a', { p: [0, 2.5, 0], glow: 1.6 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(0.025, 0.025, 1.6, 5), C.rope, { p: [x * 0.52, 2.3, z * 0.52] });
    return g.build();
  },
};

// ---- Dekoration
const R0 = rng(77);
export const decoGeo = {
  grass: () => { const g = G(); for (let i = 0; i < 9; i++) { const a = R0() * TAU, h = 0.7 + R0() * 0.8; g.add(new THREE.ConeGeometry(0.06, h, 4), '#7fa85a', { p: [Math.cos(a) * 0.3 * R0(), h / 2, Math.sin(a) * 0.3 * R0()], r: [Math.sin(a) * 0.35, 0, Math.cos(a) * -0.35], top: '#d8d98a' }); } return g.build(); },
  rock: () => G().add(blob(0.9, 0.22, 5, 1.2, 0.75, 1), '#a89f94', { p: [0, 0.35, 0], top: '#dcd3c4' }).add(blob(0.45, 0.2, 9, 1, 0.8, 1), '#b5aca0', { p: [1.05, 0.18, 0.4], top: '#e2d9ca' }).build(),
  mossrock: () => G().add(blob(1.6, 0.25, 15, 1.15, 0.9, 1), '#75806a', { p: [0, 0.8, 0], top: '#a9c26a' }).add(blob(0.8, 0.2, 19, 1, 0.8, 1.1), '#75806a', { p: [1.7, 0.35, 0.5], top: '#b5cb74' }).build(),
  post: () => G().add(cyl(0.16, 0.19, 2.2, 9), C.woodD, { p: [0, 0.9, 0], r: [0.05, 0, 0.06], top: '#c9a27a' }).add(cyl(0.21, 0.21, 0.5, 9), '#6e7f57', { p: [0, 0.25, 0] }).build(),
  puddle: () => { const g = new THREE.CircleGeometry(1, 22); g.rotateX(-Math.PI / 2); return g; },
  starfish: () => { const g = G(); for (let i = 0; i < 5; i++) g.add(cap(0.13, 0.4, 7), C.coral, { p: [Math.cos(i / 5 * TAU) * 0.27, 0.1, Math.sin(i / 5 * TAU) * 0.27], r: [0, -i / 5 * TAU, Math.PI / 2], top: '#ffae7a' }); return g.build(); },
  fan: () => { const g = G().add(cyl(0.12, 0.2, 0.8, 8), '#c9516f', { p: [0, 0.35, 0] }); for (let i = -4; i <= 4; i++) { const a = i * 0.27, l = 2.0 - Math.abs(i) * 0.12; g.add(cap(0.1, l, 6), '#e8628a', { p: [Math.sin(a) * (l / 2 + 0.4), 0.5 + Math.cos(a) * (l / 2 + 0.3), 0], r: [0, 0, -a], top: '#ffb0c0' }); } for (const r of [1.2, 1.85]) g.add(tor(r, 0.055, 2.3, 16), '#f386a4', { p: [0, 0.5, 0], r: [0, 0, 0.42] }); return g.build(); },
  tubes: () => { const g = G(); for (const [x, z, h, r] of [[0, 0, 2, 0.34], [0.6, 0.2, 1.4, 0.3], [-0.5, 0.35, 1.1, 0.27], [0.1, -0.6, 1.5, 0.28], [0.75, -0.5, 0.8, 0.24]]) g.add(cyl(r, r * 0.75, h, 12), '#ef8f4a', { p: [x, h / 2, z], top: '#ffd27d' }).add(tor(r * 0.88, r * 0.22, TAU, 14), '#ffe3a6', { p: [x, h, z], r: [Math.PI / 2, 0, 0] }).add(cyl(r * 0.75, r * 0.75, 0.04, 12), '#a8502c', { p: [x, h - 0.02, z] }); return g.build(); },
  brain: () => { const g = G().add(dome(1.0, 22), '#c37bd0', { p: [0, 0, 0], s: [1.1, 0.85, 1.1], top: '#f0b7ea' }); for (let i = 0; i < 5; i++) g.add(tor(0.35 + i * 0.17, 0.06, 4.6, 18), '#e5a0e0', { p: [0, 0.85 - i * i * 0.05, 0], r: [Math.PI / 2, 0, i * 1.7] }); return g.build(); },
  anemone: () => { const g = G().add(cyl(0.4, 0.5, 0.5, 14), '#3fa7a0', { p: [0, 0.2, 0] }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU * 2, r = i < 8 ? 0.35 : 0.16; g.add(cap(0.075, 0.5, 6), '#63d1bd', { p: [Math.cos(a) * r * 1.4, 0.7, Math.sin(a) * r * 1.4], r: [Math.sin(a) * r * 1.5, 0, -Math.cos(a) * r * 1.5], top: '#ffe6f0' }); } return g.build(); },
  kelp: () => { const g = G(); for (const [ox, oz, h, tw] of [[0, 0, 9, 0], [0.5, 0.3, 7, 2]]) { const pts = []; for (let i = 0; i <= 6; i++) pts.push([ox + Math.sin(i * 0.9 + tw) * 0.35, h * i / 6, oz + Math.cos(i * 0.8 + tw) * 0.3]); g.add(tube(pts, 0.11, 18, 5), '#56783a', { top: '#a5bd52' }); const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); for (let i = 1; i < 13; i++) { const p = cv.getPoint(i / 13), a = i * 2.4 + tw; g.add(sph(0.75, 6, 4), i % 2 ? '#7d9f43' : '#92b14c', { p: [p.x + Math.cos(a) * 0.7, p.y + 0.25, p.z + Math.sin(a) * 0.7], s: [1, 0.08, 0.32], r: [0, -a, 0.45] }).add(sph(0.14, 5, 4), '#d2c95c', { p: [p.x + Math.cos(a) * 0.12, p.y, p.z + Math.sin(a) * 0.12] }); } } return g.build(); },
  fern: () => { const g = G(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(sph(0.8, 8, 5), '#7fa548', { p: [Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55], s: [1, 0.09, 0.28], r: [0, -a, 0.65], top: '#cfe07a' }); } return g.build(); },
  wreck: () => { // halbes Schiff, auf der Seite
    const g = G(), L = 15;
    g.add(tube([[0, 0.5, -L / 2], [0, -0.1, -L / 4], [0, -0.1, L / 4], [0, 1.4, L / 2 + 0.8]], 0.36, 24), '#5f4b40');
    for (let i = 0; i < 9; i++) { const z = -L / 2 + 0.8 + i * 1.7, w = 3.1 * Math.sqrt(1 - Math.pow((z - 0.3) / (L / 2 + 1.4), 2)); for (const s of [-1, 1]) if (!(i === 5 && s === 1)) g.add(tube([[0, 0, z], [s * w * 0.8, 0.9, z], [s * w, 2.6, z], [s * w * 0.92, i % 3 ? 4.0 : 3.2, z]], 0.19, 10, 6), '#77594a', { top: '#a98d74' }); }
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { if (s === 1 && k > 1) continue; const pts = []; for (let i = 0; i <= 8; i++) { const z = -L / 2 + 0.6 + i * (L - 0.6) / 8, w = 3.15 * Math.sqrt(Math.max(0.02, 1 - Math.pow((z - 0.3) / (L / 2 + 1.4), 2))); pts.push([s * w * (0.72 + k * 0.1), 0.7 + k * 0.75, z]); } g.add(tube(pts, 0.32, 20, 5), k % 2 ? '#8a6a55' : '#9b7a62', { s: [1, 1, 1] }); }
    g.add(cyl(0.22, 0.32, 9, 10), '#8a6a55', { p: [0, 4.6, -1], r: [0.12, 0, 0.1] }).add(cyl(0.12, 0.12, 5, 8), '#a08069', { p: [0.4, 7, -1.4], r: [0, 0, 1.5] }).add(new THREE.PlaneGeometry(4, 3, 5, 4), '#e9dcc6', { p: [0.35, 5.4, -1.2], r: [0.12, 0, 0.1] }).add(new THREE.PlaneGeometry(4, 3, 5, 4), '#d9ccb6', { p: [0.35, 5.4, -1.22], r: [0.12, Math.PI, -0.1] });
    return g.build();
  },
  anchor: () => G().add(cyl(0.2, 0.2, 3, 12), '#6d7c86', { p: [0, 2, 0] }).add(tor(0.42, 0.12), '#7f8f99', { p: [0, 3.85, 0] }).add(cap(0.14, 1.7), '#7f8f99', { p: [0, 3.1, 0], r: [0, 0, Math.PI / 2] }).add(tor(1.35, 0.2, Math.PI, 20), '#6d7c86', { p: [0, 1.75, 0], r: [0, 0, Math.PI] }).add(new THREE.ConeGeometry(0.42, 0.8, 4), '#8d6f5c', { p: [1.35, 1.95, 0] }).add(new THREE.ConeGeometry(0.42, 0.8, 4), '#8d6f5c', { p: [-1.35, 1.95, 0] }).build(),
  container: () => { const g = G().add(box(2.6, 2.6, 6, 0.1), '#d08058', { p: [0, 1.0, 0], top: '#e8a374' }); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) g.add(box(0.1, 2.3, 0.26, 0.04), '#b8683f', { p: [s * 1.32, 1.0, -2.6 + i * 0.52] }); return g.build(); },
  barrel: () => G().add(lathe([[0, 0], [0.42, 0], [0.54, 0.45], [0.54, 0.65], [0.42, 1.1], [0, 1.1]], 16), '#a07650').add(tor(0.52, 0.05), C.greyD, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }).add(tor(0.52, 0.05), C.greyD, { p: [0, 0.82, 0], r: [Math.PI / 2, 0, 0] }).build(),
  shroom: () => { const g = G(); for (const [x, z, h, r, c] of [[0, 0, 3.2, 1.2, '#58e3e8'], [1.2, 0.5, 1.9, 0.8, '#a48bff'], [-0.8, 0.9, 1.3, 0.6, '#ff9be8']]) g.add(cyl(r * 0.13, r * 0.2, h, 9), '#cfc3f0', { p: [x, h / 2, z], glow: 0.25 }).add(dome(r, 18), c, { p: [x, h - 0.15, z], s: [1, 0.62, 1], glow: 0.75 }).add(tor(r * 0.93, r * 0.09, TAU, 18), '#f0ecff', { p: [x, h - 0.12, z], r: [Math.PI / 2, 0, 0], glow: 0.9 }); return g.build(); },
  spire: () => G().add(blob(1.2, 0.3, 21, 0.9, 2.6, 0.9), '#6a5cb0', { p: [0, 2, 0], top: '#b7a6ee' }).add(new THREE.CylinderGeometry(0.03, 0.34, 2.4, 6), '#74e9ff', { p: [1.2, 1, 0.3], r: [0, 0, -0.35], glow: 1 }).add(new THREE.CylinderGeometry(0.03, 0.25, 1.6, 6), '#b592ff', { p: [-1.0, 0.7, 0.6], r: [0.2, 0, 0.4], glow: 1 }).build(),
  glowgrass: () => { const g = G(); for (let i = 0; i < 6; i++) { const a = i * 1.1, h = 0.8 + (i % 3) * 0.4; g.add(cyl(0.02, 0.035, h, 5), '#6e61b8', { p: [Math.cos(a) * 0.25, h / 2, Math.sin(a) * 0.25], r: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2] }).add(sph(0.1, 8, 6), i % 2 ? '#7cf3ff' : '#d3a6ff', { p: [Math.cos(a) * (0.25 + h * 0.1), h, Math.sin(a) * (0.25 + h * 0.1)], glow: 1.3 }); } return g.build(); },
  whale: () => { const g = G(), bone = '#f4ead6'; const pts = []; for (let i = 0; i <= 10; i++) pts.push([Math.sin(i * 0.3) * 1.2, 1.2 + Math.sin(i / 10 * Math.PI) * 5.5, -14 + i * 3]); g.add(tube(pts, 0.42, 40, 8), bone); const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); for (let i = 0; i < 11; i++) { const t = 0.16 + i * 0.062, p = cv.getPoint(t), w = 3.6 * Math.sin((i + 2) / 14 * Math.PI) + 0.8; for (const s of [-1, 1]) g.add(tube([[p.x, p.y, p.z], [p.x + s * w, p.y - 0.4, p.z], [p.x + s * w * 1.15, p.y * 0.45, p.z + 0.3], [p.x + s * w * 0.75, -0.6, p.z + 0.5]], 0.24, 14, 6), bone); g.add(sph(0.62, 10, 8), '#fff6e4', { p: [p.x, p.y, p.z] }); } g.add(blob(2.5, 0.1, 31, 1, 0.65, 1.9), bone, { p: [0.4, 1.6, 18] }).add(sph(0.55), '#8b7f9c', { p: [2.2, 2.0, 16.4] }).add(sph(0.55), '#8b7f9c', { p: [-1.4, 2.0, 16.4] }).add(tube([[2, 0.6, 16], [2.2, 0.4, 20], [0.4, 0.4, 24]], 0.35, 14), bone).add(tube([[-1.2, 0.6, 16], [-1.4, 0.4, 20], [0.4, 0.4, 24]], 0.35, 14), bone); return g.build(); },
};
export const gullGeo = { body: () => G().add(cap(0.22, 0.55), C.white, { r: [Math.PI / 2, 0, 0] }).add(sph(0.2, 12, 8), C.white, { p: [0, 0.1, 0.5] }).add(new THREE.ConeGeometry(0.06, 0.24, 6), C.yellowD, { p: [0, 0.08, 0.76], r: [Math.PI / 2, 0, 0] }).build(), wing: () => G().add(sph(0.5, 10, 6), C.white, { p: [0.62, 0, 0], s: [1.35, 0.1, 0.42] }).add(sph(0.2, 8, 5), C.greyD, { p: [1.3, 0, -0.02], s: [1, 0.24, 0.6] }).build() };
export const crabGeo = () => { const g = G().add(sph(0.3, 14, 10), C.coral, { p: [0, 0.26, 0], s: [1.3, 0.7, 1] }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.add(cap(0.045, 0.24, 6), '#e8604f', { p: [s * 0.42, 0.13, -0.14 + i * 0.14], r: [0, 0, s * 0.8] }); g.add(sph(0.13, 8, 6), C.coral, { p: [s * 0.36, 0.3, 0.32] }).add(sph(0.06, 6, 5), C.ink, { p: [s * 0.11, 0.52, 0.2] }); } return g.build(); };
export const arrowGeo = () => G().add(new THREE.ConeGeometry(0.7, 1.1, 4), C.yellow, { r: [Math.PI, 0, 0], p: [0, 0.55, 0], glow: 0.5 }).add(box(0.42, 0.8, 0.42, 0.12), C.yellow, { p: [0, 1.4, 0], glow: 0.5 }).build();
