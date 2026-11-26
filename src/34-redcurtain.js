// A continuous-floor theatre: auditorium, side foyer and backstage all remain playable.
const THEATRE={wall:C(0xc5bba5),wood:C(0x73604c),red:C(0x873e3a),brass:C(0xb49a61),black:C(0x30353a)};

function theatreChair(S) {
  const c=THEATRE.red,d=mulC(c,0.67),metal=THEATRE.black;
  for(const x of [-0.29,0.29])for(const z of [-0.23,0.23])S.box(0.055,0.55,0.055,x,0.275,z,metal,{l:L_PLAIN});
  S.box(0.65,0.12,0.57,0,0.5,0,c,{l:L_CLOTH,uvs:2,rough:1});
  S.box(0.67,0.66,0.12,0,0.87,0.26,d,{l:L_CLOTH,uvs:2,rough:1,r:[-0.08,0,0]});
  S.box(0.52,0.48,0.07,0,0.86,0.185,c,{l:L_CLOTH,uvs:2});
  for(const x of [-0.39,0.39]) {
    S.box(0.045,0.4,0.045,x,0.59,0,metal,{l:L_PLAIN});
    S.box(0.11,0.07,0.58,x,0.8,0,THEATRE.wood,{l:L_WOOD,uvs:1.6});
  }
}

function theatreConsole(S) {
  S.box(2.6,0.22,1.1,0,0.18,0,THEATRE.black,{l:L_PLAIN});
  for(const x of [-1.05,1.05])S.box(0.16,0.72,0.8,x,0.58,0,EXP.steel,{l:L_PLAIN});
  S.box(2.7,0.16,1.25,0,1.0,0,THEATRE.black,{l:L_PLAIN,r:[0.15,0,0]});
  for(const x of [-0.8,0.15,0.9]) {
    S.box(0.55,0.42,0.1,x,1.31,0.38,EXP.dark,{l:L_PLAIN,r:[-0.18,0,0]});
    S.box(0.45,0.31,0.025,x,1.32,0.31,C(0x638c87),{l:L_PLAIN,rough:0.6,emis:0.08});
  }
  for(let i=0;i<10;i++) {
    const x=-1.15+i*0.25;
    S.box(0.025,0.014,0.35,x,1.1,-0.15,EXP.edge,{l:L_PLAIN});
    S.box(0.1,0.045,0.09,x,1.13,-0.26+(i%3)*0.1,THEATRE.brass,{l:L_PLAIN});
    S.cyl(0.035,0.035,x,1.14,0.08,EXP.ivory,{n:8,l:L_PLAIN});
  }
  expPipe(S,[[1.0,0.95,0.4],[1.0,0.2,0.4],[1.25,0.2,0.55]],0.045,EXP.dark);
}

function theatreCase(S,o={}) {
  const w=o.w||1.9,d=o.d||1.1,h=o.h||1.3,c=o.color||C(0x4d645f);
  for(const x of [-w*0.36,w*0.36])for(const z of [-d*0.34,d*0.34])S.cyl(0.12,0.08,x,0.14,z,EXP.dark,{n:10,l:L_PLAIN,r:[HPI,0,0]});
  S.box(w,h-0.25,d,0,(h+0.25)/2,0,c,{l:L_PLAIN,rough:0.83});
  for(const y of [0.28,h-0.18,h]) {
    for(const z of [-d/2,d/2])S.box(w+0.04,0.055,0.06,0,y,z,EXP.edge,{l:L_PLAIN,rough:0.55});
    for(const x of [-w/2,w/2])S.box(0.06,0.055,d+0.04,x,y,0,EXP.edge,{l:L_PLAIN,rough:0.55});
  }
  for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])S.box(0.065,h-0.25,0.065,x,(h+0.25)/2,z,EXP.edge,{l:L_PLAIN});
  for(const side of [-1,1]) {
    S.box(0.4,0.2,0.045,0,h*0.55,side*(d/2+0.03),EXP.dark,{l:L_PLAIN});
    S.box(0.3,0.045,0.06,0,h*0.57,side*(d/2+0.06),EXP.edge,{l:L_PLAIN});
    for(const x of [-w*0.3,w*0.3])S.box(0.09,0.18,0.08,x,h-0.15,side*(d/2+0.04),THEATRE.brass,{l:L_PLAIN});
  }
}

