// Äußere Gebiete: Versunkene Stadt, Walgrund, Mondgarten. Alles, was dort steht: Waren, Wände, Tore, Wahrzeichen und Bewuchs.
import * as THREE from 'three';
import { K } from './geo.js';
import { rng, noise, lerp, clamp, ease, TAU } from './util.js';
import { N, F, ton, stufe, strang, latte, dreh, rolle, ring, kugel, flaeche, kiste, zahn, biege, stein, rr, platte, bogen, detail, fein } from './formen.js';
import { natur } from './m-natur.js';
import { fundteile } from './m-fund.js';

const { sin, cos, PI, abs, min, max, pow, sqrt, hypot, atan2 } = Math;
const { Form, hex, verlauf, erd, kurve, halm, geaest, n3 } = natur, { faecher, fertig } = fundteile;

// ---- Werkzeug. baue: Modell mit gemalten Kontaktschatten in feiner (q 1) oder grober (q 0) Fassung
const baue = (q, f, o) => fein(q ? 2 : 0, () => { const g = N(); f(g, q ? 1 : 0); return g.build({ stark: 0.55, ...o }); });
// Pflanzen aus dem Naturwerkzeug in ein gebautes Modell übernehmen
const rein = (g, W, k = K.blatt) => { const n = W.n; g.l.push({ pos: new Float32Array(W.P), nor: new Float32Array(W.N), col: new Float32Array(W.C), glow: new Float32Array(W.L), idx: W.I, loc: new Float32Array(n * 3), k }); g.nv += n; g.ni += W.I.length; return g; };
const pflanz = (g, k, f) => { const W = new Form(); f(W); return rein(g, W, k); };
const mische = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
const wurf = (x, y = 0) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }; // fester Zufall je Platz

// ---- Versunkene Stadt: honigfarbener Stein, glasierte Ziegel, grüne Bronze
const HONIG = ['#ffe3aa', '#fcd193', '#ffefc6', '#f5c386', '#ffdaa2'], TUERKIS = ['#2f9c97', '#3fb3a6', '#27818c', '#57c4b0'], BRONZE = '#3f8f84';
const seetang = verlauf('#1f5a4a', '#3c8a5c', '#8cb866', '#d3d98a');
const quader = (r, y0, gruen = 1) => { const b = r(), s = r() * 9; return (c, x, y, z, u, v, ny) => { const Y = y0 + y; c.lerp(F('#fff3d4'), 0.3 * max(0, ny) + 0.12 * b).lerp(F('#8c6a78'), 0.12 * stufe(0.1, -0.35, y)); if (gruen) c.lerp(F('#6f9468'), gruen * stufe(0.05, 0.5, noise(x * 0.9 + s, Y * 0.7 + z) * 0.7 + 0.75 * stufe(2.2, 0, Y) - 0.18) * 0.6); }; };
const rundloch = (m, f, w, h) => y => { if (y < f || y > f + h) return null; const k = f + h - w / 2, a = y < k ? w / 2 : sqrt(max(0, w * w / 4 - (y - k) ** 2)); return [m - a, m + a]; };
// Mauer aus runden Quadern entlang s. at(s) → [x, z, Drehung], hoch(s) Oberkante, loch: Funktionen y → [von, bis]
function mauer(g, r, { a, b, y0 = -0.4, oben, hoch = () => oben, loch = [], d = 0.5, rh = 0.5, lang = 1, grob = lang * 2.4, at = s => [s, 0, 0], farben = HONIG, gruen = 1 }) {
  const D = detail(), h = D ? rh : rh * 2, L = D ? lang : grob;
  for (let y = y0, j = 0; y < oben - h * 0.3; y += h, j++) {
    const ym = y + h / 2, frei = loch.map(f => f(ym)).filter(Boolean); let s = a, erst = j % 2 ? 0.5 : 1;
    while (s < b - 0.02) {
      let u = s, e = min(b, s + L * erst * (0.8 + r() * 0.4)); erst = 1; if (b - e < L * 0.35) e = b; s = e;
      for (const [l, w] of frei) if (e > l && u < w) { if (u < l) { e = l; s = w; } else { u = w; if (e < u) e = u; s = max(s, u); } }
      if (e - u < 0.12 || y + h * 0.55 > hoch((u + e) / 2)) continue;
      const [x, z, w] = at((u + e) / 2); g.add(kiste(e - u + (D ? -0.012 : 0.05), h - (D ? 0.012 : -0.02), d * (0.94 + r() * 0.12), 0.06, { k: 1 }), farben[r() * farben.length | 0], { p: [x, ym, z], r: [0, w, D ? (r() - 0.5) * 0.02 : 0], k: K.stein, mal: quader(r, ym, gruen) });
    }
  }
}
// Keilsteine um einen Rundbogen mit Mitte m und Kämpfer y
const kranz = (g, r, m, y, R, b, d, n, at = s => [s, 0, 0], col = '#fbe9c6', ry = R) => { n = detail() ? n : max(4, n >> 1); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI, X = cos(a) * (R + b / 2), [x, z, w] = at(m + X), f = i === n >> 1 && n % 2; g.add(kiste(b * (f ? 1.35 : 1), PI * (R + ry + b) / 2 / n * 1.0, d * (f ? 1.12 : 1), 0.07, { k: 1 }), ton(col, 0, 0, (r() - 0.5) * 0.06), { p: [x, y + sin(a) * (ry + b / 2), z], r: [0, w, atan2(sin(a) * R, cos(a) * ry)], k: K.stein, mal: quader(r, y, 0.3) }); } };
// Glasierte Schuppenziegel auf einer Kuppel, ab/bog Ausschnitt, v0 bis v1 Anteil der Höhe
function ziegel(g, { p = [0, 0, 0], R, H, m, n, ab = 0, bog = TAU, v0 = 0, v1 = 1, farben = TUERKIS, bauch = 0.82, seed = 1, rand = '#ffc95e' }) {
  const D = detail(), zu = bog === TAU, hb = min(PI / 2, 1.0), P = (a, t, e) => { const w = clamp(t, 0, 1) * hb * PI / 2, q = pow(max(0, cos(w)), bauch) * R + e * cos(w); return [p[0] + cos(a) * q, p[1] + H * sin(w) + e * sin(w) + min(0, t) * H * 1.4, p[2] - sin(a) * q]; };
  g.add(flaeche((u, v) => { const [x, y, z] = P(ab + u * bog, v0 + v * (v1 - v0), 0); return [x - p[0], y - p[1], z - p[2]]; }, max(3, Math.round(m * bog / TAU * (D ? 0.7 : 1.4))), D ? 7 : 8, { zu, zwei: R * 0.035, rand: !zu }), '#1f6f7c', { p, k: K.lack, mal: (c, x, y, z, u, v) => { if (!D) { c.copy(F('#2f9c97')).lerp(F('#6cc9b8'), 0.55 * wurf(Math.round(u * 40), Math.round(v * 8))); if (v < 0.1 && !v0) c.copy(F(rand)); } } }); const N0 = Math.round(n * v0), N1 = Math.round(n * v1);
  if (!D) return; pflanz(g, K.lack, W => { for (let j = N0; j < N1; j++) { const q = pow(cos((j + 0.3) / n * PI / 2), bauch), k = max(zu ? 6 : 1, Math.round(m * q * bog / TAU)), w = bog / k; for (let i = 0; i < k + (zu ? 0 : 1); i++) {
    let c0 = ab + (i + (j % 2 ? 0 : 0.5)) * w; const f = wurf(i + seed * 7, j * 3 + 1); if (f < 0.035 && j > N0) continue; const c = F(j === N0 || f > 0.95 ? rand : farben[f * 97 % farben.length | 0]), hell = 0.82 + 0.4 * wurf(j, i + seed), b = W.n, e = R * (0.018 + 0.016 * wurf(i, j)), Q = [[-0.5, 1.5, 0], [0.5, 1.5, 0], [0.5, 0.55, 0.75], [0.33, 0.13, 1], [0, 0, 1.15], [-0.33, 0.13, 1], [-0.5, 0.55, 0.75]].map(([x, y, h]) => P(zu ? c0 + x * w : clamp(c0 + x * w, ab, ab + bog), min((j + y) / n, max(v1, (j + 1) / n)), 0.006 * R + h * e));
    const u = [0, 1, 2].map(k => Q[2][k] - Q[4][k]), v = [0, 1, 2].map(k => Q[0][k] - Q[4][k]); let nn = natur.norm(natur.kreuz(u, v)); if (nn[0] * cos(c0) - nn[2] * sin(c0) + nn[1] < 0) nn = nn.map(x => -x);
    Q.forEach((x, k) => { const t = hell * (k < 2 ? 0.6 : k === 4 ? 1.18 : 1); W.P.push(...x); const sx = [0, 0, 0.4, 0.25, 0, -0.25, -0.4][k] , ny = k > 2 && k < 6 ? -0.3 : 0.12; W.N.push(...natur.norm([nn[0] - sin(c0) * sx, nn[1] + ny, nn[2] - cos(c0) * sx])); W.C.push(c.r * t, c.g * t, c.b * t); W.L.push(0); }); for (let k = 1; k < 6; k++) W.I.push(b, b + k + 1, b + k); } } });
}
// Säule mit Kehlen und Muschelkapitell. bruch: Höhe des Stumpfs statt des Kapitells
function saeule(g, r, [x, y, z], h, R, { bruch, gruen = 1, neig = 0 } = {}) {
  const D = detail(), col = HONIG[r() * 5 | 0], hell = '#fbe8c4';
  g.add(dreh([[0, 0], [R * 1.55, 0, 0.05], [R * 1.55, R * 0.42, 0.08], [R * 1.12, R * 0.5, 0.06], [R * 1.3, R * 0.78, 0.12], [R * 1.02, R * 1.02, 0.06], [R, R * 1.1]], 18, { k: 1 }), hell, { p: [x, y, z], k: K.stein, mal: quader(r, y, gruen) });
  const H = (bruch || h - R * 1.6), n = 8, T = D ? 3 : 1; if (bruch) neig = 0;
  g.add(strang([[x, y + R, z], [x + neig * 0.4, y + H * 0.5, z], [x + neig, y + H, z]], t => R * (1 - 0.16 * t * (bruch ? H / h : 1)), { n: T * 2, rs: D ? 32 : 12, ende: 'flach', fase: 0.02, riffel: (u, t) => 1 + (D ? 0.075 : 0) * cos(TAU * u * n) }), col, { k: K.stein, mal: (c, X, Y, Z, u, v) => { if (v > 1.5) { c.lerp(F('#fff6de'), 0.7); return; } c.lerp(F('#a9776a'), 0.42 * (0.5 - 0.5 * cos(TAU * u * n))).lerp(F('#fff0cc'), 0.3 * v).lerp(F('#5f8f6a'), gruen * 0.6 * stufe(0.1, 0.5, noise(X * 1.1 + x * 3, Y * 0.8 + Z) * 0.6 + 0.7 * stufe(y + 2.2, y + 0.2, Y))); } });
  if (bruch) return; const Y = y + h - R * 1.6;
  g.add(dreh([[R * 0.84, 0], [R * 1.02, R * 0.06, 0.05], [R * 0.9, R * 0.2, 0.05], [R * 1.05, R * 0.6], [R * 1.62, R * 1.12, 0.1], [R * 1.5, R * 1.22], [0, R * 1.22]], 24, { k: 1, form: (u, v) => 1 + 0.09 * cos(u * TAU * 8) * stufe(0.2, 0.7, v) }), hell, { p: [x + neig, Y, z], k: K.stein, mal: (c, X, YY, Z, u, v) => { c.lerp(F('#c98f6a'), 0.4 * stufe(0.25, 0.6, v) * (0.5 - 0.5 * cos(u * TAU * 8))); } });
  g.add(rolle(R * 1.72, R * 0.36, 0.05, 20), hell, { p: [x + neig, Y + R * 1.4, z], k: K.stein, mal: quader(r, Y, 0) });
}
// Ranke: dünner Stängel mit Blättern beidseits, dazwischen kleine Blüten
function ranke(W, r, q, pts, { n = 26, b = 0.2, dick = 0.045, c = seetang, blueten = 0.12, bl = ['#ff9fae', '#ffd7c4'] } = {}) {
  const cv = kurve(pts); W.rohr(pts, t => dick * (1 - 0.6 * t), { seg: pts.length * (q ? 3 : 1), rs: q ? 4 : 3, col: t => c(0.05 + 0.3 * t) }); n = q ? n : Math.ceil(n * 0.3); if (!q) b *= 1.8;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = cv(t), a = r() * TAU, l = b * (0.8 + r() * 0.6) * (1.15 - 0.5 * t), h = r() * 0.8 - 0.35, tn = r() * 0.3, dx = cos(a), dz = sin(a);
    if (r() < blueten) { const f = hex(bl[r() * bl.length | 0]); W.flaeche(q ? 10 : 5, 1, (u, v) => { const w = u * TAU, R = l * 0.62 * v * (0.72 + 0.28 * cos(w * 5)); return [p[0] + dx * (0.08 + 0.05 * v) + -dz * cos(w) * R, p[1] + sin(w) * R, p[2] + dz * (0.08 + 0.05 * v) + dx * cos(w) * R]; }, { zu: true, zwei: true, glow: 0.12, col: (u, v) => mische(hex('#fff0b8'), f, min(1, v * 1.6)) }); continue; }
    W.flaeche(2, q ? 2 : 1, (u, v) => { const s = (u - 0.5) * 2, w = l * 0.42 * sin(PI * (q ? 0.08 + 0.92 * v : 0.25 + 0.55 * v)); return [p[0] + dx * (0.03 + l * v) - dz * s * w, p[1] + l * h * v - l * 0.5 * v * v + abs(s) * w * 0.35, p[2] + dz * (0.03 + l * v) + dx * s * w]; }, { zwei: true, auf: 0.35, col: (u, v) => c(0.18 + tn + 0.45 * v + 0.2 * (1 - abs(u - 0.5) * 2)) });
  }
}
const KOR = { rosa: verlauf('#a8415f', '#f0808c', '#ffd2c0'), gold: verlauf('#b0562f', '#f09a4c', '#ffe2a0'), lila: verlauf('#5d4694', '#a583d8', '#ecd2ff') };
const koralle = (g, r, q, p, l, c, tiefe = 2) => pflanz(g, K.haut, W => { for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); geaest(W, r, q, [p[0] + cos(a) * l * 0.15, p[1], p[2] + sin(a) * l * 0.15], [cos(a) * 0.4, 1, sin(a) * 0.4], l * (q ? 0.42 : 0.85), l * (q ? 0.1 : 0.16), q ? tiefe : 0, c); } });
const fenster = (g, m, y, w, h, at, an = 1) => { const [x, z, a] = at(m); g.add(platte(bogen(w, h), 0.05, 0.015), an ? '#ffc868' : '#4d8f9c', { p: [x, y, z], r: [0, a, 0], k: K.glas, glow: an ? 0.7 : 0.03, mal: (c, X, Y) => { c.lerp(F(an ? '#fff0b0' : '#a8dcd6'), 0.7 * (1 - stufe(0, h * 0.8, hypot(X, Y - h * 0.4)))); } }); for (const k of [-1, 1]) g.add(kiste(0.07, h * 0.96, 0.1, 0.02, { k: 1 }), BRONZE, { p: [x + cos(a) * k * w * 0.17, y + h * 0.48, z - sin(a) * k * w * 0.17], r: [0, a, 0], k: K.metall }); g.add(kiste(w, 0.07, 0.1, 0.02, { k: 1 }), BRONZE, { p: [x, y + h * 0.45, z], r: [0, a, 0], k: K.metall }); };
// Mosaik aus einzelnen Steinchen, bild(Radius 0 bis 1, Winkel) → Farbe oder null
function mosaik(g, R, st, bild, y = 0.07, p = [0, 0], bruch = 0.12) {
  pflanz(g, K.lack, W => { const n = Math.round(R / st); for (let i = 0; i < n; i++) { const r0 = i * st, r1 = r0 + st, m = max(5, Math.round(TAU * (r0 + st / 2) / st)); for (let k = 0; k < m; k++) { const a0 = k / m * TAU, a1 = (k + 1) / m * TAU, am = (a0 + a1) / 2, rm = (r0 + r1) / 2 / R, f = bild(rm, am); if (!f || wurf(k + i * 7, i) < bruch * rm * rm * 2 || noise(cos(am) * rm * 4 + R, sin(am) * rm * 4) > 0.95 - rm * 0.5) continue; const c = hex(f), v = 0.86 + 0.24 * wurf(k, i * 3), j = 0.06, h = y + 0.012 * wurf(i, k), P = [[r0 + st * j, a0 + (a1 - a0) * j], [r1 - st * j, a0 + (a1 - a0) * j], [r1 - st * j, a1 - (a1 - a0) * j], [r0 + st * j, a1 - (a1 - a0) * j]], b = W.n; for (const [q, a] of P) { W.P.push(p[0] + cos(a) * q, h, p[1] - sin(a) * q); W.N.push(0, 1, 0); W.C.push(c[0] * v, c[1] * v, c[2] * v); W.L.push(0); W.S.push(K.lack); } W.I.push(b, b + 1, b + 2, b, b + 2, b + 3); } } });
}
const sonne = (r, a) => { const z = 0.5 + 0.5 * cos(a * 10 + sin(r * 7) * 0.9); if (r > 0.9) return '#27818c'; if (r > 0.82) return '#fff3d8'; if (r < 0.3) return r < 0.09 ? '#ff8a5c' : r < 0.22 ? '#ffd166' : '#f7a93f'; if (r < 0.62 && z > (r - 0.3) * 2.6) return '#ffb84a'; return r > 0.74 ? '#57c4b0' : '#e9f3df'; };
const welle = (r, a) => { const w = r * 7 + a / TAU * 3 + 0.35 * sin(a * 6), f = w - Math.floor(w); return r > 0.92 ? '#f6c65a' : r < 0.13 ? '#ff8f7a' : f < 0.3 ? '#1f6f86' : f < 0.55 ? '#3fb3a6' : f < 0.72 ? '#a8e2cf' : '#fff3d8'; };
const kreisum = R => s => [cos(s / R) * R, -sin(s / R) * R, s / R + PI / 2];

