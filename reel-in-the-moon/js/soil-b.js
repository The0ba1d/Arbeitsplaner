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
  { size: 13, glsl: `// Weicher blaugrauer Schlick: lange Rippel, Moosschimmer, helle Muschelstücke
    vec3 r=rip(u,11.,240.);float p=ss(.0,.62,r.x)*(1.-ss(.7,1.,r.x)),m=ss(.0,.36,fb(u+.61,6.,233.)+n2*.3),w=ss(-.1,.5,fb(u+.17,4.,239.)+n2*.2);h=p*.045*r.y*(1.-.6*m)+n1*.09;
    c=mix(C(122.,152.,186.),C(200.,218.,236.),clamp(.52+n1*.55+n2*.22+(p-.5)*.34,0.,1.));c=mix(c,C(226.,228.,218.),w*.42);c=mix(c,mix(C(92.,136.,164.),C(150.,192.,196.),clamp(.5+n2+n3,0.,1.))*(.9+n3*.4),m*.62);h+=m*(.03+n3*.025);c*=1.+n3*.1;rg=.9;
    sc(u,22.,262.,0,.2,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(108.,130.,146.),C(206.,216.,222.),gI.x)*(.62+gH*22.*1.7),gD);h+=gH*.6*gD;sc(u,13.,271.,0,.07,6.3,0.);c=mix(c*(1.-.35*gS),mix(C(98.,122.,142.),C(176.,194.,206.),gI.x)*(.62+gH*13.*1.7),gD);h+=gH*.6*gD;rg=mix(rg,.6,gD);
    sc(u,17.,281.,5,.1,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(232.,214.,206.),C(255.,248.,240.),gI.x)*(.7+gH*17.*1.9),gD);h+=gH*.5*gD;
  ` },
  { size: 14, glsl: `// Mondstaub: geharkte Ringe wie im Steingarten, kleine Krater, Sternenstaub
    vec3 v=vo(u*3.,3.,250.);float zg=step(.42,v.z),d=v.x,q=ss(.34,.3,d)*zg,ri=sin(d*150.)*q,kr=0.,ks=0.;
    vec3 a=vo(u*9.+n2*.05,9.,253.);float ar=.16+.2*fract(a.z*7.3);kr+=ss(ar,ar*.35,a.x)*step(a.z,.5);ks+=ss(ar*.22,0.,abs(a.x-ar))*step(a.z,.5);
    a=vo(u*23.,23.,257.);ar=.14+.2*fract(a.z*5.1);kr+=.45*ss(ar,ar*.35,a.x)*step(a.z,.45);ks+=.45*ss(ar*.25,0.,abs(a.x-ar))*step(a.z,.45);kr*=1.-q;ks*=1.-q;
    float w=fb(u+.31,5.,261.),bl=ss(-.05,.45,fb(u+.73,4.,265.)+n2*.25);h=n1*.09+ri*.022-kr*.06+ks*.03+n3*.008;
    c=mix(C(150.,152.,206.),C(234.,232.,252.),clamp(.55+n1*.45+n2*.25+w*.25,0.,1.));c=mix(c,C(134.,146.,214.),bl*.42);c=mix(c,C(255.,240.,214.),ss(.2,.6,w-n1*.3)*.35);c*=1.+ri*.1+ks*.16-kr*.2+n3*.1;rg=.85;
    sc(u,24.,271.,0,.12,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(150.,150.,204.),C(240.,238.,255.),gI.x)*(.65+gH*24.*1.7),gD);h+=gH*.5*gD;
    vec3 st=vo(u*31.,31.,277.);float gl=ss(.13,.02,st.x)*step(.8,st.z);c=mix(c,C(255.,244.,206.),gl);em=gl*.9+ss(.25,.7,fb(u+.5,9.,281.))*bl*.16;
  ` },
];
