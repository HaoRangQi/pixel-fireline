const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);
const OUTDOOR_IDS = ['pinefall', 'quarry', 'tidal'];

function game() {
  const noop = () => {};
  const c = vm.createContext({ console, location: { hash: '' },
    document: { createElement: () => ({ getContext: () => ({
      createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop,
    }) }) },
    window: { matchMedia: () => ({ matches: false }) }, matchMedia: () => ({ matches: false }),
    INPUT: { keys: {}, use: false }, UI: { paused: false, shopOpen: false, debugOpen: false },
    syncHUD: noop, syncShop: noop, sfx: noop, hurtFlash: noop,
    clearGrenades: noop, clearDebris: noop, showcaseWeapon: noop,
    fxBlood: noop, fxTracer: noop, fxMuzzle: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(c);
  const run = code => vm.runInContext(code, c);
  run(`const vectorUniform=()=>({value:new THREE.Vector4()});
    const R={scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),renderer:{setClearColor(){}},
      mats:{comp:{uniforms:{uGrade:vectorUniform(),uLift:vectorUniform(),uBloom:vectorUniform()}},
        atmo:{uniforms:{uMistAmb:vectorUniform(),uMist:vectorUniform()}}}};`);
  for (const f of ['00-util.js','01-i18n.js', '05-data.js','08-objectives.js', '06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '25-theme.js', '26-map-data.js', '28-expansion-maps.js', '28-outdoor-maps.js', '29-environment.js', '30-world.js', '31-props.js', '32-build.js', '32-expansion-props.js', '33-snowline.js', '34-redcurtain.js', '35-greenhouse.js', '36-hydrodam.js', '37-market.js', '38-a-outdoor-props.js', '38-forest.js', '38-quarry.js', '38-coast.js', '39-vertical-routes.js', '49-modern-models.js', '49-viewmodels.js', '50-soldier.js', '51-weapon.js', '52-viewmodel-motion.js', '59-bot-tactics.js', '60-bots.js', '61-match.js', '62-debug.js']) {
    const source = path.join(ROOT, 'src', f);
    if (fs.existsSync(source)) vm.runInContext(fs.readFileSync(source, 'utf8'), c, { filename: f });
  }
  run(`MAT.world=new THREE.MeshBasicMaterial();MAT.water=new THREE.MeshBasicMaterial();MAT.backdrop=new THREE.MeshBasicMaterial();MAT.viewmodel=new THREE.MeshBasicMaterial({vertexColors:true});
    SETTINGS.respawnMode="all";shatterSoldier=()=>{};initLights();`);
  return run;
}

for (const id of OUTDOOR_IDS) {
  test(`${id}: real map registers safe spawns, goals and a connected navigation graph`, () => {
    const run=game();run(`initWorld('${id}');`);
    assert.equal(run('MAP.id'),id,'the requested map exists rather than falling back to harbor');
    assert.equal(run('MAP.half'),28);assert.equal(run('MAP.wallIn'),27.3);
    assert.equal(run('MAP.navOrphans.length'),0);
    assert.ok(run('MAP.navNodes.length>=80'));
    const bad=run(`(()=>{const bad=[],start=[MAP.playerSpawn.x,MAP.playerSpawn.z],goals=[start,...MAP.spawns.atk,...MAP.spawns.def,...Object.values(MAP.sites).map(s=>[s.x,s.z]),...Object.values(MAP.tactics.defendPosts).flat(),...Object.values(MAP.tactics.attackCover).flat(),...Object.values(MAP.tactics.attackStage).flat(),...MAP.tactics.attackLanes.flat()];for(const p of goals){if(botBlocked(...p,GAME.radius))bad.push({p,why:'blocked'});const route=navFindPath(...start,...p);if(!route||!navClear(...start,route[0].x,route[0].z,0.3)||!navClear(route.at(-1).x,route.at(-1).z,...p,0.3))bad.push({p,why:'unreachable'});}return bad;})()`);
    assert.equal(bad.length,0,JSON.stringify(bad));
    assert.equal(run('MAP.spawns.atk.length'),12);assert.equal(run('MAP.spawns.def.length'),12);
    assert.equal(run('MAP.spawns.atk.some(a=>MAP.spawns.def.some(b=>losClear(a[0],1.62,a[1],b[0],1.62,b[1])))'),false,'no direct spawn sniping');
    run(`SETTINGS.mapId='${id}';SETTINGS.mode='bomb';SETTINGS.defSize=12;SETTINGS.atkSize=12;startMatch();`);
    assert.equal(run('BOTS.length'),23);
    assert.ok(run('BOTS.every(b=>!botBlocked(b.x,b.z,GAME.radius))'));
    assert.ok(run('BOTS.every(b=>Math.hypot(b.x-PLAYER.x,b.z-PLAYER.z)>=0.85)'));
    assert.ok(run('BOTS.every((a,i)=>BOTS.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.z-b.z)>=0.85))'));
  });

  test(`${id}: three C4 attack lanes reach either site and defenders can retake`, () => {
    const run=game();run(`initWorld('${id}');`);assert.equal(run('MAP.id'),id);
    run(`SETTINGS.mapId='${id}';SETTINGS.mode='bomb';SETTINGS.defSize=1;SETTINGS.atkSize=1;startMatch();`);
    for(const site of ['A','B'])for(const lane of [-1,0,1]) {
      const result=run(`(()=>{startRound();const b=BOTS[0],sp=MAP.spawns.atk[${lane+1}];b.x=sp[0];b.z=sp[1];b.site='${site}';b.lane=${lane};b.routeI=0;b.bombCarrier=true;b.plantT=0;b.path=null;b.pathTarget=null;b.pathT=0;BOMB.state='carried';BOMB.carrier=b;MATCH.phase='live';let elapsed=0;while(BOMB.state==='carried'&&elapsed<80){botAttack(b,0.05);elapsed+=0.05;}return{state:BOMB.state,site:BOMB.site,x:b.x,z:b.z,elapsed,routeI:b.routeI};})()`);
      assert.equal(result.state,'planted',JSON.stringify({site,lane,...result}));assert.equal(result.site,site);
    }
    run('SETTINGS.defSize=2;startMatch();');
    for(const site of ['A','B']) {
      const result=run(`(()=>{startRound();MATCH.phase='live';PLAYER.alive=false;const b=BOTS.find(b=>b.team==='def'),s=MAP.sites.${site},other=MAP.sites.${site==='A'?'B':'A'};b.x=other.x;b.z=other.z;b.path=null;b.pathTarget=null;b.pathT=0;b.defuseT=0;BOMB.state='planted';BOMB.carrier=null;BOMB.site='${site}';BOMB.x=s.x;BOMB.z=s.z;BOMB.timer=40;let elapsed=0;while(BOMB.state==='planted'&&elapsed<40){botDefend(b,0.05);elapsed+=0.05;}return{state:BOMB.state,elapsed,x:b.x,z:b.z};})()`);
      assert.equal(result.state,'defused',JSON.stringify({site,...result}));
    }
  });

  test(`${id}: entrances are visible walkable openings and all geometry is finite`, () => {
    const run=game();run(`initWorld('${id}');`);assert.equal(run('MAP.id'),id);
    assert.ok(run('MAP.portals.length>=6'));
    const bad=run(`(()=>{MAP.group.updateMatrixWorld(true);const bad=[];for(const p of MAP.portals){if(p.width<2.4||!navClear(...p.from,...p.to,0.36))bad.push({id:p.id,why:'blocked'});for(const [a,b]of[[p.from,p.to],[p.to,p.from]])for(const offset of[-1,0,1])for(const y of[0.45,1.62]){const alongX=Math.abs(a[0]-b[0])>0.1,ox=alongX?0:offset,oz=alongX?offset:0,origin=new THREE.Vector3(a[0]+ox,y,a[1]+oz),target=new THREE.Vector3(b[0]+ox,y,b[1]+oz),dir=target.sub(origin);if(new THREE.Raycaster(origin,dir.clone().normalize(),0.01,dir.length()).intersectObjects(MAP.chunks.map(c=>c.mesh).filter(Boolean),false).length)bad.push({id:p.id,why:'mesh',offset,y});}}return bad;})()`);
    assert.equal(bad.length,0,JSON.stringify(bad));
    const geometry=run(`(()=>{let triangles=0,meshes=0,bad=0;MAP.group.traverse(n=>{if(!n.isMesh)return;meshes++;const g=n.geometry,p=g.attributes.position.array;triangles+=g.index?g.index.count/3:p.length/9;if(!Array.from(p).every(Number.isFinite))bad++;if(g.attributes.aSurf){const s=g.attributes.aSurf.array;for(let i=0;i<s.length;i+=4)if(s[i]<0||s[i]>14||s[i+1]<=0||s[i+1]>1)bad++;for(let i=0;i<p.length;i+=9){const a=new THREE.Vector3(p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]),b=new THREE.Vector3(p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]);if(a.cross(b).lengthSq()<1e-14)bad++;}}});return{triangles,meshes,bad};})()`);
    assert.equal(geometry.bad,0,JSON.stringify(geometry));assert.ok(geometry.triangles<90000,JSON.stringify(geometry));
    assert.ok(run('MAP.assets.length>=12'));assert.ok(run('MAP.assets.every(a=>a.triangles>0)'));
  });
}

const SIGHTLINES={pinefall:[[-24,-16,-24,16],[6,-15,6,17]],quarry:[[10,-15,10,18],[-26,-16,-26,16]],tidal:[[6,-16,6,10],[-25,-16,-25,16]]};
for(const [id,lines]of Object.entries(SIGHTLINES))test(`${id}: main sniper lines are 20–40m with short lateral escapes`,()=>{
  const run=game();run(`initWorld('${id}');`);assert.equal(run('MAP.id'),id);
  for(const [ax,az,bx,bz]of lines){const distance=Math.hypot(bx-ax,bz-az);assert.ok(distance>=20&&distance<=40);assert.equal(run(`losClear(${ax},1.62,${az},${bx},1.62,${bz})`),true,JSON.stringify({ax,az,bx,bz}));assert.equal(run(`navClear(${ax},${az},${bx},${bz},0.36)`),true);}
  assert.ok(run('MAP.navEdges.some(([i,j,d])=>d>=8&&d<=13.5&&Math.abs(MAP.navNodes[i].x-MAP.navNodes[j].x)>6)'));
});

test('outdoor map switching releases owned surfaces and geometry exactly once',()=>{
  const run=game();run('let made=0,released=0,geometriesMade=0,geometriesReleased=0;const shared=MAT.world;');
  for(const id of [...OUTDOOR_IDS,'harbor']){run(`initWorld('${id}');`);assert.equal(run('MAP.id'),id);assert.equal(run('R.scene.children.filter(n=>n.userData.mapId).length'),1);assert.equal(run('MAT.world===shared'),true);if(id!=='harbor')run(`{for(const m of MAP.ownedMaterials){made++;m.addEventListener('dispose',()=>released++);}const gs=new Set();MAP.group.traverse(n=>{if(n.isMesh)gs.add(n.geometry);});for(const g of gs){geometriesMade++;g.addEventListener('dispose',()=>geometriesReleased++);}}`);}
  assert.ok(run('made>=2'),'creek and coast water are owned surfaces');assert.equal(run('released'),run('made'));assert.equal(run('geometriesReleased'),run('geometriesMade'));
});

test('outdoor catalog appends to the eight existing IDs and persists all three selections',()=>{
  const run=game();
  assert.deepEqual(Array.from(run('Object.keys(MAPS)')),['harbor','saltcity','railyard','snowline','redcurtain','greenhouse','hydrodam','market',...OUTDOOR_IDS]);
  for(const id of OUTDOOR_IDS)assert.equal(run(`normalizeSettings({mapId:'${id}'}).mapId`),id);
});

test('forest leaf geometry is visible without becoming bulletproof cover',()=>{
  const run=game();run("initWorld('pinefall');");
  assert.equal(run('losClear(-24,5,-12.7,-18,5,-12.7)'),true,'the crown has no enclosing collision box');
  assert.equal(run('losClear(-24,1.62,-14,-18,1.62,-14)'),false,'the trunk remains solid');
  assert.ok(run(`(()=>{MAP.group.updateMatrixWorld(true);return new THREE.Raycaster(new THREE.Vector3(-24,5,-12.7),new THREE.Vector3(1,0,0),0.01,6).intersectObjects(MAP.chunks.map(c=>c.mesh).filter(Boolean),false).length;})()`)>0,'the tested ray crosses rendered needles');
});

for(const [id,from,to]of [['pinefall',[-26,1.62,3],[-38,-1.15,5]],['quarry',[26,1.62,13],[43,-7,16]],['tidal',[-26,1.62,4],[-44,-2.2,5]]])test(`${id}: a reachable eye-level viewpoint sees the real terrain drop`,()=>{
  const run=game();run(`initWorld('${id}');`);assert.equal(run(`botBlocked(${from[0]},${from[2]},GAME.radius)`),false);
  const hit=run(`(()=>{MAP.group.updateMatrixWorld(true);const a=new THREE.Vector3(${from}),b=new THREE.Vector3(${to}),d=b.sub(a),meshes=[];MAP.group.traverse(n=>{if(n.isMesh&&n!==LT.sky)meshes.push(n);});const hit=new THREE.Raycaster(a,d.clone().normalize(),.01,d.length()+.2).intersectObjects(meshes,false)[0];return hit?{kind:hit.object.userData.kind||hit.object.name,y:hit.point.y}:null;})()`);
  assert.ok(hit&&hit.y<-.5,JSON.stringify(hit));
});

for(const [id,from,to]of [['pinefall',[6,2],[16,2]],['quarry',[10,-5],[19,-5]],['tidal',[6,-6],[16,-6]]])test(`${id}: a short flank leads out of its main firing lane`,()=>{
  const run=game();run(`initWorld('${id}');`);const distance=Math.hypot(to[0]-from[0],to[1]-from[1]);assert.ok(distance>=8&&distance<=15);assert.equal(run(`navClear(${from},${to},.4)`),true);
});

for(const id of OUTDOOR_IDS)for(const respawned of [false,true])test(`${id}: recovered C4 can be planted ${respawned?'after respawn':'by its live carrier'}`,()=>{
  const run=game();run(`SETTINGS.mapId='${id}';SETTINGS.mode='bomb';SETTINGS.defSize=1;SETTINGS.atkSize=1;startMatch();`);
  for(const site of ['A','B']){
    run(`startRound();MATCH.phase='live';var retriever=BOTS[0],dropSite=MAP.sites.${site};retriever.site='${site}';retriever.lane=${site==='A'?-1:1};retriever.routeI=0;retriever.x=dropSite.x;retriever.z=dropSite.z;`);
    if(respawned){run('damageBot(retriever,999,PLAYER,false,"m4",retriever.x,1,retriever.z);updateRespawns(GAME.respawnDelay+.1);');assert.equal(run('retriever.alive'),true);}else run('bombDropAt(retriever.x,retriever.z,retriever);');
    assert.equal(run('BOMB.state'),'dropped');
    const result=run(`(()=>{let elapsed=0;while(BOMB.state==='dropped'&&elapsed<60){botAttack(retriever,.05);elapsed+=.05;}const picked=BOMB.state==='carried'&&BOMB.carrier===retriever;botAttack(retriever,.05);const started=retriever.plantT>0;while(BOMB.state==='carried'&&elapsed<70){botAttack(retriever,.05);elapsed+=.05;}return{picked,started,state:BOMB.state,site:BOMB.site,elapsed};})()`);
    assert.equal(result.picked,true,JSON.stringify(result));assert.equal(result.started,true,JSON.stringify(result));assert.equal(result.state,'planted',JSON.stringify(result));assert.equal(result.site,site);
  }
});

module.exports={game};
