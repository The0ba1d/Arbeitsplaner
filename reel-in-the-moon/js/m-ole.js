// Die Spielfiguren als Szenenobjekte, dazu Otter Ole selbst. Gemeinsames steht in m-ole-basis.js, die anderen fünf in eigenen Dateien.
// Koordinaten in Ruhehaltung, Füße auf y = 0, Blickrichtung +z.
import * as THREE from 'three';
import { C, K } from './geo.js';
import { clay, quality } from './gfx.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, dreh, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smax, smin, st, strahl, surf } from './m-form.js';
import { AR, AX, AY, AZ, BONES, auge, fellBau, fellMat, kette, lock, pfote, riemen, rumpfteil, side, spiegeln, uN, werkbank } from './m-ole-basis.js';
import { FINE } from './m-ole-fine.js';
import { PELLE } from './m-ole-pelle.js';
import { MIKA } from './m-ole-mika.js';
import { ROSA } from './m-ole-rosa.js';
import { KNUT } from './m-ole-knut.js';

// ---- Oles Kopf
const headF = (x, y, z) => {
  x = Math.abs(x);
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
const schwanzP = [[0, 0.52, -0.3], [0, 0.52, -0.5], [0, 0.52, -0.8], [0, 0.52, -1.1], [0, 0.52, -1.42]], schwanzR = t => 0.205 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)), 0.62) * (1 - 0.25 * t) + 0.012;
const schwanzB = kette([[-1.36, 't4'], [-1.18, 't3'], [-0.95, 't2'], [-0.71, 't1'], [-0.46, 't0']], 2, 0.13);

// ---- Hut (Südwester, Krempe vorn hochgeschlagen)
const hutAt = (a, v) => {
  const c = Math.cos(a), f = st(0.1, 0.9, c), b = st(-0.05, -0.85, c), s = 1 - f - b, W = 0.18 * f + 0.15 * s + 0.36 * b, H = 0.17 * f + 0.03 * s - 0.17 * b, w = 0.012 * Math.sin(a * 5 + 1) * (1 - f);
  const krempe = (t, u) => { const k = t * W, y = H * (f > 0.4 ? t ** 1.25 : t ** 1.5) + w * t + u, r = 0.525 + k * (1 - 0.35 * f * t); return [r, y]; };
  let r, y; if (v < 0.07) { const e = v / 0.07; r = 0.5 * Math.sin(e * Math.PI / 2); y = 0.36 * Math.cos(e * Math.PI / 2) ** 1.4; } else if (v < 0.24) [r, y] = krempe((v - 0.07) / 0.17, -0.016); else if (v < 0.34) { const q = (v - 0.24) / 0.1, p = krempe(1, 0); r = p[0] + Math.sin(q * Math.PI) * 0.02; y = p[1] - Math.cos(q * Math.PI) * 0.02; } else if (v < 0.52) [r, y] = krempe(1 - (v - 0.34) / 0.18, 0.018); else { const q = (v - 0.52) / 0.48, e = q * Math.PI / 2, naht = Math.pow(Math.abs(Math.cos(a * 3)), 18) * 0.012 * Math.sin(e * 2); r = 0.525 * Math.pow(Math.cos(e), 0.8) * (1 + 0.03 * Math.sin(e * 2)) - naht; y = 0.018 + Math.sin(e) * 0.45 - naht; }
  return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r];
};
const HK = -0.3, hutP = p => { const c = Math.cos(HK), s = Math.sin(HK); return [p[0], 1.985 + p[1] * c - p[2] * s, -0.06 + p[1] * s + p[2] * c]; };
const hutB = (x, y, z) => { const k = st(-0.5, -0.85, z) * 0.9; return ['hat', 1 - k, 'krempe', k]; };

