const MARKET={wall:C(0xc6c8b9),trim:C(0x688d86),stone:C(0x9caaa5),red:C(0xa3604d),blue:C(0x517d94),dark:C(0x3d555b)};

function marketShelf(S,o={}) {
  const w=o.w||2.5,c=o.color||MARKET.trim,family=o.family||0;
  for(const x of [-w/2,w/2])for(const z of [-0.3,0.3])S.box(0.06,1.9,0.06,x,0.95,z,c,{l:L_PLAIN});
  for(const y of [0.2,0.75,1.3,1.85]) {
    S.box(w+0.05,0.065,0.7,0,y,0,c,{l:L_PLAIN});
    if(y<1.8)for(let i=0;i<6;i++) {
      const x=-w*0.4+i*w*0.16;
      if(family===1)S.cyl(0.12,0.23,x,y+0.15,0,C(i%2?0xc7aa72:0x84966c),{n:8,l:L_PLAIN,rt:0.88});
      else if(family===2)S.box(0.12,0.37,0.44,x,y+0.22,0,C([0x758a84,0xab7c59,0x8f6870][i%3]),{l:L_PLAIN,r:[0,0,(i%2)*0.08]});
      else S.box(0.28,0.31,0.38,x,y+0.2,0,C([0xc3b88f,0x8e9e8a,0xac8265][i%3]),{l:L_PLAIN});
    }
  }
}

function marketVan(S) {
  const c=C(0xd1d4c7),blue=MARKET.blue,rubber=C(0x253038);
  S.box(2.25,0.3,5.0,0,0.55,0,MARKET.dark,{l:L_PLAIN});
  S.box(2.32,1.5,3.5,0,1.65,0.7,c,{l:L_PLAIN,rough:0.78});
  S.box(2.3,0.55,1.65,0,1.04,-1.9,c,{l:L_PLAIN});
  S.box(2.3,1.0,1.55,0,1.78,-1.55,c,{l:L_PLAIN});
  S.box(2.42,0.18,5.2,0,2.48,-0.1,c,{l:L_PLAIN});
  S.box(2.02,0.65,0.08,0,1.99,-2.34,C(0x486671),{l:L_PLAIN,rough:0.65,r:[0.08,0,0]});
  for(const side of [-1,1]) {
    S.box(0.04,0.63,1.2,side*1.175,1.98,-1.53,C(0x486671),{l:L_PLAIN,rough:0.65});
    S.box(0.055,0.22,4.45,side*1.18,1.24,0.25,blue,{l:L_PLAIN});
    for(const z of [-1.7,1.65]) {
      S.cyl(0.49,0.28,side*1.13,0.49,z,rubber,{n:16,l:L_PLAIN,r:[0,0,HPI]});
      S.cyl(0.27,0.3,side*1.15,0.49,z,EXP.edge,{n:12,l:L_PLAIN,r:[0,0,HPI]});
      S.cyl(0.1,0.32,side*1.16,0.49,z,MARKET.dark,{n:10,l:L_PLAIN,r:[0,0,HPI]});
    }
    S.box(0.08,0.1,0.35,side*1.21,1.6,-0.8,EXP.edge,{l:L_PLAIN});
    S.box(0.1,0.28,0.28,side*1.28,2.0,-2.1,MARKET.dark,{l:L_PLAIN});
    S.box(0.22,0.1,1.25,side*1.18,0.7,-1.3,EXP.edge,{l:L_PLAIN});
  }
  for(const z of [-2.65,2.55])S.box(2.5,0.2,0.25,0,0.65,z,MARKET.dark,{l:L_PLAIN});
  S.box(1.5,0.25,0.06,0,1.0,-2.75,MARKET.dark,{l:L_PLAIN});
  for(const x of [-0.85,0.85]){S.box(0.34,0.2,0.08,x,1.08,-2.75,EXP.ivory,{l:L_PLAIN});S.box(0.15,0.5,0.08,x,1.1,2.48,MARKET.red,{l:L_PLAIN});}
  for(const x of [-0.56,0.56]) {
    S.box(1.05,1.5,0.06,x,1.65,2.49,mulC(c,0.92),{l:L_PLAIN});
    S.box(0.08,0.3,0.09,x+(x>0?-0.32:0.32),1.55,2.55,EXP.edge,{l:L_PLAIN});
    for(const y of [1.05,2.15])S.box(0.12,0.13,0.12,x+(x>0?0.48:-0.48),y,2.51,MARKET.dark,{l:L_PLAIN});
  }
  S.box(1.4,0.3,1.4,0,2.7,0.5,MARKET.blue,{l:L_PLAIN});
  S.cyl(0.1,1.8,0,3.6,0.5,EXP.edge,{n:10,l:L_PLAIN});
  S.add(gDome(16,6),{s:[0.85,0.28,0.85],p:[0,4.45,0.5],c:c,l:L_PLAIN,r:[0.55,0,0]});
  for(const x of [-0.8,0.8])seg(S,[x,2.6,-1.5],[x,3.75,-1.5],0.025,0.012,EXP.dark,{n:6,l:L_PLAIN});
  stencil(S,'COMMS',-stencilWidth('COMMS',0.08)/2,1.65,-2.76,0.08,blue,'z+');
}