// ---- Waren, etwa eine Einheit groß, Fuß auf y = 0
export const ITEM_B = {
  amphore: () => {
    const g = N(), M = { p: [0.02, 0, 0], r: [0.1, 0, -0.16] };
    g.add(dreh([[0, 0], [0.13, 0, 0.03], [0.15, 0.06, 0.03], [0.1, 0.12, 0.03], [0.36, 0.48, 0.2], [0.31, 0.76, 0.12], [0.115, 0.86, 0.06], [0.1, 1.02, 0.04], [0.19, 1.08, 0.03], [0.17, 1.13, 0.02], [0.09, 1.08], [0.07, 0.95]], 18, { k: 1 }), '#d9683a', { ...M, k: K.lack, mal: (c, x, y, z, u, v) => {
      c.lerp(F('#ff9c5e'), stufe(0.2, 0.7, y)); const w = 0.52 + 0.035 * sin(u * TAU * 6); if (y > 0.36 && y < 0.66) c.copy(F(y < w ? '#1d6f80' : '#fff0d2')); if ((y > 0.31 && y < 0.36) || (y > 0.66 && y < 0.71)) c.copy(F('#ffc84e')); if (y > 1.03) c.copy(F('#ffd98a')); } });
    for (const s of [-1, 1]) g.add(strang([[s * 0.11, 0.99, 0], [s * 0.33, 1.02, 0], [s * 0.4, 0.86, 0], [s * 0.3, 0.68, 0]], [0.045, 0.04, 0.045], { n: 6, rs: 5, kr: 1 }), '#e8804a', { ...M, k: K.lack, top: '#ffb070' });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(kugel(0.042, 5, 3), '#ff8f7a', { p: [M.p[0] + cos(a) * 0.35 + 0.075, 0.455 - cos(a) * 0.055 + sin(a) * 0.035, sin(a) * 0.35 + 0.045], k: K.lack }); }
    return fertig(g);
  },
  maske: () => { // lachende Ottersonne aus Gold
    const g = N(), Z = detail() ? 12 : 9, M = { p: [0, 0.37, 0], r: [-1.02, 0, 0] }, T = (geo, c, p, o = {}) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(...M.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...M.r)), new THREE.Vector3(1, 1, 1)); g.add(geo, c, { p, m, k: K.metall, ...o }); };
    const hl = r => 0.3 * sqrt(max(0, 1 - r * r)) + 0.02;
    T(flaeche((u, v) => { const a = u * TAU, z = 0.5 + 0.5 * cos(a * Z), k = v < 0.7 ? v / 0.7 : 1, R = v < 0.7 ? 0.42 * k : lerp(0.42, 0.5 + 0.16 * pow(z, 0.8), (v - 0.7) / 0.3); return [cos(a) * R, sin(a) * R, v < 0.7 ? hl(k) : 0.02 + 0.05 * z * (v < 0.9 ? 1 : 0)]; }, 36, 6, { zu: true, kehr: true }), '#ffbf3a', [0, 0, 0], { mal: (c, x, y, z, u, v) => { c.lerp(F('#fff0a6'), stufe(-0.3, 0.4, y)).lerp(F('#c9711c'), v > 0.68 && v < 0.78 ? 0.55 : 0); return 0.24; } });
    for (const s of [-1, 1]) { T(kugel(0.1, 8, 5), '#ffc94e', [s * 0.31, 0.32, 0.1], { s: [1, 1, 0.6], glow: 0.12 }); T(strang([[s * 0.24, 0.05, hl(0.55) + 0.02], [s * 0.15, 0.115, hl(0.42) + 0.035], [s * 0.065, 0.05, hl(0.2) + 0.03]], 0.024, { n: 3, rs: 4, kr: 1 }), '#6b2f10', [0, 0, 0], { k: K.lack }); T(kugel(0.07, 6, 4), '#ff9a5c', [s * 0.25, -0.07, hl(0.6)], { s: [1, 0.75, 0.35], glow: 0.15 }); for (const y of [-0.03, -0.09]) T(strang([[s * 0.13, -0.1 + y * 0.4, hl(0.35) + 0.05], [s * 0.3, -0.12 + y * 1.5, hl(0.75) + 0.05]], 0.011, { n: 1, rs: 3, kr: 1 }), '#8a4412', [0, 0, 0]); }
    T(kugel(0.13, 9, 5), '#ffe08a', [0, -0.1, hl(0.25) + 0.005], { s: [1.25, 0.8, 0.5], glow: 0.15 }); T(kugel(0.055, 6, 4), '#5a2410', [0, -0.05, hl(0.2) + 0.07], { s: [1.3, 0.85, 0.7], k: K.lack }); T(strang([[-0.13, -0.17, hl(0.5) + 0.03], [0, -0.23, hl(0.5) + 0.05], [0.13, -0.17, hl(0.5) + 0.03]], 0.02, { n: 4, rs: 4, kr: 1 }), '#6b2f10', [0, 0, 0], { k: K.lack });
    T(kugel(0.06, 6, 5), '#35c4b4', [0, 0.27, hl(0.62) + 0.01], { k: K.glas, glow: 0.5 }); return fertig(g, { stark: 0.5 });
  },
  ambra: () => N().add(kugel(0.45, 14, 9), '#e0a04a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  horn: () => N().add(kugel(0.45, 14, 9), '#f3d9b8', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  mondblume: () => N().add(kugel(0.45, 14, 9), '#cfc8ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  schnuppe: () => N().add(kugel(0.45, 14, 9), '#fff2b0', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
};

