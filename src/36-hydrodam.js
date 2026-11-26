const HYDRO={wall:C(0xb6c0bd),blue:C(0x447b94),dark:C(0x3e5d6b),yellow:C(0xc4a34f),metal:C(0x87999f)};

function hydroGenerator(S) {
  S.box(4.1,0.25,4.1,0,0.125,0,EXP.concrete,{l:L_CONCRETE,uvs:0.45});
  S.cyl(1.82,0.34,0,0.42,0,HYDRO.dark,{n:24,l:L_PLAIN});
  S.cyl(1.66,1.65,0,1.38,0,HYDRO.blue,{n:24,l:L_PLAIN,rough:0.7});
  S.cyl(1.82,0.17,0,2.23,0,HYDRO.metal,{n:24,l:L_PLAIN,rough:0.55});
  S.add(gDome(24,6),{s:[1.7,0.85,1.7],p:[0,2.3,0],c:HYDRO.blue,l:L_PLAIN,rough:0.7});
  S.cyl(0.42,0.48,0,3.04,0,HYDRO.dark,{n:16,l:L_PLAIN});
  for(let i=0;i<16;i++) {
    const a=i/16*TAU,x=Math.sin(a)*1.68,z=Math.cos(a)*1.68;
    S.box(0.055,1.3,0.055,x,1.4,z,HYDRO.dark,{l:L_PLAIN});
    S.cyl(0.045,0.045,Math.sin(a)*1.76,2.34,Math.cos(a)*1.76,EXP.edge,{n:6,l:L_PLAIN});
  }
  for(const side of [-1,1]) {
    S.box(1.1,0.85,0.08,0,1.35,side*1.7,HYDRO.dark,{l:L_PLAIN});
    for(let x=-0.44;x<0.5;x+=0.15)S.box(0.06,0.72,0.045,x,1.35,side*1.76,HYDRO.metal,{l:L_PLAIN});
    S.box(0.13,0.25,0.1,0.64,1.3,side*1.7,HYDRO.metal,{l:L_PLAIN});
    for(const x of [-0.8,0.8])seg(S,[x,0.28,side*1.78],[x,0.9,side*1.9],0.065,0.065,HYDRO.metal,{n:8,l:L_PLAIN});
  }
  expPipe(S,[[1.6,0.8,0],[2.0,0.8,0],[2.0,0.45,0.65]],0.17,HYDRO.dark);
}

function hydroConsole(S) {
  S.box(3.4,0.22,1.0,0,0.12,0,HYDRO.dark,{l:L_PLAIN});
  S.box(3.2,1.05,0.8,0,0.72,0,HYDRO.blue,{l:L_PLAIN});
  S.box(3.4,0.13,1.15,0,1.3,0,HYDRO.dark,{l:L_PLAIN,r:[0.12,0,0]});
  for(const x of [-1,0,1]) {
    S.box(0.78,0.53,0.14,x,1.62,0.25,EXP.dark,{l:L_PLAIN,r:[-0.15,0,0]});
    S.box(0.66,0.4,0.03,x,1.63,0.16,C(0x75a99e),{l:L_PLAIN,rough:0.65,emis:0.05});
    for(let i=0;i<3;i++)S.cyl(0.04,0.04,x-0.2+i*0.2,1.41,-0.25,i===0?HYDRO.yellow:C(0x839b8c),{n:8,l:L_PLAIN});
    for(const side of [-1,1])S.box(0.5,0.38,0.03,x,0.65,side*0.42,mulC(HYDRO.blue,0.8),{l:L_PLAIN});
  }
}