function marketArcade(x,z0,z1,inward) {
  const S=cs(x,(z0+z1)/2);
  S.box(5.2,0.38,z1-z0+0.7,x,4.1,(z0+z1)/2,MARKET.wall,{l:L_PLAIN});
  S.box(5.35,0.13,z1-z0+0.9,x,4.35,(z0+z1)/2,MARKET.trim,{l:L_PLAIN});
  for(const z of [z0+0.6,z1-0.6]) {
    const px=x+inward*2.5;
    expSolid(px-0.23,px+0.23,z-0.23,z+0.23,4,MARKET.wall,L_PLAIN,'arcade-column');
    S.box(0.7,0.3,0.7,px,0.15,z,MARKET.stone,{l:L_PLAIN});S.box(0.8,0.2,0.8,px,3.85,z,MARKET.trim,{l:L_PLAIN});
  }
  MAP.assets.push({id:'arcade',x,z:(z0+z1)/2,triangles:84});
}

function marketAwning(x,z,w,color) {
  expAsset('shop-awning',x,z,S=>{
    for(let i=0;i<8;i++)S.box(w/8,0.08,1.5,-w/2+(i+0.5)*w/8,3.25,0,i%2?EXP.ivory:color,{l:L_CLOTH,uvs:0.8,rough:1,r:[0.12,0,0]});
    S.box(w,0.28,0.08,0,3.02,-0.75,color,{l:L_CLOTH});
    for(const side of [-1,1])seg(S,[side*w*0.43,2.6,0.6],[side*w*0.43,3.25,-0.6],0.035,0.035,MARKET.dark,{n:6,l:L_PLAIN});
  });
}

function marketRoof(id,x0,x1,z0,z1,h,color) {
  const S=cs((x0+x1)/2,(z0+z1)/2),cx=(x0+x1)/2;
  S.tri([x0-0.3,h,z1],[x1+0.3,h,z1],[cx,h+1.6,z1],color,L_PLAIN,0.9,{});
  S.tri([x1+0.3,h,z0],[x0-0.3,h,z0],[cx,h+1.6,z0],color,L_PLAIN,0.9,{});
  for(const [a,b]of [[x0-0.3,cx],[cx,x1+0.3]]) {
    const ya=a===cx?h+1.6:h,yb=b===cx?h+1.6:h;
    S.quad([a,ya,z0-0.25],[a,ya,z1+0.25],[b,yb,z1+0.25],[b,yb,z0-0.25],color,L_PLAIN,0.92,{});
  }
  for(let z=z0;z<z1;z+=0.7)seg(S,[cx,h+1.65,z],[cx,h+1.65,z+0.65],0.12,0.12,mulC(color,0.8),{n:6,l:L_PLAIN});
}

