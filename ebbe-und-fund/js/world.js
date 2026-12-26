// Die Landkarte: Höhenfeld, Gebiete, Fundstellen. Reine Mathematik, kein Rendering.
import { REGIONS, FINDS } from './data.js';
import { clamp, lerp, smooth, noise, fbm, rng } from './util.js';

export const B = { x0: -300, x1: 360, z0: -510, z1: 110, step: 2 };
export const NX = (B.x1 - B.x0) / B.step + 1, NZ = (B.z1 - B.z0) / B.step + 1;
export const CELL = 2.4;
export const FLOOR = -50;

// Feste Orte in der Bucht
export const PLACES = {
  markt: { x: 16, z: -20, r: 5.2, solid: 4.0, name: 'Fischmarkt', rot: 0 },
  werkstatt: { x: 29, z: 4, r: 6.5, solid: 4.2, name: 'Werkstatt', rot: -1.1 },
  garage: { x: 24, z: 25, r: 7, solid: 4.6, name: 'Garage', rot: -2.4 },
  winde: { x: -7, z: 7, r: 5, solid: 1.8, name: 'Mondwinde', rot: 0.6 },
  turm: { x: -23, z: 18, r: 0, solid: 4.4, name: 'Leuchtturm', rot: 0 },
};

const W = new Float32Array(REGIONS.length);
export function weights(x, z) {
  let sum = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const R = REGIONS[i], d = Math.max(Math.hypot(x - R.x, z - R.z) / R.r, 0.05);
    sum += W[i] = 1 / (d * d * d * d * d);
  }
  for (let i = 0; i < W.length; i++) W[i] /= sum;
  return W;
}
export function edge(x, z) { // Abstand zum Rand der Welt (negativ = drinnen)
  let m = 1e9;
  for (const R of REGIONS) m = Math.min(m, Math.hypot(x - R.x, z - R.z) - R.r);
  return m + fbm(x * 0.02 + 40, z * 0.02) * 16;
}
function rawHeight(x, z) {
  const w = weights(x, z);
  let h = 0, amp = 0;
  for (let i = 0; i < w.length; i++) { h += w[i] * REGIONS[i].h; amp += w[i] * REGIONS[i].amp; }
  const plaza = smooth(46, 26, Math.hypot(x - 6, z - 2));
  h += (fbm(x * 0.028, z * 0.028) * 1.25 + noise(x * 0.11 + 5, z * 0.11) * 0.16) * amp * lerp(1, 0.12, plaza);
  h += 5.2 * smooth(17, 3, Math.hypot(x + 23, z - 18)); // Leuchtturmhügel
  h += w[1] * -0.55 * smooth(0.12, 0.0, Math.abs(noise(x * 0.022 + 9, z * 0.03 + 2))); // Priele
  return lerp(FLOOR, h, smooth(46, -4, edge(x, z)));
}

export const H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(B.x0 + i * B.step, B.z0 + j * B.step);

export function height(x, z) {
  const fx = clamp((x - B.x0) / B.step, 0, NX - 1.001), fz = clamp((z - B.z0) / B.step, 0, NZ - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v;
}
export function regionAt(x, z) {
  const w = weights(x, z); let b = 0;
  for (let i = 1; i < w.length; i++) if (w[i] > w[b]) b = i;
  return b;
}
export function randomSpot(region, rand, minH = -1e9, pad = 1.02) {
  const R = REGIONS[region];
  for (let n = 0; n < 40; n++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * R.r * pad;
    const x = R.x + Math.cos(a) * d, z = R.z + Math.sin(a) * d;
    if (regionAt(x, z) !== region || height(x, z) < minH) continue;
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
  if (i === 0) return;
  for (let n = 0, tries = 0; n < 6 && tries < 400; tries++) {
    const p = randomSpot(i, seeded, R.level + 1.2, 0.8);
    if (!p || SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 28)) continue;
    SPOTS.push({ x: p[0], z: p[1], region: i, r: 5.5 }); n++;
  }
});
export const spotAt = (x, z) => SPOTS.find(s => Math.hypot(s.x - x, s.z - z) < s.r);

export const FIND_POS = FINDS.map(f => {
  for (let t = 0; t < 200; t++) {
    const p = randomSpot(f.r, seeded, REGIONS[f.r].level + 0.9, 0.98);
    if (!p) continue;
    const far = Math.hypot(p[0] - REGIONS[f.r].x, p[1] - REGIONS[f.r].z) > REGIONS[f.r].r * 0.5;
    if (far && !SPOTS.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 9)) return { x: p[0], z: p[1] };
  }
  return { x: REGIONS[f.r].x, z: REGIONS[f.r].z };
});
