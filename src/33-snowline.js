// Snowline: power/data rooms flank a radar plinth; packed paths stay at y=0.
function snowCap(S,w,d,x,y,z) {
  S.box(w,0.11,d,x,y+0.055,z,EXP.snow,{l:L_PLAIN,rough:1,jit:0.02});
}

function snowGenerator(S) {
  const c=C(0x6e8790),rubber=C(0x1b272b);
  for(const x of [-1.05,1.05])S.box(0.23,0.24,3.6,x,0.12,0,EXP.dark,{l:L_PLAIN});
  S.box(2.45,0.2,3.55,0,0.28,0,EXP.edge,{l:L_METAL,rough:0.7});
  S.box(2.25,1.85,3.2,0,1.3,0,c,{l:L_PLAIN,uvs:0.75,rough:0.79,jit:0.02});
  S.box(2.38,0.18,3.32,0,2.27,0,mulC(c,0.8),{l:L_PLAIN,rough:0.64});
  for(const side of [-1,1]) {
    S.box(0.05,1.45,1.5,side*1.145,1.32,-0.35,EXP.dark,{l:L_PLAIN});
    for(let z=-1.03;z<0.38;z+=0.17)S.box(0.095,1.38,0.055,side*1.18,1.32,z,EXP.edge,{l:L_PLAIN,rough:0.6});
    S.box(0.055,1.45,0.85,side*1.16,1.32,1.0,mulC(c,0.89),{l:L_PLAIN});
    S.box(0.12,0.32,0.06,side*1.23,1.38,0.72,EXP.edge,{l:L_PLAIN});
    for(const z of [-1.35,1.35])for(const y of [0.55,2.0])S.cyl(0.045,0.07,side*1.2,y,z,EXP.edge,{n:6,l:L_METAL,r:[0,0,HPI]});
  }
  for(const z of [-1.62,1.62]) {
    S.cyl(0.61,0.07,0,1.35,z,EXP.dark,{n:16,l:L_PLAIN,r:[HPI,0,0]});
    S.add(gTorus(16,0.06,5),{s:0.65,p:[0,1.35,z],c:EXP.edge,l:L_PLAIN});
    for(let a=0;a<8;a++)seg(S,[0,1.35,z+Math.sign(z)*0.04],[Math.cos(a*TAU/8)*0.6,1.35+Math.sin(a*TAU/8)*0.6,z+Math.sign(z)*0.04],0.018,0.018,EXP.edge,{n:4});
    S.cyl(0.13,0.08,0,1.35,z+Math.sign(z)*0.06,EXP.edge,{n:8,l:L_PLAIN,r:[HPI,0,0]});
  }
  expPipe(S,[[0.65,2.25,0.9],[0.65,3.0,0.9],[0.65,3.0,1.55]],0.13,EXP.steel);
  S.cyl(0.18,0.08,0.65,2.48,0.9,EXP.edge,{n:12,l:L_PLAIN});
  S.box(0.65,0.42,0.08,0,1.95,-1.68,rubber,{l:L_PLAIN});
  stencil(S,'PWR-04',stencilWidth('PWR-04',0.045)/2,1.86,-1.73,0.045,EXP.ivory,'z-');
}

function snowRadar(S) {
  const blue=C(0x5c7481),seam=C(0x90a3ae),r=4.15;
  S.cyl(4.7,0.28,0,0.14,0,EXP.concrete,{n:24,l:L_CONCRETE,uvs:0.55});
  S.cyl(4.3,3.25,0,1.85,0,blue,{n:24,l:L_PLAIN,uvs:0.65});
  for(const y of [0.55,3.35])S.cyl(4.45,0.18,0,y,0,EXP.edge,{n:24,l:L_PLAIN});
  for(let i=0;i<24;i++) {
    const a=i/24*TAU,x=Math.sin(a)*4.32,z=Math.cos(a)*4.32;
    S.box(0.065,2.7,0.065,x,1.95,z,mulC(blue,0.6),{l:L_PLAIN});
  }
  // Individual curved panels and restrained ribs describe the radome shell.
  S.add(gDome(24,10),{s:[r,4.5,r],p:[0,3.5,0],c:EXP.snow,l:L_PLAIN,rough:0.95,jit:0.012});
  for(let band=1;band<5;band++) {
    const th=band/5*HPI,y=3.5+Math.cos(th)*4.5,rr=Math.sin(th)*r;
    for(let j=0;j<24;j++) {
      const a=j/24*TAU,b=(j+1)/24*TAU;
      seg(S,[Math.sin(a)*rr,y,Math.cos(a)*rr],[Math.sin(b)*rr,y,Math.cos(b)*rr],0.018,0.018,seam,{n:4,l:L_PLAIN});
    }
  }
  for(let j=0;j<12;j++)for(let k=0;k<10;k++) {
    const a=j/12*TAU,t=k/10*HPI,u=(k+1)/10*HPI;
    seg(S,[Math.sin(a)*Math.sin(t)*r,3.5+Math.cos(t)*4.5,Math.cos(a)*Math.sin(t)*r],[Math.sin(a)*Math.sin(u)*r,3.5+Math.cos(u)*4.5,Math.cos(a)*Math.sin(u)*r],0.018,0.018,seam,{n:4,l:L_PLAIN});
  }
  S.cyl(4.58,0.22,0,3.48,0,EXP.edge,{n:24,l:L_PLAIN});snowCap(S,2.2,0.7,0,3.6,4.0);
  for(const sign of [-1,1]) {
    S.box(1.3,2.2,0.08,0,1.3,sign*4.34,EXP.dark,{l:L_PLAIN});
    S.box(0.9,0.45,0.1,0,2.9,sign*4.34,EXP.amber,{l:L_PLAIN});
    S.box(0.07,0.32,0.12,0.44,1.1,sign*4.4,EXP.edge,{l:L_PLAIN});
  }
}