function buildMarketMap() {
  soupRng=makeRng(37031);expGround(C(0x87938f),L_CONCRETE,0.4);expBoundary(MARKET.wall,L_PLAIN,3.3,MARKET.trim);
  groundQuad(cs(0,0),-6,-27,6,27,0.006,C(0x65777c),{l:L_ASPHALT,uvs:0.3});
  for(const x of [-7,7]) {
    const S=cs(x,0);S.box(0.28,0.06,54,x,0.03,0,MARKET.stone,{l:L_PLAIN});
    for(let z=-25;z<26;z+=3) {
      S.box(0.48,0.025,0.7,x,0.065,z,MARKET.dark,{l:L_PLAIN});for(let i=0;i<5;i++)S.box(0.5,0.015,0.035,x,0.084,z-0.25+i*0.12,EXP.edge,{l:L_PLAIN});
    }
  }
  expSolid(-9,9,-19.3,-18.3,3.1,MARKET.trim,L_PLAIN,'market-info-wall');
  wallSign('MARKET / ARCADE',stencilWidth('MARKET / ARCADE',0.16)/2,1.8,-19.82,0.16,EXP.ivory,'z-');
  expRoom('grocer',-23,-9,-16,-6,4.6,MARKET.wall,L_PLAIN,{n:[{at:-17,width:3.8}],s:[{at:-17,width:3.8}],e:[{at:-10,width:3.8}]},MARKET.trim);
  expRoom('bookshop',9,24,-17,-5,4.8,C(0xc5b8a2),L_PLAIN,{n:[{at:16,width:3.8}],s:[{at:16,width:3.8}],w:[{at:-10,width:3.8}]},MARKET.red);
  expRoom('tea-passage',-12,-6,-2,11,4.0,C(0xa6b7a0),L_PLAIN,{n:[{at:-9,width:3.6}],s:[{at:-9,width:3.6}]},MARKET.trim);
  expRoom('market-power',10,24,3,17,4.7,MARKET.wall,L_PLAIN,{n:[{at:16,width:4}],s:[{at:16,width:4}],w:[{at:10,width:4}]},MARKET.blue);
  expRoom('cafe-passage',-25,-12,16,20,3.8,C(0xd0c1a1),L_PLAIN,{n:[{at:-18,width:3.6}],s:[{at:-18,width:3.6}]},MARKET.red);
  marketRoof('grocer',-23,-9,-16,-6,4.8,C(0x7c8f85));marketRoof('books',9,24,-17,-5,5.0,C(0x9e745f));
  marketArcade(-8.1,-16,-6,1);marketArcade(8.1,-17,-5,-1);marketArcade(8.9,3,17,-1);
  for(const [x,z,w,c]of [[-17,-16.65,5.0,MARKET.trim],[16,-17.65,5.5,MARKET.red],[-18,15.5,5.4,MARKET.red],[16,2.4,5.8,MARKET.blue]])marketAwning(x,z,w,c);
  expAsset('communication-van',-20,8,marketVan,[2.6,5.6,2.7]);
  for(const [x,z,family]of [[-21,-12,0],[-12,-13,1],[21,-13,2],[12,-13,2],[-10.8,5,1]])expAsset('shop-shelf',x,z,S=>marketShelf(S,{family,w:family===2?3.0:2.5}),[family===2?3.1:2.6,0.8,2.0],x===-10.8?HPI:0);
  for(const z of [6,10,14])expAsset('distribution-cabinet',22.4,z,S=>expCabinet(S,{w:1.3,h:2.3,color:C(0x6a8791)}),[1.4,0.9,2.4]);
  expAsset('delivery-cage',-24,12.5,S=>{
    S.box(1.3,0.14,1.0,0,0.24,0,MARKET.dark,{l:L_PLAIN});
    for(const x of [-0.6,0.6])for(const z of [-0.45,0.45]){S.box(0.05,1.5,0.05,x,1.0,z,EXP.edge,{l:L_PLAIN});S.cyl(0.12,0.08,x,0.12,z,EXP.dark,{n:10,l:L_PLAIN,r:[HPI,0,0]});}
    for(const y of [0.5,0.9,1.3,1.7])for(const z of [-0.45,0.45])S.box(1.2,0.025,0.025,0,y,z,EXP.edge,{l:L_PLAIN});
    for(const x of [-0.3,0,0.3])for(const z of [-0.45,0.45])S.box(0.025,1.4,0.025,x,1,z,EXP.edge,{l:L_PLAIN});
    S.box(0.9,0.9,0.75,0,0.75,0,C(0xad9976),{l:L_PLAIN});S.box(0.8,0.1,0.8,0,1.25,0,MARKET.trim,{l:L_PLAIN});
  },[1.4,1.1,1.8]);
  expAsset('cafe-counter',-22,18,S=>{
    S.box(2.4,0.9,0.8,0,0.45,0,MARKET.red,{l:L_PLAIN});S.box(2.6,0.12,1.0,0,0.96,0,EXP.ivory,{l:L_PLAIN});
    S.box(0.7,0.48,0.5,0.55,1.25,0,EXP.steel,{l:L_PLAIN});for(const x of [-0.6,-0.2])S.cyl(0.09,0.16,x,1.1,0,C(0xd1c9ad),{n:10,l:L_PLAIN});
  },[2.7,1.1,1.6]);
  // A narrow street refuge breaks sightlines without sealing either road edge.
  for(const [x,z]of [[0,-6],[0,13.5]])expAsset('street-planter',x,z,S=>{
    S.box(2.5,0.9,1.2,0,0.45,0,MARKET.stone,{l:L_PLAIN});S.box(2.25,0.05,0.95,0,0.92,0,C(0x4e6048),{l:L_DIRT});
    for(const xx of [-0.7,0,0.7])botanicalPlant(S,xx,0.96,0,1,0.65);
  },[2.6,1.3,0.95]);
  for(const [x,z,side]of [[-22,-6,-1],[21,-5,1],[23,17,1]]) {
    const S=cs(x,z);S.box(1.2,0.7,0.65,x,3.4,z+side*0.4,EXP.ivory,{l:L_PLAIN});
    S.cyl(0.25,0.06,x,3.4,z+side*0.75,MARKET.dark,{n:12,l:L_PLAIN,r:[HPI,0,0]});
    for(let i=0;i<6;i++)S.box(0.5,0.028,0.025,x,3.2+i*0.08,z+side*0.79,EXP.edge,{l:L_PLAIN});
    expPipe(S,[[x+0.5,3.1,z+side*0.55],[x+0.5,0.18,z+side*0.55],[x+0.7,0.18,z+side*0.55]],0.035,EXP.edge);
  }
  const signs=[['GROCER',-17,3.7,-16.24,MARKET.trim],['BOOKS',16,3.8,-17.24,MARKET.red],['CAFE',-18,2.9,15.76,MARKET.red],['B / POWER',16,3.65,2.76,MARKET.blue]];
  for(const [text,x,y,z,col]of signs) {
    const S=cs(x,z),w=stencilWidth(text,0.16)+0.5;S.box(w,1.35,0.13,x,y+0.4,z,col,{l:L_PLAIN});
    stencil(S,text,x+stencilWidth(text,0.16)/2,y,z-0.08,0.16,EXP.ivory,'z-');
    for(const dx of [-w*0.4,w*0.4])seg(S,[x+dx,y+1,z+0.2],[x+dx,y+1,z-0.13],0.035,0.035,MARKET.dark,{n:6,l:L_PLAIN});
  }
  expSiteMarks(C(0xa5b3ad),C(0x4c6b76));expLights();
  const P=new Soup();for(const [x,z,r]of [[-5,-3,1.3],[5,6,1.4],[-14,14,1.1],[18,-2,1.0],[4,18,1.2]])P.add(gCyl(12),{s:[r,0.004,r*0.42],p:[x,0.02,z],c:C(0x6d8b91),l:L_PLAIN,jit:0});
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.56,metalness:0.06});MAP.ownedMaterials.add(mat);const puddles=new THREE.Mesh(P.build(),mat);puddles.receiveShadow=true;MAP.group.add(puddles);MAP.puddles=puddles;
}

