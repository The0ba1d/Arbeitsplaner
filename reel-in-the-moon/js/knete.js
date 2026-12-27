// Gemeinsame Uniforms, Sonnenschatten und das Material „Knete“ mit gemalten Oberflächenarten.
import * as THREE from 'three';
import { rng } from './util.js';

export const U = {
  time: { value: 0 }, night: { value: 0 }, level: { value: 0 }, rim: { value: new THREE.Color('#fff') },
  grid: { value: 0 }, focus: { value: new THREE.Vector3() }, ring: { value: new THREE.Vector4(0, 0, 2, 0) },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() },
  skyTop: { value: new THREE.Color() }, skyHor: { value: new THREE.Color() }, skyGnd: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogR: { value: new THREE.Vector2(80, 340) },
  belt: { value: 0 }, bfocus: { value: 0 }, ego: { value: 0 },
};

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

// ---- Tonwertkurve: gerade Mitten, weiche Lichter, leicht gedrückte Tiefen. Gilt für Direktbild (Stufe 0), Vorschaubilder und Nachbearbeitung.
export const TONE = `
vec3 filmCurve(vec3 x){
  const float m=.22,l=.42,c=1.30,S0=m+(1.-m)*l,CP=-1./(1.-S0);
  vec3 w0=1.-smoothstep(0.,m,x),w2=step(S0,x),w1=1.-w0-w2;
  return m*pow(max(x,1e-5)/m,vec3(c))*w0+x*w1+(1.-(1.-S0)*exp(CP*(x-S0)))*w2;
}
vec3 film(vec3 c){ // Kanalweise plus Anteil über den hellsten Kanal, damit satte Lichter ihre Farbe behalten
  float p=max(c.r,max(c.g,c.b));vec3 k=c/max(p,1e-4)*filmCurve(vec3(p)).x;
  return clamp(mix(filmCurve(c),k,.35),0.,1.);
}`;
const CH = THREE.ShaderChunk;
CH.tonemapping_pars_fragment = CH.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, TONE + '\nvec3 CustomToneMapping(vec3 color){return film(color*toneMappingExposure);}');

