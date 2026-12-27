// Bild: Szene in ein HDR-Ziel, dann Verdeckung, Lichtstrahlen, Tiefenunschärfe, Bloom, Farbstimmung und Ausgabe in voller Schärfe.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, GFX, SHADOW, TONE, RANGE } from './knete.js';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const v2 = () => ({ value: new THREE.Vector2() }), tx = () => ({ value: null }), num = (value = 0) => ({ value });
const cam = { near: num(1), far: num(2600), tanH: v2(), camW: { value: new THREE.Matrix4() }, proj: num(1) }; // gemeinsam für alle Schritte
const LINZ = 'uniform float near,far;float linZ(float d){return near*far/(far-d*(far-near));}';
const mat = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });
const target = (type = THREE.HalfFloatType, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: filter, magFilter: filter });

// ---- Verdeckung (r), Tiefe (g) und Lichtstrahlen (b) in halber Auflösung
const air = mat({ ...cam, tD: tx(), px: v2(), sunM: { value: new THREE.Matrix4() }, sunF: { value: new THREE.Matrix4() }, level: U.level, uGfx: { value: GFX }, uShN: { value: [null] }, uShF: { value: [null] }, uShZ: { value: [null] } }, `
  uniform sampler2D tD;uniform vec2 px,tanH;uniform mat4 camW,sunM,sunF;uniform float proj,level;varying vec2 vUv;${LINZ}${SHADOW}
  vec3 at(vec2 u){u=(floor(u/px)+.5)*px;float z=linZ(texture2D(tD,u).r);return vec3((u*2.-1.)*tanH*z,-z);}
  void main(){
    vec2 uv=(floor(vUv/px-.25)+.5)*px;vec3 p=at(uv);float z=-p.z; // genau auf Bildpunktmitten, sonst Streifen
    ivec2 q=ivec2(gl_FragCoord.xy)&3;float bay=float(int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5)[q.y*4+q.x])/16.;
    float ao=1.;
    if(z<220.){
      vec3 l=p-at(uv-vec2(px.x,0.)),r=at(uv+vec2(px.x,0.))-p,b=p-at(uv-vec2(0.,px.y)),t=at(uv+vec2(0.,px.y))-p;
      vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
      float R=1.5,rad=min(R*proj/z,.11),s=0.;vec2 asp=vec2(px.x/px.y,1.);
      for(int i=0;i<AON;i++){
        float a=(float(i)+bay)*2.39996+bay*6.2832,k=(float(i)+.5+bay*.5)/float(AON);
        vec3 v=at(uv+vec2(cos(a),sin(a))*asp*rad*k)-p;float vv=dot(v,v),vn=dot(v,n)-.012*z*.12;
        s+=max(vn,0.)/(vv+.05)*max(1.-vv/(R*R),0.)*(.35+k);
      }
      ao=mix(pow(max(0.,1.-s*1.55/float(AON)),1.35),1.,smoothstep(110.,220.,z));
      float wy=(camW*vec4(p,1.)).y;ao=mix(1.,ao,smoothstep(level-1.2,level+.1,wy)); // unter Wasser übernimmt das Wasser
    }
    // Strahlen: Sonnenanteil in der Dunstschicht über dem Boden
    vec3 o=camW[3].xyz,w=(camW*vec4(p,1.)).xyz-o;float L=length(w);w/=L;float top=level+16.,t0=o.y>top&&w.y<0.?(top-o.y)/w.y:0.,t1=min(L,t0+90.),sh=0.;
    if(t1>t0&&(o.y<top||w.y<0.)){float dt=(t1-t0)/float(STN);for(int i=0;i<STN;i++){vec3 x=o+w*(t0+dt*(float(i)+bay));vec3 a=(sunM*vec4(x,1.)).xyz;float v;
      if(max(abs(a.x-.5),abs(a.y-.5))<.49)v=texture(uShN[0],vec3(a.xy,a.z-.0006));else{a=(sunF*vec4(x,1.)).xyz;v=max(abs(a.x-.5),abs(a.y-.5))<.5?texture(uShF[0],vec3(a.xy,a.z-.001)):1.;}
      sh+=v*exp(-max(x.y-level,0.)*.13)*dt;}}
    gl_FragColor=vec4(ao,z,sh,1.);
  }`, { AON: 14, STN: 12 });
