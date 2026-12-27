// Äußere Gebiete: Salzterrassen, Glutschlote, Eiswellen. Alles, was dort steht: Waren, Wände, Tore, Wahrzeichen und Bewuchs.
import * as THREE from 'three';
import { K } from './geo.js';
import { height } from './world.js';
import { rng, noise, lerp, clamp, smooth, ease, TAU } from './util.js';
import { N, F, ton, stufe, strang, latte, dreh, rolle, ring, kugel, flaeche, kiste, kristall, biege, stein, rr, detail } from './formen.js';
import { natur } from './m-natur.js';
import { fundteile } from './m-fund.js';

const { Form, hex, mix, mal, verlauf, erd, n3, kurve, halm, stein: fels, balken, norm, HOLZ } = natur, { fertig } = fundteile;
const { sin, cos, PI, abs, min, max, pow, sqrt, hypot, exp } = Math;

// ---- Werkzeug für alle drei Gebiete
// Form in einen Bau übernehmen, damit auch sie gemalte Kontaktschatten bekommt. k gilt für die ganze Form
const dazu = (g, f, k) => { const pos = new Float32Array(f.P); g.l.push({ pos, nor: new Float32Array(f.N), col: new Float32Array(f.C), glow: new Float32Array(f.L), idx: f.I, loc: pos, k }); g.nv += f.L.length; g.ni += f.I.length; return g; };
const schattiert = (teile, o) => { const g = N(); for (const [f, k] of teile) dazu(g, f, k); return g.build(o); };
// Glashülle: zeigt nur ihre hintere Innenseite, so sieht man von überall hinein
const umstuelpen = g => { const n = g.attributes.normal.array, i = g.index.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return g; };
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();
// Würfelkristall mit heller Fase; fein bekommt jede Fläche ein vertieftes Feld
function wuerfel(f, p, rot, s, c, o = {}) {
  _m.makeRotationFromEuler(_e.set(...rot)); const e = _m.elements, R = v => [0, 1, 2].map(i => e[i] * v[0] + e[4 + i] * v[1] + e[8 + i] * v[2]), S = typeof s === 'number' ? [s, s, s] : s, b = min(...S) * (o.fase ?? 0.13), k = o.k ?? K.glas, q = o.q, ecke = {};
  const setz = (v, n, hell) => { const w = R(v), y = clamp(w[1] / hypot(...S) * 0.6 + 0.5, 0, 1); f.P.push(p[0] + w[0], p[1] + w[1], p[2] + w[2]); f.N.push(...n); f.C.push(...mix(c(y), o.kante || [1, 0.97, 0.95], hell)); f.L.push(o.glow || 0); f.S.push(k); return f.n - 1; };
  const tri = (a, b, c) => { const A = [0, 1, 2].map(i => f.P[b * 3 + i] - f.P[a * 3 + i]), B = [0, 1, 2].map(i => f.P[c * 3 + i] - f.P[a * 3 + i]), x = (A[1] * B[2] - A[2] * B[1]) * f.N[a * 3] + (A[2] * B[0] - A[0] * B[2]) * f.N[a * 3 + 1] + (A[0] * B[1] - A[1] * B[0]) * f.N[a * 3 + 2]; if (x > 0) f.I.push(a, b, c); else f.I.push(a, c, b); }, vier = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let a = 0; a < 3; a++) for (const s1 of [-1, 1]) {
    const u = (a + 1) % 3, w = (a + 2) % 3, n = [0, 0, 0]; n[a] = s1; const nn = R(n), P = (x, y, t, d) => { const v = [0, 0, 0]; v[a] = s1 * (S[a] - d); v[u] = x * (S[u] - t); v[w] = y * (S[w] - t); return v; };
    const L = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ecke[a + ',' + [0, 1, 2].map(i => i === a ? s1 : i === u ? x : y)] = setz(P(x, y, q ? b : 0, 0), nn, q ? 0.75 : 0.15));
    if (!q) { vier(...L); continue; } const M = L.map((_, i) => { const [x, y] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return setz(P(x, y, b * 2.1, 0), nn, 0.35); }), I = L.map((_, i) => { const [x, y] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return setz(P(x, y, b * 2.6, b * 0.45), nn, 0); });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; vier(L[i], L[j], M[j], M[i]); vier(M[i], M[j], I[j], I[i]); } vier(...I);
  }
  if (q) { const E = (a, v) => ecke[a + ',' + v]; for (let a = 0; a < 3; a++) for (const x of [-1, 1]) for (const y of [-1, 1]) { const u = (a + 1) % 3, w = (a + 2) % 3, v = t => { const r = [0, 0, 0]; r[a] = t; r[u] = x; r[w] = y; return r; }; vier(E(u, v(-1)), E(u, v(1)), E(w, v(1)), E(w, v(-1))); } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(E(0, [x, y, z]), E(1, [x, y, z]), E(2, [x, y, z])); }
  return f;
}
const flach = (x, z, d = 1.4) => { const h = height(x, z); return max(abs(height(x + d, z) - h), abs(height(x - d, z) - h), abs(height(x, z + d) - h), abs(height(x, z - d) - h)) / d; }; // Neigung rund um einen Punkt
const holz = (a, b = 0) => (t, P, Nn) => erd(HOLZ(a + 0.3 * (Nn ? Nn[1] : 0) + b * noise(P[0] * 3 + P[2] * 5, P[1] * 6)), P[1], 0.5);

// ---- Salz: Sinterbänder nach Höhe, Würfelkristalle, Becken mit rosa Wasser
const SINTER = verlauf('#f29dc0', '#ffb9cc', '#ffd9cf', '#fff1e8', '#ffffff'), ROSA = verlauf('#f07fa4', '#ffafc4', '#ffdfe4', '#fffafa'), APRI = verlauf('#f59a86', '#ffc6a6', '#ffeadb', '#fffaf4');
const baender = (y, w, hell = 0) => { const s = 0.5 + 0.5 * sin(y * 4.6 + w * 2.4), t = 0.5 + 0.5 * sin(y * 1.9 + w * 1.3 + 1); return SINTER(clamp(0.12 + 0.5 * t + 0.3 * s + hell, 0, 1)); }; // Schichten laufen durch alle Stücke in gleicher Höhe durch
const wasserrosa = verlauf('#f283aa', '#fa9fbc', '#ffc4d1', '#ffecec');
function becken(f, q, x, y, z, R, H, s, o = {}) { // Sinterbecken mit gewelltem Rand, Rand auf Höhe y
  const nf = Math.round(R * 7), nu = q ? clamp(Math.round(R * 26), 28, 84) : clamp(Math.round(R * 7), 10, 20), kr = kurve([...(o.frei ? [[0.62, -1, 0], [0.7, -0.62, 0], [0.9, -0.28, 0]] : [[1.16, -1, 0], [1.02, -0.6, 0], [1.0, -0.26, 0]]), [1.03, -0.08, 0], [1.03, 0.0, 0], [0.97, 0.05, 0], [0.88, -0.02, 0], [0.81, -0.13, 0]]), ex = o.ex || 1, rand = a => 1 + 0.09 * sin(a * 3 + s) + 0.055 * sin(a * 5 + s * 2.3) + 0.025 * sin(a * nf + s);
  f.flaeche(nu, q ? 11 : 4, (u, v) => { const a = u * TAU, k = kr(q ? v : [0, 0.35, 0.62, 0.8, 1][Math.round(v * 4)]), un = max(0, 1 - v * 1.7), r = R * k[0] * rand(a) * (1 + 0.11 * abs(sin(a * nf * 0.5 + s)) * un), h = k[1] < 0 ? k[1] * (v > 0.7 ? 1 : H) : k[1]; return [x + cos(a) * r * ex, y + h + 0.05 * sin(a * 4 + s) * (v > 0.4 ? 1 : 0), z + sin(a) * r]; },
    { zu: true, k: K.stein, col: (u, v, P) => { const a = u * TAU, n = n3(P[0] * 0.8, P[1] * 0.5, P[2] * 0.8); let c = baender(P[1] * 1.5, n, 0.08); c = mix(c, mal(c, 0.86), abs(sin(a * nf * 0.5 + s)) < 0.35 && v < 0.55 ? 0.5 : 0); return erd(mix(c, [1, 0.99, 0.97], smooth(0.36, 0.6, v) * 0.95), P[1] + 0.12, 0.4); } });
  f.flaeche(nu, q ? 3 : 1, (u, v) => { const a = u * TAU, r = R * 0.845 * rand(a) * v; return [x + cos(a) * r * ex, y - 0.1, z + sin(a) * r]; }, { zu: true, auf: 1, k: K.lack, glow: 0.16, col: (u, v, P) => wasserrosa(clamp(0.08 + 0.75 * pow(v, 2.2) + 0.2 * noise(P[0] * 1.3 + s, P[2] * 1.3), 0, 1)) });
  return f;
}
const zapfen = (f, q, p, l, w, c, k = K.stein) => f.rohr([[p[0], p[1] + w * 1.4, p[2]], [p[0], p[1] - l * 0.4, p[2]], [p[0] + w * 0.2, p[1] - l, p[2]]], t => w * pow(1 - t * 0.96, 1.25) * (1 + (q ? 0.12 * sin(t * 26) : 0)), { seg: q ? 9 : 2, rs: q ? 7 : 4, offen: true, k, col: (t, a, P) => c(t, P) });
// Salzsäule: vom Wind unten ausgehöhlt, oben eine breite weiße Haube
const saeule = (f, q, [x, z], h, R, [nx, nz], s, o = {}) => f.rohr([[x, -0.35, z], [x + nx * 0.25, h * 0.38, z + nz * 0.25], [x + nx * 0.8, h * 0.75, z + nz * 0.8], [x + nx, h, z + nz]], (t, a) => { const y = t * h, hut = 0.5 * exp(-(((t - 0.87) / 0.085) ** 2)), k = 1.42 - 1.75 * t + 1.05 * t * t + hut * (o.hut ?? 1); return R * k * (t > 0.97 ? 0.8 : 1) * (1 + 0.055 * sin(y * 9.2 + sin(a + s) * 0.9) + 0.13 * noise(cos(a) * 1.5 + s, sin(a) * 1.5 + y * 0.45) + 0.05 * noise(cos(a) * 4 + s, sin(a) * 4 + y * 1.6)); },
  { seg: q ? o.seg || 34 : 9, rs: q ? o.rs || 20 : 7, k: K.stein, col: (t, a, P, Nn) => erd(mix(baender(P[1], n3(P[0] * 0.5, P[1] * 0.3, P[2] * 0.5) + s, -0.05), [1, 0.98, 0.95], smooth(0.76, 0.9, t + Nn[1] * 0.06)), P[1], 1) });
const wuerfelnest = (f, q, r, x, z, n, gr, streu, c = ROSA) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, d = streu * sqrt(i / n), s = gr * lerp(1, 0.38, i / n) * (0.8 + r() * 0.4), t = r() * 0.3; wuerfel(f, [x + cos(a) * d, s * (0.45 + 0.5 * (1 - i / n)), z + sin(a) * d], [(r() - 0.5) * 1.3, r() * 3, (r() - 0.5) * 1.3], s, y => c(clamp(t + y * 0.8, 0, 1)), { q: q && s > 0.09, glow: 0.05 }); } return f; };
const kante6 = (f, q, r, n, x0, x1, y0, y1, z, gr) => { for (let i = 0; i < n; i++) { const s = gr * (0.45 + r() * 0.75), t = r() * 0.35; wuerfel(f, [lerp(x0, x1, (i + 0.5) / n) + (r() - 0.5) * 0.2, lerp(y0, y1, r()), z * (r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.5)], [(r() - 0.5) * 1.1, r() * 3, (r() - 0.5) * 1.1], s, y => (i % 3 ? ROSA : APRI)(clamp(t + y * 0.75, 0, 1)), { q, glow: 0.04 }); } };
const strebe = (f, a, b, w, d, q, c, k) => balken(f, a, b, w, d, q, c, k === undefined ? {} : { k });

const holzrechen = (f, q, x, z, ry, neig) => { // Rechen der Salzbauern
  const g = new Form(); strebe(g, [0, 0, 0], [0, 2.5, 0], 0.045, 0.045, q, holz(0.55, 0.2)); strebe(g, [-0.62, 0.02, 0], [0.62, 0.02, 0], 0.07, 0.06, q, () => hex('#2f9f9b')); for (let i = 0; i < 7; i++) strebe(g, [-0.54 + i * 0.18, 0, 0], [-0.54 + i * 0.18, -0.24, 0.05], 0.026, 0.026, 0, holz(0.7)); for (const s of [-1, 1]) strebe(g, [0, 0.55, 0], [s * 0.4, 0.05, 0], 0.03, 0.03, q, holz(0.5));
  f.setze(g, [x, 0.24, z], [neig, ry, 0]);
};
const eimer = (f, q, x, z, s, c, voll) => { const p = [x, 0, z]; f.dreh([[0.24, 0], [0.27, 0.1], [0.32, 0.36], [0.345, 0.4], [0.31, 0.39], [0.28, 0.24]].map(v => [v[0] * s, v[1] * s]), { nu: q ? 20 : 8, nv: q ? 7 : 4, p, k: K.lack, col: (u, v, P) => mal(hex(c), 0.75 + 0.35 * P[1] / s / 0.4) }); f.ball([x, 0.3 * s, z], [0.29 * s, 0.24 * s, 0.29 * s], { bis: 0.5, nu: q ? 16 : 7, nv: q ? 6 : 3, k: K.matt, r: (a, b, d) => 1 + 0.08 * n3(a * 4, b * 4, d * 4), col: () => voll }); if (q) f.rohr([[x - 0.33 * s, 0.38 * s, z], [x - 0.2 * s, 0.62 * s, z + 0.12 * s], [x + 0.2 * s, 0.62 * s, z + 0.12 * s], [x + 0.33 * s, 0.38 * s, z]], 0.018 * s, { seg: 10, rs: 5, k: K.metall, col: '#d8c39a' }); };

