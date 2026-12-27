// Figuren, Werkzeuge, Fahrzeuge und Tiere.
import * as THREE from 'three';
import { C, K, G, Geo, box, sph, dome, cyl, cap, tor, lathe, tube, blob } from './geo.js';
import { rng, noise, TAU } from './util.js';

// ---- Otter Ole
export function otter([coat, coatD, coatL] = [C.yellow, C.yellowD, '#ffd766']) {
  const fur = '#9c6b4a', furL = '#e9cba6';
  const M = {};
  M.body = G().add(lathe([[0.0, 0], [0.62, 0.02], [0.66, 0.12], [0.55, 0.5], [0.42, 0.95], [0.3, 1.14], [0, 1.18]], 20), coat, { p: [0, 0.3, 0], s: [1, 1, 0.92], top: coatL })
    .add(tor(0.63, 0.05), coatD, { p: [0, 0.38, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] })
    .add(box(0.05, 0.85, 0.05, 0.02), coatD, { p: [0, 0.84, 0.5], r: [-0.27, 0, 0] })
    .add(sph(0.05, 8, 6), C.white, { p: [0.09, 1.0, 0.45] }).add(sph(0.05, 8, 6), C.white, { p: [0.09, 0.78, 0.52] }).add(sph(0.05, 8, 6), C.white, { p: [0.09, 0.56, 0.58] })
    .add(tor(0.3, 0.1, TAU, 18), C.coral, { p: [0, 1.42, 0.01], r: [Math.PI / 2, 0, 0] }).add(box(0.18, 0.42, 0.08, 0.04), C.coral, { p: [0.2, 1.22, 0.36], r: [-0.3, 0, 0.15] }).build();
  M.head = G().add(sph(0.47, 20, 16), fur, { p: [0, 0.36, 0], s: [1.08, 0.94, 1] })
    .add(sph(0.27, 14, 10), furL, { p: [0, 0.24, 0.3], s: [1.25, 0.82, 0.85] }).add(sph(0.085, 10, 8), '#3a2a26', { p: [0, 0.35, 0.53], s: [1.35, 0.9, 0.8] })
    .add(sph(0.068, 10, 8), '#26201f', { p: [0.2, 0.44, 0.405] }).add(sph(0.068, 10, 8), '#26201f', { p: [-0.2, 0.44, 0.405] })
    .add(sph(0.022, 6, 5), '#ffffff', { p: [0.225, 0.47, 0.465], glow: 0.6 }).add(sph(0.022, 6, 5), '#ffffff', { p: [-0.175, 0.47, 0.465], glow: 0.6 })
    .add(sph(0.075, 8, 6), '#ffab9a', { p: [0.34, 0.29, 0.31], s: [1, 0.6, 0.6] }).add(sph(0.075, 8, 6), '#ffab9a', { p: [-0.34, 0.29, 0.31], s: [1, 0.6, 0.6] })
    .add(sph(0.12, 10, 8), fur, { p: [0.45, 0.5, -0.02] }).add(sph(0.12, 10, 8), fur, { p: [-0.45, 0.5, -0.02] })
    .add(sph(0.065, 8, 6), furL, { p: [0.5, 0.5, 0.05] }).add(sph(0.065, 8, 6), furL, { p: [-0.5, 0.5, 0.05] })
    .add(dome(0.45, 20), coat, { p: [0, 0.54, -0.02], s: [1.04, 0.86, 1.04], top: coatL }).add(cyl(0.52, 0.72, 0.09, 24), coat, { p: [0, 0.55, -0.1], r: [-0.12, 0, 0], s: [1, 1, 1.12] })
    .add(tor(0.47, 0.035), coatD, { p: [0, 0.6, -0.03], r: [Math.PI / 2, 0, 0] }).build();
  M.arm = G().add(cap(0.14, 0.38), coat, { p: [0, -0.24, 0] }).add(sph(0.14, 10, 8), fur, { p: [0, -0.54, 0.02] }).build();
  M.leg = G().add(cap(0.15, 0.12), C.tealD, { p: [0, -0.14, 0] }).add(box(0.28, 0.17, 0.44, 0.08), C.teal, { p: [0, -0.3, 0.07] }).build();
  M.tail = G().add(tube([[0, 0, 0], [0, -0.1, -0.4], [0, -0.05, -0.8], [0, 0.12, -1.1]], 0.16, 14, 9), fur).add(sph(0.16, 10, 8), fur, { p: [0, 0.12, -1.1], s: [0.95, 0.95, 1.3] }).build();
  M.pack = G().add(box(0.72, 0.78, 0.42, 0.16), '#c4824d', { p: [0, 0, 0] }).add(box(0.76, 0.3, 0.46, 0.12), '#a9683a', { p: [0, 0.3, 0] }).add(box(0.42, 0.28, 0.16, 0.07), '#d99a62', { p: [0, -0.12, -0.24] }).add(cap(0.13, 0.62), C.teal, { p: [0, 0.54, 0], r: [0, 0, Math.PI / 2] }).build();
  return M;
}
export const toolGeo = [
  () => null,
  () => { const g = G().add(cyl(0.045, 0.045, 1.9, 8), C.wood, { p: [0, 0.35, 0] }).add(box(1.0, 0.1, 0.1, 0.04), C.coral, { p: [0, -0.6, 0] }); for (let i = -4; i <= 4; i++) g.add(cap(0.025, 0.2, 6), C.greyD, { p: [i * 0.11, -0.74, 0.04], r: [-0.35, 0, 0] }); return g.build(); },
  () => { const g = G().add(cyl(0.045, 0.045, 1.8, 8), C.blue, { p: [0, 0.4, 0] }).add(tor(0.36, 0.045), C.white, { p: [0, -0.8, 0.05], r: [0.5, 0, 0] }); g.add(new THREE.ConeGeometry(0.34, 0.6, 12, 3, true), '#bfe6e0', { p: [0, -0.86, -0.28], r: [-1.1, 0, 0] }); return g.build(); },
  () => G().add(cyl(0.07, 0.07, 1.3, 10), C.greyD, { p: [0, -0.1, 0] }).add(box(0.62, 0.2, 0.34, 0.09), C.teal, { p: [0, -0.8, 0.08] }).add(sph(0.26), C.yellow, { p: [0, 0.35, -0.05], s: [1, 1.2, 1] }).add(tor(0.2, 0.05), C.white, { p: [0, 0.35, -0.05], r: [Math.PI / 2, 0, 0] }).build(),
  () => G().add(cyl(0.06, 0.06, 1.3, 10), C.navy, { p: [0, 0, 0] }).add(tor(0.32, 0.13, Math.PI, 14), C.red, { p: [0, -0.78, 0], r: [0, 0, 0] }).add(cyl(0.13, 0.13, 0.2), C.white, { p: [0.32, -0.88, 0] }).add(cyl(0.13, 0.13, 0.2), C.white, { p: [-0.32, -0.88, 0] }).build(),
  () => G().add(cyl(0.05, 0.05, 1.5, 10), '#6a5a9c', { p: [0, 0, 0] }).add(tor(0.36, 0.09, 4.4, 20), '#fff0b8', { p: [0, -0.75, 0], r: [0.2, 0, 0.9], glow: 1.2 }).add(sph(0.12), '#9fe8ff', { p: [0, -0.75, 0], glow: 1.4 }).build(),
];

