// Werkzeuge, Fahrzeuge und Maschinen für die späten Gebiete samt ihren bewegten Teilen.
import { C, K } from './geo.js';
import { TAU, clamp, noise } from './util.js';
import { F, Fig, dreh, ell, flick, form, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smin, st, stab, strahl, surf, verlauf } from './m-form.js';
import { griff, holz, korb, laterne, niete, wimpel } from './m-figuren.js';
import * as B from './formen.js';
import { bau, birne, boden, fuesse, niet, pfeile, portal, rohr, uhr } from './m-masch.js';

const N = () => new Fig(), beide = f => [1, -1].forEach(f), H = Math.PI / 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const MESS = '#e5ad4a', LED = '#8d4f2b';
// Freundliches Auge: Augapfel, Iris, Pupille, Glanz; Blick nach r
const auge = (g, p, r, R, iris = ['#24406b', '#6fc3f0']) => {
  const o = { p, r, k: K.lack }, kap = (w1, q, col, x = {}) => g.add(surf(36, 8, (u, v) => { const w = w1 * (1 - v), a = u * TAU; return [sin(a) * sin(w) * q * R, -cos(a) * sin(w) * q * R, cos(w) * q * R]; }), col, { ...o, ...x });
  g.add(kugel(R, 32, 22), (x, y) => mix(F('#ffffff'), F('#cfd6ec'), st(0.1, 0.9, y / R) * 0.6), o); kap(0.78, 1.012, (x, y) => mix(mix(F(iris[0]), F(iris[1]), st(0.35, -0.6, y / R)), F('#14142a'), st(0.56, 0.7, Math.hypot(x, y) / R)), { glow: 0.15 });
  kap(0.47, 1.02, '#0f0e1c'); kap(0.17, 1.035, '#ffffff', { r: [r[0] - 0.36, r[1] + 0.22, r[2]], glow: 0.9 }); };

const lid = (r, k) => surf(36, 14, (u, v) => { const q = v * H, a = u * TAU, y = sin(q) * r, z = cos(a) * cos(q) * r; return [sin(a) * cos(q) * r, y * cos(k) - z * sin(k), y * sin(k) + z * cos(k)]; }); // k < 0: Lid weiter offen

// ---- Werkzeuge: Griff im Ursprung, Arbeitsseite nach -y
export const TOOL_S = [
  () => merk('w6', () => { // Gezeitenharfe: eine Welle als Rahmen, Saiten aus Licht
    const g = N().add(seil([[0, -0.4, 0], [0.012, 0, 0], [-0.01, 0.45, 0], [0, 0.86, 0]], t => 0.056 + 0.01 * sin(t * 8), 14, 24), holz('#2b5d73', '#6fb6c4', 2), { k: K.holz }).add(kugel(0.08, 20, 14), '#ffe6a4', { p: [0, 0.89, 0], k: K.metall }); griff(g, 0.02, '#ffc6b0');
    const R = [[-0.12, -0.42, 0], [-0.42, -0.5, 0], [-0.54, -0.78, 0], [-0.4, -1.1, 0], [-0.05, -1.24, 0], [0.32, -1.16, 0], [0.5, -0.92, 0], [0.47, -0.68, 0], [0.3, -0.58, 0], [0.18, -0.7, 0], [0.24, -0.82, 0]];
    g.add(seil(R, t => 0.085 * Math.pow(sin(PI * clamp(0.12 + t * 0.86, 0, 1)), 0.55) * (1 - 0.35 * t), 18, 70, { sy: 0.8 }), (x, y) => mix(F('#e9a93c'), F('#fff0b4'), st(-1.2, -0.45, y + 0.1 * sin(x * 9))), { k: K.metall });
    g.add(dreh([[0.05, -0.5], [0.1, -0.46], [0.085, -0.38], [0.055, -0.33]], 18, 10), MESS, { k: K.metall });
    for (let i = 0; i < 6; i++) { const x = -0.36 + i * 0.115, o = -0.5 - 0.02 * i - (i === 0 ? 0.05 : 0), u = -1.17 - 0.06 * sin((x + 0.5) * 3); g.add(stab([x, o - 0.03, 0], [x + 0.03, u, 0], 0.011, 0.011, 6), i % 2 ? '#aef6ff' : '#ffd9f0', { glow: 1.5 }); g.add(kugel(0.026, 10, 8), '#fff6da', { p: [x + 0.03, u, 0.0], k: K.metall }); }
    g.add(kugel(0.055, 14, 10), '#9ff2ff', { p: [0.25, -0.83, 0], glow: 1.3, k: K.glas }); beide(s => g.add(kugel(0.045, 14, 10), '#ff9eb0', { p: [-0.53, -0.8, s * 0.05], k: K.lack })); return g.build(); }),
  () => merk('w7', () => { // Sternennetz: fünfzackiger Reif, darin ein leuchtendes Netz
    const g = N().add(seil([[0, -0.44, 0], [0, 0.4, 0.01], [0, 1.2, 0]], 0.05, 14, 40), (x, y) => (y * 2.6 + 9) % 1 < 0.16 ? F('#ffe9a6') : mix(F('#352c66'), F('#8a78d6'), st(-0.4, 1.1, y)), { k: K.lack }).add(kugel(0.075, 18, 14), '#ffe9a0', { p: [0, 1.22, 0], glow: 1.2, k: K.glas }); griff(g, 0.02, '#f3b9d8');
    const O = [0, -0.86, 0.05], T = 0.45, ri = (x, y, z = 0) => [O[0] + x, O[1] + y * cos(T) + z * sin(T), O[2] + y * sin(T) - z * cos(T)], rs = a => 0.43 * (1 + 0.17 * cos(a * 5)), S = [];
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; S.push(ri(sin(a) * rs(a), cos(a) * rs(a))); } g.add(seil(S, 0.045, 12, 90, { zu: true }), (x, y) => mix(F('#f0b23c'), F('#fff3bd'), st(-1.2, -0.5, y)), { k: K.metall });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(kugel(0.06, 16, 12), '#fff6c8', { p: ri(sin(a) * 0.51, cos(a) * 0.51), glow: 1.5, k: K.glas }); }
    const P = (a, t) => { const r = rs(a) * Math.pow(1 - t, 0.6); return ri(sin(a) * r, cos(a) * r, t * 0.62); };
    for (let i = 0; i < 12; i++) for (const d of [1, -1]) g.add(seil([0, 0.3, 0.6, 0.85, 1].map(t => P(i / 12 * TAU + d * t * 1.2, t)), 0.009, 4, 9), i % 3 ? '#cfd6ff' : '#fff2b0', { glow: 0.9 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.15 + i * 0.09; g.add(kugel(0.022 + 0.01 * (i % 3), 10, 8), '#fffbe0', { p: P(a, t), glow: 1.7 }); }
    g.add(dreh([[0.05, -0.5], [0.1, -0.46], [0.08, -0.38], [0.055, -0.33]], 18, 10), MESS, { k: K.metall }); return g.build(); }),
];

