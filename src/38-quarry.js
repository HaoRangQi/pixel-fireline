const QUARRY={ground:C(0xb6a282),rock:C(0xb58c67),light:C(0xc7aa85),deep:C(0x876e57),steel:C(0x53676a),yellow:C(0xd2ae55),belt:C(0x39464a),office:C(0xc7c5af)};

function quarryStrata(S,x,z,w,h,d,y0=0) {
  const heights=[0,.19,.43,.62,.81,1];
  for(let i=1;i<heights.length;i++) {
    const a=heights[i-1]*h,b=heights[i]*h,lip=(i%2)*.22;
    S.box(w+lip,b-a,d+lip,x,y0+(a+b)/2,z,mulC(QUARRY.rock,.84+(i%3)*.09),{l:L_ROCK,uvs:.45,rough:1,jit:.018});
    S.box(w+.04,.055,d+.04,x,y0+b-.03,z,QUARRY.deep,{l:L_ROCK,uvs:.6,rough:1});
  }
}

function quarryConveyor() {
  const x=-1.2,z=-2,len=25,S=cs(x,z),width=2.9,y=4.2;
  expAsset('quarry-conveyor',x,z,T=>{
    T.box(width,.18,len,0,y,0,QUARRY.belt,{l:L_PLAIN,rough:.98});
    for(const sign of [-1,1]) {
      T.box(.22,.7,len+.4,sign*1.65,y-.18,0,QUARRY.yellow,{l:L_PLAIN,rough:.85});
      T.box(.32,.09,len+.5,sign*1.65,y+.23,0,QUARRY.steel,{l:L_PLAIN});
      for(let zz=-len/2;zz<len/2;zz+=1.6) {
        T.cyl(.14,3.1,0,y-.17,zz,QUARRY.steel,{n:8,l:L_PLAIN,r:[0,0,HPI]});
        seg(T,[sign*1.65,y-.5,zz],[sign*1.65,y+.15,Math.min(len/2,zz+1.5)],.055,.055,QUARRY.deep,{n:5,l:L_PLAIN});
      }
    }
    for(const zz of [-len/2,len/2])T.cyl(.4,3.5,0,y-.07,zz,QUARRY.belt,{n:12,l:L_PLAIN,r:[0,0,HPI]});
    for(let zz=-11;zz<=11;zz+=3.1)for(const xx of [-.65,.3,.85])T.rock(.27+(zz%2)*.025,xx,y+.26,zz,QUARRY.light,{sq:.6,l:L_ROCK});
    T.box(1.3,.8,1.2,2.1,y-.25,-11.5,QUARRY.steel,{l:L_PLAIN});
    for(let xx=1.65;xx<2.65;xx+=.16)T.box(.035,.6,1.21,xx,y-.25,-11.5,QUARRY.belt,{l:L_PLAIN});
  });
  for(const zz of [-12,0,10])for(const side of [-1,1]) {
    const xx=x+side*2.05;expSolid(xx-.18,xx+.18,z+zz-.3,z+zz+.3,4.0,QUARRY.steel,L_PLAIN,'conveyor-leg');
    S.box(.8,.25,1.0,xx,.125,z+zz,QUARRY.light,{l:L_CONCRETE});
    seg(S,[xx,1,z+zz],[x+side*1.1,3.7,z+zz],.1,.1,QUARRY.yellow,{n:6,l:L_PLAIN});
  }
  addColliderBox(x-width/2,x+width/2,z-len/2,z+len/2,3.7,4.45,'conveyor-deck');
}

