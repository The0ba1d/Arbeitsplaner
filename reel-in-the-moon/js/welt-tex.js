// Backstube: malt beim Start alle Muster für Boden, Wasser, Wolken und Mond auf der Grafikkarte.
// Fertige Texturen haben Mipmaps, dadurch flimmert nichts, und im Bild kosten sie nur ein paar Abfragen.
import * as THREE from 'three';
import { renderer } from './gfx.js';
import { clamp, lerp, rng } from './util.js';
import { SOIL_A } from './soil-a.js';
import { SOIL_B } from './soil-b.js';

const small = Math.min(screen.width, screen.height) < 700;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
function pass(m, target, layer = 0, obj = quad) {
  if (m) obj.material = m; const old = renderer.getRenderTarget(), a = renderer.autoClear; renderer.autoClear = false;
  renderer.setRenderTarget(target, layer); renderer.render(obj, cam); renderer.setRenderTarget(old); renderer.autoClear = a;
}
const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...o });
const MIP = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true };

// Kachelbares Rauschen: n ist immer die Zahl der Zellen je Kachel
const TILE = `precision highp float;varying vec2 u;
vec4 h4(vec2 p){vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
vec4 H(vec2 i,float n,float s){return h4(mod(i,n)+s*19.7+2.5);}
float gr(vec2 i,vec2 f,float n,float s){vec4 h=H(i,n,s);float a=h.x*6.2832;return dot(vec2(cos(a),sin(a)),f);}
float gn(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(gr(i,f,n,s),gr(i+vec2(1,0),f-vec2(1,0),n,s),w.x),mix(gr(i+vec2(0,1),f-vec2(0,1),n,s),gr(i+1.,f-1.,n,s),w.x),w.y)*1.4;}
float fb(vec2 p,float n,float s){float a=.55,r=0.;for(int k=0;k<5;k++){r+=a*gn(p*n,n,s+float(k)*3.1);n*=2.;a*=.5;}return r;}
vec3 vo(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec4 h=H(i+o,n,s);vec2 q=o+h.xy*.86+.07-f;float d=dot(q,q);if(d<a){b=a;a=d;id=h.z;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 C(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}`;

// ---- Allgemeines: Rauschen (r weich, g fein, b bauschig, a Lichtkringel) und Wasser (rg Neigung, b Schaumnetz, a Höhe)
const COMMON = `${TILE}
uniform float mode;
vec3 wv(vec2 p){vec3 h=vec3(0.); // x Höhe, yz Neigung
  vec2 w=vec2(fb(p,3.,1.),fb(p,3.,7.))*.09;p+=w;
  for(int i=0;i<9;i++){float f=float(i);vec4 r=h4(vec2(f,4.));vec2 k=floor(vec2(-3.+r.x*7.+(f-4.)*1.2,3.+f*1.5+r.y*2.));float a=6.2832*(dot(k,p)+r.z),b=sin(a)*.5+.5,m=.5/(2.+f*.9);h+=vec3(pow(b,1.8),k*pow(b,.8)*cos(a)*5.655)*m;}return h;}
void main(){
  if(mode<.5){
    vec2 w=vec2(fb(u,4.,2.),fb(u,4.,9.))*.05;vec3 a=vo((u+w)*9.,9.,3.),b=vo((u-w.yx)*14.,14.,5.);
    float c=pow(1.-ss(0.,.34,a.y-a.x),2.2)+.5*pow(1.-ss(0.,.3,b.y-b.x),2.);
    vec3 p=vo(u*6.,6.,11.),q=vo(u*13.+w*20.,13.,12.);float bi=1.-p.x*.72-q.x*.3;
    gl_FragColor=vec4(fb(u,4.,20.)*.75+.5,fb(u,18.,30.)*.75+.5,clamp(bi,0.,1.),clamp(c,0.,1.));
  }else{
    vec3 h=wv(u);vec2 s=h.yz;
    vec2 w=vec2(fb(u,5.,2.),fb(u,5.,9.))*.045;vec3 a=vo((u+w)*8.,8.,31.),b=vo((u+w*1.6)*19.,19.,33.),c=vo((u-w)*42.,42.,35.);
    float l=max(1.-ss(.0,.24,a.y-a.x),max(.8*(1.-ss(0.,.3,b.y-b.x)),.6*(1.-ss(0.,.4,c.y-c.x))));
    gl_FragColor=vec4(s*.035+.5,l*.8+.2*ss(-.3,.3,fb(u,6.,40.)),h.x);
  }}`;

