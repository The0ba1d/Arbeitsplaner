import { initRenderer, render, setQuality, quality, resize, scene, camera } from './gfx.js';
import { buildTerrain, buildWater } from './welt.js';
import { buildDecor } from './deko.js';
import { Game, freshState, hooks } from './game.js';
import * as ui from './ui.js';
import * as audio from './audio.js';
import { fmt, TOOLS, VEHICLES } from './data.js';
import { clamp } from './util.js';
import { Net, connect, kind } from './net.js';
import { opt, neu, merke } from './opt.js';
import { tx, dez, lang, setLang, vorschlag } from './sprache.js';
import { aktion, code as tcode, lerne } from './tasten.js';
import { initPad, tickPad, pad, ruettle } from './pad.js';
import { tickErfolge, abgleich } from './erfolge.js';
import { hole, sichere, vergiss } from './wolke.js';

const KEY = 'ebbe-und-fund-v1', $ = ui.$;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = s => { s.stand = Date.now(); const t = JSON.stringify(s); try { localStorage.setItem(KEY, t); } catch { /* privat surfen: dann eben ohne */ } sichere(t); };
const valid = s => { if (!s || s.v !== 1 || typeof s.money !== 'number') return null; const f = freshState(); const tor = s.tor ?? Math.min(5, s.moon || 0); const alt = !s.karte; return { ...f, ...s, karte: 2, quest: alt ? Math.min(s.quest || 0, 16) : s.quest, tor, lager: s.lager || {}, stat: { ...f.stat, ...s.stat } }; };
const parseCode = c => { try { return valid(JSON.parse(decodeURIComponent(escape(atob(c.trim()))))); } catch { return null; } };
let g, frozen = false, net = null, fixed;
const save = () => { if (g && !frozen && !g.guest && g.mode !== 'title') write(g.serialize()); };
const api = {
  koop: { kind, get net() { return net; }, open: openWorld, join: joinWorld, leave: leaveWorld },
  exportCode: () => btoa(unescape(encodeURIComponent(JSON.stringify(g.serialize())))), parseCode,
  restart(s) { frozen = true; if (s) { s.last = 0; write(s); } else { vergiss(); try { localStorage.removeItem(KEY); } catch { /**/ } } try { sessionStorage.setItem('ef-go', '1'); } catch { /**/ } location.reload(); },
};