// ---- Glut und Eis: gebrochene Flächen, Platten, Basaltpfeiler
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Ebenes Vieleck mit heller Kante, m liegt innen und gibt die Außenseite vor
function facette(f, V, m, c, kante, o = {}) {
  const n = V.length, M = [0, 1, 2].map(k => V.reduce((s, p) => s + p[k], 0) / n), N = norm([0, 1, 2].map(k => V.reduce((s, p, i) => s + kreuz(minus(p, M), minus(V[(i + 1) % n], M))[k], 0))), dr = N[0] * (M[0] - m[0]) + N[1] * (M[1] - m[1]) + N[2] * (M[2] - m[2]) < 0, b = f.n, d = o.rand ?? 0.12, I = V.map(p => p.map((v, k) => lerp(v, M[k], d)));
  const setz = (p, c, g) => { f.P.push(...p); f.N.push(...(dr ? mal(N, -1) : N)); f.C.push(...c); f.L.push(g); f.S.push(o.k ?? K.lack); }, tri = (a, c, d) => dr ? f.I.push(b + a, b + d, b + c) : f.I.push(b + a, b + c, b + d), C = typeof c === 'function' ? c : () => c, g = o.glow || 0;
  if (d) { for (const p of V) setz(p, kante, o.kglow ?? g); for (const p of I) setz(p, C(p), g); for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(i, j, n + j); tri(i, n + j, n + i); } for (let i = 1; i < n - 1; i++) tri(n, n + i, n + i + 1); } else { for (const p of V) setz(p, C(p), g); for (let i = 1; i < n - 1; i++) tri(0, i, i + 1); }
  return f;
}
// Scherbe: flacher Splitter mit Bruchflächen, Fuß bei p, Spitze entlang der gedrehten Hochachse. c(i, Band) Farbe je Fläche
function scherbe(f, p, rot, l, br, d, n, sd, c, kante, o = {}) {
  _m.makeRotationFromEuler(_e.set(...rot)); const R = v => { _v.set(...v).applyMatrix4(_m); return [p[0] + _v.x, p[1] + _v.y, p[2] + _v.z]; }, z = rng(sd), W = Array.from({ length: n }, (_, i) => [(i + (z() - 0.5) * 0.55) / n * TAU, 0.85 + z() * 0.3, 0.52 + z() * 0.26]), ring = (h, k) => W.map(w => R([cos(w[0]) * br * w[1] * k, l * (h || w[2]), sin(w[0]) * d * w[1] * k])), A = ring(-0.08, 0.72), B = ring(0, 1), T = R([br * (z() - 0.5) * 0.9, l, 0]), m = R([0, l * 0.4, 0]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facette(f, [A[i], A[j], B[j], B[i]], m, c(i, 0), kante, o); facette(f, [B[i], B[j], T], m, c(i, 1), kante, { ...o, rand: o.rand === 0 ? 0 : 0.2 }); } return f;
}
// Zellen um Punkte [x, z] im Kreis R, spalt ist die Fuge dazwischen
const zellen = (P, R, spalt = 0.1, n = 18) => P.map(p => { let V = Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * R, sin(i / n * TAU) * R]); for (const q of P) { if (q === p) continue; const l = hypot(q[0] - p[0], q[1] - p[1]), a = (q[0] - p[0]) / l, b = (q[1] - p[1]) / l, d = (p[0] + q[0]) / 2 * a + (p[1] + q[1]) / 2 * b - spalt / 2, W = []; V.forEach((A, i) => { const B = V[(i + 1) % V.length], s = A[0] * a + A[1] * b - d, t = B[0] * a + B[1] * b - d; if (s <= 0) W.push(A); if ((s < 0) !== (t < 0)) W.push([lerp(A[0], B[0], s / (s - t)), lerp(A[1], B[1], s / (s - t))]); }); V = W; } return V; }).filter(V => V.length > 2);
// Platte aus einem Vieleck, Oberseite bei y, d dick, neig kippt sie. col(t, P) mit t 0 Mitte bis 1 Rand
function platte(f, V, y, d, col, o = {}) {
  const n = V.length, m = [0, 1].map(k => V.reduce((s, p) => s + p[k], 0) / n), Q = o.q === 0 ? [[1, -d], [0.95, 0], [0, 0.02]] : [[0.96, -d], [1, -d * 0.35], [0.95, -0.01], [0.84, 0.02], [0, 0.03]], [kx, kz] = o.neig || [0, 0];
  return f.flaeche(n, Q.length - 1, (u, v) => { const p = V[Math.round(u * n) % n], [k, h] = Q[Math.round(v * (Q.length - 1))], X = (p[0] - m[0]) * k, Z = (p[1] - m[1]) * k; return [m[0] + X, y + h + X * kx + Z * kz, m[1] + Z]; }, { zu: true, auf: o.auf ?? 0.2, k: o.k ?? K.stein, glow: o.glow, col: (u, v, P) => col(Q[Math.round(v * (Q.length - 1))][0], P, v) });
}
const streu = (r, n, R, ab) => { const P = []; for (let i = 0; i < n * 30 && P.length < n; i++) { const a = r() * TAU, d = R * sqrt(r()), p = [cos(a) * d, sin(a) * d]; if (P.every(q => hypot(q[0] - p[0], q[1] - p[1]) > ab)) P.push(p); } return P; };
const LAVA = verlauf('#c92c10', '#ff5a18', '#ff962a', '#ffe28c'), BAS = verlauf('#2d2432', '#51424f', '#836d75', '#bda3a0', '#e6cbbd'), GLUT = [1, 0.33, 0.07];
const warm = (c, y, h, k = 0.6) => mix(c, GLUT, k * smooth(h, -0.05 * h, y)); // Glut scheint von unten an den Stein
// Sechskantpfeiler aus Basalt mit Querfugen. hohl: offene Pfeife mit Glut darin
function prisma(f, q, x, z, R, y0, y1, o = {}) {
  const s = o.s || 0, w = o.w ?? s * 2.3, r = rng(90 + (s * 13 | 0)), G = [], nu = q ? 12 : 6, h0 = max(y0, 0);
  if (q) { G.push([y0, 1.03]); for (let y = h0 + 0.35 + r() * 0.6; y < y1 - 0.35; y += (o.fuge || 1.15) * (0.65 + r() * 0.7)) G.push([y - 0.045, 1], [y, 0.93], [y + 0.045, 1]); G.push([y1 - 0.13 * R, 1], [y1, 0.88]); if (o.hohl) G.push([y1 - 0.02, 0.66], [y1 - o.hohl, 0.6], [y1 - o.hohl, 0]); else G.push([y1 + 0.03 * R, 0.55], [y1 + 0.05 * R, 0]); } else G.push([y0, 1.02], [y1, 0.95], [y1 - (o.hohl ? 0.2 : 0), 0]);
  const m = G.length - 1, innen = v => o.hohl && Math.round(v * m) > m - (q ? 3 : 1), fuge = v => q && G[Math.round(v * m)][1] === 0.93;
  return f.flaeche(nu, m, (u, v) => { const g = G[Math.round(v * m)], i = Math.round(u * nu), e = (q ? i >> 1 : i) % 6, a = w + (q ? (i >> 1) + (i & 1 ? 0.12 : -0.12) : i) / 6 * TAU, k = R * g[1] * (1 + 0.09 * sin(e * 2.4 + s)), t = (g[0] - h0) / (y1 - h0); return [x + cos(a) * k + (o.nx || 0) * t * abs(t), g[0] + (o.schief || 0) * cos(a - s) * k * (g[0] > y1 - R ? 1 : 0), z + sin(a) * k + (o.nz || 0) * t * abs(t)]; },
    { zu: true, k: o.k ?? K.stein, glow: (u, v, P) => innen(v) ? 0.95 : fuge(v) ? 0.75 * smooth(o.glut ?? 1.5, 0.2, P[1]) : 0.22 * smooth(0.7, 0, P[1]), col: (u, v, P, Nn) => { if (innen(v)) return LAVA(0.55 + 0.4 * v); const i = Math.floor(u * 5.99), t = clamp((P[1] - h0) / (y1 - h0), 0, 1); let c = BAS(0.2 + 0.24 * t + 0.16 * (0.5 + 0.5 * sin(i * 2.7 + s)) + 0.34 * max(0, Nn[1]) + 0.07 * n3(P[0] * 2, P[1] * 1.3, P[2] * 2)); if (v > 0.99 - 3 / m && !o.hohl) c = mix(c, [0.95, 0.76, 0.66], 0.25); return fuge(v) ? mix(mal(c, 0.55), LAVA(0.5), smooth((o.glut ?? 1.5) + 0.3, 0.2, P[1])) : q ? warm(c, P[1], 1.3) : mal(mix(c, [0.24, 0.17, 0.27], 0.45), 0.92); } });
}
// Schwarzer Raucher: knorriger Schlot mit glühender Öffnung und Schwefelkragen
const schlot = (f, q, x, z, h, R, s, [nx, nz]) => { const ader = P => q ? smooth(0.1, 0.015, abs(n3(P[0] * 1.7 / R * 0.7 + s, P[1] * 0.62, P[2] * 1.7 / R * 0.7))) * smooth(0.72 * h, 0.4 * h, P[1]) : 0; return f.dreh([[1.75, -0.4], [1.3, 0.1 * h], [0.98, 0.3 * h], [0.86, 0.5 * h], [0.7, 0.72 * h], [0.8, 0.9 * h], [0.72, h], [0.5, 0.985 * h], [0.42, 0.93 * h], [0, 0.9 * h]].map(p => [p[0] * R, p[1]]), { nu: q ? 26 : 8, nv: q ? 27 : 9, k: K.stein,
  form: (a, d, y, v) => { const t = max(0, y) / h, k = v > 0.73 ? 1 + 0.08 * sin(a * 5 + s) : 1 + 0.13 * sin(y * 5.2 / R * 0.6 + sin(a * 2 + s)) + 0.16 * noise(cos(a) * 2 + s, sin(a) * 2 + y * 0.8) + 0.09 * noise(cos(a) * 5 + s, sin(a) * 5 + y * 2); return [x + cos(a) * d * k + nx * t * t, y + (v > 0.6 && v < 0.8 ? 0.09 * R * sin(a * 3 + s) : 0), z + sin(a) * d * k + nz * t * t]; },
  glow: (u, v, P) => v > 0.74 ? 1 : max(0.9 * ader(P), 0.2 * smooth(0.8, 0, P[1])), col: (u, v, P, Nn) => { if (v > 0.74) return LAVA(clamp(0.35 + (v - 0.74) * 3, 0, 1)); const t = P[1] / h, e = ader(P); let c = BAS(0.24 + 0.22 * t + 0.25 * Nn[1] + 0.16 * n3(P[0] * 2, P[1] * 2, P[2] * 2)); c = mix(c, [0.95, 0.62, 0.3], smooth(0.62, 0.95, t + 0.12 * n3(P[0] * 3, P[1] * 3, P[2] * 3)) * 0.75); return mix(warm(c, P[1], 1.2), LAVA(0.15 + 0.5 * e), e); } }); };
// Röhrenwurm: helle Röhre, roter Federbusch
const wurm = (f, q, x, z, a, h, w, s) => { const l = h * 0.22, e = [x + cos(a) * l, h, z + sin(a) * l]; f.rohr([[x, -0.05, z], [x + cos(a) * l * 0.3, h * 0.55, z + sin(a) * l * 0.3], e], t => w * (0.8 + 0.25 * t) * (q ? 1 + 0.07 * sin(t * 34) : 1), { seg: q ? 7 : 2, rs: q ? 6 : 4, offen: true, k: K.haut, col: (t, b, P) => warm(mix([0.72, 0.56, 0.52], [1, 0.93, 0.84], t), P[1], 0.35) });
  f.flaeche(q ? 10 : 5, q ? 5 : 3, (u, v) => { const b = u * TAU, d = w * 2.3 * sin(PI * pow(v, 0.55) * 0.93 + 0.12) * (q ? 0.8 + 0.28 * cos(b * 5) : 1), y = h - w * 0.4 + v * w * 5.6; return [e[0] + cos(b) * d + cos(a) * v * v * w, y, e[2] + sin(b) * d + sin(a) * v * v * w]; }, { zu: true, k: K.haut, glow: 0.22, col: (u, v) => mix([0.72, 0.03, 0.09], [1, 0.36, 0.3], v * 0.9 + (q ? 0.18 * cos(u * TAU * 5) : 0)) }); };