function theatreCurtain(x,z,w,h) {
  const S=cs(x,z),top=h+0.1,n=Math.ceil(w/0.32);
  for(let i=0;i<n;i++) {
    const px=x-w/2+(i+0.5)*w/n,depth=0.2+Math.sin(i*1.6)*0.08;
    S.cyl(w/n*0.72,h,px,h/2+0.05,z,C(i%2?0x873e3a:0x783532),{n:8,rz:depth,l:L_CLOTH,uvs:0.9,rough:1});
    S.box(w/n,0.12,depth*2,px,0.1,z,mulC(THEATRE.red,0.6),{l:L_CLOTH});
  }
  S.box(w+0.15,0.18,0.55,x,top,z,THEATRE.brass,{l:L_PLAIN});
  addColliderBox(x-w/2,x+w/2,z-0.32,z+0.32,0,h,'curtain-wall');
  MAP.assets.push({id:'layered-curtain',x,z,triangles:n*44+12});
}

function theatreLightTruss(x,z,width) {
  expAsset('lighting-truss',x,z,S=>{
    for(const y of [5.4,5.95])for(const zz of [-0.28,0.28])seg(S,[-width/2,y,zz],[width/2,y,zz],0.065,0.065,THEATRE.black,{n:8,l:L_PLAIN});
    for(let p=-width/2;p<width/2;p+=0.8)for(const side of [-1,1])seg(S,[p,5.4,side*0.28],[Math.min(p+0.8,width/2),5.95,side*0.28],0.04,0.04,EXP.edge,{n:6,l:L_PLAIN});
    for(let p=-width/2+1;p<width/2;p+=2.2) {
      S.box(0.12,0.35,0.12,p,5.2,0,THEATRE.brass,{l:L_PLAIN});
      S.cyl(0.23,0.6,p,4.85,0,THEATRE.black,{n:12,l:L_PLAIN,r:[0.3,0,0]});
      S.cyl(0.18,0.03,p,4.56,-0.09,EXP.ivory,{n:12,l:L_PLAIN,emis:0.25,r:[0.3,0,0]});
      for(const s of [-1,1])S.box(0.07,0.5,0.5,p+s*0.29,4.87,0,THEATRE.black,{l:L_PLAIN});
    }
  });
}

