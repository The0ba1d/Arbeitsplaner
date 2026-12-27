// Mika, getigerte Katze: runder Kopf, Schlitzpupillen, schlanker Ringelschwanz mit Kringel. Strickmütze mit Bommel, Seesack mit Angelrute.
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, dreh, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, seil, smin, stab, st, strahl, surf } from './m-form.js';
import { auge, kette, lock, pfote, riemen, side, spiegeln } from './m-ole-basis.js';
import { auf, augenhoehle, braue, fellhand, fellkopf, fellseil, fleck, gesicht, gr, hand, haube, haubeP, haubeT, kante, kopfnetz, lidrand, mund, nase, schnurr, spitzohr } from './m-ole-teile.js';

const A = { x: 0.215, y: 1.775, z: 0.35, r: 0.192, iris: ['#3f7d2c', '#d6f07a', '#fbffc8', '#1f3a1c'], iris0: 0.86, pupille: 0.56, schlitz: 0.62, lid: ['#7a4c26', '#dca55f', '#a5743f', '#fbe9cc'], wimper: '#3a2114' };
const f = (x, y, z) => {
  x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.79, -0.03, 0.585, 0.445, 0.5);
  d = smin(d, ell(x, y, z, 0.33, 1.61, 0.06, 0.29, 0.23, 0.31), 0.2);
  d = smin(d, ell(x, y, z, 0, 1.59, 0.36, 0.23, 0.16, 0.22), 0.14);
  d = smin(d, ell(x, y, z, 0.092, 1.575, 0.52, 0.128, 0.1, 0.115), 0.04); // Schnurrkissen
  d = smin(d, ell(x, y, z, 0, 1.475, 0.44, 0.12, 0.075, 0.12), 0.06);
  d = smin(d, ell(x, y, z, 0.2, 1.98, 0.33, 0.18, 0.06, 0.11), 0.1);
  d = smin(d, kapsel(x, y, z, 0.46, 1.56, 0.05, 0.69, 1.47, 0.0, 0.1, 0.02), 0.07); d = smin(d, kapsel(x, y, z, 0.38, 1.48, 0.08, 0.57, 1.33, 0.03, 0.09, 0.02), 0.06);
  return augenhoehle(d, x, y, z, A);
};
const g0 = auf(f), HON = F('#dba25a'), HOND = F('#b0743a'), HONL = F('#f3cd8c'), STR = F('#6f4022'), WEISS = F('#fff6e6'), WEISSD = F('#ead2ac');
const streif = v => st(0.05, 0.5, Math.sin(v * TAU));
const farbe = (x, y, z) => {
  const ax = Math.abs(x), n = fleck(x, y, z) * 0.05;
  let c = mix(HOND, HON, st(1.35, 1.75, y + n)); c = mix(c, HONL, st(0.1, 0.5, z) * st(1.6, 1.95, y) * 0.5); c = mix(c, HOND, st(0.05, -0.45, z) * 0.5);
  c = mix(c, STR, streif((y - 1.47 + 0.35 * z * 0.4 + 0.1 * (ax - 0.4)) / 0.135) * st(0.27, 0.1, z + n) * st(0.2, 0.42, ax + st(0, -0.3, z)) * 0.9); // Bänder an Wangen und Hinterkopf
  c = mix(c, STR, Math.max(st(0.034, 0.016, ax), st(0.03, 0.014, Math.abs(ax - 0.095 - (y - 1.93) * 0.55))) * st(1.915, 1.97, y) * st(0.1, 0.25, z) * 0.95); // Stirnzeichnung
  c = mix(c, STR, st(0.022, 0.008, Math.abs(y - 1.745 + (ax - 0.36) * 0.35)) * st(0.36, 0.42, ax) * st(0.05, 0.15, z) * 0.9);
  const m = Math.min(ell(ax, y, z, 0, 1.51, 0.5, 0.24, 0.17, 0.4), ell(ax, y, z, 0.26, 1.47, 0.22, 0.24, 0.13, 0.33)) + n * 0.5; c = mix(mix(WEISSD, WEISS, st(1.38, 1.55, y)), c, st(-0.015, 0.035, m));
  c = mix(c, WEISS, st(0.075, 0.03, ax - 0.25 * Math.max(0, 1.7 - y)) * st(1.86, 1.72, y) * st(0.36, 0.46, z)); // heller Nasenrücken
  c = mix(c, F('#f3906f'), st(0.16, 0.02, Math.hypot(ax - 0.39, (y - 1.61) * 1.2)) * st(0.1, 0.3, z) * 0.45);
  return lidrand(c, x, y, z, A, '#42261a', 0.65);
};
const P = [[0, 0.52, -0.3], [0, 0.52, -0.55], [0, 0.52, -0.9], [0, 0.52, -1.25], [0, 0.52, -1.66]], R = t => (0.098 - 0.02 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.94) / 0.06) ** 2)) + 0.002, SB = kette([[-1.52, 't4'], [-1.3, 't3'], [-1.04, 't2'], [-0.76, 't1'], [-0.48, 't0']], 2, 0.15);
const schweif = (x, y, z) => mix(mix(mix(HOND, HON, st(0.42, 0.6, y)), WEISSD, st(0.47, 0.42, y) * 0.6), STR, Math.max(streif((z + 0.02 * Math.cos((y - 0.52) * 20)) / 0.19) * 0.92, st(-1.52, -1.56, z)));
const hs = (x, y) => mix(mix(WEISSD, WEISS, st(0.45, 0.58, y)), HON, st(0.61, 0.66, y));
const HR = a => 0.86 + 0.62 * ((1 - Math.cos(a)) / 2) ** 0.9, RIP = 26;

