// Feine Grundformen für Fundstücke, Bauten und Maschinen: geschwungene Stränge, gerundete Profile, Tücher, Zahnräder.
// Bau setzt sie zu einem indizierten Mesh zusammen und malt Kontaktschatten und Verläufe in die Vertexfarben.
import * as THREE from 'three';
import { noise, TAU } from './util.js';

let D = 2; // Feinheit: 0 für Stufe 0 (Handy), sonst voll
export const detail = d => { if (d !== undefined) D = d; return D; };
export const fein = (d, f) => { const a = D; D = d; try { return f(); } finally { D = a; } };
const kante = k => D ? k : k > 1 ? Math.max(1, Math.round(k * 0.5)) : 0; // Kantenrundung, auf Stufe 0 bei Kleinteilen scharf
export const q = (n, min = 3) => D ? n : Math.max(min, Math.round(n * 0.5));

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const misch = (a, b, t) => a + (b - a) * t;

class Netz {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  // rows[j][i] sind Punkte. zu: in u geschlossen, zv: in v geschlossen. Normalen aus den Nachbarn, damit Rundungen weich bleiben
  gitter(rows, { zu = false, zv = false, kehr = false, us, vs } = {}) {
    const nv = rows.length, nu = rows[0].length, o = this.p.length / 3, R = j => rows[zv ? (j + nv) % nv : Math.min(nv - 1, Math.max(0, j))], cj = zv ? nv + 1 : nv, ci = zu ? nu + 1 : nu;
    const du = (j, i) => { const r = R(j); return zu ? sub(r[(i + 1) % nu], r[(i - 1 + nu) % nu]) : sub(r[Math.min(nu - 1, i + 1)], r[Math.max(0, i - 1)]); };
    for (let j = 0; j < cj; j++) for (let i = 0; i < ci; i++) {
      const jj = j % nv, ii = i % nu, P = rows[jj][ii]; let a = du(jj, ii); const b = sub(R(jj + 1)[ii], R(jj - 1)[ii]);
      if (dot(a, a) < 1e-9) a = du(jj ? jj - 1 : 1, ii);
      let n = cross(a, b); if (dot(n, n) < 1e-14) n = cross(a, sub(P, rows[jj ? Math.max(0, jj - 2) : Math.min(nv - 1, 2)][ii])); n = norm(n); if (kehr) n = [-n[0], -n[1], -n[2]];
      this.p.push(...P); this.n.push(...n); this.u.push(us ? us[ii] : i / (ci - 1), vs ? vs[jj] : j / (cj - 1));
      if (i < ci - 1 && j < cj - 1) { const k = o + j * ci + i; kehr ? this.i.push(k, k + ci + 1, k + 1, k, k + ci, k + ci + 1) : this.i.push(k, k + 1, k + ci + 1, k, k + ci + 1, k + ci); }
    }
    return this;
  }
  scheibe(ring, n, kehr) { // flacher Deckel; uv.y 2 am Rand, 3 in der Mitte
    const o = this.p.length / 3, m = [0, 0, 0]; for (const r of ring) for (let k = 0; k < 3; k++) m[k] += r[k] / ring.length;
    ring.forEach((r, i) => { this.p.push(...r); this.n.push(...n); this.u.push(i / ring.length, 2); }); this.p.push(...m); this.n.push(...n); this.u.push(0, 3);
    for (let i = 0; i < ring.length; i++) { const a = o + i, b = o + (i + 1) % ring.length, c = o + ring.length; kehr ? this.i.push(b, a, c) : this.i.push(a, b, c); }
    return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}

export const netz = (rows, o) => new Netz().gitter(rows, o).geo(); // fertiges Punktgitter als Fläche
export function platte(pts, d, f = 0.03) { // Umriss in xy (gegen den Uhrzeigersinn), Dicke d, Fase f
  const n = pts.length, nr = pts.map((p, i) => { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }), L = (e, z) => pts.map((p, i) => [p[0] - nr[i][0] * e, p[1] - nr[i][1] * e, z]), h = d / 2;
  const N = new Netz(), K = q(2, 1), r = []; for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2; r.push(L(f * (1 - Math.sin(a)), -h + f * (1 - Math.cos(a)))); } for (let k = K; k >= 0; k--) { const a = k / K * Math.PI / 2; r.push(L(f * (1 - Math.sin(a)), h - f * (1 - Math.cos(a)))); }
  N.gitter(r, { zu: true }); return N.scheibe(r[0], [0, 0, -1], true).scheibe(r[r.length - 1], [0, 0, 1]).geo();
}
export const bogen = (w, h, r = w / 2, k = 6) => { k = q(k, 3); const p = [[-w / 2, 0], [w / 2, 0], [w / 2, h - r]]; for (let i = 1; i < k * 2; i++) { const a = i / (k * 2) * Math.PI; p.push([Math.cos(a) * w / 2, h - r + Math.sin(a) * r]); } p.push([-w / 2, h - r]); return p; }; // Tür- und Fensterumriss