// ---- Sonne: nahe scharfe und ferne grobe Schattenkarte, weiche Ränder mit Abstand zum Werfer.
// Felder statt Einzelwerte, weil three.js Uniforms je Material kopiert und nur Feldinhalte als Verweis behält.
export const GFX = [new THREE.Vector4(2, 88, 300, 0), new THREE.Vector4(0.1, 0.11, 0.2, 0)]; // x Stufe, y/z Breite der Karten in m; Schattenfarbe
// Bis zu acht warme Lichter bei Nacht (Laternen, Fenster, Ole): Ort und Stärke, Farbe und Reichweite
export const LAMP = Array.from({ length: 8 }, () => new THREE.Vector4()), LAMPC = Array.from({ length: 8 }, () => new THREE.Vector4(1, 0.7, 0.4, 10));
const shadowU = { uLampP: { value: LAMP }, uLampC: { value: LAMPC }, uGfx: { value: GFX }, uShN: { value: [null] }, uShF: { value: [null] }, uShZ: { value: [null] } };
Object.assign(THREE.ShaderLib.physical.uniforms, shadowU); Object.assign(THREE.ShaderLib.standard.uniforms, shadowU);
export const RANGE = 250; // Tiefe der Schattenkameras in m
export function shadowTarget(size) { // Tiefentextur mit Vergleich in Hardware, dazu die Tiefe als Farbe für die Werfersuche
  const d = new THREE.DepthTexture(size, size, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d, generateMipmaps: false });
}
export function useShadowMaps(near, far) { shadowU.uShN.value[0] = near.depthTexture; shadowU.uShZ.value[0] = near.texture; shadowU.uShF.value[0] = far.depthTexture; }
THREE.ShaderLib.depth.fragmentShader = THREE.ShaderLib.depth.fragmentShader.replace('gl_FragColor = packDepthToRGBA( fragCoordZ );', 'gl_FragColor=vec4(fragCoordZ);');
const VOGEL = Array.from({ length: 16 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 16), a = i * 2.39996; return `vec2(${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)})`; }).join();
export const SHADOW = `
uniform vec4 uGfx[2];uniform highp sampler2DShadow uShN[1];uniform highp sampler2DShadow uShF[1];uniform highp sampler2D uShZ[1];
const vec2 VD[16]=vec2[16](${VOGEL});
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// a, b Kartenkoordinaten nah und fern, nl Winkel zur Sonne, thick Dicke in m, die sich selbst nicht verschattet
float sunShadow(vec3 a,vec3 b,float nl,float thick){
  float lv=uGfx[0].x,m=1./uGfx[0].y,e=max(abs(a.x-.5),abs(a.y-.5)),wn=1.-smoothstep(.45,.495,e),v=1.;
  float tn=sqrt(max(0.,1.-nl*nl))/max(nl,.2);vec3 c=a;c.z-=thick/${RANGE}.;
  if(wn>0.){
    if(lv<1.5){
      int n=lv<.5?4:9;float r=(lv<.5?.09:.15);c.z-=(.03+r*tn*.5)/${RANGE}.;r*=m*(lv<.5?2.:1.33);v=0.;
      for(int i=0;i<n;i++)v+=texture(uShN[0],vec3(c.xy+VD[i]*r,c.z));v/=float(n);
    }else{
      // Werfersuche: je weiter weg der Schattenwerfer, desto weicher der Rand
      float g=ign(gl_FragCoord.xy)*1.1,cs=cos(g),sn=sin(g);mat2 R=mat2(cs,sn,-sn,cs);
      float s=.30,z0=c.z-(.02+s*tn*.45)/${RANGE}.,zs=0.,zn=0.;
      for(int i=0;i<8;i++){float z=texture(uShZ[0],c.xy+R*VD[i*2]*s*m).r;if(z<z0){zs+=z;zn+=1.;}}
      float r=.035;if(zn>0.)r=clamp((c.z-zs/zn)*${RANGE}.*.036,.028,.30);
      c.z-=(.012+r*tn*.7)/${RANGE}.;v=0.;int n=16;r*=m;
      for(int i=0;i<n;i++)v+=texture(uShN[0],vec3(c.xy+R*VD[i]*r,c.z));v/=float(n);
    }
  }
  if(wn<1.&&lv>1.5){
    float f=1.-smoothstep(.46,.5,max(abs(b.x-.5),abs(b.y-.5))),w=1.;
    if(f>0.){float r=.22/uGfx[0].z;vec3 q=b;q.z-=(thick+.12+.25*tn)/${RANGE}.;w=0.;for(int i=0;i<8;i++)w+=texture(uShF[0],vec3(q.xy+VD[i*2]*r,q.z));w=mix(1.,w/8.,f);}
    v=mix(w,v,wn);
  }else v=mix(1.,v,wn);
  return v;
}`;
CH.shadowmap_pars_fragment += `\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\n${SHADOW}\n#else\nuniform vec4 uGfx[2];\n#endif\nuniform vec4 uLampP[8],uLampC[8];\n`;

