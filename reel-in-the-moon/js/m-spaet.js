// Werkzeuge, Fahrzeuge und Maschinen für die späten Gebiete samt ihren bewegten Teilen.
import { toolGeo, vehicleGeo } from './m-figuren.js';
import { machineGeo, machineMove } from './m-masch.js';

// Griff im Ursprung, Arbeitsseite nach -y
export const TOOL_S = [() => toolGeo[5](), () => toolGeo[4]()];
export const VEH_S = { schnecke: () => vehicleGeo.krabbler(), luftwal: () => vehicleGeo.gleiter() };
// Bewegte Teile je Fahrzeug: f Bauanleitung, p Ort, wie(teil, Zeit, Tempo, sammelt)
export const TEIL_S = { schnecke: [], luftwal: [] };
// Ganzer Rumpf: rumpf(körper, Zeit, Tempo)
export const RUMPF_S = { schnecke: (b, T, v) => { b.position.y = Math.sin(T * (2 + v * 0.3)) * 0.04; }, luftwal: (b, T) => { b.position.y = Math.sin(T * 1.4) * 0.18; } };
export const MASCH_S = { ofen: () => machineGeo.polisher(), praege: () => machineGeo.packer() };
export const MOVE_S = { ofen: () => machineMove.polisher(), praege: () => machineMove.packer() };
export const MOVE_Y = { ofen: 1.55, praege: 1.8 };
// rege(teil, maschine, Zeit): t.kick springt auf 1, wenn ein Stück durchläuft
export const REGE_S = { ofen: (m, t, T) => { m.rotation.x = T * 6; }, praege: (m, t) => { m.position.y = 2.0 - Math.sin(Math.min(1, t.kick * 1.2) * Math.PI) * 0.62; } };
