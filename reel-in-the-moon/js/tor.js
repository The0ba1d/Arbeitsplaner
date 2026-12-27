// Tore, Annahmekisten, Nebel und Grenzbojen in der Szene. Wo sie stehen, rechnet grenze.js aus.
import * as THREE from 'three';
import * as M from './models.js';
import { scene, camera, clay, U, quality } from './gfx.js';
import { height } from './world.js';
import { tore, teile, TOR, TORBREIT, HOCH } from './grenze.js';
import { clamp, damp, smooth } from './util.js';
import { CELL } from './world.js';

const EINS = new THREE.Matrix4(), nassM = r => r === 3 ? clay(0.022, {}, true) : clay(0, {}, true);
const einzel = (g, mat, par) => { const m = new THREE.InstancedMesh(g, mat, 1); m.setMatrixAt(0, EINS); m.castShadow = m.receiveShadow = true; par.add(m); return m; }; // instanziert, damit der Blick auf Ole frei bleibt

export class Tore {
  constructor(tor) {
    this.g = new THREE.Group(); scene.add(this.g); this.k = tore.map(T => T.r <= tor ? 1 : 0); this.tor = tor; this.bau = {}; this.stufe = -1; this.teile = [];
    for (const T of tore) {
      const G = new THREE.Group(); G.position.set(T.x, T.y = (height(T.x, T.z) * 2 + height(...T.pfosten[0]) + height(...T.pfosten[1])) / 4 - 0.1, T.z); G.rotation.y = T.yaw; G.scale.x = T.l / TORBREIT; this.g.add(G);
      T.neig = Math.atan2(T.y - height(T.x + T.nx * 5.4, T.z + T.nz * 5.4) , 5.4); this.teile.push({ T, G, m: [] });
    }
    this.kisten = TOR.filter(Boolean).map(T => { const x = T.kiste[0] * CELL, z = T.kiste[1] * CELL, m = einzel(LEER, clay(0, {}, true), this.g); m.position.set(x, height(x, z), z); return m; });
    // Nebel an allen Wänden der Leuchttiefe und in den beiden Nebeltoren
    const P = (x, z) => [x, height(x, z), z]; this.nebel = tore.filter(T => T.r === 5).map(T => { const m = M.nebelNetz(teile.filter(p => p.tor === T.nr).map(p => [P(p.x0, p.z0), P(p.x1, p.z1)]), 8.4); m.T = T; this.g.add(m); return m; });
    this.wandNebel = M.nebelNetz(teile.filter(p => p.r === 5 && p.tor < 0 && p.y > -46).map(p => [P(p.x0, p.z0), P(p.x1, p.z1)]), 5.6); this.g.add(this.wandNebel);
    // Bojen zeigen die Grenze, wo die Wand unter Wasser liegt
    this.see = teile.filter((p, i) => p.tor < 0 && Math.floor(p.s / 11) !== Math.floor((p.s - p.l) / 11)); this.bojen = new THREE.InstancedMesh(M.bojeGeo(), clay(), this.see.length); this.bojen.frustumCulled = false; this.g.add(this.bojen);
    this.fein();
  }
  fein() { // Modelle in der Feinheit der Qualitätsstufe
    const f = quality.level ? 2 : 0; if (f === this.stufe) return; this.stufe = f; const alt = M.detail(); M.detail(f); for (const k in this.bau) { const b = this.bau[k]; b.fest.dispose(); b.lose.forEach(l => l[0]?.dispose()); } this.bau = {};
    for (const t of this.teile) { for (const m of t.m) t.G.remove(m); const b = this.bau[t.T.r] ||= M.torBau[t.T.r](); t.m = [einzel(b.fest, nassM(t.T.r === 3 ? 0 : t.T.r), t.G)]; let g; for (const [geo] of b.lose) t.m.push(einzel(g = geo || g, nassM(t.T.r), t.G)); }
    const k = M.kisteGeo(); this.kisten.forEach((m, i) => { if (!i && m.geometry !== LEER) m.geometry.dispose(); m.geometry = k; m.boundingSphere = null; }); M.detail(alt);
  }
  nahe(x, z, d) { let b = null; for (const T of TOR) if (T) { const e = Math.hypot(T.kiste[0] * CELL - x, T.kiste[1] * CELL - z); if (e < d) { d = e; b = T; } } return b; }
  boden(x, z) { // die heruntergeklappte Bordwand trägt
    for (const T of tore) if (T.r === 4 && this.k[T.nr] > 0.9) { const v = (x - T.x) * T.nx + (z - T.z) * T.nz, q = (x - T.x) * T.nz - (z - T.z) * T.nx; if (Math.abs(q) < 6.2 && v > -0.3 && v < 5.6) return T.y + 0.24 - Math.tan(T.neig) * v; } return -1e9;
  }
  tick(dt, tor, level, zeige) { // zeige: { r, k } während der Torszene
    this.fein(); const T0 = U.time.value; this.g.visible = true;
    this.teile.forEach(({ T, G, m }) => {
      let k = this.k[T.nr]; if (zeige && zeige.r === T.r) k = zeige.k; else k = T.r <= tor ? Math.min(1, k + dt / 4) : 0; this.k[T.nr] = k;
      const d = Math.hypot(T.x - camera.position.x, T.z - camera.position.z), fern = U.fogR.value.y; G.visible = d < fern + 20; if (!G.visible) return; for (const e of m) e.castShadow = d < 150;
      const L = this.bau[T.r].lose; for (let i = 0; i < L.length; i++) L[i][1](m[i + 1], k, T0, T);
    });
    for (const n of this.nebel) { const k = this.k[n.T.nr]; n.material.uniforms.auf.value = clamp((k - 0.2) / 0.78, 0, 1); n.visible = k < 0.999; }
    this.kisten.forEach(m => { m.visible = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z) < U.fogR.value.y; });
    const w = this.wandNebel.material.uniforms.auf; w.value = damp(w.value, tor >= 5 ? 0.42 : 0, 0.8, dt);
    let n = 0; for (const p of this.see) { const unter = p.y + HOCH < level + 0.2; if (!unter || p.r <= tor) continue; const s = Math.sin(T0 * 1.3 + p.x), c = Math.sin(T0 * 0.9 + p.z); this.bojen.setMatrixAt(n++, _m.compose(_p.set(p.x, level + 0.12 * s, p.z), _q.setFromEuler(_e.set(0.1 * s, 0, 0.1 * c)), _s.setScalar(1.5))); } this.bojen.count = n; this.bojen.visible = n > 0; this.bojen.instanceMatrix.needsUpdate = true;
  }
}
const LEER = new THREE.BufferGeometry(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