// ---- Böden. Jede Ebene liefert Farbe, Höhe in Metern, Rauheit und Leuchten
export const GROUND = { size: [10, 11, 9, 8, 10, 13, 7, 14, ...SOIL_A.map(s => s.size), ...SOIL_B.map(s => s.size)] }; // Kachelgröße in Metern: Sand, Watt, Kalk, Moos, Schlick, Tiefe, Gras, Fels, dann die äußeren Gebiete
const SOIL = `layout(location=0) out highp vec4 o0;layout(location=1) out highp vec4 o1;
${TILE}
uniform int L;
// Verstreute Einzelteile: 0 Kiesel, 1 Blatt, 2 Stock, 3 Koralle, 4 Halm, 5 Muschel
float gD,gH,gS;vec2 gQ;vec4 gI;
float seg(vec2 q,vec2 a,vec2 b,float r0,float r1){vec2 d=b-a;float t=clamp(dot(q-a,d)/dot(d,d),0.,1.);return length(q-a-d*t)-mix(r0,r1,t);}
float shp(int k,vec2 q,vec4 t,out float h){float d;h=0.;
  if(k==0){float s=.1+.24*t.y*t.y;q.y*=1.+t.z*.6;d=length(q)*(1.+.12*sin(atan(q.y,q.x)*3.+t.z*9.))-s;h=sqrt(max(0.,1.-pow(1.+min(d,0.)/s,2.)))*s;}
  else if(k==1){float l=.3+.16*t.y,w=l*(.3+.2*t.z),x=clamp(q.x/l,-1.,1.);float b=w*(1.-x*x)*(1.-.3*x);q.y+=.06*x*x;d=abs(q.x)<l?abs(q.y)-b:length(q-vec2(sign(q.x)*l,0.));h=.05+.05*ss(0.,w,abs(q.y))+.03*x*x;}
  else if(k==2){float l=.25+.2*t.y,r=.022+.035*t.z;q.y+=.05*sin(q.x*7.+t.z*6.);d=seg(q,vec2(-l,0.),vec2(l,0.),r,r*.55);h=sqrt(max(0.,1.-pow(1.+min(d,0.)/r,2.)))*r*1.6;}
  else if(k==3){float r=.045+.03*t.z;d=min(seg(q,vec2(-.32,0.),vec2(.25,.03),r,r*.8),min(seg(q,vec2(-.05,0.),vec2(.16,.24),r*.9,r*.7),seg(q,vec2(-.15,0.),vec2(-.02,-.22),r*.8,r*.7)));h=sqrt(max(0.,1.-pow(1.+min(d,0.)/r,2.)))*r*1.5;}
  else if(k==4){float l=.75+.2*t.y,x=clamp(q.x/l+.5,0.,1.);q.y+=(t.z-.5)*.7*x*x;float b=.052*(1.-x*x)*(.6+t.w*.6);d=abs(q.x)<l*.5?abs(q.y)-b:length(q-vec2(sign(q.x)*l*.5,0.));h=x;}
  else{float s=.13+.08*t.y,a=atan(q.y,q.x);d=length(q)-s*(1.-.25*ss(1.9,3.1,abs(a)));h=s*(.7-.5*length(q)/s)*(.8+.2*sin(a*15.));}
  return d;}
void sc(vec2 p,float n,float s,int k,float dens,float spin,float dir){p*=n;vec2 i=floor(p);gD=0.;gH=0.;gS=0.;float best=-1.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=i+vec2(x,y);vec4 r=H(o,n,s),t=H(o,n,s+3.7);if(r.w>dens)continue;
    float a=dir+(r.z-.5)*spin;vec2 q=p-o-.15-r.xy*.7;q=vec2(cos(a)*q.x+sin(a)*q.y,cos(a)*q.y-sin(a)*q.x);float h,d=shp(k,q,t,h);
    gS=max(gS,ss(.13,.0,d));float m=ss(.012,-.012,d);if(m>.02&&r.w/dens>best){best=r.w/dens;gD=m;gH=h/n;gQ=q;gI=t;}}}
// Wellenzüge mit Verzweigungen wie im echten Sand: Phase einer Summe leicht verschiedener Wellen
vec3 rip(vec2 p,float ky,float s){vec2 z=vec2(0.);vec2 w=vec2(fb(p,3.,s),fb(p,3.,s+5.));p+=w*.035;
  for(int i=0;i<7;i++){float f=float(i);vec4 r=h4(vec2(f,s));vec2 k=vec2(floor(f-3.+r.x*1.4-.2),ky+floor(r.y*5.-2.));float a=6.2832*(dot(k,p)+r.z);z+=vec2(cos(a),sin(a))*(.6+r.w*.6);}
  return vec3(atan(z.y,z.x)/6.2832+.5,ss(.4,2.6,length(z)),0.);}
void main(){
  vec3 c=vec3(.5);float h=0.,rg=.95,em=0.;float n1=fb(u,4.,1.),n2=fb(u,11.,4.),n3=fb(u,40.,6.);
  if(L==0){ // Windrippel im trockenen Sand
    vec3 r=rip(u,13.,3.);float k=ss(-.3,.2,n1)*.75+.25;float p=ss(.0,.7,r.x)*(1.-ss(.72,1.,r.x));p=mix(.5,p,r.y);h=p*k*.075+n1*.09+n2*.018+n3*.006;
    c=mix(C(232.,190.,138.),C(255.,233.,194.),clamp(.5+(p-.45)*.75*k+n1*.35+n2*.3,0.,1.));c*=1.+n3*.12;
    sc(u,19.,8.,0,.07,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(214.,178.,150.),C(255.,246.,232.),gI.x)*(.75+gH*19.*.9),gD);h+=gH*.3*gD;
    sc(u,12.,12.,5,.045,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(255.,236.,222.),C(248.,176.,158.),ss(.3,.8,gI.x))*(.7+gH*12.*4.),gD);h+=gH*.35*gD;
  }else if(L==1){ // Watt: breite, flache Rücken, nasse Rinnen
    vec3 r=rip(u,11.,5.);float p=pow(sin(r.x*3.1416),1.3);p=mix(.45,p,r.y);float k=ss(-.35,.1,n1)*.7+.3;h=p*k*.058+n1*.07+n2*.016;
    float dry=clamp(p*k*1.1+n2*.5+n1*.3,0.,1.);c=mix(C(202.,170.,142.),C(238.,212.,176.),ss(.0,.85,dry));rg=mix(.0,1.,ss(.05,.5,dry));c*=1.+n3*.12;
    vec3 v=vo(u*9.,9.,21.);if(v.z<.3){float d=v.x;float a=ss(.24,.05,d);float w=sin(d*95.+n2*9.+n3*4.)*.5+.5;h+=a*(.05+.035*w);c=mix(c,mix(C(140.,108.,88.),C(206.,172.,134.),w),a*.85);rg=mix(rg,.8,a);} // Häufchen vom Wattwurm
    sc(u,14.,14.,5,.06,6.3,0.);c=mix(c*(1.-.35*gS),mix(C(248.,232.,222.),C(112.,128.,158.),step(.6,gI.x))*(.6+gH*14.*4.),gD);h+=gH*.4*gD;rg=mix(rg,.5,gD);
  }else if(L==2){ // Kalksand mit Korallenbruch
    h=n1*.12+n2*.04+n3*.012;c=mix(C(238.,184.,168.),C(255.,230.,212.),clamp(.5+n1*.7+n2*.55,0.,1.));c*=1.+n3*.16;float z=ss(-.25,.35,n1+n2*.6);
    for(int k=0;k<3;k++){float f=float(k),n=k==0?34.:k==1?19.:11.;sc(u,n,40.+f*5.,k==1?3:0,(k==0?.55:k==1?.36:.2)*(.3+z),6.3,0.);float q=gI.x;
      vec3 b=q<.4?C(255.,244.,230.):q<.6?C(250.,190.,178.):q<.78?C(236.,136.,140.):q<.9?C(196.,160.,214.):C(255.,214.,150.);c=mix(c*(1.-.34*gS),b*(.62+gH*n*(k==1?4.5:1.9))*(1.+n3*.3),gD);h+=gH*.55*gD;}
  }else if(L==3){ // Moospolster, darüber Laub
    vec3 v=vo(u*15.+vec2(n2,n1)*1.6,15.,50.),w=vo(u*46.,46.,51.);float cu=1.-v.x*v.x*1.1;h=cu*.09+n1*.12+(1.-w.x)*.018+n3*.01;
    float m=ss(-.42,-.08,n1+n2*.5);vec3 mo=mix(C(78.,122.,92.),C(142.,182.,124.),clamp(cu*.62+(1.-w.x)*.42+n3*.8-.18,0.,1.));vec3 so=mix(C(110.,104.,84.),C(152.,142.,112.),clamp(.5+n2+n3,0.,1.));c=mix(so,mo,m);h*=mix(.6,1.,m);
    for(int k=0;k<3;k++){float f=float(k),n=17.-f*4.;sc(u,n,60.+f*4.,1,.2-.04*f,6.3,0.);float q=gI.x;vec3 b=q<.4?C(166.,172.,82.):q<.7?C(200.,172.,86.):q<.84?C(190.,126.,74.):C(126.,150.,74.);float rib=ss(.012,.0,abs(gQ.y+.06*gQ.x*gQ.x))*.25;c=mix(c*(1.-.42*gS),b*(.62+gH*n*3.6+rib+n3*.4),gD);h=mix(h,max(h,.08)+gH*.8,gD);}
  }else if(L==4){ // Schlick mit Holzresten und Rost
    vec3 v=vo(u*7.+vec2(n2,n1)*1.2,7.,70.);float cr=ss(.07,.0,v.y-v.x)*ss(.05,.3,n1);h=n1*.14+n2*.025-cr*.03;
    c=mix(C(132.,120.,114.),C(190.,176.,158.),clamp(.5+n1*.95+n2*.45,0.,1.));c*=1.-cr*.35+n3*.12;rg=clamp(.38+n1*1.5+n2*.6,0.,1.);
    c=mix(c,C(176.,104.,62.),ss(.2,.5,fb(u,5.,77.))*.32); // Rostschleier
    sc(u,15.,80.,0,.3,6.3,0.);c=mix(c*(1.-.35*gS),mix(C(92.,88.,94.),C(190.,176.,160.),gI.x)*(.6+gH*15.*2.),gD);h+=gH*.5*gD;
    for(int k=0;k<2;k++){float f=float(k),n=12.-f*5.;sc(u,n,84.+f*4.,2,.16-f*.02,3.6,.4);float g=sin(gQ.y*n*18.+sin(gQ.x*9.)*1.5+gI.x*9.)*.5+.5;c=mix(c*(1.-.5*gS),mix(C(116.,84.,64.),C(184.,144.,108.),gI.x*.6+g*.4)*(.6+gH*n*5.),gD);h=mix(h,max(h,0.)+gH*.9,gD);rg=mix(rg,.8,gD);}
  }else if(L==5){ // Leuchtende Adern in dunklem, weichem Grund
    vec2 w=vec2(n1,fb(u,4.,90.))*.16;vec3 v=vo((u+w)*5.,5.,91.),q=vo((u+w*1.5)*12.,12.,93.);float e1=v.y-v.x,e2=q.y-q.x;float zone=ss(.0,.3,fb(u,3.,95.));
    float a=ss(.055,.0,e1)*(.35+.65*zone),b=ss(.05,.0,e2)*ss(.28,.0,e1)*zone;em=max(a,b*.6);float gl=ss(.32,.0,e1)*(.3+.7*zone);
    vec3 r=rip(u,12.,9.);float p=ss(0.,.7,r.x)*(1.-ss(.72,1.,r.x));p=mix(.5,p,r.y);h=n1*.12+n2*.012+p*.02-ss(.12,.0,e1)*.07*(.4+.6*zone);
    c=mix(C(100.,84.,150.),C(188.,170.,222.),clamp(.5+n1*.55+n2*.22+(p-.5)*.16,0.,1.))*(1.+n3*.14);c=mix(c,C(126.,150.,220.),gl*.35);em=clamp(em+gl*gl*.12,0.,1.);
    sc(u,21.,97.,0,.22,6.3,0.);vec3 b2=mix(C(150.,132.,200.),C(170.,226.,236.),step(.7,gI.x));c=mix(c*(1.-.35*gS),b2*(.6+gH*21.*2.),gD);h+=gH*.4*gD;em*=1.-gD;
  }else if(L==6){ // Gras aus vielen Lagen Halmen
    float d0=n1*1.6;c=mix(C(104.,138.,58.),C(142.,170.,74.),clamp(.5+n2+n1*.5,0.,1.));h=0.;
    for(int k=0;k<7;k++){float f=float(k),n=k<3?22.:17.;sc(u,n,110.+f*4.,4,.95,2.6,1.1+d0+f*.9);float t=f/6.;vec3 b=mix(C(122.,158.,64.),mix(C(188.,214.,98.),C(222.,228.,130.),gI.x*gI.x),gH*n)*(.74+.34*t)*(.88+.24*gI.y);c=mix(c*(1.-.16*gS),b,gD);h=mix(h,.02+t*.05+gH*n*.09,gD);}
    sc(u,10.,150.,0,.11,6.3,0.);float bl=ss(.0,.01,.05-length(gQ));c=mix(c,mix(C(255.,250.,236.),C(255.,206.,84.),bl),gD*step(length(gQ),.12));
  }${[...SOIL_A, ...SOIL_B].map((s, i) => `else if(L==${i + 8}){${s.glsl}}`).join('')}else{ // Fels: breite Facetten mit gemalten Kanten
    vec3 v=vo((u+vec2(n1,n2)*.06)*6.,6.,130.),w=vo((u+vec2(n2,n1)*.04)*vec2(14.),14.,133.);float e=v.y-v.x,q=w.y-w.x;h=ss(0.,.35,e)*.3*(.5+v.z)+ss(0.,.3,q)*.09*(.4+w.z)+n2*.07+n3*.02;
    c=mix(C(128.,112.,112.),C(206.,188.,168.),clamp(v.z*.45+w.z*.25+n2*.8+.2,0.,1.));c*=(.62+.38*ss(0.,.13,e))*(.76+.24*ss(0.,.13,q))*(1.+n3*.25);c=mix(c,C(236.,220.,196.),ss(.12,.17,e)*ss(.3,.17,e)*.35);
  }
  o0=vec4(c,h);o1=vec4(rg,em,0.,1.);}`;
