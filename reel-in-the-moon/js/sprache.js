// Sprache. Der deutsche Satz ist zugleich der Schlüssel, die Übersetzungen stehen in en.js.
// tx('Es fehlen {0}.', '3 Muscheln') setzt Werte an die Stelle der Klammern.
import { EN } from './en.js';
import { opt } from './opt.js';

export let lang = 'de';
export const fehlend = new Set(); // Sätze ohne Übersetzung, für die Tests
export function tx(s, ...a) {
  let r = s; if (lang === 'en' && s) { if (Object.hasOwn(EN, s)) r = EN[s]; else fehlend.add(s); }
  return a.length ? r.replace(/\{(\d)\}/g, (_, i) => a[i]) : r;
}
// Felder einer Liste so umbauen, dass sie immer in der gerade gewählten Sprache antworten
export function uebersetzt(liste, ...felder) {
  for (const o of liste) if (o) for (const f of felder) if (typeof o[f] === 'string') { const s = o[f]; Object.defineProperty(o, f, { get: () => tx(s), enumerable: true }); }
  return liste;
}
export const dez = v => lang === 'de' ? String(v).replace('.', ',') : String(v);

// Feste Texte aus index.html
let fest = null;
function sammle() {
  fest = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const s = n.data.trim(); if (EN[s] !== undefined) fest.push([n, 'data', s]); }
  for (const e of document.querySelectorAll('[aria-label]')) { const s = e.getAttribute('aria-label'); if (EN[s] !== undefined) fest.push([e, 'aria', s]); }
}
// Der Name des Spiels, je Sprache ein eigener Schriftzug
const NAME = { de: ['Ebbe & Fund', 'Ebbe', '&', 'Fund'], en: ['Reel in the Moon', 'Reel', 'in the', 'Moon'] };
function schriftzug() {
  const [ganz, ...w] = NAME[lang], h = document.querySelector('.logo h1'); document.title = ganz; if (!h) return; h.setAttribute('aria-label', ganz); h.className = lang; [...h.children].forEach((e, i) => { e.textContent = e.dataset.t = w[i]; });
}
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'de'; if (!globalThis.document) return; if (!fest) sammle(); document.documentElement.lang = lang; schriftzug();
  for (const [n, a, s] of fest) if (a === 'data') n.data = tx(s); else n.setAttribute('aria-label', tx(s));
}
// Ohne eigene Wahl entscheidet Steam, sonst der Browser
export const vorschlag = steam => opt.lang || (/^(de|german)/i.test(steam || navigator.language || '') ? 'de' : 'en');
