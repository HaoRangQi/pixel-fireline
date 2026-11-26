const BOTANICAL={frame:C(0x457b75),wall:C(0xcbd5c8),floor:C(0xb5c0b2),dark:C(0x34554e),leaf:C(0x4c8053)};

function greenhouseCanopy(id,x0,x1,z0,z1,height) {
  const S=cs((x0+x1)/2,(z0+z1)/2),G=new Soup(),cx=(x0+x1)/2,peak=height+2.0;
  for(let z=z0;z<=z1+0.01;z+=2.6) {
    const zz=Math.min(z,z1);
    for(const x of [x0,x1]) {
      const opening=MAP.portals.some(p=>Math.abs((p.from[0]+p.to[0])/2-x)<0.3&&Math.abs((p.from[1]+p.to[1])/2-zz)<p.width/2+0.2);
      if(!opening) {
        S.box(0.16,height,0.16,x,height/2,zz,BOTANICAL.frame,{l:L_PLAIN});
        S.box(0.38,0.2,0.38,x,0.1,zz,EXP.concrete,{l:L_CONCRETE});
      }
      seg(S,[x,height,zz],[cx,peak,zz],0.09,0.09,BOTANICAL.frame,{n:6,l:L_PLAIN});
      S.box(0.3,0.3,0.14,x,height-0.12,zz,EXP.edge,{l:L_PLAIN});
    }
  }
  for(const x of [x0,cx,x1])seg(S,[x,x===cx?peak:height,z0],[x,x===cx?peak:height,z1],0.1,0.1,BOTANICAL.frame,{n:6,l:L_PLAIN});
  for(let z=z0;z<z1-0.01;z+=2.6) {
    const end=Math.min(z+2.6,z1);
    for(const [a,b]of [[x0,cx],[cx,x1]]) {
      const ya=a===cx?peak:height,yb=b===cx?peak:height;
      G.quad([a,ya,z],[a,ya,end],[b,yb,end],[b,yb,z],C(0x9bbdb2),L_PLAIN,0.65,{});
    }
  }
  const mat=new THREE.MeshStandardMaterial({color:0x9cbfb4,roughness:0.58,metalness:0,transparent:true,opacity:0.24,side:THREE.DoubleSide,depthWrite:false});
  MAP.ownedMaterials.add(mat);const mesh=new THREE.Mesh(G.build(),mat);mesh.name=id+'-roof-glass';mesh.renderOrder=2;MAP.group.add(mesh);
  addColliderBox(x0,x1,z0,z1,height,peak,id+'-glass-roof');
  MAP.assets.push({id:'greenhouse-truss',x:cx,z:(z0+z1)/2,triangles:G.P.length/9});
}


function botanicalBed(S,o={}) {
  const w=o.w||2.8,d=o.d||1.25,h=o.h||0.85;
  for(const x of [-w*0.4,w*0.4])for(const z of [-d*0.3,d*0.3])S.box(0.08,h,0.08,x,h/2,z,BOTANICAL.frame,{l:L_PLAIN});
  S.box(w,0.36,d,0,h,0,EXP.ivory,{l:L_PLAIN,rough:0.85});
  S.box(w-0.18,0.04,d-0.18,0,h+0.2,0,C(0x455a3d),{l:L_DIRT,uvs:1.2});
  for(const side of [-1,1])S.box(w+0.08,0.06,0.06,0,h+0.23,side*d/2,BOTANICAL.frame,{l:L_PLAIN});
  for(let i=0;i<4;i++)botanicalPlant(S,-w*0.36+i*w*0.24,h+0.22,0,(i+(o.family||0))%3,0.7);
  expPipe(S,[[-w/2+0.12,h+0.24,-d*0.25],[w/2-0.12,h+0.24,-d*0.25],[w/2-0.12,0.3,-d*0.25]],0.025,EXP.dark);
}

function botanicalLabBench(S) {
  S.box(2.5,0.12,1.05,0,1.05,0,EXP.ivory,{l:L_PLAIN});
  for(const x of [-0.85,0.85]){
    S.box(0.65,0.9,0.9,x,0.5,0,BOTANICAL.frame,{l:L_PLAIN});
    for(const y of [0.38,0.65,0.9]){S.box(0.54,0.21,0.05,x,y,-0.47,mulC(BOTANICAL.frame,0.8),{l:L_PLAIN});S.box(0.2,0.035,0.06,x,y,-0.5,EXP.edge,{l:L_PLAIN});}
  }
  S.box(0.6,0.45,0.15,-0.65,1.33,0.2,EXP.dark,{l:L_PLAIN});S.box(0.49,0.33,0.025,-0.65,1.34,0.1,C(0x7da7a0),{l:L_PLAIN});
  S.cyl(0.18,0.07,0.6,1.16,0,EXP.edge,{n:12,l:L_PLAIN});
  seg(S,[0.6,1.17,0],[0.6,1.58,0.15],0.055,0.055,EXP.dark,{n:8,l:L_PLAIN});
  S.cyl(0.08,0.2,0.6,1.65,0.05,EXP.steel,{n:10,l:L_PLAIN,r:[0.4,0,0]});
}