// ---- Dampfschnecke
const leib = (x, y, z) => { let d = ell(x, y, z, 0, 0.72, -0.1, 0.8, 0.62, 2.05); d = smin(d, ell(x, y, z, 0, 0.24, -0.1, 1.08, 0.26, 2.75), 0.35); d = smin(d, kapsel(x, y, z, 0, 0.85, 1.35, 0, 1.5, 2.1, 0.55, 0.47), 0.4); return smin(d, ell(x, y, z, 0, 1.72, 2.32, 0.6, 0.52, 0.6), 0.25); };
const haut = (x, y, z) => { let c = mix(F('#e58f6d'), F('#ffd9b0'), st(0.1, 1.9, y + noise(x * 2.5, z * 2.5) * 0.18)); const f = noise(x * 5 + 3, z * 5 + y * 4); c = mix(c, F('#f0a883'), st(0.25, 0.5, f) * 0.5); return y < 0.3 ? mix(c, F('#c9705f'), st(0.3, 0.05, y) * 0.8) : c; };
const HAUS = [0, 1.98, -0.78], win = v => -2.05 + v * TAU * 2.9, wr = v => 1.17 * Math.exp((v - 1) * 1.86); // Schneckenhaus: Spirale in der yz-Ebene
const haus = (u, v, o = 0) => { const a = win(v), R = wr(v), q = R * 0.52 + o, w = u * TAU, rr = 1 + 0.018 * cos(v * 130), M = R * 0.98; return [HAUS[0] + sin(w) * q * 1.12 * rr, HAUS[1] + cos(a) * (M + cos(w) * q * rr), HAUS[2] - sin(a) * (M + cos(w) * q * rr)]; };
const schnecke = () => merk('f5', () => {
  const g = N(); g.add(sculpt(leib, 96, 72, [0, 0.72, 0.1], 5), haut, { k: K.haut }).add(sculpt((x, y, z) => smin(kapsel(x, y, z, 0, 1.0, 1.6, 0, 1.5, 2.1, 0.555, 0.475), ell(x, y, z, 0, 1.72, 2.32, 0.605, 0.525, 0.605), 0.25), 72, 48, [0, 1.55, 2.1], 2), haut, { k: K.haut });
  // Gesicht: Lächeln, Backen, Fühler
  const vorn = (x, y, o = 0) => { const p = strahl(leib, x, y, 4.5, 0, 0, -1, 80); p[2] += o; return p; };
  g.add(flick((s, t, o) => vorn(s * 0.3, 1.52 + 0.1 * s * s + t * 0.028, o), 0.022, 2.4, 40, 6), '#7a2f34', { k: K.matt }); beide(s => { g.add(flick((a, t, o) => vorn(s * 0.4 + a * 0.09, 1.66 + t * 0.06, o), 0.012, 2, 24, 4), '#ff9c93', { k: K.haut }); g.add(seil([[s * 0.2, 1.42, 2.72], [s * 0.28, 1.36, 2.86], [s * 0.32, 1.38, 2.92]], t => 0.07 - 0.02 * t, 12, 12), verlauf('#ef9f7c', '#ffd2ac', 1.25, 1.45), { k: K.haut }); });
  // Kriechrand
  g.add(surf(140, 10, (u, v) => { const a = u * TAU, w = v * TAU, k = 0.085 + 0.03 * sin(a * 17); return [sin(a) * (1.06 + cos(w) * k), 0.13 + sin(w) * 0.09 + 0.025 * sin(a * 17), -0.1 + cos(a) * (2.72 + cos(w) * k)]; }), verlauf('#c9705f', '#ffc39a', 0.05, 0.22), { k: K.haut });
  // Haus mit gemalten Bahnen und Messingband an der Naht
  g.add(surf(48, 330, (u, v) => haus(u, v)), (x, y, z, u, v) => { const n = 0.5 + 0.5 * cos(u * TAU), s = st(0.46, 0.56, 0.5 + 0.5 * sin(v * 62 + n * 1.6)), c = mix(mix(F('#1f7f86'), F('#5fd0c6'), n), mix(F('#fff0d2'), F('#ffd9a0'), 1 - n), s * 0.8); return mix(c, F('#174f63'), st(0.45, 0.02, n) * 0.45); }, { k: K.lack });
  // Bullaugen, die abends leuchten, und Nieten
  beide(s => { for (const [v, r] of [[0.865, 0.25], [0.77, 0.2], [0.685, 0.15]]) { const a = win(v), R = wr(v), x = s * R * 0.52 * 1.12, y = HAUS[1] + cos(a) * R * 0.98, z = HAUS[2] - sin(a) * R * 0.98; g.add(form(reif(r, 0.055, TAU, 40, 10), (X, Y, Z) => [X, Y, Z * 1.5]), MESS, { p: [x * 0.99, y, z], r: [0, H, 0], k: K.metall }).add(kugel(r, 24, 14), '#ffe39a', { p: [x * 0.985, y, z], s: [0.22, 1, 1], glow: 1.1, k: K.glas }).add(stab([x + s * 0.045, y - r, z], [x + s * 0.045, y + r, z], 0.018, 0.018, 6), MESS, { k: K.metall }).add(stab([x + s * 0.045, y, z - r], [x + s * 0.045, y, z + r], 0.018, 0.018, 6), MESS, { k: K.metall }); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + 0.5; niete(g, [x, y + cos(q) * (r + 0.0), z + sin(q) * (r + 0.0)], 0.03, '#fff0c0'); } } });
  // Schornstein mit Haube, Kesselrohr, Manometer
  g.add(dreh([[0.2, 3.0], [0.19, 3.3], [0.17, 3.75], [0.25, 3.8], [0.27, 3.92], [0.19, 3.95], [0.15, 3.85]], 30, 26), (x, y) => y > 3.76 ? F('#ffdc86') : mix(F('#b0443a'), F('#ff8a72'), st(3.0, 3.7, y)), { p: [0, 0, -1.05], r: [-0.0, 0, 0], k: K.lack }).add(reif(0.215, 0.04, TAU, 36, 10), MESS, { p: [0, 3.36, -1.05], r: [H, 0, 0], k: K.metall });
  g.add(rolle(0.2, 0.09, 0.03), MESS, { p: [0, 1.32, -2.33], r: [H, 0, 0], k: K.metall }).add(rolle(0.16, 0.1, 0.02), '#fffaf0', { p: [0, 1.32, -2.34], r: [H, 0, 0] }).add(kis(0.02, 0.14, 0.02, 0.008, 0, 3), C.red, { p: [0.03, 1.35, -2.4], r: [0, 0, -0.6] });
  // Sattel vor dem Haus, Zügel, Laterne, Packtaschen
  g.add(form(kis(1.02, 0.24, 0.74, 0.11, 0.3, 14), (x, y, z) => [x, y - 0.16 * x * x + 0.1 * z * z, z]), verlauf('#24405e', '#5a87b8', -0.12, 0.14), { p: [0, 1.5, 0.72], k: K.stoff }).add(form(reif(0.5, 0.035, TAU, 56, 10), (x, y, z) => [x * 1.02, y * 0.74, z - 0.16 * x * x]), MESS, { p: [0, 1.44, 0.72], r: [-H, 0, 0], k: K.metall });
  beide(s => { g.add(seil([[s * 0.5, 1.42, 0.72], [s * 0.82, 1.1, 0.7], [s * 0.9, 0.62, 0.68]], 0.06, 12, 16, { sx: 1.6, sy: 0.45 }), LED, { k: K.stoff }).add(form(kis(0.34, 0.5, 0.72, 0.12, 0.3, 11), (x, y, z) => [x * (1 + 0.15 * st(0.2, -0.25, y)), y, z]), verlauf('#a85a34', '#e6a56c', -0.25, 0.25), { p: [s * 0.98, 0.78, 0.66], k: K.stoff }).add(kis(0.08, 0.2, 0.74, 0.035, 0.1, 6), LED, { p: [s * 1.13, 0.94, 0.66], k: K.stoff }); niete(g, [s * 1.18, 0.88, 0.66], 0.045);
    g.add(seil([[s * 0.42, 1.62, 2.5], [s * 0.56, 1.72, 1.9], [s * 0.4, 1.95, 1.35], [s * 0.2, 2.02, 1.2]], 0.026, 8, 24), LED, { k: K.stoff }); }); g.add(stab([-0.24, 2.02, 1.2], [0.24, 2.02, 1.2], 0.04, 0.04, 10), MESS, { k: K.metall });
  g.add(seil([[0.9, 1.0, -1.35], [1.06, 1.6, -1.35], [1.16, 1.95, -1.2], [1.18, 1.92, -1.02]], 0.03, 8, 18), MESS, { k: K.metall }); laterne(g, 1.18, 1.68, -1.02, 1.15); wimpel(g, -0.55, 2.7, -1.75, 1.1, C.coral); return g.build(); });
