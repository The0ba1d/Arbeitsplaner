// Ein Wegenetz verbindet alle Gebiete: vom Markt durch das Watt bis in die Leuchttiefe. Nur Zierde, bauen darf man überall.
import { REGIONS } from './data.js';
import { B, NX, NZ, height, SPOTS } from './world.js';
import { clamp, noise } from './util.js';

export const wege = []; // Linien aus [x, z], haupt = Hauptweg in dieses Gebiet
export const spur = new Float32Array(NX * NZ); // 1 auf der Wegmitte, 0 ab 4 m Abstand
export const wegNah = (x, z) => spur[clamp(Math.round((z - B.z0) / B.step), 0, NZ - 1) * NX + clamp(Math.round((x - B.x0) / B.step), 0, NX - 1)];

const S = 3, GX = Math.floor((B.x1 - B.x0) / S), GZ = Math.floor((B.z1 - B.z0) / S), X = i => B.x0 + (i % GX) * S, Z = i => B.z0 + (i / GX | 0) * S;
const feld = (x, z) => Math.round((z - B.z0) / S) * GX + Math.round((x - B.x0) / S);

export function baueWege(hindernisse) {
  const kosten = new Float32Array(GX * GZ), hoch = new Float32Array(GX * GZ), sperre = (x, z, r, k) => {
    const n = Math.ceil(r / S), c = feld(x, z); for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const i = c + b * GX + a; if (i >= 0 && i < kosten.length && Math.hypot(X(i) - x, Z(i) - z) < r) kosten[i] += k; }
  };
  for (let i = 0; i < kosten.length; i++) { const x = X(i), z = Z(i); hoch[i] = height(x, z); kosten[i] = 1 + (noise(x * 0.03 + 60, z * 0.03) + 1) * 1.6; } // Rauschen lässt den Weg schlendern
  for (const o of hindernisse) sperre(o.x, o.z, o.r + 2.6, 14); for (const s of SPOTS) sperre(s.x, s.z, s.r + 3, 14);
  const suche = (von, nach) => {
    const g = new Float32Array(GX * GZ).fill(1e9), her = new Int32Array(GX * GZ).fill(-1), H = [], zx = X(nach), zz = Z(nach);
    const rein = (f, i) => { let k = H.length; H.push([f, i]); while (k) { const p = k - 1 >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
    const raus = () => { const o = H[0], l = H.pop(); if (H.length) { H[0] = l; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < H.length && H[c][0] < H[m][0]) m = c; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return o; };
    g[von] = 0; rein(0, von);
    while (H.length) {
      const [f, i] = raus(); if (i === nach) break; if (f > g[i] + Math.hypot(X(i) - zx, Z(i) - zz) * 0.9 / S + 1e-3) continue;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const n = i + b * GX + a, px = i % GX + a; if (px < 0 || px >= GX || n < 0 || n >= kosten.length) continue;
        const l = Math.hypot(a, b), c = g[i] + l * (kosten[n] + kosten[i]) / 2 + Math.abs(hoch[n] - hoch[i]) * 3; if (c < g[n]) { g[n] = c; her[n] = i; rein(c + Math.hypot(X(n) - zx, Z(n) - zz) * 0.9 / S, n); }
      }
    }
    const l = []; for (let i = nach; i >= 0; i = her[i]) l.push(i); return l.reverse();
  };
  const ort = REGIONS.map((R, i) => { if (!R.wz) return i ? feld(R.x, R.z) : feld(6, -14); const [x, z, r] = R.wz, l = Math.hypot(R.x - x, R.z - z), k = l > 1 ? (r + 5) / l : 0; return feld(x + (R.x - x) * k, z + (R.z - z) * k); }); // in den äußeren Gebieten führt der Weg vor das Wahrzeichen
  // Reihenfolge der ersten sieben nicht ändern: spätere Wege laufen gern auf früheren mit. Dritter Wert: Hauptweg ins Gebiet
  for (const [a, b, haupt] of [[0, 1, 1], [1, 2, 2], [1, 3, 3], [1, 4, 4], [4, 5, 5], [3, 4], [2, 5], [5, 6, 6], [6, 7, 7], [7, 8, 8], [8, 9, 9], [9, 10, 10], [10, 11, 11], [5, 8], [4, 9], [9, 11]]) {
    const l = suche(ort[a], ort[b]); for (const i of l) kosten[i] = Math.min(kosten[i], 0.9); // wo schon ein Weg ist, läuft der nächste mit
    let p = l.filter((_, k) => k % 2 === 0 || k === l.length - 1).map(i => [X(i), Z(i)]);
    for (let n = 0; n < 3; n++) { const q = [p[0]]; for (let k = 0; k < p.length - 1; k++) { const [u, v] = p[k], [s, t] = p[k + 1]; q.push([u * 0.75 + s * 0.25, v * 0.75 + t * 0.25], [u * 0.25 + s * 0.75, v * 0.25 + t * 0.75]); } q.push(p[p.length - 1]); p = q; }
    p.haupt = haupt; wege.push(p);
    for (let k = 0; k < p.length - 1; k++) {
      const [u, v] = p[k], dx = p[k + 1][0] - u, dz = p[k + 1][1] - v, q = dx * dx + dz * dz || 1, i0 = Math.floor((Math.min(u, u + dx) - 4 - B.x0) / B.step), i1 = Math.ceil((Math.max(u, u + dx) + 4 - B.x0) / B.step), j0 = Math.floor((Math.min(v, v + dz) - 4 - B.z0) / B.step), j1 = Math.ceil((Math.max(v, v + dz) + 4 - B.z0) / B.step);
      for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) { const x = B.x0 + i * B.step, z = B.z0 + j * B.step, t = clamp(((x - u) * dx + (z - v) * dz) / q, 0, 1), d = 1 - Math.hypot(x - u - dx * t, z - v - dz * t) / 4; if (d > spur[j * NX + i]) spur[j * NX + i] = d; }
    }
  }
}
