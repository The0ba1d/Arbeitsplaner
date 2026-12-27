// Otter Ole: ein zusammenhängendes Modell mit Knochen, dazu das Fell als Schalen.
// Koordinaten in Ruhehaltung, Füße auf y = 0, Blickrichtung +z.
import * as THREE from 'three';
import { C, K } from './geo.js';
import { clay, quality } from './gfx.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, Rig, dreh, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smax, smin, st, stab, strahl, surf } from './m-form.js';

const AX = 0.2, AY = 1.785, AZ = 0.365, AR = 0.188; // Augen
export const BONES = { // Name: [Eltern, x, y, z]
  bd: [null, 0, 0, 0], hip: ['bd', 0, 0.55, 0], brust: ['hip', 0, 0.95, 0], head: ['brust', 0, 1.36, 0], hat: ['head', 0, 2.0, -0.1], krempe: ['hat', 0, 1.95, -0.5],
  earL: ['head', 0.52, 1.82, -0.04], earR: ['head', -0.52, 1.82, -0.04], irL: ['head', AX, AY, AZ], irR: ['head', -AX, AY, AZ], liL: ['head', AX, AY, AZ], liR: ['head', -AX, AY, AZ], luL: ['head', AX, AY, AZ], luR: ['head', -AX, AY, AZ],
  brL: ['head', 0.2, 2.0, 0.4], brR: ['head', -0.2, 2.0, 0.4], mund: ['head', 0, 1.525, 0.2],
  al: ['brust', 0.34, 1.19, 0], el: ['al', 0.34, 0.94, 0], ar: ['brust', -0.34, 1.19, 0], er: ['ar', -0.34, 0.94, 0],
  ll: [null, 0.19, 0.56, 0], kl: ['ll', 0.19, 0.3, 0], lr: [null, -0.19, 0.56, 0], kr: ['lr', -0.19, 0.3, 0], sl: ['hip', 0.25, 0.72, 0], sr: ['hip', -0.25, 0.72, 0],
  t0: ['hip', 0, 0.52, -0.36], t1: ['t0', 0, 0.52, -0.6], t2: ['t1', 0, 0.52, -0.84], t3: ['t2', 0, 0.52, -1.08], t4: ['t3', 0, 0.52, -1.3],
  s0: ['brust', 0.27, 1.3, 0.05], s1: ['s0', 0.27, 1.1, 0.05], s2: ['s1', 0.27, 0.9, 0.05], s3: ['s2', 0.27, 0.72, 0.05], sv: ['brust', 0.24, 1.26, 0.27],
  pack: ['brust', 0, 0.92, -0.4], becher: ['pack', -0.36, 0.86, -0.56],
};
const side = (l, x) => l + (x < 0 ? 'R' : 'L');

