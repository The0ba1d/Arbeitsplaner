// Koop für bis zu vier Spieler. Der Gastgeber rechnet die Welt, Gäste bitten ihn um jede Änderung
// und bekommen Ereignisse zurück. Wie die Nachrichten reisen, entscheidet der Transport (Steam oder lokal).
import { BUILD, VEHICLES, UPGRADES, FINDS, GOLD } from './data.js';
import { height } from './world.js';
import { gesperrt } from './grenze.js';
import { play } from './audio.js';
import { hooks, melde } from './game.js';
import { tx } from './sprache.js';
import { opt } from './opt.js';
import { figur } from './figuren.js';

export const PROTO = 5, MAX = 4;
const PART = 200000, SILENCE = 20000; // Steam nimmt höchstens 1 MB je Paket
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num = v => typeof v === 'number' && isFinite(v);
const clean = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Otter';

export class Net {
  // h: { start(snap) → Game, ended(grund), changed() }
  constructor(tp, h, g = null) {
    this.tp = tp; this.h = h; this.g = g; this.host = tp.host; this.q = []; this.parts = new Map(); this.tF = this.tP = this.tW = this.tH = 0; this.seen = performance.now(); this.born = this.seen; this.nonce = Math.random().toString(36).slice(2); this.over = false;
    tp.onmsg = (id, s) => this.raw(id, s); tp.onleft = id => this.left(id); tp.onend = r => this.end(r);
    if (this.host) { g.net = this; g.slot = 0; }
  }
  get ready() { return !!this.g; }
  players() { const g = this.g; return g ? [{ slot: g.slot, name: this.tp.name, figur: g.figur, me: true }, ...g.peers.values()].sort((a, b) => a.slot - b.slot) : []; }
  peerOf(id) { for (const A of this.g.peers.values()) if (A.id === id) return A; return null; }

  // ---- Senden
  event(e) { for (const A of this.g.peers.values()) A.q.push(e); }
  tell(A, ...e) { A.q.push(e); }
  cmd(c) { this.q.push(c); }
  give(A, buf) { for (const t in buf) A.bag[t] = (A.bag[t] || 0) + buf[t]; this.tell(A, 'give', buf); }
  post(id, m) { const s = JSON.stringify(m); let i = 0; for (; s.length - i > PART; i += PART) this.tp.send(id, '+' + s.slice(i, i + PART), true); this.tp.send(id, '=' + s.slice(i), true); }
  quick(id, m) { this.tp.send(id, '~' + JSON.stringify(m), false); }
  world() { const g = this.g, s = g.s; return ['w', s.money, s.total, s.allTime, g.inc.ema, g.inc.bema, s.up, s.tool, s.vehicles, s.quest, s.stat, s.day, s.lager]; }
  where(g) { const r = v => Math.round(v * 100) / 100; return [r(g.pos.x), r(g.pos.z), r(g.yaw), r(g.vel.x), r(g.vel.z), g.vehicle ? VEHICLES.findIndex(v => v.id === g.vehicle) : -1, g.collecting ? 1 : 0, r(Math.min(1, g.bagN / g.v.cap))]; }
  tick() {
    if (this.over) return; const n = performance.now(), g = this.g;
    if (!this.host && n - this.seen > (g ? SILENCE : 12000)) return this.end(g ? 'Die Verbindung zum Gastgeber ist abgerissen.' : 'Der Gastgeber antwortet nicht. Stimmt der Code, und ist seine Welt noch offen?');
    if (!this.host && !g) { if (n > this.tH) { this.tH = n + 2000; this.post(this.tp.hostId, ['hi', PROTO, this.tp.name, this.nonce, opt.figur]); } return; }
    if (this.host) for (const A of [...g.peers.values()]) if (n - A.seen > SILENCE) this.drop(A, '{0} ist nicht mehr erreichbar');
    if (this.host && n > this.tW) { this.tW = n + 250; if (g.peers.size) this.event(this.world()); }
    if (n > this.tP) { this.tP = n + 80; if (this.host) { const l = [[0, ...this.where(g)]]; for (const A of g.peers.values()) l.push([A.slot, A.to.x, A.to.z, A.toYaw, A.vel.x, A.vel.z, VEHICLES.findIndex(v => v.id === A.vehicle), A.collecting ? 1 : 0, A.fill]); for (const A of g.peers.values()) this.quick(A.id, ['p', l.filter(e => e[0] !== A.slot)]); } else this.quick(this.tp.hostId, ['p', this.where(g)]); }
    if (n > this.tF) { this.tF = n + 50; if (this.host) { for (const A of g.peers.values()) if (A.q.length) { this.post(A.id, ['e', A.q]); A.q = []; } } else if (this.q.length) { this.post(this.tp.hostId, ['c', this.q]); this.q = []; } }
  }

