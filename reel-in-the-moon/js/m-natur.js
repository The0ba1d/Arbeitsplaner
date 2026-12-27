// Pflanzen, Steine, Wracks: alles, was die Landschaft füllt.
// Jedes Modell gibt es fein (q = 1) und grob (q = 0), beide aus derselben Zufallsfolge, damit der Wechsel kaum auffällt.
import * as THREE from 'three';
import { K } from './geo.js';
import { rng, noise, clamp, lerp, smooth, TAU } from './util.js';

const { sin, cos, atan2: atan, abs, min, max, pow, sqrt, exp, log, hypot, PI } = Math;

// ---- Farbe: überall lineare Dreier [r, g, b]
const _col = new THREE.Color();
const hex = s => { if (typeof s !== 'string') return s; _col.set(s); return [_col.r, _col.g, _col.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mal = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const verlauf = (...s) => { const c = s.map(hex), n = c.length - 1; return t => { t = clamp(t, 0, 1) * n; const i = min(n - 1, t | 0); return mix(c[i], c[i + 1], t - i); }; };
const KUEHL = [0.5, 0.52, 0.72]; // Schattenfarbe am Boden
const erd = (c, y, h) => { const k = smooth(-0.1 * h, h, y); return [c[0] * lerp(KUEHL[0], 1, k), c[1] * lerp(KUEHL[1], 1, k), c[2] * lerp(KUEHL[2], 1, k)]; };
const n3 = (x, y, z) => noise(x + z * 0.71 + 11, y - z * 0.53) * 0.6 + noise(z * 1.1 - y * 0.37, x * 0.9 + y * 0.61 + 5) * 0.4;

// ---- Flächenbauer: alles besteht aus gekrümmten Gittern mit weichen Normalen und Farbe je Punkt
class Form {
  constructor() { this.P = []; this.N = []; this.C = []; this.L = []; this.S = []; this.I = []; }
  get n() { return this.P.length / 3; }
  // f(u, v) → [x, y, z] auf nu × nv Feldern. zu: in u geschlossen, zwei: von beiden Seiten sichtbar,
  // auf: Normalen nach oben biegen (weiches Laub), innen: nach innen zeigen, weg(u, v): Feld auslassen
  flaeche(nu, nv, f, o = {}) {
    const w = nu + 1, m = w * (nv + 1), p = new Float32Array(m * 3), q = new Float32Array(m * 3), b = this.n;
    for (let j = 0, i = 0; j <= nv; j++) for (let a = 0; a <= nu; a++, i += 3) { const r = f(a / nu, j / nv); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; }
    const tri = []; let vol = 0, up = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < m * 3; i += 3) { cx += p[i]; cy += p[i + 1]; cz += p[i + 2]; } cx /= m; cy /= m; cz /= m;
    const add = (A, B, C) => {
      const a = A * 3, d = B * 3, e = C * 3, ux = p[d] - p[a], uy = p[d + 1] - p[a + 1], uz = p[d + 2] - p[a + 2], vx = p[e] - p[a], vy = p[e + 1] - p[a + 1], vz = p[e + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-16) return;
      for (const i of [a, d, e]) { q[i] += x; q[i + 1] += y; q[i + 2] += z; }
      vol += x * (p[a] - cx) + y * (p[a + 1] - cy) + z * (p[a + 2] - cz); up += y; tri.push(A, B, C);
    };
    for (let j = 0; j < nv; j++) for (let a = 0; a < nu; a++) { if (o.weg?.((a + 0.5) / nu, (j + 0.5) / nv)) continue; const i = j * w + a; if ((a + j) & 1) { add(i, i + 1, i + w); add(i + 1, i + w + 1, i + w); } else { add(i, i + 1, i + w + 1); add(i, i + w + 1, i + w); } }
    let dreh = (o.zwei ? up : vol) < 0; if (o.innen) dreh = !dreh;
    const eins = (i, k) => { for (let c = 0; c < 3; c++) q[i * 3 + c] = q[k * 3 + c] = q[i * 3 + c] + q[k * 3 + c]; };
    if (o.zu) for (let j = 0; j <= nv; j++) eins(j * w, j * w + nu);
    for (const j of [0, nv]) { const s = j * w * 3; if (hypot(p[s] - p[s + 3], p[s + 1] - p[s + 4], p[s + 2] - p[s + 5]) > 1e-6) continue; let x = 0, y = 0, z = 0; for (let a = 0; a < w; a++) { x += q[s + a * 3]; y += q[s + a * 3 + 1]; z += q[s + a * 3 + 2]; } for (let a = 0; a < w; a++) { q[s + a * 3] = x; q[s + a * 3 + 1] = y; q[s + a * 3 + 2] = z; } } // Pol
    const auf = o.auf || 0, sg = dreh ? -1 : 1, g = o.glow || 0;
    for (let i = 0; i < m; i++) {
      let x = q[i * 3] * sg, y = q[i * 3 + 1] * sg, z = q[i * 3 + 2] * sg, l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (auf) { x *= 1 - auf; z *= 1 - auf; y = y * (1 - auf) + auf; l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; }
      const u = (i % w) / nu, v = ((i / w) | 0) / nv, P = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], c = o.col(u, v, P, [x, y, z]);
      this.P.push(P[0], P[1], P[2]); this.N.push(x, y, z); this.C.push(c[0], c[1], c[2]); this.L.push(typeof g === 'function' ? g(u, v, P) : g); this.S.push(o.k || 0);
    }
    for (let i = 0; i < tri.length; i += 3) { const A = b + tri[i], B = b + tri[i + 1], C = b + tri[i + 2]; if (dreh) this.I.push(A, C, B); else this.I.push(A, B, C); if (o.zwei) { if (dreh) this.I.push(A, B, C); else this.I.push(A, C, B); } }
    return this;
  }
  // Schlauch entlang einer Punktkette. r Zahl oder r(t, a), flach staucht den Querschnitt
  rohr(pts, r, o = {}) {
    const seg = o.seg || 10, rs = o.rs || 6, c = kurve(pts), R = typeof r === 'function' ? r : () => r, fl = o.flach || 1, M = [], X = [], Y = [];
    let bx = o.quer?.[0] ?? 0, by = o.quer?.[1] ?? 0, bz = o.quer?.[2] ?? 0;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, a = c(max(0, t - 0.02)), b = c(min(1, t + 0.02)); let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      if (!i && !o.quer) { if (abs(dy) < 0.9) { bx = -dz; bz = dx; } else bx = 1; }
      const k = bx * dx + by * dy + bz * dz; bx -= dx * k; by -= dy * k; bz -= dz * k; const n = hypot(bx, by, bz) || 1; bx /= n; by /= n; bz /= n;
      M.push(c(t)); X.push([bx, by, bz]); Y.push([dy * bz - dz * by, dz * bx - dx * bz, dx * by - dy * bx]);
    }
    const e = o.offen ? 0 : 1, nv = seg + 2 * e;
    const T = v => { const j = Math.round(v * nv) - e; return [clamp(j, 0, seg), e && (j < 0 || j > seg)]; };
    return this.flaeche(rs, nv, (u, v) => { const [i, pol] = T(v), a = u * TAU, d = pol ? 0 : R(i / seg, a), x = cos(a) * d, y = sin(a) * d * fl, m = M[i], A = X[i], B = Y[i]; return [m[0] + A[0] * x + B[0] * y, m[1] + A[1] * x + B[1] * y, m[2] + A[2] * x + B[2] * y]; },
      { ...o, zu: true, col: typeof o.col === 'function' ? (u, v, P, N) => o.col(T(v)[0] / seg, u * TAU, P, N) : (c => () => c)(hex(o.col)), glow: typeof o.glow === 'function' ? (u, v, P) => o.glow(T(v)[0] / seg, P) : o.glow });
  }
  // Kugelartiger Körper: r(x, y, z) Radius in Richtung, s Achsen, p Mitte, bis: Anteil von oben (1 = ganz)
  ball(p, s, o = {}) {
    if (typeof s === 'number') s = [s, s, s]; const r = o.r, cl = hex(o.col), e = o.bis || 1, dr = o.dreh || 0, cd = cos(dr), sd = sin(dr);
    return this.flaeche(o.nu || 10, o.nv || 7, (u, v) => { const a = u * TAU, b = v * PI * e, x = sin(b) * cos(a), y = cos(b), z = sin(b) * sin(a), k = r ? r(x, y, z) : 1, X = x * k * s[0], Y = y * k * s[1]; return [p[0] + X * cd - Y * sd, p[1] + X * sd + Y * cd, p[2] + z * k * s[2]]; }, { ...o, zu: true, col: typeof cl === 'function' ? cl : () => cl });
  }
  // Drehkörper aus [Radius, Höhe]-Punkten; form(a, r, y) verformt ihn
  dreh(pts, o = {}) {
    const c = kurve(pts.map(q => [q[0], q[1], 0])), h = o.hart; const nv = h ? pts.length - 1 : (o.nv || 10);
    return this.flaeche(o.nu || 16, nv, (u, v) => { const q = h ? pts[Math.round(v * nv)] : c(v), a = u * TAU; if (o.form) return o.form(a, max(0, q[0]), q[1], v); const p = o.p || [0, 0, 0]; return [p[0] + cos(a) * max(0, q[0]), p[1] + q[1], p[2] + sin(a) * max(0, q[0])]; }, { ...o, zu: true });
  }
  // Kristallnadel mit harten Flächen
  nadel(p, d, l, r, seiten, c, g0, g1, k = K.glas) {
    const n = hypot(...d); d = d.map(v => v / n); let a = abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const X = norm(kreuz(a, d)), Y = kreuz(d, X), ring = (t, q, w) => { const e = []; for (let i = 0; i < seiten; i++) { const b = i / seiten * TAU + w, z = q * (1 + 0.16 * sin(i * 2.4)); e.push([0, 1, 2].map(j => p[j] + d[j] * t + (X[j] * cos(b) + Y[j] * sin(b)) * z)); } return e; };
    const A = ring(-0.1 * l, r * 0.72, 0), B = ring(l * 0.74, r, 0), T = [0, 1, 2].map(j => p[j] + d[j] * l + X[j] * r * 0.2), v = (P, N, t, h) => { this.P.push(...P); this.N.push(...N); this.C.push(...mal(c(t), h)); this.L.push(lerp(g0, g1, t)); this.S.push(k); };
    for (let i = 0; i < seiten; i++) { const j = (i + 1) % seiten, h = 0.82 + 0.3 * ((i * 7) % 5) / 5; let N = norm(kreuz(minus(B[i], A[i]), minus(A[j], A[i]))), b = this.n; v(A[i], N, 0, h); v(A[j], N, 0, h); v(B[i], N, 0.75, h); v(B[j], N, 0.75, h * 1.05); this.I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); N = norm(kreuz(minus(T, B[i]), minus(B[j], B[i]))); b = this.n; v(B[i], N, 0.75, h * 1.2); v(B[j], N, 0.75, h * 1.2); v(T, N, 1, h * 1.3); this.I.push(b, b + 2, b + 1); }
    return this;
  }
  // Felssäule: ebene Flächen, dazwischen schmale Fasen mit weichen Normalen, oben schräg gebrochen
  saeule([x, y, z], [nx, nz], R, H, n, r, fein, col, kante) {
    const W = []; let w = r() * TAU; for (let i = 0; i < n; i++) W.push([w + (i + (r() - 0.5) * 0.5) / n * TAU, 0.85 + r() * 0.3]); const sa = r() * TAU, sn = 0.45 + r() * 0.35, T = fein ? [0, 0.3 + r() * 0.1, 0.62 + r() * 0.12, 1] : [0, 1], ver = T.map((t, j) => [1.16 - 0.3 * t + (j && j < T.length - 1 ? (r() - 0.5) * 0.12 : 0), (r() - 0.5) * 0.12]), fase = fein ? 0.13 : 0;
    const pk = (i, j, s) => { const a = W[i][0] + ver[j][1], b = W[(i + s + n) % n][0] + ver[j][1], ra = R * W[i][1] * ver[j][0], rb = R * W[(i + s + n) % n][1] * ver[j][0], t = T[j], X = lerp(cos(a) * ra, cos(b) * rb, fase), Z = lerp(sin(a) * ra, sin(b) * rb, fase), h = H * t + (t === 1 ? -R * sn * (1 + cos(atan(Z, X) - sa) * hypot(X, Z) / R) : 0); return [x + nx * t * t * H * 0.25 + X, y + h, z + nz * t * t * H * 0.25 + Z, t]; };
    const setz = (P, N, h, e) => { const c = col(P[3], h, P), k = e ? mix(c, kante, e) : c; this.P.push(P[0], P[1], P[2]); this.N.push(...N); this.C.push(...k); this.L.push(0); this.S.push(K.stein); }, viereck = (A, B, C, D, Na, Nb, h, e) => { const b = this.n; setz(A, Na, h, e); setz(B, Nb, h, e); setz(C, Na, h, e); setz(D, Nb, h, e); this.I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); };
    const fl = []; for (let i = 0; i < n; i++) { fl.push([]); for (let j = 0; j < T.length - 1; j++) { const A = pk(i, j, 1), B = pk((i + 1) % n, j, -1), C = pk(i, j + 1, 1); fl[i].push(norm(kreuz(minus(C, A), minus(B, A)))); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < T.length - 1; j++) { const k = (i + 1) % n, N = fl[i][j], M = fl[k][j], h = 0.5 + 0.5 * sin(i * 2.7 + j * 1.9); viereck(pk(i, j, 1), pk(k, j, -1), pk(i, j + 1, 1), pk(k, j + 1, -1), N, N, h, 0); if (fase) viereck(pk(k, j, -1), pk(k, j, 1), pk(k, j + 1, -1), pk(k, j + 1, 1), N, M, h, 0.16 + 0.26 * T[j + 1]); }
    const o = []; for (let i = 0; i < n; i++) { if (fase) o.push(pk(i, T.length - 1, -1)); o.push(pk(i, T.length - 1, 1)); } const m = [0, 1, 2].map(k => o.reduce((a, p) => a + p[k], 0) / o.length).concat(1), N0 = norm(kreuz(minus(o[Math.floor(o.length / 3)], o[0]), minus(o[Math.floor(o.length * 2 / 3)], o[0]))), N = N0[1] < 0 ? mal(N0, -1) : N0, L = o.length; // Bruchfläche mit heller Fase
    const inn = o.map(p => [lerp(p[0], m[0], 0.14), lerp(p[1], m[1], 0.14) + 0.05 * R, lerp(p[2], m[2], 0.14), 1]); m[1] += 0.05 * R;
    for (let i = 0; i < L; i++) { const k = (i + 1) % L, S = norm([o[i][0] - m[0], 0.6 * R, o[i][2] - m[2]]); viereck(o[i], o[k], inn[i], inn[k], S, S, 1, 0.6); const b = this.n; setz(inn[i], N, 1.2, 0.12); setz(inn[k], N, 1.2, 0.12); setz(m, N, 1.2, 0.2); this.I.push(b, b + 2, b + 1); }
    return this;
  }
  // Fertiges Stück versetzt, gedreht und skaliert übernehmen
  setze(F, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), b = this.n;
    for (let i = 0; i < F.P.length; i += 3) { v.set(F.P[i], F.P[i + 1], F.P[i + 2]).applyMatrix4(m); this.P.push(v.x, v.y, v.z); v.set(F.N[i], F.N[i + 1], F.N[i + 2]).applyMatrix3(nm).normalize(); this.N.push(v.x, v.y, v.z); }
    for (const c of F.C) this.C.push(c); for (const c of F.L) this.L.push(c); for (const c of F.S) this.S.push(c); for (const i of F.I) this.I.push(i + b); return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), a = (n, l, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(l), s));
    a('position', this.P, 3); a('normal', this.N, 3); a('color', this.C, 3); a('glow', this.L, 1); a('surf', this.S, 1);
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); return g;
  }
}
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function kurve(p) { // weiche Kurve durch alle Punkte
  const n = p.length - 1; if (n === 1) return t => [lerp(p[0][0], p[1][0], t), lerp(p[0][1], p[1][1], t), lerp(p[0][2], p[1][2], t)];
  return t => {
    const f = clamp(t, 0, 1) * n, i = min(n - 1, f | 0), u = f - i, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(n, i + 2)], u2 = u * u, u3 = u2 * u, r = [0, 0, 0];
    for (let k = 0; k < 3; k++) r[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u3); return r;
  };
}

