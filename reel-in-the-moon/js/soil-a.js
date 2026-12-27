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
  { size: 12, glsl: `// Basalt: Schollen und Stricklava, dazwischen Aschefelder, in den Fugen glimmt es
    vec2 w=vec2(n2,n1)*.05;vec3 v=vo((u+w)*5.,5.,210.),q=vo((u+w*.7)*19.,19.,214.);float e=v.y-v.x,e2=q.y-q.x,zo=ss(-.18,.2,fb(u,3.,215.)),as=ss(.02,.3,fb(u,4.,218.)+n2*.25);
    float br=.7+n3*1.2,ri=ss(.10*br,.015,e),st=sin((v.x*2.+n2*.5)*34.)*.5+.5;h=n1*.10+n2*.03+n3*.012+(1.-ri)*ss(.0,.35,e)*.045*zo+st*.010*(1.-as)+(v.z-.5)*.05*zo-ri*.05*zo;
    c=mix(C(108.,82.,104.),C(172.,136.,140.),clamp(.45+n1*.7+n2*.5+(v.z-.5)*.5+(st-.5)*.25*(1.-as),0.,1.));c=mix(c,C(214.,178.,164.),as*.6);c*=(1.+n3*.22)*(1.-.12*ss(.07,.0,e2)*(1.-as));
    float gl=ss(-.06,.2,fb(u,3.,221.)+n2*.12)*(1.-as*.8),k=ss(.06*br,.0,e)*gl;c*=1.-.45*ri*(.35+.65*zo)*(1.-as*.7);c=mix(c,C(236.,122.,70.),ss(.32,.0,e)*gl*.4);
    sc(u,17.,224.,0,.24,6.3,0.);c=mix(c*(1.-.3*gS),mix(C(112.,92.,102.),C(214.,180.,164.),gI.x)*(.7+gH*17.*1.2),gD);h+=gH*.5*gD;k*=1.-gD;c=mix(c,C(255.,150.,62.),k);em=k+.16*ss(.24,.0,e)*gl*(1.-gD);rg=mix(.88,.6,ri);
  ` },
  { size: 12, glsl: `// Schnee mit Windkanten
    vec3 r=rip(u,7.,220.);float p=ss(.0,.8,r.x)*(1.-ss(.8,1.,r.x));h=p*.07*r.y+n1*.1;c=mix(C(196.,222.,244.),C(252.,253.,255.),clamp(.5+(p-.4)*.7+n1*.4,0.,1.))*(1.+n3*.05);rg=.75;
  ` },
];