const flamme = (f, q, x, y, z, s, sd) => { for (const [k, c0, c1, dx] of [[1, [1, 0.26, 0.04], [1, 0.5, 0.1], 0], [0.62, [1, 0.62, 0.16], [1, 0.9, 0.5], 0.12]]) f.dreh([[0.02, 0], [0.42, 0.22], [0.46, 0.55], [0.26, 1.05], [0.1, 1.42], [0, 1.7]], { nu: q ? 12 : 6, nv: q ? 9 : 4, k: K.haut, glow: 1, form: (a, d, h) => [x + (cos(a + h * 1.4) * d * (1 + 0.18 * sin(a * 3 + sd)) + 0.12 * sin(h * 3.4 + sd)) * s * k, y + h * s * k, z + sin(a + h * 1.4) * d * s * k + dx * s], col: (u, v) => mix(c1, c0, v) }); };

// ---- Waren, etwa eine Einheit groß, Fuß auf y = 0
export const ITEM_A = {
  salzrose: () => { // Rosette aus dünnen Kristallblättern
    const g = N(); [[5, 0.34, 0.52, 0.34, 0.2, 0.06], [7, 0.43, 0.3, 0.42, 0.62, 0.12], [8, 0.5, 0.14, 0.46, 1.08, 0.17]].forEach(([n, l, y, w, neig, d], j) => { for (let i = 0; i < n; i++) { const a = (i + j * 0.5) / n * TAU, L = l * (1 + 0.1 * sin(i * 5)), c = cos(neig), s = sin(neig); g.add(flaeche((u, v) => { const e = (u - 0.5) * 2, b = w * 0.62 * pow(sin(PI * min(0.93, v * 0.72 + 0.16)), 0.8) * (v > 0.99 ? 0.8 : 1), h = L * (v + 0.05 * (1 - e * e) * v), k = d + L * 0.35 * v * v * s; return [h * s + k, y * 0.55 + h * c * 0.95 + 0.06 * e * e, e * b]; }, 2, 3, { zwei: 0.03, rand: j < 1, kehr: true }), '#fff', { r: [0, a, 0], k: K.glas, mal: (C, x, yy, z, u, v) => { C.copy(F('#e8447e')).lerp(F('#ff8fb4'), stufe(0, 0.55, v)).lerp(F('#fff4f4'), stufe(0.55, 1, v) * 0.9 + 0.25 * abs(u - 0.5)); return 0.32 + 0.12 * v; } }); } });
    g.add(kugel(0.1, 8, 6), '#ffe08a', { p: [0, 0.5, 0], k: K.lack, glow: 0.4 }); for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, s = 0.15 - i * 0.012; g.add(new THREE.BoxGeometry(s * 2, s * 1.6, s * 2), '#fff6f2', { p: [cos(a) * 0.36, 0.1, sin(a) * 0.36], r: [0.3 * sin(i * 3), a, 0.3 * cos(i * 2)], k: K.glas, top: '#ffd3df' }); } return fertig(g, { stark: 0.45 });
  },
  buddel: () => { // kleines Schiff in liegender Flasche
    const g = N(), M = { p: [-0.12, 0.35, 0], r: [0, 0, -PI / 2] }, gl = (c, x, y, z, u, v) => { c.copy(F('#2f9c8c')).lerp(F('#b6f3dc'), stufe(-0.3, 0.35, x)); return 0.28; };
    g.add(umstuelpen(dreh([[0, -0.5], [0.24, -0.48, 0.1], [0.345, -0.4, 0.1], [0.345, 0.26, 0.2], [0.13, 0.52, 0.12], [0.12, 0.6]], 16, { k: 1 })), '#fff', { ...M, k: K.glas, mal: (c, x, y, z) => { c.copy(F('#48b8a4')).lerp(F('#dffbe8'), stufe(0.35, -0.3, x)); return 0.7; } });
    g.add(dreh([[0.13, 0.5], [0.115, 0.62, 0.05], [0.115, 0.78], [0.16, 0.79, 0.02], [0.16, 0.88, 0.02], [0.1, 0.89]], 10, { k: 1 }), '#3aa892', { ...M, k: K.glas, mal: gl }).add(rolle(0.105, 0.2, 0.03, 12), '#c98a53', { p: [0.84, 0.35, 0], r: [0, 0, PI / 2], k: K.holz, top: '#f0c48c' }).add(ring(0.13, 0.03, 10, 4), '#e8564f', { p: [0.6, 0.35, 0], r: [0, PI / 2, 0], k: K.stoff });
    const see = (u, r, y) => { const a = u * TAU; return [-0.18 + cos(a) * r * 1.5, 0.35 + y, sin(a) * r]; }; g.add(flaeche((u, v) => see(u, 0.285 * v, -0.08 + 0.014 * sin(v * 9 + u * 19) * v), 16, 3, { zu: true, kehr: true }), '#fff', { k: K.matt, mal: (c, x, y, z, u, v) => { c.copy(F('#49b4d6')).lerp(F('#1f86bd'), v).lerp(F('#eafff8'), 0.7 * stufe(0.55, 0.9, sin(x * 23 + z * 13))); return 0.5; } })
      .add(flaeche((u, v) => see(u, 0.285 * cos(v * PI / 2) + 0.001, -0.08 - 0.2 * sin(v * PI / 2)), 14, 3, { zu: true }), '#1c7fb0', { k: K.matt, glow: 0.5 });
    g.add(biege(kugel(0.2, 10, 6), (x, y, z) => [x * 1.35, min(y, 0.05 + x * x * 1.6) * 0.62, z * 0.52 * (1 - 0.5 * stufe(0, 0.2, x))]), '#b03c33', { p: [-0.18, 0.33, 0], k: K.holz, mal: (c, x, y) => { c.lerp(F('#ffe3b0'), stufe(0.0, 0.03, y)); return 0.6; } });
    const segel = (P, z, rot) => g.add(flaeche((u, v) => { const a = lerp(P[0][0], P[1][0], u), b = lerp(P[0][1], P[1][1], u), c = lerp(P[3][0], P[2][0], u), d = lerp(P[3][1], P[2][1], u); return [lerp(a, c, v), lerp(b, d, v), z + 0.055 * sin(PI * u) * sin(PI * (0.15 + v * 0.7))]; }, 3, 3, { zwei: 0.008 }), '#fffaf0', { k: K.stoff, mal: (c, x, y, z, u, v) => { if (rot && v > 0.3 && v < 0.7) c.set('#f0604c'); return 0.95; } });
    for (const [x, h] of [[-0.3, 0.2], [-0.1, 0.25]]) g.add(strang([[x, 0.36, 0], [x, 0.37 + h, 0]], 0.012, { rs: 4, ende: 'offen' }), '#8a5a34', { k: K.holz, glow: 0.15 });
    segel([[-0.32, 0.4], [-0.5, 0.42], [-0.42, 0.55], [-0.31, 0.58]], 0, 0); segel([[-0.12, 0.4], [-0.28, 0.41], [-0.25, 0.56], [-0.11, 0.62]], 0, 1); segel([[0.13, 0.42], [-0.07, 0.42], [-0.08, 0.61], [-0.08, 0.61]], 0, 0);
    for (const [a, l, w] of [[0.75, 0.5, 0.05], [1.05, 0.26, 0.03], [2.2, 0.42, 0.04]]) g.add(flaeche((u, v) => { const b = a + (u - 0.5) * w * 5 * sin(PI * (0.1 + v * 0.8)), x = -0.42 + v * l; return [x, 0.35 + sin(b) * 0.355, cos(b) * 0.355]; }, 2, 4, {}), '#ffffff', { k: K.lack, glow: 0.55 }); // Glanzlichter
    for (const x of [-0.42, 0.1]) g.add(latte([x, 0.03, -0.26], [x, 0.03, 0.26], 0.1, 0.09, { n: 1, k: 1 }), '#b97a48', { k: K.holz, top: '#e4ae74' }); return fertig(g, { stark: 0.4 });
  },
  obsidian: () => { // schwarzviolette Glasscherben mit hellen Bruchkanten
    const f = new Form(), c = sd => (i, b) => mix(hex(['#170d26', '#3a2168', '#22123c', '#6a45b4', '#1c1030', '#4a2c86'][(i * 5 + b * 2 + sd) % 6]), hex('#8f6be0'), b * 0.12), ka = hex('#c9a8ff');
    for (const [p, w, l, br, d, n, sd] of [[[0, 0.05, 0], [0.12, 0.5, -0.16], 1.12, 0.32, 0.2, 7, 1], [[0.26, 0.04, 0.14], [0.35, 0.2, -0.62], 0.78, 0.23, 0.15, 6, 2], [[-0.28, 0.04, 0.06], [0.1, -0.5, 0.6], 0.72, 0.22, 0.14, 6, 3], [[0.05, 0.03, -0.24], [-0.6, 0.3, 0.15], 0.6, 0.2, 0.13, 5, 4], [[0.02, 0.02, 0.3], [0.85, 1.1, 0.1], 0.5, 0.17, 0.11, 5, 6]]) scherbe(f, p, w, l, br, d, n, sd, c(sd), ka, { k: K.lack, kglow: 0.32 });
    return schattiert([[f, K.lack]], { zelle: 0.07, stark: 0.4 });
  },
  opal: () => { // schillernder Feueropal in einer aufgebrochenen Basaltschale
    const f = new Form(), w = new Form(), bunt = ['#ff5a1e', '#ffb02e', '#2fe0c0', '#ff4f9a', '#ff7a1a', '#7dff8a', '#ff3d3d', '#58b8ff'].map(hex), r = rng(5), P = Array.from({ length: 34 }, () => norm([r() - 0.5, r() - 0.4, r() - 0.5]));
    w.ball([0, 0.46, 0], [0.42, 0.4, 0.42], { nu: 24, nv: 15, k: K.glas, r: (x, y, z) => 1 + 0.02 * n3(x * 3, y * 3, z * 3), glow: 0.62, col: (u, v, p) => { const d = norm([p[0], p[1] - 0.46, p[2]]); let a = 9, b = 9, i = 0; P.forEach((e, k) => { const l = hypot(e[0] - d[0], e[1] - d[1], e[2] - d[2]); if (l < a) { b = a; a = l; i = k; } else if (l < b) b = l; }); return mix(mix([1, 0.42, 0.1], bunt[i % 8], 0.9), [1, 0.86, 0.6], smooth(0.09, 0, b - a) * 0.45); } });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2, h = 0.34 + 0.16 * sin(i * 4.1); scherbe(f, [cos(a) * 0.3, 0, sin(a) * 0.3], [sin(a) * 0.42, 0, -cos(a) * 0.42], h + 0.12, 0.17, 0.13, 5, i + 20, (k, b) => BAS(0.12 + 0.13 * ((k + i) % 3) + b * 0.12), [0.95, 0.6, 0.42], { k: K.stein, rand: i % 2 ? 0.14 : 0 }); } return schattiert([[f, K.stein], [w, K.glas]], { zelle: 0.07, stark: 0.5 });
  },
  eisblume: () => N().add(kugel(0.45, 14, 9), '#bfe6ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  schneekugel: () => N().add(kugel(0.45, 14, 9), '#e8f6ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
};