// ---- Wandstücke, 2,2 m lang entlang x, 4 bis 5 m hoch
export const WAND_B = [
  () => { // Stadtmauer mit Bogenfenster und runder Zinne
    const g = N(), r = rng(901), D = detail(); mauer(g, r, { a: -1.12, b: 1.12, y0: -1.4, oben: 3.55, d: 0.86, rh: 0.72, lang: 0.95, loch: [rundloch(0, 1.05, 0.86, 1.75)] });
    g.add(kiste(0.95, 1.9, 0.3, 0.04, { k: 1 }), '#2f8f92', { p: [0, 1.95, 0.12], k: K.lack, glow: 0.12, top: '#a8e0cc' }); kranz(g, r, 0, 2.37, 0.43, 0.24, 1.0, 5); g.add(kiste(1.2, 0.18, 1.08, 0.06, { k: 1 }), '#fbe9c6', { p: [0, 1.0, 0], k: K.stein });
    for (const s of [-1, 1]) for (const z of [-0.2]) { g.add(strang([[s * 0.42, 1.15, z], [0, 1.75, z], [-s * 0.4, 2.35, z]], 0.05, { n: 2, rs: 5 }), BRONZE, { k: K.metall, top: '#8fd6bd' }); }
    g.add(kiste(2.27, 0.3, 1.14, 0.09, { k: 1 }), '#fbe9c6', { p: [0, 3.66, 0], k: K.stein, mal: quader(r, 3.6, 0.25) }); g.add(kiste(1.24, 0.85, 0.9, 0.16, { k: 2, oben: 0.84 }), HONIG[0], { p: [0, 4.2, 0], k: K.stein, mal: quader(r, 4.2, 0.25) }); g.add(kugel(0.2, 10, 7), TUERKIS[1], { p: [0, 4.72, 0], s: [1, 0.85, 1], k: K.lack, top: '#b8f0dc' });
    pflanz(g, K.blatt, W => { for (const [x, z] of [[-0.75, -0.52], [0.86, -0.5]]) ranke(W, r, D ? 1 : 0, [[x, 3.85, z * 0.9], [x + 0.1, 3.2, z], [x - 0.12, 2.3, z], [x + 0.06, x < 0 ? 1.2 : 1.7, z]], { n: 12, b: D ? 0.32 : 0.26 }); }); return g.build({ zelle: 0.24, stark: 0.55 });
  },
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#e9e4d6', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#b8b4ea', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
];

// ---- Tore, Maße und Bewegung wie in m-tor.js
export const TOR_B = [
  () => { // Zwei Rundtürme, dazwischen ein flacher Bogen mit Bronzeflügeln. Das Sonnenschloss steigt beim Öffnen über das Tor
    const g = N(), r = rng(905), D = detail(), RX = 6.12, KY = 5.6, RY = 3.5, X = 7.62, R = 1.42, o = { r: 0 };
    for (const s of [-1, 1]) {
      const at = q => { const [x, z, w] = kreisum(R)(q); return [s * X + x, z, w]; }; mauer(g, r, { a: 0, b: TAU * R, y0: -1.4, oben: 10.8, d: 0.5, rh: 0.72, lang: 1.15, grob: 1.1, at, loch: [rundloch(R * PI * 1.5, 6.6, 0.8, 1.9)] });
      g.add(rolle(R - 0.1, 12, 0.05, 20), '#d8ab77', { p: [s * X, 4.7, 0], k: K.stein }); fenster(g, R * PI * 1.5, 6.6, 0.8, 1.9, at); kranz(g, r, R * PI * 1.5, 8.1, 0.4, 0.22, 0.75, 7, at);
      for (const y of [3.9, 10.9]) g.add(dreh([[R + 0.1, 0], [R + 0.38, 0.06, 0.08], [R + 0.38, 0.4, 0.1], [R, 0.5]], 26), '#fbe9c6', { p: [s * X, y, 0], k: K.stein, mal: quader(r, y, 0.3) });
      ziegel(g, { p: [s * X, 11.3, 0], R: R + 0.5, H: 2.9, m: 16, n: 8, bauch: 1.05, seed: s + 3 }); g.add(kugel(0.3, 12, 8), '#ffcf5a', { p: [s * X, 14.4, 0], k: K.metall, glow: 0.2 }); g.add(strang([[s * X, 14.5, 0], [s * X, 15.4, 0]], [0.09, 0.02], { n: 1, rs: 6 }), '#ffcf5a', { k: K.metall });
      pflanz(g, K.blatt, W => { for (const a of [-1.9, -1.2]) ranke(W, r, D ? 1 : 0, [0, 1, 2, 3, 4].map(i => { const w = a * s + (s < 0 ? PI : 0) + 0.12 * sin(i * 2 + a); return [s * X + cos(w) * (R + 0.35), 10.6 - i * 2.1, sin(w) * (R + 0.35)]; }), { n: 34, b: 0.36 }); }); koralle(g, r, D ? 1 : 0, [s * (X + 0.9), -0.1, -1.6], 1.9, s < 0 ? KOR.rosa : KOR.gold); koralle(g, r, D ? 1 : 0, [s * (X + 0.5), -0.1, 1.7], 1.5, KOR.lila);
    }
    mauer(g, r, { a: -6.35, b: 6.35, y0: 5.4, oben: 10.6, d: 1.5, rh: 0.66, lang: 1.15, gruen: 0.6, loch: [y => { const k = (y - KY) / (RY + 0.45); return k > 1 ? null : [-(RX + 0.45) * sqrt(1 - max(0, k) ** 2), (RX + 0.45) * sqrt(1 - max(0, k) ** 2)]; }] }); kranz(g, r, 0, KY, RX, 0.62, 1.8, 19, undefined, '#fbe9c6', RY);
    g.add(kiste(12.6, 0.36, 2, 0.1, { k: 1 }), '#fbe9c6', { p: [0, 10.75, 0], k: K.stein, mal: quader(r, 10, 0.4) }); for (let i = 0; i < 7; i++) if (i !== 3) g.add(kiste(1.05, 0.95, 1.2, 0.16, { k: D ? 2 : 1, oben: 0.86 }), HONIG[i % 5], { p: [(i - 3) * 1.66, 11.35, 0], k: K.stein, mal: quader(r, 11, 0.4) });
    g.add(dreh([[0, 0], [1.5, 0, 0.1], [1.5, 0.5, 0.15], [0, 0.5]], 30), '#fbe9c6', { p: [0, 11.3, -0.72], r: [PI / 2, 0, 0], k: K.stein, mal: quader(r, 11, 0) }); g.add(kiste(2.6, 1.2, 1.3, 0.2, { k: 1 }), HONIG[2], { p: [0, 11.2, 0.05], k: K.stein, mal: quader(r, 11, 0.2) });
    // Flügel, Scharnier bei x = 0, Mitte des Tors bei x = 6.35
    const w = N(), B = 6.33, top = x => KY + RY * sqrt(max(0, 1 - ((B - x) / 6.33) ** 2)) + 0.12, bz = (c, x, y, z) => { c.lerp(F('#7fd0b4'), 0.55 * stufe(0.05, 0.6, noise(x * 0.8, y * 0.55 + 3) + 0.4 * stufe(3, 0, y))).lerp(F('#8a5a2c'), 0.35 * stufe(0.2, 0.6, noise(x * 0.5 + 9, y * 0.4))); }, sp = D ? 8 : 4;
    const um = [[0, -0.5], [B, -0.5]]; for (let i = 0; i <= sp; i++) { const x = B * (1 - i / sp); um.push([x, top(x)]); } w.add(platte(um, 0.2, 0.05), '#c98a44', { k: K.metall, mal: bz });
    for (const [x0, x1, y0, y1] of [[0.35, 2.05, 0.25, 2.4], [2.35, 4.05, 0.25, 2.4], [4.35, 6.05, 0.25, 1.9], [0.45, 2.05, 2.75, 4.7], [2.35, 4.05, 2.75, 4.7], [2.35, 4.05, 5.05, 7.3]]) { w.add(kiste(x1 - x0, y1 - y0, 0.14, 0.12, { k: 2 }), '#eab062', { p: [(x0 + x1) / 2, (y0 + y1) / 2, -0.1], k: K.metall, mal: bz }); w.add(kugel(min(x1 - x0, y1 - y0) * 0.36, 18, 7), '#ffd98a', { p: [(x0 + x1) / 2, (y0 + y1) / 2, -0.14], s: [1, 1, 0.3], k: K.metall, mal: (c, x, y) => { c.lerp(F('#3f8f84'), 0.6 * (0.5 + 0.5 * cos(atan2(y, x) * 9))); } }); }
    for (const y of [0, 2.58, 4.88]) { w.add(kiste(B - 0.1, 0.24, 0.3, 0.07, { k: 1 }), BRONZE, { p: [B / 2, y, 0], k: K.metall, top: '#8fd6bd' }); for (let i = 0; i < 9; i++) w.add(kugel(0.085, 7, 5), '#ffd98a', { p: [0.4 + i * 0.7, y, -0.16], k: K.metall }); } w.add(kiste(0.26, 9.2, 0.3, 0.08, { k: 1 }), BRONZE, { p: [B - 0.14, 4.1, 0], k: K.metall }); w.add(kiste(0.3, 6.2, 0.36, 0.1, { k: 1 }), BRONZE, { p: [0.12, 2.6, 0], k: K.metall });
    // Schloss: Sonne mit Schneckenstrahlen
    const l = N(); l.add(rolle(1.0, 0.2, 0.06, 32), '#c9822e', { r: [PI / 2, 0, 0], k: K.metall }).add(zahn(1.28, 12, 0.26, 0.16, 0.8, { f: 0.04 }), '#ffc64a', { k: K.metall, glow: 0.12 }).add(kugel(0.62, 22, 12), '#ffd86a', { p: [0, 0, -0.08], s: [1, 1, 0.4], k: K.metall, glow: 0.35 }).add(ring(0.8, 0.07, 28, 7), TUERKIS[1], { p: [0, 0, -0.12], k: K.lack }); for (const s of [-1, 1]) l.add(strang([[s * 0.34, 0.06, -0.3], [s * 0.22, 0.16, -0.33], [s * 0.1, 0.06, -0.33]], 0.03, { n: 4, rs: 5 }), '#7a3a14', { k: K.lack }); l.add(strang([[-0.2, -0.14, -0.31], [0, -0.23, -0.31], [0.2, -0.14, -0.31]], 0.03, { n: 5, rs: 5 }), '#7a3a14', { k: K.lack });
    const z = N(); z.add(zahn(0.95, 12, 0.2, 0.24, 0.5, { f: 0.04 }), '#d98a25', { k: K.metall, top: '#ffdf83' }).add(rolle(0.2, 0.4, 0.05, 12), '#ffdf83', { r: [PI / 2, 0, 0], k: K.metall }); for (let i = 0; i < 5; i++) z.add(latte([0, 0, 0], [cos(i * TAU / 5) * 0.6, sin(i * TAU / 5) * 0.6, 0], 0.14, 0.14, { k: 1 }), BRONZE, { k: K.metall });
    const auf = k => { const e = clamp((k - 0.26) / 0.62, 0, 1), f = e < 0.5 ? 4 * e * e * e : 1 - pow(-2 * e + 2, 3) / 2; return f + 0.035 * sin(clamp((k - 0.8) / 0.2, 0, 1) * PI) * (1 - o.r); }, W = w.build({ zelle: 0.3, stark: 0.5 }), Z = z.build({ zelle: 0.2 });
    return { fest: g.build({ zelle: 0.3, stark: 0.55 }), lose: [...[-1, 1].map(s => [s < 0 ? W : null, (m, k) => { m.position.set(s * 6.34, 0, 0.75); m.scale.x = -s; m.rotation.y = s * auf(k) * PI / 2; }]), [l.build({ zelle: 0.14 }), (m, k, T) => { const e = ease(clamp(k / 0.7, 0, 1)); m.position.set(0, lerp(3.75, 11.55, e), lerp(0.38, -1.02, stufe(0, 0.35, k))); m.rotation.z = e * TAU * 1.5 + (k > 0.99 ? sin(T * 0.5) * 0.06 : 0); const p = 1 + 0.14 * sin(clamp((k - 0.68) / 0.2, 0, 1) * PI); m.scale.set(p, p, p); }], ...[-1, 1].map(s => [s < 0 ? Z : null, (m, k) => { m.position.set(s * 7.55, 5.1, -1.72); m.rotation.z = -s * ease(clamp(k / 0.9, 0, 1)) * TAU * 1.25; }])] };
  },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#e9e4d6', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#e9e4d6', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#b8b4ea', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#b8b4ea', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
];

