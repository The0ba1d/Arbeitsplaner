// Pelle, Papageitaucher: großer bunter Schnabel, weiße Backen, Flügel, orange Schwimmfüße. Fliegerkappe mit Lammfell, Lederkoffer auf dem Rücken.
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smin, stab, st, strahl, surf } from './m-form.js';
import { auge, kette, lock, riemen, side, spiegeln } from './m-ole-basis.js';
import { auf, augenhoehle, braue, fellkopf, fleck, gesicht, gr, hand, haube, haubeP, haubeT, kante, kopfnetz } from './m-ole-teile.js';

const A = { x: 0.252, y: 1.815, z: 0.335, r: 0.176, iris: ['#4a2416', '#b9713a', '#ffcf8a', '#1c0f12'], iris0: 0.78, pupille: 0.5, lid: ['#39404d', '#8d97a8', '#a9a7ab', '#f3efe8'], wimper: '#15171f' };
const f = (x, y, z) => {
  x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.79, -0.03, 0.52, 0.47, 0.5);
  d = smin(d, ell(x, y, z, 0.24, 1.6, 0.1, 0.3, 0.25, 0.32), 0.2);
  d = smin(d, ell(x, y, z, 0, 1.64, 0.36, 0.17, 0.24, 0.16), 0.12); // Schnabelansatz
  d = smin(d, ell(x, y, z, 0, 1.47, 0.02, 0.38, 0.2, 0.34), 0.12);
  return augenhoehle(d, x, y, z, A);
};
const g0 = auf(f), SCHW = F('#262a35'), SCHWL = F('#4a5264'), WEISS = F('#fffdf8'), GRAU = F('#dfe1e6'), OR = F('#f58a2c'), ORD = F('#d05a1c');
const farbe = (x, y, z) => {
  const ax = Math.abs(x), n = fleck(x, y, z) * 0.04; let c = mix(SCHW, SCHWL, st(1.5, 2.1, y) * 0.5 + n * 2);
  const m = ell(ax, y, z, 0.32, 1.67, 0.26, 0.3, 0.33, 0.4) + n * 0.6, w = st(0.012, -0.018, m) * st(0.045, 0.085, ax + 0.4 * Math.max(0, 1.72 - y));
  c = mix(c, mix(GRAU, WEISS, st(1.38, 1.66, y) * st(-0.1, 0.15, z)), w);
  c = mix(c, F('#f6a48c'), st(0.13, 0.02, Math.hypot(ax - 0.36, (y - 1.6) * 1.2)) * st(0.1, 0.3, z) * 0.45);
  return mix(c, F('#f07a2a'), st(A.r + 0.016, A.r - 0.02, Math.hypot(ax - A.x, y - A.y, (z - A.z) * 0.6)) * 0.9); // oranger Lidring
};
// Schnabel: oben gewölbter First, unten schmaler, beide seitlich zusammengedrückt
const Z0 = 0.35, Z1 = 0.94, yT = t => 1.85 - 0.02 * t - 0.315 * t ** 2.8, yM = t => 1.625 - 0.055 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t) - 0.115 * t ** 2, yB = t => 1.4 + 0.085 * t ** 1.3, breit = t => 0.172 * Math.pow(1 - t, 0.62) * (1 - 0.18 * t) + 0.016;
const haelfte = unten => surf(40, 34, (u, v) => {
  const a = u * TAU, t = v < 0.94 ? 1 - v / 0.94 : 0, zu = v < 0.03 ? v / 0.03 : v > 0.94 ? 1 - (v - 0.94) / 0.06 : 1, S = Math.sin(a), Q = Math.cos(a), tt = Math.max(0, t), m = yM(tt), h = unten ? m - 0.004 - yB(tt) : yT(tt) - m, w = breit(tt) * (unten ? 0.88 : 1), q = unten ? -Q : Q;
  const y = q > 0 ? (unten ? -1 : 1) * h * Math.pow(q, 0.8) : (unten ? -1 : 1) * q * 0.02, x = w * Math.sign(S) * Math.pow(Math.abs(S), 0.75) * (q > 0 ? 1 - 0.32 * q * q : 1);
  return [x * zu, m + (unten ? -0.004 : 0) + (y - 0) * (zu < 1 ? 0.25 + 0.75 * zu : 1), Z0 + (Z1 - Z0) * tt - (v > 0.94 ? (1 - zu) * 0.03 : 0) + (v < 0.03 ? (1 - zu) * 0.012 : 0)];
}, { flip: false });
const bunt = (x, y, z) => { const t = (z - Z0) / (Z1 - Z0), q = t + 0.9 * (y - 1.625) ** 2, rille = c => st(0.022, 0.008, Math.abs(q - c)); let c = mix(F('#35506f'), F('#5f86a8'), st(1.45, 1.85, y)); c = mix(c, mix(F('#e2421f'), F('#ff7a35'), st(1.45, 1.8, y)), st(0.36, 0.38, q)); c = mix(c, F('#ffd05a'), st(0.045, 0.03, Math.abs(q - 0.345))); c = mix(c, F('#ffb04a'), Math.max(rille(0.56), rille(0.7)) * 0.75); return mix(c, F('#ffc46a'), st(0.86, 1, t) * 0.6); };
const HR = a => 0.87 + 1.1 * ((1 - Math.cos(a)) / 2) ** 0.85, HO = 0.034;
const fluegel = s => (x, y, z) => { const X = (x - s * 0.34) * 1.7; let d = kapsel(X, y, z, 0, 0.68, 0.0, 0, 0.6, 0.02, 0.1, 0.115); for (let i = 0; i < 3; i++) d = smin(d, kapsel(X, y, z, 0, 0.58, -0.03 + i * 0.05, s * -0.02, 0.44 + Math.abs(i - 1.2) * 0.02, -0.075 + i * 0.078, 0.055, 0.03), 0.02); return smin(d, kapsel(X, y, z, s * -0.05, 0.62, 0.07, s * -0.13, 0.55, 0.12, 0.045, 0.03), 0.03) / 1.7; };
const fluegelC = (x, y, z) => mix(mix(SCHW, SCHWL, st(0.42, 0.72, y)), F('#7d8aa3'), st(0.5, 0.43, y) * 0.5);

