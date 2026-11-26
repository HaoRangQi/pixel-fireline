const COAST={grass:C(0xa1a68a),sand:C(0xc6b99a),wall:C(0xc6c9b7),stone:C(0x8b9b98),blue:C(0x52858b),red:C(0xb16d51),dark:C(0x455f63),white:C(0xe0dfc9)};

function coastLighthouse(S) {
  S.cyl(2.8,.3,0,.15,0,COAST.stone,{n:20,l:L_ROCK,uvs:.6});S.cyl(2.5,.38,0,.47,0,COAST.wall,{n:20,l:L_CONCRETE});
  S.cyl(2.25,10.2,0,5.65,0,COAST.white,{n:20,rt:.7,l:L_PLAIN,uvs:.6,rough:.91});
  for(const [y,r]of [[.8,2.24],[3,2.1],[6.3,1.86],[10.4,1.6]])S.cyl(r,.17,0,y,0,COAST.wall,{n:20,l:L_PLAIN});
  S.cyl(1.98,.9,0,5.3,0,COAST.red,{n:20,rt:.97,l:L_PLAIN,rough:.89});
  for(const [y,r]of [[2.9,2.08],[6.9,1.8],[9.1,1.65]])for(const a of [0,PI]) {
    const x=Math.sin(a)*r,z=Math.cos(a)*r;S.box(.58,.95,.07,x,y,z,COAST.dark,{l:L_PLAIN});S.box(.34,.68,.08,x,y,z+Math.cos(a)*.04,C(0x8baca7),{l:L_PLAIN});
    S.box(.08,.95,.1,x,y,z+Math.cos(a)*.08,COAST.white,{l:L_PLAIN});S.box(.65,.1,.16,x,y-.5,z,COAST.stone,{l:L_PLAIN});
  }
  S.box(1.1,2.3,.12,0,1.45,-2.24,COAST.blue,{l:L_WOOD,uvs:.8});S.box(1.3,.18,.28,0,2.72,-2.26,COAST.stone,{l:L_PLAIN});
  for(const x of [-.59,.59])S.box(.15,2.4,.23,x,1.5,-2.28,COAST.stone,{l:L_PLAIN});S.box(.08,.25,.1,.35,1.4,-2.34,EXP.edge,{l:L_METAL});
  S.cyl(2.2,.28,0,10.9,0,COAST.dark,{n:20,l:L_PLAIN});
  for(let i=0;i<16;i++) {
    const a=i/16*TAU,x=Math.sin(a)*2.05,z=Math.cos(a)*2.05;S.cyl(.045,1.1,x,11.6,z,COAST.dark,{n:6,l:L_PLAIN});
    const b=(i+1)/16*TAU;for(const y of [11.6,12.12])seg(S,[x,y,z],[Math.sin(b)*2.05,y,Math.cos(b)*2.05],.04,.04,COAST.dark,{n:6,l:L_PLAIN});
  }
  S.cyl(1.38,1.7,0,11.85,0,C(0x789b9b),{n:12,l:L_PLAIN,rough:.7});
  for(let i=0;i<12;i++) {const a=i/12*TAU;S.box(.08,1.85,.08,Math.sin(a)*1.4,11.85,Math.cos(a)*1.4,COAST.dark,{l:L_PLAIN});}
  S.cyl(.63,1.15,0,11.85,0,C(0xe4d9ac),{n:12,l:L_PLAIN,emis:.12});
  S.cone(1.75,1.45,0,13.45,0,COAST.dark,{n:12,l:L_PLAIN,rough:.8});S.cyl(.08,.9,0,14.35,0,COAST.dark,{n:8,l:L_METAL});
}