// Zweiter Schritt: Farbkarte (Wurzel der Farbe, a Höhe) und Reliefkarte (rg Neigung, b Rauheit, a Leuchten)
const SOIL2 = `precision highp float;varying vec2 u;uniform sampler2D a,b;uniform float px,mode,size;
void main(){vec4 c=texture2D(a,u);
  if(mode<.5){float m=0.;for(int i=0;i<8;i++){float f=float(i)*.785;m+=texture2D(a,u+vec2(cos(f),sin(f))*px*9.).a;}float cav=clamp((c.a-m/8.)*9.,-.22,.12);gl_FragColor=vec4(sqrt(clamp(c.rgb*(1.+cav),0.,1.)),clamp(c.a*1.6+.35,0.,1.));}
  else{vec2 e=vec2(px,0.);vec2 g=vec2(texture2D(a,u+e.xy).a-texture2D(a,u-e.xy).a,texture2D(a,u+e.yx).a-texture2D(a,u-e.yx).a)/(2.*px*size);gl_FragColor=vec4(clamp(g*.4+.5,0.,1.),texture2D(b,u).rg);}}`;

// ---- Wolken: jede ein Haufen Kugeln, daraus Normale, Tiefe und Rand
const PUFF_V = 'attribute vec4 a;varying vec2 q;varying vec4 v;void main(){q=uv*2.-1.;v=a;gl_Position=vec4(a.xy+q*a.w*1.3,0.,1.);}';
const PUFF_F = `${TILE.replace('varying vec2 u;', '')}varying vec2 q;varying vec4 v;
void main(){vec2 p=q*1.3;float l0=length(p);vec2 w=p*v.w+v.xy+v.z*3.;float n=1.-vo(w*9.+40.,64.,3.).x*1.5,m=gn(w*34.+90.,256.,4.);float r=1.+n*.2+m*.11;float l=l0/r;if(l>1.)discard;
  float z=sqrt(1.-l*l);vec3 N=normalize(vec3(p/r-vec2(dFdx(n*.05+m*.028),dFdy(n*.05+m*.028))*70.,z+.1));gl_FragColor=vec4(N.xy*.5+.5,clamp(.5+(v.z+z*v.w)*.9,0.,1.),1.);gl_FragDepth=clamp(.5-(v.z+z*v.w)*.45,0.,1.);}`;
