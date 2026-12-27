// Fine, Füchsin: große spitze Ohren, schmale Schnauze, buschiger Schwanz mit weißer Spitze. Taucherbrille auf der Stirn, Weidenkorb auf dem Rücken.
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, seil, smin, st, surf } from './m-form.js';
import { auge, kette, lock, pfote, riemen, side, spiegeln } from './m-ole-basis.js';
import { auf, augenhoehle, braue, fellhand, fellkopf, fellseil, fleck, gesicht, gr, hand, haubeP, knebel, kopfnetz, lidrand, mund, nase, schnurr, spitzohr } from './m-ole-teile.js';

const A = { x: 0.205, y: 1.785, z: 0.35, r: 0.172, iris: ['#c8701c', '#ffe06a', '#fff6c0', '#5a2412'], iris0: 0.9, pupille: 0.5, lid: ['#7a2f16', '#e07a35', '#8a4a30', '#ffeeda'], wimper: '#35150f' };
const f = (x, y, z) => {
  x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.79, -0.03, 0.535, 0.44, 0.48);
  d = smin(d, ell(x, y, z, 0.29, 1.6, 0.05, 0.28, 0.21, 0.29), 0.2);
  d = smin(d, kapsel(x, y, z, 0, 1.585, 0.3, 0, 1.572, 0.665, 0.185, 0.088), 0.13); // Schnauze
  d = smin(d, ell(x, y, z, 0.06, 1.558, 0.61, 0.09, 0.074, 0.1), 0.05);
  d = smin(d, kapsel(x, y, z, 0, 1.49, 0.3, 0, 1.486, 0.555, 0.1, 0.052), 0.06);
  d = smin(d, ell(x, y, z, 0.2, 1.97, 0.33, 0.17, 0.06, 0.11), 0.1);
  d = smin(d, kapsel(x, y, z, 0.4, 1.6, 0.05, 0.74, 1.5, -0.05, 0.14, 0.022), 0.09); d = smin(d, kapsel(x, y, z, 0.36, 1.5, 0.08, 0.6, 1.34, 0.02, 0.11, 0.022), 0.07); // Wangenfell
  return augenhoehle(d, x, y, z, A);
};
const g0 = auf(f), ROT = F('#dc6a2a'), ROTD = F('#a8421a'), ROTL = F('#f59a4a'), WEISS = F('#fff3e2'), WEISSD = F('#eccfae'), RUSS = F('#3a1d1a');
const farbe = (x, y, z) => {
  const ax = Math.abs(x), n = fleck(x, y, z) * 0.05;
  let c = mix(ROTD, ROT, st(1.4, 1.75, y + n)); c = mix(c, ROTL, st(0.1, 0.5, z) * st(1.65, 1.98, y) * 0.6); c = mix(c, ROTD, st(0.05, -0.45, z) * 0.6);
  const grenze = 1.585 + 0.09 * st(0.12, 0.4, ax) - 0.05 * st(0.5, 0.75, ax) + n * 0.6, w = st(grenze + 0.03, grenze - 0.02, y) * st(-0.12, 0.02, z); // weiß unterhalb einer geschwungenen Linie
  c = mix(c, mix(WEISSD, WEISS, st(1.36, 1.56, y)), w);
  c = mix(c, WEISS, st(0.085, 0.05, Math.hypot((ax - 0.13) * 0.8, y - 2.005)) * st(0.2, 0.32, z) * 0.7); // helle Tupfen über den Augen
  c = mix(c, F('#f39a78'), st(0.15, 0.02, Math.hypot(ax - 0.37, (y - 1.62) * 1.2)) * st(0.1, 0.3, z) * 0.35);
  return lidrand(c, x, y, z, A, '#3a160f', 0.75);
};
const P = [[0, 0.52, -0.3], [0, 0.52, -0.52], [0, 0.52, -0.86], [0, 0.52, -1.24], [0, 0.52, -1.74]], R = t => (0.085 + 0.185 * st(0.03, 0.55, t)) * (t > 0.6 ? Math.pow(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2), 0.62) : 1) + 0.008;
const SB = kette([[-1.6, 't4'], [-1.36, 't3'], [-1.08, 't2'], [-0.79, 't1'], [-0.5, 't0']], 2, 0.15);
const schweif = (x, y, z) => { const n = noise(Math.atan2(x, y - 0.52) * 2.6 + 9, 2) * 0.07; return mix(mix(mix(ROTD, ROT, st(0.3, 0.62, y)), ROTD, st(-1.18, -1.36, z + n) * 0.8), mix(WEISSD, WEISS, st(0.3, 0.6, y)), st(-1.35, -1.41, z + n)); };
const socke = (x, y) => mix(RUSS, F('#6b2f1e'), st(0.55, 0.72, y));
const W0 = '#a8743f', W1 = '#ffe2ac';

