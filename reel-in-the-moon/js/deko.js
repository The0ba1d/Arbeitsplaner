// Bewuchs, Steine, Pfützen und Fundstellen in der Landschaft.
import * as THREE from 'three';
import { REGIONS, ALT } from './data.js';
import { B, CELL, height, altHoehe, regionAt, randomSpot, SPOTS, FIND_POS, PLACES } from './world.js';
import { baueWege, wege, wegNah } from './weg.js';
import { baueGrenzen, teile, tore, wandNah, HOCH } from './grenze.js';
import { clamp, lerp, smooth, fbm, noise, rng, TAU } from './util.js';
import * as M from './models.js';
import { GROSS_A, WZ_A, bewuchsA } from './gebiet-a.js';
import { GROSS_B, WZ_B, bewuchsB } from './gebiet-b.js';
import { U, scene, camera, clay, quality, sun, NOISE } from './gfx.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler();

export const obstacles = []; // { x, z, r }
const decoCells = new Map(); // Feld → Dekoration, die beim Bauen weichen darf
const ck = (x, z) => Math.round(x / CELL) * 4096 + Math.round(z / CELL);
const merke = d => { const k = ck(d.x, d.z), l = decoCells.get(k); if (l) l.push(d); else decoCells.set(k, [d]); };
export function clearDeco(x, z) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const k = ck(x + a * CELL, z + b * CELL), l = decoCells.get(k); if (!l) continue;
    decoCells.set(k, l.filter(d => { if (Math.hypot(d.x - x, d.z - z) > 1.9 + d.r) return true; d.f.M.fill(0, d.i * 16, d.i * 16 + 16); bestand.neu = true; if (d.o) d.o.r = 0; return false; }));
  }
}

