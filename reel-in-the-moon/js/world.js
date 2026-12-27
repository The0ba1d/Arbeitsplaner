// Die Landkarte: Höhenfeld, Gebiete, Fundstellen. Reine Mathematik, kein Rendering.
import { REGIONS, FINDS, ALT } from './data.js';
import { clamp, lerp, smooth, noise, fbm, rng } from './util.js';

export const B = { x0: -702, x1: 678, z0: -1014, z1: 106, step: 2 }; // Abstand zur alten Karte ist durch 6 teilbar: Wege und Tore bleiben am Platz
const B0 = { x0: -300, x1: 360, z0: -510, z1: 110, step: 2 }, NX0 = 331, NZ0 = 311; // die Karte vor dem Ausbau, nur noch für feste Plätze
export const NX = (B.x1 - B.x0) / B.step + 1, NZ = (B.z1 - B.z0) / B.step + 1;
export const CELL = 2.4;
export const FLOOR = -105;

// Feste Orte in der Bucht
export const PLACES = {
  markt: { x: 16, z: -20, r: 5.2, solid: 4.0, name: 'Fischmarkt', rot: 0 },
  werkstatt: { x: 29, z: 4, r: 6.5, solid: 4.2, name: 'Werkstatt', rot: -1.1 },
  garage: { x: 24, z: 25, r: 7, solid: 4.6, name: 'Garage', rot: -2.4 },
  winde: { x: -7, z: 7, r: 5, solid: 1.8, name: 'Mondwinde', rot: 0.6 },
  turm: { x: -23, z: 18, r: 0, solid: 4.4, name: 'Leuchtturm', rot: 0 },
};