function snowTower(S) {
  const red=C(0xa34b3e),white=C(0xd2d4cb),dark=EXP.steel,levels=5;
  S.box(4,2.2,4,0,1.1,0,C(0x647d88),{l:L_PLAIN,uvs:0.7});
  S.box(4.15,0.18,4.15,0,2.22,0,EXP.concrete,{l:L_CONCRETE});
  for(const side of [-1,1]) {
    S.box(1.1,1.7,0.06,0,1.05,side*2.03,EXP.steel,{l:L_PLAIN});
    S.box(0.08,0.28,0.09,0.4,1.03,side*2.08,EXP.edge,{l:L_PLAIN});
    for(let x=-1.7;x<1.9;x+=0.8)S.box(0.055,2.05,0.055,x,1.1,side*2.02,EXP.edge,{l:L_PLAIN});
  }
  for(const sx of [-1,1])for(const sz of [-1,1]) {
    S.box(0.6,0.18,0.6,sx*1.55,2.36,sz*1.55,EXP.edge,{l:L_PLAIN});
    seg(S,[sx*1.55,2.4,sz*1.55],[sx*0.68,15.2,sz*0.68],0.15,0.09,red,{n:8});
  }
  for(let l=0;l<levels;l++) {
    const y0=0.4+l*2.8,y1=y0+2.8,r0=1.75-l*0.21,r1=r0-0.21,c=l%2?white:red;
    for(const side of [-1,1])for(const axis of [0,1]) {
      const point=(v,y,r)=>axis?[side*r,y,v]:[v,y,side*r];
      seg(S,point(-r0,y0,r0),point(r1,y1,r1),0.065,0.065,c,{n:6});
      seg(S,point(r0,y0,r0),point(-r1,y1,r1),0.065,0.065,c,{n:6});
      seg(S,point(-r1,y1,r1),point(r1,y1,r1),0.09,0.09,c,{n:6});
    }
  }
  for(const y of [6.1,11.7]) {
    S.box(3.5,0.15,3.5,0,y,0,dark,{l:L_PLAIN});
    for(const x of [-1.7,1.7])for(const z of [-1.7,1.7])S.box(0.065,1,0.065,x,y+0.5,z,white,{l:L_PLAIN});
    for(const sign of [-1,1])for(const yy of [y+0.48,y+0.96]) {
      S.box(3.4,0.045,0.045,0,yy,sign*1.7,white,{l:L_PLAIN});S.box(0.045,0.045,3.4,sign*1.7,yy,0,white,{l:L_PLAIN});
    }
  }
  for(const x of [-0.25,0.25])S.box(0.055,14.5,0.055,x,7.4,1.35,dark,{l:L_PLAIN});
  for(let y=0.4;y<14.5;y+=0.4)S.box(0.6,0.045,0.045,0,y,1.35,EXP.edge,{l:L_PLAIN});
  for(const side of [-1,1]) {
    S.box(0.22,0.22,1.6,side*0.85,12.6,0,dark,{l:L_PLAIN});
    S.cyl(0.72,0.18,side*1.4,12.8,0,white,{n:16,l:L_PLAIN,r:[0,0,HPI],rough:0.8});
    S.box(0.24,2.5,0.35,side*0.85,15.25,0.2,white,{l:L_PLAIN});
  }
  S.cyl(0.08,3,0,15.8,0,EXP.edge,{n:8,l:L_PLAIN});S.sph(0.16,0,17.3,0,red,{l:L_PLAIN,emis:0.6});
}