const PUFF_2 = `precision highp float;varying vec2 u;uniform sampler2D prev;uniform vec2 px;
void main(){vec4 s=vec4(0.);float w=0.,al=0.,dz=0.,dw=0.;for(int i=0;i<20;i++){float f=float(i),a=f*2.4,r=sqrt(f)*.8;vec4 t=texture2D(prev,u+vec2(cos(a),sin(a))*r*px);s+=vec4(t.rgb*t.a,t.a);w+=1.;vec4 b=texture2D(prev,u+vec2(cos(a),sin(a))*(4.+r*5.)*px);dz+=b.b*b.a;dw+=b.a;}
  float a=s.a/w;vec3 c=s.a>0.?s.rgb/s.a:vec3(.5);float ao=clamp(.75+(c.b-(dw>0.?dz/dw:c.b))*3.2,0.,1.);gl_FragColor=vec4(c.rg,ao,smoothstep(.1,.95,a));}`;
export const CLOUDS = 8; // 2 × 4 Felder im Atlas
function bakeClouds() {
  const w = small ? 1024 : 2048, h = w, r = rng(21), P = [];
  for (let k = 0; k < CLOUDS; k++) {
    const cx = (k % 2) - 0.5, cy = (k >> 1) * 0.5 - 0.75, tall = k < 4 ? 1 : k < 6 ? 0.6 : 0.3, wide = k < 4 ? 0.3 : 0.38, T = [];
    const n = 4 + (r() * 2 | 0), mid = 0.8 + r() * (n - 2.6); for (let i = 0; i < n; i++) T.push([((i + 0.5) / n * 2 - 1) * wide, tall * (0.3 + 0.7 * Math.exp(-(((i - mid) / 1.15) ** 2))) * (0.85 + r() * 0.25)]); // Türme, einer überragt alle
    for (let i = 0; i < 260; i++) {
      const [tx, th] = T[r() * n | 0], t = r(), w = lerp(wide / n * 1.7, wide / n * 0.55, t), a = r() * 6.283, d = Math.sqrt(r());
      const y = -0.17 + t * th * 0.3, s = lerp(0.062, 0.034, t * t) * (0.55 + r() * 0.75) * (0.7 + 0.3 * tall), x = clamp(tx + Math.cos(a) * d * w, -0.42, 0.42);
      P.push(cx + x, cy + y + s * 0.5, Math.sin(a) * d * w * 0.8, s);
    }
  }
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.instanceCount = P.length / 4;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false;
  const a = target(w, h, { depthBuffer: true }), b = target(w, h, { ...MIP, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }), c = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setClearColor('#808000', 0); renderer.setRenderTarget(a); renderer.clear(); renderer.setRenderTarget(null); renderer.setClearColor(c, ca); pass(null, a, 0, m);
  pass(mat({ prev: { value: a.texture }, px: { value: new THREE.Vector2(1 / w, 1 / h) } }, PUFF_2), b); a.dispose(); g.dispose(); return b.texture;
}