// ---- Kopf
const headF = (x, y, z) => {
  const s = x; x = Math.abs(x);
  let d = ell(x, y, z, 0, 1.8, -0.03, 0.57, 0.47, 0.52);
  d = smin(d, ell(x, y, z, 0.31, 1.6, 0.08, 0.29, 0.25, 0.32), 0.2);
  d = smin(d, ell(x, y, z, 0, 1.57, 0.38, 0.27, 0.18, 0.26), 0.14);
  d = smin(d, ell(x, y, z, 0.12, 1.58, 0.545, 0.17, 0.128, 0.14), 0.05);
  d = smin(d, ell(x, y, z, 0, 1.455, 0.44, 0.15, 0.09, 0.14), 0.07);
  d = smin(d, ell(x, y, z, 0.2, 1.985, 0.35, 0.17, 0.06, 0.11), 0.1);
  d = smin(d, kapsel(x, y, z, 0.46, 1.6, 0.07, 0.655, 1.52, 0.0, 0.1, 0.03), 0.06); d = smin(d, kapsel(x, y, z, 0.4, 1.5, 0.1, 0.565, 1.35, 0.05, 0.1, 0.03), 0.06); // Backenbart
  return smax(d, 0.158 - Math.hypot(x - AX, y - AY, (z - AZ - 0.12) * 0.8), 0.05);
};
const aufKopf = (x, y, off = 0) => { const p = strahl(headF, x, y, 1.4, 0, 0, -1, 60); p[2] += off; return p; };
const FUR = F('#9a5f3e'), FURD = F('#74452c'), FURL = F('#b97a50'), MASK = F('#f8e2c1'), MASKD = F('#e6c096'), ROSE = F('#f08f7a');
const headC = (x, y, z) => {
  const ax = Math.abs(x), n = noise(x * 7 + 3, y * 7 + z * 5) * 0.05;
  let c = mix(FURD, FUR, st(1.35, 1.75, y + n)); c = mix(c, FURL, st(0.1, 0.5, z) * st(1.6, 1.95, y) * 0.6); c = mix(c, FURD, st(0.05, -0.45, z) * 0.7);
  // helle Maske: Schnauze, Kinn, Wangen bis unter die Augen
  const m = Math.min(ell(ax, y, z, 0, 1.52, 0.5, 0.31, 0.22, 0.4), ell(ax, y, z, 0.3, 1.52, 0.2, 0.25, 0.2, 0.36)) + n * 0.5; c = mix(mix(MASKD, MASK, st(1.38, 1.6, y)), c, st(-0.02, 0.05, m));
  c = mix(c, ROSE, st(0.17, 0.02, Math.hypot(ax - 0.375, (y - 1.63) * 1.2)) * st(0.1, 0.3, z) * 0.55); // Wangenrot
  c = mix(c, y < 1.45 ? MASKD : FURL, st(0.42, 0.6, ax) * st(1.75, 1.6, y) * st(-0.15, 0.0, z) * 0.85);
  return mix(c, F('#4a2a1e'), st(0.2, 0.165, Math.hypot(ax - AX, y - AY, (z - AZ) * 0.6)) * 0.55); // Lidrand
};
// ---- Mantel
const PROF = [[0.45, 0.61], [0.56, 0.57], [0.72, 0.5], [0.9, 0.435], [1.08, 0.385], [1.19, 0.32], [1.27, 0.235], [1.34, 0.2]];
const rad = y => { let i = 0; while (i < PROF.length - 2 && y > PROF[i + 1][0]) i++; const [a, b] = [PROF[i], PROF[i + 1]], p = PROF[i - 1] || a, q = PROF[i + 2] || b, h = b[0] - a[0], t = (y - a[0]) / h, m0 = (b[1] - p[1]) / (b[0] - p[0]) * h, m1 = (q[1] - a[1]) / (q[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * m1; };
const falte = (a, y) => { a -= Math.round(a / TAU) * TAU; const k = st(1.0, 0.45, y) * (1 - 0.75 * st(0.75, 0.2, Math.abs(a))), s = Math.sin(a * 6 + 0.7 + Math.sin(a * 2) * 0.8), t = Math.sin(a * 11 + 2.3); return k * (0.038 * s + 0.014 * t); };
const mantel = (a, y, off = 0) => { const r = rad(y) + falte(a, y) + off; return [Math.sin(a) * r, y + (1 - st(0.45, 0.68, y)) * 0.018 * Math.sin(a * 6 + 0.7), Math.cos(a) * r * 0.9]; };
const beinW = (x, y) => { const k = st(0.72, 0.45, y) * 0.8, l = st(-0.22, 0.22, x); return ['hip', 1 - k, 'sl', k * l, 'sr', k * (1 - l)]; };
const rumpf = (x, y) => { const t = st(0.72, 1.08, y); return t > 0 ? ['brust', t, 'hip', 1 - t] : beinW(x, y); };

// Gewichte entlang einer Kette: l = [[Koordinate, Knochen], …] aufsteigend
const kette = (l, ax, w = 0.09) => (x, y, z) => { const v = [x, y, z][ax]; let i = 0; while (i < l.length - 1 && v > (l[i][0] + l[i + 1][0]) / 2) i++; const m0 = i ? (l[i - 1][0] + l[i][0]) / 2 : -9, m1 = i < l.length - 1 ? (l[i][0] + l[i + 1][0]) / 2 : 9; const a = i ? 0.5 * st(m0 + w, m0, v) : 0, b = i < l.length - 1 ? 0.5 * st(m1 - w, m1, v) : 0; return [l[i][1], 1 - a - b, l[Math.max(0, i - 1)][1], a, l[Math.min(l.length - 1, i + 1)][1], b]; };
const schwanzP = [[0, 0.52, -0.3], [0, 0.52, -0.5], [0, 0.52, -0.8], [0, 0.52, -1.1], [0, 0.52, -1.42]], schwanzR = t => 0.205 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)), 0.62) * (1 - 0.25 * t) + 0.012;
const schwanzB = kette([[-1.36, 't4'], [-1.18, 't3'], [-0.95, 't2'], [-0.71, 't1'], [-0.46, 't0']], 2, 0.13);
const pfote = s => (x, y, z) => { let d = ell(x, y, z, s * 0.34, 0.6, 0.02, 0.098, 0.115, 0.108); for (let i = -1; i <= 1; i++) d = smin(d, kapsel(x, y, z, s * 0.34, 0.55, 0.045 + i * 0.05, s * 0.33, 0.48, 0.055 + i * 0.055, 0.042, 0.036), 0.03); return smin(d, kapsel(x, y, z, s * 0.27, 0.6, 0.07, s * 0.235, 0.54, 0.12, 0.04, 0.034), 0.035); };
const stiefel = s => (x, y, z) => { x -= s * 0.19; let d = kapsel(x, y, z, 0, 0.4, 0, 0, 0.14, 0, 0.142, 0.128); d = smin(d, ell(x * (1 - 0.1 * s * Math.sign(z)), y, z, s * 0.02, 0.12, 0.15, 0.155, 0.135, 0.24), 0.1); return smax(d, 0.045 - y, 0.03); };
const lock = (pts, r, o = {}) => seil(pts, t => r * Math.pow(Math.max(0, 1 - t), 0.75) * Math.min(1, 0.55 + t * 3), 10, 12, { sy: 0.6, ...o });
const spiegeln = f => [1, -1].forEach(f);