const fuehler = s => () => merk('f5f' + s, () => { const g = N().add(seil([[0, 0, 0], [s * 0.05, 0.34, 0.04], [s * 0.14, 0.72, 0.1]], t => 0.11 - 0.03 * t, 14, 18), verlauf('#f2a983', '#ffdcb8', 0, 0.7), { k: K.haut }); auge(g, [s * 0.16, 0.9, 0.13], [0.05, -s * 0.12, 0], 0.235); g.add(lid(0.25, -0.75), verlauf('#f2a983', '#ffdcb8', 0, 0.25), { p: [s * 0.16, 0.9, 0.13], r: [0, -s * 0.12, 0], k: K.haut }); return g.build(); });
const dampf = () => merk('f5d', () => { const g = N(); for (const [x, y, z, r] of [[0, 0, 0, 0.2], [0.16, 0.08, 0.04, 0.14], [-0.15, 0.06, -0.05, 0.15], [0.02, 0.17, -0.02, 0.14]]) g.add(kugel(r, 18, 13), verlauf('#dfe6f2', '#ffffff', -0.15, 0.2), { p: [x, y, z], k: K.haut, glow: 0.12 }); return g.build(); });

// ---- Luftwal
const wal = (x, y, z) => { let d = ell(x, y, z, 0, 1.35, 0.35, 1.32, 0.98, 1.85); d = smin(d, kapsel(x, y, z, 0, 1.45, -0.9, 0, 1.95, -2.7, 0.72, 0.2), 0.6); return smin(d, ell(x, y, z, 0, 1.12, 1.25, 1.16, 0.62, 1.0), 0.3); };
const TUPF = [[0.35, 1.55, 0.1], [0.62, 1.2, 0.15], [0.28, 1.05, 0.07], [0.9, 0.75, 0.12], [1.05, 0.3, 0.08], [0.95, -0.3, 0.14], [0.6, -0.75, 0.1], [0.35, -1.25, 0.12], [0.12, -1.75, 0.08], [0.45, -1.7, 0.06], [0.8, -0.85, 0.06]];
const walhaut = (x, y, z) => { const h = 1.18 + 0.28 * st(1.6, -1.6, z) + 0.1 * noise(z * 1.7, 3), b = st(h + 0.05, h - 0.05, y); let c = mix(F('#3f73b8'), F('#8fc8f4'), st(1.2, 2.4, y + 0.1 * noise(x * 2, z * 2))); for (const [a, q, r] of TUPF) { const d = Math.hypot(Math.abs(x) - a, z - q); if (d < r * 1.3) c = mix(c, F('#dff4ff'), st(r * 1.3, r * 0.8, d) * st(1.35, 1.6, y) * 0.85); } return mix(c, mix(F('#ffeccd'), F('#fffaf0'), st(0.4, 1.2, y)), b); };
const luftwal = () => merk('f6', () => {
  const g = N(); g.add(sculpt((x, y, z) => { const r = y < 1.12 && z > -0.6 ? 0.016 * sin(x * 21) * st(1.12, 0.85, y) * st(-0.6, 0, z) : 0; return wal(x, y, z) + r; }, 130, 88, [0, 1.4, 0], 6), walhaut, { k: K.haut });
  const vorn = (x, y, o = 0) => { const p = strahl(wal, x, y, 5, 0, 0, -1, 90); p[2] += o; return p; }, seite = (s, y, z, o = 0) => { const p = strahl(wal, s * 4, y, z, -s, 0, 0, 90); p[0] += s * o; return p; };
  g.add(seil([-0.98, -0.75, -0.4, 0, 0.4, 0.75, 0.98].map(x => vorn(x, 1.2 + 0.26 * Math.pow(Math.abs(x), 2.4), 0.0)), t => 0.034 * Math.pow(sin(PI * clamp(0.06 + t * 0.88, 0, 1)), 0.5), 10, 60), '#27426f', { k: K.lack });
  beide(s => { const e = seite(s, 1.6, 1.42), E = [e[0] - s * 0.13, e[1] + 0.02, e[2] - 0.04]; auge(g, E, [0, s * 0.62, 0], 0.27, ['#3a2f7a', '#9d8bf0']); g.add(lid(0.292, -0.72), verlauf('#4a83c6', '#8fc8f4', 0, 0.27), { p: E, r: [0, s * 0.62, 0], k: K.haut });
    g.add(flick((a, t, o) => { const p = seite(s, 1.33 + t * 0.075, 1.52 + a * 0.12); p[0] += s * (o + 0.002); return p; }, 0.012, 2, 24, 4), '#ffb3ad', { k: K.haut }); });
  // Blasloch, Sattel, Gurte
  g.add(reif(0.12, 0.035, TAU, 28, 10), '#3f73b8', { p: [0, 2.3, 1.08], r: [H + 0.25, 0, 0], k: K.haut });
  g.add(dreh([[0, 2.18], [0.72, 2.18], [0.82, 2.28], [0.82, 2.42], [0.72, 2.5], [0.5, 2.51], [0, 2.47]], 52, 22), verlauf('#a83f4a', '#ff9a8c', 2.25, 2.5), { p: [0, 0, 0.2], k: K.stoff }).add(reif(0.82, 0.04, TAU, 64, 10), MESS, { p: [0, 2.32, 0.2], r: [H, 0, 0], k: K.metall }).add(form(kis(1.0, 0.5, 0.18, 0.09, 0.3, 10), (x, y, z) => [x, y, z - 0.18 * x * x]), verlauf('#a83f4a', '#ff9a8c', -0.25, 0.25), { p: [0, 2.72, -0.42], r: [-0.18, 0, 0], k: K.stoff });
  g.add(seil([[-0.3, 2.42, 0.86], [-0.34, 2.74, 0.76], [0, 2.84, 0.72], [0.34, 2.74, 0.76], [0.3, 2.42, 0.86]], 0.042, 12, 30), MESS, { k: K.metall });
  for (const z of [-0.28, 0.62]) { const P = []; for (let i = 0; i <= 22; i++) { const a = -2.5 + i / 22 * 5; P.push(strahl((X, Y, Z) => wal(X, Y, Z) - 0.012, sin(a) * 5, 1.35 + cos(a) * 5, z, -sin(a), -cos(a), 0, 90)); } g.add(seil(P, 0.075, 12, 70, { sx: 1.0, sy: 0.35 }), (x, y) => mix(F('#7a4024'), F('#b46d3f'), st(0.5, 2.3, y)), { k: K.stoff }); }
  // Lastkorb hinten, Sternlaternen, Packrollen, Wimpel
  korb(g, 1.25, 0.5, 0.86, [0, 2.36, -1.08], 4); g.add(form(kis(1.06, 0.22, 0.68, 0.1, 0.3, 14), (x, y, z) => [x, y + 0.04 * sin(x * 6) * cos(z * 5), z]), verlauf('#e3a13a', '#ffe08c', -0.1, 0.12), { p: [0, 2.62, -1.08], k: K.stoff });
  beide(s => { g.add(rolle(0.2, 0.86, 0.07), (x, y) => Math.abs((y * 5 + 20) % 2 - 1) < 0.4 ? F('#fff3dc') : F('#5fc9bd'), { p: [s * 1.24, 1.95, 0.15], r: [H, 0, 0], k: K.stoff }); g.add(seil([[s * 0.6, 2.6, -1.4], [s * 0.86, 3.05, -1.48], [s * 1.0, 3.1, -1.4], [s * 1.04, 3.0, -1.36]], 0.026, 8, 18), MESS, { k: K.metall }); laterne(g, s * 1.04, 2.8, -1.36, 1.05); }); wimpel(g, 0, 2.6, -1.5, 1.25, C.yellow); return g.build(); });
