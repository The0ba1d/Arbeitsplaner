// Grenzen zwischen den Gebieten: Wandstücke genau auf der Gebietsgrenze, Tore dort, wo ein Weg hindurchführt.
// Gesperrt ist immer die ganze Fläche dahinter (gesperrt), nicht nur die Linie. Reine Mathematik, kein Rendering.
import { B, NX, NZ, CELL, height, regionAt, SPOTS, FIND_POS } from './world.js';
import { REGIONS } from './data.js';
import { clamp } from './util.js';

export const DICK = 0.55, HOCH = 4.2, TORBREIT = 15.4; // halbe Wandstärke, Wandhöhe, Breite der Durchfahrt
export const teile = []; // { r Gebiet dahinter, a Gebiet davor, x0, z0, x1, z1, x, z, l, tor, luecke }
export const tore = [];  // { r, haupt, x, z, yaw, l, p0, p1, nx, nz, kiste: [cx, cz] }
export const gebiete = new Uint8Array(NX * NZ); // Gebiet je Rasterpunkt, für Karte und Wandverlauf
export const TOR = [];   // Haupttor je Gebiet, mit Kiste
const E = 8, fach = new Map(), fk = (x, z) => Math.floor(x / E) * 4096 + Math.floor(z / E);

export const gesperrt = (x, z, tor) => regionAt(x, z) > tor;
const abstand = (p, x, z) => { const dx = p.x1 - p.x0, dz = p.z1 - p.z0, t = clamp(((x - p.x0) * dx + (z - p.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - p.x0 - dx * t, z - p.z0 - dz * t); };
const nahe = (x, z, d, f) => { const s = new Set(), n = Math.ceil(d / E); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const p of fach.get(fk(x + a * E, z + b * E)) || []) if (!s.has(p)) { s.add(p); const e = abstand(p, x, z); if (e < d && f(p, e)) return p; } return null; };
const offen = (p, tor) => p.luecke > 0 || (p.tor >= 0 && p.r <= tor);
// Stößt der Schritt von (px, pz) nach (x, z) mit Radius r an eine Wand? 0 frei, 1 fest, 3 gesperrt. Untergetauchte Wände zählen nur, solange das Gebiet gesperrt ist
export function wandStoss(x, z, px, pz, r, tor, wasser) {
  const p = nahe(x, z, DICK + r, (p, e) => !(p.r <= tor && (offen(p, tor) || p.y + HOCH < wasser)) && e < abstand(p, px, pz)); if (p) return p.r > tor ? 3 : 1;
  return tore.some(g => g.pfosten.some(p => { const d = Math.hypot(p[0] - x, p[1] - z); return d < 0.9 + r && d < Math.hypot(p[0] - px, p[1] - pz); })) ? 1 : 0;
}
export const wandNah = (x, z, d, f = () => true) => nahe(x, z, d, f);
// Darf auf diesem Feld gebaut werden? Nie hinter oder dicht an einer gesperrten Wand, nie auf einem Torpfosten
export const baubar = (x, z, tor) => !gesperrt(x, z, tor) && !nahe(x, z, 2.6, p => p.r > tor) && !tore.some(g => g.pfosten.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.3));

