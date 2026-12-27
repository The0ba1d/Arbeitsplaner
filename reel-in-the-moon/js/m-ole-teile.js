// Bausteine, aus denen Fine, Pelle, Mika, Rosa und Knut entstehen: Kopfnetz, Mund, Ohren, Hauben, Halstücher, Knöpfe, Schwänze.
import { K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smax, smin, st, strahl, surf, flick } from './m-form.js';
import { rumpf, spiegeln } from './m-ole-basis.js';

const grad = f => (x, y, z) => { const e = 0.004; return [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]; };
// Kopf rundum abgetastet, vorn im Gesicht k-mal dichter
const KM = [0, 1.7, 0.05];
const richt = (u, v, k) => { const a = (u - k * Math.sin(TAU * u) / TAU) * TAU, b = v * Math.PI; return [Math.sin(b) * Math.sin(a), -Math.cos(b), Math.sin(b) * Math.cos(a), a, b]; };
export const kopfnetz = (f, nu, nv, k = 0.35, R = 1.2) => surf(nu, nv, (u, v) => { const [x, y, z] = richt(u, v, k); return strahl(f, KM[0] + x * R, KM[1] + y * R, KM[2] + z * R, -x, -y, -z, 60); }, { norm: grad(f) });
export const augenhoehle = (d, x, y, z, A) => smax(d, A.r * 0.84 - Math.hypot(x - A.x, y - A.y, (z - A.z - 0.12) * 0.8), 0.05);
// Punkt auf dem Gesicht, von vorn gesehen
export const auf = f => (x, y, off = 0) => { const p = strahl(f, x, y, 1.5, 0, 0, -1, 90); p[2] += off; return p; };
// Augen, Brauen und Mund sitzen je Kopf woanders: passende Ruhelage der Knochen
export const gesicht = (A, br, mund, ohr, mehr = {}) => { const o = { mund: ['head', ...mund], ...mehr }; for (const [k, s] of [['L', 1], ['R', -1]]) { for (const l of ['ir', 'li', 'lu']) o[l + k] = ['head', s * A.x, A.y, A.z]; o['br' + k] = ['head', s * br[0], br[1], br[2]]; o['ear' + k] = ['head', s * ohr[0], ohr[1], ohr[2]]; } return o; };
export const lidrand = (c, x, y, z, A, col, k = 0.55) => mix(c, F(col), st(A.r + 0.014, A.r - 0.022, Math.hypot(Math.abs(x) - A.x, y - A.y, (z - A.z) * 0.6)) * k);
export const braue = (g, s, a, pts, r, col) => g.add(seil(pts.map(([x, y]) => a(s * x, y, 0.018)), t => r * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.86, 0, 1)), 0.7), 12, 18, { sy: 0.75 }), col, { k: K.fell, b: s < 0 ? 'brR' : 'brL' });

