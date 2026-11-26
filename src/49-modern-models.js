// 49-modern-models.js — 现代枪独立轮廓，固定Soup与真实可动件。
const VM_METAL = { l: L_PLAIN, rough: .43, uvs: 2.8, jit: .025 };
const VM_POLYMER = { l: L_PLAIN, rough: .79, uvs: 8, jit: .018 };
const VM_STEEL = { l: L_PLAIN, rough: .3, uvs: 3.2, jit: .02 };
const VM_COL = { body: C(0x4c5359), edge: C(0x707980), dark: C(0x232a2e), steel: C(0x444b51), rubber: C(0x252a29), glove: C(0x716e57), gloveD: C(0x484d43), sleeve: C(0x485b50), tan: C(0x9a896b), tanD: C(0x6d644f) };

function vmExtrude(S, points, depth, bevel, col, opt = {}) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  let g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2 + bevel);
  if (g.index) { const old = g; g = g.toNonIndexed(); old.dispose(); }
  S.add({ pos: g.attributes.position.array, nrm: g.attributes.normal.array }, { ...VM_METAL, ...opt, c: col });
  g.dispose();
}
function vmBevel(S, w, h, d, x, y, z, c, opt = {}) {
  const b = Math.min(opt.bevel === undefined ? .004 : opt.bevel, w * .2, h * .2, d * .2);
  vmExtrude(S, [[-w/2+b,-h/2+b],[w/2-b,-h/2+b],[w/2-b,h/2-b],[-w/2+b,h/2-b]], d, b, c, { ...opt, p: [x,y,z] });
}
// Side profile is authored in forward z / up y; thickness is the x axis.
function vmSide(S, points, width, c, opt = {}) {
  vmExtrude(S, points, width, opt.bevel === undefined ? .003 : opt.bevel, c, { ...opt, r: [0, -HPI, 0] });
}
function vmTube(S, outer, inner, length, x, y, z, c, opt = {}) {
  const n = opt.n || 20, rings = [z-length/2,z+length/2], dark = mulC(c,.6);
  const pt = (r, a, zz) => [x + Math.cos(a)*r,y + Math.sin(a)*r,zz];
  for(let i=0;i<n;i++) {
    const a=i*TAU/n,b=(i+1)*TAU/n,lo=rings[0],hi=rings[1];
    S.quad(pt(outer,a,lo),pt(outer,b,lo),pt(outer,b,hi),pt(outer,a,hi),c,L_PLAIN,opt.rough || .4);
    S.quad(pt(inner,b,lo),pt(inner,a,lo),pt(inner,a,hi),pt(inner,b,hi),dark,L_PLAIN,.57);
    S.quad(pt(inner,a,hi),pt(outer,a,hi),pt(outer,b,hi),pt(inner,b,hi),c,L_PLAIN,.3);
    S.quad(pt(outer,a,lo),pt(inner,a,lo),pt(inner,b,lo),pt(outer,b,lo),c,L_PLAIN,.3);
  }
}
function vmRod(S, a, b, radius, c, opt = {}) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.sub(va), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  S.cyl(radius,d.length(),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,c,{...VM_STEEL,n:12,...opt,q});
}
function vmFastener(S,x,y,z,axis='x',radius=.007) {
  const r=axis==='x'?[0,0,HPI]:axis==='z'?[HPI,0,0]:[0,0,0];
  S.cyl(radius,.003,x,y,z,VM_COL.edge,{...VM_STEEL,n:12,r});
  S.cyl(radius*.44,.0035,x+(axis==='x'?.002:0),y+(axis==='y'?.002:0),z+(axis==='z'?.002:0),VM_COL.dark,{...VM_POLYMER,n:6,r});
}
function vmRail(S,z0,z1,y,w=.055,c=VM_COL.dark) {
  vmBevel(S,w,.012,z1-z0,0,y,(z0+z1)/2,c);
  for(let z=z0+.006;z<z1;z+=.018) vmBevel(S,w+.008,.008,.009,0,y+.009,z,VM_COL.edge,{bevel:.0015,rough:.38});
}
function vmGuard(S,z0,z1,y,width=.028) {
  vmBevel(S,width,.012,z1-z0,0,y,(z0+z1)/2,VM_COL.dark,{bevel:.003});
  for(const z of [z0,z1])vmBevel(S,width,.05,.013,0,y+.023,z,VM_COL.dark,{bevel:.003});
  vmBevel(S,.009,.035,.012,0,y+.036,z0+.025,VM_COL.steel,{r:[-.25,0,0],bevel:.002});
}
function vmIronSights(S, eye, rearZ, frontZ) {
  for(const z of [rearZ,frontZ]) {
    vmBevel(S,.062,.017,.04,0,.142,z,VM_COL.dark);
    for(const x of [-.024,.024])vmBevel(S,.01,eye-.148,.025,x,(eye+.148)/2,z,VM_COL.body);
    vmFastener(S,.033,.153,z,'x',.008);
  }
  vmTube(S,.021,.015,.014,0,eye,rearZ,VM_COL.steel,{n:24});
  for(const x of [-.021,.021])vmBevel(S,.008,.055,.012,x,eye-.014,frontZ,VM_COL.dark,{r:[0,0,x<0?-.1:.1],bevel:.002});
  vmBevel(S,.006,.031,.009,0,eye-.025,frontZ,VM_COL.edge,{bevel:.001});
}
function vmSlottedHandguard(S,z0,z1,width,height,y,c,slots=6) {
  const step=(z1-z0)/slots, side=width/2-.006;
  for(const x of [-side,side]) {
    for(const yy of [y-height/2+.009,y+.003,y+height/2-.009])vmBevel(S,.012,.016,z1-z0,x,yy,(z0+z1)/2,c,{bevel:.003});
    for(let i=0;i<=slots;i++) {
      const z=z0+i*step;
      vmBevel(S,.014,height-.01,.014,x,y,z,c,{bevel:.003});
    }
  }
  for(let i=0;i<=slots;i++)vmBevel(S,width,.012,.014,0,y-height/2,z0+i*step,c,{bevel:.003});
  // Top rails are narrow, leaving a second row of real openings above the side ribs.
  for(const x of [-width*.28,width*.28])vmBevel(S,.017,.012,z1-z0,x,y+height/2,(z0+z1)/2,c);
}
function vmPistolGrip(S,z,y,c=VM_COL.dark) {
  vmSide(S,[[z-.035,y+.045],[z+.025,y+.04],[z-.004,y-.11],[z-.058,y-.125],[z-.047,y-.025]],.052,c,{...VM_POLYMER,bevel:.004});
  for(const x of [-.029,.029])for(let i=0;i<4;i++)vmBevel(S,.003,.019,.041,x,y-.015-i*.024,z-.004-i*.005,VM_COL.gloveD,{...VM_POLYMER,bevel:.0005});
}
function vmGlovedHand(support=false) {
  const S=new Soup(),c=VM_COL.glove,d=VM_COL.gloveD,skin={l:L_PLAIN,rough:.86,jit:.015};
  if(support) {
    vmBevel(S,.071,.038,.083,.012,-.004,-.004,c,{...skin,bevel:.008});
    for(let i=0;i<4;i++) {
      const z=-.03+i*.021;
      vmRod(S,[.04,.008,z],[-.035,.019,z],.010,c,skin);
      vmRod(S,[-.035,.019,z],[-.048,.06,z+.002],.0095,c,skin);
      S.sph(.010,-.035,.017,z,d,{w:10,h:6,...skin,sc:[1,.7,1]});
    }
    vmRod(S,[.039,.006,-.029],[.053,.047,-.012],.013,c,skin);
    vmRod(S,[.053,.047,-.012],[.041,.082,.016],.012,c,skin);
    vmRod(S,[.02,-.025,-.035],[.039,-.067,-.06],.04,d,{l:L_CLOTH,rough:.94});
    vmRod(S,[.039,-.067,-.06],[.205,-.39,-.26],.064,VM_COL.sleeve,{l:L_PLAIN,rough:.95,rt:.67,n:16});
  } else {
    vmBevel(S,.072,.079,.05,0,0,0,c,{...skin,bevel:.009});
    vmBevel(S,.06,.065,.009,-.009,.007,-.03,d,{...skin,bevel:.006});
    for(let i=0;i<4;i++) {
      const y=.027-i*.018,z=.016+(i===0?.006:0);
      vmRod(S,[-.03,y,z],[-.036,y,z+.024],.010,c,skin);
      vmRod(S,[-.036,y,z+.024],[.017,y-.004,z+.034],.0095,c,skin);
      S.sph(.010,-.034,y,z+.02,d,{w:10,h:6,...skin,sc:[1,1,.7]});
    }
    vmRod(S,[.031,.033,-.003],[.042,.012,.023],.014,c,skin);
    vmRod(S,[.042,.012,.023],[.025,-.005,.034],.012,c,skin);
    vmRod(S,[0,-.04,-.006],[-.008,-.085,-.027],.042,d,{l:L_CLOTH,rough:.93});
    vmRod(S,[-.008,-.085,-.027],[-.11,-.39,-.17],.062,VM_COL.sleeve,{l:L_PLAIN,rough:.95,rt:.7,n:16});
  }
  return S;
}
function vmCurvedMagazine(c=VM_COL.dark,width=.045,depth=.074,length=.21) {
  const S=new Soup();
  vmSide(S,[[-depth/2,.025],[depth/2,.025],[depth/2+.008,-length*.48],[depth/2+.036,-length],[-depth/2+.026,-length-.008],[-depth/2-.003,-length*.46]],width,c,{...VM_POLYMER,bevel:.004});
  for(const x of [-width/2-.002,width/2+.002]) {
    for(let i=0;i<4;i++)vmBevel(S,.004,.032,depth*.75,x,-.019-i*length*.23,.004+i*.007,VM_COL.gloveD,{...VM_POLYMER,bevel:.001});
    vmBevel(S,.004,length*.82,.004,x,-length*.43,-depth*.2,VM_COL.edge,{...VM_POLYMER,bevel:.001});
  }
  vmBevel(S,width+.011,.013,depth+.015,0,-length,.029,c,{...VM_POLYMER,bevel:.003});
  vmBevel(S,width*.7,.013,depth*.7,0,.029,0,VM_COL.steel,{bevel:.002});
  return S;
}
function vmPart(soup, position=[0,0,0], rotation=[0,0,0], visible=true) { return { soup, position, rotation, visible }; }
function vmStandardParts(magazine,magPos,leftPos,rightPos,bolt,boltPos) {
  return {
    magazine:vmPart(magazine,magPos),spareMagazine:vmPart(magazine,magPos,[0,0,0],false),
    bolt:vmPart(bolt,boltPos),handL:vmPart(vmGlovedHand(true),leftPos,[0,0,0]),handR:vmPart(vmGlovedHand(),rightPos,[.22,0,0]),
  };
}
function buildBren3Model() {
  const S=new Soup(),c=VM_COL.body,d=VM_COL.dark;
  vmSide(S,[[-.22,.115],[.25,.115],[.28,.078],[.25,.005],[-.17,.005],[-.22,.033]],.075,c,{bevel:.005});
  vmSide(S,[[-.18,.009],[.17,.006],[.18,-.079],[.07,-.095],[.035,-.038],[-.12,-.025]],.068,d,{...VM_POLYMER,bevel:.004});
  // Recessed ejection port, proud lip, and a separate reciprocating visual bolt.
  vmBevel(S,.004,.031,.117,.039,.067,.06,VM_COL.dark,{bevel:.002});
  for(const y of [.044,.09])vmBevel(S,.007,.007,.129,.041,y,.06,VM_COL.edge,{bevel:.001});
  vmBevel(S,.005,.014,.29,-.04,.093,-.016,VM_COL.dark,{bevel:.002});
  for(const x of [-.041,.041])for(const z of [-.18,-.1,.02,.16,.225])vmFastener(S,x,.027,z);
  vmSlottedHandguard(S,.25,.61,.085,.097,.078,c,7);
  vmRail(S,-.2,.62,.132,.054);
  S.cyl(.012,.56,0,.08,.46,VM_COL.steel,{...VM_STEEL,n:20,r:[HPI,0,0]});
  vmTube(S,.022,.010,.055,0,.08,.746,VM_COL.steel);
  for(const z of [.705,.726])vmTube(S,.023,.011,.009,0,.08,z,VM_COL.dark);
  // Forked flash hider, with an actual bore behind the crown.
  for(const angle of [0,TAU/3,TAU*2/3])vmBevel(S,.008,.01,.029,Math.cos(angle)*.017,.08+Math.sin(angle)*.017,.776,VM_COL.steel,{r:[0,0,angle],bevel:.002});
  vmIronSights(S,WEAPONS.bren3.sightY,-.17,.57);
  vmPistolGrip(S,-.08,-.053);
  vmGuard(S,-.045,.059,-.073);
  vmBevel(S,.084,.084,.03,0,.055,-.24,VM_COL.edge,{bevel:.006});
  S.cyl(.022,.091,0,.05,-.24,d,{...VM_POLYMER,n:16});
  vmSide(S,[[-.26,.098],[-.48,.083],[-.51,.055],[-.50,-.032],[-.44,-.045],[-.37,.005],[-.27,.001]],.059,d,{...VM_POLYMER,bevel:.006});
  vmBevel(S,.068,.045,.19,0,.084,-.37,VM_COL.body,{...VM_POLYMER,bevel:.008});
  vmBevel(S,.077,.176,.031,0,.007,-.515,VM_COL.rubber,{...VM_POLYMER,bevel:.008});
  for(let i=0;i<6;i++)vmBevel(S,.08,.008,.034,0,-.06+i*.025,-.52,VM_COL.gloveD,{...VM_POLYMER,bevel:.002});
  for(const x of [-.035,.035])vmRod(S,[x,.02,-.28],[x,.02,-.47],.004,VM_COL.edge);
  vmFastener(S,.042,.017,-.475,'x',.012);
  for(const x of [-.038,.038]) {
    vmBevel(S,.005,.024,.03,x,-.032,.105,VM_COL.edge,{bevel:.002});
    vmBevel(S,.008,.012,.031,x,-.009,-.075,VM_COL.body,{r:[0,.1,.25],bevel:.002});
  }
  const bolt=new Soup();vmBevel(bolt,.04,.012,.027,-.018,0,0,VM_COL.edge,{bevel:.003});vmBevel(bolt,.018,.017,.031,-.041,0,0,d,{bevel:.004});
  const parts=vmStandardParts(vmCurvedMagazine(),[0,-.079,.13],[.004,-.022,.4],[.023,-.12,-.105],bolt,[-.025,.097,.012]);
  return {fixed:S,parts,muzzle:[0,.08,.794]};
}

