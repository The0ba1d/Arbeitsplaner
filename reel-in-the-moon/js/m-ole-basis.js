// Gemeinsames aller Spielfiguren: Knochen, Augen, Mantel, Arme, Stiefel, Schal, Riemen und das Schalenfell.
// Jede Figur liefert eine Beschreibung (m-ole.js, m-ole-fine.js …) mit Kopf, Schwanz, Gepäck und Farben.
// Koordinaten in Ruhehaltung, Füße auf y = 0, Blickrichtung +z.
import * as THREE from 'three';
import { K } from './geo.js';
import { clay } from './gfx.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, Rig, dreh, ell, flick, kapsel, kis, kugel, merk, mix, reif, rolle, sculpt, seil, smax, smin, st, stab, strahl, surf } from './m-form.js';

export const AX = 0.2, AY = 1.785, AZ = 0.365, AR = 0.188; // Augen, wenn die Figur nichts anderes sagt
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
export const side = (l, x) => l + (x < 0 ? 'R' : 'L');

// ---- Mantel. L = { k: Schlüssel, d: dicker, b: Bauch vorn und hinten } verändert den Umriss, der Schulterbereich bleibt für alle gleich
const PROF = [[0.45, 0.61], [0.56, 0.57], [0.72, 0.5], [0.9, 0.435], [1.08, 0.385], [1.19, 0.32], [1.27, 0.235], [1.34, 0.2]];
const rad = y => { let i = 0; while (i < PROF.length - 2 && y > PROF[i + 1][0]) i++; const [a, b] = [PROF[i], PROF[i + 1]], p = PROF[i - 1] || a, q = PROF[i + 2] || b, h = b[0] - a[0], t = (y - a[0]) / h, m0 = (b[1] - p[1]) / (b[0] - p[0]) * h, m1 = (q[1] - a[1]) / (q[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * m1; };
const falte = (a, y) => { a -= Math.round(a / TAU) * TAU; const k = st(1.0, 0.45, y) * (1 - 0.75 * st(0.75, 0.2, Math.abs(a))), s = Math.sin(a * 6 + 0.7 + Math.sin(a * 2) * 0.8), t = Math.sin(a * 11 + 2.3); return k * (0.038 * s + 0.014 * t); };
export const mantelF = L => (a, y, off = 0) => { const r = rad(y) + (L.d * rad(y) + L.b * Math.cos(a) ** 2 * st(0.45, 0.62, y) * st(1.0, 0.72, y)) * st(1.24, 1.0, y) + falte(a, y) + off; return [Math.sin(a) * r, y + (1 - st(0.45, 0.68, y)) * 0.018 * Math.sin(a * 6 + 0.7), Math.cos(a) * r * 0.9]; };
const beinW = (x, y) => { const k = st(0.72, 0.45, y) * 0.8, l = st(-0.22, 0.22, x); return ['hip', 1 - k, 'sl', k * l, 'sr', k * (1 - l)]; };
export const rumpf = (x, y) => { const t = st(0.72, 1.08, y); return t > 0 ? ['brust', t, 'hip', 1 - t] : beinW(x, y); };

// Gewichte entlang einer Kette: l = [[Koordinate, Knochen], …] aufsteigend
export const kette = (l, ax, w = 0.09) => (x, y, z) => { const v = [x, y, z][ax]; let i = 0; while (i < l.length - 1 && v > (l[i][0] + l[i + 1][0]) / 2) i++; const m0 = i ? (l[i - 1][0] + l[i][0]) / 2 : -9, m1 = i < l.length - 1 ? (l[i][0] + l[i + 1][0]) / 2 : 9; const a = i ? 0.5 * st(m0 + w, m0, v) : 0, b = i < l.length - 1 ? 0.5 * st(m1 - w, m1, v) : 0; return [l[i][1], 1 - a - b, l[Math.max(0, i - 1)][1], a, l[Math.min(l.length - 1, i + 1)][1], b]; };
export const pfote = s => (x, y, z) => { let d = ell(x, y, z, s * 0.34, 0.6, 0.02, 0.098, 0.115, 0.108); for (let i = -1; i <= 1; i++) d = smin(d, kapsel(x, y, z, s * 0.34, 0.55, 0.045 + i * 0.05, s * 0.33, 0.48, 0.055 + i * 0.055, 0.042, 0.036), 0.03); return smin(d, kapsel(x, y, z, s * 0.27, 0.6, 0.07, s * 0.235, 0.54, 0.12, 0.04, 0.034), 0.035); };
export const stiefel = s => (x, y, z) => { x -= s * 0.19; let d = kapsel(x, y, z, 0, 0.4, 0, 0, 0.14, 0, 0.142, 0.128); d = smin(d, ell(x * (1 - 0.1 * s * Math.sign(z)), y, z, s * 0.02, 0.12, 0.15, 0.155, 0.135, 0.24), 0.1); return smax(d, 0.045 - y, 0.03); };
export const lock = (pts, r, o = {}) => seil(pts, t => r * Math.pow(Math.max(0, 1 - t), 0.75) * Math.min(1, 0.55 + t * 3), 10, 12, { sy: 0.6, ...o });
export const spiegeln = f => [1, -1].forEach(f);

const kontrast = coat => { const h = new THREE.Color(coat).getHSL({}).h; return { schal: h < 0.06 || h > 0.94 ? ['#2fb3a8', '#1c8a85'] : ['#f4694f', '#c9432f'], stiefel: h > 0.4 && h < 0.6 ? ['#ffc53d', '#e0951c'] : ['#23a79b', '#15736f'] }; };
const NORM = { k: '', d: 0, b: 0 };
// Alles, was die Bauteile einer Figur brauchen: Bausatz, Farben des Mantels, Umriss
export function werkbank(S, [coat, coatD, coatL], mit) { // mit: 'alles' | 'kopf'
  const c = F(coat), cd = F(coatD), cl = F(coatL), KF = { ...kontrast(coat), ...S.farben?.(coat) }, L = S.leib || NORM;
  return { S, g: new Rig(BONES), coat, coatD, c, cd, cl, KF, cream: F('#fff3dc'), tief: mix(cd, F('#7a4a5c'), 0.35), mit, zu: mit === 'kopf' ? [-0.95, 0.75] : [0, 0], L, mantel: mantelF(L) }; // im Vorschaubild sind die Augen offen, sonst öffnen die Knochen
}

// ---- Auge mit Iris, Glanzpunkten und beweglichen Lidern. A: Ort x y z, Radius r, iris [dunkel, hell, Strahlen, Rand], lid [oben Kante, oben, unten Kante, unten]
export function auge(X, s, A) {
  const { g, zu } = X, { x: AX, y: AY, z: AZ, r: AR } = A, M = { p: [s * AX, AY, AZ] };
  g.add(kugel(AR, 32, 24), (x, y, z) => mix(F('#ffffff'), F('#c5cde4'), st(0.02, 0.16, y) * 0.75 + st(-0.05, -0.17, y) * 0.25), { ...M, k: K.lack, b: 'head' });
  const kap = (w0, w1, r, nu = 40, nv = 8) => surf(nu, nv, (u, v) => { const w = lerp(w1, w0, v), a = u * TAU; return [Math.sin(a) * Math.sin(w) * r, -Math.cos(a) * Math.sin(w) * r, Math.cos(w) * r]; }), schlitz = (w1, r, e) => surf(40, 8, (u, v) => { const a = u * TAU, w = w1 * (1 - v) / Math.hypot(Math.sin(a) / e, Math.cos(a)); return [Math.sin(a) * Math.sin(w) * r, -Math.cos(a) * Math.sin(w) * r, Math.cos(w) * r]; }), blick = { ...M, r: [0.02, s * 0.1, 0], b: side('ir', s) };
  const R = AR + 0.003, I0 = A.iris0 || 0.74, P0 = A.pupille || 0.43, [i0, i1, i2, i3] = (A.iris || ['#17756f', '#7ff0cf', '#d8ffe2', '#0b2f3a']).map(F), [lo, lO, lu, lU] = A.lid.map(F);
  g.add(kap(0, I0, R, 48, 12), (x, y) => { const w = Math.hypot(x, y) / (Math.sin(I0) * R), a = Math.atan2(x, y); let q = mix(i0, i1, st(0.15, -0.85, y / (Math.sin(I0) * R)) * 0.95); q = mix(q, i2, st(0.5, 0.75, w) * st(0.4, 1, -Math.cos(a)) * 0.35 * (0.7 + 0.3 * Math.sin(a * 17))); return mix(q, i3, st(0.8, 0.97, w)); }, { ...blick, k: K.lack, glow: 0.25 });
  g.add(A.schlitz ? schlitz(P0, R + 0.0015, A.schlitz) : kap(0, P0, R + 0.0015), '#101321', { ...blick, k: K.lack });
  const glanz = (x, y, w) => g.add(kap(0, w, R + 0.005, 24, 4), '#ffffff', { ...M, r: [-y, x, 0], glow: 1.2, k: K.lack, b: 'head' }); glanz(0.2, 0.3, 0.19); glanz(-0.26, -0.28, 0.1);
  // Lider mit dunkler Wimpernkante
  const lid = (o, bone, col) => { const r = AR + 0.012; g.add(surf(40, 14, (u, v) => { const e = v * Math.PI / 2, a = u * TAU, q = Math.cos(e) * r; return [Math.sin(a) * q, Math.sin(e) * r, Math.cos(a) * q]; }), col, { ...M, r: [o, 0, s * 0.16], k: K.fell, b: bone }); };
  lid(zu[0], side('li', s), (x, y) => mix(lo, lO, st(0, 0.12, y)));
  lid(Math.PI + zu[1], side('lu', s), (x, y) => mix(lu, lU, st(0.0, 0.1, y)));
  g.add(surf(26, 8, (u, v) => { const a = (u - 0.5) * 2.7, w = v * TAU, d = 0.35 + 0.65 * Math.cos(a), r = AR + 0.012 + Math.cos(w) * 0.008 * d; return [Math.sin(a) * r, Math.sin(w) * 0.011 * d, Math.cos(a) * r]; }, { offen: true }), A.wimper || '#3b2018', { ...M, r: [zu[0], 0, s * 0.16], k: K.matt, b: side('li', s) });
}

// ---- Mantel, Ärmel, Hände, Beine, Kragen, Schal
export function rumpfteil(X) {
  const { g, S, c, cd, cl, coatD, KF, cream, tief, mantel } = X, LK = X.L.k;
  // Mantel: innen hoch, Saum, außen
  g.add(merk('mantel' + LK, () => surf(120, 42, (u, v) => { const a = u * TAU; if (v < 0.1) { const y = lerp(0.66, 0.455, v / 0.1), p = mantel(a, y, -0.035); if (v < 0.005) p[0] = p[2] = 0; return p; } if (v < 0.16) { const w = (v - 0.1) / 0.06 * Math.PI, p = mantel(a, 0.45, -0.0175 - Math.cos(w) * 0.0175); p[1] -= Math.sin(w) * 0.016; return p; } return mantel(a, lerp(0.45, 1.34, (v - 0.16) / 0.84)); })), (x, y, z, u, v) => { if (v < 0.1) return mix(tief, F('#5a3f55'), 0.4); const a = (u > 0.5 ? u - 1 : u) * TAU, f = falte(a, y) / 0.05; let q = mix(mix(c, tief, 0.3), c, st(0.43, 0.7, y)); q = mix(q, cl, st(0.75, 1.15, y) * 0.8); q = mix(q, f < 0 ? tief : cl, Math.abs(f) * (f < 0 ? 0.34 : 0.3)); return mix(q, cd, st(0.012, 0.002, Math.abs(y - 0.53)) * 0.8); }, { k: K.lack, b: rumpf });
  g.add(merk('saum' + LK, () => surf(120, 8, (u, v) => { const w = v * TAU, p = mantel(u * TAU, 0.468 - Math.sin(w) * -0.028, 0.004 + Math.cos(w) * 0.012); return p; })), coatD, { k: K.lack, b: rumpf });
  const auf = (a0, a1, y0, y1, h, e, nu, nv) => flick((s, t, off) => mantel(lerp(a0, a1, (s + 1) / 2), lerp(y0, y1, (t + 1) / 2), off), h, e, nu, nv);
  g.add(merk('leiste' + LK, () => auf(-0.06, 0.17, 0.49, 1.24, 0.02, 9, 90, 6)), (x, y) => mix(mix(c, cd, 0.35), cl, st(0.4, 1.2, y) * 0.8), { k: K.lack, b: rumpf });
  if (S.knoepfe) S.knoepfe(X, rumpf); else for (const y of [0.63, 0.83, 1.03]) { const p = mantel(0.055, y, 0.026); g.add(rolle(0.052, 0.028, 0.012, 0.046, 28), cream2, { p, r: [Math.PI / 2 - 0.22, 0, 0], k: K.lack, b: rumpf }); spiegeln(s => g.add(kugel(0.009, 8, 6), '#b98a5a', { p: [p[0] + s * 0.014, p[1] + 0.003, p[2] + 0.012], b: rumpf })); }
  spiegeln(s => { const a = s * 0.86;
    g.add(merk('tasche' + LK + s, () => auf(a - 0.33, a + 0.33, 0.57, 0.79, 0.034, 5, 48, 7)), (x, y) => mix(mix(c, tief, 0.25), c, st(0.56, 0.76, y)), { k: K.lack, b: rumpf });
    g.add(merk('klappe' + LK + s, () => auf(a - 0.36, a + 0.36, 0.75, 0.84, 0.05, 4, 48, 7)), () => mix(cd, c, 0.25), { k: K.lack, b: rumpf });
    const p = mantel(a, 0.775, 0.052); g.add(kugel(0.026, 14, 10), '#fff6e2', { p, r: [0, a, 0], s: [1, 1, 0.5], k: K.lack, b: rumpf });
    // Ärmel, Aufschlag, Pfote
    const A = side('a', s).toLowerCase(), E = 'e' + A[1], arm = (x, y) => { const t = st(1.02, 0.86, y); return [E, t, A, 1 - t]; };
    g.add(merk('ärmel' + s, () => dreh([[0, 1.31], [0.075, 1.3], [0.135, 1.24], [0.158, 1.14], [0.15, 1.02], [0.148, 0.94], [0.158, 0.84], [0.165, 0.74], [0.15, 0.725], [0.1, 0.73], [0.06, 0.8]].reverse(), 40, 44, (a, v) => 1 + 0.045 * Math.sin(v * 42 + Math.sin(a) * 2.2) * st(0.35, 0.5, v) * st(0.85, 0.6, v))), (x, y) => mix(mix(c, tief, 0.22), cl, st(0.75, 1.3, y)), { p: [s * 0.34, 0, 0], r: [0, 0, 0], k: K.lack, b: arm });
    g.add(dreh([[0.12, 0.7], [0.168, 0.7], [0.182, 0.72], [0.184, 0.775], [0.172, 0.795], [0.15, 0.79]], 40, 14), coatD, { p: [s * 0.34, 0, 0], k: K.lack, b: E });
    S.hand(X, s, E);
    // Hose und Stiefel
    const L = side('l', s).toLowerCase(), N = 'k' + L[1], bein = (x, y) => { const t = st(0.34, 0.2, y); return [N, t, L, 1 - t]; }, [sf, sd] = KF.stiefel.map(F); if (S.fuss) return S.fuss(X, s, L, N, bein);
    g.add(merk('stiefel' + s, () => sculpt(stiefel(s), 48, 44, [s * 0.2, 0.17, 0.05], 0.6)), (x, y, z) => mix(mix(sd, sf, st(0.06, 0.3, y)), F('#ffffff'), st(0.17, 0.25, y) * st(0.2, 0.32, z) * 0.18), { k: K.lack, b: bein });
    g.add(surf(40, 12, (u, v) => { const a = u * TAU, w = v * TAU, r = 1 + Math.cos(w) * 0.05, z = Math.cos(a); return [s * 0.2 + Math.sin(a) * 0.158 * r, 0.042 + Math.sin(w) * 0.036, 0.075 + z * (z > 0 ? 0.315 : 0.215) * r]; }), '#f6e3bd', { k: K.matt, b: N });
    g.add(stab([s * 0.19, 0.38, 0], [s * 0.19, 0.66, 0], 0.115, 0.12, 24), '#4b617c', { k: K.stoff, b: L }).add(rolle(0.158, 0.06, 0.025, 0.158, 36), () => mix(sf, F('#ffffff'), 0.35), { p: [s * 0.19, 0.42, 0], k: K.lack, b: L });
  });
  // Kragen und Schal
  g.add(merk('kragen', () => surf(80, 18, (u, v) => { const a = u * TAU, w = v * TAU, f = st(0.25, 0.75, Math.cos(a)), t = (1 - Math.cos(w)) / 2, L = 0.17 + 0.07 * f * st(0.05, 0.3, Math.abs(Math.sin(a))), r = 0.25 + t * L, d = Math.sin(w) * 0.022; return [Math.sin(a) * (r + d * 0.4), 1.335 - Math.pow(t, 1.4) * (0.1 + 0.06 * f) - d, Math.cos(a) * (r + d * 0.4) * 0.95]; })), (x, y) => mix(mix(c, F('#fff3cf'), 0.3), cd, st(1.215, 1.185, y)), { k: K.lack, b: 'brust' });
  if (S.schal) return S.schal(X);
  const [sa, sb] = KF.schal.map(F);
  g.add(merk('schal1', () => surf(96, 16, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.285 + 0.012 * Math.sin(a * 3), k = 0.088 + 0.012 * Math.sin(a * 5 + 1); return [Math.sin(a) * (r + Math.cos(w) * k), 1.325 + Math.cos(a - 0.5) * -0.035 + Math.sin(w) * k * 0.9, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => mix(sa, sb, 0.4 * (0.5 + 0.5 * Math.sin(u * 190 + v * 8)) + 0.35 * st(1.3, 1.23, y)), { k: K.stoff, b: 'brust' });
  g.add(merk('schal2', () => surf(96, 16, (u, v) => { const a = u * TAU, w = v * TAU, r = 0.305, k = 0.07 + 0.012 * Math.sin(a * 4); return [Math.sin(a) * (r + Math.cos(w) * k), 1.375 + Math.cos(a - 0.9) * 0.045 + Math.sin(w) * k, Math.cos(a) * (r + Math.cos(w) * k)]; })), (x, y, z, u, v) => mix(sa, sb, 0.4 * (0.5 + 0.5 * Math.sin(u * 190 - v * 8))), { k: K.stoff, b: 'brust' });
  g.add(kis(0.17, 0.15, 0.13, 0.06, 0.12), () => mix(sa, sb, 0.15), { p: [0.27, 1.285, 0.27], r: [0.1, 0.75, 0.3], k: K.stoff, b: 'brust' });
  const band = (L, B, wob) => { const h = kis(B, L, 0.045, 0.022, 0, 14), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L + 0.5; p.setX(i, p.getX(i) * lerp(1.12, 0.62, y * y)); p.setZ(i, p.getZ(i) + Math.sin(y * 9 + p.getX(i) * 14) * wob); } h.computeVertexNormals(); return h; };
  const ende = (L, x, y, z, b, r, B) => { const col = (px, py) => { const t = 0.5 - py / L; return t > 0.72 && t < 0.79 || t > 0.85 && t < 0.92 ? cream : mix(sa, sb, 0.35 * (0.5 + 0.5 * Math.sin(px * 130)) + 0.2 * (1 - t)); }; g.add(band(L, B, 0.006), col, { p: [x, y - L / 2, z], r, k: K.stoff, b }); for (let i = -3; i <= 3; i++) g.add(kis(0.02, 0.07, 0.02, 0.009, 0, 3), () => sb, { p: [x + i * B * 0.155, y - L - 0.025, z], r, k: K.stoff, b }); };
  ende(0.3, 0.27, 1.27, 0.36, 'sv', [-0.12, 0, 0], 0.15);
  ende(0.66, 0.27, 1.33, 0.05, kette([[0.76, 's3'], [0.9, 's2'], [1.06, 's1'], [1.24, 's0']], 1, 0.08), [0, 0, 0], 0.18);
}
const cream2 = '#fff3dc';
// Schulterriemen, folgen dem Mantel und gehen hinten in das Gepäck über
export const riemen = (X, s, col, o) => X.g.add(merk('riemen' + X.L.k + s, () => seil([[s * 0.24, 1.18, -0.42], [s * 0.235, 1.31, -0.2], [s * 0.235, 1.31, 0.02], ...[[0.74, 1.2], [0.72, 1.08], [0.8, 0.95], [1.1, 0.86], [1.6, 0.82], [2.1, 0.8]].map(([a, y]) => X.mantel(s * a, y, 0.022)), [s * 0.28, 0.78, -0.45]], 0.038, 12, 48, { sx: 1.35, sy: 0.7 })), col, { k: K.stoff, b: (x, y, z) => { const t = st(-0.18, -0.42, z); return ['brust', 1 - t, 'pack', t]; }, ...o });

// ---- Schalen-Fell: Kopfhaut, Schwanz, Pfoten mit Länge je Punkt
export function fellBau(S) {
  const g = new Rig(BONES), len = [], uvs = [];
  const add = (geo, col, b, f) => { g.add(geo, col, { k: K.fell, b }); const h = geo.toNonIndexed(), p = h.attributes.position, t = h.attributes.uv; for (let i = 0; i < p.count; i++) { const [l, U, V] = f(p.getX(i), p.getY(i), p.getZ(i), t.getX(i), t.getY(i)); len.push(l); uvs.push(U, V); } };
  S.fell(add);
  const o = g.build(); o.setAttribute('fell', new THREE.Float32BufferAttribute(len, 1)); o.setAttribute('fellUv', new THREE.Float32BufferAttribute(uvs, 2)); return o;
}

// ---- Fellmaterial: gleiches Material wie alles andere, dazu Schalen, die nach außen dünner werden
export const uN = { value: 14 };
export const fellMat = () => merk('fellmat', () => {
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