// Offener Mund: dunkle Fläche, Zunge, Lippenlinie. b halbe Breite, y Mitte, h Öffnung, u Schwung der Winkel, w Zipfel in der Mitte, n Unterkante der Nase
export function mund(g, id, a, { b = 0.14, y = 1.515, h = 0.08, u = 0.04, w = 0.012, n = 1.65, lippe = '#4a2a22' }) {
  const fl = (o, k, y0) => flick((s, t, off) => { s *= k; t = t * k + y0; return a(s * b, lerp(y - h * (1 - Math.abs(s) ** 2.4), y + u * s * s, (t + 1) / 2), off); }, o, 2.2, 36, 6);
  g.add(merk('mund ' + id, () => fl(0.007, 1, 0)), (x, q) => mix(F('#4a1c22'), F('#7a2c30'), st(y - 0.015, y - 0.075, q)), { b: 'mund' }).add(merk('zunge ' + id, () => fl(0.013, 0.62, -0.36)), (x, q) => mix(F('#ff9d92'), F('#e8655f'), st(y - 0.065, y - 0.025, q)), { b: 'mund', k: K.haut });
  g.add(merk('lippe ' + id, () => seil([-1.22, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.22].map(s => a(s * b, y + u * s * s + (Math.abs(s) > 1.1 ? 0.012 : 0) + w * (1 - Math.min(1, Math.abs(s) * 2.5)), 0.004)), t => 0.0085 * Math.sin(Math.PI * clamp(0.08 + t * 0.84, 0, 1)) ** 0.5, 8, 40)), lippe, { b: 'head' });
  if (n > y + 0.03) g.add(merk('steg ' + id, () => seil([y + w, (y + n) / 2, n].map(q => a(0, q, 0)), 0.008, 6, 8)), lippe, { b: 'head' });
}
export const schnurr = (g, s, a, { x = 0.17, y = 1.62, n = 3, l = 0.36, col = '#fffaf0', punkt = '#a8765a', r = 0.006, ab = 0.05 }) => { for (let i = 0; i < n; i++) { const p = a(s * (x + (i % 2) * 0.03), y - i * 0.035, -0.005); g.add(kugel(0.009, 8, 6), punkt, { p, b: 'head' }).add(seil([p, [p[0] + s * l * 0.45, p[1] + 0.035 - i * 0.02, p[2] - 0.02], [p[0] + s * l, p[1] - ab - i * 0.05, p[2] - 0.14]], t => r * (1 - t * 0.7), 6, 12), col, { glow: 0.2, b: 'head' }); } };
export const nase = (g, id, b, h, p, [u, o], glanz = 1) => { g.add(merk('nase ' + id, () => sculpt((x, y, z) => { x = Math.abs(x); const q = kapsel(x, y, z, 0, 0.01, 0, b * 0.55, 0.014, 0, h, h * 0.8), r = kapsel(x, y, z, 0, 0, 0, 0, -h * 0.75, 0.004, h * 0.7, h * 0.45); return smin(q, r, 0.02); }, 36, 26, [0, 0, 0], 0.3)), (x, y) => mix(F(u), F(o), st(0, h, y)), { p, k: K.lack, b: 'head' }); if (glanz) g.add(kugel(0.014, 14, 10), '#ffffff', { p: [p[0] + b * 0.4, p[1] + h * 0.85, p[2] + h * 0.55], s: [1.5, 0.7, 0.6], r: [-0.5, 0, 0], glow: 0.9, b: 'head' }); };
// Spitzes Ohr mit Mulde: Höhe h, Fuß r0, Spitze r1, Neigung nach außen bi
export const spitzohr = (h, r0, r1, bi = 0, tiefe = 1.7) => { const f = (x, y, z) => { const q = clamp(y / h, 0, 1.1); x -= bi * q * q; z += 0.05 * q * q; return smax(kapsel(x, y, z * tiefe, 0, 0, 0, 0, h, 0, r0, r1), -kapsel(x, y, (z - r0 * 0.72) * tiefe, 0, -0.02, 0, 0, h * 0.8, 0, r0 * 0.92, r1 * 0.6), 0.03) / tiefe; }; return surf(40, 32, (u, v) => { const a = u * TAU, b = v * Math.PI, dx = Math.sin(b) * Math.sin(a), dy = -Math.cos(b), dz = Math.sin(b) * Math.cos(a), c = [bi * 0.12, h * 0.36, -r0 * 0.3]; return strahl(f, c[0] + dx * 0.9, c[1] + dy * 0.9, c[2] + dz * 0.9, -dx, -dy, -dz, 90); }, { norm: grad(f) }); };

// Haube, die dem Kopf überall mit Abstand folgt. rand(a) Winkel der Kante vom Scheitel aus, off(a, t) Abstand, t = 0 Kante … 1 Scheitel
const HM = [0, 1.75, -0.02];
export const haubeP = (f, a, w, off) => { const x = Math.sin(w) * Math.sin(a), y = Math.cos(w), z = Math.sin(w) * Math.cos(a); return strahl((p, q, r) => f(p, q, r) - off, HM[0] + x, HM[1] + y, HM[2] + z, -x, -y, -z, 40); };
export const haube = (f, rand, off, nu = 110, nv = 34) => surf(nu, nv, (u, v) => { const a = u * TAU, r = rand(a); if (v < 0.12) { const q = v / 0.12, o = off(a, 0); return haubeP(f, a, r + Math.sin(q * Math.PI) * 0.035, lerp(-0.02, o, q)); } const t = (v - 0.12) / 0.88; return haubeP(f, a, r * (1 - t), off(a, t)); });
export const haubeT = v => Math.max(0, (v - 0.12) / 0.88);
// Wulst entlang der Kante
export const kante = (f, rand, off, r, nv = 90, nu = 10) => surf(nu, nv, (u, v) => { const a = v * TAU, w = u * TAU, R = typeof r === 'function' ? r(a, w) : r, p = haubeP(f, a, rand(a) - Math.cos(w) * R * 1.9, off + Math.sin(w) * R); return p; }, { flip: false });