// ---- Dekoration: name(q) mit q 1 fein, 0 grob
export const DECO_B = {
  // ---- Versunkene Stadt
  rundtempel(q = 1) { // Rundtempel auf vier Stufen, Kuppel zwischen goldenen Rippen halb offen, innen ein Brunnen
    return baue(q, g => {
      const r = rng(911), D = detail(), PO = 2.1;
      for (let i = 0; i < 4; i++) { const R = 14.4 - i * 1.15; mauer(g, r, { a: 0, b: TAU * (R - 0.6), y0: i ? i * PO / 4 : -0.7, oben: (i + 1) * PO / 4 + 0.02, rh: i ? PO / 4 : PO / 8 + 0.35, d: 1.5, lang: D ? 2.7 : 3, at: kreisum(R - 0.6), gruen: 0.8, farben: i % 2 ? HONIG : HONIG.slice(0, 3) }); }
      g.add(rolle(11.2, 0.3, 0.05, 48), '#f0d6a8', { p: [0, PO - 0.17, 0], k: K.stein }); mosaik(g, 8.7, D ? 0.4 : 1.4, sonne, PO + 0.02);
      // Freitreppe nach vorn
      for (let i = 0; i < 5; i++) g.add(kiste(6.4, PO / 5 + 0.3, 1.1, 0.09, { k: 1, nx: 1 }), HONIG[(i * 2) % 5], { p: [0, PO - (i + 0.5) * PO / 5 - 0.15, 12.0 + i * 0.95], k: K.stein, mal: quader(r, 1, 0.4) }); for (const s of [-1, 1]) { g.add(kiste(1.3, 1.5, 5.6, 0.2, { k: 2 }), '#fbe9c6', { p: [s * 3.8, 0.55, 13.9], k: K.stein, mal: quader(r, 0.6, 0.8) }); lampe(g, r, [s * 3.8, 1.3, 16.1], 0.8); }
      // Säulenring, zwei Säulen sind gebrochen
      const n = 12, RS = 9.55, HS = 7.4; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU - PI / 2, x = cos(a) * RS, z = -sin(a) * RS; saeule(g, r, [x, PO, z], HS, 0.62, { bruch: i === 7 ? 3.4 : i === 8 ? 1.9 : 0, gruen: 0.7 }); }
      const a0 = 9 / n * TAU - PI / 2 + 0.12, wd = TAU * 9.85 / 12 , Y = PO + HS, geb = (R0, R1, h, y, col, k = 2) => { g.add(dreh([[R0, 0], [R1, 0, 0.06], [R1, h, 0.1], [R0, h]], D ? 60 : 30, { ab: a0, bogen: wd, k: 1 }), col, { p: [0, y, 0], k: K.stein, mal: quader(r, y, 0.5) }); for (const w of [a0, a0 + wd]) g.add(kiste(R1 - R0, h * 1.02, 0.5, 0.08, { k: 1 }), col, { p: [cos(w) * (R0 + R1) / 2, y + h / 2, -sin(w) * (R0 + R1) / 2], r: [0, w, 0], k: K.stein, mal: quader(r, y, 0.5) }); }; geb(8.8, 10.35, 0.75, Y, '#f6ddb0'); geb(8.8, 10.1, 0.8, Y + 0.75, '#eac696', 1); geb(8.6, 10.75, 0.42, Y + 1.5, '#fbe9c6');
      pflanz(g, K.lack, W => { const m = D ? 132 : 40; for (let j = 0; j < (D ? 3 : 1); j++) for (let i = 0; i < m; i++) { const w0 = a0 + (i + 0.06) / m * wd, w1 = a0 + (i + 0.94) / m * wd, h = D ? 0.22 : 0.68, y0 = Y + 0.8 + j * 0.235, k = (i + j * 2) % 11, c = hex(k < 4 ? '#1f7f8c' : k < 7 ? '#57c4b0' : k < 9 ? '#fff3d8' : '#ffb84a'), b = W.n; for (const [w, y] of [[w0, y0], [w1, y0], [w1, y0 + h], [w0, y0 + h]]) { W.P.push(cos(w) * 10.13, y, -sin(w) * 10.13); W.N.push(cos(w), 0, -sin(w)); W.C.push(...c); W.L.push(0); W.S.push(0); } W.I.push(b, b + 1, b + 2, b, b + 2, b + 3); } });
      // Oberer Kranz mit Bogenfenstern, darauf die Kuppel
      const RT = 8.0, at = kreisum(RT), U = TAU * RT, Y2 = Y + 1.9, nf = 10, um = U / nf, loch = Array.from({ length: nf }, (_, i) => rundloch((i + 0.5) * um, Y2 + 0.5, 1.5, 2.2)); mauer(g, r, { a: 0, b: U, y0: Y2 - 0.1, oben: Y2 + 3.1, rh: 0.64, lang: D ? 1.5 : 2, d: 0.7, at, loch, gruen: 0.35 }); for (let i = 0; i < nf; i++) { kranz(g, r, (i + 0.5) * um, Y2 + 1.95, 0.75, 0.3, 1.0, D ? 7 : 5, at); if (D && i % 3 !== 1) fenster(g, (i + 0.5) * um, Y2 + 0.5, 1.5, 2.2, at, i % 2); }
      const Y3 = Y2 + 3.05; g.add(dreh([[7.4, 0], [8.75, 0.05, 0.1], [8.75, 0.45, 0.15], [7.4, 0.5]], 64), '#fbe9c6', { p: [0, Y3, 0], k: K.stein, mal: quader(r, Y3, 0.3) });
      const HK = 5.6, RK = 8.1, nr = 10, off = { 7: 0.42, 8: 0.2, 9: 0.55 }; for (let i = 0; i < nr; i++) { const a = i / nr * TAU - PI / 2, P = []; for (let k = 0; k <= 8; k++) { const t = k / 8 * PI / 2 * 0.94; P.push([cos(a) * (RK * pow(cos(t), 0.82) + 0.12), Y3 + 0.4 + HK * sin(t) + 0.08, -sin(a) * (RK * pow(cos(t), 0.82) + 0.12)]); } g.add(strang(P, t => 0.26 - 0.1 * t, { n: 12, rs: 7 }), '#f0b445', { k: K.metall, top: '#ffe08a' }); ziegel(g, { p: [0, Y3 + 0.4, 0], R: RK, H: HK, m: D ? 44 : 20, n: D ? 15 : 8, ab: a, bog: TAU / nr, v1: off[i] ?? 0.94, seed: i * 5 }); }
      g.add(dreh([[0, 0], [1.25, 0, 0.1], [1.25, 0.35, 0.12], [0.75, 0.45, 0.1], [0.7, 1.7, 0.1], [1.05, 1.8, 0.08], [0.9, 2.1, 0.2], [0.2, 2.9, 0.1], [0, 3]], 26), '#f0b445', { p: [0, Y3 + 0.4 + HK * 0.97, 0], k: K.metall, top: '#ffe08a' }); g.add(kugel(0.5, 18, 12), '#ffe9ad', { p: [0, Y3 + 0.4 + HK * 0.97 + 3.25, 0], k: K.glas, glow: 1.2 });
      if (D) brunnen(g, r, [0, PO, 0], 1.25);
      // Bewuchs: Ranken von der Kuppel, Korallen an den Stufen, gestürzte Trommeln
      pflanz(g, K.blatt, W => { for (let i = 0; i < 15; i += D ? 1 : 2) { const a = i / 15 * TAU + r() * 0.2, l = 2 + r() * 3.5, R0 = 8.95; ranke(W, r, q, [0, 1, 2, 3].map(k => { const w = a + 0.05 * sin(k * 2 + i), R = k ? 10.9 : R0; return [cos(w) * R, Y3 - 2.8 - (k ? 0.1 + l * (k - 0.6) / 2.4 : -1.2), -sin(w) * R]; }), { n: 17, b: 0.6, dick: 0.08 }); } for (let i = 0; i < 9 * D; i++) { const a = i / 9 * TAU + 0.3; ranke(W, r, q, [0, 1, 2, 3, 4].map(k => { const t = k / 4 * 0.9; return [cos(a + 0.07 * sin(k * 2)) * (RK * cos(t) ** 0.82 + 0.35), Y3 + 0.5 + HK * sin(t), -sin(a + 0.07 * sin(k * 2)) * (RK * cos(t) ** 0.82 + 0.35)]; }), { n: 15, b: 0.6, dick: 0.08 }); } });
      const kor = [KOR.rosa, KOR.gold, KOR.lila]; for (let i = 0; i < 9; i++) { const a = -PI / 2 + 0.55 + i / 9 * (TAU - 1.1), R = 14.9 + r() * 1.6; koralle(g, r, q, [cos(a) * R, -0.2, -sin(a) * R], 2.4 + r() * 1.8, kor[i % 3]); }
      for (const [x, z, w] of [[-12.5, 10.8, 0.7], [-16.4, 8.2, 1.9]]) g.add(strang([[-1, 0.62, 0], [1, 0.62, 0]], 0.62, { n: 1, rs: 24, ende: 'flach', riffel: u => 1 + 0.05 * cos(u * TAU * 9) }), HONIG[1], { p: [x, 0, z], r: [0, w, 0], k: K.stein, mal: quader(r, 0.6, 1) });
      // Zwei Seepferde wachen am Platz, zwei Wasserbecken neben der Treppe
      for (const a of [0.9, PI - 0.9]) seepferd(g, r, [cos(a) * 21, -0.1, sin(a) * 21], 1.2, a < 1.5 ? -0.3 : 0.3); for (const s of [-1, 1]) { g.add(dreh([[0, -0.4], [3, -0.4], [3.1, 0.55, 0.15], [2.55, 0.6, 0.12], [2.5, 0.3]], 40), '#fbe9c6', { p: [s * 9.5, 0, 17.2], k: K.stein, mal: quader(r, 0, 0.7) }); g.add(rolle(2.55, 0.1, 0.02, 32), '#5fd8d2', { p: [s * 9.5, 0.36, 17.2], k: K.glas, glow: 0.35 }); g.add(stein(0.5, 0.15, s + 4, 1.2, 0.5, 1, 14, 8), '#f0808c', { p: [s * 9.5, 0.45, 17.2], k: K.haut, top: '#ffd2c0' }); }
      mosaik(g, 4.4, D ? 0.29 : 1.1, welle, 0.13, [0, 21.6]);
    }, { zelle: q ? 0.45 : 0.8, weit: 2.2, stark: 0.8 });
  },
  stadthaus(q = 1) { // rundes Haus mit Schuppenkuppel, eine Seite ist eingefallen
    return baue(q, g => {
      const r = rng(921), D = detail(), R = 2.7, U = TAU * R, at = kreisum(R), T = U * 0.75, ecke = s => 6.4 - 2.6 * stufe(1.9, 0.2, abs(s - U * 0.32)) + 0.35 * sin(s * 3);
      const fl = [[T, -0.4, 1.35, 3], [T - 2.9, 1.1, 0.85, 1.5], [T + 2.9, 1.1, 0.85, 1.5], [T - 1.5, 4.1, 0.8, 1.35], [T + 1.5, 4.1, 0.8, 1.35], [T - 4.4, 4.1, 0.8, 1.35], [T + 3.9 - U, 4.1, 0.8, 1.35], [U * 0.5, 1.3, 0.85, 1.5]];
      mauer(g, r, { a: 0, b: U, oben: 6.4, hoch: ecke, loch: fl.map(f => rundloch(...f)), at, rh: 0.62, lang: 1.15, grob: 1.7, d: 0.46 }); fl.forEach(([m, y, w, h], i) => { kranz(g, r, m, y + h - w / 2, w / 2, 0.24, 0.66, D ? i ? 6 : 8 : 4, at); if (i && D) { const [x, z, a] = at(m); g.add(kiste(w + 0.4, 0.17, 0.72, 0.05, { k: 1 }), '#fbe9c6', { p: [x, y - 0.06, z], r: [0, a, 0], k: K.stein }); if (i % 3) fenster(g, m, y, w, h, at, i % 2); } });
      g.add(rolle(R - 0.3, 0.2, 0.04, 26), '#caa074', { p: [0, 3.45, 0], k: K.stein }).add(dreh([[R - 0.2, 0], [R + 0.42, 0.05, 0.08], [R + 0.42, 0.24, 0.08], [R - 0.2, 0.3]], 34), '#fbe9c6', { p: [0, 3.42, 0], k: K.stein, mal: quader(r, 3, 0.4) });
      const e = U * 0.32 / R; g.add(dreh([[R - 0.3, 0], [R + 0.5, 0.05, 0.08], [R + 0.5, 0.3, 0.1], [R - 0.3, 0.36]], 30, { ab: e + 0.95, bogen: TAU - 1.9 }), '#fbe9c6', { p: [0, 6.3, 0], k: K.stein, mal: quader(r, 6, 0.4) }); ziegel(g, { p: [0, 6.6, 0], R: R + 0.42, H: 2.9, m: 22, n: 9, ab: e + 0.95, bog: TAU - 1.9, seed: 7 }); ziegel(g, { p: [0, 6.6, 0], R: R + 0.4, H: 2.9, m: 22, n: 9, ab: e - 0.95, bog: 1.9, v0: 0.6, seed: 9 }); g.add(dreh([[0.42, 0], [0.5, 0.12, 0.05], [0.2, 0.4, 0.08], [0.26, 0.6, 0.05], [0, 0.95]], 14), '#f0b445', { p: [0, 9.42, 0], k: K.metall, top: '#ffe08a' });
      for (let i = 0; i < 3; i++) g.add(kiste(2.3 - i * 0.12, 0.3, 0.6, 0.07, { k: 1 }), HONIG[i], { p: [0, 0.02 + (2 - i) * 0.02, R + 0.45 + i * 0.5], k: K.stein, mal: quader(r, 0.1, 0.5) });
      for (const [x, z, w, s] of [[-2.6, 2.6, 0.5, 1], [-1.6, -3.3, 1.2, 1.2], [-3.2, 1.6, 2, 0.8], [-2.2, 3.5, 2.6, 0.7]]) g.add(kiste(0.9 * s, 0.5 * s, 0.6 * s, 0.09, { k: 1 }), HONIG[3], { p: [x, 0.16 * s, z], r: [0.1, w, 0.12], k: K.stein, mal: quader(r, 0.2, 1) });
      pflanz(g, K.blatt, W => { for (const [w, y, l] of [[0.15, 6.4, 3.4], [-0.75, 6.4, 5.2], [1.1, 6.4, 4.6], [2.6, 6.4, 5], [3.9, 6.4, 4.4]]) { const a = -PI / 2 + w; ranke(W, r, q, [0, 1, 2, 3].map(k => { const b = a + 0.11 * sin(k * 2.1 + w), Rk = R + (k ? 0.42 : 0.62); return [cos(b) * Rk, y - k * l / 3, -sin(b) * Rk]; }), { n: 24, b: 0.34 }); } });
      koralle(g, r, q, [2.4, -0.1, 2.5], 1.9, KOR.rosa); koralle(g, r, q, [-3.1, -0.1, -1.6], 1.6, KOR.gold);
    }, { zelle: 0.24, weit: 1.6 });
  },
  hausruine(q = 1) { // zwei Wände einer eingestürzten Ecke, innen die Treppe ins Nichts
    return baue(q, g => {
      const r = rng(931), L = 6, a1 = s => [s - 3, -2.4, 0], a2 = s => [-2.75, 3.2 - s, PI / 2], h1 = s => 7 - 4.6 * stufe(2.2, 6, s) + 0.4 * sin(s * 2.7), h2 = s => 2.2 + 4.8 * stufe(1.6, 5, s) + 0.35 * sin(s * 3.1); // zwei Zeilen Fenster
      const f1 = [[1.6, 0.9, 1, 1.7], [4.1, 0.9, 1, 1.7], [1.8, 4, 0.95, 1.6]], f2 = [[2.1, -0.4, 1.4, 2.8], [4.2, 4, 0.95, 1.6]]; mauer(g, r, { a: 0, b: L, oben: 7.2, hoch: h1, at: a1, loch: f1.map(f => rundloch(...f)), rh: 0.6, lang: 1.15 }); mauer(g, r, { a: 0, b: L - 0.3, oben: 7.2, hoch: h2, at: a2, loch: f2.map(f => rundloch(...f)), rh: 0.6, lang: 1.15 });
      for (const [l, at] of [[f1, a1], [f2, a2]]) l.forEach(([m, y, w, h], i) => { kranz(g, r, m, y + h - w / 2, w / 2, 0.26, 0.7, 7, at); if (y > 0) { const [x, z, a] = at(m); g.add(kiste(w + 0.45, 0.18, 0.76, 0.05, { k: 1 }), '#fbe9c6', { p: [x, y - 0.06, z], r: [0, a, 0], k: K.stein }); } if (i === 1 && at === a1) fenster(g, m, y, w, h, at, 1); });
      for (let i = 0; i < 5; i++) g.add(latte([-2.6, 3.42, -1.9 + i * 0.95 - 0.3], [-2.6 + [4.6, 3.2, 2.4, 1.6, 1][i], 3.42, -1.9 + i * 0.95 - 0.3], 0.26, 0.26, { k: 1 }), '#9a6a4c', { k: K.holz, top: '#d8a878' }); g.add(kiste(2.6, 0.12, 2.2, 0.04, { k: 1 }), '#eac088', { p: [-1.3, 3.62, -1.2], k: K.stein, mal: quader(r, 3.6, 0.6) });
      for (let i = 0; i < 6; i++) g.add(kiste(1.25, 0.3 + i * 0.36, 0.5, 0.06, { k: 1 }), HONIG[i % 5], { p: [2.55 - 0 * i, 0.15 + i * 0.18 - 0.2, 1.2 - i * 0.48], k: K.stein, mal: quader(r, i * 0.3, 0.6) });
      for (const [x, z, w, s] of [[1.2, 0.6, 0.4, 1], [0.1, 1.9, 1.5, 0.8], [3.6, -1.2, 0.8, 1.1], [2.6, 2.6, 2.4, 0.7], [-1.2, 2.9, 0.2, 0.9]]) g.add(kiste(1 * s, 0.55 * s, 0.7 * s, 0.09, { k: 1 }), HONIG[(s * 10 | 0) % 5], { p: [x, 0.18 * s, z], r: [0.12, w, 0.1], k: K.stein, mal: quader(r, 0.2, 1) }); krugGeo(g, [0.2, 0, -1.5], 1.1, '#d9683a'); krugGeo(g, [-0.7, 0, -1.75], 0.8, '#3fa79c');
      pflanz(g, K.blatt, W => { for (const [s, l, at, o] of [[0.6, 4.6, a1, 0.38], [2.9, 3.4, a1, 0.38], [4.9, 2.2, a1, 0.38], [5.2, 5, a2, -0.38], [3.3, 3.6, a2, -0.38], [1.1, 1.7, a2, -0.38]]) { const H = (at === a1 ? h1 : h2)(s) + 0.1; ranke(W, r, q, [0, 1, 2, 3].map(k => { const [x, z] = at(s + 0.18 * sin(k * 2.2 + s)); return at === a1 ? [x, H - k * l / 3, z + (k ? o : 0)] : [x - (k ? o : 0), H - k * l / 3, z]; }), { n: 24, b: 0.36 }); } });
      koralle(g, r, q, [3.4, -0.1, -2.4], 2.2, KOR.lila); koralle(g, r, q, [-3.3, -0.1, 3.4], 1.7, KOR.rosa); g.add(kiste(6.2, 0.16, 5.8, 0.05, { k: 1 }), '#e2bd8c', { p: [0.1, -0.03, 0.2], k: K.stein, mal: quader(r, 0, 0.5) });
    }, { zelle: 0.26, weit: 1.6 });
  },
  saeule(q = 1) { return baue(q, g => { const r = rng(941); saeule(g, r, [0, 0, 0], 6.2, 0.55, {}); pflanz(g, K.blatt, W => ranke(W, r, q, Array.from({ length: 9 }, (_, i) => { const a = i * 0.95, R = 0.62 - i * 0.008; return [cos(a) * R, 0.2 + i * 0.6, sin(a) * R]; }), { n: 34, b: 0.32 })); koralle(g, r, q, [0.7, -0.1, 0.5], 1.1, KOR.rosa); }, { zelle: 0.2 }); },
  saeulenstumpf(q = 1) { // gebrochen, die Trommeln liegen daneben
    return baue(q, g => { const r = rng(943); saeule(g, r, [0, 0, 0], 6.2, 0.6, { bruch: 2.3 }); for (const [x, z, w, l, k] of [[1.9, 0.5, 0.35, 0.95, 0.56], [3.7, 1.4, 0.75, 0.7, 0.53]]) g.add(strang([[-l, k, 0], [l, k, 0]], k, { n: 1, rs: 32, ende: 'flach', riffel: u => 1 + (q ? 0.06 : 0) * cos(u * TAU * 8) }), HONIG[2], { p: [x, -0.08, z], r: [0, w, 0.04], k: K.stein, mal: (c, X, Y, Z, u, v) => { quader(r, 0.6, 1)(c, X, Y - 0.6, Z, u, v, 0); if (v > 1.5) c.lerp(F('#fff6de'), 0.5); } }); pflanz(g, K.blatt, W => ranke(W, r, q, [[-0.4, 2.35, 0.2], [-0.66, 1.9, 0.3], [-0.62, 1.1, 0.5], [-0.8, 0.3, 0.8], [-1.6, 0.08, 1.1]], { n: 26, b: 0.34 })); koralle(g, r, q, [0.9, -0.1, -0.8], 1.4, KOR.gold); }, { zelle: 0.2 });
  },
  torbogen(q = 1) { // freistehender Straßenbogen mit Hängelaterne
    return baue(q, g => {
      const r = rng(951), at = s => [s, 0, 0]; mauer(g, r, { a: -3.9, b: 3.9, oben: 7.4, hoch: s => 7.4 - 2.6 * stufe(1.6, 3.9, s), loch: [rundloch(0, -0.5, 4.8, 6.2)], d: 1.1, rh: 0.6, lang: 1.05 }); kranz(g, r, 0, 3.3, 2.4, 0.5, 1.4, 13); g.add(kiste(5.9, 0.3, 1.5, 0.08, { k: 1 }), '#fbe9c6', { p: [-0.95, 7.5, 0], k: K.stein, mal: quader(r, 7, 0.5) });
      for (const s of [-1, 1]) g.add(kiste(1.85, 0.32, 1.45, 0.08, { k: 1 }), '#fbe9c6', { p: [s * 3.15, 3.25, 0], k: K.stein, mal: quader(r, 3, 0.5) }); g.add(strang([[0, 5.6, 0], [0, 4.7, 0]], 0.03, { n: 1, rs: 5 }), BRONZE, { k: K.metall }).add(kugel(0.34, 16, 10), '#ffe2a0', { p: [0, 4.4, 0], k: K.glas, glow: 1.1 }).add(dreh([[0.42, 0], [0.36, 0.1, 0.04], [0.1, 0.34, 0.05], [0, 0.36]], 16), BRONZE, { p: [0, 4.6, 0], k: K.metall, top: '#8fd6bd' });
      pflanz(g, K.blatt, W => { for (const [x, l, z] of [[-3.2, 5.6, 0.62], [-1.9, 2.4, 0.66], [0.6, 1.9, 0.66], [2.4, 3.6, 0.62], [3.4, 3.2, -0.6], [-2.6, 4.6, -0.62], [-0.4, 1.6, -0.66]]) ranke(W, r, q, [0, 1, 2, 3].map(k => [x + 0.16 * sin(k * 2 + x), 7.4 - 2.6 * stufe(1.6, 3.9, x) - k * l / 3 + 0.1, k ? z : z * 0.6]), { n: 22, b: 0.36 }); }); koralle(g, r, q, [3.6, -0.1, 1], 1.7, KOR.gold); koralle(g, r, q, [-3.9, -0.1, -0.8], 1.9, KOR.rosa);
    }, { zelle: 0.26, weit: 1.6 });
  },
  seepferd(q = 1) { return baue(q, g => seepferd(g, rng(961), [0, 0, 0], 1), { zelle: 0.16 }); },
  muschelbrunnen(q = 1) { // aufgestellte Muschel mit leuchtender Perle über einem Becken
    return baue(q, g => {
      const r = rng(963), f = faecher({ r: 1.5, bog: 1.35, hoch: 0.6, rip: 7, tief: 0.12, rand: 0.07, z0: -0.3 }), M = { p: [0, 0.75, -0.55], r: [-PI / 2 + 0.22, 0, 0] }; g.add(dreh([[0, -0.4], [2.1, -0.4], [2.2, 0.62, 0.14], [1.75, 0.68, 0.12], [1.7, 0.35]], 34), '#fbe9c6', { k: K.stein, mal: quader(r, 0.2, 0.9) }).add(rolle(1.75, 0.1, 0.02, 28), '#5fd8d2', { p: [0, 0.42, 0], k: K.glas, glow: 0.35 });
      const farbe = (a, b) => (c, x, y, z, u, v) => { const w = 0.5 + 0.5 * cos(u * 7 * TAU); c.copy(F(a)).lerp(F(b), stufe(0, 0.8, v)).lerp(F('#fff3d8'), w * 0.45 * v).lerp(F('#6f9468'), 0.35 * stufe(0.2, 0.7, noise(x * 1.4, z * 1.4 + 4))); }; g.add(flaeche((u, v) => f(u, v), 56, 12, { kehr: true, min: 28 }), '#fff', { ...M, k: K.stein, mal: farbe('#d98a78', '#f8d2b4') }).add(flaeche((u, v) => { const p = f(u, v); return [p[0], p[1] - 0.12 * (1 - v ** 6), p[2]]; }, 56, 8, { min: 28 }), '#fff', { ...M, k: K.lack, mal: farbe('#ff9f94', '#ffe4d2') });
      g.add(kugel(0.52, 22, 14), '#fff4e2', { p: [0, 1.15, 0.25], k: K.lack, glow: 0.75, top: '#ffe0ea' }); g.add(dreh([[0, 0], [0.5, 0, 0.06], [0.36, 0.4, 0.1], [0.5, 0.55, 0.06], [0, 0.6]], 18), '#fbe9c6', { p: [0, 0.2, 0.25], k: K.stein }); koralle(g, r, q, [1.9, 0, 1.1], 1.2, KOR.rosa); koralle(g, r, q, [-2.1, -0.1, 0.4], 1.5, KOR.lila); pflanz(g, K.blatt, W => ranke(W, r, q, [[-1.4, 2.6, -1], [-1.75, 1.7, -0.7], [-1.9, 0.8, -0.2], [-2, 0.2, 0.7]], { n: 22, b: 0.3 }));
    }, { zelle: 0.18 });
  },
  mosaikplatz(q = 1) { return baue(q, g => { const r = rng(971); g.add(dreh([[0, -0.5], [2.75, -0.5], [2.75, 0.06, 0.08], [0, 0.07]], 40, { form: u => 1 + 0.05 * noise(u * 26, 3) }), '#eac696', { k: K.stein, mal: quader(r, 0, 0.8) }); mosaik(g, 2.6, q ? 0.165 : 0.52, sonne, 0.075); }, { zelle: 0 }); },
  mosaikwelle(q = 1) { return baue(q, g => { const r = rng(973); g.add(dreh([[0, -0.5], [2.35, -0.5], [2.35, 0.06, 0.08], [0, 0.07]], 36, { form: u => 1 + 0.07 * noise(u * 22, 9) }), '#eac696', { k: K.stein, mal: quader(r, 0, 0.8) }); mosaik(g, 2.2, q ? 0.165 : 0.5, welle, 0.075, [0, 0], 0.3); }, { zelle: 0 }); },
  freitreppe(q = 1) { // ein Stück Treppe mit Wangen, oben ein Krug
    return baue(q, g => { const r = rng(975); for (let i = 0; i < 6; i++) g.add(kiste(3, 0.34 * (i + 1) + 0.4, 0.6, 0.08, { k: 1 }), HONIG[(i * 2) % 5], { p: [0, 0.17 * (i + 1) - 0.2, 1.4 - i * 0.55], k: K.stein, mal: quader(r, i * 0.2, 0.6) }); g.add(kiste(3, 2.6, 1.3, 0.1, { k: 1 }), HONIG[0], { p: [0, 0.85, -2.25], k: K.stein, mal: quader(r, 1, 0.8) }); for (const s of [-1, 1]) { mauer(g, r, { a: -2.9, b: s < 0 ? 1.8 : 0.4, oben: 2.9, hoch: t => 2.9 - 0.62 * max(0, t + 1.6), at: t => [s * 1.75, t, PI / 2], d: 0.5, rh: 0.5, lang: 0.9 }); } krugGeo(g, [1.75, 2.72, -2.4], 0.9, '#3fa79c'); kugelZier(g, [-1.75, 2.8, -2.4]); pflanz(g, K.blatt, W => { ranke(W, r, q, [[-2, 2.9, -2.2], [-2.1, 2, -1.8], [-2.08, 1.2, -1.2], [-2.1, 0.3, -0.6]], { n: 22, b: 0.32 }); ranke(W, r, q, [[2, 2.8, -1.8], [2.1, 1.9, -1.9], [2.08, 0.9, -1.6]], { n: 16, b: 0.32 }); }); koralle(g, r, q, [2.1, -0.1, 1.4], 1.2, KOR.rosa); }, { zelle: 0.22 });
  },
  stadtlicht(q = 1) { return baue(q, g => { const r = rng(977); lampe(g, r, [0, 0, 0], 1.15); pflanz(g, K.blatt, W => ranke(W, r, q, Array.from({ length: 6 }, (_, i) => [cos(i * 1.3) * 0.24, 0.3 + i * 0.42, sin(i * 1.3) * 0.24]), { n: 14, b: 0.24 })); }, { zelle: 0.14 }); },
  krugreihe(q = 1) { return baue(q, g => { krugGeo(g, [0, 0, 0], 1.05, '#d9683a'); krugGeo(g, [0.72, -0.02, 0.32], 0.72, '#3fa79c'); krugGeo(g, [-0.5, 0.24, 0.55], 0.62, '#e9a24a', [1.35, 0.6, 0]); }, { zelle: 0.1, weit: 0.7 }); },
  brocken(q = 1) { // Haufen gefallener Quader mit Moos
    return baue(q, g => { const r = rng(981); for (const [x, y, z, w, s] of [[0, 0.12, 0, 0.3, 1], [0.75, 0.08, 0.35, 1.4, 0.75], [-0.6, 0.06, 0.45, 2.3, 0.65], [0.15, 0.55, 0.1, 0.9, 0.7], [-0.2, 0.05, -0.7, 0.1, 0.55]]) g.add(kiste(0.95 * s, 0.52 * s, 0.64 * s, 0.09, { k: 1 }), HONIG[r() * 5 | 0], { p: [x, y, z], r: [(r() - 0.5) * 0.3, w, (r() - 0.5) * 0.35], k: K.stein, mal: quader(r, y * 2, 1) }); }, { zelle: 0.12, weit: 0.7 });
  },
  korallenbusch(q = 1) { // Gruppe aus Korallenästen, Röhren und Tangbüscheln
    return baue(q, g => { const r = rng(983); for (const [x, z, l, c] of [[0, 0, 2.1, 'rosa'], [0.9, 0.5, 1.5, 'gold'], [-0.8, 0.6, 1.3, 'lila']]) koralle(g, r, q, [x, -0.1, z], l, KOR[c]);
      for (let i = 0; i < (q ? 7 : 3); i++) { const a = r() * TAU, d = 0.9 + r() * 0.8, h = 0.5 + r() * 0.8; g.add(dreh([[0.1, -0.1], [0.13, h * 0.5], [0.2, h, 0.05], [0.12, h, 0.02], [0.09, h * 0.6]], 9, { k: 1 }), ['#ffb04e', '#ff8f78', '#b89cf0'][i % 3], { p: [cos(a) * d, 0, sin(a) * d], r: [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5], k: K.haut, mal: (c, x, y) => { c.multiplyScalar(0.72 + 0.5 * stufe(0, h, y)); } }); }
    }, { zelle: 0.12, weit: 0.8 }); },
  tanghaar(q = 1) { // Efeu aus Seegras: flache Ranken, die über das Pflaster kriechen
    const W = new Form(), r = rng(983); for (let i = 0; i < (q ? 6 : 4); i++) { const a = i * 1.05 + r() * 0.5, l = 0.9 + r() * 0.8; ranke(W, r, q, [0, 1, 2].map(k => [cos(a + 0.3 * sin(k * 1.7 + i)) * l * k / 2, 0.09 + 0.05 * sin(k * 2 + i), sin(a + 0.3 * sin(k * 1.7 + i)) * l * k / 2]), { n: q ? 9 : 12, b: q ? 0.3 : 0.24, dick: 0.03, blueten: 0.08 }); } return W.build();
  },
  scherben(q = 1) { // lose Mosaiksteinchen
    const W = new Form(), r = rng(985), c = ['#2f9c97', '#57c4b0', '#ffb84a', '#fff3d8', '#ff8f7a', '#1f6f86']; for (let i = 0; i < (q ? 26 : 13); i++) { const a = r() * TAU, d = sqrt(r()) * 0.75, x = cos(a) * d, z = sin(a) * d, s = (0.045 + r() * 0.035) * (q ? 1 : 1.4), w = r() * TAU, f = hex(c[r() * 6 | 0]), nk = (r() - 0.5) * 0.5; W.dreh([[0, 0.05], [1, 0.05], [1.1, -0.02]], { hart: 1, nu: 4, k: K.lack, form: (b, R, y) => { const u = cos(b + w) * R * s, v = sin(b + w) * R * s; return [x + u, y + u * nk, z + v]; }, col: () => f }); } return W.build();
  },

  riesenwal(q = 1) { return N().add(kugel(5, 20, 12), '#e9e4d6', { k: K.stein }).build({ zelle: 0.6 }); },
  mondbaum(q = 1) { return N().add(kugel(5, 20, 12), '#b8b4ea', { k: K.stein }).build({ zelle: 0.6 }); },
};

