// Bewuchs, Steine, Pfützen und Fundstellen in der Landschaft.
import * as THREE from 'three';
import { REGIONS } from './data.js';
import { B, NX, NZ, H, CELL, weights, edge, height, regionAt, randomSpot, SPOTS, FIND_POS, PLACES } from './world.js';
import { clamp, lerp, smooth, fbm, noise, rng, TAU } from './util.js';
import * as M from './models.js';
import { U, scene, clay, NOISE } from './gfx.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

// ---- Dekoration
export const obstacles = []; // { x, z, r }
const decoCells = new Map(); // Feld → Dekoration, die beim Bauen weichen darf
const ck = (x, z) => Math.round(x / CELL) * 4096 + Math.round(z / CELL);
export function clearDeco(x, z) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const k = ck(x + a * CELL, z + b * CELL), l = decoCells.get(k); if (!l) continue;
    decoCells.set(k, l.filter(d => { if (Math.hypot(d.x - x, d.z - z) > 1.9 + d.r) return true; d.m.setMatrixAt(d.i, _m.makeScale(0, 0, 0)); d.m.instanceMatrix.needsUpdate = true; if (d.o) d.o.r = 0; return false; }));
  }
}
export const swirls = { mesh: null };
const puddleMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { time: U.time, top: U.skyTop, hor: U.skyHor, sc: U.sunCol, sd: U.sunDir, fr: U.fogR },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv*2.-1.;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform float time;uniform vec3 top,hor,sc,sd;uniform vec2 fr;varying vec2 u;varying vec3 w;${NOISE}
  void main(){float n=vn(w.xz*1.3)*.5+vn(w.xz*.5+7.)*.5;float r=length(u)+(n-.5)*.75;float a=smoothstep(.86,.74,r);float wet=smoothstep(1.02,.8,r);vec3 V=normalize(cameraPosition-w);float f=pow(1.-V.y,2.);
  float rp=vn(w.xz*2.2+time*.35);vec3 c=mix(mix(top,vec3(.42,.72,.74),.45)*.8,hor,clamp(f*1.1+rp*.18,0.,1.));vec3 H=normalize(sd+V+vec3(rp-.5,0.,vn(w.zx*2.+time*.3)-.5)*.22);c+=sc*pow(max(H.y,0.),500.)*.8;
  c=mix(vec3(.32,.24,.2),c,a);float al=mix(wet*.3,.86,a)*(1.-smoothstep(fr.x,fr.y,distance(cameraPosition,w)));gl_FragColor=vec4(c,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
export function buildDecor() {
  const r = rng(99), D = M.decoGeo;
  for (const k in PLACES) obstacles.push({ x: PLACES[k].x, z: PLACES[k].z, r: PLACES[k].solid });
  const free = (x, z, pad) => !SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + pad) && !FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 2 + pad) && Math.hypot(x - 10, z + 4) > 30 && !obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad);
  const place = (geo, region, n, o = {}) => {
    const g = D[geo](), list = [];
    let cx = 0, cz = 0;
    for (let t = 0; list.length < n && t < n * 12; t++) {
      let p;
      if (o.clump && list.length % o.clump) p = [cx + (r() - 0.5) * (o.spread || 9), cz + (r() - 0.5) * (o.spread || 9)];
      else { p = randomSpot(region, r, REGIONS[region].level + (o.min ?? 0.4), o.pad || 1.04); if (!p) continue; cx = p[0]; cz = p[1]; }
      if (!free(p[0], p[1], o.solid || 0.6)) continue;
      const s = lerp(o.s?.[0] ?? 0.8, o.s?.[1] ?? 1.3, r()), y = height(p[0], p[1]);
      if (o.minH && y < o.minH) continue;
      list.push([p[0], y - (o.sink || 0.05) * s, p[1], s, r() * TAU, (r() - 0.5) * (o.tilt || 0.12)]);
      let ob = null; if (o.solid) obstacles.push(ob = { x: p[0], z: p[1], r: o.solid * s });
      list[list.length - 1].ob = ob;
    }
    // In vier Vierteln je Gebiet, damit nur Sichtbares gezeichnet wird
    const R = REGIONS[region], q = [[], [], [], []], e = new THREE.Euler(), tint = new THREE.Color();
    for (const l of list) q[(l[0] > R.x ? 1 : 0) + (l[2] > R.z ? 2 : 0)].push(l);
    for (const part of q) {
      if (!part.length) continue; const m = new THREE.InstancedMesh(g, clay(o.sway || 0, {}, true), part.length);
      part.forEach((l, i) => {
        m.setMatrixAt(i, _m.compose(_p.set(l[0], l[1], l[2]), _q.setFromEuler(e.set(l[5], l[4], l[5] * 0.7)), _s.setScalar(l[3]))); const v = 0.9 + r() * 0.18; m.setColorAt(i, tint.setRGB(v, v * (0.97 + r() * 0.06), v));
        if (l.ob && l.ob.r > 0.9) return; const k = ck(l[0], l[2]); if (!decoCells.has(k)) decoCells.set(k, []); decoCells.get(k).push({ m, i, x: l[0], z: l[2], r: o.solid ? 0.2 : 0.35 * l[3], o: l.ob });
      });
      m.castShadow = o.shadow !== false; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    }
  };
  place('grass', 0, 260, { clump: 9, spread: 11, s: [0.8, 1.6], sway: 0.05, minH: 1.4 }); place('rock', 0, 26, { s: [0.5, 1.5], min: -2.5 }); place('starfish', 0, 26, { s: [0.7, 1.2], shadow: false }); place('post', 0, 12, { clump: 6, spread: 6 });
  place('post', 1, 90, { clump: 9, spread: 12, s: [0.7, 1.4], tilt: 0.3 }); place('rock', 1, 60, { s: [0.4, 1.5], clump: 3 }); place('starfish', 1, 70, { s: [0.7, 1.4], shadow: false }); place('grass', 1, 120, { clump: 8, spread: 7, s: [0.5, 1], sway: 0.05 });
  place('fan', 2, 95, { clump: 4, s: [0.9, 2.1], sway: 0.02 }); place('tubes', 2, 90, { clump: 3, s: [0.8, 2.2] }); place('brain', 2, 80, { clump: 3, s: [0.6, 2.4] }); place('anemone', 2, 120, { clump: 5, s: [0.7, 1.8], sway: 0.05 }); place('rock', 2, 40, { s: [0.8, 2.2] }); place('starfish', 2, 50, { s: [0.8, 1.5], shadow: false });
  place('kelp', 3, 210, { clump: 6, spread: 15, s: [0.75, 1.35], sway: 0.022, solid: 0.25 }); place('fern', 3, 220, { clump: 6, s: [0.8, 1.9], sway: 0.03 }); place('mossrock', 3, 42, { s: [0.7, 2.1], solid: 1.5 });
  place('wreck', 4, 9, { s: [0.95, 1.5], solid: 4.2, tilt: 0.3, sink: 0.6, pad: 0.85 }); place('anchor', 4, 18, { s: [0.8, 1.7], tilt: 0.9, sink: 0.4 }); place('container', 4, 22, { clump: 2, s: [0.9, 1.15], solid: 2.6, tilt: 0.35, sink: 0.4 }); place('barrel', 4, 90, { clump: 5, spread: 5, tilt: 0.5 }); place('rock', 4, 60, { s: [0.7, 2.2] }); place('fern', 4, 60, { clump: 4, s: [0.6, 1.1], sway: 0.03 });
  place('shroom', 5, 85, { clump: 3, spread: 13, s: [0.7, 2.6], solid: 0.4 }); place('spire', 5, 70, { clump: 3, spread: 16, s: [0.8, 2.6], solid: 1.0 }); place('glowgrass', 5, 300, { clump: 9, s: [0.8, 1.7], sway: 0.05 }); place('rock', 5, 30, { s: [0.6, 1.6] });
  { const x = 192, z = -352, m = new THREE.Mesh(D.whale(), clay()); m.position.set(x, height(x, z) - 0.2, z); m.rotation.y = 0.7; m.scale.setScalar(1.25); m.castShadow = m.receiveShadow = true; scene.add(m); }
  // Pfützen im Watt
  { const g = D.puddle(), n = 80, m = new THREE.InstancedMesh(g, puddleMat, n); let i = 0; for (let t = 0; i < n && t < 900; t++) { const p = randomSpot(1, r, REGIONS[1].level + 0.6); if (!p || !free(p[0], p[1], 1)) continue; const s = 0.9 + r() * 2.4, q = s * (0.5 + r() * 0.4); let y = -99; for (const [a, b] of [[0, 0], [s, 0], [-s, 0], [0, q], [0, -q]]) y = Math.max(y, height(p[0] + a, p[1] + b)); if (y - height(p[0], p[1]) > 0.22) continue; m.setMatrixAt(i++, _m.compose(_p.set(p[0], y + 0.015, p[1]), _q.identity(), _s.set(s, 1, q))); } m.count = i; m.receiveShadow = true; scene.add(m); }
  // Strudel auf den Fundstellen
  { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { time: U.time, night: U.night, fc: U.fogCol, fr: U.fogR }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float time,night;uniform vec2 fr;varying vec2 u;varying float d;void main(){float r=length(u),a=atan(u.y,u.x);float s=smoothstep(.45,1.,sin(a*3.+r*11.-time*1.1)*.5+.5)*smoothstep(1.,.75,r)*smoothstep(.05,.3,r);float k=smoothstep(.05,.0,abs(r-.94));gl_FragColor=vec4(mix(vec3(1.,.93,.72),vec3(1.3,1.1,.8),night),(s*.42+k*.75)*(1.-smoothstep(fr.x,fr.y,d)));}' }), SPOTS.length);
    SPOTS.forEach((s, i) => { const e = 2.2, nx = height(s.x - e, s.z) - height(s.x + e, s.z), nz = height(s.x, s.z - e) - height(s.x, s.z + e); _q.setFromUnitVectors(_up, _p.set(nx, 2 * e, nz).normalize()); let y = height(s.x, s.z); m.setMatrixAt(i, _m.compose(_p.set(s.x, y + 0.3, s.z), _q, _s.set(s.r, 1, s.r))); }); m.renderOrder = 1; scene.add(m); swirls.mesh = m; }
}