function hydroCrane(x,z) {
  expAsset('maintenance-crane',x,z,S=>{
    const c=HYDRO.yellow,d=mulC(c,0.65);
    for(const xx of [-6.4,6.4])for(const zz of [-1.4,1.4]) {
      S.box(1.4,0.3,0.85,xx,0.32,zz,HYDRO.dark,{l:L_PLAIN});
      for(const dx of [-0.38,0.38]){S.cyl(0.29,0.18,xx+dx,0.3,zz,EXP.dark,{n:12,l:L_PLAIN,r:[HPI,0,0]});S.cyl(0.12,0.2,xx+dx,0.3,zz,HYDRO.metal,{n:10,l:L_PLAIN,r:[HPI,0,0]});}
      S.box(0.36,6.1,0.36,xx,3.35,zz,c,{l:L_PLAIN});
      seg(S,[xx,0.8,zz],[xx+(xx<0?1.3:-1.3),5.9,zz],0.11,0.11,d,{n:6,l:L_PLAIN});
      for(const y of [0.62,6.25])S.box(0.65,0.2,0.6,xx,y,zz,HYDRO.metal,{l:L_PLAIN});
    }
    for(const zz of [-1.4,1.4]) {
      S.box(14.2,0.75,0.35,0,6.5,zz,c,{l:L_PLAIN});
      S.box(14.4,0.1,0.58,0,6.93,zz,HYDRO.dark,{l:L_PLAIN});
      for(let xx=-6;xx<6;xx+=1.6)seg(S,[xx,6.15,zz],[xx+1.4,6.85,zz],0.05,0.05,d,{n:4,l:L_PLAIN});
    }
    S.box(2.0,0.45,3.35,1.0,7.2,0,c,{l:L_PLAIN});
    for(const zz of [-1.4,1.4])for(const xx of [0.3,1.7])S.cyl(0.2,0.16,xx,7.01,zz,HYDRO.dark,{n:12,l:L_PLAIN,r:[HPI,0,0]});
    S.cyl(0.42,1.1,1.0,7.2,0,HYDRO.dark,{n:12,l:L_PLAIN,r:[HPI,0,0]});
    for(const xx of [0.8,1.2])seg(S,[xx,6.95,0],[xx,4.45,0],0.035,0.035,EXP.dark,{n:6,l:L_PLAIN});
    S.box(0.7,0.3,0.35,1,4.35,0,c,{l:L_PLAIN});
    S.add(gTorus(14,0.17,6),{s:0.32,p:[1,3.93,0],c:HYDRO.metal,l:L_PLAIN});
    S.box(1.5,1.9,1.5,-5.4,5.6,0,c,{l:L_PLAIN});
    for(const side of [-1,1])S.box(1.15,1.05,0.04,-5.4,5.8,side*0.77,C(0x486772),{l:L_PLAIN,rough:0.65});
  });
  for(const xx of [-6.4,6.4])for(const zz of [-1.4,1.4])addColliderBox(x+xx-0.7,x+xx+0.7,z+zz-0.45,z+zz+0.45,0,6.6,'crane-leg');
  for(const xx of [-6.4,6.4]){const S=cs(x+xx,z);S.box(0.1,0.07,12,x+xx,0.06,z,HYDRO.metal,{l:L_PLAIN});for(let zz=z-5;zz<z+6;zz++)S.box(0.55,0.055,0.14,x+xx,0.04,zz,HYDRO.dark,{l:L_PLAIN});}
}