// ---- Mond: Meere, Krater mit Wall und Strahlen, als Kugelkarte (r Farbe, gb Neigung, a Höhe)
const MOON = `precision highp float;varying vec2 u;uniform sampler2D prev;uniform float mode;uniform vec2 px;
vec4 h3(vec3 p){vec4 q=fract(p.xyzx*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h3(i).x,h3(i+e.yxx).x,f.x),mix(h3(i+e.xyx).x,h3(i+e.yyx).x,f.x),f.y),mix(mix(h3(i+e.xxy).x,h3(i+e.yxy).x,f.x),mix(h3(i+e.xyy).x,h3(i+1.).x,f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.1+4.)*.27+n3(p*4.3+9.)*.23;}
vec2 cr(vec3 d,float s,float dens){vec3 p=d*s,i=floor(p);vec2 r=vec2(0.);for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 o=i+vec3(x,y,z);vec4 h=h3(o+s);if(h.w>dens)continue;vec3 c=normalize(o+.2+h.xyz*.6);if(abs(length(o+.2+h.xyz*.6)-s)>.62)continue;
  float R=(.10+.36*h.x*h.y)/s*1.6,q=distance(d,c)/R;if(q>2.6)continue;float b=smoothstep(.15,1.,q);float rim=exp(-pow((q-1.04)/.24,2.));r.x+=(-(1.-b)*.55+rim*.27+.12*exp(-q*q*.6)-.10*exp(-q*q*30.)*step(1.2,h.x*h.y*4.))*R;r.y+=smoothstep(2.6,1.6,q)*smoothstep(.86,1.02,q)*(.35+.65*h.y)*exp(1.-q)-(1.-b)*.5;}return r;}
void main(){
  if(mode>.5){float a=(u.y-.5)*3.14159,k=1./max(cos(a),.06);float x=texture2D(prev,u+vec2(px.x,0.)).r-texture2D(prev,u-vec2(px.x,0.)).r,y=texture2D(prev,u+vec2(0.,px.y)).r-texture2D(prev,u-vec2(0.,px.y)).r;vec4 c=texture2D(prev,u);
    gl_FragColor=vec4(clamp(c.g,0.,1.),clamp(vec2(x/(px.x*12.566)*k,y/(px.y*6.2832))*.5+.5,0.,1.),clamp(c.r*7.+.5,0.,1.));return;}
  float a=u.x*6.28318,b=u.y*3.14159;vec3 d=vec3(-cos(a)*sin(b),-cos(b),sin(a)*sin(b));
  float w=f3(d*2.2+3.),v=f3(d*5.+1.);float ma=smoothstep(.46,.62,f3((d+(vec3(v,w,v)-.5)*.35)*1.5+7.)); // große, weiche Meere
  vec2 c=cr(d,1.9,.30)+cr(d,3.7,.19)*(1.-ma*.5)+cr(d,8.7,.10)*(1.-ma*.6)*.7;float h=c.x+(w-.5)*.05-ma*.03+(v-.5)*.008;
  gl_FragColor=vec4(h,.70-ma*.40+(v-.5)*.10+c.y*.20,0.,1.);}`;