// ---- Einzelteile, die an mehreren Stellen vorkommen
function krugGeo(g, p, s, col, w = [0, 0, 0]) { g.add(dreh([[0, 0], [0.2, 0, 0.04], [0.46, 0.42, 0.24], [0.36, 0.85, 0.14], [0.17, 0.98, 0.06], [0.15, 1.12, 0.03], [0.26, 1.2, 0.03], [0.23, 1.25, 0.02], [0.12, 1.18], [0.1, 0.9]], 18, { k: 1 }), col, { p, r: w, s, k: K.lack, mal: (c, x, y, z, u) => { c.lerp(F('#ffe6bf'), 0.25 * stufe(0.3, 0.9, y)); if (abs(y - 0.6 - 0.05 * sin(u * TAU * 5)) < 0.05) c.copy(F('#fff0d2')); if (y < 0.2) c.lerp(F('#6b4a5c'), 0.35); } }); for (const k of [-1, 1]) g.add(strang([[k * 0.16, 1.06, 0], [k * 0.44, 1.02, 0], [k * 0.4, 0.72, 0]], 0.05, { n: 6, rs: 6 }), col, { p, r: w, s, k: K.lack }); }
function kugelZier(g, p) { g.add(dreh([[0, 0], [0.34, 0, 0.05], [0.2, 0.2, 0.06], [0.24, 0.3]], 16), '#fbe9c6', { p, k: K.stein }).add(kugel(0.36, 16, 10), '#f6ddb0', { p: [p[0], p[1] + 0.58, p[2]], k: K.stein, top: '#fff3d8' }); }
function lampe(g, r, [x, y, z], s) { // Perlenlaterne auf Bronzestiel
  const P = { p: [x, y, z], s }; g.add(dreh([[0, -0.2], [0.42, -0.2], [0.42, 0.22, 0.07], [0.24, 0.32, 0.05], [0.2, 0.5, 0.04], [0, 0.5]], 14, { k: 1 }), '#fbe9c6', { ...P, k: K.stein, mal: quader(r, 0.2, 0.7) }).add(dreh([[0.13, 0.4], [0.085, 1.1], [0.15, 1.6, 0.04], [0.08, 1.7], [0.065, 2.7], [0.16, 2.8, 0.03], [0.1, 2.88]], 10, { k: 1 }), BRONZE, { ...P, k: K.metall, top: '#a8e2c8' });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(strang([[cos(a) * 0.08, 2.85, sin(a) * 0.08], [cos(a) * 0.36, 2.98, sin(a) * 0.36], [cos(a) * 0.42, 3.28, sin(a) * 0.42], [cos(a) * 0.32, 3.5, sin(a) * 0.32]], [0.06, 0.05, 0.02], { n: 4, rs: 4 }), BRONZE, { ...P, k: K.metall, top: '#a8e2c8' }); } g.add(kugel(0.34, 14, 9), '#ffe6ae', { p: [x, y + 3.24 * s, z], s, k: K.glas, glow: 1.25 });
}
function seepferd(g, r, [x, y, z], s, dr = 0) { // Statue auf rundem Sockel
  const M = { p: [x, y, z], r: [0, dr, 0], s }, st = quader(r, 2, 0.5), mal = (c, X, Y, Z, u, v, ny) => { st(c, X, 0, Z + Y, u, v, ny); c.lerp(F('#a8745e'), 0.22 * (0.5 + 0.5 * sin(v * 70))); };
  g.add(dreh([[0, -0.4], [1.15, -0.4], [1.15, 0.3, 0.1], [0.85, 0.42, 0.08], [0.78, 1.2, 0.08], [0.98, 1.32, 0.08], [0.98, 1.55, 0.08], [0, 1.6]], 22, { k: 1 }), '#fbe9c6', { ...M, k: K.stein, mal: quader(r, 0.6, 1) }); g.add(ring(0.82, 0.06, 26, 6), TUERKIS[1], { ...M, p: [x, y + 0.8 * s, z], r: [PI / 2, 0, dr], k: K.lack });
  const V = strang([[0.06, 2.12, 0.62], [0.0, 1.95, 0.42], [0.02, 1.78, 0.68], [0, 1.84, 1.02], [0, 2.2, 1.12], [0, 2.55, 0.7], [0, 2.95, 0.18], [0, 3.6, 0.2], [0, 4.25, 0.02], [0, 4.75, -0.28], [0, 5.2, -0.22], [0, 5.42, 0.1]], [0.05, 0.08, 0.12, 0.16, 0.2, 0.3, 0.5, 0.64, 0.48, 0.33, 0.35, 0.3], { n: 44, rs: 11, riffel: (u, t) => 1 + 0.08 * sin(t * 120) * (t < 0.86 ? 1 : 0) }); g.add(V, '#ffe2b0', { ...M, k: K.stein, mal });
  g.add(strang([[0, 5.36, 0.1], [0, 5.14, 0.52], [0, 5.02, 1.0]], [0.27, 0.13, 0.19], { n: 8, rs: 10 }), '#ffe2b0', { ...M, k: K.stein, mal: st }); for (const [a, h] of [[0.12, 0.36], [-0.12, 0.52], [-0.36, 0.4]]) g.add(strang([[0, 5.45, a], [0, 5.66 + h, a - 0.22]], [0.13, 0.03], { n: 1, rs: 6 }), '#ffcf5a', { ...M, k: K.metall });
  for (const k of [-1, 1]) { const X = k * 0.27, Z = 0.2; g.add(kugel(0.1, 9, 6), '#2f6f78', { ...M, p: [x + (cos(dr) * X + sin(dr) * Z) * s, y + 5.42 * s, z + (-sin(dr) * X + cos(dr) * Z) * s], k: K.lack }); }
  g.add(flaeche((u, v) => { const a = -0.8 + 1.7 * u, R = 0.3 + (0.85 + 0.08 * cos(u * 44)) * v; return [0.05 * cos(u * 44) * v, 3.7 + sin(a) * R, -0.32 - cos(a) * R]; }, 28, 3, { zwei: 0.05 }), '#3fb3a6', { ...M, k: K.lack, mal: (c, X, Y, Z, u, v) => { c.lerp(F('#d8fff0'), (0.5 + 0.5 * cos(u * 44)) * (0.3 + 0.7 * v)); } }); koralle(g, r, detail() ? 1 : 0, [x + 0.9 * s, y - 0.1, z + 0.8 * s], 1.1 * s, KOR.rosa);
}
function brunnen(g, r, [x, y, z], s) { // drei Schalen, aus denen leuchtendes Wasser steht
  const B = (R, h, Y, w) => { g.add(dreh([[0, 0], [R * 0.35, 0, 0.05], [R * 0.4, h * 0.3, 0.1], [R, h * 0.85, 0.1], [R * 1.04, h, 0.05], [R * 0.92, h, 0.04], [R * 0.88, h * 0.82]], 36, { k: 1, form: (u, v) => 1 + 0.045 * cos(u * TAU * 12) * stufe(0.3, 0.7, v) }), '#fbe9c6', { p: [x, y + Y, z], s, k: K.stein, mal: quader(r, Y + 1, 0.5) }).add(rolle(R * 0.93, 0.06, 0.02, 30), '#6fe6dc', { p: [x, y + Y + h * 0.88 * s, z], s, k: K.glas, glow: 0.6 }); };
  B(3.4, 0.95, 0, 1); g.add(dreh([[0, 0], [0.55, 0], [0.34, 1.0, 0.2], [0.42, 1.9]], 16), '#fbe9c6', { p: [x, y + 0.3, z], s, k: K.stein }); B(1.9, 0.7, 2.1 * s, 1); g.add(dreh([[0, 0], [0.3, 0], [0.2, 0.8, 0.1], [0.26, 1.2]], 14), '#fbe9c6', { p: [x, y + 2.5 * s, z], s, k: K.stein }); B(1.0, 0.5, 3.55 * s, 1); g.add(kugel(0.42, 18, 12), '#eafff8', { p: [x, y + 4.4 * s, z], s, k: K.glas, glow: 0.9 });
  if (detail()) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, f = (R, h0, l) => g.add(strang([[cos(a) * R, h0, sin(a) * R], [cos(a) * (R + 0.3), h0 - l * 0.3, sin(a) * (R + 0.3)], [cos(a) * (R + 0.42), h0 - l, sin(a) * (R + 0.42)]], [0.07, 0.06, 0.09], { n: 3, rs: 4 }), '#9ff2ea', { p: [x, y, z], s, k: K.glas, glow: 0.5 }); f(1.9, 2.7, 2.0); if (i % 2) f(1.0, 4.0, 1.4); }
}