// ---- Wandstücke, 2,2 m lang entlang x, 4 bis 5 m hoch
const wandform = (nu, nv, prof, o) => new Form().flaeche(nu, nv, (u, v) => prof(u * TAU, (v - 0.5) * 2.3), { zu: true, ...o }); // Schlauch entlang x, Querschnitt prof(Winkel, x)
export const WAND_A = [
  () => { // Salzwehr: Sinterfalten, gekrönt von Würfelkristallen
    const q = detail() ? 1 : 0, r = rng(601), W = TAU / 2.2, g = N(), f = wandform(q ? 26 : 10, q ? 16 : 2, (a, x) => { const y0 = sin(a), kr = 0.3 * cos(W * x) + 0.16 * cos(W * x * 2 + 1), h = y0 > 0 ? 1.7 + y0 * (2.3 + kr) : 1.7 + y0 * 3.1, unten = smooth(2.6, 0, h), fal = 0.2 * abs(sin(W * x + 0.7)) + 0.07 * cos(W * x * 3) + 0.08 * sin(h * 4.6 + cos(W * x)), z = Math.sign(cos(a)) * pow(abs(cos(a)), 0.55) * (0.4 + 0.42 * unten + (q ? fal : 0.1)); return [x, h, z]; },
      { col: (u, v, P) => { const c = baender(P[1], 0.35 * sin(W * P[0]) + 0.3 * n3(P[0], P[1] * 0.5, P[2]), 0); return q ? mix(c, [1, 1, 1], smooth(2.9, 3.8, P[1]) * 0.9) : mix([1, 0.42, 0.56], [1, 0.9, 0.88], smooth(-0.5, 4, P[1])); } }), w = new Form();
    for (const [x, y, z, R] of [[-0.55, 1.0, 0.72, 0.62], [0.5, 0.55, 1.0, 0.7], [0.45, 1.05, -0.72, 0.62], [-0.55, 0.5, -1.0, 0.7]]) if (q) { const b = new Form(); becken(b, 0, x, y, z, R, y + 0.4, x * 9 + z); f.setze(b); }
    if (q) { kante6(w, 1, r, 5, -1.1, 1.1, 3.75, 4.2, 0.2, 0.44); kante6(w, 1, r, 3, -1.1, 1.1, 1.7, 2.9, 0.62, 0.3); kante6(w, 1, r, 2, -1, 1, 0.1, 0.3, 1.25, 0.3); } else { kante6(w, 0, r, 3, -1.1, 1.1, 3.7, 4.1, 0.2, 0.5); kante6(w, 0, r, 2, -1.1, 1.1, 0.1, 0.4, 0.9, 0.4); }
    dazu(g, f, K.matt); dazu(g, w, K.glas); return g.build({ zelle: 0.24, stark: q ? 0.75 : 0.35 });
  },
  () => { // Basaltpforte: gestaffelte Pfeiler, in den Fugen glimmt es
    const q = detail() ? 1 : 0, f = new Form(), g = N(), k = new Form(), GL = { zwei: true, k: K.haut, glow: (u, v) => 0.95 * (1 - v) ** 1.6, col: (u, v) => mix(LAVA(0.72 - v * 0.9), BAS(0.12), v * v) };
    if (q) { for (const [x, z, R, h, s] of [[-0.82, 0.12, 0.36, 4.5, 1], [-0.24, -0.08, 0.36, 5.0, 2], [0.32, 0.12, 0.35, 4.2, 3], [0.87, -0.06, 0.36, 4.75, 4]]) prisma(f, 1, x, z, R, -1.4, h, { s, w: 0.5 + s * 0.1, fuge: 1.7, schief: 0.12 }); for (const [x, z, R, h, s] of [[-0.55, 0.58, 0.33, 2.5, 5], [0.05, 0.62, 0.32, 1.4, 6], [0.62, 0.6, 0.33, 3.1, 7], [-0.5, -0.56, 0.33, 3.2, 8], [0.1, -0.6, 0.32, 1.9, 9], [0.62, -0.58, 0.33, 1.1, 10], [-1.05, 0.6, 0.28, 0.8, 11]]) prisma(f, 1, x, z, R, -0.6, h, { s, w: 0.5 + s * 0.13, fuge: 2.2, schief: 0.2 }); }
    else for (const [x, z, R, h, s] of [[-0.72, 0.05, 0.47, 4.5, 1], [0.05, -0.1, 0.47, 5, 2], [0.78, 0.05, 0.47, 4.4, 3], [-0.2, 0.5, 0.4, 1.9, 5], [0.5, -0.5, 0.4, 2.1, 8]]) prisma(f, 0, x, z, R, -1.2, h, { s, w: 0.5 });
    k.flaeche(1, 2, (u, v) => [(u - 0.5) * 2.2, v * 3.4 - 0.4, 0.26], GL); k.flaeche(1, 2, (u, v) => [(u - 0.5) * 2.2, v * 3.4 - 0.4, -0.26], GL); k.flaeche(1, 1, (u, v) => [(u - 0.5) * 2.2, v * 5.2 - 1.2, 0], { zwei: true, col: () => BAS(0.1) });
    dazu(g, f, K.stein); dazu(g, k, K.haut); return g.build({ zelle: 0.24, stark: q ? 0.6 : 0.35 });
  },
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#bfe0f4', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
];

// ---- Tore, Maße und Bewegung wie in m-tor.js
const PF = 6.95;
export const TOR_A = [
  () => { // Salzwehr: die Kristallwand zerbröselt von der Mitte her
    const q = detail() ? 1 : 0, r = rng(611), g = N(), f = new Form(), w = new Form();
    for (const s of [-1, 1]) { saeule(f, q, [s * (PF + 0.15), 0], 9.4, 0.66, [s * -0.1, 0], 3 + s, { seg: 46, rs: 24, hut: 1.5 }); saeule(f, q, [s * (PF + 0.9), 0.75], 5.2, 0.5, [s * 0.3, 0.2], 6 + s, {}); saeule(f, q, [s * (PF + 0.8), -0.85], 3.6, 0.48, [s * 0.2, -0.3], 9 + s, {}); becken(f, q, s * (PF + 0.75), 1.0, 1.7, 1.0, 1.0, 2 + s); becken(f, q, s * (PF + 0.85), 0.7, -1.9, 0.85, 0.7, 5 + s); kante6(w, q, r, q ? 7 : 3, s * (PF - 0.1), s * (PF + 1.9), 0.1, 0.5, 1.1, 0.4); }
    const bg = kurve([[-PF, 8.6, 0], [-4.2, 10.4, 0.1], [0, 11.3, -0.1], [4.2, 10.5, 0.1], [PF, 8.6, 0]]);
    f.rohr([0, 0.25, 0.5, 0.75, 1].map(bg), (t, a) => (0.62 - 0.26 * sin(PI * t)) * (1 + 0.1 * sin(t * 44) + 0.1 * noise(t * 14, cos(a) * 1.5)), { seg: q ? 44 : 10, rs: q ? 16 : 7, k: K.stein, col: (t, a, P, Nn) => mix(baender(P[1], 0.4 * noise(P[0], 2)), [1, 0.98, 0.95], smooth(-0.1, 0.6, Nn[1])) });
    for (let i = 0; i < (q ? 21 : 9); i++) { const p = bg(0.08 + 0.84 * (i + 0.5) / (q ? 21 : 9)); zapfen(w, q, [p[0], p[1] - 0.25, p[2] + (r() - 0.5) * 0.3], 0.5 + r() * 1.1, 0.14 + r() * 0.1, (t, P) => mix(ROSA(0.5 + t * 0.4), [1, 1, 1], t * 0.6)); }
    for (const t of [0.3, 0.5, 0.68]) { const p = bg(t); wuerfel(w, [p[0], p[1] + 0.5, p[2]], [0.4, t * 9, 0.5], 0.42, y => ROSA(0.1 + y * 0.8), { q, glow: 0.05 }); wuerfel(w, [p[0] + 0.55, p[1] + 0.32, p[2]], [0.9, t * 5, 0.2], 0.27, y => APRI(0.1 + y * 0.8), { q, glow: 0.05 }); }
    dazu(g, f, K.stein); dazu(g, w, K.glas);
    // Zehn Blöcke, zwei Bauformen
    const block = sd => { const r = rng(sd), b = new Form(), m = N(); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const s = [0.5 + r() * 0.1, 0.42 + r() * 0.08, 0.42 + r() * 0.16], t = r() * 0.3; wuerfel(b, [-0.84 + i * 0.84 + (r() - 0.5) * 0.1, 0.3 + j * 0.72, (r() - 0.5) * 0.22], [(r() - 0.5) * 0.3, (r() - 0.5) * 0.5, (r() - 0.5) * 0.3], s, y => ((i + j) % 3 ? ROSA : APRI)(clamp(t + y * 0.7, 0, 1)), { q, glow: 0.05 }); } for (let i = 0; i < 4; i++) wuerfel(b, [-1 + i * 0.66, 0.4 + r() * 2.2, (i % 2 ? 1 : -1) * 0.5], [r() * 2, r() * 2, r() * 2], 0.24 + r() * 0.1, y => ROSA(0.2 + y * 0.8), { q, glow: 0.05 }); dazu(m, b, K.glas); return m.build({ zelle: 0.24, stark: 0.7, boden: -9 }); };
    const A = block(5), B = block(8), sp = new Form(), rs = rng(77); for (let i = 0; i < (q ? 34 : 14); i++) { const a = rs() * TAU, d = 0.5 + rs() * 1.9; wuerfel(sp, [cos(a) * d, 0.4 + rs() * 2.6, sin(a) * d * 0.8], [rs() * 3, rs() * 3, rs() * 3], 0.09 + rs() * 0.15, y => ROSA(0.2 + y * 0.8), { q: 0, glow: 0.2 }); }
    const S = sp.build(), lose = []; let vor = null;
    for (const [G, par] of [[A, 0], [B, 1]]) for (let i = 0; i < 10; i++) { const sp = i % 5, reihe = i > 4 ? 1 : 0; if ((sp + reihe) % 2 !== par) continue; const x = (sp - 2) * 2.52, an = 0.06 + abs(sp - 2) * 0.14 + (reihe ? 0 : 0.12) + (sp > 2 ? 0.03 : 0);
      lose.push([G === vor ? null : G, (m, k) => { const t = clamp((k - an) / 0.34, 0, 1), z = k > 0 && t < 0.25 ? sin(k * 190 + i) * 0.04 : 0, e = t * t; m.visible = t < 1; m.scale.set((1 + 0.35 * e) * (par ? -1 : 1) * (par ? -1 : 1), max(0.02, 1 - e), 1 + 0.9 * e); m.position.set(x + z, lerp(reihe ? 2.42 : -0.55, reihe ? -0.2 : -0.7, e), 0); m.rotation.z = e * 0.25 * sin(i * 3); }]); vor = G; }
    for (let i = 0; i < 3; i++) lose.push([i ? null : S, (m, k) => { const t = clamp((k - 0.1 - [0.14, 0, 0.17][i]) / 0.62, 0, 1), s = 0.35 + 1.15 * sqrt(t); m.visible = t > 0 && t < 1; m.scale.setScalar(max(0.01, s * (1 - smooth(0.7, 1, t)))); m.position.set((i - 1) * 4.1, 0.2 + 5.2 * t - 7.4 * t * t, 0.3 * i); m.rotation.y = t * 1.4 + i; }]);
    return { fest: g.build({ zelle: 0.3, stark: 0.75 }), lose };
  },
  () => { // Basaltpforte: Orgelpfeifen spielen kurz an und sinken dann von der Mitte her in den Boden
    const q = detail() ? 1 : 0, f = new Form(), m = new Form(), H = 9.4;
    for (const s of [-1, 1]) {
      for (const [x, z, R, h, i] of [[0.05, 0, 0.72, 8.6, 1], [0.95, 0.5, 0.6, 7.2, 2], [0.9, -0.62, 0.6, 6.4, 3], [0.2, 1.05, 0.5, 4.6, 4], [0.15, -1.1, 0.5, 5.3, 5], [1.1, 1.4, 0.48, 2.7, 6], [1.0, -1.5, 0.46, 3.4, 7], [0.35, 1.8, 0.42, 1.5, 8], [0.4, -1.85, 0.4, 1.1, 9]]) prisma(f, q, s * (PF + x), z, R, -1.2, h, { s: i + (s > 0 ? 20 : 0), w: 0.52, fuge: 1.4, schief: 0.14, glut: 2.4 });
      const X = s * (PF + 0.05), Y = 8.7; m.dreh([[0.16, 0], [0.24, 0.12], [0.2, 0.24], [0.62, 0.5], [0.86, 0.86], [0.92, 0.94], [0.8, 0.92], [0.5, 0.66], [0, 0.62]], { nu: q ? 26 : 10, nv: q ? 16 : 7, p: [X, Y, 0], k: K.metall, col: (u, v, P) => mix(hex('#6b4a3c'), hex('#e0a25c'), 0.3 + 0.5 * v + 0.15 * sin(u * TAU * 8)) }); if (q) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.45 * sqrt(i / 9); m.ball([X + cos(a) * d, Y + 0.76, sin(a) * d], 0.17, { nu: 7, nv: 5, k: K.stein, glow: i % 2 ? 0.8 : 0.1, col: () => i % 2 ? LAVA(0.4) : BAS(0.2) }); }
      flamme(m, q, X, Y + 0.72, 0, 0.95, s); flamme(m, q, X - 0.36, Y + 0.7, 0.1, 0.55, s + 2); flamme(m, q, X + 0.34, Y + 0.7, -0.06, 0.62, s + 4);
    }
    // Pfeife mit glühendem Mund, oben offen
    const w = N(), pf = new Form(); pf.setze(prisma(new Form(), q, 0, 0, 0.6, -0.4, H - 1, { s: 3, w: 0, fuge: 2.3, hohl: 0.5, glut: 0 }), [0, 1 - H, 0]); for (const s of [-1, 1]) for (const y of [-2.3]) pf.flaeche(q ? 10 : 6, 3, (u, v) => { const a = u * TAU, k = [1.35, 1, 0.9, 0][Math.round(v * 3)], R = 0.52; return [cos(a) * 0.2 * k, y + sin(a) * 0.5 * k - 0.12 * abs(cos(a)) * k, s * (R + [0, 0.17, 0.11, 0.1][Math.round(v * 3)])]; }, { zu: true, auf: 0, k: K.haut, glow: (u, v) => v > 0.6 ? 1 : 0, col: (u, v) => v > 0.6 ? LAVA(0.55 + 0.3 * v) : BAS(0.62) }); dazu(w, pf, K.stein); const G = w.build({ zelle: 0.3, stark: 0.4, boden: -99 });
    const wand = new Form(); for (const z of [-0.42, 0.42]) wand.flaeche(q ? 12 : 4, 3, (u, v) => [(u - 0.5) * 11.8, lerp(-0.6, 3.6 + 0.4 * sin(u * 40), v), z * 0.3], { zwei: true, k: K.haut, glow: 1, col: (u, v) => LAVA(0.9 - 0.75 * v) }); const L = wand.build();
    const fu = new Form(), r = rng(7); for (let i = 0; i < (q ? 60 : 24); i++) { const s = 0.05 + r() * 0.09; fu.ball([(r() - 0.5) * 11.6, r() * 5, (r() - 0.5) * 2.4], [s, s * 1.7, s], { nu: 5, nv: 4, k: K.haut, glow: 1, col: () => LAVA(0.45 + r() * 0.5) }); } const F0 = fu.build();
    const n = 13, lose = []; for (let i = 0; i < n; i++) { const e = i - (n - 1) / 2, x = e * 0.975, h = 4.9 + 1.9 * pow(abs(e) / 6, 1.4) + (i % 2 ? 0.55 : 0) + 1.1 * exp(-e * e * 0.5), an = 0.3 + abs(e) * 0.052 + (e > 0 ? 0.02 : 0);
      lose.push([i ? null : G, (m, k) => { const t = clamp((k - an) / 0.34, 0, 1), sp = k > 0 && k < 0.34 ? 0.55 * max(0, sin(k * 46 - i * 0.95)) * smooth(0, 0.05, k) : 0, z = t > 0 && t < 1 ? 0.03 * sin(k * 260 + i) : 0; m.visible = t < 1; m.scale.set(i % 2 ? 1 : -1, 1, i % 2 ? 1 : -1); m.rotation.y = 0; m.position.set(x + z, h + sp - (h + 0.9) * t * t * (1.6 - 0.6 * t), i % 2 ? 0.13 : -0.13); }]); }
    lose.push([L, (m, k) => { const t = clamp((k - 0.5) / 0.42, 0, 1); m.visible = t < 1; m.position.y = -4.6 * t * t; }]); for (let i = 0; i < 2; i++) lose.push([i ? null : F0, (m, k) => { const t = clamp((k - 0.26 - i * 0.2) / 0.52, 0, 1); m.visible = t > 0 && t < 1; m.position.set(i * 0.7, -4.5 + 11 * t, 0); m.scale.set(1, 1, 1 + t * 1.5); m.rotation.y = i * PI + 0.15 * t; }]);
    const g = N(); dazu(g, f, K.stein); dazu(g, m, K.metall); return { fest: g.build({ zelle: 0.3, stark: 0.6 }), lose };
  },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#bfe0f4', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#bfe0f4', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
];

