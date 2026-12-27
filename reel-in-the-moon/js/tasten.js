// Tastenbelegung. Gemerkt wird die Lage der Taste (KeyW), angezeigt wird, was auf ihr steht.
import { opt, merke } from './opt.js';
import { tx } from './sprache.js';

export const AKTIONEN = [
  ['vor', 'Nach vorn', 'KeyW'], ['zurueck', 'Nach hinten', 'KeyS'], ['links', 'Nach links', 'KeyA'], ['rechts', 'Nach rechts', 'KeyD'],
  ['nutzen', 'Benutzen', 'KeyE'], ['fahren', 'Ein- und aussteigen', 'KeyF'], ['bauen', 'Bauen', 'KeyB'], ['drehen', 'Drehen', 'KeyR'], ['abriss', 'Abreißen', 'KeyX'],
  ['werkzeug', 'Werkstatt', 'KeyT'], ['mond', 'Mond', 'KeyO'], ['fund', 'Fundbuch', 'KeyL'], ['karte', 'Karte', 'KeyM'], ['koop', 'Koop', 'KeyK'],
  ['sicht', 'Sicht wechseln', 'KeyV'], ['kameraL', 'Kamera nach links', 'Comma'], ['kameraR', 'Kamera nach rechts', 'Period'],
];
const VOR = Object.fromEntries(AKTIONEN.map(a => [a[0], a[2]]));
export const code = a => opt.tasten[a] || VOR[a];
export const aktion = c => AKTIONEN.find(a => code(a[0]) === c)?.[0];
export const geaendert = () => Object.keys(opt.tasten).length > 0;
export const zuruecksetzen = () => { opt.tasten = {}; merke(); };

const ZEICHEN = { Space: 'Leertaste', ShiftLeft: 'Umschalt links', ShiftRight: 'Umschalt rechts', Enter: 'Enter', Tab: 'Tab', Backspace: 'Rücktaste', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', CapsLock: 'Feststelltaste', Delete: 'Entf', Insert: 'Einfg', Home: 'Pos 1', End: 'Ende', PageUp: 'Bild auf', PageDown: 'Bild ab' };
const PFEILE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
export const name = a => { const c = code(a); return opt.namen[c] || (ZEICHEN[c] ? tx(ZEICHEN[c]) : c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')); };
export const lerne = e => { if (e.key?.length === 1 && e.key.trim() && /^(Key|Digit|Comma|Period|Slash|Semicolon|Quote|Bracket|Minus|Equal|Back|Intl)/.test(e.code) && !e.shiftKey && !e.altKey) { const k = e.key.toUpperCase(); if (opt.namen[e.code] !== k) { opt.namen[e.code] = k; return true; } } return false; };
navigator.keyboard?.getLayoutMap?.().then(m => { for (const [, , c] of AKTIONEN) if (m.get(c)) opt.namen[c] = m.get(c).toUpperCase(); }).catch(() => {});

// Neue Taste für eine Aktion. Gehört sie schon einer anderen, tauschen beide.
export function belege(a, e) {
  const c = e.code; if (!c || PFEILE.includes(c) || /^(Escape|F\d+|Meta|Control|Alt|OS|ContextMenu|PrintScreen)/.test(c)) return false;
  const alt = code(a), b = aktion(c); lerne(e); if (b && b !== a) opt.tasten[b] = alt; opt.tasten[a] = c; for (const k in opt.tasten) if (opt.tasten[k] === VOR[k]) delete opt.tasten[k]; merke(); return true;
}