export const FINE = {
  auge: A, leib: { k: 'fine', d: -0.045, b: 0 },
  knochen: gesicht(A, [0.2, 1.99, 0.38], [0, 1.5, 0.45], [0.31, 2.06, -0.06], { t1: ['t0', 0, 0.52, -0.64], t2: ['t1', 0, 0.52, -0.93], t3: ['t2', 0, 0.52, -1.22], t4: ['t3', 0, 0.52, -1.48] }),
  farben: () => ({ schal: ['#3f5f86', '#2b4367'] }),
  kopf(X) {
    const { g, c, cd, cl } = X;
    g.add(merk('kopf fine', () => kopfnetz(f, 96, 72)), farbe, { k: K.fell, b: 'head' });
    spiegeln(s => {
      auge(X, s, A);
      braue(g, s, g0, [[0.085, 1.995], [0.155, 2.018], [0.25, 1.998], [0.335, 1.935]], 0.028, '#7a2f16');
      g.add(merk('ohr fine' + s, () => spitzohr(0.5, 0.195, 0.02, s * 0.08)), (x, y, z) => { const r = Math.hypot(x - s * 0.07 * (y / 0.5) ** 2, 0), innen = st(-0.01, 0.03, z) * st(0.135 - 0.23 * y, 0.105 - 0.23 * y, r) * st(0.46, 0.36, y); return mix(mix(ROT, RUSS, st(0.24, 0.38, y + noise(x * 20, 3) * 0.03)), mix(F('#ffe2c8'), F('#e89a86'), st(0.0, 0.3, y)), innen); }, { p: [s * 0.31, 2.08, -0.06], r: [-0.06, s * 0.32, s * -0.3], k: K.haut, b: side('ear', s) });
      schnurr(g, s, g0, { x: 0.1, y: 1.585, n: 3, l: 0.34, punkt: '#8a5a48', col: '#fff6ea' });
      for (const [w, l] of [[1.05, 0.07], [1.3, 0.065]]) { const q = A.r + 0.012, z = X.zu[0]; const pt = (r, h) => [Math.sin(w) * r, h, Math.cos(w) * r]; g.add(lock([pt(q, 0), pt(q + l * 0.55, 0.012), pt(q + l, 0.05)].map(p => [s * p[0], p[1], p[2]]), 0.017), '#35150f', { p: [s * A.x, A.y, A.z], r: [z, 0, s * 0.16], b: side('li', s) }); } // Wimpern
    });
    nase(g, 'fine', 0.062, 0.05, [0, 1.636, 0.728], ['#1d1216', '#5a4148']);
    mund(g, 'fine', g0, { b: 0.09, y: 1.508, h: 0.06, u: 0.05, n: 1.6 });
    // Taucherbrille auf der Stirn: Band um den Kopf, Gummirahmen, Scheibe
    g.add(merk('band fine', () => surf(12, 90, (u, v) => { const a = v * TAU, q = u * TAU, w = lerp(0.96, 1.72, (1 - Math.cos(a)) / 2), p = haubeP(f, a, w - Math.cos(q) * 0.055, 0.012 + Math.max(0, Math.sin(q)) * 0.016); return p; })), (x, y, z, u, v) => mix(cd, c, 0.5 + 0.5 * Math.cos(u * TAU * 3)), { k: K.stoff, b: 'head' });
    const BP = [0, 2.155, 0.39], BR = [-0.86, 0, 0], oval = (a, r) => { const S = Math.sin(a), Q = Math.cos(a), k = Math.pow(Math.abs(S) ** 3 + Math.abs(Q) ** 3, -1 / 3), kerbe = Math.exp(-((S / 0.28) ** 2)) * st(0, -0.5, Q) * 0.055; return [S * k * (0.245 + r), Q * k * (0.115 + r) + kerbe]; };
    const rahmen = (r, d, z, n = 12) => surf(n, 88, (u, v) => { const a = v * TAU, w = u * TAU, [x, y] = oval(a, Math.cos(w) * r), [X0] = oval(a, 0); return [x, y, z + Math.sin(w) * d - 0.9 * X0 * X0]; }), B = { p: BP, r: BR, b: 'head' };
    g.add(merk('brille1', () => rahmen(0.036, 0.075, -0.02)), (x, y, z) => mix(cd, c, st(-0.1, 0.06, z)), { ...B, k: K.matt }).add(merk('brille2', () => rahmen(0.022, 0.026, 0.05, 10)), '#f4f7f7', { ...B, k: K.lack });
    g.add(merk('scheibe', () => flick((s, t, o) => { const r = Math.hypot(s, t), a = Math.atan2(s, t), [x, y] = oval(a, 0), k = r / (Math.pow(Math.abs(Math.sin(a)) ** 5 + Math.abs(Math.cos(a)) ** 5, -1 / 5) || 1); return [x * k, y * k, 0.03 + o - 0.9 * (x * k) ** 2 + 0.03 * (1 - r * r)]; }, 0.018, 5, 48, 6)), (x, y) => mix(mix(F('#2b7fae'), F('#a8ecf4'), st(-0.12, 0.11, y)), F('#ffffff'), st(0.03, 0.012, Math.abs(x + 0.09 - y * 0.6)) * 0.75), { ...B, k: K.lack, glow: 0.3 });
    spiegeln(s => g.add(kis(0.07, 0.085, 0.05, 0.02, 0.1), () => cd, { p: [s * 0.29, 2.115, 0.335], r: [-0.6, s * 0.75, 0], k: K.lack, b: 'head' }));
  },
  knoepfe: knebel,
  hand: hand('pf', pfote, socke),
  schwanz({ g }) { g.add(merk('schwanz fine', () => seil(P, R, 30, 46)), schweif, { k: K.fell, b: SB }); },
  gepaeck(X) { // Weidenkorb mit Deckel, Karte und Laterne
    const { g } = X, b = 'pack', o = { k: K.holz, b }, LD = '#8d4f2b', form = (a, w, d) => { const S = Math.sin(a), Q = Math.cos(a), k = Math.pow(Math.abs(S) ** 3.4 + Math.abs(Q) ** 3.4, -1 / 3.4); return [S * k * w, Q * k * d]; }, weide = (n, i) => (x, y, z, u, v) => mix(F(W0), F(W1), 0.12 + 0.88 * (0.5 + 0.5 * Math.sin(v * TAU * n + i * Math.PI)) * (0.55 + 0.45 * Math.sin(u * TAU)));
    const lagen = 7, h = 0.62, Y0 = 0.66, n = 15;
    for (let i = 0; i < lagen; i++) { const t = (i + 0.5) / lagen, w = lerp(0.27, 0.355, t ** 0.7), d = lerp(0.16, 0.215, t ** 0.7); g.add(merk('weide' + i, () => surf(8, 110, (u, v) => { const a = v * TAU, q = u * TAU, e = 0.5 + 0.5 * Math.sin(a * n + i * Math.PI), p = 0.016 + 0.03 * e, [x, z] = form(a, w - 0.025 + Math.cos(q) * p + p * 0.6, d - 0.025 + Math.cos(q) * p + p * 0.6); return [x, Y0 + h * t + Math.sin(q) * h / lagen * 0.62, z - 0.6]; }, { flip: true })), weide(n, i), o); }
    g.add(kis(0.6, 0.6, 0.34, 0.12, 0), '#7d5230', { p: [0, 0.96, -0.6], ...o });
    g.add(merk('weider', () => surf(10, 100, (u, v) => { const a = v * TAU, q = u * TAU, [x, z] = form(a, 0.37 + Math.cos(q) * 0.036, 0.23 + Math.cos(q) * 0.036); return [x, 1.29 + Math.sin(q) * 0.036, z - 0.6]; }, { flip: true })), (x, y, z, u, v) => mix(F('#a56d3a'), F('#f0cf98'), 0.5 + 0.5 * Math.sin(v * TAU * 34 + u * TAU)), o);
    g.add(merk('deckel', () => surf(72, 16, (u, v) => { const [x, z] = form(u * TAU, 0.385 * Math.cos(v * Math.PI / 2) ** 0.7, 0.245 * Math.cos(v * Math.PI / 2) ** 0.7); return [x, 1.32 + 0.1 * Math.sin(v * Math.PI / 2), z - 0.6]; })), (x, y, z, u, v) => mix(F(W0), F(W1), 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(v * 60)) * (0.6 + 0.4 * Math.sin(u * TAU * 26))), o);
    g.add(kis(0.075, 0.52, 0.03, 0.013, 0), LD, { p: [0, 1.15, -0.85], r: [0.07, 0, 0], k: K.stoff, b }).add(kis(0.1, 0.085, 0.035, 0.015, 0), C.brass, { p: [0, 1.08, -0.868], k: K.metall, b }).add(kis(0.075, 0.03, 0.3, 0.013, 0), LD, { p: [0, 1.405, -0.72], r: [0.16, 0, 0], k: K.stoff, b });
    spiegeln(s => { riemen(X, s, LD); });
    g.add(seil([[-0.3, 1.0, -0.79], [-0.31, 1.3, -0.77], [-0.32, 1.62, -0.72]], 0.042, 16, 10), '#fdf0d2', { k: K.matt, b }).add(reif(0.044, 0.012, TAU, 20, 8), C.coral, { p: [-0.312, 1.42, -0.755], r: [Math.PI / 2 - 0.1, 0, 0], k: K.stoff, b });
    const L = { b: 'becher' }, q = [0.42, 0.78, -0.6]; g.add(rolle(0.062, 0.03, 0.012), C.brass, { p: [q[0], q[1] - 0.085, q[2]], k: K.metall, ...L }).add(kugel(0.058, 18, 12), '#ffe08a', { p: q, s: [1, 1.25, 1], glow: 0.9, k: K.glas, ...L }).add(rolle(0.06, 0.05, 0.014, 0.028), C.brass, { p: [q[0], q[1] + 0.09, q[2]], k: K.metall, ...L }).add(reif(0.045, 0.008, TAU, 18, 6), C.brass, { p: [q[0], q[1] + 0.145, q[2]], k: K.metall, ...L });
  },
  fell(add) {
    fellkopf(add, f, farbe, A, { r: 0.12, y: 1.6, z: 0.65, b: 0.1, m: 1.5 }, (x, y, z) => { const ax = Math.abs(x); return (0.018 + 0.055 * st(0.25, 0.5, ax) * st(1.85, 1.6, y) + 0.016 * st(0.2, -0.3, z)) * (1 - 0.8 * st(0.09, 0.03, Math.abs(y - (z > 0 ? 2.06 : 1.72)))) * lerp(0.25, 1, st(0.46, 0.22, z)); }, 70, 52);
    fellseil(add, P, R, schweif, SB, v => 0.095 * st(0, 0.3, v), 0.25, 1.42, 22, 34); fellhand(add, pfote, socke);
  },
};