function vmOptic(S,eye,z0,z1,c=VM_COL.tan,topDot=true) {
  const mid=(z0+z1)/2;
  vmTube(S,.031,.024,z1-z0-.1,0,eye,mid,c,{n:24});
  vmTube(S,.046,.035,.075,0,eye,z1-.015,c,{n:28});
  vmTube(S,.039,.029,.065,0,eye,z0+.006,c,{n:28});
  for(const z of [z0+.054,z1-.055]) {
    vmTube(S,.034,.029,.022,0,eye,z,c,{n:24});
    vmBevel(S,.053,eye-.191,.033,0,(eye+.129)/2,z,VM_COL.dark,{bevel:.003});
    for(const x of [-.026,.026])vmFastener(S,x,eye+.004,z,'x',.006);
  }
  // Recessed glass rims keep an open center; the existing scope view supplies the optical image.
  for(const z of [z0-.018,z1+.005])vmTube(S,.034,.029,.003,0,eye,z,C(0x397b81),{n:28,rough:.09});
  S.cyl(.025,.045,0,eye+.04,mid,c,{...VM_POLYMER,n:24});
  S.cyl(.021,.036,.039,eye,mid,c,{...VM_POLYMER,n:20,r:[0,0,HPI]});
  for(let i=0;i<16;i++) {
    const a=i*TAU/16;
    vmBevel(S,.004,.026,.005,Math.cos(a)*.025,eye+.043,mid+Math.sin(a)*.025,VM_COL.tanD,{r:[0,-a,0],bevel:.001});
  }
  if(topDot) {
    vmBevel(S,.054,.012,.055,0,eye+.072,mid,c,{bevel:.003});
    vmTube(S,.022,.016,.041,0,eye+.102,mid,VM_COL.dark,{n:20});
  }
}
function vmFoldedBipod(S,z) {
  vmBevel(S,.07,.025,.04,0,-.015,z,VM_COL.dark);
  for(const x of [-.034,.034]) {
    S.cyl(.016,.018,x,-.025,z,VM_COL.edge,{...VM_STEEL,n:16,r:[0,0,HPI]});
    vmRod(S,[x,-.028,z],[x*1.5,-.048,z+.19],.012,VM_COL.dark);
    vmRod(S,[x*1.5,-.048,z+.19],[x*1.5,-.048,z+.23],.009,VM_COL.edge);
    vmBevel(S,.034,.021,.026,x*1.5,-.05,z+.24,VM_COL.rubber,{bevel:.004});
    for(let j=0;j<5;j++)vmTube(S,.014,.009,.004,x,-.03,z+.025+j*.017,VM_COL.steel,{n:12});
  }
}
function buildAPC9Model() {
  const S=new Soup(),c=C(0x566065),d=VM_COL.dark;
  vmSide(S,[[-.16,.128],[.29,.128],[.316,.088],[.3,.019],[-.16,.019]],.074,c,{bevel:.005});
  vmSide(S,[[-.16,.022],[.18,.019],[.18,-.079],[.082,-.09],[.052,-.039],[-.12,-.025]],.063,d,{...VM_POLYMER,bevel:.004});
  vmRail(S,-.15,.29,.144,.055);
  for(const x of [-.04,.04]) {
    vmBevel(S,.004,.016,.221,x,.098,.04,d,{bevel:.002});
    for(const z of [-.12,-.035,.13,.256])vmFastener(S,x,.047,z);
    vmBevel(S,.008,.035,.095,x,.057,.25,d,{bevel:.003});
    for(let j=0;j<5;j++)vmBevel(S,.012,.039,.009,x,.057,.213+j*.018,VM_COL.edge,{bevel:.002});
  }
  // Four short top vents are open between the receiver and the raised rail.
  for(const x of [-.031,.031])for(let j=0;j<5;j++)vmBevel(S,.012,.021,.012,x,.134,.174+j*.025,c,{bevel:.002});
  vmTube(S,.018,.009,.083,0,.076,.345,VM_COL.steel);
  for(let i=0;i<3;i++){const a=i*TAU/3;vmBevel(S,.01,.01,.015,Math.cos(a)*.02,.076+Math.sin(a)*.02,.345,VM_COL.edge,{r:[0,0,a],bevel:.002});}
  vmIronSights(S,WEAPONS.apc9.sightY,-.12,.268);
  vmPistolGrip(S,-.095,-.051,d);vmGuard(S,-.055,.052,-.072);
  for(const x of [-.048,.048]) {
    vmBevel(S,.017,.019,.308,x,.066,-.266,VM_COL.steel,{bevel:.004});
    vmBevel(S,.022,.042,.045,x,.055,-.149,c,{bevel:.005});
    vmFastener(S,x*1.25,.055,-.15,'x',.008);
  }
  vmBevel(S,.103,.134,.034,0,.028,-.42,d,{...VM_POLYMER,bevel:.008});
  for(let i=0;i<5;i++)vmBevel(S,.105,.009,.038,0,-.02+i*.023,-.422,VM_COL.gloveD,{...VM_POLYMER,bevel:.002});
  const mag=new Soup();vmBevel(mag,.034,.243,.045,0,-.105,0,d,{...VM_POLYMER,bevel:.004});
  for(const x of [-.019,.019])for(let j=0;j<5;j++)vmBevel(mag,.004,.033,.027,x,-.018-j*.042,0,VM_COL.gloveD,{...VM_POLYMER,bevel:.001});
  vmBevel(mag,.041,.014,.053,0,-.23,0,VM_COL.steel,{bevel:.003});
  const bolt=new Soup();vmBevel(bolt,.065,.014,.025,0,0,0,VM_COL.edge,{bevel:.003});vmBevel(bolt,.016,.023,.032,-.043,0,0,d,{bevel:.004});
  const parts=vmStandardParts(mag,[0,-.071,.103],[.003,-.025,.237],[.024,-.117,-.121],bolt,[0,.098,.15]);
  return {fixed:S,parts,muzzle:[0,.076,.39]};
}
function buildG28Model() {
  const S=new Soup(),tan=C(0x938462),d=VM_COL.dark;
  vmSide(S,[[-.2,.111],[.25,.111],[.265,.066],[.23,.005],[-.16,.005],[-.2,.039]],.086,tan,{bevel:.005});
  S.cyl(.036,.35,0,.084,.011,tan,{...VM_METAL,n:20,r:[HPI,0,0]});
  vmSide(S,[[-.16,.008],[.19,.008],[.18,-.083],[.075,-.087],[.03,-.035],[-.12,-.023]],.075,VM_COL.tanD,{bevel:.004});
  vmBevel(S,.006,.033,.107,.047,.07,.085,d,{bevel:.003});
  vmBevel(S,.008,.008,.12,.049,.045,.085,VM_COL.edge,{bevel:.002});
  vmSlottedHandguard(S,.24,.665,.086,.086,.075,tan,8);
  for(const x of [-.048,.048]) {
    vmBevel(S,.015,.047,.205,x,.049,.355,VM_COL.tanD,{...VM_POLYMER,bevel:.006});
    for(let i=0;i<6;i++)vmBevel(S,.018,.052,.01,x,.049,.264+i*.035,tan,{...VM_POLYMER,bevel:.002});
    for(const z of [-.15,.02,.19,.60])vmFastener(S,x,.035,z);
  }
  vmRail(S,-.19,.67,.131,.056,tan);
  S.cyl(.013,.51,0,.082,.583,VM_COL.steel,{...VM_STEEL,n:20,r:[HPI,0,0]});
  vmTube(S,.034,.013,.205,0,.082,.853,VM_COL.tanD,{n:24});
  for(const z of [.763,.79,.934])vmTube(S,.036,.014,.012,0,.082,z,tan,{n:24});
  vmOptic(S,WEAPONS.g28.sightY,-.163,.365,tan);
  vmPistolGrip(S,-.093,-.048,VM_COL.tanD);vmGuard(S,-.05,.063,-.071);
  vmTube(S,.027,.014,.165,0,.059,-.27,d,{n:20});
  vmSide(S,[[-.28,.093],[-.49,.093],[-.53,.06],[-.51,-.09],[-.44,-.067],[-.35,-.013],[-.28,.001]],.07,tan,{...VM_POLYMER,bevel:.006});
  vmBevel(S,.09,.052,.176,0,.104,-.396,tan,{...VM_POLYMER,bevel:.01});
  vmBevel(S,.084,.189,.025,0,.003,-.534,d,{...VM_POLYMER,bevel:.007});
  for(const x of [-.046,.046])for(const z of [-.34,-.47])vmFastener(S,x,.019,z,'x',.012);
  vmBevel(S,.038,.133,.047,0,-.063,.419,VM_COL.tanD,{...VM_POLYMER,bevel:.007});
  for(let i=0;i<6;i++)vmBevel(S,.042,.006,.052,0,-.018-i*.019,.419,tan,{...VM_POLYMER,bevel:.002});
  vmFoldedBipod(S,.46);
  const mag=new Soup();vmBevel(mag,.055,.143,.092,0,-.061,0,C(0x747d71),{...VM_POLYMER,bevel:.004});
  for(const x of [-.03,.03])for(let i=0;i<3;i++)vmBevel(mag,.003,.025,.068,x,-.023-i*.038,0,VM_COL.tanD,{bevel:.001});
  for(const z of [-.031,.031])vmBevel(mag,.058,.135,.004,0,-.062,z,VM_COL.tanD,{bevel:.001});
  vmBevel(mag,.063,.014,.101,0,-.139,0,tan,{bevel:.003});
  const bolt=new Soup();vmBevel(bolt,.104,.012,.024,0,0,0,d,{bevel:.003});
  const parts=vmStandardParts(mag,[0,-.075,.116],[.006,-.034,.39],[.027,-.118,-.12],bolt,[0,.11,-.173]);
  return {fixed:S,parts,muzzle:[0,.082,.96]};
}
function buildBeretta1301Model() {
  const S=new Soup(),tan=C(0xaa9067),d=VM_COL.dark;
  vmSide(S,[[-.19,.092],[-.11,.121],[.17,.112],[.205,.072],[.19,.034],[-.15,.031],[-.19,.04]],.071,tan,{bevel:.006});
  // Two lower lips bound a real underside loading port.
  for(const x of [-.028,.028])vmBevel(S,.012,.062,.163,x,.012,.016,VM_COL.tanD,{bevel:.004});
  for(const z of [-.072,.104])vmBevel(S,.067,.046,.018,0,.01,z,tan,{bevel:.003});
  vmBevel(S,.005,.041,.128,.04,.063,.079,d,{bevel:.004});
  vmBevel(S,.006,.009,.144,.043,.087,.07,VM_COL.edge,{bevel:.002});
  vmBevel(S,.004,.011,.125,.039,.051,-.064,d,{bevel:.002});
  vmRail(S,-.135,.177,.129,.043,d);
  vmTube(S,.021,.012,.61,0,.077,.495,VM_COL.tanD,{n:24});
  vmTube(S,.023,.013,.02,0,.077,.802,VM_COL.steel,{n:24});
  S.cyl(.024,.576,0,.012,.495,d,{...VM_POLYMER,n:20,r:[HPI,0,0]});
  for(const z of [.739,.77])vmTube(S,.027,.023,.012,0,.012,z,VM_COL.steel);
  for(const x of [-.037,.037]) {
    vmSide(S,[[.205,.065],[.635,.065],[.644,-.02],[.24,-.031],[.205,-.005]],.014,tan,{bevel:.004,p:[x,0,0]});
    for(let i=0;i<10;i++)vmBevel(S,.004,.038,.014,x*1.23,-.004,.26+i*.031,VM_COL.tanD,{...VM_POLYMER,bevel:.003});
  }
  for(const z of [.225,.631])vmBevel(S,.075,.037,.022,0,-.022,z,tan,{...VM_POLYMER,bevel:.005});
  for(const x of [-.038,.038])vmBevel(S,.012,.012,.08,x,.047,.581,d,{bevel:.002});
  vmBevel(S,.07,.09,.022,0,.041,.697,VM_COL.dark,{bevel:.005});
  vmTube(S,.026,.021,.024,0,.077,.697,VM_COL.tanD);
  vmBevel(S,.035,.055,.043,0,.116,.753,tan,{bevel:.005});
  vmIronSights(S,WEAPONS.beretta1301.sightY,-.134,.753);
  vmPistolGrip(S,-.178,-.054,d);vmGuard(S,-.139,-.025,-.071);
  vmBevel(S,.079,.089,.035,0,.04,-.226,VM_COL.steel,{bevel:.005});
  S.cyl(.019,.094,0,.046,-.229,d,{...VM_POLYMER,n:18});
  // Chisel folding stock: separate cheek rest, diagonal strut and open triangular interior.
  vmBevel(S,.047,.025,.247,0,.045,-.375,d,{bevel:.004});
  vmRod(S,[0,.039,-.294],[0,-.098,-.494],.015,VM_COL.steel);
  vmBevel(S,.075,.033,.18,0,.087,-.387,VM_COL.dark,{...VM_POLYMER,bevel:.008});
  vmBevel(S,.063,.196,.028,0,-.022,-.514,VM_COL.rubber,{...VM_POLYMER,bevel:.008});
  for(const x of [-.033,.033])for(const z of [-.281,-.464])vmFastener(S,x,.042,z,'x',.009);
  const bolt=new Soup();vmBevel(bolt,.013,.03,.11,0,0,0,VM_COL.steel,{bevel:.003});
  vmRod(bolt,[0,-.003,.02],[.038,-.003,.02],.007,VM_COL.edge);bolt.sph(.014,.041,-.003,.02,d,{w:14,h:8,l:L_PLAIN,rough:.72});
  const shell=new Soup();shell.cyl(.013,.054,0,0,0,C(0xa4392d),{l:L_PLAIN,rough:.56,n:16,r:[HPI,0,0]});shell.cyl(.014,.012,0,0,-.032,C(0xbaa56b),{...VM_STEEL,n:16,r:[HPI,0,0]});
  const parts={bolt:vmPart(bolt,[.034,.063,.069]),handL:vmPart(vmGlovedHand(true),[.004,-.061,.43]),handR:vmPart(vmGlovedHand(),[.025,-.123,-.199],[.22,0,0]),shell:vmPart(shell,[0,-.035,.023],[0,0,0],false)};
  return {fixed:S,parts,muzzle:[0,.077,.818]};
}