// ---- Bestand: jede Sorte liegt in Feldern von 20 m. Sobald sich die Kamera merklich bewegt, werden die sichtbaren Felder in
// drei Puffer je Sorte kopiert: nah (feines Modell), fern (grobes Modell) und Schatten (grobes Modell, nur für das Schattenbild).
// So bleibt es bei wenigen Zeichenaufrufen, und Kleines dünnt mit der Entfernung und der Qualitätsstufe aus.
const FELD = 20, sorten = [], formen = {};
const STUFE = [ // dichte Anteil des losen Bewuchses, fein Reichweite der feinen Modelle, weit Faktor auf die Sichtweite
  { dichte: 0.32, fein: 0, weit: 0.6 }, { dichte: 0.5, fein: 40, weit: 0.75 }, { dichte: 0.85, fein: 68, weit: 1 }, { dichte: 1, fein: 105, weit: 1.35 },
];
class Sorte {
  constructor(name, o) { Object.assign(this, { name, wind: 0, fein: 1, sicht: 0, schatten: true }, o); this.felder = new Map(); this.n = 0; this.hoch = 0; sorten.push(this); }
  dazu(x, y, z, q, sx, sy, sz, r, g, b) {
    const k = Math.floor(x / FELD) * 4096 + Math.floor(z / FELD); let f = this.felder.get(k); if (!f) this.felder.set(k, f = { m: [], c: [], n: 0, y0: 1e9, y1: -1e9, x: (Math.floor(x / FELD) + 0.5) * FELD, z: (Math.floor(z / FELD) + 0.5) * FELD });
    _m.compose(_p.set(x, y, z), q, _s.set(sx, sy, sz)); for (const v of _m.elements) f.m.push(v); f.c.push(r, g, b); f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y); f.s = Math.max(f.s || 0, sx, sy); this.n++; return { f, i: f.n++, x, z };
  }
  fertig() {
    const D = M.decoGeo, mat = clay(this.wind, {}, true), netz = (g, schatten) => { const m = new THREE.InstancedMesh(g, mat, this.n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = schatten; m.receiveShadow = true; bestand.add(m); return m; };
    const [nah, fern] = formen[this.name] ??= this.name === 'laterne' ? [M.lampGeo(), M.lampGeo()] : this.wand ? [2, 0].map(d => { const alt = M.detail(); M.detail(d); const g = M.wandGeo[this.wand](); M.detail(alt); return g; }) : [D[this.name](1), D[this.name](0)]; nah.computeBoundingSphere(); this.gross = nah.boundingSphere.radius + nah.boundingSphere.center.length(); nah.computeBoundingBox(); this.hoch = nah.boundingBox.max.y;
    this.nah = netz(nah, false); this.fern = netz(fern, false); if (this.schatten) { // eigener Schatten-Puffer: im Hauptbild leer, nur im Schattenbild gefüllt
      const m = this.dunkel = netz(fern, true); m.receiveShadow = false; m.zahl = 0; m.onBeforeShadow = () => { m.count = m.zahl; }; m.onAfterShadow = () => { m.count = 0; };
    }
    for (const f of this.felder.values()) { f.M = new Float32Array(f.m); f.C = new Float32Array(f.c); f.m = f.c = null; f.r = FELD * 0.71 + this.gross * f.s; f.y = (f.y0 + f.y1) / 2; f.r = Math.hypot(f.r, (f.y1 - f.y0) / 2); }
  }
  fuelle(S, licht) {
    let a = 0, b = 0, c = 0; const lose = this.sicht > 0, weit = this.sicht * S.weit, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const f of this.felder.values()) {
      const d = Math.hypot(f.x - cx, f.y - cy, f.z - cz) - FELD * 0.5; if (d > (lose ? weit : U.fogR.value.y + 20)) continue;
      if (f.y1 + this.hoch * f.s < U.level.value - 7) continue; // tief unter Wasser
      let n = f.n; if (lose && !this.immer) { n = Math.round(n * S.dichte * smooth(weit, weit * 0.55, d)); if (!n) continue; }
      if (this.dunkel && Math.hypot(f.x - licht.x, f.z - licht.z) < licht.r + f.r) { this.dunkel.instanceMatrix.array.set(n === f.n ? f.M : f.M.subarray(0, n * 16), c * 16); c += n; }
      _kugel.center.set(f.x, f.y, f.z); _kugel.radius = f.r + 4; if (!_sicht.intersectsSphere(_kugel)) continue;
      const fein = d < S.fein * this.fein * STUFE.blick, m = fein ? this.nah : this.fern, o = fein ? a : b;
      m.instanceMatrix.array.set(n === f.n ? f.M : f.M.subarray(0, n * 16), o * 16); m.instanceColor.array.set(n === f.n ? f.C : f.C.subarray(0, n * 3), o * 3); if (fein) a += n; else b += n;
    }
    const lade = (m, n) => { m.visible = n > 0; if (!n) return; for (const [at, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * k); at.needsUpdate = true; } };
    this.nah.count = a; this.fern.count = b; lade(this.nah, a); lade(this.fern, b); if (this.dunkel) { this.dunkel.zahl = c; lade(this.dunkel, c); }
  }
}
const _sicht = new THREE.Frustum(), _kugel = new THREE.Sphere(), _vp = new THREE.Matrix4(), _alt = { p: new THREE.Vector3(1e9, 0, 0), q: new THREE.Quaternion(), l: 0, s: -1, r: 0, f: 0, fov: 0 };
export const bestand = new THREE.Group();
bestand.updateMatrixWorld = () => { // wird vor jedem Bild aufgerufen, rechnet aber nur nach merklicher Bewegung
  const s = clamp(quality.level, 0, 3), c = sun.shadow.camera, r = Math.max(c.right, c.top) * 1.42, L = _alt;
  if (!bestand.neu && L.s === s && L.r === r && L.fov === camera.fov * camera.aspect && L.p.distanceToSquared(camera.position) < 2.2 && Math.abs(L.q.dot(camera.quaternion)) > 0.99985 && Math.abs(L.l - U.level.value) < 0.5 && Math.abs(L.f - U.fogR.value.y) < 12) return;
  bestand.neu = false; STUFE.blick = Math.min(1, 0.36 / Math.tan(camera.fov * Math.PI / 360)); L.s = s; L.r = r; L.fov = camera.fov * camera.aspect; L.p.copy(camera.position); L.q.copy(camera.quaternion); L.l = U.level.value; L.f = U.fogR.value.y;
  camera.updateMatrixWorld(); _sicht.setFromProjectionMatrix(_vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const licht = { x: sun.target.position.x, z: sun.target.position.z, r }; for (const a of sorten) a.fuelle(STUFE[s], licht);
};

// ---- Raster mit 2 m Weite: Nähe zu großen Stücken, damit sich Kleines darum sammelt
const RX = Math.round((B.x1 - B.x0) / 2), RZ = Math.round((B.z1 - B.z0) / 2), nah = new Float32Array(RX * RZ);
const naehe = (x, z) => nah[clamp((z - B.z0) / 2 | 0, 0, RZ - 1) * RX + clamp((x - B.x0) / 2 | 0, 0, RX - 1)];
function stempel(x, z, r) { const i0 = Math.max(0, (x - r - B.x0) / 2 | 0), i1 = Math.min(RX - 1, (x + r - B.x0) / 2 | 0), j0 = Math.max(0, (z - r - B.z0) / 2 | 0), j1 = Math.min(RZ - 1, (z + r - B.z0) / 2 | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(B.x0 + i * 2 + 1 - x, B.z0 + j * 2 + 1 - z) / r; if (d < 1) nah[j * RX + i] = Math.max(nah[j * RX + i], 1 - d); } }

export const swirls = { mesh: null };
const RAUSCH = `${NOISE}
  float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.15;}`;
// Klare Priele: nasser Rand, Sand am Grund mit Lichtnetz, Himmel in der gekräuselten Oberfläche
const puddleMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { time: U.time, top: U.skyTop, hor: U.skyHor, sc: U.sunCol, sd: U.sunDir, amb: U.amb, fr: U.fogR },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=(uv*2.-1.)*1.15;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform float time;uniform vec3 top,hor,sc,sd,amb;uniform vec2 fr;varying vec2 u;varying vec3 w;${RAUSCH}
  void main(){
    float r=length(u)+(fb(w.xz*.55)-.5)*.62;float t=1.-r/.82; // t: 0 am Ufer, 1 in der Mitte
    if(t<-.3)discard;
    vec3 V=normalize(cameraPosition-w);vec2 q=w.xz;float dist=distance(cameraPosition,w),fein=smoothstep(150.,35.,dist);
    vec2 k1=q*1.5+vec2(time*.16,time*.11),k2=q*3.4-vec2(time*.21,-time*.17),e=vec2(.12,0.);
    float h0=vn(k1)+.4*vn(k2),hx=vn(k1+e.xy)+.4*vn(k2+e.xy*2.2),hz=vn(k1+e.yx)+.4*vn(k2+e.yx*2.2);
    vec3 N=normalize(vec3((h0-hx)*.62*fein,1.,(h0-hz)*.62*fein));
    vec3 li=amb*.34+sc*.2*max(sd.y,0.);
    float tief=smoothstep(0.,.75,t);
    vec2 g=q-V.xz/max(V.y,.25)*tief*.28+N.xz*tief*.35; // Blick auf den Grund, gebrochen
    vec3 sand=mix(vec3(.80,.62,.44),vec3(.92,.76,.55),fb(g*2.2));sand*=.9+.16*sin(g.y*7.+fb(g)*6.);
    vec3 c=sand*mix(vec3(.86,.94,.90),vec3(.22,.60,.62),tief);
    float n=abs(vn(g*1.9+vec2(time*.24,time*.1))-vn(g*2.3-vec2(time*.13,time*.27)));c+=vec3(.75,.95,.85)*smoothstep(.1,0.,n)*.32*smoothstep(.02,.3,t)*fein; // Lichtnetz
    c*=li*1.05;
    float f=.05+.95*pow(1.-max(dot(N,V),0.),3.4);vec3 R=reflect(-V,N);c=mix(c,mix(hor,top,pow(clamp(R.y,0.,1.),.5)),clamp(f*1.15+.1,0.,.88));
    vec3 H=normalize(sd+V);c+=sc*pow(max(dot(N,H),0.),700.)*1.3*fein;
    float wasser=smoothstep(.0,.035,t),saum=smoothstep(.05,.02,abs(t-.018));
    c=mix(vec3(.36,.25,.19)*li*.9,c,wasser);c=mix(c,(hor*.5+sc*.22),saum*.42);
    float a=mix(smoothstep(-.3,-.02,t)*.42,mix(.72,.95,tief),wasser);a=max(a,saum*.6);
    gl_FragColor=vec4(c,a*(1.-smoothstep(fr.x,fr.y,dist)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
// Fundstellen: Spirale, mit dem Finger in den Sand gezogen. Furche dunkel, Grat hell je nach Sonnenstand, nachts glimmt sie
const swirlMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { time: U.time, night: U.night, sd: U.sunDir, sc: U.sunCol, amb: U.amb, fr: U.fogR },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv*2.-1.;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float time,night;uniform vec3 sd,sc,amb;uniform vec2 fr;varying vec2 u;varying vec3 w;${RAUSCH}
  float tal(vec2 p){float r=length(p);if(r>1.)return 0.;float a=atan(p.y,p.x),wo=(vn(p*3.+w.xz*.1)-.5)*.05;
    float s=fract((a/6.28318+(r+wo)*2.35)*1.);s=abs(s-.5)*2.; // eine Spirale, von innen nach außen
    float g=smoothstep(.42,.0,s)*smoothstep(.98,.86,r)*smoothstep(.02,.12,r);
    float w2=smoothstep(.75,.45,abs(s-.62)*3.)*.42*smoothstep(1.,.85,r)*smoothstep(.05,.16,r); // aufgeworfener Rand
    float x=smoothstep(.075,.03,abs(r-.955+wo));return -g+w2-x*.75;}
  void main(){float r=length(u);if(r>1.)discard;vec2 e=vec2(.012,0.);float h=tal(u),dx=tal(u+e.xy)-tal(u-e.xy),dz=tal(u+e.yx)-tal(u-e.yx);
    vec3 L=normalize(vec3(sd.x,max(sd.y,.25),sd.z));vec3 N=normalize(vec3(-dx*.95,1.,dz*.95));float l=dot(N,L)-L.y; // u.y zeigt gegen z
    float dunkel=clamp(-l*1.5,0.,1.)*.55+clamp(-h,0.,1.)*.34,hell=clamp(l*1.7,0.,1.)*.75+clamp(h,0.,1.)*.25;
    vec3 li=amb*.36+sc*.24;vec3 c=mix(vec3(.26,.15,.17)*li,vec3(1.,.93,.78)*li,hell/(hell+dunkel+.001));float a=clamp(dunkel+hell,0.,.85);
    float lauf=pow(.5+.5*sin(r*5.+atan(u.y,u.x)-time*.9),5.)*clamp(-h,0.,1.);float glut=lauf*mix(.16,.75,night)+clamp(-h,0.,1.)*night*.32; // Glimmen zeigt den Weg
    vec2 z=floor(u*40.);float ko=step(.985,h21(z))*smoothstep(.42,.1,length(fract(u*40.)-.5))*pow(.5+.5*sin(time*2.4+h21(z+4.)*40.),8.);glut+=ko*.8;
    c=mix(c,vec3(1.25,1.02,.62),clamp(glut,0.,1.));a=max(a,glut*.8);
    gl_FragColor=vec4(c,a*(1.-smoothstep(fr.x,fr.y,distance(cameraPosition,w))));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

export function buildDecor() {
  let r = rng(99); const D = M.decoGeo;
  for (const k in PLACES) obstacles.push({ x: PLACES[k].x, z: PLACES[k].z, r: PLACES[k].solid });
  const free = (x, z, pad) => !SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + pad) && !FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 2 + pad) && Math.hypot(x - 10, z + 4) > 30 && !obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad);
  const alle = {}, sorte = (n, o) => alle[n + !!o.sicht] ??= new Sorte(n, o); // fester und loser Bestand getrennt, nur der lose dünnt aus
  // Fester Teil: Reihenfolge und Zufallsfolge bestimmen die Hindernisse, hier nichts umstellen
  const place = (geo, region, n, o = {}) => {
    const list = [];
    let cx = 0, cz = 0;
    for (let t = 0; list.length < n && t < n * 12; t++) {
      let p;
      if (o.clump && list.length % o.clump) p = [cx + (r() - 0.5) * (o.spread || 9), cz + (r() - 0.5) * (o.spread || 9)];
      else { p = randomSpot(region, r, REGIONS[region].level + (o.min ?? 0.4), o.pad || 1.04, region < ALT); if (!p || (region >= ALT && amWz(region, p, (o.solid || 0.6) + 2))) continue; cx = p[0]; cz = p[1]; }
      if (!free(p[0], p[1], o.solid || 0.6)) continue;
      const s = lerp(o.s?.[0] ?? 0.8, o.s?.[1] ?? 1.3, r()), y = height(p[0], p[1]);
      if (o.minH && (region < ALT ? altHoehe : height)(p[0], p[1]) < o.minH) continue;
      list.push([p[0], y - (o.sink || 0.05) * s, p[1], s, r() * TAU, (r() - 0.5) * (o.tilt || 0.12)]);
      let ob = null; if (o.solid) obstacles.push(ob = { x: p[0], z: p[1], r: o.solid * s });
      list[list.length - 1].ob = ob;
    }
    const S = sorte(geo, { wind: o.sway || 0, fein: o.fein || 1, schatten: o.shadow !== false }), tc = new THREE.Color();
    list.forEach((l, i) => {
      const v = 0.9 + r() * 0.18, g = 0.97 + r() * 0.06; tc.set(o.farben ? o.farben[i % o.farben.length] : '#ffffff');
      _q.setFromEuler(_e.set(l[5], o.kamm ? wind(l[0], l[2]) + (l[4] / TAU - 0.5) * 1.6 : l[4], l[5] * 0.7)); if (o.neig) { hang(l[0], l[2], _q2, o.neig); _q.premultiply(_q2); }
      const d = S.dazu(l[0], l[1], l[2], _q, l[3], l[3], l[3], v * tc.r, v * g * tc.g, v * tc.b); if (o.rund) stempel(l[0], l[2], o.rund * l[3]);
      if (l.ob) l.ob.d = d; if (l.ob && l.ob.r > 0.9) return; d.r = o.solid ? 0.2 : 0.35 * l[3]; d.o = l.ob; merke(d);
    });
  };
  place('grass', 0, 260, { clump: 9, spread: 11, s: [0.8, 1.6], sway: 0.05, minH: 1.4, kamm: 1, rund: 2.4 }); place('rock', 0, 26, { s: [0.5, 1.5], min: -2.5, rund: 4, neig: 0.8 }); place('starfish', 0, 26, { s: [0.7, 1.2], shadow: false, neig: 1 }); place('post', 0, 12, { clump: 6, spread: 6, rund: 2.6 });
  place('post', 1, 90, { clump: 9, spread: 12, s: [0.7, 1.4], tilt: 0.3, rund: 2.6 }); place('rock', 1, 60, { s: [0.4, 1.5], clump: 3, rund: 4, neig: 0.8, farben: ['#e4dcdc'] }); place('starfish', 1, 70, { s: [0.7, 1.4], shadow: false, neig: 1 }); place('grass', 1, 120, { clump: 8, spread: 7, s: [0.5, 1], sway: 0.05, kamm: 1, rund: 2.4, farben: ['#f2e6c4'] });
  place('fan', 2, 95, { clump: 4, s: [0.9, 2.1], sway: 0.022, rund: 2.2, fein: 0.8, farben: ['#ffffff', '#ffffff', '#ffe2b8', '#dcb8ff'] }); place('tubes', 2, 90, { clump: 3, s: [0.8, 2.2], rund: 2.4, farben: ['#ffffff', '#ffffff', '#ffb6c4'] }); place('brain', 2, 80, { clump: 3, s: [0.6, 2.4], rund: 2.6, neig: 0.8, farben: ['#ffffff', '#c9d4ff', '#ffffff'] }); place('anemone', 2, 120, { clump: 5, s: [0.7, 1.8], sway: 0.05, rund: 1.6 }); place('rock', 2, 40, { s: [0.8, 2.2], rund: 3.2, neig: 0.8, farben: ['#f6cfc6'] }); place('starfish', 2, 50, { s: [0.8, 1.5], shadow: false, neig: 1 });
  place('kelp', 3, 210, { clump: 6, spread: 15, s: [0.75, 1.35], sway: 0.022, solid: 0.25, rund: 3.4, kamm: 1 }); place('fern', 3, 220, { clump: 6, s: [0.8, 1.9], sway: 0.05, rund: 2.2 }); place('mossrock', 3, 42, { s: [0.7, 2.1], solid: 1.5, rund: 4 });
  place('wreck', 4, 9, { s: [0.95, 1.5], solid: 4.2, tilt: 0.3, sink: 0.6, pad: 0.85, rund: 9, fein: 1.6 }); place('anchor', 4, 18, { s: [0.8, 1.7], tilt: 0.9, sink: 0.4, rund: 2.8 }); place('container', 4, 22, { clump: 2, s: [0.9, 1.15], solid: 2.6, tilt: 0.35, sink: 0.4, rund: 5, farben: ['#e88a5c', '#e88a5c', '#4fa39c', '#d9b04e', '#5b86b8'] }); place('barrel', 4, 90, { clump: 5, spread: 5, tilt: 0.5, rund: 2 }); place('rock', 4, 60, { s: [0.7, 2.2], rund: 3.2, neig: 0.8, farben: ['#aeb2bc'] }); place('fern', 4, 60, { clump: 4, s: [0.6, 1.1], sway: 0.05, rund: 2, farben: ['#c9b87a'] });
  place('shroom', 5, 85, { clump: 3, spread: 13, s: [0.7, 2.6], solid: 0.4, rund: 2.2 }); place('spire', 5, 70, { clump: 3, spread: 16, s: [0.8, 2.6], solid: 1.0, rund: 2.8 }); place('glowgrass', 5, 300, { clump: 9, s: [0.8, 1.7], sway: 0.05, rund: 1.6 }); place('rock', 5, 30, { s: [0.6, 1.6], rund: 3, neig: 0.8, farben: ['#a795dc'] });
  { const x = 192, z = -352, S = sorte('whale', { fein: 1.6 }); S.dazu(x, height(x, z) - 0.2, z, _q.setFromAxisAngle(_up, 0.7), 1.25, 1.25, 1.25, 1, 1, 1); for (const [a, b, c] of [[0, 0, 8], [6, 9, 8], [12, 18, 8], [-6, -10, 6]]) stempel(x + a, z + b, c); }
  // Äußere Gebiete: eigene Zufallsfolge. Neue Hindernisse immer hier anhängen, nie dazwischen
  r = rng(4242); for (const w of [...WZ_A, ...WZ_B]) { const R = REGIONS[w.r], [x, z, , a] = R.wz, S = sorte(w.name, { fein: 2.2 }); S.dazu(x, height(x, z) + (w.y ?? -0.1), z, _q.setFromAxisAngle(_up, a), 1, 1, 1, 1, 1, 1); for (const [u, v, d] of w.fest) { const o = { x: x + u * Math.cos(a) + v * Math.sin(a), z: z - u * Math.sin(a) + v * Math.cos(a), r: d }; obstacles.push(o); stempel(o.x, o.z, d + 3); } }
  for (const g of [...GROSS_A, ...GROSS_B]) place(...g);
  baueWege([...obstacles, ...KRAM.map(k => ({ x: k[0], z: k[1], r: k[2] }))]); baueGrenzen(wege, obstacles); waende(sorte); laternen(sorte); bewuchs(sorte); for (const s of sorten) s.fertig(); bestand.neu = true; scene.add(bestand);
  priele(); strudel();
  // Große Hindernisse der äußeren Gebiete räumen die Einfahrt. Die alten bleiben stehen, ihre Lage steckt in Spielständen
  for (const T of tore) for (const o of obstacles) { if (!o.d || regionAt(o.x, o.z) < ALT) continue; const x = o.x - T.x, z = o.z - T.z; if (Math.abs(x * T.nx + z * T.nz) < 13 + o.r && Math.abs(x * T.nz - z * T.nx) < 8 + o.r) { o.d.f.M.fill(0, o.d.i * 16, o.d.i * 16 + 16); o.r = 0; bestand.neu = true; } }
  for (const T of tore) for (let a = -6; a <= 6; a += 2) for (let b = -5; b <= 5; b += 2.5) clearDeco(T.x + T.nz * a + T.nx * b, T.z - T.nx * a + T.nz * b); // Durchfahrten freihalten
}

// Wandstücke auf den Gebietsgrenzen. Wo ein Band durch eine offene Grenze führt, bekommt die Wand eine Lücke
const amWz = (r, p, d) => { const w = REGIONS[r].wz; return Math.hypot(p[0] - w[0], p[1] - w[1]) < w[2] + d; };
function waende(sorte) {
  const r = rng(717); for (const p of teile) {
    if (p.tor >= 0) continue; const S = sorte('wand' + p.r, { wand: p.r, wind: p.r === 3 ? 0.022 : 0, fein: 0.75 }), s = regionAt(p.x + (p.z1 - p.z0), p.z - (p.x1 - p.x0)) === p.r ? 1 : -1, v = 0.93 + r() * 0.12, spiegel = r() < 0.5 && p.r !== 1 ? -1 : 1;
    p.d = S.dazu(p.x, (height(p.x0, p.z0) + height(p.x1, p.z1)) / 2 - 0.1, p.z, _q.setFromAxisAngle(_up, Math.atan2((p.z1 - p.z0) * s, -(p.x1 - p.x0) * s) + (spiegel < 0 ? Math.PI : 0)), p.l / 2.2 * 1.02, 0.94 + r() * 0.12, 1, v, v, v); stempel(p.x, p.z, 2.6);
  }
}
export function luecke(x, z, n) { // Band im Wandbereich gesetzt (n 1) oder abgebaut (n -1)
  wandNah(x, z, 2.1, p => { if (p.tor >= 0) return false; p.luecke += n; const { f, i } = p.d, at = i * 16; p.M ||= f.M.slice(at, at + 16); if (p.luecke > 0) f.M.fill(0, at, at + 16); else f.M.set(p.M, at); bestand.neu = true; return false; });
}

// Vorherrschende Windrichtung, dreht sich langsam über die Karte
const wind = (x, z) => 0.5 + noise(x * 0.012 + 3, z * 0.012) * 0.9;
function hang(x, z, q, k = 1) { const e = 0.8, nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e); return q.setFromUnitVectors(_up, _p.set(nx * k, 2 * e, nz * k).normalize()); }

// ---- Loser Bewuchs: eigene Zufallsfolge, nie fest. Er sammelt sich um große Stücke und entlang weicher Linien, dazwischen bleibt es ruhig
// Boote, Strandkörbe und Steg aus game.js: nichts durch sie hindurchwachsen lassen
const KRAM = [[-26, -20, 3.6], [-31, -14, 3], [46, 14, 3.3], [-14, -140, 3.9], [38, -120, 3.4], [-34, -165, 4.1], [34, -14, 1.6], [38, -9, 1.6], [40.5, -3.5, 1.6], [-6, 34, 1.6], [0, 37, 1.6], [44, -20, 2], [48, -21.5, 2], [52, -23, 2]];
function bewuchs(sorte) {
  const r = rng(2024), eimer = new Map(), E = 8; for (const o of obstacles) for (let i = Math.floor((o.x - o.r) / E); i <= Math.floor((o.x + o.r) / E); i++) for (let j = Math.floor((o.z - o.r) / E); j <= Math.floor((o.z + o.r) / E); j++) { const k = i * 4096 + j; if (!eimer.has(k)) eimer.set(k, []); eimer.get(k).push(o); }
  const frei = (x, z, pad) => !wandNah(x, z, 1.3 + pad) && wegNah(x, z) < 0.5 - pad * 0.25 && !KRAM.some(o => (o[0] - x) ** 2 + (o[1] - z) ** 2 < o[2] ** 2) && !SPOTS.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < (s.r + 0.4 + pad) ** 2) && !FIND_POS.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 4.8) && !eimer.get(Math.floor(x / E) * 4096 + Math.floor(z / E))?.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r * 0.8 + pad) ** 2);
  const linie = (x, z, f, w, s = 0) => smooth(w, w * 0.25, Math.abs(noise(x * f + s, z * f * 1.3 + s))), ruhe = (x, z, s = 0) => smooth(-0.25, 0.25, noise(x * 0.035 + 50 + s, z * 0.035 + s)); // 0 = Freifläche
  const tc = new THREE.Color();
  // dichte(x, z, y) von 0 bis 1 entscheidet je Punkt, gruppe streut mehrere Stücke um jeden Treffer
  const saeen = (name, reg, n, dichte, o = {}) => {
    const S = sorte(name, { wind: o.wind || 0, sicht: o.sicht || 95, fein: o.fein ?? 0.75, schatten: !!o.schatten }), R = REGIONS[reg]; let gx = 0, gz = 0, rest = 0;
    for (let t = 0, k = 0; k < n && t < n * 14; t++) {
      let x, z; if (rest > 0) { rest--; const a = r() * TAU, d = Math.sqrt(r()) * (o.weite || 2); x = gx + Math.cos(a) * d; z = gz + Math.sin(a) * d; }
      else { const a = r() * TAU, d = Math.sqrt(r()) * R.r * 1.25; x = R.x + Math.cos(a) * d; z = R.z + Math.sin(a) * d; const y = height(x, z); if (y < R.level + (o.min ?? 0.5) || r() > dichte(x, z, y)) continue; if (o.gruppe) { gx = x; gz = z; rest = o.gruppe * (0.5 + r()) | 0; } }
      const y = height(x, z); if (y < R.level + (o.min ?? 0.5) || regionAt(x + (r() + r() - 1) * 22, z + (r() + r() - 1) * 22) !== reg) continue; // an den Grenzen mischt sich der Bewuchs
      const platz = Math.hypot(x - 10, z + 4) < 31; if (platz && !o.flach) continue; if (!frei(x, z, o.platz || 0)) continue;
      const s = lerp(o.s?.[0] ?? 0.8, o.s?.[1] ?? 1.25, r() ** 1.4), v = 0.9 + r() * 0.2, w = r() * 0.08 - 0.04; tc.set(o.farben ? o.farben[r() * o.farben.length | 0] : '#ffffff');
      hang(x, z, _q2, o.neig ?? 0.9); _q.setFromAxisAngle(_up, o.kamm ? wind(x, z) + (r() - 0.5) * o.kamm : r() * TAU).premultiply(_q2);
      const d = S.dazu(x, y - (o.sink ?? 0.02) * s, z, _q, s, s * (0.9 + r() * 0.25), s, v * (1 + w) * tc.r, v * tc.g, v * (1 - w) * tc.b); d.r = 0.3 * s; merke(d); if (o.stempel) stempel(x, z, o.stempel * s); k++;
    }
  };
  const gruen = (x, z, y) => smooth(0.12, 0.45, fbm(x * 0.05 + 3, z * 0.05 + 8) + (Math.hypot(x - 6, z - 2) > 34 ? 0.25 : -0.1) + smooth(4, 6, y)) * smooth(1.3, 2.2, y); // dieselbe Formel wie die Grasfarbe im Gelände
  const spuel = (y, l, w) => smooth(w, 0, Math.abs(y - l)); // Spülsaum auf fester Höhe

  // Land, das erst durch das Zusammenwachsen entstanden ist: große Pflanzen zuerst, das Kleine sammelt sich um sie
  const neu = (name, reg, n, r0, o = {}) => saeen(name, reg, n, (x, z) => altHoehe(x, z) < REGIONS[reg].level - 1 ? 0.35 + 0.65 * ruhe(x, z, 5) : 0, { sicht: 240, schatten: true, platz: 0.8, fein: 0.9, stempel: r0, ...o });
  neu('rock', 1, 40, 4, { s: [0.5, 1.6], gruppe: 2, weite: 3 }); neu('grass', 1, 60, 2.4, { s: [0.6, 1.2], gruppe: 6, wind: 0.05, farben: ['#f2e6c4'] });
  neu('brain', 2, 26, 2.6, { s: [0.8, 2.2], gruppe: 2, weite: 3, farben: ['#ffffff', '#c9d4ff'] }); neu('tubes', 2, 26, 2.4, { s: [0.9, 2], gruppe: 2, weite: 3, farben: ['#ffffff', '#ffb6c4'] }); neu('fan', 2, 30, 2.2, { s: [0.9, 1.9], gruppe: 2, weite: 3, wind: 0.022, farben: ['#ffffff', '#ffe2b8', '#dcb8ff'] }); neu('rock', 2, 16, 3.2, { s: [0.8, 2], farben: ['#f6cfc6'] });
  neu('kelp', 3, 70, 3.4, { s: [0.5, 0.95], gruppe: 4, weite: 6, wind: 0.022, sicht: 320, kamm: 1 }); neu('fern', 3, 70, 2.2, { s: [0.8, 1.7], gruppe: 4, weite: 3, wind: 0.05 }); neu('mossrock', 3, 14, 4, { s: [0.5, 1.1] });
  neu('barrel', 4, 26, 2, { s: [0.8, 1.2], gruppe: 3, weite: 2.6 }); neu('rock', 4, 40, 3.2, { s: [0.8, 2.2], gruppe: 2, weite: 3, farben: ['#aeb2bc'] }); neu('fern', 4, 40, 2, { s: [0.6, 1.1], gruppe: 3, wind: 0.05, farben: ['#c9b87a'] });
  neu('shroom', 5, 40, 2.2, { s: [0.8, 2.2], gruppe: 3, weite: 5 }); neu('spire', 5, 30, 2.8, { s: [0.7, 1.6], gruppe: 3, weite: 5 }); neu('glowgrass', 5, 90, 1.6, { s: [0.8, 1.6], gruppe: 7, wind: 0.05 });

  // Bucht: Dünen, Wiese, Spülsaum
  saeen('wiese', 0, 5200, (x, z, y) => gruen(x, z, y) * (0.3 + 0.7 * ruhe(x, z)), { wind: 0.05, s: [0.7, 1.7], kamm: 2, sicht: 130, fein: 0.6, flach: 1, gruppe: 7, weite: 2.6 });
  saeen('klee', 0, 460, (x, z, y) => gruen(x, z, y) * (1 - 0.7 * ruhe(x, z)), { flach: 1, gruppe: 5, weite: 1.6, s: [0.8, 1.5], sicht: 70 });
  saeen('nelke', 0, 330, (x, z, y) => gruen(x, z, y) * linie(x, z, 0.06, 0.3) + 0.12 * naehe(x, z), { wind: 0.05, gruppe: 7, weite: 1.9, s: [1, 1.9], sicht: 110, farben: ['#ffffff', '#ffffff', '#ffd9f0'] });
  saeen('margerite', 0, 330, (x, z, y) => gruen(x, z, y) * linie(x, z, 0.05, 0.3, 30), { wind: 0.05, gruppe: 8, weite: 2.3, s: [1, 1.9], sicht: 110 });
  saeen('distel', 0, 70, (x, z, y) => smooth(1.6, 2.2, y) * (0.2 + naehe(x, z)) * (1 - 0.6 * gruen(x, z, y)), { gruppe: 2, s: [1, 1.8], sicht: 110, schatten: true });
  saeen('grass', 0, 480, (x, z, y) => smooth(1.3, 1.9, y) * (0.12 + naehe(x, z) * 0.6 + linie(x, z, 0.035, 0.16, 8) * 0.5), { wind: 0.05, gruppe: 6, weite: 2.4, s: [0.6, 1.45], kamm: 1.6, sicht: 170, schatten: true });
  { const S = sorte('kiefer', { sicht: 420, fein: 1.3 }); for (const [x, z, k] of [[-43, -25, 1.25], [-39, -31, 1], [-34.5, -36, 1.2], [-47, -14, 0.9], [50, -4, 1.1], [54, 2, 0.85], [47, 27, 1.2], [30, 45, 1], [25, 49, 1.25]]) { const y = height(x, z); if (y < 1.5) continue; const d = S.dazu(x, y - 0.05, z, _q.setFromAxisAngle(_up, wind(x, z) * 0.6 + (r() - 0.5) * 0.8), k, k * (0.9 + r() * 0.2), k, 1, 1, 1); d.r = 0.6; merke(d); stempel(x, z, 5); } }
  for (const [reg, l] of [[0, 1.0], [1, -4.2]]) {
    const saum = (x, z, y) => spuel(y, l + 0.22 * noise(x * 0.05, z * 0.05), 0.34);
    saeen('splitter', reg, 230, (x, z, y) => saum(x, z, y) + 0.05 * naehe(x, z), { flach: 1, s: [0.7, 1.3], sicht: 60, min: 0.3, gruppe: 2 }); saeen('kiesel', reg, 240, (x, z, y) => saum(x, z, y) * 0.7 + naehe(x, z) * 0.45, { flach: 1, s: [0.6, 1.5], sicht: 75, min: 0.2, gruppe: 2 }); saeen('tang', reg, 120, (x, z, y) => saum(x, z, y) * linie(x, z, 0.04, 0.5, 3), { flach: 1, s: [0.7, 1.5], sicht: 80, min: 0.3, gruppe: 2 });
  }
  // Watt: Queller am Priel, Wurmhaufen auf dem Schlick, Tang und Seepocken
  const priel = (x, z) => smooth(0.2, 0.09, Math.abs(noise(x * 0.022 + 9, z * 0.03 + 2)));
  saeen('queller', 1, 2100, (x, z) => priel(x, z) * smooth(0.02, 0.07, Math.abs(noise(x * 0.022 + 9, z * 0.03 + 2))) * (0.2 + 0.8 * ruhe(x, z)) + naehe(x, z) * 0.12, { gruppe: 14, weite: 1.9, s: [0.6, 1.35], sicht: 105, schatten: true, farben: ['#ffffff', '#ffe0c0', '#ffc8b8', '#d8f0c0'] });
  lahnungen(sorte);
  saeen('wurm', 1, 420, (x, z) => (1 - ruhe(x, z)) * 0.8, { gruppe: 8, weite: 4, s: [0.7, 1.5], sicht: 60 }); saeen('seegras', 1, 360, (x, z) => priel(x, z) * (1 - ruhe(x, z, 9)), { wind: 0.05, gruppe: 9, weite: 1.6, s: [0.6, 1], kamm: 0.7, sicht: 100, farben: ['#d9cf9a'] });
  saeen('pocken', 1, 90, (x, z) => naehe(x, z), { gruppe: 2, s: [0.7, 1.5], sicht: 80 }); saeen('kiesel', 1, 160, (x, z) => priel(x, z) * 0.5 + naehe(x, z), { gruppe: 2, sicht: 75, s: [0.7, 1.6] }); saeen('tang', 1, 160, (x, z) => priel(x, z) + naehe(x, z) * 0.4, { gruppe: 2, sicht: 80, s: [0.8, 1.7] });
  // Koralle: Riffinseln mit dichtem Rand, dazwischen Sandstraßen
  const riff = (x, z) => naehe(x, z) * 1.1;
  saeen('hirsch', 2, 130, (x, z) => smooth(0.2, 0.7, riff(x, z)) * 0.8, { s: [0.6, 1.7], sicht: 170, schatten: true, gruppe: 2, weite: 2.4, fein: 0.65, farben: ['#ffffff', '#ffffff', '#ffe0c0', '#ffc4d8'] }); saeen('teller', 2, 75, (x, z) => smooth(0.15, 0.6, riff(x, z)) * 0.7, { s: [0.6, 1.6], sicht: 170, schatten: true });
  saeen('polyp', 2, 900, (x, z) => riff(x, z) ** 1.5 + linie(x, z, 0.03, 0.07) * 0.25, { gruppe: 7, weite: 1.5, s: [0.7, 1.7], sicht: 90, farben: ['#ffffff', '#ffffff', '#ffdca0', '#d9b8ff'] }); saeen('seeigel', 2, 90, (x, z) => riff(x, z), { gruppe: 2, weite: 1.2, s: [0.7, 1.5], sicht: 80, schatten: true });
  saeen('fan', 2, 60, (x, z) => smooth(0.35, 0.8, riff(x, z)), { wind: 0.022, s: [0.35, 0.8], sicht: 150, schatten: true, farben: ['#ffffff', '#ffe2b8', '#dcb8ff'], fein: 0.45 }); saeen('anemone', 2, 110, (x, z) => riff(x, z), { wind: 0.05, gruppe: 3, weite: 1.4, s: [0.4, 0.9], sicht: 110, schatten: true, fein: 0.7, farben: ['#ffffff', '#ffd0e4', '#fff0b0'] });
  saeen('kiesel', 2, 170, (x, z) => riff(x, z) + linie(x, z, 0.03, 0.1) * 0.2, { gruppe: 2, sicht: 75, farben: ['#ffd9cc'] }); saeen('splitter', 2, 220, (x, z) => linie(x, z, 0.03, 0.16) * 0.6 + riff(x, z) * 0.3, { gruppe: 3, sicht: 60, farben: ['#ffe4dc'] });
  // Kelp: junger Kelp unter dem hohen, Moos und Farn in Schattengruppen, Seegras in Strömungsbahnen, Blätter unter dem Kelp
  saeen('kelp', 3, 170, (x, z) => naehe(x, z), { wind: 0.022, gruppe: 2, weite: 2.6, s: [0.22, 0.6], kamm: 0.9, sicht: 260, schatten: true, fein: 0.7, platz: 0.1 });
  saeen('moos', 3, 1100, (x, z) => naehe(x, z) ** 1.4 + linie(x, z, 0.03, 0.08, 4) * 0.2, { gruppe: 7, weite: 1.8, s: [0.7, 2], sicht: 95 }); saeen('seegras', 3, 2000, (x, z) => linie(x, z, 0.028, 0.16, 20) * (0.3 + 0.7 * ruhe(x, z)) + naehe(x, z) * 0.15, { wind: 0.05, gruppe: 11, weite: 2.4, s: [0.8, 1.9], kamm: 0.6, sicht: 130 });
  saeen('laub', 3, 520, (x, z) => naehe(x, z) ** 1.3, { gruppe: 4, weite: 2.2, s: [0.8, 1.7], sicht: 80 }); saeen('blasen', 3, 260, (x, z) => naehe(x, z) * 0.8, { wind: 0.05, gruppe: 3, weite: 2, s: [0.8, 1.7], sicht: 130, schatten: true }); saeen('fern', 3, 260, (x, z) => naehe(x, z) ** 1.3, { wind: 0.05, gruppe: 3, weite: 1.8, s: [0.4, 1], sicht: 140, schatten: true });
  // Wrack: Trümmerfeld um die Schiffe
  const wrack = (x, z) => naehe(x, z);
  saeen('blasen', 4, 330, (x, z) => wrack(x, z) * 0.9, { wind: 0.05, gruppe: 5, weite: 2, s: [0.7, 1.6], sicht: 130, schatten: true, farben: ['#b59a78', '#c2b07c'] }); saeen('seegras', 4, 420, (x, z) => linie(x, z, 0.03, 0.12, 6) * ruhe(x, z) + wrack(x, z) * 0.25, { wind: 0.05, gruppe: 10, weite: 2, s: [0.6, 1.4], kamm: 0.7, sicht: 120, farben: ['#c4b488'] });
  saeen('planken', 4, 90, (x, z) => wrack(x, z), { gruppe: 1, s: [0.8, 1.6], sicht: 150, schatten: true }); saeen('netz', 4, 20, (x, z) => wrack(x, z) * 0.7, { s: [0.9, 1.6], sicht: 130, sink: 0.01 }); saeen('tau', 4, 34, (x, z) => wrack(x, z), { s: [0.8, 1.5], sicht: 110, schatten: true });
  saeen('pocken', 4, 170, (x, z) => wrack(x, z), { gruppe: 3, weite: 1.6, s: [0.8, 1.9], sicht: 95 }); saeen('kiesel', 4, 220, (x, z) => wrack(x, z) * 0.8 + linie(x, z, 0.03, 0.08) * 0.2, { gruppe: 2, sicht: 80, s: [0.8, 1.9], farben: ['#c2c6d0'] }); saeen('tang', 4, 170, (x, z) => wrack(x, z) * 0.7, { gruppe: 2, sicht: 85, s: [0.9, 1.9] });
  // Leuchttiefe: Lichtinseln in ruhigem Violett
  saeen('nadeln', 5, 260, (x, z) => naehe(x, z) * 0.8, { gruppe: 2, weite: 1.6, s: [0.5, 1.5], sicht: 160, schatten: true, platz: 0.1 }); saeen('flechte', 5, 620, (x, z) => naehe(x, z) ** 1.3 + linie(x, z, 0.028, 0.07) * 0.35, { gruppe: 5, weite: 1.8, s: [0.8, 2], sicht: 110 });
  saeen('rollfarn', 5, 380, (x, z) => naehe(x, z) ** 1.3 + linie(x, z, 0.028, 0.05) * 0.15, { wind: 0.05, gruppe: 5, weite: 1.7, s: [0.8, 1.9], sicht: 120 }); saeen('pilzchen', 5, 460, (x, z) => naehe(x, z) ** 1.2, { gruppe: 5, weite: 1.5, s: [0.8, 1.9], sicht: 110 });
  saeen('moosblau', 5, 620, (x, z) => naehe(x, z) ** 1.3, { gruppe: 6, weite: 1.7, s: [0.7, 1.9], sicht: 95  }); saeen('sporen', 5, 170, (x, z) => 0.1 + naehe(x, z), { wind: 0.05, gruppe: 1, s: [0.8, 1.6], sicht: 150, neig: 0 });
  const hilfe = { saeen, naehe, linie, ruhe, fbm, noise, smooth, wz: (i, x, z) => Math.hypot(x - REGIONS[i].wz[0], z - REGIONS[i].wz[1]) }; bewuchsA(hilfe); bewuchsB(hilfe);
}

