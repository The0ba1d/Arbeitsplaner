// Weiche Formen für Figuren und Fahrzeuge: Parameterflächen, modellierte Körper, Kissen, Seile, gemalte Farben, Knochen.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { quality } from './gfx.js';
import { clamp, lerp, noise, TAU } from './util.js';

// Feinheit aller Rundungen je Qualitätsstufe
export const fein = { get q() { return [0.28, 0.58, 0.74, 1][quality.level] ?? 1; } };
const seg = (n, min) => Math.max(min, Math.round(n * fein.q));
const cache = new Map();
export const merk = (key, f) => { key += fein.q; if (!cache.has(key)) cache.set(key, f()); return cache.get(key); };

// ---- Farbe: linear gerechnet, Hex-Werte einmal umgewandelt
const cols = {}, _c = new THREE.Color();
export const F = hex => cols[hex] ||= _c.set(hex).toArray();
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const verlauf = (a, b, y0, y1) => { a = F(a); b = F(b); return (x, y) => mix(a, b, st(y0, y1, y)); };

// ---- Parameterfläche. u läuft rundum (u=0 bei +z, dann +x), v von unten nach oben, Normale zeigt nach außen
export function surf(nu, nv, fn, { offen = false, norm = null, flip = false } = {}) {
  nu = seg(nu, 6); nv = seg(nv, 2);
  const W = nu + 1, n = W * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), I = [], o = [0, 0, 0], s = flip ? -1 : 1;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const p = fn(i / nu, j / nv, o) || o; P[k * 3] = p[0]; P[k * 3 + 1] = p[1]; P[k * 3 + 2] = p[2]; T[k * 2] = i / nu; T[k * 2 + 1] = j / nv; }
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    let x, y, z; if (norm) [x, y, z] = norm(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); else {
      const i0 = offen ? Math.max(0, i - 1) : i ? i - 1 : nu - 1, i1 = offen ? Math.min(nu, i + 1) : i < nu ? i + 1 : 1, nr = (jj) => {
        const a = (jj * W + i0) * 3, b = (jj * W + i1) * 3, c = (Math.max(0, jj - 1) * W + i) * 3, d = (Math.min(nv, jj + 1) * W + i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
        return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
      [x, y, z] = nr(j); if (x * x + y * y + z * z < 1e-14) { // Pol: Mittel der Nachbarreihe
        x = y = z = 0; const jj = j ? j - 1 : 1; let A = 0, mx = 0, my = 0, mz = 0; for (let q = 0; q < nu; q++) { const a = (jj * W + (q ? q - 1 : nu - 1)) * 3, b = (jj * W + q + 1) * 3, c = (Math.max(0, jj - 1) * W + q) * 3, d = (Math.min(nv, jj + 1) * W + q) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, e = (jj * W + q) * 3; x += X; y += Y; z += Z; A += Math.hypot(X, Y, Z); mx += P[e] / nu; my += P[e + 1] / nu; mz += P[e + 2] / nu; }
        if (Math.hypot(x, y, z) < A * 0.3) { x = (P[k * 3] - mx) * s; y = (P[k * 3 + 1] - my) * s; z = (P[k * 3 + 2] - mz) * s; if (!(x || y || z)) y = 1; } // stumpfes Ende: weg vom Nachbarring
      } x *= s; y *= s; z *= s; }
    const l = Math.hypot(x, y, z) || 1; N[k * 3] = x / l; N[k * 3 + 1] = y / l; N[k * 3 + 2] = z / l;
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(I); return g;
}

// ---- Modellieren mit Abstandsfunktionen
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = x / rx, b = y / ry, c = z / rz, k = Math.sqrt(a * a + b * b + c * c), a2 = a / rx, b2 = b / ry, c2 = c / rz; return k < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const kapsel = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const vx = bx - ax, vy = by - ay, vz = bz - az, t = clamp(((x - ax) * vx + (y - ay) * vy + (z - az) * vz) / (vx * vx + vy * vy + vz * vz), 0, 1); return Math.hypot(x - ax - vx * t, y - ay - vy * t, z - az - vz * t) - lerp(ra, rb, t); };
const grad = f => (x, y, z) => { const e = 0.004; return [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]; };
export function strahl(f, x, y, z, dx, dy, dz, n = 28) { for (let i = 0; i < n; i++) { const d = f(x, y, z); x += dx * d; y += dy * d; z += dz * d; if (d < 0.0005) break; } return [x, y, z]; }
// Körper aus Abstandsfunktion f, von außen auf c hin abgetastet
export const sculpt = (f, nu, nv, [cx, cy, cz], R) => surf(nu, nv, (u, v) => { const a = u * TAU, b = v * Math.PI, dx = Math.sin(b) * Math.sin(a), dy = -Math.cos(b), dz = Math.sin(b) * Math.cos(a); return strahl(f, cx + dx * R, cy + dy * R, cz + dz * R, -dx, -dy, -dz); }, { norm: grad(f) });