  // ---- Empfangen
  raw(id, s) {
    if (this.over || (!this.host && id !== this.tp.hostId)) return; const k = s[0]; let t = s.slice(1);
    if (k === '+') { const p = (this.parts.get(id) || '') + t; if (p.length < 4e7) this.parts.set(id, p); return; } if (k === '=') { t = (this.parts.get(id) || '') + t; this.parts.delete(id); }
    let m; try { m = JSON.parse(t); } catch { return; } if (!Array.isArray(m)) return; this.seen = performance.now(); this.host ? this.fromGuest(id, m) : this.fromHost(m);
  }
  fromGuest(id, m) {
    const g = this.g; let A = this.peerOf(id);
    if (m[0] === 'hi') {
      if (A && A.nonce === m[3]) return; if (A) this.drop(A); if (m[1] !== PROTO) return this.post(id, ['no', 'Ihr habt verschiedene Versionen des Spiels. Bitte beide auf den neuesten Stand bringen.']);
      let slot = 1; while (g.peers.has(slot)) slot++; if (slot >= MAX) return this.post(id, ['no', 'Diese Welt ist mit vier Spielern schon voll.']);
      const snap = g.snapshot(slot); A = g.addPeer(slot, clean(m[2]), figur(m[4])); Object.assign(A, { id, nonce: m[3], q: [['snap', snap, this.roster()]], bag: {}, seen: performance.now() }); this.sendRoster(A); hooks.toast(tx('{0} ist da', A.name), tx('Ihr teilt euch Geldbeutel, Werkzeug und Bänder.')); this.h.changed(); return;
    }
    if (!A) return; A.seen = performance.now();
    if (m[0] === 'bye') return this.drop(A);
    if (m[0] === 'p') { if (Array.isArray(m[1])) this.move(A, m[1]); return; }
    if (m[0] === 'c' && Array.isArray(m[1])) { g.actor = A; for (const c of m[1]) if (Array.isArray(c)) try { this.exec(A, c); } catch (e) { console.error('Koop-Befehl', e); } g.actor = null; this.tW = Math.min(this.tW, performance.now() + 40); hooks.refresh(); }
  }
  move(A, l) { if (!l.slice(0, 5).every(num)) return; A.to.set(l[0], 0, l[1]); A.toYaw = l[2]; A.vel.set(l[3], 0, l[4]); A.vehicle = VEHICLES[l[5]]?.id || null; A.collecting = !!l[6]; A.fill = Math.max(0, Math.min(1, +l[7] || 0)); }
  roster() { return this.players().map(p => [p.slot, p.name, p.figur]); }
  figurNeu() { if (this.host) this.sendRoster(); else this.cmd(['fig', this.g.figur]); this.h.changed(); }
  sendRoster(but) { const r = this.roster(); for (const A of this.g.peers.values()) if (A !== but) A.q.push(['who', r]); }
  spend(A, out) { const got = {}; for (const t in out) { const n = Math.min(Math.floor(+out[t]) || 0, own(A.bag, t) ? A.bag[t] : 0); if (n > 0) { got[t] = n; A.bag[t] -= n; if (!A.bag[t]) delete A.bag[t]; } } return got; }
  sell(A, out) { const g = this.g; let a = 0, n = 0; for (const [t, c] of Object.entries(this.spend(A, out))) { a += g.price(+t) * c; n += c; } g.earn(a); g.s.stat.sold += n; }
  exec(A, [k, ...a]) { // Wunsch eines Gasts, geprüft und ausgeführt beim Gastgeber
    const g = this.g;
    if (k === 't' || k === 'tg') { const it = k === 't' ? g.items[a[0]] : g.bonus.find(b => b.gid === a[0]); if (!it || !it.on || it.r > g.s.tor) return; g.takeFx(it, A.pos.clone().setY(A.pos.y + 1.3)); A.bag[it.t] = (A.bag[it.t] || 0) + 1; g.taken(it, A.slot); }
    else if (k === 'sell') this.sell(A, a[0]);
    else if (k === 'tor') { const out = this.spend(A, a[0]), rest = {}; for (const t in out) { const n = out[t] - g.liefere(t, out[t]); if (n > 0) rest[t] = n; } if (Object.keys(rest).length) this.give(A, rest); g.kisten[g.s.tor] && (g.kisten[g.s.tor].kick = 1); }
    else if (k === 'hop') { const t = g.list.find(t => t.kind === 'hopper' && t.cx === a[0] && t.cz === a[1]); if (!t) { this.sell(A, a[2]); return; } const out = this.spend(A, a[2]); for (const i in out) t.buf[i] = (t.buf[i] || 0) + out[i]; g.emit('h', t.cx, t.cz, out); }
    else if (k === 'up') { if (UPGRADES.some(u => u.id === a[0] && (u.region || 0) <= g.s.tor)) g.buyUp(a[0]); }
    else if (k === 'tool') g.buyTool(a[0]);
    else if (k === 'veh') { if (VEHICLES.some(v => v.id === a[0])) g.buyVehicle(a[0]); }
    else if (k === 'fig') { g.setFigur(figur(a[0]), A); this.sendRoster(); this.h.changed(); }
    else if (k === 'moon') g.windMoon();
    else if (k === 'find') { if (int(a[0], 0, FINDS.length - 1) && FINDS[a[0]].r <= g.s.tor) g.addFind(a[0], A.slot); }
    else if (k === 'rot') { if (!int(a[0], -999, 999) || !int(a[1], -999, 999)) return; const t = g.at(a[0], a[1]); if (t && t.kind !== 'ramp') g.setDir(t, (t.dir + 3) % 4); }
    else if (k === 'b') {
      const [kind, dir, flip, x0, z0, x1, z1] = a, B = BUILD.find(b => b.id === kind); if (kind !== 'remove' && (!B || B.hidden || B.region > g.s.tor)) return; if (!int(dir, 0, 3) || ![x0, z0, x1, z1].every(v => int(v, -999, 999))) return;
      const r = g.commit({ kind, dir, flip: !!flip }, [x0, z0], [x1, z1]); if (r.note) this.tell(A, 'say', ...r.note);
    }
  }
  fromHost(m) {
    if (m[0] === 'no') return this.end(String(m[1])); if (m[0] === 'bye') return this.end('Der Gastgeber hat seine Welt geschlossen.');
    if (m[0] === 'p') { if (this.g) for (const l of m[1]) { const A = this.g.peers.get(l[0]); if (A) this.move(A, l.slice(1)); } return; }
    if (m[0] === 'e') for (const e of m[1]) this.apply(e);
  }
  apply([k, ...a]) { // Ereignis des Gastgebers in der eigenen Kopie der Welt nachvollziehen
    if (k === 'snap') { if (this.g) return; const g = this.h.start(a[0]); this.g = g; g.net = this; this.setRoster(a[1]); this.h.changed(); return; }
    const g = this.g, s = g?.s; if (!g) return; const head = q => { const A = g.peers.get(q); return A ? A.pos.clone().setY(A.pos.y + 1.3) : null; };
    if (k === 'w') {
      const o = JSON.stringify([s.up, s.vehicles, s.tool]), tool = s.tool; [s.money, s.total, s.allTime, g.inc.ema, g.inc.bema, s.up, s.tool, s.vehicles, s.quest, s.stat] = a; if (Math.abs(s.day - a[10]) > 0.004) s.day = a[10]; s.lager = a[11] || {};
      if (JSON.stringify([s.up, s.vehicles, s.tool]) !== o) { g.calc(); if (tool !== s.tool) g.setTool(); hooks.refresh(); }
    } else if (k === 's') { const it = g.items[a[0]]; if (it) g.setItem(it, a[1], a[2]); }
    else if (k === 'g') { const it = g.items[a[0]]; if (!it) return; g.pend.delete(it.id); if (a[1] === g.slot) g.addBag(it.t, 1); if (it.on) { if (a[1] !== g.slot) g.takeFx(it, head(a[1])); g.unlist(it); } }
    else if (k === 'gg') { const i = g.bonus.findIndex(b => b.gid === a[0]); if (a[1] === g.slot) g.addBag(GOLD, 1); if (i >= 0) { const it = g.bonus[i]; if (a[1] !== g.slot) g.takeFx(it, head(a[1])); g.unlist(it); g.bonus.splice(i, 1); } }
    else if (k === 'gold') g.startGold(a[0]); else if (k === 'gx') g.endGold();
    else if (k === 'p') { const t = g.place(BUILD[a[0]].id, a[1], a[2], a[3], true); if (t) { t.born = g.time; if (t.obj) g.puff(t.x, t.y + 0.3, t.z, 6, '#fff4dc', 1.4); } this.hover(); }
    else if (k === 'r') { g.remove(a[0], a[1]); this.hover(); } else if (k === 'd') { const t = g.at(a[0], a[1]); if (t) g.setDir(t, a[2]); this.hover(); }
    else if (k === 'h') { const t = g.at(a[0], a[1]); if (t?.buf) for (const i in a[2]) t.buf[i] = (t.buf[i] || 0) + a[2][i]; }
    else if (k === 'give') { for (const i in a[0]) g.addBag(+i, a[0][i]); }
    else if (k === 'n') { hooks.note(...a); if (a[0] === g.slot) g.burst(g.pos, 16, '#ffd24d'); }
    else if (k === 'ride') { if (!s.vehicles.includes(a[0])) s.vehicles.push(a[0]); if (g.vehicle !== a[0]) g.ride(a[0]); }
    else if (k === 'm') { s.moon = a[0]; a[1].forEach(i => g.addItem(i)); if (g.mode === 'cine') g.level = g.cine.to; g.startCine(); hooks.refresh(); }
    else if (k === 'o') { s.tor = a[0]; s.lager = {}; g.calc(); if (g.mode === 'cine' && !g.cine.tor) { g.level = g.cine.to; g.moonT = g.cine.r; } g.startTor(a[0]); }
    else if (k === 'f') g.addFind(a[0], a[1]); else if (k === 'q') g.questDone(a[0]);
    else if (k === 'who') this.setRoster(a[0]); else if (k === 'say') { play.no(); melde(a); }
  }
  hover() { const b = this.g.build; if (b?.b) this.g.buildHover(b.b); }
  setRoster(l) {
    const g = this.g, da = l.filter(e => e[0] !== g.slot), now = new Set(da.map(e => e[0])); for (const A of [...g.peers.values()]) if (!now.has(A.slot)) { hooks.toast(tx('{0} ist gegangen', A.name), ''); g.dropPeer(A.slot); }
    const first = !this.met; this.met = true; for (const [slot, name, fig] of da) if (!g.peers.has(slot)) { g.addPeer(slot, clean(name), figur(fig)); if (!first) hooks.toast(tx('{0} ist da', clean(name)), ''); } else g.setFigur(figur(fig), g.peers.get(slot)); this.h.changed();
  }

