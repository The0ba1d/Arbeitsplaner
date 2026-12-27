// Äußere Gebiete: Versunkene Stadt, Walgrund, Mondgarten. Alles, was dort steht: Waren, Wände, Tore, Wahrzeichen und Bewuchs.
import * as THREE from 'three';
import { K } from './geo.js';
import { rng, noise, lerp, clamp, smooth, ease, TAU } from './util.js';
import { N, F, ton, stufe, strang, latte, dreh, rolle, ring, kugel, flaeche, kiste, zahn, kristall, biege, stein, rr, detail } from './formen.js';
import { torteile } from './m-tor.js';
import { natur } from './m-natur.js';
import { fundteile } from './m-fund.js';

// ---- Waren, etwa eine Einheit groß, Fuß auf y = 0
export const ITEM_B = {
  amphore: () => N().add(kugel(0.45, 14, 9), '#c9774a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  maske: () => N().add(kugel(0.45, 14, 9), '#ffcf5a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  ambra: () => N().add(kugel(0.45, 14, 9), '#e0a04a', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  horn: () => N().add(kugel(0.45, 14, 9), '#f3d9b8', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  mondblume: () => N().add(kugel(0.45, 14, 9), '#cfc8ff', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
  schnuppe: () => N().add(kugel(0.45, 14, 9), '#fff2b0', { p: [0, 0.4, 0], k: K.lack }).build({ zelle: 0.07 }),
};

// ---- Wandstücke, 2,2 m lang entlang x, 4 bis 5 m hoch
export const WAND_B = [
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#d9bf92', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#e9e4d6', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
  () => N().add(kiste(2.3, 5.6, 0.8, 0.2), '#b8b4ea', { p: [0, 1.6, 0], k: K.stein }).build({ zelle: 0.24 }),
];

// ---- Tore, Maße und Bewegung wie in m-tor.js
export const TOR_B = [
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#d9bf92', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#d9bf92', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#e9e4d6', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#e9e4d6', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
  () => { const g = N(); for (const s of [-1, 1]) g.add(kiste(1.4, 9, 1.4, 0.2), '#b8b4ea', { p: [s * 6.95, 3.3, 0], k: K.stein }); return { fest: g.build({ zelle: 0.3 }), lose: [[N().add(kiste(12.4, 5.6, 0.5, 0.1), '#b8b4ea', { p: [0, 2.2, 0], k: K.stein }).build({ zelle: 0.3 }), (m, k) => { m.position.y = -7 * ease(k); }]] }; },
];

// ---- Dekoration: name(q) mit q 1 fein, 0 grob
export const DECO_B = {
  rundtempel(q = 1) { return N().add(kugel(5, 20, 12), '#d9bf92', { k: K.stein }).build({ zelle: 0.6 }); },
  riesenwal(q = 1) { return N().add(kugel(5, 20, 12), '#e9e4d6', { k: K.stein }).build({ zelle: 0.6 }); },
  mondbaum(q = 1) { return N().add(kugel(5, 20, 12), '#b8b4ea', { k: K.stein }).build({ zelle: 0.6 }); },
};

// Wahrzeichen auf dem Platz REGIONS[r].wz. fest: Kreise [dx, dz, r], durch die man nicht laufen kann
export const WZ_B = [
  { r: 9, name: 'rundtempel', fest: [[0, 0, 5]] },
  { r: 10, name: 'riesenwal', fest: [[0, 0, 5]] },
  { r: 11, name: 'mondbaum', fest: [[0, 0, 5]] },
];
// Große, feste Stücke: Parameter für place() in deko.js [Modell, Gebiet, Anzahl, Optionen]
export const GROSS_B = [
];
// Loser Bewuchs, Regeln wie bewuchs() in deko.js
export function bewuchsB({ saeen, naehe, linie, ruhe, fbm, noise, smooth, wz }) {
}