// Dampf: rundliche Wölkchen, werden nach oben größer und lockerer, unten von der Glut gefärbt
const dampf = (f, q, [x, y, z], h, s, n, [dx, dz], sd = 0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), R = s * (0.5 + 1.15 * sin(PI * (0.1 + 0.62 * t))) * (t > 0.95 ? 0.6 : 1), c = [x + dx * h * 0.2 * t * t + s * 0.9 * sin(i * 2.1 + sd) * (0.3 + t), y + h * pow(t, 0.9), z + dz * h * 0.2 * t + s * 0.7 * cos(i * 1.7 + sd) * t];
  for (const [a, b, e, k] of [[0, 0, 0, 1], [0.8, 0.12, 0.1, 0.66], [-0.75, -0.1, -0.25, 0.7], [0.1, 0.45, 0.45, 0.62]]) { if (!q && k === 0.62) continue; f.ball([c[0] + a * R, c[1] + b * R, c[2] + e * R], [R * k, R * k * 0.82, R * k], { nu: q ? 14 : 7, nv: q ? 9 : 4, auf: 0.15, k: K.matt, glow: 0.16 + 0.22 * (1 - t), col: (u, v) => mix(mix([1, 0.5, 0.24], [1, 0.87, 0.78], min(1, t * 1.6)), [1, 0.98, 0.95], (1 - v) * (0.25 + 0.5 * t)) }); } } };

