// Fundstücke, Paket und besonderer Fund. Etwa eine Einheit groß, Fuß auf y=0, höchstens rund 1200 Dreiecke.
import { C, K } from './geo.js';
import { noise, rng, TAU } from './util.js';
import { N, F, mix, ton, stufe, misch, strang, latte, dreh, rolle, ring, kugel, flaeche, kiste, zahn, kristall, biege, stein, rr, q } from './formen.js';

const fertig = (g, o) => g.build({ zelle: 0.07, weit: 0.5, stark: 0.75, fuss: 0.45, ...o });
const sin = Math.sin, cos = Math.cos;

// Fächerform für Muscheln: Schloss hinten (z klein), Rand vorn, Wölbung nach oben
const faecher = ({ r = 0.55, bog = 1.25, hoch = 0.26, rip = 9, tief = 0.045, rand = 0.05, z0 = -0.42, welle = 0 }) => (u, v, dick = 0) => {
  const a = (u - 0.5) * 2 * bog, w = 0.5 + 0.5 * cos(u * rip * TAU), R = r * (0.16 + 1.5 * v) * (1 + rand * v * (w - 0.5)) * (0.9 + 0.1 * cos(a * 1.2)), h = hoch * Math.pow(sin(Math.min(1, v * 0.93 + 0.07) * Math.PI), 0.7) * (0.45 + 0.55 * cos(a * 0.95)) + tief * w * Math.pow(v, 0.7) + welle * (w - 0.5) * v * v;
  return [sin(a) * R, h - dick * (1 - v ** 5) * 0.05, z0 + cos(a) * R - 0.08 * v];
};
const schale = (g, p, col, innen, o = {}, nu = 36, nv = 7) => { const f = faecher(p), m = { r: o.r, p: o.p, s: o.s, k: K.lack }; return g.add(flaeche((u, v) => f(u, v), nu, nv, { kehr: true, min: p.rip * 2 }), '#fff', { ...m, mal: col }).add(flaeche((u, v) => f(u, v, 1), nu, o.nvi || 2, { min: p.rip * 2 }), '#fff', { ...m, mal: innen }); };
const pilger = (g, [tief, hell, rand, haut], o, glow) => schale(g, {}, (c, x, y, z, u, v) => {
  const w = 0.5 + 0.5 * cos(u * 9 * TAU), b = 0.5 + 0.5 * cos(v * 21); c.copy(F(tief)).lerp(F(hell), stufe(0.05, 0.75, v)).lerp(F(rand), w * stufe(0.1, 0.9, v) * 0.75).lerp(F(tief), b * 0.28 * stufe(0.15, 0.4, v) * (1 - w * 0.5)); return glow;
}, (c, x, y, z, u, v) => { c.copy(F(haut)).lerp(F(hell), 1 - v); return glow; }, o).add(latte([-0.27, 0.1, -0.4], [0.27, 0.1, -0.4], 0.17, 0.07, { mitte: [[0, 0.16, -0.36]], n: 4, k: 2, r: 0.03 }), tief, { ...o, top: hell, k: K.lack, glow });

const rinde = (dunkel, hell, n = 5, dr = 3) => (c, x, y, z, u, v) => { if (v >= 2) { c.copy(F(v > 2.5 ? '#d99a5b' : '#ffe0ac')); return; } const s = 0.5 + 0.5 * cos(u * TAU * n + v * dr); c.lerp(F(dunkel), s * 0.7).lerp(F(hell), (1 - s) * 0.35 + 0.15 * noise(v * 9, u * 5)); };

