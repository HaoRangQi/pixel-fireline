// Shared physical construction: explicit surfaces, wall segments and open portals.
// Decorative geometry stays in the same Soup as its actual blocking structure.
const EXP = {
  steel: C(0x3e505a), edge: C(0x81919a), concrete: C(0xabb1af), dark: C(0x28363c),
  ivory: C(0xd7d8cf), amber: C(0xdba858), snow: C(0xc3d1d8), snowShade: C(0x9eafbc),
};

function expAsset(id, x, z, make, bounds = null, ry = 0) {
  const S = new Soup(); make(S);
  cs(x, z).merge(S, { p: [x, 0, z], ry, ao: [0, 0.45, 0.7] });
  MAP.assets.push({ id, x, z, triangles: S.P.length / 9 });
  if (bounds) {
    const [w, d, h] = bounds, c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const hw = (w*c+d*s)/2, hd = (w*s+d*c)/2;
    addColliderBox(x-hw,x+hw,z-hd,z+hd,0,h,id);
  }
}

function expSolid(x0, x1, z0, z1, h, color, layer, tag, y0 = 0) {
  cs((x0+x1)/2,(z0+z1)/2).box(x1-x0,h-y0,z1-z0,(x0+x1)/2,(h+y0)/2,(z0+z1)/2,color,{l:layer,uvs:0.65,rough:0.86,jit:0.018});
  addColliderBox(x0,x1,z0,z1,y0,h,tag);
}

function expGround(color, layer, scale = 0.5) {
  for (const ch of MAP.chunks) groundQuad(ch.soup,ch.x0,ch.z0,ch.x0+CHUNK,ch.z0+CHUNK,0,mulC(color,0.97+h2(ch.i,ch.j,231)*0.06),{l:layer,uvs:scale,jit:0.015,rough:0.94});
}

function expBoundary(color, layer, h = 2.8, cap = EXP.steel) {
  for (const [x,z,horizontal] of [[0,-27.7,true],[0,27.7,true],[-27.7,0,false],[27.7,0,false]]) {
    const w=horizontal?55.4:0.6,d=horizontal?0.6:55.4,S=cs(x,z);
    expSolid(x-w/2,x+w/2,z-d/2,z+d/2,h,color,layer,'boundary-wall');
    S.box(w+0.12,0.18,d+0.12,x,h+0.06,z,cap,{l:L_METAL,rough:0.72});
    for(let p=-26;p<=26;p+=4) {
      const px=horizontal?p:x,pz=horizontal?z:p;
      S.box(0.58,h+0.18,0.58,px,(h+0.18)/2,pz,mulC(color,0.83),{l:layer,uvs:0.6});
    }
  }
}

function expWall(axis, fixed, lo, hi, h, color, layer, tag, doors = [], thickness = 0.38, trim = EXP.steel) {
  const sorted=[...doors].sort((a,b)=>a.at-b.at), S=cs(axis==='x'?(lo+hi)/2:fixed,axis==='x'?fixed:(lo+hi)/2);
  const box=(a,b,y0,y1,c,t=thickness,block=true)=>{
    if(b-a<0.01||y1-y0<0.01)return;
    const cx=axis==='x'?(a+b)/2:fixed,cz=axis==='x'?fixed:(a+b)/2,w=axis==='x'?b-a:t,d=axis==='x'?t:b-a;
    S.box(w,y1-y0,d,cx,(y0+y1)/2,cz,c,{l:layer,uvs:0.65,jit:0.015});
    if(block)addColliderBox(cx-w/2,cx+w/2,cz-d/2,cz+d/2,y0,y1,tag+'-wall');
  };
  let at=lo;
  for(const door of sorted) {
    const a=door.at-door.width/2,b=door.at+door.width/2,dh=door.height||2.8;
    box(at,a,0,h,color);box(a,b,dh,h,color);
    box(a-0.12,a,0,dh+0.14,trim,thickness+0.14,false);box(b,b+0.12,0,dh+0.14,trim,thickness+0.14,false);
    box(a-0.12,b+0.12,dh,dh+0.14,trim,thickness+0.14,false);
    box(a,b,0,0.035,EXP.edge,thickness+0.4,false);
    const c=door.at,reach=thickness/2+0.9;
    const from=axis==='x'?[c,fixed-reach]:[fixed-reach,c],to=axis==='x'?[c,fixed+reach]:[fixed+reach,c];
    MAP.portals.push({id:tag,width:door.width,from,to});
    at=b;
  }
  box(at,hi,0,h,color);
  for(let joint=lo+2.4;joint<hi-0.3;joint+=2.4) {
    if(sorted.some(d=>Math.abs(joint-d.at)<d.width/2+0.14))continue;
    box(joint-0.012,joint+0.012,0.3,h-0.22,mulC(color,0.67),thickness+0.012,false);
  }
  // Plinth and coping are split at doors; no hidden whole-room collider.
  let p=lo;
  for(const door of [...sorted,{at:hi,width:0}]) {
    const end=door.at-door.width/2;
    box(p,end,0.06,0.28,mulC(color,0.64),thickness+0.05,false);p=door.at+door.width/2;
  }
  box(lo,hi,h-0.2,h+0.08,trim,thickness+0.14,false);
}