async function boot() {
  const tick = () => new Promise(r => setTimeout(r, 0));
  await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 800))]);
  const sys = await globalThis.steam?.system?.().catch(() => null); setLang(vorschlag(sys?.lang)); const frage = await hole(KEY, valid); abgleich();
  const saved = valid(read()), small = Math.min(screen.width, screen.height) < 700, start = saved?.quality >= 0 ? Math.min(saved.quality, 3) : small ? 1 : 2;
  try { initRenderer($('c'), start); } catch { $('play').textContent = tx('Dieses Gerät unterstützt kein WebGL 2'); return; }
  await tick();
  buildDecor(); await tick(); const terr = buildTerrain(); await tick(); buildWater();
  scene.add(camera); fixed = new Set(scene.children); g = new Game(saved || freshState()); setQuality(start); await tick();
  if (neu && saved?.sound === false) { opt.ton.alles = 0; merke(); } ui.initUI(g, terr, api); ui.buildThumbs(); audio.setTon(opt.ton); initPad(ui);
  Object.assign(hooks, { toast: ui.toast, float: ui.float, region: ui.regionTitle, refresh: ui.refresh, quest: q => { ruettle(0.4, 180); ui.toast(tx('Geschafft!'), q.reward ? tx('+{0} Taler', fmt(q.reward)) : q.t); const e = $('quest'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }, find: f => ui.toast(f.name, f.text, 'gold'), note: (slot, k, i) => { if (slot !== g.slot && g.net) ui.toast((k === 'tool' ? TOOLS : VEHICLES)[i].name, tx('{0} hat eingekauft.', (slot ? g.peers.get(slot)?.name : g.guest ? g.peers.get(0)?.name : '') || '')); }, cine: on => { if (on) { ui.close(); ruettle(0.7, 900); } $('lb').classList.toggle('on', on); $('hud').classList.toggle('off', on); } });
  input(); requestAnimationFrame(loop); await new Promise(r => setTimeout(r, 60));
  const b = $('play'); b.disabled = false; const beschrifte = () => { b.textContent = tx(saved ? 'Weiterspielen' : 'Spielen'); }; beschrifte(); if (pad.aktiv) b.focus(); b.onclick = () => begin(saved);
  let go = null; try { go = sessionStorage.getItem('ef-go'); sessionStorage.removeItem('ef-go'); } catch { /**/ } if (go && !frage) begin(saved);
  $('wer').hidden = false; $('wer').onclick = () => ui.figuren(); ui.werbild();
  $('coop').hidden = false; $('coop').onclick = ui.coopMenu;
  $('lang').hidden = false; $('lang').onclick = () => { opt.lang = lang === 'de' ? 'en' : 'de'; merke(); ui.sprache(opt.lang); beschrifte(); }; frage?.(() => { frozen = true; location.reload(); });
  const msg = take('ef-msg'), jn = take('ef-join'); if (msg) ui.dialog(tx('Zurück am eigenen Strand'), msg, [[tx('Alles klar')]]);
  if (kind === 'steam') { steam.onjoin(id => joinWorld('', id)); const id = jn || await steam.pending(); if (id) joinWorld('', id); }
  setInterval(save, 8000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); hiddenAt = Date.now(); } else if (hiddenAt && g.mode === 'play') { if (!net) away((Date.now() - hiddenAt) / 1000); hiddenAt = 0; } if (!net) audio.pause(document.hidden); });
  window.__game = g;
}
let hiddenAt = 0;
function away(sec) { const inc = g.inc.bema; sec = Math.min(sec, 8 * 3600); if (sec < 60 || inc < 0.5) return; const a = inc * sec * 0.5; g.s.money += a; g.s.total += a; g.s.allTime += a; ui.dialog(tx('Willkommen zurück'), tx('Die Bänder liefen {0} ohne dich weiter und haben verdient:', sec < 5400 ? tx('{0} Minuten', Math.round(sec / 60)) : tx('{0} Stunden', dez((sec / 3600).toFixed(1)))), [[tx('Danke, Bänder')]], '+' + fmt(a)); }
const take = k => { try { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch { return null; } }, keep = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /**/ } };

// ---- Koop: eigene Welt öffnen, einer fremden beitreten, zurückkehren
const link = { changed: () => ui.refresh(), start: swapWorld, ended(why) { net = null; if (g.guest) { keep('ef-msg', why); location.reload(); } else { ui.closeDialog(); ui.refresh(); ui.dialog(tx('Verbindung beendet'), why, [[tx('Alles klar')]]); } } };
let busy = false;
async function openWorld() { if (net || busy) return; busy = true; try { const t = await connect(true); if (g.mode === 'title') begin(valid(read())); net = new Net(t, link, g); ui.refresh(); ui.open('koop'); } catch (e) { ui.dialog(tx('Das hat nicht geklappt'), e.message, [[tx('Alles klar')]]); } busy = false; }
async function joinWorld(code, lobby = null) {
  if (busy) return; save(); if (g.guest) { if (lobby) keep('ef-join', lobby); net?.stop(); location.reload(); return; } if (net) leaveWorld(); busy = true; let off = false; ui.close(); ui.dialog(tx('Verbinde …'), tx('Der Strand des Gastgebers wird geladen.'), [[tx('Abbrechen'), () => { off = true; net?.stop(); net = null; }]]);
  try { const t = await connect(false, code, lobby); if (off) t.leave(); else net = new Net(t, link); } catch (e) { if (!off) ui.dialog(tx('Das hat nicht geklappt'), e.message, [[tx('Alles klar')]]); } busy = false;
}
function leaveWorld() { if (!net) return; net.stop(); net = null; if (g.guest) location.reload(); else { ui.refresh(); ui.toast(tx('Welt geschlossen'), tx('Du spielst wieder allein.')); } }
function swapWorld(snap) { // eigene Welt aus der Szene nehmen, die des Gastgebers aufbauen
  save(); Object.assign(snap.s, { quality: g.s.quality }); for (const o of [...scene.children]) if (!fixed.has(o)) { scene.remove(o); o.traverse(x => { x.geometry?.dispose(); if (x.isInstancedMesh) x.dispose(); }); }
  g = window.__game = new Game(snap.s, snap); ui.setGame(g); ui.closeDialog(); $('lb').classList.remove('on'); $('hud').classList.remove('off'); begin(null, true); return g;
}
function begin(saved, now) { if (g.mode !== 'title') return; audio.start(); g.enter(); $('title').classList.add('go'); setTimeout(() => { $('title').hidden = true; }, now ? 0 : 700); $('hud').hidden = false; ui.refresh(); $('c').focus?.(); if (saved?.last) away((Date.now() - saved.last) / 1000); }