// Nur das erste Richtungslicht ist die Sonne, das zweite trägt nur die ferne Schattenkarte.
const SUN = `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{
  getDirectionalLightInfo(directionalLights[0],directLight);
  float sunV=1.,sunN=dot(geometryNormal,directLight.direction);
  #ifdef USE_CLAY
  float thick=smoothstep(.35,-.15,sunN)*sThick;
  #else
  float thick=0.;
  #endif
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){
    #if NUM_DIR_LIGHT_SHADOWS > 1
    sunV=sunShadow(vDirectionalShadowCoord[0].xyz,vDirectionalShadowCoord[1].xyz,sunN,thick);
    #else
    sunV=sunShadow(vDirectionalShadowCoord[0].xyz,vec3(9.),sunN,thick);
    #endif
  }
  #endif
  // Kühler Schatten statt Schwarz, am Schattenrand ein Hauch Wärme
  directLight.color*=mix(uGfx[1].rgb,vec3(1.),vec3(pow(sunV,.82),sunV,pow(sunV,1.18)));
  #ifdef USE_CLAY
  {
    vec3 L=directLight.direction,V=geometryViewDir,N=geometryNormal,Hv=normalize(L+V),SC=directLight.color*(1.-.45*sOcc);
    float nv=saturate(dot(N,V)),nh=saturate(dot(N,Hv)),lh=saturate(dot(L,Hv)),nl=saturate(sunN);
    vec3 lam=saturate((sunN+sWrap)/(1.+sWrap));
    reflectedLight.directDiffuse+=lam*SC*BRDF_Lambert(material.diffuseColor);
    float al=material.roughness*material.roughness,a2=al*al,d=nh*nh*(a2-1.)+1.;
    vec3 F=material.specularColor+(1.-material.specularColor)*pow(1.-lh,5.);
    reflectedLight.directSpecular+=SC*nl*F*(a2/(PI*d*d)*.25/max(lh*lh*(material.roughness+.5),.05));
    if(sCoat>0.){a2=.0004;d=nh*nh*(a2-1.)+1.;reflectedLight.directSpecular+=SC*nl*sCoat*(.04+.96*pow(1.-lh,5.))*min(a2/(PI*d*d)*.5/max(lh*lh,.1),60.);}
    if(sSheen>0.)reflectedLight.directSpecular+=SC*(.25+.75*saturate(sunN*.6+.4))*sSheen*pow(1.-nv,2.6)*(material.diffuseColor*.75+.06);
    if(sTrans>0.){vec3 tc=material.diffuseColor*vec3(1.12,1.12,.62);float bt=saturate(-sunN)*.42+pow(saturate(dot(-V,normalize(L+N*.35))),3.)*.8;reflectedLight.directDiffuse+=SC*tc*bt*sTrans*.55;}
    if(sGlass>0.){float in1=pow(saturate(dot(N,-L)*.5+.5),2.);reflectedLight.directDiffuse+=SC*material.diffuseColor*(.12+.55*in1*nv)*sGlass;}
  }
  #else
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  #endif
  if(uLampP[0].w>.01){
    vec3 wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz,wn=inverseTransformDirection(geometryNormal,viewMatrix),li=vec3(0.);int n=uGfx[0].x<.5?2:uGfx[0].x<1.5?4:8;
    for(int i=0;i<n;i++){vec4 l=uLampP[i],c=uLampC[i];if(l.w<=0.)break;vec3 v=l.xyz-wp;float d2=dot(v,v),q=d2/(c.w*c.w);if(q<1.){q=1.-q;li+=c.rgb*l.w*q*q/(1.+d2*.10)*saturate((dot(wn,v)/sqrt(d2+.01)+.35)/1.35);}}
    #ifdef USE_CLAY
    li*=1.-.5*sOcc;
    #endif
    reflectedLight.directDiffuse+=li*BRDF_Lambert(material.diffuseColor);
  }
}
#endif
`;
{
  const s = CH.lights_fragment_begin, a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  CH.lights_fragment_begin = s.slice(0, a) + SUN + s.slice(b) + `
#if defined(USE_CLAY)&&defined(RE_IndirectSpecular)
{
  vec3 V=geometryViewDir,N=geometryNormal,oc=mix(vec3(1.),vec3(.40,.36,.50),sOcc),rw=inverseTransformDirection(reflect(-V,N),viewMatrix);float nv=saturate(dot(N,V));
  irradiance*=oc;
  radiance+=skyEnv(rw,material.roughness)*(1.-.75*sOcc)*mix(.5,1.,metalnessFactor);
  float fr=.045+.50*pow(1.-nv,5.);
  if(sCoat>0.)reflectedLight.indirectSpecular+=skyEnv(rw,.05)*fr*.75*sCoat*(1.-.75*sOcc);
  if(sSheen>0.)reflectedLight.indirectSpecular+=irradiance*RECIPROCAL_PI*sSheen*.8*pow(1.-nv,2.6)*(material.diffuseColor*.8+.05);
  if(sTrans>0.)reflectedLight.indirectDiffuse+=irradiance*RECIPROCAL_PI*material.diffuseColor*vec3(1.05,1.08,.7)*sTrans*.14;
  if(sGlass>0.){vec3 tw=inverseTransformDirection(refract(-V,N,.7),viewMatrix);reflectedLight.indirectDiffuse+=(skyEnv(tw,.35)*.5+.12)*material.diffuseColor*sGlass*(.4+.6*nv);}
}
#endif
`;
}