function buildEvolysModel() {
  const S=new Soup(),tan=C(0xb1a080),d=VM_COL.dark;
  vmSide(S,[[-.235,.139],[.27,.139],[.29,.095],[.26,-.065],[-.2,-.065],[-.235,-.03]],.1,tan,{bevel:.006});
  vmSide(S,[[-.19,-.059],[.115,-.059],[.09,-.115],[-.1,-.1]],.087,d,{...VM_POLYMER,bevel:.006});
  vmPistolGrip(S,-.125,-.103,d);vmGuard(S,-.08,.025,-.121,.034);
  vmRail(S,-.23,.65,.154,.061,tan);
  // Triangular windows in the EVOLYS heat shield; every diagonal bounds an actual gap.
  for(const x of [-.05,.05]) {
    for(const y of [.026,.079,.137])vmBevel(S,.015,.015,.37,x,y,.461,tan,{bevel:.003});
    for(let i=0;i<7;i++) {
      const z=.28+i*.055;
      vmRod(S,[x,.085,z],[x,.13,z+.027],.008,tan,VM_METAL);
      vmRod(S,[x,.13,z+.027],[x,.085,z+.053],.008,tan,VM_METAL);
      vmBevel(S,.015,.044,.011,x,.048,z,tan,{bevel:.002});
    }
    vmBevel(S,.019,.054,.215,x*1.1,.015,.441,d,{...VM_POLYMER,bevel:.006});
    for(let i=0;i<5;i++)vmBevel(S,.005,.039,.025,x*1.32,.014,.365+i*.038,VM_COL.gloveD,{...VM_POLYMER,bevel:.002});
    for(const z of [-.204,.176,.263,.61])vmFastener(S,x*1.1,.113,z,'x',.009);
  }
  S.cyl(.015,.55,0,.08,.46,VM_COL.steel,{...VM_STEEL,n:20,r:[HPI,0,0]});
  vmBevel(S,.074,.083,.048,0,.055,.68,VM_COL.edge,{bevel:.011});
  vmTube(S,.024,.011,.079,0,.08,.772,VM_COL.steel,{n:24});
  for(const z of [.734,.752])vmTube(S,.027,.011,.008,0,.08,z,VM_COL.dark);
  vmIronSights(S,WEAPONS.evolys.sightY,-.2,.619);
  vmBevel(S,.006,.018,.23,-.057,.036,-.047,d,{bevel:.002});
  vmBevel(S,.012,.013,.18,-.061,.08,.005,VM_COL.edge,{bevel:.002});
  vmBevel(S,.104,.117,.023,0,.04,-.253,VM_COL.steel,{bevel:.005});
  vmTube(S,.026,.014,.17,0,.057,-.335,d);
  vmBevel(S,.082,.063,.217,0,.084,-.405,d,{...VM_POLYMER,bevel:.01});
  for(const x of [-.029,.029])vmRod(S,[x,.049,-.326],[x,-.099,-.537],.012,VM_COL.steel);
  vmBevel(S,.086,.177,.033,0,-.004,-.544,VM_COL.rubber,{...VM_POLYMER,bevel:.008});
  for(const x of [-.04,.04])vmFastener(S,x,-.035,-.513,'x',.011);
  vmFoldedBipod(S,.457);
  // The lateral feed aperture sits below the uninterrupted top rail.
  vmBevel(S,.009,.087,.178,.056,.056,.03,VM_COL.dark,{bevel:.004});
  for(const z of [-.061,.126])vmBevel(S,.033,.094,.013,.067,.057,z,VM_COL.steel,{bevel:.003});
  const cover=new Soup();vmBevel(cover,.023,.106,.204,.014,-.052,0,d,{...VM_POLYMER,bevel:.006});
  vmSide(cover,[[-.09,-.085],[.09,-.085],[.09,-.037],[.045,-.031],[-.07,-.061]],.008,VM_COL.body,{p:[.029,0,0],bevel:.002});
  for(const z of [-.085,.085])vmFastener(cover,.03,-.034,z,'x',.006);
  const box=new Soup();vmBevel(box,.129,.171,.181,0,-.075,0,VM_COL.gloveD,{l:L_PLAIN,rough:.95,bevel:.012});
  vmBevel(box,.137,.025,.188,0,.016,0,d,{bevel:.004});
  for(const x of [-.066,.066])vmBevel(box,.008,.142,.016,x,-.078,0,VM_COL.tanD,{l:L_CLOTH,rough:.96,bevel:.002});
  vmBevel(box,.113,.009,.167,0,-.162,0,d,{bevel:.004});
  const belt=new Soup();
  for(let i=0;i<7;i++) {
    const x=.003+i*.016,y=-i*i*.0015;
    belt.cyl(.0065,.049,x,y,0,C(0xb9a36e),{...VM_STEEL,n:12,r:[HPI,0,0]});
    belt.cone(.0065,.016,x,y,.032,C(0x9a7650),{...VM_STEEL,n:12,r:[HPI,0,0]});
    vmBevel(belt,.019,.007,.012,x,y,-.004,d,{bevel:.002});
  }
  const bolt=new Soup();vmRod(bolt,[0,0,0],[-.038,0,0],.007,VM_COL.edge);vmBevel(bolt,.031,.022,.024,-.047,0,0,d,{bevel:.004});
  const parts={ammoBox:vmPart(box,[.094,-.059,.045]),spareAmmoBox:vmPart(box,[.094,-.059,.045],[0,0,0],false),
    feedCover:vmPart(cover,[.058,.116,.032]),belt:vmPart(belt,[.058,.041,.042]),bolt:vmPart(bolt,[-.053,.081,.07]),
    handL:vmPart(vmGlovedHand(true),[.004,-.059,.445]),handR:vmPart(vmGlovedHand(),[.028,-.171,-.151],[.22,0,0])};
  return {fixed:S,parts,muzzle:[0,.08,.818]};
}
function buildMRADModel() {
  const S=new Soup(),tan=C(0xa18c66),d=VM_COL.dark;
  vmSide(S,[[-.24,.125],[.29,.125],[.307,.073],[.245,-.055],[.07,-.069],[.02,-.019],[-.24,.005]],.085,tan,{bevel:.005});
  // Ejection-port surround and bolt handle remain distinct from the broad receiver side.
  vmBevel(S,.007,.034,.12,.047,.079,-.055,d,{bevel:.003});
  for(const x of [-.047,.047]) {
    for(const z of [.081,.17,.245])vmBevel(S,.005,.029,.053,x,-.024,z,VM_COL.tanD,{bevel:.004});
    for(const z of [-.204,.061,.264])vmFastener(S,x,.019,z,'x',.008);
  }
  vmSlottedHandguard(S,.289,.787,.089,.087,.077,tan,10);
  for(const x of [-.048,.048])vmBevel(S,.006,.014,.28,x,.09,.47,VM_COL.tanD,{bevel:.002});
  vmRail(S,-.225,.786,.141,.054,tan);
  S.cyl(.015,.57,0,.078,.796,tan,{...VM_STEEL,n:24,r:[HPI,0,0]});
  // Broad two-port brake with a recessed central bore.
  vmTube(S,.027,.011,.076,0,.078,1.095,VM_COL.steel,{n:24});
  for(const x of [-.029,.029])for(const z of [1.075,1.111])vmBevel(S,.008,.032,.019,x,.078,z,d,{bevel:.003});
  vmOptic(S,WEAPONS.mrad.sightY,-.17,.371,VM_COL.dark,false);
  vmPistolGrip(S,-.121,-.064,d);vmGuard(S,-.083,.036,-.083,.032);
  vmBevel(S,.09,.104,.026,0,.062,-.258,VM_COL.steel,{bevel:.006});
  S.cyl(.021,.105,.032,.06,-.263,VM_COL.tanD,{...VM_METAL,n:16});
  // Skeleton stock upper and lower beams frame three real voids.
  for(const y of [.073,-.035])vmBevel(S,.051,.025,.249,0,y,-.401,tan,{bevel:.004});
  for(const z of [-.312,-.413,-.519])vmBevel(S,.052,.117,.017,0,.022,z,tan,{bevel:.004});
  vmRod(S,[0,.065,-.308],[0,-.031,-.412],.011,tan);
  vmBevel(S,.052,.024,.122,0,-.092,-.466,tan,{bevel:.004});
  vmBevel(S,.052,.069,.018,0,-.067,-.525,tan,{bevel:.004});
  for(const z of [-.351,-.463])vmBevel(S,.016,.065,.018,0,.104,z,VM_COL.edge,{bevel:.003});
  vmBevel(S,.082,.031,.219,0,.143,-.405,d,{...VM_POLYMER,bevel:.008});
  vmBevel(S,.077,.228,.03,0,.016,-.548,VM_COL.rubber,{...VM_POLYMER,bevel:.008});
  for(const x of [-.03,.03])for(const z of [-.312,-.414,-.519])vmFastener(S,x,.024,z,'x',.01);
  vmFoldedBipod(S,.615);
  const mag=new Soup();vmBevel(mag,.064,.126,.109,0,-.052,0,d,{...VM_POLYMER,bevel:.004});
  for(const x of [-.034,.034])for(let i=0;i<3;i++)for(const z of [-.027,.027])vmBevel(mag,.004,.027,.041,x,-.017-i*.034,z,VM_COL.gloveD,{...VM_POLYMER,bevel:.002});
  vmBevel(mag,.073,.015,.118,0,-.115,0,VM_COL.steel,{bevel:.004});
  const bolt=new Soup();bolt.cyl(.018,.184,0,0,.057,VM_COL.steel,{...VM_STEEL,n:20,r:[HPI,0,0]});
  vmRod(bolt,[.015,0,-.009],[.061,-.035,-.026],.008,VM_COL.steel);bolt.sph(.019,.071,-.04,-.032,d,{w:16,h:10,l:L_PLAIN,rough:.62});
  const parts=vmStandardParts(mag,[0,-.066,.137],[.005,-.023,.491],[.025,-.131,-.146],bolt,[.018,.079,-.151]);
  return {fixed:S,parts,muzzle:[0,.078,1.14]};
}

