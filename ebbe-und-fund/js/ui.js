// Oberfläche: Anzeige, Menüs, Karte.
import * as THREE from 'three';
import { REGIONS, ITEMS, TOOLS, VEHICLES, UPGRADES, BUILD, TORE, FINDS, FIND_BONUS, FULLMOON_COST, GOLD, COATS, fmt } from './data.js';
import { B, NX, NZ, H, PLACES, SPOTS, CELL } from './world.js';
import { camera, renderer, setQuality, quality, makeThumbs } from './gfx.js';
import * as M from './models.js';
import * as audio from './audio.js';
import { gebiete, teile, tore, TOR, HOCH } from './grenze.js';

export const $ = id => document.getElementById(id);
const ic = (n, c = '') => `<svg class="ic ${c}"><use href="#i-${n}"/></svg>`, coin = ic('coin', 'coin');
let g, tab = null, thumbs = {}, touch = false, base, baseLevel = null, baseTor = 0, terr, last = {}, api;
const set = (el, v, p = 'textContent') => { if (el['_' + p] !== v) { el['_' + p] = v; el[p] = v; } };

export function initUI(game, terrain, a) {
  g = game; terr = terrain; api = a; touch = matchMedia('(pointer:coarse)').matches;
  $('keys').innerHTML = touch ? 'Links wischen zum Laufen, rechts zum Umsehen.' : [['WASD', 'Laufen'], ['Maus ziehen', 'Umsehen'], ['B', 'Bauen'], ['F', 'Fahrzeug']].map(k => `<span><b>${k[0]}</b>${k[1]}</span>`).join('');
  document.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) open(o.dataset.open); });
  $('shade').onclick = $('close').onclick = close; $('mini').onclick = () => open('karte');
  $('ride').onclick = () => { g.s.vehicles.length ? g.toggleRide() : open('fahrzeug'); }; $('buildb').onclick = () => toggleBuild(); $('bok').onclick = () => toggleBuild(false); $('brot').onclick = () => g.rotateBuild(); $('bdel').onclick = () => { g.setBuild(g.build?.kind === 'remove' ? 'belt' : 'remove'); };
  $('prompt').onclick = act;
  $('bcards').onclick = e => { const c = e.target.closest('[data-b]'); if (!c) return; const b = BUILD[+c.dataset.b]; if (b.region > g.s.tor) toast('Noch gesperrt', 'Kommt mit dem Gebiet ' + REGIONS[b.region].name + '.'); else g.setBuild(b.id); };
  $('body').onclick = onBody; $('body').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'jcode') { e.preventDefault(); api.koop.join(e.target.value); } }; $('koopb').hidden = !api.koop.kind; $('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t); };
}
export function buildThumbs() {
  const it = k => M.itemGeo[k](), o = M.otter();
  thumbs = makeThumbs([
    ['t0', [[o.head, [0, 0, 0], [-0.12, 0, 0]]], 0.35, 0.62, -0.06, 0.05], ...TOOLS.slice(1).map((t, i) => ['t' + (i + 1), [[M.toolGeo[i + 1](), [0, 0, 0], [0, 0, 0.35]]], 0.5, 0.72, -0.34]),
    ['v0', [M.vehicleGeo.wagen(), ...[[0.72, 0.38, -1.2], [-0.72, 0.38, -1.2], [0.72, 0.38, -2.6], [-0.72, 0.38, -2.6]].map(p => [M.wheelGeo.wagen(), p])], 0.8],
    ['v1', [M.vehicleGeo.buggy(), ...[[1.05, 0.6, 1.05], [-1.05, 0.6, 1.05], [1.05, 0.6, -1.1], [-1.05, 0.6, -1.1]].map(p => [M.wheelGeo.buggy(), p])], 0.7],
    ['v2', [M.vehicleGeo.gleiter(), [M.propGeo(), [0, 1.75, -1.55]]], 0.7],
    ['v3', [M.vehicleGeo.krabbler(), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [M.crabLeg(), [s * 1.35, 1.75, -0.8 + i * 0.85], [0, (s < 0 ? Math.PI : 0) + s * (1 - i) * 0.32, 0]])), ...[-1, 1].map(s => [M.crabClaw(), [s * 1.55, 1.9, 1.1], [0, -s * 0.25, 0]])], 0.5],
    ...BUILD.map((b, i) => ['b' + i, b.id === 'belt' ? [M.beltFrame(), [new THREE.BoxGeometry(1.5, 0.06, 2.4).toNonIndexed(), [0, 0.54, 0]]].map(x => Array.isArray(x) ? [paint(x[0], '#4a5a69'), x[1]] : x) : [M.machineGeo[b.id](), ...(M.machineMove[b.id] ? [[M.machineMove[b.id](), [0, { washer: 1.25, polisher: 1.55, packer: 1.8, balloon: 0.35 }[b.id] || 0, 0], b.id === 'washer' ? [0, 0, Math.PI / 2] : undefined]] : [])], 0.65]),
    ...ITEMS.map((d, i) => ['i' + i, [it(d.id)], 0.4]),
  ]);
}
function paint(geo, c) { return new M.Geo().add(geo, c).build(); }
const img = k => thumbs[k] ? `<img src="${thumbs[k]}" alt="">` : `<div class="q">${ic('bag')}</div>`;
export function setGame(n) { g = n; baseLevel = null; dirty = true; for (const e of tags.values()) e.remove(); tags.clear(); }

