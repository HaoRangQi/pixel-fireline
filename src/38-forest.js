const PINE={ground:C(0x87947a),path:C(0xb0ab8b),wood:C(0x8e7651),roof:C(0x526d63),rock:C(0x85918b)};

function pineLogStack(S,len=4) {
  for(const [y,z]of [[.32,-.68],[.32,0],[.32,.68],[.88,-.34],[.88,.34],[1.42,0]]) {
    S.cyl(.34,len,0,y,z,OUT.bark,{n:10,l:L_WOOD,uvs:1.2,r:[0,0,HPI]});
    for(const side of [-1,1]) {
      S.cyl(.3,.025,side*(len/2+.014),y,z,OUT.cut,{n:10,l:L_PLAIN,r:[0,0,HPI]});
      S.cyl(.19,.03,side*(len/2+.03),y,z,mulC(OUT.cut,.8),{n:10,l:L_PLAIN,r:[0,0,HPI]});
    }
  }
  for(const x of [-len*.3,len*.3])S.box(.08,1.9,1.8,x,.95,0,OUT.iron,{l:L_PLAIN});
}

function buildPinefallMap() {
  soupRng=makeRng(38041);expGround(PINE.ground,L_DIRT,.55);
  for(const [axis,fixed]of [['x',-27.7],['x',27.7],['z',-27.7],['z',27.7]])outdoorRail(axis,fixed,-27,27);
  outdoorPath([[-24,-25],[-24,19],[-13,22],[20,22]],4.0,PINE.path);
  outdoorPath([[14,-24],[6,-15],[6,17],[0,24]],4.6,PINE.path);
  outdoorPath([[24,-23],[25,-4],[18,4],[18,19]],4.4,PINE.path);
  outdoorPath([[-25,2],[-11,2],[6,4],[24,2]],3.8,mulC(PINE.path,.95));
  outdoorPath([[-23,19],[-10,19],[9,19],[24,19]],3.2,PINE.path);
  // A log retaining wall protects both attack-spawn rows, with two broad exits.
  expSolid(-10,10,-19.1,-18.1,3.2,OUT.bark,L_WOOD,'forest-spawn-wall');
  const W=cs(0,-18.6);for(let x=-9.7;x<10;x+=.5)W.cyl(.29,3.3,x,1.65,-18.6,mulC(OUT.bark,.9+(Math.round(x*2)%3)*.05),{n:8,l:L_WOOD,uvs:.7});
  wallSign('PINEFALL / FOREST WATCH',stencilWidth('PINEFALL / FOREST WATCH',.13)/2,1.75,-19.15,.13,OUT.cut,'z-');
  outdoorTimberRoom('forest-observation',-18,-7,5,16,3.5,{n:[{at:-12.5,width:3.8}],s:[{at:-12.5,width:3.8}],w:[{at:10,width:3.8}],e:[{at:10,width:3.8}]});
  // Open-front, asymmetric supply shed: tall back wall, wide front and west openings.
  expRoom('forest-supply',12,24,6,17,3.9,PINE.wood,L_WOOD,{n:[{at:18,width:10,height:3.35}],s:[{at:18,width:4}],w:[{at:11,width:6,height:3.35}]},PINE.roof);
  const B=cs(18,11);for(const z of [6.15,16.85])for(const x of [12.2,23.8]){seg(B,[x,2.7,z],[x+(x<18?1.2:-1.2),3.8,z],.11,.11,OUT.iron,{n:6,l:L_PLAIN});B.box(.48,.12,.5,x,.1,z,OUT.stone,{l:L_ROCK});}
  for(let z=6.3;z<17;z+=.9)B.box(12.5,.08,.055,18,4.19,z,mulC(PINE.roof,.75),{l:L_PLAIN});
  outdoorRock(-1,-2,6.2,8.3,3.5,PINE.rock,'forest-ridge');outdoorRock(-3.7,-4.5,2.3,3.2,1.8,mulC(PINE.rock,.9),'ridge-shoulder');
  outdoorRock(-21,-3.5,3.0,4.2,2.15,PINE.rock);outdoorRock(11,-7,4.0,3.2,2.1,PINE.rock);outdoorRock(0,13,3.6,2.8,1.25,PINE.rock);
  expAsset('log-stock',-17,-10,S=>pineLogStack(S,5.2),[5.3,1.8,1.8]);
  expAsset('supply-logs',22.4,13,S=>pineLogStack(S,3.2),[3.3,1.8,1.8],HPI);
  expAsset('forest-workbench',-15.9,14.7,outdoorWorktable,[2.3,1.0,1.4]);
  expAsset('forest-radio',-16.8,6.6,S=>{expCabinet(S,{w:1.05,h:1.8,d:.65,color:OUT.iron});S.box(.8,.14,.6,0,1.96,0,OUT.cut,{l:L_PLAIN});S.cyl(.025,1.1,.35,2.53,0,EXP.edge,{n:6,l:L_METAL});},[1.15,.8,2.1]);
  expAsset('forest-tool-locker',22.6,7.7,S=>expCabinet(S,{w:1.4,h:2.2,color:PINE.roof}),[1.5,.9,2.3],HPI);
  for(const [x,z,h,w]of [[-21,-14,11,2.7],[-20,1,12.5,3],[-21,18.5,13,3],[9,-12,12,2.9],[17,-15,10.5,2.7],[24,-11,12.8,2.7],[9,9,12,3],[24.8,20,13,3],[-16,-25.5,12,3],[17,25.5,11,3]])outdoorTree(x,z,h,w);
  // Boardwalk deck remains at the shared floor while its beams meet the stream bank.
  const D=cs(-25,0);for(let z=-16;z<17;z+=.45)D.box(3.1,.07,.41,-25,.013,z,OUT.wood,{l:L_WOOD,uvs:.8,rough:.98});
  for(const x of [-26.2,-23.8])D.box(.16,.3,34,x,-.14,.4,mulC(OUT.wood,.7),{l:L_WOOD});
  for(const z of [-13,-3,10]) {
    const S=cs(-26.8,z);S.box(.12,2.4,.12,-26.8,1.2,z,OUT.iron,{l:L_PLAIN});S.box(.75,.12,.35,-26.5,2.4,z,OUT.iron,{l:L_PLAIN});
    S.box(.55,.04,.25,-26.5,2.32,z,C(0xebd1a0),{l:L_PLAIN,emis:.12});
  }
  for(const [x,z]of [[-21,-16],[-21,-1],[-19,19],[9,-14],[10,7],[25,19],[19,-16],[-9,-7],[2,12]])for(let i=0;i<4;i++)outdoorGrass(cs(x,z),x+(i%2)*.4,0,z+Math.floor(i/2)*.45,.9);
  const O=cs(-12.5,10);O.box(3.9,.85,.12,-12.5,3.4,4.73,OUT.iron,{l:L_PLAIN});stencil(O,'A / WATCH',-12.5+stencilWidth('A / WATCH',.1)/2,3.14,4.65,.1,OUT.cut,'z-');
  wallSign('B / FORESTRY',18+stencilWidth('B / FORESTRY',.12)/2,3.35,5.73,.12,OUT.cut,'z-');
  expAsset('weather-mast',-7.8,15,S=>{S.cyl(.08,7.4,0,3.7,0,OUT.iron,{n:8,l:L_PLAIN});for(const y of [5,6.6])S.box(1.7,.07,.07,0,y,0,EXP.edge,{l:L_METAL});for(const x of [-.8,.8])S.sph(.14,x,6.6,0,EXP.ivory,{w:8,h:5,l:L_PLAIN});S.box(.48,.6,.4,0,4.65,0,EXP.ivory,{l:L_PLAIN});},[.2,.2,7.4]);
  expSiteMarks(C(0xa8ac90),C(0x405f54));expLights();
}

