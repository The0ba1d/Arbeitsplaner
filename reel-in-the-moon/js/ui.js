// Oberfläche: Anzeige, Menüs, Karte.
import * as THREE from 'three';
import { REGIONS, LETZTES, ITEMS, TOOLS, VEHICLES, UPGRADES, BUILD, TORE, FINDS, FIND_BONUS, FULLMOON_COST, GOLD, COATS, fmt } from './data.js';
import { B, NX, NZ, H, PLACES, SPOTS, CELL } from './world.js';
import { camera, renderer, setQuality, quality, makeThumbs } from './gfx.js';
import * as M from './models.js';
import * as audio from './audio.js';
import { gebiete, teile, tore, TOR, HOCH } from './grenze.js';
import { tx, dez, lang, setLang } from './sprache.js';
import { opt, merke } from './opt.js';
import { AKTIONEN, name, belege, geaendert, zuruecksetzen } from './tasten.js';
import { pad, taste, belegung } from './pad.js';
import { FIGUREN } from './figuren.js';
import { ERFOLGE, hat, stand } from './erfolge.js';

export const $ = id => document.getElementById(id);
const ic = (n, c = '') => `<svg class="ic ${c}"><use href="#i-${n}"/></svg>`, coin = ic('coin', 'coin');
let g, tab = null, thumbs = {}, touch = false, base, baseLevel = null, baseTor = 0, terr, last = {}, api;
const set = (el, v, p = 'textContent') => { if (el['_' + p] !== v) { el['_' + p] = v; el[p] = v; } };

export function initUI(game, terrain, a) {
  g = game; terr = terrain; api = a; touch = matchMedia('(pointer:coarse)').matches;
  hinweise();
  $('sicht').onclick = () => sicht();
  document.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) open(o.dataset.open); });
  $('shade').onclick = $('close').onclick = close; $('mini').onclick = () => open('karte');
  $('ride').onclick = () => { g.s.vehicles.length ? g.toggleRide() : open('fahrzeug'); }; $('buildb').onclick = () => toggleBuild(); $('bok').onclick = () => toggleBuild(false); $('brot').onclick = () => g.rotateBuild(); $('bdel').onclick = () => { g.setBuild(g.build?.kind === 'remove' ? 'belt' : 'remove'); };
  $('prompt').onclick = act;
  $('bcards').onclick = e => { const c = e.target.closest('[data-b]'); if (!c) return; const b = BUILD[+c.dataset.b]; if (b.region > g.s.tor) toast(tx('Noch gesperrt'), tx('Kommt mit dem Gebiet {0}.', REGIONS[b.region].name)); else g.setBuild(b.id); };
  $('body').onclick = onBody; $('body').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'jcode') { e.preventDefault(); api.koop.join(e.target.value); } }; $('body').oninput = onRegler; $('koopb').hidden = !api.koop.kind; $('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t); };
}
export function buildThumbs() {
  const it = k => M.itemGeo[k](), o = M.otter();
  thumbs = makeThumbs([
    ['t0', [[o.head, [0, 0, 0], [-0.12, 0, 0]]], 0.35, 0.62, -0.06, 0.05], ...TOOLS.slice(1).map((t, i) => ['t' + (i + 1), [[M.toolGeo[i + 1](), [0, 0, 0], [0, 0, 0.35]]], 0.5, 0.72, -0.34]),
    ['v0', [M.vehicleGeo.wagen(), ...[[0.72, 0.38, -1.2], [-0.72, 0.38, -1.2], [0.72, 0.38, -2.6], [-0.72, 0.38, -2.6]].map(p => [M.wheelGeo.wagen(), p])], 0.8],
    ['v1', [M.vehicleGeo.buggy(), ...[[1.05, 0.6, 1.05], [-1.05, 0.6, 1.05], [1.05, 0.6, -1.1], [-1.05, 0.6, -1.1]].map(p => [M.wheelGeo.buggy(), p])], 0.7],
    ['v2', [M.vehicleGeo.gleiter(), [M.propGeo(), [0, 1.75, -1.55]]], 0.7],
    ['v3', [M.vehicleGeo.krabbler(), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [M.crabLeg(), [s * 1.35, 1.75, -0.8 + i * 0.85], [0, (s < 0 ? Math.PI : 0) + s * (1 - i) * 0.32, 0]])), ...[-1, 1].map(s => [M.crabClaw(), [s * 1.55, 1.9, 1.1], [0, -s * 0.25, 0]])], 0.5],
    ...['schnecke', 'luftwal'].map((id, i) => ['v' + (4 + i), [M.vehicleGeo[id](), ...M.TEIL_S[id].map(o => [o.f(), o.p])], 0.6]),
    ...BUILD.map((b, i) => ['b' + i, b.id === 'belt' ? [M.beltFrame(), [new THREE.BoxGeometry(1.5, 0.06, 2.4).toNonIndexed(), [0, 0.54, 0]]].map(x => Array.isArray(x) ? [paint(x[0], '#4a5a69'), x[1]] : x) : [M.machineGeo[b.id](), ...(M.machineMove[b.id] ? [[M.machineMove[b.id](), [0, { washer: 1.25, polisher: 1.55, packer: 1.8, balloon: 0.35, ...M.MOVE_Y }[b.id] || 0, 0], b.id === 'washer' ? [0, 0, Math.PI / 2] : undefined]] : [])], 0.65]),
    ...ITEMS.map((d, i) => ['i' + i, [it(d.id)], 0.4]),
  ]);
}
function paint(geo, c) { return new M.Geo().add(geo, c).build(); }
const img = k => thumbs[k] ? `<img src="${thumbs[k]}" alt="">` : `<div class="q">${ic('bag')}</div>`;
export function setGame(n) { g = n; baseLevel = null; dirty = true; for (const e of tags.values()) e.remove(); tags.clear(); }

