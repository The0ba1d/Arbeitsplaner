// Controller: laufen, umsehen, bauen und alle Menüs bedienen. Benutzt die Gamepad-Schnittstelle des Browsers,
// damit gehen Xbox- und PlayStation-Controller und das Steam Deck (Steam meldet sich dort als Xbox-Controller).
import { opt } from './opt.js';
import { name } from './tasten.js';
import { clamp } from './util.js';
import { CELL } from './world.js';
import { BUILD } from './data.js';
import { tx } from './sprache.js';

const $ = id => document.getElementById(id), A = 0, BB = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, START = 9, HOCH = 12, RUNTER = 13, RS = 11, LINKS = 14, RECHTS = 15;
export const pad = { aktiv: false, ps: false, da: null };
const ZEICHEN = { [A]: ['A', '✕'], [BB]: ['B', '○'], [X]: ['X', '□'], [Y]: ['Y', '△'], [VIEW]: ['⧉', '⧉'], [START]: ['☰', '☰'], [LB]: ['LB', 'L1'], [RB]: ['RB', 'R1'], [LT]: ['LT', 'L2'], [RT]: ['RT', 'R2'], [RS]: ['RS', 'R3'] };
const KNOPF = { nutzen: A, fahren: X, bauen: Y, drehen: X, abriss: VIEW, fertig: Y, sicht: RS };
const z = b => ZEICHEN[b][pad.ps ? 1 : 0];
export const taste = a => pad.aktiv ? z(KNOPF[a]) : name(a === 'fertig' ? 'bauen' : a);
export const belegung = () => [[tx('Linker Stick'), tx('Laufen und fahren')], [tx('Rechter Stick'), tx('Umsehen')], [z(LT) + ' / ' + z(RT), tx('Abstand')], [z(RS), tx('Sicht wechseln')], [z(A), tx('Benutzen, auswählen, bauen')], [z(BB), tx('Zurück')], [z(X), tx('Ein- und aussteigen, beim Bauen drehen')], [z(Y), tx('Bauen an und aus')], [z(LB) + ' / ' + z(RB), tx('Menü, darin blättern, beim Bauen das Teil wechseln')], [tx('Steuerkreuz'), tx('Werkstatt, Mond, Rucksack, Fundbuch, beim Bauen Feld für Feld')], [z(VIEW), tx('Karte, beim Bauen abreißen')], [z(START), tx('Optionen')]];

let ui, war = [], halt = {}, cur = null, letzte = null;
const dead = (x, y) => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const k = Math.min(1, (l - 0.18) / 0.77) / l; return [x * k, y * k]; };
export function ruettle(stark, ms) { if (!opt.ruetteln || !pad.aktiv) return; try { pad.da?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: stark, weakMagnitude: stark * 0.7 })?.catch?.(() => {}); } catch { /* kann nicht jeder Controller */ } }
function schalte(an) { if (pad.aktiv === an) return; pad.aktiv = an; document.body.classList.toggle('pad', an); if (!an) cur = null; ui.geraet(); }
export function initPad(u) {
  ui = u; addEventListener('keydown', e => { if (e.isTrusted) schalte(false); }, true); addEventListener('pointerdown', e => { if (e.isTrusted) schalte(false); }, true); let weg = 0; addEventListener('pointermove', e => { if (!pad.aktiv || !e.isTrusted) return; weg += Math.abs(e.movementX) + Math.abs(e.movementY); if (weg > 40) { weg = 0; schalte(false); } });
  addEventListener('gamepaddisconnected', e => { if (pad.da?.index === e.gamepad.index) { pad.da = null; if (pad.aktiv) { schalte(false); ui.toast(tx('Controller getrennt'), tx('Weiter geht es mit Tastatur und Maus.')); } } });
}
function lies() { let l; try { l = navigator.getGamepads?.() || []; } catch { return null; } let erst = null; for (const p of l) if (p?.connected) { erst ||= p; if (p.buttons.some(b => b.pressed) || p.axes.slice(0, 4).some(a => Math.abs(a) > 0.5)) { if (pad.aktiv && pad.da && pad.da.index !== p.index && l[pad.da.index]?.connected && l[pad.da.index].buttons.some(b => b.pressed)) continue; return p; } } return (pad.da && l[pad.da.index]) || erst; }

