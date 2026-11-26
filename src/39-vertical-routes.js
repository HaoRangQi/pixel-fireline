// Authored two-entry routes. Heights, visible treads and collision share these dimensions.
const VERTICAL_ROUTES = {
  harbor: { x:-15,z:-8,h:2.4,kind:'container',name:'集装箱检修道',color:0x476b77,layer:L_METAL },
  saltcity: { x:21,z:-4,h:2.4,kind:'stone',name:'市集石台',color:0xb9a27b,layer:L_MASON },
  railyard: { x:16,z:-2,h:2.4,kind:'wagon',name:'货运装卸台',color:0x657785,layer:L_METAL },
  snowline: { x:-18,z:-7,h:2.4,kind:'service',name:'雪站检修台',color:0x71858a,layer:L_METAL },
  redcurtain: { x:-21.5,z:0,h:2.4,kind:'stage',name:'剧院侧台',color:0x72433d,layer:L_WOOD },
  greenhouse: { x:8,z:-1,h:2.4,kind:'service',name:'温室检修台',color:0x7b9488,layer:L_METAL },
  hydrodam: { x:14,z:-2,h:2.4,kind:'service',name:'机组巡视台',color:0x788b8c,layer:L_CONCRETE },
  market: { x:-23.5,z:2,h:2.4,kind:'arcade',name:'骑楼高廊',color:0xa59480,layer:L_MASON },
  pinefall: { x:15,z:-7,h:2.4,kind:'timber',name:'林务观察台',color:0x887757,layer:L_WOOD },
  quarry: { x:-8,z:-3,h:2.4,kind:'rock',name:'采场岩台',color:0x9c8066,layer:L_ROCK },
  tidal: { x:10,z:0,h:2.4,kind:'stone',name:'海防观察台',color:0xc0c2b0,layer:L_CONCRETE },
};
function buildVerticalRoutes() {
  const v = VERTICAL_ROUTES[MAP.id]; if (!v) return;
  const {x,z,h,kind,layer}=v, width=2.8, deck=4.8, tread=.45, count=8, run=tread*count;
  const S=cs(x,z), before=S.P.length, col=C(v.color), edge=mulC(col,.7), top=mulC(col,1.12), steel=C(0x38474b);
  const opts={l:layer,rough:.8,uvs:.6,jit:.01};
  const solid=(cx,cz,w,d,height,tag)=>{
    S.box(w,height,d,cx,height/2,cz,col,opts);
    addColliderBox(cx-w/2,cx+w/2,cz-d/2,cz+d/2,0,height,tag);
    MAP.walkSurfaces.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,y:height,tag});
  };
  solid(x,z,width,deck,h,'raised-deck');
  S.box(width,.04,deck,x,h-.02,z,top,opts);
  // Concrete/wood/steel risers remain solid; no hidden ramp cuts across the stair profile.
  for(const sign of[-1,1])for(let i=0;i<count;i++){
    const y=h*(i+1)/count, cz=z+sign*(deck/2+run-(i+.5)*tread);
    solid(x,cz,width,tread,y,'raised-step');
    S.box(width,.035,.07,x,y-.0175,cz+sign*(tread/2-.035),top,{...opts,l:kind==='rock'||kind==='stone'?layer:L_METAL,rough:.6});
    for(const side of[-1,1]) {
      const px=x+side*(width/2-.08);
      if (i > 0) {
        S.box(.1,.8,.1,px,y+.4,cz,steel,{l:L_METAL,rough:.65,jit:0});
        // Match the connected side guard, so actors cannot climb between its posts.
        addColliderBox(px-.05,px+.05,cz-tread/2,cz+tread/2,y,y+.8,'stair-rail');
      }
      if(i<count-1) {
        const end=cz-sign*tread;
        const a=[px,y+.75,cz],b=[px,y+h/count+.75,end];
        // Box rail segments follow the stair pitch and keep a clear centre passage.
        S.box(.065,.065,Math.hypot(tread,h/count),px,(a[1]+b[1])/2,(cz+end)/2,steel,{r:[sign*Math.atan2(h/count,tread),0,0],l:L_METAL,jit:0});
      }
    }
  }
  // Rail panels frame the view without sealing the standing eye line.
  for(const side of[-1,1]){
    const xx=x+side*(width/2-.08);
    for(let zz=z-deck/2+.2;zz<z+deck/2;zz+=1.1)S.box(.1,.9,.1,xx,h+.45,zz,steel,{l:L_METAL,rough:.7,jit:0});
    S.box(.08,.08,deck,xx,h+.78,z,steel,{l:L_METAL,rough:.6,jit:0});
    S.box(.06,.06,deck,xx,h+.4,z,steel,{l:L_METAL,rough:.7,jit:0});
    addColliderBox(xx-.05,xx+.05,z-deck/2,z+deck/2,h,h+.82,'deck-rail');
    // The large base has readable structural seams, not an undifferentiated box.
    const panels=kind==='container'?12:kind==='rock'?4:6;
    for(let i=0;i<panels;i++){
      const zz=z-deck/2+(i+.5)*deck/panels;
      S.box(.045,h-.18,kind==='container'?.07:.035,x+side*(width/2+.012),h/2,zz,edge,opts);
      if(kind==='service')for(let j=0;j<4;j++)S.box(.055,.05,.4,x+side*(width/2+.025),.7+j*.18,zz,edge,{l:L_METAL,jit:0});
      if(kind==='timber'||kind==='stage')S.box(.06,.08,deck/panels-.06,x+side*(width/2+.02),h*.48,zz,top,{...opts,l:L_WOOD});
    }
    S.box(.08,.14,deck,x+side*width/2,.12,z,edge,opts);
    S.box(.07,.12,deck,x+side*width/2,h-.12,z,top,opts);
  }
  if(kind==='container'||kind==='wagon'){
    for(const side of[-1,1])for(const sign of[-1,1])S.box(.18,h,.18,x+side*(width/2-.03),h/2,z+sign*(deck/2-.07),edge,{l:L_METAL,rough:.65});
    for(let zz=z-2;zz<=z+2;zz+=.4)S.box(width-.15,.025,.06,x,h+.012,zz,edge,{l:L_METAL,jit:0});
  }else if(kind==='rock'||kind==='stone'){
    for(const side of[-1,1])for(let row=0;row<4;row++)S.box(.055,.035,deck-.08,x+side*(width/2+.015),.4+row*.55,z,edge,opts);
    for(let zz=z-1.8;zz<=z+1.8;zz+=.6)S.box(width-.12,.025,.025,x,h+.012,zz,edge,opts);
  }else if(kind==='timber'||kind==='stage'){
    for(let zz=z-deck/2+.12;zz<z+deck/2;zz+=.24)S.box(width-.08,.03,.025,x,h+.015,zz,edge,{l:L_WOOD,jit:0});
  }
  if(kind==='arcade'){
    for(const side of[-1,1])for(const end of[-1,1])S.box(.16,2.25,.16,x+side*1.3,h+1.125,z+end*2.2,edge,{l:L_WOOD});
    S.box(3.15,.18,5.1,x,h+2.25,z,C(0x506e6d),{l:L_METAL,rough:.8});
    addColliderBox(x-1.575,x+1.575,z-2.55,z+2.55,h+2.16,h+2.34,'arcade-canopy');
  }
  const path=[[x,z-deck/2-run-1]];
  for(let i=0;i<count;i++)path.push([x,z-deck/2-run+(i+.5)*tread]);
  path.push([x,z-deck/2+.3],[x,z],[x,z+deck/2-.3]);
  for(let i=0;i<count;i++)path.push([x,z+deck/2+(i+.5)*tread]);
  path.push([x,z+deck/2+run+1]);
  const drop = [[x+width/2+1,z],[x-width/2-1,z]].find(p=>!worldBodyBlocked(...p,.32,0)) || path[0];
  MAP.verticalRoutes.push({...v,path,top:[x,z],drop,bounds:[x-width/2,x+width/2,z-deck/2-run,z+deck/2+run]});
  MAP.assets.push({id:'vertical-'+MAP.id,name:v.name,triangles:(S.P.length-before)/9});
}