// ---- Hut (Südwester, Krempe vorn hochgeschlagen)
const hutAt = (a, v) => {
  const c = Math.cos(a), f = st(0.1, 0.9, c), b = st(-0.05, -0.85, c), s = 1 - f - b, W = 0.18 * f + 0.15 * s + 0.36 * b, H = 0.17 * f + 0.03 * s - 0.17 * b, w = 0.012 * Math.sin(a * 5 + 1) * (1 - f);
  const krempe = (t, u) => { const k = t * W, y = H * (f > 0.4 ? t ** 1.25 : t ** 1.5) + w * t + u, r = 0.525 + k * (1 - 0.35 * f * t); return [r, y]; };
  let r, y; if (v < 0.07) { const e = v / 0.07; r = 0.5 * Math.sin(e * Math.PI / 2); y = 0.36 * Math.cos(e * Math.PI / 2) ** 1.4; } else if (v < 0.24) [r, y] = krempe((v - 0.07) / 0.17, -0.016); else if (v < 0.34) { const q = (v - 0.24) / 0.1, p = krempe(1, 0); r = p[0] + Math.sin(q * Math.PI) * 0.02; y = p[1] - Math.cos(q * Math.PI) * 0.02; } else if (v < 0.52) [r, y] = krempe(1 - (v - 0.34) / 0.18, 0.018); else { const q = (v - 0.52) / 0.48, e = q * Math.PI / 2, naht = Math.pow(Math.abs(Math.cos(a * 3)), 18) * 0.012 * Math.sin(e * 2); r = 0.525 * Math.pow(Math.cos(e), 0.8) * (1 + 0.03 * Math.sin(e * 2)) - naht; y = 0.018 + Math.sin(e) * 0.45 - naht; }
  return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r];
};
const HK = -0.3, hutP = p => { const c = Math.cos(HK), s = Math.sin(HK); return [p[0], 1.985 + p[1] * c - p[2] * s, -0.06 + p[1] * s + p[2] * c]; };
const hutB = (x, y, z) => { const k = st(-0.5, -0.85, z) * 0.9; return ['hat', 1 - k, 'krempe', k]; };

const kontrast = coat => { const h = new THREE.Color(coat).getHSL({}).h; return { schal: h < 0.06 || h > 0.94 ? ['#2fb3a8', '#1c8a85'] : ['#f4694f', '#c9432f'], stiefel: h > 0.4 && h < 0.6 ? ['#ffc53d', '#e0951c'] : ['#23a79b', '#15736f'] }; };

