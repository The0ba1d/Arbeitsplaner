// Arme für die Egoperspektive: Unterarm mit Ärmel, Aufschlag und Hand, ohne Knochen, für die Nähe gebaut.
// Ursprung im Griff (dort liegt der Stiel des Werkzeugs, etwa senkrecht), Hand nach -z, Arm nach +z und leicht nach unten. Gebaut wird der rechte Arm.
import * as THREE from 'three';
import { C, K } from './geo.js';
import { TAU, clamp, lerp, noise } from './util.js';
import { F, Fig, dreh, ell, flick, kapsel, kugel, merk, mix, rolle, sculpt, seil, smin, st } from './m-form.js';

const fl = (x, y, z, n = 11) => noise(x * n + 3, y * n + z * n * 0.8);
// n Finger, r Dicke, a Abstand, platt Verhältnis Dicke zu Breite, col(x, y, z) Handrücken, fin(t) Finger, buschel Fell am Handgelenk [dunkel, hell], art der Haut
const satt = (d, c) => { d = F(d); c = F(c); return [(x, y, z) => mix(mix(d, c, st(-0.1, 0.1, y)), c, 0.25 + 0.5 * fl(x, y, z, 16)), t => mix(c, d, st(0.35, 1, t) * 0.7)]; };
const [oC, oF] = satt('#74452c', '#9a5f3e'), [fC, fF] = satt('#2c1614', '#5a2a1f'), [rC, rF] = satt('#25222b', '#5a5156'), [pC, pF] = satt('#20242f', '#465066');
const HAND = {
  ole: { n: 3, r: 0.034, a: 0.052, col: oC, fin: oF, buschel: ['#74452c', '#b97a50'] },
  fine: { n: 3, r: 0.032, a: 0.05, col: fC, fin: fF, buschel: ['#a8421a', '#e8783a'] },
  mika: { n: 3, r: 0.036, a: 0.053, col: (x, y, z) => mix(mix(F('#e6c897'), F('#fff6e6'), st(-0.1, 0.08, y)), F('#dba25a'), st(0.03, 0.09, z + 0.02 * fl(x, y, z))), fin: t => mix(F('#fff6e6'), F('#ead2ac'), st(0.3, 1, t)), buschel: ['#b0743a', '#f3cd8c'] },
  rosa: { n: 4, r: 0.025, a: 0.041, col: rC, fin: rF, buschel: ['#665c58', '#c2b6ae'], kralle: '#8a7f7c' },
  pelle: { n: 3, r: 0.046, a: 0.05, platt: 0.42, col: pC, fin: t => mix(pF(t), F('#8794ad'), st(0.7, 1, t) * 0.5), federn: true },
  knut: { n: 4, r: 0.037, a: 0.042, col: (x, y, z) => mix(mix(F('#918f8b'), F('#c3c3bd'), st(-0.1, 0.09, y)), F('#626c79'), st(0.3, 0.55, fl(x, y, z, 26)) * 0.65), fin: t => mix(F('#b5b6b2'), F('#6d747e'), st(0.3, 1, t)), kralle: '#3a4049', k: K.haut, buschel: null },
};
function bau([coat, coatD, coatL], id, faust) {
  const g = new Fig(), H = HAND[id] || HAND.ole, c = F(coat), cd = F(coatD), cl = F(coatL), tief = mix(cd, F('#7a4a5c'), 0.35), k = H.k ?? K.fell, W = [1.95, 0, -0.2], M0 = [0.075, -0.035, 0.06];
  // Handrücken und Handgelenk. Q: Radius des Stiels, den die Hand umfasst
  const hoch = (H.n - 1) * H.a / 2, Q = faust ? 0.024 : 0.074, HX = Q + 0.03;
  g.add(merk('arm hand ' + id + faust, () => sculpt((x, y, z) => { let d = ell(x, y, z, HX, 0, 0.02, 0.05, hoch + 0.048, 0.092); d = smin(d, kapsel(x, y, z, HX, -0.012, 0.06, M0[0] + 0.03, -0.1, 0.24, 0.064, 0.082), 0.06); for (let i = 0; i < H.n; i++) d = smin(d, kapsel(x, y, z, HX + 0.016, hoch - i * H.a, -0.03, HX + 0.012, (hoch - i * H.a) * 0.6, 0.05, H.r * 0.9, H.r * 0.4), 0.03); return d; }, 64, 52, [HX, -0.012, 0.05], 0.45)), H.col, { k });
  // Finger von außen um den Stiel, der Daumen auf der Innenseite dagegen
  const finger = (pts, r, sx = 1) => g.add(seil(pts, t => r * (0.96 + 0.05 * Math.sin(t * Math.PI * 3 + 0.6)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)) + 0.001, 28, 36, { sx }), (x, y, z, u, v) => H.fin(v), { k });
  for (let i = 0; i < H.n; i++) { const y = hoch - i * H.a, e = i / Math.max(1, H.n - 1), R = Q + 0.026, p = [[HX + 0.016, y, 0.0], [HX + 0.012, y - 0.002, -0.055], [Q * 0.62 + 0.015, y - 0.005, -R - 0.012], [-Q * 0.45 - 0.008, y - 0.009, -R - 0.006], [-R - 0.004, y - 0.012, -Q * 0.42 + 0.012 * e], [-R + 0.004, y - 0.013, 0.022]]; finger(p, H.r * (1.06 - 0.14 * Math.abs(e - 0.4)), H.platt || 1); if (H.kralle) g.add(seil([[-R - 0.004, y - 0.013, 0.012], [-R + 0.01, y - 0.015, 0.036], [-R + 0.026, y - 0.017, 0.05]], t => H.r * 0.5 * (1 - t * 0.85), 12, 10), H.kralle, { k: K.lack }); }
  finger([[HX, hoch + 0.016, 0.05], [Q * 0.7 + 0.02, hoch + 0.03, Q + 0.028], [-Q * 0.2 - 0.012, hoch + 0.024, Q + 0.034], [-Q * 0.86 - 0.024, hoch + 0.012, Q * 0.62 + 0.018]], H.r * 1.1, H.platt ? 0.7 : 1);
  // Übergang zum Ärmel: Fellbüschel oder Deckfedern
  const O = (a, r, z) => [M0[0] + Math.sin(a) * r + (z - 0.06) * 0.18, M0[1] - (z - 0.06) * 0.38 + Math.cos(a) * r, z];
  if (H.buschel) { const [d, l] = H.buschel.map(F); for (let i = 0; i < 40; i++) { const a = i * 2.4, q = i / 40, z = 0.17 - 0.045 * ((i * 7) % 5) / 5, L = 0.075 + 0.03 * ((i * 3) % 4) / 4; g.add(seil([O(a, 0.075, z), O(a + 0.08, 0.098, z - L * 0.5), O(a + 0.16, 0.084 + 0.014 * (i % 2), z - L)], t => 0.022 * Math.pow(1 - t, 0.75) * Math.min(1, 0.6 + t * 3), 9, 10, { sy: 0.55 }), (x, y, z, u, v) => mix(d, l, st(0.1, 0.9, v) * (0.65 + 0.35 * ((i * 5) % 3) / 2)), { k: K.fell }); } }
  if (H.federn) for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = -0.3 + (i - 4 + (r % 2) * 0.5) * 0.42 + Math.PI / 2 * 0.6, z = 0.17 - r * 0.05; g.add(seil([O(a, 0.066, z), O(a, 0.09 - r * 0.004, z - 0.045), O(a, 0.084 - r * 0.006, z - 0.1)], t => 0.036 * Math.sin(Math.PI * clamp(0.2 + t * 0.76, 0, 1)) ** 0.6, 12, 12, { sy: 0.3 }), (x, y, z, u, v) => mix(mix(F('#1b1f29'), F('#4a556c'), st(0, 0.8, v)), F('#8a97b0'), st(0.82, 0.96, v) * 0.55), { k: K.fell }); }
  // Ärmel und Aufschlag, als Drehkörper entlang des Unterarms
  const P = { p: [M0[0] - 0.012, M0[1], M0[2]], r: W };
  g.add(merk('arm aermel', () => dreh([[0.06, 0.2], [0.09, 0.12], [0.112, 0.105], [0.122, 0.16], [0.118, 0.24], [0.122, 0.34], [0.13, 0.44], [0.138, 0.52], [0.132, 0.57], [0.09, 0.59], [0, 0.592]], 72, 70, (a, v) => 1 + (0.05 * Math.sin(v * 40 + Math.sin(a) * 2.2) + 0.02 * Math.sin(v * 71 + a * 2)) * st(0.3, 0.45, v) * st(0.95, 0.8, v))), (x, y, z) => { const o = -z / 0.125, falte = Math.sin(y * 62 + Math.sin(Math.atan2(x, z)) * 2.2); let q = mix(mix(c, tief, 0.3), c, st(-0.8, 0.1, o)); q = mix(q, cl, st(0, 1, o) * 0.75); q = mix(q, falte < 0 ? tief : cl, Math.abs(falte) * 0.12); return mix(q, cd, st(0.05, 0.02, Math.abs(Math.atan2(x, -z) - 1.1)) * 0.55); }, { ...P, k: K.lack });
  g.add(merk('arm aufschlag', () => dreh([[0.088, 0.135], [0.092, 0.085], [0.112, 0.07], [0.133, 0.079], [0.141, 0.112], [0.14, 0.165], [0.133, 0.188], [0.118, 0.192], [0.11, 0.175]], 72, 34)), (x, y, z) => mix(mix(mix(cd, tief, 0.4), cd, st(-0.15, 0.05, -z)), mix(cd, c, 0.55), st(0.02, 0.17, -z) * 0.8), { ...P, k: K.lack });
  const auf = (a, y, r) => { const v = new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r).applyEuler(new THREE.Euler(...W)); return [P.p[0] + v.x, P.p[1] + v.y, P.p[2] + v.z]; }; // Riegel mit Knopf am Aufschlag, a = 0 oben
  g.add(merk('arm riegel', () => flick((s, t, o) => auf(0.35 - s * 0.42, 0.132 + t * 0.028, 0.138 + o), 0.014, 5, 40, 6)), () => mix(cd, c, 0.75), { k: K.lack });
  { const p = auf(0.12, 0.132, 0.157), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...auf(0.12, 0.135, 1)).sub(new THREE.Vector3(...auf(0, 0.135, 0))).normalize())); g.add(rolle(0.021, 0.011, 0.0045, 0.018, 30), '#fff3dc', { p, r: [q.x, q.y, q.z], k: K.lack }); for (const s of [1, -1]) { const e = auf(0.12 + s * 0.045, 0.132, 0.163); g.add(kugel(0.0035, 8, 6), '#b98a5a', { p: e }); } }
  return g.build();
}
// Linker Arm: gespiegelt, Umlaufsinn der Dreiecke mitgedreht
function spiegel(g) { g = g.clone(); for (const k in g.attributes) { const a = g.attributes[k].array, n = g.attributes[k].itemSize; if (k === 'position' || k === 'normal') for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) { const t = a[i + n + j]; a[i + n + j] = a[i + n * 2 + j]; a[i + n * 2 + j] = t; } } return g; }
const GELB = [C.yellow, C.yellowD, '#ffd766'];
// faust: Hand geschlossen statt um einen Stiel gelegt. Die linke ist ohne Angabe leer
export const armGeo = (coat = GELB, id = 'ole', links = false, faust = links) => merk('arm ' + id + links + faust + coat, () => links ? spiegel(armGeo(coat, id, false, faust)) : bau(coat, id, faust));