// ---- Rauschen als kleine 3D-Textur: ein Zugriff statt vieler Rechenschritte, und die Mip-Stufen blenden Muster in der Ferne von selbst aus.
// r weiche Flecken (8 Zellen), g feinere Wolken (16+32), b Abstand zum nächsten Zellpunkt, a Korn
function noiseTex() {
  const N = 64, d = new Uint8Array(N * N * N * 4), r = rng(4711), lat = n => { const v = new Float32Array(n * n * n); for (let i = 0; i < v.length; i++) v[i] = r(); return v; };
  const ax = n => Array.from({ length: N }, (_, i) => { const t = i / N * n, a = Math.floor(t), f = t - a; return [a, (a + 1) % n, f * f * (3 - 2 * f)]; });
  const add = (n, out, amp) => {
    const v = lat(n), A = ax(n), n2 = n * n;
    for (let z = 0, o = 0; z < N; z++) { const [z0, z1, fz] = A[z]; for (let y = 0; y < N; y++) { const [y0, y1, fy] = A[y], a = z0 * n2 + y0 * n, b = z0 * n2 + y1 * n, c = z1 * n2 + y0 * n, e = z1 * n2 + y1 * n; for (let x = 0; x < N; x++, o++) { const [x0, x1, fx] = A[x], p = v[a + x0] + (v[a + x1] - v[a + x0]) * fx, q = v[b + x0] + (v[b + x1] - v[b + x0]) * fx, s = v[c + x0] + (v[c + x1] - v[c + x0]) * fx, t = v[e + x0] + (v[e + x1] - v[e + x0]) * fx, l = p + (q - p) * fy, m = s + (t - s) * fy; out[o] += (l + (m - l) * fz) * amp; } } }
  };
  const R = new Float32Array(N * N * N), Q = new Float32Array(N * N * N); add(8, R, 1); add(16, Q, 0.62); add(32, Q, 0.38);
  const n = 8, C = 8, P = lat(n * 3).slice(0, n * n * n * 3), D = new Float32Array(N * N * N).fill(9); // Zellpunkte
  for (let k = 0, i = 0; k < n; k++) for (let j = 0; j < n; j++) for (let h = 0; h < n; h++, i++) {
    const px = (h + 0.15 + P[i * 3] * 0.7) * C, py = (j + 0.15 + P[i * 3 + 1] * 0.7) * C, pz = (k + 0.15 + P[i * 3 + 2] * 0.7) * C, q = 11;
    for (let z = Math.ceil(pz - q); z <= pz + q; z++) for (let y = Math.ceil(py - q); y <= py + q; y++) { const e = (z - pz) ** 2 + (y - py) ** 2; if (e > q * q) continue; const o = ((z + N) % N * N + (y + N) % N) * N; for (let x = Math.ceil(px - q); x <= px + q; x++) { const f = (e + (x - px) ** 2) / (C * C), w = o + (x + N) % N; if (f < D[w]) D[w] = f; } }
  }
  for (let i = 0; i < R.length; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = Math.min(1, Math.max(0, (Q[i] - 0.5) * 1.5 + 0.5)) * 255; d[i * 4 + 2] = Math.min(1, Math.sqrt(D[i])) * 255; d[i * 4 + 3] = r() * 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const uNoise = { value: noiseTex() };

export const SKYENV = `
vec3 skyEnv(vec3 d,float r){ // gemalter Himmel für Spiegelungen: Boden, helles Band am Horizont, Himmel
  float b=mix(.03,.75,r);vec3 s=mix(uHor,uTop,pow(clamp(d.y+b*.3,0.,1.),.6)),c=mix(uGnd,s,smoothstep(-b,b,d.y-.02));
  return c+uHor*exp(-abs(d.y-.08)*mix(9.,3.,r))*mix(.55,.12,r);
}`;

// Muster je Art: Frequenz pro Meter für zwei Zugriffe ins Rauschen (y läuft entlang des Bauteils)
const FA = [[0.4, 0.4, 0.4], [4.2, 0.85, 4.2], [1.1, 1.1, 1.1], [0.95, 0.13, 0.95], [0.55, 0.55, 0.55], [0.5, 0.5, 0.5], [0.8, 0.3, 0.8], [0.34, 0.26, 0.34], [0.4, 0.4, 0.4], [0.9, 0.9, 0.9]];
const FB = [[1.7, 1.7, 1.7], [1.3, 0.45, 1.3], [5, 5, 5], [6, 0.4, 6], [6, 0.35, 6], [1, 1, 1], [3.5, 1.4, 3.5], [1.2, 1.2, 1.2], [2, 2, 2], [2.6, 2.6, 2.6]];
const arr = a => `vec3[10](${a.map(v => `vec3(${v.map(x => x.toFixed(3))})`)})`;
const SURF_PARS = `
varying float vGlow;flat varying float vArt;centroid varying float vOcc;varying vec3 vLoc;uniform float uNight;uniform float uEgo;uniform vec3 uRim,uFocus,uTop,uHor,uGnd;varying vec3 vWp;uniform highp sampler3D uNoise;
const vec3 FA[10]=${arr(FA)};const vec3 FB[10]=${arr(FB)};
${SKYENV}`;
const SURF = `
int sK=int(vArt+.5);float sOcc=vOcc;
float sSheen=0.,sTrans=0.,sCoat=0.,sGlass=0.,sThick=.35;vec3 sWrap=vec3(.16,.12,.11);
{
  vec3 P=vLoc,col=diffuseColor.rgb;float fw=length(fwidth(P)),h=.5,bump=0.;vec4 na=vec4(.5),nb=vec4(.5);
  if(uGfx[0].x>.5){vec3 wq=P;na=texture(uNoise,P*FA[sK]);if(sK==1)wq.xz+=(na.r-.5)*.05;nb=texture(uNoise,wq*FB[sK]);}
  float lum=dot(col,vec3(.3,.59,.11));vec3 wn=inverseTransformDirection(normal,viewMatrix);
  if(sK==0){col*=.93+.14*mix(na.r,nb.g,.35);}
  else if(sK==1){ // Fell: Büschel und Strähnen
    float t=nb.r*.55+nb.g*.45,s=na.g;h=t*.55+s*.45;float q=smoothstep(.22,.78,h);
    col*=mix(vec3(.72,.64,.68),vec3(1.20,1.17,1.12),q);roughnessFactor=.58;sSheen=1.7;sWrap=vec3(.42,.32,.28);bump=.030;sThick=.5;
  }else if(sK==2){ // Stoff: Gewebe nah, weiche Falten fern
    vec3 fn=abs(normalize(cross(dFdx(P),dFdy(P))+1e-9));vec2 q=fn.y>max(fn.x,fn.z)?P.xz:fn.x>fn.z?P.zy:P.xy;
    float f=260.,k=1.-smoothstep(.004,.013,fw);float w=sin(q.x*f)*sin(q.y*f);h=.5+.5*w*k;
    col*=(.94+.12*na.r)*(1.+.10*w*k)*(.97+.06*nb.g);roughnessFactor=.85;sSheen=.55;sWrap=vec3(.24,.18,.17);bump=.0022*k;
  }else if(sK==3){ // Holz: geschwungene Maserung mit Astlöchern
    float kn=(1.-smoothstep(.0,.42,na.b))*smoothstep(.50,.72,na.g);
    float ph=(P.x+P.z*.6)*30.+na.r*8.+kn*8.,ln=.5+.5*sin(ph);ln=mix(smoothstep(.05,.8,ln),.62,smoothstep(.02,.07,fw));
    col*=mix(vec3(.70,.60,.57),vec3(1.13,1.10,1.04),ln)*(.86+.28*nb.g);col=mix(col,col*vec3(.42,.33,.32),smoothstep(.45,.9,kn));
    h=ln*.7+nb.g*.3;bump=.007;roughnessFactor=.62;sWrap=vec3(.14,.10,.09);
  }else if(sK==4){ // Metall: weicher Glanz, Pinselzüge, abgegriffene Stellen
    float w=smoothstep(.52,.80,na.g*.6+na.r*.4),br=nb.g;
    col=mix(col,vec3(lum)*vec3(1.06,1.02,.96),.10);col*=(.84+.24*br)*mix(1.,1.28,w);col=mix(col,col*vec3(.74,.66,.70),smoothstep(.45,.2,na.r)*.7);
    roughnessFactor=.27+.18*(1.-w)+.10*br;metalnessFactor=max(metalnessFactor,.78);h=br;bump=.0012;sWrap=vec3(.1);
    col=pow(col,vec3(.82)); // Metall lebt nur von Spiegelung, deshalb heller anlegen
  }else if(sK==5){ // Glas: klar, nass, innen hell
    roughnessFactor=.08;sGlass=1.;sCoat=1.;sWrap=vec3(.5);sThick=.8;col*=.72+.12*na.r;
  }else if(sK==6){ // Blatt: Adern, Licht scheint durch
    float ax=abs(P.x),k=1.-smoothstep(.01,.045,fw),mid=smoothstep(.022+fw,.004,ax),sd=.5+.5*sin((P.y-ax*.85)*52.);
    sd=smoothstep(.80,.98,sd)*k*smoothstep(.0,.04,ax);col*=.86+.28*mix(na.r,nb.g,.4);col=mix(col,col*vec3(1.18,1.20,1.0)+.008,max(mid*.8*k,sd*.36));
    h=1.-max(mid,sd*.6);bump=.004*k;roughnessFactor=.46;sTrans=1.;sWrap=vec3(.30,.34,.16);sThick=.6;
  }else if(sK==7){ // Stein: breite Pinselflächen, oben Sand oder Moos
    float f=na.b*.55+na.r*.45,q=smoothstep(.30,.36,f)*.34+smoothstep(.46,.53,f)*.33+smoothstep(.62,.70,f)*.33;
    col*=mix(vec3(.72,.70,.84),vec3(1.16,1.11,1.02),q)*(.90+.20*nb.g);
    float gr=smoothstep(.02,.12,col.g-max(col.r,col.b)*.92),up=smoothstep(.45,.80,wn.y+(nb.g-.5)*.55+(na.g-.5)*.35);
    col=mix(col,mix(col*vec3(1.16,1.10,.98)+vec3(.045,.03,.008),col*vec3(.98,1.14,.74)+vec3(.006,.02,0.),gr),up*.65);
    h=q*.7+nb.g*.3;bump=.022*(1.-up*.5);roughnessFactor=.86;sWrap=vec3(.12,.10,.10);
  }else if(sK==8){ // Lack: klare Schicht über satter Farbe
    col*=.93+.10*na.r;roughnessFactor=.42;sCoat=1.;sWrap=vec3(.12,.09,.09);
  }else if(sK==9){ // Haut: weiches Streulicht, feine Sprenkel
    float sp=smoothstep(.34,.12,nb.b);col*=.90+.20*na.r;col=mix(col,col*1.18+.02,sp*.55);
    h=nb.b;bump=.002;roughnessFactor=.44;sSheen=.35;sTrans=.35;sWrap=vec3(.52,.34,.32);sThick=.7;
  }
  col=mix(col,col*vec3(.80,.72,.86),sOcc*.6);
  diffuseColor.rgb=max(col,0.);
  if(uGfx[0].x>.5&&bump>0.){ // Relief aus der Höhe h
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);
    vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*bump*smoothstep(.10,.01,fw);normal=normalize(abs(dt)*normal-g);
  }
}
totalEmissiveRadiance+=vColor.rgb*vGlow*mix(.42,1.5,uNight);`;

// ---- Material „Knete“
const swayCode = sway => `#ifdef USE_INSTANCING
        vec3 ip=instanceMatrix[3].xyz;
        #else
        vec3 ip=modelMatrix[3].xyz;
        #endif
        float sw=pow(max(position.y,0.),1.35)*${sway.toFixed(3)};
        transformed.x+=sin(uTime*1.1+ip.x*.12+position.y*.35)*sw; transformed.z+=cos(uTime*.9+ip.z*.14+position.y*.3)*sw*.7;`;
const cache = {};
export function clay(sway = 0, opt = {}, fade = false) {
  const key = 'clay' + sway + JSON.stringify(opt) + fade; if (cache[key]) return cache[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, ...opt });
  m.defines.USE_CLAY = ''; m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uNight: U.night, uRim: U.rim, uFocus: U.focus, uEgo: U.ego, uTop: U.skyTop, uHor: U.skyHor, uGnd: U.skyGnd, uNoise });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow,surf;attribute vec3 loc;varying float vGlow;flat varying float vArt;centroid varying float vOcc;varying vec3 vLoc;uniform float uTime;varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow=glow;vArt=floor(surf+.01);vOcc=clamp((surf-vArt-.05)/.85,0.,1.);vLoc=dot(loc,loc)>0.?loc:position;
        ${sway ? swayCode(sway) : ''}
        ${fade ? `#ifdef USE_INSTANCING
        vWp=(instanceMatrix*vec4(transformed,1.)).xyz;
        #endif` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SURF_PARS)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${fade ? `{vec3 f=uFocus+vec3(0.,1.4,0.),ab=cameraPosition-f;float t=clamp(dot(vWp-f,ab)/dot(ab,ab),0.,1.);float d=distance(vWp,f+ab*t);float a=mix(smoothstep(2.6,5.2,d),1.,1.-smoothstep(.006,.035,t));if(uEgo>.5)a=smoothstep(.9,2.3,distance(vWp,cameraPosition)); // aus den Augen gesehen weicht nur, was direkt im Gesicht hängt
      ivec2 q=ivec2(gl_FragCoord.xy)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);if(a*16.5<float(m[q.y*4+q.x])+.9)discard;}` : ''}`)
      .replace('#include <emissivemap_fragment>', SURF)
      .replace('#include <opaque_fragment>', `{float nv=saturate(dot(normal,normalize(vViewPosition))),up=.55+.45*inverseTransformDirection(normal,viewMatrix).y;
      outgoingLight+=uRim*pow(1.-nv,3.2)*up*(.26+.25*sSheen)*(.25+diffuseColor.rgb)*(1.-.8*sOcc);}
      outgoingLight=min(outgoingLight,vec3(12.));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key;
  if (sway) { // Schatten wiegt mit
    const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + swayCode(sway)); };
    d.customProgramCacheKey = () => 'tiefe' + sway;
  }
  return cache[key] = m;
}
