// Äußere Gebiete: Salzterrassen, Glutschlote, Eiswellen. Alles, was dort steht: Waren, Wände, Tore, Wahrzeichen und Bewuchs.
import * as THREE from 'three';
import { K } from './geo.js';
import { rng, noise, lerp, clamp, smooth, ease, TAU } from './util.js';
import { N, F, ton, stufe, strang, latte, dreh, rolle, ring, kugel, flaeche, kiste, zahn, kristall, biege, stein, rr, detail } from './formen.js';
import { torteile } from './m-tor.js';
import { natur } from './m-natur.js';
import { fundteile } from './m-fund.js';

// ---- Waren, etwa eine Einheit groß, Fuß auf y = 0
export const ITEM_A = {
  salzrose: () => N().add(kugel(0.45, 14, 9), '#f7c9d6', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  buddel: () => N().add(kugel(0.45, 14, 9), '#9fd0c8', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  obsidian: () => N().add(kugel(0.45, 14, 9), '#3a3044', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  opal: () => N().add(kugel(0.45, 14, 9), '#ff8a4a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  eisblume: () => N().add(kugel(0.45, 14, 9), '#bfe6ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  schneekugel: () => N().add(kugel(0.45, 14, 9), '#e8f6ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
};

// ---- Wandstücke, 2,2 m lang entlang x, 4 bis 5 m hoch
export const WAND_A = [
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#f3d3da', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#5a4a52', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#bfe0f4', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
];

// ---- Tore, Maße und Bewegung wie in m-tor.js
export const TOR_A = [
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#f3d3da', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#f3d3da', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#5a4a52', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#5a4a52', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#bfe0f4', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#bfe0f4', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
];

// ---- Dekoration: name(q) mit q 1 fein, 0 grob
export const DECO_A = {
  salzbogen(q = 1) { return N().add(kugel(5, 20, 12), '#f3d3da', { k: K.stein }).build({ zelle: 0.6 }); },
  lavasee(q = 1) { return N().add(kugel(5, 20, 12), '#5a4a52', { k: K.stein }).build({ zelle: 0.6 }); },
  eiswoge(q = 1) { return N().add(kugel(5, 20, 12), '#bfe0f4', { k: K.stein }).build({ zelle: 0.6 }); },
};

// Wahrzeichen auf dem Platz REGIONS[r].wz. fest: Kreise [dx, dz, r], durch die man nicht laufen kann
export const WZ_A = [
  { r: 6, name: 'salzbogen', fest: [[0, 0, 5]] },
  { r: 7, name: 'lavasee', fest: [[0, 0, 5]] },
  { r: 8, name: 'eiswoge', fest: [[0, 0, 5]] },
];
// Große, feste Stücke: Parameter für place() in deko.js [Modell, Gebiet, Anzahl, Optionen]
export const GROSS_A = [
];
// Loser Bewuchs, Regeln wie bewuchs() in deko.js
export function bewuchsA({ saeen, naehe, linie, ruhe, fbm, noise, smooth, wz }) {
}