const lauf = () => ['vor', 'links', 'zurueck', 'rechts'].map(name).join(name('vor').length + name('links').length > 2 ? ' ' : '');
function hinweise() { $('keys').innerHTML = touch && !pad.aktiv ? tx('Links wischen zum Laufen, rechts zum Umsehen.') : (pad.aktiv ? [[tx('Linker Stick'), tx('Laufen')], [tx('Rechter Stick'), tx('Umsehen')], [taste('bauen'), tx('Bauen')], [taste('fahren'), tx('Fahrzeug')]] : [[lauf(), tx('Laufen')], [tx('Maus ziehen'), tx('Umsehen')], [name('bauen'), tx('Bauen')], [name('fahren'), tx('Fahrzeug')]]).map(k => `<span><b>${esc(k[0])}</b>${k[1]}</span>`).join(''); }
// Eingabegerät gewechselt: überall die passenden Tasten zeigen
export function geraet() { hinweise(); dirty = true; if (tab === 'opt') renderBody(); }
export function sprache(l) { setLang(l); hinweise(); schild = ''; dirty = true; if (tab) open(tab); }
let zuletzt = 'werkzeug';
export function blaettern(d) { if (!d) return open(zuletzt); const i = TABS.findIndex(x => x[0] === tab); open(TABS[(i + d + TABS.length) % TABS.length][0]); }