const airBlur = mat({ tA: tx(), px: v2() }, `uniform sampler2D tA;uniform vec2 px;varying vec2 vUv;
  void main(){vec3 c=texture2D(tA,vUv).rgb;float a=0.,s=0.,w=0.;
    for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec3 t=texture2D(tA,vUv+(vec2(x,y)+.0)*px).rgb;float k=max(0.,1.-abs(t.g-c.g)/(c.g*.025+.05))+1e-4;a+=t.r*k;s+=t.b*k;w+=k;}
    gl_FragColor=vec4(a/w,c.g,s/w,1.);}`);
// Nachbarn mit passender Tiefe gewichten, damit die halbe Auflösung keine Säume zieht
const AIRUP = `vec2 airUp(vec2 u,float z){vec2 f=fract(u/apx-.5),b=(floor(u/apx-.5)+.5)*apx;vec2 r=vec2(0.);float w=0.;
  for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec3 t=texture2D(tA,b+o*apx).rgb;vec2 g=mix(1.-f,f,o);float k=(g.x*g.y+.02)*(1./(.02+abs(t.g-z)/z));r+=t.rb*k;w+=k;}return r/w;}
  vec3 luft(vec3 c,vec2 a,vec3 hz){return c*mix(aoCol,vec3(1.),a.x)+hz*a.y;}`;
const airU = { tA: tx(), apx: v2(), aoCol: { value: new THREE.Color('#5a4a78') }, haze: { value: new THREE.Color() } };

// ---- Tiefenunschärfe: Zerstreuungskreis aus der Tiefe, Sammeln in halber Auflösung
const dofU = { foc: num(44), tilt: num(1) };
const COC = `uniform float foc,tilt;float coc(float z){return tilt*(smoothstep(foc*1.15+14.,foc*2.2+62.,z)-smoothstep(.55,.2,z/foc));}`;
const dofPre = mat({ ...cam, ...airU, ...dofU, tC: tx(), tD: tx(), px: v2() }, `uniform sampler2D tC,tD,tA;uniform vec2 px,apx;uniform vec3 aoCol,haze;varying vec2 vUv;${LINZ}${COC}${AIRUP}
  void main(){vec2 o=px*.5;vec4 s=vec4(0.);float cn=0.;for(int i=0;i<4;i++){vec2 u=vUv+(vec2(i&1,i>>1)*2.-1.)*o;float z=linZ(texture2D(tD,u).r),c=coc(z);vec3 l=min(texture2D(tC,u).rgb,vec3(8.));float w=1./(1.+max(l.r,max(l.g,l.b)));s+=vec4(l,1.)*w;cn=abs(c)>abs(cn)?c:cn;}
    vec3 a=texture2D(tA,vUv).rgb;gl_FragColor=vec4(luft(s.rgb/s.a,a.rb,haze),cn);}`);
const dofGather = mat({ tC: tx(), px: v2(), rad: num(8) }, `uniform sampler2D tC;uniform vec2 px;uniform float rad;varying vec2 vUv;
  void main(){vec4 c=texture2D(tC,vUv);vec3 s=c.rgb;float w=1.,nr=max(-c.a,0.),R=rad;
    for(int i=0;i<28;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.5)/28.);vec4 t=texture2D(tC,vUv+vec2(cos(a),sin(a))*r*R*px);
      float k=smoothstep(r-.18,r+.06,t.a<0.?-t.a:min(t.a,max(c.a,0.)));s+=t.rgb*k;w+=k;nr=max(nr,t.a<0.?-t.a*k:0.);}
    gl_FragColor=vec4(s/w,max(c.a,nr));}`);

