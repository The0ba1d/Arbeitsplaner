// Fundstücke, Gebäude, Förderbänder und Maschinen.
import * as THREE from 'three';
import { C, K, G, Geo, box, sph, dome, cyl, cap, tor, lathe, tube, blob } from './geo.js';
import { rng, noise, TAU } from './util.js';

// ---- Fundstücke (etwa 0,8 Einheiten groß, Fuß auf y=0)
export const itemGeo = {
  holz: () => G().add(cap(0.17, 0.95), C.wood, { r: [0, 0.3, 1.5], p: [0, 0.19, 0], top: C.woodL }).add(cap(0.09, 0.3), C.woodD, { r: [0.5, 0, 0.7], p: [0.2, 0.36, 0.1] })
    .add(cyl(0.12, 0.12, 0.02), '#f0d0a0', { r: [0, 0.3, 1.5], p: [-0.62, 0.15, 0.19] }).build(),
  muschel: () => {
    const g = G(); g.add(sph(0.16), '#ffb59e', { p: [0, 0.14, 0.3], s: [1.3, 0.6, 0.8] });
    for (let i = -3; i <= 3; i++) g.add(cap(0.095, 0.42, 8), i % 2 ? '#ffd9c7' : '#ff9d8a', { p: [i * 0.13, 0.17 + 0.06 * Math.cos(i * 0.5), -0.02 + Math.abs(i) * 0.045], r: [1.35, 0, i * 0.24] });
    return g.build();
  },
  glas: () => G().add(blob(0.3, 0.25, 3, 1.2, 0.65, 0.9, 2), '#5fd6bb', { p: [0, 0.2, 0], glow: 0.18 }).add(blob(0.2, 0.25, 8, 1, 0.7, 1.1, 2), '#7cc6f2', { p: [0.36, 0.14, 0.2], glow: 0.18 }).add(blob(0.14, 0.2, 5, 1, 0.8, 1, 2), '#b7ecb0', { p: [-0.2, 0.1, 0.34], glow: 0.18 }).build(),
  bernstein: () => G().add(blob(0.34, 0.22, 12, 1.1, 0.9, 0.9, 2), '#ff9d1f', { p: [0, 0.27, 0], glow: 0.35, top: '#ffd05c' }).add(blob(0.15, 0.2, 2, 1, 1, 1, 2), '#ffb63d', { p: [0.38, 0.13, 0.15], glow: 0.35 }).build(),
  koralle: () => {
    const g = G();
    for (const [x, z, h, a] of [[0, 0, 0.7, 0], [0.2, 0.05, 0.5, -0.5], [-0.2, 0, 0.55, 0.5], [0.05, 0.2, 0.4, 0.1]]) g.add(cap(0.09, h, 8), '#ff6f7d', { p: [x, h / 2 + 0.06, z], r: [z * 2, 0, a], top: '#ffb4a8' });
    return g.add(blob(0.24, 0.2, 4, 1.4, 0.5, 1.2, 2), '#f5d9c4', { p: [0, 0.08, 0] }).build();
  },
  perle: () => G().add(sph(0.42, 16, 10), '#b58bd8', { p: [0, 0.14, 0.05], s: [1.15, 0.38, 1] }).add(sph(0.42, 16, 10), '#cda6ea', { p: [0, 0.42, -0.26], s: [1.15, 0.3, 1], r: [-0.95, 0, 0] }).add(sph(0.23), '#fff3f4', { p: [0, 0.36, 0.08], glow: 0.55 }).build(),
  kelp: () => G().add(sph(0.3), '#6f9e3f', { p: [0, 0.3, 0], s: [1, 1.1, 1], top: '#bfd75f' }).add(cap(0.06, 0.4), '#55803a', { p: [0.08, 0.68, 0], r: [0, 0, -0.4] }).add(sph(0.3, 10, 8), '#8fbf4d', { p: [0.36, 0.75, 0], s: [1, 0.12, 0.45], r: [0, 0, 0.5] }).add(sph(0.3, 10, 8), '#7aae45', { p: [-0.1, 0.86, 0.1], s: [0.9, 0.12, 0.4], r: [0, 0.8, -0.6] }).build(),
  ammonit: () => {
    const g = G(); for (let i = 0; i < 26; i++) { const a = i * 0.5, r = 0.05 + i * 0.0165; g.add(sph(0.05 + i * 0.0065, 8, 6), i % 2 ? '#c98f5e' : '#f1cf9d', { p: [Math.cos(a) * r, 0.48 + Math.sin(a) * r, 0] }); }
    return g.build();
  },
  zahnrad: () => {
    const g = G().add(tor(0.32, 0.1), C.brass, { p: [0, 0.5, 0] }).add(cyl(0.1, 0.1, 0.18), '#c07f35', { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(box(0.15, 0.14, 0.17, 0.03), '#f0c068', { p: [Math.cos(a) * 0.44, 0.5 + Math.sin(a) * 0.44, 0], r: [0, 0, a] }); }
    for (let i = 0; i < 3; i++) g.add(box(0.6, 0.07, 0.08, 0.03), '#c98d3c', { p: [0, 0.5, 0], r: [0, 0, i * Math.PI / 3] });
    return g.build();
  },
  truhe: () => G().add(box(0.9, 0.42, 0.6, 0.06), '#a5673f', { p: [0, 0.22, 0] }).add(cyl(0.3, 0.3, 0.88, 16), '#b87749', { p: [0, 0.42, 0], r: [0, 0, Math.PI / 2] }).add(tor(0.31, 0.04), C.brass, { p: [0.28, 0.42, 0], r: [0, Math.PI / 2, 0] }).add(tor(0.31, 0.04), C.brass, { p: [-0.28, 0.42, 0], r: [0, Math.PI / 2, 0] }).add(box(0.17, 0.2, 0.08, 0.03), '#ffd36b', { p: [0, 0.42, 0.31], glow: 0.3 }).build(),
  kristall: () => {
    const g = G(); for (const [x, z, h, a, b, c] of [[0, 0, 1.05, 0, 0, '#7df0ff'], [0.25, 0.05, 0.7, -0.45, 0, '#9aa8ff'], [-0.22, 0.1, 0.62, 0.5, 0.2, '#c79bff'], [0.02, 0.24, 0.45, 0, 0.6, '#8ffbe4']])
      g.add(new THREE.CylinderGeometry(0.02, 0.15, h, 6), c, { p: [x, h / 2, z], r: [b, 0, a], glow: 1.1 });
    return g.build();
  },
  mondstein: () => G().add(sph(0.36), '#fff2c9', { p: [0, 0.44, 0], glow: 0.9 }).add(sph(0.1, 10, 8), '#f0d79a', { p: [0.16, 0.6, 0.24], glow: 0.6 }).add(sph(0.07, 10, 8), '#f0d79a', { p: [-0.15, 0.4, 0.3], glow: 0.6 }).add(tor(0.52, 0.035, TAU, 28), '#ffd97a', { p: [0, 0.44, 0], r: [1.25, 0.3, 0], glow: 0.9 }).build(),
  gold: () => {
    const g = G(); for (let i = -3; i <= 3; i++) g.add(cap(0.11, 0.5, 8), i % 2 ? '#ffe28a' : '#ffbf2e', { p: [i * 0.15, 0.4 + 0.08 * Math.cos(i * 0.6), 0], r: [0.2, 0, i * -0.26], glow: 0.8 });
    return g.add(sph(0.18), '#ffcf4a', { p: [0, 0.12, 0], s: [1.4, 0.7, 0.8], glow: 0.8 }).build();
  },
};
export const parcelGeo = () => G().add(box(0.72, 0.56, 0.72, 0.08), '#fff0d6', { p: [0, 0.3, 0] }).add(box(0.16, 0.58, 0.74, 0.03), C.coral, { p: [0, 0.3, 0] }).add(box(0.74, 0.58, 0.16, 0.03), C.coral, { p: [0, 0.3, 0] }).add(tor(0.11, 0.045, TAU, 12), C.coral, { p: [-0.11, 0.66, 0], r: [0, 0, 0.5] }).add(tor(0.11, 0.045, TAU, 12), C.coral, { p: [0.11, 0.66, 0], r: [0, 0, -0.5] }).build();
export const findGeo = () => G().add(blob(0.8, 0.15, 6, 1.2, 0.45, 1.1, 3), '#f3d79f', { p: [0, 0.05, 0] }).add(sph(0.3), '#ffd152', { p: [0.1, 0.42, 0], glow: 0.9 }).add(tor(0.3, 0.05), '#fff0b0', { p: [0.1, 0.42, 0], r: [1.2, 0.3, 0], glow: 0.9 }).build();

// ---- Gebäude
export function lighthouse() {
  const g = G().add(cyl(4.2, 4.8, 1.1, 28), '#cfc3b2', { p: [0, 0.2, 0] });
  const R = y => 3.0 - y * 0.085;
  for (let i = 0; i < 6; i++) g.add(cyl(R(i * 2.6 + 2.6), R(i * 2.6), 2.6, 28), i % 2 ? C.white : C.red, { p: [0, 0.7 + i * 2.6 + 1.3, 0] });
  g.add(cyl(2.6, 2.2, 0.45, 28), C.cream, { p: [0, 16.4, 0] }).add(tor(2.45, 0.06, TAU, 30), C.ink, { p: [0, 17.5, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 14; i++) g.add(cyl(0.045, 0.045, 1.0, 6), C.ink, { p: [Math.cos(i / 14 * TAU) * 2.45, 17, Math.sin(i / 14 * TAU) * 2.45] });
  g.add(cyl(1.35, 1.35, 1.9, 20), '#ffe9a3', { p: [0, 17.5, 0], glow: 0.9 });
  for (let i = 0; i < 8; i++) g.add(box(0.12, 2, 0.12, 0.03), C.ink, { p: [Math.cos(i / 8 * TAU) * 1.4, 17.5, Math.sin(i / 8 * TAU) * 1.4] });
  g.add(dome(1.85, 24), C.red, { p: [0, 18.45, 0], s: [1, 0.85, 1], top: '#ff8a70' }).add(sph(0.26), C.brass, { p: [0, 20.2, 0] });
  g.add(box(1.4, 2.3, 0.4, 0.2), C.woodD, { p: [0, 1.8, 2.95] }).add(box(1.1, 2.0, 0.3, 0.16), C.teal, { p: [0, 1.75, 3.12] }).add(sph(0.08), C.brass, { p: [0.35, 1.75, 3.3] });
  for (const [y, a] of [[6, 0.3], [10.4, -0.4], [13, 0.5]]) g.add(box(0.75, 1.05, 0.3, 0.14), '#ffe7a6', { p: [Math.sin(a) * (R(y) - 0.02), y, Math.cos(a) * (R(y) - 0.02)], r: [0, a, 0], glow: 0.7 });
  // Anbau
  g.add(box(4, 2.7, 3.4, 0.2), C.cream, { p: [-4, 1.5, 0.5] }).add(new THREE.CylinderGeometry(0.05, 2.7, 1.8, 4), C.coral, { p: [-4, 3.7, 0.5], r: [0, Math.PI / 4, 0], s: [1.1, 1, 0.98] }).add(box(0.9, 0.9, 0.2, 0.1), '#ffe7a6', { p: [-4, 1.7, 2.2], glow: 0.7 });
  return g.build();
}
export const beamGeo = () => { const g = new THREE.ConeGeometry(5, 60, 20, 1, true); g.translate(0, -30, 0); g.rotateX(-Math.PI / 2); return g; };
function awning(g, w, d, y, z, a = C.coral, b = C.white, n = 8) { for (let i = 0; i < n; i++) g.add(box(w / n + 0.01, 0.14, d, 0.05), i % 2 ? a : b, { p: [-w / 2 + (i + 0.5) * w / n, y, z], r: [0.32, 0, 0] }).add(sph(w / n / 2, 10, 6), i % 2 ? a : b, { p: [-w / 2 + (i + 0.5) * w / n, y - d * 0.17, z + d * 0.47], s: [1, 0.8, 0.35] }); }
export function market() { // Blick nach +z
  const g = G().add(box(7.4, 0.3, 5, 0.1), C.woodD, { p: [0, 0.1, 0] }).add(box(6.6, 3, 2.4, 0.15), C.cream, { p: [0, 1.7, -1] }).add(box(6, 1.3, 0.8, 0.12), C.tealD, { p: [0, 0.85, 1.1] }).add(box(6.3, 0.16, 1.1, 0.06), C.woodL, { p: [0, 1.55, 1.1] });
  awning(g, 7, 2.6, 3.6, 1.1);
  g.add(box(7, 0.2, 2.9, 0.08), C.teal, { p: [0, 3.95, -1.1] });
  for (const s of [-1, 1]) g.add(cyl(0.09, 0.09, 3.2, 10), C.wood, { p: [s * 3.2, 1.7, 2.1] });
  for (let i = 0; i < 4; i++) g.add(box(1.15, 0.34, 0.75, 0.06), C.wood, { p: [-2.2 + i * 1.45, 1.72, 1.1] }).add(sph(0.2, 10, 8), [C.blue, C.pink, C.yellow, '#8fd0c0'][i], { p: [-2.45 + i * 1.45, 1.93, 1.1] }).add(sph(0.22, 10, 8), [C.blue, C.pink, C.yellow, '#8fd0c0'][i], { p: [-2.0 + i * 1.45, 1.94, 1.15] });
  // großer Fisch als Schild
  g.add(sph(0.75), C.blue, { p: [0, 5.05, -0.2], s: [1.5, 0.8, 0.4], top: '#9ed2ff' }).add(sph(0.42), C.blue, { p: [-1.35, 5.05, -0.2], s: [0.7, 1.1, 0.25] }).add(sph(0.1), C.ink, { p: [0.62, 5.2, 0.1] }).add(cyl(0.06, 0.06, 0.8), C.wood, { p: [0, 4.3, -0.2] });
  g.add(box(1.2, 0.9, 1.2, 0.08), C.woodL, { p: [4.4, 0.45, 1.2] }).add(box(1, 0.8, 1, 0.08), C.wood, { p: [4.2, 1.28, 1.2], r: [0, 0.3, 0] }).add(cyl(0.5, 0.42, 1.0, 16), C.wood, { p: [-4.4, 0.5, 1.4] }).add(tor(0.48, 0.05), C.greyD, { p: [-4.4, 0.7, 1.4], r: [Math.PI / 2, 0, 0] });
  return g.build();
}
export const rampGeo = () => G().add(box(2.1, 0.5, 2.2, 0.14), C.yellow, { p: [0, 0.32, 0] }).add(box(1.5, 0.14, 1.9, 0.05), C.ink, { p: [0, 0.6, 0.12] }).add(box(2.1, 1.1, 0.3, 0.12), C.yellowD, { p: [0, 0.8, -1] }).add(box(0.9, 0.16, 0.1, 0.04), C.white, { p: [0, 1.1, -0.83], glow: 0.4 }).build();
export function workshop() {
  const g = G().add(box(6.4, 0.3, 5.6, 0.1), '#cbbba4', { p: [0, 0.1, 0] }).add(box(5.6, 3.1, 4.6, 0.2), '#f6dcb4', { p: [0, 1.75, 0] });
  g.add(cyl(2.95, 2.95, 6.1, 28, false), C.tealD, { p: [0, 3.0, 0], r: [0, 0, Math.PI / 2], s: [0.72, 1, 0.98] }).add(cyl(2.4, 2.4, 6.14, 28), '#f6dcb4', { p: [0, 2.9, 0], r: [0, 0, Math.PI / 2], s: [0.72, 0.98, 0.95] });
  g.add(box(2.2, 2.4, 0.2, 0.12), C.wood, { p: [-0.9, 1.4, 2.35] }); for (let i = 0; i < 4; i++) g.add(box(0.06, 2.2, 0.06, 0.02), C.woodD, { p: [-1.65 + i * 0.5, 1.4, 2.47] });
  g.add(box(1.3, 1.1, 0.2, 0.12), '#ffe7a6', { p: [1.5, 1.8, 2.3], glow: 0.7 }).add(box(1.6, 0.14, 0.4, 0.06), C.white, { p: [1.5, 1.15, 2.45] });
  for (let i = 0; i < 8; i++) g.add(box(0.36, 0.3, 0.3, 0.06), C.brass, { p: [Math.cos(i / 8 * TAU) * 0.75, 4.0 + Math.sin(i / 8 * TAU) * 0.75, 2.75], r: [0, 0, i / 8 * TAU] });
  g.add(tor(0.52, 0.2), C.brass, { p: [0, 4.0, 2.75] }).add(cyl(0.35, 0.4, 2.2, 14), '#d2705c', { p: [1.8, 5.4, -1] }).add(cyl(0.48, 0.48, 0.25, 14), C.cream, { p: [1.8, 6.5, -1] });
  g.add(cyl(0.5, 0.5, 1.1, 16), C.coral, { p: [3.3, 0.7, 1.6] }).add(box(1.2, 0.8, 0.9, 0.08), C.woodL, { p: [-3.2, 0.6, 1.7] });
  return g.build();
}
export function garage() {
  const g = G().add(box(9, 0.26, 7, 0.1), '#c9bfae', { p: [0, 0.06, 0] });
  for (const x of [-4, 4]) for (const z of [-2.8, 2.8]) g.add(cyl(0.16, 0.2, 3.6, 10), C.wood, { p: [x, 1.9, z] });
  for (let i = 0; i < 9; i++) g.add(box(1.04, 0.16, 7.4, 0.06), i % 2 ? C.yellow : C.white, { p: [-4.16 + i * 1.04, 3.95 - Math.pow(Math.abs(i - 4) / 4, 2) * 0.5, 0], r: [0, 0, -(i - 4) * 0.06] });
  g.add(box(8.2, 2.8, 0.2, 0.08), '#a7d3cf', { p: [0, 1.6, -2.9] }).add(tor(0.5, 0.2), C.ink, { p: [-3, 0.7, -2.4] }).add(tor(0.5, 0.2), C.ink, { p: [-2, 0.45, -2.2], r: [1.5, 0, 0] }).add(box(1.4, 1, 0.8, 0.1), C.red, { p: [2.8, 0.7, -2.2] });
  return g.build();
}
export const winchBase = () => G().add(cyl(2.4, 2.6, 0.5, 26), '#cfc3b2', { p: [0, 0.2, 0] }).add(cyl(2.05, 2.05, 0.1, 26), C.navy, { p: [0, 0.47, 0] }).add(tor(1.5, 0.06, 4.6, 24), '#fff0b8', { p: [0, 0.54, 0], r: [Math.PI / 2, 0, 0.8], glow: 0.8 })
  .add(box(0.3, 2.6, 0.7, 0.12), C.wood, { p: [-1.05, 1.7, 0], r: [0, 0, -0.06] }).add(box(0.3, 2.6, 0.7, 0.12), C.wood, { p: [1.05, 1.7, 0], r: [0, 0, 0.06] }).build();
export const winchDrum = () => { const g = G().add(cyl(0.55, 0.55, 1.6, 20), C.rope, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 7; i++) g.add(tor(0.56, 0.09, TAU, 18), i % 2 ? '#d9bf86' : C.rope, { p: [-0.6 + i * 0.2, 0, 0], r: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) { g.add(cyl(0.85, 0.85, 0.12, 20), C.coral, { p: [s * 0.78, 0, 0], r: [0, 0, Math.PI / 2] }); g.add(box(0.12, 1.3, 0.16, 0.05), C.greyD, { p: [s * 1.36, 0.45, 0] }).add(cap(0.09, 0.4), C.yellow, { p: [s * 1.6, 1.05, 0], r: [0, 0, Math.PI / 2] }); } return g.build(); };
export const strandkorb = c => { const g = G().add(box(1.7, 0.7, 1.2, 0.12), C.white, { p: [0, 0.42, 0] }).add(box(1.7, 1.6, 0.35, 0.16), C.woodL, { p: [0, 1.35, -0.5], r: [-0.12, 0, 0] }); for (let i = 0; i < 6; i++) g.add(box(0.29, 0.12, 1.15, 0.05), i % 2 ? c : C.white, { p: [-0.72 + i * 0.29, 2.1, -0.05], r: [0.25, 0, 0] }).add(box(0.24, 1.0, 0.14, 0.06), i % 2 ? c : C.white, { p: [-0.6 + i * 0.24, 1.25, -0.27], r: [-0.12, 0, 0] }); for (const s of [-1, 1]) g.add(box(0.12, 1.3, 1.0, 0.08), C.woodL, { p: [s * 0.86, 1.3, -0.1] }); return g.build(); };
export const boatGeo = (a = C.blue) => { const g = lathe([[0, -0.6], [0.5, -0.55], [0.95, -0.1], [1.05, 0.35], [0.95, 0.35], [0.8, 0], [0, -0.2]], 22); return G().add(g, a, { p: [0, 0.6, 0], s: [1, 1, 2.3] }).add(tor(1.0, 0.08, TAU, 26), C.white, { p: [0, 0.95, 0], r: [Math.PI / 2, 0, 0], s: [1, 2.3, 1] }).add(box(1.7, 0.1, 0.5, 0.04), C.woodL, { p: [0, 0.75, -0.5] }).add(box(1.6, 0.1, 0.5, 0.04), C.woodL, { p: [0, 0.75, 0.8] }).build(); };
export const pierGeo = () => { const g = G(); for (let i = 0; i < 16; i++) g.add(box(3, 0.16, 0.92, 0.05), i % 3 ? C.woodL : C.wood, { p: [0, 0, i], r: [0, 0, (i % 5 - 2) * 0.006] }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(cyl(0.16, 0.2, 40, 9), C.woodD, { p: [s * 1.4, -19.2, 1 + i * 4.5] }); return g.build(); };
export const lampGeo = () => G().add(cyl(0.06, 0.09, 3, 8), C.navy, { p: [0, 1.5, 0] }).add(tor(0.4, 0.045, 2.2, 10), C.navy, { p: [0.38, 2.95, 0], r: [0, 0, 0.9] }).add(sph(0.24), '#ffe08a', { p: [0.72, 2.75, 0], glow: 1.3 }).add(new THREE.ConeGeometry(0.36, 0.25, 14), C.coral, { p: [0.72, 3.0, 0] }).build();
export const flagsGeo = (n, w) => { const g = G(); const cs = [C.coral, C.yellow, C.teal, C.white, C.blue]; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = -Math.sin(t * Math.PI) * w * 0.09; g.add(new THREE.ConeGeometry(0.24, 0.5, 3), cs[i % 5], { p: [(t - 0.5) * w, y - 0.26, 0], r: [Math.PI, 0, 0], s: [1, 1, 0.12] }); } const pts = []; for (let i = 0; i <= 8; i++) pts.push([(i / 8 - 0.5) * w, -Math.sin(i / 8 * Math.PI) * w * 0.09, 0]); return g.add(tube(pts, 0.025, 16, 4), C.cream).build(); };

// ---- Förderband & Maschinen. Laufrichtung +z, Feld 2,4 × 2,4, Bandhöhe 0,62
const S = 2.4;
export const BELT_Y = 0.62;
export const beltFrame = () => { const g = G(); for (const s of [-1, 1]) g.add(box(0.17, 0.3, S + 0.04, 0.06), C.yellow, { p: [s * 0.86, 0.56, 0] }).add(new THREE.BoxGeometry(0.18, 0.7, 0.2), C.navy, { p: [s * 0.8, 0.12, 0] }); return g.add(new THREE.BoxGeometry(1.6, 0.12, S), C.greyD, { p: [0, 0.46, 0] }).build(); };
export function beltCurveFrame(side) { // side 1: Ware kommt von +x, -1: von -x
  const g = G(), c = [side * S / 2, S / 2]; // Drehpunkt
  const arc = (r0, r1, y0, y1, col) => {
    const sh = new THREE.Shape(), a0 = side > 0 ? Math.PI : Math.PI * 1.5, a1 = side > 0 ? Math.PI * 1.5 : Math.PI * 2;
    sh.absarc(0, 0, r1, a0, a1, false); sh.absarc(0, 0, r0, a1, a0, true);
    const e = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 9 }); e.rotateX(Math.PI / 2); g.add(e, col, { p: [c[0], y1, c[1]] });
  };
  arc(S / 2 - 0.94, S / 2 - 0.77, 0.41, 0.71, C.yellow); arc(S / 2 + 0.77, S / 2 + 0.94, 0.41, 0.71, C.yellow); arc(S / 2 - 0.8, S / 2 + 0.8, 0.4, 0.52, C.greyD);
  g.add(box(0.2, 0.7, 0.2, 0.05), C.navy, { p: [-side * 0.25, 0.12, -0.25] });
  return g.build();
}
export function beltTop(kind) { // 0 gerade, 1/-1 Kurve. uv.y läuft in Bandrichtung
  const n = kind ? 10 : 1, pos = [], uv = [], nor = [], idx = [], w = 0.76;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    for (const s of [-1, 1]) {
      if (!kind) pos.push(s * w, BELT_Y - 0.06, -S / 2 + t * S);
      else { const a = t * Math.PI / 2, r = S / 2 + s * w; pos.push(kind * (S / 2 - Math.sin(a) * r), BELT_Y - 0.06, S / 2 - Math.cos(a) * r); }
      uv.push(s * 0.5 + 0.5, t); nor.push(0, 1, 0);
    }
    if (i < n) { const k = i * 2; if (kind === 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const legs = (g, h = 1) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.26, h, 0.26, 0.07), C.navy, { p: [x * 0.98, h / 2 - 0.45, z * 0.95] }); return g; };
const stripe = (g, y, w = 2.3, d = 2.2) => g.add(box(w + 0.06, 0.16, d + 0.06, 0.06), C.cream, { p: [0, y, 0] });
export const machineGeo = {
  hopper: () => legs(G().add(new THREE.CylinderGeometry(1.5, 0.75, 1.15, 4, 1, true), C.coral, { p: [0, 1.75, 0], r: [0, Math.PI / 4, 0], top: '#ff9d85' }).add(new THREE.CylinderGeometry(1.42, 0.7, 1.1, 4, 1, true), '#c04c40', { p: [0, 1.76, 0], r: [0, Math.PI / 4, 0], s: [-1, 1, 1] }).add(new THREE.TorusGeometry(1.5, 0.09, 6, 4), C.cream, { p: [0, 2.33, 0], r: [Math.PI / 2, 0, Math.PI / 4] }).add(box(1.9, 0.5, 2.3, 0.12), C.coral, { p: [0, 0.35, 0] }).add(box(1.3, 0.1, 2.32, 0.03), C.ink, { p: [0, 0.58, 0] }), 0.6).build(),
  collector: () => G().add(cyl(1.05, 1.18, 0.5, 22), C.teal, { p: [0, 0.2, 0] }).add(tor(1.08, 0.07, TAU, 24), C.cream, { p: [0, 0.44, 0], r: [Math.PI / 2, 0, 0] }).add(box(1.2, 0.16, 1.4, 0.05), C.ink, { p: [0, 0.52, 0.6] }).add(sph(0.7, 20, 14), C.cream, { p: [0, 1.2, -0.12], s: [1, 0.9, 1] }).add(sph(0.6, 18, 12), C.navy, { p: [0, 1.24, 0.06], s: [0.88, 0.62, 0.95] }).add(sph(0.11, 10, 8), '#8ff3ff', { p: [0.2, 1.28, 0.62], glow: 1.3 }).add(sph(0.11, 10, 8), '#8ff3ff', { p: [-0.2, 1.28, 0.62], glow: 1.3 }).add(cyl(0.03, 0.03, 0.5, 6), C.greyD, { p: [0, 1.95, -0.12] }).add(sph(0.1, 10, 8), C.coral, { p: [0, 2.22, -0.12], glow: 0.9 }).build(),
  cross: () => { const g = G().add(new THREE.BoxGeometry(2.36, 0.12, 2.36), C.greyD, { p: [0, 0.46, 0] }).add(new THREE.BoxGeometry(2.4, 0.04, 1.5), '#4a5a69', { p: [0, 0.54, 0] }).add(new THREE.BoxGeometry(1.5, 0.05, 2.4), '#55677a', { p: [0, 0.54, 0] }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.42, 0.44, 0.42, 0.1), C.yellow, { p: [x * 0.99, 0.56, z * 0.99] }).add(new THREE.BoxGeometry(0.2, 0.7, 0.2), C.navy, { p: [x * 0.95, 0.12, z * 0.95] }).add(sph(0.09, 8, 6), C.white, { p: [x * 0.99, 0.8, z * 0.99], glow: 0.5 }); return g.build(); },
  splitter: () => legs(G().add(box(2.2, 0.42, 2.2, 0.16), C.violet, { p: [0, 0.36, 0] }).add(cyl(0.9, 0.9, 0.1, 24), C.ink, { p: [0, 0.58, 0] }).add(tor(0.92, 0.07, TAU, 24), C.cream, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] }), 0.5).build(),
  washer: () => legs(stripe(stripe(G().add(box(0.36, 1.7, 2.2, 0.12), C.blue, { p: [-1, 1.1, 0] }).add(box(0.36, 1.7, 2.2, 0.12), C.blue, { p: [1, 1.1, 0] }).add(box(2.36, 0.85, 2.2, 0.26), C.blue, { p: [0, 2.2, 0], top: '#9bd0fb' }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 1.78), 0.42), 0.6).add(sph(0.3), '#e4f7ff', { p: [0.4, 2.75, 0.2], glow: 0.2 }).add(sph(0.2), '#e4f7ff', { p: [0.02, 2.72, -0.3], glow: 0.2 }).add(sph(0.24), '#e4f7ff', { p: [-0.42, 2.74, 0.35], glow: 0.2 }).add(cyl(0.12, 0.12, 0.9, 10), C.white, { p: [-0.75, 2.9, -0.7] }).build(),
  polisher: () => legs(stripe(G().add(box(0.36, 1.6, 2.2, 0.12), C.yellow, { p: [-1, 1.05, 0] }).add(box(0.36, 1.6, 2.2, 0.12), C.yellow, { p: [1, 1.05, 0] }).add(box(2.36, 0.5, 1.2, 0.18), C.yellow, { p: [0, 2.0, 0], top: '#ffe07f' }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 0.42), 0.6).add(cyl(0.3, 0.3, 0.6, 14), C.navy, { p: [0.95, 2.3, 0], r: [0, 0, Math.PI / 2] }).add(sph(0.12), '#fff6c9', { p: [-0.8, 2.35, 0.4], glow: 1.2 }).build(),
  packer: () => legs(stripe(G().add(box(0.36, 2.0, 2.2, 0.12), C.coral, { p: [-1, 1.25, 0] }).add(box(0.36, 2.0, 2.2, 0.12), C.coral, { p: [1, 1.25, 0] }).add(box(2.4, 0.9, 2.24, 0.24), C.cream, { p: [0, 2.45, 0] }).add(box(1.7, 0.12, 2.3, 0.03), C.ink, { p: [0, 0.54, 0] }), 0.42), 0.6).add(box(0.42, 0.94, 2.28, 0.1), C.coral, { p: [0, 2.45, 0] }).add(tor(0.36, 0.13, TAU, 18), C.coral, { p: [-0.36, 3.1, 0], r: [0, 0, 0.5] }).add(tor(0.36, 0.13, TAU, 18), C.coral, { p: [0.36, 3.1, 0], r: [0, 0, -0.5] }).add(sph(0.18), C.red, { p: [0, 3.0, 0] }).build(),
  balloon: () => G().add(cyl(1.15, 1.2, 0.35, 24), C.woodD, { p: [0, 0.1, 0] }).add(tor(1.1, 0.08, TAU, 24), C.yellow, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }).add(cyl(0.95, 0.95, 0.08, 24), C.cream, { p: [0, 0.3, 0] }).build(),
};
export const machineMove = { // bewegte Teile
  collector: () => { const g = G(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.add(cap(0.07, 0.9, 8), C.yellow, { p: [Math.cos(a) * 1.25, 0.72, Math.sin(a) * 1.25], r: [0, -a, 1.25] }).add(cap(0.07, 0.55, 8), C.yellowD, { p: [Math.cos(a) * 1.78, 0.4, Math.sin(a) * 1.78], r: [0, -a, 0.25] }).add(sph(0.2, 10, 8), C.greyD, { p: [Math.cos(a) * 1.82, 0.08, Math.sin(a) * 1.82], s: [1, 0.7, 1] }); } return g.build(); },
  splitter: () => G().add(box(0.24, 0.24, 1.2, 0.1), C.yellow, { p: [0, 0.8, 0.12] }).add(new THREE.ConeGeometry(0.34, 0.5, 4), C.yellow, { p: [0, 0.8, 0.8], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.5] }).add(cyl(0.2, 0.2, 0.36, 12), C.cream, { p: [0, 0.8, 0] }).build(),
  washer: () => { const g = G(); for (let i = 0; i < 7; i++) g.add(cap(0.09, 1.3, 8), i % 2 ? C.white : C.pink, { p: [Math.cos(i / 7 * TAU) * 0.2, 0, Math.sin(i / 7 * TAU) * 0.2] }); return g.build(); },
  polisher: () => { const g = G().add(cyl(0.6, 0.6, 0.5, 22), C.white, { r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 12; i++) g.add(cap(0.11, 0.34, 6), i % 2 ? '#ffe9b0' : C.pink, { p: [0, Math.cos(i / 12 * TAU) * 0.58, Math.sin(i / 12 * TAU) * 0.58], r: [0, 0, Math.PI / 2] }); return g.build(); },
  packer: () => G().add(box(1.3, 0.24, 1.3, 0.08), C.navy, { p: [0, 0, 0] }).add(cyl(0.13, 0.13, 0.9, 10), C.greyD, { p: [0, 0.5, 0] }).build(),
  balloon: () => {
    const g = G(); for (let i = 0; i < 10; i++) { const s = new THREE.SphereGeometry(1.75, 5, 18, i / 10 * TAU, TAU / 10); g.add(s, [C.coral, C.cream][i % 2], { p: [0, 4.9, 0], s: [1, 1.12, 1] }); }
    g.add(cyl(0.7, 0.42, 0.7, 16, true), C.coral, { p: [0, 3.0, 0] }).add(box(1.15, 0.8, 1.15, 0.16), C.wood, { p: [0, 1.15, 0] }).add(box(1.25, 0.18, 1.25, 0.08), C.woodL, { p: [0, 1.55, 0] }).add(sph(0.16, 10, 8), '#ffcf5a', { p: [0, 2.5, 0], glow: 1.6 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(0.025, 0.025, 1.6, 5), C.rope, { p: [x * 0.52, 2.3, z * 0.52] });
    return g.build();
  },
};

export const arrowGeo = () => G().add(new THREE.ConeGeometry(0.7, 1.1, 4), C.yellow, { r: [Math.PI, 0, 0], p: [0, 0.55, 0], glow: 0.5 }).add(box(0.42, 0.8, 0.42, 0.12), C.yellow, { p: [0, 1.4, 0], glow: 0.5 }).build();
