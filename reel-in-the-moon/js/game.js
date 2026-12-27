// Spiellogik und alles, was sich in der Welt bewegt.
import * as THREE from 'three';
import { REGIONS, LETZTES, ware, ITEMS, GOLD, TOOLS, VEHICLES, UPGRADES, BUILD, BD, COLLECTOR_RATE, SPOT_BONUS, FINDS, FIND_BONUS, QUESTS, TORE, FULLMOON_COST, COATS, fmt } from './data.js';
import { tx } from './sprache.js';
import { height, regionAt, randomSpot, SPOTS, FIND_POS, spotAt, PLACES, CELL, B } from './world.js';
import { clamp, lerp, smooth, damp, angDamp, ease, TAU } from './util.js';
import * as M from './models.js';
import { scene, camera, clay, U, setDay, quality, finalPass } from './gfx.js';
import { tickSky, moon, water } from './welt.js';
import { obstacles, clearDeco, luecke } from './deko.js';
import { gesperrt, wandStoss, baubar, TOR } from './grenze.js';
import { Tore } from './tor.js';
import { play } from './audio.js';
import { animOle, tiere } from './leben.js';
import { opt } from './opt.js';
import { figur } from './figuren.js';
import { tickLuft } from './luft.js';

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u])), VD = Object.fromEntries(VEHICLES.map(v => [v.id, v]));
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = v3(), _p = v3(), _e = new THREE.Euler(), _n = v3(), UPV = v3(0, 1, 0), _col = new THREE.Color();
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0], key = (cx, cz) => (cx + 1000) * 4000 + cz + 1000;
const SP = 0.4, LEER = new THREE.BufferGeometry(), baue = o => o.traverse(m => { if (m.userData.f) m.geometry = m.userData.f(); });

export function freshState() {
  return { v: 1, karte: 2, money: 0, total: 0, allTime: 0, tool: 0, up: {}, vehicles: [], moon: 0, tor: 0, lager: {}, pearls: 0, finds: [], bag: {}, quest: 0, questDone: 0, orte: [0], stat: { collected: 0, sold: 0, beltSold: 0, refined: 0, byType: {} }, tiles: [], pos: [4, 8], day: 0.05, last: 0, beltIncome: 0, sound: true, quality: -1, playtime: 0 };
}
const pack = i => [i.t, i.m, i.f, i.n, +i.p.toFixed(2), i.from], unpack = a => ({ t: a[0], m: a[1], f: a[2], n: a[3], p: a[4], from: a[5] });
const packItem = i => i.on ? [i.t, i.r, i.x, i.z] : [i.t, i.r];
const r2 = v => Math.round(v * 100) / 100;
export const hooks = { toast() {}, float() {}, region() {}, note() {}, quest() {}, cine() {}, refresh() {} };

// Hinweis aus einem Bauauftrag: deutscher Text und Zahl, übersetzt wird erst beim Empfänger
export const melde = ([a, b, n]) => hooks.toast(tx(String(a)), tx(String(b), typeof n === 'number' ? fmt(n) : ''));

const SITZ = { buggy: [0, 0.68, -0.02], gleiter: [0, 0.78, 0.12], krabbler: [0, 2.72, 0.05], schnecke: [0, 2.72, 0.05], luftwal: [0, 0.78, 0.12] }, AUGE = { buggy: 2, gleiter: 2, krabbler: 2, schnecke: 2, luftwal: 2 }, _eb = new THREE.Euler(0, 0, 0, 'YXZ');
export class Game {
  // snap: Weltstand vom Gastgeber. Dann ist dieses Spiel Gast und bittet den Gastgeber um jede Änderung.
  constructor(s, snap = null) {
    this.s = s; this.snap = snap; this.guest = !!snap; this.net = null; this.slot = snap ? snap.slot : 0; this.peers = new Map(); this.actor = null; this.pend = new Set(); this.time = 0; this.input = { x: 0, z: 0 }; this.pos = v3(s.pos[0], 0, s.pos[1]); this.vel = v3(); this.yaw = 0; this.vehicle = null; this.near = null;
    this.cam = { yaw: 0, pitch: 0.72, dist: 40, look: v3(), pos: v3(), shake: 0, ego: opt.ego, e: 0, hoch: -0.05, geh: 0 }; this.mode = 'title'; this.level = REGIONS[s.moon].level; U.level.value = this.level;
    this.moonT = s.moon; this.inc = { acc: 0, belt: 0, ema: 0, bema: s.beltIncome || 0, t: 0 }; this.fly = []; this.puffs = []; this.region = -1; this.bagN = 0; for (const k in s.bag) this.bagN += s.bag[k];
    this.surge = { next: 200, t: 0 }; this.build = null; this.moving = 0; this.collecting = 0; this.idle = 0; this.tint = new THREE.Color('#fff');
    this.initMeshes(); this.initItems(); this.initTiles(); this.initPlayer(); this.initProps(); this.initAmbient(); this.tore = new Tore(s.tor); this.calc();
    s.tiles.forEach((d, i) => { const t = this.place(BUILD[d[0]].id, d[1], d[2], d[3], true, d[4]), L = snap?.lanes[i]; if (t && L) { t.items = L[0].map(unpack); if (t.side) t.side = (L[1] || []).map(unpack); } else if (!t && !snap) { const c = this.buildCost(BUILD[d[0]].id); s.money += c; this.zurueck = (this.zurueck || 0) + c; } }); this.snap = null; // was nicht mehr passt, wird erstattet
    this.home = this.pos.clone(); this.pos.set(-37, 0, 37); this.yaw = 2.5; this.pos.y = height(this.pos.x, this.pos.z);
  }
  enter() { if (height(this.home.x, this.home.z) < this.level + 0.1 || gesperrt(this.home.x, this.home.z, this.s.tor)) this.home.set(4, 0, 8); if (this.zurueck) { hooks.toast(tx('Die Welt ist zusammengewachsen'), tx('Bauteile, die nicht mehr passen, sind erstattet: +{0} Taler.', fmt(this.zurueck))); this.zurueck = 0; } this.pos.copy(this.home); this.pos.y = height(this.pos.x, this.pos.z); this.yaw = 0; this.mode = 'play'; this.camSnap = 0.01; this.beltDirty = true; }
  // ---- Werte
  up(id) { return UP[id].eff(this.s.up[id] || 0); }
  upCost(id) { const u = UP[id]; return Math.ceil(u.base * Math.pow(u.mul, this.s.up[id] || 0)); }
  calc() {
    const v = this.vehicle ? VD[this.vehicle] : null, T = TOOLS[this.s.tool]; let cap = this.up('tasche');
    for (const id of this.s.vehicles) cap += VD[id].cap; // Ladefläche zählt immer mit
    this.v = { cap: Math.floor(cap), radius: T.radius * this.up('weite') * (v ? v.radius : 1), power: T.power * this.up('kraft') * (v ? v.power : 1), speed: 8.4 * this.up('stiefel') * (v ? v.speed : 1), price: this.up('handel') * (1 + this.s.finds.length * FIND_BONUS) * (1 + this.s.pearls * 0.5), belt: 1.15 * this.up('band'), coll: COLLECTOR_RATE * this.up('sammler') };
  }
  itemValue(t) { if (t !== GOLD) return ITEMS[t].v; const [a, b] = ware[this.s.tor]; return (ITEMS[a].v + ITEMS[b].v) * 4; }
  price(t) { return this.itemValue(t) * this.v.price; }
  income() { return this.inc.ema; }
  rides() { return [this, ...this.peers.values()].map(a => a.vehicle).filter(Boolean); }
  emit(...e) { if (this.net && !this.guest && !this.mute) this.net.event(e); } // Gastgeber → Gäste
  ask(cost, ...c) { if (this.s.money < cost) { play.no(); return false; } this.net.cmd(c); play.buy(); return true; } // Gast → Gastgeber
  earn(a, belt) { if (this.guest) return; this.s.money += a; this.s.total += a; this.s.allTime += a; this.inc.acc += a; if (belt) this.inc.belt += a; }
  pay(c) { if (this.s.money < c) { if (!this.actor) play.no(); return false; } this.s.money -= c; return true; }
  buyUp(id) { const u = UP[id], l = this.s.up[id] || 0; if (l >= u.max) return false; if (this.guest) return this.ask(this.upCost(id), 'up', id); if (!this.pay(this.upCost(id))) return false; this.s.up[id] = l + 1; this.calc(); if (!this.actor) play.buy(); hooks.refresh(); return true; }
  buyTool(i) { if (i !== this.s.tool + 1 || !TOOLS[i]) return false; if (this.guest) return this.ask(TOOLS[i].cost, 'tool', i); if (!this.pay(TOOLS[i].cost)) return false; this.s.tool = i; this.calc(); this.setTool(); this.emit('n', this.actor?.slot ?? 0, 'tool', i); if (this.actor) hooks.note(this.actor.slot, 'tool', i); if (!this.actor) play.buy(); this.burst((this.actor || this).pos, 16, '#ffd24d'); hooks.refresh(); return true; }
  buyVehicle(id) { if (this.s.vehicles.includes(id)) return false; if (this.guest) return this.ask(VD[id].cost, 'veh', id); if (!this.pay(VD[id].cost)) return false; this.s.vehicles.push(id); this.calc(); const i = VEHICLES.indexOf(VD[id]); this.emit('n', this.actor?.slot ?? 0, 'veh', i); if (this.actor) { hooks.note(this.actor.slot, 'veh', i); this.net.tell(this.actor, 'ride', id); } else { play.buy(); this.ride(id); } hooks.refresh(); return true; }
  ride(id) { if (id && this.vehicle === id) id = null; this.vehicle = id; for (const k in this.vg) this.vg[k].visible = k === id; if (id) { this.burst(this.pos, 14, '#fff4dc'); this.vehPos = null; } this.calc(); hooks.refresh(); }
  toggleRide() { const l = this.s.vehicles; if (!l.length) { hooks.toast(tx('Noch kein Fahrzeug'), tx('In der Werkstatt gibt es den ersten Bollerwagen.')); return; } this.ride(this.vehicle ? null : (this.lastVeh && l.includes(this.lastVeh) ? this.lastVeh : l[l.length - 1])); if (this.vehicle) this.lastVeh = this.vehicle; }
  // ---- Mond
  moonCost() { return this.s.moon < LETZTES ? REGIONS[this.s.moon + 1].cost : FULLMOON_COST; }
  windMoon() {
    if (this.mode !== 'play' || this.s.moon >= LETZTES) return false; if (this.s.moon > this.s.tor) { this.erstTor(); return false; } if (this.guest) return this.ask(this.moonCost(), 'moon'); if (!this.pay(this.moonCost())) return false;
    const n = this.items.length; this.s.moon++; this.mute = true; this.fillRegion(this.s.moon); this.mute = false; this.emit('m', this.s.moon, this.items.slice(n).map(packItem)); this.startCine(); return true;
  }
  startCine() {
    const R = REGIONS[this.s.moon]; this.setBuild(null); this.mode = 'cine'; this.cine = { t: 0, from: this.level, to: R.level, r: this.s.moon, p0: camera.position.clone(), l0: this.cam.look.clone() }; play.moon(); hooks.cine(true);
  }
  // ---- Tore: Der Mond legt ein Gebiet trocken, das Tor dorthin öffnet sich erst für Ware aus dem Gebiet davor
  erstTor() { const T = TORE[this.s.moon]; if (!this.actor) play.no(); hooks.toast(tx('Erst das Tor, dann der Mond'), tx('{0}: Es fehlen noch {1}.', T.name, this.fehltText())); }
  bedarf(r = this.s.tor + 1) { return r <= LETZTES && r > this.s.tor && r <= this.s.moon ? TORE[r].waren : null; } // was das nächste Tor gerade annimmt
  fehlt(t) { const b = this.bedarf(); return b?.[t] ? Math.max(0, b[t] - (this.s.lager[t] || 0)) : 0; }
  fehltText() { return Object.keys(this.bedarf() || {}).filter(t => this.fehlt(t)).map(t => fmt(this.fehlt(t)) + ' ' + (this.fehlt(t) !== 1 && ITEMS[t].viele || ITEMS[t].name)).join(tx(' und ')); }
  liefere(t, n) { const m = Math.min(n, this.fehlt(t)); if (m > 0) this.s.lager[t] = (this.s.lager[t] || 0) + m; return m; }
  oeffne() { // nur beim Gastgeber
    const r = this.s.tor + 1; this.s.tor = r; this.s.lager = {}; this.calc(); this.emit('o', r); this.startTor(r);
  }
  startTor(r) { this.setBuild(null); const T = TOR[r], v = 24, q = this.freieSeite(T); this.mode = 'cine'; this.vel.set(0, 0, 0); this.cine = { tor: r, t: 0, T, p0: camera.position.clone(), l0: this.cam.look.clone(), a: v3(T.x - T.nx * v + T.nz * q * 13, T.y + 11, T.z - T.nz * v - T.nx * q * 13), b: v3(T.x - T.nx * 15 + T.nz * q * 3, T.y + 6.5, T.z - T.nz * 15 - T.nx * q * 3) }; play.moon(); hooks.cine(true); }
  reise(r) { // über die Karte in ein offenes Gebiet: hinter das Tor, in die Bucht zum Markt
    if (this.mode !== 'play' || r > this.s.tor) return false; const T = TOR[r]; let z = [4, 8]; if (r) for (let d = 9; d < 40; d += 3) { const x = T.x + T.nx * d, y = T.z + T.nz * d; if (regionAt(x, y) === r && height(x, y) > this.level + 0.4 && !this.blocked(x, y)) { z = [x, y]; break; } if (d > 36) z = [REGIONS[r].x, REGIONS[r].z]; }
    this.burst(this.pos, 16, '#ffffff'); this.pos.set(z[0], height(...z), z[1]); this.vel.set(0, 0, 0); if (r) this.yaw = Math.atan2(T.nx, T.nz); this.vehPos = null; this.camSnap = 0.01; this.beltDirty = true; this.cam.look.copy(this.pos); this.burst(this.pos, 20, '#fff4dc'); play.moon?.(); return true;
  }
  freieSeite(T) { // Kamera auf die Seite, auf der weniger im Bild steht
    const w = s => obstacles.reduce((a, o) => { const v = -((o.x - T.x) * T.nx + (o.z - T.z) * T.nz), q = ((o.x - T.x) * T.nz - (o.z - T.z) * T.nx) * s; return a + (o.r > 0.9 && v > 1 && v < 28 && q > -4 && q < 16 ? o.r : 0); }, 0) + ((T.kiste[0] * CELL - T.x) * T.nz - (T.kiste[1] * CELL - T.z) * T.nx > 0 ? s : -s) * 0.1; return w(1) < w(-1) ? 1 : -1;
  }
  fullMoon() {
    if (this.net || this.s.moon < LETZTES || this.s.tor < LETZTES || !this.pay(FULLMOON_COST)) return null; const o = this.s, n = freshState();
    Object.assign(n, { pearls: o.pearls + 1, finds: o.finds, allTime: o.allTime, sound: o.sound, quality: o.quality, playtime: o.playtime, quest: Math.min(o.quest, QUESTS.length), day: 0.6 }); if (o.quest >= QUESTS.length - 1) n.quest = QUESTS.length; return n;
  }

