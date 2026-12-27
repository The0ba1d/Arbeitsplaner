// Rosa, Waschbärin: breiter Backenbart, schwarze Augenmaske, dicker Ringelschwanz. Gepunktetes Kopftuch mit Knoten, geflickter Sammelsack mit Pfanne und Wecker.
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smax, smin, stab, st, strahl, surf } from './m-form.js';
import { auge, kette, lock, riemen, side, spiegeln } from './m-ole-basis.js';
import { auf, augenhoehle, braue, fellhand, fellkopf, fellseil, fleck, gesicht, gr, halstuch, hand, haube, haubeP, haubeT, kante, kopfnetz, lidrand, mund, nase, schnurr } from './m-ole-teile.js';

const A = { x: 0.208, y: 1.78, z: 0.35, r: 0.18, iris: ['#2c5f9e', '#a9e4ff', '#f0fdff', '#14233f'], lid: ['#17161c', '#3d3a44', '#2a2730', '#55505a'], wimper: '#0f0e13' };
const f = (x, y, z) => {
  x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.79, -0.03, 0.55, 0.445, 0.49);
  d = smin(d, ell(x, y, z, 0.31, 1.62, 0.05, 0.3, 0.23, 0.3), 0.2);
  d = smin(d, kapsel(x, y, z, 0, 1.585, 0.3, 0, 1.578, 0.6, 0.19, 0.098), 0.12);
  d = smin(d, ell(x, y, z, 0.075, 1.555, 0.575, 0.105, 0.082, 0.1), 0.045);
  d = smin(d, ell(x, y, z, 0, 1.47, 0.46, 0.115, 0.07, 0.13), 0.06);
  d = smin(d, ell(x, y, z, 0.2, 1.97, 0.33, 0.17, 0.06, 0.11), 0.1);
  d = smin(d, kapsel(x, y, z, 0.42, 1.66, 0.04, 0.8, 1.6, -0.06, 0.15, 0.022), 0.09); d = smin(d, kapsel(x, y, z, 0.4, 1.56, 0.06, 0.73, 1.43, -0.02, 0.13, 0.022), 0.08); d = smin(d, kapsel(x, y, z, 0.34, 1.48, 0.08, 0.54, 1.31, 0.02, 0.1, 0.02), 0.07); // Backenbart in drei Spitzen
  return augenhoehle(d, x, y, z, A);
};
const g0 = auf(f), GR = F('#968c86'), GRD = F('#665c58'), GRL = F('#c2b6ae'), DU = F('#25222b'), WEISS = F('#fdf7f0'), WEISSD = F('#d9cfca');
const farbe = (x, y, z) => {
  const ax = Math.abs(x), n = fleck(x, y, z) * 0.045;
  let c = mix(GRD, GR, st(1.35, 1.8, y + n)); c = mix(c, GRL, st(0.1, 0.5, z) * st(1.7, 2, y) * 0.6); c = mix(c, GRD, st(0.05, -0.45, z) * 0.6);
  const vorn = st(-0.02, 0.12, z);
  c = mix(c, mix(WEISSD, WEISS, st(1.38, 1.6, y)), st(1.7, 1.63, y + (ax - 0.4) * 0.25 + n) * vorn); // helle Backen
  const my = 1.79 - 0.62 * Math.max(0, ax - 0.2) ** 1.25, mh = 0.215 - 0.16 * st(0.3, 0.68, ax) - 0.09 * st(0.16, 0.0, ax);
  c = mix(c, WEISS, st(mh + 0.085, mh + 0.05, Math.abs(y - 0.01 - my) + n) * st(1.76, 1.86, y) * st(0.05, 0.14, ax) * vorn * 0.95); // weißer Bogen über der Maske
  c = mix(c, DU, st(mh + 0.015, mh - 0.03, Math.abs(y - my) + n) * st(0.02, 0.16, z + 0.12 * st(0.5, 0.7, ax)) * st(0.035, 0.085, ax));
  c = mix(c, DU, st(0.05, 0.025, ax) * st(1.72, 1.8, y) * st(0.2, 0.32, z) * 0.85); // Strich auf der Stirn
  const m = Math.min(ell(ax, y, z, 0, 1.56, 0.58, 0.19, 0.125, 0.3), 1); c = mix(mix(WEISSD, WEISS, st(1.42, 1.58, y)), c, st(-0.02, 0.03, m));
  c = mix(c, mix(DU, GR, 0.3), st(0.045, 0.02, ax) * st(1.61, 1.66, y) * st(0.45, 0.52, z) * 0.7);
  return mix(c, F('#f39a94'), st(0.13, 0.02, Math.hypot(ax - 0.41, (y - 1.56) * 1.2)) * st(0.08, 0.25, z) * 0.4);
};
const P = [[0, 0.52, -0.3], [0, 0.52, -0.5], [0, 0.52, -0.82], [0, 0.52, -1.15], [0, 0.52, -1.52]], R = t => (0.105 + 0.105 * st(0.0, 0.3, t)) * (t > 0.8 ? Math.pow(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2), 0.55) : 1) + 0.008, SB = kette([[-1.42, 't4'], [-1.22, 't3'], [-0.98, 't2'], [-0.72, 't1'], [-0.46, 't0']], 2, 0.14);
const ringel = (x, y, z) => { const n = noise(Math.atan2(x, y - 0.52) * 3 + 5, 4) * 0.018, q = ((-z + n - 0.34) / 0.225 % 1 + 1) % 1; return mix(mix(mix(GRD, GRL, st(0.32, 0.62, y)), WEISSD, 0.35), DU, Math.max(st(0.5, 0.56, q) * st(1.0, 0.94, q), st(-1.36, -1.4, z + n))); };
const pf = s => (x, y, z) => { let d = ell(x, y, z, s * 0.34, 0.61, 0.02, 0.085, 0.1, 0.098); for (let i = 0; i < 4; i++) d = smin(d, kapsel(x, y, z, s * 0.34, 0.565, -0.045 + i * 0.045, s * 0.33, 0.465 + Math.abs(i - 1.5) * 0.014, -0.06 + i * 0.058, 0.032, 0.026), 0.016); return smin(d, kapsel(x, y, z, s * 0.275, 0.6, 0.07, s * 0.235, 0.525, 0.12, 0.033, 0.027), 0.028); };
const pfC = (x, y) => mix(DU, GRD, st(0.5, 0.7, y));
const HR = a => 0.9 + 1.02 * ((1 - Math.cos(a)) / 2) ** 0.95;