const flosse = s => () => merk('f6f' + s, () => N().add(surf(40, 26, (u, v) => { const a = u * TAU, w = 0.42 * Math.pow(sin(PI * clamp(0.1 + v * 0.88, 0, 1)), 0.7) + 0.01, d = 0.11 * (1 - v * 0.7) * (v > 0.999 ? 0.1 : 1); return [s * (v * 1.35), sin(a) * d - v * v * 0.3, cos(a) * w - v * 0.55]; }, { flip: s < 0 }), (x, y, z, u) => mix(F('#4a83c6'), cos(u * TAU + H) > 0 ? F('#9ad2f7') : F('#eaf6ff'), 0.7), { k: K.haut }).build());
const fluke = () => merk('f6t', () => { const g = N().add(kugel(0.24, 24, 16), '#5b97d6', { s: [0.9, 0.7, 1.4], p: [0, 0, 0], k: K.haut }); beide(s => g.add(surf(36, 26, (u, v) => { const a = u * TAU, w = 0.4 * Math.pow(sin(PI * clamp(0.18 + v * 0.8, 0, 1)), 0.8) + 0.008, d = 0.1 * (1 - v * 0.75); return [s * v * 1.15, sin(a) * d + 0.12 * v * v, cos(a) * w - 0.2 - v * v * 0.55]; }, { flip: s < 0 }), (x, y, z, u, v) => mix(F('#4a83c6'), F('#a5d9fa'), 0.35 + 0.65 * st(0.3, 1, v)), { k: K.haut })); return g.build(); });