function coastRadioMast(S) {
  for(const x of [-1.15,1.15])for(const z of [-1.15,1.15]) {
    S.box(.7,.3,.7,x,.15,z,COAST.stone,{l:L_CONCRETE});seg(S,[x,0,z],[x*.25,12,z*.25],.11,.055,COAST.dark,{n:6,l:L_METAL});
  }
  for(let level=0;level<5;level++)for(const side of [-1,1])for(const axis of [0,1]) {
    const y=level*2.4,r=1.15-level*.17,rr=r-.17,p=(v,yy,rad)=>axis?[side*rad,yy,v]:[v,yy,side*rad];
    seg(S,p(-r,y,r),p(rr,y+2.4,rr),.045,.045,COAST.dark,{n:5,l:L_PLAIN});seg(S,p(r,y,r),p(-rr,y+2.4,rr),.045,.045,COAST.dark,{n:5,l:L_PLAIN});
  }
  for(const y of [8.4,11.7]) {S.box(3,.1,.1,0,y,0,EXP.edge,{l:L_METAL});for(const x of [-1.35,1.35])S.box(.08,1.55,.08,x,y,0,EXP.edge,{l:L_METAL});}
  S.cyl(.08,2.3,0,12.8,0,EXP.edge,{n:8,l:L_METAL});
  S.add(gDome(16,5),{s:[1.05,.3,1.05],p:[.55,7.5,-.1],r:[0,0,HPI],c:COAST.white,l:L_PLAIN});
  seg(S,[.6,7.5,-.1],[1.4,7.5,-.1],.06,.06,COAST.dark,{n:6,l:L_PLAIN});
}

function coastFishingGroup(S) {
  const wood=C(0xa18d61);
  for(const [x,z,y]of [[-.6,-.3,.45],[.6,-.3,.45],[0,.4,.45],[0,0,1.25]]) {
    S.box(1.0,.7,.65,x,y,z,wood,{l:L_WOOD,uvs:1.1});
    for(const zz of [-.34,.34])for(const yy of [-.21,0,.21])S.box(1.03,.07,.05,x,y+yy,z+zz,OUT.cut,{l:L_WOOD});
    for(const xx of [-.42,.42])for(const zz of [-.34,.34])S.box(.08,.75,.07,x+xx,y,z+zz,OUT.bark,{l:L_WOOD});
  }
  for(let i=0;i<4;i++)S.add(gTorus(18,.1,5),{s:.5,p:[.7,.13+i*.06,.65],r:[HPI,0,0],c:C(0xb5a877),l:L_PLAIN});
  for(let i=0;i<6;i++){const x=-.9+i*.28;seg(S,[x,.05,.9],[x,1.5,-.3],.013,.013,COAST.dark,{n:4,l:L_PLAIN});}
  for(let i=0;i<7;i++)seg(S,[-.9,.15+i*.2,.8-i*.16],[.55,.15+i*.2,.8-i*.16],.013,.013,COAST.dark,{n:4,l:L_PLAIN});
}