export const ROSA = {
  auge: A, leib: { k: 'rosa', d: 0.02, b: 0.03 },
  knochen: gesicht(A, [0.2, 1.99, 0.38], [0, 1.5, 0.35], [0.4, 2.08, -0.06], { krempe: ['hat', 0, 1.62, -0.52] }),
  farben: coat => ({ schal: ['#f7e7cb', '#d9bf95'] }),
  kopf(X) {
    const { g, c, cd, cl, cream, tief } = X;
    g.add(merk('kopf rosa', () => kopfnetz(f, 112, 80, 0.3)), farbe, { k: K.fell, b: 'head' });
    spiegeln(s => {
      auge(X, s, A);
      braue(g, s, g0, [[0.09, 1.995], [0.16, 2.035], [0.26, 2.03], [0.35, 1.975]], 0.028, '#f4ece6');
      const ohr = (x, y, z) => smax(ell(x, y, z, 0, 0, 0, 0.155, 0.175, 0.085), -ell(x, y, z, 0, 0.0, 0.085, 0.1, 0.12, 0.072), 0.025);
      g.add(merk('ohr rosa', () => sculpt(ohr, 36, 28, [0, 0, -0.02], 0.4)), (x, y, z) => { const r = Math.hypot(x / 0.155, y / 0.175); return mix(mix(mix(GRD, GR, st(-0.1, 0.1, y)), WEISS, st(0.8, 0.94, r)), mix(DU, F('#c98f92'), st(0.6, 0.2, r) * 0.6), st(0.74, 0.6, r) * st(-0.02, 0.0, z)); }, { p: [s * 0.43, 2.17, -0.05], r: [-0.1, s * 0.35, s * -0.5], k: K.haut, b: side('ear', s) });
      schnurr(g, s, g0, { x: 0.12, y: 1.59, n: 3, l: 0.36, punkt: '#8c7f84' });
      for (const [w, l] of [[1.05, 0.075], [1.28, 0.065], [0.82, 0.06]]) { const q = A.r + 0.012, pt = (r, h) => [s * Math.sin(w) * r, h, Math.cos(w) * r]; g.add(lock([pt(q, 0), pt(q + l * 0.55, 0.012), pt(q + l, 0.05)], 0.016), '#0f0e13', { p: [s * A.x, A.y, A.z], r: [X.zu[0], 0, s * 0.16], b: side('li', s) }); }
    });
    nase(g, 'rosa', 0.062, 0.05, [0, 1.65, 0.675], ['#17141a', '#58505c']);
    mund(g, 'rosa', g0, { b: 0.12, y: 1.522, h: 0.07, u: 0.045, w: 0.014, n: 1.61 });
    // Kopftuch: eng am Kopf, breiter Saum, Punkte, Knoten im Nacken
    g.add(merk('kopftuch', () => haube(f, HR, (a, t) => 0.018 + 0.016 * st(0, 0.4, t) + 0.013 * Math.sin(a * 7 + t * 5) * st(0.9, 0.2, t) * st(0.6, -0.6, Math.cos(a)) + 0.004 * Math.sin(a * 12) * st(0.35, 0.05, t), 104, 32)), (x, y, z, u, v) => { const t = haubeT(v); return mix(mix(mix(c, tief, 0.12), cl, st(1.7, 2.25, y)), tief, st(0.6, 1, Math.sin(u * TAU * 7 + t * 5 - 1.4)) * 0.18 * st(0.6, -0.6, Math.cos(u * TAU))); }, { k: K.stoff, b: 'head' });
    g.add(merk('tuchsaum', () => kante(f, a => HR(a) - 0.03, 0.02, a => 0.017 + 0.004 * Math.sin(a * 9), 100, 10)), (x, y, z, u, v) => mix(cd, c, 0.4 + 0.4 * Math.sin(u * TAU)), { k: K.stoff, b: 'head' });
    { const n = 52; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.39996, w = Math.sqrt(t) * 1.75; if (w > HR(a) - 0.16) continue; const p = haubeP(f, a, w, 0.038), q = haubeP(f, a, w, 0.3), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); if (Math.abs(Math.abs(p[0]) - 0.4) < 0.17 && Math.abs(p[2] + 0.05) < 0.16) continue; const ny = d[1] / l, rx = Math.atan2(d[2], d[1]), rz = -Math.asin(clamp(d[0] / l, -1, 1)); g.add(merk('punkt', () => kugel(0.034, 14, 8)), () => cream, { p, r: [rx, 0, rz], s: [1, 0.22, 1], k: K.stoff, b: 'head' }); } }
    g.add(kis(0.15, 0.13, 0.12, 0.05, 0.16), () => mix(c, cd, 0.3), { p: [0, 1.62, -0.56], r: [0.3, 0, 0], k: K.stoff, b: 'head' });
    spiegeln(s => g.add(merk('zipfel' + s, () => flick((q, t, h) => { const e = (1 - t) / 2; return [s * (0.03 + e * 0.17) + q * -(0.035 + 0.075 * Math.sin(e * 2.2)), 1.62 - e * 0.3 + 0.02 * Math.sin(e * 6), -0.58 - e * 0.12 - h - 0.025 * Math.sin(q * 4 + e * 5) * e]; }, 0.018, 4, 34, 6)), (x, y) => mix(cd, mix(c, cl, 0.4), st(1.3, 1.6, y)), { k: K.stoff, b: 'krempe' }));
  },
  schal(X) { const { cream } = X, a = F('#e4596b'), b2 = F('#b23a50'); halstuch(X, 'rosa', (t, q) => mix(mix(b2, a, 0.6 + 0.4 * Math.sin(t * 3)), cream, st(0.34, 0.24, Math.hypot((((t * 2.2) % 1) + 1) % 1 - 0.5, (((q * 1.6 + Math.floor(t * 2.2) * 0.5) % 1) + 1) % 1 - 0.5)))); },
  hand: hand('rosa', pf, pfC),
  schwanz({ g }) { g.add(merk('schwanz rosa', () => seil(P, R, 28, 62)), ringel, { k: K.fell, b: SB }); },
  gepaeck(X) { // Sammelsack mit Flicken, Wecker, Pfanne, Kochlöffel und Regenschirm
    const { g } = X, b = 'pack', o = { k: K.stoff, b }, LD = '#7d4a30', Z = -0.6, V0 = F('#6d4a78'), V1 = F('#b586b4');
    const sack = (x, y, z) => { let d = ell(x, y, z, 0, 0.9, Z, 0.4, 0.32, 0.245); d = smin(d, ell(x, y, z, 0.12, 1.1, Z, 0.24, 0.2, 0.19), 0.14); d = smin(d, ell(x, y, z, -0.14, 1.06, Z - 0.02, 0.2, 0.19, 0.18), 0.12); d = smin(d, kapsel(x, y, z, 0, 1.2, Z, 0, 1.36, Z, 0.16, 0.085), 0.1); const a = Math.atan2(x, z - Z); return d + 0.02 * Math.abs(Math.sin(a * 5)) * st(1.05, 1.3, y); };
    g.add(merk('sack', () => sculpt(sack, 64, 48, [0, 1.0, Z], 0.75)), (x, y, z) => mix(mix(V0, V1, st(0.6, 1.35, y)), V0, st(0.6, 1, Math.abs(Math.sin(Math.atan2(x, z - Z) * 5))) * st(1.05, 1.3, y) * 0.5), o);
    g.add(merk('sackrand', () => surf(60, 12, (u, v) => { const a = u * TAU, w = v < 0.5 ? v * 2 : 2 - v * 2, r = 0.085 + 0.11 * w ** 1.3 * (1 + 0.16 * Math.sin(a * 6)); return [Math.sin(a) * (r + (v < 0.5 ? 0.012 : -0.012)), 1.36 + w * 0.13 + 0.015 * Math.sin(a * 6) * w, Z + Math.cos(a) * (r + (v < 0.5 ? 0.012 : -0.012))]; })), (x, y) => mix(V0, V1, st(1.35, 1.5, y)), o).add(reif(0.095, 0.026, TAU, 34, 9), '#f0dfb8', { p: [0, 1.365, Z], r: [Math.PI / 2, 0, 0], ...o });
    const hinten = (x, y, h) => { const p = strahl(sack, x, y, -1.5, 0, 0, 1, 60); p[2] -= h; return p; }, flicken = (n, x0, y0, w, h, r, c1, c2) => { const C1 = F(c1), C2 = F(c2); g.add(merk('flicken' + n, () => flick((s, t, e) => { const a = -s * w, d = t * h; return hinten(x0 + a * Math.cos(r) - d * Math.sin(r), y0 + a * Math.sin(r) + d * Math.cos(r), e); }, 0.016, 7, 40, 6)), (x, y) => (Math.floor(x * 22) + Math.floor(y * 22)) % 2 ? C1 : C2, o); for (let i = 0; i < 12; i++) { const q = i / 12 * 4, e = Math.floor(q), k = (q - e) * 2 - 0.75, [a, d] = [[k, -1], [1, k], [-k, 1], [-1, -k]][e]; const pt = m => { const A2 = a * w * m, D2 = d * h * m; return hinten(x0 + A2 * Math.cos(r) - D2 * Math.sin(r), y0 + A2 * Math.sin(r) + D2 * Math.cos(r), 0.018); }; g.add(stab(pt(0.86), pt(1.12), 0.007, 0.007, 6), '#fff3dc', o); } };
    flicken('a', -0.17, 0.86, 0.1, 0.085, 0.2, '#f0b45a', '#f7cf86'); flicken('b', 0.2, 1.05, 0.075, 0.075, -0.25, '#5fb8a8', '#94d8c6');
    spiegeln(s => riemen(X, s, LD));
    { const W = [0.13, 0.8, Z - 0.29], q = { b, k: K.metall }; g.add(rolle(0.115, 0.075, 0.025, 0.115, 36), '#e8604c', { p: W, r: [-Math.PI / 2, 0, 0], ...q, k: K.lack }).add(rolle(0.092, 0.02, 0.006, 0.092, 32), '#fffaf0', { p: [W[0], W[1], W[2] - 0.037], r: [-Math.PI / 2, 0, 0], b }).add(kis(0.012, 0.055, 0.01, 0.004, 0, 3), '#2b3a4a', { p: [W[0], W[1] + 0.022, W[2] - 0.05], b }).add(kis(0.012, 0.045, 0.01, 0.004, 0, 3), '#2b3a4a', { p: [W[0] - 0.017, W[1] - 0.008, W[2] - 0.05], r: [0, 0, 1.2], b }); spiegeln(s => g.add(kugel(0.04, 16, 10), C.brass, { p: [W[0] + s * 0.065, W[1] + 0.115, W[2]], s: [1, 0.75, 1], r: [0, 0, -s * 0.5], ...q })); g.add(reif(0.03, 0.007, Math.PI, 14, 6), C.brass, { p: [W[0], W[1] + 0.135, W[2]], ...q }); } // Wecker
    g.add(seil([[-0.13, 1.2, Z], [-0.2, 1.45, Z - 0.02], [-0.25, 1.62, Z - 0.03]], 0.018, 10, 12), gr('#b9824c', '#e6bd83', 1.2, 1.6), { k: K.holz, b }).add(kugel(0.058, 18, 12), gr('#c9935a', '#f0cf98', -0.05, 0.07), { p: [-0.27, 1.69, Z - 0.03], r: [0, 0, 0.26], s: [0.85, 1.3, 0.38], k: K.holz, b }); // Kochlöffel
    g.add(seil([[0.2, 1.1, Z], [0.33, 1.42, Z - 0.03], [0.41, 1.62, Z - 0.05]], t => 0.05 * (1 - 0.62 * t) + 0.004 * Math.sin(t * 9), 12, 16), (x, y, z, u) => mix(F('#2f8f86'), F('#7cd6c6'), 0.5 + 0.5 * Math.sin(u * TAU * 5)), o).add(seil([[0.41, 1.62, Z - 0.05], [0.445, 1.71, Z - 0.057], [0.5, 1.735, Z - 0.06], [0.53, 1.69, Z - 0.06]], 0.016, 9, 16), '#c98a4e', { k: K.holz, b }); // Schirm
    const q = { b: 'becher', k: K.metall }, H = Math.PI / 2; g.add(rolle(0.15, 0.05, 0.02, 0.165, 40), gr('#4c5563', '#8794a5', -0.03, 0.03), { p: [-0.46, 0.7, Z + 0.02], r: [0, 0, H], ...q }).add(rolle(0.14, 0.012, 0.004, 0.14, 36), '#38404c', { p: [-0.484, 0.7, Z + 0.02], r: [0, 0, H], ...q }).add(seil([[-0.455, 0.84, Z + 0.02], [-0.45, 0.95, Z + 0.02], [-0.44, 1.08, Z + 0.02]], t => 0.017 + 0.007 * t, 10, 10), '#7d4a30', { b: 'becher', k: K.holz }).add(reif(0.025, 0.008, TAU, 16, 6), C.brass, { p: [-0.44, 1.11, Z + 0.02], r: [0, H, 0], ...q }); // Pfanne
  },
  fell(add) {
    fellkopf(add, f, farbe, A, { r: 0.09, y: 1.63, z: 0.63, b: 0.12, m: 1.5 }, (x, y, z) => { const ax = Math.abs(x), w = Math.acos(clamp((y - 1.75) / Math.hypot(x, y - 1.75, z + 0.02), -1, 1)), k = HR(Math.atan2(x, z)); return (0.018 + 0.05 * st(0.25, 0.5, ax) * st(1.9, 1.6, y) + 0.016 * st(0.2, -0.3, z)) * st(k + 0.02, k + 0.14, w) * lerp(0.3, 1, st(0.46, 0.22, z)); }, 84, 60, 0.3);
    fellseil(add, P, R, ringel, SB, v => 0.075 * st(0, 0.15, v), 0.2, 1.22, 20, 44); fellhand(add, pf, pfC, 0.007);
  },
};