  // ---- Instanzierte Zeichenlisten: Fundstücke in der Welt, auf Bändern und im Flug
  initMeshes() {
    const mk = (g, n, sh = true, mat = clay()) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    this.im = ITEMS.map(d => mk(M.itemGeo[d.id](), 1500)); this.im.push(mk(M.parcelGeo(), 1500)); this.PARCEL = ITEMS.length;
    this.puffM = mk(new M.Geo().add(new THREE.IcosahedronGeometry(1, 1), '#ffffff', { glow: 0.25 }).build(), 260, false); this.puffM.setColorAt(0, _col.set('#fff'));
    const bt = document.createElement('canvas'); bt.width = 64; bt.height = 64; const c = bt.getContext('2d'); c.fillStyle = '#4a5a69'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#7e93a5'; c.lineWidth = 7; c.lineJoin = c.lineCap = 'round'; for (const y of [16, 48]) { c.beginPath(); c.moveTo(16, y + 6); c.lineTo(32, y - 7); c.lineTo(48, y + 6); c.stroke(); }
    const tx = this.beltTex = new THREE.CanvasTexture(bt); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const tm = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8, side: THREE.DoubleSide });
    this.bm = [0, 1, -1].map(k => [k, mk(k ? M.beltCurveFrame(k) : M.beltFrame(), 5000), mk(M.beltTop(k), 5000, false, tm)]);
    // Vorschau beim Bauen
    const gg = new THREE.PlaneGeometry(CELL * 0.94, CELL * 0.94); gg.rotateX(-Math.PI / 2);
    this.ghost = new THREE.InstancedMesh(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { time: U.time }, vertexShader: 'varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform float time;varying vec2 u;varying vec3 c;void main(){vec2 q=abs(u)-vec2(.72);float d=length(max(q,0.))-.24;float b=smoothstep(.03,.0,d);float r=smoothstep(.09,.05,abs(d+.05));float ch=smoothstep(.16,.10,abs(fract((-u.y-abs(u.x)*.8-time*1.2)*.8)-.5))*step(abs(u.x),.42)*step(abs(u.y),.7);gl_FragColor=vec4(mix(c,vec3(1.),max(r,ch*.85)),b*(.42+.5*max(r,ch)));}' }), 700);
    this.ghost.setColorAt(0, _col); this.ghost.count = 0; this.ghost.frustumCulled = false; this.ghost.renderOrder = 6; scene.add(this.ghost); this.ghostM = null;
  }
  put(t, x, y, z, yaw, s, tilt = 0) { const m = this.im[t]; if (m.count >= 1500) return; m.setMatrixAt(m.count++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(tilt, yaw, 0)), _s.setScalar(s))); }

  // ---- Fundstücke in der Welt
  initItems() { this.items = []; this.dead = []; this.grid = new Map(); this.bonus = []; this.gid = 0; if (this.snap) { this.snap.items.forEach(a => this.addItem(a)); this.snap.bonus.forEach(a => this.addGold(a)); } else for (let r = 0; r <= this.s.moon; r++) this.fillRegion(r); }
  addItem([t, r, x, z]) { const it = { t, r, x: 0, y: 0, z: 0, hp: 1, yaw: 0, born: 0, wob: 0, on: false, id: this.items.length }; this.items.push(it); if (x !== undefined) this.setItem(it, x, z); }
  addGold([gid, x, z]) { const it = { t: GOLD, r: this.gebiet(x, z), wob: 0, gid }; this.setItem(it, x, z); this.bonus.push(it); this.puff(x, height(x, z) + 0.4, z, 3, '#eafaff', 1.6); }
  gk(x, z) { return ((x - B.x0) / 6 + 20 | 0) * 1000 + ((z - B.z0) / 6 + 20 | 0); }
  fillRegion(r) {
    const a = ITEMS.findIndex(d => d.region === r), tot = ITEMS[a].w + ITEMS[a + 1].w, n = [430, 620, 640, 660, 680, 700][r] ?? 1000;
    let cx, cz, k = 0;
    for (let i = 0; i < n; i++) { const t = Math.random() * tot < ITEMS[a].w ? a : a + 1, it = { t, r, x: 0, y: 0, z: 0, hp: 1, yaw: 0, born: 0, wob: 0, on: false, id: this.items.length }; this.items.push(it); if (k-- > 0) { const x = cx + (Math.random() - 0.5) * 11, z = cz + (Math.random() - 0.5) * 11; if (this.okSpot(x, z, r)) { this.spawn(it, x, z); continue; } } this.spawn(it); if (it.on) { cx = it.x; cz = it.z; k = 2 + Math.random() * 5; } }
  }
  gebiet(x, z) { return Math.min(regionAt(x, z), this.s.tor); }
  okSpot(x, z, r) { return regionAt(x, z) === r && height(x, z) > REGIONS[this.s.moon].level + 0.3 && !obstacles.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.4) ** 2) && !this.tileAt?.(x, z); }
  spawn(it, x, z) {
    if (x === undefined) for (let n = 0; n < 8; n++) { const p = randomSpot(it.r, Math.random, REGIONS[this.s.moon].level + 0.35); if (p && this.okSpot(p[0], p[1], it.r)) { [x, z] = p; break; } }
    if (x === undefined) { it.on = false; this.dead.push([this.time + 5, it]); return; }
    x = r2(x); z = r2(z); this.setItem(it, x, z); if (it.id !== undefined) this.emit('s', it.id, x, z);
  }
  setItem(it, x, z) {
    if (it.on) this.unlist(it); this.pend.delete(it.id); Object.assign(it, { x, z, y: height(x, z) - 0.06, hp: ITEMS[it.t].hp, yaw: Math.random() * TAU, born: this.time, on: true, wob: 0 });
    const k = this.gk(x, z); it.k = k; if (!this.grid.has(k)) this.grid.set(k, new Set()); this.grid.get(k).add(it);
  }
  unlist(it) { it.on = false; this.grid.get(it.k)?.delete(it); }
  collectAt(x, z, r, power, dt) {
    const full = this.bagN + this.pend.size >= this.v.cap; let hit = 0; const c = Math.ceil(r / 6);
    for (let a = -c; a <= c; a++) for (let b = -c; b <= c; b++) { const S = this.grid.get(this.gk(x + a * 6, z + b * 6)); if (!S) continue; for (const it of S) { const d2 = (it.x - x) ** 2 + (it.z - z) ** 2; if (d2 > r * r || it.r > this.s.tor) continue; hit++; if (full && it.t !== GOLD) continue; it.hp -= power * dt; it.wob = 1; if (it.hp <= 0) this.take(it); } }
    if (full && hit && this.time > (this.fullT || 0)) { this.fullT = this.time + 6; hooks.float(tx('Rucksack voll'), this.pos.x, this.pos.y + 3.4, this.pos.z, 'full'); play.no(); }
    return hit;
  }
  take(it) {
    this.takeFx(it, null); play.pick(); if (this.guest) { this.unlist(it); if (it.t === GOLD) { this.bonus.splice(this.bonus.indexOf(it), 1); this.net.cmd(['tg', it.gid]); } else { this.pend.add(it.id); this.net.cmd(['t', it.id]); } return; }
    this.addBag(it.t, 1); this.taken(it, 0);
  }
  takeFx(it, b) {
    if (this.fly.length < 220) this.fly.push({ t: it.t, a: v3(it.x, it.y, it.z), b, k: 0, d: 0.32 + Math.random() * 0.12, y: 2 + Math.random() }); this.puff(it.x, it.y + 0.2, it.z, 2, REGIONS[it.r]?.sand || '#ffe08a', 0.7);
  }
  taken(it, slot) { // nur beim Gastgeber: Fundstück ist vergeben
    this.unlist(it); const st = this.s.stat; st.collected++; st.byType[it.t] = (st.byType[it.t] || 0) + 1; if (it.t === GOLD) this.emit('gg', it.gid, slot); else this.emit('g', it.id, slot);
    if (it.t === GOLD) this.bonus.splice(this.bonus.indexOf(it), 1); else this.dead.push([this.time + (16 + Math.random() * 18) / this.up('flut'), it]);
  }
  addBag(t, n) { this.s.bag[t] = (this.s.bag[t] || 0) + n; this.bagN += n; }
  drain(max, fn) { let left = Math.min(max, this.bagN); for (const t in this.s.bag) { if (left <= 0) break; const n = Math.min(this.s.bag[t], left); this.s.bag[t] -= n; if (!this.s.bag[t]) delete this.s.bag[t]; this.bagN -= n; left -= n; fn(+t, n); } }

  // ---- Förderbänder. Jedes Bauteil ist ein Feld mit einer Warteschlange; items[0] ist vorn.
  initTiles() {
    this.tiles = new Map(); this.list = []; this.count = {}; this.beltDirty = true; this.mach = new THREE.Group(); scene.add(this.mach); this.mg = {}; this.ramps = [];
    for (const cx of [3, 5, 7, 9, 11]) { const cz = -10, x = cx * CELL, z = cz * CELL, m = new THREE.Mesh(M.rampGeo(), clay()); m.position.set(x, height(x, z), z); m.rotation.y = Math.PI; m.castShadow = m.receiveShadow = true; scene.add(m); const t = this.mkTile('ramp', cx, cz, 0); t.obj = m; this.tiles.set(key(cx, cz), t); this.ramps.push(t); }
    this.kisten = TOR.filter(Boolean).map(T => { const t = this.mkTile('ramp', ...T.kiste, 0); t.tor = T.r; this.tiles.set(key(t.cx, t.cz), t); clearDeco(t.x, t.z); for (const [a, b] of DX.map((d, i) => [d, DZ[i]])) clearDeco(t.x + a * 1.6, t.z + b * 1.6); return t; });
  }
  mkTile(kind, cx, cz, dir) { const x = cx * CELL, z = cz * CELL, h = CELL / 2; return { kind, cx, cz, dir, x, z, y: height(x, z), he: [0, 1, 2, 3].map(d => height(x + DX[d] * h, z + DZ[d] * h)), items: [], side: kind === 'cross' ? [] : null, t: 0, rr: 0, kick: 0, buf: null }; }
  lane(n, d) { return n.side && d % 2 ? n.side : n.items; } // Kreuzungen haben eine Spur je Achse
  at(cx, cz) { return this.tiles.get(key(cx, cz)); }
  tileAt(x, z) { return this.tiles?.get(key(Math.round(x / CELL), Math.round(z / CELL))); }
  buildCost(id) { const b = BD[id]; return Math.ceil(b.cost * Math.pow(b.mul, this.count[id] || 0)); }
  canPlace(cx, cz) { const x = cx * CELL, z = cz * CELL; if (x < B.x0 + 4 || x > B.x1 - 4 || z < B.z0 + 4 || z > B.z1 - 4) return false; if (this.tiles.has(key(cx, cz)) || !baubar(x, z, this.s.tor)) return false; if (height(x, z) < REGIONS[this.s.moon].level + 0.1) return false; return !obstacles.some(o => o.r > 0.9 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.7) ** 2); }
  place(id, cx, cz, dir, free, buf) {
    if (this.guest ? this.tiles.has(key(cx, cz)) : !this.canPlace(cx, cz)) return null; if (!free && !this.pay(this.buildCost(id))) return null;
    const t = this.mkTile(id, cx, cz, dir); if (id === 'hopper') t.buf = buf || {}; if (id === 'collector') t.spot = spotAt(t.x, t.z); this.count[id] = (this.count[id] || 0) + 1; this.tiles.set(key(cx, cz), t); this.list.push(t); clearDeco(t.x, t.z); luecke(t.x, t.z, 1);
    for (const it of [...(this.grid.get(this.gk(t.x, t.z)) || [])]) if (Math.abs(it.x - t.x) < 1.3 && Math.abs(it.z - t.z) < 1.3) { this.unlist(it); if (it.t !== GOLD && !this.guest) this.dead.push([this.time + 3, it]); }
    if (id !== 'belt') { this.mg[id] ||= [M.machineGeo[id](), M.machineMove[id]?.()]; const g = new THREE.Group(), a = new THREE.Mesh(this.mg[id][0], clay(0, id === 'hopper' ? { side: THREE.DoubleSide } : {})); a.castShadow = a.receiveShadow = true; g.add(a); if (this.mg[id][1]) { const b = new THREE.Mesh(this.mg[id][1], clay()); b.castShadow = true; g.add(b); t.mv = b; if (id === 'washer' || id === 'polisher') b.position.y = id === 'washer' ? 1.25 : 1.55; if (M.MOVE_Y[id]) b.position.y = M.MOVE_Y[id]; if (id === 'packer') b.position.y = 1.8; if (id === 'washer') b.rotation.z = Math.PI / 2; } const zr = M.machineGear[id]; if (zr) { const c = t.zr = new THREE.Mesh(this.mg.zr ||= M.gearGeo(), clay()); c.castShadow = true; c.position.set(zr[0], zr[1], zr[2]); c.scale.setScalar(zr[3]); g.add(c); } g.position.set(t.x, t.y, t.z); g.rotation.y = Math.atan2(DX[dir], DZ[dir]); this.mach.add(g); t.obj = g; t.born = free ? -9 : this.time; }
    this.beltDirty = true; this.emit('p', BUILD.indexOf(BD[id]), cx, cz, dir); return t;
  }
  remove(cx, cz) {
    const k = key(cx, cz), t = this.tiles.get(k); if (!t || t.kind === 'ramp') return false; this.tiles.delete(k); this.list.splice(this.list.indexOf(t), 1); luecke(t.x, t.z, -1); this.count[t.kind]--; this.emit('r', cx, cz); if (!this.guest) this.s.money += this.buildCost(t.kind); if (t.obj) this.mach.remove(t.obj);
    if (t.buf && !this.guest) { if (this.actor) this.net.give(this.actor, t.buf); else for (const i in t.buf) this.addBag(+i, t.buf[i]); } this.beltDirty = true; this.puff(t.x, t.y + 0.6, t.z, 5, '#fff4dc', 1); return true;
  }
  setDir(t, d) { if (t.dir !== d) this.emit('d', t.cx, t.cz, d); t.dir = d; if (t.obj) t.obj.rotation.y = Math.atan2(DX[d], DZ[d]); this.beltDirty = true; }
  nb(t, d) { return this.tiles.get(key(t.cx + DX[d], t.cz + DZ[d])); }
  accepts(n, d) { if (!n || n.kind === 'collector' || n.kind === 'hopper') return false; if (n.kind === 'ramp' || n.kind === 'balloon') return true; if (n.kind === 'cross') { const L = this.lane(n, d); return !L.length || L[0].from === d; } if (n.kind !== 'splitter' && (n.dir + 2) % 4 === d) return false; return true; }
  room(n, d) { const L = this.lane(n, d); return n.kind === 'ramp' || n.kind === 'balloon' || !L.length || L[L.length - 1].p >= SP; }
  exitDir(t, it) { if (t.side) return it.from; if (t.kind !== 'splitter') return t.dir; if (it.out !== undefined) return it.out; for (let i = 0; i < 4; i++) { const d = (t.rr + i) % 4; if (d === (it.from + 2) % 4) continue; if (this.accepts(this.nb(t, d), d)) { t.rr = (d + 1) % 4; return it.out = d; } } return it.from; }
  tickTiles(dt) {
    const step = this.v.belt * dt;
    for (const t of this.list) {
      const L = t.items;
      if (t.kind === 'collector') { const rate = this.v.coll * (t.spot ? SPOT_BONUS : 1), n = Math.max(1, Math.round(rate / 0.8)); t.t += dt * rate / n; if (t.t >= 1) { if (!L.length || L[L.length - 1].p > 0.3 + SP) { t.t = Math.min(t.t - 1, 1); const r = this.gebiet(t.x, t.z), a = ITEMS.findIndex(d => d.region === r), k = Math.random() * (ITEMS[a].w + ITEMS[a + 1].w) < ITEMS[a].w ? a : a + 1; L.push({ t: k, m: 1, f: 0, n, p: 0.3, from: t.dir }); t.kick = 1; } else t.t = 1; } }
      else if (t.kind === 'hopper') { if (!L.length || L[L.length - 1].p > 0.3 + SP) for (const k in t.buf) { let tot = 0; for (const q in t.buf) tot += t.buf[q]; const n = Math.min(t.buf[k], Math.ceil(tot / 50)); t.buf[k] -= n; if (t.buf[k] <= 0) delete t.buf[k]; L.push({ t: +k, m: 1, f: 0, n, p: 0.3, from: t.dir }); break; } }
      this.tickLane(t, L, step); if (t.side) this.tickLane(t, t.side, step);
    }
  }
  tickLane(t, L, step) {
      const D = BD[t.kind];
      for (let i = 0; i < L.length; i++) {
        const it = L[i], p0 = it.p; it.p = Math.max(p0, Math.min(p0 + step, i ? L[i - 1].p - SP : 1));
        if (D.mult && p0 < 0.5 && it.p >= 0.5) { if (!(it.f & D.flag)) { it.m *= D.mult; it.f |= D.flag; this.s.stat.refined += it.n; } t.kick = 1; }
        if (i === 0 && it.p >= 1) { const d = this.exitDir(t, it), n = this.nb(t, d); if (this.accepts(n, d) && this.room(n, d)) { L.shift(); i--; if (n.kind === 'ramp' || n.kind === 'balloon') this.sellBelt(it, n); else { it.p = 0; it.from = d; it.out = undefined; this.lane(n, d).push(it); } } }
      }
  }
  sellBelt(it, n) {
    if (n.tor && n.tor === this.s.tor + 1) { const f = this.fehlt(it.t); if (f > 0) { n.kick = 1; this.puff(n.x, n.y + 1.4, n.z, 2, '#8ff0dc', 1.1); if (!this.guest) this.liefere(it.t, it.n); if (it.n <= f) return; it.n -= f; } }
    const a = this.price(it.t) * it.m * it.n * (n.kind === 'balloon' || n.tor ? BD.balloon.pay : 1); this.earn(a, true); this.s.stat.beltSold += it.n; this.s.stat.sold += it.n; n.kick = 1; n.sum = (n.sum || 0) + a; if (this.time > (n.ft || 0) && this.pos.distanceTo(_p.set(n.x, n.y, n.z)) < 70) { n.ft = this.time + 0.9; hooks.float('+' + fmt(n.sum), n.x, n.y + 2.2, n.z); n.sum = 0; this.puff(n.x, n.y + 1, n.z, 2, '#ffcf4a', 1.1); } }
  countSpotCollectors() { return this.list.filter(t => t.spot).length; }
  crossFeeds(n, q) { for (let i = 0; i < 40 && n && n.kind === 'cross'; i++) n = this.nb(n, (q + 2) % 4); return !!n && n.kind !== 'ramp' && n.kind !== 'balloon' && (n.kind === 'splitter' || n.dir === q); }
  canCross(l, i) { const c = l[i], t = this.tiles.get(key(c[0], c[1])); return i > 0 && i < l.length - 1 && l[i - 1][2] === c[2] && !!t && t.kind === 'belt' && !t.curve && (t.dir + c[2]) % 2 === 1; }
  makeCross(cx, cz, free) { const t = this.tiles.get(key(cx, cz)), its = t.items; if (!free && !this.pay(BD.cross.cost)) return null; this.remove(cx, cz); const n = this.place('cross', cx, cz, t.dir, true); for (const it of its) if (it.from % 2 === t.dir % 2) this.lane(n, it.from).push(it); return n; }
  rebuildBelts() {
    this.beltDirty = false; this.bpos = this.pos.clone(); for (const b of this.bm) b[1].count = b[2].count = 0;
    for (const t of this.list) {
      if (t.kind !== 'belt') continue; if (Math.abs(t.x - this.pos.x) > 190 || Math.abs(t.z - this.pos.z) > 190) continue;
      const d = t.dir, feeds = q => { const n = this.nb(t, (q + 2) % 4); return !n || n.kind === 'ramp' || n.kind === 'balloon' ? false : n.kind === 'cross' ? this.crossFeeds(n, q) : (n.kind === 'splitter' ? this.accepts(t, q) && n.dir !== undefined && ((n.dir + 2) % 4 !== q) : n.dir === q); };
      const back = feeds(d), a = feeds((d + 3) % 4), b = feeds((d + 1) % 4), k = !back && a !== b ? (a ? 1 : -1) : 0; t.curve = k;
      const X = (d + 1) % 4, sz = (t.he[d] - t.he[(d + 2) % 4]) / CELL, sx = k ? (t.he[X] - t.he[(X + 2) % 4]) / CELL : 0, y = k ? (t.he[0] + t.he[1] + t.he[2] + t.he[3]) / 4 : (t.he[d] + t.he[(d + 2) % 4]) / 2;
      _m.set(DX[X], 0, DX[d], t.x, sx, 1, sz, y, DZ[X], 0, DZ[d], t.z, 0, 0, 0, 1);
      const e = this.bm[k === 0 ? 0 : k === 1 ? 1 : 2]; if (e[1].count >= 5000) continue; e[1].setMatrixAt(e[1].count++, _m); e[2].setMatrixAt(e[2].count++, _m);
    }
    for (const b of this.bm) b[1].instanceMatrix.needsUpdate = b[2].instanceMatrix.needsUpdate = true;
  }
  drawTiles() {
    const h = CELL / 2, T = this.time; this.setFein(); this.tickProps(T);
    for (const t of this.list) {
      if (Math.abs(t.x - this.pos.x) > 150 || Math.abs(t.z - this.pos.z) > 150) { if (t.obj) t.obj.visible = Math.abs(t.x - this.pos.x) < 260; continue; }
      for (const L of t.side ? [t.items, t.side] : [t.items]) for (const it of L) {
        const p = it.p, q = 1 - p, d = t.side ? it.from : t.kind === 'splitter' ? (it.out ?? this.exitDir(t, it)) : t.dir, f = it.from, a = q * q, b = 2 * p * q, c = p * p;
        const x = t.x - DX[f] * h * a + DX[d] * h * c, z = t.z - DZ[f] * h * a + DZ[d] * h * c, yc = (t.he[(f + 2) % 4] + t.he[d]) / 2, y = t.he[(f + 2) % 4] * a + yc * b + t.he[d] * c + M.BELT_Y - 0.05;
        const pk = it.f & 4; this.put(pk ? this.PARCEL : it.t, x, y, z, it.t * 1.7 + (it.f & 2 ? T * 1.5 : 0), (pk ? 0.95 : 0.88) * (1 + Math.min(0.35, (it.n - 1) * 0.03)) * (it.f & 1 ? 1.06 : 1));
      }
      if (!t.obj) continue; t.obj.visible = true; t.kick = Math.max(0, t.kick - this.dt * 3.5); const mv = t.mv, bs = clamp((T - t.born) * 3.4, 0, 1), el = bs < 1 ? 1 + Math.sin(bs * Math.PI) * 0.22 : 1; t.obj.scale.set(bs * (2 - el), bs * el, bs * (2 - el));
      if (t.zr) t.zr.rotation.x += this.dt * (t.items.length ? 3.2 : 0.35);
      if (t.kind === 'collector') { mv.rotation.y = T * 1.6 * (t.spot ? 2.2 : 1); mv.position.y = Math.sin(T * 5 + t.cx) * 0.06 - t.kick * 0.12; if (Math.random() < 0.03 * (t.spot ? 2 : 1)) { const a = Math.random() * TAU; this.puff(t.x + Math.cos(a) * 1.8, t.y + 0.2, t.z + Math.sin(a) * 1.8, 1, REGIONS[regionAt(t.x, t.z)].sand, 0.8); } }
      else if (t.kind === 'washer') { mv.rotation.x = T * 5; if (t.items.length && Math.random() < 0.08) this.puff(t.x + (Math.random() - 0.5) * 1.6, t.y + 2.6, t.z + (Math.random() - 0.5) * 1.6, 1, '#e8f8ff', 1); }
      else if (t.kind === 'polisher') { mv.rotation.x = T * 6; if (t.kick > 0.8) this.puff(t.x, t.y + 1.2, t.z, 1, '#fff2a8', 0.8); }
      else if (t.kind === 'packer') mv.position.y = 2.0 - Math.sin(Math.min(1, t.kick * 1.2) * Math.PI) * 0.62;
      else if (M.REGE_S[t.kind]) M.REGE_S[t.kind](mv, t, T);
      else if (t.kind === 'splitter') mv.rotation.y = lerp(mv.rotation.y, (t.rr - t.dir) * Math.PI / 2, 0.15);
      else if (t.kind === 'balloon') { mv.position.y = 0.35 + Math.sin(T * 1.1 + t.cx) * 0.22 + t.kick * -0.15; mv.rotation.y = Math.sin(T * 0.3 + t.cz) * 0.3; }
      else if (t.kind === 'hopper' && t.items.length) t.obj.rotation.z = Math.sin(T * 30) * 0.008;
    }
    for (const r of this.ramps) { r.kick = Math.max(0, r.kick - this.dt * 4); r.obj.scale.set(1 + r.kick * 0.06, 1 - r.kick * 0.08, 1 + r.kick * 0.06); }
  }

  // ---- Bauen
  setBuild(kind) { this.build = kind ? { kind, dir: this.build?.dir ?? 2, a: null, b: null, flip: false } : null; if (this.ghostM) { scene.remove(this.ghostM); this.ghostM = null; } this.ghost.count = 0; if (kind && kind !== 'belt' && kind !== 'remove') { this.mg[kind] ||= [M.machineGeo[kind](), M.machineMove[kind]?.()]; this.ghostM = new THREE.Mesh(this.mg[kind][0], clay(0, { transparent: true, opacity: 0.75 })); this.ghostM.visible = false; scene.add(this.ghostM); } hooks.refresh(); }
  path(a, b, B = this.build) { // L-förmig, längere Achse zuerst
    const out = [], dx = b[0] - a[0], dz = b[1] - a[1]; let xf = Math.abs(dx) >= Math.abs(dz); if (B.flip) xf = !xf; let [x, z] = a; const go = (n, ax) => { for (let i = 0; i < Math.abs(n); i++) { const d = ax ? (n > 0 ? 1 : 3) : (n > 0 ? 0 : 2); out.push([x, z, d]); if (ax) x += Math.sign(n); else z += Math.sign(n); } };
    if (xf) { go(dx, true); go(dz, false); } else { go(dz, false); go(dx, true); } out.push([x, z, out.length ? out[out.length - 1][2] : B.dir]); return out;
  }
  buildHover(cell) {
    const b = this.build; if (!b) return; b.b = cell; const g = this.ghost; g.count = 0; if (!cell) { if (this.ghostM) this.ghostM.visible = false; return; }
    const put = (cx, cz, d, ok) => { const x = cx * CELL, z = cz * CELL, h = CELL / 2, he = [0, 1, 2, 3].map(q => height(x + DX[q] * h, z + DZ[q] * h)), X = (d + 1) % 4; _m.set(DX[X], 0, DX[d], x, (he[X] - he[(X + 2) % 4]) / CELL, 1, (he[d] - he[(d + 2) % 4]) / CELL, height(x, z) + 0.25, DZ[X], 0, DZ[d], z, 0, 0, 0, 1); if (g.count < 700) { g.setMatrixAt(g.count, _m); g.setColorAt(g.count++, _col.set(ok === 2 ? '#5aa9e6' : ok ? '#2fc49a' : '#f0564a')); } };
    if (b.kind === 'remove') { const l = b.a ? this.path(b.a, cell) : [[...cell, 0]]; for (const c of l) { const t = this.tiles.get(key(c[0], c[1])); put(c[0], c[1], 0, t && t.kind !== 'ramp' ? 0 : 2); } b.info = tx('Abreißen, volle Erstattung'); }
    else if (b.kind === 'belt') { const l = this.path(b.a || cell, cell); let n = 0, bad = 0, x = 0; l.forEach((c, i) => { const t = this.tiles.get(key(c[0], c[1])), ok = this.canPlace(c[0], c[1]); if (ok) n++; else if (this.canCross(l, i)) x++; else if (!t) bad++; put(c[0], c[1], c[2], t ? 2 : ok); }); const cost = n * BD.belt.cost + x * BD.cross.cost; b.info = tx(n === 1 ? '{0} Feld, {1} Taler' : '{0} Felder, {1} Taler', n, fmt(cost)) + (x ? ', ' + tx(x === 1 ? '{0} Kreuzung' : '{0} Kreuzungen', x) : '') + (bad ? ', ' + tx('{0} blockiert', bad) : ''); b.bad = cost > this.s.money; }
    else { const ok = this.canPlace(...cell), c = this.buildCost(b.kind), sp = b.kind === 'collector' && spotAt(cell[0] * CELL, cell[1] * CELL); put(cell[0], cell[1], b.dir, ok && this.s.money >= c); this.ghostM.visible = true; this.ghostM.position.set(cell[0] * CELL, height(cell[0] * CELL, cell[1] * CELL), cell[1] * CELL); this.ghostM.rotation.y = Math.atan2(DX[b.dir], DZ[b.dir]); b.info = tx('{0} Taler', fmt(c)) + (sp ? ', ' + tx('Fundstelle: dreifaches Tempo') : '') + (!ok ? ', ' + tx('hier nicht möglich') : ''); b.bad = !ok || this.s.money < c; const t = this.tiles.get(key(...cell)); if (t) { b.bad = false; b.info = t.tor ? tx('Annahmekiste am Tor: Bänder hierher führen') : t.kind === 'ramp' ? tx('Marktrampe: Bänder hierher führen') : tx('{0} steht hier, Drehen ändert die Richtung', BD[t.kind].name); } }
    g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true;
  }
  buildDown(cell) { if (this.build) { this.build.a = cell; this.buildHover(cell); } }
  buildUp() {
    const b = this.build; if (!b || !b.b || !b.a) { if (b) b.a = null; return; } const cell = b.b, a = b.a; b.a = null;
    if (this.guest) { this.net.cmd(['b', b.kind, b.dir, b.flip ? 1 : 0, ...a, ...cell]); play.place(); return; }
    const r = this.commit(b, a, cell); if (r.note) melde(r.note); r.done ? play.place() : play.no(); hooks.refresh(); this.buildHover(cell);
  }
  commit(b, a, cell) { // führt einen Bauauftrag aus, eigener oder der eines Gasts
    let done = 0, end = null, note = null;
    if (b.kind === 'remove') { for (const c of this.path(a, cell, b)) if (this.remove(c[0], c[1])) done++; }
    else if (b.kind === 'belt') {
      const l = this.path(a, cell, b), s = this.tiles.get(key(...a));
      if (s && l.length > 1 && s.kind !== 'ramp' && s.kind !== 'splitter' && !this.accepts(this.nb(s, s.dir), s.dir)) this.setDir(s, l[0][2]); // offene Enden automatisch anschließen
      if (this.beltDirty) this.rebuildBelts();
      for (let i = 0; i < l.length; i++) { const c = l[i]; if (this.canCross(l, i)) { if (this.makeCross(c[0], c[1])) done++; continue; } if (this.tiles.has(key(c[0], c[1]))) continue; if (!this.canPlace(c[0], c[1])) continue; if (this.s.money < BD.belt.cost) { note = ['Zu wenig Taler', 'Das Band ist nur zum Teil fertig.']; break; } if (this.place('belt', c[0], c[1], c[2])) { done++; end = c; } }
      if (end) this.snapEnd(this.tiles.get(key(end[0], end[1])));
    } else if (this.canPlace(...cell)) { const t = this.place(b.kind, cell[0], cell[1], b.dir); if (t) { done++; this.puff(t.x, t.y + 0.3, t.z, 8, '#fff4dc', 1.5); } else note = ['Zu wenig Taler', 'Es fehlen {0}.', this.buildCost(b.kind) - this.s.money]; }
    return { done, note };
  }
  snapEnd(t) { // Bandende sucht sich Rampe, Ballon, Maschine oder Band in der Nachbarschaft
    if (!t || this.nb(t, t.dir)) return; let best = -1, bs = 0;
    for (const d of [(t.dir + 1) % 4, (t.dir + 3) % 4]) { const n = this.nb(t, d); if (!this.accepts(n, d)) continue; const s = n.kind === 'ramp' || n.kind === 'balloon' ? 3 : BD[n.kind].mult || n.kind === 'splitter' ? 2 : 1; if (s > bs) { bs = s; best = d; } } if (best >= 0) this.setDir(t, best);
  }
  rotateBuild() { const b = this.build; if (!b) return; if (b.a && b.kind === 'belt') b.flip = !b.flip; else { b.dir = (b.dir + 3) % 4; const t = b.b && this.tiles.get(key(...b.b)); if (t && t.kind !== 'ramp') { if (this.guest) this.net.cmd(['rot', t.cx, t.cz]); else this.setDir(t, (t.dir + 3) % 4); } } this.buildHover(b.b); }

  // ---- Die eigene Figur
  initPlayer() {
    this.figur = figur(opt.figur); this.makeAvatar(this, this.slot); this.initHand();
    this.arrow = new THREE.Mesh(M.arrowGeo(), clay()); this.arrow.visible = false; scene.add(this.arrow);
  }
  makeAvatar(A, slot) {
    const mat = clay(); this.makeFigur(A, slot);
    // Jedes Fahrzeugteil kennt seine Bauanleitung (userData.f); gebaut wird erst beim ersten Einsteigen
    const teil = (f, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(LEER, mat); m.userData.f = f; m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); par.add(m); return m; };
    A.vg = {}; const mk = (id, extra) => { const g = new THREE.Group(); g.body = teil(M.vehicleGeo[id], g); extra?.(g); g.visible = false; scene.add(g); A.vg[id] = g; };
    const wh = (g, geo, l) => { g.wh = l.map(([x, y, z]) => { const w = teil(geo, g, x, y, z); w.rotation.order = 'YXZ'; return w; }); };
    mk('wagen', g => wh(g, M.wheelGeo.wagen, [[0.72, 0.38, -1.2], [-0.72, 0.38, -1.2], [0.72, 0.38, -2.6], [-0.72, 0.38, -2.6]]));
    mk('buggy', g => wh(g, M.wheelGeo.buggy, [[1.05, 0.6, 1.05], [-1.05, 0.6, 1.05], [1.05, 0.6, -1.1], [-1.05, 0.6, -1.1]]));
    mk('gleiter', g => { g.prop = teil(M.propGeo, g.body, 0, 1.75, -1.55); });
    mk('krabbler', g => { g.legs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const o = new THREE.Group(), l = teil(M.crabLeg, o); if (s < 0) l.rotation.y = Math.PI; o.position.set(s * 1.35, 1.75, -0.8 + i * 0.85); o.rotation.y = s * (1 - i) * 0.32; o.ph = (i + (s > 0 ? 1 : 0)) % 2; o.sd = s; g.add(o); g.legs.push(o); } g.claws = [-1, 1].map(s => { const c = teil(M.crabClaw, g, s * 1.55, 1.9, 1.1); c.rotation.y = -s * 0.25; return c; }); g.lid = teil(M.crabLid, g.body, 0, 3.62, 1.22); });
    for (const id in M.TEIL_S) mk(id, g => { g.spaet = M.TEIL_S[id].map(o => { const m = teil(o.f, g.body, ...o.p); m.wie = o.wie; return m; }); });
  }
  makeFigur(A, slot) { A.pl?.removeFromParent(); Object.assign(A, M.oleFigur(COATS[slot], A.figur)); A.an = A.stufeQ = null; A.pl.scale.setScalar(1.12); scene.add(A.pl); this.setTool(A); }
  setFigur(id, A = this) { if (A.figur === id) return; A.figur = id; this.makeFigur(A, A.slot); this.burst(A.pos, 14, COATS[A.slot][0]); if (A === this) { this.initHand(); this.net?.figurNeu(); } }
  // Hände für die Egoperspektive: hängen an der Kamera, das Werkzeug liegt in der rechten
  initHand() {
    this.hand?.removeFromParent(); const H = this.hand = new THREE.Group(), mat = clay(), leer = !this.s.tool; H.visible = false; H.wer = this.figur + this.s.tool; for (const o of [...camera.children]) o.removeFromParent();
    const teil = (f, par) => { const m = new THREE.Mesh(LEER, mat); m.userData.f = f; m.receiveShadow = true; m.frustumCulled = false; par.add(m); return m; }, c = COATS[this.slot];
    H.r = new THREE.Group(); H.l = new THREE.Group(); H.add(H.r, H.l); teil(() => M.armGeo(c, this.figur, false, leer), H.r); teil(() => M.armGeo(c, this.figur, true, true), H.l); if (!leer) H.t = teil(M.toolGeo[this.s.tool], H.r); camera.add(H);
  }
  tickHand(dt) {
    const an = this.cam.e > 0.8 && (!this.vehicle || this.vehicle === 'wagen'); if (this.hand.wer !== this.figur + this.s.tool) this.initHand(); const H = this.hand; H.visible = an; if (!an) return; if (H.q !== quality.level) { H.q = quality.level; baue(H); }
    const c = this.cam, T = this.time, w = c.w || 0, zug = H.zug = damp(H.zug || 0, this.collecting ? 1 : 0, 8, dt), dy = angDamp(0, c.yaw - (H.yaw ?? c.yaw), 1, 1); H.yaw = c.yaw; H.nach = clamp(damp(H.nach || 0, clamp(dy / Math.max(dt, 0.004) * 0.02, -0.1, 0.1), 9, dt), -0.1, 0.1);
    const s = Math.sin(c.geh), k = Math.abs(Math.cos(c.geh)), eng = camera.aspect < 1 ? 0.62 : 1, harke = Math.sin(T * 7) * zug, hub = Math.sin(T * 1.7) * 0.008;
    H.position.set(H.nach * 0.8, -c.hoch * 0.05, 0); H.rotation.set(0, H.nach * 0.6, 0);
    if (H.t) { H.r.position.set(0.36 * eng, -0.4 + hub - k * 0.03 * w + zug * 0.04, -0.78 - harke * 0.05 - zug * 0.08); H.r.rotation.set(-0.42 - zug * 0.55 + harke * 0.16, 0.12 + s * 0.03 * w, 0.16 + harke * 0.05); H.t.rotation.set(Math.PI - (this.s.tool === 2 ? 0.75 : 0.12), 0, 0); H.t.scale.setScalar(0.8); } else { H.r.position.set(0.31 * eng, -0.33 + hub + s * 0.045 * w, -0.66 - s * 0.09 * w - Math.max(0, harke) * 0.12); H.r.rotation.set(s * 0.12 * w, 0, 0); }
    H.l.position.set(-0.31 * eng, -0.35 - hub - s * 0.045 * w - (H.t ? 0.06 : 0), -0.66 + s * 0.09 * w - Math.max(0, -harke) * (H.t ? 0 : 0.12)); H.l.rotation.set(-s * 0.12 * w, 0, 0);
  }
  dropAvatar(A) { scene.remove(A.pl); for (const k in A.vg) scene.remove(A.vg[k]); }
  setTool(only) { for (const A of only ? [only] : [this, ...this.peers.values()]) { A.toolM?.removeFromParent(); const g = M.toolGeo[this.s.tool](); A.toolM = null; if (g) { A.toolM = new THREE.Mesh(g, clay()); A.toolM.castShadow = true; A.toolM.userData.f = M.toolGeo[this.s.tool]; A.toolM.position.set(0, -0.36, 0.05); A.o.er.add(A.toolM); } } }
  groundY(x, z, veh) { const h = height(x, z); if (veh && VD[veh].hover) return Math.max(h, this.level) + 0.25; const b = this.tore?.boden(x, z) ?? -1e9; if (b > h) return b; const t = this.tileAt(x, z); return t && !t.tor && (!veh || veh === 'wagen') ? h + (t.kind === 'belt' || t.kind === 'cross' ? 0.62 : 0.8) : h; }
  blocked(x, z) { const hv = this.vehicle && VD[this.vehicle].hover; if (x < B.x0 + 6 || x > B.x1 - 6 || z < B.z0 + 6 || z > B.z1 - 6) return 1; if (gesperrt(x, z, this.s.tor)) return 3; const h = height(x, z); if (!hv && h < this.level - 0.75 && h < height(this.pos.x, this.pos.z) + 0.02) return 2; const r = this.vehicle && this.vehicle !== 'wagen' ? 1.3 : 0.55; for (const o of obstacles) if (o.r > 0 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.x - this.pos.x) ** 2 + (o.z - this.pos.z) ** 2) return 1; const w = wandStoss(x, z, this.pos.x, this.pos.z, r, this.s.tor, this.level); if (w) return w; const t = this.tileAt(x, z), t0 = this.tileAt(this.pos.x, this.pos.z); if (t?.tor && t !== t0) return 1; if (t && t !== t0 && t.kind !== 'belt' && t.kind !== 'ramp' && t.kind !== 'hopper' && t.kind !== 'cross' && this.vehicle !== 'krabbler') return 1; return 0; }
  movePlayer(dt) {
    let { x, z } = this.input; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw), wx = x * c + z * s, wz = -x * s + z * c, sp = this.v.speed, k = this.vehicle ? (this.vehicle === 'gleiter' ? 2.2 : 4.5) : 11;
    this.vel.x = damp(this.vel.x, wx * sp, k, dt); this.vel.z = damp(this.vel.z, wz * sp, k, dt);
    const n = Math.max(1, Math.ceil(Math.max(sp, Math.hypot(this.vel.x, this.vel.z)) * dt / 0.4)); let hitW = 0; for (let i = 0; i < n; i++) { const nx = this.pos.x + this.vel.x * dt / n, nz = this.pos.z + this.vel.z * dt / n; const a = this.blocked(nx, nz); if (!a) { this.pos.x = nx; this.pos.z = nz; } else { hitW = Math.max(hitW, a); if (!this.blocked(nx, this.pos.z)) { this.pos.x = nx; this.vel.z *= 0.8; } else if (!this.blocked(this.pos.x, nz)) { this.pos.z = nz; this.vel.x *= 0.8; } else { this.vel.multiplyScalar(0.5); if (l > 0.1 && a !== 2) { const q = Math.sign(wx * this.vel.z - wz * this.vel.x) || 1, sx = this.pos.x - wz * q * dt * 4, sz = this.pos.z + wx * q * dt * 4; if (!this.blocked(sx, sz)) { this.pos.x = sx; this.pos.z = sz; } } break; } } }
    if (hitW === 2 && l > 0.1 && this.time > (this.wetT || 0)) { this.wetT = this.time + 9; hooks.toast(tx('Hier ist das Meer noch zu tief'), tx(this.s.moon < LETZTES ? 'An der Mondwinde kannst du es weiter zurückziehen.' : 'Weiter draußen wohnt nur noch der Horizont.')); }
    if (hitW === 3 && l > 0.1 && this.time > (this.torT || 0)) { this.torT = this.time + 9; const r = this.s.tor + 1; hooks.toast(tx('Hier geht es noch nicht weiter'), this.s.moon >= r ? tx('{0}: Es fehlen {1}. Die Kiste steht am Tor.', TORE[r].name, this.fehltText()) : tx('Zieh zuerst an der Mondwinde das Meer zurück.')); }
    const v = Math.hypot(this.vel.x, this.vel.z); this.moving = v; if (v > 0.4 && l > 0.05) this.yaw = angDamp(this.yaw, Math.atan2(this.vel.x, this.vel.z), this.vehicle && this.vehicle !== 'wagen' ? 6 : 13, dt); if (this.imKopf() && (!this.vehicle || this.vehicle === 'wagen')) this.yaw = angDamp(this.yaw, this.cam.yaw + Math.PI, 20, dt);
    this.pos.y = damp(this.pos.y, this.groundY(this.pos.x, this.pos.z, this.vehicle), 16, dt);
    this.idle = v < 0.5 ? this.idle + dt : 0;
  }
  animPlayer(dt, A = this) {
    if (A.stufeQ !== quality.level) { A.stufeQ = quality.level; A.stufe(); if (A.toolM) baue(A.toolM); }
    const T = this.time, P = A.pl, v = A.moving, id = A.vehicle, sit = id && id !== 'wagen', V = id && A.vg[id];
    const e = 1.1, nx = height(A.pos.x - e, A.pos.z) - height(A.pos.x + e, A.pos.z), nz = height(A.pos.x, A.pos.z - e) - height(A.pos.x, A.pos.z + e);
    if (V && V.stufeQ !== quality.level) { V.stufeQ = quality.level; baue(V); }
    if (V) { V.position.copy(A.pos); _n.set(nx, 2 * e, nz).normalize(); if (id !== 'wagen' && id !== 'buggy') _n.lerp(UPV, 0.6).normalize(); _q.setFromUnitVectors(UPV, _n).multiply(new THREE.Quaternion().setFromAxisAngle(UPV, A.yaw)); if (!A.vehPos) { V.quaternion.copy(_q); A.vehPos = 1; } V.quaternion.slerp(_q, 1 - Math.exp(-12 * dt)); V.wh?.forEach((w, i) => { w.rotation.x += v * dt / (id === 'buggy' ? 0.62 : 0.36); if (id === 'buggy' && i < 2) w.rotation.y = damp(w.rotation.y, clamp((A.an?.turn || 0) * 0.3, -0.5, 0.5), 9, dt); }); if (V.prop) { V.prop.rotation.z += dt * (8 + v * 2); V.position.y += Math.sin(T * 2.2) * 0.12; } if (V.legs) { const ph = T * Math.min(16, 3 + v * 0.7), a = clamp(v / 6, 0, 1); V.legs.forEach(L => { const f = Math.sin(ph + L.ph * Math.PI); L.rotation.z = L.sd * (0.05 + Math.max(0, f) * 0.35 * a); L.rotation.x = Math.cos(ph + L.ph * Math.PI) * 0.25 * a; }); V.body.position.y = Math.sin(ph * 2) * 0.1 * a + Math.sin(T * 1.6) * 0.05; V.lid.rotation.x = -0.72 + 1.15 * Math.max(0, Math.sin(T * 0.9 + A.slot) * 40 - 39) - 0.1 * Math.sin(T * 0.37); V.claws.forEach((c, i) => { c.rotation.x = Math.sin(T * (A.collecting ? 9 : 1.6) + i * 2) * (A.collecting ? 0.35 : 0.1); }); } if (V.spaet) { M.RUMPF_S[id](V.body, T, v); for (const m of V.spaet) m.wie?.(m, T, v, A.collecting); } if (id === 'buggy' || id === 'gleiter') { const B = V.body, a = A.an, f = clamp(v / 10, 0, 1), g = id === 'gleiter' ? 1.6 : 1; if (id === 'buggy') B.position.y = Math.sin(T * 22) * 0.01 + Math.sin(T * 9) * 0.03 * f; if (a) B.rotation.set(damp(B.rotation.x, clamp(-a.acc * 0.006, -0.09, 0.09) * g, 6, dt), 0, damp(B.rotation.z, clamp(a.turn * 0.03, -0.08, 0.08) * -g, 6, dt)); } }
    P.position.copy(A.pos); if (sit) { const S = SITZ[id]; _p.set(...S).applyQuaternion(V.quaternion); P.position.copy(V.position).add(_p); P.quaternion.copy(V.quaternion); } else P.rotation.set(0, A.yaw, 0);
    animOle(A, dt, T, { fill: A === this ? clamp(this.bagN / this.v.cap, 0, 1) : A.fill, titel: this.mode === 'title' });
    if (v > 4 && Math.random() < dt * v * (id ? 1.6 : 0.8)) { const h = height(A.pos.x, A.pos.z), wet = h < this.level + 0.1; this.puff(A.pos.x - Math.sin(A.yaw) * (id ? 1.6 : 0.3) + (Math.random() - 0.5), Math.max(h, this.level) + 0.12, A.pos.z - Math.cos(A.yaw) * (id ? 1.6 : 0.3) + (Math.random() - 0.5), 1, wet ? '#eafaff' : REGIONS[Math.max(0, A.region)].sand, id ? 1.3 : 0.75); }
  }

  // ---- Gebäude, Möwen, Krebse, Mondseil
  initProps() {
    this.props = []; const P = PLACES, geo = new Map(), add = (f, x, z, rot = 0, y = 0, s = 1, key) => { let g = key && geo.get(key); if (!g) { g = f(); if (key) geo.set(key, g); } const m = new THREE.Mesh(g, clay()); m.position.set(x, height(x, z) + y, z); m.rotation.y = rot; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; scene.add(m); this.props.push([m, f, key]); return m; };
    this.tower = add(M.lighthouse, P.turm.x, P.turm.z, 0.5); add(M.market, P.markt.x, P.markt.z, 0); const wk = add(M.workshop, P.werkstatt.x, P.werkstatt.z, P.werkstatt.rot); add(M.garage, P.garage.x, P.garage.z, P.garage.rot); add(M.winchBase, P.winde.x, P.winde.z, 0.6);
    this.drum = add(M.winchDrum, P.winde.x, P.winde.z, 0.6, 2.25); this.drum.rotation.order = 'YXZ';
    this.topY = this.tower.position.y + 17.5; this.beam = new THREE.Mesh(M.beamGeo(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { n: U.night }, vertexShader: 'varying float z;varying vec3 nn,vv;void main(){z=position.z;vec4 p=modelViewMatrix*vec4(position,1.);nn=normalize(normalMatrix*normal);vv=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float n;varying float z;varying vec3 nn,vv;void main(){float f=pow(abs(dot(normalize(nn),normalize(vv))),1.6);gl_FragColor=vec4(vec3(1.,.88,.6)*f*n*.4*(1.-smoothstep(0.,60.,abs(z))),1.);}' })); this.beam.position.set(P.turm.x, this.topY, P.turm.z); scene.add(this.beam);
    this.vane = add(M.vaneGeo, P.turm.x, P.turm.z, 0); this.vane.position.y = this.topY + 3.5;
    this.gears = M.workGears.map(([x, y, z, s], i) => { const m = add(M.signGear, P.werkstatt.x, P.werkstatt.z, 0, 0, s, 'zahn'); wk.add(m); m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.rotation.x = -0.41; m.zeit = i ? -1 : 1; return m; });
    // Rauch: Werkstatt und Häuschen am Leuchtturm
    wk.updateMatrixWorld(); this.tower.updateMatrixWorld(); this.kamin = [v3(1.87, 7.6, -0.95).applyMatrix4(wk.matrixWorld), v3(-5.6, 6.5, -0.25).applyMatrix4(this.tower.matrixWorld)]; this.rauch = 0;
    [[34, -14, -0.9, M.C.coral], [38, -9, -1.2, M.C.blue], [40.5, -3.5, -1.5, M.C.yellow], [-6, 34, 2.7, M.C.teal], [0, 37, 3.1, M.C.coral]].forEach(([x, z, r, c]) => add(() => M.strandkorb(c), x, z, r, 0, 1, 'korb' + c)); for (const [x, z, r, c, s] of [[-26, -20, 0.7, M.C.blue, 1.5], [-31, -14, 1.2, M.C.coral, 1.2], [46, 14, -0.6, M.C.yellow, 1.35], [-14, -140, 0.4, M.C.teal, 1.6], [38, -120, 2.1, M.C.coral, 1.4], [-34, -165, 1.2, M.C.blue, 1.7]]) { const b = add(() => M.boatGeo(c), x, z, r, -0.1, s, 'boot' + c); b.rotation.z = 0.2; }
    for (const [x, z, r] of [[6, -10, 0], [24, -9, 2.6], [20, 14, 3.6], [-6, 8, 0], [-2, 24, 1]]) add(M.lampGeo, x, z, r, 0, 1, 'lampe'); this.flags = add(() => M.flagsGeo(14, 17), 15, -10.8, 0, 5.2);
    this.pier = add(M.pierGeo, 44, -20, 1.9); this.pier.position.y = 1.5;
    // Seil zum Mond mit Laternen
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1), new THREE.MeshBasicMaterial({ color: '#c98f55', fog: false }), 40); this.rope.frustumCulled = false; scene.add(this.rope); this.lan = new THREE.InstancedMesh(M.lampionGeo(), clay(), 24); this.lan.frustumCulled = false; scene.add(this.lan);
    this.finds = new THREE.InstancedMesh(M.findGeo(), clay(), FINDS.length); this.finds.castShadow = true; this.finds.frustumCulled = false; scene.add(this.finds); this.findT = 0;
  }
  tickProps(T) { // Wetterfisch, Zahnräder, Wimpel und Rauch
    this.vane.rotation.y = 0.6 + Math.sin(T * 0.31) * 0.7 + Math.sin(T * 0.83) * 0.25; for (const g of this.gears) g.rotation.z = T * 0.35 * g.zeit; this.flags.rotation.x = Math.sin(T * 1.3) * 0.12 + Math.sin(T * 2.9) * 0.05;
    this.rauch -= this.dt; if (this.rauch < 0) { this.rauch = 0.26; for (const k of this.kamin) if (this.puffs.length < 200 && Math.hypot(k.x - camera.position.x, k.z - camera.position.z) < 130) this.puffs.push({ x: k.x, y: k.y, z: k.z, vx: 0.5 + Math.random() * 0.5, vy: 2.7 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.4, t: 0, d: 1.9 + Math.random() * 0.7, s: 0.22 + Math.random() * 0.2, c: U.night.value > 0.5 ? '#c9c6e6' : '#fff4e4' }); }
  }
  setFein() { // Stufe 0 bekommt sparsame Modelle, alles darüber die feinen
    const f = quality.level ? 2 : 0; if (f === (this.feinL ??= M.detail())) return; this.feinL = f; M.detail(f); const neu = (m, g) => { m.geometry.dispose(); m.geometry = g; }, geo = new Map();
    this.im.forEach((m, i) => neu(m, i === this.PARCEL ? M.parcelGeo() : M.itemGeo[ITEMS[i].id]())); this.bm.forEach(b => neu(b[1], b[0] ? M.beltCurveFrame(b[0]) : M.beltFrame())); neu(this.finds, M.findGeo()); neu(this.lan, M.lampionGeo()); for (const r of this.ramps) neu(r.obj, geo.get('rampe') || (geo.set('rampe', M.rampGeo()), geo.get('rampe')));
    for (const [m, fn, key] of this.props) { let g = key && geo.get(key); if (!g) { g = fn(); if (key) geo.set(key, g); } neu(m, g); }
    for (const m of [this.pier, this.vane, this.finds, ...this.gears, ...this.ramps.map(r => r.obj)]) m.castShadow = f > 0;
    this.mg = {}; for (const t of this.list) if (t.obj) { this.mg[t.kind] ||= [M.machineGeo[t.kind](), M.machineMove[t.kind]?.()]; neu(t.obj.children[0], this.mg[t.kind][0]); if (t.mv) neu(t.mv, this.mg[t.kind][1]); if (t.zr) neu(t.zr, this.mg.zr ||= M.gearGeo()); }
  }
  initAmbient() { this.tiere = tiere(); }
  tickAmbient(dt) { this.tiere(this, dt); }
  tickMoon() {
    const k = this.moonT / 5, k2 = clamp((this.moonT - 5) / (LETZTES - 5), 0, 1); let el = lerp(0.34, 0.27, Math.min(k, 1)) + 0.05 * k2, az = 0.16; const d = 900, r = lerp(62, 200, ease(clamp(k, 0, 1))) + 150 * k2; const ti = this.mode === 'title', f = ti ? 145 / r : 1; if (ti) { el = 0.13; az = camera.aspect < 0.8 ? 0.3 : 0.2; } if (this.cine && !this.cine.tor) { const q = this.cine, R = REGIONS[q.r], b = smooth(0, 1.4, q.t) * smooth(11, 9, q.t); az = lerp(az, Math.atan2(R.x - PLACES.turm.x, PLACES.turm.z - R.z) + 0.16, b); el = lerp(el, 0.07, b); } moon.position.set(camera.position.x + Math.sin(az) * Math.cos(el) * d, camera.position.y * 0.5 + 20 + Math.sin(el) * d, camera.position.z - Math.cos(az) * Math.cos(el) * d); moon.scale.setScalar(r * f); moon.ball.rotation.set(0.15, 2.4 + Math.sin(this.time * 0.05) * 0.15 + k, 0.1);
    const A = _n.set(PLACES.turm.x, this.topY + 2.8, PLACES.turm.z).clone(), Bq = moon.position.clone().add(v3(0, -r * f * 0.93, r * 0.2)), n = 40, pt = t => { const u = Math.pow(t, 2.2); const p = v3().lerpVectors(A, Bq, u); p.y += -Math.sin(u * Math.PI) * 60 - Math.sin(Math.min(1, u * 8) * Math.PI) * 2 + Math.sin(this.time * 0.8 + t * 9) * 0.5 * t; if (!ti) { const b = p.y - this.level - 9; p.y += (Math.sqrt(b * b + 60) - b) / 2; } return p; }; // hängt durch, taucht aber nie ins Meer
    const vis = this.mode !== 'play' || Math.hypot(this.pos.x - A.x, this.pos.z - A.z) < 95; this.rope.visible = this.lan.visible = vis;
    let a = pt(0); for (let i = 0; vis && i < n; i++) { const b = pt((i + 1) / n), L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5), th = 0.08 + Math.max(0, mid.distanceTo(camera.position) - 60) * 0.0011; _q.setFromUnitVectors(UPV, _p.copy(b).sub(a).normalize()); this.rope.setMatrixAt(i, _m.compose(mid, _q, _s.set(th, L, th))); if (i < 24) { const s = 0.42 + Math.max(0, mid.distanceTo(camera.position) - 80) * 0.0042; this.lan.setMatrixAt(i, _m.compose(mid.clone().add(v3(0, -s * 1.5, 0)), _q.identity(), _s.setScalar(s))); } a = b; } this.rope.instanceMatrix.needsUpdate = this.lan.instanceMatrix.needsUpdate = true;
    this.beam.rotation.y = this.time * 0.5; this.beam.visible = U.night.value > 0.15;
  }
  puff(x, y, z, n, c, s = 1) { for (let i = 0; i < n && this.puffs.length < 260; i++) this.puffs.push({ x, y, z, vx: (Math.random() - 0.5) * 2.4 * s, vy: 1 + Math.random() * 2 * s, vz: (Math.random() - 0.5) * 2.4 * s, t: 0, d: 0.45 + Math.random() * 0.45, s: (0.1 + Math.random() * 0.14) * s, c }); }
  burst(p, n, c) { this.puff(p.x, p.y + 1.2, p.z, n, c, 2.2); }

  // ---- Ziele
  questInfo() { const q = QUESTS[this.s.quest]; if (!q) return null; const [a, b] = q.c(this.s, this); return { q, a: Math.min(a, b), b, done: a >= b }; }
  target() { const q = QUESTS[this.s.quest]; if (this.bagN >= this.v.cap) return PLACES.markt; if (!q || !q.at) return null; const kiste = this.bedarf() && this.kisten[this.s.tor]; if (q.at === 'tor' || (q.at === 'winde' && this.s.moon > this.s.tor)) return kiste || null; if (q.at === 'rampe') return this.ramps[2]; if (q.at === 'spot') return SPOTS.filter(s => s.region <= this.s.tor).sort((a, b) => Math.hypot(a.x - this.pos.x, a.z - this.pos.z) - Math.hypot(b.x - this.pos.x, b.z - this.pos.z))[0]; if (q.at === 'winde' && this.s.money < this.moonCost()) return null; if (q.at === 'werkstatt' && this.s.money < TOOLS[1].cost) return null; return PLACES[q.at]; }

  // ---- Hauptschritt
  step(dt) {
    this.dt = dt; this.time += dt; U.time.value += dt; const s = this.s, playing = this.mode === 'play';
    if (this.mode !== 'title') s.playtime += dt;
    if (playing) { this.movePlayer(dt); this.interact(dt); if (!this.guest && this.mode === 'play' && this.bedarf() && !Object.keys(this.bedarf()).some(t => this.fehlt(t))) this.oeffne(); }
    this.tickTiles(dt); if (this.guest) return; this.deadScan(); this.tickSurge(dt);
    const I = this.inc; I.t += dt; if (I.t >= 1) { I.ema = lerp(I.ema, I.acc / I.t, 0.05); I.bema = lerp(I.bema, I.belt / I.t, 0.06); I.acc = I.belt = I.t = 0; const q = this.questInfo(); if (q?.done && playing) { s.money += q.q.reward; this.emit('q', s.quest); this.questDone(s.quest); } }
  }
  questDone(i) { this.s.quest = i + 1; play.quest(); hooks.quest(QUESTS[i]); hooks.refresh(); }
  deadScan() { this.di = ((this.di || 0) + 1) % 24; const n = this.dead.length; if (!n) return; for (let i = this.di; i < this.dead.length; i += 24) if (this.dead[i][0] < this.time) { const it = this.dead[i][1]; this.dead[i] = this.dead[this.dead.length - 1]; this.dead.pop(); this.spawn(it); } }
  interact(dt) {
    const p = this.pos, T = this.time; this.collecting = this.collectAt(p.x, p.z, this.v.radius, this.v.power, dt) > 0 && this.bagN < this.v.cap;
    const r = this.gebiet(p.x, p.z); if (r !== this.region) { this.region = r; const o = this.s.orte; if (!o.includes(r)) { o.push(r); hooks.region(REGIONS[r]); } } // Name nur beim ersten Betreten
    let near = null; for (const k in PLACES) if (PLACES[k].r && Math.hypot(p.x - PLACES[k].x, p.z - PLACES[k].z) < PLACES[k].r + 2) near = k; if (near !== this.near) { this.near = near; hooks.refresh(); }
    if (near === 'markt' && this.bagN) { let a = 0, n = 0; const out = {}; this.drain(Math.max(1, Math.ceil(this.v.cap * 1.1 * dt)), (t, c) => { a += this.price(t) * c; n += c; out[t] = (out[t] || 0) + c; if (this.fly.length < 160 && Math.random() < 0.5) this.fly.push({ t, a: v3(p.x, p.y + 1.8, p.z), b: v3(PLACES.markt.x + (Math.random() - 0.5) * 4, height(PLACES.markt.x, PLACES.markt.z) + 1.7, PLACES.markt.z + 1), k: 0, d: 0.4, y: 2.5 }); }); this.earn(a); this.s.stat.sold += n; if (this.guest) this.net.cmd(['sell', out]); this.sellSum = (this.sellSum || 0) + a; if (T > (this.sellT || 0) || !this.bagN) { this.sellT = T + 0.28; hooks.float('+' + fmt(this.sellSum), p.x, p.y + 3.2, p.z); this.sellSum = 0; play.coin(); this.puff(p.x, p.y + 1.5, p.z, 3, '#ffcf4a', 1.4); } }
    { const t = this.kisten[this.s.tor]; if (t && this.bagN && this.bedarf() && Math.hypot(t.x - p.x, t.z - p.z) < 5) { // Ware fürs Tor abgeben, der Rest bleibt im Rucksack
      let left = Math.max(1, Math.ceil(this.v.cap * 1.1 * dt)), n = 0; const out = {}; for (const k in this.s.bag) { const c = Math.min(this.s.bag[k], this.fehlt(k), left); if (c <= 0) continue; this.s.bag[k] -= c; if (!this.s.bag[k]) delete this.s.bag[k]; this.bagN -= c; left -= c; n += c; out[k] = c; this.liefere(k, c); if (this.fly.length < 160) this.fly.push({ t: +k, a: v3(p.x, p.y + 1.8, p.z), b: v3(t.x, t.y + 1.5, t.z), k: 0, d: 0.4, y: 2.5 }); }
      if (n) { t.kick = 1; if (this.guest) this.net.cmd(['tor', out]); this.torSum = (this.torSum || 0) + n; if (T > (this.torF || 0)) { this.torF = T + 0.28; hooks.float('+' + fmt(this.torSum), t.x, t.y + 3, t.z); this.torSum = 0; play.place(); } }
    } }
    if (this.bagN && !this.build) for (const t of this.list) if (t.kind === 'hopper' && Math.hypot(t.x - p.x, t.z - p.z) < 2.8) { const out = {}; this.drain(Math.max(1, Math.ceil(this.v.cap * 1.1 * dt)), (k, c) => { out[k] = (out[k] || 0) + c; if (!this.guest) t.buf[k] = (t.buf[k] || 0) + c; if (this.fly.length < 160 && Math.random() < 0.5) this.fly.push({ t: k, a: v3(p.x, p.y + 1.8, p.z), b: v3(t.x, t.y + 2, t.z), k: 0, d: 0.35, y: 2 }); }); if (this.guest) this.net.cmd(['hop', t.cx, t.cz, out]); else this.emit('h', t.cx, t.cz, out); play.place(); break; }
    let dig = -1; FIND_POS.forEach((f, i) => { if (FINDS[i].r <= this.s.tor && !this.s.finds.includes(i) && Math.hypot(f.x - p.x, f.z - p.z) < 3.4) dig = i; }); if (dig >= 0) { this.findT += dt; if (Math.random() < 0.3) this.puff(FIND_POS[dig].x, height(FIND_POS[dig].x, FIND_POS[dig].z) + 0.5, FIND_POS[dig].z, 1, '#ffe08a', 1.2); if (this.findT > 1.1) { this.findT = 0; if (this.guest) this.net.cmd(['find', dig]); else this.addFind(dig, 0); } } else this.findT = 0;
  }
  addFind(i, slot) { if (this.s.finds.includes(i)) return; this.s.finds.push(i); this.calc(); this.emit('f', i, slot); if (slot === this.slot) this.burst(this.pos, 26, '#ffd24d'); play.quest(); hooks.find?.(FINDS[i]); hooks.refresh(); }
  tickSurge(dt) { // Springflut: Goldmuscheln für kurze Zeit
    const S = this.surge; if (this.guest || this.mode !== 'play' || this.s.playtime < 150) return; if (S.t > 0) { S.t -= dt; if (S.t <= 0) { this.endGold(); this.emit('gx'); S.next = 210 + Math.random() * 120; } return; } S.next -= dt; if (S.next > 0) return; S.t = 40; const out = [];
    for (const A of [this, ...this.peers.values()]) for (let i = 0, n = 0; i < 90 && n < 24; i++) { const a = Math.random() * TAU, d = 7 + Math.random() * 26, x = r2(A.pos.x + Math.cos(a) * d), z = r2(A.pos.z + Math.sin(a) * d); if (height(x, z) < this.level + 0.2 || gesperrt(x, z, this.s.tor) || this.tileAt(x, z) || obstacles.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < o.r * o.r)) continue; out.push([++this.gid, x, z]); n++; }
    this.startGold(out); this.emit('gold', out);
  }
  startGold(l) { l.forEach(a => this.addGold(a)); play.quest(); hooks.toast(tx('Springflut'), tx('Goldmuscheln! Sie bleiben nur 40 Sekunden liegen.'), 'gold'); }
  endGold() { for (const b of this.bonus) this.unlist(b); this.bonus = []; }

  tickPeers(dt) { // Mitspieler: Position kommt zwölfmal pro Sekunde, dazwischen wird weitergerechnet
    for (const A of this.peers.values()) {
      A.to.x += A.vel.x * dt; A.to.z += A.vel.z * dt; const d = Math.hypot(A.to.x - A.pos.x, A.to.z - A.pos.z); if (d > 30) A.pos.set(A.to.x, height(A.to.x, A.to.z), A.to.z); else { A.pos.x = damp(A.pos.x, A.to.x, 12, dt); A.pos.z = damp(A.pos.z, A.to.z, 12, dt); }
      A.pos.y = damp(A.pos.y, this.groundY(A.pos.x, A.pos.z, A.vehicle), 16, dt); A.yaw = angDamp(A.yaw, A.toYaw, 12, dt); A.moving = Math.hypot(A.vel.x, A.vel.z); A.idle = A.moving < 0.5 ? A.idle + dt : 0; A.region = regionAt(A.pos.x, A.pos.z);
      for (const k in A.vg) A.vg[k].visible = k === A.vehicle; this.animPlayer(dt, A);
    }
  }
  addPeer(slot, name, fig = 'ole') { const h = this.peers.get(slot)?.pos || this.pos, A = { slot, name, figur: fig, pos: h.clone(), to: h.clone(), vel: v3(), yaw: 0, toYaw: 0, moving: 0, idle: 0, vehicle: null, collecting: false, fill: 0, region: 0 }; this.makeAvatar(A, slot); this.peers.set(slot, A); this.burst(A.pos, 18, COATS[slot][0]); return A; }
  dropPeer(slot) { const A = this.peers.get(slot); if (!A) return; this.dropAvatar(A); this.peers.delete(slot); }
  snapshot(slot) { // vollständiger Weltstand für einen neuen Gast
    const s = JSON.parse(JSON.stringify(this.serialize())), dry = height(this.pos.x, this.pos.z) > this.level - 0.5; s.bag = {}; s.pos = dry ? [this.pos.x, this.pos.z] : [4, 8];
    return { slot, s, items: this.items.map(packItem), bonus: this.bonus.map(b => [b.gid, b.x, b.z]), lanes: this.list.map(t => t.side ? [t.items.map(pack), t.side.map(pack)] : [t.items.map(pack)]) };
  }

  // ---- Zeichnen
  draw(dt) {
    const T = this.time, s = this.s, fx = this.pos.x, fz = this.pos.z; for (const m of this.im) m.count = 0; if (this.mode !== 'title') s.day = (s.day + dt / 540) % 1;
    const RR = [90, 115, 140, 170][quality.level], R2 = RR * RR, R1 = (RR - 22) ** 2, ce = camera.matrixWorld.elements, cx = -ce[8], cz = -ce[10], cl = Math.hypot(cx, cz) || 1, c0 = (camera.position.x * cx + camera.position.z * cz) / cl - 5; for (const it of this.items) { if (!it.on) continue; const d = (it.x - fx) ** 2 + (it.z - fz) ** 2; if (d > R2 || (it.x * cx + it.z * cz) / cl < c0) continue; const a = clamp((T - it.born) * 2.5, 0, 1), e = smooth(R2, R1, d); it.wob = Math.max(0, it.wob - dt * 5); this.put(it.t, it.x, it.y + it.wob * 0.12, it.z, it.yaw + Math.sin(T * 40) * it.wob * 0.14, (a < 1 ? a * (1 + Math.sin(a * Math.PI) * 0.4) : 1) * e); }
    for (const it of this.bonus) this.put(GOLD, it.x, it.y + 0.3 + Math.sin(T * 3 + it.x) * 0.15, it.z, T * 2 + it.x, 1.15);
    this.fly = this.fly.filter(f => { f.k += dt / f.d; if (f.k >= 1) return false; const k = f.k, e = k * k, b = f.b || _n.set(this.pos.x, this.pos.y + (SITZ[this.vehicle]?.[1] > 1.5 ? 3 : 1.3), this.pos.z); this.put(f.t, lerp(f.a.x, b.x, e), lerp(f.a.y, b.y, e) + Math.sin(k * Math.PI) * f.y, lerp(f.a.z, b.z, e), T * 9, 1 - k * 0.55, T * 6); return true; });
    this.drawTiles(); for (const m of this.im) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
    if (this.beltDirty || this.pos.distanceToSquared(this.bpos) > 900) this.rebuildBelts(); this.beltTex.offset.y = -(this.time * this.v.belt) % 1;
    let n = 0; this.puffs = this.puffs.filter(p => { p.t += dt / p.d; if (p.t >= 1) return false; p.vy -= dt * 3; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.puffM.setMatrixAt(n, _m.compose(_p.set(p.x, p.y, p.z), _q.identity(), _s.setScalar(p.s * Math.sin(Math.min(1, p.t * 1.4 + 0.2) * Math.PI)))); this.puffM.setColorAt(n++, _col.set(p.c)); return true; }); this.puffM.count = n; this.puffM.instanceMatrix.needsUpdate = true; this.puffM.instanceColor.needsUpdate = true;
    if (this.mode !== 'title' || true) this.animPlayer(dt); this.tickPeers(dt); FINDS.forEach((f, i) => { const on = f.r <= s.moon && !s.finds.includes(i), P = FIND_POS[i]; this.finds.setMatrixAt(i, _m.compose(_p.set(P.x, height(P.x, P.z), P.z), _q.setFromAxisAngle(UPV, i), _s.setScalar(on ? 1.15 + Math.sin(T * 3 + i) * 0.06 : 0))); if (on && Math.random() < dt * 2.4 && Math.hypot(P.x - fx, P.z - fz) < 90) this.puff(P.x + (Math.random() - 0.5), height(P.x, P.z) + 0.8, P.z + (Math.random() - 0.5), 1, '#ffe27a', 1.1); }); this.finds.instanceMatrix.needsUpdate = true;
    this.tickAmbient(dt); this.tickCamera(dt); this.tickMoon(); this.tore.tick(dt, s.tor, this.level, this.cine?.tor ? { r: this.cine.tor, k: clamp((this.cine.t - 1.5) / 3.6, 0, 1) } : null); this.kisten.forEach((t, i) => { t.kick = Math.max(0, t.kick - dt * 4); this.tore.kisten[i].scale.set(1 + t.kick * 0.06, 1 - t.kick * 0.08, 1 + t.kick * 0.06); });
    const t = this.mode === 'play' && !this.build ? this.target() : null; this.arrow.visible = !!t && Math.hypot(t.x - fx, t.z - fz) > 6; if (t) { this.arrow.position.set(t.x, height(t.x, t.z) + (t.solid > 2 ? 7.5 : 4.2) + Math.sin(T * 3.4) * 0.45, t.z); this.arrow.rotation.y = T * 1.6; }
    const far = this.mode !== 'play'; U.fogR.value.set(damp(U.fogR.value.x, far ? 150 : 75, 2, dt), damp(U.fogR.value.y, far ? 760 : 330, 2, dt)); this.tint.lerp(_col.set(REGIONS[Math.max(0, this.region)].fog), 1 - Math.exp(-1.2 * dt)); U.grid.value = damp(U.grid.value, this.build ? 1 : 0, 8, dt); U.focus.value.copy(this.pos); U.ring.value.set(this.pos.x, this.pos.z, this.v.radius, damp(U.ring.value.w, this.mode === 'play' && !this.build ? (this.collecting ? 0.75 : 0.32) : 0, 8, dt)); finalPass.uniforms.tilt.value = damp(finalPass.uniforms.tilt.value, this.mode === 'play' && !this.build && this.cam.e < 0.3 ? 1 : this.cam.e > 0.3 ? 0 : 0.15, 4, dt);
    water.position.y = this.level + Math.sin(T * 0.45) * 0.05; U.level.value = this.level; setDay(this.mode === 'title' ? 0.6 : s.day, this.cam.e > 0.5 && this.mode === 'play' ? _p.set(this.pos.x - Math.sin(this.cam.yaw) * 22, this.pos.y, this.pos.z - Math.cos(this.cam.yaw) * 22) : this.mode === 'play' ? this.pos : this.cam.look, this.tint); tickSky(this.pos); tickLuft(dt, this.pos, this.region, this.mode === 'play');
  }
  // Umsehen für Maus, Finger und Controller: von außen kreist die Kamera, in der Egoperspektive dreht sich der Kopf
  schau(dx, dy) { const c = this.cam; c.yaw -= dx; if (this.imKopf()) c.hoch = clamp(c.hoch - dy, -1.25, 1.2); else c.pitch = clamp(c.pitch + dy, 0.2, 1.25); }
  imKopf() { return this.cam.ego && !this.build && this.mode === 'play'; }
  sicht(an = !this.cam.ego) { const c = this.cam; if (c.ego === an) return; c.ego = an; if (an) { c.hoch = -0.05; if (!this.vehicle && this.moving < 0.5) c.yaw = this.yaw + Math.PI; } else c.dist = Math.max(c.dist, 26); }
  tickCamera(dt) {
    const c = this.cam, portrait = camera.aspect < 0.8;
    // e: 0 von außen, 1 durch die Augen. Zum Bauen und in Kamerafahrten geht es von selbst nach außen
    c.e = clamp(c.e + dt * (this.imKopf() ? 2.2 : -2.6), 0, 1); const E = ease(c.e), fov = lerp(camera.aspect < 1 ? 50 : 36, camera.aspect < 1 ? 74 : 64, E), nah = c.e > 0 ? 0.12 : 1; if (Math.abs(camera.fov - fov) > 0.01 || camera.near !== nah) { camera.fov = fov; camera.near = nah; camera.updateProjectionMatrix(); }
    U.ego.value = c.e > 0.5 ? 1 : 0; this.pl.visible = c.e < 0.72; if (this.mode !== 'play') this.hand.visible = false;
    if (this.mode === 'title') { const a = Math.sin(this.time * 0.07); camera.position.set(-50 + a * 1.5, height(-46, 46) + 5.6, 63); const y = 0.2 + (portrait ? 0.14 : 0) + a * 0.012; camera.lookAt(camera.position.x + Math.sin(y) * 50, camera.position.y + (portrait ? 7 : 7.4), camera.position.z - Math.cos(y) * 50); c.look.set(0, 2, 0); return; }
    if (this.mode === 'cine' && this.cine.tor) { // das Tor geht auf: vor dem Tor heranfahren, danach zurück zu Ole
      const q = this.cine, T = q.T; q.t += dt; const t = q.t, e = ease(clamp(t / 1.6, 0, 1)); _p.lerpVectors(q.a, q.b, smooth(1.2, 6.2, t)); _p.y = Math.max(_p.y, height(_p.x, _p.z) + 3); camera.position.lerpVectors(q.p0, _p, e); c.look.lerpVectors(q.l0, _n.set(T.x + T.nx * smooth(3, 6, t) * 6, T.y + 4.6, T.z + T.nz * smooth(3, 6, t) * 6), e); camera.lookAt(c.look);
      const sh = smooth(1.5, 2, t) * smooth(5.2, 4.4, t) * 0.08; camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh; if (t > 1.5 && t < 5.2 && Math.random() < dt * 14) { const a = (Math.random() - 0.5) * 12; this.puff(T.x + T.nz * a, T.y + 0.4, T.z - T.nx * a, 2, ['', '#dff6ff', '#ffd2e4', '#cfe8a0', '#e8cfae', '#9fefff', '#fff0f4', '#ffb27a', '#e6f6ff', '#f2dcae', '#dbe8ee', '#dcd6ff'][q.tor], 2); }
      if (t > 4.4 && !q.said) { q.said = true; play.quest(); hooks.region({ name: TORE[q.tor].auf, sub: TORE[q.tor].sub }, true); } if (t > 7) { this.mode = 'play'; this.cine = null; this.camSnap = 0.01; hooks.cine(false); hooks.refresh(); } return;
    }
    if (this.mode === 'cine') {
      const q = this.cine; q.t += dt; const R = REGIONS[q.r], t = q.t, X = PLACES.turm.x, Z = PLACES.turm.z, dx = R.x - X, dz = R.z - Z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; const m = smooth(1.6, 7.4, t), weit = q.r > 5; this.level = lerp(q.from, q.to, m); this.moonT = q.r - 1 + ease(clamp((t - 1) / 5.5, 0, 1)); this.drum.rotation.x += dt * smooth(0.8, 2, t) * smooth(7.6, 6.4, t) * 7;
      const out = smooth(6.6, 9.6, t), px = X - ux * 34 + ux * out * l * 0.62 - uz * 10, pz = Z - uz * 34 + uz * out * l * 0.62 + ux * 10, py = lerp(this.topY + 11, R.level + 46, out); const into = ease(clamp(t / 1.7, 0, 1)); _p.set(px, py, pz); camera.position.lerpVectors(q.p0, _p, into); const look = v3(X + ux * 200, this.topY - 1, Z + uz * 200).lerp(v3(R.x, R.h, R.z), out); c.look.lerpVectors(q.l0, look, into);
      if (weit && t > 6.9) { const a = smooth(6.9, 11.5, t) * 0.5 - 0.25, D = R.r * (1.25 - 0.3 * smooth(6.9, 11, t)), bx = -ux * Math.cos(a) + uz * Math.sin(a), bz = -uz * Math.cos(a) - ux * Math.sin(a); camera.position.set(R.x + bx * D, 0, R.z + bz * D); camera.position.y = Math.max(R.level + 44, height(camera.position.x, camera.position.z) + 16); c.look.set(R.x - ux * 20, R.h + 4, R.z - uz * 20); } // ferne Gebiete: Schnitt statt endlosem Flug
      camera.lookAt(c.look); const sh = smooth(1, 2, t) * smooth(7, 6, t) * 0.12; camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
      if (t > 6.8 && !q.said) { q.said = true; hooks.region(R, true); } if (t > 11) { this.level = q.to; this.moonT = q.r; this.mode = 'play'; this.cine = null; this.camSnap = 0.01; hooks.cine(false); hooks.refresh(); } return;
    }
    const v = this.vehicle ? { wagen: 1.05, buggy: 1.22, gleiter: 1.32, krabbler: 1.5, schnecke: 1.65, luftwal: 1.65 }[this.vehicle] : 1, dist = (this.build ? Math.max(c.dist * 1.2, 48) : c.dist * v) * (portrait ? 0.92 : 1), pitch = this.build ? Math.max(c.pitch, 1.0) : c.pitch; this.camSnap = Math.min(1, (this.camSnap ?? 0.01) + dt * 0.7); const k = lerp(1.2, 7, this.camSnap);
    c.d = damp(c.d ?? dist, dist, 4, dt); c.p = damp(c.p ?? pitch, pitch, 5, dt); _p.set(this.pos.x + this.vel.x * 0.28, this.pos.y + 1.4, this.pos.z + this.vel.z * 0.28); c.look.x = damp(c.look.x, _p.x, k, dt); c.look.y = damp(c.look.y, _p.y, k * 0.7, dt); c.look.z = damp(c.look.z, _p.z, k, dt);
    _n.set(c.look.x + Math.sin(c.yaw) * Math.cos(c.p) * c.d, c.look.y + Math.sin(c.p) * c.d, c.look.z + Math.cos(c.yaw) * Math.cos(c.p) * c.d); _n.y = Math.max(_n.y, height(_n.x, _n.z) + 1.5, this.level + 1.2); if (this.camSnap < 0.9) { camera.position.lerp(_n, 1 - Math.exp(-4 * dt)); } else camera.position.copy(_n); camera.lookAt(c.look);
    if (E > 0) {
      const v = this.moving, fuss = !this.vehicle || this.vehicle === 'wagen'; c.geh += dt * Math.min(11, 3 + v * 0.62) * (v > 0.5 && fuss ? 1 : 0); const w = fuss ? clamp(v / 7, 0, 1) : 0; c.w = damp(c.w || 0, w, 6, dt);
      this.auge(_p); _p.y += Math.sin(c.geh * 2) * 0.045 * c.w + (fuss ? 0 : Math.sin(this.time * 17) * 0.006 * Math.min(1, v / 8)); _p.x += Math.cos(c.yaw) * Math.sin(c.geh) * 0.035 * c.w; _p.z -= Math.sin(c.yaw) * Math.sin(c.geh) * 0.035 * c.w;
      _p.y = Math.max(_p.y, height(_p.x, _p.z) + 0.5, this.level + 0.35); camera.position.lerp(_p, E); _q.setFromEuler(_eb.set(c.hoch, c.yaw, 0)); camera.quaternion.slerp(_q, E);
    }
    this.tickHand(dt);
  }
  auge(p) { const id = this.vehicle, V = id && id !== 'wagen' && this.vg[id]; if (V) return p.set(0, SITZ[id][1] + AUGE[id], SITZ[id][2] + 0.25).applyQuaternion(V.quaternion).add(V.position); return p.set(this.pos.x, this.pos.y + 1.95, this.pos.z); }
  pick(nx, ny) { // Bildschirm → Feld, Strahl gegen das Höhenfeld
    _n.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize(); if (_n.y > -0.02) return null; const p = camera.position.clone(); for (let i = 0; i < 400; i++) { const h = p.y - height(p.x, p.z); if (h < 0.05) break; p.addScaledVector(_n, Math.max(0.05, h * 0.55)); } return [Math.round(p.x / CELL), Math.round(p.z / CELL)];
  }
  serialize() { const s = this.s; s.tiles = this.list.map(t => t.buf ? [BUILD.indexOf(BD[t.kind]), t.cx, t.cz, t.dir, t.buf] : [BUILD.indexOf(BD[t.kind]), t.cx, t.cz, t.dir]); if (this.mode !== 'title') s.pos = [this.pos.x, this.pos.z]; s.beltIncome = this.inc.bema; s.last = Date.now(); return s; }
}
