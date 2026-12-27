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

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color();
export class Geo {
  constructor() { this.parts = []; }
  // o: p Position, r Rotation, s Skalierung, glow Leuchten, top zweite Farbe nach oben hin, k Oberflächenart aus K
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
    this.parts.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col, glow, k: o.k || 0 });
    return this;
  }
  build() {
    let n = 0; for (const p of this.parts) n += p.glow.length;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n), surf = new Float32Array(n);
    let o = 0;
    for (const p of this.parts) { pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); col.set(p.col, o * 3); glow.set(p.glow, o); surf.fill(p.k, o, o + p.glow.length); o += p.glow.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 1));
    return g;
  }
}
export const G = () => new Geo();