const OLE = {
  auge: { x: AX, y: AY, z: AZ, r: AR, lid: ['#6a3e29', '#b97a50', '#7c4a31', '#e6c096'] },
  kopf(X) {
    const { g, c, cd, cl, cream, tief } = X;
    g.add(merk('kopf', () => sculpt(headF, 88, 72, [0, 1.7, 0.05], 1.2)), headC, { k: K.fell, b: 'head' });
    spiegeln(s => {
      auge(X, s, OLE.auge);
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
  },
  hut({ g, cd, cl, tief }) {
    g.add(merk('hutband', () => surf(96, 12, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.527 + Math.cos(w) * 0.018; return hutP([Math.sin(a) * r * 1.05, 0.075 + Math.sin(w) * 0.045, Math.cos(a) * r]); })), (x, y, z, u, v) => mix(cd, tief, 0.25 + 0.2 * Math.sin(v * TAU)), { k: K.stoff, b: 'hat' });
    g.add(kugel(0.045, 18, 12), cd => cl, { p: hutP([0, 0.475, 0]), s: [1, 0.5, 1], k: K.lack, b: 'hat' });
    { const p = hutP([0.36, 0.1, 0.43]); for (let i = 0; i < 5; i++) g.add(kugel(0.03, 12, 8), i % 2 ? '#ffffff' : '#ffe1d0', { p: [p[0] + Math.sin((i - 2) * 0.42) * 0.045, p[1] + Math.cos((i - 2) * 0.42) * 0.045, p[2] + 0.01], r: [0, 0.65, -(i - 2) * 0.42], s: [0.55, 1.35, 0.6], k: K.stein, b: 'hat' }); } // Muschelanstecker
  },
  hand({ g }, s, E) { g.add(merk('pfote' + s, () => sculpt(pfote(s), 40, 32, [s * 0.335, 0.6, 0.03], 0.35)), (x, y) => mix(FURD, FUR, st(0.5, 0.68, y)), { k: K.fell, b: E }); },
  schwanz({ g }) { g.add(merk('schwanz', () => seil(schwanzP, schwanzR, 28, 44)), (x, y, z) => mix(mix(FURD, FUR, st(0.35, 0.62, y)), mix(MASKD, FUR, 0.25), st(0.5, 0.36, y) * 0.55), { k: K.fell, b: schwanzB }); },
  gepaeck(W) { // Rucksack mit Riemen, Schlafrolle, Taschen, Becher, Karte
    const LE = '#c27a45', LD = '#8d4f2b', LL = '#e3a469', P = 'pack', { g } = W, X = (geo, col, o) => g.add(geo, col, { b: P, k: K.stoff, ...o }), gr = (a, b, h) => (x, y) => mix(F(a), F(b), st(-h, h, y));
    X(kis(0.68, 0.66, 0.36, 0.15, 0.14, 12), gr(LD, LE, 0.36), { p: [0, 0.94, -0.56] }).add(kis(0.71, 0.32, 0.4, 0.13, 0.14, 12), gr(LE, LL, 0.2), { p: [0, 1.18, -0.565], k: K.stoff, b: P });
    X(kis(0.44, 0.28, 0.16, 0.07, 0.16), gr(LD, LL, 0.2), { p: [0, 0.82, -0.75] }); X(kis(0.46, 0.1, 0.18, 0.045, 0.1), LD, { p: [0, 0.94, -0.75] });
    spiegeln(s => { X(kis(0.14, 0.32, 0.24, 0.065, 0.16), gr(LD, LE, 0.2), { p: [s * 0.37, 0.84, -0.56] }); X(kis(0.16, 0.08, 0.26, 0.035, 0.1), LD, { p: [s * 0.37, 0.98, -0.56] });
      X(kis(0.06, 0.4, 0.035, 0.015, 0), LD, { p: [s * 0.2, 1.02, -0.785], r: [0.05, 0, 0] }); X(kis(0.085, 0.07, 0.03, 0.014, 0), C.brass, { p: [s * 0.2, 0.99, -0.81], k: K.metall });
      riemen(W, s, LD);
      X(rolle(0.03, 0.09, 0.012), LL, { p: [s * 0.22, 1.32, -0.5], k: K.stoff }); });
    const spirale = (x, y, z) => { const r = Math.hypot(y, z) / 0.145, a = Math.atan2(y, z); return Math.abs(x) > 0.36 ? mix(F('#f3e2bf'), F('#1b7f7c'), st(0.35, 0.5, Math.abs(((r * 3 - a / TAU) % 1 + 1) % 1 - 0.5))) : mix(F('#1f908b'), F('#4cc9b8'), st(-0.12, 0.14, y)); };
    X(form2(dreh([[0, -0.385], [0.1, -0.385], [0.135, -0.37], [0.15, -0.33], [0.147, -0.1], [0.147, 0.1], [0.15, 0.33], [0.135, 0.37], [0.1, 0.385], [0, 0.385]], 40, 40)), spirale, { p: [0, 1.475, -0.52] });
    spiegeln(s => X(reif(0.152, 0.021, TAU, 40, 8), LD, { p: [s * 0.2, 1.475, -0.52], r: [0, Math.PI / 2, 0] }));
    X(seil([[0.3, 0.7, -0.75], [0.335, 1.1, -0.74], [0.36, 1.42, -0.7]], 0.045, 16, 10), '#fdf0d2', { k: K.matt }); X(reif(0.047, 0.012, TAU, 20, 8), C.coral, { p: [0.338, 1.12, -0.738], r: [Math.PI / 2 - 0.1, 0, 0] });
    X(rolle(0.07, 0.11, 0.015, 0.075, 28), '#eaf6f2', { p: [-0.42, 0.72, -0.6], k: K.lack, b: 'becher' }); X(rolle(0.077, 0.016, 0.007, 0.077, 28), C.navy, { p: [-0.42, 0.775, -0.6], k: K.lack, b: 'becher' }); X(reif(0.036, 0.01, TAU, 20, 8), '#eaf6f2', { p: [-0.42, 0.72, -0.685], r: [0, Math.PI / 2, 0], k: K.lack, b: 'becher' }); X(reif(0.03, 0.008, TAU, 16, 6), C.brass, { p: [-0.4, 0.81, -0.6], k: K.metall, b: 'becher' });
  },
  fell(add) {
    add(sculpt(headF, 64, 50, [0, 1.7, 0.05], 1.2), headC, 'head', (x, y, z, u, v) => {
      const ax = Math.abs(x), auge = st(0.19, 0.29, Math.hypot(ax - AX, y - AY)) + st(0.36, 0.2, z), nase = st(0.09, 0.2, Math.hypot(x, y - 1.67)) + st(0.55, 0.45, z), mund = st(0.05, 0.12, Math.hypot(Math.max(0, ax - 0.11), y - 1.5)) + st(0.42, 0.3, z);
      const l = (0.02 + 0.04 * st(0.25, 0.5, ax) * st(1.95, 1.6, y) + 0.018 * st(0.2, -0.3, z)) * Math.min(1, auge) * Math.min(1, nase) * Math.min(1, mund) * st(2.16, 2.02, y - Math.min(0, z) * 0.55); return [l, (u > 0.5 ? u - 1 : u) * TAU * Math.sin(v * Math.PI) * 0.56, v * Math.PI * 0.52];
    });
    add(seil(schwanzP, schwanzR, 20, 30), (x, y, z) => mix(mix(FURD, FUR, st(0.35, 0.62, y)), mix(MASKD, FUR, 0.25), st(0.5, 0.36, y) * 0.55), schwanzB, (x, y, z, u, v) => [0.06 * st(0, 0.15, v), (u > 0.5 ? u - 1 : u) * TAU * 0.19, v * 1.12]);
    spiegeln(s => add(sculpt(pfote(s), 26, 20, [s * 0.335, 0.6, 0.03], 0.35), (x, y) => mix(FURD, FUR, st(0.5, 0.68, y)), s > 0 ? 'el' : 'er', (x, y, z, u, v) => [0.014 * st(0.5, 0.56, y), (u > 0.5 ? u - 1 : u) * TAU * 0.1 * Math.sin(v * Math.PI), v * 0.36]));
  },
};
const form2 = g => { g.rotateZ(Math.PI / 2); return g; };

// ---- Zusammenbau
const ALLE = { ole: OLE, fine: FINE, pelle: PELLE, mika: MIKA, rosa: ROSA, knut: KNUT };
const wer = id => ALLE[id] || OLE;
function bau(id, coat, mit) {
  const S = wer(id), X = werkbank(S, coat, mit); S.kopf(X); if (mit === 'kopf') return X.g.build();
  S.hut?.(X); rumpfteil(X); S.schwanz(X); S.gepaeck(X); return X.g.build();
}
export const oleKoerper = (coat, id = 'ole') => merk('figur ' + id + coat, () => bau(id, coat, 'alles'));

const GELB = [C.yellow, C.yellowD, '#ffd766'];
// Fertiges Kopfmodell für Vorschaubilder; im Spiel benutzt die Figur oleKoerper mit Knochen
export function otter(coat = GELB, id = 'ole') { return { get head() { return merk('kopfbild ' + id + coat, () => bau(id, coat, 'kopf')); }, get body() { return oleKoerper(coat, id); } }; }

// Figur als Szenenobjekt: Gruppe, Knochen nach Namen, Körper und Fell. Alle benutzen dasselbe Gerüst, S.knochen verschiebt nur Gesicht, Ohren und Schwanz
export function oleFigur(coat, id = 'ole') {
  const S = wer(id), KN = { ...BONES, ...S.knochen }, pl = new THREE.Group(), o = {}, list = [];
  for (const k in KN) { const [e, x, y, z] = KN[k], b = o[k] = new THREE.Bone(), p = e ? KN[e] : [0, 0, 0, 0]; b.position.set(x - p[1], y - p[2], z - p[3]); b.userData.p = b.position.clone(); (e ? o[e] : pl).add(b); list.push(b); }
  pl.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), mesh = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2.4); pl.add(m); m.bind(sk, new THREE.Matrix4()); return m; };
  const leer = new THREE.BufferGeometry(), body = mesh(leer, clay()), fell = mesh(leer, fellMat()); body.castShadow = body.receiveShadow = fell.receiveShadow = true;
  // Geometrie passend zur Qualitätsstufe, erst beim ersten Bild gebaut. Fell gibt es ab Stufe 2
  const stufe = () => {
    body.geometry = oleKoerper(coat, id); fell.visible = quality.level > 1; if (!fell.visible) return;
    fell.geometry = merk('fellschalen ' + id, () => { const g = new THREE.InstancedBufferGeometry(); g.copy(fellBau(S)); return g; }); uN.value = fell.geometry.instanceCount = quality.level > 2 ? 22 : 12;
  };
  return { pl, o, body, fell, stufe };
}