const W = new Float32Array(REGIONS.length);
export function weights(x, z, alt) {
  let sum = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const R = REGIONS[i], d = Math.max(Math.hypot(x - R.x, z - R.z) / R.r, 0.05); W[i] = i < ALT ? 1 / (d * d * d * d * d) : alt || d > 2.6 ? 0 : 1 / (d * d * d * d * d) - 0.0084164; // neue Gebiete wirken nur auf ihre Nachbarn
    sum += W[i];
  }
  for (let i = 0; i < W.length; i++) W[i] /= sum;
  return W;
}
// Ein Land: Grenzen der Gebiete schlängeln sich, statt an Kreisen zu enden
const wx = (x, z) => noise(x * 0.016 + 70, z * 0.016) * 17 + noise(x * 0.05, z * 0.05 + 31) * 5, wz = (x, z) => noise(x * 0.016, z * 0.016 + 90) * 17 + noise(x * 0.05 + 47, z * 0.05) * 5;
export const mix = (x, z) => { const k = smooth(-30, -100, z); return weights(x + wx(x, z) * k, z + wz(x, z) * k); };
const kern = (x, z, n = REGIONS.length) => { let m = 1e9; for (let i = 0; i < n; i++) m = Math.min(m, Math.hypot(x - REGIONS[i].x, z - REGIONS[i].z) - REGIONS[i].r); return m + fbm(x * 0.02 + 40, z * 0.02) * 16; };
// Landbrücken zwischen den Gebieten: [von, nach, Breite]
const BR = [[0, 1, 58], [1, 2, 62], [1, 3, 62], [1, 4, 64], [2, 4, 66], [3, 4, 66], [2, 5, 74], [4, 5, 74], [5, 6, 80], [6, 7, 92], [7, 8, 92], [8, 9, 96], [9, 10, 100], [10, 11, 104], [9, 11, 96], [5, 8, 72], [4, 9, 74]].map(([a, b, r]) => { const A = REGIONS[a], C = REGIONS[b], dx = C.x - A.x, dz = C.z - A.z; return [A.x, A.z, dx, dz, dx * dx + dz * dz, r]; });
const fern = (x, z) => { let m = 1e9; for (const R of REGIONS) m = Math.min(m, Math.hypot(x - R.x, z - R.z) - R.r); if (m > 100) for (const [a, b, dx, dz, l, r] of BR) { const t = clamp(((x - a) * dx + (z - b) * dz) / l, 0, 1); m = Math.min(m, Math.hypot(x - a - dx * t, z - b - dz * t) - r); } return m; };
export function edge(x, z) { // Abstand zur Küste (negativ = drinnen)
  const f = fern(x, z); if (f > 170) return 400; const alt = kern(x, z); let m = 0;
  for (const R of REGIONS) m += Math.exp((R.r - Math.hypot(x - R.x, z - R.z)) / 17);
  for (const [a, b, dx, dz, l, r] of BR) { const t = clamp(((x - a) * dx + (z - b) * dz) / l, 0, 1); m += Math.exp((r - Math.hypot(x - a - dx * t, z - b - dz * t)) / 17); }
  if (m < 1e-9) return 400; const n = -17 * Math.log(m) + 3 + fbm(x * 0.015 + 11, z * 0.015 + 5) * 40 + noise(x * 0.05 + 3, z * 0.05) * 7; // Buchten und Landzungen, nur die Startbucht bleibt, wie sie war
  return Math.max(lerp(Math.min(alt, n), alt, smooth(-62, -18, z)), 64 - 1.7 * Math.min(x - B.x0, B.x1 - x, z - B.z0, B.z1 - z));
}
// Eigene Bodenformen der äußeren Gebiete, gewichtet mit ihrem Anteil am Punkt
const krater = (x, z, E, s) => { let h = 0; const a = Math.floor(x / E), b = Math.floor(z / E); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = a + i, v = b + j, p = noise(u * 7.3 + s, v * 5.1), q = noise(u * 3.7, v * 9.9 + s), k = noise(u * 5.9 + s, v * 2.3 + 8); if (k < -0.25) continue; const R = E * (0.2 + 0.2 * (k + 1) / 2), d = Math.hypot(x - (u + 0.5 + p * 0.35) * E, z - (v + 0.5 + q * 0.35) * E) / R; if (d < 1.7) h += R * (d < 1 ? -0.17 * (1 - d * d * d * d) + 0.075 * d * d : 0.075 * smooth(1.7, 1, d)); } return h; };
const FORM = { // liefert Meter über der mittleren Höhe
  6: (x, z) => { const t = (fbm(x * 0.0105 + 3, z * 0.0105) + 0.35) * 5.2, s = Math.floor(t), f = t - s; return clamp((s + smooth(0.62, 0.98, f)) * 1.25 - 1.6, -2.4, 6); }, // Terrassen
  7: (x, z) => { const u = x * 0.8 + z * 0.6 + fbm(x * 0.013, z * 0.013 + 7) * 46, v = z * 0.8 - x * 0.6 + fbm(x * 0.013 + 30, z * 0.013) * 46, a = 1 - Math.abs(Math.sin(u * 0.034) * Math.sin(v * 0.027 + 1)); return a * a * 3.6 - 2; }, // erstarrte Lavarücken
  8: (x, z) => { const p = x * 0.045 + z * 0.075 + noise(x * 0.012, z * 0.012 + 4) * 3, s = 0.5 + 0.5 * Math.sin(p); return s * s * 2.6 - 1.1; }, // stehende Wellen
  9: () => 0,
  10: (x, z) => { const p = (x * 0.35 + z * 0.94) * 0.0105 + fbm(x * 0.006 + 20, z * 0.006) * 0.9, f = p - Math.floor(p), k = 0.65 + 0.35 * noise(x * 0.011, z * 0.011 + 60); return (f < 0.72 ? smooth(0, 0.72, f) : smooth(1, 0.72, f)) * 4.6 * k - 1.7; }, // lange Dünen mit steiler Seite
  11: (x, z) => krater(x, z, 46, 3) + krater(x, z, 19, 40) * 0.6 + 0.4,
};
// Breite Rampen in den beiden steilsten Hängen: vom Wrackfriedhof in die Stadt und von der Leuchttiefe zu den Eiswellen
const RAMPEN = [[-108, -352, -152, -478], [179, -486, 168, -566]];
const abstieg = (x, z, t) => { for (const [ax, az, bx, bz] of RAMPEN) { const dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz, u = ((x - ax) * dx + (z - az) * dz) / q; if (u < -0.1 || u > 1.25) continue; const d = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(q); if (d < 34) t = lerp(t, clamp(u, 0, 1), smooth(34, 11, d) * smooth(1.25, 1.05, u)); } return t; };
// Am Wahrzeichen wird es eben. In den Glutschloten steht dort ein begehbarer Vulkan mit Krater
const platz = (i, x, z, f) => { const [a, b, r] = REGIONS[i].wz, d = Math.hypot(x - a, z - b); if (i === 7) { const e = d + noise(x * 0.09, z * 0.09) * 2.5; return e > 52 ? f : lerp(f, 15 * Math.pow(clamp(1 - (e - 9) / 41, 0, 1), 1.25) - 5 * smooth(10.5, 5.5, e), smooth(52, 40, e)); } return d > r * 1.5 ? f : lerp(f, 0.5, smooth(r * 1.5, r * 1.02, d)); };
export const E = new Float32Array(NX * NZ); // Abstand zur Küste je Rasterpunkt
function rawHeight(x, z, alt, k) { // alt: die Welt vor dem Zusammenwachsen, sie bestimmt weiter die festen Plätze
  const e = alt ? 0 : E[k] = edge(x, z); if (e > 62) return FLOOR;
  const w = alt ? weights(x, z, true) : mix(x, z);
  let h = 0, amp = 0, s = 0, h1 = 0, a1 = 0;
  for (let i = 0; i < ALT; i++) { h += w[i] * REGIONS[i].h; amp += w[i] * REGIONS[i].amp; }
  for (let i = ALT; i < w.length; i++) { s += w[i]; h1 += w[i] * (REGIONS[i].h + (w[i] > 0.02 ? platz(i, x, z, FORM[i](x, z)) : 0)); a1 += w[i] * REGIONS[i].amp; }
  if (s > 0) { const o = Math.max(1 - s, 1e-9), t = abstieg(x, z, smooth(0.46, 0.985, s)); h = lerp(h / o, h1 / s, t); amp = lerp(amp / o, a1 / s, t); } // der Abhang zu den tieferen Gebieten liegt ganz auf deren Seite, die alten bleiben, wie sie waren
  const plaza = smooth(46, 26, Math.hypot(x - 6, z - 2));
  h += (fbm(x * 0.028, z * 0.028) * 1.25 + noise(x * 0.11 + 5, z * 0.11) * 0.16) * amp * lerp(1, 0.12, plaza);
  h += 5.2 * smooth(17, 3, Math.hypot(x + 23, z - 18)); // Leuchtturmhügel
  h += w[1] * -0.55 * smooth(0.12, 0.0, Math.abs(noise(x * 0.022 + 9, z * 0.03 + 2))); // Priele
  if (alt) return lerp(-50, h, smooth(46, -4, kern(x, z, ALT)));
  const t = lerp(-50 + Math.min(0, h + 14), h, smooth(46, -4, e)); return lerp(t, FLOOR, smooth(26, 62, e)); // nah am Strand wie immer, weiter draußen bricht der Hang ab
}