function quarryCrusher(S) {
  const c=QUARRY.yellow,d=QUARRY.steel;
  for(const x of [-1.55,1.55])for(const z of [-1.8,1.8]) {
    S.box(.32,3.8,.32,x,1.9,z,d,{l:L_METAL,rough:.82});S.box(.8,.24,.85,x,.12,z,QUARRY.light,{l:L_CONCRETE});
    seg(S,[x,.6,z],[x,3.5,-z],.1,.1,d,{n:6,l:L_PLAIN});
  }
  S.box(3.6,1.35,4.4,0,2.6,0,c,{l:L_PLAIN,rough:.86});
  S.box(3.85,.17,4.65,0,3.33,0,d,{l:L_PLAIN});
  for(const sign of [-1,1]) {
    S.quad([-2.3,5.7,sign*2.75],[-1.65,3.45,sign*2], [1.65,3.45,sign*2],[2.3,5.7,sign*2.75],mulC(c,sign>0?1:.8),L_PLAIN,.88,{});
    S.quad([sign*2.3,5.7,-2.75],[sign*1.65,3.45,-2],[sign*1.65,3.45,2],[sign*2.3,5.7,2.75],mulC(c,sign>0?.75:.94),L_PLAIN,.88,{});
    S.box(4.8,.16,.2,0,5.72,sign*2.75,d,{l:L_PLAIN});S.box(.2,.16,5.5,sign*2.3,5.72,0,d,{l:L_PLAIN});
    S.cyl(.65,.14,sign*1.85,2.65,0,d,{n:16,l:L_METAL,r:[0,0,HPI]});S.cyl(.28,.16,sign*1.92,2.65,0,QUARRY.deep,{n:12,l:L_PLAIN,r:[0,0,HPI]});
    for(let z=-1.6;z<1.9;z+=.6)S.box(.08,1.1,.055,sign*1.84,2.6,z,QUARRY.deep,{l:L_PLAIN});
  }
  S.box(2.8,.17,3.6,0,4.05,0,QUARRY.deep,{l:L_ROCK});
  for(let i=0;i<8;i++)S.rock(.45+(i%3)*.12,(i%3-1)*.7,4.5,-1.2+Math.floor(i/3)*.8,QUARRY.light,{sq:.75,l:L_ROCK});
  S.box(1.3,.22,3.7,0,1.05,-1.5,QUARRY.belt,{l:L_PLAIN});
  for(const x of [-.72,.72])S.box(.13,.4,3.9,x,1.1,-1.5,c,{l:L_PLAIN});
}