function buildTidalMap() {
  soupRng=makeRng(38221);expGround(COAST.grass,L_DIRT,.55);
  for(const [axis,fixed]of [['x',-27.7],['x',27.7],['z',-27.7],['z',27.7]])outdoorRail(axis,fixed,-27,27,COAST.dark,axis==='z'&&fixed<0?1.05:1.2);
  outdoorPath([[-25,-25],[-25,20],[-18,22],[-1,24]],4.6,COAST.sand);
  outdoorPath([[13,-24],[6,-16],[6,16],[0,24]],4.6,COAST.sand);
  outdoorPath([[25,-22],[25,-1],[18,0],[18,20],[0,24]],4.6,COAST.sand);
  outdoorPath([[-25,0],[-17,1],[-7,-2],[6,-2],[24,-3]],3.4,C(0xb6b196));
  expSolid(-10,10,-19.1,-18.1,3.2,COAST.stone,L_ROCK,'coast-spawn-wall');
  for(let x=-9.7;x<10;x+=1.2){const S=cs(x,-18.6);S.box(1.15,.15,1.15,x,3.24,-18.6,COAST.wall,{l:L_ROCK});for(const y of [.7,1.4,2.1,2.8])S.box(.025,.035,1.03,x,y,-18.6,COAST.dark,{l:L_PLAIN});}
  wallSign('TIDAL / COAST WATCH',stencilWidth('TIDAL / COAST WATCH',.14)/2,1.6,-19.15,.14,COAST.white,'z-');
  outdoorTimberRoom('tidal-fishery',-21,-11,-15,-6,3.2,{n:[{at:-16,width:4}],s:[{at:-16,width:4}]},C(0x85988b),COAST.blue);
  expWall('x',-1,-22,-10,2.4,COAST.stone,L_ROCK,'signal-yard',[{at:-16,width:6,height:2.8}],.55,COAST.wall);
  // A is an open lighthouse yard, B a bent radio compound with a sheltered service wing.
  expRoom('coast-radio',12,24,2,17,4,COAST.wall,L_PLAIN,{n:[{at:18,width:4}],s:[{at:18,width:4}],w:[{at:10,width:4}]},COAST.blue);
  expWall('x',-3,12,24,2.5,COAST.stone,L_ROCK,'radio-courtyard',[{at:18,width:5,height:2.8}],.4,COAST.white);
  expWall('z',24,-3,2,2.5,COAST.stone,L_ROCK,'radio-return',[],.4,COAST.white);
  const Rg=cs(18,10);for(const z of [4.5,14.5]){Rg.box(.08,.7,2.2,23.76,3.0,z,COAST.dark,{l:L_PLAIN});Rg.box(.1,.49,1.9,23.7,3.0,z,C(0x83a5a5),{l:L_PLAIN});Rg.box(.13,.75,.06,23.65,3.0,z,COAST.wall,{l:L_PLAIN});}
  for(const x of [12.2,23.8])Rg.box(.28,.17,15.5,x,3.92,9.5,COAST.dark,{l:L_PLAIN});
  expAsset('coast-lighthouse',-18,14,coastLighthouse);
  for(const [r,y0,y1]of [[2.8,0,.65],[2.25,.65,3],[2.1,3,6],[1.9,6,10.8],[2.2,10.8,11.08],[1.5,11.08,13.6]]) {
    const dz=r*2/10;for(let i=0;i<10;i++){const z0=-r+i*dz,z1=z0+dz,near=Math.min(Math.abs(z0),Math.abs(z1)),w=Math.sqrt(r*r-near*near);addColliderBox(-18-w,-18+w,14+z0,14+z1,y0,y1,'lighthouse-shell');}
  }
  expAsset('coast-antenna',22,-.2,coastRadioMast);
  for(const x of [20.85,23.15])for(const z of [-1.35,.95])addColliderBox(x-.35,x+.35,z-.35,z+.35,0,12,'antenna-foot');
  outdoorRock(-1.5,4,5.2,5.3,1.2,COAST.stone,'headland-rock');outdoorRock(13,-10.5,4.5,4.0,3.0,COAST.stone,'headland-rock');outdoorRock(-7,14,3.2,4.5,2.3,COAST.stone,'headland-rock');
  expAsset('fishing-crates',-19,-10.4,coastFishingGroup,[2.4,2.1,1.65]);
  expAsset('coast-maintenance',-13,-10.5,S=>outdoorWorktable(S,COAST.blue),[2.3,1,1.4],HPI);
  for(const z of [5.6,10,14.5])expAsset('radio-rack',22.3,z,S=>expCabinet(S,{w:1.35,h:2.35,d:.8,color:COAST.dark}),[1.45,.9,2.45]);
  expAsset('chart-table',14.4,14.8,S=>{outdoorWorktable(S,COAST.blue);S.box(1.0,.012,.55,.1,1.035,0,COAST.white,{l:L_PLAIN});for(let i=0;i<4;i++)S.box(.8,.014,.012,.1,1.045,-.18+i*.12,COAST.blue,{l:L_PLAIN});},[2.3,1.0,1.4]);
  expAsset('signal-cabinet',-12.1,7.8,S=>expCabinet(S,{w:1.2,h:1.85,color:COAST.blue}),[1.3,.9,1.95]);
  expAsset('coast-life-ring',-22.2,13,S=>{
    S.box(.12,2.2,.12,0,1.1,0,COAST.dark,{l:L_PLAIN});S.add(gTorus(20,.19,6),{s:.55,p:[0,1.45,-.07],c:COAST.white,l:L_PLAIN});
    for(const x of [-.48,.48])S.box(.2,.25,.2,x,1.45,-.07,COAST.red,{l:L_PLAIN});S.box(.6,.3,.12,0,2.1,0,COAST.red,{l:L_PLAIN});
  },[.15,.15,2.2]);
  for(const [x,z]of [[-22,-18],[-22,18],[9,-14],[24,20],[-5,17],[11,20],[-10,3],[21,-16]])for(let i=0;i<5;i++)outdoorGrass(cs(x,z),x+(i%3)*.4,0,z+Math.floor(i/3)*.45,1.15,C(0xb5aa72));
  expAsset('coast-windpine',8,19,S=>{
    seg(S,[0,0,0],[.6,4.8,-.2],.28,.14,OUT.bark,{n:8,l:L_WOOD});seg(S,[.3,3.1,-.1],[2,4.6,.4],.13,.05,OUT.bark,{n:7,l:L_WOOD});
    for(const [x,y,z,s]of [[.6,5,-.2,1.6],[1.8,4.8,.4,1.25],[-.3,4.9,.2,1.0]])S.ico(s,x,y,z,C(0x6e8c70),{sc:[1.3,.48,.85],d:1,l:L_PLAIN,rough:1});
  });addColliderBox(7.72,8.28,18.72,19.28,0,4.3,'tree-trunk');
  wallSign('B / RADIO STATION',18+stencilWidth('B / RADIO STATION',.13)/2,3.1,1.75,.13,COAST.blue,'z-');
  wallSign('A / LIGHT SIGNAL',-16+stencilWidth('A / LIGHT SIGNAL',.12)/2,2.1,-1.3,.12,COAST.dark,'z-');
  expSiteMarks(C(0xc1bca2),C(0x50747a));expLights();
}