// ---- Bloom: Kette aus halbierten Bildern, runter 13 Zugriffe, hoch 9
const MIPS = 6;
const bDown = mat({ tC: tx(), px: v2(), first: num(0) }, `uniform sampler2D tC;uniform vec2 px;uniform float first;varying vec2 vUv;
  vec3 g(float x,float y){return texture2D(tC,vUv+vec2(x,y)*px).rgb;}
  vec4 kar(vec3 c,float w){float k=first>.5?w/(1.+dot(c,vec3(.3,.59,.11))):w;return vec4(c*k,k);}
  void main(){vec3 a=g(-2.,2.),b=g(0.,2.),c=g(2.,2.),d=g(-2.,0.),e=g(0.,0.),f=g(2.,0.),h=g(-2.,-2.),i=g(0.,-2.),j=g(2.,-2.),k=g(-1.,1.),l=g(1.,1.),m=g(-1.,-1.),n=g(1.,-1.);
    vec4 s=kar((k+l+m+n)*.25,.5)+kar((a+b+d+e)*.25,.125)+kar((b+c+e+f)*.25,.125)+kar((d+e+h+i)*.25,.125)+kar((e+f+i+j)*.25,.125);vec3 o=s.rgb/s.a;
    if(first>.5){float p=max(o.r,max(o.g,o.b)),t=clamp(p-1.,0.,.7);o=min(o,vec3(14.))*max(t*t/1.4,p-1.35)/max(p,1e-3);}
    gl_FragColor=vec4(max(o,0.),1.);}`);
const bUp = mat({ tC: tx(), px: v2(), k: num(1) }, `uniform sampler2D tC;uniform vec2 px;uniform float k;varying vec2 vUv;
  vec3 g(float x,float y){return texture2D(tC,vUv+vec2(x,y)*px).rgb;}
  void main(){gl_FragColor=vec4((g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))/16.*k,1.);}`);
bUp.blending = THREE.CustomBlending; bUp.blendSrc = bUp.blendDst = THREE.OneFactor; bUp.blendEquation = THREE.AddEquation; bUp.transparent = true;

// ---- Farbstimmung: Belichtung, Tonwertkurve, kühle Tiefen, warme Lichter
export const GRADE = { low: { value: new THREE.Color() }, high: { value: new THREE.Color('#fff') }, sat: num(1.08), expo: num(1.06) };
const RAUSCH = 'float tri(vec2 p){float a=fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))),b=fract(52.9829189*fract(dot(p+37.3,vec2(.00583715,.06711056))));return a-b;}';
const grade = mat({ ...cam, ...airU, ...dofU, ...GRADE, tC: tx(), tD: tx(), tB: tx(), tF: tx(), bloom: num(0.5) }, `uniform sampler2D tC,tD,tA,tB,tF;uniform vec2 apx;uniform vec3 aoCol,haze,low,high;uniform float bloom,sat,expo;varying vec2 vUv;
  ${LINZ}${COC}${TONE}${RAUSCH}
  #ifdef AIR
  ${AIRUP}
  #endif
  void main(){
    vec3 c=texture2D(tC,vUv).rgb;
    #ifdef AIR
    float z=linZ(texture2D(tD,vUv).r);c=luft(c,airUp(vUv,z),haze);
    vec4 f=texture2D(tF,vUv);c=mix(c,f.rgb,smoothstep(.06,.30,max(abs(coc(z)),f.a)));
    #endif
    #ifdef BLOOM
    c+=texture2D(tB,vUv).rgb*bloom;
    #endif
    vec2 q=vUv-.5;c*=1.-dot(q,q)*.34;
    c=film(c*expo);
    float l=dot(c,vec3(.3,.59,.11));
    c=mix(vec3(l),c,sat);c=c*mix(vec3(1.),high,l)+low*(1.-l)*(1.-l)*smoothstep(0.,.25,l+.05);c=max(c,0.);
    c=mix(1.055*pow(c,vec3(.41666))-.055,c*12.92,step(c,vec3(.0031308)));
    gl_FragColor=vec4(c+tri(gl_FragCoord.xy)/255.,1.);
  }`);

