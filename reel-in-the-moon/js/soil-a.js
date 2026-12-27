// Böden der äußeren Gebiete: Salzterrassen, Glutschlote, Eiswellen. Gleiche Regeln wie SOIL in welt-tex.js:
// gegeben sind u (0 bis 1, kachelt), n1 grob, n2 mittel, n3 fein; gesetzt werden c Farbe, h Höhe in Metern, rg Rauheit, em Leuchten
export const SOIL_A = [
  { size: 11, glsl: `// Salzkruste, weiß mit rosa Rändern
    vec3 v=vo(u*6.+vec2(n2,n1)*.5,6.,200.);float e=v.y-v.x;h=n1*.05+ss(.09,.0,e)*.05;c=mix(C(250.,226.,228.),C(255.,250.,246.),clamp(.55+n1*.6+n2*.5,0.,1.))*(1.+n3*.08);c=mix(c,C(246.,196.,206.),ss(.12,.0,e)*.5);rg=.7;
  ` },
  { size: 12, glsl: `// Basalt mit Glutadern
    vec3 v=vo(u*5.+vec2(n2,n1)*.9,5.,210.);float e=v.y-v.x;h=n1*.12+n2*.05+ss(.0,.2,e)*.09;c=mix(C(78.,64.,70.),C(138.,116.,114.),clamp(.5+n1*.7+n2*.6,0.,1.))*(1.+n3*.25);em=ss(.05,.0,e)*ss(.0,.3,fb(u,3.,215.));rg=.85;
  ` },
  { size: 12, glsl: `// Schnee mit Windkanten
    vec3 r=rip(u,7.,220.);float p=ss(.0,.8,r.x)*(1.-ss(.8,1.,r.x));h=p*.07*r.y+n1*.1;c=mix(C(196.,222.,244.),C(252.,253.,255.),clamp(.5+(p-.4)*.7+n1*.4,0.,1.))*(1.+n3*.05);rg=.75;
  ` },
];