  // ---- Kommen und Gehen
  drop(A, why) { const g = this.g; this.sell(A, { ...A.bag }); g.dropPeer(A.slot); this.sendRoster(); hooks.toast(tx(why || '{0} ist gegangen', A.name), tx('Der Inhalt des Rucksacks ist verkauft.')); this.h.changed(); }
  left(id) { if (this.over) return; if (!this.host) { if (id === this.tp.hostId) this.end('Der Gastgeber hat das Spiel verlassen.'); return; } const A = this.peerOf(id); if (A) this.drop(A); }
  stop() { // selbst beenden
    if (this.over) return; this.over = true; if (this.host) { for (const A of [...this.g.peers.values()]) { this.post(A.id, ['bye']); this.sell(A, { ...A.bag }); this.g.dropPeer(A.slot); } this.g.net = null; } else this.post(this.tp.hostId, ['bye']); this.tp.leave();
  }
  end(why) { if (this.over) return; this.over = true; if (this.host) { for (const A of [...this.g.peers.values()]) { this.sell(A, { ...A.bag }); this.g.dropPeer(A.slot); } this.g.net = null; } this.tp.leave(); this.h.ended(tx(why)); }
  goTo(slot) { const g = this.g, A = g.peers.get(slot); if (!A || g.mode !== 'play') return false; if (gesperrt(A.pos.x, A.pos.z, g.s.tor)) return false; if (height(A.pos.x, A.pos.z) < g.level - 0.6) { hooks.toast(tx('{0} schwebt über tiefem Wasser', A.name), tx('Dort kannst du nicht landen.')); return false; } g.pos.copy(A.pos); g.vel.set(0, 0, 0); g.camSnap = 0.01; g.burst(g.pos, 16, '#ffffff'); return true; }
}

