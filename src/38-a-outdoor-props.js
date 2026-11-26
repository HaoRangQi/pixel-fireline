// Solid rock, trunks and rails are explicit; leaves never acquire box collision.
const OUT={wood:C(0x88704c),cut:C(0xc1aa75),bark:C(0x665343),pine:C(0x466d51),stone:C(0x87938b),iron:C(0x465c5d),sand:C(0xb4b095)};

function outdoorPath(points,width,color,layer=L_DIRT) {
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*width/2,nz=dx/len*width/2;
    cs((a[0]+b[0])/2,(a[1]+b[1])/2).quad([a[0]+nx,0.009,a[1]+nz],[b[0]+nx,0.009,b[1]+nz],[b[0]-nx,0.009,b[1]-nz],[a[0]-nx,0.009,a[1]-nz],color,layer,0.98,{uvs:0.5,jit:0.012});
  }
}

function outdoorRock(x,z,w,d,h,color=OUT.stone,id='outcrop') {
  const S=new Soup(),outline=[[-.34,-.5],[.34,-.5],[.5,-.3],[.5,.3],[.34,.5],[-.34,.5],[-.5,.3],[-.5,-.3]],rings=[[-.08,1],[h*.73,1],[h,.72]];
  for(let k=1;k<rings.length;k++)for(let i=0;i<8;i++) {
    const a=outline[i],b=outline[(i+1)%8],[y0,s0]=rings[k-1],[y1,s1]=rings[k];
    S.quad([a[0]*w*s0,y0,a[1]*d*s0],[a[0]*w*s1,y1,a[1]*d*s1],[b[0]*w*s1,y1,b[1]*d*s1],[b[0]*w*s0,y0,b[1]*d*s0],mulC(color,.83+(i%3)*.08),L_ROCK,.97,{uvs:.7,jit:.012});
  }
  for(let i=0;i<8;i++){const a=outline[i],b=outline[(i+1)%8];S.tri([0,h,0],[b[0]*w*.72,h,b[1]*d*.72],[a[0]*w*.72,h,a[1]*d*.72],mulC(color,1.08),L_ROCK,.97,{uvs:.7});}
  cs(x,z).merge(S,{p:[x,0,z],ao:[0,.45,.72]});MAP.assets.push({id,x,z,triangles:S.P.length/9});
  // Three narrow strips preserve the clipped corners of the actual rock body.
  for(const [a,b,k]of [[-.5,-.3,.68],[-.3,.3,1],[.3,.5,.68]])addColliderBox(x-w*k/2,x+w*k/2,z+d*a,z+d*b,0,h*.78,id+'-rock');
  addColliderBox(x-w*.36,x+w*.36,z-d*.36,z+d*.36,h*.78,h,id+'-crown');
}

function outdoorPine(S,x,y,z,height=10,width=2.8,tint=OUT.pine) {
  const trunk=height*.055;
  S.cyl(trunk,height*.82,x,y+height*.41,z,OUT.bark,{n:9,rt:.36,l:L_WOOD,uvs:.85,rough:1});
  for(let i=0;i<4;i++) {
    const a=i*HPI+.3;seg(S,[x,y+.2,z],[x+Math.cos(a)*trunk*2.1,y+.03,z+Math.sin(a)*trunk*2.1],trunk*.38,.06,OUT.bark,{n:5,l:L_WOOD});
  }
  // Offset skirts leave the branch rhythm and daylight gaps visible.
  for(let level=0;level<5;level++) {
    const yy=y+height*(.48+level*.105),r=width*(1-level*.16),h=height*(.26-level*.012);
    S.cone(r,h,x+(level%2?.12:-.1),yy,z+(level%2?-.1:.12),mulC(tint,.76+level*.075),{n:9,l:L_PLAIN,rough:1,jit:.014});
    if(level<3)for(let branch=0;branch<3;branch++) {
      const a=branch/3*TAU+level*.7;
      seg(S,[x,yy-h*.35,z],[x+Math.cos(a)*r*.8,yy-h*.37,z+Math.sin(a)*r*.8],.075,.025,OUT.bark,{n:5,l:L_WOOD});
    }
  }
}

function outdoorTree(x,z,h=10,w=2.8) {
  expAsset('pine-tree',x,z,S=>outdoorPine(S,0,0,0,h,w));
  const r=h*.055;addColliderBox(x-r,x+r,z-r,z+r,0,h*.82,'tree-trunk');
}

function outdoorGrass(S,x,y,z,size=1,color=C(0x8b9863)) {
  for(let i=0;i<7;i++) {
    const a=i*2.4,h=(.25+(i%3)*.09)*size,dx=Math.cos(a)*.16*size,dz=Math.sin(a)*.16*size,w=.035*size;
    const p=[x+dx-w,y,z+dz],q=[x+dx+w,y,z+dz],tip=[x+dx+Math.cos(a)*h*.45,y+h,z+dz+Math.sin(a)*h*.45];
    S.tri(p,tip,q,color,L_PLAIN,1,{});S.tri(q,tip,p,mulC(color,.8),L_PLAIN,1,{});
  }
}