function buildHydrodamMap() {
  soupRng=makeRng(36029);expGround(C(0x9caaa9),L_CONCRETE,0.35);
  for(const [x,z,horizontal]of [[0,-27.7,true],[0,27.7,true],[-27.7,0,false],[27.7,0,false]]) {
    const S=cs(x,z),low=x<0&&!horizontal,h=low?0.24:1.4,w=horizontal?55.4:0.6,d=horizontal?0.6:55.4;
    expSolid(x-w/2,x+w/2,z-d/2,z+d/2,h,HYDRO.wall,L_PLAIN,'boundary-wall');
    S.box(w+0.08,0.08,d+0.08,x,h+0.04,z,HYDRO.metal,{l:L_PLAIN});
    const rails=low?[0.7,1.22]:[1.85,2.4];
    for(const y of rails){
      seg(S,horizontal?[-27,y,z]:[x,y,-27],horizontal?[27,y,z]:[x,y,27],0.055,0.055,HYDRO.metal,{n:8,l:L_PLAIN});
      if(low)addColliderBox(x-0.06,x+0.06,-27,27,y-0.055,y+0.055,'guardrail');
    }
    for(let p=-26;p<27;p+=2.6){
      const px=horizontal?p:x,pz=horizontal?z:p,base=low?0.24:1.4,top=low?1.27:2.45;
      S.box(0.09,top-base,0.09,px,(top+base)/2,pz,HYDRO.metal,{l:L_PLAIN});
      if(low)addColliderBox(px-0.05,px+0.05,pz-0.05,pz+0.05,base,top,'guardrail-post');
    }
  }
  expSolid(-9,9,-19.2,-18.2,3.2,HYDRO.wall,L_PLAIN,'switchyard-wall');
  for(const x of [-6,-2,2,6])expAsset('switchyard-panel',x,-18.65,S=>expCabinet(S,{w:1.9,h:2.8,d:0.8,color:HYDRO.dark}));
  expRoom('main-control',-23,-8,1,14,4.4,HYDRO.wall,L_PLAIN,{n:[{at:-15,width:4}],s:[{at:-15,width:4}],w:[{at:7,width:3.8}],e:[{at:8,width:3.8}]},HYDRO.dark);
  expRoom('turbine-hall',2,24,-12,19,5.8,HYDRO.wall,L_PLAIN,{n:[{at:15,width:4}],s:[{at:15,width:4}],w:[{at:0,width:3.8},{at:12,width:3.8}],e:[{at:2,width:3.8},{at:13,width:3.8}]},C(0x879c9e));
  hydroCrane(-14.5,-10);
  for(const [x,z]of [[8,11],[18,-4]])expAsset('hydro-generator',x,z,hydroGenerator,[4.1,4.1,3.25]);
  expAsset('main-control-desk',-19.5,11,hydroConsole,[3.5,1.2,1.95],PI);
  expAsset('turbine-monitor',20.5,15.5,hydroConsole,[3.5,1.2,1.95],PI);
  for(const z of [3,11])expAsset('control-cabinet',-21.8,z,S=>expCabinet(S,{w:1.35,h:2.35,color:C(0x6b8b96)}),[1.45,0.9,2.45],HPI);
  for(const [x,z]of [[5,-7],[20,7]])expAsset('pump-assembly',x,z,S=>{
    S.box(2.2,0.25,1.2,0,0.125,0,EXP.concrete,{l:L_CONCRETE});
    S.cyl(0.45,1.45,0,0.8,0,HYDRO.blue,{n:14,l:L_PLAIN,r:[0,0,HPI]});
    for(let xx=-0.5;xx<0.6;xx+=0.17)S.cyl(0.49,0.045,xx,0.8,0,HYDRO.dark,{n:14,l:L_PLAIN,r:[0,0,HPI]});
    expPipe(S,[[0.8,0.8,0],[0.8,1.3,0],[0.8,1.3,0.7]],0.14,HYDRO.metal);
    for(const xx of [-0.6,0.6])S.box(0.3,0.4,0.8,xx,0.4,0,HYDRO.dark,{l:L_PLAIN});
  },[2.3,1.6,1.55]);
  for(const [x,z]of [[-25,-3],[-5,14],[5,-16]])expAsset('platform-bollard',x,z,S=>{
    S.box(2.3,0.2,0.8,0,0.1,0,HYDRO.wall,{l:L_CONCRETE});S.box(2.1,1.0,0.55,0,0.7,0,HYDRO.wall,{l:L_PLAIN});
    for(let i=0;i<4;i++)S.box(0.4,0.18,0.58,-0.8+i*0.52,0.95,0,i%2?HYDRO.yellow:HYDRO.dark,{l:L_PLAIN});
  },[2.3,0.8,1.25]);
  const H=cs(12,2);
  for(const x of [4,6]){expPipe(H,[[x,0.4,-10],[x,4.5,-10],[x,4.5,17]],0.18,HYDRO.blue);for(const z of [-8,-2,5,13])H.box(0.5,0.16,0.35,x,4.25,z,HYDRO.metal,{l:L_PLAIN});}
  expTray(H,[22.8,4.9,-10.5],[22.8,4.9,17.5],0.65);
  for(const z of [-7,1,9,17]){
    H.box(21.8,0.28,0.3,13,5.55,z,HYDRO.dark,{l:L_PLAIN});
    for(const x of [2.3,23.7])seg(H,[x,4.1,z],[x+(x<10?1.6:-1.6),5.5,z],0.08,0.08,HYDRO.metal,{n:6,l:L_PLAIN});
  }
  for(const [x,z,w]of [[-15,0.6,4],[15,-12.4,4],[15,19.4,4]])for(let i=0;i<10;i++)groundQuad(cs(x,z),x-w/2+i*w/10,z-0.12,x-w/2+(i+0.6)*w/10,z+0.12,0.019,HYDRO.yellow,{l:L_PLAIN});
  wallSign('A / CONTROL',-15+stencilWidth('A / CONTROL',0.14)/2,3.15,0.77,0.14,HYDRO.dark,'z-');
  wallSign('B / TURBINES',15+stencilWidth('B / TURBINES',0.16)/2,3.8,-12.23,0.16,HYDRO.dark,'z-');
  wallSign('HYDRO  /  06',15-stencilWidth('HYDRO  /  06',0.2)/2,4.25,19.23,0.2,HYDRO.dark,'z+');
  expSiteMarks(C(0xaebbb5),C(0x476b7b));expLights();
}

