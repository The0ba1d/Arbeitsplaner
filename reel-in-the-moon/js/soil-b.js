// Böden der äußeren Gebiete: Versunkene Stadt, Walgrund, Mondgarten. Gleiche Regeln wie SOIL in welt-tex.js:
// gegeben sind u (0 bis 1, kachelt), n1 grob, n2 mittel, n3 fein; gesetzt werden c Farbe, h Höhe in Metern, rg Rauheit, em Leuchten
export const SOIL_B = [
  { size: 9, glsl: `// Schuppenpflaster: kleine Steine in Fächern, dazwischen Sand, manche Fächer aus Mosaik
    vec2 g=vec2(u.x*5.,u.y*20.);vec2 id=vec2(0.),q=vec2(0.);
    for(int y=0;y>=-2;y--)for(int x=-1;x<=1;x++){float j=floor(g.y)+float(y),sh=.5*mod(j,2.);vec2 m=vec2(floor(g.x-sh)+float(x)+.5+sh,j);vec2 d=vec2(g.x-m.x,(g.y-m.y)*.25);if(length(d)<.502){id=mod(m,vec2(5.,20.));q=d;}}
    vec4 r=h4(id+3.3);float rr=length(q)/.502*4.,ri=min(floor(rr),3.),fr=fract(rr),wi=atan(max(q.y,0.),q.x)/3.1416,zn=ri*3.+2.,wa=clamp(wi,0.,.999)*zn,wf=fract(wa);vec4 s=h4(id*7.+vec2(ri*3.,floor(wa))+1.7);
    float e=min(min(fr,1.-fr)*.226,min(wf,1.-wf)*(ri+.5)*.226*3.1416/zn),k=ss(.004,.03,e+n3*.008),mo=step(r.x,.035),z=ss(-.42,-.08,n1+n2*.4+(s.w-.5)*.1);
    vec3 st=mix(C(222.,200.,176.),C(255.,244.,224.),s.x);st=mix(st,C(232.,176.,150.),step(.78,s.y)*.85);st=mix(st,C(160.,190.,186.),step(.86,s.z)*.85);
    vec3 mz=ri<1.?C(255.,150.,112.):mod(ri,2.)<1.?mix(C(52.,150.,154.),C(110.,200.,184.),s.x):mix(C(250.,238.,212.),C(255.,202.,104.),step(.72,s.y));st=mix(st,mz,mo*.9);
    vec3 sa=mix(C(234.,212.,174.),C(252.,238.,206.),clamp(.5+n1*.6+n2*.5,0.,1.));h=mix(.045+n2*.02,k*(.05+.02*s.z)+n1*.02,z)+n1*.05+n3*.006;c=mix(sa,mix(C(160.,138.,120.),st*(.94+.12*k),k),z)*(1.+n3*.14);rg=mix(.95,mix(.8,.45,mo*k),z);
    float gr=ss(.02,.34,fb(u+.37,7.,31.)+n2*.35-.12*k)*(1.-.55*k*z);c=mix(c,mix(C(112.,168.,120.),C(178.,204.,122.),clamp(.5+n2+n3*.8,0.,1.))*(.86+n3*.35),gr*.85);h+=gr*(.02+n3*.02);
    sc(u,26.,140.,0,.1,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(196.,176.,150.),C(255.,244.,222.),gI.x)*(.68+gH*26.*1.6),gD);h+=gH*.5*gD;sc(u,15.,146.,1,.018,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(120.,170.,140.),C(180.,196.,130.),gI.x)*(.7+gH*15.*2.6),gD);h+=gH*.4*gD;
  ` },
  { size: 13, glsl: `// Feiner grauer Grund
    vec3 r=rip(u,9.,240.);float p=ss(.0,.7,r.x)*(1.-ss(.72,1.,r.x));h=p*.05*r.y+n1*.1;c=mix(C(150.,170.,184.),C(214.,224.,226.),clamp(.5+n1*.6+(p-.5)*.4,0.,1.))*(1.+n3*.1);rg=.9;
  ` },
  { size: 11, glsl: `// Mondstaub
    vec3 v=vo(u*9.,9.,250.);float d=v.x;h=n1*.1-ss(.3,.1,d)*.05*step(v.z,.5);c=mix(C(178.,172.,216.),C(236.,232.,252.),clamp(.5+n1*.6+n2*.4,0.,1.))*(1.+n3*.1);em=ss(.06,.0,v.y-v.x)*ss(.1,.4,fb(u,3.,255.));
  ` },
];