export function bake() {
  const an = Math.min(small ? 1 : 8, renderer.capabilities.getMaxAnisotropy()), n = small ? 512 : 1024, out = {};
  const cm = mat({ mode: { value: 0 } }, COMMON), a = target(512, 512, MIP), b = target(512, 512, MIP); pass(cm, a); cm.uniforms.mode.value = 1; pass(cm, b); out.noise = a.texture; out.waves = b.texture;
  const L = GROUND.size.length, two = target(n, n, { type: THREE.HalfFloatType, count: 2 }), arr = anisotropy => new THREE.WebGLArrayRenderTarget(n, n, L, { depthBuffer: false, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy, ...MIP });
  const sm = mat({ L: { value: 0 } }, SOIL), sf = mat({ a: { value: two.textures[0] }, b: { value: two.textures[1] }, px: { value: 1 / n }, mode: { value: 0 }, size: { value: 1 } }, SOIL2), ca = arr(an), na = arr(1); sm.glslVersion = THREE.GLSL3;
  const one = (i, last) => { // Mipmaps erst nach der letzten Ebene eines Schwungs
    sm.uniforms.L.value = i; sf.uniforms.size.value = GROUND.size[i]; pass(sm, two); ca.texture.generateMipmaps = na.texture.generateMipmaps = last;
    sf.uniforms.mode.value = 0; pass(sf, ca, i); sf.uniforms.mode.value = 1; pass(sf, na, i);
  };
  // Zum Start nur, was das Titelbild zeigt, die übrigen Gebiete in den ersten Bildern danach
  one(0); one(6); one(7, true); const rest = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13]; out.soil = ca.texture; out.relief = na.texture;
  out.more = () => { if (!rest.length) return false; one(rest.shift(), true); if (!rest.length) { two.dispose(); sm.dispose(); sf.dispose(); } return true; };
  out.clouds = bakeClouds();
  const mw = small ? 1024 : 2048, mu = { prev: { value: null }, mode: { value: 0 }, px: { value: new THREE.Vector2(1 / mw, 2 / mw) } }, mm = mat(mu, MOON), mh = target(mw, mw / 2, { type: THREE.HalfFloatType }), mo = target(mw, mw / 2, MIP);
  pass(mm, mh); mu.prev.value = mh.texture; mu.mode.value = 1; pass(mm, mo); mh.dispose(); out.moon = mo.texture;
  for (const m of [cm, mm]) m.dispose(); return out;
}