// ---- Ausgabe: Kanten glätten oder von der höheren inneren Auflösung sauber herunterrechnen
const out = mat({ tC: tx(), px: v2(), src: v2(), scale: num(1) }, `uniform sampler2D tC;uniform vec2 px,src;uniform float scale;varying vec2 vUv;${RAUSCH}
  float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
  float cub(float x){x=abs(x);return x<1.?((1.4*x-2.4)*x*x)+1.:x<2.?((-.6*x+3.)*x-4.8)*x+2.4:0.;}
  void main(){
  #ifdef SUPER
    vec2 p=vUv*src-.5,b=floor(p);vec3 s=vec3(0.);float w=0.,m=1./scale;
    for(int y=-2;y<=3;y++)for(int x=-2;x<=3;x++){vec2 i=b+vec2(x,y),d=(i-p)*m;float k=cub(d.x)*cub(d.y);s+=texelFetch(tC,ivec2(clamp(i,vec2(0.),src-1.)),0).rgb*k;w+=k;}
    gl_FragColor=vec4(s/w+tri(gl_FragCoord.xy)*.5/255.,1.);
  #else // Kantenglättung nach FXAA: nur entlang erkannter Kanten, Flächen bleiben unberührt
    vec3 cM=texture2D(tC,vUv).rgb;float M=lu(cM),N=lu(texture2D(tC,vUv+vec2(0.,px.y)).rgb),S=lu(texture2D(tC,vUv-vec2(0.,px.y)).rgb),E=lu(texture2D(tC,vUv+vec2(px.x,0.)).rgb),W=lu(texture2D(tC,vUv-vec2(px.x,0.)).rgb);
    float hi=max(M,max(max(N,S),max(E,W))),lo=min(M,min(min(N,S),min(E,W))),r=hi-lo;
    if(r<max(.045,hi*.14)){gl_FragColor=vec4(cM,1.);return;}
    float NE=lu(texture2D(tC,vUv+px).rgb),SW=lu(texture2D(tC,vUv-px).rgb),NW=lu(texture2D(tC,vUv+vec2(-px.x,px.y)).rgb),SE=lu(texture2D(tC,vUv+vec2(px.x,-px.y)).rgb);
    float eh=abs(NW-2.*N+NE)+2.*abs(W-2.*M+E)+abs(SW-2.*S+SE),ev=abs(NW-2.*W+SW)+2.*abs(N-2.*M+S)+abs(NE-2.*E+SE);bool hz=eh>=ev;
    float a=hz?N:E,b=hz?S:W,ga=abs(a-M),gb=abs(b-M),st=hz?px.y:px.x,la;if(ga>=gb)la=.5*(a+M);else{st=-st;la=.5*(b+M);}
    float g=max(ga,gb)*.25;vec2 u=vUv+(hz?vec2(0.,st*.5):vec2(st*.5,0.)),d=hz?vec2(px.x,0.):vec2(0.,px.y),u1=u-d,u2=u+d;float e1=0.,e2=0.;bool k1=false,k2=false;
    for(int i=0;i<8;i++){float q=i<4?1.:i<6?2.:4.;if(!k1){e1=lu(texture2D(tC,u1).rgb)-la;k1=abs(e1)>=g;if(!k1)u1-=d*q;}if(!k2){e2=lu(texture2D(tC,u2).rgb)-la;k2=abs(e2)>=g;if(!k2)u2+=d*q;}if(k1&&k2)break;}
    float d1=hz?vUv.x-u1.x:vUv.y-u1.y,d2=hz?u2.x-vUv.x:u2.y-vUv.y,dn=min(d1,d2);bool ok=((d1<d2?e1:e2)<0.)!=(M-la<0.);
    float off=ok?.5-dn/(d1+d2):0.,sub=clamp(abs((2.*(N+S+E+W)+NE+NW+SE+SW)/12.-M)/r,0.,1.);sub=smoothstep(0.,1.,sub);off=max(off,sub*sub*.30);
    gl_FragColor=vec4(texture2D(tC,vUv+(hz?vec2(0.,off*st):vec2(off*st,0.))).rgb,1.);
  #endif
  }`);

export const finalPass = { uniforms: dofU }; // game.js steuert darüber die Stärke der Unschärfe
const quad = new FullScreenQuad(null), _v = new THREE.Vector3();
let rt = null, half, half2, dof, dof2, mips = [], ldr, W = 0, HH = 0, cw = 0, ch = 0, lv = -1;
const flag = (m, k, on) => { if ((k in m.defines) !== on) { if (on) m.defines[k] = ''; else delete m.defines[k]; m.needsUpdate = true; } };

