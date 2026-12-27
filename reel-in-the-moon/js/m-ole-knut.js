// Knut, Robbe: glatter runder Kopf ohne Ohren, große dunkle Augen, dicke Schnurrkissen, Flossen. Kapitänsmütze, Holzfass mit Rettungsring.
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, dreh, ell, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smin, stab, st, surf } from './m-form.js';
import { auge, kette, riemen, spiegeln } from './m-ole-basis.js';
import { auf, augenhoehle, braue, doppelreihe, fellkopf, fleck, gesicht, gr, halstuch, hand, kopfnetz, lidrand, mund, nase, schnurr } from './m-ole-teile.js';

const A = { x: 0.232, y: 1.785, z: 0.335, r: 0.198, iris: ['#1d1a2a', '#8a5f55', '#e0b090', '#0c0c16'], iris0: 0.98, pupille: 0.62, lid: ['#4c5a6c', '#94a6b8', '#7b8a9a', '#dfe6ea'], wimper: '#222a36' };
const f = (x, y, z) => {
  x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.79, -0.02, 0.55, 0.475, 0.51);
  d = smin(d, ell(x, y, z, 0, 1.52, 0.0, 0.5, 0.27, 0.43), 0.22); // Hals und Backen aus einem Guss
  d = smin(d, ell(x, y, z, 0, 1.62, 0.34, 0.27, 0.17, 0.24), 0.14);
  d = smin(d, ell(x, y, z, 0.128, 1.592, 0.5, 0.17, 0.128, 0.142), 0.04);
  d = smin(d, ell(x, y, z, 0, 1.47, 0.42, 0.15, 0.08, 0.13), 0.07);
  d = smin(d, ell(x, y, z, 0.22, 1.99, 0.33, 0.17, 0.05, 0.1), 0.1);
  return augenhoehle(d, x, y, z, A);
};
const g0 = auf(f), SI = F('#c3c3bd'), SID = F('#918f8b'), SIL = F('#e6e4dd'), HE = F('#f6f4ee'), FL = F('#626c79');
const flecken = (x, y, z) => Math.max(st(0.28, 0.42, noise(x * 9 + 31, y * 9 + z * 6 + 4)), st(0.4, 0.52, noise(x * 17 + 7, y * 15 - z * 13 + 9)));
const farbe = (x, y, z) => {
  const ax = Math.abs(x), n = fleck(x, y, z) * 0.05;
  let c = mix(SID, SI, st(1.4, 1.85, y + n)); c = mix(c, SIL, st(0.1, 0.5, z) * st(1.65, 1.98, y) * 0.55); c = mix(c, SID, st(0.05, -0.45, z) * 0.55);
  c = mix(c, FL, flecken(x, y, z) * st(0.34, 0.14, z) * 0.95);
  const m = Math.min(ell(ax, y, z, 0, 1.5, 0.45, 0.33, 0.2, 0.4), ell(ax, y, z, 0.2, 1.44, 0.2, 0.32, 0.16, 0.36)) + n * 0.6; c = mix(mix(SIL, HE, st(1.36, 1.56, y)), c, st(-0.03, 0.06, m));
  c = mix(c, F('#f2a3a0'), st(0.16, 0.02, Math.hypot(ax - 0.4, (y - 1.6) * 1.2)) * st(0.1, 0.3, z) * 0.5);
  return lidrand(c, x, y, z, A, '#3a4658', 0.75);
};
const flosse = s => (x, y, z) => { const X = (x - s * 0.34) * 1.75; let d = kapsel(X, y, z, 0, 0.7, 0.01, 0, 0.6, 0.02, 0.1, 0.11); for (let i = 0; i < 4; i++) d = smin(d, kapsel(X, y, z, 0, 0.6, -0.03 + i * 0.035, s * -0.03, 0.475 + 0.02 * Math.abs(i - 2), -0.085 + i * 0.062, 0.055, 0.032), 0.035); return smin(d, kapsel(X, y, z, s * -0.05, 0.62, 0.08, s * -0.12, 0.54, 0.13, 0.045, 0.034), 0.04) / 1.75; };
const flC = (x, y, z) => mix(mix(SID, SI, st(0.45, 0.7, y)), FL, Math.max(st(0.35, 0.55, noise(x * 21 + 3, y * 19 + z * 17)) * 0.6, st(0.5, 0.42, y) * 0.55));
// Mütze: Band, ausladender Teller, Schirm; leicht schief aufgesetzt
const MR = [-0.2, 0, -0.09], MP = p => { const [a, , c] = MR, y = p[1] * Math.cos(a) - p[2] * Math.sin(a), z = p[1] * Math.sin(a) + p[2] * Math.cos(a); return [p[0] * Math.cos(c) - y * Math.sin(c), 2.055 + p[0] * Math.sin(c) + y * Math.cos(c), -0.03 + z]; };
const SB = kette([[-1.3, 't4'], [-1.12, 't3'], [-0.92, 't2'], [-0.7, 't1'], [-0.46, 't0']], 2, 0.13);
const ZP = [[0, 0.5, -0.25], [0, 0.5, -0.5], [0, 0.5, -0.8], [0, 0.5, -1.1]];