// ---- Dekoration: name(q) mit q 1 fein, 0 grob
export const DECO_A = {
  // Salzbogen: geschwungener Sinterbogen, an beiden Füßen steigen Terrassenbecken auf
  salzbogen(q = 1) {
    const f = new Form(), w = new Form(), r = rng(621), B = kurve([[-9.6, -1.2, 0.4], [-9.9, 4.2, 0.2], [-7.6, 10.4, -0.2], [-1.6, 14.9, 0], [4.2, 13.6, 0.4], [8.2, 8.2, 0.2], [9.4, 2.6, 0], [9.2, -1.2, 0]]), C = kurve([[-8.2, 8.4, 0], [-6.4, 9.6, 1.6], [-3.6, 7.6, 4.6], [-2.6, 3.2, 6.6], [-2.7, -1.2, 7]]);
    const bogen = (c, R, sd, seg, rs) => f.rohr(Array.from({ length: 11 }, (_, i) => c(i / 10)), (t, a) => { const p = c(t); return R(t) * (1 + 0.07 * sin(p[1] * 4.2 + sin(a) * 1.2) + 0.16 * noise(t * 9 + sd, cos(a) * 1.4) + 0.06 * noise(t * 34, sin(a) * 3 + sd)); }, { seg: q ? seg : 18, rs: q ? rs : 8, k: K.stein, col: (t, a, P, Nn) => erd(mix(mal(baender(P[1] * 0.62, 0.8 * n3(P[0] * 0.25, P[1] * 0.2, P[2] * 0.25)), 0.9 + 0.1 * Nn[1]), [1, 0.985, 0.96], smooth(0.25, 0.75, Nn[1] + 0.25 * noise(P[0], P[2]))), P[1], 2.2) });
    bogen(B, t => 1.25 + 1.5 * pow(abs(t * 2 - 1), 2.4), 3, 110, 30); bogen(C, t => 0.7 + 0.75 * pow(abs(t * 2 - 1), 2), 8, 54, 20);
    // Terrassen auf dem Rücken des Bogens und rund um die Füße
    for (const [t, R] of [[0.2, 1.7], [0.27, 1.5], [0.345, 1.45], [0.43, 1.7], [0.56, 1.55], [0.65, 1.5], [0.73, 1.6]]) { const p = B(t), d = sin((t - 0.48) * 5.4); becken(f, q, p[0] + d * 0.95, p[1] + 1.2 - abs(d) * 0.35, p[2] + (r() - 0.5) * 0.5, R, 1.5, t * 40, { frei: 1 }); }
    for (const [x, n, sd] of [[-9.4, 11, 1], [9, 10, 5]]) for (let i = 0; i < n; i++) { const e = i / (n - 1), a = i * 2.05 + sd, d = 2.1 + 3.3 * e, R = 1.15 + 1.35 * e * (0.8 + 0.3 * sin(i * 3)); becken(f, q, x + cos(a) * d * 0.95, lerp(5.4, 0.55, pow(e, 0.8)), sin(a) * d * 1.05, R, lerp(2.4, 0.8, e), i * 1.7 + sd); }
    for (const [x, y, z, R] of [[-2.7, 1.5, 7, 1.6], [-1.2, 0.7, 8.4, 1.5], [-4.4, 0.55, 8.2, 1.3]]) becken(f, q, x, y, z, R, y + 0.4, x);
    // Zapfen unter dem Bogen
    for (let i = 0; i < (q ? 34 : 14); i++) { const t = 0.3 + 0.44 * r(), p = B(t), R = 1.25 + 1.5 * pow(abs(t * 2 - 1), 2.4), a = (r() - 0.5) * 1.5; zapfen(w, q, [p[0] + (r() - 0.5) * 0.6, p[1] - R * 0.86 * cos(a), p[2] + R * sin(a)], 0.9 + r() * r() * 3, 0.24 + r() * 0.2, (s, P) => mix(ROSA(0.5 + s * 0.45), [1, 1, 1], s * 0.6)); }
    for (const [x, z, n, g] of [[-13.4, 3.2, 8, 0.95], [-6.2, -4.6, 6, 0.8], [13, -2.6, 8, 0.95], [5.4, 3.6, 6, 0.75], [-1.0, 5.6, 4, 0.5]]) wuerfelnest(w, q, r, x, z, q ? n : n >> 1, g, g * 2.1);
    return schattiert([[f, K.stein], [w, K.glas]], { zelle: q ? 0.42 : 0.9, weit: 2.6, stark: 0.8, fuss: 2.5 });
  },
  // Gruppe von Salzsäulen mit weißen Hauben
  salzsaeule(q = 1) {
    const f = new Form(), r = rng(631); saeule(f, q, [0, 0], 4.6, 0.62, [0.25, 0.1], 1); saeule(f, q, [1.05, 0.35], 2.9, 0.5, [0.25, 0.15], 4, { seg: 24, rs: 16 }); saeule(f, q, [-0.85, 0.6], 1.9, 0.46, [-0.2, 0.15], 7, { seg: 18, rs: 14 }); saeule(f, q, [-0.4, -0.85], 3.4, 0.42, [-0.15, -0.3], 11, { seg: 24, rs: 14 });
    wuerfelnest(f, q, r, 0.7, 1.05, q ? 5 : 2, 0.3, 0.6); wuerfelnest(f, q, r, -1.4, -0.3, q ? 3 : 1, 0.24, 0.4, APRI); return f.build();
  },
  // Stufenbecken, rosa Wasser läuft von Schale zu Schale
  salzbecken(q = 1) {
    const f = new Form(); for (const [x, y, z, R] of [[0, 1.7, -0.7, 1.15], [-1.35, 1.2, 0.1, 0.95], [1.3, 1.05, 0.05, 1.05], [0.05, 0.75, 1.0, 1.15], [-1.6, 0.42, 1.35, 0.9], [1.65, 0.38, 1.45, 0.95]]) becken(f, q, x, y, z, R, y + 0.35, x * 3 + z);
    for (const [x, z, y0, y1, dx, dz] of [[-0.55, 0.3, 1.72, 0.7, -0.1, 0.12], [0.62, 0.32, 1.7, 0.95, 0.12, 0.05], [0.7, 1.75, 0.76, 0.3, 0.2, 0.1], [-0.75, 1.55, 0.76, 0.35, -0.15, 0.05]]) f.flaeche(q ? 5 : 1, q ? 6 : 2, (u, v) => { const e = (u - 0.5) * 0.42; return [x + dx * v + e * (dz ? 1 : 0.4), lerp(y0 + 0.03, y1, v * v), z + dz * v * 2 + 0.06 * sin(PI * u) + 0.12 * sqrt(v)]; }, { zwei: true, k: K.lack, glow: 0.2, col: (u, v) => mix(wasserrosa(0.45), [1, 1, 1], 0.35 + 0.35 * sin(u * 19) * (1 - v)) });
    return f.build();
  },
  // Würfelkristalle, zu einem Haufen verwachsen
  salzkristall(q = 1) { const f = new Form(), r = rng(641); wuerfel(f, [0, 0.85, 0], [0.42, 0.5, 0.36], 0.72, y => ROSA(y * 0.85), { q, glow: 0.06 }); wuerfel(f, [0.85, 0.5, 0.3], [0.2, 1.1, -0.5], 0.5, y => APRI(0.05 + y * 0.8), { q, glow: 0.06 }); wuerfel(f, [-0.75, 0.42, 0.45], [-0.5, 0.3, 0.2], 0.44, y => ROSA(0.2 + y * 0.8), { q, glow: 0.06 }); wuerfel(f, [0.1, 1.72, 0.08], [0.9, 0.2, 0.6], 0.36, y => ROSA(0.3 + y * 0.7), { q, glow: 0.06 }); wuerfelnest(f, q, r, 0.1, 0.55, q ? 9 : 4, 0.3, 1.25); return f.build(); },
  // Salzhaufen der Salzbauern mit Rechen und Eimer
  salzhaufen(q = 1) {
    const f = new Form(); f.dreh([[1.35, -0.1], [1.12, 0.12], [0.7, 0.62], [0.3, 1.12], [0, 1.32]], { nu: q ? 34 : 10, nv: q ? 14 : 4, k: K.matt, form: (a, d, y) => { const k = 1 + 0.07 * sin(a * 3 + 1) + 0.09 * noise(cos(a) * 2 + 4, sin(a) * 2 + y * 2) + 0.03 * noise(cos(a) * 7, sin(a) * 7 + y * 6); return [cos(a) * d * k, y, sin(a) * d * k]; }, col: (u, v, P, Nn) => erd(mix(mix([0.86, 0.62, 0.78], [1, 0.86, 0.84], clamp(P[1] * 1.3, 0, 1)), [1, 0.99, 0.97], clamp(0.35 + Nn[1] * 0.4 + P[1] * 0.35, 0, 1)), P[1], 0.3) });
    f.ball([1.2, 0, 0.75], [0.5, 0.34, 0.45], { bis: 0.5, nu: q ? 16 : 7, nv: q ? 6 : 3, k: K.matt, r: (x, y, z) => 1 + 0.1 * n3(x * 3, y * 3, z * 3), col: (u, v, P) => erd([1, 0.93, 0.92], P[1], 0.3) }); holzrechen(f, q, 0.35, 1.0, 0.35, -0.42); eimer(f, q, -1.35, 0.75, 1, '#2f9f9b', [1, 0.95, 0.94]); return f.build();
  },
  // Kleine Windmühle, die früher das Salzwasser hob
  salzmuehle(q = 1) {
    const f = new Form(), creme = (t, P, Nn) => erd(mal(mix([0.98, 0.84, 0.76], [1, 0.96, 0.9], clamp(P[1] / 4, 0, 1)), 0.9 + 0.1 * noise(P[1] * 6, P[0] * 4)), P[1], 0.8), rot = hex('#e8566a'), blau = hex('#2b9d9e');
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; fels(f, 40 + i, [cos(a) * 1.35, 0.1, sin(a) * 1.35], [0.52, 0.36, 0.42], 0, { gu: q ? 12 : 6, gv: q ? 7 : 3, tief: '#b890b4', mitte: '#e7c0c0', licht: '#fff1e6' }); }
    f.flaeche(q ? 48 : 8, q ? 18 : 3, (u, v) => { const a = u * TAU, i = Math.round(u * 8), n = PI / 8, d = 1 / cos(((a + n) % (n * 2)) - n) * cos(n), R = lerp(1.3, 0.78, pow(v, 0.85)) * d * (q && (v * 18 | 0) % 2 ? 1 : 0.985); return [cos(a) * R, v * 3.7, sin(a) * R]; }, { zu: true, k: K.matt, col: (u, v, P, Nn) => mal(creme(0, P, Nn), q && abs(sin(u * TAU * 16)) < 0.3 ? 0.86 : 1) });
    f.dreh([[0.98, 3.6], [1.02, 3.72], [0.86, 4.2], [0.45, 4.7], [0, 4.95]], { nu: q ? 26 : 8, nv: q ? 10 : 4, k: K.holz, col: (u, v, P) => mal(blau, 0.72 + 0.42 * v + 0.06 * sin(u * TAU * 13)) }); f.ball([0, 5, 0], 0.13, { k: K.lack, col: '#ffc53d' });
    strebe(f, [-0.42, 0, 1.24], [-0.38, 1.6, 1.08], 0.07, 0.07, q, holz(0.35)); strebe(f, [0.42, 0, 1.24], [0.38, 1.6, 1.08], 0.07, 0.07, q, holz(0.35)); strebe(f, [-0.5, 1.62, 1.1], [0.5, 1.62, 1.1], 0.1, 0.08, q, holz(0.4)); f.flaeche(2, 3, (u, v) => [(u - 0.5) * 0.76, v * 1.55, 1.25 - v * 0.16], { zwei: true, k: K.holz, col: (u, v) => mal(blau, 0.75 + 0.25 * v) }); f.ball([0.24, 0.8, 1.23], 0.05, { nu: 7, nv: 5, k: K.metall, col: '#f0b13e' });
    f.dreh([[0, 0], [0.24, 0.01], [0.27, 0.06], [0.2, 0.1]], { nu: q ? 20 : 8, nv: 4, k: K.lack, form: (a, d, y) => [cos(a) * d, 2.55 + sin(a) * d, 0.98 + y], glow: (u, v) => v < 0.5 ? 0.9 : 0, col: (u, v) => v < 0.5 ? [1, 0.78, 0.4] : hex('#fff4e4') });
    f.rohr([[0, 3.95, 0], [0, 4.0, 1.42]], 0.13, { seg: 2, rs: q ? 10 : 5, k: K.holz, col: '#8a5a3c' }); f.ball([0, 4.0, 1.46], [0.24, 0.24, 0.2], { nu: q ? 14 : 7, nv: q ? 9 : 5, k: K.lack, col: rot });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.42, X = cos(a), Y = sin(a), p = (l, w, d = 0) => [X * l - Y * w, 4.0 + Y * l + X * w, 1.4 + d]; strebe(f, p(0, 0), p(2.55, 0), 0.055, 0.05, q, holz(0.5)); f.flaeche(q ? 5 : 1, q ? 8 : 1, (u, v) => p(0.5 + v * 1.98, 0.05 + u * 0.66 * (1 - 0.15 * v), 0.05 + 0.12 * sin(PI * u) * (0.6 + 0.4 * v)), { zwei: true, auf: 0.1, k: K.stoff, col: (u, v) => i % 2 ? mix([1, 0.95, 0.88], [1, 0.8, 0.78], u * 0.5) : mix(rot, [1, 0.62, 0.6], u * 0.7) }); if (q) for (let k = 0; k < 5; k++) strebe(f, p(0.55 + k * 0.47, 0), p(0.55 + k * 0.47, 0.68), 0.02, 0.02, 0, holz(0.6)); strebe(f, p(0.5, 0.7), p(2.5, 0.62), 0.025, 0.025, q, holz(0.6)); }
    becken(f, q, 1.9, 0.62, 1.2, 0.95, 0.9, 3); becken(f, q, 2.55, 0.35, 2.3, 0.7, 0.6, 8); strebe(f, [0.95, 1.3, 0.4], [1.75, 0.78, 1.0], 0.16, 0.05, q, holz(0.45)); eimer(f, q, -1.3, 1.45, 0.9, '#e8566a', [1, 0.95, 0.94]); return f.build();
  },
  // ---- lose
  salzwuerfel(q = 1) { const f = new Form(), r = rng(651); for (let i = 0; i < (q ? 8 : 6); i++) { const a = i * 2.4, d = i ? 0.16 + 0.11 * sqrt(i) * 1.3 : 0, s = (i ? 0.13 : 0.22) * (0.65 + r() * 0.6); wuerfel(f, [cos(a) * d, s * 0.65, sin(a) * d], [(r() - 0.5) * 1.2, r() * 3, (r() - 0.5) * 1.2], s, y => (i % 3 === 1 ? APRI : ROSA)(0.1 + y * 0.8), { q: q && i < 3, glow: 0.05 }); } return f.build(); },
  salzscholle(q = 1) { // aufgeworfene Krustenplatten
    const f = new Form(), r = rng(653); for (let i = 0; i < 6; i++) { const a = i * 1.1 + r() * 0.4, d = i ? 0.55 + r() * 0.2 : 0, x = cos(a) * d, z = sin(a) * d, R = 0.27 + r() * 0.12, n = 5 + (i % 3), k = r() * TAU, kx = (r() - 0.5) * 0.7, kz = (r() - 0.5) * 0.7; f.flaeche(n, 3, (u, v) => { const b = k + u * TAU, e = [0, 0.8, 1, 0.94][Math.round(v * 3)] * R * (1 + 0.2 * sin(b * 2 + i)), X = cos(b) * e, Z = sin(b) * e; return [x + X, 0.07 + [0, 0.012, 0, -0.08][Math.round(v * 3)] + X * kx + Z * kz, z + Z]; }, { zu: true, auf: 0.25, k: K.stein, col: (u, v) => v > 0.9 ? [0.86, 0.58, 0.72] : v > 0.5 ? [1, 0.99, 0.97] : mix([1, 0.86, 0.86], [1, 0.95, 0.9], u) }); } return f.build();
  },
  salztuempel(q = 1) { // flacher rosa Tümpel mit weißem Saum
    const f = new Form(), rand = a => 1 + 0.16 * sin(a * 2 + 1) + 0.1 * sin(a * 3 + 4) + 0.05 * sin(a * 7), n = q ? 44 : 18; f.flaeche(n, q ? 4 : 3, (u, v) => { const a = u * TAU, i = v * 3, k = [[1.3, -0.16], [1.13, 0.06], [1.03, 0.085], [0.94, 0.0]], j = min(2, i | 0), t = i - j, R = lerp(k[j][0], k[j + 1][0], t) * rand(a) * (1 + 0.03 * sin(a * 19)), y = lerp(k[j][1], k[j + 1][1], t); return [cos(a) * R * 1.35, y, sin(a) * R]; }, { zu: true, k: K.stein, col: (u, v) => mix([0.98, 0.76, 0.78], [1, 0.98, 0.96], smooth(0, 0.6, v)) });
    f.flaeche(n, q ? 4 : 2, (u, v) => { const a = u * TAU, R = 0.97 * rand(a) * v; return [cos(a) * R * 1.35, 0.028, sin(a) * R]; }, { zu: true, auf: 1, k: K.lack, glow: 0.14, col: (u, v, P) => wasserrosa(clamp(0.05 + 0.8 * v * v * v + 0.22 * noise(P[0] * 1.6, P[2] * 1.6), 0, 1)) }); return f.build();
  },
  salzqueller(q = 1) { // rosa Queller: gegliederte, fleischige Stängel
    const f = new Form(), r = rng(657), c = verlauf('#8f3a5c', '#d9527f', '#f58a9e', '#ffc9b0'); for (let i = 0; i < 7; i++) { const a = i * 0.9 + r() * 0.5, l = 0.05 + r() * 0.17, h = 0.2 + r() * 0.24, zw = (p, e, w) => f.rohr([p, [lerp(p[0], e[0], 0.6), lerp(p[1], e[1], 0.45), lerp(p[2], e[2], 0.6)], e], t => w * (q ? 0.75 + 0.25 * cos(t * PI * 6) : 1) * (1 - 0.35 * t), { seg: q ? 6 : 1, rs: 3, offen: true, k: K.haut, col: (t, b, P) => erd(c(clamp(P[1] / 0.4 + 0.08, 0, 1)), P[1], 0.12) }); const x = cos(a) * l, z = sin(a) * l; zw([x * 0.4, -0.02, z * 0.4], [x * 1.6, h, z * 1.6], 0.034); if (q) for (const s of [-1, 1]) zw([x, h * 0.45, z], [cos(a + s * 0.9) * (l + 0.1), h * 0.82, sin(a + s * 0.9) * (l + 0.1)], 0.026); } return f.build();
  },
  salzgras(q = 1) { // rosa Federgras
    const f = new Form(), r = rng(655), c = verlauf('#7d8a5e', '#b9b978', '#efd7a4'), p = verlauf('#d9608f', '#ff9dbb', '#ffe0e4'); for (let i = 0; i < (q ? 12 : 8); i++) { const a = r() * TAU, h = 0.35 + r() * 0.4; halm(f, cos(a) * 0.1 * r(), sin(a) * 0.1 * r(), a, h, 0.5 + r() * 0.6, q ? 0.03 : 0.04, q ? 3 : 2, v => erd(c(v), v * h, 0.2)); }
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.5, h = 0.62 + r() * 0.42, l = 0.12 + r() * 0.24, P = [[0, 0, 0], [cos(a) * l * 0.3, h * 0.6, sin(a) * l * 0.3], [cos(a) * l, h, sin(a) * l], [cos(a) * l * 1.9, h * 1.16, sin(a) * l * 1.9]]; f.rohr(P, (t, b) => t < 0.52 ? 0.009 : 0.055 * pow(sin(PI * clamp((t - 0.5) / 0.52, 0.02, 1)), 0.7) * (1 + 0.3 * sin(t * 90 + b * 2)), { seg: q ? 9 : 5, rs: q ? 4 : 3, offen: true, k: K.blatt, col: (t, b, B) => t < 0.5 ? c(0.3 + t) : p((t - 0.5) * 2) }); } return f.build();
  },
  // Lavasee im Krater: treibende Krustenplatten, Steinkranz, Blasen, darüber steigen Dampfwölkchen auf
  lavasee(q = 1) {
    const f = new Form(), w = new Form(), d = new Form(), r = rng(701), rand = a => 1 + 0.05 * sin(a * 3 + 1) + 0.035 * sin(a * 7);
    w.flaeche(q ? 64 : 20, q ? 14 : 4, (u, v) => { const a = u * TAU, R = 5.75 * rand(a) * v; return [cos(a) * R, 0.2 + 0.05 * noise(cos(a) * R, sin(a) * R), sin(a) * R]; }, { zu: true, auf: 0.8, k: K.haut, glow: 1, col: (u, v, P) => LAVA(clamp(0.92 - 0.55 * v * v + 0.4 * noise(P[0] * 0.8, P[2] * 0.8), 0, 1)) });
    for (const V of zellen(streu(r, q ? 34 : 16, 5.3, q ? 1.15 : 1.7), 5.5, 0.34, q ? 26 : 12)) { const m = [0, 1].map(k => V.reduce((s, p) => s + p[k], 0) / V.length), di = hypot(...m); if (di < 1.5 || r() < 0.12) continue; const n = q ? V.length * 2 : V.length, V2 = q ? Array.from({ length: n }, (_, i) => { const A = V[i >> 1], B = V[((i >> 1) + 1) % V.length], t = i & 1 ? 0.5 : 0.1, k = 0.94 + 0.05 * noise(A[0] * 3 + i, B[1] * 3); return [m[0] + (lerp(A[0], B[0], t) - m[0]) * k, m[1] + (lerp(A[1], B[1], t) - m[1]) * k]; }) : V;
      platte(f, V2, 0.36 + r() * 0.05, 0.22, (t, P) => t > 0.97 ? LAVA(0.35) : t > 0.9 ? mix(BAS(0.3), GLUT, 0.45) : BAS(clamp(0.24 + 0.2 * (1 - t) + 0.3 * n3(P[0] * 1.6, 0, P[2] * 1.6) + 0.1 * r(), 0, 1)), { q, neig: [(r() - 0.5) * 0.08, (r() - 0.5) * 0.08], glow: (u, v) => v < 0.3 ? 0.8 : 0 }); }
    for (const [x, z, R] of [[0.2, 0.3, 0.75], [-0.9, -0.6, 0.42], [1.0, -0.75, 0.34], [-0.3, 1.2, 0.3], [2.6, 1.9, 0.3], [-2.8, 1.4, 0.34]]) w.ball([x, 0.18, z], [R, R * 0.8, R], { bis: 0.55, nu: q ? 20 : 8, nv: q ? 8 : 3, k: K.haut, glow: 1, col: (u, v) => LAVA(0.98 - 0.6 * v) });
    for (let i = 0; i < (q ? 30 : 15); i++) { const a = i / (q ? 30 : 15) * TAU, k = 0.62 + r() * 0.5, R = 6.25 + r() * 0.5; fels(f, 710 + i, [cos(a) * R, 0.12, sin(a) * R], [0.72 * k, 0.6 * k, 0.66 * k], 0, { gu: q ? 15 : 6, gv: q ? 9 : 4, tief: '#4a3a46', mitte: '#7d676d', licht: '#c9ab9f', kante: '#ffcfa4', glow: (u, v, P) => hypot(P[0], P[2]) < R - 0.15 ? 0.3 : 0 }); }
    for (const [a, n] of [[0.7, 7], [2.75, 9], [4.6, 6], [5.6, 4]]) for (let i = 0; i < n; i++) { const b = a + (i - n / 2) * 0.105 + r() * 0.03, R = 7.3 + (i % 3) * 0.55, h = 1.3 + 4.4 * exp(-((i - n * 0.45) ** 2) * 0.13) * (0.7 + r() * 0.4); prisma(f, q, cos(b) * R, sin(b) * R, 0.52, -1, h, { s: i + a * 7, schief: 0.2, glut: 2, nx: cos(b) * 0.3, nz: sin(b) * 0.3 }); }
    for (const a of [1.7, 3.7, 5.15]) for (let i = 0; i < (q ? 7 : 4); i++) { const b = a + (r() - 0.5) * 0.3, R = 7.2 + r() * 1; wurm(f, q, cos(b) * R, sin(b) * R, r() * TAU, 0.6 + r() * 0.9, 0.09, i); }
    // Dampfwölkchen wie über einer Teetasse, dazu Funken
    dampf(d, q, [0.4, 4.6, 0], 14.5, 1.0, 9, [0.9, 0.35]);
    for (let i = 0; i < (q ? 70 : 24); i++) { const t = r(), a = r() * TAU, R = 0.6 + 3.6 * r() * (0.4 + t), s = 0.06 + r() * 0.09; w.ball([cos(a) * R, 1 + t * 12, sin(a) * R], [s, s * 1.5, s], { nu: 5, nv: 4, k: K.haut, glow: 1, col: () => LAVA(0.9 - 0.6 * t) }); }
    return schattiert([[f, K.stein], [w, K.haut], [d, K.matt]], { zelle: 0.4, weit: 2.4, stark: 0.55 });
  },
  // Schwarze Raucher, unten Röhrenwürmer
  glutschlot(q = 1) {
    const f = new Form(), r = rng(721); schlot(f, q, 0, 0, 5.4, 0.8, 1, [0.35, 0.15]); schlot(f, q, 1.15, 0.45, 3.3, 0.56, 4, [0.45, 0.2]); schlot(f, q, -0.9, 0.7, 2.2, 0.5, 7, [-0.3, 0.25]);
    for (let i = 0; i < (q ? 11 : 4); i++) { const a = 0.4 + i * 0.52, R = 1.35 + r() * 0.5; wurm(f, q, 0.1 + cos(a) * R * 1.15, 0.35 + sin(a) * R, a, 0.45 + r() * 0.65, 0.075, i); }
    for (let i = 0; i < (q ? 5 : 2); i++) { const a = 3.4 + i * 0.7; fels(f, 730 + i, [cos(a) * 1.35, 0.05, sin(a) * 1.2], [0.45, 0.32, 0.4], 0, { gu: q ? 13 : 6, gv: q ? 8 : 4, tief: '#4a3a46', mitte: '#7d676d', licht: '#c9ab9f', kante: '#ffcfa4' }); } return f.build();
  },
  // Pfeilergruppe, gestaffelt wie eine Orgel
  glutbasalt(q = 1) {
    const f = new Form(); for (const [x, z, R, h, i] of [[0, 0, 0.6, 4.6, 1], [1.0, 0.1, 0.56, 3.6, 2], [-0.98, 0.12, 0.56, 3.9, 3], [0.5, -0.88, 0.56, 5.3, 4], [-0.52, -0.86, 0.56, 4.3, 5], [0.48, 0.92, 0.54, 2.5, 6], [-0.5, 0.95, 0.54, 1.8, 7], [1.5, 0.98, 0.5, 1.3, 8], [-1.5, 0.95, 0.46, 0.8, 9], [1.55, -0.75, 0.52, 2.6, 10], [-1.55, -0.7, 0.5, 2.2, 11], [0.2, 1.8, 0.46, 0.6, 12]]) prisma(f, q, x, z, R, -0.5, h, { s: i, w: 0.52, fuge: 1.3, schief: 0.18, nx: x * 0.18, nz: z * 0.18 }); return f.build();
  },
  // Brocken mit glimmenden Rissen
  glutstein(q = 1) {
    const f = new Form(), eins = (p, s, sd) => { const k = P => q ? smooth(0.085, 0.015, abs(n3(P[0] * 1.3 / s[0] + sd, P[1] * 1.3 / s[1], P[2] * 1.3 / s[2]))) : 0; f.ball(p, s, { bis: 0.8, nu: q ? 30 : 9, nv: q ? 19 : 5, k: K.stein, r: (x, y, z) => 1 + 0.17 * n3(x * 1.7 + sd, y * 1.7, z * 1.7) + 0.05 * n3(x * 5, y * 5 + sd, z * 5) - (q ? 0.05 * smooth(0.09, 0, abs(n3(x * 1.3 + sd, y * 1.3, z * 1.3))) : 0), glow: (u, v, P) => max(k(P), 0.2 * smooth(0.5, 0, P[1])), col: (u, v, P, Nn) => mix(warm(BAS(0.33 + 0.33 * Nn[1] + 0.14 * n3(P[0] * 2, P[1] * 2, P[2] * 2)), P[1], 0.8), LAVA(0.15 + 0.55 * k(P)), k(P)) }); };
    eins([0, 0.35, 0], [1.15, 0.95, 1.0], 2); eins([1.05, 0.12, 0.65], [0.55, 0.45, 0.5], 5); eins([-0.95, 0.1, 0.75], [0.42, 0.36, 0.4], 9); return f.build();
  },
  // Kissenlava: übereinander gequollene Wülste
  glutkissen(q = 1) {
    const f = new Form(), r = rng(741); for (let i = 0; i < 9; i++) { const a = i * 2.4, R = i ? 0.45 + 0.42 * sqrt(i) : 0, y = 0.75 - R * 0.42, s = 0.72 - i * 0.025, dr = r() * 3; f.ball([cos(a) * R, y, sin(a) * R], [s * 1.15, s * 0.62, s], { nu: q ? 20 : 8, nv: q ? 12 : 4, k: K.stein, r: (x, y, z) => 1 + 0.1 * sin(x * 4 + z * 3 + dr) * (1 - y * y) + (q ? 0.03 * sin((x * cos(dr) + z * sin(dr)) * 26) : 0), glow: (u, v, P) => v > 0.62 ? 0.55 : 0, col: (u, v, P, Nn) => { const c = BAS(0.3 + 0.34 * Nn[1] + 0.1 * sin((P[0] * cos(dr) + P[2] * sin(dr)) * 16)); return mix(c, LAVA(0.35), smooth(0.5, 0.75, v) * 0.85); } }); } return f.build();
  },
  // Teekessel über der Glut, die Tasse steht bereit
  glutkessel(q = 1) {
    const f = new Form(), rot = hex('#d8433a'), cr = [1, 0.93, 0.84]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; fels(f, 750 + i, [cos(a) * 0.72, 0.05, sin(a) * 0.72], [0.26, 0.2, 0.22], 0, { gu: q ? 10 : 6, gv: q ? 7 : 3, tief: '#4a3a46', mitte: '#7d676d', licht: '#c9ab9f', kante: '#ffcfa4' }); }
    f.ball([0, 0, 0], [0.6, 0.16, 0.6], { bis: 0.5, nu: q ? 16 : 8, nv: 4, k: K.haut, glow: 1, r: (x, y, z) => 1 + 0.2 * n3(x * 5, y, z * 5), col: (u, v) => LAVA(0.85 - 0.6 * v) }); for (const [x, z, s] of [[0, 0, 0.42], [0.26, 0.12, 0.28], [-0.24, 0.1, 0.32]]) flamme(f, q, x, 0.08, z, s, x * 9);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; f.rohr([[cos(a) * 0.95, 0, sin(a) * 0.95], [cos(a) * 0.55, 1.05, sin(a) * 0.55], [cos(a) * 0.5, 1.12, sin(a) * 0.5]], 0.045, { seg: 4, rs: q ? 7 : 4, k: K.metall, col: '#5a4650' }); } f.dreh([[0.5, 1.08], [0.58, 1.08], [0.58, 1.14], [0.5, 1.14], [0.5, 1.08]], { hart: true, nu: q ? 24 : 8, k: K.metall, col: () => hex('#6e5560') });
    f.dreh([[0, 1.14], [0.5, 1.14], [0.68, 1.3], [0.66, 1.6], [0.46, 1.86], [0.34, 1.92], [0.32, 1.95], [0.24, 2.03], [0, 2.08]], { nu: q ? 30 : 10, nv: q ? 18 : 7, k: K.lack, col: (u, v, P) => P[1] < 1.2 ? BAS(0.2) : P[1] > 1.9 ? mix(cr, rot, 0.15) : abs(P[1] - 1.55) < 0.045 ? cr : mal(rot, 0.72 + 0.4 * (P[1] - 1.1)) }); f.ball([0, 2.13, 0], 0.085, { k: K.lack, col: '#f2b33d' });
    f.rohr([[0.52, 1.34, 0], [0.84, 1.42, 0], [0.92, 1.68, 0], [1.1, 1.8, 0]], t => 0.13 - 0.07 * t, { seg: q ? 10 : 4, rs: q ? 9 : 5, k: K.lack, col: rot }); f.rohr([[-0.42, 1.82, 0], [-0.4, 2.36, 0], [0, 2.6, 0], [0.4, 2.36, 0], [0.42, 1.82, 0]], t => 0.03 + 0.035 * smooth(0.25, 0.05, abs(t - 0.5)), { seg: q ? 16 : 6, rs: q ? 7 : 4, k: K.holz, col: t => abs(t - 0.5) < 0.2 ? hex('#a8683e') : hex('#5a4650') });
    dampf(f, q, [1.2, 1.98, 0], 0.9, 0.12, 4, [0.6, 0]); prisma(f, q, 1.65, 0.85, 0.52, -0.4, 0.62, { s: 4 }); prisma(f, q, 1.25, 1.75, 0.42, -0.4, 0.4, { s: 6 }); f.ball([1.25, 0.46, 1.75], [0.42, 0.12, 0.4], { nu: q ? 16 : 7, nv: q ? 8 : 4, k: K.stoff, col: (u, v) => mix(hex('#f0a45c'), hex('#ffd9a0'), 0.5 + 0.5 * sin(u * TAU * 6)) });
    const T = [1.62, 0.66, 0.82]; f.dreh([[0, 0], [0.16, 0.0], [0.31, 0.05], [0.3, 0.07], [0.15, 0.03], [0, 0.03]], { nu: q ? 20 : 8, nv: q ? 8 : 5, p: T, k: K.lack, col: (u, v) => v > 0.4 && v < 0.65 ? hex('#f2b33d') : cr }); f.dreh([[0.09, 0.03], [0.17, 0.1], [0.21, 0.24], [0.215, 0.28], [0.19, 0.27], [0.16, 0.2], [0, 0.2]], { nu: q ? 20 : 8, nv: q ? 12 : 6, p: T, k: K.lack, glow: (u, v) => v > 0.84 ? 0.3 : 0, col: (u, v, P) => v > 0.84 ? hex('#c46a26') : abs(P[1] - T[1] - 0.18) < 0.025 && v < 0.5 ? rot : cr }); f.rohr([[T[0] + 0.19, T[1] + 0.23, T[2]], [T[0] + 0.33, T[1] + 0.2, T[2]], [T[0] + 0.3, T[1] + 0.09, T[2]], [T[0] + 0.15, T[1] + 0.09, T[2]]], 0.022, { seg: q ? 9 : 4, rs: 5, k: K.lack, col: () => cr }); dampf(f, q, [T[0], T[1] + 0.4, T[2]], 0.42, 0.07, 3, [0.3, 0.2], 2); return f.build();
  },
  // ---- lose
  glutpfuetze(q = 1) { // kleine Lavalache mit Krustenschollen
    const f = new Form(), r = rng(761), rand = a => 1 + 0.14 * sin(a * 2 + 2) + 0.09 * sin(a * 3) + 0.04 * sin(a * 8); f.flaeche(q ? 34 : 14, 3, (u, v) => { const a = u * TAU, [k, y] = [[1.35, -0.14], [1.14, 0.09], [0.98, 0.1], [0.9, 0]][Math.round(v * 3)], R = rand(a) * k * (1 + 0.04 * sin(a * 13)); return [cos(a) * R * 1.3, y, sin(a) * R]; }, { zu: true, k: K.stein, glow: (u, v) => v > 0.9 ? 0.6 : 0, col: (u, v, P) => v > 0.9 ? GLUT : BAS(0.3 + 0.25 * v + 0.12 * sin(u * 50)) });
    f.flaeche(q ? 28 : 12, q ? 4 : 2, (u, v) => { const a = u * TAU, R = 0.96 * rand(a) * v; return [cos(a) * R * 1.3, 0.025, sin(a) * R]; }, { zu: true, auf: 1, k: K.haut, glow: 1, col: (u, v, P) => LAVA(clamp(0.85 - 0.6 * v * v + 0.3 * noise(P[0] * 2, P[2] * 2), 0, 1)) }); for (const V of zellen(streu(r, q ? 9 : 5, 0.85, 0.5), 0.86, 0.13, 10)) if (r() < 0.8) platte(f, V.map(p => [p[0] * 1.25, p[1]]), 0.075, 0.06, (t, P) => t > 0.97 ? LAVA(0.3) : BAS(0.28 + 0.3 * r() * (1 - t)), { q, glow: (u, v) => v < 0.3 ? 0.6 : 0 }); return f.build();
  },
  glutwurm(q = 1) { const f = new Form(), r = rng(771); for (let i = 0; i < (q ? 8 : 5); i++) { const a = i * 2.4, R = 0.1 + 0.11 * sqrt(i); wurm(f, q && i < 5, cos(a) * R, sin(a) * R, a + r() - 0.5, 0.28 + r() * 0.5, 0.05, i); } return f.build(); },
  glutfarn(q = 1) { // Feuerfarn: gezackte Wedel, die Spitzen glimmen
    const f = new Form(), r = rng(773), c = verlauf('#5a1f35', '#a8303a', '#ee5a2a', '#ffb04a', '#ffe59a'); for (let i = 0; i < (q ? 8 : 6); i++) { const a = i / (q ? 8 : 6) * TAU + r() * 0.5, h = 0.55 + r() * 0.45, ne = 0.55 + r() * 0.5, dx = cos(a), dz = sin(a), sg = q ? 13 : 4; f.flaeche(2, sg, (u, v) => { const j = Math.round(v * sg), b = (u - 0.5) * 2, w = 0.17 * h * pow(sin(PI * min(0.97, v * 0.86 + 0.12)), 0.8) * (q ? (j % 2 ? 1.25 : 0.55) : 1), l = ne * h * (v * v * 0.8 + v * 0.2), y = h * (v - 0.4 * ne * v * v * v), z = j % 2 ? 0.05 * h * abs(b) : 0; return [dx * (l + z) - dz * b * w, y - abs(b) * w * 0.3, dz * (l + z) + dx * b * w]; }, { zwei: true, auf: 0.5, k: K.blatt, glow: (u, v) => 0.06 + 0.4 * v * v, col: (u, v, P) => c(v * 0.8 + abs(u - 0.5) * 0.3) }); } return f.build();
  },
  glutschwefel(q = 1) { // Schwefelkristalle, sonnengelb
    const f = new Form(), r = rng(775), c = verlauf('#d9822a', '#ffc53a', '#fff09a'); for (let i = 0; i < (q ? 11 : 6); i++) { const a = i * 2.4, R = 0.09 * sqrt(i); f.nadel([cos(a) * R, 0, sin(a) * R], [cos(a) * R * 2.6, 0.7, sin(a) * R * 2.6], 0.2 + r() * 0.34 * (1 - i / 14), 0.05 + r() * 0.05, 5, c, 0.1, 0.22); } f.ball([0, 0, 0], [0.42, 0.09, 0.38], { bis: 0.55, nu: q ? 12 : 6, nv: 3, k: K.stein, r: (x, y, z) => 1 + 0.25 * n3(x * 4, y, z * 4), col: () => hex('#c98f4e') }); return f.build();
  },
  glutsplitter(q = 1) { const f = new Form(), r = rng(777); for (let i = 0; i < (q ? 6 : 4); i++) { const a = i * 2.4, R = 0.13 * sqrt(i) * 1.4; scherbe(f, [cos(a) * R, -0.02, sin(a) * R], [(r() - 0.5) * 1.4, r() * 3, (r() - 0.5) * 1.4], 0.18 + r() * 0.28, 0.09, 0.05, 4, 40 + i, (k, b) => mix(hex('#2c1c48'), hex('#6d50ac'), (k % 3) * 0.4), hex('#b79af0'), { k: K.lack, rand: q && i < 3 ? 0.14 : 0 }); } return f.build(); },
  glutfunken(q = 1) { const f = new Form(), r = rng(779); for (let i = 0; i < (q ? 9 : 6); i++) { const a = r() * TAU, d = r() * 1.3, s = 0.022 + r() * 0.03; f.ball([cos(a) * d, 0.5 + r() * 2.8, sin(a) * d], [s, s * 1.5, s], { nu: 5, nv: 4, k: K.haut, glow: 1, col: () => LAVA(0.45 + 0.5 * r()) }); } return f.build(); },
  eiswoge(q = 1) { return N().add(kugel(5, 20, 12), '#bfe0f4', { k: K.stein }).build({ zelle: 0.6 }); },
};