// w, h innere Auflösung, sw, sh Leinwand
export function sizePost(level, w, h, sw, sh, samples) {
  if (!rt || rt.samples !== samples) { rt?.dispose(); rt?.depthTexture.dispose(); rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); }
  half ||= target(THREE.HalfFloatType, THREE.NearestFilter); half2 ||= target(THREE.HalfFloatType, THREE.NearestFilter); dof ||= target(); dof2 ||= target(); ldr ||= target(THREE.UnsignedByteType); if (!mips.length) for (let i = 0; i < MIPS; i++) mips.push(target());
  W = w; HH = h; cw = sw; ch = sh; lv = level; const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), rich = level > 1, tiny = [1, 1];
  rt.setSize(w, h); ldr.setSize(...(level > 0 ? [w, h] : tiny)); for (const t of [half, half2, dof, dof2]) t.setSize(...(rich ? [hw, hh] : tiny));
  let a = hw, b = hh; for (const t of mips) { t.setSize(...(level > 0 ? [a, b] : tiny)); a = Math.max(1, Math.ceil(a / 2)); b = Math.max(1, Math.ceil(b / 2)); }
  flag(grade, 'AIR', rich); flag(grade, 'BLOOM', level > 0); flag(out, 'SUPER', w > sw * 1.02);
  const q = level > 2 ? [22, 20] : [14, 12]; if (air.defines.AON !== q[0]) { [air.defines.AON, air.defines.STN] = q; air.needsUpdate = true; }
}
export function freePost() { for (const t of [rt, half, half2, dof, dof2, ldr, ...mips]) t?.dispose(); }
const pass = (r, m, t) => { quad.material = m; r.setRenderTarget(t); quad.render(r); };

export function renderPost(r, scene, camera, sun, far) {
  const ac = r.autoClear, tm = r.toneMapping; r.setRenderTarget(rt); r.render(scene, camera); r.autoClear = false;
  const c = cam, P = camera.projectionMatrix.elements; c.near.value = camera.near; c.far.value = camera.far; c.tanH.value.set(1 / P[0], 1 / P[5]); c.camW.value.copy(camera.matrixWorld); c.proj.value = P[5] / 2;
  const z = -_v.copy(U.focus.value).applyMatrix4(camera.matrixWorldInverse).z; dofU.foc.value = z > 0 ? Math.max(5, z) : 40;
  const D = rt.depthTexture, C = rt.texture;
  if (lv > 1) {
    const u = air.uniforms; u.tD.value = D; u.px.value.set(1 / W, 1 / HH); u.sunM.value.copy(sun.shadow.matrix); u.sunF.value.copy(far.shadow.matrix); u.uShN.value[0] = sun.shadow.map.depthTexture; u.uShF.value[0] = far.shadow.map.depthTexture; pass(r, air, half);
    airBlur.uniforms.tA.value = half.texture; airBlur.uniforms.px.value.set(1 / half.width, 1 / half.height); pass(r, airBlur, half2);
    airU.tA.value = half2.texture; airU.apx.value.set(1 / half.width, 1 / half.height);
    const v = _v.set(0, 0, 1).transformDirection(camera.matrixWorld).dot(U.sunDir.value), ph = 0.55 + 0.9 * Math.max(0, -v) ** 2; airU.haze.value.copy(U.sunCol.value).multiplyScalar(0.0009 * ph);
    const d = dofPre.uniforms; d.tC.value = C; d.tD.value = D; d.px.value.set(1 / W, 1 / HH); pass(r, dofPre, dof);
    const g = dofGather.uniforms; g.tC.value = dof.texture; g.px.value.set(1 / dof.width, 1 / dof.height); g.rad.value = dof.height * 0.0062; pass(r, dofGather, dof2);
  }
  let src = lv > 1 ? dof : rt; const N = lv > 0 ? MIPS : 0;
  for (let i = 0; i < N; i++) { const u = bDown.uniforms; u.tC.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; pass(r, bDown, mips[i]); src = mips[i]; }
  for (let i = N - 1; i > 0; i--) { const u = bUp.uniforms; u.tC.value = mips[i].texture; u.px.value.set(1 / mips[i].width, 1 / mips[i].height); u.k.value = 0.85; pass(r, bUp, mips[i - 1]); }
  const g = grade.uniforms; g.tC.value = C; g.tD.value = D; g.tB.value = mips[0].texture; g.tF.value = dof2.texture; g.bloom.value = 0.16; pass(r, grade, lv > 0 ? ldr : null);
  if (lv > 0) { const o = out.uniforms; o.tC.value = ldr.texture; o.px.value.set(1 / W, 1 / HH); o.src.value.set(W, HH); o.scale.value = W / cw; pass(r, out, null); }
  r.autoClear = ac; r.toneMapping = tm;
}
