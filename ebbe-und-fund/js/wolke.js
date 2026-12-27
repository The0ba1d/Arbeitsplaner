// Steam Cloud: gleicht den Spielstand beim Start ab und schickt jede Sicherung an die Desktop-Hülle weiter.
// Im Browser ohne Steam passiert hier nichts.
import { tx } from './sprache.js';
import { dialog } from './ui.js';
import { fmt, REGIONS } from './data.js';

const S = globalThis.steam?.wolke, GLEICH = 'ebbe-und-fund-wolke'; // Stand, bei dem dieses Gerät und die Cloud zuletzt gleich waren
const merk = v => { try { localStorage.setItem(GLEICH, String(v)); } catch { /**/ } }, gemerkt = () => { try { return +localStorage.getItem(GLEICH) || 0; } catch { return 0; } };
export function sichere(text) { S?.schreiben(text).then(ok => { if (ok) merk(JSON.parse(text).stand); }).catch(() => {}); } // gemerkt wird nur, was wirklich angekommen ist
export function vergiss() { if (!S) return; S.loeschen(); try { localStorage.removeItem(GLEICH); } catch { /**/ } }
// Welcher Stand gilt? hier: dieses Gerät, dort: Cloud, zuletzt: letzter gemeinsamer Stand
export function waehle(hier, dort, zuletzt) {
  if (!dort) return 'hier'; if (!hier) return 'dort'; const h = hier.stand || 0, d = dort.stand || 0; if (h === d) return 'hier';
  if (d === zuletzt) return 'hier'; if (h === zuletzt) return 'dort'; return 'fragen';
}
const text = s => tx('{0}, {1} Taler, {2} gespielt', REGIONS[s.tor].name, fmt(s.money), s.playtime < 5400 ? tx('{0} Minuten', Math.round(s.playtime / 60)) : tx('{0} Stunden', Math.round(s.playtime / 3600)));
export async function hole(KEY, valid) {
  if (!S) return; let roh, dort = null, hier = null; try { roh = await S.lesen(); dort = roh ? valid(JSON.parse(roh)) : null; } catch { return; } try { hier = valid(JSON.parse(localStorage.getItem(KEY))); } catch { /* keiner da */ }
  const w = waehle(hier, dort, gemerkt()), nimm = () => { localStorage.setItem(KEY, roh); merk(dort.stand || 0); }, behalte = () => sichere(JSON.stringify({ ...hier, stand: hier.stand || Date.now() }));
  if (w === 'dort') nimm(); else if (w === 'hier') { if (hier && hier.stand !== dort?.stand) behalte(); }
  else return weiter => dialog(tx('Zwei Spielstände'), tx('Auf diesem Gerät: {0}. In der Steam Cloud: {1}. Mit welchem geht es weiter? Der andere wird überschrieben.', text(hier), text(dort)), [[tx('Dieses Gerät'), behalte], [tx('Steam Cloud'), () => { nimm(); weiter(); }]]);
}