function buildMarketBackdrop() {
  const S=new Soup();S.box(260,0.4,260,0,-0.5,0,C(0x94a7a2),{l:L_PLAIN});
  for(let i=0;i<24;i++) {
    const a=i/24*TAU,r=48+(i%4)*12,x=Math.sin(a)*r,z=Math.cos(a)*r,h=7+(i%5)*2.0,w=7+(i%3)*3,c=C([0xb3b6a8,0xa6b2ad,0xbcad97][i%3]);
    S.box(w,h,8,x,h/2,z,c,{l:L_PLAIN,jit:0.02});S.box(w+0.6,0.3,8.5,x,h,z,C(i%2?0x7b9691:0x9a7a67),{l:L_PLAIN});
    for(const yy of [h*0.4,h*0.72])for(const dx of [-w*0.3,0,w*0.3])S.box(1.2,1.4,8.04,x+dx,yy,z,C(0x6d8c94),{l:L_PLAIN});
    if(i%3===0){S.box(w*0.8,0.8,0.2,x,h*0.35,z+4.1,C(i%2?0xa27860:0x5b8b87),{l:L_PLAIN});S.cyl(1.2,2.2,x,h+1.1,z,MARKET.trim,{n:10,l:L_PLAIN});}
  }
  expBackdrop(S,'market-rooftops');
}