function snowBaffle(x,z,w=5,h=2.45) {
  expAsset('snow-baffle',x,z,S=>{
    S.box(w,0.18,0.85,0,0.09,0,EXP.concrete,{l:L_CONCRETE});
    S.box(w, h-0.2,0.24,0,h/2+0.1,0,C(0x6a818a),{l:L_PLAIN,uvs:0.65});
    for(const side of [-1,1]) {
      for(let x=-w/2+0.2;x<w/2;x+=1.1)S.box(0.09,h,0.13,x,h/2,side*0.18,EXP.steel,{l:L_PLAIN});
      S.box(w,0.08,0.08,0,h*0.4,side*0.22,EXP.edge,{l:L_PLAIN});
    }
    snowCap(S,w+0.18,0.62,0,h,0);
  },[w,0.85,h]);
}

function buildSnowlineMap() {
  soupRng=makeRng(33017);expGround(EXP.snowShade,L_PLAIN,0.65);expBoundary(C(0x8295a1),L_CONCRETE,2.6,EXP.snow);
  // Ploughed paths, shoulder banks and metal drainage connect each facility.
  for(const [x0,z0,x1,z1] of [[-25,-22,-18,18],[18,-22,25,18],[-8,-17,8,19],[-23,-4,23,1],[-23,15,23,19],[-18,-23,18,-19]]) {
    groundQuad(cs((x0+x1)/2,(z0+z1)/2),x0,z0,x1,z1,0.007,C(0x87969f),{l:L_CONCRETE,uvs:0.6,rough:0.98});
  }
  expSolid(-9,9,-18.8,-17.7,3.15,C(0x586f7b),L_PLAIN,'north-wind-wall');snowCap(cs(0,-18),18.2,1.4,0,3.15,-18.25);
  expRoom('west-service',-16,-10,-15,-6,3.5,C(0x647d88),L_PLAIN,{n:[{at:-13,width:3.0}],s:[{at:-13,width:3.0}]});
  expRoom('east-service',10,16,-15,-6,3.5,C(0x758b93),L_PLAIN,{n:[{at:13,width:3.0}],s:[{at:13,width:3.0}]});
  for(const [sign,id] of [[-1,'generator'],[1,'data']]) {
    const x=sign*16.5;
    expRoom(id,x-6.5,x+6.5,2,15,4.2,C(sign<0?0x6b8490:0x81929a),L_PLAIN,{n:[{at:sign*16,width:4}],s:[{at:sign*16,width:4}],...(sign<0?{e:[{at:8,width:4}]}:{w:[{at:8,width:4}]})});
    const S=cs(x,8);snowCap(S,13.6,13.6,x,4.45,8.5);
    for(const z of [3.8,12.8]) {
      const ex=sign*22.7;
      S.box(0.08,0.7,2.1,ex,3.25,z,C(0x6f9aa8),{l:L_PLAIN,rough:0.5});
      for(const zz of [-1,0,1])S.box(0.12,0.78,0.06,ex-sign*0.03,3.25,z+zz,EXP.steel,{l:L_PLAIN});
    }
    expTray(S,[sign*21.8,3.45,3.3],[sign*21.8,3.45,13.8],0.4);
    const text=sign<0?'A  /  POWER':'B  /  DATA';
    wallSign(text,sign*16+stencilWidth(text,0.13)/2,3.25,1.77,0.13,EXP.ivory,'z-');
  }
  expAsset('radar-dome',0,-1,snowRadar);
  // Narrow strips approximate the round shell; a square collider would block empty corners.
  for(const [radius,y0,y1] of [[4.6,0,3.6],[4.16,3.6,5],[3.92,5,6.4],[3.17,6.4,7.5],[1.9,7.5,8]]) {
    const count=10,dz=radius*2/count;
    for(let i=0;i<count;i++) {
      const z0=-radius+i*dz,z1=z0+dz,near=Math.min(Math.abs(z0),Math.abs(z1)),w=Math.sqrt(radius*radius-near*near);
      addColliderBox(-w,w,z0-1,z1-1,y0,y1,'radar-shell');
    }
  }
  expAsset('communication-tower',-23,-21,snowTower,[4.0,4.0,2.4]);
  expAsset('generator',-20,10,snowGenerator,[2.6,3.6,3.1]);
  for(const z of [6,9,12])expAsset('data-rack',20.8,z,S=>expCabinet(S,{w:1.25,h:2.3,d:1.0,color:C(0x425967)}),[1.35,1.1,2.4]);
  for(const [x,z] of [[-14,-10],[14,-10]])expAsset('battery-cabinet',x,z,S=>expCabinet(S,{color:C(0x536b74)}),[1.25,0.9,2.1]);
  snowBaffle(-24,-8,4.1);snowBaffle(24,-10,4.1);snowBaffle(-10.8,-0.6,3.1,1.25);snowBaffle(10.8,-0.6,3.1,1.25);snowBaffle(0,15.8,4.0,1.25);
  // The maintenance group sits against the generator back wall, off the exits.
  expAsset('snow-maintenance',-21,13.7,S=>{
    S.box(1.9,0.12,0.75,0,0.9,0,EXP.edge,{l:L_PLAIN});
    for(const x of [-0.8,0.8])for(const z of [-0.26,0.26])S.box(0.07,0.9,0.07,x,0.45,z,EXP.steel,{l:L_PLAIN});
    S.box(0.65,0.3,0.38,0,1.11,0,C(0x9c5343),{l:L_PLAIN});
    S.box(0.18,0.07,0.22,0,1.29,0,EXP.steel,{l:L_PLAIN});
    for(let i=0;i<3;i++)S.add(gTorus(12,0.12,5),{s:0.33,p:[-0.6,0.3+i*0.08,0],r:[HPI,0,0],c:EXP.dark,l:L_PLAIN});
  },[2,0.9,1.4]);
  expPipe(cs(-22,10),[[-21.4,0.4,10],[-22.2,0.4,10],[-22.2,3.4,10],[-22.2,3.4,13]],0.1,EXP.edge);
  for(const [x,z,r] of [[-25,20,1.5],[25,20,1.6],[-25,0,1.4],[25,0,1.3],[-19,-17,1.2],[19,-17,1.2]]) {
    expAsset('snow-rocks',x,z,S=>{
      S.rock(r,0,r*0.25,0,C(0x647988),{sq:0.68,l:L_ROCK,uvs:0.6});
      S.add(gDome(10,4),{s:[r*0.9,r*0.4,r*0.85],p:[0,r*0.56,0],c:EXP.snow,l:L_PLAIN,rough:1});
      S.rock(r*0.5,r*0.75,0.15,r*0.3,EXP.snowShade,{sq:0.35,l:L_ROCK});
    },[r*2,r*2,r]);
  }
  for(const x of [-24,24])for(const z of [-16,16]) {
    const S=cs(x,z);S.box(0.09,1.7,0.09,x,0.85,z,EXP.ivory,{l:L_PLAIN});S.box(0.11,0.5,0.11,x,1.3,z,C(0xae5147),{l:L_PLAIN});
  }
  expSiteMarks(C(0x9ca8ab),C(0x365b71));expLights();
}