function buildQuarryMap() {
  soupRng=makeRng(38111);expGround(QUARRY.ground,L_DIRT,.6);
  for(const [axis,fixed]of [['x',-27.7],['x',27.7],['z',27.7]])outdoorRail(axis,fixed,-27,27,QUARRY.steel);
  expSolid(-28,-27.4,-28,28,2.7,QUARRY.rock,L_ROCK,'quarry-west-wall');
  const west=cs(-27.5,0);for(let z=-26;z<28;z+=4)quarryStrata(west,-28.3,z,1.3,4.2+(z%3)*.25,4.2);
  outdoorPath([[-25,-24],[-26,17],[-16,21],[1,23]],4.5,C(0xc0af91));
  outdoorPath([[13,-24],[10,-15],[10,20],[1,24]],5,C(0xbcae91));
  outdoorPath([[25,-22],[25,19],[17,22]],3.8,C(0xc5b496));
  outdoorPath([[-25,-4],[-9,-4],[6,-5],[25,-4]],3.8,C(0xc8b99b));
  expSolid(-10,10,-19.1,-18.1,3.35,QUARRY.rock,L_ROCK,'quarry-spawn-wall');quarryStrata(cs(0,-18.6),0,-18.6,20,3.4,1.0);
  wallSign('RED GRIT / EXTRACTION',stencilWidth('RED GRIT / EXTRACTION',.13)/2,1.7,-19.19,.13,EXP.ivory,'z-');
  expRoom('quarry-duty-office',-23,-11,0,13,3.7,QUARRY.office,L_PLAIN,{n:[{at:-17,width:4}],s:[{at:-17,width:4}],w:[{at:6,width:3.6}],e:[{at:6,width:3.6}]},QUARRY.steel);
  // A detached low assay hut turns the west entry into an offset pair of passages.
  expRoom('quarry-assay',-21,-11,-16,-8,3.1,C(0xa5ac9e),L_PLAIN,{n:[{at:-16,width:4}],s:[{at:-16,width:4}]},QUARRY.yellow);
  const O=cs(-17,6);for(const z of [1.5,11.5]) {O.box(1.8,.65,.055,-19.8,2.6,z,QUARRY.steel,{l:L_PLAIN});O.box(1.55,.42,.065,-19.8,2.6,z-.04,C(0x7c9b9b),{l:L_PLAIN});}
  for(const x of [-22.8,-11.2])for(const z of [.2,12.8])O.box(.24,3.7,.24,x,1.85,z,QUARRY.deep,{l:L_PLAIN});
  quarryConveyor();
  outdoorRock(-1.5,12,7.3,4.6,2.3,QUARRY.rock,'quarry-bench');outdoorRock(18,-9,5.2,3.4,2.5,QUARRY.rock,'quarry-cut-block');outdoorRock(15,-1,3.6,3.2,1.8,QUARRY.rock,'quarry-cut-block');
  expAsset('primary-crusher',22,7,quarryCrusher);
  addColliderBox(20.1,23.9,4.7,9.3,0,3.4,'crusher-body');addColliderBox(19.7,24.3,4.25,9.75,3.4,5.8,'crusher-hopper');
  for(const x of [13.1,24.5])expAsset('stone-pallet',x,18,S=>{
    for(const xx of [-1.05,0,1.05])S.box(.22,.2,2.0,xx,.1,0,OUT.wood,{l:L_WOOD});
    for(let z=-.9;z<1;z+=.3)S.box(2.6,.1,.26,0,.24,z,OUT.cut,{l:L_WOOD});
    for(const xx of [-.65,.65])for(const zz of [-.45,.45])S.box(1.17,1.4,.78,xx,1.0,zz,mulC(QUARRY.light,xx<0?.88:1.0),{l:L_ROCK,uvs:.8});
    for(const xx of [-.9,.9])S.box(.08,1.7,1.85,xx,.85,0,QUARRY.steel,{l:L_PLAIN});
  },[2.65,2.0,1.75]);
  expAsset('duty-desk',-20.6,11.5,S=>outdoorWorktable(S,QUARRY.office),[2.3,1.0,1.4]);
  expAsset('assay-tools',-19.3,-12,S=>outdoorWorktable(S,QUARRY.yellow),[2.3,1.0,1.4],HPI);
  expAsset('crusher-control',18,18,S=>expCabinet(S,{w:1.6,h:2.25,d:.8,color:QUARRY.steel}),[1.7,.9,2.35]);
  expAsset('air-compressor',-8.1,-12,S=>{
    S.box(2.4,.16,1.3,0,.25,0,QUARRY.steel,{l:L_PLAIN});S.cyl(.47,1.85,0,.85,0,QUARRY.yellow,{n:14,l:L_PLAIN,r:[0,0,HPI]});
    for(const x of [-.8,.8])for(const z of [-.6,.6])S.cyl(.22,.13,x,.23,z,QUARRY.belt,{n:10,l:L_PLAIN,r:[HPI,0,0]});
    S.box(.7,.5,.65,.2,1.5,0,QUARRY.steel,{l:L_PLAIN});expPipe(S,[[-.7,1.0,0],[-.7,1.4,0],[-.2,1.4,0]],.065,EXP.edge);
    for(let i=0;i<3;i++)S.add(gTorus(14,.1,5),{s:.42,p:[.75,.45+i*.06,-.35],r:[HPI,0,0],c:QUARRY.belt,l:L_PLAIN});
  },[2.6,1.5,1.8]);
  for(const [x,z]of [[6,-12],[-7,18],[-24,20],[26.2,-18.8]])expAsset('quarry-marker',x,z,S=>{S.box(.75,.95,.75,0,.475,0,QUARRY.light,{l:L_CONCRETE});S.box(.77,.2,.77,0,.65,0,QUARRY.yellow,{l:L_PLAIN});S.box(.78,.18,.78,0,.35,0,QUARRY.steel,{l:L_PLAIN});},[.8,.8,1]);
  for(const [x,z]of [[-24,-18],[-8,19],[23,-16],[15,20]])for(let i=0;i<4;i++)outdoorGrass(cs(x,z),x+(i%2)*.35,0,z+Math.floor(i/2)*.4,.7,C(0x9c9a6b));
  wallSign('A / DUTY OFFICE',-17+stencilWidth('A / DUTY OFFICE',.12)/2,2.9,-.25,.12,QUARRY.steel,'z-');
  const sign=cs(17,18);sign.box(6,.8,.14,17,3.55,18.5,QUARRY.steel,{l:L_PLAIN});stencil(sign,'B / CRUSHING',17+stencilWidth('B / CRUSHING',.12)/2,3.2,18.4,.12,QUARRY.yellow,'z-');
  for(const x of [14.3,19.7]){sign.box(.16,3.8,.16,x,1.9,18.5,QUARRY.steel,{l:L_PLAIN});addColliderBox(x-.08,x+.08,18.42,18.58,0,3.8,'crusher-sign-post');}
  expSiteMarks(C(0xc2b28e),C(0x6f5847));expLights();
}