export const VEH_S = { schnecke, luftwal };
// Bewegte Teile je Fahrzeug: f Bauanleitung, p Ort, wie(teil, Zeit, Tempo, sammelt)
export const TEIL_S = {
  schnecke: [...[1, -1].map(s => ({ f: fuehler(s), p: [s * 0.27, 2.02, 2.28], wie: (m, T, v, an) => m.rotation.set(sin(T * 1.7 + s) * 0.08 + Math.min(0.25, v * 0.012) + (an ? 0.18 * sin(T * 8 + s) : 0), 0, sin(T * 1.3 + s * 2) * 0.1 - s * 0.06) })),
    ...[0, 1, 2].map(i => ({ f: dampf, p: [0, 3.95, -1.05], wie: (m, T) => { const k = (T * 0.42 + i / 3) % 1; m.position.set(sin(T + i * 2) * 0.12 * k, 3.95 + k * 1.7, -1.05 - k * 0.8); m.scale.setScalar(0.25 + 1.5 * Math.pow(sin(k * PI), 0.7) * (0.5 + k * 0.5)); m.rotation.y = i * 2 + k; } }))],
  luftwal: [...[1, -1].map(s => ({ f: flosse(s), p: [s * 1.1, 1.0, 0.75], wie: (m, T, v) => { m.rotation.set(0, 0, s * (-0.12 + sin(T * 2.1) * (0.24 + Math.min(0.2, v * 0.01)))); } })), { f: fluke, p: [0, 1.95, -2.72], wie: (m, T, v) => { m.rotation.x = sin(T * (2.1 + Math.min(2.4, v * 0.09)) - 0.8) * (0.22 + Math.min(0.2, v * 0.01)); } }],
};
// Ganzer Rumpf: rumpf(körper, Zeit, Tempo). Der Wal hebt sein ganzes Gespann, damit die Figur mitschwebt.
export const RUMPF_S = {
  schnecke: (b, T, v) => { const w = Math.min(1, v / 8), k = sin(T * (3 + v * 0.22)); b.scale.set(1, 1 - 0.018 * k * w, 1 + 0.03 * k * w); },
  luftwal: (b, T, v) => { b.parent.position.y += 0.55 + sin(T * 1.4) * 0.17; b.rotation.x = sin(T * 1.4 + 1) * 0.025; },
};