// Wahrzeichen auf dem Platz REGIONS[r].wz. fest: Kreise [dx, dz, r], durch die man nicht laufen kann
export const WZ_B = [
  { r: 9, name: 'rundtempel', fest: [[0, 0, 14.6], [0, 15.4, 4.4], [-9.5, 17.2, 3.1], [9.5, 17.2, 3.1], ...[0.9, PI - 0.9].map(a => [cos(a) * 21, sin(a) * 21, 1.4])] },
  { r: 10, name: 'riesenwal', fest: [[0, 0, 5]] },
  { r: 11, name: 'mondbaum', fest: [[0, 0, 5]] },
];
// Große, feste Stücke: Parameter für place() in deko.js [Modell, Gebiet, Anzahl, Optionen]
export const GROSS_B = [
  ['stadthaus', 9, 24, { clump: 3, spread: 30, s: [0.95, 1.25], solid: 3.3, tilt: 0.05, sink: 0.12, pad: 0.98, rund: 11, fein: 1.4 }],
  ['hausruine', 9, 20, { clump: 2, spread: 28, s: [0.95, 1.25], solid: 3.5, tilt: 0.05, sink: 0.1, rund: 11 }],
  ['torbogen', 9, 9, { s: [0.95, 1.2], tilt: 0.04, sink: 0.15, rund: 8, fein: 1.3 }],
  ['saeule', 9, 40, { clump: 5, spread: 15, s: [0.8, 1.35], solid: 0.85, tilt: 0.14, rund: 5 }],
  ['saeulenstumpf', 9, 22, { clump: 2, spread: 12, s: [0.85, 1.3], solid: 1, tilt: 0.1, rund: 6 }],
  ['seepferd', 9, 9, { s: [0.95, 1.25], solid: 1.3, tilt: 0.06, rund: 6 }], ['muschelbrunnen', 9, 8, { s: [0.95, 1.3], solid: 2.2, tilt: 0.03, rund: 7 }],
  ['freitreppe', 9, 9, { s: [0.9, 1.2], solid: 2.2, tilt: 0.06, sink: 0.1, rund: 4.4 }], ['stadtlicht', 9, 20, { s: [0.95, 1.2], solid: 0.45, tilt: 0.08, rund: 2 }],
  ['mosaikplatz', 9, 15, { s: [0.9, 1.6], neig: 1, tilt: 0.001, sink: 0.02, shadow: false, rund: 3, fein: 1.7 }], ['mosaikwelle', 9, 14, { s: [0.9, 1.6], neig: 1, tilt: 0.001, sink: 0.02, shadow: false, rund: 3, fein: 1.7 }],
  ['korallenbusch', 9, 150, { clump: 3, spread: 9, s: [0.6, 1.5], tilt: 0.15, rund: 4.5, farben: ['#ffffff', '#ffd2ae', '#d8c0ff', '#ffc2dc'] }], ['fan', 9, 60, { clump: 3, spread: 7, s: [0.8, 1.9], sway: 0.022, rund: 3.5, fein: 0.8, farben: ['#ffffff', '#ffe2b8', '#dcb8ff'] }],
];
// Loser Bewuchs, Regeln wie bewuchs() in deko.js
export function bewuchsB({ saeen, naehe, linie, ruhe, smooth, wz }) {
  // Stadt: alles Grüne kriecht an den Mauern entlang, auf den Plätzen bleibt das Pflaster frei
  const mauern = (x, z) => smooth(0, 0.3, naehe(x, z));
  saeen('tanghaar', 9, 620, (x, z) => mauern(x, z) * 0.9 + linie(x, z, 0.03, 0.05) * 0.12, { gruppe: 6, weite: 2.4, s: [0.9, 2], sicht: 115 });
  saeen('seegras', 9, 2600, (x, z) => mauern(x, z) * 0.8 + linie(x, z, 0.03, 0.09, 12) * ruhe(x, z) * 0.75, { wind: 0.05, gruppe: 12, weite: 1.9, s: [0.7, 1.7], kamm: 0.9, sicht: 120, fein: 0.5, farben: ['#c8f0d0', '#e8f0b8', '#a8e6d8'] });
  saeen('brocken', 9, 260, mauern, { gruppe: 2, weite: 3, s: [0.6, 1.4], sicht: 150, schatten: true }); saeen('krugreihe', 9, 85, mauern, { s: [0.8, 1.3], sicht: 130, schatten: true, platz: 0.2, fein: 0.6 });
  saeen('moos', 9, 900, (x, z) => mauern(x, z) + linie(x, z, 0.03, 0.05, 4) * 0.2, { gruppe: 6, weite: 1.9, s: [0.8, 2.1], sicht: 95, farben: ['#d8f0b0', '#b8e8c8'] });
  saeen('scherben', 9, 420, (x, z) => mauern(x, z) * 0.6 + linie(x, z, 0.035, 0.08, 4) * 0.35, { gruppe: 3, weite: 2, s: [0.8, 1.6], sicht: 75 }); saeen('hirsch', 9, 200, (x, z) => mauern(x, z) * 0.6, { gruppe: 2, weite: 2.2, s: [0.7, 1.9], sicht: 160, schatten: true, fein: 0.45, farben: ['#ffffff', '#ffe0c0', '#ffc4d8', '#e0ccff'] });
  saeen('polyp', 9, 900, (x, z) => mauern(x, z), { gruppe: 8, weite: 1.5, s: [0.8, 1.8], sicht: 95, farben: ['#ffffff', '#ffdca0', '#d9b8ff'] }); saeen('anemone', 9, 120, (x, z) => mauern(x, z) * 0.7, { wind: 0.05, gruppe: 2, weite: 1.5, s: [0.6, 1.2], sicht: 115, schatten: true, fein: 0.6, farben: ['#ffffff', '#ffe0b0', '#ffd0e4'] });
  saeen('kiesel', 9, 300, (x, z) => mauern(x, z) * 0.7 + linie(x, z, 0.03, 0.1) * 0.2, { gruppe: 3, sicht: 75, s: [0.7, 1.5], farben: ['#ffe2b8', '#f4cfa0'] });
}
