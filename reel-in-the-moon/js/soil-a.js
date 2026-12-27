// Böden der äußeren Gebiete: Salzterrassen, Glutschlote, Eiswellen. Gleiche Regeln wie SOIL in welt-tex.js:
// gegeben sind u (0 bis 1, kachelt), n1 grob, n2 mittel, n3 fein; gesetzt werden c Farbe, h Höhe in Metern, rg Rauheit, em Leuchten
export const SOIL_A = [
  { size: 12, glsl: `// Salzkruste: Waben mit aufgeworfenen weißen Rändern, rosa Feuchte in den Mulden, Kristallgrus
    vec2 w=vec2(n2,n1)*.05;vec3 v=vo((u+w)*5.,5.,200.),q=vo((u+w*1.4)*13.,13.,203.);float e=v.y-v.x,e2=q.y-q.x,zo=.25+.75*ss(-.2,.26,fb(u,3.,206.)),br=.75+n3*1.1;
    float ra=ss(.13*br,.02,e)*zo,fe=ss(.075,.0,e2)*(1.-ra)*ss(.2,.9,zo+n2*.6);h=n1*.08+n2*.02+ra*.06+fe*.016+n3*.008;
    float mu=ss(.05,.5,e)*ss(.45,.85,v.z+n2*.5)*zo;c=mix(C(248.,222.,226.),C(255.,246.,238.),clamp(.5+n1*.9+n2*.6,0.,1.));
    c=mix(c,C(248.,186.,202.),mu*.42);c=mix(c,C(255.,220.,198.),ss(.1,.5,fb(u,4.,209.))*.4);c*=1.+n3*.10;c=mix(c,C(255.,254.,252.),max(ra*.75,fe*.5));c*=1.-.09*ss(.10,.2,e)*ss(.34,.2,e)*zo;rg=mix(.9,.4,mu);
    sc(u,18.,212.,0,.22*(.3+zo),6.3,0.);c=mix(c*(1.-.24*gS),mix(C(255.,250.,248.),C(248.,176.,194.),step(.72,gI.x))*(.7+gH*18.*1.4),gD);h+=gH*.5*gD;rg=mix(rg,.5,gD);
  ` },
  { size: 12, glsl: `// Basalt mit Glutadern
    vec3 v=vo(u*5.+vec2(n2,n1)*.9,5.,210.);float e=v.y-v.x;h=n1*.12+n2*.05+ss(.0,.2,e)*.09;c=mix(C(78.,64.,70.),C(138.,116.,114.),clamp(.5+n1*.7+n2*.6,0.,1.))*(1.+n3*.25);em=ss(.05,.0,e)*ss(.0,.3,fb(u,3.,215.));rg=.85;
  ` },
  { size: 12, glsl: `// Schnee mit Windkanten
    vec3 r=rip(u,7.,220.);float p=ss(.0,.8,r.x)*(1.-ss(.8,1.,r.x));h=p*.07*r.y+n1*.1;c=mix(C(196.,222.,244.),C(252.,253.,255.),clamp(.5+(p-.4)*.7+n1*.4,0.,1.))*(1.+n3*.05);rg=.75;
  ` },
];