export const H = new Float32Array(NX * NZ), H0 = new Float32Array(NX0 * NZ0);
const fuelle = (H, B, nx, nz, alt) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = rawHeight(B.x0 + i * B.step, B.z0 + j * B.step, alt, j * nx + i); };
fuelle(H, B, NX, NZ, false); fuelle(H0, B0, NX0, NZ0, true);

const hoehe = (H, B, NX, NZ, x, z) => {
  const fx = clamp((x - B.x0) / B.step, 0, NX - 1.001), fz = clamp((z - B.z0) / B.step, 0, NZ - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v;
};
export const height = (x, z) => hoehe(H, B, NX, NZ, x, z), altHoehe = (x, z) => hoehe(H0, B0, NX0, NZ0, x, z);
const groesstes = w => { let b = 0; for (let i = 1; i < w.length; i++) if (w[i] > w[b]) b = i; return b; };
export const regionAt = (x, z) => groesstes(mix(x, z));
// Zufälliger Punkt in einem Gebiet. fest: nach der alten Karte, für alles, was in Spielständen und Koop seinen Platz behalten muss
export function randomSpot(region, rand, minH = -1e9, pad = 1.22, fest = false) {
  const R = REGIONS[region];
  for (let n = 0; n < 40; n++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * R.r * pad;
    const x = R.x + Math.cos(a) * d, z = R.z + Math.sin(a) * d;
    if (fest ? groesstes(weights(x, z, true)) !== region || altHoehe(x, z) < minH : regionAt(x, z) !== region || height(x, z) < minH) continue;
    if (region === 0) {
      let bad = false;
      for (const k in PLACES) if (Math.hypot(x - PLACES[k].x, z - PLACES[k].z) < PLACES[k].solid + 1.5) bad = true;
      if (bad) continue;
    }
    return [x, z];
  }
  return null;
}

const seeded = rng(4711);
export const SPOTS = []; // Fundstellen für Sammler
REGIONS.forEach((R, i) => {
  if (i === 0 || i >= ALT) return;
  for (let n = 0, tries = 0; n < 6 && tries < 400; tries++) {
    const p = randomSpot(i, seeded, R.level + 1.2, 0.8, true);
    if (!p || SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 28)) continue;
    SPOTS.push({ x: p[0], z: p[1], region: i, r: 5.5 }); n++;
  }
});
export const spotAt = (x, z) => SPOTS.find(s => Math.hypot(s.x - x, s.z - z) < s.r);