export const itemGeo = {
  holz: () => {
    const g = N(), rif = (n, a, d) => (u, t) => 1 + a * cos(u * TAU * n + t * d) + 0.05 * sin(t * 13);
    g.add(strang([[-0.66, 0.2, 0.1], [-0.3, 0.17, -0.05], [0.1, 0.2, -0.02], [0.42, 0.32, 0.06], [0.62, 0.5, 0.02]], [0.21, 0.2, 0.19, 0.15, 0.1], { n: 11, rs: 15, ende: 'flach', fase: 0.04, riffel: rif(5, -0.09, 3) }), '#c4824c', { k: K.holz, mal: rinde('#6d3f24', '#f0bd80') });
    for (const [p, r, d] of [[[[0.02, 0.26, 0.02], [0.06, 0.5, 0.12], [-0.02, 0.72, 0.16]], [0.12, 0.085, 0.055], 2], [[[0.36, 0.28, 0.05], [0.5, 0.26, 0.28], [0.72, 0.36, 0.4]], [0.1, 0.07, 0.045], 1], [[[-0.36, 0.22, -0.06], [-0.44, 0.36, -0.26], [-0.6, 0.42, -0.36]], [0.1, 0.075, 0.05], 0]])
      g.add(strang(p, r, { n: 5, rs: 8, ende: 'flach', fase: 0.02 }), '#c98a53', { k: K.holz, mal: rinde('#7a4829', '#f3c58c', 3, d) });
    for (const [a, y, s] of [[0.5, 0.74, 1], [-1.0, 0.7, 0.8]]) g.add(flaeche((u, v) => { const w = sin(v * Math.PI) ** 0.7 * 0.1; return [v * 0.34, 0.12 * sin(v * 2.4) + Math.abs(u - 0.5) * 0.09, (u - 0.5) * 2 * w]; }, 2, 5, { zwei: 0.006, kehr: true }), '#4f9c3f', { p: [-0.02, y, 0.16], r: [0, a, 0.2], s, k: K.blatt, mal: (c, x, yy, z, u, v) => { c.lerp(F('#b9dc62'), v * 0.8); } });
    return fertig(g);
  },
  muschel: () => fertig(pilger(N(), ['#d8322c', '#ff7a5c', '#ffe6cc', '#ffd9cc'], { r: [0.34, 0, 0], p: [0, 0.16, 0.02], s: [1, 1.25, 1] })),
  glas: () => {
    const g = N(); for (const [t, h, r, p, w, n, f] of [['#0f9f8e', '#a6fff0', 0.42, [-0.1, 0.27, -0.1], [0.42, 0.2, 0.22], 3, 0.42], ['#2f7fe0', '#b9e6ff', 0.32, [0.34, 0.2, 0.2], [-0.25, 0.9, -0.3], 4, 0.5], ['#6fbf4a', '#eaffb8', 0.24, [-0.26, 0.13, 0.42], [0.15, 0, 0.1], 3, 0.52]])
      g.add(biege(kugel(r, 18, 11), (x, y, z) => { const a = Math.atan2(z, x), k = 1 + 0.13 * cos(n * a + r * 9) + 0.05 * cos(2 * a + 1), l = Math.hypot(x, z) / r, b = 1 + 0.16 * l * l; return [x * k * b * 1.12, y * f * (1.15 - 0.25 * (1 - l) ** 2), z * k * b]; }), t, { p, r: w, k: K.glas, mal: (c, x, y, z, u, v, ny) => { const e = 1 - Math.abs(ny), l = e ** 1.5; c.lerp(F(h), l * 0.95 + 0.12 * (0.5 + 0.5 * noise(x * 6, z * 6 + r))); return 0.12 + l * 0.45; } });
    return fertig(g, { stark: 0.5 });
  },
  bernstein: () => {
    const g = N(), pl = [[0.28, 0.86, 0.42, 0.26], [-0.75, 0.45, 0.35, 0.33], [0.85, 0.2, -0.3, 0.36], [-0.2, 0.3, -0.92, 0.32], [0.3, -0.1, 0.95, 0.35], [-0.85, -0.2, -0.4, 0.37], [0, -1, 0, 0.27]], cut = s => (x, y, z) => { for (const [a, b, c, d] of pl) { const w = x * a + y * b + z * c - d * s; if (w > 0) { const k = w * 0.86; x -= a * k; y -= b * k; z -= c * k; } } return [x * 1.12, y, z]; };
    const m = (c, x, y, z, u, v, ny) => { const t = stufe(-0.28, 0.3, y); c.copy(F('#ffd24a')).lerp(F('#ff8a12'), t).lerp(F('#d9540c'), 0.5 * stufe(0.1, 0.5, noise(x * 4 + 2, z * 4 + y * 3))); const d = Math.hypot(x / 1.12 - 0.08, y - 0.24, z - 0.12); c.lerp(F('#ffe27a'), 0.85 * (1 - stufe(0.02, 0.2, d))); return 0.5 - 0.28 * t; };
    g.add(biege(kugel(0.45, 26, 16), cut(1)), '#ff9d1f', { p: [-0.04, 0.29, 0], k: K.glas, mal: m }).add(biege(kugel(0.45, 14, 9), cut(1)), '#ff9d1f', { p: [0.43, 0.125, 0.24], s: 0.44, r: [0.2, 2, 0.1], k: K.glas, mal: (c, x, y) => { c.copy(F('#ffc53a')).lerp(F('#ff7d10'), stufe(-0.2, 0.3, y)); return 0.35; } });
    // eingeschlossener Käfer auf der glatten Fläche
    const M = { p: [0.045, 0.545, 0.115], r: [0.45, 0, -0.29] }, T = (geo, o = {}) => { biege(geo, (x, y, z) => [x, y, z]); g.add(geo, '#5a2408', { ...M, k: K.lack, ...o }); };
    T(biege(kugel(0.07, 8, 6), (x, y, z) => [x * 0.75, y * 0.35, z * 1.15 + 0.04])); T(biege(kugel(0.045, 8, 6), (x, y, z) => [x, y * 0.4, z - 0.06]));
    for (const s of [-1, 1]) for (const z of [-0.03, 0.03, 0.08]) T(strang([[0, 0, z], [s * 0.08, 0.012, z + (z - 0.02) * 0.6], [s * 0.12, 0, z + (z - 0.02) * 1.6]], 0.009, { n: 2, rs: 4, kr: 1 }));
    return fertig(g, { stark: 0.45 });
  },
  koralle: () => {
    const g = N(), r = rng(7), m = (a, b) => (c, x, y, z, u, v) => { c.copy(F(a)).lerp(F(b), Math.pow(v, 1.6)); };
    const ast = (p, d, l, w, n, seit) => {
      const h = [p[0] + d[0] * l * 0.5 + seit[0] * l * 0.1, p[1] + d[1] * l * 0.5, p[2] + d[2] * l * 0.5 + seit[2] * l * 0.1], e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
      g.add(strang([p, h, e], [w, w * 0.85, n ? w * 0.8 : w * 1.05], { n: 2, rs: 7, kr: 2 }), '#fff', { k: K.haut, mal: n ? m('#b8173f', '#ff3d4e') : m('#ff3d4e', '#ffd9b4') });
      if (n) for (const [q, s] of [[h, -0.75], [e, 0.5], [e, -0.35]]) { const v = [d[0] + seit[0] * s, d[1], d[2] + seit[2] * s], k = Math.hypot(...v); ast(q, v.map(x => x / k), l * (0.5 + r() * 0.25), w * 0.74, n - 1, seit); }
    };
    for (const [a, t, l] of [[0.4, 0.08, 0.5], [1.7, 0.6, 0.4], [3.6, 0.62, 0.44], [5.3, 0.6, 0.4]]) ast([cos(a) * 0.08, 0.1, sin(a) * 0.08], [cos(a) * sin(t), cos(t), sin(a) * sin(t)], l, 0.105, 1, [-sin(a), 0, cos(a)]);
    g.add(stein(0.3, 0.22, 4, 1.25, 0.5, 1.15, 14, 8), '#e9b79c', { p: [0, 0.08, 0], k: K.stein, top: '#ffe6cf' }); return fertig(g);
  },
  perle: () => {
    const g = N(), P = { r: 0.6, bog: 1.45, hoch: 0.27, rip: 5, tief: 0.06, rand: 0.1, welle: 0.13, z0: -0.38 }, au = (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * cos(u * 5 * TAU); c.copy(F('#5a2aa8')).lerp(F('#9a55e6'), stufe(0, 0.8, v)).lerp(F('#ecc8ff'), w * v * 0.6).lerp(F('#5a2f9c'), 0.25 * (0.5 + 0.5 * cos(v * 26))); }, inn = (c, x, y, z, u, v) => { c.copy(F('#ff9cc8')).lerp(F('#ffe0f4'), v); return 0.1; };
    schale(g, P, au, inn, { s: [1, -1, 1], p: [0, 0.3, 0.02], nvi: 3 }, 35, 5); schale(g, P, au, inn, { r: [-1.02, 0, 0], p: [0, 0.52, -0.22], nvi: 3 }, 35, 5);
    g.add(kugel(0.255, 18, 11), '#fff', { p: [0, 0.43, 0.13], k: K.lack, mal: (c, x, y, z) => { c.copy(F('#ffc4de')).lerp(F('#ffffff'), stufe(-0.2, 0.16, y)).lerp(F('#cfe6ff'), 0.6 * stufe(0, 0.25, x)); return 0.5; } }); return fertig(g, { stark: 0.6 });
  },
  kelp: () => {
    const g = N(), rib = (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * cos(u * 8 * TAU); c.copy(F('#55801f')).lerp(F('#c6dc3c'), stufe(0.05, 0.75, v)).lerp(F('#f4f08a'), w * 0.45).lerp(F('#7a9a2a'), stufe(0.86, 1, v)); return 0.1; };
    g.add(dreh([[0, 0], [0.22, 0, 0.08], [0.4, 0.22, 0.22], [0.31, 0.5, 0.2], [0.12, 0.62, 0.12], [0.075, 0.82]], 24, { form: (u, v) => 1 + 0.07 * cos(u * 8 * TAU) * sin(v * Math.PI), k: 2 }), '#fff', { k: K.haut, mal: rib });
    const bl = (a, l, w, t, cu) => g.add(flaeche((u, v) => { const s = (u - 0.5) * 2, b = w * (0.12 + 0.88 * sin(Math.min(1, v * 0.9 + 0.1) * Math.PI) ** 0.8), wl = 0.035 * sin(v * 12 + a) * s; return [l * v * (1 - 0.25 * cu * v), l * (t * v - cu * v * v) + wl + s * s * b * 0.45, s * b]; }, 2, 9, { zwei: 0.008, kehr: true }), '#fff', { p: [cos(a) * 0.03, 0.72, -sin(a) * 0.03], r: [0, a, 0], k: K.blatt, mal: (c, x, y, z, u, v) => { c.copy(F('#3f7d2c')).lerp(F('#9fce45'), v).lerp(F('#dff089'), 0.75 * (1 - stufe(0, 0.22, Math.abs(u - 0.5)))); return 0.05; } });
    bl(0.3, 0.72, 0.15, 0.75, 0.95); bl(2.5, 0.66, 0.14, 0.9, 1.05); bl(4.4, 0.58, 0.14, 1.1, 0.9);
    for (const [x, y, z, s] of [[0.3, 0.1, 0.24, 0.1], [-0.33, 0.085, 0.16, 0.085]]) g.add(kugel(s, 9, 6), '#8fb32c', { p: [x, y, z], k: K.haut, top: '#e9ee7d' }); return fertig(g);
  },
  ammonit: () => {
    const g = N(), W = 2.35, R = t => 0.5 * Math.exp((t - 1) * 1.72), B = t => 0.205 * Math.exp((t - 1) * 1.62), rp = t => cos(t * W * TAU * 6.2 * (0.6 + 0.4 * t));
    g.add(flaeche((u, v) => { const t = v, a = t * W * TAU + 0.4, k = B(t) * (1 + 0.1 * rp(t)), f = u * TAU, r = R(t) - B(t) * 0.55 + cos(f) * k; return [cos(a) * r, sin(a) * r, sin(f) * k * 0.92]; }, 9, 66, { zu: true, min: 5, kehr: true }), '#fff', { r: [-0.72, 0, 0], p: [0.02, 0.45, 0.02], s: 1.22, k: K.lack, mal: (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * rp(v); c.copy(F('#7a2f18')).lerp(F('#ffcf8c'), w).lerp(F('#ff8f6b'), 0.45 * stufe(0.45, 0.75, v) * (1 - stufe(0.75, 0.9, v))).lerp(F('#3fbfb0'), 0.6 * stufe(0.72, 1, v) * (0.35 + 0.65 * (1 - w))); } });
    const a = W * TAU + 0.4; g.add(kugel(0.19, 12, 6), '#4a1f1c', { r: [-0.72, 0, 0], p: [cos(a) * 0.47 + 0.02, 0.45 + sin(a) * 0.47 * cos(0.72), 0.02 - sin(a) * 0.47 * sin(0.72)], s: [1.2, 0.4, 1.1] }); return fertig(g);
  },
  zahnrad: () => {
    const g = N(), M = { r: [-0.62, 0, 0], p: [-0.08, 0.42, 0], k: K.metall }, ms = (a, b) => (c, x, y, z) => { c.copy(F(a)).lerp(F(b), stufe(-0.5, 0.5, y + x * 0.4)); const r = Math.hypot(x, y); c.lerp(F('#8a4d14'), 0.35 * (1 - stufe(0, 0.05, Math.abs(r - 0.34)))); };
    g.add(zahn(0.54, 10, 0.14, 0.19, 0.27, { f: 0.035 }), '#fff', { ...M, mal: ms('#c9741d', '#ffdf83') });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(strang([[cos(a) * 0.08, sin(a) * 0.08, 0], [cos(a + 0.35) * 0.19, sin(a + 0.35) * 0.19, 0], [cos(a + 0.4) * 0.3, sin(a + 0.4) * 0.3, 0]], [0.055, 0.04, 0.05], { n: 2, rs: 5, ende: 'offen' }), '#e09a35', M); }
    g.add(rolle(0.12, 0.25, 0.04, 14), '#fff', { ...M, r: [-0.62 + Math.PI / 2, 0, 0], mal: (c, x, y) => { c.copy(F(Math.hypot(x) < 0.05 && y > 0.1 ? '#ffe9a0' : '#d5832a')); } });
    g.add(zahn(0.27, 7, 0.085, 0.13, 0.08, { f: 0.02 }), '#fff', { p: [0.4, 0.085, 0.32], r: [-Math.PI / 2 + 0.1, 0.12, 0.3], k: K.metall, mal: (c, x, y) => { c.copy(F('#1f8f86')).lerp(F('#8fe3c9'), stufe(-0.2, 0.25, y + x)); } }); return fertig(g);
  },
  truhe: () => {
    const g = N(), hz = (c, x, y, z, u, v) => { c.lerp(F('#5b2d16'), 0.5 * (1 - stufe(0, 0.035, Math.abs(((y + 5) % 0.16) - 0.08)))); };
    g.add(kiste(1.02, 0.46, 0.68, 0.06, { oben: 1.09, n: 4 }), '#9c5528', { p: [0, 0.25, 0], top: '#c97a3f', k: K.holz, mal: hz });
    g.add(flaeche((u, v) => { const a = v * Math.PI; return [misch(-0.55, 0.55, u), sin(a) * 0.34, 0.37 - cos(a) * 0.37]; }, 1, 10, { zwei: 0.05, rand: true, min: 1 }), '#b0652f', { p: [0, 0.5, -0.36], r: [-0.7, 0, 0], k: K.holz, mal: (c, x, y, z, u, v) => { c.lerp(F('#5b2d16'), 0.4 * (((v * 10 + 0.5) | 0) % 2)); } });
    for (const s of [-1, 1]) { g.add(flaeche((u, v) => { const a = u * Math.PI, r = v; return [0, sin(a) * 0.335 * r, 0.37 - cos(a) * 0.365 * r]; }, 9, 1, { zwei: 0.05 }), '#8c4c24', { p: [s * 0.54 + (s > 0 ? 0 : 0.05), 0.5, -0.36], r: [-0.7, 0, 0], k: K.holz });
      g.add(flaeche((u, v) => { const a = v * Math.PI; return [(u - 0.5) * 0.11, sin(a) * 0.365, 0.37 - cos(a) * 0.395]; }, 1, 9, { zwei: 0.02, rand: true, min: 1 }), '#f0b13e', { p: [s * 0.36, 0.5, -0.36], r: [-0.7, 0, 0], k: K.metall, top: '#ffe08a' }).add(kiste(0.12, 0.5, 0.76, 0.03, { k: 1, oben: 1.08 }), '#e39f30', { p: [s * 0.36, 0.25, 0], k: K.metall, top: '#ffd368' }); }
    g.add(kiste(0.22, 0.24, 0.07, 0.03, { k: 1 }), '#ffcf52', { p: [0, 0.38, 0.38], k: K.metall, glow: 0.2, top: '#ffeaa0' }).add(rolle(0.035, 0.03, 0.01, 8), '#5b2d16', { p: [0, 0.39, 0.42], r: [Math.PI / 2, 0, 0] });
    g.add(biege(kugel(0.5, 14, 6), (x, y, z) => [x * 0.94, Math.max(-0.05, y) * 0.36 + 0.03 * noise(x * 14, z * 14), z * 0.6]), '#ffb11f', { p: [0, 0.47, 0.02], k: K.metall, mal: (c, x, y, z) => { c.lerp(F('#fff0a0'), 0.5 + 0.5 * noise(x * 11 + 3, z * 11)); return 0.75; } });
    for (const [x, y, z, a, b] of [[-0.24, 0.6, 0.16, 0.5, 0.2], [0.12, 0.66, 0.1, 0.2, -0.4], [0.3, 0.57, 0.2, 0.9, 0]]) g.add(rolle(0.095, 0.035, 0.012, 10), '#ffdc62', { p: [x, y, z], r: [a, 0, b], k: K.metall, glow: 0.6 }); g.add(kugel(0.075, 8, 6), '#ff5f8a', { p: [-0.04, 0.66, 0.2], k: K.glas, glow: 0.5 }); return fertig(g, { stark: 0.7 });
  },
  kristall: () => {
    const g = N(); for (const [x, z, h, r, a, b, t, l] of [[0, 0, 1.18, 0.17, 0.06, 0.04, '#0f8fe0', '#aef4ff'], [0.2, 0.06, 0.82, 0.125, -0.42, 0.1, '#4348e8', '#b3bcff'], [-0.2, 0.05, 0.86, 0.13, 0.42, 0.16, '#8a35e0', '#eab4ff'], [0.03, 0.2, 0.6, 0.11, -0.12, 0.6, '#18c9b0', '#d2fff0'], [0.06, -0.19, 0.66, 0.11, -0.2, -0.55, '#3f7df5', '#cfeaff'], [-0.3, 0.24, 0.36, 0.08, 0.55, 0.6, '#c45be0', '#ffd9ff'], [0.34, 0.24, 0.36, 0.08, -0.6, 0.5, '#28b4e0', '#d6fbff']])
      g.add(kristall(r, h, h * 0.24), t, { p: [x, 0.02, z], r: [b, x * 9, a], k: K.glas, mal: (c, X, y, Z, u, v) => { c.lerp(F(l), Math.min(1, v * v * 0.55 + u * 0.6)); return 0.15 + v * 0.55 + u * 0.35; } });
    g.add(stein(0.33, 0.3, 9, 1.25, 0.42, 1.1, 14, 8), '#5a4a86', { p: [0, 0.07, 0.03], k: K.stein, top: '#8f7cc0' }); return fertig(g, { stark: 0.35 });
  },
  mondstein: () => {
    const g = N(), kr = [[0.5, 0.6, 0.62, 0.42], [-0.62, 0.35, 0.7, 0.34], [0.1, -0.2, 0.97, 0.3], [-0.2, 0.92, 0.1, 0.4], [0.9, 0.2, -0.3, 0.4], [-0.7, 0.3, -0.65, 0.42], [0.25, 0.4, -0.88, 0.36]].map(k => { const l = Math.hypot(k[0], k[1], k[2]); return [k[0] / l, k[1] / l, k[2] / l, k[3]]; });
    const tiefe = (x, y, z) => { let d = 0, l = 0; for (const [a, b, c, w] of kr) { const e = Math.acos(Math.min(1, x * a + y * b + z * c)) / w; if (e < 1) d = Math.max(d, 1 - e * e * e); else if (e < 1.35) l = Math.max(l, 1 - Math.abs(e - 1.15) / 0.2); } return [d, l]; };
    g.add(biege(kugel(0.37, 26, 17), (x, y, z) => { const [d, l] = tiefe(x / 0.37, y / 0.37, z / 0.37), k = 1 - d * 0.085 + l * 0.025; return [x * k, y * k, z * k]; }), '#fff', { p: [0, 0.52, 0], k: K.stein, mal: (c, x, y, z) => { const r = Math.hypot(x, y, z), [d, l] = tiefe(x / r, y / r, z / r); c.copy(F('#ffe9a8')).lerp(F('#fffdf0'), stufe(-0.2, 0.3, y)).lerp(F('#f0b45c'), d * 0.8).lerp(F('#ffffff'), l * 0.7); return 0.75 - d * 0.35; } });
    g.add(ring(0.56, 0.035, 30, 5), '#ffd05e', { p: [0, 0.52, 0], r: [1.25, 0.32, 0], s: [1, 1, 0.6], k: K.metall, glow: 0.8 });
    g.add(biege(dreh([[0, 0], [0.24, 0, 0.05], [0.36, 0.24, 0.06], [0.28, 0.27, 0.03], [0.16, 0.17], [0, 0.15]], 14, { k: 1 }), (x, y, z) => [x * (1 + 0.1 * noise(z * 5, x * 5)), y * (1 + 0.25 * noise(x * 6 + 4, z * 6)), z]), '#5b4a9c', { k: K.stein, top: '#a996e8' }); return fertig(g, { stark: 0.4 });
  },
  gold: () => {
    const g = pilger(N(), ['#e07c08', '#ffc02e', '#fff3b0', '#ffe58a'], { r: [1.0, 0, 0], p: [0, 0.6, 0], s: [1, 1.2, 1] }, 0.65);
    for (const [x, y, z, s] of [[0.5, 0.8, 0.2, 0.13], [-0.46, 0.92, 0.0, 0.1]]) for (const a of [0, 1]) g.add(biege(kugel(s, 4, 4), (X, Y, Z) => [X * 0.25, Y, Z * 0.25]), '#fffbe0', { p: [x, y, z], r: [0, 0, a * Math.PI / 2], glow: 1.4 }); return fertig(g, { stark: 0.3 });
  },
};