function buildModernViewModels() {
  const factories={bren3:buildBren3Model,apc9:buildAPC9Model,g28:buildG28Model,beretta1301:buildBeretta1301Model,evolys:buildEvolysModel,mrad:buildMRADModel};
  for(const [id,make] of Object.entries(factories)) {
    if(!WEAPONS[id])continue;
    const model=make(),group=new THREE.Group(),parts={};
    const meshOf=soup=>{const mesh=new THREE.Mesh(soup.build(),MAT.viewmodel);mesh.frustumCulled=false;mesh.renderOrder=6;return mesh;};
    const fixed=meshOf(model.fixed);fixed.name=id+'-fixed';group.add(fixed);
    for(const [name,part] of Object.entries(model.parts)) {
      const g=new THREE.Group();g.name=id+'-'+name;g.add(meshOf(part.soup));
      g.position.fromArray(part.position);g.rotation.set(...part.rotation);g.visible=part.visible;
      g.userData.bind={position:g.position.clone(),quaternion:g.quaternion.clone(),scale:g.scale.clone(),visible:g.visible};
      group.add(g);parts[name]=g;
    }
    const muzzle=new THREE.Object3D();muzzle.name=id+'-muzzle';muzzle.position.fromArray(model.muzzle);group.add(muzzle);
    group.name=id;group.visible=false;R.cam.add(group);
    WEAPON.models[id]=group;WEAPON.muzzles[id]=muzzle;WEAPON.parts[id]=parts;
  }
}