export function baueGrenzen(wege, hindernisse) {
  const L = gebiete, S = B.step; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) L[j * NX + i] = regionAt(B.x0 + i * S, B.z0 + j * S);
  // Schnittpunkte der Grenze mit den Rasterkanten, durch Halbieren genau bestimmt
  const P = [], kn = new Map(), punkt = (i, j, q) => { const k = (j * NX + i) * 2 + q; if (kn.has(k)) return kn.get(k); const a = L[j * NX + i], x = B.x0 + i * S, z = B.z0 + j * S; let u = 0, v = S; for (let n = 0; n < 9; n++) { const m = (u + v) / 2; if (regionAt(q ? x : x + m, q ? z + m : z) === a) u = m; else v = m; } const m = (u + v) / 2; kn.set(k, P.length); P.push([q ? x : x + m, q ? z + m : z]); return P.length - 1; };
  const kanten = new Map(), verbinde = (a, b, u, v) => { const k = Math.min(u, v) * 16 + Math.max(u, v); if (!kanten.has(k)) kanten.set(k, []); kanten.get(k).push([a, b]); };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = L[j * NX + i], b = L[j * NX + i + 1], c = L[(j + 1) * NX + i + 1], d = L[(j + 1) * NX + i]; if (a === b && b === c && c === d) continue; const s = [];
    if (a !== b) s.push([punkt(i, j, 0), a, b]); if (b !== c) s.push([punkt(i + 1, j, 1), b, c]); if (d !== c) s.push([punkt(i, j + 1, 0), d, c]); if (a !== d) s.push([punkt(i, j, 1), a, d]);
    if (s.length === 2) verbinde(s[0][0], s[1][0], s[0][1], s[0][2]); else { const m = P.length; P.push([0, 1].map(k => s.reduce((t, e) => t + P[e[0]][k], 0) / s.length)); for (const e of s) verbinde(e[0], m, e[1], e[2]); }
  }
  // Kanten zu Linien fädeln und in gleich lange Wandstücke teilen
  let linie = 0;
  for (const [k, l] of [...kanten].sort((a, b) => a[0] - b[0])) {
    const a = k >> 4, r = k & 15, nb = new Map(); l.forEach((e, i) => { for (const n of e) { if (!nb.has(n)) nb.set(n, []); nb.get(n).push(i); } }); const weg = new Uint8Array(l.length);
    const lauf = s => { const o = [s]; for (let n = s; ;) { const e = nb.get(n).find(i => !weg[i]); if (e === undefined) break; weg[e] = 1; n = l[e][0] === n ? l[e][1] : l[e][0]; o.push(n); if (nb.get(n).length !== 2) break; } return o; };
    const los = []; for (const [n, e] of nb) if (e.length !== 2) for (let i = 0; i < e.length; i++) { const o = lauf(n); if (o.length > 1) los.push(o); } for (let i = 0; i < l.length; i++) if (!weg[i]) los.push(lauf(l[i][0]));
    for (const o of los) {
      const p = o.map(i => P[i]), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const len = s[s.length - 1]; if (len < 0.01) continue;
      const zu = o[0] === o[o.length - 1], n = Math.max(zu ? 3 : 1, Math.round(len / 2.2)), at = d => { let i = 1; while (i < s.length - 1 && s[i] < d) i++; const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
      for (let i = 0, u = at(0); i < n; i++) { const v = at(len * (i + 1) / n), x = (u[0] + v[0]) / 2, z = (u[1] + v[1]) / 2; teile.push({ a, r, linie, s: len * (i + 0.5) / n, x0: u[0], z0: u[1], x1: v[0], z1: v[1], x, z, l: Math.hypot(v[0] - u[0], v[1] - u[1]), y: Math.min(height(...u), height(...v), height(x, z)), tor: -1, luecke: 0 }); u = v; }
      linie++;
    }
  }
  for (const p of teile) for (const k of new Set([fk(p.x0, p.z0), fk(p.x1, p.z1), fk(p.x, p.z), fk(p.x0, p.z1), fk(p.x1, p.z0)])) { if (!fach.has(k)) fach.set(k, []); fach.get(k).push(p); }
  // Tore: überall, wo ein Weg die Grenze kreuzt. Das erste Tor auf dem Hauptweg ins Gebiet bekommt die Kiste
  wege.forEach((w, k) => {
    let g0 = regionAt(...w[0]);
    for (let i = 1; i < w.length; i++) {
      const g1 = regionAt(...w[i]); if (g1 === g0) continue; const r = Math.max(g0, g1), a = Math.min(g0, g1), [x, z] = w[i]; g0 = g1;
      const t = nahe(x, z, 5, p => p.r === r && p.a === a); if (!t) continue; let best = t, e = 1e9; for (const p of teile) if (p.r === r && p.a === a) { const d = abstand(p, x, z); if (d < e) { e = d; best = p; } }
      if (best.tor >= 0 || tore.some(o => Math.hypot(o.x - x, o.z - z) < TORBREIT + 8)) { continue; }
      const reihe = teile.filter(p => p.linie === best.linie).sort((p, q) => p.s - q.s), ib = reihe.indexOf(best); let l = null, lb = 1e9; // sieben Stücke, möglichst gerade
      for (let v = -2; v <= 2; v++) { const c = reihe.slice(ib + v - 3, ib + v + 4); if (c.length < 7) continue; const a = c[0], b = c[6], X = b.x1 - a.x0, Z = b.z1 - a.z0, m = Math.hypot(X, Z), u = Math.max(...c.map(p => Math.abs((p.x - a.x0) * Z - (p.z - a.z0) * X) / m)) + Math.abs(v) * 0.25; if (u < lb) { lb = u; l = c; } }
      const p0 = [l[0].x0, l[0].z0], p1 = [l[l.length - 1].x1, l[l.length - 1].z1], mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz);
      let nx = -dz / len, nz = dx / len; let f = 0; for (const d of [3, 5, 8]) f += (regionAt(mx + nx * d, mz + nz * d) === r) - (regionAt(mx - nx * d, mz - nz * d) === r); if (f < 0) { nx = -nx; nz = -nz; }
      const T = { nr: tore.length, r, a, haupt: w.haupt === r && !TOR[r], weg: k, x: mx, z: mz, yaw: Math.atan2(nx, nz), l: len, p0, p1, nx, nz, pfosten: [-1, 1].map(s => [mx + dx * s * 0.4513, mz + dz * s * 0.4513]), beule: Math.max(...l.map(p => Math.abs((p.x - mx) * nx + (p.z - mz) * nz))) };
      for (const p of l) p.tor = T.nr; tore.push(T); if (T.haupt) TOR[r] = T;
    }
  });
  for (const T of TOR) { // Kiste: freies Feld vor dem Tor, neben dem Weg, ringsum bebaubar
    if (!T) continue; let best = null, b0 = 1e9, lv = REGIONS[T.r].level;
    for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) {
      const cx = Math.round(T.x / CELL) + a, cz = Math.round(T.z / CELL) + b, x = cx * CELL, z = cz * CELL, v = -((x - T.x) * T.nx + (z - T.z) * T.nz), q = (x - T.x) * T.nz - (z - T.z) * T.nx; if (v < 7 || v > 16 || Math.abs(q) < 6 || Math.abs(q) > 11) continue;
      const frei = (x, z) => regionAt(x, z) < T.r && height(x, z) > lv + 0.5 && !nahe(x, z, 2.8, () => true) && !hindernisse.some(o => o.r > 0.9 && Math.hypot(o.x - x, o.z - z) < o.r + 1.6); if (!frei(x, z)) continue;
      let n = 0; for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (frei(x + u * CELL, z + w * CELL)) n++; if (n < 7) continue;
      let s = Math.abs(v - 9) + Math.abs(Math.abs(q) - 6.8) * 1.5 - n; for (const o of SPOTS) if (Math.hypot(o.x - x, o.z - z) < o.r + 2) s += 20; for (const o of FIND_POS) if (Math.hypot(o.x - x, o.z - z) < 4) s += 20; if (s < b0) { b0 = s; best = [cx, cz]; }
    }
    T.kiste = best;
  }
}