// ---- Verformen: Punkte durch m schicken, Normalen über die Ableitung mitnehmen
export function form(g, m) {
  const p = g.attributes.position, q = g.attributes.normal, e = 0.002;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = m(x, y, z).slice(), a = m(x + e, y, z).map((v, k) => v - o[k]), b = m(x, y + e, z).map((v, k) => v - o[k]), c = m(x, y, z + e).map((v, k) => v - o[k]), nx = q.getX(i), ny = q.getY(i), nz = q.getZ(i);
    const X = (b[1] * c[2] - b[2] * c[1]) * nx + (c[1] * a[2] - c[2] * a[1]) * ny + (a[1] * b[2] - a[2] * b[1]) * nz, Y = (b[2] * c[0] - b[0] * c[2]) * nx + (c[2] * a[0] - c[0] * a[2]) * ny + (a[2] * b[0] - a[0] * b[2]) * nz, Z = (b[0] * c[1] - b[1] * c[0]) * nx + (c[0] * a[1] - c[1] * a[0]) * ny + (a[0] * b[1] - a[1] * b[0]) * nz, l = Math.hypot(X, Y, Z) || 1;
    p.setXYZ(i, o[0], o[1], o[2]); q.setXYZ(i, X / l, Y / l, Z / l);
  }
  return g;
}
// Kissen: Quader mit runden Kanten und gewölbten Flächen (b = Wölbung, n = Teilung je Fläche)
export function kis(w, h, d, r = 0.1, b = 0.08, n = clamp(Math.round(4 + Math.max(w, h, d) * 7), 4, 10)) {
  n = seg(n, 3); const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, q = g.attributes.normal, t = v => v * lerp(1, 1.5 - 0.5 * v * v, 0.55), a = [0, 0, 0], m = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { a[0] = t(p.getX(i)) * H[0]; a[1] = t(p.getY(i)) * H[1]; a[2] = t(p.getZ(i)) * H[2]; let l = 0; for (let k = 0; k < 3; k++) { m[k] = clamp(a[k], r - H[k], H[k] - r); a[k] -= m[k]; l += a[k] * a[k]; } l = Math.sqrt(l) || 1; p.setXYZ(i, m[0] + a[0] / l * r, m[1] + a[1] / l * r, m[2] + a[2] / l * r); q.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  if (b) form(g, (x, y, z) => { const X = 1 - (x / H[0]) ** 2, Y = 1 - (y / H[1]) ** 2, Z = 1 - (z / H[2]) ** 2, k = Math.min(H[0], H[1], H[2]) * b * 2; return [x + x / H[0] * k * Y * Z, y + y / H[1] * k * X * Z, z + z / H[2] * k * X * Y]; });
  return g;
}
// Seil, Locke, Schwanz: Schlauch entlang pts, Radius rf(t), Querschnitt sx × sy, Enden geschlossen
export function seil(pts, rf, nu = 14, nv = 28, { sx = 1, sy = 1, zu = false, up = [0, 1, 0] } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), zu, 'centripetal'), R = typeof rf === 'function' ? rf : () => rf, m = seg(nv, 3), S = [], U = new THREE.Vector3(...up);
  const da = !zu && m > 2 && R(0, 0) > 1e-3 ? 1 : 0, db = !zu && m > 2 && R(1, 0) > 1e-3 ? 1 : 0, T = j => clamp((j - da) / (m - da - db), 0, 1); // stumpfe Enden: erst der Deckel, dann der Schlauch
  for (let j = 0; j <= m; j++) { const t = T(j), p = c.getPointAt(t), d = c.getTangentAt(t), a = new THREE.Vector3(); if (j && !zu) a.copy(S[j - 1][1]).addScaledVector(d, -S[j - 1][1].dot(d)); else if (a.crossVectors(U, d).lengthSq() < 0.05) a.set(1, 0, 0).addScaledVector(d, -d.x); a.normalize(); S.push([p, a, new THREE.Vector3().crossVectors(d, a), d]); }
  return surf(nu, nv, (u, v) => { const j = Math.round(v * m), [p, a, b] = S[j], w = u * TAU, r = !zu && (j === 0 || j === m) ? 0 : R(T(j), u), x = Math.sin(w) * r * sx, y = -Math.cos(w) * r * sy; return [p.x + a.x * x + b.x * y, p.y + a.y * x + b.y * y, p.z + a.z * x + b.z * y]; });
}
// Drehkörper aus weicher Kontur [[r, y], …] von unten nach oben
export function dreh(pts, nu = 40, nv = 24, k = null) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal');
  return surf(nu, nv, (u, v) => { const p = c.getPoint(v), a = u * TAU, r = Math.max(0, p.x) * (k ? k(a, v) : 1); return [Math.sin(a) * r, p.y, Math.cos(a) * r]; });
}
export const kugel = (r, a = 32, b = 22) => new THREE.SphereGeometry(r, seg(a, 8), seg(b, 6));
export const reif = (r, t, arc = TAU, a = 48, b = 12) => new THREE.TorusGeometry(r, t, seg(b, 6), seg(a, 10), arc);
export const rolle = (r, h, k = 0.05, r2 = r, nu = 32) => dreh([[0, -h / 2], [r * 0.6, -h / 2], [r - k, -h / 2], [r - k * 0.3, -h / 2 + k * 0.3], [r, -h / 2 + k], [r2, h / 2 - k], [r2 - k * 0.3, h / 2 - k * 0.3], [r2 - k, h / 2], [r2 * 0.6, h / 2], [0, h / 2]], nu, 20);
export const stab = (a, b, r, r2 = r, nu = 12) => seil([a, b], t => lerp(r, r2, t), nu, 6);
// Gewölbter Flicken auf einer Fläche: at(s, t, off) mit s, t in -1..1
export const flick = (at, h, eck = 5, nu = 44, nv = 7) => surf(nu, nv, (u, v) => { const a = u * TAU, r = 1 - v, e = 2 / eck, sx = Math.sin(a), cx = Math.cos(a); return at(Math.sign(sx) * Math.abs(sx) ** e * r, -Math.sign(cx) * Math.abs(cx) ** e * r, h * (1 - (1 - v) ** 7) - 0.012 * (1 - v) ** 12); });

