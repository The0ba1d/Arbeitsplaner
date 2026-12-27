// Bausteine für alle Modelle: Grundformen, zu je einem Mesh mit Vertexfarben, Leuchten und Oberflächenart verschmolzen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noise, TAU } from './util.js';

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

// Oberflächenart je Bauteil (Option k). Das Material in gfx.js entscheidet, wie sie aussieht.
export const K = { matt: 0, fell: 1, stoff: 2, holz: 3, metall: 4, glas: 5, blatt: 6, stein: 7, lack: 8, haut: 9 };

// Musterkoordinaten je Bauteil in Metern: y läuft an der längsten Seite entlang (Maserung, Fellstrich, Blattader), jedes Teil leicht versetzt
function local(src, g, s, part) {
  const p = g.attributes.position, n = p.count, out = new Float32Array(n * 3), t = src.type === 'TubeGeometry' && src.parameters, h = k => { const v = Math.sin(part * 12.9898 + k * 78.233) * 43758.5453; return part ? (v - Math.floor(v)) * 7 : 0; }, ox = h(1), oy = h(2), oz = h(3);
  if (t && g.attributes.uv) { // Rohre: Verlauf entlang der Kurve statt im Raum
    const u = g.attributes.uv, l = t.path.getLength() * s[1], r = t.radius * s[0];
    for (let i = 0; i < n; i++) { const a = u.getY(i) * TAU; out[i * 3] = Math.cos(a) * r + ox; out[i * 3 + 1] = u.getX(i) * l + oy; out[i * 3 + 2] = Math.sin(a) * r + oz; }
    return out;
  }
  const b = g.boundingBox, c = ['x', 'y', 'z'].map((k, i) => ({ i, l: (b.max[k] - b.min[k]) * Math.abs(s[i]), m: (b.max[k] + b.min[k]) / 2 })), e = [...c].sort((a, d) => d.l - a.l), Y = e[0].l > e[1].l * 1.15 ? e[0] : c[1], [X, Z] = e.filter(a => a !== Y), a = p.array;
  for (let i = 0; i < n; i++) { out[i * 3] = (a[i * 3 + X.i] - X.m) * s[X.i] + ox; out[i * 3 + 1] = (a[i * 3 + Y.i] - Y.m) * s[Y.i] + oy; out[i * 3 + 2] = (a[i * 3 + Z.i] - Z.m) * s[Z.i] + oz; }
  return out;
}
// Gebackene Verdeckung: Modell grob in Würfel füllen, weichzeichnen und vor jedem Punkt nachsehen, wie eng es ist.
// Landet als Nachkommateil in surf (Art + 0,05 + Verdeckung * 0,85).
const GN = 28, GC = GN * GN * GN, _g0 = new Float32Array(GC), _g1 = new Float32Array(GC);
function verdecken(pos, nor, surf) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], n = pos.length; if (!n) return;
  for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const cell = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-3) / (GN - 6), q = 1 / cell, ax = 3 - lo[0] * q, ay = 3 - lo[1] * q, az = 3 - lo[2] * q; let A = _g0, B = _g1; A.fill(0);
  for (let i = 0; i < n; i += 9) { // Dreiecke abtasten
    const x = pos[i] * q + ax, y = pos[i + 1] * q + ay, z = pos[i + 2] * q + az, ux = pos[i + 3] * q + ax - x, uy = pos[i + 4] * q + ay - y, uz = pos[i + 5] * q + az - z, vx = pos[i + 6] * q + ax - x, vy = pos[i + 7] * q + ay - y, vz = pos[i + 8] * q + az - z;
    const m = Math.min(24, Math.ceil(Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz), Math.abs(vx), Math.abs(vy), Math.abs(vz)) * 1.3)) || 1;
    for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) A[(((z + (uz * a + vz * b) / m) | 0) * GN + ((y + (uy * a + vy * b) / m) | 0)) * GN + ((x + (ux * a + vx * b) / m) | 0)] = 1;
  }
  for (const d of [1, GN, GN * GN]) { for (let i = 0; i < GC; i++) B[i] = (A[i] * 2 + (A[i - d] || 0) + (A[i + d] || 0)) / 4; const t = A; A = B; B = t; }
  const at = (x, y, z) => { x -= 0.5; y -= 0.5; z -= 0.5; if (!(x > 0 && y > 0 && z > 0 && x < GN - 1 && y < GN - 1 && z < GN - 1)) return 0; const a = x | 0, b = y | 0, c = z | 0, f = x - a, g = y - b, h = z - c, i = (c * GN + b) * GN + a, j = i + GN, k = i + GN * GN, l = k + GN; const p = A[i] + (A[i + 1] - A[i]) * f, r = A[j] + (A[j + 1] - A[j]) * f, s = A[k] + (A[k + 1] - A[k]) * f, t = A[l] + (A[l + 1] - A[l]) * f, e = p + (r - p) * g; return e + (s + (t - s) * g - e) * h; };
  for (let i = 0; i < n; i += 3) {
    const x = pos[i] * q + ax, y = pos[i + 1] * q + ay, z = pos[i + 2] * q + az, nx = nor[i], ny = nor[i + 1], nz = nor[i + 2];
    const o = at(x + nx * 2.2, y + ny * 2.2, z + nz * 2.2) * 0.9 + at(x + nx * 3.8, y + ny * 3.8, z + nz * 3.8) * 0.6 + at(x + nx * 6, y + ny * 6, z + nz * 6) * 0.4;
    surf[i / 3] += Math.min(1, o * 0.95) * 0.85;
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color();
export class Geo {
  constructor() { this.parts = []; }
  // o: p Position, r Rotation, s Skalierung, glow Leuchten, top zweite Farbe nach oben hin, k Oberflächenart aus K
  add(g, color, o = {}) {
    const src = g; g = g.index ? g.toNonIndexed() : g.clone();
    const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, yh = Math.max(1e-4, g.boundingBox.max.y - y0), n = g.attributes.position.count;
    const col = new Float32Array(n * 3), glow = new Float32Array(n).fill(o.glow || 0);
    _c.set(color); if (o.top) _c2.set(o.top);
    for (let i = 0; i < n; i++) {
      const t = o.top ? (g.attributes.position.getY(i) - y0) / yh : 0;
      col[i * 3] = _c.r + (o.top ? (_c2.r - _c.r) * t : 0); col[i * 3 + 1] = _c.g + (o.top ? (_c2.g - _c.g) * t : 0); col[i * 3 + 2] = _c.b + (o.top ? (_c2.b - _c.b) * t : 0);
    }
    const loc = local(src, g, s, o.k === K.blatt ? 0 : this.parts.length + 1);
    _m.compose(new THREE.Vector3(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))), new THREE.Vector3(...s));
    g.applyMatrix4(_m);
    this.parts.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col, glow, loc, k: o.k || 0 });
    return this;
  }
  build() {
    let n = 0; for (const p of this.parts) n += p.glow.length;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n), surf = new Float32Array(n), loc = new Float32Array(n * 3);
    let o = 0;
    for (const p of this.parts) { pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); col.set(p.col, o * 3); glow.set(p.glow, o); loc.set(p.loc, o * 3); surf.fill(p.k + 0.05, o, o + p.glow.length); o += p.glow.length; }
    verdecken(pos, nor, surf);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 1)); g.setAttribute('loc', new THREE.BufferAttribute(loc, 3));
    return g;
  }
}
export const G = () => new Geo();