function bau([coat, coatD, coatL], mit) { // mit: 'alles' | 'kopf'
  const g = new Rig(BONES), c = F(coat), cd = F(coatD), cl = F(coatL), KF = kontrast(coat), cream = F('#fff3dc'), tief = mix(cd, F('#7a4a5c'), 0.35);
  // Kopf
  g.add(merk('kopf', () => sculpt(headF, 88, 72, [0, 1.7, 0.05], 1.2)), headC, { k: K.fell, b: 'head' });
  spiegeln(s => {
    const M = { p: [s * AX, AY, AZ] };
    g.add(kugel(AR, 32, 24), (x, y, z) => mix(F('#ffffff'), F('#c5cde4'), st(0.02, 0.16, y) * 0.75 + st(-0.05, -0.17, y) * 0.25), { ...M, k: K.lack, b: 'head' });
    const kap = (w0, w1, r, nu = 40, nv = 8) => surf(nu, nv, (u, v) => { const w = lerp(w1, w0, v), a = u * TAU; return [Math.sin(a) * Math.sin(w) * r, -Math.cos(a) * Math.sin(w) * r, Math.cos(w) * r]; }), blick = { ...M, r: [0.02, s * 0.1, 0], b: side('ir', s) };
    const R = AR + 0.003, I0 = 0.74, P0 = 0.43;
    g.add(kap(0, I0, R, 48, 12), (x, y) => { const w = Math.hypot(x, y) / (Math.sin(I0) * R), a = Math.atan2(x, y); let q = mix(F('#17756f'), F('#7ff0cf'), st(0.15, -0.85, y / (Math.sin(I0) * R)) * 0.95); q = mix(q, F('#d8ffe2'), st(0.5, 0.75, w) * st(0.4, 1, -Math.cos(a)) * 0.35 * (0.7 + 0.3 * Math.sin(a * 17))); return mix(q, F('#0b2f3a'), st(0.8, 0.97, w)); }, { ...blick, k: K.lack, glow: 0.25 });
    g.add(kap(0, P0, R + 0.0015), '#101321', { ...blick, k: K.lack });
    const glanz = (x, y, w) => g.add(kap(0, w, R + 0.005, 24, 4), '#ffffff', { ...M, r: [-y, x, 0], glow: 1.2, k: K.lack, b: 'head' }); glanz(0.2, 0.3, 0.19); glanz(-0.26, -0.28, 0.1);
    // Lider mit dunkler Wimpernkante
    const lid = (o, bone, col) => { const r = AR + 0.012; g.add(surf(40, 14, (u, v) => { const e = v * Math.PI / 2, a = u * TAU, q = Math.cos(e) * r; return [Math.sin(a) * q, Math.sin(e) * r, Math.cos(a) * q]; }), col, { ...M, r: [o, 0, s * 0.16], k: K.fell, b: bone }); }, zu = mit === 'kopf' ? [-0.95, 0.75] : [0, 0]; // im Vorschaubild sind die Augen offen, sonst öffnen die Knochen
    lid(zu[0], side('li', s), (x, y) => mix(F('#6a3e29'), FURL, st(0, 0.12, y)));
    lid(Math.PI + zu[1], side('lu', s), (x, y) => mix(F('#7c4a31'), MASKD, st(0.0, 0.1, y)));
    g.add(surf(26, 8, (u, v) => { const a = (u - 0.5) * 2.7, w = v * TAU, d = 0.35 + 0.65 * Math.cos(a), r = AR + 0.012 + Math.cos(w) * 0.008 * d; return [Math.sin(a) * r, Math.sin(w) * 0.011 * d, Math.cos(a) * r]; }, { offen: true }), '#3b2018', { ...M, r: [zu[0], 0, s * 0.16], k: K.matt, b: side('li', s) });
    // Brauen, Ohren, Fellbüschel
    g.add(seil([[0.075, 1.985, 0], [0.16, 2.035, 0], [0.26, 2.025, 0], [0.34, 1.965, 0]].map(([x, y]) => { const p = aufKopf(s * x, y, 0.02); return p; }), t => 0.036 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.86, 0, 1)), 0.7), 12, 18, { sy: 0.75 }), '#5a321f', { k: K.fell, b: side('br', s) });
    const ohr = (x, y, z) => smax(ell(x, y, z, 0, 0, 0, 0.145, 0.15, 0.09), -ell(x, y, z, 0.01, 0.0, 0.09, 0.092, 0.097, 0.075), 0.025);
    g.add(merk('ohr', () => sculpt(ohr, 32, 24, [0, 0, -0.02], 0.4)), (x, y, z) => mix(mix(FURD, FUR, st(-0.1, 0.1, y)), F('#d99c7c'), st(0.105, 0.06, Math.hypot(x, y)) * st(-0.02, 0.0, z)), { p: [s * 0.59, 1.845, -0.02], r: [0, s * 0.5, s * -0.55], k: K.haut, b: side('ear', s) });
    // Schnurrhaare
    for (let i = 0; i < 3; i++) { const y = 1.62 - i * 0.035, x = 0.17 + (i % 2) * 0.035, p = aufKopf(s * x, y, -0.005); g.add(kugel(0.009, 8, 6), '#a8765a', { p, b: 'head' }).add(seil([p, [p[0] + s * 0.16, p[1] + 0.035 - i * 0.02, p[2] - 0.02], [p[0] + s * 0.36, p[1] - 0.05 - i * 0.05, p[2] - 0.14]], t => 0.006 * (1 - t * 0.7), 6, 12), '#fffaf0', { glow: 0.2, b: 'head' }); }
  });
  // Nase, Lächeln, Zunge
  g.add(merk('nase', () => sculpt((x, y, z) => smin(ell(Math.abs(x), y, z, 0.055, 0.012, 0, 0.07, 0.052, 0.058), ell(x, y, z, 0, -0.025, 0.004, 0.05, 0.045, 0.05), 0.04), 36, 26, [0, 0, 0], 0.3)), (x, y) => mix(F('#2a1719'), F('#6b4247'), st(0.0, 0.055, y)), { p: [0, 1.69, 0.65], k: K.lack, b: 'head' })
    .add(kugel(0.016, 14, 10), '#ffffff', { p: [0.035, 1.727, 0.682], s: [1.5, 0.7, 0.6], glow: 0.9, r: [-0.5, 0, 0], b: 'head' });
  { // offener, schiefer Mund: dunkle Fläche auf der Schnauze, Zunge, weiche Lippenlinie
    const m = (s, t) => { const x = s * 0.14, o = 1.515 + 0.04 * s * s, u = 1.515 - 0.08 * (1 - Math.abs(s) ** 2.4); return [x, lerp(u, o, (t + 1) / 2)]; }, fl = (h, k, y0) => flick((s, t, off) => { const [x, y] = m(s * k, t * k + y0); return aufKopf(x, y, off); }, h, 2.2, 36, 6);
    g.add(merk('mund', () => fl(0.007, 1, 0)), (x, y) => mix(F('#4a1c22'), F('#7a2c30'), st(1.5, 1.44, y)), { b: 'mund' }).add(merk('zunge', () => fl(0.013, 0.62, -0.36)), (x, y) => mix(F('#ff9d92'), F('#e8655f'), st(1.45, 1.49, y)), { b: 'mund', k: K.haut });
    g.add(merk('lippe', () => seil([-1.22, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.22].map(s => aufKopf(s * 0.14, 1.515 + 0.04 * s * s + (Math.abs(s) > 1.1 ? 0.012 : 0) + 0.012 * (1 - Math.min(1, Math.abs(s) * 2.5)), 0.004)), t => 0.0085 * Math.sin(Math.PI * clamp(0.08 + t * 0.84, 0, 1)) ** 0.5, 8, 36)), '#5a2f25', { b: 'head' }).add(merk('steg', () => seil([1.55, 1.6, 1.65].map(y => aufKopf(0, y, 0.0)), 0.008, 6, 8)), '#7a4a38', { b: 'head' });
  }
  // Hut und Stirnlocken
  [[-0.06, 2.12, 0.36, 0.06, 2.04, 0.5, 0.2, 2.075, 0.52, 0.085], [-0.1, 2.12, 0.36, -0.03, 2.0, 0.51, 0.085, 1.955, 0.545, 0.08], [-0.13, 2.1, 0.36, -0.14, 2.02, 0.47, -0.09, 1.965, 0.535, 0.065]].forEach(([a, b, d, e, f, h, i, j, k, r]) => g.add(lock([[a, b, d], [e, f, h], [i, j, k]], r, { sy: 0.75 }), (x, y, z, u, v) => mix(FURD, FURL, v), { k: K.fell, b: 'head' }));
  const hut = merk('hut', () => surf(100, 50, (u, v) => hutP(hutAt(u * TAU, v))));
  g.add(hut, (x, y, z, u, v) => { if (v < 0.24) return mix(mix(cl, cream, 0.55), cd, st(0.13, 0.06, v) * 0.7); if (v < 0.345) return cd; const a = u * TAU, naht = Math.abs(Math.cos(a * 3)) ** 40; let q = v < 0.52 ? mix(c, cl, st(0.5, 0.36, v)) : mix(c, cl, st(0.6, 0.95, v)); if (v > 0.52) q = mix(q, cd, naht * 0.5 * st(1, 0.9, v)); return mix(q, tief, st(0.035, 0, Math.abs(v - 0.52)) * 0.45); }, { k: K.lack, b: hutB });
  if (mit === 'kopf') return g.build();
  g.add(merk('hutband', () => surf(96, 12, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.527 + Math.cos(w) * 0.018; return hutP([Math.sin(a) * r * 1.05, 0.075 + Math.sin(w) * 0.045, Math.cos(a) * r]); })), (x, y, z, u, v) => mix(cd, tief, 0.25 + 0.2 * Math.sin(v * TAU)), { k: K.stoff, b: 'hat' });
  g.add(kugel(0.045, 18, 12), cd => cl, { p: hutP([0, 0.475, 0]), s: [1, 0.5, 1], k: K.lack, b: 'hat' });
  { const p = hutP([0.36, 0.1, 0.43]); for (let i = 0; i < 5; i++) g.add(kugel(0.03, 12, 8), i % 2 ? '#ffffff' : '#ffe1d0', { p: [p[0] + Math.sin((i - 2) * 0.42) * 0.045, p[1] + Math.cos((i - 2) * 0.42) * 0.045, p[2] + 0.01], r: [0, 0.65, -(i - 2) * 0.42], s: [0.55, 1.35, 0.6], k: K.stein, b: 'hat' }); } // Muschelanstecker

  // Mantel: innen hoch, Saum, außen
  g.add(merk('mantel', () => surf(120, 42, (u, v) => { const a = u * TAU; if (v < 0.1) { const y = lerp(0.66, 0.455, v / 0.1), p = mantel(a, y, -0.035); if (v < 0.005) p[0] = p[2] = 0; return p; } if (v < 0.16) { const w = (v - 0.1) / 0.06 * Math.PI, p = mantel(a, 0.45, -0.0175 - Math.cos(w) * 0.0175); p[1] -= Math.sin(w) * 0.016; return p; } return mantel(a, lerp(0.45, 1.34, (v - 0.16) / 0.84)); })), (x, y, z, u, v) => { if (v < 0.1) return mix(tief, F('#5a3f55'), 0.4); const a = (u > 0.5 ? u - 1 : u) * TAU, f = falte(a, y) / 0.05; let q = mix(mix(c, tief, 0.3), c, st(0.43, 0.7, y)); q = mix(q, cl, st(0.75, 1.15, y) * 0.8); q = mix(q, f < 0 ? tief : cl, Math.abs(f) * (f < 0 ? 0.34 : 0.3)); return mix(q, cd, st(0.012, 0.002, Math.abs(y - 0.53)) * 0.8); }, { k: K.lack, b: rumpf });
  g.add(merk('saum', () => surf(120, 8, (u, v) => { const w = v * TAU, p = mantel(u * TAU, 0.468 - Math.sin(w) * -0.028, 0.004 + Math.cos(w) * 0.012); return p; })), coatD, { k: K.lack, b: rumpf });
  const auf = (a0, a1, y0, y1, h, e, nu, nv) => flick((s, t, off) => mantel(lerp(a0, a1, (s + 1) / 2), lerp(y0, y1, (t + 1) / 2), off), h, e, nu, nv);
  g.add(merk('leiste', () => auf(-0.06, 0.17, 0.49, 1.24, 0.02, 9, 90, 6)), (x, y) => mix(mix(c, cd, 0.35), cl, st(0.4, 1.2, y) * 0.8), { k: K.lack, b: rumpf });
  for (const y of [0.63, 0.83, 1.03]) { const p = mantel(0.055, y, 0.026); g.add(rolle(0.052, 0.028, 0.012, 0.046, 28), cream2, { p, r: [Math.PI / 2 - 0.22, 0, 0], k: K.lack, b: rumpf }); spiegeln(s => g.add(kugel(0.009, 8, 6), '#b98a5a', { p: [p[0] + s * 0.014, p[1] + 0.003, p[2] + 0.012], b: rumpf })); }
  spiegeln(s => { const a = s * 0.86;
    g.add(merk('tasche' + s, () => auf(a - 0.33, a + 0.33, 0.57, 0.79, 0.034, 5, 48, 7)), (x, y) => mix(mix(c, tief, 0.25), c, st(0.56, 0.76, y)), { k: K.lack, b: rumpf });
    g.add(merk('klappe' + s, () => auf(a - 0.36, a + 0.36, 0.75, 0.84, 0.05, 4, 48, 7)), () => mix(cd, c, 0.25), { k: K.lack, b: rumpf });
    const p = mantel(a, 0.775, 0.052); g.add(kugel(0.026, 14, 10), '#fff6e2', { p, r: [0, a, 0], s: [1, 1, 0.5], k: K.lack, b: rumpf });
    // Ärmel, Aufschlag, Pfote
    const A = side('a', s).toLowerCase(), E = 'e' + A[1], arm = (x, y) => { const t = st(1.02, 0.86, y); return [E, t, A, 1 - t]; };
    g.add(merk('ärmel' + s, () => dreh([[0, 1.31], [0.075, 1.3], [0.135, 1.24], [0.158, 1.14], [0.15, 1.02], [0.148, 0.94], [0.158, 0.84], [0.165, 0.74], [0.15, 0.725], [0.1, 0.73], [0.06, 0.8]].reverse(), 40, 44, (a, v) => 1 + 0.045 * Math.sin(v * 42 + Math.sin(a) * 2.2) * st(0.35, 0.5, v) * st(0.85, 0.6, v))), (x, y) => mix(mix(c, tief, 0.22), cl, st(0.75, 1.3, y)), { p: [s * 0.34, 0, 0], r: [0, 0, 0], k: K.lack, b: arm });
    g.add(dreh([[0.12, 0.7], [0.168, 0.7], [0.182, 0.72], [0.184, 0.775], [0.172, 0.795], [0.15, 0.79]], 40, 14), coatD, { p: [s * 0.34, 0, 0], k: K.lack, b: E });
    g.add(merk('pfote' + s, () => sculpt(pfote(s), 40, 32, [s * 0.335, 0.6, 0.03], 0.35)), (x, y) => mix(FURD, FUR, st(0.5, 0.68, y)), { k: K.fell, b: E });
    // Hose und Stiefel
    const L = side('l', s).toLowerCase(), N = 'k' + L[1], bein = (x, y) => { const t = st(0.34, 0.2, y); return [N, t, L, 1 - t]; }, [sf, sd] = KF.stiefel.map(F);
    g.add(merk('stiefel' + s, () => sculpt(stiefel(s), 48, 44, [s * 0.2, 0.17, 0.05], 0.6)), (x, y, z) => mix(mix(sd, sf, st(0.06, 0.3, y)), F('#ffffff'), st(0.17, 0.25, y) * st(0.2, 0.32, z) * 0.18), { k: K.lack, b: bein });
    g.add(surf(40, 12, (u, v) => { const a = u * TAU, w = v * TAU, r = 1 + Math.cos(w) * 0.05, z = Math.cos(a); return [s * 0.2 + Math.sin(a) * 0.158 * r, 0.042 + Math.sin(w) * 0.036, 0.075 + z * (z > 0 ? 0.315 : 0.215) * r]; }), '#f6e3bd', { k: K.matt, b: N });
    g.add(stab([s * 0.19, 0.38, 0], [s * 0.19, 0.66, 0], 0.115, 0.12, 24), '#4b617c', { k: K.stoff, b: L }).add(rolle(0.158, 0.06, 0.025, 0.158, 36), () => mix(sf, F('#ffffff'), 0.35), { p: [s * 0.19, 0.42, 0], k: K.lack, b: L });
  });
  // Kragen und Schal
  g.add(merk('kragen', () => surf(80, 18, (u, v) => { const a = u * TAU, w = v * TAU, f = st(0.25, 0.75, Math.cos(a)), t = (1 - Math.cos(w)) / 2, L = 0.17 + 0.07 * f * st(0.05, 0.3, Math.abs(Math.sin(a))), r = 0.25 + t * L, d = Math.sin(w) * 0.022; return [Math.sin(a) * (r + d * 0.4), 1.335 - Math.pow(t, 1.4) * (0.1 + 0.06 * f) - d, Math.cos(a) * (r + d * 0.4) * 0.95]; })), (x, y) => mix(mix(c, F('#fff3cf'), 0.3), cd, st(1.215, 1.185, y)), { k: K.lack, b: 'brust' });
  const [sa, sb] = KF.schal.map(F), strick = (x, y, z, u, v, n = 60) => mix(sa, sb, 0.45 * (0.5 + 0.5 * Math.sin(v * n + u * 6)));
  g.add(merk('schal1', () => surf(96, 16, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.285 + 0.012 * Math.sin(a * 3), k = 0.088 + 0.012 * Math.sin(a * 5 + 1); return [Math.sin(a) * (r + Math.cos(w) * k), 1.325 + Math.cos(a - 0.5) * -0.035 + Math.sin(w) * k * 0.9, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => mix(sa, sb, 0.4 * (0.5 + 0.5 * Math.sin(u * 190 + v * 8)) + 0.35 * st(1.3, 1.23, y)), { k: K.stoff, b: 'brust' });
  g.add(merk('schal2', () => surf(96, 16, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.305, k = 0.07 + 0.012 * Math.sin(a * 4); return [Math.sin(a) * (r + Math.cos(w) * k), 1.375 + Math.cos(a - 0.9) * 0.045 + Math.sin(w) * k, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => mix(sa, sb, 0.4 * (0.5 + 0.5 * Math.sin(u * 190 - v * 8))), { k: K.stoff, b: 'brust' });
  g.add(kis(0.17, 0.15, 0.13, 0.06, 0.12), () => mix(sa, sb, 0.15), { p: [0.27, 1.285, 0.27], r: [0.1, 0.75, 0.3], k: K.stoff, b: 'brust' });
  const band = (L, B, wob) => { const h = kis(B, L, 0.045, 0.022, 0, 14), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L + 0.5; p.setX(i, p.getX(i) * lerp(1.12, 0.62, y * y)); p.setZ(i, p.getZ(i) + Math.sin(y * 9 + p.getX(i) * 14) * wob); } h.computeVertexNormals(); return h; };
  const ende = (L, x, y, z, b, r, B) => { const col = (px, py) => { const t = 0.5 - py / L; return t > 0.72 && t < 0.79 || t > 0.85 && t < 0.92 ? cream : mix(sa, sb, 0.35 * (0.5 + 0.5 * Math.sin(px * 130)) + 0.2 * (1 - t)); }; g.add(band(L, B, 0.006), col, { p: [x, y - L / 2, z], r, k: K.stoff, b }); for (let i = -3; i <= 3; i++) g.add(kis(0.02, 0.07, 0.02, 0.009, 0, 3), () => sb, { p: [x + i * B * 0.155, y - L - 0.025, z], r, k: K.stoff, b }); };
  ende(0.3, 0.27, 1.27, 0.36, 'sv', [-0.12, 0, 0], 0.15);
  ende(0.66, 0.27, 1.33, 0.05, kette([[0.76, 's3'], [0.9, 's2'], [1.06, 's1'], [1.24, 's0']], 1, 0.08), [0, 0, 0], 0.18);
  // Schwanz
  g.add(merk('schwanz', () => seil(schwanzP, schwanzR, 28, 44)), (x, y, z) => mix(mix(FURD, FUR, st(0.35, 0.62, y)), mix(MASKD, FUR, 0.25), st(0.5, 0.36, y) * 0.55), { k: K.fell, b: schwanzB });
  // Rucksack mit Riemen, Schlafrolle, Taschen, Becher, Karte
  const LE = '#c27a45', LD = '#8d4f2b', LL = '#e3a469', P = 'pack', X = (geo, col, o) => g.add(geo, col, { b: P, k: K.stoff, ...o }), gr = (a, b, h) => (x, y) => mix(F(a), F(b), st(-h, h, y));
  X(kis(0.68, 0.66, 0.36, 0.15, 0.14, 12), gr(LD, LE, 0.36), { p: [0, 0.94, -0.56] }).add(kis(0.71, 0.32, 0.4, 0.13, 0.14, 12), gr(LE, LL, 0.2), { p: [0, 1.18, -0.565], k: K.stoff, b: P });
  X(kis(0.44, 0.28, 0.16, 0.07, 0.16), gr(LD, LL, 0.2), { p: [0, 0.82, -0.75] }); X(kis(0.46, 0.1, 0.18, 0.045, 0.1), LD, { p: [0, 0.94, -0.75] });
  spiegeln(s => { X(kis(0.14, 0.32, 0.24, 0.065, 0.16), gr(LD, LE, 0.2), { p: [s * 0.37, 0.84, -0.56] }); X(kis(0.16, 0.08, 0.26, 0.035, 0.1), LD, { p: [s * 0.37, 0.98, -0.56] });
    X(kis(0.06, 0.4, 0.035, 0.015, 0), LD, { p: [s * 0.2, 1.02, -0.785], r: [0.05, 0, 0] }); X(kis(0.085, 0.07, 0.03, 0.014, 0), C.brass, { p: [s * 0.2, 0.99, -0.81], k: K.metall });
    X(merk('riemen' + s, () => seil([[s * 0.24, 1.18, -0.42], [s * 0.235, 1.31, -0.2], [s * 0.235, 1.31, 0.02], ...[[0.74, 1.2], [0.72, 1.08], [0.8, 0.95], [1.1, 0.86], [1.6, 0.82], [2.1, 0.8]].map(([a, y]) => mantel(s * a, y, 0.022)), [s * 0.28, 0.78, -0.45]], 0.038, 12, 48, { sx: 1.35, sy: 0.7 })), LD, { b: (x, y, z) => { const t = st(-0.18, -0.42, z); return ['brust', 1 - t, P, t]; } });
    X(rolle(0.03, 0.09, 0.012), LL, { p: [s * 0.22, 1.32, -0.5], k: K.stoff }); });
  const spirale = (x, y, z) => { const r = Math.hypot(y, z) / 0.145, a = Math.atan2(y, z); return Math.abs(x) > 0.36 ? mix(F('#f3e2bf'), F('#1b7f7c'), st(0.35, 0.5, Math.abs(((r * 3 - a / TAU) % 1 + 1) % 1 - 0.5))) : mix(F('#1f908b'), F('#4cc9b8'), st(-0.12, 0.14, y)); };
  X(form2(dreh([[0, -0.385], [0.1, -0.385], [0.135, -0.37], [0.15, -0.33], [0.147, -0.1], [0.147, 0.1], [0.15, 0.33], [0.135, 0.37], [0.1, 0.385], [0, 0.385]], 40, 40)), spirale, { p: [0, 1.475, -0.52] });
  spiegeln(s => X(reif(0.152, 0.021, TAU, 40, 8), LD, { p: [s * 0.2, 1.475, -0.52], r: [0, Math.PI / 2, 0] }));
  X(seil([[0.3, 0.7, -0.75], [0.335, 1.1, -0.74], [0.36, 1.42, -0.7]], 0.045, 16, 10), '#fdf0d2', { k: K.matt }); X(reif(0.047, 0.012, TAU, 20, 8), C.coral, { p: [0.338, 1.12, -0.738], r: [Math.PI / 2 - 0.1, 0, 0] });
  X(rolle(0.07, 0.11, 0.015, 0.075, 28), '#eaf6f2', { p: [-0.42, 0.72, -0.6], k: K.lack, b: 'becher' }); X(rolle(0.077, 0.016, 0.007, 0.077, 28), C.navy, { p: [-0.42, 0.775, -0.6], k: K.lack, b: 'becher' }); X(reif(0.036, 0.01, TAU, 20, 8), '#eaf6f2', { p: [-0.42, 0.72, -0.685], r: [0, Math.PI / 2, 0], k: K.lack, b: 'becher' }); X(reif(0.03, 0.008, TAU, 16, 6), C.brass, { p: [-0.4, 0.81, -0.6], k: K.metall, b: 'becher' });
  return g.build();
}
const cream2 = '#fff3dc';
const form2 = g => { g.rotateZ(Math.PI / 2); return g; };

// ---- Schalen-Fell: Kopfhaut, Schwanz, Pfoten mit Länge je Punkt
function fellGeo() {
  const g = new Rig(BONES), len = [], uvs = [];
  const add = (geo, col, b, f) => { g.add(geo, col, { k: K.fell, b }); const h = geo.toNonIndexed(), p = h.attributes.position, t = h.attributes.uv; for (let i = 0; i < p.count; i++) { const [l, U, V] = f(p.getX(i), p.getY(i), p.getZ(i), t.getX(i), t.getY(i)); len.push(l); uvs.push(U, V); } };
  add(sculpt(headF, 64, 50, [0, 1.7, 0.05], 1.2), headC, 'head', (x, y, z, u, v) => {
    const ax = Math.abs(x), auge = st(0.19, 0.29, Math.hypot(ax - AX, y - AY)) + st(0.36, 0.2, z), nase = st(0.09, 0.2, Math.hypot(x, y - 1.67)) + st(0.55, 0.45, z), mund = st(0.05, 0.12, Math.hypot(Math.max(0, ax - 0.11), y - 1.5)) + st(0.42, 0.3, z);
    const l = (0.02 + 0.04 * st(0.25, 0.5, ax) * st(1.95, 1.6, y) + 0.018 * st(0.2, -0.3, z)) * Math.min(1, auge) * Math.min(1, nase) * Math.min(1, mund) * st(2.16, 2.02, y - Math.min(0, z) * 0.55); return [l, (u > 0.5 ? u - 1 : u) * TAU * Math.sin(v * Math.PI) * 0.56, v * Math.PI * 0.52];
  });
  add(seil(schwanzP, schwanzR, 20, 30), (x, y, z) => mix(mix(FURD, FUR, st(0.35, 0.62, y)), mix(MASKD, FUR, 0.25), st(0.5, 0.36, y) * 0.55), schwanzB, (x, y, z, u, v) => [0.06 * st(0, 0.15, v), (u > 0.5 ? u - 1 : u) * TAU * 0.19, v * 1.12]);
  spiegeln(s => add(sculpt(pfote(s), 26, 20, [s * 0.335, 0.6, 0.03], 0.35), (x, y) => mix(FURD, FUR, st(0.5, 0.68, y)), s > 0 ? 'el' : 'er', (x, y, z, u, v) => [0.014 * st(0.5, 0.56, y), (u > 0.5 ? u - 1 : u) * TAU * 0.1 * Math.sin(v * Math.PI), v * 0.36]));
  const o = g.build(); o.setAttribute('fell', new THREE.Float32BufferAttribute(len, 1)); o.setAttribute('fellUv', new THREE.Float32BufferAttribute(uvs, 2)); return o;
}
const oleFell = () => merk('fell', fellGeo);
export const oleKoerper = coat => merk('ole' + coat, () => bau(coat, 'alles'));

const GELB = [C.yellow, C.yellowD, '#ffd766'];
// Fertiges Kopfmodell für Vorschaubilder; im Spiel benutzt die Figur oleKoerper mit Knochen
export function otter(coat = GELB) { return { get head() { return merk('kopfbild' + coat, () => bau(coat, 'kopf')); }, get body() { return oleKoerper(coat); } }; }

// ---- Fellmaterial: gleiches Material wie alles andere, dazu Schalen, die nach außen dünner werden
const uN = { value: 14 };
const fellMat = () => merk('fellmat', () => {
  const m = clay(0, { alphaToCoverage: true }), alt = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    alt(s, r); s.uniforms.uN = uN;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fell;attribute vec2 fellUv;uniform float uN;varying vec4 vFell;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{float h=(float(gl_InstanceID)+1.)/uN;vFell=vec4(fellUv*58.,h,fell);transformed+=(normal+vec3(0.,-.7,-.3)*h)*fell*h;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFell;float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 c=floor(vFell.xy),f=fract(vFell.xy)-.5,b=floor(vFell.xy*.22);float a=fh(c),w=fwidth(vFell.x)+fwidth(vFell.y);f+=(vec2(a,fh(c+17.))-.5)*.45;
      float L=.45+.55*a*(.55+.45*fh(b)),R=.66*sqrt(max(0.,1.-vFell.z/L)),k=clamp((R-length(f))/max(w*.7,.05)+.5,0.,1.);k=mix(k,.75*max(0.,1.-vFell.z*1.35),smoothstep(.8,2.2,w));
      if(vFell.w<.004||k<.12)discard;diffuseColor.a=k;diffuseColor.rgb*=mix(.7,1.16,vFell.z)*(.9+.2*a);}`);
  };
  m.customProgramCacheKey = () => 'clay-fell'; return m;
});
// Ole als Szenenobjekt: Gruppe, Knochen nach Namen, Körper und Fell
export function oleFigur(coat) {
  const pl = new THREE.Group(), o = {}, list = [];
  for (const k in BONES) { const [e, x, y, z] = BONES[k], b = o[k] = new THREE.Bone(), p = e ? BONES[e] : [0, 0, 0, 0]; b.position.set(x - p[1], y - p[2], z - p[3]); b.userData.p = b.position.clone(); (e ? o[e] : pl).add(b); list.push(b); }
  pl.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), mesh = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2.4); pl.add(m); m.bind(sk, new THREE.Matrix4()); return m; };
  const leer = new THREE.BufferGeometry(), body = mesh(leer, clay()), fell = mesh(leer, fellMat()); body.castShadow = body.receiveShadow = fell.receiveShadow = true;
  // Geometrie passend zur Qualitätsstufe, erst beim ersten Bild gebaut. Fell gibt es ab Stufe 2
  const stufe = () => {
    body.geometry = oleKoerper(coat); fell.visible = quality.level > 1; if (!fell.visible) return;
    fell.geometry = merk('fellschalen', () => { const g = new THREE.InstancedBufferGeometry(); g.copy(oleFell()); return g; }); uN.value = fell.geometry.instanceCount = quality.level > 2 ? 22 : 12;
  };
  return { pl, o, body, fell, stufe };
}