function buildRedcurtainMap() {
  soupRng=makeRng(34021);expGround(C(0xb2ab99),L_PLAIN,1);expBoundary(THEATRE.wall,L_PLAIN,6.8,THEATRE.brass);
  // Ticket booth protects the two-sided lobby spawn; two exits remain wide.
  expSolid(-9,9,-18.8,-17.7,3.35,C(0x9b8064),L_PLAIN,'ticket-wall');
  const L=cs(0,-18);L.box(18.4,0.2,1.5,0,3.4,-18.25,THEATRE.wood,{l:L_WOOD,uvs:0.8});
  for(const x of [-6,0,6]) {
    L.box(3,1.05,0.07,x,2.1,-18.84,THEATRE.black,{l:L_PLAIN});
    L.box(3.2,0.1,0.4,x,1.52,-19.05,THEATRE.brass,{l:L_PLAIN});
  }
  expRoom('auditorium',-18,4,-12,18,6.8,THEATRE.wall,L_PLAIN,{n:[{at:-7,width:4}],s:[{at:-9,width:4}],w:[{at:-3,width:3.6},{at:12,width:3.6}],e:[{at:-5,width:3.6},{at:9,width:3.6}]},C(0x7c7970));
  expRoom('backstage',11,24,-4,15,4.2,C(0xb5ad9c),L_PLAIN,{n:[{at:17,width:4}],s:[{at:17,width:4}],w:[{at:5,width:3.6}]},C(0x8e8c80));
  expRoom('rehearsal',11,24,-17,-10,4.1,C(0xc8bfa9),L_PLAIN,{n:[{at:17,width:3.6}],s:[{at:17,width:3.6}]},C(0x858a82));
  // Raised decorative proscenium, but the working stage remains level with its approaches.
  groundQuad(cs(-7,10),-17.8,4.4,3.8,17.8,0.025,C(0x816a50),{l:L_WOOD,uvs:0.5,rough:0.93});
  expWall('x',4.4,-18,4,6.6,THEATRE.wood,L_WOOD,'proscenium',[{at:-7,width:18,height:5.5}],0.7,THEATRE.brass);
  theatreCurtain(-16.9,3.94,1.6,5.15);theatreCurtain(2.9,3.94,1.6,5.15);
  theatreCurtain(-14.4,17.62,4.1,5.2);theatreCurtain(-1.6,17.62,5.4,5.2);
  const S=cs(-7,5);S.box(19.6,0.78,0.22,-7,6.04,3.94,THEATRE.red,{l:L_CLOTH,uvs:1,rough:1});
  for(let i=0;i<18;i++)S.box(0.045,0.28,0.26,-15.8+i*1.04,5.52,3.94,THEATRE.brass,{l:L_PLAIN});
  for(const x of [-14,-1])for(const z of [-8,-4,0]) {
    expAsset('seat-row',x,z,T=>{for(const dx of [-1.35,-0.45,0.45,1.35]){const chair=new Soup();theatreChair(chair);T.merge(chair,{p:[dx,0,0],ry:PI});}},[3.6,0.8,1.25]);
  }
  theatreLightTruss(-7,3.8,19);theatreLightTruss(-7,13.7,18);
  expAsset('stage-console',-14,13.5,theatreConsole,[2.8,1.3,1.6],PI);
  expAsset('audio-console',1,-8,theatreConsole,[2.8,1.3,1.6],PI);
  for(const [x,z,w] of [[14,11.5,2.4],[21,0,2.0],[22,10.8,1.8],[-22,17,2.2]])expAsset('scenery-case',x,z,T=>theatreCase(T,{w}),[w+0.1,1.2,1.4]);
  expAsset('backstage-power',22,5,T=>expCabinet(T,{w:1.4,h:2.4,color:C(0x596a66)}),[1.5,0.9,2.5]);
  expAsset('dressing-table',13.2,1,T=>{
    T.box(2.4,0.12,0.7,0,0.86,0,THEATRE.wood,{l:L_WOOD,uvs:0.8});
    for(const x of [-1,1])T.box(0.12,0.85,0.5,x,0.425,0,THEATRE.wood,{l:L_WOOD});
    T.box(2.1,1.2,0.12,0,1.6,0.3,THEATRE.brass,{l:L_PLAIN});T.box(1.88,0.98,0.03,0,1.6,0.22,C(0x99afad),{l:L_PLAIN,rough:0.55});
    for(const x of [-0.99,0.99])for(const y of [1.22,1.58,1.96])T.sph(0.065,x,y,0.18,EXP.ivory,{w:8,h:6,l:L_PLAIN,emis:0.2});
    T.cyl(0.23,0.12,0,0.5,-0.75,THEATRE.red,{n:12,l:L_CLOTH});
    for(const x of [-0.15,0.15])T.box(0.045,0.44,0.045,x,0.22,-0.75,THEATRE.black,{l:L_PLAIN});
  },[2.5,1.7,2.2]);
  // Brass foyer pilasters and wall lights form a quieter alternative route.
  for(const z of [-14,-7,0,7,14])for(const x of [-26.5,26.5]) {
    const T=cs(x,z);T.box(0.36,3.5,0.55,x,1.75,z,THEATRE.wood,{l:L_WOOD,uvs:0.7});
    T.box(0.55,0.2,0.8,x,0.1,z,THEATRE.brass,{l:L_PLAIN});
    T.box(0.3,0.65,0.26,x+(x<0?0.24:-0.24),2.75,z,C(0xe5d7b6),{l:L_PLAIN,emis:0.12});
  }
  expTray(cs(20,12),[23.5,3.55,-3],[23.5,3.55,14],0.4);
  const words=[['A / STAGE',-10,3.3,17.77,'z-'],['B / POWER',17,3.15,-4.23,'z-'],['RED CURTAIN',0,4.6,-27.35,'z+']];
  for(const [text,x,y,z,plane]of words)wallSign(text,x+(plane==='z-'?1:-1)*stencilWidth(text,0.16)/2,y,z,0.16,THEATRE.brass,plane);
  const rear=cs(-7,18);
  rear.box(21.9,0.3,0.4,-7,6.8,18.1,THEATRE.brass,{l:L_PLAIN});
  rear.box(7.5,1.3,0.15,-9,4.9,18.24,THEATRE.red,{l:L_CLOTH,uvs:0.7});
  stencil(rear,'RED CURTAIN',-9-stencilWidth('RED CURTAIN',0.14)/2,4.48,18.33,0.14,EXP.ivory,'z+');
  for(const x of [-11.2,-6.8])rear.box(0.18,3.35,0.14,x,1.68,18.22,THEATRE.brass,{l:L_PLAIN});
  rear.box(5.0,0.22,1.1,-9,3.35,18.45,THEATRE.brass,{l:L_PLAIN});
  rear.tri([-17,6.95,18.3],[3,6.95,18.3],[-7,9.4,18.3],THEATRE.wall,L_PLAIN,0.9,{});
  rear.tri([3,6.95,17.9],[-17,6.95,17.9],[-7,9.4,17.9],mulC(THEATRE.wall,0.72),L_PLAIN,0.9,{});
  for(const side of [-1,1])seg(rear,[-7+side*10,6.95,18.3],[-7,9.4,18.3],0.15,0.15,THEATRE.brass,{n:6,l:L_PLAIN});
  expSiteMarks(C(0xa69c87),C(0x6a3b32));expLights();
}