// Laternen links und rechts am Weg, damit man auch nachts von Gebiet zu Gebiet findet
function laternen(sorte) {
  const S = sorte('laterne', { sicht: 260, fein: 1, schatten: true, immer: true }), da = []; let seite = 1;
  for (const w of wege) { let l = 9; for (let k = 1; k < w.length; k++) {
    const [x0, z0] = w[k - 1], [x1, z1] = w[k], d = Math.hypot(x1 - x0, z1 - z0); l += d; if (l < 20 || !d) continue;
    const nx = -(z1 - z0) / d * seite, nz = (x1 - x0) / d * seite, x = x1 + nx * 2.7, z = z1 + nz * 2.7;
    if (Math.hypot(x - 10, z + 4) < 34 || da.some(o => Math.hypot(o[0] - x, o[1] - z) < 14) || SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1) || FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 3) || obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.8)) continue;
    const e = S.dazu(x, height(x, z) - 0.05, z, _q.setFromAxisAngle(_up, Math.atan2(nz, -nx)), 1, 1, 1, 1, 1, 1); e.r = 0.6; merke(e); stempel(x, z, 2.4); da.push([x, z]); seite = -seite; l = 0;
  } }
}

// Buhnen aus Reisig: geschwungene Reihen, die den Blick durch das Watt führen
function lahnungen(sorte) {
  const r = rng(505), S = sorte('lahnung', { sicht: 190, fein: 0.9 }), R = REGIONS[1];
  for (const [x0, z0, a0, k, n] of [[-34, -88, -0.5, 0.05, 11], [22, -104, -1.2, -0.06, 10], [-48, -140, -0.2, -0.05, 12], [34, -150, 0.5, 0.06, 11], [-14, -172, 0.15, 0.04, 12], [46, -186, -0.7, 0.05, 8]]) {
    let x = x0, z = z0, a = a0; for (let i = 0; i < n; i++) {
      a += k + (r() - 0.5) * 0.08; x += Math.cos(a) * 3.3; z += Math.sin(a) * 3.3; const y = height(x, z); if (i % 5 === 3 || y < R.level + 0.5 || SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 2) || FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 4) || Math.hypot(x - 10, z + 4) < 34) continue;
      hang(x, z, _q2, 1); _q.setFromAxisAngle(_up, -a).premultiply(_q2); const v = 0.9 + r() * 0.2, d = S.dazu(x, y - 0.05, z, _q, 1, 0.9 + r() * 0.3, 1, v, v, v); d.r = 1.5; merke(d); stempel(x, z, 2.6);
    }
  }
}