// ---- Steuerung
const keys = new Set();
// In der Egoperspektive hält das Spiel den Mauszeiger fest. Menüs, Bauen und Esc geben ihn wieder frei
let rad = 0, radT = 0, gehalten = false; const will = () => g.imKopf() && !ui.isOpen() && $('dlg').hidden && !pad.aktiv && document.hasFocus();
function fange(c) { if (!will() || !c.requestPointerLock || document.pointerLockElement === c) return; try { c.requestPointerLock()?.catch?.(() => {}); } catch { /* im Rahmen verboten: dann eben mit gezogener Maus */ } }
function zeiger() { const c = $('c'), da = document.pointerLockElement === c, w = will(); document.body.classList.toggle('ego', g.imKopf()); if (da && !w) { gehalten = true; document.exitPointerLock(); } else if (!da && w && gehalten) { gehalten = false; fange(c); } }
function input() {
  const c = $('c'); let drag = null, joy = null, pinch = null; const pts = new Map(), ndc = e => [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2], lock = () => $('dlg').hidden === false;
  addEventListener('keydown', e => {
    if (ui.fangeTaste(e)) return; if (lerne(e)) ui.refresh();
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') { if (e.key === 'Escape') ui.close(); return; } if (e.ctrlKey || e.metaKey) return; const k = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) && e.target.tagName !== 'BUTTON') e.preventDefault(); keys.add(k); if (e.repeat || g.mode !== 'play' || lock()) return;
    const a = aktion(k); if (a === 'sicht') { ui.sicht(); fange(c); } else if (a === 'bauen') ui.toggleBuild(); else if (a === 'fahren') g.toggleRide(); else if (a === 'nutzen') ui.act(); else if (a === 'drehen') g.rotateBuild(); else if (a === 'abriss') g.setBuild(g.build?.kind === 'remove' ? 'belt' : 'remove'); else if (['werkzeug', 'mond', 'fund', 'karte'].includes(a) || (a === 'koop' && kind)) tog(a); else if (k === 'Escape') { if (ui.isOpen()) ui.close(); else if (g.build) g.setBuild(null); }
  });
  const tog = t => ui.isOpen() ? ui.close() : ui.open(t);
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); joy = null; g.joy = null; });
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    if (g.mode !== 'play') return; document.activeElement?.blur?.(); try { c.setPointerCapture(e.pointerId); } catch { /**/ } pts.set(e.pointerId, [e.clientX, e.clientY]); const t = e.pointerType !== 'mouse';
    if (pts.size === 2 && !joy) { drag = null; if (g.build) { g.build.a = null; } const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; }
    if (g.build && (e.button === 0) && !(t && e.clientX < innerWidth * 0.3 && e.clientY > innerHeight * 0.45)) { const p = g.pick(...ndc(e)); if (p) { g.buildDown(p); drag = { id: e.pointerId, build: true }; } return; }
    if (t && !joy && e.clientX < innerWidth * 0.5 && e.clientY > innerHeight * 0.3) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; const j = $('joy'); j.hidden = false; j.style.left = e.clientX + 'px'; j.style.top = e.clientY + 'px'; j.firstChild.style.transform = ''; return; }
    if (document.pointerLockElement === c) { if (e.button === 0) ui.act(); return; } if (!t) fange(c);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  document.addEventListener('mousemove', e => { if (document.pointerLockElement === c && Math.abs(e.movementX) < 500 && Math.abs(e.movementY) < 500) g.schau(e.movementX * 0.0022 * opt.maus, e.movementY * 0.0022 * opt.maus); });
  c.addEventListener('pointermove', e => {
    if (g.mode !== 'play') return; if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (joy?.id === e.pointerId) { let x = e.clientX - joy.x, y = e.clientY - joy.y; const l = Math.hypot(x, y), m = Math.min(1, l / 52); if (l) { x = x / l * m; y = y / l * m; } g.joy = { x, z: y }; $('joy').firstChild.style.transform = `translate(${x * 46}px,${y * 46}px)`; return; }
    if (document.pointerLockElement === c) return;
    if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; g.cam.dist = clamp(g.cam.dist * pinch.d / Math.max(d, 1), 18, 75); g.schau((x - pinch.x) * 0.006, (y - pinch.y) * 0.004); pinch = { d, x, y }; return; }
    if (g.build && (!drag || drag.build)) { g.buildHover(g.pick(...ndc(e))); return; }
    if (drag?.id === e.pointerId) { g.schau((e.clientX - drag.x) * 0.0055, (e.clientY - drag.y) * 0.004); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (joy?.id === e.pointerId) { joy = null; g.joy = null; $('joy').hidden = true; } if (drag?.id === e.pointerId) { if (drag.build) { if (e.type === 'pointerup') g.buildUp(); else if (g.build) g.build.a = null; } drag = null; } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); if (g.mode !== 'play') return; const d = clamp(e.deltaY, -120, 120), innen = g.imKopf(); // ganz herangedreht schlüpft man in die Figur, und wieder hinaus
    if (performance.now() - radT > 600) rad = 0; radT = performance.now(); if (innen ? d > 0 : d < 0 && g.cam.dist <= 18 && !g.build) { rad += Math.abs(d); if (rad > 300) { rad = 0; ui.sicht(!innen); } return; } if (!innen) g.cam.dist = clamp(g.cam.dist * Math.exp(d * 0.0011), 18, 75); }, { passive: false });
}
function readInput(dt) { const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; const lock = !$('dlg').hidden; g.input.x = lock ? 0 : k(tcode('rechts'), 'ArrowRight') - k(tcode('links'), 'ArrowLeft'); g.input.z = lock ? 0 : k(tcode('zurueck'), 'ArrowDown') - k(tcode('vor'), 'ArrowUp'); if (g.joy) Object.assign(g.input, g.joy); g.cam.yaw += (k(tcode('kameraL')) - k(tcode('kameraR'))) * 0.03; const p = tickPad(dt, g); if (p) { g.input.x = p[0]; g.input.z = p[1]; } }

