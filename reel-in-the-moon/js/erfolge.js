// Erfolge. Die Kennung ist zugleich der API-Name in Steamworks und darf sich nach der Veröffentlichung nicht mehr ändern.
// c(s, g) → [ist, soll]
import { ITEMS, GOLD, TOOLS, VEHICLES, FINDS, fmt } from './data.js';
import { opt, merke } from './opt.js';
import { uebersetzt } from './sprache.js';

const S = globalThis.steam, kinds = ITEMS.map((_, i) => i).filter(i => i !== GOLD);
export const ERFOLGE = uebersetzt([
  { id: 'SAND_ZWISCHEN_DEN_ZEHEN', name: 'Sand zwischen den Zehen', desc: 'Sammle 100 Fundstücke.', c: s => [s.stat.collected, 100] },
  { id: 'HAU_RUCK', name: 'Hau ruck!', desc: 'Zieh den Mond zum ersten Mal heran.', c: s => [s.moon, 1] },
  { id: 'TOR_WATT', name: 'Schleuse auf', desc: 'Öffne das Fluttor.', c: s => [s.tor, 1] },
  { id: 'TOR_KORALLE', name: 'Durch die Blume', desc: 'Lass die Dornenkorallen aufblühen.', c: s => [s.tor, 2] },
  { id: 'TOR_KELP', name: 'Vorhang auf', desc: 'Öffne den Kelpvorhang.', c: s => [s.tor, 3] },
  { id: 'TOR_WRACK', name: 'Alle Mann von Bord', desc: 'Spreng die Ankerkette am Schiffsrumpf.', c: s => [s.tor, 4] },
  { id: 'TOR_TIEFE', name: 'Licht im Nebel', desc: 'Vertreib die Nebelwand.', c: s => [s.tor, 5] },
  { id: 'TOR_SALZ', name: 'Mit einer Prise Salz', desc: 'Lös das Salzwehr auf.', c: s => [s.tor, 6] },
  { id: 'TOR_GLUT', name: 'Warme Pfoten', desc: 'Öffne die Basaltpforte.', c: s => [s.tor, 7] },
  { id: 'TOR_EIS', name: 'Das Eis ist gebrochen', desc: 'Schieb den Eisriegel auf.', c: s => [s.tor, 8] },
  { id: 'TOR_STADT', name: 'Bürgermeister auf Zeit', desc: 'Öffne das Stadttor.', c: s => [s.tor, 9] },
  { id: 'TOR_WAL', name: 'Psst!', desc: 'Geh zwischen den Walrippen hindurch.', c: s => [s.tor, 10] },
  { id: 'TOR_MOND', name: 'Am anderen Ende der Leine', desc: 'Öffne die Mondpforte.', c: s => [s.tor, 11] },
  { id: 'ERSTES_RAD', name: 'Räder statt Pfoten', desc: 'Kaufe dein erstes Fahrzeug.', c: s => [s.vehicles.length, 1] },
  { id: 'FUHRPARK', name: 'Fuhrpark', desc: 'Besitze alle vier Fahrzeuge.', c: s => [s.vehicles.length, VEHICLES.length] },
  { id: 'MONDSOG', name: 'Sog der Gezeiten', desc: 'Hol dir das beste Werkzeug.', c: s => [s.tool, TOOLS.length - 1] },
  { id: 'LAUFENDES_BAND', name: 'Am laufenden Band', desc: 'Verkaufe 1.000 Stücke über Förderbänder.', c: s => [s.stat.beltSold, 1000] },
  { id: 'FLEISSIGE_HELFER', name: 'Fleißige Helfer', desc: 'Lass zehn Sammler gleichzeitig graben.', c: (s, g) => [g.count.collector || 0, 10] },
  { id: 'HOCHGLANZ', name: 'Hochglanz', desc: 'Veredle 1.000 Stücke.', c: s => [s.stat.refined, 1000] },
  { id: 'VON_ALLEM_ETWAS', name: 'Von allem etwas', desc: 'Sammle jede Ware mindestens einmal.', c: s => [kinds.filter(i => s.stat.byType[i]).length, kinds.length] },
  { id: 'GOLDRAUSCH', name: 'Goldrausch', desc: 'Sammle 25 Goldmuscheln bei Springflut.', c: s => [s.stat.byType[GOLD] || 0, 25] },
  { id: 'MILLIONAER', name: 'Otter von Welt', desc: 'Verdiene insgesamt eine Million Taler.', c: s => [s.allTime, 1e6] },
  { id: 'GOLDENE_BAENDER', name: 'Läuft bei dir', desc: 'Verdiene 10.000 Taler pro Sekunde.', c: (s, g) => [Math.floor(g.income()), 10000] },
  { id: 'STRANDGUT', name: 'Was ist das denn?', desc: 'Grabe deinen ersten besonderen Fund aus.', c: s => [s.finds.length, 1] },
  { id: 'EIN_PAAR', name: 'Endlich ein Paar', desc: 'Finde beide Gummistiefel, Größe 41.', c: s => [(s.finds.includes(1) ? 1 : 0) + (s.finds.includes(14) ? 1 : 0), 2] },
  { id: 'MUSEUM', name: 'Reif fürs Museum', desc: 'Finde alle 36 besonderen Funde.', c: s => [s.finds.length, FINDS.length] },
  { id: 'ZU_ZWEIT', name: 'Pfote in Pfote', desc: 'Spiele mit mindestens einem anderen Otter.', c: (s, g) => [g.peers.size, 1] },
  { id: 'VIER_OTTER', name: 'Otterbande', desc: 'Spiele zu viert in einer Welt.', c: (s, g) => [g.peers.size, 3] },
  { id: 'VOLLMOND', name: 'Großer Vollmond', desc: 'Lass die Flut alles zurückholen und beginne von vorn.', c: s => [s.pearls, 1] },
], 'name', 'desc');
export const hat = id => opt.erfolge.includes(id);
const wahr = (e, g) => { const [a, b] = e.c(g.s, g); return a >= b; };

// Gäste bekommen nur, was passiert, während sie dabei sind, nicht den Fortschritt des Gastgebers
let spiel = null, vorher = new Set(), t = 0;
export function tickErfolge(dt, g, melde) {
  if (g.mode === 'title' || (t += dt) < 1) return; t = 0; const erst = spiel !== g; if (erst) { spiel = g; vorher = new Set(g.guest ? ERFOLGE.filter(e => !['ZU_ZWEIT', 'VIER_OTTER'].includes(e.id) && wahr(e, g)).map(e => e.id) : []); }
  const neu = ERFOLGE.filter(e => !hat(e.id) && !vorher.has(e.id) && wahr(e, g)); if (!neu.length) return;
  opt.erfolge.push(...neu.map(e => e.id)); merke(); S?.erfolge?.(neu.map(e => e.id)); melde(neu);
}
// Abgleich mit Steam beim Start, in beide Richtungen
export async function abgleich() { if (!S?.erfolge) return; try { for (const id of await S.erfolge(ERFOLGE.map(e => e.id), true)) if (!hat(id)) opt.erfolge.push(id); S.erfolge(opt.erfolge.filter(id => ERFOLGE.some(e => e.id === id))); merke(); } catch { /* ohne Steam weiter */ } }
export const stand = (e, g) => { const [a, b] = e.c(g.s, g); return [Math.min(a, b), b, fmt]; };