export const KNUT = {
  auge: A, leib: { k: 'knut', d: 0.015, b: 0.085 },
  knochen: gesicht(A, [0.23, 2.01, 0.38], [0, 1.51, 0.3], [0.52, 1.75, 0], { hat: ['head', 0, 2.08, -0.05], krempe: ['hat', 0, 2.05, 0.4] }),
  kopf(X) {
    const { g, c, cd, cl, cream } = X, NAVY = F('#2b4568'), NAVD = F('#1a2c47');
    g.add(merk('kopf knut', () => kopfnetz(f, 104, 80, 0.2)), farbe, { k: K.fell, b: 'head' });
    spiegeln(s => {
      auge(X, s, A);
      braue(g, s, g0, [[0.13, 2.005], [0.2, 2.025], [0.28, 2.015], [0.35, 1.98]], 0.024, '#66788c');
      schnurr(g, s, g0, { x: 0.16, y: 1.635, n: 4, l: 0.42, punkt: '#5a6878', r: 0.0085, ab: 0.09 });
      for (let i = 0; i < 4; i++) g.add(kugel(0.008, 8, 6), '#6b7a8a', { p: g0(s * (0.12 + (i % 2) * 0.05), 1.625 - i * 0.022, 0.001), b: 'head' });
      g.add(kugel(0.03, 14, 10), '#4c5b6e', { p: [s * 0.545, 1.745, 0.0], s: [0.35, 0.9, 1.1], b: 'head' }); // Ohrloch
    });
    nase(g, 'knut', 0.075, 0.048, [0, 1.705, 0.6], ['#1d2029', '#5c6470']);
    mund(g, 'knut', g0, { b: 0.15, y: 1.52, h: 0.08, u: 0.045, w: 0.02, n: 1.66, lippe: '#3d4553' });
    // Kapitänsmütze
    const G = { b: 'hat' };
    g.add(merk('muetze1', () => surf(96, 34, (u, v) => { const a = u * TAU, S = Math.sin(a), Q = Math.cos(a); let r, y; if (v < 0.08) { const e = v / 0.08; r = 0.44 * Math.sin(e * Math.PI / 2); y = 0.14 * Math.cos(e * Math.PI / 2); } else if (v < 0.36) { const e = (v - 0.08) / 0.28; r = lerp(0.445, 0.455, e); y = lerp(-0.02, 0.13, e); } else { const e = (v - 0.36) / 0.64, w = e * Math.PI / 2; r = e < 0.45 ? lerp(0.455, 0.6, Math.sin(e / 0.45 * Math.PI / 2)) : 0.6 * Math.cos((e - 0.45) / 0.55 * Math.PI / 2) ** 0.55; y = e < 0.45 ? 0.13 + 0.12 * (e / 0.45) ** 1.6 : 0.25 + 0.1 * Math.sin((e - 0.45) / 0.55 * Math.PI / 2); y += 0.045 * Q * st(0.05, 0.4, e) * st(1, 0.5, e) + 0.007 * Math.sin(a * 9) * st(0.1, 0.4, e) * st(1, 0.6, e); } return MP([S * r * 1.04, y, Q * r]); })), (x, y, z, u, v) => v < 0.08 ? NAVD : v < 0.36 ? mix(NAVD, NAVY, st(0.1, 0.3, v)) : mix(F('#d5dbe6'), F('#fffdf6'), st(0.4, 0.6, v)), { k: K.stoff, ...G });
    const ring = (y, r, d) => surf(10, 90, (u, v) => { const a = v * TAU, w = u * TAU; return MP([Math.sin(a) * (r + Math.cos(w) * d) * 1.04, y + Math.sin(w) * d, Math.cos(a) * (r + Math.cos(w) * d)]); }, { flip: true });
    g.add(merk('muetze2', () => ring(0.128, 0.457, 0.02)), () => c, { k: K.lack, ...G }).add(merk('muetze3', () => ring(-0.015, 0.447, 0.018)), () => cd, { k: K.lack, ...G });
    g.add(merk('schirm', () => surf(30, 60, (u, v) => { const a = (v - 0.5) * 2.5, w = u * TAU, E = Math.cos(a / 1.25 * Math.PI / 2) ** 0.55, r = 0.4 + (0.5 + 0.5 * Math.cos(w)) * (0.05 + 0.26 * E), q = (r - 0.4) / 0.31, h = Math.sin(w) * 0.014 * (0.4 + E); return MP([Math.sin(a) * r * 1.04, 0.0 - 0.1 * q * q - 0.02 * q + h, Math.cos(a) * r]); }, { flip: true })), (x, y, z, u) => mix(F('#11151f'), F('#3d4a60'), st(-0.2, 0.9, Math.sin(u * TAU))), { k: K.lack, b: (x, y, z) => ['hat', 1] });
    g.add(merk('kordel', () => seil(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.3; return MP([Math.sin(a) * 0.475 * 1.04, 0.012 - 0.012 * Math.cos(a * 1.2), Math.cos(a) * 0.475]); }), (t, u) => 0.0165 * (1 + 0.16 * Math.sin(t * 150 + u * TAU)), 10, 80)), (x, y, z, u, v) => mix(F('#c98a2a'), F('#ffe08a'), 0.5 + 0.5 * Math.sin(v * 150 + u * TAU)), { k: K.metall, ...G });
    { const e = MP([0, 0.075, 0.468]), m = { k: K.metall, ...G }, T = (x, y, z = 0) => { const p = MP([x, 0.075 + y, 0.47 + z]); return p; }, AU = '#ffd15e'; g.add(seil([T(0, 0.075), T(0, 0), T(0, -0.055)], 0.0095, 8, 8), AU, m).add(seil([T(-0.055, -0.018), T(-0.04, -0.048), T(0, -0.062), T(0.04, -0.048), T(0.055, -0.018)], 0.0095, 8, 18), AU, m).add(seil([T(-0.034, 0.036), T(0.034, 0.036)], 0.008, 8, 4), AU, m).add(reif(0.016, 0.006, TAU, 16, 6), AU, { p: T(0, 0.088), ...m }); } // Anker
  },
  knoepfe: doppelreihe,
  schal(X) { const w = F('#fdf5e4'), n = F('#33557f'), d = F('#223c5e'); halstuch(X, 'knut', t => { const q = ((t * 3.2) % 1 + 1) % 1; return mix(mix(d, n, 0.7), w, st(0.62, 0.68, q) * st(0.98, 0.92, q)); }); },
  hand: hand('knut', flosse, flC),
  schwanz({ g }) { // kurzer dicker Schwanz mit quer liegender Doppelflosse
    g.add(merk('schwanz knut', () => sculpt((x, y, z) => { const ax = Math.abs(x); let d = kapsel(x, y, z, 0, 0.5, -0.3, 0, 0.5, -0.92, 0.2, 0.085); for (let i = 0; i < 4; i++) d = smin(d, kapsel(ax, (y - 0.5) * 2.1, z, 0.03 + i * 0.012, 0, -0.93, 0.095 + i * 0.09, 0, -1.33 + i * i * 0.026, 0.085, 0.05) / 1.6, 0.07); return d; }, 88, 40, [0, 0.5, -0.92], 0.9)), (x, y, z) => mix(mix(mix(SID, SI, st(0.36, 0.62, y)), HE, st(0.45, 0.36, y) * 0.5), FL, Math.max(flecken(x, y, z) * 0.6, st(-1.02, -1.32, z) * 0.55 + 0.25 * st(0.4, 1, Math.sin(Math.atan2(x, -z - 0.8) * 13)) * st(-1, -1.15, z))), { k: K.haut, b: SB }); },
  gepaeck(X) { // Holzfass mit Eisenreifen, Rettungsring, Schiffsglocke
    const { g } = X, b = 'pack', LD = '#6d4128', Z = -0.58, H = Math.PI / 2, fr = y => 0.205 + 0.055 * Math.cos((y - 0.96) / 0.36 * 1.25);
    g.add(merk('fass', () => surf(84, 30, (u, v) => { const a = u * TAU; if (v < 0.08) return [Math.sin(a) * 0.2 * v / 0.08, 0.62, Z + Math.cos(a) * 0.2 * v / 0.08]; if (v > 0.92) { const q = (1 - v) / 0.08; return [Math.sin(a) * 0.2 * q, 1.29 - 0.015 * (q < 0.85 ? 1 : 0), Z + Math.cos(a) * 0.2 * q]; } const y = lerp(0.61, 1.31, (v - 0.08) / 0.84), r = fr(y) - 0.012 * Math.abs(Math.cos(a * 7)) ** 14; return [Math.sin(a) * r * 1.12, y, Z + Math.cos(a) * r]; })), (x, y, z) => { const a = Math.atan2(x, z - Z), d = Math.floor(a / TAU * 14 + 20); return mix(mix(F('#8a5730'), F('#d59d5e'), 0.35 + 0.4 * st(0.6, 1.3, y) + 0.25 * noise(d * 7.3, y * 2)), F('#5b3519'), Math.abs(Math.cos(a * 7)) ** 14 * 0.7); }, { k: K.holz, b });
    for (const y of [0.7, 1.2]) g.add(merk('reifen' + y, () => surf(8, 70, (u, v) => { const a = v * TAU, w = u * TAU, r = fr(y) + 0.004 + Math.cos(w) * 0.012; return [Math.sin(a) * r * 1.12, y + Math.sin(w) * 0.034, Z + Math.cos(a) * r]; }, { flip: true })), '#75808c', { k: K.metall, b });
    spiegeln(s => riemen(X, s, LD)); g.add(kugel(0.045, 16, 10), '#b98550', { p: [0, 1.3, Z], s: [1, 0.8, 1], k: K.holz, b });
    const RP = [0, 0.97, Z - 0.335], RR = [-0.08, 0, 0], pr = (a, r, z = 0) => { const y = Math.cos(a) * r, c = Math.cos(RR[0]), s = Math.sin(RR[0]); return [Math.sin(a) * r, RP[1] + y * c - z * s, RP[2] + y * s + z * c]; };
    g.add(merk('ring', () => reif(0.27, 0.088, TAU, 64, 18)), (x, y) => { const q = ((Math.atan2(x, y) / TAU * 4 + 0.5) % 1 + 1) % 1; return mix(F('#fffaf0'), F('#f0503f'), st(0.2, 0.23, q) * st(0.8, 0.77, q)); }, { p: RP, r: RR, k: K.lack, b });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; g.add(seil([pr(a, 0.36), pr(a + 0.4, 0.4), pr(a + TAU / 8, 0.405), pr(a + TAU / 4 - 0.4, 0.4), pr(a + TAU / 4, 0.36)], 0.014, 8, 20), '#f3e2bf', { k: K.stoff, b }).add(reif(0.094, 0.013, TAU, 26, 7), '#f3e2bf', { p: pr(a, 0.27), r: [RR[0] + H, 0, 0].map((v, j) => j === 0 ? RR[0] : j === 1 ? H : -a), k: K.stoff, b }); }
    const q = { b: 'becher', k: K.metall }, B = [0.43, 0.78, Z]; g.add(dreh([[0.078, -0.075], [0.088, -0.07], [0.068, -0.03], [0.054, 0.02], [0.045, 0.05], [0.02, 0.068], [0, 0.07]], 30, 18), gr('#b5762a', '#ffdc82', -0.07, 0.07), { p: B, ...q }).add(kugel(0.022, 12, 8), '#8a5a22', { p: [B[0], B[1] - 0.078, B[2]], ...q }).add(reif(0.022, 0.007, TAU, 16, 6), C.brass, { p: [B[0], B[1] + 0.088, B[2]], ...q }).add(seil([[0.29, 0.99, Z], [0.38, 0.95, Z], [0.43, 0.88, Z]], 0.012, 7, 8), LD, { b: 'becher', k: K.stoff });
  },
  fell(add) { fellkopf(add, f, farbe, A, { r: 0.12, y: 1.69, z: 0.55, b: 0.15, m: 1.5 }, (x, y, z) => 0.011 * st(2.12, 2.04, y - Math.min(0, z) * 0.2), 72, 54, 0.3); },
};