function expRoom(id, x0, x1, z0, z1, h, color, layer, doors, roofColor = EXP.steel) {
  expWall('x',z0,x0,x1,h,color,layer,id+'-north',doors.n||[]);
  expWall('x',z1,x0,x1,h,color,layer,id+'-south',doors.s||[]);
  expWall('z',x0,z0,z1,h,color,layer,id+'-west',doors.w||[]);
  expWall('z',x1,z0,z1,h,color,layer,id+'-east',doors.e||[]);
  const cx=(x0+x1)/2,cz=(z0+z1)/2,S=cs(cx,cz);
  groundQuad(S,x0,z0,x1,z1,0.012,mulC(color,0.73),{l:L_CONCRETE,uvs:0.7});
  S.box(x1-x0+0.5,0.23,z1-z0+0.5,cx,h+0.16,cz,roofColor,{l:L_PLAIN,uvs:0.5,rough:0.8});
  addColliderBox(x0-0.25,x1+0.25,z0-0.25,z1+0.25,h+0.04,h+0.28,id+'-roof');
  for(const x of [x0,x1])for(const z of [z0,z1]) S.box(0.48,h,0.48,x,h/2,z,mulC(color,0.7),{l:L_PLAIN,uvs:0.6});
}

function expSiteMarks(floor, ink) {
  for(const [id,s] of Object.entries(MAP.sites)) {
    const S=cs(s.x,s.z),r=s.r;
    groundQuad(S,s.x-r,s.z-r,s.x+r,s.z+r,0.022,floor,{l:L_CONCRETE,uvs:0.7,rough:0.9});
    for(const a of [-1,1]) {
      groundQuad(S,s.x-r,s.z+a*r-0.05,s.x+r,s.z+a*r+0.05,0.027,ink);
      groundQuad(S,s.x+a*r-0.05,s.z-r,s.x+a*r+0.05,s.z+r,0.027,ink);
    }
    stencil(S,id,s.x-stencilWidth(id,0.4)/2,0.03,s.z+1.15,0.4,ink,'y+');
  }
  for(const [team,points] of Object.entries(MAP.spawns)) {
    const z=points[0][1],text=team==='atk'?'ATTACK':'DEFEND';
    stencil(cs(0,z),text,-stencilWidth(text,0.16)/2,0.03,z+0.65,0.16,team==='atk'?EXP.amber:C(0x477f9c),'y+');
  }
}

function expLights() {
  for(const l of MAP.lamps) {
    const S=cs(l.x,l.z);
    S.box(0.74,0.13,0.32,l.x,l.y+0.08,l.z,EXP.steel,{l:L_METAL,rough:0.5});
    S.box(0.6,0.045,0.22,l.x,l.y,l.z,C(l.color||THEME.lampColor),{l:L_PLAIN,emis:0.55,jit:0});
    for(const x of [-0.25,0.25])S.box(0.035,0.16,0.26,l.x+x,l.y+0.01,l.z,EXP.dark,{l:L_METAL});
    const glow=new THREE.Sprite(makeGlowSpriteMaterial());glow.position.set(l.x,l.y-0.07,l.z);glow.scale.set(0.8,0.8,1);
    MAP.group.add(glow);MAP.lampGlows.push(glow);
  }
}

function expCabinet(S, o = {}) {
  const w=o.w||1.15,h=o.h||2.05,d=o.d||0.8,c=o.color||EXP.steel;
  for(const x of [-w*0.36,w*0.36])for(const z of [-d*0.32,d*0.32])S.box(0.12,0.16,0.12,x,0.08,z,EXP.dark,{l:L_METAL});
  S.box(w,h-0.18,d,0,(h+0.18)/2,0,c,{l:L_PLAIN,rough:0.76,uvs:0.9});
  for(const side of [-1,1]) {
    const z=side*(d/2+0.012);
    S.box(w-0.12,h-0.34,0.035,0,(h+0.16)/2,z,mulC(c,0.79),{l:L_PLAIN,rough:0.78});
    S.box(0.055,0.32,0.07,w*0.3,h*0.54,z+side*0.05,EXP.edge,{l:L_METAL,rough:0.42});
    for(let y=0.42;y<0.9;y+=0.095)S.box(w*0.65,0.034,0.045,0,y,z+side*0.025,EXP.dark,{l:L_PLAIN});
    S.box(w*0.48,0.2,0.045,-w*0.12,h*0.79,z+side*0.025,C(0x5c9292),{l:L_PLAIN,rough:0.4});
  }
  S.box(w+0.06,0.1,d+0.06,0,h+0.02,0,EXP.edge,{l:L_METAL,rough:0.6});
}

function expPipe(S, points, radius, color = EXP.edge) {
  for(let i=1;i<points.length;i++) {
    seg(S,points[i-1],points[i],radius,radius,color,{n:10,l:L_METAL,rough:0.6});
    S.sph(radius*1.16,...points[i],mulC(color,0.76),{w:8,h:6,l:L_METAL,rough:0.7});
  }
}