// ---- Auswahl in Menüs: das nächste Bedienfeld in der gedrückten Richtung
const wahl = root => [...root.querySelectorAll('button,input,textarea')].filter(e => !e.disabled && e.offsetParent !== null && !e.closest('#tabs') && e.id !== 'close');
function gehe(root, dx, dy) {
  const l = wahl(root), f = document.activeElement; if (!l.length) return false; if (!l.includes(f)) { zeige(l[0]); return true; }
  if (f.type === 'range' && dx) { f.value = +f.value + dx * +f.step; f.dispatchEvent(new Event('input', { bubbles: true })); return true; }
  const r = f.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; let best = null, bs = 1e9;
  for (const e of l) { if (e === f) continue; const q = e.getBoundingClientRect(), x = (q.left + q.right) / 2 - cx, y = (q.top + q.bottom) / 2 - cy; const vor = dx ? x * dx : y * dy; if (vor < 4 || (dy && Math.abs(y) < (r.height + q.height) / 4) || (dx && Math.abs(y) > (r.height + q.height) / 2)) continue; const quer = dx ? Math.abs(y) : Math.max(0, Math.abs(x) - (r.width + q.width) / 2), s = vor + quer * 1.5; if (s < bs) { bs = s; best = e; } }
  if (best) zeige(best); return !!best;
}
const zeige = e => { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
async function druecke(root) {
  const f = document.activeElement; if (!wahl(root).includes(f)) { gehe(root, 0, 1); return; }
  if (f.tagName === 'INPUT' && f.type !== 'range') { const v = await globalThis.steam?.tippen?.(f.getAttribute('aria-label') || '', f.value); if (typeof v === 'string') f.value = v; return; }
  if (f.tagName === 'BUTTON') f.click();
}
// Gehaltene Richtung wiederholt sich wie eine Taste
function wieder(k, an, dt) { if (!an) { halt[k] = 0; return false; } const t = halt[k] || 0; halt[k] = t + dt; if (!t) return true; if (halt[k] > 0.36) { halt[k] -= 0.1; return true; } return false; }

// Rückgabe: Laufrichtung für diesen Schritt oder null, wenn kein Controller im Spiel ist
export function tickPad(dt, g) {
  const p = document.hasFocus() ? lies() : null; if (!p) return null; pad.da = p; const an = p.buttons.map(b => b.pressed || b.value > 0.4), neu = i => an[i] && !war[i], los = i => !an[i] && war[i];
  const [lx, ly] = dead(p.axes[0] || 0, p.axes[1] || 0), [rx, ry] = dead(p.axes[2] || 0, p.axes[3] || 0);
  if (!pad.aktiv && (an.some((b, i) => b && !war[i]) || Math.hypot(lx, ly) + Math.hypot(rx, ry) > 0.4)) { const s = /054c|playstation|dualsense|dualshock|wireless controller/i.test(p.id); pad.ps = s; schalte(true); if (g.mode === 'title' && $('dlg').hidden) { war = an; $('play').focus({ preventScroll: true }); return null; } }
  if (!pad.aktiv) { war = an; return null; }
  const st = { [HOCH]: an[HOCH] || ly < -0.6, [RUNTER]: an[RUNTER] || ly > 0.6, [LINKS]: an[LINKS] || lx < -0.6, [RECHTS]: an[RECHTS] || lx > 0.6 };
  const menue = root => { for (const [b, x, y] of [[HOCH, 0, -1], [RUNTER, 0, 1], [LINKS, -1, 0], [RECHTS, 1, 0]]) if (wieder('m' + b, st[b], dt) && !gehe(root, x, y) && y && root.id === 'panel') $('body').scrollTop += y * 130; if (root.id === 'panel') $('body').scrollTop += ry * 900 * dt; if (neu(A)) druecke(root); };
  let geh = [0, 0]; const dlg = !$('dlg').hidden;
  if (dlg) { menue($('dlg')); if (neu(BB)) ($('dcard').querySelector('[data-zu]') || $('dcard').querySelector('.poor') || $('dcard').querySelector('button'))?.click(); }
  else if (g.mode === 'title') menue($('title'));
  else if (ui.isOpen()) { menue($('panel')); if (neu(BB) || neu(START) || neu(VIEW)) ui.close(); else if (neu(LB)) ui.blaettern(-1); else if (neu(RB)) ui.blaettern(1); }
  else if (g.mode === 'play') {
    g.schau(rx * Math.abs(rx) ** 0.4 * 2.7 * opt.kamera * dt, ry * (g.imKopf() ? 2 : 1.4) * opt.kamera * (opt.umkehren ? -1 : 1) * dt); g.cam.dist = clamp(g.cam.dist * Math.exp(((p.buttons[LT]?.value || 0) - (p.buttons[RT]?.value || 0)) * 1.3 * dt), 18, 75);
    if (g.build) geh = baue(dt, g, lx, ly, an, neu, los);
    else {
      cur = null; geh = [lx, ly];
      if (neu(A)) ui.act(); else if (neu(X)) g.toggleRide(); else if (neu(Y)) ui.toggleBuild(); else if (neu(RS)) ui.sicht(); else if (neu(START)) ui.open('opt'); else if (neu(VIEW)) ui.open('karte'); else if (neu(LB) || neu(RB)) ui.blaettern(0);
      else if (neu(HOCH)) ui.open('werkzeug'); else if (neu(RECHTS)) ui.open('mond'); else if (neu(RUNTER)) ui.open('ware'); else if (neu(LINKS)) ui.open('fund');
    }
  }
  war = an; return geh;
}

// ---- Bauen: der linke Stick führt ein Feld über den Strand, Ole läuft hinterher
function baue(dt, g, lx, ly, an, neu, los) {
  const c = Math.cos(g.cam.yaw), s = Math.sin(g.cam.yaw), b0 = g.build; if (!cur) { cur = { x: g.pos.x - s * 6, z: g.pos.z - c * 6 }; letzte = null; }
  const l = Math.hypot(lx, ly), v = 17 * l * dt; if (l) { const alt = { ...cur }; cur.x += (lx * c + ly * s) / l * v; cur.z += (-lx * s + ly * c) / l * v; const d = Math.hypot(cur.x - g.pos.x, cur.z - g.pos.z); if (d > 24 && d > Math.hypot(alt.x - g.pos.x, alt.z - g.pos.z)) cur = alt; }
  for (const [b, x, y] of [[HOCH, 0, -1], [RUNTER, 0, 1], [LINKS, -1, 0], [RECHTS, 1, 0]]) if (wieder('b' + b, an[b], dt)) { let wx = x * c + y * s, wz = -x * s + y * c; if (Math.abs(wx) > Math.abs(wz)) { wx = Math.sign(wx); wz = 0; } else { wz = Math.sign(wz); wx = 0; } cur.x = (Math.round(cur.x / CELL) + wx) * CELL; cur.z = (Math.round(cur.z / CELL) + wz) * CELL; }
  const zelle = [Math.round(cur.x / CELL), Math.round(cur.z / CELL)];
  if (neu(LB) || neu(RB)) { const f = BUILD.filter(b => !b.hidden && b.region <= g.s.tor), i = f.findIndex(b => b.id === g.build.kind), n = f.length; g.setBuild(f[i < 0 ? 0 : (i + (an[RB] ? 1 : n - 1)) % n].id); }
  else if (neu(VIEW)) g.setBuild(g.build.kind === 'remove' ? 'belt' : 'remove'); else if (neu(X)) g.rotateBuild(); else if (neu(Y) || neu(START)) { g.setBuild(null); return [0, 0]; }
  else if (neu(BB)) { if (g.build.a) { g.build.a = null; letzte = null; } else { g.setBuild(null); return [0, 0]; } }
  if (g.build !== letzte || g.build.b?.[0] !== zelle[0] || g.build.b?.[1] !== zelle[1]) { if (g.build !== b0) document.querySelector('#bcards .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); letzte = g.build; g.buildHover(zelle); }
  if (neu(A)) g.buildDown(zelle); else if (los(A) && g.build.a) { g.buildUp(); ruettle(0.25, 60); }
  const dx = cur.x - g.pos.x, dz = cur.z - g.pos.z, d = Math.hypot(dx, dz), k = clamp((d - 11) / 7, 0, 1) / (d || 1); return [(dx * c - dz * s) * k, (dx * s + dz * c) * k];
}
