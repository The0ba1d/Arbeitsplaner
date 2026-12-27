// Klang komplett aus WebAudio: Meer, Kalimba, kleine Belohnungstöne.
let ac, master, music, sfx, sea, meer, vol = { alles: 1, musik: 1, effekte: 1, meer: 1 }, on = true, combo = 0, lastPick = 0;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], hz = n => 261.63 * Math.pow(2, n / 12);
export function start() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = 0.8 * vol.alles; const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  sfx = ac.createGain(); sfx.gain.value = 0.55 * vol.effekte; sfx.connect(master);
  music = ac.createGain(); music.gain.value = 0.34 * vol.musik; const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); dl.delayTime.value = 0.42; fb.gain.value = 0.36; lp.type = 'lowpass'; lp.frequency.value = 2200;
  music.connect(master); music.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
  // Meeresrauschen
  const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; }
  n.buffer = b; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; sea = ac.createGain(); sea.gain.value = 0.1; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 0.055; lfo.connect(lg); lg.connect(sea.gain); lfo.start(); n.connect(f); f.connect(sea); meer = ac.createGain(); meer.gain.value = vol.meer; sea.connect(meer); meer.connect(master); n.start();
  loop();
}
export function setTon(v) { vol = v; on = v.alles > 0; if (!master) return; for (const [g, w] of [[master, 0.8 * v.alles], [music, 0.34 * v.musik], [sfx, 0.55 * v.effekte], [meer, v.meer]]) g.gain.setTargetAtTime(w, ac.currentTime, 0.05); }
export function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
function pluck(f, t, v, out, dec = 1.1, type = 'sine') {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
  o.type = type; o.frequency.value = f; o2.frequency.value = f * 3.01; g2.gain.setValueAtTime(v * 0.25, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + dec + 0.05); o2.stop(t + 0.2);
}
const CH = [[-12, 0, 4, 7], [-15, -3, 0, 4], [-19, -7, -3, 0], [-17, -5, -1, 2]]; let bar = 0, nextT = 0;
function loop() {
  if (!ac) return; const t0 = ac.currentTime; if (nextT < t0) nextT = t0 + 0.1;
  while (nextT < t0 + 1.5) {
    const c = CH[(bar >> 1) % 4], beat = 0.46;
    if (bar % 2 === 0) for (const n of c) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz(n); g.gain.setValueAtTime(0.0001, nextT); g.gain.linearRampToValueAtTime(0.055, nextT + 1.4); g.gain.linearRampToValueAtTime(0.0001, nextT + beat * 16.5); o.connect(g); g.connect(music); o.start(nextT); o.stop(nextT + beat * 17); }
    for (let i = 0; i < 8; i++) if (Math.random() < (i % 2 ? 0.28 : 0.5)) { const n = Math.random() < 0.6 ? c[1 + (Math.random() * 3 | 0)] + 12 : PENTA[Math.random() * 8 | 0]; pluck(hz(n), nextT + i * beat + Math.random() * 0.02, 0.16 + Math.random() * 0.1, music, 1.6); }
    nextT += beat * 8; bar++;
  }
  setTimeout(loop, 500);
}
const ok = () => ac && on && ac.state === 'running';
export const play = {
  pick() { if (!ok()) return; const t = ac.currentTime; if (t - lastPick < 0.035) return; combo = t - lastPick < 0.7 ? Math.min(combo + 1, 10) : 0; lastPick = t; pluck(hz(PENTA[combo] + 12), t, 0.16, sfx, 0.35, 'triangle'); },
  coin() { if (!ok()) return; const t = ac.currentTime; pluck(hz(19 + (Math.random() * 3 | 0) * 2), t, 0.13, sfx, 0.3); pluck(hz(24), t + 0.05, 0.13, sfx, 0.45); },
  buy() { if (!ok()) return; const t = ac.currentTime; [0, 4, 7, 12].forEach((n, i) => pluck(hz(n + 7), t + i * 0.06, 0.24, sfx, 0.6, 'triangle')); },
  place() { if (!ok()) return; pluck(hz(-5), ac.currentTime, 0.3, sfx, 0.16, 'triangle'); },
  no() { if (!ok()) return; const t = ac.currentTime; pluck(hz(-7), t, 0.2, sfx, 0.18, 'triangle'); pluck(hz(-10), t + 0.09, 0.2, sfx, 0.22, 'triangle'); },
  quest() { if (!ok()) return; const t = ac.currentTime; [0, 7, 12, 16, 19, 24].forEach((n, i) => pluck(hz(n), t + i * 0.09, 0.26, sfx, 1.2)); },
  moon() { if (!ok()) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) pluck(hz(PENTA[i % 11] - 12 + (i > 10 ? 24 : 0)), t + 1.4 + i * 0.34, 0.2, music, 2.4); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(38, t); o.frequency.linearRampToValueAtTime(62, t + 7); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 7.5); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 8); sea.gain.setTargetAtTime(0.5, t + 1, 1); sea.gain.setTargetAtTime(0.1, t + 6.5, 1.2); },
};