export function toggleBuild(on = !g.build) { if (g.mode !== 'play') return; close(); g.setBuild(on ? 'belt' : null); }
export function act() {
  const n = g.near; if (!n || g.mode !== 'play') return;
  if (n === 'winde') { if (g.s.moon > g.s.tor) g.erstTor(); else if (g.s.moon < 5 && g.s.money >= g.moonCost()) { close(); g.windMoon(); } else open('mond'); } else if (n === 'werkstatt') open('werkzeug'); else if (n === 'garage') open('fahrzeug'); else if (n === 'markt') open('ware');
}
const TABS = [['werkzeug', 'Werkzeuge'], ['koennen', 'Verbessern'], ['fahrzeug', 'Fahrzeuge'], ['mond', 'Mond'], ['ware', 'Waren'], ['fund', 'Fundbuch'], ['karte', 'Karte'], ['koop', 'Koop'], ['opt', 'Optionen']];
export const isOpen = () => !!tab;
export function open(t) { if (g.mode !== 'play') return; if (g.build) g.setBuild(null); tab = t; $('panel').hidden = $('shade').hidden = false; $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join(''); $('tabs').querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); renderBody(); $('body').scrollTop = 0; }
export function close() { tab = null; $('panel').hidden = $('shade').hidden = true; }
const buyB = (c, a, l) => `<button class="buy ${g.s.money < c ? 'poor' : ''}" data-cost="${c}" data-a="${a}">${l ? l + ' ' : ''}${coin}${fmt(c)}</button>`;
function renderBody() {
  if (!tab) return; const s = g.s; let h = '';
  if (tab === 'werkzeug') { h = '<h2>Werkzeuge</h2><p>Besseres Werkzeug löst Fundstücke schneller und reicht weiter.</p>' + TOOLS.map((t, i) => i > s.tool + 2 ? '' : i > s.tool + 1 ? `<div class="it lock"><div class="q">${ic('lock')}</div><div><h4>${t.name}</h4><p>Kommt nach dem ${TOOLS[i - 1].name}</p></div><i></i></div>` : `<div class="it ${i <= s.tool ? 'own' : ''}">${img('t' + i)}<div><h4>${t.name}</h4><p>${t.desc}</p><p class="ef">Kraft ${fmt(t.power)}, Radius ${t.radius.toString().replace('.', ',')}</p></div>${i <= s.tool ? `<span class="tag">${i === s.tool ? 'In der Pfote' : 'Eingelagert'}</span>` : buyB(t.cost, 'tool:' + i)}</div>`).reverse().join(''); }
  if (tab === 'koennen') h = '<h2>Verbessern</h2><p>Kleine Schritte, die sich vervielfachen.</p>' + UPGRADES.map(u => { const l = s.up[u.id] || 0; return (u.region || 0) > s.tor ? '' : `<div class="it two"><div><h4>${u.name}</h4><p>${u.desc}</p><p class="ef">${u.fmt(u.eff(l))}${l < u.max ? ' → ' + u.fmt(u.eff(l + 1)) : ''}</p></div>${l >= u.max ? '<span class="tag">Voll ausgebaut</span>' : buyB(g.upCost(u.id), 'up:' + u.id)}</div>`; }).join('');
  if (tab === 'fahrzeug') h = '<h2>Fahrzeuge</h2><p>Jede Ladefläche zählt dauerhaft zu deinem Platz dazu.</p>' + VEHICLES.map((v, i) => { const own = s.vehicles.includes(v.id); return `<div class="it ${own ? 'own' : ''}">${img('v' + i)}<div><h4>${v.name}</h4><p>${v.desc}</p><p class="ef">Tempo ×${v.speed.toString().replace('.', ',')}, +${v.cap} Plätze</p></div>${own ? `<button class="buy sec" data-a="ride:${v.id}">${g.vehicle === v.id ? 'Aussteigen' : 'Fahren'}</button>` : buyB(v.cost, 'veh:' + v.id)}</div>`; }).join('');
  if (tab === 'mond') { const full = s.moon >= 5, n = REGIONS[s.moon + 1]; h = `<h2>Mondwinde</h2><p>Je näher der Mond, desto weiter weicht das Meer.</p><div class="moonbox"><div class="m" style="--r:${70 + s.moon * 17}px"></div>${s.moon > s.tor ? `<h3>${TORE[s.moon].name}</h3><p>Das Meer ist schon weg, aber der Weg nach ${REGIONS[s.moon].name} ist noch versperrt. Für den nächsten Zug muss erst dieses Tor aufgehen.</p><p class="ef">Es fehlen ${g.fehltText()}.</p>` : full ? `<h3>Großer Vollmond</h3><p>Die Flut holt sich alles zurück und lässt eine Mondperle da: +50 % auf alle Verkäufe, für immer. Fundbuch und Perlen bleiben, der Rest beginnt von vorn.</p>${g.net ? '<p>Den Großen Vollmond bringt der Gastgeber allein. Danach kann er seine Welt wieder öffnen.</p>' : buyB(FULLMOON_COST, 'full')}` : `<h3>${n.name}</h3><p>${n.sub}. Der Meeresspiegel sinkt um ${Math.round(REGIONS[s.moon].level - n.level)} Meter.</p>${buyB(n.cost, 'moon', 'Ziehen')}`}</div><div class="steps">${REGIONS.map((r, i) => `<div class="${i <= s.tor ? 'done' : ''}"><b>${i <= s.moon + 1 ? r.name : 'Noch unter Wasser'}</b><span>${i <= s.tor ? 'Offen' : i <= s.moon ? 'Trocken, ' + TORE[i].name + ' zu' : coinTxt(r.cost)}</span></div>`).join('')}${s.pearls ? `<div class="done"><b>Mondperlen</b><span>${s.pearls}, also +${s.pearls * 50} % Preis</span></div>` : ''}</div>`; }
  if (tab === 'ware') { const e = Object.entries(s.bag); h = `<h2>Rucksack</h2><p>${fmt(g.bagN)} von ${fmt(g.v.cap)} Plätzen belegt, Wert am Markt ${fmt(e.reduce((a, [t, n]) => a + g.price(+t) * n, 0))} Taler.</p>` + ITEMS.map((d, i) => { const seen = s.stat.byType[i] || s.bag[i]; return i === GOLD ? '' : d.region > s.tor ? '' : `<div class="it">${img('i' + i)}<div><h4>${d.name}</h4><p>${REGIONS[d.region].name}</p></div><span class="tag">${fmt(s.bag[i] || 0)} dabei<br>${fmt(g.price(i))} je Stück</span></div>`; }).join(''); }
  if (tab === 'fund') h = `<h2>Fundbuch</h2><p>${s.finds.length} von ${FINDS.length} gefunden. Jeder Fund bringt dauerhaft +${FIND_BONUS * 100} % auf alle Verkäufe. Achte auf goldenes Glitzern.</p><div class="finds">` + REGIONS.map((r, i) => `<h3>${i <= s.tor ? r.name : i <= s.moon ? r.name + ', noch gesperrt' : 'Noch unter Wasser'}</h3>` + FINDS.map((f, k) => f.r !== i ? '' : s.finds.includes(k) ? `<div class="fd"><b>${f.name}</b><p>${f.text}</p></div>` : `<div class="fd no">${ic(i <= s.tor ? 'book' : 'lock')}${i <= s.tor ? 'Hier liegt noch etwas' : 'Unerreichbar'}</div>`).join('')).join('') + '</div>';
  if (tab === 'karte') h = `<h2>Karte</h2><p>Ringe sind Fundstellen für Sammler, braune Linien sind Wände.${g.s.moon > g.s.tor ? ' Am gelben Punkt auf der Wand wartet das nächste Tor.' : ''}</p><div class="map"><canvas id="big" width="${NX * 2}" height="${NZ * 2}"></canvas>${REGIONS.map((r, i) => `<span style="left:${(r.x - B.x0) / (B.x1 - B.x0) * 100}%;top:${(r.z - B.z0) / (B.z1 - B.z0) * 100}%">${i > s.tor ? ic('lock') : ''}${i <= s.moon ? r.name : '?'}</span>`).join('')}</div>`;
  if (tab === 'koop') h = koop();
  if (tab === 'opt') h = `<h2>Optionen</h2><p>${g.guest ? 'Du bist zu Gast. Gespeichert wird beim Gastgeber, deine eigene Welt wartet unverändert.' : 'Der Spielstand liegt auf diesem Gerät und wird laufend gesichert.'}</p>
    <div class="row"><b>Ton</b><div class="seg">${[['Aus', 0], ['An', 1]].map(([n, v]) => `<button data-a="snd:${v}" class="${+s.sound === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="row"><b>Grafik</b><div class="seg">${['Schnell', 'Mittel', 'Schön', 'Kino'].map((n, v) => `<button data-a="gfx:${v}" class="${quality.level === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    ${globalThis.steam ? '<div class="row"><b>Fenster</b><div class="btns"><button class="buy sec" data-a="screen">Vollbild</button><button class="buy poor" data-a="quit">Beenden</button></div></div>' : ''}
    ${g.guest ? '' : `<h3>Spielstand mitnehmen</h3><textarea id="code" aria-label="Spielstand-Code" placeholder="Code hier einfügen"></textarea><div class="btns"><button class="buy sec" data-a="exp">Code erstellen</button><button class="buy sec" data-a="imp">Code laden</button><button class="buy poor" data-a="reset">Neu anfangen</button></div>`}
    <h3>Tasten</h3><div class="steps">${[['WASD', 'Laufen und fahren'], ['Ziehen, Mausrad', 'Umsehen, Abstand'], ['E', 'Benutzen'], ['F', 'Ein- und aussteigen'], ['B, R, X', 'Bauen, drehen, abreißen'], ['T, O, L, M', 'Werkstatt, Mond, Fundbuch, Karte'], ...(api.koop.kind ? [['K', 'Koop']] : [])].map(k => `<div><b>${k[0]}</b><span>${k[1]}</span></div>`).join('')}</div>`;
  $('body').innerHTML = h; if (tab === 'karte') drawBig();
}
const coinTxt = c => fmt(c) + ' Taler';
const esc = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
function koop() {
  const K = api.koop, n = K.net; if (!K.kind) return `<h2>Koop</h2><p>${NOSTEAM}</p>`;
  if (!n) return `<h2>Koop</h2><p>Bis zu vier Otter teilen sich eine Welt, einen Geldbeutel und alle Bänder.</p><div class="kbox"><h3>Deine Welt öffnen</h3><p>Du bist Gastgeber. Fortschritt landet in deinem Spielstand.</p><button class="buy" data-a="open">Welt öffnen</button></div><div class="kbox"><h3>Beitreten</h3><p>Nimm eine Steam-Einladung an oder gib den Code des Gastgebers ein.</p><div class="join"><input id="jcode" aria-label="Code des Gastgebers" placeholder="Code" autocomplete="off" spellcheck="false"><button class="buy sec" data-a="join">Beitreten</button></div></div>`;
  const l = n.players(); return `<h2>Koop</h2><p>${l.length} von 4 Ottern am Strand. ${n.host ? 'Das ist deine Welt.' : 'Du bist zu Gast.'}</p>` + [0, 1, 2, 3].map(i => { const p = l.find(p => p.slot === i); return p ? `<div class="pl"><i style="background:${COATS[i][0]}"></i><div><b>${esc(p.name)}</b><span>${i ? 'Gast' : 'Gastgeber'}${p.me ? ', das bist du' : ''}</span></div>${p.me ? '' : `<button class="buy sec" data-a="goto:${i}">Hingehen</button>`}</div>` : `<div class="pl no"><i></i><div><b>Freier Platz</b></div></div>`; }).join('')
    + (l.length < 4 ? `<div class="kbox"><h3>Freunde holen</h3><div class="code"><b>${n.tp.code}</b><button class="buy sec" data-a="copy">Kopieren</button></div>${n.tp.invite ? '<button class="buy" data-a="invite">Über Steam einladen</button>' : ''}</div>` : '') + `<div class="btns"><button class="buy poor" data-a="leave">${n.host ? 'Welt schließen' : 'Verlassen'}</button></div>`;
}
const NOSTEAM = 'Zusammen spielen geht in der Steam-Version für den Computer. Dein Spielstand lässt sich dorthin mitnehmen: unter Optionen einen Code erstellen und drüben laden.';
export function coopMenu() {
  if (!api.koop.kind) return dialog('Zusammen spielen', NOSTEAM, [['Alles klar']]);
  dialog('Zusammen spielen', 'Bis zu vier Otter teilen sich eine Welt, einen Geldbeutel und alle Bänder. Zum Beitreten den Code des Gastgebers eingeben oder seine Steam-Einladung annehmen.', [['Mit Code beitreten', v => v.trim() ? api.koop.join(v) : coopMenu()], ['Meine Welt öffnen', () => api.koop.open()], ['Zurück', null, 'poor']], null, 'Code');
}
export const closeDialog = () => { $('dlg').hidden = true; };
function onBody(e) {
  const b = e.target.closest('[data-a]'); if (!b) return; const [a, v] = b.dataset.a.split(':'), s = g.s;
  if (a === 'tool') g.buyTool(+v); else if (a === 'up') g.buyUp(v); else if (a === 'veh') { if (g.buyVehicle(v)) close(); } else if (a === 'ride') { g.ride(v); g.lastVeh = v; close(); }
  else if (a === 'moon') { if (g.windMoon()) close(); } else if (a === 'full') dialog('Großer Vollmond', 'Taler, Werkzeuge, Fahrzeuge und Bauten werden fortgespült. Du bekommst eine Mondperle: +50 % auf alles, für immer.', [['Noch nicht'], ['Vollmond!', () => { const n = g.fullMoon(); if (n) api.restart(n); }]]);
  else if (a === 'open') api.koop.open(); else if (a === 'join') api.koop.join($('jcode').value); else if (a === 'invite') api.koop.net?.tp.invite(); else if (a === 'copy') { const c = api.koop.net.tp.code; navigator.clipboard?.writeText(c).then(() => toast('Code kopiert', c), () => toast('Kopieren geht hier nicht', c)); }
  else if (a === 'goto') { if (api.koop.net.goTo(+v)) close(); } else if (a === 'leave') { close(); api.koop.leave(); } else if (a === 'screen') steam.fullscreen(); else if (a === 'quit') steam.quit();
  else if (a === 'snd') { s.sound = !!+v; audio.setOn(s.sound); renderBody(); } else if (a === 'gfx') { s.quality = +v; setQuality(+v); renderBody(); }
  else if (a === 'exp') { $('code').value = api.exportCode(); $('code').select(); navigator.clipboard?.writeText($('code').value).then(() => toast('Code kopiert', 'Auf dem anderen Gerät einfügen und laden.'), () => {}); }
  else if (a === 'imp') { const n = api.parseCode($('code').value); n ? api.restart(n) : toast('Das ist kein Spielstand', 'Der Code muss vollständig eingefügt sein.'); }
  else if (a === 'reset') dialog('Wirklich neu anfangen?', 'Dein ganzer Fortschritt geht verloren, auch Fundbuch und Mondperlen.', [['Lieber nicht'], ['Neu anfangen', () => api.restart(null)]]);
}
export function dialog(t, p, btns, sum, field) { $('dcard').innerHTML = '<h2></h2><p></p>' + (sum ? `<div class="sum">${coin}<span></span></div>` : '') + (field ? '<input aria-label="Code des Gastgebers" autocomplete="off" spellcheck="false">' : '') + '<div class="btns"></div>'; const c = $('dcard'); c.children[0].textContent = t; c.children[1].textContent = p; if (sum) c.querySelector('.sum span').textContent = sum; if (field) { const e = c.querySelector('input'); e.placeholder = field; e.onkeydown = k => { if (k.key === 'Enter') { k.preventDefault(); c.querySelector('button').click(); } }; } btns.forEach(([n, f, cls], i) => { const b = document.createElement('button'); b.className = 'buy ' + (cls || (i || btns.length === 1 ? '' : 'sec')); b.textContent = n; b.onclick = () => { $('dlg').hidden = true; f?.(c.querySelector('input')?.value); }; c.lastChild.append(b); }); $('dlg').hidden = false; c.querySelector('button').focus({ preventScroll: true }); }

// ---- Meldungen
export function toast(t, d = '', cls = '') { const e = document.createElement('div'); e.className = 'toast ' + cls; e.innerHTML = '<b></b><span></span>'; e.children[0].textContent = t; e.children[1].textContent = d; const T = $('toasts'); while (T.children.length > 2) T.firstChild.remove(); T.append(e); setTimeout(() => e.classList.add('bye'), 3600); setTimeout(() => e.remove(), 4100); }
let rt; export function regionTitle(r, big) { const e = $('regt'); e.children[0].textContent = r.name; e.children[1].textContent = r.sub; e.classList.add('on'); clearTimeout(rt); rt = setTimeout(() => e.classList.remove('on'), big ? 3600 : 2000); }
const fl = []; const _v = new THREE.Vector3();
export function float(t, x, y, z, cls = '') { if (fl.length > 16) fl.shift().e.remove(); const e = document.createElement('span'); e.textContent = t; e.className = cls; $('floats').append(e); fl.push({ e, x, y, z, t: 0 }); }
export function tickFloats(dt) { for (let i = fl.length - 1; i >= 0; i--) { const f = fl[i]; f.t += dt / 1.15; if (f.t >= 1) { f.e.remove(); fl.splice(i, 1); continue; } _v.set(f.x, f.y + f.t * 2.2, f.z).project(camera); const s = Math.min(1, f.t * 7) * (f.t < 0.2 ? 1.15 : 1); f.e.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%) scale(${s})`; f.e.style.opacity = f.t > 0.7 ? (1 - f.t) / 0.3 : 1; } }