// ---- Bausatz: wie Geo, aber die Farbe darf eine Funktion (x, y, z, u, v) → [r, g, b] sein (Koordinaten des Bauteils)
export class Fig extends Geo {
  add(geo, col, o) {
    if (typeof col !== 'function') return super.add(geo, col, o);
    super.add(geo, '#fff', o); const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, t = g.attributes.uv, q = this.parts[this.parts.length - 1].col;
    for (let i = 0; i < p.count; i++) { const c = col(p.getX(i), p.getY(i), p.getZ(i), t ? t.getX(i) : 0, t ? t.getY(i) : 0); q[i * 3] = c[0]; q[i * 3 + 1] = c[1]; q[i * 3 + 2] = c[2]; }
    return this;
  }
  each(l, f) { l.forEach((a, i) => f(this, a, i)); return this; }
}
// Bausatz mit Knochen: Option b nennt den Knochen oder liefert [Name, Gewicht, …] je Punkt
export class Rig extends Fig {
  constructor(bones) { super(); this.nr = Object.fromEntries(Object.keys(bones).map((k, i) => [k, i])); this.w = []; }
  add(geo, col, o = {}) { super.add(geo, col, o); this.w.push(o.b || 'bd'); return this; }
  build() {
    const g = super.build(), n = g.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); let k = 0;
    this.parts.forEach((p, i) => { const b = this.w[i], q = p.pos; for (let j = 0; j < q.length; j += 3, k += 4) { if (typeof b === 'string') { I[k] = this.nr[b]; W[k] = 1; continue; } const l = b(q[j], q[j + 1], q[j + 2]); let s = 0; for (let e = 0; e < l.length && e < 8; e += 2) { I[k + e / 2] = this.nr[l[e]]; W[k + e / 2] = l[e + 1]; s += l[e + 1]; } for (let e = 0; e < 4; e++) W[k + e] /= s || 1; } });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
  }
}
export { noise };