// Zwischen der Sicht von außen und den Augen der Figur wechseln
export function sicht(an = !opt.ego) { if (g.mode !== 'play' || an === opt.ego) return; opt.ego = an; merke(); if (tab) close(); g.sicht(an); toast(tx(an ? 'Egoperspektive' : 'Sicht von außen'), touch && !pad.aktiv ? tx('Mit dem Auge oben rechts wechselst du zurück.') : tx('Mit {0} wechselst du zurück.', taste('sicht'))); }
export function toggleBuild(on = !g.build) { if (g.mode !== 'play') return; close(); g.setBuild(on ? 'belt' : null); }
export function act() {
  const n = g.near; if (!n || g.mode !== 'play') return;
  if (n === 'winde') { if (g.s.moon > g.s.tor) g.erstTor(); else if (g.s.moon < LETZTES && g.s.money >= g.moonCost()) { close(); g.windMoon(); } else open('mond'); } else if (n === 'werkstatt') open('werkzeug'); else if (n === 'garage') open('fahrzeug'); else if (n === 'markt') open('ware');
}
const TABS = [['werkzeug', 'Werkzeuge'], ['koennen', 'Verbessern'], ['fahrzeug', 'Fahrzeuge'], ['mond', 'Mond'], ['ware', 'Waren'], ['fund', 'Fundbuch'], ['erfolge', 'Erfolge'], ['karte', 'Karte'], ['koop', 'Koop'], ['opt', 'Optionen']];
export const isOpen = () => !!tab;
export function open(t) { if (g.mode !== 'play') return; if (g.build) g.setBuild(null); warte = null; tab = zuletzt = t; $('panel').hidden = $('shade').hidden = false; $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" class="${k === t ? 'on' : ''}">${tx(n)}</button>`).join(''); $('tabs').querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); renderBody(); $('body').scrollTop = 0; if (pad.aktiv) ($('body').querySelector('button:not(:disabled),input') || $('close')).focus({ preventScroll: true }); }
export function close() { tab = null; warte = null; if ($('panel').contains(document.activeElement)) document.activeElement.blur(); $('panel').hidden = $('shade').hidden = true; }
const buyB = (c, a, l) => `<button class="buy ${g.s.money < c ? 'poor' : ''}" data-cost="${c}" data-a="${a}">${l ? l + ' ' : ''}${coin}${fmt(c)}</button>`;
function renderBody() {
  if (!tab) return; const s = g.s; let h = '';
  if (tab === 'werkzeug') { h = kopf('Werkzeuge', 'Besseres Werkzeug löst Fundstücke schneller und reicht weiter.') + TOOLS.map((t, i) => i > s.tool + 2 ? '' : i > s.tool + 1 ? `<div class="it lock"><div class="q">${ic('lock')}</div><div><h4>${t.name}</h4><p>${tx('Kommt nach dem {0}', TOOLS[i - 1].name)}</p></div><i></i></div>` : `<div class="it ${i <= s.tool ? 'own' : ''}">${img('t' + i)}<div><h4>${t.name}</h4><p>${t.desc}</p><p class="ef">${tx('Kraft {0}, Radius {1}', fmt(t.power), dez(t.radius))}</p></div>${i <= s.tool ? `<span class="tag">${tx(i === s.tool ? 'In der Pfote' : 'Eingelagert')}</span>` : buyB(t.cost, 'tool:' + i)}</div>`).reverse().join(''); }
  if (tab === 'koennen') h = kopf('Verbessern', 'Kleine Schritte, die sich vervielfachen.') + UPGRADES.map(u => { const l = s.up[u.id] || 0; return (u.region || 0) > s.tor ? '' : `<div class="it two"><div><h4>${u.name}</h4><p>${u.desc}</p><p class="ef">${u.fmt(u.eff(l))}${l < u.max ? ' → ' + u.fmt(u.eff(l + 1)) : ''}</p></div>${l >= u.max ? `<span class="tag">${tx('Voll ausgebaut')}</span>` : buyB(g.upCost(u.id), 'up:' + u.id)}</div>`; }).join('');
  if (tab === 'fahrzeug') h = kopf('Fahrzeuge', 'Jede Ladefläche zählt dauerhaft zu deinem Platz dazu.') + VEHICLES.map((v, i) => { const own = s.vehicles.includes(v.id); return `<div class="it ${own ? 'own' : ''}">${img('v' + i)}<div><h4>${v.name}</h4><p>${v.desc}</p><p class="ef">${tx('Tempo ×{0}, +{1} Plätze', dez(v.speed), v.cap)}</p></div>${own ? `<button class="buy sec" data-a="ride:${v.id}">${tx(g.vehicle === v.id ? 'Aussteigen' : 'Fahren')}</button>` : buyB(v.cost, 'veh:' + v.id)}</div>`; }).join('');
  if (tab === 'mond') { const full = s.moon >= LETZTES, n = REGIONS[s.moon + 1]; h = kopf('Mondwinde', 'Je näher der Mond, desto weiter weicht das Meer.') + `<div class="moonbox"><div class="m" style="--r:${70 + s.moon * 8.5}px"></div>${s.moon > s.tor ? `<h3>${TORE[s.moon].name}</h3><p>${tx('Das Meer ist schon weg, aber der Weg ist noch versperrt: {0}. Für den nächsten Zug muss erst dieses Tor aufgehen.', REGIONS[s.moon].name)}</p><p class="ef">${tx('Es fehlen {0}.', g.fehltText())}</p>` : full ? `<h3>${tx('Großer Vollmond')}</h3><p>${tx('Die Flut holt sich alles zurück und lässt eine Mondperle da: +50 % auf alle Verkäufe, für immer. Fundbuch und Perlen bleiben, der Rest beginnt von vorn.')}</p>${g.net ? `<p>${tx('Den Großen Vollmond bringt der Gastgeber allein. Danach kann er seine Welt wieder öffnen.')}</p>` : buyB(FULLMOON_COST, 'full')}` : `<h3>${n.name}</h3><p>${tx('{0}. Der Meeresspiegel sinkt um {1} Meter.', n.sub, Math.round(REGIONS[s.moon].level - n.level))}</p>${buyB(n.cost, 'moon', tx('Ziehen'))}`}</div><div class="steps">${REGIONS.map((r, i) => `<div class="${i <= s.tor ? 'done' : ''}"><b>${i <= s.moon + 1 ? r.name : tx('Noch unter Wasser')}</b><span>${i <= s.tor ? tx('Offen') : i <= s.moon ? tx('Trocken, noch zu: {0}', TORE[i].name) : coinTxt(r.cost)}</span></div>`).join('')}${s.pearls ? `<div class="done"><b>${tx('Mondperlen')}</b><span>${tx('{0}, also +{1} % Preis', s.pearls, s.pearls * 50)}</span></div>` : ''}</div>`; }
  if (tab === 'ware') { const e = Object.entries(s.bag); h = `<h2>${tx('Rucksack')}</h2><p>${tx('{0} von {1} Plätzen belegt, Wert am Markt {2} Taler.', fmt(g.bagN), fmt(g.v.cap), fmt(e.reduce((a, [t, n]) => a + g.price(+t) * n, 0)))}</p>` + ITEMS.map((d, i) => { const seen = s.stat.byType[i] || s.bag[i]; return i === GOLD ? '' : d.region > s.tor ? '' : `<div class="it">${img('i' + i)}<div><h4>${d.name}</h4><p>${REGIONS[d.region].name}</p></div><span class="tag">${tx('{0} dabei', fmt(s.bag[i] || 0))}<br>${tx('{0} je Stück', fmt(g.price(i)))}</span></div>`; }).join(''); }
  if (tab === 'fund') h = `<h2>${tx('Fundbuch')}</h2><p>${tx('{0} von {1} gefunden. Jeder Fund bringt dauerhaft +{2} % auf alle Verkäufe. Achte auf goldenes Glitzern.', s.finds.length, FINDS.length, FIND_BONUS * 100)}</p><div class="finds">` + REGIONS.map((r, i) => `<h3>${i <= s.tor ? r.name : i <= s.moon ? tx('{0}, noch gesperrt', r.name) : tx('Noch unter Wasser')}</h3>` + FINDS.map((f, k) => f.r !== i ? '' : s.finds.includes(k) ? `<div class="fd"><b>${f.name}</b><p>${f.text}</p></div>` : `<div class="fd no">${ic(i <= s.tor ? 'book' : 'lock')}${tx(i <= s.tor ? 'Hier liegt noch etwas' : 'Unerreichbar')}</div>`).join('')).join('') + '</div>';
  if (tab === 'erfolge') h = `<h2>${tx('Erfolge')}</h2><p>${tx('{0} von {1} geschafft.', ERFOLGE.filter(e => hat(e.id)).length, ERFOLGE.length)}</p>` + ERFOLGE.map(e => { const da = hat(e.id), [a, b] = stand(e, g); return `<div class="it two ${da ? 'own' : ''}"><div><h4>${e.name}</h4><p>${e.desc}</p>${da || b === 1 ? '' : `<div class="bar"><i style="width:${a / b * 100}%"></i></div>`}</div><span class="tag">${da ? ic('check') : b === 1 ? '' : fmt(a) + ' / ' + fmt(b)}</span></div>`; }).join('');
  if (tab === 'karte') h = `<h2>${tx('Karte')}</h2><p>${tx('Ringe sind Fundstellen für Sammler, braune Linien sind Wände. Tippe auf ein offenes Gebiet, um dorthin zu reisen.')}${g.s.moon > g.s.tor ? ' ' + tx('Am gelben Punkt auf der Wand wartet das nächste Tor.') : ''}</p><div class="map"><canvas id="big" width="${NX * 2}" height="${NZ * 2}"></canvas>${REGIONS.map((r, i) => `<button ${i > s.tor ? 'disabled' : `data-a="reise:${i}"`} style="left:${(r.x + (SCHILD[i]?.[0] || 0) - B.x0) / (B.x1 - B.x0) * 100}%;top:${(r.z + (SCHILD[i]?.[1] || 0) - B.z0) / (B.z1 - B.z0) * 100}%">${i > s.tor ? ic('lock') : ''}${i <= s.moon ? r.name : '?'}</button>`).join('')}</div>`;
  if (tab === 'koop') h = koop();
  if (tab === 'opt') h = optionen();
  // Auswahl von Tastatur und Controller über das Neuzeichnen retten
  const B0 = $('body'), l0 = [...B0.querySelectorAll('button,input')], f = document.activeElement, i = l0.indexOf(f), k = f?.dataset?.a || f?.dataset?.r; B0.innerHTML = h; if (tab === 'karte') drawBig();
  if (i >= 0) { const l1 = [...B0.querySelectorAll('button,input')]; (l1.find(e => k && (e.dataset.a || e.dataset.r) === k) || l1[Math.min(i, l1.length - 1)])?.focus({ preventScroll: true }); }
}
const kopf = (a, b) => `<h2>${tx(a)}</h2><p>${tx(b)}</p>`;
// ---- Optionen
let warte = null; // Aktion, die gerade eine neue Taste bekommt
const seg = (t, l, a, v) => `<div class="row"><b>${tx(t)}</b><div class="seg">${l.map(([n, w]) => `<button data-a="${a}:${w}" class="${v === w ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
const regler = (t, r, v, min = 0, max = 100) => `<label class="row"><b>${tx(t)}</b><input type="range" data-r="${r}" min="${min}" max="${max}" step="5" value="${Math.round(v * 100)}"><span>${proz(Math.round(v * 100))}</span></label>`, proz = n => n + (lang === 'de' ? ' %' : '%');
function optionen() {
  const T = opt.ton, an = [[tx('Aus'), 0], [tx('An'), 1]], liste = l => `<div class="steps">${l.map(k => `<div><b>${esc(k[0])}</b><span>${k[1]}</span></div>`).join('')}</div>`;
  return kopf('Optionen', g.guest ? 'Du bist zu Gast. Gespeichert wird beim Gastgeber, deine eigene Welt wartet unverändert.' : globalThis.steam ? 'Der Spielstand wird laufend gesichert, auch in der Steam Cloud.' : 'Der Spielstand liegt auf diesem Gerät und wird laufend gesichert.')
    + seg('Sprache', [['Deutsch', 'de'], ['English', 'en']], 'lang', lang)
    + `<div class="row"><b>${tx('Figur')}</b><button class="buy sec" data-a="figur">${esc(FIGUREN.find(f => f.id === g.figur)?.name)}, ${tx('wechseln')}</button></div>`
    + `<h3>${tx('Ton')}</h3>` + regler('Gesamt', 'alles', T.alles) + regler('Musik', 'musik', T.musik) + regler('Effekte', 'effekte', T.effekte) + regler('Meer', 'meer', T.meer)
    + `<h3>${tx('Bild')}</h3>` + seg('Grafik', ['Schnell', 'Mittel', 'Schön', 'Kino'].map((n, v) => [tx(n), v]), 'gfx', quality.level) + seg('Sicht', [[tx('Von außen'), 0], [tx('Egoperspektive'), 1]], 'ego', +opt.ego) + (touch && !pad.aktiv ? '' : regler('Mausempfindlichkeit', 'maus', opt.maus, 30, 250))
    + (globalThis.steam ? `<div class="row"><b>${tx('Fenster')}</b><div class="btns"><button class="buy sec" data-a="screen">${tx('Vollbild')}</button><button class="buy poor" data-a="quit">${tx('Beenden')}</button></div></div>` : '')
    + (touch && !pad.aktiv ? '' : `<h3>${tx('Tasten')}</h3><p class="klein">${tx('Zum Ändern anklicken, dann die neue Taste drücken. Laufen geht immer auch mit den Pfeiltasten, umsehen mit gezogener Maus, Abstand mit dem Mausrad.')}</p><div class="steps">${AKTIONEN.filter(a => a[0] !== 'koop' || api.koop.kind).map(([a, n]) => `<div><b>${tx(n)}</b><button class="tk ${warte === a ? 'on' : ''}" data-a="taste:${a}">${warte === a ? tx('Taste drücken …') : esc(name(a))}</button></div>`).join('')}</div>${geaendert() ? `<div class="btns"><button class="buy sec" data-a="tastenweg">${tx('Tasten zurücksetzen')}</button></div>` : ''}`)
    + `<h3>${tx('Controller')}</h3>` + (pad.aktiv || pad.da ? regler('Kameratempo', 'kamera', opt.kamera, 40, 200) + seg('Hoch und runter tauschen', an, 'umkehren', +opt.umkehren) + seg('Vibration', an, 'ruetteln', +opt.ruetteln) + liste(belegung()) : `<p class="klein">${tx('Controller anschließen und eine Taste drücken, dann stehen hier seine Knöpfe und Einstellungen.')}</p>`)
    + (g.guest ? '' : `<h3>${tx('Spielstand mitnehmen')}</h3><textarea id="code" aria-label="${tx('Spielstand-Code')}" placeholder="${tx('Code hier einfügen')}"></textarea><div class="btns"><button class="buy sec" data-a="exp">${tx('Code erstellen')}</button><button class="buy sec" data-a="imp">${tx('Code laden')}</button><button class="buy poor" data-a="reset">${tx('Neu anfangen')}</button></div>`);
}
function onRegler(e) { const r = e.target.dataset.r; if (!r) return; const v = e.target.value / 100; if (r === 'kamera' || r === 'maus') opt[r] = v; else { opt.ton[r] = v; audio.setTon(opt.ton); if (r === 'effekte' || r === 'alles') audio.play.place(); } e.target.nextElementSibling.textContent = proz(e.target.value); merke(); }
// Fängt den nächsten Tastendruck ab, solange eine Taste neu belegt wird
export function fangeTaste(e) { if (!warte) return false; e.preventDefault(); if (e.repeat) return true; if (e.code === 'Escape') warte = null; else if (belege(warte, e)) { warte = null; hinweise(); dirty = true; } else toast(tx('Diese Taste geht nicht'), tx('Pfeiltasten, Escape, Strg, Alt und F-Tasten bleiben frei.')); renderBody(); return true; }
const coinTxt = c => tx('{0} Taler', fmt(c));
const esc = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
function koop() {
  const K = api.koop, n = K.net; if (!K.kind) return kopf('Koop', NOSTEAM);
  if (!n) return kopf('Koop', 'Bis zu vier Freunde teilen sich eine Welt, einen Geldbeutel und alle Bänder.') + `<div class="kbox"><h3>${tx('Deine Welt öffnen')}</h3><p>${tx('Du bist Gastgeber. Fortschritt landet in deinem Spielstand.')}</p><button class="buy" data-a="open">${tx('Welt öffnen')}</button></div><div class="kbox"><h3>${tx('Beitreten')}</h3><p>${tx('Nimm eine Steam-Einladung an oder gib den Code des Gastgebers ein.')}</p><div class="join"><input id="jcode" aria-label="${tx('Code des Gastgebers')}" placeholder="${tx('Code')}" autocomplete="off" spellcheck="false"><button class="buy sec" data-a="join">${tx('Beitreten')}</button></div></div>`;
  const l = n.players(); return `<h2>${tx('Koop')}</h2><p>${tx('{0} von 4 Plätzen am Strand sind besetzt.', l.length)} ${tx(n.host ? 'Das ist deine Welt.' : 'Du bist zu Gast.')}</p>` + [0, 1, 2, 3].map(i => { const p = l.find(p => p.slot === i); return p ? `<div class="pl"><i style="background:${COATS[i][0]}"></i><div><b>${esc(p.name)}</b><span>${tx(i ? 'Gast' : 'Gastgeber')}${p.me ? ', ' + tx('das bist du') : ''}, ${esc(FIGUREN.find(f => f.id === p.figur)?.name || '')}</span></div>${p.me ? `<button class="buy sec" data-a="figur">${tx('Figur wechseln')}</button>` : `<button class="buy sec" data-a="goto:${i}">${tx('Hingehen')}</button>`}</div>` : `<div class="pl no"><i></i><div><b>${tx('Freier Platz')}</b></div></div>`; }).join('')
    + (l.length < 4 ? `<div class="kbox"><h3>${tx('Freunde holen')}</h3><div class="code"><b>${n.tp.code}</b><button class="buy sec" data-a="copy">${tx('Kopieren')}</button></div>${n.tp.invite ? `<button class="buy" data-a="invite">${tx('Über Steam einladen')}</button>` : ''}</div>` : '') + `<div class="btns"><button class="buy poor" data-a="leave">${tx(n.host ? 'Welt schließen' : 'Verlassen')}</button></div>`;
}
const NOSTEAM = 'Zusammen spielen geht in der Steam-Version für den Computer. Dein Spielstand lässt sich dorthin mitnehmen: unter Optionen einen Code erstellen und drüben laden.';
export function coopMenu() {
  if (!api.koop.kind) return dialog(tx('Zusammen spielen'), tx(NOSTEAM), [[tx('Alles klar')]]);
  dialog(tx('Zusammen spielen'), tx('Bis zu vier Freunde teilen sich eine Welt, einen Geldbeutel und alle Bänder. Zum Beitreten den Code des Gastgebers eingeben oder seine Steam-Einladung annehmen.'), [[tx('Mit Code beitreten'), v => v.trim() ? api.koop.join(v) : coopMenu()], [tx('Meine Welt öffnen'), () => api.koop.open()], [tx('Zurück'), null, 'poor']], null, tx('Code'));
}
// ---- Figur wählen: auf dem Titelbild, in den Optionen und im Koop-Menü
let bilder = null;
function portraets() { if (bilder) return; bilder = makeThumbs(FIGUREN.map(f => ['f_' + f.id, [pose(f.id)], 0.42, 0.7, 0, 0.12]), 360); }
function pose(id) { const { pl, o, fell, stufe } = M.oleFigur(COATS[g.slot], id); stufe(); fell.visible = false; o.liL.rotation.x = o.liR.rotation.x = id === 'pelle' ? -1.14 : -0.98; o.luL.rotation.x = o.luR.rotation.x = 0.86; o.al.rotation.z = -0.1; o.ar.rotation.z = 0.1; o.head.rotation.y = -0.12; return pl; } // wach und mit offenen Augen
export function werbild() { const f = FIGUREN.find(f => f.id === g.figur) || FIGUREN[0], b = $('wer'); b.children[1].textContent = f.name; const k = makeThumbs([['x', [M.otter(COATS[g.slot], f.id).head], 0.35, 0.7, -0.02, 0.05]], 192).x; if (k) { b.children[0].src = k; thumbs.t0 = k; dirty = true; } }
export function figuren() {
  const c = $('dcard'); c.classList.add('breit'); c.innerHTML = `<h2>${tx('Wer geht an den Strand?')}</h2><p>${tx('Alle können dasselbe. Nimm, wen du magst, wechseln geht jederzeit.')}</p><div class="wahl">${FIGUREN.map(f => `<button data-f="${f.id}"><img alt=""><b>${f.name}</b><i>${f.art}</i><span>${f.desc}</span></button>`).join('')}</div><div class="btns"><button class="buy" data-zu>${tx('Fertig')}</button></div>`;
  const zeig = () => c.querySelectorAll('[data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === g.figur); b.setAttribute('aria-pressed', b.dataset.f === g.figur); });
  c.onclick = e => { const b = e.target.closest('[data-f]'); if (b) { opt.figur = b.dataset.f; merke(); g.setFigur(opt.figur); audio.play.place(); zeig(); } else if (e.target.closest('[data-zu]')) { closeDialog(); werbild(); if (tab) renderBody(); } };
  zeig(); $('dlg').hidden = false; c.querySelector('.on')?.focus({ preventScroll: true });
  setTimeout(() => { portraets(); c.querySelectorAll('[data-f]').forEach(b => { b.firstChild.src = bilder['f_' + b.dataset.f] || ''; }); }, 30);
}
export const closeDialog = () => { $('dlg').hidden = true; };
function onBody(e) {
  const b = e.target.closest('[data-a]'); if (!b) return; const [a, v] = b.dataset.a.split(':'), s = g.s;
  if (a === 'tool') g.buyTool(+v); else if (a === 'up') g.buyUp(v); else if (a === 'veh') { if (g.buyVehicle(v)) close(); } else if (a === 'ride') { g.ride(v); g.lastVeh = v; close(); }
  else if (a === 'moon') { if (g.windMoon()) close(); } else if (a === 'full') dialog(tx('Großer Vollmond'), tx('Taler, Werkzeuge, Fahrzeuge und Bauten werden fortgespült. Du bekommst eine Mondperle: +50 % auf alles, für immer.'), [[tx('Noch nicht')], [tx('Vollmond!'), () => { const n = g.fullMoon(); if (n) api.restart(n); }]]);
  else if (a === 'open') api.koop.open(); else if (a === 'join') api.koop.join($('jcode').value); else if (a === 'invite') api.koop.net?.tp.invite(); else if (a === 'copy') { const c = api.koop.net.tp.code; navigator.clipboard?.writeText(c).then(() => toast(tx('Code kopiert'), c), () => toast(tx('Kopieren geht hier nicht'), c)); }
  else if (a === 'reise') { if (g.reise(+v)) close(); }
  else if (a === 'goto') { if (api.koop.net.goTo(+v)) close(); } else if (a === 'leave') { close(); api.koop.leave(); } else if (a === 'screen') steam.fullscreen(); else if (a === 'quit') steam.quit();
  else if (a === 'lang') { opt.lang = v; merke(); sprache(v); } else if (a === 'taste') { warte = warte === v ? null : v; renderBody(); } else if (a === 'tastenweg') { zuruecksetzen(); hinweise(); dirty = true; renderBody(); } else if (a === 'umkehren' || a === 'ruetteln') { opt[a] = !!+v; merke(); renderBody(); }
  else if (a === 'ego') sicht(!!+v); else if (a === 'figur') figuren();
  else if (a === 'gfx') { s.quality = +v; setQuality(+v); renderBody(); }
  else if (a === 'exp') { $('code').value = api.exportCode(); $('code').select(); navigator.clipboard?.writeText($('code').value).then(() => toast(tx('Code kopiert'), tx('Auf dem anderen Gerät einfügen und laden.')), () => {}); }
  else if (a === 'imp') { const n = api.parseCode($('code').value); n ? api.restart(n) : toast(tx('Das ist kein Spielstand'), tx('Der Code muss vollständig eingefügt sein.')); }
  else if (a === 'reset') dialog(tx('Wirklich neu anfangen?'), tx('Dein ganzer Fortschritt geht verloren, auch Fundbuch und Mondperlen.'), [[tx('Lieber nicht')], [tx('Neu anfangen'), () => api.restart(null)]]);
}
export function dialog(t, p, btns, sum, field) { $('dcard').classList.remove('breit'); $('dcard').onclick = null; $('dcard').innerHTML = '<h2></h2><p></p>' + (sum ? `<div class="sum">${coin}<span></span></div>` : '') + (field ? '<input aria-label="' + tx('Code des Gastgebers') + '" autocomplete="off" spellcheck="false">' : '') + '<div class="btns"></div>'; const c = $('dcard'); c.children[0].textContent = t; c.children[1].textContent = p; if (sum) c.querySelector('.sum span').textContent = sum; if (field) { const e = c.querySelector('input'); e.placeholder = field; e.onkeydown = k => { if (k.key === 'Enter') { k.preventDefault(); c.querySelector('button').click(); } }; } btns.forEach(([n, f, cls], i) => { const b = document.createElement('button'); b.className = 'buy ' + (cls || (i || btns.length === 1 ? '' : 'sec')); b.textContent = n; b.onclick = () => { $('dlg').hidden = true; f?.(c.querySelector('input')?.value); }; c.lastChild.append(b); }); $('dlg').hidden = false; c.querySelector('button').focus({ preventScroll: true }); }

// ---- Meldungen
export function toast(t, d = '', cls = '') { const e = document.createElement('div'); e.className = 'toast ' + cls; e.innerHTML = '<b></b><span></span>'; e.children[0].textContent = t; e.children[1].textContent = d; const T = $('toasts'); while (T.children.length > 2) T.firstChild.remove(); T.append(e); setTimeout(() => e.classList.add('bye'), 3600); setTimeout(() => e.remove(), 4100); }
let rt; export function regionTitle(r, big) { const e = $('regt'); e.children[0].textContent = r.name; e.children[1].textContent = r.sub; e.classList.add('on'); clearTimeout(rt); rt = setTimeout(() => e.classList.remove('on'), big ? 3600 : 2000); }
const fl = []; const _v = new THREE.Vector3();
export function float(t, x, y, z, cls = '') { if (fl.length > 16) fl.shift().e.remove(); const e = document.createElement('span'); e.textContent = t; e.className = cls; $('floats').append(e); fl.push({ e, x, y, z, t: 0 }); }
export function tickFloats(dt) { for (let i = fl.length - 1; i >= 0; i--) { const f = fl[i]; f.t += dt / 1.15; if (f.t >= 1) { f.e.remove(); fl.splice(i, 1); continue; } _v.set(f.x, f.y + f.t * 2.2, f.z).project(camera); const s = Math.min(1, f.t * 7) * (f.t < 0.2 ? 1.15 : 1); f.e.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%) scale(${s})`; f.e.style.opacity = _v.z > 1 ? 0 : f.t > 0.7 ? (1 - f.t) / 0.3 : 1; } }

// ---- Namensschilder über den Mitspielern
const tags = new Map();
function tickNames() {
  for (const [s, e] of tags) if (g.peers.get(s)?.name !== e.n) { e.remove(); tags.delete(s); }
  for (const A of g.peers.values()) { let e = tags.get(A.slot); if (!e) { e = document.createElement('span'); e.textContent = e.n = A.name; e.style.setProperty('--c', COATS[A.slot][0]); $('names').append(e); tags.set(A.slot, e); } const d = A.pos.distanceTo(g.pos); _v.set(A.pos.x, A.pos.y + ({ krabbler: 6, schnecke: 6, luftwal: 5.5 }[A.vehicle] || 3.7), A.pos.z).project(camera); const on = g.mode === 'play' && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 && d < 160; e.hidden = !on; if (on) e.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%) scale(${Math.max(0.75, 1 - d / 400)})`; }
}

// ---- Karte
const SCHILD = { 1: [0, 22], 2: [22, -14], 3: [-14, -6], 4: [-34, 4], 5: [16, -22] }; // Beschriftung rückt etwas zur Seite, wo es eng ist
function rebuildBase() {
  baseLevel = Math.round(g.level * 5); baseTor = g.s.tor; base ||= document.createElement('canvas'); base.width = NX; base.height = NZ; const c = base.getContext('2d'), d = c.createImageData(NX, NZ), t = terr.col, to = v => Math.pow(Math.min(1, v), 1 / 2.2) * 255;
  for (let k = 0; k < NX * NZ; k++) { const dep = g.level - H[k], i = k * 4; if (dep > 0) { const a = Math.min(1, dep / 12), f = dep < 0.7 ? 1 : 0; d.data[i] = f ? 235 : 82 - a * 50; d.data[i + 1] = f ? 246 : 184 - a * 74; d.data[i + 2] = f ? 244 : 196 - a * 58; } else { const sh = Math.max(0.74, Math.min(1.16, 0.94 + ((H[k] - (H[k - 1] ?? H[k])) + (H[k] - (H[k - NX] ?? H[k]))) * 0.12)); d.data[i] = to(t[k * 3]) * sh; d.data[i + 1] = to(t[k * 3 + 1]) * sh; d.data[i + 2] = to(t[k * 3 + 2]) * sh; } if (gebiete[k] > baseTor) { const m = dep > 0 ? 0.3 : 0.58; for (let q = 0; q < 3; q++) d.data[i + q] += ([222, 226, 236][q] - d.data[i + q]) * m; } d.data[i + 3] = 255; }
  c.putImageData(d, 0, 0);
}
function marks(c, X, Z, k) {
  c.lineCap = 'round'; for (const zu of [0, 1]) { c.beginPath(); for (const p of teile) { if ((p.r > g.s.tor) !== !!zu || p.luecke > 0 || (p.tor >= 0 && !zu) || p.y + HOCH < g.level) continue; c.moveTo(X(p.x0), Z(p.z0)); c.lineTo(X(p.x1), Z(p.z1)); } c.strokeStyle = zu ? '#7a4632' : 'rgba(122,70,50,.5)'; c.lineWidth = (zu ? 2.6 : 1.7) * k; c.stroke(); }
  for (const T of tore) if (T.r === g.s.tor + 1 && T.haupt && T.r <= g.s.moon) { c.fillStyle = '#ffc53d'; c.strokeStyle = '#7a4632'; c.lineWidth = 2 * k; c.beginPath(); c.arc(X(T.x), Z(T.z), 5 * k, 0, 7); c.fill(); c.stroke(); }
  c.lineWidth = 1.6 * k; for (const s of SPOTS) if (s.region <= g.s.tor) { c.strokeStyle = '#fffbe6'; c.beginPath(); c.arc(X(s.x), Z(s.z), 4 * k, 0, 7); c.stroke(); }
  c.fillStyle = '#ffc53d'; for (const t of g.list) { if (t.kind === 'belt') c.fillRect(X(t.x) - k, Z(t.z) - k, 2.2 * k, 2.2 * k); } for (const t of g.list) if (t.kind !== 'belt') { c.fillStyle = '#148f88'; c.fillRect(X(t.x) - 2 * k, Z(t.z) - 2 * k, 4 * k, 4 * k); }
  for (const [n, col] of [['markt', '#f0604c'], ['werkstatt', '#148f88'], ['garage', '#ffc53d'], ['winde', '#5b6fd0']]) { const p = PLACES[n]; c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 2 * k; c.beginPath(); c.arc(X(p.x), Z(p.z), 4.6 * k, 0, 7); c.fill(); c.stroke(); }
  for (const b of g.bonus) { c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(X(b.x), Z(b.z), 2.4 * k, 0, 7); c.fill(); }
  const t = g.target(); if (t) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(t.x), Z(t.z), 8 * k, 0, 7); c.lineWidth = 2.5 * k; c.strokeStyle = '#f0604c'; c.stroke(); }
}
function mates(c, X, Z, k, w) { for (const A of g.peers.values()) { let x = X(A.pos.x), y = Z(A.pos.z); if (w) { const dx = x - w / 2, dy = y - w / 2, l = Math.hypot(dx, dy), m = w / 2 - 20; if (l > m) { x = w / 2 + dx / l * m; y = w / 2 + dy / l * m; } } c.fillStyle = COATS[A.slot][0]; c.strokeStyle = '#1e3a50'; c.lineWidth = 2.2 * k; c.beginPath(); c.arc(x, y, 6 * k, 0, 7); c.stroke(); c.fill(); } }
function me(c, x, y, k) { c.save(); c.translate(x, y); c.rotate(Math.PI - g.yaw); c.fillStyle = COATS[g.slot][0]; c.strokeStyle = '#1e3a50'; c.lineWidth = 2.5 * k; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -9 * k); c.lineTo(7 * k, 7 * k); c.lineTo(0, 3 * k); c.lineTo(-7 * k, 7 * k); c.closePath(); c.stroke(); c.fill(); c.restore(); }
function drawMini() { const cv = $('mini').firstElementChild, c = cv.getContext('2d'), w = cv.width, z = 1.9; if (Math.abs(g.level * 5 - baseLevel) >= 1 || baseLevel === null || baseTor !== g.s.tor) rebuildBase(); const X = x => (x - g.pos.x) * z * 0.5 * 1 + w / 2, Z = v => (v - g.pos.z) * z * 0.5 + w / 2, S = z * 0.5; c.fillStyle = '#206e8a'; c.fillRect(0, 0, w, w); c.imageSmoothingEnabled = true; c.drawImage(base, X(B.x0), Z(B.z0), (B.x1 - B.x0) * S, (B.z1 - B.z0) * S); marks(c, X, Z, 1.35); const t = g.target(); if (t) { const dx = X(t.x) - w / 2, dz = Z(t.z) - w / 2, l = Math.hypot(dx, dz); if (l > w / 2 - 20) { c.fillStyle = '#f0604c'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2 + dx / l * (w / 2 - 22), w / 2 + dz / l * (w / 2 - 22), 9, 0, 7); c.fill(); c.stroke(); } } mates(c, X, Z, 1.5, w); me(c, w / 2, w / 2, 1.5); }
function drawBig() { const cv = $('big'); if (!cv) return; if (baseLevel === null || baseTor !== g.s.tor) rebuildBase(); const c = cv.getContext('2d'); c.drawImage(base, 0, 0, cv.width, cv.height); marks(c, x => x - B.x0, z => z - B.z0, 1.5); mates(c, x => x - B.x0, z => z - B.z0, 1.7); me(c, g.pos.x - B.x0, g.pos.z - B.z0, 1.7); }