// ---- Schleife mit automatischer Anpassung an schwache Geräte
let lastR = 0, lastT = 0, slowF = 0, frames = 0, spent = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - lastT) / 1000; lastT = t; lastR = performance.now(); const dt = Math.min(raw || 0.016, 0.1); readInput(dt); g.step(dt); net?.tick(); g.draw(dt); ui.tickUI(dt); zeiger(); tickErfolge(dt, g, l => { ruettle(0.4, 200); l.length > 2 ? ui.toast(tx('{0} Erfolge nachgetragen', l.length), tx('Du findest sie im Menü unter Erfolge.'), 'gold') : l.forEach(e => ui.toast(tx('Erfolg: {0}', e.name), e.desc, 'gold')); }); render();
  if (document.hidden || raw > 3) return; frames++; spent += raw; if (spent > 3) { const fps = frames / spent; frames = spent = 0; if (fps < 40 && g.s.quality < 0) { if (++slowF >= 2) { slowF = 0; if (fps > 15 && quality.ratio > 0.75) { quality.ratio -= 0.2; resize(); } else if (quality.level > 0) setQuality(quality.level - 1); } } else slowF = 0; }
}
// Verdecktes Fenster: Bilder pausieren, aber die gemeinsame Welt läuft weiter
setInterval(() => { if (!net) return; const n = performance.now(); let d = Math.min(3, (n - lastR) / 1000); if (d < 0.3) return; lastR = n; if (g.mode === 'cine') { for (; d > 0; d -= 0.1) g.tickCamera(0.1); } else for (; d > 0; d -= 0.1) { g.input.x = g.input.z = 0; g.step(0.1); if (g.guest) g.tickPeers(0.1); } net.tick(); }, 100);
boot();