function buildPinefallBackdrop() {
  const S=new Soup(),rng=makeRng(38042);
  outdoorWater('pinefall-creek',[[-46,-85,-29,85,-1.15]],C(0x507e83));
  // Near and far banks are slopes, leaving the creek visible over the low handrail.
  S.quad([-28,0,-85],[-29.2,-1.4,-85],[-29.2,-1.4,85],[-28,0,85],C(0x69756a),L_ROCK,.96,{});
  S.quad([-46,-1.3,-85],[-48,0,-85],[-48,0,85],[-46,-1.3,85],C(0x8e987e),L_DIRT,1,{});
  groundQuad(S,-150,-150,-48,150,-.05,C(0x7e947b),{l:L_PLAIN});groundQuad(S,-28,-150,150,-28,-.05,C(0x7f9276),{l:L_PLAIN});groundQuad(S,28,-28,150,150,-.05,C(0x819478),{l:L_PLAIN});groundQuad(S,-28,28,28,150,-.05,C(0x819478),{l:L_PLAIN});
  for(let i=0;i<58;i++) {
    const a=i/58*TAU,r=37+(i%5)*8,x=Math.sin(a)*r,z=Math.cos(a)*r;if(x<-27&&x>-48)continue;
    outdoorPine(S,x,0,z,10+rng()*8,2.8+rng()*1.1,mixC(C(0x547e67),C(0x7b9b85),Math.min(1,(r-35)/45)));
  }
  for(let i=0;i<12;i++) {
    const a=i/12*TAU,r=128,x=Math.sin(a)*r,z=Math.cos(a)*r,h=19+(i%4)*7;
    S.tri([x-30,-3,z+15],[x+31,-3,z+12],[x,h,z],C(0x8aa8a8),L_PLAIN,1,{});S.tri([x+31,-3,z+12],[x+6,-3,z-26],[x,h,z],C(0x6f9099),L_PLAIN,1,{});
  }
  // A timber crossing beside the playable walkway gives the creek a clear scale.
  for(let x=-48;x<-28;x+=.45)S.box(.41,.12,3.5,x,-.05,-10,OUT.wood,{l:L_WOOD,uvs:.7});
  for(const z of [-11.55,-8.45]) {
    S.box(20,.25,.22,-38,-.23,z,mulC(OUT.wood,.7),{l:L_WOOD});
    for(let x=-47.5;x<-28;x+=2.6){S.box(.15,1.2,.15,x,.55,z,OUT.wood,{l:L_WOOD});S.box(.25,1.5,.25,x,-.85,z,OUT.bark,{l:L_WOOD});}
    for(const y of [.48,.95])S.box(20,.08,.08,-38,y,z,OUT.wood,{l:L_WOOD});
  }
  for(const [x,z,r]of [[-30,2,1.8],[-44,16,2.3],[-32,-21,1.2],[-43,-3,1.5]])S.rock(r,x,-.8,z,C(0x778d86),{sq:.5,l:L_ROCK});
  expBackdrop(S,'pinefall-creek-valley');
}
