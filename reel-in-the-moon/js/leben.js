// Lebendigkeit: Ole laufen, schauen, atmen lassen. Aller Zustand hängt an A (eigene Figur oder Mitspieler).
import * as THREE from 'three';
import * as M from './m-figuren.js';
import { camera, clay, quality, scene, U } from './gfx.js';
import { REGIONS } from './data.js';
import { height, regionAt } from './world.js';
import { clamp, damp, lerp, smooth, TAU } from './util.js';

const feder = () => ({ x: 0, v: 0 });
// Feder mit Dämpfung, in kleinen Schritten gerechnet
function zieh(s, ziel, k, d, dt) { const n = Math.min(12, Math.ceil(dt / 0.012)), h = Math.min(dt, 0.12) / n; for (let i = 0; i < n; i++) { s.v += (k * (ziel - s.x) - d * s.v) * h; s.x += s.v * h; } return s.x; }
const neu = () => ({ ph: 0, w: 0, v: 0, acc: 0, turn: 0, yaw: null, sit: 0, wag: 0, work: 0, y: feder(), hutX: feder(), hutZ: feder(), pack: feder(), becher: feder(), schal: feder(), dreh: [0, 1, 2, 3, 4].map(feder), kopfY: feder(), kopfX: feder(), kopfZ: feder(), lid: 0, blinzel: 1 + Math.random() * 2, gx: 0, gy: 0, zx: 0, zy: 0, gt: 0, ev: null, evT: 2 + Math.random() * 2, froh: 0 });
const winkel = d => { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const PAUSEN = [['umschauen', 2.6], ['kippen', 2.2], ['schnuppern', 1.8], ['strecken', 2.8], ['winken', 2.4], ['wippen', 1.6], ['umschauen', 3], ['kamera', 2.6]];

// Eigenheiten je Figur: lid Augen weiter offen (negativ) oder schläfriger, roll Watscheln, nick Kopfnicken im Schritt, schnabel Unterschnabel klappt, klappe Ohrklappen bleiben außen,
// ht/hr/hs Haltung der fünf Schwanzknochen im Stehen, Laufen, Sitzen, wedel Ausschlag
const OLE = { lid: 0, roll: 0, nick: 0, wedel: 1, ht: [-0.42, -0.02, 0.2, 0.32, 0.36], hr: [0.12, 0.06, 0.08, 0.12, 0.15], hs: [0.95, 0.25, 0.1, -0.35, -0.5] };
const ART = {
  ole: OLE,
  fine: { ...OLE, lid: 0.04, wedel: 1.15, ht: [-0.12, 0.14, 0.24, 0.26, 0.2], hr: [0.2, 0.05, 0.0, -0.05, -0.05], hs: [1.05, 0.2, 0.05, -0.2, -0.35] },
  pelle: { ...OLE, lid: -0.14, roll: 0.1, nick: 0.055, wedel: 0.8, schnabel: true, klappe: true, ht: [-0.16, 0.05, 0, 0, 0], hr: [0.02, 0.08, 0, 0, 0], hs: [0.7, 0.2, 0, 0, 0] },
  mika: { ...OLE, lid: 0.03, wedel: 0.85, ht: [0.02, 0.5, 0.62, 0.3, -0.75], hr: [0.3, 0.3, 0.25, 0.1, -0.35], hs: [1.05, 0.3, 0.1, -0.35, -0.7] },
  rosa: { ...OLE, ht: [-0.3, 0.05, 0.26, 0.36, 0.34], hs: [1.0, 0.2, 0.05, -0.3, -0.45] },
  knut: { ...OLE, lid: 0.1, roll: 0.07, wedel: 0.6, ht: [-0.38, 0.02, 0.14, 0.2, 0.15], hr: [0.05, 0.05, 0.08, 0.1, 0.1], hs: [1.05, 0.25, 0.1, -0.1, -0.2] },
};

export function animOle(A, dt, T, { fill, titel }) {
  const B = ART[A.figur] || OLE, n = A.an ||= neu(), o = A.o, id = A.vehicle, v = A.moving, sitzt = id && id !== 'wagen', R = b => b.rotation;
  dt = Math.min(dt, 0.1) || 1e-4;
  // Bewegung messen und weich nachführen
  if (n.yaw === null) n.yaw = A.yaw; const dreh = clamp(winkel(A.yaw - n.yaw) / dt, -9, 9); n.yaw = A.yaw; n.turn = damp(n.turn, dreh, 10, dt); n.acc = damp(n.acc, clamp((v - n.v) / dt, -40, 40), 9, dt); n.v = v;
  const w = n.w = damp(n.w, sitzt ? 0 : clamp(v / 7, 0, 1.25), 12, dt), s = n.sit = damp(n.sit, sitzt ? 1 : 0, 10, dt), wg = n.wag = damp(n.wag, id === 'wagen' ? 1 : 0, 10, dt), wk = n.work = damp(n.work, A.collecting && !sitzt ? 1 : 0, 9, dt), ruh = 1 - Math.min(1, w * 1.4), st = 1 - s;
  n.ph += dt * Math.min(17, 5.5 + v * 1.05); const p = n.ph, S = Math.sin(p), Cc = Math.cos(p), S2 = S * S;
  const atem = Math.sin(T * 2.1 + A.slot * 1.7), hoch = S2 * 0.15 * w, fahr = clamp(v / 12, 0, 1) * s;

  // Neugierige Pausen
  let E = 0, ev = ''; if (n.ev) { n.ev.t += dt; const q = n.ev; ev = q.n; E = smooth(0, 0.35, q.t) * smooth(q.d, q.d - 0.4, q.t); if (q.t > q.d || v > 0.6) { n.ev = null; n.evT = 1.2 + Math.random() * 3; } }
  else if (A.idle > 1.2 && (n.evT -= dt) < 0) { const [k, d] = PAUSEN[Math.random() * PAUSEN.length | 0]; n.ev = { n: titel && k !== 'winken' ? 'umschauen' : k, d, t: 0, s: Math.random() < 0.5 ? -1 : 1 }; }
  const es = n.ev?.s || 1, et = n.ev?.t || 0, zurK = winkel(Math.atan2(camera.position.x - A.pos.x, camera.position.z - A.pos.z) - A.yaw), siehtK = Math.abs(zurK) < 1.7;

  // Blick: Augen springen, der Kopf folgt weich
  if ((n.gt -= dt) < 0) { n.gt = 0.5 + Math.random() * 2; const k = Math.random(); n.zx = k < 0.35 ? 0 : (Math.random() - 0.5) * 0.7; n.zy = k < 0.35 ? 0 : (Math.random() - 0.5) * 0.3; if (siehtK && ruh > 0.5 && Math.random() < 0.5) { n.zx = clamp(zurK * 0.45, -0.4, 0.4); n.zy = -0.16; } if (Math.random() < 0.35) n.blinzel = 0; }
  let ky = clamp(n.turn * 0.07, -0.4, 0.4) + n.zx * 0.35 * ruh, kx = -0.05 + atem * 0.012 * ruh, kz = -n.turn * 0.022, gx = n.zx, gy = n.zy, ohr = 0, braue = 0, zu = 0, armL = 0, armR = 0, wink = 0, streck = 0;
  if (ev === 'umschauen') { const a = Math.sin(et * 2.2) * es; ky += a * 0.75 * E; gx = lerp(gx, a * 0.35, E); braue = 0.5 * E; } else if (ev === 'kippen') { kz += es * 0.3 * E; kx -= 0.08 * E; ohr = 0.35 * E; braue = E; if (siehtK) ky += zurK * 0.55 * E; } else if (ev === 'schnuppern') { kx += (-0.22 + Math.sin(et * 24) * 0.045) * E; ohr = 0.2 * E; zu = 0.35 * E; } else if (ev === 'strecken') { streck = E; kx -= 0.3 * E; zu = E; ohr = -0.3 * E; } else if (ev === 'winken') { wink = E; if (siehtK) ky += zurK * 0.6 * E; kz += 0.14 * E; braue = 0.7 * E; } else if (ev === 'kamera') { if (siehtK) ky += zurK * 0.7 * E; kx -= 0.12 * E; braue = 0.6 * E; gx = lerp(gx, 0, E); }
  const wipp = ev === 'wippen' ? Math.abs(Math.sin(et * 7)) * E : 0; n.gx = damp(n.gx, gx, 22, dt); n.gy = damp(n.gy, gy, 22, dt); n.froh = damp(n.froh, A.collecting ? 1 : Math.max(w * 0.35, wink, wipp), 5, dt);

  // Rumpf: Gewicht im Schritt, Dehnen und Stauchen
  const lehn = 0.2 * w + clamp(n.acc * 0.012, -0.28, 0.28) * st + 0.12 * wg, y = n.y, Y = hoch + wipp * 0.12, stauch = 1 + (S2 - 0.55) * 0.13 * w + atem * 0.012 * ruh + streck * 0.07 + clamp((Y - zieh(y, Y, 420, 20, dt)) * 0.7, -0.06, 0.06) - 0.03 * wk;
  o.bd.position.y = Y; o.bd.scale.set(1 / Math.sqrt(stauch), stauch, 1 / Math.sqrt(stauch));
  R(o.hip).set(lehn * 0.6 + 0.1 * wk * ruh, S * 0.2 * w, -Cc * (0.055 + B.roll) * w - n.turn * 0.022 * w + Math.sin(T * 0.9) * 0.018 * ruh * st);
  R(o.brust).set(lehn * 0.4 + 0.16 * wk * ruh - 0.1 * streck + s * (0.04 + clamp(n.acc * -0.01, -0.12, 0.12)), -S * 0.36 * w + n.turn * 0.02, S * 0.03 * w - n.turn * 0.02 * s);
  // Beine
  const [sitz, knie] = id === 'gleiter' || id === 'luftwal' ? [-1.12, 1.0] : id === 'krabbler' || id === 'schnecke' ? [-1.2, 0.8] : [-1.42, 0.35], bein = (h, k, f, sd) => { const a = Math.sin(p + f), b = Math.cos(p + f); R(h).set(lerp(-a * 0.98 * w - 0.05 * w, sitz, s), 0, sd * (0.05 + 0.1 * s)); R(k).x = lerp(Math.max(0, b) * 1.15 * w + 0.12 * w, knie, s); h.position.y = h.userData.p.y + (hoch * 0.9 + Math.max(0, b) * 0.05 * w) * st + wipp * 0.05; h.position.z = 0.1 * s; };
  bein(o.ll, o.kl, 0, 1); bein(o.lr, o.kr, Math.PI, -1);
  R(o.sl).set(Math.min(0.25, R(o.ll).x * 0.62) - 0.05 * w, 0, 0.05 + 0.08 * w); R(o.sr).set(Math.min(0.25, R(o.lr).x * 0.62) - 0.05 * w, 0, -0.05 - 0.08 * w);
  // Arme: Lauf, Arbeit, Lenken, Ziehen
  const hack = Math.sin(T * 9.5), pose = { buggy: [-0.72, -0.42, 0.1], gleiter: [-0.85, -0.5, 0.16], krabbler: [-0.62, -0.95, 0.12], schnecke: [-0.62, -0.95, 0.12], luftwal: [-0.85, -0.5, 0.16] }[id] || [-0.7, -0.4, 0.1], lenk = clamp(n.turn * 0.09, -0.3, 0.3), zug = id === 'krabbler' ? Math.sin(T * (3 + v * 0.5)) * 0.1 : 0;
  R(o.al).set(lerp(lerp(S * 0.95 * w + 0.06, 0.62 + S * 0.05 * w, wg), pose[0] - lenk + zug, s) - streck * 2.7 - 0.55 * wk * ruh * (A.toolM ? 0.8 : 1 + hack * 0.5), 0, lerp(0.5 - 0.15 * w + atem * 0.02, pose[2], s) + 0.1 * wg + streck * 0.35);
  R(o.el).set(lerp(lerp(-0.28 - 0.85 * w - Math.max(0, -S) * 0.4 * w, -0.05, wg), pose[1], s) * (1 - streck * 0.7) - 0.45 * wk * ruh, 0, lerp(-0.2, -0.2, s));
  R(o.ar).set(lerp(-S * (A.toolM ? 0.5 : 0.95) * w - (A.toolM ? 0.25 : -0.06), pose[0] + lenk - zug, s) - streck * 2.7 + wk * st * (-0.5 + hack * 0.42) + wink * 0.3, wink * 0.35, -lerp(0.5 - 0.15 * w + atem * 0.02, pose[2], s) - streck * 0.35 - wink * 1.0);
  R(o.er).set(lerp(-0.3 - (A.toolM ? 0.35 : 0.85) * w - Math.max(0, S) * 0.3 * w, pose[1], s) * (1 - streck * 0.7) * (1 - wink), 0, lerp(0.2, 0.2, s) - wink * (1.1 + Math.sin(T * 11) * 0.4));
  if (A.toolM) { A.toolM.visible = !sitzt; const t = -1.0 - 0.3 * w + wk * (0.28 + hack * 0.3); R(A.toolM).set(clamp(t - R(o.ar).x - R(o.er).x - lehn, -2.4, 1.2), 0, 0.28); }
  // Kopf mit Nachlauf
  const hy = zieh(n.kopfY, clamp(ky, -1.15, 1.15), 90, 15, dt), hx = zieh(n.kopfX, kx - lehn * 0.85 + 0.12 * wk * ruh + 0.05 * s - S2 * 0.07 * w, 130, 17, dt), hz = zieh(n.kopfZ, kz, 70, 11, dt);
  R(o.head).set(hx, hy + S * 0.14 * w, hz + Cc * 0.03 * w); o.head.position.y = o.head.userData.p.y + streck * 0.03; if (B.nick) o.head.position.z = o.head.userData.p.z + Math.sin(p * 2) * B.nick * w; // Vogel: Kopf ruckt vor und zurück
  const ruck = clamp(y.x - Y, -0.09, 0.09); // Nachschwingen aus dem Auf und Ab
  R(o.hat).set(zieh(n.hutX, clamp(-n.acc * 0.007 - w * 0.05, -0.2, 0.16), 110, 9, dt) - ruck * 0.5, 0, zieh(n.hutZ, clamp(n.turn * 0.03, -0.16, 0.16) - hz * 0.25, 90, 8, dt)); o.hat.position.y = o.hat.userData.p.y + Math.max(-0.012, ruck * 0.55);
  R(o.krempe).x = -ruck * 3.2 - w * 0.12 + Math.sin(T * 13) * 0.03 * w;
  R(o.earL).set(0, -w * 0.35, ruck * 5 + ohr * 0.7 - w * 0.25); R(o.earR).set(0, w * 0.35, -ruck * 5 - ohr * 0.7 + w * 0.25);
  if (B.klappe) { const k = clamp(ruck * 3 + w * (0.22 + S2 * 0.2) + ohr * 0.5, 0, 0.7); R(o.earL).set(-w * 0.25, 0, k); R(o.earR).set(-w * 0.25, 0, -k); }
  // Gesicht
  n.blinzel += dt; if (n.blinzel > n.pause) { n.blinzel = 0; n.pause = 1.6 + Math.random() * 3.6; } n.pause ??= 2; const bl = Math.max(zu, n.blinzel < 0.17 ? Math.sin(n.blinzel / 0.17 * Math.PI) ** 0.6 : 0), auf = -1.0 + B.lid - braue * 0.1 - w * 0.05 + n.gy * 0.35;
  R(o.liL).x = R(o.liR).x = lerp(auf, 0.42, bl); R(o.luL).x = R(o.luR).x = lerp(0.86 - n.froh * 0.26, 0.4, bl);
  R(o.irL).set(n.gy, n.gx, 0); R(o.irR).set(n.gy, n.gx, 0);
  for (const [b, sd] of [[o.brL, 1], [o.brR, -1]]) { b.position.y = b.userData.p.y + 0.008 + braue * 0.035 * (ev === 'kippen' && sd === es ? 1.5 : 1) + n.froh * 0.012 - bl * 0.012 - ruck * 0.1; R(b).z = sd * (0.02 + braue * 0.1 + w * 0.06); }
  if (B.schnabel) R(o.mund).x = 0.05 + n.froh * 0.16 + (ev === 'strecken' ? E * 0.3 : 0); else o.mund.scale.set(1.04 + n.froh * 0.1, 0.95 + n.froh * 0.3 + (ev === 'strecken' ? E * 0.9 : 0), 1);
  // Schwanz: Welle läuft nach hinten, Kurven ziehen nach
  const wedel = (0.16 + n.froh * 0.2 + w * 0.12) * B.wedel, tp = T * (2.2 + n.froh * 4) + p * 0.35 * w, { ht, hr, hs } = B;
  for (let i = 0; i < 5; i++) { const b = o['t' + i], q = zieh(n.dreh[i], clamp(-n.turn * 0.06, -0.35, 0.35), 90 - i * 14, 9 - i, dt); R(b).set(lerp(lerp(ht[i], hr[i], Math.min(1, w)), hs[i], s) - ruck * (1 + i * 0.8) + Math.sin(T * 1.4 - i * 0.6) * 0.03, q + Math.sin(tp - i * 0.75) * wedel * (0.5 + i * 0.18) + (i ? 0 : s * 0.5), 0); }
  // Schal, Rucksack, Becher
  const wehen = zieh(n.schal, clamp(0.14 + v * 0.13 + n.acc * 0.006, 0, 1.45), 40, 7, dt), fl = 0.05 + Math.min(1, v * 0.12) * 0.3;
  R(o.s0).set(wehen * 0.8, 0, 0.32 - w * 0.1 - n.turn * 0.03); R(o.s1).set(wehen * 0.22 + Math.sin(T * 9) * fl, 0, Math.sin(T * 7) * fl * 0.6 - 0.12); R(o.s2).set(Math.sin(T * 9 - 1.1) * fl * 1.3, 0, Math.sin(T * 7 - 1) * fl); R(o.s3).set(Math.sin(T * 9 - 2.2) * fl * 1.6, 0, Math.sin(T * 7 - 2) * fl); R(o.sv).set(-0.06 + ruck * 1.5 - w * 0.2 + Math.sin(T * 8) * 0.1 * w, 0, Math.sin(T * 1.9) * 0.05 + S * 0.15 * w);
  const pk = zieh(n.pack, ruck, 160, 9, dt), f = 0.8 + 0.3 * fill; o.pack.scale.set(f * (1 + fill * 0.05), f, f * (1 + fill * 0.12)); o.pack.position.y = o.pack.userData.p.y + pk * 0.5; R(o.pack).set(-pk * 1.6 - 0.05 * w, S * 0.09 * w, Cc * 0.05 * w); R(o.becher).set(zieh(n.becher, pk * 6 + S * 0.35 * w, 60, 4, dt), 0, 0);
}

// Linker Flügel: gespiegelt, Umlaufsinn der Dreiecke mitgedreht
function spiegel(g) { g = g.clone(); for (const k in g.attributes) { const a = g.attributes[k].array, n = g.attributes[k].itemSize; if (k === 'position' || k === 'normal') for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) { const t = a[i + n + j]; a[i + n + j] = a[i + n * 2 + j]; a[i + n * 2 + j] = t; } } return g; }
// ---- Tiere: Möwen, Strandkrabben, Schmetterlinge (Bucht und Kelp, tags), Quallen (Leuchttiefe, nachts), springende Fische
const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Z = Math.random;
export function tiere() {
  const alle = [], mk = (f, n, schatten = true) => { const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), clay(), n); m.userData.f = f; m.frustumCulled = false; m.castShadow = schatten; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); alle.push(m); return m; };
  const NM = 9, NK = 26, NF = 16, NQ = 12, NS = 12; let stufe = -1;
  const mb = mk(M.gullGeo.body, NM), mw = [mk(M.gullGeo.wing, NM), mk(() => spiegel(M.gullGeo.wing()), NM)], km = mk(M.crabGeo, NK), fm = [mk(M.falterGeo, NF, false), mk(() => spiegel(M.falterGeo()), NF, false)], qm = mk(M.quallenGeo, NQ, false), sm = mk(M.fischGeo, NS, false);
  const moewen = Array.from({ length: NM }, (_, i) => ({ a: i * 0.7, r: 30 + (i * 7) % 26, h: 9 + (i * 5) % 6, s: 0.25 + (i % 4) * 0.05, ph: i * 1.3, sc: 0.95 + (i % 3) * 0.15 })), krabben = Array.from({ length: NK }, () => ({ x: 9999, z: 0, a: 0, t: 0, v: 0, l: 0, y: 0 }));
  const FARBE = ['#ff9a4a', '#ffd84a', '#7ec8ff', '#ff8fb8', '#ffffff', '#b79bff'].map(c => new THREE.Color(c)), falter = Array.from({ length: NF }, (_, i) => ({ x: 9999, z: 0, ph: i * 2.1, g: 0 })); falter.forEach((f, i) => { for (const m of fm) m.setColorAt(i, FARBE[i % 6]); });
  const quallen = Array.from({ length: NQ }, (_, i) => ({ x: 9999, z: 0, ph: i * 1.7, h: 3 + (i * 5) % 7 * 0.6, sc: 0.8 + (i * 3) % 5 * 0.22 })), schwarm = { x: 9999, z: 0, t: 0, a: 0, da: false };
  const suche = (G, r0, r1, ok, n = 6) => { for (let i = 0; i < n; i++) { const a = Z() * TAU, r = r0 + Z() * (r1 - r0), x = G.pos.x + Math.cos(a) * r, z = G.pos.z + Math.sin(a) * r; if (ok(x, z)) return [x, z]; } return null; };
  const weit = (G, o, d) => (o.x - G.pos.x) ** 2 + (o.z - G.pos.z) ** 2 > d * d, NULL = new THREE.Matrix4().makeScale(0, 0, 0);
  return (G, dt) => {
    if (stufe !== quality.level) { stufe = quality.level; for (const m of alle) m.geometry = m.userData.f(); const wenig = !stufe; km.count = wenig ? 12 : NK; for (const m of fm) m.visible = !wenig; }
    const T = G.time, nacht = U.night.value, P = G.pos, flut = G.level;
    moewen.forEach((g, i) => { // kreisen, gleiten, ab und zu ein paar kräftige Schläge
      const a = g.a + T * g.s, x = P.x * 0.85 + Math.cos(a) * g.r + 6, z = P.z * 0.85 + Math.sin(a) * g.r - 8, kr = smooth(-0.2, 0.5, Math.sin(T * 0.5 + g.ph)), sl = Math.sin(T * 6.5 + g.ph), y = Math.max(height(x, z), flut) + g.h + Math.sin(T * 0.6 + g.ph) * 1.2 - sl * 0.1 * kr;
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0.06 * Math.cos(T * 0.6 + g.ph), -a, -0.28 + 0.1 * Math.sin(T * 0.8 + g.ph))), _s.setScalar(g.sc)); mb.setMatrixAt(i, _m);
      const fl = sl * lerp(0.04, 0.62, kr) + 0.14; for (const s of [0, 1]) { mw[s].setMatrixAt(i, _w.makeRotationZ(s ? -fl : fl).premultiply(_m)); } });
    krabben.forEach((c, i) => { // seitwärts, neugierig, bei Ole wird gerannt
      const d = Math.hypot(c.x - P.x, c.z - P.z); if (d > 75) { const o = suche(G, 25, 70, (x, z) => height(x, z) > flut + 0.1, 1); if (o) [c.x, c.z] = o; }
      c.t -= dt; if (d < 5) { c.a = Math.atan2(c.z - P.z, c.x - P.x); c.v = 7; c.t = 0.6; } else if (c.t < 0) { c.t = 0.5 + Z() * 2.5; c.v = Z() < 0.5 ? 0 : 1.6 * (Z() < 0.5 ? -1 : 1); c.a += (Z() - 0.5) * 1.8; }
      const nx = c.x + Math.cos(c.a) * c.v * dt, nz = c.z + Math.sin(c.a) * c.v * dt; if (height(nx, nz) > flut - 0.3) { c.x = nx; c.z = nz; } else c.a += 2;
      c.l = damp(c.l, Math.min(1, Math.abs(c.v)), 10, dt); const st = 1 + Math.sin(T * 26 + i) * 0.09 * c.l + Math.sin(T * 2.4 + i) * 0.03, wink = (1 - c.l) * Math.max(0, Math.sin(T * 0.9 + i * 2.3) - 0.7);
      km.setMatrixAt(i, _m.compose(_p.set(c.x, height(c.x, c.z) + Math.abs(Math.sin(T * 13 + i)) * 0.05 * c.l, c.z), _q.setFromEuler(_e.set(-wink * 0.5, -c.a, Math.sin(T * 26 + i) * 0.08 * c.l + Math.sin(T * 14) * wink * 0.4)), _s.set(0.92 / Math.sqrt(st), 0.92 * st, 0.92 / Math.sqrt(st)))); });
    const wiese = (x, z) => { const r = regionAt(x, z); return (r === 0 || r === 3 || r === 11) && height(x, z) > flut + 0.9; };
    if (fm[0].visible) falter.forEach((f, i) => {
      if (weit(G, f, 48)) { f.g = 0; const o = (nacht < 0.5 || G.region === 11) && suche(G, 8, 44, wiese, 1); if (o) [f.x, f.z] = o; }
      f.g = damp(f.g, weit(G, f, 48) || (nacht > 0.6 && G.region !== 11) ? 0 : 1, 1.5, dt); if (f.g < 0.02) { for (const m of fm) m.setMatrixAt(i, NULL); return; }
      const t = T * 0.55 + f.ph, x = f.x + Math.sin(t) * 2.6 + Math.sin(t * 2.3) * 0.8, z = f.z + Math.cos(t * 0.8) * 2.6 + Math.cos(t * 2.9) * 0.6, y = height(x, z) + 1.3 + Math.sin(t * 1.7) * 0.6 + Math.sin(T * 9 + f.ph) * 0.08, yaw = Math.atan2(Math.cos(t) * 2.6 + Math.cos(t * 2.3) * 1.84, -Math.sin(t * 0.8) * 2.08 - Math.sin(t * 2.9) * 1.74), fl = 0.35 + Math.sin(T * 15 + f.ph) * 0.95;
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-0.35, yaw, 0)), _s.setScalar(0.62 * f.g)); for (const k of [0, 1]) { fm[k].setMatrixAt(i, _w.makeRotationZ(k ? -fl : fl).premultiply(_m)); } });
    const tief = G.region === 5 || G.region === 10, glimm = tief ? smooth(0.35, 0.9, nacht) : 0; // im Walgrund schweben sie auch qm.visible = glimm > 0.01;
    if (qm.visible) quallen.forEach((q, i) => {
      if (weit(G, q, 60)) { const o = suche(G, 9, 52, (x, z) => regionAt(x, z) === G.region && height(x, z) > flut, 3); if (o) [q.x, q.z] = o; else { qm.setMatrixAt(i, NULL); return; } }
      const t = T * 1.5 + q.ph, puls = Math.sin(t), x = q.x + Math.sin(T * 0.13 + q.ph) * 4, z = q.z + Math.cos(T * 0.11 + q.ph * 2) * 4, s = q.sc * glimm * smooth(60, 50, Math.hypot(q.x - P.x, q.z - P.z));
      qm.setMatrixAt(i, _m.compose(_p.set(x, height(x, z) + q.h + Math.sin(t - 0.9) * 0.35 + Math.sin(T * 0.3 + q.ph) * 0.8, z), _q.setFromEuler(_e.set(Math.sin(T * 0.4 + q.ph) * 0.18, T * 0.1 + q.ph, Math.cos(T * 0.33 + q.ph) * 0.18)), _s.set(s * (1 - puls * 0.13), s * (1 + puls * 0.14), s * (1 - puls * 0.13)))); });
    // Fischschwarm: zieht seinen Kreis im tiefen Wasser und springt nacheinander
    const S = schwarm; S.t -= dt; if (weit(G, S, 95) || S.t < 0) { const o = suche(G, 26, 80, (x, z) => height(x, z) < flut - 1.6, 2); S.da = !!o; if (o) { [S.x, S.z] = o; S.t = 14 + Z() * 12; S.a = Z() * TAU; S.t0 = T; } }
    sm.visible = S.da; if (S.da) for (let i = 0; i < NS; i++) {
      const u = (T - S.t0) * 0.42 - i * 0.13, k = u - Math.floor(u), l = k / 0.42, a = S.a + (i % 3 - 1) * 0.16, vor = (Math.floor(u) + Math.min(1, l)) * 3.4 - 6 + (i * 1.7) % 3, quer = (i % 4 - 1.5) * 1.1; if (u < 0 || l > 1) { sm.setMatrixAt(i, NULL); continue; }
      const x = S.x + Math.sin(a) * vor + Math.cos(a) * quer, z = S.z + Math.cos(a) * vor - Math.sin(a) * quer, y = flut - 0.35 + Math.sin(l * Math.PI) * (1.5 + (i % 3) * 0.35); if (height(x, z) > flut - 0.8) { sm.setMatrixAt(i, NULL); continue; }
      if ((l < 0.12 || l > 0.88) && Z() < dt * 26) G.puff(x, flut + 0.1, z, 1, '#eafaff', 0.9); sm.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-Math.cos(l * Math.PI) * 1.05, a, Math.sin(l * 9 + i) * 0.2)), _s.setScalar(1.15 + (i % 3) * 0.2))); }
    for (const m of alle) m.instanceMatrix.needsUpdate = true;
  };
}