// ---- Transport über Steam. window.steam stellt die Desktop-Version bereit (desktop/preload.cjs).
const S = globalThis.steam, code36 = id => BigInt(id).toString(36).toUpperCase().replace(/(.{4})(?=.)/g, '$1-'), from36 = c => { let n = 0n; for (const ch of c.toLowerCase().replace(/[^0-9a-z]/g, '')) n = n * 36n + BigInt(parseInt(ch, 36)); return n.toString(); };
async function steamTransport(host, code, lobby) {
  const i = await S.info(); if (!i.ok) throw new Error(tx('Steam antwortet nicht. Starte den Steam-Client, melde dich an und versuche es noch einmal.'));
  let r; try { r = host ? await S.create(MAX) : await S.join(lobby || from36(code)); } catch { throw new Error(tx(host ? 'Steam konnte keine Lobby anlegen. Prüfe deine Internetverbindung.' : 'Diese Welt ist nicht erreichbar. Vielleicht ist sie schon geschlossen oder voll.')); }
  const t = { kind: 'steam', host, me: i.id, name: i.name, hostId: r.host, code: code36(r.lobby), send: (id, s, rel) => S.send(id, s, rel), invite: () => S.invite(), leave() { S.listen(null, null); S.leave(); } };
  S.listen((id, s) => t.onmsg?.(id, s), id => t.onleft?.(id)); return t;
}
// Zum Ausprobieren ohne Steam: zwei Fenster desselben Browsers, Adresse mit #koop-test
async function localTransport(host, code) {
  const me = host ? 'host' : Math.random().toString(36).slice(2); code = host ? Math.random().toString(36).slice(2, 6).toUpperCase() : code.toUpperCase().replace(/[^0-9A-Z]/g, ''); const ch = new BroadcastChannel('ebbe-und-fund-' + code);
  const t = { kind: 'lokal', host, me, name: host ? 'Gastgeber' : 'Otter ' + me.slice(0, 2).toUpperCase(), hostId: 'host', code, send: (to, s) => ch.postMessage([to, me, s]), leave() { setTimeout(() => ch.close(), 100); } };
  ch.onmessage = e => { if (e.data[0] === me) t.onmsg?.(e.data[1], e.data[2]); }; return t;
}
export const kind = S ? 'steam' : globalThis.location?.hash === '#koop-test' ? 'lokal' : null;
export const connect = (host, code, lobby) => (kind === 'steam' ? steamTransport : localTransport)(host, code || '', lobby);