// ---- Wiederkehrende Bausteine
// Gebogener, flacher Halm. a Richtung, h Länge, neig wie weit er überhängt, w Breite, rinne Kehlung
function halm(F, x, z, a, h, neig, w, seg, col, o = {}) {
  const dx = cos(a), dz = sin(a), y0 = o.y ?? 0, bauch = o.bauch ?? 0.25, quer = o.quer || 1, tw = o.tw || 0, wel = o.welle || 0, rin = o.rinne ?? 0.35;
  return F.flaeche(quer, seg, (u, v) => {
    const b = w * pow(max(0, 1 - pow(v, o.spitz || 2.2)), 0.8) * (bauch + (1 - bauch) * min(1, v * 3.2)), s = (u - 0.5) * 2, k = a + tw * v, r = neig * h * (v * v * 0.75 + v * 0.12), y = y0 + h * (v - 0.42 * min(1.6, neig) * v * v * v) + abs(s) * b * rin, ws = wel ? sin(v * 17 + x * 9 + (s > 0 ? 2.1 : 0)) * wel * v * abs(s) : 0;
    return [x + dx * r - sin(k) * s * b, max(o.min ?? -1, y + ws), z + dz * r + cos(k) * s * b];
  }, { zwei: true, auf: o.auf ?? 0.5, k: K.blatt, glow: o.glow, col: (u, v, P) => col(v, u, P) });
}
// Stein mit gemeißelten, weich gebrochenen Flächen. moos(x, y, z) hebt grüne Polster an
function stein(F, seed, p, s, q, o = {}) {
  const r = rng(seed), E = []; for (let i = 0; i < (o.n || 13); i++) { const y = r() * 1.7 - 0.7, a = r() * TAU, l = sqrt(max(0, 1 - y * y)) || 0.1, e = norm([cos(a) * l, y, sin(a) * l]); E.push([...e, 0.64 + r() * 0.27]); }
  const hart = o.hart || 34, tief = hex(o.tief || '#6f6a78'), mitte = hex(o.mitte || '#a79c93'), licht = hex(o.licht || '#efe3cf'), kante = hex(o.kante || '#fff3dd'), moos = o.moos, mc = o.moosFarbe || verlauf('#1d4031', '#43702f', '#839c40', '#c2bf66'); let ke = 0, mo = 0;
  const rad = (x, y, z) => { let m = 1, su = exp(-hart); for (const e of E) { const d = e[0] * x + e[1] * y + e[2] * z; if (d < 0.12) continue; const t = e[3] / d; if (t < m) m = t; if (t < 2) su += exp(-hart * t); } const w = -log(su) / hart; ke = clamp((m - w) / 0.02 - 0.25, 0, 1); mo = moos ? moos(x, y, z) : 0; return w * (1 + 0.035 * n3(x * 3 + seed, y * 3, z * 3)) + mo * (0.1 + 0.05 * n3(x * 7 + seed, y * 7, z * 7)); };
  const alt = []; let zahl = 0, lesen = 0;
  return F.ball(p, s, { nu: q ? o.nu || 46 : o.gu || 12, nv: q ? o.nv || 28 : o.gv || 7, bis: o.bis || 0.86, k: K.stein, r: (x, y, z) => { const v = rad(x, y, z); alt[zahl++] = [ke, mo]; return v; }, glow: o.glow,
    col: (u, v, P, N) => { const [e, m] = alt[lesen++]; const h = clamp(N[1] * 0.55 + 0.45, 0, 1); let c = h < 0.5 ? mix(tief, mitte, h * 2) : mix(mitte, licht, h * 2 - 1); c = mal(c, 0.93 + 0.12 * n3(P[0] * 2.2 + seed, P[1] * 5, P[2] * 2.2)); c = mix(c, kante, e * 0.62 * clamp(N[1] + 0.8, 0, 1)); if (o.flecken) { const f = n3(P[0] * 3.4 + seed * 3, P[1] * 3.4, P[2] * 3.4); if (f > 0.38) c = mix(c, hex(o.flecken), smooth(0.38, 0.48, f) * 0.75); } if (m > 0) c = mix(c, mc(0.5 + N[1] * 0.4 + n3(P[0] * 5, P[1] * 5, P[2] * 5) * 0.35), min(1, m * 1.6)); return erd(c, P[1], 0.42 * s[1]); } });
}
// Seepocken: kleine offene Krater auf einer Fläche. n Normale
function pocke(F, p, n, r, q) {
  const X = norm(kreuz(abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), Y = kreuz(n, X), P = [[1, -0.1], [0.78, 0.55], [0.5, 0.95], [0.36, 0.86], [0.2, 0.4]], c = verlauf('#9d9189', '#d9cdbd', '#fff6e2', '#8d7a78', '#4b3f4d');
  return F.flaeche(q ? 10 : 5, q ? 4 : 2, (u, v) => { const i = v * 4, k = min(3, i | 0), t = i - k, rr = lerp(P[k][0], P[k + 1][0], t) * r * (1 + 0.1 * cos(u * TAU * 5)), h = lerp(P[k][1], P[k + 1][1], t) * r, a = u * TAU; return [0, 1, 2].map(j => p[j] + n[j] * h + (X[j] * cos(a) + Y[j] * sin(a)) * rr); }, { zu: true, k: K.stein, col: (u, v) => c(v) });
}
const pocken = (F, r, n, q, wo, g = 0.08) => { for (let i = 0; i < n; i++) { const [p, m] = wo(r); if (!q && i % 3) { r(); continue; } pocke(F, p, norm(m), g * (0.6 + r() * 0.9) * (q ? 1 : 1.6), q); } };
// Hängender Tang: gewellte Bänder von einem Punkt nach unten
function tanghang(F, r, p, n, l, q, c = verlauf('#4b6b33', '#8a9b3f', '#c9b958')) {
  for (let i = 0; i < n; i++) { const a = r() * TAU, h = l * (0.5 + r() * 0.6), w = 0.05 + r() * 0.05, x = p[0] + cos(a) * 0.12 * n * 0.3, z = p[2] + sin(a) * 0.12 * n * 0.3, ph = r() * 9; F.flaeche(1, q ? 7 : 2, (u, v) => [x + cos(a) * (0.08 * v + sin(v * 7 + ph) * 0.05) + sin(a) * (u - 0.5) * 2 * w * sin(PI * min(0.95, v + 0.12)), p[1] - h * v, z + sin(a) * (0.08 * v + sin(v * 7 + ph) * 0.05) - cos(a) * (u - 0.5) * 2 * w * sin(PI * min(0.95, v + 0.12))], { zwei: true, auf: 0.4, k: K.blatt, col: (u, v) => c(v) }); }
}

// Zielgerichtete Astkorallen: Äste gabeln sich, werden dünner und biegen nach oben
function geaest(F, r, q, p, d, l, w, tiefe, col, o = {}) {
  const e = [0, 1, 2].map(j => p[j] + d[j] * l + (r() - 0.5) * l * 0.12), m = [0, 1, 2].map(j => (p[j] + e[j]) / 2 + (r() - 0.5) * l * 0.16), t0 = o.t || 0, t1 = min(1, t0 + (1 - t0) / (tiefe + 1)); e[1] = max(e[1], p[1] + 0.02);
  F.rohr([p, m, e], t => w * lerp(1, 0.72, t), { seg: q ? 3 : 1, rs: q ? (tiefe ? 6 : 5) : 3, offen: tiefe > 0, k: K.stein, col: (t, a, P) => erd(col(lerp(t0, t1, t)), P[1], 0.35) });
  if (!tiefe) return; const n = 2 + (r() < 0.45 ? 1 : 0), dr = r() * TAU;
  for (let i = 0; i < n; i++) { const a = dr + i / n * TAU + r() * 0.6, f = o.weit || 0.75, dd = norm([d[0] + cos(a) * f, d[1] * 0.85 + (o.hoch ?? 0.35), d[2] + sin(a) * f]); geaest(F, r, q, e, dd, l * (0.68 + r() * 0.22), w * 0.7, tiefe - 1, col, { ...o, t: t1 }); }
}

// Holzbalken oder Planke entlang einer Kurve: rechteckiger, gerundeter Querschnitt. s(t) → [Mitte, Normale, Breitenrichtung]
function brett(F, s, b, d, seg, q, col, o = {}) {
  const Q = q ? [[1, 0.6], [0.86, 1], [-0.86, 1], [-1, 0.6], [-1, -0.6], [-0.86, -1], [0.86, -1], [1, -0.6]] : [[1, 1], [-1, 1], [-1, -1], [1, -1]], nu = Q.length, nv = seg + 2;
  return F.flaeche(nu, nv, (u, v) => { const j = Math.round(v * nv) - 1, t = clamp(j / seg, 0, 1), e = j < 0 || j > seg ? 0 : 1, [m, n, w] = s(t), c = Q[Math.round(u * nu) % nu], bb = (typeof b === 'function' ? b(t) : b) * c[0] * e, dd = d * c[1] * e; return [m[0] + w[0] * bb + n[0] * dd, m[1] + w[1] * bb + n[1] * dd, m[2] + w[2] * bb + n[2] * dd]; }, { zu: true, k: o.k ?? K.holz, col: (u, v, P, N) => col(clamp((v * nv - 1) / seg, 0, 1), P, N) });
}
const balken = (F, a, b, w, d, q, col, o = {}) => { const e = norm(minus(b, a)), X = norm(kreuz(abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e)), Y = kreuz(e, X), c = kurve(o.mitte ? [a, o.mitte, b] : [a, b]); return brett(F, t => [c(t), Y, X], w, d, o.seg || (q ? 5 : 1), q, col, o); };

const rot = verlauf('#6b3f35', '#a8603f', '#d98f56'), rost = (c, P, s = 0) => { const f = n3(P[0] * 1.9 + s, P[1] * 1.9, P[2] * 1.9) + 0.45 * n3(P[0] * 6 + s, P[1] * 4, P[2] * 6); return mix(c, rot(0.5 + f * 0.6), smooth(0.1, 0.42, f)); };
const HOLZ = verlauf('#4a3a40', '#7d5f52', '#b08e72', '#dcc3a0');

// ---- Dekoration
const duene = verlauf('#24503f', '#5a8a48', '#a9b866', '#ecd996'), laubgruen = verlauf('#1d4a38', '#4c8240', '#a3bd58');
export const decoGeo = {
  // Dünengras: gebogene flache Halme, dazwischen Rispen
  grass(q = 1) {
    const F = new Form(), r = rng(101), n = q ? 30 : 13;
    for (let i = 0; i < n; i++) { const a = r() * TAU, s = r(), h = 0.75 + r() * 0.95, t = r(); halm(F, cos(a) * 0.24 * s, sin(a) * 0.24 * s, a * 0.55 + 0.2 + (r() - 0.5), h, 0.3 + s * 0.75, q ? 0.036 : 0.06, q ? 7 : 3, v => erd(mal(duene(v * 0.85 + t * 0.15), 0.9 + t * 0.2), v * h, 0.5), { auf: 0.55 }); }
    for (let i = 0; i < 3; i++) { // Rispen
      const a = r() * 2.4 - 0.6, x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3, h = 1.45 + r() * 0.5, l = 0.25 + r() * 0.3, P = [[x, 0, z], [x + cos(a) * l * 0.3, h * 0.55, z + sin(a) * l * 0.3], [x + cos(a) * l, h, z + sin(a) * l]], c = kurve(P), e = c(1), d = norm(minus(e, c(0.9)));
      F.rohr(P, 0.013, { seg: q ? 7 : 2, rs: 3, k: K.blatt, col: t => duene(0.3 + t * 0.6) });
      F.rohr([e.map((v, j) => v - d[j] * 0.12), e.map((v, j) => v + d[j] * 0.2), [e[0] + d[0] * 0.34 + cos(a) * 0.1, e[1] + d[1] * 0.36, e[2] + d[2] * 0.34 + sin(a) * 0.1]], (t, b) => 0.05 * pow(sin(PI * clamp(t * 0.92 + 0.06, 0, 1)), 0.7) * (1 + 0.28 * sin(b * 3 + t * 34)), { seg: q ? 12 : 3, rs: q ? 7 : 4, k: K.stoff, col: t => mix([0.42, 0.29, 0.13], [0.86, 0.72, 0.44], 0.2 + t * 0.8) });
    }
    return F.build();
  },
  rock(q = 1) {
    const F = new Form(), o = { flecken: '#d8b36a' };
    stein(F, 5, [0, 0.3, 0], [1.2, 0.95, 1.02], q, o); stein(F, 9, [1.08, 0.12, 0.42], [0.52, 0.42, 0.48], q, { nu: 22, nv: 13 }); stein(F, 23, [-0.72, 0.05, 0.78], [0.34, 0.26, 0.3], q, { nu: 18, nv: 11, gu: 7, gv: 4 });
    if (q) { const r = rng(4); pocken(F, r, 12, q, r => { const a = 2 + r() * 1.5, y = r() * 0.3; return [[cos(a) * 1.08, 0.12 + y, sin(a) * 0.94], [cos(a), 0.3, sin(a)]]; }, 0.055); }
    return F.build();
  },
  mossrock(q = 1) {
    const F = new Form(), m = s => (x, y, z) => smooth(0.05, 0.6, y * 0.95 + 0.55 * n3(x * 2.1 + s, y * 2, z * 2.1)), o = { tief: '#4c5760', mitte: '#7f8a78', licht: '#c3c7a2', nu: 60, nv: 34, gu: 14, gv: 8 };
    stein(F, 15, [0, 0.75, 0], [1.78, 1.62, 1.55], q, { ...o, moos: m(1) }); stein(F, 19, [1.72, 0.25, 0.5], [0.9, 0.78, 0.95], q, { ...o, nu: 40, nv: 22, gu: 10, gv: 6, moos: m(7) }); stein(F, 27, [-1.35, 0.1, 1.05], [0.55, 0.45, 0.5], q, { ...o, nu: 26, nv: 14, gu: 8, gv: 4, moos: m(3) });
    const r = rng(8); for (let i = 0; i < (q ? 26 : 8); i++) { const a = r() * TAU, d = 1.35 + r() * 0.5; halm(F, cos(a) * d * 1.05, sin(a) * d * 0.92, a + (r() - 0.5), 0.35 + r() * 0.4, 0.8, 0.05, q ? 4 : 2, v => erd(laubgruen(0.15 + v * 0.8), v * 0.4, 0.25)); }
    return F.build();
  },
  // Verwitterter Pfahl mit Tau, Seepocken und Algen
  post(q = 1) {
    const F = new Form(), r = rng(31), fuge = a => pow(abs(sin(a * 3.5 + 0.6)), 0.35);
    F.rohr([[0, -0.4, 0], [0.03, 0.6, -0.02], [0.13, 1.96, 0.1]], (t, a) => (0.2 - t * 0.035) * (0.9 + 0.1 * fuge(a) + 0.05 * noise(t * 7, a * 2)) * (t > 0.985 ? 0.82 : 1), { seg: q ? 20 : 4, rs: q ? 22 : 7, k: K.holz, col: (t, a, P) => { let c = HOLZ(0.18 + t * 0.62 + 0.1 * noise(a * 3, t * 3)); c = mal(c, 0.7 + 0.3 * fuge(a)); if (t > 0.98) c = hex('#e3caa4'); return mix(c, [0.16, 0.25, 0.1], smooth(0.75, 0.2, P[1] + 0.25 * noise(a * 2, 3)) * 0.75); } });
    for (let i = 0; i < 3; i++) { const N = q ? 26 : 8; F.rohr(Array.from({ length: 9 }, (_, j) => { const a = j / 8 * TAU; return [0.1 + cos(a) * 0.205, 1.42 + i * 0.075 + sin(a + 1) * 0.03, 0.07 + sin(a) * 0.205]; }), (t, a) => 0.042 * (1 + 0.16 * sin(a * 2 + t * 60)), { seg: N, rs: q ? 7 : 3, offen: true, k: K.stoff, col: (t, a) => mal(hex('#d9bd86'), 0.72 + 0.28 * sin(a) * sin(a + t * 60)) }); }
    F.rohr([[0.28, 1.45, 0.16], [0.37, 1.15, 0.2], [0.33, 0.86, 0.22]], 0.035, { seg: q ? 8 : 2, rs: q ? 6 : 3, k: K.stoff, col: '#c9a971' });
    pocken(F, r, 24, q, r => { const a = r() * TAU, y = r() * r() * 0.8; return [[cos(a) * 0.185 + 0.02, 0.05 + y, sin(a) * 0.185], [cos(a), 0.15, sin(a)]]; }, 0.05);
    for (let i = 0; i < 3; i++) { const a = i * 2.2 + 1; tanghang(F, r, [cos(a) * 0.2, 0.55 + r() * 0.3, sin(a) * 0.2], q ? 4 : 2, 0.5, q); }
    return F.build();
  },
  puddle() { const g = new THREE.PlaneGeometry(2.3, 2.3); g.rotateX(-PI / 2); return g; },
  starfish(q = 1) {
    const F = new Form(), c = verlauf('#c9503f', '#ec7d55', '#ffc08a');
    F.flaeche(q ? 70 : 20, q ? 11 : 3, (u, v) => { const a = u * TAU, z = pow(0.5 + 0.5 * cos(a * 5), 1.25), R = lerp(0.24, 0.62, z) * v, b = a + 0.22 * v * v * sin(a * 2 + 1), h = 0.2 * pow(max(0, 1 - pow(v, 3)), 0.6) * (0.75 + 0.25 * z) + 0.05 * z * v * (1 - v) + (q ? 0.016 * max(0, sin(v * 30)) * max(0, cos(a * 25)) : 0); return [cos(b) * R, h - 0.02 + (v > 0.85 ? 0.03 * z : 0), sin(b) * R]; },
      { zu: true, k: K.haut, col: (u, v) => { const a = u * TAU, z = pow(0.5 + 0.5 * cos(a * 5), 4), d = max(0, sin(v * 30)) * max(0, cos(a * 25)); return mix(c(0.2 + 0.4 * (1 - v) + 0.35 * z * v), [1, 0.86, 0.62], d * 0.7); } });
    return F.build();
  },
  // Fächerkoralle: verzweigtes Netz in einer leicht gewölbten Ebene
  fan(q = 1) {
    const F = new Form(), col = verlauf('#6b2350', '#b93a6c', '#ee6d8e', '#ffb9bf', '#ffe6dc');
    const faecher = (seed, sc, ox, oz, dr) => {
      const r = rng(seed), J = q ? 12 : 6, X = cos(dr), Z = sin(dr); let vor = [{ a: 0, R: 0.4, w: 0.12 }];
      const pt = (a, R) => { const x = sin(a) * R, y = cos(a) * R * 1.02, b = 0.07 * x * x + 0.1 * sin(R * 2.4 + a * 3); return [ox + (x * X - b * Z) * sc, (0.35 + y) * sc, oz + (x * Z + b * X) * sc]; };
      const ast = (A, B, w0, w1, bg) => F.rohr([pt(A.a, A.R), pt((A.a + B.a) / 2 + bg, (A.R + B.R) / 2), pt(B.a, B.R)], t => lerp(w0, w1, t) * sc, { seg: q ? 2 : 1, rs: q ? (w0 > 0.05 ? 7 : 4) : 3, offen: B.R < 2, flach: 0.75, k: K.haut, col: (t, a, P) => erd(col(lerp(A.R, B.R, t) / 2.7 + 0.07 * sin(B.a * 9)), P[1], 0.5) });
      F.rohr([[ox, -0.15, oz], [ox + 0.05 * sc, 0.4 * sc, oz], pt(0, 0.42)], t => lerp(0.21, 0.125, t) * sc, { seg: 5, rs: q ? 10 : 5, k: K.haut, col: (t, a, P) => erd(col(0.02 + t * 0.12), P[1], 0.5) });
      for (let j = 1; j <= J; j++) { // Ring für Ring nach außen, jeder Knoten hängt am nächsten Ast des Rings davor
        const f = j / J, R = 0.4 + 2.15 * pow(f, 0.92), A = 1.42 * smooth(-0.15, 0.55, f), n = Math.round(lerp(q ? 4 : 3, q ? 36 : 13, pow(f, 0.85))), neu = [];
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5 + (r() - 0.5) * 0.55) / n * 2 - 1) * A, rand = 2.45 + 0.3 * sin(a * 4 + seed) - 0.34 * a * a; if (R > rand) continue; let P = null, b = 9; for (const k of vor) { const d = abs(k.a - a); if (d < b) { b = d; P = k; } } if (!P || b > 0.6) continue;
          const B = { a, R: R + (r() - 0.5) * 0.13, w: max(q ? 0.026 : 0.045, P.w * 0.83) }; ast(P, B, P.w, B.w, (r() - 0.5) * 0.035); neu.push(B);
        }
        if (q && j > 2) for (let i = 1; i < neu.length; i++) if (neu[i].a - neu[i - 1].a < 0.35 && r() < 0.24) ast(neu[i - 1], neu[i], neu[i].w * 0.75, neu[i].w * 0.75, 0.01); vor = neu;
      }
    };
    faecher(41, 1, 0, 0, 0); faecher(43, 0.6, 0.35, 0.45, 0.5); if (q) faecher(47, 0.4, -0.65, 0.3, -0.7);
    return F.build();
  },
  tubes(q = 1) {
    const F = new Form(), aus = verlauf('#7c3550', '#d5673f', '#f2a24c', '#ffdf95'), inn = verlauf('#ffe9b4', '#c95a45', '#4f2347');
    const T = [[0, 0, 2, 0.34], [0.6, 0.2, 1.4, 0.3], [-0.5, 0.35, 1.1, 0.27], [0.1, -0.6, 1.5, 0.28], [0.75, -0.5, 0.8, 0.24], [-0.55, -0.35, 0.62, 0.2], [0.25, 0.7, 0.5, 0.19], [1.12, 0.05, 0.42, 0.15]];
    T.forEach(([x, z, h, r], i) => {
      const lx = x * 0.28 + sin(i * 2.1) * 0.12, lz = z * 0.28 + cos(i * 1.7) * 0.12, m = (y, R, a) => { const k = y / h; return [x * 0.8 + lx * k * k + cos(a) * R, y, z * 0.8 + lz * k * k + sin(a) * R]; };
      F.dreh([[r * 0.86, -0.15], [r * 0.72, h * 0.12], [r * 0.82, h * 0.45], [r * 0.98, h * 0.75], [r * 0.86, h * 0.9], [r * 1.14, h * 1.0]], { nu: q ? 27 : 9, nv: q ? 13 : 4, k: K.haut, form: (a, R, y, v) => m(y + (v > 0.94 ? 0.04 * sin(a * 5 + i) : 0), R * (1 + 0.045 * sin(a * 9 + i) + 0.03 * sin(y * 16 + a * 2) + 0.05 * noise(a * 1.5 + i, y * 2)), a), col: (u, v, P) => erd(mal(aus(0.12 + v * 0.88 + 0.05 * i % 0.13), 0.9 + 0.13 * sin(u * TAU * 9 + i)), P[1], 0.5) });
      F.dreh([[r * 1.14, h], [r * 1.02, h * 1.0 + 0.05], [r * 0.8, h - 0.04], [r * 0.66, h - 0.3 * r - 0.15], [0, h - 0.5 * r - 0.24]], { nu: q ? 27 : 9, nv: q ? 7 : 3, innen: true, k: K.haut, form: (a, R, y, v) => m(y + (v < 0.4 ? 0.04 * sin(a * 5 + i) * (1 - v * 2.5) : 0), R * (1 + 0.045 * sin(a * 9 + i) * (1 - v)), a), col: (u, v) => inn(v * 1.25), auf: 0.25 });
    });
    return F.build();
  },
  // Hirnkoralle mit gewundenen Wülsten
  brain(q = 1) {
    const F = new Form(), r = rng(53), E = Array.from({ length: 9 }, () => { const y = r() * 2 - 1, a = r() * TAU, l = sqrt(1 - y * y), k = (q ? 19 : 9) + r() * 3; return [cos(a) * l * k, y * k, sin(a) * l * k, r() * TAU]; });
    const W = (x, y, z) => { let f = 0; for (const e of E) f += sin(e[0] * x + e[1] * y + e[2] * z + e[3]); return smooth(-0.9, 0.9, f); }; // Labyrinth aus Wellen gleicher Länge
    const kopf = (p, s, seed, nu, nv) => F.ball(p, s, { nu: q ? nu : 28, nv: q ? nv : 10, bis: 0.62, k: K.haut, r: (x, y, z) => (1 + 0.07 * n3(x * 1.4 + seed, y, z * 1.4)) * (1 + 0.055 * W(x, y, z)), col: (u, v, P, N) => { const x = (P[0] - p[0]) / s[0], y = (P[1] - p[1]) / s[1], z = (P[2] - p[2]) / s[2], l = hypot(x, y, z), w = W(x / l, y / l, z / l), c = mix([0.2, 0.06, 0.33], mix([0.62, 0.22, 0.6], [1, 0.66, 0.86], clamp(N[1] * 0.7 + 0.35, 0, 1)), 0.12 + 0.88 * w); return erd(c, P[1], 0.4 * s[1]); } });
    kopf([0, 0.02, 0], [1.12, 0.94, 1.08], 3, 124, 44); kopf([0.98, -0.04, 0.55], [0.42, 0.36, 0.42], 8, 48, 18);
    return F.build();
  },
  anemone(q = 1) {
    const F = new Form(), r = rng(61), fuss = verlauf('#23576b', '#2f8f92', '#7cd0b8'), arm = verlauf('#2f8f92', '#58c7b6', '#b9f0d8', '#ffd3e4', '#ff9dc4');
    F.dreh([[0.56, -0.08], [0.46, 0.06], [0.38, 0.24], [0.44, 0.44], [0.5, 0.5], [0.4, 0.55], [0.14, 0.5], [0, 0.44]], { nu: q ? 30 : 9, nv: q ? 16 : 5, k: K.haut, form: (a, R, y) => { const k = 1 + 0.05 * sin(a * 9); return [cos(a) * R * k, y, sin(a) * R * k]; }, col: (u, v, P) => erd(v > 0.72 ? mix(fuss(0.9), hex('#ffd9e2'), smooth(0.72, 1, v)) : mal(fuss(v * 1.3), 0.9 + 0.1 * sin(u * TAU * 9)), P[1], 0.25) });
    const n = q ? 58 : 18; for (let i = 0; i < n; i++) {
      const a = i * 2.39996, f = sqrt((i + 0.6) / n), R = 0.12 + 0.33 * f, h = (0.62 + r() * 0.26) * (1.1 - f * 0.35), o = 0.12 + f * 0.5, w = (r() - 0.5) * 0.9, P = [0, 0.33, 0.66, 1].map(t => { const b = a + w * t, d = R + o * t * (0.45 + 0.6 * t) + 0.05 * sin(t * 6 + i); return [cos(b) * d, 0.46 + h * (t - 0.42 * f * t * t * t), sin(b) * d]; });
      F.rohr(P, t => (q ? 0.046 : 0.07) * (t > 0.86 ? 1.25 * sqrt(max(0.05, 1 - pow((t - 0.9) / 0.13, 2))) : 1 - t * 0.38), { seg: q ? 8 : 2, rs: q ? 5 : 3, k: K.haut, glow: t => 0.35 * smooth(0.75, 1, t), col: t => arm(t) });
    }
    return F.build();
  },
  // Riesenkelp: gedrehte Stängel, breite gewellte Blätter mit Schwimmblasen
  kelp(q = 1) {
    const F = new Form(), r = rng(71), st = verlauf('#2c3a26', '#566a2f', '#a39a42'), bl = verlauf('#123f35', '#2a6538', '#5f8a39', '#a3a544', '#e3c767'), S = [[0, 0, 9, 0, 13], [0.55, 0.3, 7, 2, 10], [-0.35, 0.5, 4.6, 4.2, 7]];
    for (const [ox, oz, h, tw, n] of S) {
      const pts = []; for (let i = 0; i <= 7; i++) pts.push([ox + sin(i * 0.9 + tw) * 0.34 + (i ? 0 : -ox * 0.5), h * i / 7 - (i ? 0 : 0.2), oz + cos(i * 0.8 + tw) * 0.3 - (i ? 0 : oz * 0.5)]); const c = kurve(pts);
      F.rohr(pts, t => lerp(0.15, 0.05, pow(t, 0.7)), { seg: q ? 24 : 7, rs: q ? 7 : 3, k: K.blatt, col: (t, a, P) => erd(st(t * 1.1), P[1], 1.6) });
      const N = q ? Math.round(n * 1.6) : n; for (let i = 1; i <= N; i++) { // Blätter strömen überwiegend in eine Richtung
        const t = 0.07 + 0.93 * i / N, p = c(t), a = 0.4 + sin(i * 2.39996 + tw) * lerp(1.9, 1.1, t), l = lerp(1.7, 2.9, r()) * (1 - 0.25 * pow(t, 3)), hoch = lerp(0.7, 1.5, t) * (0.8 + r() * 0.4), w = q ? 0.2 + 0.07 * r() : 0.3, ph = r() * 9, tn = r();
        const dx = cos(a), dz = sin(a), bx = p[0] + dx * 0.2, by = p[1] + 0.1, bz = p[2] + dz * 0.2;
        if (q) F.ball([p[0] + dx * 0.16, p[1] + 0.07, p[2] + dz * 0.16], [0.16, 0.085, 0.09], { nu: 6, nv: 5, dreh: dx >= 0 ? 0.5 : -0.5, k: K.haut, col: (u, v, P, N) => mix([0.13, 0.16, 0.04], [0.52, 0.45, 0.13], N[1] * 0.5 + 0.5) });
        F.flaeche(2, q ? 12 : 3, (u, v) => { const s = (u - 0.5) * 2, b = w * pow(sin(PI * pow(v * 0.95 + 0.03, 0.6)), 0.75), wv = q ? sin(v * 25 + ph + s * 0.9) * 0.1 * s * min(1, v * 4) : 0, y = l * (hoch * v - (0.95 + hoch * 0.5) * v * v) + abs(s) * b * 0.3 + wv, d = l * v * (1 - 0.22 * v), k = sin(v * 4 + ph) * 0.2 * v; return [bx + dx * d - dz * (s * b + k), by + y, bz + dz * d + dx * (s * b + k)]; },
          { zwei: true, auf: 0.42, k: K.blatt, col: (u, v, P) => { const m = 1 - abs(u - 0.5) * 2; return erd(mal(mix(bl(0.04 + v * 0.34 + t * 0.3 + tn * 0.16), [0.62, 0.66, 0.28], m * 0.3), 0.84 + 0.2 * sin(v * 25 + ph + (u - 0.5) * 1.8)), P[1], 3.6); } });
      }
    }
    for (let i = 0; i < (q ? 11 : 4); i++) { const a = i * 0.62 + r(), l = 0.5 + r() * 0.4; F.rohr([[0.05, 0.42, 0.1], [cos(a) * l * 0.6, 0.24, 0.1 + sin(a) * l * 0.6], [cos(a) * l, -0.1, 0.1 + sin(a) * l]], t => lerp(0.075, 0.03, t), { seg: q ? 6 : 2, rs: q ? 5 : 3, k: K.holz, col: (t, b, P) => erd(st(0.5 - t * 0.3), P[1], 0.4) }); }
    return F.build();
  },
  // Farn mit einzelnen Fiedern und zwei jungen Schnecken in der Mitte
  fern(q = 1) {
    const F = new Form(), r = rng(81), n = q ? 10 : 8, c = verlauf('#173f33', '#356b3a', '#7d9f44', '#c9cc72');
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + r() * 0.35, l = 1.15 + r() * 0.5, ho = 0.55 + r() * 0.4, dx = cos(a), dz = sin(a), tn = r() * 0.15, M = t => [dx * l * (0.12 + t * 0.95), l * ho * (t * 1.9 - 1.65 * t * t), dz * l * (0.12 + t * 0.95)];
      if (!q) { F.flaeche(2, 4, (u, v) => { const m = M(v), s = (u - 0.5) * 2, b = 0.27 * pow(sin(PI * (0.1 + v * 0.88)), 0.7); return [m[0] - dz * s * b, m[1] - abs(s) * b * 0.3 + 0.04, m[2] + dx * s * b]; }, { zwei: true, auf: 0.55, k: K.blatt, col: (u, v, P) => erd(mal(c(0.15 + v * 0.7 + tn), 0.95), P[1], 0.35) }); continue; }
      F.rohr([0, 0.33, 0.66, 1].map(M), t => 0.026 * (1 - t * 0.8), { seg: 7, rs: 3, k: K.blatt, col: t => c(0.2 + t * 0.6) });
      for (let k = 1; k <= 12; k++) for (const s of [-1, 1]) { const t = k / 12.6, m = M(t), b = 0.36 * pow(sin(PI * (0.08 + t * 0.86)), 0.75), vx = -dz * s + dx * 0.45, vz = dx * s + dz * 0.45, w = 0.058; F.flaeche(1, 2, (u, v) => { const e = (u - 0.5) * 2 * w * (v < 0.1 ? 0.6 : pow(1 - v, 0.55) * 1.4); return [m[0] + vx * b * v + dx * e, m[1] - b * (0.1 * v + 0.42 * v * v) + 0.01, m[2] + vz * b * v + dz * e]; }, { zwei: true, auf: 0.55, k: K.blatt, col: (u, v, P) => erd(c(0.12 + t * 0.5 + v * 0.28 + tn), P[1], 0.35) }); }
    }
    if (q) for (const [a, h] of [[0.6, 0.75], [3.5, 0.55]]) { const P = [[0, 0, 0], [cos(a) * 0.05, h * 0.6, sin(a) * 0.05]]; for (let i = 0; i <= 9; i++) { const b = i * 0.75, R = 0.13 * (1 - i / 11); P.push([cos(a) * (0.12 + -cos(b) * R), h + sin(b) * R, sin(a) * (0.12 - cos(b) * R)]); } F.rohr(P, t => lerp(0.04, 0.018, t), { seg: 34, rs: 5, k: K.blatt, col: t => c(0.25 + t * 0.7) }); }
    return F.build();
  },
  // Halb versunkenes Holzschiff: Planken, Spanten, Mast mit zerrissenem Segel, Heck mit Laterne, Bewuchs
  wreck(q = 1) {
    const F = new Form(), r = rng(91), L = 15, zu = z => clamp((z + 7.3) / 15.2, 0, 1);
    const W = z => { const t = zu(z); return 3.2 * pow(max(0, sin(PI * (0.2 + 0.8 * pow(t, 1.25)))), 0.62) * (t > 0.93 ? smooth(1.02, 0.9, t) * 0.8 + 0.2 : 1); }, Ky = z => 0.1 + 1.9 * pow(max(0, (z - 3.2) / 5), 2) + 0.5 * pow(max(0, (-z - 4.6) / 3), 2), Hh = z => 3.5 + 0.9 * pow(max(0, z) / 7, 2) + 1.5 * pow(max(0, -z - 2) / 5, 1.5) - Ky(z) * 0.55;
    const S = (z, t, s) => [s * W(z) * (1 - pow(1 - t, 2.5)) * (1 - 0.07 * t * t * t), Ky(z) + Hh(z) * pow(t, 1.25), z], Nn = (z, t, s) => { const a = S(z, max(0, t - 0.03), s), b = S(z, min(1, t + 0.03), s), c = S(z - 0.1, t, s), d = S(z + 0.1, t, s), n = norm(kreuz(minus(b, a), minus(d, c))); return n[0] * s < 0 || (abs(n[0]) < 0.2 && n[1] > 0) ? mal(n, -1) : n; };
    const holz = (tn, P, N) => { let c = HOLZ(0.2 + tn * 0.5 + 0.2 * (N ? N[1] : 0) + clamp(P[1] * 0.06, 0, 0.24) + 0.13 * noise(P[2] * 0.8 + tn * 40, P[1] * 7)); const g = smooth(0.3, 0.72, noise(P[2] * 0.6 + 3, P[1] * 0.7 + P[0]) * 0.8 + 0.35 * noise(P[2] * 2.7, P[1] * 3.1 + P[0]) + 0.62 * smooth(1.8, 0.1, P[1]) - 0.1); c = mal(c, 0.78); c = mix(c, mix([0.05, 0.13, 0.1], [0.24, 0.33, 0.12], clamp((N ? N[1] : 0) * 0.6 + 0.45, 0, 1)), g * 0.72); return erd(c, P[1], 1.5); };
    F.rohr([[0, 0.5, -7.4], [0, -0.1, -4], [0, -0.05, 2], [0, 0.9, 6.2], [0, 3.4, 8.2], [0, 5.3, 8.5]], t => 0.27 - 0.06 * t, { seg: q ? 40 : 10, rs: q ? 8 : 4, flach: 0.8, k: K.holz, col: (t, a, P, N) => holz(0.1, P, N) });
    // Spanten, innen sichtbar
    const nr = q ? 12 : 8; for (let i = 0; i < nr; i++) for (const s of [-1, 1]) { const z = -6.6 + i * 13 / (nr - 1), e = s > 0 && z > -1.5 && z < 3 ? 0.62 + r() * 0.35 : 1.02 + r() * 0.07; F.rohr([0.02, 0.2, 0.4, 0.6, 0.8, 1].map(t => { const p = S(z, min(1, t * e), s), n = Nn(z, min(1, t * e), s); return [p[0] - n[0] * 0.2, p[1] - n[1] * 0.2 + (t === 1 ? (e - 1) * 2.5 : 0), z]; }), t => 0.15 - 0.03 * t, { seg: q ? 13 : 4, rs: q ? 7 : 4, k: K.holz, col: (t, a, P, N) => holz(0.02, P, N) }); }
    // Beplankung in versetzten Stücken, an der Seite ist ein Loch
    const Z = 10; for (const s of [-1, 1]) for (let j = 0; j < Z; j++) {
      let z0 = -7.2 + (j % 3) * 0.5; while (z0 < 7.2) {
        const lang = 2.6 + r() * 2.2, z1 = min(7.6, z0 + lang), m = (z0 + z1) / 2, tn = r(), schief = (r() - 0.5) * 0.05, ab = r() * 0.05, t = (j + 0.5) / Z, z00 = z0; z0 = z1 + 0.03;
        const loch = s > 0 && hypot((m - 0.9) / 3.3, (t - 0.62) / 0.42) < 1, los = r(); if ((loch && los < 0.8) || (t > 0.85 && los < 0.16) || los < 0.02) continue;
        const hh = Hh(m) * 0.058, k0 = r() * 0.25, k1 = r() * 0.25; brett(F, v => { const z = lerp(z00 + k0, z1 - k1, v), tt = clamp(t + schief * (v - 0.5) * 2, 0.02, 1), p = S(z, tt, s), n = Nn(z, tt, s), a = S(z, max(0, tt - 0.03), s), b = S(z, min(1, tt + 0.03), s); return [[p[0] + n[0] * ab, p[1] + n[1] * ab, z], n, norm(minus(b, a))]; }, v => hh * (1.16 + 0.05 * sin(v * 9 + tn * 9)), 0.085, q ? 9 : 3, q, (v, P, N) => holz(tn, P, N));
      }
    }
    // Reling und Heckspiegel
    for (const s of [-1, 1]) F.rohr(Array.from({ length: 9 }, (_, i) => { const z = s > 0 ? -7.2 + i * 0.62 : -7.2 + i * 1.9, p = S(z, 1, s); return [p[0], p[1] + 0.1, z]; }), 0.14, { seg: q ? 26 : 7, rs: q ? 8 : 4, k: K.holz, col: (t, a, P, N) => holz(0.65, P, N) });
    for (let j = 0; j < 8; j++) { const t = (j + 0.6) / 8, p = S(-7.25, t, 1); if (j === 5) continue; balken(F, [-p[0] - 0.05, p[1], -7.3], [p[0] + 0.05, p[1] + (r() - 0.5) * 0.1, -7.3], 0.07, Hh(-7.2) / 17, q, (v, P, N) => holz(r() * 0.1 + j * 0.09 % 0.6, P, N)); }
    // Rest vom Deck am Heck, Balken mittschiffs
    for (let i = 0; i < 9; i++) { const z = -6.9 + i * 0.44, y = Ky(z) + Hh(z) * 0.78, w = W(z) * 0.95, k = i > 5 ? 0.25 + r() * 0.5 : 1; balken(F, [-w, y, z], [w * (k * 2 - 1), y + (k < 1 ? -0.25 : 0), z], 0.2, 0.05, q, (v, P, N) => holz(0.35 + (i * 0.37) % 0.4, P, N)); }
    for (const z of [-1.6, 1.2, 4]) { const y = Ky(z) + Hh(z) * 0.72, w = W(z) * 0.93; balken(F, [-w, y, z], [z === 1.2 ? 0.4 : w, y - (z === 1.2 ? 0.9 : 0), z], 0.14, 0.14, q, (v, P, N) => holz(0.2, P, N)); }
    // Mast, abgebrochen, mit Rah und Segel
    const mast = [[0, 0.2, 0.2], [0.25, 4, 0], [0.9, 8.9, -0.5]], mk = kurve(mast); F.rohr(mast, (t, a) => lerp(0.32, 0.2, t) * (t > 0.96 ? 0.55 + 0.45 * abs(sin(a * 2.5)) : 1), { seg: q ? 22 : 6, rs: q ? 14 : 6, k: K.holz, col: (t, a, P, N) => holz(0.5 + 0.1 * sin(a * 4), P, N) });
    const ra = [mk(0.8)[0] - 2.7, 6.5, 0.2], rb = [mk(0.8)[0] + 2.5, 8.15, -0.35], rm = [ra, [(ra[0] + rb[0]) / 2, 7.2, 0.15], rb], rk = kurve(rm); F.rohr(rm, t => 0.13 * (0.6 + 0.4 * sin(PI * t)), { seg: q ? 14 : 4, rs: q ? 8 : 4, k: K.holz, col: (t, a, P, N) => holz(0.6, P, N) });
    const sl = [], sg = q ? 72 : 10, sh = q ? 60 : 8, tief = u => 0.86 + 0.13 * noise(u * 5 + 2, 3) + 0.08 * noise(u * 17, 9) - 0.34 * smooth(0.06, 0, abs(u - 0.63)) - 0.2 * smooth(0.05, 0, abs(u - 0.18)); for (const [x, y, R] of [[0.32, 0.42, 0.1], [0.8, 0.56, 0.12]]) sl.push([x, y, R]);
    F.flaeche(sg, sh, (u, v0) => { const v = v0 * tief(u), p = rk(0.05 + u * 0.9), e = 0.6 + 0.55 * sin(PI * u), fal = 0.1 * sin(u * 26) * (1 - v * 0.6) + 0.12 * sin(v * 5 + u * 3); return [p[0] + 0.05 + v * 0.25 * (0.5 - u) * 2, p[1] - 0.1 - v * 3.9 - 0.25 * sin(PI * u) * v, p[2] + 0.12 + e * sin(PI * min(1, v * 0.85 + 0.08)) * 0.9 + fal]; },
      { zwei: true, auf: 0.12, k: K.stoff, weg: (u, v) => sl.some(s => hypot((u - s[0]) * (1 + 0.4 * noise(v * 20, 1)), (v - s[1]) * 0.6) < s[2] * (0.8 + 0.4 * noise(u * 18, v * 18))), col: (u, v, P) => { let c = mix([0.93, 0.82, 0.62], [0.56, 0.42, 0.36], smooth(0.15, 0.95, v + 0.25 * noise(u * 4, v * 3))); c = mal(c, 1 - 0.25 * smooth(0.45, 0.49, abs(((u * 5) % 1) - 0.5))); return mix(c, [0.6, 0.15, 0.13], 0.68 * smooth(0.17, 0.155, abs(u - 0.42)) * smooth(0.06, 0.09, v)); } });
    // Taue
    const tau = (a, b, h) => F.rohr([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h, (a[2] + b[2]) / 2], b], 0.032, { seg: q ? 12 : 3, rs: q ? 5 : 3, k: K.stoff, col: (t, u) => mal([0.55, 0.4, 0.22], 0.8 + 0.3 * sin(u + t * 90)) });
    const top = mk(0.86); for (const z of [-2.4, -1, 0.6]) tau(top, S(z, 1, -1), 0.1); tau(top, [0, 5.2, 8.4], 0.9); tau(rb, [rb[0] + 0.3, 3.4, 0.4], 0); tau(ra, S(3, 1, -1), 0.5);
    F.rohr([[0, 4.6, 7.9], [0, 5.5, 9.8], [0.1, 6.1, 11.3]], t => lerp(0.2, 0.09, t), { seg: q ? 10 : 3, rs: q ? 9 : 5, k: K.holz, col: (t, a, P, N) => holz(0.55, P, N) });
    // Hecklaterne
    F.rohr([[0, 5.6, -7.3], [0, 6.5, -7.6], [0, 6.7, -8]], 0.05, { seg: 6, rs: 5, k: K.metall, col: '#8a6a3c' });
    F.dreh([[0, 6.75], [0.12, 6.7], [0.3, 6.5], [0.26, 6.44], [0.22, 6.0], [0.28, 5.94], [0.1, 5.84], [0, 5.82]], { hart: 1, nu: q ? 12 : 6, form: (a, R, y) => [cos(a) * R, y, -8 + sin(a) * R], k: K.metall, glow: (u, v) => (v > 0.38 && v < 0.62 ? 1.1 : 0), col: (u, v) => (v > 0.38 && v < 0.62 ? [1, 0.62, 0.22] : [0.45, 0.28, 0.11]) });
    // Bewuchs
    const s1 = r => { const s = r() < 0.5 ? -1 : 1, z = -6.5 + r() * 12.5, t = 0.12 + r() * r() * 0.6, p = S(z, t, s), n = Nn(z, t, s); return [[p[0] + n[0] * 0.1, p[1] + n[1] * 0.1, z], n]; };
    pocken(F, r, q ? 150 : 45, q, s1, 0.13); for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, z = -6.6 + r() * 12.6; if (s > 0 && z > -2 && z < 3.6) continue; const p = S(z, 0.97, s); tanghang(F, r, [p[0] + s * 0.16, p[1], z], q ? 7 : 3, 1.7, q); }
    tanghang(F, r, [ra[0] + 0.3, ra[1], ra[2]], q ? 5 : 2, 1.4, q); tanghang(F, r, [0, 5.4, 8.5], q ? 6 : 2, 1.6, q);
    return F.build();
  },
  anchor(q = 1) {
    const F = new Form(), r = rng(111), m = (t, a, P) => { let c = mix([0.14, 0.17, 0.25], [0.42, 0.47, 0.52], clamp(P[1] / 4, 0, 1)); c = rost(c, P, 3); return erd(c, P[1], 0.9); };
    F.rohr([[0, 0.45, 0], [0, 2, 0], [0, 3.55, 0]], (t, a) => lerp(0.29, 0.17, t) * (1 + 0.1 * pow(abs(cos(a * 2)), 4)), { seg: q ? 14 : 3, rs: q ? 16 : 6, k: K.metall, col: m });
    F.rohr(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * TAU; return [cos(a) * 0.42, 3.92 + sin(a) * 0.42, 0]; }), 0.1, { seg: q ? 28 : 10, rs: q ? 9 : 4, offen: true, k: K.metall, col: m });
    F.rohr([[0, 3.05, -1.35], [0, 3.12, 0], [0, 3.05, 1.35]], t => 0.12 + 0.1 * sin(PI * t), { seg: q ? 14 : 3, rs: q ? 10 : 5, k: K.holz, col: (t, a, P, N) => HOLZ(0.4 + 0.25 * N[1] + 0.12 * noise(a * 3, t * 5)) });
    for (const t of [-0.32, 0.32]) F.dreh([[0.235, -0.07], [0.27, -0.05], [0.27, 0.05], [0.235, 0.07]], { hart: 1, nu: q ? 16 : 6, form: (a, R, y) => [cos(a) * R, 3.1 + sin(a) * R, t + y], k: K.metall, col: () => rot(0.35) });
    const B = Array.from({ length: 9 }, (_, i) => { const a = PI + i / 8 * PI, R = 1.55; return [cos(a) * R, 1.95 + sin(a) * 1.6, 0]; }); F.rohr(B, t => 0.13 + 0.17 * pow(sin(PI * t), 1.3), { seg: q ? 30 : 8, rs: q ? 12 : 5, k: K.metall, col: m });
    for (const s of [-1, 1]) F.flaeche(q ? 10 : 3, q ? 10 : 3, (u, v) => { const x = (u - 0.5) * 2, w = 0.52 * (1 - pow(v, 1.6)) * (0.85 + 0.15 * cos(x * 2)), y = 1.4 + v * 1.2; return [s * (1.5 - 0.22 * (y - 1.4) - 0.1 * (1 - x * x) + 0.05), y, x * w]; }, { zwei: true, k: K.metall, col: (u, v, P) => m(0, 0, P) });
    for (let i = 0; i < 9; i++) { const a = i * 0.42, R = 0.9 + i * 0.13, x = cos(a) * R + 0.1, z = sin(a) * R + 0.25, k = i % 2; const K1 = new Form(); K1.rohr(Array.from({ length: 9 }, (_, j) => { const b = j / 8 * TAU; return [cos(b) * 0.24, 0, sin(b) * 0.13]; }), 0.05, { seg: q ? 16 : 7, rs: q ? 7 : 3, offen: true, k: K.metall, col: (t, b, P) => rost([0.2, 0.23, 0.3], [P[0] + i, P[1], P[2]], 1) }); F.setze(K1, [x, 0.42, z], [k ? 1.2 : 0.15, -a - PI / 2, k ? 0.2 : 0]); }
    pocken(F, r, 40, q, r => { const a = PI * (1.1 + r() * 0.8), b = r() * TAU, w = 0.26; return [[cos(a) * 1.55 + cos(b) * w * cos(a), 1.95 + sin(a) * 1.6 + cos(b) * w * sin(a), sin(b) * w], [cos(b) * cos(a), cos(b) * sin(a), sin(b)]]; }, 0.075);
    tanghang(F, r, [0, 3, -1.1], q ? 6 : 3, 1.3, q); tanghang(F, r, [1.3, 2.2, 0], q ? 5 : 2, 0.9, q); tanghang(F, r, [0, 3, 0.8], q ? 4 : 2, 0.9, q);
    return F.build();
  },
  // Container mit Sicken, Türen, Beulen und Rostfahnen; die Grundfarbe kommt je Stück dazu
  container(q = 1) {
    const F = new Form(), r = rng(121), farbe = (P, N, h = 1) => { const y = clamp((P[1] + 0.3) / 2.6, 0, 1); let c = mal(mix([0.5, 0.46, 0.5], [0.98, 0.93, 0.86], y), h); const f = n3(P[0] * 1.3 + 2, P[1] * 0.55, P[2] * 1.3) * 0.7 + 0.45 * noise((P[2] + P[0]) * 5.5, P[1] * 0.5) + 0.5 * smooth(0.45, 0, y) + 0.22 * smooth(0.9, 1, y); c = mix(c, [0.3, 0.13, 0.08], smooth(0.22, 0.62, f) * 0.85); return erd(c, P[1] + 0.3, 1.2); };
    const beule = (y, z) => 0.13 * exp(-((y - 0.7) ** 2 * 2 + (z - 1.2) ** 2 * 1.4)), S = 11 * (q ? 8 : 4);
    for (const s of [-1, 1]) F.flaeche(S, q ? 8 : 2, (u, v) => { const z = -2.85 + u * 5.7, y = -0.2 + v * 2.4, t = (u * 11) % 1, w = smooth(0.08, 0.24, t) * smooth(0.92, 0.76, t); return [s * (1.18 + 0.085 * w - (s > 0 ? beule(y, z) : beule(y - 0.4, -z - 0.5) * 1.3)), y, z]; }, { zwei: true, k: K.lack, col: (u, v, P, N) => { const t = (u * 11) % 1; return farbe(P, N, 0.72 + 0.3 * smooth(0.08, 0.24, t) * smooth(0.92, 0.76, t)); } });
    F.flaeche(q ? 44 : 8, q ? 8 : 2, (u, v) => [(v - 0.5) * 2.5, 2.2 + 0.035 * abs(sin(u * 11 * PI)) - 0.1 * exp(-(((u - 0.35) * 6) ** 2 + ((v - 0.6) * 4) ** 2)), -2.9 + u * 5.8], { zwei: true, k: K.lack, col: (u, v, P, N) => farbe(P, N, 1.02) });
    F.flaeche(q ? 40 : 6, 3, (u, v) => { const t = (u * 5) % 1; return [(u - 0.5) * 2.4, -0.2 + v * 2.4, 2.84 + 0.07 * smooth(0.08, 0.24, t) * smooth(0.92, 0.76, t)]; }, { zwei: true, k: K.lack, col: (u, v, P, N) => farbe(P, N, 0.95) });
    for (const s of [-1, 1]) { // Türen, eine steht einen Spalt offen
      const D = new Form(); balken(D, [-s * 0.6, -0.18, 0], [-s * 0.6, 2.18, 0], 0.045, 0.56, q, (t, P, N) => farbe([P[0], P[1], P[2] - 3], N, 0.95 + 0.05 * sin(P[1] * 4)), { k: K.lack });
      for (const x of [0.32, 0.88]) { D.rohr([[-s * x, -0.12, -0.09], [-s * x, 2.12, -0.09]], 0.035, { seg: q ? 6 : 1, rs: q ? 7 : 3, k: K.metall, col: (t, a, P) => rost([0.55, 0.56, 0.58], P, x) }); balken(D, [-s * x, 0.92, -0.13], [-s * (x - 0.26), 0.86, -0.13], 0.02, 0.035, q, () => [0.5, 0.45, 0.42], { k: K.metall }); }
      F.setze(D, [s * 1.18, 0, -2.9], [0, s > 0 ? -0.42 : 0.04, 0]);
    }
    F.flaeche(1, 1, (u, v) => [(u - 0.5) * 2.3, -0.2 + v * 2.4, -2.62], { zwei: true, col: () => [0.03, 0.03, 0.06] });
    const rahm = (a, b, w = 0.085) => balken(F, a, b, w, w, q, (t, P, N) => farbe(P, N, 0.8), { k: K.lack, seg: q ? 6 : 1 }); for (const s of [-1, 1]) { for (const y of [-0.25, 2.24]) rahm([s * 1.24, y, -2.95], [s * 1.24, y, 2.95]); for (const e of [-1, 1]) rahm([s * 1.24, -0.32, e * 2.93], [s * 1.24, 2.32, e * 2.93], 0.1); } for (const e of [-1, 1]) for (const y of [-0.25, 2.24]) rahm([-1.24, y, e * 2.93], [1.24, y, e * 2.93]);
    pocken(F, r, 60, q, r => { const s = r() < 0.5 ? -1 : 1, z = (r() - 0.5) * 5.6, y = -0.1 + r() * r() * 1.3; return [[s * 1.25, y, z], [s, 0, 0]]; }, 0.085); for (let i = 0; i < 5; i++) tanghang(F, r, [1.32 * (i % 2 ? 1 : -1), 2.3, -2.5 + i * 1.2], q ? 5 : 2, 1.3, q);
    return F.build();
  },
  barrel(q = 1) {
    const F = new Form(), D = 14, prof = y => 0.42 + 0.125 * (1 - pow((y - 0.55) / 0.55, 2)), fuge = u => pow(abs(sin(u * D * PI)), 0.22), holz = (u, P, N) => { const i = Math.floor(((u % 1) + 1) % 1 * D); return erd(mix(mal(HOLZ(0.4 + 0.3 * ((i * 5) % 7) / 7 + 0.12 * noise(i * 3, P[1] * 5) + 0.12 * N[1]), 0.45 + 0.55 * fuge(u)), [0.16, 0.24, 0.1], smooth(0.35, 0, P[1] + 0.15 * noise(u * 9, 2)) * 0.7), P[1], 0.4); };
    F.flaeche(q ? D * 5 : D, q ? 10 : 3, (u, v) => { const a = u * TAU, y = v * 1.1, R = prof(y) * (0.96 + 0.04 * fuge(u)); return [cos(a) * R, y, sin(a) * R]; }, { zu: true, k: K.holz, col: (u, v, P, N) => holz(u, P, N) });
    for (const [y, o] of [[1.04, 1], [0.03, 0]]) F.flaeche(q ? 28 : 10, 3, (u, v) => { const a = u * TAU, R = [0.43, 0.38, 0.375, 0][Math.round(v * 3)]; return [cos(a) * R, [1.1, 1.1, y, y][Math.round(v * 3)] * (o ? 1 : 0) + (o ? 0 : [0, 0, 0.05, 0.05][Math.round(v * 3)]), sin(a) * R]; }, { zu: true, zwei: !o, auf: o ? 0.4 : 0, k: K.holz, col: (u, v, P) => mal(HOLZ(v < 0.4 ? 0.75 : 0.45), abs(((P[0] * 6.3) % 1 + 1) % 1 - 0.5) > 0.44 && v > 0.5 ? 0.5 : 1) });
    for (const y of [0.13, 0.34, 0.76, 0.97]) F.flaeche(q ? 36 : 10, 3, (u, v) => { const a = u * TAU, i = Math.round(v * 3), h = [-0.045, -0.04, 0.04, 0.045][i], R = prof(y + h) + [0, 0.022, 0.022, 0][i]; return [cos(a) * R, y + h, sin(a) * R]; }, { zu: true, k: K.metall, col: (u, v, P) => rost([0.2, 0.22, 0.28], [P[0] * 2, P[1] * 3, P[2] * 2], y) });
    const r = rng(131); pocken(F, r, 14, q, r => { const a = r() * 2, y = r() * 0.5; return [[cos(a) * prof(y), y, sin(a) * prof(y)], [cos(a), 0, sin(a)]]; }, 0.05); F.rohr([[0, 0.6, 0.52], [0, 0.6, 0.6]], 0.06, { seg: 2, rs: 7, k: K.holz, col: '#c79a68' });
    return F.build();
  },
  // Leuchtpilze mit Lamellen, Manschette und Tupfen
  shroom(q = 1) {
    const F = new Form(), stiel = verlauf('#5b4a96', '#a596dc', '#f0e6ff');
    for (const [x, z, h, R, c0, c1, c2, sd] of [[0, 0, 3.2, 1.2, '#1c7fb8', '#3fd6e2', '#c9fff2', 1], [1.2, 0.5, 1.9, 0.8, '#5c3fc4', '#9a7dff', '#e8d9ff', 2], [-0.8, 0.9, 1.3, 0.6, '#b8409f', '#ff86dc', '#ffe0f4', 3], [0.7, 1.15, 0.7, 0.3, '#1c7fb8', '#5fe6e6', '#d9fff6', 4], [-0.95, -0.5, 0.95, 0.38, '#5c3fc4', '#a98cff', '#efe3ff', 5]]) {
      const hut = verlauf(c0, c1, c1, c2), lx = sin(sd * 2.2) * 0.16 * h, lz = cos(sd * 1.7) * 0.12 * h, tx = x + lx * 0.2, tz = z + lz * 0.2, nk = sin(sd * 3) * 0.14, H = R * 0.74;
      F.rohr([[x - lx * 0.4, -0.2, z - lz * 0.4], [x - lx * 0.6, h * 0.35, z - lz * 0.6], [x, h * 0.75, z], [tx, h, tz]], t => R * (0.2 - 0.1 * pow(t, 0.6) + (t > 0.9 ? (t - 0.9) * 0.7 : 0)), { seg: q ? 12 : 4, rs: q ? 12 : 5, k: K.haut, glow: t => 0.12 + 0.35 * t * t, col: (t, a, P) => erd(mal(stiel(t), 0.93 + 0.07 * sin(a * 6)), P[1], 0.5) });
      const kipp = (a, r, y) => { const X = cos(a) * r, Z = sin(a) * r; return [tx + X * cos(nk) - y * sin(nk), h + X * sin(nk) + y * cos(nk), tz + Z]; }, rand = a => 1 + 0.045 * sin(a * 3 + sd) + 0.02 * sin(a * 7);
      const pr = [[0, 0.62], [0.34, 0.58], [0.66, 0.42], [0.9, 0.14], [1, -0.06], [0.98, -0.13], [0.93, -0.11]]; F.dreh(pr, { nu: q ? (R > 0.5 ? 40 : 20) : 12, nv: q ? (R > 0.5 ? 16 : 9) : 5, k: K.haut, form: (a, r, y) => kipp(a, r * R * rand(a), y * H * 1.15), glow: (u, v) => 0.22 + 0.6 * smooth(0.35, 1, v), col: (u, v) => { return hut(0.1 + pow(1 - v, 1.4) * 0.45 + smooth(0.7, 0.97, v) * 0.85); } });
      const hk = kurve(pr.map(k => [k[0], k[1], 0])); for (let i = 0; i < (R > 0.5 ? (q ? 15 : 7) : q ? 7 : 0); i++) { const a = i * 2.39996 + sd, t = 0.07 + 0.47 * sqrt(i / 15), [e, y] = hk(t), g = R * (0.05 + 0.05 * abs(sin(i * 3.7 + sd))); F.ball(kipp(a, e * R * rand(a), y * H * 1.15 + g * 0.1), [g, g * 0.42, g], { nu: q ? 10 : 5, nv: q ? 4 : 2, bis: 0.6, dreh: -cos(a) * e * 0.75 + nk, k: K.haut, glow: 0.35, col: (u, v) => mix(hut(1), hut(0.75), v * v) }); }
      const lam = q ? (R > 1 ? 44 : R > 0.5 ? 30 : 14) : 6; F.flaeche(lam * 2, q ? 3 : 2, (u, v) => { const i = Math.round(u * lam * 2) % 2, a = u * TAU, r = lerp(0.95, 0.13, v), y = lerp(-0.09, 0.1, pow(v, 0.7)) - (i && q ? 0.15 * sin(PI * min(1, v * 0.9 + 0.1)) : 0); return kipp(a, r * R * rand(a), y * H * 1.15); }, { zu: true, zwei: true, k: K.haut, glow: (u, v) => 0.85 - 0.3 * v, col: (u, v) => { const i = Math.round(u * lam * 2) % 2; return i || !q ? mix(hut(1), hut(0.6), v * 0.6) : hut(0.18); } });
      if (R > 0.5) F.dreh([[0.12, 0], [0.24, -0.05], [0.3, -0.16]], { nu: q ? 22 : 7, nv: q ? 4 : 1, zwei: true, k: K.haut, form: (a, r, y) => [tx - lx * 0.1 + cos(a) * r * R, h * 0.8 + y * R * (1 + 0.2 * sin(a * 6)), tz - lz * 0.1 + sin(a) * r * R], glow: 0.3, col: (u, v) => mix([0.9, 0.82, 1], hut(0.7), v * 0.6) });
    }
    return F.build();
  },
  // Felsnadel: Bündel kantiger Säulen mit schrägen Bruchflächen, an der Basis glühende Kristalle
  spire(q = 1) {
    const F = new Form(), r = rng(21), c = verlauf('#2a2263', '#54479c', '#8a78cf', '#c9b8f2');
    const S = [[0, 0, 0.74, 5.25, 0.42, -0.25], [0.62, -0.38, 0.5, 3.7, 0.6, -0.35], [-0.6, -0.3, 0.5, 4.1, 0.05, -0.35], [-0.25, 0.62, 0.52, 3.0, 0.1, 0.25], [0.55, 0.45, 0.44, 2.1, 0.45, 0.25], [-0.95, 0.42, 0.42, 1.75, -0.25, 0.2], [1.15, -0.05, 0.3, 1.2, 0.35, 0.05], [-0.15, -0.95, 0.4, 1.9, 0.05, -0.3]];
    for (const [x, z, R, H, nx, nz] of S) F.saeule([x, -0.3, z], [nx, nz], R, H, q ? 6 : 5, r, q, (t, h, P) => erd(mal(c(0.08 + 0.72 * t), 0.86 + 0.28 * h), P[1], 1.5), hex('#e2d4ff'));
    const ey = verlauf('#1b5f9e', '#3fcfee', '#d4fbff'), vi = verlauf('#4b2f9e', '#a878ff', '#f3dcff'); for (const [x, z, dx, dz, l, w, c] of [[1.1, 0.45, 0.5, 0.2, 2.2, 0.22, ey], [1.35, 0.15, 0.85, -0.15, 1.35, 0.16, ey], [0.95, 0.85, 0.3, 0.6, 1.25, 0.17, ey], [-0.9, 0.95, -0.35, 0.45, 1.5, 0.18, vi], [-1.3, 0.7, -0.75, 0.3, 1.0, 0.13, vi], [0.2, 1.1, 0.05, 0.6, 0.8, 0.13, ey]]) F.nadel([x, -0.05, z], [dx, 1, dz], l, w, 6, c, 0.35, 1.25);
    if (q) for (const [x, z, dx, dz] of [[0.95, 0.65, 0.7, 0.5], [1.3, 0.35, 0.9, 0.35], [-0.95, 0.75, -0.6, 0.7], [0.4, 1.0, 0.3, 0.8]]) F.nadel([x, -0.05, z], [dx, 0.8, dz], 0.55, 0.08, 6, ey, 0.4, 1.2);
    return F.build();
  },
  glowgrass(q = 1) {
    const F = new Form(), r = rng(141), st = verlauf('#3b3489', '#7a6ad0', '#8fe6f2'); for (let i = 0; i < 7; i++) { const a = i * 0.95, h = 0.75 + (i % 3) * 0.42, l = 0.2 + r() * 0.3, x = cos(a) * 0.12, z = sin(a) * 0.12, c = i % 2 ? '#7cf3ff' : '#e0a6ff', T = [x + cos(a) * l, h * 0.94, z + sin(a) * l]; F.rohr([[x, -0.05, z], [x + cos(a) * l * 0.12, h * 0.6, z + sin(a) * l * 0.12], [x + cos(a) * l * 0.6, h * 1.02, z + sin(a) * l * 0.6], T], t => lerp(0.026, 0.012, t), { seg: q ? 9 : 3, rs: q ? 5 : 3, k: K.blatt, glow: t => 0.5 * t * t, col: t => st(t) }); F.dreh([[0, 0.05], [0.035, 0.02], [0.085, -0.07], [0.075, -0.14], [0, -0.18]], { nu: q ? 9 : 5, nv: q ? 7 : 3, p: T, k: K.haut, glow: 1.25, col: (u, v) => mix(hex(c), [1, 1, 1], 0.5 * v * v) }); }
    for (let i = 0; i < (q ? 9 : 4); i++) { const a = r() * TAU; halm(F, 0, 0, a, 0.35 + r() * 0.3, 0.9, 0.035, q ? 5 : 2, v => erd(st(v * 0.8), v * 0.3, 0.2), { glow: (u, v) => 0.25 * v }); }
    return F.build();
  },
  // Walskelett: Wirbel mit Fortsätzen, Rippenbögen, Bartenwalschädel
  whale(q = 1) {
    const F = new Form(), r = rng(151), pts = []; for (let i = 0; i <= 10; i++) pts.push([sin(i * 0.3) * 1.2, 1.2 + sin(i / 10 * PI) * 5.5, -14 + i * 3]); const cv = kurve(pts), kn = verlauf('#8d7f9e', '#d9c9bd', '#fbf0d9', '#fffaea');
    const bein = (P, N, h = 0) => { let c = kn(0.42 + N[1] * 0.42 + h + 0.12 * n3(P[0] * 1.3, P[1] * 1.3, P[2] * 1.3)); const g = smooth(0.2, 0.5, n3(P[0] * 0.5 + 4, P[1] * 0.6, P[2] * 0.5) + 0.3 * smooth(2, 0, P[1])); c = mix(c, [0.2, 0.36, 0.42], g * 0.55); return erd(c, P[1], 1.6); };
    const n = 30; for (let i = 0; i < n; i++) { const t = 0.01 + i / n * 0.955, p = cv(t), e = cv(min(1, t + 0.01)), d = norm(minus(e, cv(max(0, t - 0.01)))), g = 0.3 + 0.5 * pow(sin(PI * (0.08 + t * 0.8)), 0.8); // Wirbel
      F.rohr([[0, 1, 2].map(j => p[j] - d[j] * 0.36 * (0.6 + g)), p, [0, 1, 2].map(j => p[j] + d[j] * 0.36 * (0.6 + g))], (s, a) => g * (0.78 + 0.22 * pow(abs(s * 2 - 1), 2)), { seg: q ? 6 : 1, rs: q ? 14 : 6, k: K.stein, col: (s, a, P, N) => bein(P, N) });
      if (t < 0.93) { const hh = g * (1.5 + 0.4 * sin(i)); balken(F, [p[0], p[1] + g * 0.6, p[2]], [p[0], p[1] + g * 0.7 + hh, p[2] - 0.5 * g], k => (0.08 + g * 0.05) * (1.5 - k * 0.9) , g * 0.4, q, (s, P, N) => bein(P, N, s * 0.1), { k: K.stein, seg: q ? 4 : 1 }); for (const s of [-1, 1]) F.rohr([[p[0] + s * g * 0.5, p[1], p[2]], [p[0] + s * g * 1.3, p[1] + 0.02, p[2] - 0.08], [p[0] + s * g * 2, p[1] - 0.2, p[2] - 0.2]], k => g * 0.3 * (1 - 0.45 * k), { flach: 0.4, quer: [0, 0, 1], seg: q ? 5 : 1, rs: q ? 9 : 4, k: K.stein, col: (k, a, P, N) => bein(P, N) }); } }
    for (let i = 0; i < 12; i++) { const t = 0.3 + i * 0.05, p = cv(t), w = 3.7 * sin((i + 2.2) / 15 * PI) + 0.7; for (const s of [-1, 1]) { const ab = (i === 3 && s > 0) || (i === 9 && s < 0), P = [[p[0] + s * 0.5, p[1] + 0.05, p[2]], [p[0] + s * w * 0.75, p[1] + 0.12, p[2] - 0.1], [p[0] + s * w * 1.1, p[1] * 0.72, p[2] + 0.1], [p[0] + s * w * 1.12, p[1] * 0.34, p[2] + 0.35], [p[0] + s * w * 0.72, -0.7, p[2] + 0.55]]; if (ab) P.length = 3; F.rohr(P, k => 0.26 * (1 - 0.35 * k) * (0.85 + 0.3 * sin(PI * k)), { seg: q ? 20 : 6, rs: q ? 9 : 4, flach: 0.62, quer: [0, 0, 1], k: K.stein, col: (k, a, B, N) => bein(B, N, 0.05) }); } }
    const kopf = 14.6, R = 10; // Schädel: breiter Hirnteil, langer gewölbter Oberkiefer
    F.flaeche(q ? 64 : 12, q ? 60 : 9, (u, v) => { const a = u * TAU, t = v, w = (t < 0.28 ? lerp(1.1, 2.75, pow(sin(t / 0.28 * PI / 2), 0.8)) : lerp(2.75, 0.16, pow((t - 0.28) / 0.72, 0.85))), hh = (t < 0.28 ? lerp(0.9, 1.75, sin(t / 0.28 * PI / 2)) : lerp(1.75, 0.18, pow((t - 0.28) / 0.72, 0.6))), e = v === 0 || v === 1 ? 0 : 1, cx = cos(a), sy = sin(a), auge = exp(-(((t - 0.27) / 0.05) ** 2)) * exp(-((abs(cx) - 0.95) ** 2) * 60) * 0.32, kamm = 0.22 * exp(-cx * cx * 30) * max(0, sy) * smooth(0.95, 0.2, t); return [0.4 + cx * w * (1 - auge) * e, 1.55 + 0.5 * sin(t * PI) - 1.1 * t * t + (sy > 0 ? sy * hh * (1 + kamm) : sy * hh * 0.35) * e, kopf + t * R]; }, { zu: true, k: K.stein, col: (u, v, P, N) => { const a = u * TAU, d = exp(-(((v - 0.27) / 0.055) ** 2)) * smooth(0.8, 0.97, abs(cos(a))); const naht = max(exp(-((cos(a) - 0.02 * sin(v * 60)) ** 2) * 900) * smooth(0.3, 0.42, v), exp(-((v - 0.36 - 0.03 * abs(cos(a)) - 0.006 * sin(a * 40)) ** 2) * 16000)) * (sin(a) > 0 ? 1 : 0); return mix(mix(bein(P, N, 0.06), [0.09, 0.06, 0.16], d * 0.85), [0.3, 0.22, 0.28], naht * 0.6); } });
    for (const s of [-1, 1]) { F.rohr([[0.4 + s * 2.3, 0.85, 16.6], [0.4 + s * 3.25, 0.35, 19.2], [0.4 + s * 2.4, 0.3, 22.4], [0.4 + s * 0.35, 0.42, 25.3]], t => lerp(0.42, 0.24, t), { seg: q ? 26 : 8, rs: q ? 12 : 5, flach: 1.25, k: K.stein, col: (t, a, P, N) => bein(P, N, 0.05) }); F.ball([0.4 + s * 2.55, 1.5, 17.2], [0.3, 0.36, 0.42], { nu: q ? 14 : 7, nv: q ? 9 : 5, col: () => [0.05, 0.03, 0.12] }); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 0.4 + s * (4.2 + i * 0.75), z = 11.2 - i * 0.35 + abs(i - 1.5) * 0.3; F.rohr([[x - s * 0.25 * i, 0.1, z + 0.3], [x + s * 0.5, 0.16, z - 0.8], [x + s * 1.1, 0.06, z - 1.9 + i * 0.35]], t => 0.15 * (0.75 + 0.45 * pow(abs(sin(t * PI * 3 + PI / 2)), 3)) * (1 - 0.3 * t), { seg: q ? 22 : 5, rs: q ? 9 : 4, k: K.stein, col: (t, a, P, N) => bein(P, N, 0.05) }); } // Flossenknochen
    const c = verlauf('#1b5f9e', '#3fcfee', '#d4fbff'); for (let i = 0; i < 9; i++) { const a = r() * TAU, b = i % 3; F.nadel([b ? -2 + r() * 5 : -1.6, -0.1, [13.6, 2, -5][b] + r() * 1.6], [cos(a) * 0.5, 1, sin(a) * 0.5], 0.7 + r() * 0.9, 0.13 + r() * 0.07, 6, c, 0.35, 1.2); }
    if (q) for (let i = 0; i < 6; i++) { const p = cv(0.18 + i * 0.12); tanghang(F, r, [p[0] + (r() - 0.5), p[1] - 0.3, p[2]], 4, 1.8, q, verlauf('#2a3f6e', '#4f7fae', '#8fe0e0')); }
    return F.build();
  },

  // ---- Bewuchs ohne Hindernis
  wiese(q = 1) { // kurzes, sattes Gras
    const F = new Form(), r = rng(201); for (let i = 0; i < (q ? 34 : 18); i++) { const a = r() * TAU, d = sqrt(r()) * 0.5, h = 0.2 + r() * 0.32, t = r(); halm(F, cos(a) * d, sin(a) * d, a + (r() - 0.5) * 1.5, h, 0.35 + r() * 0.5, q ? 0.03 : 0.042, q ? 4 : 2, v => erd(mal(laubgruen(0.1 + v * 0.75 + t * 0.15), 0.92 + t * 0.16), v * h, 0.16), { auf: 0.65 }); } return F.build();
  },
  klee(q = 1) {
    const F = new Form(), r = rng(203), bl = (x, z, h, s) => { for (let k = 0; k < 3; k++) { const a = r() * 0.2 + k / 3 * TAU + x * 9; F.flaeche(q ? 2 : 1, q ? 4 : 2, (u, v) => { const e = (u - 0.5) * 2, w = s * 0.5 * pow(sin(PI * min(0.97, 0.08 + v * 0.8)), 0.75), L = s * v * (v > 0.95 ? 1 - 0.14 * (1 - abs(e)) : 1); return [x + cos(a) * L - sin(a) * e * w, h + s * 0.22 * v + abs(e) * w * 0.3, z + sin(a) * L + cos(a) * e * w]; }, { zwei: true, auf: 0.7, k: K.blatt, col: (u, v) => mix(laubgruen(0.3 + v * 0.4), [0.75, 0.85, 0.55], exp(-((v - 0.55) ** 2) * 90) * 0.45) }); } };
    for (let i = 0; i < (q ? 16 : 7); i++) { const a = r() * TAU, d = sqrt(r()) * 0.55, h = 0.06 + r() * 0.12; bl(cos(a) * d, sin(a) * d, h, 0.11 + r() * 0.05); } for (let i = 0; i < 3; i++) { const a = r() * TAU, d = r() * 0.4, x = cos(a) * d, z = sin(a) * d; F.rohr([[x, 0, z], [x + 0.02, 0.24, z]], 0.01, { seg: 1, rs: 3, k: K.blatt, col: laubgruen(0.4) }); F.ball([x + 0.02, 0.27, z], 0.055, { nu: q ? 9 : 5, nv: q ? 7 : 3, r: (x, y, z) => 1 + 0.16 * sin(x * 19) * sin(y * 17 + z * 13), k: K.blatt, col: (u, v) => mix([1, 0.9, 0.86], [0.93, 0.58, 0.66], v) }); } return F.build();
  },
  nelke(q = 1) { // Grasnelke: rosa Köpfchen über einem Polster
    const F = new Form(), r = rng(205); for (let i = 0; i < (q ? 26 : 8); i++) { const a = r() * TAU; halm(F, cos(a) * 0.1 * r(), sin(a) * 0.1 * r(), a, 0.2 + r() * 0.12, 0.9, 0.018, q ? 4 : 2, v => erd(laubgruen(0.15 + v * 0.6), v * 0.2, 0.15)); }
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + r(), d = 0.06 + r() * 0.2, h = 0.34 + r() * 0.22, x = cos(a) * d, z = sin(a) * d; F.rohr([[x * 0.3, 0, z * 0.3], [x * 0.6, h * 0.6, z * 0.6], [x, h, z]], 0.011, { seg: q ? 4 : 1, rs: 3, k: K.blatt, col: t => laubgruen(0.3 + t * 0.4) }); F.ball([x, h + 0.02, z], [0.085, 0.066, 0.085], { nu: q ? 14 : 6, nv: q ? 9 : 3, k: K.blatt, r: (x, y, z) => 1 + 0.2 * sin(x * 21 + y * 5) * sin(z * 21), col: (u, v) => mix([1, 0.62, 0.76], [0.72, 0.2, 0.44], clamp(v * 1.3 - 0.1 + 0.18 * sin(u * 44), 0, 1)) }); } return F.build();
  },
  margerite(q = 1) {
    const F = new Form(), r = rng(207); for (let i = 0; i < (q ? 12 : 5); i++) { const a = r() * TAU; halm(F, cos(a) * 0.12, sin(a) * 0.12, a, 0.22 + r() * 0.16, 0.8, 0.032, q ? 4 : 2, v => erd(laubgruen(0.2 + v * 0.5), v * 0.2, 0.15)); }
    for (let i = 0; i < 5; i++) { const a = i * 1.35 + r(), d = 0.08 + r() * 0.24, h = 0.36 + r() * 0.3, x = cos(a) * d, z = sin(a) * d, n = q ? 11 : 6, kp = 0.35 * (r() - 0.3); F.rohr([[x * 0.3, 0, z * 0.3], [x * 0.55, h * 0.55, z * 0.55], [x, h, z]], 0.012, { seg: q ? 4 : 1, rs: 3, k: K.blatt, col: t => laubgruen(0.25 + t * 0.4) });
      for (let k = 0; k < n; k++) { const b = k / n * TAU + r() * 0.12; F.flaeche(q ? 2 : 1, q ? 3 : 1, (u, v) => { const e = (u - 0.5) * 2, w = (q ? 0.034 : 0.06) * (0.45 + 0.75 * sin(PI * min(0.86, v * 0.8 + 0.12))), L = 0.03 + 0.12 * v; return [x + cos(b) * L - sin(b) * e * w, h + 0.02 - 0.05 * v * v + kp * cos(b) * L + 0.012 * abs(e), z + sin(b) * L + cos(b) * e * w]; }, { zwei: true, auf: 0.7, k: K.blatt, col: (u, v) => mix([0.86, 0.82, 0.9], [1, 0.98, 0.94], v) }); } F.ball([x, h + 0.02, z], [0.044, 0.032, 0.044], { nu: q ? 9 : 5, nv: q ? 6 : 3, k: K.blatt, col: (u, v) => mix([1, 0.76, 0.15], [0.8, 0.42, 0.06], v) }); } return F.build();
  },
  distel(q = 1) { // Stranddistel: silberblau, mit gezacktem Kragen
    const F = new Form(), r = rng(209), c = verlauf('#46707c', '#7fa9ad', '#cfe3d6'), D = verlauf('#3d5c9c', '#6f8fd6', '#cdd9ff'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * 0.3, l = 0.34 + r() * 0.18; F.flaeche(q ? 6 : 2, q ? 6 : 2, (u, v) => { const e = (u - 0.5) * 2, z = 0.75 + 0.35 * abs(sin(v * 11)), w = 0.14 * pow(sin(PI * (0.12 + v * 0.86)), 0.6) * (abs(e) > 0.6 ? z : 1); return [cos(a) * l * v - sin(a) * e * w, 0.04 + 0.24 * v - 0.2 * v * v + abs(e) * 0.05 + 0.03 * sin(u * 12 + v * 9), sin(a) * l * v + cos(a) * e * w]; }, { zwei: true, auf: 0.5, k: K.blatt, col: (u, v, P) => erd(mix(c(0.25 + v * 0.6), [0.9, 0.95, 0.9], exp(-((u - 0.5) ** 2) * 200) * 0.5), P[1], 0.12) }); }
    for (let i = 0; i < 4; i++) { const a = i * 1.7, d = i ? 0.16 : 0, h = i ? 0.36 + r() * 0.12 : 0.6, x = cos(a) * d, z = sin(a) * d; F.rohr([[0, 0, 0], [x * 0.5, h * 0.5, z * 0.5], [x, h, z]], 0.018, { seg: 3, rs: q ? 5 : 3, k: K.blatt, col: t => D(0.3 + t * 0.3) }); F.ball([x, h + 0.05, z], [0.06, 0.085, 0.06], { nu: q ? 10 : 5, nv: q ? 8 : 3, k: K.blatt, r: (x, y, z) => 1 + 0.18 * sin(y * 24) * sin(x * 16 + z * 16), col: (u, v) => D(1 - v) }); for (let k = 0; k < (q ? 9 : 5); k++) { const b = k / (q ? 9 : 5) * TAU; F.nadel([x, h, z], [cos(b), 0.45, sin(b)], 0.17, 0.018, 3, t => D(0.35 + t * 0.6), 0, 0, K.blatt); } } return F.build();
  },
  // Windschiefe Kiefer
  kiefer(q = 1) {
    const F = new Form(), r = rng(211), ri = verlauf('#4a3140', '#8a5a48', '#c98d66'), S = [[0, -0.4, 0], [0.12, 1.1, 0.1], [0.75, 2.3, -0.1], [1.7, 3.35, 0.15], [2.9, 4.05, 0]], sk = kurve(S), nad = verlauf('#143a3a', '#2c6246', '#689248', '#bcc56a');
    F.rohr(S, (t, a) => lerp(0.34, 0.1, pow(t, 0.8)) * (1 + 0.1 * noise(a * 2.2, t * 11) + 0.06 * sin(a * 5 + t * 14)) * (t < 0.12 ? 1.5 - t * 4 : 1), { seg: q ? 26 : 7, rs: q ? 16 : 6, k: K.holz, col: (t, a, P, N) => erd(ri(0.25 + t * 0.4 + 0.25 * noise(a * 3, t * 14) + 0.2 * N[1]), P[1], 1) });
    const dach = (x, y, z, w, h, d, sd) => F.ball([x, y, z], [w, h, d], { nu: q ? 34 : 14, nv: q ? 15 : 7, k: K.blatt, r: (a, b, c) => (1 + 0.22 * n3(a * 2.3 + sd, b * 2.3, c * 2.3)) * (q ? 0.92 + 0.16 * abs(n3(a * 6 + sd, b * 6, c * 6)) : 1.06) * (b < 0 ? 0.72 : 1), col: (u, v, P, N) => nad(clamp(0.42 + N[1] * 0.42 + 0.34 * n3(P[0] * 3 + sd, P[1] * 3, P[2] * 3) + 0.1 * N[0], 0, 1)), auf: 0.2 }), busch = (x, y, z, w, h, d) => { if (q) for (let i = 0; i < 230 * w; i++) { const a = i * 2.39996, e = 1.02 - 1.0 * (i / (230 * w)), l = sqrt(max(0, 1 - e * e)), t = 0.4 + 0.42 * e + 0.2 * r(); halm(F, x + cos(a) * l * w * 0.93, z + sin(a) * l * d * 0.93, a + (r() - 0.5) * 1.4, 0.13 + r() * 0.12, 0.5 + 1.1 * l, 0.028, 2, v => nad(t - 0.1 + v * 0.22), { y: y + e * h * 0.84, min: -9, auf: 0.65 }); } };
    for (const [t, dx, dy, dz, w] of [[0.5, 0.9, 0.55, 1.25, 1.05], [0.62, 1.4, 0.75, -1.1, 1.15], [0.8, 1.5, 0.5, 0.75, 1.1], [1, 0.75, 0.3, -0.25, 1.35], [0.88, -0.5, 1.15, -0.2, 1.0], [0.42, -0.75, 1.0, -0.35, 0.65]]) { const p = sk(t), e = [p[0] + dx, p[1] + dy, p[2] + dz]; F.rohr([p, [p[0] + dx * 0.55, p[1] + dy * 0.3, p[2] + dz * 0.6], e], k => lerp(0.1, 0.04, k), { seg: q ? 8 : 2, rs: q ? 7 : 3, k: K.holz, col: (k, a, P, N) => ri(0.35 + 0.3 * N[1]) }); dach(e[0], e[1] + 0.12, e[2], w, w * 0.42, w * 0.82, t * 20 + dx); busch(e[0], e[1] + 0.12, e[2], w, w * 0.42, w * 0.82); if (q) dach(e[0] - w * 0.5, e[1] + 0.3, e[2] + 0.3, w * 0.55, w * 0.3, w * 0.5, t * 9 + 3); }
    return F.build();
  },
  kiesel(q = 1) {
    const F = new Form(), r = rng(213), C = ['#b9a99c', '#8f8d98', '#d9c6ae', '#a98d80', '#c9c6c4', '#7f8794']; for (let i = 0; i < 11; i++) { const a = r() * TAU, d = pow(r(), 0.7) * 0.85, s = i < 3 ? 0.15 + r() * 0.08 : 0.045 + r() * 0.07, c = hex(C[i % 6]), b = r() < 0.35, ph = r() * 9, x = cos(a) * d, z = sin(a) * d * 0.7; F.ball([x, s * 0.22, z], [s * (1 + r() * 0.5), s * 0.62, s * (0.8 + r() * 0.3)], { nu: q ? 13 : 6, nv: q ? 7 : 3, bis: 0.75, k: K.stein, r: (x, y, z) => 1 + 0.08 * n3(x * 1.5 + ph, y, z * 1.5), col: (u, v, P, N) => { let k = mal(c, 0.72 + 0.4 * N[1]); if (b && abs((P[0] - x) / s + (P[2] - z) / s * 0.4 - 0.2) < 0.16) k = [0.92, 0.88, 0.82]; return k; } }); } return F.build();
  },
  splitter(q = 1) { // Muschelbruch, blass, damit ihn niemand für ein Fundstück hält
    const F = new Form(), r = rng(215), C = ['#efe0cf', '#d9bfae', '#c9b8bd', '#f3e9dc', '#cdb299']; for (let i = 0; i < 12; i++) { const a = r() * TAU, d = pow(r(), 0.7) * 0.9, x = cos(a) * d, z = sin(a) * d * 0.55, s = 0.05 + r() * 0.06, w = r() * TAU, b = 0.8 + r() * 1.7, c = hex(C[i % 5]); F.flaeche(q ? 5 : 2, q ? 3 : 1, (u, v) => { const e = w + (u - 0.5) * b, R = s * (0.25 + v) * (1 + 0.06 * cos(u * 25)); return [x + cos(e) * R, 0.012 + s * 0.42 * (1 - pow(v, 2)) + 0.01 * i % 0.03, z + sin(e) * R]; }, { zwei: true, auf: 0.3, k: K.glas, col: (u, v) => mal(c, 0.75 + 0.3 * v + 0.07 * sin(v * 16)) }); } return F.build();
  },
  queller(q = 1) { // Priel-Pflanze: gegliederte, fleischige Stängel
    const F = new Form(), r = rng(217), c = verlauf('#6d2f48', '#b04a48', '#a07a45', '#8fa552'); for (let i = 0; i < (q ? 10 : 6); i++) { const a = r() * TAU, l = 0.05 + r() * 0.2, h = 0.22 + r() * 0.26, x = cos(a) * l * 0.5, z = sin(a) * l * 0.5; const zw = (p, e, w, n) => F.rohr([p, [lerp(p[0], e[0], 0.6), lerp(p[1], e[1], 0.45), lerp(p[2], e[2], 0.6)], e], t => w * (0.72 + 0.28 * abs(sin(t * PI * n + 0.5))) * (t > 0.95 ? 0.4 : 1), { seg: q ? n * 2 : 1, rs: q ? 4 : 3, offen: true, k: K.blatt, col: (t, b, P) => erd(c(clamp(P[1] / 0.42 + 0.05, 0, 1)), P[1], 0.12) }); zw([x, -0.03, z], [x + cos(a) * l, h, z + sin(a) * l], 0.026, 5); if (q) for (const s of [-1, 1]) zw([x + cos(a) * l * 0.4, h * 0.42, z + sin(a) * l * 0.4], [x + cos(a + s * 0.9) * (l * 0.5 + 0.09), h * 0.8, z + sin(a + s * 0.9) * (l * 0.5 + 0.09)], 0.02, 3); } return F.build();
  },
  tang(q = 1) { // angespülter Tang, flach
    const F = new Form(), r = rng(219), c = verlauf('#4a3b2c', '#7a6535', '#a88f4c'); for (let i = 0; i < (q ? 13 : 7); i++) { const a = (r() - 0.5) * 0.9 + (i % 2 ? PI : 0), x0 = (r() - 0.5) * 0.9, z0 = (r() - 0.5) * 0.5, l = 0.4 + r() * 0.6, w = 0.05 + r() * 0.05, ph = r() * 9, y = 0.02 + r() * 0.06; F.flaeche(q ? 2 : 1, q ? 9 : 3, (u, v) => { const e = (u - 0.5) * 2, b = a + 0.9 * sin(v * 3 + ph), k = w * sin(PI * (0.08 + v * 0.88)) + 0.008; return [x0 + cos(a) * l * (v - 0.4) + cos(b + 1.6) * 0.1 - sin(b) * e * k, y + 0.03 * abs(sin(v * 11 + ph)) + 0.02 * abs(e) * sin(v * 24), z0 + sin(a) * l * (v - 0.4) + sin(b + 1.6) * 0.1 + cos(b) * e * k]; }, { zwei: true, auf: 0.55, k: K.blatt, col: (u, v) => c(0.15 + v * 0.7 + 0.12 * sin(v * 24)) }); if (q && i % 3 === 0) F.ball([x0 + cos(a) * 0.1, 0.05, z0 + sin(a) * 0.1], [0.05, 0.036, 0.036], { nu: 7, nv: 5, k: K.haut, col: '#a89446' }); } return F.build();
  },
  wurm(q = 1) { // Kringel vom Wattwurm
    const F = new Form(), P = []; for (let i = 0; i < 26; i++) { const a = i * 0.72, d = 0.17 * (1 - i / 34) + 0.03 * sin(i * 2.3); P.push([cos(a) * d, 0.02 + i * 0.0052, sin(a) * d]); } F.rohr(P, t => 0.034 * (1 - 0.4 * t), { seg: q ? 60 : 16, rs: q ? 6 : 3, k: K.matt, col: (t, a, B, N) => mix([0.42, 0.29, 0.22], [0.85, 0.68, 0.5], clamp(N[1] * 0.5 + 0.4, 0, 1)) }); return F.build();
  },
  lahnung(q = 1) { // Reisigzaun zwischen kurzen Pfählen, fängt im Watt den Schlick
    const F = new Form(), r = rng(219), c = verlauf('#33262c', '#6d5145', '#b08a68'); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -1.7 + i * 1.12 + s * 0.12 + r() * 0.2, h = 0.6 + r() * 0.35; F.rohr([[x, -0.3, s * 0.14], [x + (r() - 0.5) * 0.12, h, s * 0.15]], (t, a) => 0.065 * (1 + 0.12 * sin(a * 3 + i)), { seg: q ? 4 : 1, rs: q ? 8 : 4, k: K.holz, col: (t, a, P, N) => erd(c(0.25 + 0.4 * t + 0.3 * N[1]), P[1], 0.4) }); }
    for (let i = 0; i < (q ? 74 : 20); i++) { const x = (r() - 0.5) * 3.2, l = 0.6 + r() * 0.7, y = 0.02 + r() * 0.46, z = (r() - 0.5) * 0.24, k = (r() - 0.5) * 0.42, tn = r(); F.rohr([[x - l, y - k * 0.4, z], [x, y + 0.04, z + (r() - 0.5) * 0.1], [x + l, y + k * 0.5, z + (r() - 0.5) * 0.16]], t => (q ? 0.034 : 0.07) * (1 - 0.6 * t), { seg: q ? 4 : 1, rs: q ? 4 : 3, offen: true, k: K.holz, col: (t, a, P, N) => erd(c(0.1 + tn * 0.6 + 0.25 * N[1] + 0.3 * P[1]), P[1], 0.45) }); }
    for (let i = 0; i < 3; i++) tanghang(F, r, [-1.4 + i * 1.3, 0.5, 0.12], q ? 4 : 2, 0.45, q); return F.build();
  },
  pocken(q = 1) { const F = new Form(), r = rng(221); stein(F, 33, [0, 0.02, 0], [0.42, 0.2, 0.36], q, { nu: 20, nv: 10, gu: 7, gv: 4, tief: '#5f6472', mitte: '#8a8a90', licht: '#c9c2b8' }); pocken(F, r, 26, q, r => { const a = r() * TAU, d = sqrt(r()) * 0.36; return [[cos(a) * d, 0.18 * sqrt(max(0, 1 - d * d * 5)), sin(a) * d * 0.85], [cos(a) * d * 2, 0.9, sin(a) * d * 2]]; }, 0.06); return F.build(); },
  seeigel(q = 1) {
    const F = new Form(), n = q ? 84 : 22, c = verlauf('#3b1f55', '#7a3f8f', '#e6a5d0'); F.ball([0, 0.14, 0], [0.19, 0.15, 0.19], { nu: q ? 16 : 7, nv: q ? 9 : 4, k: K.haut, col: (u, v) => c(0.35 - v * 0.3) }); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.45, a = i * 2.39996, s = sqrt(max(0, 1 - y * y)), d = [cos(a) * s, y, sin(a) * s]; F.nadel([d[0] * 0.17, 0.14 + d[1] * 0.13, d[2] * 0.17], d, 0.2 + 0.05 * sin(i * 7), q ? 0.013 : 0.026, 3, t => c(0.2 + t * 0.85), 0, 0, K.haut); } return F.build();
  },
  hirsch(q = 1) { // Hirschhornkoralle
    const F = new Form(), r = rng(223), c = verlauf('#4a3f86', '#6f7fd0', '#9fd0ea', '#f6ffff'); for (let i = 0; i < (q ? 6 : 5); i++) { const a = i * 1.15 + r() * 0.5; geaest(F, r, q, [cos(a) * 0.14, -0.08, sin(a) * 0.14], norm([cos(a) * 0.75, 0.75, sin(a) * 0.75]), 0.5 + r() * 0.12, 0.085, q ? 3 : 2, c, { weit: 0.62 }); } return F.build();
  },
  teller(q = 1) { // Tischkoralle
    const F = new Form(), c = verlauf('#8a4a5c', '#d98a62', '#f3c98c', '#fff0cd'); [[0, 0.62, 0, 1.15, 0.1], [0.35, 1.0, -0.2, 0.75, 2.2], [-0.55, 0.34, 0.35, 0.62, 4.1]].forEach(([x, h, z, R, s], i) => { F.rohr([[x * 0.3, -0.1, z * 0.3], [x * 0.7, h * 0.5, z * 0.7], [x, h, z]], t => 0.13 + 0.12 * pow(t, 4), { seg: q ? 8 : 2, rs: q ? 10 : 5, k: K.stein, col: (t, a, P) => erd(c(t * 0.35), P[1], 0.4) }); const pr = [[0, 0.05], [0.5, 0.07], [0.88, 0.16], [1, 0.2], [0.97, 0.14], [0.6, 0], [0.15, -0.08]]; F.dreh(pr, { nu: q ? 54 : 14, nv: q ? 16 : 6, k: K.haut, form: (a, d, y, v) => { const e = 1 + 0.1 * sin(a * 3 + s) + 0.07 * sin(a * 7 + s * 2) + 0.03 * sin(a * 17), b = q && v < 0.5 ? 0.022 * sin(d * 26 + sin(a * 5)) * sin(a * 26) * d : 0; return [x + cos(a) * d * R * e, h + y * R * 0.8 + b + 0.05 * d * sin(a * 2 + s), z + sin(a) * d * R * e]; }, col: (u, v, P) => erd(v < 0.62 ? c(0.35 + v * 1.0 + 0.1 * sin(u * 160)) : c(0.6 - v * 0.55), P[1], 0.35) }); }); return F.build();
  },
  polyp(q = 1) { // Teppich aus Weichkorallen
    const F = new Form(), r = rng(225), c = verlauf('#8c3b62', '#e0708a', '#ffc3a8', '#fff2d4'); for (let i = 0; i < (q ? 13 : 8); i++) { const a = r() * TAU, d = sqrt(r()) * 0.55, x = cos(a) * d, z = sin(a) * d, h = 0.08 + r() * 0.14, s = 0.055 + r() * 0.045, m = q ? 6 : 5; F.dreh([[s * 0.7, -0.02], [s * 0.55, h * 0.6], [s * 1.25, h], [s * 0.7, h + s * 0.1], [0, h - s * 0.2]], { nu: q ? m * 2 : m, nv: q ? 5 : 4, k: K.haut, form: (b, R, y, v) => { const e = 1 + (v > 0.35 && v < 0.75 ? 0.3 : 0.05) * cos(b * m); return [x + cos(b) * R * e, y + (v > 0.35 && v < 0.75 ? s * 0.4 * cos(b * m) : 0), z + sin(b) * R * e]; }, col: (u, v) => c(v < 0.6 ? v * 1.4 : 1.35 - v) }); } return F.build();
  },
  moosblau: (q = 1) => decoGeo.moos(q, true),
  moos(q = 1, blau = false) { // Moospolster mit Sporenkapseln
    const F = new Form(), r = rng(227), c = blau ? verlauf('#241f63', '#4b46b4', '#7f8df0', '#bff0ff') : verlauf('#1f4430', '#467236', '#8ba545', '#cfd07a'); for (const [x, z, s, k] of [[0, 0, 0.42, 0.42], [0.42, 0.14, 0.27, 0.45], [-0.3, 0.28, 0.22, 0.5], [0.1, -0.36, 0.19, 0.45]]) F.ball([x, -0.02, z], [s, s * k, s], { nu: q ? 22 : 9, nv: q ? 8 : 4, bis: 0.55, k: K.blatt, r: (a, b, d) => 1 + 0.09 * n3(a * 3 + x, b * 3, d * 3) + (q ? 0.045 * sin(a * 34 + sin(d * 21)) * sin(d * 31 + b * 17) : 0), auf: 0.15, col: (u, v, P, N) => erd(c(0.3 + N[1] * 0.4 + 0.3 * n3(P[0] * 7, P[1] * 7, P[2] * 7)), P[1], 0.1) }); if (q) for (let i = 0; i < 12; i++) { const a = r() * TAU, d = r() * 0.3, x = cos(a) * d, z = sin(a) * d, h = 0.24 + r() * 0.12; F.rohr([[x, 0.1, z], [x + 0.01, h * 0.8, z], [x + 0.04, h, z]], 0.006, { seg: 3, rs: 3, k: K.blatt, col: blau ? '#5f7fd8' : '#b5653f' }); F.ball([x + 0.05, h, z], blau ? 0.026 : [0.022, 0.016, 0.016], { nu: 5, nv: 4, k: K.blatt, glow: blau ? 1.2 : 0, col: blau ? '#a8fff0' : '#e8a457' }); } return F.build();
  },
  seegras(q = 1) { // lange, liegende Bänder, alle in eine Strömung gekämmt
    const F = new Form(), r = rng(229), c = verlauf('#143c33', '#2f6a41', '#739a4a', '#c2c56e'); for (let i = 0; i < (q ? 24 : 11); i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.5 + r() * 0.65, t = r(); halm(F, x, z, (r() - 0.5) * 0.9, h, 0.55 + r() * 0.7, q ? 0.042 : 0.065, q ? 7 : 3, v => erd(c(0.08 + v * 0.75 + t * 0.15), v * h, 0.3), { auf: 0.6, spitz: 4, tw: (r() - 0.5) * 1.5, welle: 0.05 }); } return F.build();
  },
  laub(q = 1) { // Blattteppich: große, flache Blätter
    const F = new Form(), r = rng(231), c = verlauf('#2a4a2c', '#5f7f38', '#a8963e', '#bf7443'); for (let i = 0; i < (q ? 9 : 6); i++) { const a = r() * TAU, d = sqrt(r()) * 0.6, x = cos(a) * d, z = sin(a) * d, b = r() * TAU, l = 0.36 + r() * 0.3, w = 0.12 + r() * 0.07, y = 0.02 + r() * 0.05, tn = r() * 0.8; F.flaeche(q ? 4 : 2, q ? 7 : 3, (u, v) => { const e = (u - 0.5) * 2, k = w * pow(sin(PI * (0.03 + 0.94 * pow(v, 0.8))), 0.8); return [x + cos(b) * l * (v - 0.5) - sin(b) * e * k, y + 0.06 * v * v + abs(e) * k * 0.4 + 0.018 * sin(v * 15 + e * 2) * abs(e), z + sin(b) * l * (v - 0.5) + cos(b) * e * k]; }, { zwei: true, auf: 0.5, k: K.blatt, col: (u, v) => mal(mix(c(tn * 0.7 + v * 0.25), [0.95, 0.92, 0.6], exp(-((u - 0.5) ** 2) * 260) * 0.45), 0.86 + 0.14 * sin(v * 22 + abs(u - 0.5) * 9)) }); } return F.build();
  },
  blasen(q = 1) { // Blasentang als niedriger Busch
    const F = new Form(), r = rng(233), c = verlauf('#2f3a22', '#5f6630', '#a08f3e', '#dcc06a'); for (let i = 0; i < (q ? 13 : 8); i++) { const a = i * 2.4 + r() * 0.4, h = 0.6 + r() * 0.55, s = 0.35 + r() * 0.6; halm(F, 0, 0, a, h, s, q ? 0.06 : 0.09, q ? 6 : 3, v => erd(c(0.05 + v * 0.75), v * h, 0.35), { spitz: 5, welle: 0.05, tw: r() * 0.8 }); const n = q ? 3 : 1; for (let k = 1; k <= n; k++) { const v = k / (n + 0.6), R = s * h * (v * v * 0.75 + v * 0.12); F.ball([cos(a) * R, h * (v - 0.42 * s * v * v * v) + 0.03, sin(a) * R], 0.05 + r() * 0.02, { nu: q ? 7 : 4, nv: q ? 5 : 3, k: K.haut, col: (u, w) => c(1 - w * 0.6) }); } } return F.build();
  },
  netz(q = 1) { // gestrandetes Fischernetz mit Schwimmern
    const F = new Form(), n = q ? 9 : 5, H = (x, z) => 0.05 + 0.42 * max(0, noise(x * 1.1 + 4, z * 1.1)) * smooth(1.9, 0.6, hypot(x, z * 1.3)), P = (u, v) => { const x = (u - 0.5) * 3.6 * (1 - 0.18 * sin(v * 5)), z = (v - 0.5) * 2.5 * (1 + 0.14 * sin(u * 7)); return [x, H(x, z), z]; }, fad = (f, g) => F.rohr(Array.from({ length: g + 1 }, (_, i) => f(i / g)), 0.02, { seg: q ? g * 2 : g, rs: 3, k: K.stoff, col: (t, a, B) => mix([0.2, 0.3, 0.32], [0.55, 0.62, 0.52], clamp(B[1] * 2.4 + 0.2, 0, 1)) }); for (let i = 0; i <= n; i++) { fad(t => P(i / n, t), 8); fad(t => P(t, i / n), 10); } for (let i = 0; i < 6; i++) { const p = P(i / 5, 0.02); F.ball([p[0], p[1] + 0.09, p[2]], [0.15, 0.11, 0.11], { nu: q ? 12 : 6, nv: q ? 8 : 4, k: K.lack, col: (u, v, B, N) => mal(i % 2 ? [0.78, 0.3, 0.18] : [0.86, 0.66, 0.36], 0.7 + 0.3 * N[1]) }); } return F.build();
  },
  tau(q = 1) { // Seilrolle
    const F = new Form(), P = []; for (let i = 0; i <= 44; i++) { const a = i * 0.62, d = 0.52 - 0.012 * i + 0.02 * sin(i), y = 0.06 + (i < 12 ? 0 : i < 26 ? 0.1 : 0.2); P.push([cos(a) * d, y, sin(a) * d]); } P.unshift([1.5, 0.05, -0.3], [1.0, 0.05, -0.55]); F.rohr(P, (t, a) => 0.06 * (1 + 0.12 * sin(a * 3 + t * 420)), { seg: q ? 190 : 46, rs: q ? 7 : 3, k: K.stoff, col: (t, a, B, N) => mal(mix([0.42, 0.3, 0.2], [0.85, 0.68, 0.44], N[1] * 0.5 + 0.5), 0.86 + 0.14 * sin(a * 3 + t * 420)) }); return F.build();
  },
  planken(q = 1) { // lose, halb eingesunkene Bretter
    const F = new Form(), r = rng(235); for (const [x, z, a, l, k] of [[0, 0, 0.2, 1.5, 0.12], [0.35, 0.42, 0.9, 1.1, -0.1], [-0.6, 0.35, -0.35, 0.8, 0.2]]) { const dx = cos(a) * l, dz = sin(a) * l, tn = r(); balken(F, [x - dx, 0.02 - k * l * 0.5, z - dz], [x + dx, 0.1 + k * l * 0.5, z + dz], 0.17, 0.045, q, (t, P, N) => erd(mix(HOLZ(0.3 + tn * 0.3 + N[1] * 0.2 + 0.14 * noise(P[0] * 2 + P[2] * 7, tn * 9)), [0.2, 0.28, 0.12], smooth(0.1, 0.5, noise(P[0] * 2, P[2] * 2 + tn)) * 0.6), P[1], 0.12), { seg: q ? 8 : 1, mitte: [x, 0.09, z] }); } pocken(F, r, 7, q, r => [[(r() - 0.5) * 1.2, 0.12, (r() - 0.5) * 0.25], [0, 1, 0]], 0.05); return F.build();
  },
  flechte(q = 1) { // flache Leuchtflechten, Rosetten am Boden
    const F = new Form(), r = rng(237); for (let i = 0; i < 6; i++) { const a = r() * TAU, d = i ? 0.3 + r() * 0.45 : 0, x = cos(a) * d, z = sin(a) * d, R = i ? 0.12 + r() * 0.14 : 0.34, s = r() * 9, c = verlauf(...(i % 3 === 1 ? ['#4a3aa0', '#a77cff', '#f0d2ff'] : ['#2a4a9a', '#2fb7cf', '#a8ffe9'])); F.flaeche(q ? 36 : 14, q ? 3 : 2, (u, v) => { const b = u * TAU, e = 0.86 + 0.24 * abs(sin(b * 3.5 + s)) + 0.08 * sin(b * 2 + s * 2); return [x + cos(b) * R * v * e, 0.02 + 0.022 * pow(v, 3) * (1 + sin(b * 7 + s * 2)), z + sin(b) * R * v * e]; }, { zu: true, zwei: true, auf: 0.5, k: K.blatt, glow: (u, v) => 0.12 + 0.75 * v * v * v, col: (u, v) => c(v * v) }); } return F.build();
  },
  nadeln(q = 1) { // Kristallgruppe
    const F = new Form(), r = rng(239), ey = verlauf('#24469a', '#3fcfee', '#d4fbff'), vi = verlauf('#4b2f9e', '#b07cff', '#f6dcff'); for (let i = 0; i < (q ? 12 : 7); i++) { const a = i * 2.4, f = sqrt(i / 12), l = lerp(1.15, 0.35, f) * (0.8 + r() * 0.4); F.nadel([cos(a) * f * 0.42, -0.06, sin(a) * f * 0.42], [cos(a) * f * 0.85, 1, sin(a) * f * 0.85], l, 0.1 * (1.1 - f * 0.45), 6, i % 4 === 3 ? vi : ey, 0.2, 1.05); } return F.build();
  },
  rollfarn(q = 1) { // eingerollte Leuchtfarne
    const F = new Form(), r = rng(241), c = verlauf('#352c78', '#5a5cc0', '#4fc3d6', '#c6fff0'); for (let i = 0; i < 6; i++) { const a = i * 1.15 + r() * 0.3, h = 0.45 + r() * 0.6, o = 0.14 + r() * 0.12, R = 0.12 + h * 0.09, P = [[0, -0.05, 0], [cos(a) * o * 0.4, h * 0.5, sin(a) * o * 0.4]]; for (let k = 0; k <= 11; k++) { const b = k * 0.72, d = R * (1 - k / 13); P.push([cos(a) * (o + R - cos(b) * d), h + sin(b) * d, sin(a) * (o + R - cos(b) * d)]); } F.rohr(P, t => lerp(0.036, 0.014, t), { seg: q ? 30 : 12, rs: q ? 4 : 3, k: K.blatt, glow: t => 0.9 * smooth(0.25, 1, t), col: (t, b, B) => erd(c(t), B[1], 0.2) }); if (q) for (let k = 2; k < 12; k++) { const t = 0.1 + k * 0.035, p = kurve(P)(t); for (const s of [-1, 1]) F.nadel(p, [-sin(a) * s, 0.35, cos(a) * s], 0.1 * (1.2 - k / 14), 0.012, 3, () => c(0.35 + t), 0.2, 0.6, K.blatt); } } return F.build();
  },
  pilzchen(q = 1) { // kleine Leuchtpilze im Trupp
    const F = new Form(), r = rng(243); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 0.1 + 0.13 * sqrt(i) * 1.1, x = cos(a) * d, z = sin(a) * d, h = 0.14 + r() * 0.26, R = 0.05 + h * 0.2, c = verlauf(...(i % 3 ? ['#2a7fb8', '#6fe9ea', '#e6fff8'] : ['#8a45c0', '#e08cff', '#ffe6fb'])); F.rohr([[x * 0.8, -0.03, z * 0.8], [x * 0.9, h * 0.6, z * 0.9], [x, h, z]], R * 0.17, { seg: q ? 4 : 1, rs: q ? 5 : 3, k: K.haut, glow: 0.3, col: t => mix([0.35, 0.28, 0.6], [0.9, 0.85, 1], t) }); F.dreh([[0, 0.75], [0.6, 0.5], [1, -0.05], [0.8, -0.1], [0.1, 0.1]], { nu: q ? 11 : 6, nv: q ? 6 : 4, k: K.haut, form: (b, d, y) => [x + cos(b) * d * R, h + y * R, z + sin(b) * d * R], glow: (u, v) => 0.45 + 0.6 * v, col: (u, v) => c(v < 0.6 ? 0.25 + v * 0.7 : 1) }); } return F.build();
  },
  sporen(q = 1) { // schwebende Lichtpunkte, wiegen sich über das Windmaß
    const F = new Form(), r = rng(245); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 2.4, s = 0.022 + r() * 0.03; F.ball([cos(a) * d, 0.5 + r() * r() * 4.2, sin(a) * d], s, { nu: q ? 6 : 4, nv: q ? 4 : 2, glow: 1.6, col: hex(i % 3 ? '#a8fff0' : '#eab8ff') }); } return F.build();
  },
};
export const natur = { Form, hex, mix, mal, verlauf, erd, n3, kurve, halm, stein, pocken, tanghang, geaest, brett, balken, rost, HOLZ, minus, kreuz, norm }; // Werkzeug für die äußeren Gebiete
