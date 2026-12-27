// Sammelpunkt aller Modelle. Jedes Teilmodul gehört zu einem Bereich.
export * from './geo.js';
export * from './m-figuren.js';
export * from './m-bauten.js';
export * from './m-natur.js';
export * from './m-tor.js';

// Die äußeren Gebiete bringen ihre Modelle selbst mit und hängen sie an die Listen an
import { itemGeo } from './m-fund.js';
import { decoGeo } from './m-natur.js';
import { wandGeo, torBau } from './m-tor.js';
import { toolGeo, vehicleGeo } from './m-figuren.js';
import { machineGeo, machineMove } from './m-masch.js';
import { TOOL_S, VEH_S, MASCH_S, MOVE_S } from './m-spaet.js';
export { TEIL_S, RUMPF_S, MOVE_Y, REGE_S } from './m-spaet.js';
import * as A from './gebiet-a.js';
import * as B from './gebiet-b.js';
Object.assign(itemGeo, A.ITEM_A, B.ITEM_B); Object.assign(decoGeo, A.DECO_A, B.DECO_B); wandGeo.push(...A.WAND_A, ...B.WAND_B); torBau.push(...A.TOR_A, ...B.TOR_B);
toolGeo.push(...TOOL_S); Object.assign(vehicleGeo, VEH_S); Object.assign(machineGeo, MASCH_S); Object.assign(machineMove, MOVE_S);