// ---- Maschinen
export const MASCH_S = {
  ofen: () => { // Glasurofen: Ziegelkuppel über dem Band, seitlich die Feuerlöcher
    const g = B.N(); boden(g); pfeile(g, [-1.02, 1.05]);
    const ziegel = (c, x, y, z) => { const r = Math.floor(y * 5.2), a = Math.atan2(z, x) * 2.6 + (r % 2) * 0.5, f = Math.abs((a % 1 + 1) % 1 - 0.5) > 0.44 || Math.abs((y * 5.2) % 1 - 0.5) > 0.42; c.copy(B.F('#c4553d')).lerp(B.F('#ffab80'), B.stufe(0.4, 2.6, y) * 0.75 + 0.2 * noise(Math.floor(a) * 3.1, r * 1.7)); if (f) c.lerp(B.F('#ffe3c2'), 0.6); };
    portal(g, { w: 1.12, h: 2.05, iw: 0.8, ih: 1.72, d: 2.3, r: 0.6, col: C.coral }, (c, x, y, z) => { ziegel(c, x, y, z); if (Math.abs(z) > 1.0) c.copy(B.F('#ffe9c9')).lerp(B.F('#fffaf0'), B.stufe(0.3, 2, y)); });
    g.add(B.dreh([[1.18, 1.62], [1.2, 1.9, 0.1], [1.02, 2.4, 0.3], [0.62, 2.78, 0.3], [0.4, 2.86, 0.05], [0.4, 3.0]], 36), '#fff', { k: K.stein, mal: ziegel }).add(B.ring(1.2, 0.085, 44, 9), MESS, { p: [0, 1.7, 0], r: [PI / 2, 0, 0], k: K.metall });
    for (const s of [-1, 1]) { g.add(B.kiste(0.24, 1.0, 1.42, 0.1), '#8e3c34', { p: [s * 1.12, 0.78, 0], top: '#d9694f', k: K.stein }).add(B.kugel(0.3, 18, 12), '#ff9a3a', { p: [s * 1.2, 0.86, 0], s: [0.3, 1, 1], glow: 1.5, k: K.glas }).add(B.ring(0.33, 0.07, 26, 8), MESS, { p: [s * 1.24, 0.86, 0], r: [0, PI / 2, 0], k: K.metall }); for (const z of [-0.12, 0.04, 0.2]) g.add(B.latte([s * 1.3, 0.58, z - 0.04], [s * 1.3, 1.14, z - 0.04], 0.035, 0.035), '#4b5866', { k: K.metall }); for (const z of [-0.6, 0.6]) niet(g, s * 1.24, 1.15, z, 0.05); }
    rohr(g, [[0.95, 1.9, -0.72], [1.2, 2.2, -0.85], [1.1, 2.7, -0.7], [0.55, 2.8, -0.4]], 0.075); uhr(g, [0, 2.32, 1.08], [PI / 2 - 0.42, 0, 0], 0.17, 0.9);
    // Glasurtöpfe
    [['#46c8ba', 0.8, 0.86], ['#ff86a6', -0.8, 0.86], ['#ffd257', -0.86, -0.82]].forEach(([f, x, z]) => g.add(B.dreh([[0, 2.0], [0.15, 2.0, 0.04], [0.19, 2.16, 0.05], [0.14, 2.3, 0.03], [0.17, 2.34, 0.02], [0.13, 2.35], [0, 2.3]], 18), '#fff2dc', { p: [x, 0.0, z], k: K.lack, mal: (c, X, y) => { if (y > 2.2) c.copy(B.F(f)); } })); return bau(fuesse(g)); },
  praege: () => { // Mondpresse: vier Säulen, darüber der Mond als Stempel
    const g = B.N(); boden(g); pfeile(g, [-1.02, 1.05]); const nacht = (c, x, y) => { c.copy(B.F('#3a3278')).lerp(B.F('#8f7fe0'), B.stufe(0.2, 3.3, y)); };
    for (const s of [-1, 1]) { g.add(B.kiste(0.4, 0.62, 2.3, 0.13), '#3a3278', { p: [s * 0.98, 0.42, 0], top: '#7a6bd0', k: K.lack }); for (const z of [-0.88, 0.88]) { g.add(B.dreh([[0, 0.7], [0.2, 0.7, 0.03], [0.17, 0.86, 0.04], [0.11, 0.95, 0.03], [0.115, 2.7, 0.03], [0.18, 2.8, 0.04], [0.18, 2.92, 0.03], [0, 2.95]], 20), '#fff', { p: [s * 0.98, 0, z], k: K.metall, mal: (c, x, y) => { c.copy(B.F('#d8dcf4')).lerp(B.F(MESS), y < 0.94 || y > 2.72 ? 1 : 0); } }); } for (let i = 0; i < 5; i++) g.add(B.kugel(0.035 + 0.015 * (i % 2), 8, 6), '#fff2b8', { p: [s * 1.19, 0.4 + 0.16 * sin(i * 2.1), -0.85 + i * 0.42], glow: 1.1 }); }
    g.add(B.kiste(2.5, 0.34, 2.3, 0.15, { bauch: 0.03, n: 3 }), '#3a3278', { p: [0, 3.05, 0], top: '#a493ee', k: K.lack }).add(B.ring(0.66, 0.08, 36, 9), MESS, { p: [0, 3.24, 0], r: [PI / 2, 0, 0], k: K.metall });
    // Mondsichel auf dem Dach
    const P = []; for (let i = 0; i <= 14; i++) { const a = -2.2 + i / 14 * 4.4; P.push([sin(a) * 0.46, 3.86 - cos(a) * 0.46, 0]); } g.add(B.strang(P, P.map((_, i) => 0.035 + 0.15 * Math.pow(sin(PI * i / 14), 0.8)), { n: 34, rs: 12 }), '#ffd56e', { k: K.lack, top: '#fff6cf', glow: 0.5 }).add(B.dreh([[0, 3.18], [0.2, 3.18, 0.04], [0.13, 3.3, 0.04], [0.1, 3.36]], 16), MESS, { k: K.metall }); birne(g, [0, 3.86, 0], 0.13, '#bfeaff', 1.3);
    rohr(g, [[1.12, 0.75, -0.3], [1.34, 1.0, -0.3], [1.34, 2.6, -0.3], [1.1, 2.95, -0.3]], 0.07); uhr(g, [-1.22, 0.5, 0.3], [0, 0, PI / 2], 0.15, 1.3); return bau(fuesse(g)); },
};
export const MOVE_S = {
  ofen: () => { // Drehhaube auf dem Schornstein, innen glüht es
    const g = B.N(); g.add(B.dreh([[0.34, 0], [0.32, 0.5, 0.03], [0.42, 0.55, 0.03], [0.42, 0.68, 0.03], [0.3, 0.7]], 24), '#b0443a', { k: K.lack, top: '#ff9a80' }).add(B.kugel(0.29, 16, 10), '#ffb347', { p: [0, 0.5, 0], s: [1, 0.55, 1], glow: 1.5 });
    for (const a of [0, 1, 2]) g.add(B.latte([cos(a * TAU / 3) * 0.36, 0.62, sin(a * TAU / 3) * 0.36], [cos(a * TAU / 3) * 0.36, 1.0, sin(a * TAU / 3) * 0.36], 0.05, 0.05), MESS, { k: K.metall }); g.add(B.dreh([[0, 1.0], [0.56, 0.96, 0.04], [0.5, 1.06, 0.05], [0.12, 1.3, 0.1], [0, 1.32]], 24), MESS, { k: K.metall, top: '#ffe49a' }).add(B.platte([[0, 0], [0.42, 0.02], [0.52, 0.16], [0.4, 0.3], [0, 0.22]], 0.05), C.teal, { p: [0.04, 1.3, 0], k: K.lack }).add(B.kugel(0.07, 10, 8), '#fff0c0', { p: [0, 1.36, 0], k: K.metall }); return bau(g, { stark: 0.4, boden: -1 }); },
  praege: () => { // Stempel: runder Mond mit Kratern, unten das Siegel
    const g = B.N(), kr = [[0.22, 0.2, 0.16], [-0.25, -0.12, 0.2], [0.1, -0.33, 0.12], [-0.12, 0.34, 0.1]]; g.add(B.rolle(0.13, 1.1, 0.03, 16), '#d8dcf4', { p: [0, 0.72, 0], k: K.metall });
    g.add(B.dreh([[0, -0.2], [0.62, -0.2, 0.06], [0.68, -0.05, 0.06], [0.62, 0.12, 0.06], [0.3, 0.2, 0.05], [0, 0.21]], 40), '#ffe7a6', { k: K.lack, glow: 0.25, mal: (c, x, y, z) => { for (const [a, b, r] of kr) c.lerp(B.F('#dcae58'), 0.7 * B.stufe(r, r * 0.75, Math.hypot(x - a, z - b))); } }).add(B.ring(0.66, 0.05, 40, 8), MESS, { p: [0, -0.05, 0], r: [PI / 2, 0, 0], k: K.metall }).add(B.ring(0.4, 0.035, 30, 6), '#fff4c8', { p: [0, -0.2, 0], r: [PI / 2, 0, 0], glow: 0.9 }); return bau(g, { stark: 0.4, boden: -1 }); },
};
export const MOVE_Y = { ofen: 2.62, praege: 2.25 };
// rege(teil, maschine, Zeit): t.kick springt auf 1, wenn ein Stück durchläuft
export const REGE_S = { ofen: (m, t, T) => { m.rotation.y = sin(T * 0.5 + t.cx) * 1.2; m.position.y = MOVE_Y.ofen + 0.12 * t.kick; }, praege: (m, t) => { m.position.y = MOVE_Y.praege - sin(Math.min(1, t.kick * 1.2) * PI) * 0.75; } };