// ---- Namensschilder über den Mitspielern
const tags = new Map();
function tickNames() {
  for (const [s, e] of tags) if (g.peers.get(s)?.name !== e.n) { e.remove(); tags.delete(s); }
  for (const A of g.peers.values()) { let e = tags.get(A.slot); if (!e) { e = document.createElement('span'); e.textContent = e.n = A.name; e.style.setProperty('--c', COATS[A.slot][0]); $('names').append(e); tags.set(A.slot, e); } const d = A.pos.distanceTo(g.pos); _v.set(A.pos.x, A.pos.y + (A.vehicle === 'krabbler' ? 6 : 3.7), A.pos.z).project(camera); const on = g.mode === 'play' && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 && d < 160; e.hidden = !on; if (on) e.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%) scale(${Math.max(0.75, 1 - d / 400)})`; }
}

// ---- Karte
function rebuildBase() {
  baseLevel = Math.round(g.level * 5); baseTor = g.s.tor; base ||= document.createElement('canvas'); base.width = NX; base.height = NZ; const c = base.getContext('2d'), d = c.createImageData(NX, NZ), t = terr.col, to = v => Math.pow(Math.min(1, v), 1 / 2.2) * 255;
  for (let k = 0; k < NX * NZ; k++) { const dep = g.level - H[k], i = k * 4; if (dep > 0) { const a = Math.min(1, dep / 12), f = dep < 0.7 ? 1 : 0; d.data[i] = f ? 235 : 82 - a * 50; d.data[i + 1] = f ? 246 : 184 - a * 74; d.data[i + 2] = f ? 244 : 196 - a * 58; } else { const sh = 0.94 + ((H[k] - (H[k - 1] ?? H[k])) + (H[k] - (H[k - NX] ?? H[k]))) * 0.12; d.data[i] = to(t[k * 3]) * sh; d.data[i + 1] = to(t[k * 3 + 1]) * sh; d.data[i + 2] = to(t[k * 3 + 2]) * sh; } if (gebiete[k] > baseTor) { const m = dep > 0 ? 0.3 : 0.58; for (let q = 0; q < 3; q++) d.data[i + q] += ([222, 226, 236][q] - d.data[i + q]) * m; } d.data[i + 3] = 255; }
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
  const D = TORE[T.r], b = g.bedarf(T.r), h = `<b>${ic('lock')}${D.name}</b>` + (b ? Object.keys(b).map(i => { const n = b[i] - g.fehlt(i); return `<div class="${n >= b[i] ? 'ok' : ''}">${img('i' + i)}<span>${fmt(n)} / ${fmt(b[i])}</span><div class="bar"><i style="width:${n / b[i] * 100}%"></i></div></div>`; }).join('') : '<p>Erst muss der Mond näher</p>'); if (h !== schild) e.innerHTML = schild = h;
  const w = e.offsetWidth / 2 + 12, x = Math.min(innerWidth - w, Math.max(w, (_v.x * 0.5 + 0.5) * innerWidth)), y = Math.min(innerHeight - 150, Math.max(e.offsetHeight + 12, (-_v.y * 0.5 + 0.5) * innerHeight)); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
}
export function tickUI(dt) {
  tickFloats(dt); tickNames(); tickTor(); acc += dt; slow += dt; if (acc < 0.1) return; acc = 0; const s = g.s;
  set($('money'), fmt(s.money)); const r = g.income(); set($('rate'), r > 0.5 ? '+' + fmt(r) + '/s' : '');
  set($('bagn'), fmt(g.bagN) + ' / ' + fmt(g.v.cap)); const p = Math.min(1, g.bagN / g.v.cap); $('bagb').style.width = p * 100 + '%'; $('bag').classList.toggle('full', p >= 1);
  const q = g.questInfo(); $('quest').hidden = !q; if (q) { set($('qt'), q.q.t); set($('qd'), q.q.d); set($('qn'), fmt(q.a) + ' von ' + fmt(q.b)); set($('qr'), q.q.reward ? coin + fmt(q.q.reward) : '', 'innerHTML'); $('qb').style.width = q.a / q.b * 100 + '%'; }
  if (!$('hud').hidden && g.mode === 'play') drawMini();
  if (g.build) { const b = $('binfo'); set(b, g.build.info || (touch ? 'Tippen zum Setzen, ziehen für Bänder' : 'Klicken zum Setzen, ziehen für Bänder, R dreht')); b.classList.toggle('bad', !!g.build.bad); }
  if (slow > 0.3) { slow = 0; for (const b of document.querySelectorAll('#body [data-cost]')) b.classList.toggle('poor', s.money < +b.dataset.cost); const t = TOOLS[s.tool + 1], can = (t && s.money >= t.cost) || VEHICLES.some(v => !s.vehicles.includes(v.id) && s.money >= v.cost) || UPGRADES.some(u => (u.region || 0) <= s.tor && (s.up[u.id] || 0) < u.max && s.money >= g.upCost(u.id)); $('dot').classList.toggle('on', can); $('dotm').classList.toggle('on', s.moon <= s.tor && s.money >= g.moonCost()); if (tab === 'karte') drawBig(); updatePrompt(); if (g.build) for (const c of $('bcards').children) c.classList.toggle('poor', !c.classList.contains('lock') && s.money < g.buildCost(BUILD[+c.dataset.b].id)); }
  if (dirty) { dirty = false; full(); }
}
function updatePrompt() { const n = g.near, s = g.s, el = $('prompt'); let t = '', ok = true; const k = touch ? '' : '<kbd>E</kbd>'; if (n && !g.build && !tab) { if (n === 'winde') { const c = g.moonCost(), zu = s.moon > s.tor; ok = zu || s.money >= c; t = zu ? k + 'Erst das Tor öffnen: ' + TORE[s.moon].name : s.moon < 5 ? (ok ? `${k}Mond heranziehen ${coin}${fmt(c)}` : `Mond heranziehen, es fehlen ${coin}${fmt(c - s.money)}`) : k + 'Großer Vollmond'; } else if (n === 'markt') t = g.bagN ? '' : k + 'Warenliste'; else t = k + (n === 'garage' ? 'Fahrzeuge' : 'Werkstatt öffnen'); } el.hidden = !t; el.disabled = !ok; set(el, t, 'innerHTML'); }
function full() {
  const s = g.s, k = c => touch ? '' : `<kbd>${c}</kbd>`; $('tool').innerHTML = `${img('t' + s.tool)}<small>${['Pfoten', 'Rechen', 'Kescher', 'Sauger', 'Magnet', 'Mondsog'][s.tool]}</small>`;
  const v = s.vehicles.length ? VEHICLES.findIndex(x => x.id === (g.vehicle || (s.vehicles.includes(g.lastVeh) ? g.lastVeh : s.vehicles[s.vehicles.length - 1]))) : 0; $('ride').innerHTML = `${img('v' + v)}<small>${g.vehicle ? 'Aussteigen' : s.vehicles.length ? 'Fahren' : 'Fahrzeug'}</small>${k('F')}`; $('ride').classList.toggle('on', !!g.vehicle); $('ride').classList.toggle('none', !s.vehicles.length);
  $('buildb').innerHTML = `${ic('hammer')}<small>Bauen</small>${k('B')}`; $('dock').hidden = !!g.build; $('builder').hidden = !g.build;
  if (g.build) { const sc = $('bcards').scrollLeft; $('bcards').innerHTML = BUILD.map((b, i) => b.hidden ? '' : `<button class="bc ${g.build.kind === b.id ? 'on' : ''} ${b.region > s.tor ? 'lock' : ''}" data-b="${i}" title="${b.desc}">${img('b' + i)}<span>${b.name}</span><small>${b.region > s.tor ? 'Gebiet ' + (b.region + 1) : fmt(g.buildCost(b.id))}</small></button>`).join(''); $('bcards').scrollLeft = sc; $('bdel').classList.toggle('on', g.build.kind === 'remove'); const d = BUILD.find(b => b.id === g.build.kind); if (!g.build.info && d) $('binfo').textContent = d.desc; }
  if (tab && tab !== 'opt' && !(tab === 'koop' && document.activeElement?.id === 'jcode')) { const y = $('body').scrollTop; renderBody(); $('body').scrollTop = y; } updatePrompt();
}