// ---- Profile und Kurven
export function rr(w, h, r = 0.03, k = 2) { // gerundetes Rechteck als Querschnitt
  k = kante(k); if (!k) return [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]]; r = Math.min(r, w * 0.49, h * 0.49); const out = [];
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([x, y, d]) => { for (let i = 0; i <= k; i++) { const a = (d + i / k) * Math.PI / 2; out.push([x * (w / 2 - r) + Math.cos(a) * r, y * (h / 2 - r) + Math.sin(a) * r]); } }); return out;
}
const kreis = n => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU), Math.sin(i / n * TAU)]);
const lauf = (r, t) => { if (typeof r === 'function') return r(t); if (!Array.isArray(r)) return r; const x = Math.min(0.99999, Math.max(0, t)) * (r.length - 1), i = x | 0, f = x - i; return misch(r[i], r[i + 1], f * f * (3 - 2 * f) * 0.5 + f * 0.5); };
// Strang entlang einer Kurve. r Zahl, Liste oder Funktion; o: n Stücke, rs Ecken, profil Querschnitt, oben feste Achse, ende 'rund'|'flach'|'offen', riffel(u,t)
export function strang(pts, r = 0.1, o = {}) {
  const v = pts.map(p => new THREE.Vector3(...p)), c = v.length > 2 ? new THREE.CatmullRomCurve3(v, !!o.ring, 'centripetal') : new THREE.LineCurve3(v[0], v[1]);
  const n = v.length > 2 ? q(o.n ?? (v.length - 1) * 4, 2) : Math.max(1, q(o.n ?? 1, 1)), prof = o.profil || kreis(q(o.rs ?? 8, 4)), ende = o.ring ? 'offen' : o.ende || (o.profil ? 'flach' : 'rund');
  const N = new Netz(), rows = [], vs = []; let up = o.oben ? [...o.oben] : null, T;
  const ring = (P, S, B, sx, sy, t) => prof.map(([a, b], i) => { const f = o.riffel ? o.riffel(i / prof.length, t) : 1, x = a * sx * f, y = b * sy * f; return [P.x + S[0] * x + B[0] * y, P.y + S[1] * x + B[1] * y, P.z + S[2] * x + B[2] * y]; });
  let hx = 0, hy = 0; for (const [a, b] of prof) { hx = Math.max(hx, Math.abs(a)); hy = Math.max(hy, Math.abs(b)); }
  const m = o.ring ? n : n + 1, fr = [];
  for (let i = 0; i < m; i++) {
    const t = i / n, P = c.getPoint(t), tv = c.getTangent(t); T = [tv.x, tv.y, tv.z]; if (!up) up = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let B = norm(sub(up, T.map(x => x * dot(up, T)))); if (!o.oben) up = B; const S = norm(cross(B, T)); // S quer, B oben, T voraus
    const w = lauf(r, t), tw = o.dreh ? o.dreh * t : 0; let s = S, b = B; if (tw) { const ca = Math.cos(tw), sa = Math.sin(tw); s = S.map((x, k) => x * ca + B[k] * sa); b = S.map((x, k) => -x * sa + B[k] * ca); }
    fr.push([P, s, b, T, w, t]);
  }
  const kap = (f, dir) => { // Ringe für das Ende, von außen nach innen
    const [P, S, B, T, w, t] = f, L = []; if (ende === 'rund') { const K = q(o.kr ?? 3, 2); for (let k = 1; k <= K; k++) { const a = k / K * Math.PI / 2, d = Math.sin(a) * w * (o.spitz ?? 1) * Math.min(hx, hy) * dir, z = Math.max(0.0001, Math.cos(a)); L.push(ring(P.clone().add(new THREE.Vector3(T[0] * d, T[1] * d, T[2] * d)), S, B, w * z, w * z, t)); } }
    else if (ende === 'flach') { const e = Math.min(o.fase ?? 0.025, hx * w * 0.4, hy * w * 0.4), d = e * dir; L.push(ring(P.clone().add(new THREE.Vector3(T[0] * d, T[1] * d, T[2] * d)), S, B, w - e / hx, w - e / hy, t)); } return L; };
  const a = kap(fr[0], -1).reverse(), b = kap(fr[m - 1], 1);
  a.forEach(x => { rows.push(x); vs.push(0); }); fr.forEach(f => { rows.push(ring(f[0], f[1], f[2], f[4], f[4], f[5])); vs.push(f[5]); }); b.forEach(x => { rows.push(x); vs.push(1); });
  N.gitter(rows, { zu: true, zv: !!o.ring, vs });
  if (ende === 'flach') { N.scheibe(rows[0], fr[0][3].map(x => -x), true); N.scheibe(rows[rows.length - 1], fr[m - 1][3]); }
  const g = N.geo(); g.userData.strang = { l: c.getLength(), r: lauf(r, 0.5) * Math.max(hx, hy) }; return g;
}
// Brett oder Balken von a nach b, Breite w, Dicke h
export const latte = (a, b, w, h, o = {}) => strang(o.mitte ? [a, ...o.mitte, b] : [a, b], 1, { profil: rr(w, h, o.r ?? Math.min(w, h) * 0.3, o.k ?? 1), oben: [0, 1, 0], n: o.n, fase: o.fase, ...o });
// Drehkörper mit gerundeten Kanten: Punkte [Radius, Höhe, Rundung]
export function dreh(pts, seg = 24, o = {}) {
  seg = q(seg, 8); const L = [], K = q(o.k ?? 3, 1);
  pts.forEach((p, i) => {
    const f = p[2] || 0, A = pts[i - 1], B = pts[i + 1]; if (!f || !A || !B) { L.push([p[0], p[1]]); return; }
    const a = [A[0] - p[0], A[1] - p[1]], b = [B[0] - p[0], B[1] - p[1]], la = Math.hypot(...a), lb = Math.hypot(...b), d = Math.min(f, la * 0.49, lb * 0.49), P = [p[0] + a[0] / la * d, p[1] + a[1] / la * d], Q = [p[0] + b[0] / lb * d, p[1] + b[1] / lb * d];
    for (let k = 0; k <= K; k++) { const t = k / K, s = 1 - t; L.push([s * s * P[0] + 2 * s * t * p[0] + t * t * Q[0], s * s * P[1] + 2 * s * t * p[1] + t * t * Q[1]]); }
  });
  let len = 0; const vs = L.map((p, i) => len += i ? Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0).map(x => x / len), bog = o.bogen ?? TAU, voll = bog === TAU, S = voll ? seg : seg + 1, f = o.form;
  return new Netz().gitter(L.map(([r, y], j) => Array.from({ length: S }, (_, i) => { const a = i / seg * bog + (o.ab || 0), k = f ? f(i / seg, vs[j]) : 1; return [Math.cos(a) * r * k, y, -Math.sin(a) * r * k]; })), { zu: voll, vs }).geo();
}
export const rolle = (r, h, b = 0.04, seg = 20, r2 = r) => dreh([[0, -h / 2], [r, -h / 2, b], [r2, h / 2, b], [0, h / 2]], seg, { k: 2 }); // Zylinder mit runden Kanten, mittig
export const ring = (r, t, seg = 24, rs = 7, bogen) => new THREE.TorusGeometry(r, t, q(rs, 4), q(seg, 8), bogen);
export const kugel = (r, a = 16, b = 11) => new THREE.SphereGeometry(r, q(a, 6), q(b, 4));
export const kuppel = (r, a = 20, b = 7) => new THREE.SphereGeometry(r, q(a, 8), q(b, 3), 0, TAU, 0, Math.PI / 2);
// Fläche f(u,v) → Punkt. zwei: Rückseite dazu, Abstand d
export function flaeche(f, nu, nv, o = {}) {
  nu = q(nu, o.min || 2); nv = q(nv, 1); const N = new Netz(), rows = []; for (let j = 0; j <= nv; j++) rows.push(Array.from({ length: o.zu ? nu : nu + 1 }, (_, i) => f(i / nu, j / nv)));
  N.gitter(rows, { zu: o.zu, kehr: o.kehr }); if (!o.zwei) return N.geo();
  const w = rows[0].length, ci = o.zu ? w + 1 : w; N.gitter(rows.map((r, j) => r.map((p, i) => { const k = (j * ci + i) * 3; return [p[0] - N.n[k] * o.zwei, p[1] - N.n[k + 1] * o.zwei, p[2] - N.n[k + 2] * o.zwei]; })), { zu: o.zu, kehr: !o.kehr });
  if (o.rand) { // Kante schließen
    const F = N.p, n = rows.length * ci, at = k => [F[k * 3], F[k * 3 + 1], F[k * 3 + 2]], e = []; for (let i = 0; i < ci; i++) e.push(i); if (!o.zu) for (let j = 1; j < rows.length; j++) e.push(j * ci + ci - 1);
    if (!o.zu) { for (let i = ci - 2; i >= 0; i--) e.push((rows.length - 1) * ci + i); for (let j = rows.length - 2; j > 0; j--) e.push(j * ci); N.gitter([e.map(at), e.map(k => at(k + n))], { zu: true, kehr: !o.kehr }); }
    else for (const j of [0, rows.length - 1]) { const l = Array.from({ length: w }, (_, i) => j * ci + i); N.gitter([l.map(at), l.map(k => at(k + n))], { zu: true, kehr: !o.kehr === !j }); }
  }
  return N.geo();
}
// Kiste mit runden Kanten, optional bauchig (bauch), oben schmaler (oben)
export function kiste(w, h, d, r = 0.08, o = {}) {
  const k = kante(o.k ?? 2), nx = q(o.nx ?? 1, 1), P = rr(w, d, r, o.k ?? 2), y = [], f = k ? Math.min(r, h * 0.49) : 0, N = q(o.n ?? 1, 1), pts = [];
  for (let i = 0; i < P.length; i++) { pts.push(P[i]); const Q = P[(i + 1) % P.length]; if (Math.hypot(Q[0] - P[i][0], Q[1] - P[i][1]) > r * 1.2) for (let a = 1; a < nx; a++) pts.push([misch(P[i][0], Q[0], a / nx), misch(P[i][1], Q[1], a / nx)]); }
  for (let i = 0; i <= k; i++) { const a = i / (k || 1) * Math.PI / 2; y.push([-h / 2 + f - Math.cos(a) * f, f - Math.sin(a) * f]); } for (let i = 1; i < N; i++) y.push([misch(-h / 2 + f, h / 2 - f, i / N), 0]); for (let i = 0; i <= k; i++) { const a = i / (k || 1) * Math.PI / 2; y.push([h / 2 - f + Math.sin(a) * f, f - Math.cos(a) * f]); }
  const rows = y.map(([yy, e]) => { const t = yy / h + 0.5, s = misch(1, o.oben ?? 1, t) * (1 + (o.bauch || 0) * Math.sin(t * Math.PI)); return pts.map(([a, b]) => [(a - Math.sign(a) * Math.min(e, Math.abs(a))) * s, yy, -(b - Math.sign(b) * Math.min(e, Math.abs(b))) * s]); });
  return new Netz().gitter(rows, { zu: true }).scheibe(rows[0], [0, -1, 0], true).scheibe(rows[rows.length - 1], [0, 1, 0]).geo();
}
// Zahnrad in der xy-Ebene: Außenradius r, z Zähne, t Zahntiefe, d Dicke, i Innenradius
export function zahn(r, z, t, d, i, o = {}) {
  const per = D ? [0, 0.3, 0.38, 0.46, 0.54, 0.84, 0.92, 1] : [0, 0.34, 0.5, 0.84], hoe = D ? [0, 0, 0.35, 0.9, 1, 1, 0.65, 0.1] : [0, 0, 1, 1], f = o.f ?? 0.03, rows = []; if (D) { per.pop(); hoe.pop(); }
  const prof = D ? [[0, -1, f, 0], [0, -1, 0, f], [0, 1, 0, -f], [0, 1, f, 0], [1, 1, -f, 0], [1, 1, 0, -f], [1, -1, 0, f], [1, -1, -f, 0]] : [[0, -1, 0, 0], [0, 1, 0, 0], [1, 1, 0, 0], [1, -1, 0, 0]];
  for (let a = 0; a < z; a++) for (let k = 0; k < per.length; k++) { const w = (a + per[k]) / z * TAU, R = r - t + t * hoe[k]; rows.push(prof.map(([s, y, dr, dz]) => { const q = (s ? R : i) + dr; return [Math.cos(w) * q, Math.sin(w) * q, y * d / 2 + dz]; })); }
  return new Netz().gitter(rows, { zu: true, zv: true, kehr: o.kehr }).geo();
}
export function kristall(r, h, sp, n = 6, f = 0.16) { // Prisma mit Spitze, schmale Kanten, harte Facetten. uv.x 1 auf den Kanten
  const p = [], u = [], ri = (y, s, sx = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.floor(i / 2) + (i % 2 ? f : -f) + 0.5) / n * TAU; return [Math.cos(a) * r * s + sx, y, -Math.sin(a) * r * s]; }), L = [ri(0, 0.8), ri((h - sp) * 0.55, 1), ri(h - sp, 0.94), ri(h, 0.05, r * 0.15)];
  for (let j = 0; j < 3; j++) for (let i = 0; i < n * 2; i++) { const e = i % 2 ? 0 : 1, a = L[j][i], b = L[j][(i + 1) % (n * 2)], c = L[j + 1][(i + 1) % (n * 2)], d = L[j + 1][i]; for (const x of [a, b, c, a, c, d]) { p.push(...x); u.push(e, x[1] / h); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g;
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3();
export function biege(g, f) { // Form verbiegen, Normalen gehen mit
  const P = g.attributes.position, N = g.attributes.normal, e = 1e-3;
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)], n = [N.getX(i), N.getY(i), N.getZ(i)], a = norm(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), b = cross(n, a), o = f(...p), at = t => f(p[0] + t[0] * e, p[1] + t[1] * e, p[2] + t[2] * e), m = norm(cross(sub(at(a), o), sub(at(b), o)));
    P.setXYZ(i, ...o); N.setXYZ(i, ...m);
  }
  return g;
}
export const stein = (r, amp, seed, sx = 1, sy = 1, sz = 1, a = 16, b = 11) => { // weich gewellte Kugel
  const k = (x, y, z) => { const m = 1 + amp * (noise(x / r * 1.2 + seed, y / r * 1.2 + z / r * 0.9 + seed * 2) + 0.35 * noise(z / r * 2.2 + seed, x / r * 2)); return [x * m * sx, y * m * sy, z * m * sz]; }; return biege(kugel(r, a, b), k);
};