function buildQuarryBackdrop() {
  const S=new Soup(),rng=makeRng(38112);
  // The pit begins directly outside the low east rail: its floor is visibly 12m down.
  groundQuad(S,28,-80,125,80,-12,C(0xa28d71),{l:L_DIRT,uvs:.2});
  S.quad([28,0,-60],[28,-12,-60],[28,-12,60],[28,0,60],QUARRY.deep,L_ROCK,1,{});
  for(let step=0;step<4;step++) {
    const x=40+step*14,y=-10+step*4;
    quarryStrata(S,x,0,7,4,150,y);groundQuad(S,x+3.5,-75,x+14,75,y+4,mulC(QUARRY.light,.85+step*.04),{l:L_DIRT,uvs:.18});
    for(let k=0;k<5;k++)S.rock(1.8+rng(),x+5,y+4.3,-54+k*25,QUARRY.light,{sq:.6,l:L_ROCK});
  }
  // A tiny excavator at the bottom sets the scale of the terraced excavation.
  S.box(6,.65,4,39,-11.1,17,QUARRY.belt,{l:L_PLAIN});for(const z of [15.2,18.8]){S.box(7,1.2,.85,39,-11.15,z,QUARRY.steel,{l:L_PLAIN});for(let x=36.2;x<42;x+=.8)S.cyl(.42,.9,x,-11.2,z,QUARRY.deep,{n:8,l:L_PLAIN,r:[HPI,0,0]});}
  S.box(4.8,1.9,3.4,39,-9.9,17,QUARRY.yellow,{l:L_PLAIN});S.box(2,2.3,2.7,37.6,-8.2,17,QUARRY.steel,{l:L_PLAIN});
  seg(S,[40,-8.8,17],[44,-3.5,17],.48,.38,QUARRY.yellow,{n:6,l:L_PLAIN});seg(S,[44,-3.5,17],[47,-8.8,17],.35,.24,QUARRY.yellow,{n:6,l:L_PLAIN});S.box(2,1.5,2.4,47.3,-9.4,17,QUARRY.deep,{l:L_PLAIN});
  for(let i=0;i<14;i++) {
    const a=PI*.65+i/13*PI*1.2,r=62+(i%3)*12,x=Math.sin(a)*r,z=Math.cos(a)*r;
    quarryStrata(S,x,z,18+rng()*10,10+rng()*12,18,-2);
  }
  groundQuad(S,-180,-180,28,-28,-.04,C(0xb1a384),{l:L_PLAIN});groundQuad(S,-180,28,28,180,-.04,C(0xb1a384),{l:L_PLAIN});groundQuad(S,-180,-28,-28,28,-.04,C(0xb1a384),{l:L_PLAIN});
  expBackdrop(S,'quarry-terraced-pit');
}