// ---- Fahrzeuge. Blickrichtung +z
const wheel = (r, w, tyre = C.ink, hub = C.white) => G().add(tor(r * 0.72, r * 0.32, TAU, 22), tyre, { r: [0, Math.PI / 2, 0], s: [1, 1, w / (r * 0.64)] }).add(cyl(r * 0.5, r * 0.5, w * 0.7, 16), hub, { r: [0, 0, Math.PI / 2] }).add(cyl(r * 0.18, r * 0.18, w * 0.95, 12), C.yellow, { r: [0, 0, Math.PI / 2] });
export const wheelGeo = { wagen: () => wheel(0.36, 0.18, C.red, C.cream).build(), buggy: () => wheel(0.62, 0.5).build() };
export const vehicleGeo = {
  wagen: () => { const g = G().add(box(1.3, 0.12, 2.0, 0.05), C.woodD, { p: [0, 0.55, -1.9] }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.add(box(0.08, 0.17, 2.0, 0.04), i % 2 ? C.wood : C.woodL, { p: [s * 0.64, 0.7 + i * 0.19, -1.9] }); g.add(box(1.3, 0.5, 0.08, 0.04), C.woodL, { p: [0, 0.86, -1.9 + s * 0.98] }); } return g.add(cyl(0.04, 0.04, 1.5, 8), C.greyD, { p: [0, 0.75, -0.45], r: [1.25, 0, 0] }).build(); },
  buggy: () => G().add(box(1.7, 0.42, 3.1, 0.2), C.coral, { p: [0, 0.8, 0] }).add(box(1.5, 0.3, 0.9, 0.14), '#ff9a86', { p: [0, 1.02, 1.05] }).add(box(1.72, 0.12, 0.5, 0.06), C.cream, { p: [0, 0.68, 1.5] })
    .add(box(0.95, 0.28, 0.6, 0.12), C.cream, { p: [0, 1.05, -0.05] }).add(box(0.95, 0.7, 0.2, 0.1), C.cream, { p: [0, 1.36, -0.36], r: [-0.15, 0, 0] })
    .add(box(1.75, 0.5, 1.15, 0.08), C.woodL, { p: [0, 1.15, -1.15] }).add(box(1.5, 0.45, 0.95, 0.04), C.woodD, { p: [0, 1.22, -1.15] })
    .add(tube([[-0.75, 1, 0.5], [-0.72, 2.1, 0.1], [0.72, 2.1, 0.1], [0.75, 1, 0.5]], 0.06, 24), C.white).add(tube([[-0.75, 1, -0.5], [-0.72, 2.1, -0.45], [0.72, 2.1, -0.45], [0.75, 1, -0.5]], 0.06, 24), C.white)
    .add(box(1.7, 0.1, 1.0, 0.05), C.teal, { p: [0, 2.13, -0.18] }).add(sph(0.17, 12, 8), '#fff3c0', { p: [0.52, 1.02, 1.5], glow: 1 }).add(sph(0.17, 12, 8), '#fff3c0', { p: [-0.52, 1.02, 1.5], glow: 1 })
    .add(tor(0.2, 0.035, TAU, 14), C.ink, { p: [0, 1.35, 0.52], r: [-0.6, 0, 0] }).build(),
  gleiter: () => G().add(tor(1.5, 0.42, TAU, 30), C.navy, { p: [0, 0.45, 0], r: [Math.PI / 2, 0, 0], s: [0.9, 1.25, 1] }).add(cyl(1.3, 1.45, 0.4, 26), C.cream, { p: [0, 0.82, 0], s: [0.95, 1, 1.28] }).add(tor(1.32, 0.07, TAU, 30), C.teal, { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0], s: [0.95, 1.28, 1] })
    .add(box(0.95, 0.3, 0.7, 0.13), C.teal, { p: [0, 1.15, 0.1] }).add(box(0.95, 0.7, 0.2, 0.1), C.teal, { p: [0, 1.45, -0.25], r: [-0.15, 0, 0] }).add(tor(0.72, 0.09, TAU, 24), C.yellow, { p: [0, 1.75, -1.55] }).add(box(0.12, 0.7, 0.3, 0.05), C.yellow, { p: [0, 1.2, -1.5] })
    .add(box(1.4, 0.36, 0.8, 0.1), C.woodL, { p: [0, 1.12, -0.85] }).add(sph(0.18), '#fff3c0', { p: [0, 1.1, 1.62], glow: 1 }).add(box(1.1, 0.45, 0.06, 0.03), '#bfe9f2', { p: [0, 1.35, 0.95], r: [-0.5, 0, 0], glow: 0.15 }).build(),
  krabbler: () => G().add(sph(1.6, 26, 18), C.coral, { p: [0, 2.3, 0], s: [1.3, 0.62, 1], top: '#ff9d85' }).add(tor(1.52, 0.14, TAU, 30), C.cream, { p: [0, 2.15, 0], r: [Math.PI / 2, 0, 0], s: [1.32, 1.02, 1] })
    .add(cyl(0.8, 0.9, 0.4, 20), C.navy, { p: [0, 3.1, 0.1] }).add(box(0.9, 0.7, 0.2, 0.1), C.cream, { p: [0, 3.55, -0.42] }).add(box(2.2, 0.75, 1.0, 0.14), C.woodL, { p: [0, 3.0, -1.25] })
    .add(cyl(0.07, 0.07, 0.8, 8), C.coral, { p: [0.6, 3.1, 1.15], r: [0.2, 0, 0] }).add(cyl(0.07, 0.07, 0.8, 8), C.coral, { p: [-0.6, 3.1, 1.15], r: [0.2, 0, 0] }).add(sph(0.27), C.white, { p: [0.6, 3.55, 1.23], glow: 0.35 }).add(sph(0.27), C.white, { p: [-0.6, 3.55, 1.23], glow: 0.35 }).add(sph(0.13), C.ink, { p: [0.6, 3.57, 1.44] }).add(sph(0.13), C.ink, { p: [-0.6, 3.57, 1.44] })
    .add(tor(0.35, 0.05, 2.2, 14), '#b84338', { p: [0, 2.35, 1.5], r: [0.2, 0, Math.PI + 0.47] }).build(),
};
export const propGeo = () => { const g = G(); for (let i = 0; i < 4; i++) g.add(box(0.14, 0.62, 0.05, 0.02), C.white, { p: [Math.sin(i * TAU / 4) * 0.32, Math.cos(i * TAU / 4) * 0.32, 0], r: [0, 0.4, -i * TAU / 4] }); return g.build(); };
export const crabLeg = () => G().add(cap(0.16, 1.1), C.coral, { p: [0.65, 0.35, 0], r: [0, 0, -1.05] }).add(sph(0.2, 10, 8), C.cream, { p: [1.25, 0.62, 0] }).add(cap(0.13, 1.7), '#e8604f', { p: [1.65, -0.42, 0], r: [0, 0, 0.36] }).build();
export const crabClaw = () => G().add(cap(0.18, 0.9), C.coral, { p: [0, 0, 0.5], r: [Math.PI / 2, 0, 0] }).add(sph(0.52), C.coral, { p: [0, 0, 1.35], s: [0.8, 0.7, 1.1] }).add(sph(0.3), C.cream, { p: [0.2, 0, 1.95], s: [0.5, 0.6, 1.4], r: [0, -0.15, 0] }).add(sph(0.3), C.cream, { p: [-0.2, 0, 1.95], s: [0.5, 0.6, 1.4], r: [0, 0.15, 0] }).build();