// ---- Farben
const _c = new THREE.Color(), _h = {};
export const ton = (c, h = 0, s = 0, l = 0) => { const k = new THREE.Color(c); k.getHSL(_h); return k.setHSL((_h.h + h + 1) % 1, Math.min(1, Math.max(0, _h.s + s)), Math.min(1, Math.max(0, _h.l + l))); };
export const mix = (a, b, t) => new THREE.Color(a).lerp(_c.set(b), Math.min(1, Math.max(0, t)));
const cc = new Map(); export const F = h => { let c = cc.get(h); if (!c) cc.set(h, c = new THREE.Color(h)); return c; }; // Farbe einmal umrechnen
export const stufe = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- Zusammensetzen
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _nm = new THREE.Matrix3(), _a = new THREE.Color(), _b = new THREE.Color(), _k = new THREE.Color();
const RI = Array.from({ length: 20 }, (_, i) => { const y = 1 - (i + 0.5) / 10, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
// Musterkoordinaten für das Material (siehe local in geo.js): Stränge laufen der Kurve nach, alles andere an der längsten Seite
function muster(g, s, part) {
  const P = g.attributes.position, U = g.attributes.uv, n = P.count, out = new Float32Array(n * 3), h = k => { const v = Math.sin(part * 12.9898 + k * 78.233) * 43758.5453; return part ? (v - Math.floor(v)) * 7 : 0; }, v = [h(1), h(2), h(3)], S = g.userData.strang;
  if (S && U && S.l > S.r * 2) { for (let i = 0; i < n; i++) { const a = U.getX(i) * TAU, d = U.getY(i) > 1.5; if (d) { out[i * 3] = P.getX(i) + v[0]; out[i * 3 + 1] = P.getY(i) + v[1]; out[i * 3 + 2] = P.getZ(i) + v[2]; } else { out[i * 3] = Math.cos(a) * S.r * s[0] + v[0]; out[i * 3 + 1] = U.getY(i) * S.l * s[1] + v[1]; out[i * 3 + 2] = Math.sin(a) * S.r * s[0] + v[2]; } } return out; }
  g.computeBoundingBox(); const b = g.boundingBox, c = ['x', 'y', 'z'].map((k, i) => ({ i, l: (b.max[k] - b.min[k]) * Math.abs(s[i]), m: (b.max[k] + b.min[k]) / 2 })), e = [...c].sort((a, d) => d.l - a.l), Y = e[0].l > e[1].l * 1.15 ? e[0] : c[1], [X, Z] = e.filter(a => a !== Y), a = P.array;
  for (let i = 0; i < n; i++) [X, Y, Z].forEach((A, k) => { out[i * 3 + k] = (a[i * 3 + A.i] - A.m) * s[A.i] + v[k]; });
  return out;
}
export class Bau {
  constructor() { this.l = []; this.nv = 0; this.ni = 0; }
  // Wie Geo.add, dazu mal(farbe, x, y, z, u, v, ny): bemalt Punkte in der Form selbst, Rückgabe einer Zahl setzt das Leuchten
  add(g, color, o = {}) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    _m.compose(_p.set(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))), _n.set(...s)); if (o.m) _m.premultiply(o.m); _nm.getNormalMatrix(_m);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n).fill(o.glow || 0), dir = _m.determinant() < 0;
    let y0 = 1e9, y1 = -1e9; if (o.top) for (let i = 0; i < n; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    _a.set(color); if (o.top) _b.set(o.top);
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); _k.copy(_a); if (o.top) _k.lerp(_b, (y - y0) / Math.max(1e-4, y1 - y0));
      if (o.mal) { const w = o.mal(_k, x, y, z, U ? U.getX(i) : 0, U ? U.getY(i) : 0, N.getY(i)); if (typeof w === 'number') glow[i] = w; }
      _p.set(x, y, z).applyMatrix4(_m).toArray(pos, i * 3); _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize().toArray(nor, i * 3); col[i * 3] = _k.r; col[i * 3 + 1] = _k.g; col[i * 3 + 2] = _k.b;
    }
    const idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i); if (dir) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
    this.l.push({ pos, nor, col, glow, idx, loc: muster(g, s, o.k === 6 ? 0 : this.l.length + 1), k: o.k || 0 }); this.nv += n; this.ni += idx.length; return this;
  }
  tu(f) { f(this); return this; }
  // zelle Rastergröße der Kontaktschatten (0 aus), weit Reichweite, stark Stärke, boden Höhe des Bodens
  build({ zelle = 0.16, weit = 1.4, stark = 0.9, boden = 0, fuss = 1.2 } = {}) {
    const n = this.nv, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n), surf = new Float32Array(n), loc = new Float32Array(n * 3), idx = n > 65535 ? new Uint32Array(this.ni) : new Uint16Array(this.ni);
    let o = 0, k = 0; for (const p of this.l) { pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); col.set(p.col, o * 3); glow.set(p.glow, o); loc.set(p.loc, o * 3); surf.fill(p.k, o, o + p.glow.length); for (const i of p.idx) idx[k++] = i + o; o += p.glow.length; }
    if (zelle) schatten(pos, nor, col, glow, idx, zelle, weit, stark, boden, fuss);
    const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('glow', glow, 1); A('surf', surf, 1); A('loc', loc, 3); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.l = null; return g;
  }
}
export const N = () => new Bau();
function schatten(pos, nor, col, glow, idx, c, weit, stark, boden, fuss) { // Verdeckung im groben Raster, kühl violett eingefärbt
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const a = i % 3; if (pos[i] < lo[a]) lo[a] = pos[i]; if (pos[i] > hi[a]) hi[a] = pos[i]; }
  lo[1] = Math.max(lo[1], boden - c * 2); const S = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / c) + 3), G = new Uint8Array(S[0] * S[1] * S[2]), at = (x, y, z) => { const i = (x - lo[0]) / c + 1 | 0, j = (y - lo[1]) / c + 1 | 0, k = (z - lo[2]) / c + 1 | 0; return i < 0 || j < 0 || k < 0 || i >= S[0] || j >= S[1] || k >= S[2] ? -1 : (i * S[1] + j) * S[2] + k; };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, d = idx[t + 2] * 3, l = Math.max(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[d], pos[a + 1] - pos[d + 1], pos[a + 2] - pos[d + 2])), n = Math.min(60, Math.ceil(l / c * 1.2));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const f = u / n, g = v / n, h = 1 - f - g, k = at(pos[a] * h + pos[b] * f + pos[d] * g, pos[a + 1] * h + pos[b + 1] * f + pos[d + 1] * g, pos[a + 2] * h + pos[b + 2] * f + pos[d + 2] * g); if (k >= 0) G[k] = 1; }
  }
  const st = 5;
  for (let i = 0; i < glow.length; i++) {
    const i3 = i * 3, x = pos[i3], y = pos[i3 + 1], z = pos[i3 + 2], nx = nor[i3], ny = nor[i3 + 1], nz = nor[i3 + 2]; let hit = 0, sum = 0;
    if (glow[i] < 0.5) for (const [dx, dy, dz] of RI) {
      const w = dx * nx + dy * ny + dz * nz; if (w < 0.12) continue; sum += w;
      for (let s = 0; s < st; s++) { const l = c * 0.7 + weit * (s + 0.4) / st, X = x + nx * c * 1.5 + dx * l, Y = y + ny * c * 1.5 + dy * l, Z = z + nz * c * 1.5 + dz * l; if (Y < boden) { hit += w * 0.55 * (1 - s / st); break; } const k = at(X, Y, Z); if (k >= 0 && G[k]) { hit += w * (1 - s / st * 0.8); break; } }
    }
    const o = sum ? Math.min(1, hit / sum) * stark : 0, f = (1 - stufe(0, fuss, y - boden)) * 0.22 * (glow[i] < 0.5 ? 1 : 0), m = 0.94 + 0.09 * noise(x * 0.9 + 3, z * 0.9 + y * 0.7) + 0.05 * ny;
    col[i3] = Math.min(1, col[i3] * (1 - 0.72 * o) * (1 - f) * m); col[i3 + 1] = Math.min(1, col[i3 + 1] * (1 - 0.76 * o) * (1 - f) * m); col[i3 + 2] = Math.min(1, col[i3 + 2] * (1 - 0.56 * o) * (1 - f * 0.6) * m);
  }
}