function buildHydrodamBackdrop() {
  const S=new Soup(),W=new Soup();
  groundQuad(W,-170,-170,170,-29,-0.8,C(0x366a80),{l:L_PLAIN,rough:0.75});
  groundQuad(W,-170,-29,-30,170,-9,C(0x315d73),{l:L_PLAIN,rough:0.8});
  const water=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.72,metalness:0,side:THREE.DoubleSide});
  MAP.ownedMaterials.add(water);const wm=new THREE.Mesh(W.build(),water);wm.name='hydro-reservoir';MAP.group.add(wm);
  // The dam drops outside the guardrail; every playable floor remains at zero.
  // The exposed spillway runs away across the valley, visible obliquely from the west platform.
  for(let i=0;i<8;i++) {
    const x=-35-i*7.5,z=-19+i*1.8,top=-0.4-i*0.1;
    S.box(7.55,16,4,x,top-8,z,C(i%2?0x9db7b6:0x8fa9ac),{l:L_PLAIN});
    S.box(7.7,0.4,4.4,x,top,z,C(0xc1cfca),{l:L_PLAIN});
    S.box(0.18,15.4,0.16,x-3.6,top-8,z+2.04,C(0x738e94),{l:L_PLAIN});
    S.box(3.4,7.2,0.12,x,top-8.6,z+2.08,C(0x365b68),{l:L_PLAIN});
    S.box(4.2,1.0,3.0,x,top-15,z+3.0,C(0xa8bfba),{l:L_PLAIN});
    S.quad([x-1.3,top-9,z+2.18],[x-1.3,top-15.3,z+3.8],[x+1.3,top-15.3,z+3.8],[x+1.3,top-9,z+2.18],C(0x81b1bb),L_PLAIN,0.8,{});
  }
  S.box(1.0,7,56,-28.6,-3.8,0,C(0x8fa8a8),{l:L_PLAIN});
  for(let i=0;i<12;i++) {
    const a=i/12*TAU,r=100+(i%3)*16,x=Math.sin(a)*r,z=Math.cos(a)*r,h=18+(i%4)*5;
    const p=[x,h,z],b=[x-22,-5,z+15],c=[x+25,-5,z+11],d=[x,-5,z-25];
    S.tri(b,c,p,C(0x7898a5),L_PLAIN,1,{});S.tri(c,d,p,C(0x6a879a),L_PLAIN,1,{});S.tri(d,b,p,C(0x8ba8b1),L_PLAIN,1,{});
  }
  for(let i=0;i<6;i++)S.box(8,4,12,40+i*10,2,-48,C(i%2?0xa8b9b9:0x8fa7ae),{l:L_PLAIN});
  expBackdrop(S,'hydrodam-reservoir-ridge');
}