// ---- Laufende Anzeige
let acc = 0, slow = 0, dirty = true; export const refresh = () => { dirty = true; };
// Schild über der Annahmekiste: was das Tor noch braucht
let schild = '';
function tickTor() {
  const e = $('tor'), T = g.mode === 'play' && !tab ? g.tore.nahe(g.pos.x, g.pos.z, 34) : null; let on = !!T && T.r === g.s.tor + 1; if (!on) { e.hidden = true; return; }
  const t = g.kisten[T.r - 1]; _v.set(t.x, t.y + 4.6, t.z).project(camera); on = _v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2; e.hidden = !on; if (!on) return;
  const D = TORE[T.r], b = g.bedarf(T.r), h = `<b>${ic('lock')}${D.name}</b>` + (b ? Object.keys(b).map(i => { const n = b[i] - g.fehlt(i); return `<div class="${n >= b[i] ? 'ok' : ''}">${img('i' + i)}<span>${fmt(n)} / ${fmt(b[i])}</span><div class="bar"><i style="width:${n / b[i] * 100}%"></i></div></div>`; }).join('') : `<p>${tx('Erst muss der Mond näher')}</p>`); if (h !== schild) e.innerHTML = schild = h;
  const w = e.offsetWidth / 2 + 12, x = Math.min(innerWidth - w, Math.max(w, (_v.x * 0.5 + 0.5) * innerWidth)), y = Math.min(innerHeight - 150, Math.max(e.offsetHeight + 12, (-_v.y * 0.5 + 0.5) * innerHeight)); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
}
export function tickUI(dt) {
  tickFloats(dt); tickNames(); tickTor(); acc += dt; slow += dt; if (acc < 0.1) return; acc = 0; const s = g.s;
  set($('money'), fmt(s.money)); const r = g.income(); set($('rate'), r > 0.5 ? tx('+{0}/s', fmt(r)) : '');
  set($('bagn'), fmt(g.bagN) + ' / ' + fmt(g.v.cap)); const p = Math.min(1, g.bagN / g.v.cap); $('bagb').style.width = p * 100 + '%'; $('bag').classList.toggle('full', p >= 1);
  const q = g.questInfo(); $('quest').hidden = !q; if (q) { set($('qt'), q.q.t); set($('qd'), q.q.d); set($('qn'), tx('{0} von {1}', fmt(q.a), fmt(q.b))); set($('qr'), q.q.reward ? coin + fmt(q.q.reward) : '', 'innerHTML'); $('qb').style.width = q.a / q.b * 100 + '%'; }
  if (!$('hud').hidden && g.mode === 'play') drawMini();
  if (g.build) { const b = $('binfo'); set(b, g.build.info || (pad.aktiv ? tx('{0} setzt, halten und lenken für Bänder, {1} dreht', taste('nutzen'), taste('drehen')) : touch ? tx('Tippen zum Setzen, ziehen für Bänder') : tx('Klicken zum Setzen, ziehen für Bänder, {0} dreht', name('drehen')))); b.classList.toggle('bad', !!g.build.bad); }
  if (slow > 0.3) { slow = 0; for (const b of document.querySelectorAll('#body [data-cost]')) b.classList.toggle('poor', s.money < +b.dataset.cost); const t = TOOLS[s.tool + 1], can = (t && s.money >= t.cost) || VEHICLES.some(v => !s.vehicles.includes(v.id) && s.money >= v.cost) || UPGRADES.some(u => (u.region || 0) <= s.tor && (s.up[u.id] || 0) < u.max && s.money >= g.upCost(u.id)); $('dot').classList.toggle('on', can); $('dotm').classList.toggle('on', s.moon <= s.tor && s.money >= g.moonCost()); if (tab === 'karte') drawBig(); updatePrompt(); if (g.build) for (const c of $('bcards').children) c.classList.toggle('poor', !c.classList.contains('lock') && s.money < g.buildCost(BUILD[+c.dataset.b].id)); }
  if (dirty) { dirty = false; full(); }
}
function updatePrompt() { const n = g.near, s = g.s, el = $('prompt'); let t = '', ok = true; const k = touch && !pad.aktiv ? '' : `<kbd>${esc(taste('nutzen'))}</kbd>`; if (n && !g.build && !tab) { if (n === 'winde') { const c = g.moonCost(), zu = s.moon > s.tor; ok = zu || s.money >= c; t = zu ? k + tx('Erst das Tor öffnen: {0}', TORE[s.moon].name) : s.moon < LETZTES ? (ok ? `${k}${tx('Mond heranziehen')} ${coin}${fmt(c)}` : `${tx('Mond heranziehen, es fehlen')} ${coin}${fmt(c - s.money)}`) : k + tx('Großer Vollmond'); } else if (n === 'markt') t = g.bagN ? '' : k + tx('Warenliste'); else t = k + tx(n === 'garage' ? 'Fahrzeuge' : 'Werkstatt öffnen'); } el.hidden = !t; el.disabled = !ok; set(el, t, 'innerHTML'); }
function full() {
  const s = g.s, k = a => touch && !pad.aktiv ? '' : `<kbd>${esc(taste(a))}</kbd>`; $('tool').innerHTML = `${img('t' + s.tool)}<small>${tx(['Pfoten', 'Rechen', 'Kescher', 'Sauger', 'Magnet', 'Mondsog'][s.tool])}</small>`;
  const v = s.vehicles.length ? VEHICLES.findIndex(x => x.id === (g.vehicle || (s.vehicles.includes(g.lastVeh) ? g.lastVeh : s.vehicles[s.vehicles.length - 1]))) : 0; $('ride').innerHTML = `${img('v' + v)}<small>${tx(g.vehicle ? 'Aussteigen' : s.vehicles.length ? 'Fahren' : 'Fahrzeug')}</small>${k('fahren')}`; $('ride').classList.toggle('on', !!g.vehicle); $('ride').classList.toggle('none', !s.vehicles.length);
  $('buildb').innerHTML = `${ic('hammer')}<small>${tx('Bauen')}</small>${k('bauen')}`; for (const [id, i, n, a] of [['brot', 'rot', 'Drehen', 'drehen'], ['bdel', 'trash', 'Abreißen', 'abriss'], ['bok', 'check', 'Fertig', 'fertig']]) set($(id), `${ic(i)}<small>${tx(n)}</small>${k(a)}`, 'innerHTML'); $('dock').hidden = !!g.build; $('builder').hidden = !g.build;
  if (g.build) { const sc = $('bcards').scrollLeft; $('bcards').innerHTML = BUILD.map((b, i) => b.hidden ? '' : `<button class="bc ${g.build.kind === b.id ? 'on' : ''} ${b.region > s.tor ? 'lock' : ''}" data-b="${i}" title="${b.desc}">${img('b' + i)}<span>${b.name}</span><small>${b.region > s.tor ? tx('Gebiet {0}', b.region + 1) : fmt(g.buildCost(b.id))}</small></button>`).join(''); $('bcards').scrollLeft = sc; $('bdel').classList.toggle('on', g.build.kind === 'remove'); const d = BUILD.find(b => b.id === g.build.kind); if (!g.build.info && d) $('binfo').textContent = d.desc; }
  if (tab && tab !== 'opt' && !(tab === 'koop' && document.activeElement?.id === 'jcode')) { const y = $('body').scrollTop; renderBody(); $('body').scrollTop = y; } updatePrompt();
}