// Pfützen und Priele im Watt: Ketten entlang der Rinnen, dazu einzelne Lachen
function priele() {
  const r = rng(77), l = [], ob = (x, z, p) => SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + p) || FIND_POS.some(s => Math.hypot(s.x - x, s.z - z) < 1.5 + p) || Math.hypot(x - 10, z + 4) < 30 || obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + p);
  for (let t = 0; l.length < 105 && t < 2600; t++) {
    const p = randomSpot(1, r, REGIONS[1].level + 0.6); if (!p) continue; const v = Math.abs(noise(p[0] * 0.022 + 9, p[1] * 0.03 + 2)); if (v > 0.07 && r() > 0.12) continue; if (ob(p[0], p[1], 1)) continue;
    const s = 1.1 + r() * r() * 3.4, q = s * (0.42 + r() * 0.35), a = Math.atan2(noise(p[0] * 0.022 + 9, (p[1] + 1) * 0.03 + 2) - noise(p[0] * 0.022 + 9, (p[1] - 1) * 0.03 + 2), noise((p[0] + 1) * 0.022 + 9, p[1] * 0.03 + 2) - noise((p[0] - 1) * 0.022 + 9, p[1] * 0.03 + 2)) + Math.PI / 2, c = Math.cos(a), d = Math.sin(a);
    if (l.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < (o[2] + s) * 0.6)) continue; const h = height(p[0], p[1]); let y = h, lo = h; for (let k = 0; k < 8; k++) { const u = Math.cos(k * 0.785) * s * 0.85, w = Math.sin(k * 0.785) * q * 0.85, e = height(p[0] + c * u - d * w, p[1] + d * u + c * w); y = Math.max(y, e); lo = Math.min(lo, e); } if (y - lo > 0.3) continue; l.push([p[0], p[1], s, q, y, a]);
  }
  const m = new THREE.InstancedMesh(M.decoGeo.puddle(), puddleMat, l.length); l.forEach(([x, z, s, q, y, a], i) => m.setMatrixAt(i, _m.compose(_p.set(x, y + 0.03, z), _q.setFromAxisAngle(_up, -a), _s.set(s, 1, q)))); m.computeBoundingSphere(); scene.add(m);
}
// Fundstellen: ein Gitter je Strudel, das dem Boden folgt
function strudel() {
  const n = 22, P = [], T = [], I = []; for (const s of SPOTS) { const b = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = s.x + (i / n * 2 - 1) * s.r, z = s.z + (j / n * 2 - 1) * s.r; P.push(x, height(x, z) + 0.06, z); T.push(i / n, 1 - j / n); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, c = a + n + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); const m = new THREE.Mesh(g, swirlMat); m.renderOrder = 1; scene.add(m); swirls.mesh = m;
}