export const PELLE = {
  auge: A, leib: { k: 'pelle', d: 0.02, b: 0.05 },
  knochen: gesicht(A, [0.23, 2.03, 0.36], [0, 1.62, 0.38], [0.5, 1.8, -0.02]),
  farben: () => ({ schal: ['#fdf6e8', '#dccfb6'] }),
  kopf(X) {
    const { g, c, cd, cl } = X, L0 = F('#6b3f26'), L1 = F('#a5683c'), L2 = F('#4b2a1a'), WOL = F('#fff0d6'), WOLD = F('#dcbf97');
    g.add(merk('kopf pelle', () => kopfnetz(f, 84, 66)), farbe, { k: K.fell, b: 'head' });
    g.add(merk('schnabel1', () => haelfte(false)), bunt, { k: K.lack, b: 'head' }).add(merk('schnabel2', () => haelfte(true)), (x, y, z) => mix(bunt(x, y, z), F('#7a2414'), st(1.5, 1.4, y) * 0.35), { k: K.lack, b: 'mund' });
    g.add(merk('rachen', () => sculpt((x, y, z) => ell(x, y, z, 0, 1.597, 0.5, 0.125, 0.018, 0.17), 24, 12, [0, 1.597, 0.5], 0.3)), '#5a1a20', { b: 'head' }).add(merk('zunge pelle', () => sculpt((x, y, z) => ell(x, y, z, 0, 1.585, 0.55, 0.06, 0.02, 0.17), 20, 12, [0, 1.585, 0.55], 0.3)), '#ff8f86', { k: K.haut, b: 'mund' });
    spiegeln(s => {
      auge(X, s, A);
      g.add(reif(A.r + 0.012, 0.017, TAU, 48, 10), '#f5822d', { p: [s * (A.x + 0.012), A.y - 0.004, A.z + 0.03], r: [-0.06, s * 0.36, 0], k: K.haut, b: 'head' }); // oranger Augenring
      g.add(kugel(0.052, 18, 14), (x, y) => mix(F('#f0962c'), F('#ffd75e'), st(-0.03, 0.04, y)), { p: [s * 0.172, 1.622, 0.385], r: [0, s * 0.5, 0], s: [0.6, 1.15, 1], k: K.haut, b: 'head' }); // gelber Mundwinkel
      braue(g, s, g0, [[0.12, 2.025], [0.19, 2.045], [0.28, 2.03], [0.36, 1.98]], 0.02, '#3a4150');
      // Ohrklappe mit Lammfellrand, schwingt mit dem Ohrknochen
      const at = (q, t, o) => { const y = 1.6 + t * 0.2, z = -0.02 - s * q * (0.175 - 0.045 * st(0, -1, t)), p = strahl(f, s * 1.3, Math.max(1.56, y), z, -s, 0, 0, 60); return [p[0] + s * (0.045 + o + 0.05 * st(0.1, -1, t)), y, z]; };
      g.add(merk('klappe pelle' + s, () => flick(at, 0.045, 3.2, 44, 7)), (x, y) => mix(L0, L1, st(1.4, 1.8, y)), { k: K.stoff, b: side('ear', s) });
      g.add(merk('klapperand' + s, () => seil(Array.from({ length: 22 }, (_, i) => { const a = -2.35 + i / 21 * 4.7, S = Math.sin(a), Q = Math.cos(a), k = (Math.abs(S) ** 3.2 + Math.abs(Q) ** 3.2) ** (-1 / 3.2); return at(S * k, -Q * k, 0.012); }), (t, u) => 0.034 + 0.008 * Math.sin(t * 95) * Math.sin(u * TAU * 3), 12, 70)), (x, y, z, u, v) => mix(WOLD, WOL, 0.5 + 0.5 * Math.sin(v * 95) * Math.sin(u * TAU * 3)), { k: K.fell, b: side('ear', s) });
      const kp = at(0, -0.78, 0.045); g.add(kugel(0.026, 14, 10), C.brass, { p: kp, s: [0.5, 1, 1], k: K.metall, b: side('ear', s) });
      const op = at(0, 0.62, 0.052); g.add(rolle(0.085, 0.035, 0.016, 0.075, 32), (x, y) => mix(cd, c, st(-0.02, 0.015, y)), { p: op, r: [0, 0, -s * (Math.PI / 2 - 0.12)], k: K.lack, b: side('ear', s) }).add(kugel(0.022, 12, 8), C.brass, { p: [op[0] + s * 0.018, op[1], op[2]], s: [0.6, 1, 1], k: K.metall, b: side('ear', s) });
    });
    // Fliegerkappe: Lederbahnen mit Nähten, Streifen in Mantelfarbe, Lammfell an der Kante
    g.add(merk('kappe pelle', () => haube(f, HR, (a, t) => { const x = Math.abs(Math.sin(a) * Math.sin(HR(a) * (1 - t)) * 0.55); return HO + 0.018 * st(0, 0.3, t) - 0.01 * Math.exp(-(((x - 0.29) / 0.02) ** 2)) * st(0, 0.15, t); }, 110, 36)), (x, y, z, u, v) => { const t = haubeT(v); let q = mix(L0, L1, st(1.6, 2.2, y) * 0.9 + noise(x * 5, z * 5 + y * 3) * 0.18); return mix(q, L2, st(0.06, 0, t) * 0.6); }, { k: K.stoff, b: 'head' });
    const grat = (w0, w1, br, h) => surf(16, 60, (u, v) => { const q = u * TAU, w = lerp(w0, w1, v), S = Math.sin(q), Q = Math.cos(q), ax = Math.sign(S) * Math.abs(S) ** 0.45 * br, dy = Math.cos(w), dz = Math.sin(w), p = strahl((a, b, e) => f(a, b, e) - HO - 0.018, ax, 1.75 + dy, -0.02 + dz, 0, -dy, -dz, 40), o = Math.max(-0.01, Q * h); return [p[0], p[1] + dy * o, p[2] + dz * o]; }, { flip: true });
    g.add(merk('grat1', () => grat(-HR(Math.PI) + 0.02, HR(0) - 0.02, 0.105, 0.008)), () => L2, { k: K.stoff, b: 'head' }).add(merk('grat2', () => grat(-HR(Math.PI) + 0.02, HR(0) - 0.02, 0.085, 0.02)), (x, y) => mix(cd, mix(c, cl, 0.4), st(1.7, 2.2, y)), { k: K.lack, b: 'head' });
    g.add(merk('lamm', () => kante(f, HR, 0.03, (a, w) => 0.042 + 0.009 * Math.sin(a * 26) * Math.sin(w * 3) + 0.006 * Math.sin(a * 41 + 2), 150, 14)), (x, y, z, u, v) => mix(WOLD, WOL, 0.55 + 0.45 * Math.sin(v * TAU * 26) * Math.sin(u * TAU * 3)), { k: K.fell, b: 'head' });
    for (let i = 0; i < 3; i++) g.add(lock([[(i - 1) * 0.03, 2.05, 0.4], [(i - 1) * 0.055 + 0.01, 2.02, 0.475], [(i - 1) * 0.085 + 0.03, 1.985 - Math.abs(i - 1) * 0.012, 0.485]], 0.04), (x, y, z, u, v) => mix(SCHW, SCHWL, v), { k: K.fell, b: 'head' });
  },
  hand: hand('fluegel', fluegel, fluegelC),
  fuss({ g }, s, L, N, bein) { // kurze Pluderhose, dünne Beine, Schwimmfüße
    g.add(merk('hose pelle' + s, () => seil([[s * 0.19, 0.3, 0], [s * 0.19, 0.42, 0], [s * 0.19, 0.66, 0]], t => 0.11 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.3)) ** 0.7, 26, 14)), gr('#3b4d68', '#5a7192', 0.3, 0.5), { k: K.stoff, b: L }).add(reif(0.105, 0.024, TAU, 32, 10), '#e9ddc2', { p: [s * 0.19, 0.3, 0], r: [Math.PI / 2, 0, 0], k: K.stoff, b: L });
    g.add(merk('bein pelle' + s, () => seil([[s * 0.19, 0.36, 0], [s * 0.19, 0.2, 0.005], [s * 0.19, 0.075, 0.01]], t => 0.055 + 0.018 * st(0.7, 1, t) + 0.004 * Math.sin(t * 50), 16, 22)), (x, y) => mix(ORD, OR, st(0.05, 0.3, y)), { k: K.haut, b: bein });
    g.add(merk('fuss pelle' + s, () => surf(64, 14, (u, v) => { // drei Zehen, dazwischen Schwimmhaut
      const a = (u > 0.5 ? u - 1 : u) * TAU, vorn = st(-0.1, 0.35, Math.cos(a)), zehe = Math.max(0, Math.cos(a * 5.2)) ** 1.2 * st(1.35, 1.0, Math.abs(a)), r = 0.085 + vorn * (0.2 + 0.085 * zehe) * st(1.55, 0.95, Math.abs(a)), q = v < 0.5 ? v * 2 : 2 - v * 2, h = 0.02 + 0.016 * zehe * vorn + 0.05 * (1 - q), k = v < 0.5 ? q : Math.sin(q * Math.PI / 2);
      return [s * 0.2 + Math.sin(a + s * 0.12) * r * k, v < 0.5 ? 0.01 : 0.012 + h * Math.cos(q * Math.PI / 2) ** 0.5 + 0.022 * (1 - k) + (0.03 * zehe * vorn) * st(1, 0.75, q) * st(0.1, 0.5, q), 0.03 + Math.cos(a + s * 0.12) * r * k]; })), (x, y, z) => mix(ORD, OR, st(0.0, 0.05, y) * 0.8 + 0.2 * noise(x * 30, z * 9)), { k: K.haut, b: N });
  },
  schwanz({ g }) { for (let i = -2; i <= 2; i++) g.add(merk('schwanz pelle' + i, () => seil([[i * 0.045, 0.56, -0.4], [i * 0.075, 0.58, -0.66], [i * 0.125, 0.6 - Math.abs(i) * 0.012, -0.98 + Math.abs(i) * 0.04]], t => 0.095 * Math.sin(Math.PI * clamp(0.25 + t * 0.7, 0, 1)) ** 0.6, 16, 16, { sy: 0.32 })), (x, y, z) => { const q = y - 0.53 + 0.075 * z; return mix(mix(SCHW, SCHWL, st(0, 0.03, q)), WEISS, st(-0.004, -0.016, q) * 0.85 * st(-0.5, -0.6, z)); }, { k: K.fell, b: kette([[-0.78, 't1'], [-0.5, 't0']], 2, 0.1) }); },
  gepaeck(X) { // Lederkoffer mit Messingecken, Aufklebern und Reisedecke
    const { g } = X, b = 'pack', LD = '#6f3a22', o = { k: K.stoff, b }, Z = -0.61, D = 0.27;
    g.add(kis(0.78, 0.56, D, 0.075, 0.09, 12), gr('#8a4a2a', '#c97f4a', -0.3, 0.3), { p: [0, 0.95, Z], ...o }).add(kis(0.795, 0.035, D + 0.02, 0.015, 0.05), LD, { p: [0, 1.06, Z], ...o });
    spiegeln(s => { for (const t of [1, -1]) g.add(kis(0.13, 0.13, D + 0.035, 0.045, 0.04), gr('#c98f3a', '#ffd97a', -0.06, 0.06), { p: [s * 0.345, 0.95 + t * 0.235, Z], k: K.metall, b }); g.add(kis(0.055, 0.6, D + 0.05, 0.02, 0.03), LD, { p: [s * 0.2, 0.95, Z], ...o }).add(kis(0.08, 0.075, 0.03, 0.013, 0), C.brass, { p: [s * 0.2, 1.05, Z - D / 2 - 0.035], k: K.metall, b }); riemen(X, s, LD); });
    g.add(seil([[-0.1, 1.23, Z], [-0.08, 1.285, Z], [0.08, 1.285, Z], [0.1, 1.23, Z]], 0.022, 10, 18), LD, o);
    const R = -Math.PI / 2, kleb = (x, y, r, a, c1, c2) => g.add(rolle(r, 0.012, 0.004, r, 28), () => F(c1), { p: [x, y, Z - D / 2 - 0.022], r: [R, 0, 0], k: K.lack, b }).add(rolle(r * 0.72, 0.014, 0.004, r * 0.72, 24), () => F(c2), { p: [x, y, Z - D / 2 - 0.025], r: [R, 0, 0], k: K.lack, b }); // Aufkleber
    kleb(0, 0.87, 0.085, 0, '#fff3dc', '#2fa79c'); kleb(0.31, 0.95, 0.055, 0, '#ff8a6b', '#fff3dc'); g.add(kis(0.12, 0.085, 0.012, 0.005, 0, 3), '#f7d774', { p: [-0.305, 0.9, Z - D / 2 - 0.022], r: [0, 0, 0.25], k: K.lack, b }).add(kis(0.09, 0.03, 0.014, 0.005, 0, 3), '#3b6fa5', { p: [-0.305, 0.9, Z - D / 2 - 0.026], r: [0, 0, 0.25], k: K.lack, b });
    g.add(merk('decke pelle', () => { const q = seil([[-0.33, 0, 0], [0, 0, 0], [0.33, 0, 0]], t => 0.115 + 0.006 * Math.sin(t * 40), 34, 30); return q; }), (x, y, z) => { const r = Math.hypot(y, z); return Math.abs(x) > 0.32 ? mix(F('#f3e2bf'), F('#3f6f9a'), st(0.3, 0.6, Math.abs((r * 26) % 1 - 0.5) * 2)) : (Math.abs(x) * 9 + 0.2) % 1 < 0.28 ? F('#f3e2bf') : mix(F('#2f5f8e'), F('#5e94c4'), st(-0.1, 0.1, y)); }, { p: [0, 1.4, Z + 0.02], ...o });
    spiegeln(s => g.add(reif(0.118, 0.018, TAU, 36, 8), LD, { p: [s * 0.2, 1.4, Z + 0.02], r: [0, Math.PI / 2, 0], ...o }));
    g.add(seil([[-0.36, 0.95, -0.62], [-0.42, 0.9, -0.63], [-0.44, 0.84, -0.63]], 0.008, 6, 8), '#e8d3a2', { b: 'becher' }).add(kis(0.02, 0.16, 0.1, 0.01, 0.05), '#fff3dc', { p: [-0.445, 0.76, -0.63], r: [0, 0, 0.05], b: 'becher' }).add(kis(0.024, 0.03, 0.07, 0.008, 0, 3), '#e2583c', { p: [-0.446, 0.77, -0.63], b: 'becher' }); // Kofferanhänger
  },
  fell(add) { fellkopf(add, f, farbe, A, { r: 0.17, y: 1.64, z: 0.42, b: 0.12, m: 1.6 }, (x, y, z) => { const w = Math.acos(clamp((y - 1.75) / Math.hypot(x, y - 1.75, z + 0.02), -1, 1)), k = HR(Math.atan2(x, z)); return 0.014 * st(-0.02, -0.14, z) * st(k + 0.02, k + 0.14, w); }, 56, 44); },
};