// ---- Tiere
export const gullGeo = { body: () => G().add(cap(0.22, 0.55), C.white, { r: [Math.PI / 2, 0, 0] }).add(sph(0.2, 12, 8), C.white, { p: [0, 0.1, 0.5] }).add(new THREE.ConeGeometry(0.06, 0.24, 6), C.yellowD, { p: [0, 0.08, 0.76], r: [Math.PI / 2, 0, 0] }).build(), wing: () => G().add(sph(0.5, 10, 6), C.white, { p: [0.62, 0, 0], s: [1.35, 0.1, 0.42] }).add(sph(0.2, 8, 5), C.greyD, { p: [1.3, 0, -0.02], s: [1, 0.24, 0.6] }).build() };
export const crabGeo = () => { const g = G().add(sph(0.3, 14, 10), C.coral, { p: [0, 0.26, 0], s: [1.3, 0.7, 1] }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.add(cap(0.045, 0.24, 6), '#e8604f', { p: [s * 0.42, 0.13, -0.14 + i * 0.14], r: [0, 0, s * 0.8] }); g.add(sph(0.13, 8, 6), C.coral, { p: [s * 0.36, 0.3, 0.32] }).add(sph(0.06, 6, 5), C.ink, { p: [s * 0.11, 0.52, 0.2] }); } return g.build(); };