function buildRedcurtainBackdrop() {
  const S=new Soup();
  S.box(240,0.4,240,0,-0.5,0,C(0x8c938d),{l:L_PLAIN});
  for(let i=0;i<15;i++) {
    const a=i/15*TAU,r=55+(i%3)*12,x=Math.sin(a)*r,z=Math.cos(a)*r,h=8+(i%5)*2.8,w=10+(i%3)*3;
    const c=C(i%2?0xa79f8f:0x92988e);
    S.box(w,h,9,x,h/2,z,c,{l:L_PLAIN,jit:0.03});S.box(w+0.8,0.7,10,x,h,z,mulC(c,0.7),{l:L_PLAIN});
    for(const y of [h*0.4,h*0.7])for(const dx of [-w*0.3,0,w*0.3])S.box(1.2,1.8,9.04,x+dx,y,z,C(0x667c82),{l:L_PLAIN});
  }
  // Theatre frontage has a shaped pediment, tall bays and a restrained sign.
  S.box(29,8,4,0,4,-33,C(0xbeb39e),{l:L_PLAIN});
  S.tri([-15,8,-30.9],[15,8,-30.9],[0,13,-30.9],C(0xb7a789),L_PLAIN,0.9,{});
  S.tri([15,8,-35.1],[-15,8,-35.1],[0,13,-35.1],C(0x8f8676),L_PLAIN,0.9,{});
  for(const x of [-12,-6,6,12])S.box(0.8,8.5,0.6,x,4.25,-30.8,C(0xd0c3aa),{l:L_PLAIN});
  expBackdrop(S,'redcurtain-old-city');
}