// ---- Kleidung
export const knebel = (X, b) => { for (const y of [0.63, 0.83, 1.03]) { const p = X.mantel(0.055, y, 0.04), z = p[2]; X.g.add(seil([[-0.075, 0, 0], [0, 0, 0.008], [0.075, 0, 0]], t => 0.024 * (0.72 + 0.4 * Math.sin(Math.PI * t)), 12, 12), (x) => mix(F('#8a5a33'), F('#d9a768'), 0.5 + 0.5 * Math.sin(x * 60)), { p, r: [0, 0, 0.12], k: K.holz, b }); spiegeln(s => X.g.add(seil([[0, 0.018, 0.012], [s * 0.09, 0.022, 0], [s * 0.15, 0.002, -0.016], [s * 0.09, -0.02, 0], [0, -0.014, 0.012]], 0.0105, 7, 22), '#f3e2bf', { p, k: K.stoff, b })); } };
export const doppelreihe = (X, b) => { for (const y of [0.62, 0.8, 0.98]) spiegeln(s => { const a = 0.055 + s * (0.17 + (y - 0.62) * 0.12), p = X.mantel(a, y, 0.022); X.g.add(rolle(0.044, 0.026, 0.011, 0.038, 26), '#e9b24c', { p, r: [Math.PI / 2 - 0.22, 0, -a], k: K.metall, b }).add(kugel(0.017, 12, 8), '#ffe09a', { p: [p[0] + Math.sin(a) * 0.012, p[1], p[2] + 0.012], k: K.metall, b }); }); };
// Halstuch: zwei weiche Lagen, Zipfel auf der Brust, Knoten. col(t, q) Farbe quer und längs
export function halstuch(X, id, col) {
  const { g } = X, o = { k: K.stoff, b: 'brust' };
  g.add(merk('tuch1', () => surf(90, 14, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.3, k = 0.08 + 0.01 * Math.sin(a * 6 + 1); return [Math.sin(a) * (r + Math.cos(w) * k), 1.335 + Math.cos(a) * -0.03 + Math.sin(w) * k * 0.95, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => col(v * 2 + 0.12 * Math.sin(u * TAU * 3), u * 14), o);
  g.add(merk('tuch2', () => surf(90, 14, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.315, k = 0.055 + 0.01 * Math.sin(a * 5); return [Math.sin(a) * (r + Math.cos(w) * k), 1.405 + Math.cos(a) * -0.03 + Math.sin(w) * k, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => col(v * 2 + 0.5, u * 14 + 3), o);
  g.add(merk('tuchz', () => flick((s, t, off) => { const q = (t + 1) / 2, b = 0.72 * q ** 0.8 + 0.05; const p = X.mantel(s * b, lerp(0.96, 1.29, q), 0.075 + 0.05 * q + off + 0.012 * Math.sin(s * 7) * q); return p; }, 0.022, 4, 60, 9)), (x, y) => col((y - 0.96) * 6, x * 9), o);
  g.add(kis(0.13, 0.12, 0.1, 0.045, 0.14), () => col(0.5, 0.1), { p: [0, 1.25, 0.4], r: [-0.2, 0, 0.1], ...o });
  spiegeln(s => g.add(seil([[0, 0, 0], [s * 0.07, -0.03, 0.03], [s * 0.13, -0.11, 0.02], [s * 0.15, -0.17, 0.01]], t => 0.032 + 0.02 * Math.sin(Math.PI * t), 12, 16, { sy: 0.45 }), (x, y) => col(y * -8, x * 9), { p: [0, 1.25, 0.42], ...o, b: s > 0 ? 'sv' : 'brust' }));
}

// ---- Fell
const bogen = u => (u > 0.5 ? u - 1 : u) * TAU;
// Kopfhaut für das Schalenfell: len(x, y, z) Länge vor dem Ausblenden an Augen, Nase und Mund
export const fellkopf = (add, f, col, A, N, len, nu = 64, nv = 50, k = 0.35, R = 1.2) => add(kopfnetz(f, nu, nv, k, R), col, 'head', (x, y, z, u, v) => {
  const ax = Math.abs(x), a = richt(u, v, k)[3], auge = st(A.r, A.r + 0.1, Math.hypot(ax - A.x, y - A.y)) + st(A.z, A.z - 0.16, z), nas = st(N.r, N.r + 0.1, Math.hypot(x, y - N.y, (z - N.z) * 0.8)), mu = st(0.04, 0.11, Math.hypot(Math.max(0, ax - N.b), y - N.m)) + st(N.z - 0.2, N.z - 0.36, z);
  return [len(x, y, z) * Math.min(1, auge) * nas * Math.min(1, mu), (a > Math.PI ? a - TAU : a) * Math.sin(v * Math.PI) * 0.56, v * Math.PI * 0.52];
});
export const fellseil = (add, P, R, col, b, l, um, lang, nu = 20, nv = 30) => add(seil(P, R, nu, nv), col, b, (x, y, z, u, v) => [l(v), bogen(u) * um, v * lang]);
export const fellhand = (add, f, col, l = 0.014, c = 0.335) => spiegeln(s => add(sculpt(f(s), 26, 20, [s * c, 0.6, 0.03], 0.35), col, s > 0 ? 'el' : 'er', (x, y, z, u, v) => [l * st(0.5, 0.56, y), bogen(u) * 0.1 * Math.sin(v * Math.PI), v * 0.36]));
export const hand = (id, f, col, k = K.fell) => ({ g }, s, E) => g.add(merk('hand ' + id + s, () => sculpt(f(s), 40, 32, [s * 0.335, 0.6, 0.03], 0.35)), col, { k, b: E });
export const gr = (a, b, y0, y1) => (x, y) => mix(F(a), F(b), st(y0, y1, y));
export const fleck = (x, y, z, n = 1) => noise(x * 7 * n + 3, y * 7 * n + z * 5 * n);
export { rumpf };