function buildTidalBackdrop() {
  const S=new Soup();outdoorWater('tidal-bay',[[-210,-160,-28,180,-2.2],[-28,28,210,180,-2.2]],C(0x4d8491));
  S.quad([-28,0,-80],[-28,-3.1,-80],[-28,-3.1,28],[-28,0,28],COAST.stone,L_ROCK,1,{});
  S.quad([-28,0,28],[-28,-3.1,28],[80,-3.1,28],[80,0,28],COAST.stone,L_ROCK,1,{});
  groundQuad(S,-28,-180,180,-28,-.04,C(0x99a187),{l:L_DIRT});groundQuad(S,28,-28,180,28,-.04,C(0x99a187),{l:L_DIRT});
  for(const [x,z,r]of [[-32,0,3],[-37,23,4],[-31,-22,2.5],[-43,-9,2.8],[-50,34,5.5],[-72,65,7],[-90,-38,8]]) {
    S.rock(r,x,-1.2,z,COAST.stone,{sq:.48,l:L_ROCK,uvs:.25});
    groundQuad(S,x-r*1.3,z-.2,x+r*1.3,z+.18,-2.15,C(0x94b9b7),{l:L_PLAIN,rough:.9,jit:0});
  }
  // A fishing landing below the cliff and distant headlands make the sea read as a bay.
  for(let z=-13;z<5;z+=.48)S.box(4.4,.12,.44,-32,-1.1,z,OUT.wood,{l:L_WOOD});
  for(const x of [-33.8,-30.2])for(const z of [-12,-5,3])S.cyl(.15,2.7,x,-2.2,z,OUT.bark,{n:8,l:L_WOOD});
  const boat=new Soup();boat.box(2.2,.55,5.6,0,.2,0,COAST.blue,{l:L_WOOD});boat.box(1.9,.15,4.8,0,.55,0,OUT.cut,{l:L_WOOD});boat.box(1.55,.4,2.5,0,.68,.6,COAST.dark,{l:L_PLAIN});boat.tri([-1.1,.5,-2.8],[1.1,.5,-2.8],[0,.5,-4.0],COAST.blue,L_WOOD,.9,{});for(const z of [-1.8,.3,1.8])boat.box(2,.14,.35,0,.85,z,OUT.wood,{l:L_WOOD});S.merge(boat,{p:[-36,-2,0],ry:.2});
  for(const [x,z,r,h]of [[-84,-78,28,13],[-110,28,24,9],[-72,105,33,15],[49,70,28,12]]) {
    S.rock(r,x,h*.2-3,z,C(0x8ba7a4),{sq:h/r,l:L_ROCK,uvs:.12});
    for(let i=0;i<6;i++)outdoorPine(S,x+(i-2)*3.1,h*.53,z+(i%2)*4,6+(i%3),1.5,C(0x78968a));
  }
  for(const [x,z]of [[39,-33],[53,-12],[15,-43]]){S.box(7,4.2,6,x,2.1,z,C(0xb8c2b0),{l:L_PLAIN});S.box(7.7,.25,6.7,x,4.3,z,COAST.blue,{l:L_PLAIN});for(const xx of [-2,2])S.box(.9,1.2,.04,x+xx,2.5,z+3.03,COAST.dark,{l:L_PLAIN});}
  expBackdrop(S,'tidal-bay-headlands');
}