function outdoorRail(axis,fixed,lo,hi,color=OUT.wood,height=1.2) {
  const S=cs(axis==='x'?(lo+hi)/2:fixed,axis==='x'?fixed:(lo+hi)/2),at=(p,y)=>axis==='x'?[p,y,fixed]:[fixed,y,p];
  for(let p=lo;p<=hi+.01;p+=2.6) {
    const [x,,z]=at(p,0);S.box(.16,height,.16,x,height/2,z,color,{l:L_WOOD,uvs:1});S.box(.22,.08,.22,x,height+.03,z,mulC(color,.7),{l:L_PLAIN});
    addColliderBox(x-.08,x+.08,z-.08,z+.08,0,height+.07,'rail-post');
  }
  for(const y of [height*.46,height*.875]) {
    const a=at(lo,y),b=at(hi,y);seg(S,a,b,.055,.055,color,{n:6,l:L_WOOD});
    if(axis==='x')addColliderBox(lo,hi,fixed-.055,fixed+.055,y-.055,y+.055,'rail');else addColliderBox(fixed-.055,fixed+.055,lo,hi,y-.055,y+.055,'rail');
  }
}

function outdoorRoof(x0,x1,z0,z1,h,color,peak=1.7) {
  const S=cs((x0+x1)/2,(z0+z1)/2),cx=(x0+x1)/2;
  for(const z of [z0,z1]) {
    const a=[x0,h,z],b=[x1,h,z],c=[cx,h+peak,z];
    S.tri(...(z===z0?[b,a,c]:[a,b,c]),OUT.wood,L_WOOD,.95,{uvs:.7});
    for(const x of [x0,x1])seg(S,[x,h,z],[cx,h+peak,z],.1,.1,OUT.iron,{n:5,l:L_PLAIN});
  }
  for(const side of [-1,1]) {
    const edge=side<0?x0-.4:x1+.4,yy=h-.08;
    const points=[[edge,yy,z0-.45],[edge,yy,z1+.45],[cx,h+peak,z1+.45],[cx,h+peak,z0-.45]];
    S.quad(...(side<0?points:points.reverse()),color,L_PLAIN,.9,{uvs:.7,jit:.015});
    S.box(.15,.17,z1-z0+.9,edge,yy,z0+(z1-z0)/2,mulC(color,.68),{l:L_PLAIN});
    for(let z=z0-.35;z<z1+.4;z+=.65)seg(S,[edge,yy+.04,z],[cx,h+peak+.04,z],.018,.018,mulC(color,.8),{n:4,l:L_PLAIN});
  }
  S.box(.2,.16,z1-z0+1,cx,h+peak+.04,(z0+z1)/2,OUT.iron,{l:L_PLAIN});
}

function outdoorTimberRoom(id,x0,x1,z0,z1,h,doors,color=OUT.wood,roof=C(0x526c64)) {
  expRoom(id,x0,x1,z0,z1,h,color,L_WOOD,doors,roof);outdoorRoof(x0,x1,z0,z1,h+.28,roof);
  for(const [axis,fixed,lo,hi,key]of [['x',z0,x0,x1,'n'],['x',z1,x0,x1,'s'],['z',x0,z0,z1,'w'],['z',x1,z0,z1,'e']]) {
    for(let at=lo+.6;at<hi-.2;at+=.7) {
      if((doors[key]||[]).some(d=>Math.abs(d.at-at)<d.width/2+.15))continue;
      const x=axis==='x'?at:fixed,z=axis==='x'?fixed:at;
      cs(x,z).box(axis==='x'?.055:.44,h-.25,axis==='x'?.44:.055,x,h/2,z,mulC(color,.74),{l:L_WOOD,uvs:.7});
    }
  }
}

function outdoorWater(name,rects,color) {
  const S=new Soup();for(const [x0,z0,x1,z1,y]of rects)groundQuad(S,x0,z0,x1,z1,y,color,{l:L_PLAIN,rough:.74,jit:0});
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:0,side:THREE.DoubleSide});MAP.ownedMaterials.add(mat);
  const mesh=new THREE.Mesh(S.build(),mat);mesh.name=name;MAP.group.add(mesh);return mesh;
}

function outdoorWorktable(S,color=OUT.wood) {
  S.box(2.2,.14,.85,0,.95,0,color,{l:L_WOOD,uvs:.7});
  for(const x of [-.9,.9])for(const z of [-.3,.3])S.box(.12,.9,.12,x,.45,z,OUT.iron,{l:L_METAL});
  S.box(.8,.3,.5,-.5,1.16,0,C(0xa67045),{l:L_PLAIN});S.box(.84,.045,.54,-.5,1.33,0,OUT.iron,{l:L_PLAIN});
  S.cyl(.16,.23,.58,1.14,.1,EXP.ivory,{n:10,l:L_PLAIN});
  for(const x of [.25,.7])S.box(.14,.04,.4,x,1.05,-.22,EXP.edge,{l:L_METAL,r:[0,.25,0]});
}