export const FIND_POS = FINDS.filter(f => f.r < ALT).map(f => {
  for (let t = 0; t < 200; t++) {
    const p = randomSpot(f.r, seeded, REGIONS[f.r].level + 0.9, 0.98, true);
    if (!p) continue;
    const far = Math.hypot(p[0] - REGIONS[f.r].x, p[1] - REGIONS[f.r].z) > REGIONS[f.r].r * 0.5;
    if (far && !SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 9)) return { x: p[0], z: p[1] };
  }
  return { x: REGIONS[f.r].x, z: REGIONS[f.r].z };
});
// Die äußeren Gebiete haben eine eigene Zufallsfolge, damit in den alten alles an seinem Platz bleibt
const neu = rng(1893), amWz = (R, p, d) => Math.hypot(p[0] - R.wz[0], p[1] - R.wz[1]) < R.wz[2] + d;
REGIONS.forEach((R, i) => {
  if (i < ALT) return;
  for (let n = 0, t = 0; n < 11 && t < 900; t++) { const p = randomSpot(i, neu, R.level + 1.2, 0.92); if (!p || amWz(R, p, 9) || SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 32)) continue; SPOTS.push({ x: p[0], z: p[1], region: i, r: 5.5 }); n++; }
});
for (const f of FINDS) {
  if (f.r < ALT) continue; const R = REGIONS[f.r]; let o = { x: R.x, z: R.z };
  for (let t = 0; t < 400; t++) { const p = randomSpot(f.r, neu, R.level + 0.9, 1); if (p && !amWz(R, p, 4) && Math.hypot(p[0] - R.x, p[1] - R.z) > R.r * 0.45 && !SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 9) && !FIND_POS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 45)) { o = { x: p[0], z: p[1] }; break; } }
  FIND_POS.push(o);
}