export const MIKA = {
  auge: A, leib: { k: 'mika', d: -0.02, b: 0 },
  knochen: gesicht(A, [0.21, 2.0, 0.38], [0, 1.5, 0.3], [0.4, 2.08, -0.04], { krempe: ['hat', 0, 2.33, -0.09], t1: ['t0', 0, 0.52, -0.62], t2: ['t1', 0, 0.52, -0.9], t3: ['t2', 0, 0.52, -1.17], t4: ['t3', 0, 0.52, -1.42] }),
  kopf(X) {
    const { g, c, cd, cl, cream, tief } = X;
    g.add(merk('kopf mika', () => kopfnetz(f, 118, 84, 0.25)), farbe, { k: K.fell, b: 'head' });
    spiegeln(s => {
      auge(X, s, A);
      braue(g, s, g0, [[0.1, 1.985], [0.17, 2.015], [0.26, 2.005], [0.34, 1.96]], 0.026, '#6a3b1f');
      g.add(merk('ohr mika' + s, () => spitzohr(0.34, 0.2, 0.022, s * 0.04)), (x, y, z) => { const r = Math.abs(x - s * 0.04 * (y / 0.34) ** 2), innen = st(-0.01, 0.03, z) * st(0.14 - 0.33 * y, 0.11 - 0.33 * y, r) * st(0.31, 0.22, y); return mix(mix(mix(HOND, HON, st(0, 0.2, y)), STR, Math.max(streif(y / 0.12 + 0.15) * 0.7, st(0.27, 0.33, y))), mix(F('#ffd3bf'), F('#ee9c8c'), st(0.0, 0.25, y)), innen); }, { p: [s * 0.41, 2.09, -0.05], r: [-0.04, s * 0.34, s * -0.42], k: K.haut, b: side('ear', s) });
      schnurr(g, s, g0, { x: 0.13, y: 1.6, n: 4, l: 0.46, punkt: '#8a5a3a', ab: 0.02 });
    });
    nase(g, 'mika', 0.05, 0.036, [0, 1.652, 0.605], ['#c2505c', '#ff9a9c']);
    mund(g, 'mika', g0, { b: 0.115, y: 1.528, h: 0.062, u: 0.05, w: 0.036, n: 1.63 });
    spiegeln(s => g.add(seil([g0(s * 0.062, 1.532, 0.006), g0(s * 0.064, 1.515, 0.014), g0(s * 0.062, 1.498, 0.012)], t => 0.012 * (1 - t * 0.85), 8, 8), '#fffdf5', { k: K.lack, b: 'head' })); // Eckzähnchen
    // Strickmütze: Bund mit Rippen, Streifen, weicher Zipfel mit Bommel
    const rippe = a => 0.009 * Math.abs(Math.sin(a * RIP / 2)) ** 0.7;
    g.add(merk('muetze', () => haube(f, HR, (a, t) => 0.03 + 0.045 * st(0.0, 0.3, t) + rippe(a) * st(1, 0.75, t) + 0.04 * st(0.6, 1, t) + 0.006 * Math.sin(t * 60), 150, 40)), (x, y, z, u, v) => { const t = haubeT(v), r = Math.abs(Math.sin(u * TAU * RIP / 2)); let q = mix(c, cl, st(0.3, 0.9, t)); q = mix(q, cream, st(0.40, 0.42, t) * st(0.54, 0.52, t)); q = mix(q, cream, st(0.61, 0.63, t) * st(0.68, 0.66, t)); return mix(q, tief, (1 - r) ** 2 * 0.35 * st(1, 0.8, t)); }, { k: K.stoff, b: 'head' });
    g.add(merk('bund', () => surf(150, 16, (u, v) => { const a = u * TAU, w = v * TAU, p = haubeP(f, a, HR(a) - 0.115 + Math.cos(w) * -0.125, 0.052 + Math.sin(w) * 0.026 + rippe(a) * (0.4 + 0.6 * Math.max(0, Math.sin(w)))); return p; }, { flip: true })), (x, y, z, u, v) => mix(mix(cd, c, 0.45 + 0.35 * Math.sin(v * TAU)), tief, (1 - Math.abs(Math.sin(u * TAU * RIP / 2))) ** 2 * 0.5), { k: K.stoff, b: 'head' });
    g.add(merk('bommel', () => { const k = kugel(0.13, 40, 28), p = k.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.07 * noise(x * 26 + 3, y * 26 + z * 19) + 0.05 * noise(z * 31, x * 23 + y * 9); p.setXYZ(i, x * n, y * n, z * n); } k.computeVertexNormals(); return k; }), (x, y, z) => mix(F('#e6d2b0'), F('#fffaf0'), st(-0.1, 0.1, y + noise(x * 30, z * 30) * 0.04)), { p: [0, 2.42, -0.09], k: K.fell, b: 'krempe' });
  },
  hand: hand('pf', pfote, hs),
  schwanz({ g }) { g.add(merk('schwanz mika', () => seil(P, R, 20, 62)), schweif, { k: K.fell, b: SB }); },
  gepaeck(X) { // Seesack aus Segeltuch, Angelrute mit Schwimmer, Holzfisch
    const { g } = X, b = 'pack', o = { k: K.stoff, b }, LD = '#7a4a2c', Z = -0.6, T0 = '#4d6a5c', T1 = '#86a68b', raff = a => Math.abs(Math.sin(a * 6.5));
    g.add(merk('seesack', () => dreh([[0, 0.6], [0.2, 0.605], [0.255, 0.65], [0.27, 0.78], [0.262, 0.95], [0.27, 1.12], [0.25, 1.27], [0.16, 1.36], [0.095, 1.4], [0.1, 1.43], [0.17, 1.5], [0.15, 1.51], [0.07, 1.45], [0, 1.44]], 64, 56, (a, v) => 1 - 0.13 * raff(a) * st(0.5, 0.7, v) + 0.025 * Math.sin(v * 34 + Math.sin(a) * 2) * st(0.6, 0.4, v))), (x, y, z) => mix(mix(F(T0), F(T1), st(0.6, 1.4, y)), F('#f0e2c2'), Math.max(st(0.012, 0.004, Math.abs(y - 0.74)), st(0.012, 0.004, Math.abs(y - 0.7))) * 0.8), { p: [0, 0, Z], s: [1.12, 1, 0.86], ...o });
    g.add(reif(0.105, 0.026, TAU, 34, 9), '#f0dfb8', { p: [0, 1.405, Z], r: [Math.PI / 2, 0, 0], s: [1.1, 0.88, 1], ...o }).add(seil([[0.02, 1.4, Z - 0.1], [0.05, 1.33, Z - 0.2], [0.02, 1.2, Z - 0.26], [0.05, 1.12, Z - 0.27]], 0.014, 7, 16), '#f0dfb8', o).add(kugel(0.03, 12, 8), C.coral, { p: [0.05, 1.1, Z - 0.27], k: K.lack, b });
    g.add(kis(0.3, 0.26, 0.1, 0.045, 0.14), gr('#3f5a4d', '#789a80', -0.13, 0.13), { p: [0, 0.86, Z - 0.25], ...o }).add(kis(0.32, 0.09, 0.12, 0.035, 0.1), '#3f5a4d', { p: [0, 0.98, Z - 0.25], ...o });
    { const q = [0, 0.84, Z - 0.315]; g.add(flick((s, t, h) => { const k = Math.sqrt(Math.max(0, 1 - 0.0 * s)); return [-s * 0.085 * k, t * 0.045 * (1 - 0.25 * s * s), -h]; }, 0.012, 2.1, 28, 4), '#fff3dc', { p: q, k: K.stoff, b }).add(kis(0.045, 0.06, 0.012, 0.005, 0, 3), '#fff3dc', { p: [0.095, q[1], q[2] - 0.003], r: [0, 0, Math.PI / 4], k: K.stoff, b }).add(kugel(0.009, 8, 6), '#2b3a4a', { p: [-0.045, q[1] + 0.008, q[2] - 0.012], b }); }
    spiegeln(s => riemen(X, s, LD)); for (const y of [0.72, 1.16]) g.add(reif(0.275, 0.021, TAU, 50, 8), LD, { p: [0, y, Z], r: [Math.PI / 2, 0, 0], s: [1.12, 0.87, 1.3], ...o });
    const a = [0.3, 0.55, Z - 0.06], e = [0.56, 2.62, Z - 0.42], at = t => [lerp(a[0], e[0], t), lerp(a[1], e[1], t), lerp(a[2], e[2], t) - 0.1 * t * t * t]; // Rute
    g.add(seil([0, 0.25, 0.5, 0.75, 1].map(at), t => 0.024 - 0.015 * t, 10, 30), (x, y) => mix(F('#8f5a2f'), F('#e6b878'), st(0.5, 2.4, y)), { k: K.holz, b }).add(seil([0, 0.08, 0.17].map(at), t => 0.036 + 0.005 * Math.sin(t * 40), 12, 20), '#e9cfa0', { k: K.stoff, b }).add(seil([at(0.17), at(0.2), at(0.225)], 0.032, 12, 5), C.coral, { k: K.lack, b });
    for (const t of [0.42, 0.62, 0.8, 0.995]) { const p = at(t); g.add(reif(0.02, 0.006, TAU, 14, 5), C.brass, { p: [p[0], p[1], p[2] - 0.03], r: [1.4, 0, 0], k: K.metall, b }); }
    { const p = at(0.265); g.add(rolle(0.065, 0.075, 0.016, 0.065, 30), C.navy, { p: [p[0], p[1], p[2] - 0.075], r: [0, 0, Math.PI / 2], k: K.lack, b }).add(rolle(0.042, 0.095, 0.012, 0.042, 22), C.brass, { p: [p[0], p[1], p[2] - 0.075], r: [0, 0, Math.PI / 2], k: K.metall, b }).add(kugel(0.02, 10, 8), '#fff3dc', { p: [p[0] + 0.075, p[1] - 0.045, p[2] - 0.1], b }); }
    { const p = at(1), q = at(0.24), m = [lerp(p[0], q[0], 0.55) + 0.03, lerp(p[1], q[1], 0.55), lerp(p[2], q[2], 0.55) - 0.1]; g.add(seil([p, [p[0] + 0.01, p[1] - 0.35, p[2] - 0.05], m, q], 0.0045, 5, 24), '#f4fbff', { glow: 0.15, b }).add(kugel(0.055, 20, 14), (x, y) => y > 0.008 ? F('#f0503f') : F('#fffaf0'), { p: m, s: [1, 1.2, 1], k: K.lack, b }).add(stab([m[0], m[1] + 0.05, m[2]], [m[0], m[1] + 0.11, m[2]], 0.009), '#f0503f', { b }); }
    g.add(seil([[-0.3, 0.98, Z], [-0.38, 0.94, Z], [-0.4, 0.88, Z]], 0.008, 6, 8), '#f0dfb8', { b: 'becher' }).add(flick((s, t, h) => [-h, s * -0.1, t * 0.05 * (1 - 0.3 * s)], 0.02, 2.1, 26, 4), gr('#d9673f', '#ffb45e', -0.1, 0.1), { p: [-0.41, 0.79, Z], k: K.holz, b: 'becher' }).add(kis(0.03, 0.17, 0.085, 0.014, 0.1), gr('#d9673f', '#ffb45e', -0.1, 0.1), { p: [-0.41, 0.79, Z], k: K.holz, b: 'becher' }).add(kis(0.022, 0.07, 0.07, 0.008, 0, 3), '#d9673f', { p: [-0.41, 0.69, Z], r: [Math.PI / 4, 0, 0], k: K.holz, b: 'becher' });
  },
  fell(add) {
    fellkopf(add, f, farbe, A, { r: 0.07, y: 1.645, z: 0.57, b: 0.12, m: 1.51 }, (x, y, z) => { const ax = Math.abs(x), w = Math.acos(clamp((y - 1.75) / Math.hypot(x, y - 1.75, z + 0.02), -1, 1)); return (0.018 + 0.032 * st(0.25, 0.5, ax) * st(1.9, 1.6, y) + 0.012 * st(0.2, -0.3, z)) * lerp(0.4, 1, st(0.44, 0.24, z)) * st(HR(Math.atan2(x, z)) + 0.02, HR(Math.atan2(x, z)) + 0.14, w); }, 88, 64, 0.25);
    fellseil(add, P, R, schweif, SB, v => 0.024, 0.1, 1.36, 14, 46); fellhand(add, pfote, hs);
    add(kugel(0.13, 24, 16).translate(0, 2.42, -0.09), () => F('#fff4df'), 'krempe', (x, y, z, u, v) => [0.055, u * TAU * Math.sin(v * Math.PI) * 0.13, v * 0.41]);
  },
};
