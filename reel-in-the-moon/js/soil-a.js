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
  { size: 12, glsl: `// Verharschter Schnee mit Windkanten, dazwischen freigewehtes Eis mit Rissen und Luftblasen
    vec2 w=vec2(n2,n1)*.05;vec3 r=rip(u,8.,220.);float p=ss(.0,.78,r.x)*(1.-ss(.80,1.,r.x));p=mix(.5,p,r.y);float ze=fb(u,2.,225.)*.75+gn(u*3.,3.,226.)*.35+n2*.10+n3*.03,ei=ss(.20,.27,ze),sa=ss(.06,.21,ze)*(1.-ei),k=.35+.65*ss(-.3,.2,n1);
    h=p*k*.075+n1*.10+n2*.03+n3*.010;c=mix(C(196.,218.,246.),C(253.,254.,255.),clamp(.55+(p-.45)*.8*k+n1*.45+n2*.4,0.,1.));c*=1.+n3*.07;c=mix(c,C(186.,214.,244.),sa*.5);
    vec3 v=vo((u+w)*5.,5.,226.),q=vo((u+w)*14.,14.,229.);float e=v.y-v.x,ri=ss(.05,.0,e),fe=ss(.035,.0,q.y-q.x)*ss(.35,.6,q.z);vec3 ic=mix(C(104.,182.,222.),C(176.,226.,246.),clamp(.45+n1*.7+n2*.8+(v.z-.5)*.5,0.,1.));
    ic=mix(ic,C(238.,252.,255.),max(ri*.9,max(fe*.55,ss(.22,.0,e)*.22)));vec3 b=vo(u*44.,44.,231.);ic=mix(ic,C(236.,252.,255.),ss(.26,.18,b.x)*step(.74,b.z)*.7);c=mix(c,ic,ei);h=mix(h,n1*.08-.035+ri*.012,ei);rg=mix(.82,.16+.5*ri,ei);
    sc(u,18.,233.,0,.10,6.3,0.);gD*=1.-ei*.6;c=mix(c*(1.-.2*gS),mix(C(255.,255.,255.),C(176.,206.,238.),step(.6,gI.x))*(.75+gH*18.*1.1),gD);h+=gH*.5*gD;
  ` },
];
