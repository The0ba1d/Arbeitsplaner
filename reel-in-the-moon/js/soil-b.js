// Böden der äußeren Gebiete: Versunkene Stadt, Walgrund, Mondgarten. Gleiche Regeln wie SOIL in welt-tex.js:
// gegeben sind u (0 bis 1, kachelt), n1 grob, n2 mittel, n3 fein; gesetzt werden c Farbe, h Höhe in Metern, rg Rauheit, em Leuchten
export const SOIL_B = [
  { size: 9, glsl: `// Helles Pflaster unter Sand
    vec2 g=u*12.;g.x+=.5*mod(floor(g.y),2.);vec2 f=abs(fract(g)-.5);float k=ss(.5,.42,max(f.x,f.y)),z=ss(-.15,.25,n1+n2*.4);h=k*.05*z+n1*.05;c=mix(C(232.,206.,156.),mix(C(204.,180.,142.),C(238.,216.,176.),k),z)*(1.+n3*.12);rg=.9;
  ` },
  { size: 13, glsl: `// Feiner grauer Grund
    vec3 r=rip(u,9.,240.);float p=ss(.0,.7,r.x)*(1.-ss(.72,1.,r.x));h=p*.05*r.y+n1*.1;c=mix(C(150.,170.,184.),C(214.,224.,226.),clamp(.5+n1*.6+(p-.5)*.4,0.,1.))*(1.+n3*.1);rg=.9;
  ` },
  { size: 11, glsl: `// Mondstaub
    vec3 v=vo(u*9.,9.,250.);float d=v.x;h=n1*.1-ss(.3,.1,d)*.05*step(v.z,.5);c=mix(C(178.,172.,216.),C(236.,232.,252.),clamp(.5+n1*.6+n2*.4,0.,1.))*(1.+n3*.1);em=ss(.06,.0,v.y-v.x)*ss(.1,.4,fb(u,3.,255.));
  ` },
];
