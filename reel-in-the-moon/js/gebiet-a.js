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
  obsidian: () => N().add(kugel(0.45, 14, 9), '#3a3044', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  opal: () => N().add(kugel(0.45, 14, 9), '#ff8a4a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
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
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#5a4a52', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#bfe0f4', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
];

// ---- Tore, Maße und Bewegung wie in m-tor.js
const PF = 6.95;
export const TOR_A = [
  () => { // Salzwehr: die Kristallwand zerbröselt von der Mitte her
    const q = detail() ? 1 : 0, r = rng(611), g = N(), f = new Form(), w = new Form();
    for (const s of [-1, 1]) { saeule(f, q, [s * (PF + 0.15), 0], 9.4, 0.66, [s * -0.1, 0], 3 + s, { seg: 46, rs: 24, hut: 1.5 }); saeule(f, q, [s * (PF + 0.9), 0.75], 5.2, 0.5, [s * 0.3, 0.2], 6 + s, {}); saeule(f, q, [s * (PF + 0.8), -0.85], 3.6, 0.48, [s * 0.2, -0.3], 9 + s, {}); becken(f, q, s * (PF + 0.55), 1.0, 1.7, 1.0, 1.0, 2 + s); becken(f, q, s * (PF + 0.75), 0.7, -1.9, 0.85, 0.7, 5 + s); kante6(w, q, r, q ? 7 : 3, s * PF - 0.4, s * PF + 1.6, 0.1, 0.5, 1.1, 0.4); }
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
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#5a4a52', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#5a4a52', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#bfe0f4', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#bfe0f4', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
];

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
  lavasee(q = 1) { return N().add(kugel(5, 20, 12), '#5a4a52', { k: K.stein }).build({ zelle: 0.6 }); },
  eiswoge(q = 1) { return N().add(kugel(5, 20, 12), '#bfe0f4', { k: K.stein }).build({ zelle: 0.6 }); },
};

// Wahrzeichen auf dem Platz REGIONS[r].wz. fest: Kreise [dx, dz, r], durch die man nicht laufen kann
export const WZ_A = [
  { r: 6, name: 'salzbogen', fest: [[-9.4, 0, 4.6], [9, 0, 4.6], [-2.7, 7.4, 2.1], [-13.4, 3.2, 1.5], [13, -2.6, 1.5]] },
  { r: 7, name: 'lavasee', fest: [[0, 0, 5]] },
  { r: 8, name: 'eiswoge', fest: [[0, 0, 5]] },
];
// Große, feste Stücke: Parameter für place() in deko.js [Modell, Gebiet, Anzahl, Optionen]
export const GROSS_A = [
  ['salzmuehle', 6, 5, { s: [1, 1.25], solid: 1.9, rund: 6, fein: 1.5, tilt: 0.04, pad: 0.8 }],
  ['salzbecken', 6, 34, { clump: 2, spread: 12, s: [0.9, 1.9], solid: 2.1, rund: 4.2, sink: 0.12, tilt: 0.04 }],
  ['salzsaeule', 6, 54, { clump: 3, spread: 15, s: [0.8, 1.9], solid: 1.15, rund: 3.4 }],
  ['salzkristall', 6, 40, { clump: 2, spread: 9, s: [0.7, 1.5], solid: 1.0, rund: 3, neig: 0.7 }],
  ['salzhaufen', 6, 24, { clump: 4, spread: 11, s: [0.8, 1.25], solid: 1.2, rund: 2.6, neig: 0.6 }],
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
}