// Wahrzeichen auf dem Platz REGIONS[r].wz. fest: Kreise [dx, dz, r], durch die man nicht laufen kann
export const WZ_A = [
  { r: 6, name: 'salzbogen', fest: [[-9.4, 0, 4.6], [9, 0, 4.6], [-2.7, 7.4, 2.1], [-13.4, 3.2, 1.5], [13, -2.6, 1.5]] },
  { r: 7, name: 'lavasee', fest: [[0, 0, 6.6], [5.9, 5.0, 1.7], [-7.4, 3.0, 1.9], [-0.9, -8, 1.6], [6.1, -4.9, 1.3]] },
  { r: 8, name: 'eiswoge', fest: [[0, 0, 5]] },
];
// Große, feste Stücke: Parameter für place() in deko.js [Modell, Gebiet, Anzahl, Optionen]
export const GROSS_A = [
  ['salzmuehle', 6, 5, { s: [1, 1.25], solid: 1.9, rund: 6, fein: 1.5, tilt: 0.04, pad: 0.8 }],
  ['salzbecken', 6, 34, { clump: 2, spread: 12, s: [0.9, 1.9], solid: 2.1, rund: 4.2, sink: 0.12, tilt: 0.04 }],
  ['salzsaeule', 6, 54, { clump: 3, spread: 15, s: [0.8, 1.9], solid: 1.15, rund: 3.4 }],
  ['salzkristall', 6, 40, { clump: 2, spread: 9, s: [0.7, 1.5], solid: 1.0, rund: 3, neig: 0.7 }],
  ['salzhaufen', 6, 24, { clump: 4, spread: 11, s: [0.8, 1.25], solid: 1.2, rund: 2.6, neig: 0.6 }],
  ['glutkessel', 7, 5, { s: [1.4, 1.8], solid: 2.6, rund: 5, tilt: 0.03, fein: 1.3 }],
  ['glutschlot', 7, 44, { clump: 4, spread: 13, s: [0.8, 1.75], solid: 1.25, rund: 3.6 }],
  ['glutbasalt', 7, 50, { clump: 3, spread: 15, s: [0.75, 1.8], solid: 1.75, rund: 4 }],
  ['glutstein', 7, 34, { clump: 2, spread: 10, s: [0.7, 1.7], solid: 1.15, rund: 3, neig: 0.6 }],
  ['glutkissen', 7, 26, { clump: 2, spread: 11, s: [0.8, 1.6], solid: 1.4, rund: 3, neig: 0.7 }],
];
// Loser Bewuchs, Regeln wie bewuchs() in deko.js
export function bewuchsA({ saeen, naehe, linie, ruhe, fbm, noise, smooth, wz }) {
  // Salzterrassen: Tümpel auf den ebenen Stufen, Queller in ihrer Nähe, Kristalle um die großen Stücke
  saeen('salztuempel', 6, 120, (x, z) => flach(x, z, 2) < 0.07 ? 0.25 + 0.75 * ruhe(x, z, 3) : 0, { gruppe: 1, weite: 5, s: [0.8, 2], sicht: 230, neig: 1, platz: 1.2, stempel: 2.2, fein: 1 });
  saeen('salzkristall', 6, 190, (x, z) => naehe(x, z) + 0.05, { gruppe: 1, weite: 2.6, s: [0.22, 0.55], sicht: 170, schatten: true, sink: 0.12, platz: 0.3, stempel: 1.6 });
  saeen('salzwuerfel', 6, 480, (x, z) => naehe(x, z) ** 1.2 + linie(x, z, 0.03, 0.07) * 0.25, { gruppe: 4, weite: 1.7, s: [0.7, 1.8], sicht: 100 });
  saeen('salzqueller', 6, 1300, (x, z) => naehe(x, z) * 0.55 + linie(x, z, 0.026, 0.13, 7) * (0.2 + 0.8 * ruhe(x, z, 3)), { gruppe: 13, weite: 1.9, s: [0.7, 1.5], sicht: 110, schatten: true, farben: ['#ffffff', '#ffffff', '#ffd9c0', '#e8b8f0'] });
  saeen('salzgras', 6, 560, (x, z) => linie(x, z, 0.022, 0.14, 21) * ruhe(x, z, 9) + naehe(x, z) * 0.18, { wind: 0.05, gruppe: 8, weite: 2.4, s: [0.8, 1.7], kamm: 1, sicht: 140, schatten: true });
  saeen('salzscholle', 6, 380, (x, z) => (1 - ruhe(x, z, 3)) * 0.6 + naehe(x, z) * 0.3, { gruppe: 5, weite: 3, s: [0.7, 1.7], sicht: 85 });
  saeen('nelke', 6, 170, (x, z) => naehe(x, z) * 0.6 + linie(x, z, 0.04, 0.1, 4) * 0.3, { wind: 0.05, gruppe: 5, weite: 1.6, s: [1, 1.8], sicht: 100 });
  saeen('kiesel', 6, 220, (x, z) => naehe(x, z) * 0.8, { gruppe: 2, sicht: 75, s: [0.7, 1.6], farben: ['#ffe6e6', '#ffd0d8'] });
  // Glutschlote: Lachen in den Mulden, Würmer und Farne drängen sich an die warmen Schlote
  saeen('glutpfuetze', 7, 110, (x, z) => flach(x, z, 2) < 0.12 ? 0.2 + 0.8 * ruhe(x, z, 5) : 0, { gruppe: 1, weite: 5, s: [0.7, 1.7], sicht: 230, neig: 1, platz: 1.2, stempel: 2, fein: 1 });
  saeen('glutstein', 7, 210, (x, z) => naehe(x, z) + 0.06, { gruppe: 1, weite: 3, s: [0.14, 0.36], sicht: 130, schatten: true, sink: 0.05, platz: 0.3, fein: 0.6 });
  saeen('glutwurm', 7, 620, (x, z) => naehe(x, z) ** 1.3, { wind: 0.03, gruppe: 4, weite: 1.5, s: [0.7, 1.6], sicht: 120, schatten: true });
  saeen('glutfarn', 7, 1450, (x, z) => naehe(x, z) * 0.6 + linie(x, z, 0.026, 0.16, 5) * (0.3 + 0.7 * ruhe(x, z, 3)), { wind: 0.045, gruppe: 9, weite: 2.3, s: [0.6, 1.4], sicht: 125, schatten: true, farben: ['#ffffff', '#ffe0c8', '#ffc4d4'] });
  saeen('glutschwefel', 7, 280, (x, z) => naehe(x, z) * 0.7 + linie(x, z, 0.035, 0.06, 9) * 0.4, { gruppe: 4, weite: 1.5, s: [0.6, 1.5], sicht: 100 });
  saeen('glutsplitter', 7, 380, (x, z) => (1 - ruhe(x, z, 3)) * 0.5 + naehe(x, z) * 0.4, { gruppe: 3, weite: 2, s: [0.6, 1.5], sicht: 80 });
  saeen('glutfunken', 7, 340, (x, z) => 0.12 + naehe(x, z), { wind: 0.05, gruppe: 1, s: [0.8, 1.7], sicht: 160, neig: 0 });
  saeen('kiesel', 7, 260, (x, z) => naehe(x, z) * 0.8 + 0.05, { gruppe: 2, sicht: 75, s: [0.7, 1.7], farben: ['#8a727a', '#a58a88'] });
}