export const parcelGeo = () => {
  const g = N(), b = C.coral; g.add(kiste(0.82, 0.6, 0.82, 0.07, { bauch: 0.03, n: 2, nx: 2 }), '#ffe2b8', { p: [0, 0.31, 0], top: '#fff8ea', k: K.stoff });
  g.add(kiste(0.2, 0.615, 0.85, 0.05, { k: 1, bauch: 0.03, n: 2 }), '#e8483f', { p: [0, 0.312, 0], top: '#ff8b76', k: K.stoff }).add(kiste(0.85, 0.615, 0.2, 0.05, { k: 1, bauch: 0.03, n: 2 }), '#e8483f', { p: [0, 0.312, 0], top: '#ff8b76', k: K.stoff });
  for (const s of [-1, 1]) g.add(strang([[0, 0.02, 0], [s * 0.16, 0.2, 0.02], [s * 0.36, 0.2, 0.03], [s * 0.34, 0.03, 0.03], [s * 0.14, 0, 0.02], [0, 0.02, 0]], 1, { profil: rr(0.05, 0.19, 0.02, 1), oben: [0, 0, 1], n: 10, ende: 'offen' }), b, { p: [0, 0.63, 0], k: K.stoff, mal: (c, x, y) => { c.lerp(F('#ffc0ac'), stufe(0.08, 0.24, y)); } })
    .add(strang([[0, 0.01, 0], [s * 0.14, 0.05, 0.16], [s * 0.2, 0.01, 0.36]], 1, { profil: rr(0.13, 0.035, 0.012, 1), oben: [0, 1, 0], n: 4 }), b, { p: [0, 0.62, 0], k: K.stoff });
  g.add(kugel(0.09, 10, 7), '#ff9a85', { p: [0, 0.67, 0], s: [1, 0.9, 1.15], k: K.stoff }); return fertig(g);
};
export const findGeo = () => { // halb vergrabene Flaschenpost im Sandhügel
  const g = N(); g.add(flaeche((u, v) => { const a = u * TAU, r = v * 1.25, h = 0.36 * (1 - v * v) ** 1.5 + 0.05 * cos(v * 15) * (1 - v) + 0.04 * noise(cos(a) * 2 + 3, sin(a) * 2 + v * 3); return [cos(a) * r * (1 + 0.04 * sin(3 * a)), h - 0.16 * v ** 3, -sin(a) * r]; }, 30, 9, { zu: true, kehr: true }), '#e6bf82', { k: K.matt, mal: (c, x, y, z, u, v) => { c.lerp(F('#ffe9bd'), stufe(0, 0.35, y)).lerp(F('#ffd45e'), 0.5 * (1 - stufe(0.1, 0.6, v))); return 0.25 * (1 - v); } });
  const M = { p: [0.06, 0.12, 0.02], r: [0.25, 0.4, -0.5] };
  g.add(dreh([[0, 0], [0.26, 0, 0.06], [0.27, 0.55, 0.16], [0.1, 0.74, 0.08], [0.095, 0.95], [0.13, 0.96, 0.02], [0.13, 1.03, 0.02], [0, 1.03]], 18), '#ffc93f', { ...M, k: K.glas, mal: (c, x, y, z) => { const p = stufe(0.12, 0.16, y) * (1 - stufe(0.56, 0.6, y)); c.lerp(F('#fff6d8'), p * 0.85).lerp(F('#ffae1e'), (1 - p) * 0.5); return 0.85; } });
  g.add(dreh([[0.075, 1.0], [0.09, 1.15, 0.03], [0, 1.16]], 12), '#a8682f', { ...M, k: K.holz, top: '#e0a468' }).add(strang([[0.25, 0.32, 0.1], [0, 0.33, 0.275], [-0.25, 0.32, 0.08]], 0.03, { n: 8, rs: 6 }), '#e8483f', { ...M, k: K.stoff });
  for (const [x, y, z, s] of [[-0.42, 0.95, 0.1, 0.15], [0.62, 0.95, 0.1, 0.11], [0.05, 1.4, 0, 0.09]]) for (const a of [0, 1]) g.add(biege(kugel(s, 4, 4), (X, Y, Z) => [X * 0.22, Y, Z * 0.22]), '#fffbe0', { p: [x, y, z], r: [0, 0, a * Math.PI / 2], glow: 1.5 });
  return fertig(g, { stark: 0.4 });
};
export const fundteile = { faecher, schale, pilger, rinde, fertig }; // Werkzeug für die Waren der äußeren Gebiete