function buildGreenhouseMap() {
  soupRng=makeRng(35023);expGround(C(0x899b83),L_DIRT,0.55);expBoundary(BOTANICAL.wall,L_PLAIN,3.0,BOTANICAL.frame);
  for(const [x0,z0,x1,z1]of [[-26,-25,26,-18],[-26,18,26,26],[-26,-18,-20,18],[20,-18,26,18],[-8,-18,8,18],[-24,-8,24,-4],[-24,6,24,12]]) {
    groundQuad(cs((x0+x1)/2,(z0+z1)/2),x0,z0,x1,z1,0.008,BOTANICAL.floor,{l:L_PLAIN,uvs:0.9});
    for(let z=z0+2;z<z1;z+=2)groundQuad(cs(0,z),x0,z-0.015,x1,z+0.015,0.009,C(0x929f94),{l:L_PLAIN});
  }
  expSolid(-9,9,-19.1,-18.2,3.0,BOTANICAL.frame,L_PLAIN,'institute-sign-wall');
  wallSign('BOTANICAL  /  07',stencilWidth('BOTANICAL  /  07',0.15)/2,1.6,-19.57,0.15,EXP.ivory,'z-');
  for(const sign of [-1,1]) {
    const x=sign*14;expRoom('nursery-'+sign,x-5,x+5,-17,-9,3.8,BOTANICAL.wall,L_PLAIN,{n:[{at:x,width:3.6}],s:[{at:x,width:3.6}]},BOTANICAL.frame);
    for(const dx of [-3.3,3.3])expAsset('nursery-bed',x+dx,-13,T=>botanicalBed(T,{w:1.4,d:2.8,family:sign+1}),[1.5,2.9,1.11]);
  }
  expWall('x',-5,-24,-10,3.8,BOTANICAL.wall,L_PLAIN,'seed-north',[{at:-17,width:4}]);
  expWall('x',16,-24,-10,3.8,BOTANICAL.wall,L_PLAIN,'seed-south',[{at:-17,width:4}]);
  expWall('z',-24,-5,16,3.8,BOTANICAL.wall,L_PLAIN,'seed-west',[{at:3,width:3.6}]);
  expWall('z',-10,-5,16,3.8,BOTANICAL.wall,L_PLAIN,'seed-east',[{at:8,width:4}]);
  greenhouseCanopy('seed-conservatory',-24,-10,-5,16,4.1);
  groundQuad(cs(-17,5),-23.8,-4.8,-10.2,15.8,0.015,C(0xb1b9a7),{l:L_PLAIN,uvs:0.7});
  expRoom('environment-lab',10,24,-2,17,4.4,BOTANICAL.wall,L_PLAIN,{n:[{at:16,width:4}],s:[{at:16,width:4}],w:[{at:10,width:4}]},BOTANICAL.frame);
  // Clear high clerestory panes, never transparent cover at human eye height.
  for(const z of [1,5,13.8]) {
    const S=cs(24,z);S.box(0.05,0.75,2.4,23.76,3.45,z,C(0x94b9ae),{l:L_PLAIN,rough:0.6});
    for(const dz of [-1.2,0,1.2])S.box(0.08,0.87,0.06,23.71,3.45,z+dz,BOTANICAL.frame,{l:L_PLAIN});
  }
  for(const [x,z,family] of [[-21.5,-0.5,0],[-12.5,0,1],[-21.5,12,2]])expAsset('hydroponic-bed',x,z,T=>botanicalBed(T,{family}),[2.9,1.35,1.11]);
  for(const z of [6,10,13.5])expAsset('seed-cabinet',-22.8,z,T=>expCabinet(T,{w:1.2,d:0.8,h:2.2,color:C(0x73937e)}),[1.3,0.9,2.3],HPI);
  for(const [x,z]of [[20.8,3],[20.8,14],[12.6,3]])expAsset('lab-bench',x,z,botanicalLabBench,[2.6,1.2,1.8]);
  expAsset('climate-control',22,9,T=>expCabinet(T,{w:1.8,h:2.4,color:BOTANICAL.frame}),[1.9,0.9,2.5]);
  expAsset('garden-cart',-12.5,13.7,T=>{
    T.box(1.3,0.1,0.7,0,0.5,0,BOTANICAL.frame,{l:L_PLAIN});T.box(1.3,0.1,0.7,0,1.0,0,BOTANICAL.frame,{l:L_PLAIN});
    for(const x of [-0.55,0.55])for(const z of [-0.27,0.27]){T.box(0.045,0.9,0.045,x,0.55,z,EXP.edge,{l:L_PLAIN});T.cyl(0.12,0.08,x,0.14,z,EXP.dark,{n:10,l:L_PLAIN,r:[HPI,0,0]});}
    for(const x of [-0.4,0,0.4])T.cyl(0.15,0.25,x,1.18,0,C(0x9a7259),{n:8,l:L_PLAIN,rt:1.15});
    expPipe(T,[[0.65,0.6,-0.3],[0.9,1.2,-0.3],[0.9,1.2,0.3],[0.65,0.6,0.3]],0.03,EXP.edge);
  },[2,0.8,1.5]);
  // Central planting is one low, opaque landmark, leaving both fast courtyard edges open.
  expAsset('courtyard-planter',0,-1,T=>{
    T.box(5.8,0.72,3.4,0,0.36,0,BOTANICAL.wall,{l:L_PLAIN});T.box(5.5,0.05,3.1,0,0.75,0,C(0x4a5f3f),{l:L_DIRT});
    for(const [x,z,family,size]of [[-2,0.35,1,0.9],[-1.05,-0.3,0,1.18],[0.2,0.25,1,1.1],[1.2,-0.25,2,0.85],[2.1,0.35,0,0.72]])botanicalPlant(T,x,0.78,z,family,size);
    for(const side of [-1,1])T.box(5.9,0.12,0.22,0,0.8,side*1.65,EXP.edge,{l:L_PLAIN});
  },[5.9,3.5,0.86]);
  for(const [x,z]of [[-7,14],[7,14],[-7,-11],[7,-11]])expAsset('courtyard-seat',x,z,T=>{
    T.box(2.0,0.13,0.6,0,0.55,0,C(0x9b9676),{l:L_WOOD,uvs:0.9});for(const dx of [-0.7,0.7])T.box(0.18,0.5,0.5,dx,0.25,0,BOTANICAL.frame,{l:L_PLAIN});
  },[2.1,0.7,0.65]);
  const S=cs(-22,4);expPipe(S,[[-23.5,0.35,-3.8],[-23.5,3.4,-3.8],[-23.5,3.4,15]],0.065,BOTANICAL.frame);
  for(const z of [0,7,14]){S.box(0.1,0.4,0.45,-23.45,2.5,z,EXP.edge,{l:L_PLAIN});S.add(gTorus(12,0.12,5),{s:0.18,p:[-23.3,2.5,z],r:[0,HPI,0],c:C(0xb8a45d),l:L_PLAIN});}
  expTray(cs(22,8),[23.4,3.8,-1],[23.4,3.8,16],0.32);
  wallSign('A / SEED BANK',-17+stencilWidth('A / SEED BANK',0.13)/2,3.05,-5.23,0.13,BOTANICAL.dark,'z-');
  wallSign('B / CLIMATE',16+stencilWidth('B / CLIMATE',0.13)/2,3.15,-2.23,0.13,BOTANICAL.dark,'z-');
  expSiteMarks(C(0xb9c3b1),C(0x3c786b));expLights();
}

function buildGreenhouseBackdrop() {
  const S=new Soup(),rng=makeRng(35024);S.box(320,0.4,320,0,-0.55,0,C(0x8eaa8d),{l:L_PLAIN});
  for(let i=0;i<18;i++) {
    const a=i/18*TAU,r=53+rng()*35,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(i%4===0){const h=6+rng()*6;S.box(12,h,10,x,h/2,z,C(0xadbeb1),{l:L_PLAIN});S.box(12.8,0.4,10.8,x,h,z,BOTANICAL.frame,{l:L_PLAIN});}
    else {
      S.cyl(0.5,6,x,3,z,C(0x738371),{n:7,l:L_PLAIN});
      for(let j=0;j<3;j++)S.ico(3.3-j*0.45,x+(j-1)*1.4,6+j*1.5,z+(j%2)*1.5,C(j%2?0x7d9d80:0x6e8e78),{sc:[1,0.8,1],d:1,l:L_PLAIN,jit:0.02});
    }
  }
  expBackdrop(S,'greenhouse-garden-campus');
}