function buildSnowlineBackdrop() {
  const S=new Soup(),rng=makeRng(33018);
  S.box(360,0.4,360,0,-0.55,0,C(0x9cabb6),{l:L_PLAIN,rough:1});
  // Explicit shaded faces remain readable with the unlit backdrop material.
  for(const [count,distance,height,tint] of [[17,138,26,0x9eb2c2],[12,93,16,0x7c95aa]])for(let i=0;i<count;i++) {
    const a=i/count*TAU+(distance===93?0.19:0),rad=distance+rng()*12,x=Math.sin(a)*rad,z=Math.cos(a)*rad;
    const h=height*(0.7+rng()*0.6),w=17+rng()*14,tip=[x+(rng()-0.5)*w*0.5,h,z+(rng()-0.5)*w*0.5],ring=[];
    for(let k=0;k<7;k++) {const t=k/7*TAU,rr=w*(0.8+rng()*0.3);ring.push([x+Math.sin(t)*rr,-7,z+Math.cos(t)*rr]);}
    for(let k=0;k<7;k++) {
      const p=ring[k],q=ring[(k+1)%7],t0=0.56+rng()*0.13,t1=0.56+rng()*0.13;
      const sp=p.map((v,j)=>lerp(v,tip[j],t0)),sq=q.map((v,j)=>lerp(v,tip[j],t1));
      const light=0.84+Math.max(0,Math.cos(k/7*TAU+0.6))*0.25,rock=mulC(C(tint),light),snow=mulC(C(distance===93?0xc4d5df:0xbecfdc),light);
      S.quad(p,q,sq,sp,rock,L_PLAIN,1,{uvs:0.1});S.tri(sp,sq,tip,snow,L_PLAIN,1,{uvs:0.1});
    }
  }
  expBackdrop(S,'snowline-mountains');
}