function expTray(S, a, b, width = 0.35) {
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
  for(const side of [-1,1])seg(S,[a[0]+nx*width/2,a[1],a[2]+nz*width/2],[b[0]+nx*width/2,b[1],b[2]+nz*width/2],0.035,0.035,EXP.edge,{n:4});
  for(let i=0;i<=Math.ceil(len/0.5);i++) {
    const t=i/Math.ceil(len/0.5),p=[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
    seg(S,[p[0]-nx*width/2,p[1],p[2]-nz*width/2],[p[0]+nx*width/2,p[1],p[2]+nz*width/2],0.022,0.022,EXP.edge,{n:4});
  }
  for(const side of [-1,1])seg(S,[a[0]+nx*width*0.22*side,a[1]+0.04,a[2]+nz*width*0.22*side],[b[0]+nx*width*0.22*side,b[1]+0.04,b[2]+nz*width*0.22*side],0.035,0.035,EXP.dark,{n:6,l:L_PLAIN});
}

function expBackdrop(S, kind, material = MAT.backdrop) {
  const mesh=new THREE.Mesh(S.build(),material);mesh.frustumCulled=false;mesh.userData.kind=kind;
  MAP.group.add(mesh);MAP.backdrop=mesh;
}

// Leaf families shared by the institute beds and the market street planters.
function botanicalPlant(S,x,y,z,kind,scale=1) {
  const stem=C(0x5a6d3e),leaf=kind===1?C(0x527f59):kind===2?C(0x6c914e):C(0x3d7255);
  if(kind!==2) {
    const broad=(a,at,length,width,tilt)=>{
      const base=[x,at,z],mid=[x+Math.cos(a)*length*0.48,at+tilt+0.06*scale,z+Math.sin(a)*length*0.48],tip=[x+Math.cos(a)*length,at+tilt*0.6,z+Math.sin(a)*length];
      const left=[mid[0]-Math.sin(a)*width,mid[1]-0.06*scale,mid[2]+Math.cos(a)*width],right=[mid[0]+Math.sin(a)*width,mid[1]-0.06*scale,mid[2]-Math.cos(a)*width];
      const shoulder=[x+Math.cos(a)*length*0.18,at+tilt*0.55,z+Math.sin(a)*length*0.18];
      for(const tri of [[shoulder,left,mid],[mid,left,tip],[shoulder,mid,right],[mid,tip,right]]) {
        S.tri(...tri,leaf,L_PLAIN,0.98,{});S.tri(tri[2],tri[1],tri[0],mulC(leaf,0.78),L_PLAIN,0.98,{});
      }
      seg(S,base,tip,0.017*scale,0.006*scale,stem,{n:5,l:L_PLAIN});
    };
    seg(S,[x,y,z],[x,y+0.72*scale,z],0.035*scale,0.02*scale,stem,{n:6,l:L_PLAIN});
    if(kind===0) {
      for(let i=0;i<5;i++)broad(i*2.4+0.4,y+(0.19+i*0.11)*scale,(0.46+(i%2)*0.17)*scale,0.21*scale,0.22*scale);
    } else {
      for(let i=0;i<11;i++)broad(i*2.4+0.8,y+(0.18+i%3*0.17)*scale,(0.34+(i%3)*0.09)*scale,0.13*scale,0.16*scale);
      for(const [dx,dz]of [[-0.17,0.08],[0.13,-0.14]])seg(S,[x,y,z],[x+dx*scale,y+0.6*scale,z+dz*scale],0.026*scale,0.012*scale,stem,{n:5,l:L_PLAIN});
    }
    return;
  }
  seg(S,[x,y,z],[x,y+0.65*scale,z],0.035*scale,0.02*scale,stem,{n:6,l:L_PLAIN});
  const n=kind===1?8:6;
  for(let i=0;i<n;i++) {
    const a=i/n*TAU+kind,at=y+(0.2+i%3*0.16)*scale,r=(kind===2?0.62:0.42)*scale;
    const root=[x,at,z],tip=[x+Math.cos(a)*r,at+(kind===1?0.45:0.2)*scale,z+Math.sin(a)*r],mid=root.map((v,j)=>(v+tip[j])/2),w=(kind===1?0.13:0.19)*scale;
    const l=[mid[0]-Math.sin(a)*w,mid[1]+0.06*scale,mid[2]+Math.cos(a)*w],rgt=[mid[0]+Math.sin(a)*w,mid[1]+0.06*scale,mid[2]-Math.cos(a)*w];
    S.tri(root,l,tip,mulC(leaf,0.87),L_PLAIN,0.97,{});S.tri(root,tip,rgt,leaf,L_PLAIN,0.97,{});
    S.tri(tip,l,root,mulC(leaf,0.8),L_PLAIN,0.97,{});S.tri(rgt,tip,root,mulC(leaf,0.8),L_PLAIN,0.97,{});
    seg(S,root,tip,0.012*scale,0.004*scale,stem,{n:4,l:L_PLAIN});
  }
}

