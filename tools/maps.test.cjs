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
const ORIGINAL_MAP_IDS = ['harbor', 'saltcity', 'railyard'];
const EXPANSION_MAP_IDS = ['snowline', 'redcurtain', 'greenhouse', 'hydrodam', 'market'];
const EXPECTED_MAP_IDS = [...ORIGINAL_MAP_IDS, ...EXPANSION_MAP_IDS];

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
  for (const f of ['00-util.js','01-i18n.js', '05-data.js','08-objectives.js', '06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '25-theme.js', '26-map-data.js', '28-expansion-maps.js', '29-environment.js', '30-world.js', '31-props.js', '32-build.js', '32-expansion-props.js', '33-snowline.js', '34-redcurtain.js', '35-greenhouse.js', '36-hydrodam.js', '37-market.js', '39-vertical-routes.js', '49-modern-models.js', '49-viewmodels.js', '50-soldier.js', '51-weapon.js', '52-viewmodel-motion.js', '59-bot-tactics.js', '60-bots.js', '61-match.js', '62-debug.js']) {
    const source = path.join(ROOT, 'src', f);
    if (fs.existsSync(source)) vm.runInContext(fs.readFileSync(source, 'utf8'), c, { filename: f });
  }
  run(`MAT.world=new THREE.MeshBasicMaterial();MAT.water=new THREE.MeshBasicMaterial();MAT.backdrop=new THREE.MeshBasicMaterial();MAT.viewmodel=new THREE.MeshBasicMaterial({vertexColors:true});
    SETTINGS.respawnMode="all";shatterSoldier=()=>{};initLights();`);
  return run;
}

test('snowline has an independent scene with safe tactical goals and no orphan navigation', () => {
  const run = game(); run("initWorld('snowline');");
  assert.equal(run('MAP.id'), 'snowline');
  assert.equal(run('MAP.half'), 28);
  assert.equal(run('MAP.wallIn'), 27.3);
  assert.equal(run('MAP.navOrphans.length'), 0);
  assert.equal(run('Object.values(MAP.sites).some(s=>botBlocked(s.x,s.z,GAME.radius))'), false);
  assert.ok(run("['atk','def'].every(team=>MAP.spawns[team].length===12)"));
  assert.equal(run('typeof MAP.descriptor.backdrop'), 'function');
  assert.equal(run('MAP.backdrop.userData.kind'), 'snowline-mountains');
});

test('snowline radome collision follows the round plinth and leaves diagonal approaches open', () => {
  const run=game();run("initWorld('snowline');");
  assert.equal(run('botBlocked(4.3,3.3,GAME.radius)'), false, 'outside the circular base');
  assert.equal(run('botBlocked(0,3.3,GAME.radius)'), true, 'inside the circular base');
});

test('market arcades retain a 2.4m clear walking strip between shop walls and columns', () => {
  const run=game();run("initWorld('market');");
  assert.equal(run('navClear(-7.5,-17,-7.5,-5,1.2)'),true);
  assert.equal(run('navClear(7.5,-17,7.5,-4,1.2)'),true);
  assert.equal(run('navClear(8.1,2,8.1,18,1.2)'),true);
});

test('hydrodam west playable edge exposes the spillway below its guardrail', () => {
  const run=game();run("initWorld('hydrodam');");
  assert.equal(run('botBlocked(-26,16,GAME.radius)'),false);
  assert.equal(run('losClear(-26,1.62,16,-40,-5,-14)'),true,'low edge does not seal the view');
  const hit=run(`(()=>{MAP.group.updateMatrixWorld(true);const a=new THREE.Vector3(-26,1.62,16),b=new THREE.Vector3(-40,-5,-14),d=b.sub(a);const meshes=[];MAP.group.traverse(n=>{if(n.isMesh&&n!==LT.sky)meshes.push(n);});const hit=new THREE.Raycaster(a,d.clone().normalize(),0.01,70).intersectObjects(meshes,false)[0];return hit?{kind:hit.object.userData.kind||hit.object.name,y:hit.point.y}:null;})()`);
  assert.ok(hit&&hit.kind==='hydrodam-reservoir-ridge'&&hit.y<0,JSON.stringify(hit));
});

test('botanical and street planters block their solid bases while foliage leaves bullets clear', () => {
  const run=game();
  for(const [id,x,z,width,solidY]of [['greenhouse',0,-1,5.9,0.6],['market',0,-6,2.6,0.6],['market',0,13.5,2.6,0.6]]) {
    run(`initWorld('${id}');`);
    assert.equal(run(`losClear(${x-width},1.62,${z},${x+width},1.62,${z})`),true,`${id} eye-height foliage is not a solid box`);
    assert.equal(run(`losClear(${x-width},${solidY},${z},${x+width},${solidY},${z})`),false,`${id} solid planter still blocks bullets`);
  }
  run("initWorld('greenhouse');");
  assert.equal(run('losClear(-19.5,1.62,-0.5,-23.4,1.62,-0.5)'),true,'hydroponic leaves do not become invisible hard cover');
});

test('one map catalog preserves the three original maps and registers every completed expansion', () => {
  const run = game();
  assert.equal(run('typeof MAPS'), 'object', 'the map catalog is available');
  assert.deepEqual(Array.from(run('Object.keys(MAPS)')), EXPECTED_MAP_IDS);
  assert.deepEqual(Array.from(run('Object.keys(MAPS).slice(0,3)')), ORIGINAL_MAP_IDS);
  assert.equal(run('SETTINGS_DEFAULT.mapId'), 'harbor');
  assert.equal(run('normalizeSettings({sens:1.2}).mapId'), 'harbor');
  assert.equal(run('normalizeSettings({mapId:"missing"}).mapId'), 'harbor');
  for (const id of EXPECTED_MAP_IDS) {
    assert.equal(run(`normalizeSettings({mapId:'${id}'}).mapId`), id);
    assert.equal(run(`MAPS.${id}.id`), id);
    assert.equal(run(`typeof MAPS.${id}.build`), 'function');
    assert.equal(run(`typeof MAPS.${id}.backdrop`), 'function');
  }
  assert.equal(run('new Set(Object.values(MAPS).map(m=>m.name)).size'), EXPECTED_MAP_IDS.length);
});

test('saltcity stone arches render outward on both lane approaches', () => {
  const run = game();
  const normals = run(`(()=>{
    initChunks();saltArch(0,0);const s=cs(0,0),out=[];
    for(let i=0;i<s.P.length;i+=3)if(Math.abs(Math.abs(s.P[i+2])-0.46)<0.0001)out.push(s.P[i+2]*s.N[i+2]);
    return out;
  })()`);
  assert.ok(normals.length > 0);
  assert.ok(normals.every(n => n > 0), 'the curved stonework is visible from either side');
});

for (const id of Array.from(game()('Object.keys(MAPS)'))) {
  test(`${id}: real geometry has safe 12-player spawns, connected navigation and reachable tactical points`, () => {
    const run = game(); run(`initWorld('${id}');`);
    assert.equal(run('MAP.id'), id);
    assert.ok(run('MAP.colliders.length >= 20'), 'map contains actual blocking geometry');
    assert.ok(run('MAP.navNodes.length >= 40'), 'map has a usable navigation graph');
    assert.equal(run('MAP.navOrphans.length'), 0, 'all navigation nodes are connected');
    assert.ok(run('MAP.navEdges.every(([i,j])=>navClear(MAP.navNodes[i].x,MAP.navNodes[i].z,MAP.navNodes[j].x,MAP.navNodes[j].z,0.36))'));
    const result = run(`(()=>{
      const bad=[];const start=[MAP.playerSpawn.x,MAP.playerSpawn.z];
      const goals=[...MAP.spawns.atk,...MAP.spawns.def,...Object.values(MAP.sites).map(s=>[s.x,s.z]),
        ...Object.values(MAP.tactics.defendPosts).flat(),...Object.values(MAP.tactics.attackCover).flat(),
        ...Object.values(MAP.tactics.attackStage).flat(),...MAP.tactics.attackLanes.flat()];
      for(const p of [start,...goals]){
        if(Math.abs(p[0])>MAP.wallIn-GAME.radius||Math.abs(p[1])>MAP.wallIn-GAME.radius||botBlocked(...p,GAME.radius))bad.push({point:p,reason:'blocked'});
        const route=navFindPath(...start,...p);
        if(!route||!navClear(...start,route[0].x,route[0].z,0.3)||!navClear(route.at(-1).x,route.at(-1).z,...p,0.3))bad.push({point:p,reason:'unreachable'});
      }
      return bad;
    })()`);
    assert.equal(result.length, 0, JSON.stringify(result));
    assert.equal(run('MAP.spawns.atk.length'), 12);
    assert.equal(run('MAP.spawns.def.length'), 12);
    run(`SETTINGS.mapId='${id}';SETTINGS.defSize=12;SETTINGS.atkSize=12;startMatch();`);
    assert.equal(run('BOTS.length'), 23);
    assert.equal(run('new Set(BOTS.map(b=>b.id)).size'), 23);
    assert.ok(run('BOTS.every(b=>!botBlocked(b.x,b.z,GAME.radius))'));
    assert.ok(run('BOTS.every(b=>Math.hypot(b.x-PLAYER.x,b.z-PLAYER.z)>=0.85)'));
    assert.ok(run('BOTS.every((a,i)=>BOTS.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.z-b.z)>=0.85))'));
    run('SETTINGS.defSize=1;SETTINGS.atkSize=1;startMatch();');
    assert.equal(run('BOTS.length'), 1);
    for (const site of ['A', 'B']) {
      run(`MATCH.phase='live';BOMB.state='none';setDebugMode(true);debugAction('plant','${site}');`);
      assert.equal(run('BOMB.site'), site);
      assert.equal(run('BOMB.x'), run(`MAP.sites.${site}.x`));
      assert.equal(run('BOMB.z'), run(`MAP.sites.${site}.z`));
    }
  });

  test(`${id}: a C4 carrier can traverse all three lanes and plant at either actual site`, () => {
    const run = game(); run(`initWorld('${id}');SETTINGS.mapId='${id}';SETTINGS.defSize=1;SETTINGS.atkSize=1;startMatch();`);
    for (const site of ['A', 'B']) for (const lane of [-1, 0, 1]) {
      const result = run(`(()=>{
        const b=BOTS[0],sp=MAP.spawns.atk[${lane + 1}];b.x=sp[0];b.z=sp[1];b.site='${site}';b.lane=${lane};b.routeI=0;
        b.bombCarrier=true;b.plantT=0;b.path=null;b.pathTarget=null;b.pathT=0;
        BOMB.state='carried';BOMB.carrier=b;MATCH.phase='live';
        let elapsed=0;while(BOMB.state==='carried'&&elapsed<80){botAttack(b,0.05);elapsed+=0.05;}
        return {state:BOMB.state,site:BOMB.site,x:b.x,z:b.z,routeI:b.routeI,elapsed};
      })()`);
      assert.equal(result.state, 'planted', `${site}, lane ${lane}: ${JSON.stringify(result)}`);
      assert.equal(result.site, site);
    }
  });

  for (const respawned of [false, true]) test(`${id}: dropped-C4 pickup retires entry routing (${respawned ? 'after respawn' : 'alive retriever'})`, () => {
    const run = game();
    run(`initWorld('${id}');SETTINGS.mapId='${id}';SETTINGS.defSize=1;SETTINGS.atkSize=1;startMatch();`);
    for (const site of ['A', 'B']) {
      run(`startRound();MATCH.phase='live';
        var retriever=BOTS[0],dropSite=MAP.sites.${site};
        retriever.site='${site}';retriever.lane=${site === 'A' ? -1 : 1};retriever.routeI=0;
        retriever.x=dropSite.x;retriever.z=dropSite.z;
      `);
      if (respawned) {
        run('damageBot(retriever,999,PLAYER,false,"m4",retriever.x,1,retriever.z);updateRespawns(GAME.respawnDelay+0.1);');
        assert.equal(run('retriever.alive'), true);
        assert.equal(run('retriever.routeI'), 0, 'a respawn starts a new entry route before retrieval');
      } else run('bombDropAt(retriever.x,retriever.z,retriever);');
      assert.equal(run('BOMB.state'), 'dropped');
      const result = run(`(()=>{
        let elapsed=0;while(BOMB.state==='dropped'&&elapsed<60){botAttack(retriever,0.05);elapsed+=0.05;}
        const pickedUp=BOMB.state==='carried'&&BOMB.carrier===retriever;
        botAttack(retriever,0.05);
        const plantStarted=retriever.plantT>0;
        const firstGoal=retriever.pathTarget;
        while(BOMB.state==='carried'&&elapsed<70){botAttack(retriever,0.05);elapsed+=0.05;}
        return {pickedUp,plantStarted,firstGoal,state:BOMB.state,site:BOMB.site,elapsed};
      })()`);
      const context = `${site}, respawned=${respawned}: ${JSON.stringify(result)}`;
      assert.equal(result.pickedUp, true, context);
      assert.equal(result.plantStarted, true, `retriever starts planting at the recovered site: ${context}`);
      assert.equal(result.state, 'planted', context);
      assert.equal(result.site, site);
    }
  });
}

for (const id of EXPANSION_MAP_IDS) {
  test(`${id}: a defender can retake both planted sites from the opposite room`, () => {
    const run=game();run(`initWorld('${id}');SETTINGS.mapId='${id}';SETTINGS.defSize=2;SETTINGS.atkSize=1;startMatch();`);
    for(const site of ['A','B']) {
      const result=run(`(()=>{
        startRound();MATCH.phase='live';PLAYER.alive=false;
        const b=BOTS.find(b=>b.team==='def'),s=MAP.sites.${site},other=MAP.sites.${site==='A'?'B':'A'};
        b.x=other.x;b.z=other.z;b.path=null;b.pathTarget=null;b.pathT=0;b.defuseT=0;
        BOMB.state='planted';BOMB.carrier=null;BOMB.site='${site}';BOMB.x=s.x;BOMB.z=s.z;BOMB.timer=40;
        let elapsed=0;while(BOMB.state==='planted'&&elapsed<40){botDefend(b,0.05);elapsed+=0.05;}
        return {state:BOMB.state,elapsed,x:b.x,z:b.z};
      })()`);
      assert.equal(result.state,'defused',JSON.stringify({site,...result}));
    }
  });

  test(`${id}: scene meshes are finite, nondegenerate and use explicit material layers`, () => {
    const run=game();run(`initWorld('${id}');`);
    const failures=run(`(()=>{
      const failures=[];
      for(const ch of MAP.chunks){if(!ch.mesh)continue;const g=ch.mesh.geometry,p=g.attributes.position.array,n=g.attributes.normal.array,s=g.attributes.aSurf.array;
        if(![...p,...n,...s].every(Number.isFinite))failures.push('nonfinite');
        for(let i=0;i<p.length;i+=9){const a=new THREE.Vector3(p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]),b=new THREE.Vector3(p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]);if(a.cross(b).lengthSq()<1e-14)failures.push('zero-area');}
        for(let i=0;i<s.length;i+=4)if(s[i]<0||s[i]>14||s[i+1]<=0||s[i+1]>1)failures.push('invalid-surface');
      }return failures;
    })()`);
    assert.equal(failures.length,0,JSON.stringify(failures.slice(0,10)));
  });

  test(`${id}: room entrances are wide real openings, cover blocks shots and spawns cannot shoot each other`, () => {
    const run = game(); run(`initWorld('${id}');`);
    assert.equal(run('Array.isArray(MAP.portals)'), true, 'entrance contract exists');
    assert.ok(run('MAP.portals.length>=6'));
    const bad = run(`MAP.portals.filter(p=>p.width<2.4||!navClear(...p.from,...p.to,0.36)||!losClear(p.from[0],1.62,p.from[1],p.to[0],1.62,p.to[1]))`);
    assert.equal(bad.length, 0, JSON.stringify(bad));
    const meshObstructions = run(`(()=>{
      MAP.group.updateMatrixWorld(true);const bad=[];
      for(const p of MAP.portals)for(const [a,b] of [[p.from,p.to],[p.to,p.from]])for(const offset of [-1,0,1])for(const y of [0.45,1.62]){
        const alongX=Math.abs(a[0]-b[0])>0.1,ox=alongX?0:offset,oz=alongX?offset:0;
        const origin=new THREE.Vector3(a[0]+ox,y,a[1]+oz),target=new THREE.Vector3(b[0]+ox,y,b[1]+oz),dir=target.clone().sub(origin);
        const hits=new THREE.Raycaster(origin,dir.clone().normalize(),0.01,dir.length()).intersectObjects(MAP.chunks.map(c=>c.mesh).filter(Boolean),false);
        if(hits.length)bad.push({id:p.id,offset,y});
      }return bad;
    })()`);
    assert.equal(meshObstructions.length, 0, `visible opening obstructed: ${JSON.stringify(meshObstructions)}`);
    assert.equal(run('MAP.spawns.atk.some(a=>MAP.spawns.def.some(b=>losClear(a[0],1.62,a[1],b[0],1.62,b[1])))'), false);
    assert.ok(run('MAP.colliders.some(c=>c.tag.includes("wall")&&c.y0<0.1&&c.y1>3)'));
    assert.ok(run('MAP.assets.length>=8'));
    assert.ok(run('MAP.assets.every(a=>a.triangles>0)'));
  });
}

test('map-owned materials are released once while shared materials and world-cover uniforms stay intact', () => {
  const run = game();
  assert.equal(run('MAP.ownedMaterials instanceof Set'), true, 'map owns local materials');
  run(`initWorld('snowline');const coverBefore=SH.uCover.value.clone();
    const ownedTestMat=new THREE.MeshBasicMaterial();MAP.ownedMaterials.add(ownedTestMat);
    let released=0;ownedTestMat.addEventListener('dispose',()=>released++);
    initWorld('harbor');`);
  assert.equal(run('released'), 1);
  assert.equal(run('MAP.ownedMaterials.size'), 0);
  assert.equal(run('SH.uCover.value.equals(coverBefore)'), true);
});

test('greenhouse glass exists only above standing head height and is released when leaving the map', () => {
  const run=game();run("initWorld('greenhouse');");
  assert.ok(run('MAP.ownedMaterials.size>0'));
  assert.ok(run(`MAP.group.children.filter(n=>n.name.endsWith('-roof-glass')).every(n=>n.geometry.boundingBox.min.y>=3.5)`));
  run(`const glassMaterials=[...MAP.ownedMaterials];let glassDisposed=0;for(const m of glassMaterials)m.addEventListener('dispose',()=>glassDisposed++);initWorld('redcurtain');`);
  assert.equal(run('glassDisposed'),run('glassMaterials.length'));
  assert.equal(run('MAP.ownedMaterials.size'),0);
});

test('all eight maps switch through their own backdrops and release real local materials', () => {
  const run=game();
  const kinds={snowline:'snowline-mountains',redcurtain:'redcurtain-old-city',greenhouse:'greenhouse-garden-campus',hydrodam:'hydrodam-reservoir-ridge',market:'market-rooftops'};
  run('let localCreated=0,localDisposed=0;const sharedMapMaterial=MAT.world;');
  for(const id of [...EXPECTED_MAP_IDS,'harbor']) {
    run(`initWorld('${id}');for(const m of MAP.ownedMaterials){localCreated++;m.addEventListener('dispose',()=>localDisposed++);}`);
    assert.equal(run('R.scene.children.filter(n=>n.userData.mapId).length'),1);
    assert.equal(run('MAT.world===sharedMapMaterial'),true);
    if(kinds[id])assert.equal(run('MAP.backdrop.userData.kind'),kinds[id]);
  }
  assert.equal(run('localCreated'),run('localDisposed'));
  assert.ok(run('localCreated>=3'),'glass, reservoir and wet street surfaces each have actual ownership');
});

test('map changes replace one owned scene root, dispose old geometry and retain shared lights/materials', () => {
  const run = game();
  run(`const mapIdentity=MAP;const sceneLightCount=R.scene.children.filter(n=>n.isLight).length;
    initWorld('harbor');const oldRoot=MAP.group;const oldGeometries=new Set();oldRoot.traverse(n=>{if(n.isMesh)oldGeometries.add(n.geometry);});let disposed=0;for(const g of oldGeometries)g.addEventListener('dispose',()=>disposed++);
    let ownedMaterialsDisposed=0,sharedMaterialsDisposed=0;
    for(const material of [LT.skyMat,MAP.sea.material])material.addEventListener('dispose',()=>ownedMaterialsDisposed++);
    for(const material of [MAT.world,MAT.water,MAT.backdrop,GLOW_MAT])material.addEventListener('dispose',()=>sharedMaterialsDisposed++);
    initWorld('saltcity');`);
  assert.equal(run('MAP===mapIdentity'), true);
  assert.equal(run('oldRoot.parent===null'), true, 'old map root leaves the scene');
  assert.equal(run('disposed'), run('oldGeometries.size'));
  assert.equal(run('ownedMaterialsDisposed'), 2);
  assert.equal(run('sharedMaterialsDisposed'), 0);
  assert.equal(run('R.scene.children.filter(n=>n.userData.mapId).length'), 1);
  assert.equal(run('LT.sky.parent===MAP.group'), true);
  assert.equal(run('MAP.lampGlows.every(n=>n.parent===MAP.group)'), true);
  assert.equal(run('R.scene.children.filter(n=>n.isLight).length'), run('sceneLightCount'));
  run(`initWorld('railyard');const railGeometryCount=(()=>{const g=new Set();MAP.group.traverse(n=>{if(n.geometry)g.add(n.geometry);});return g.size;})();initWorld('saltcity');`);
  assert.equal(run('R.scene.children.filter(n=>n.userData.mapId).length'), 1);
  assert.equal(run('MAP.lampGlows.length'), run('MAP.lamps.length'));
  assert.ok(run('railGeometryCount>0'));
});

test('selection takes effect at the next new match while the current round keeps its map', () => {
  const run = game(); run(`initWorld('harbor');startMatch();SETTINGS.mapId='saltcity';startRound();`);
  assert.equal(run('MAP.id'), 'harbor');
  assert.equal(run('MATCH.rules.mapId'), 'harbor');
  run('restartMatch();');
  assert.equal(run('MAP.id'), 'saltcity');
  assert.equal(run('MATCH.rules.mapId'), 'saltcity');
  assert.equal(run('PLAYER.x'), run('MAP.playerSpawn.x'));
  assert.equal(run('PLAYER.z'), run('MAP.playerSpawn.z'));
});

test('both menu settings expose saved map selection and boot reads settings before building world', () => {
  const html = fs.readFileSync(path.join(ROOT, 'src/shell.html'), 'utf8');
  for (const suffix of ['', '2']) assert.ok(new RegExp(`<label for="mapId${suffix}"[^>]*>[\\s\\S]*?<select id="mapId${suffix}">`).test(html), `map selector ${suffix || 'main'} exists`);
  const source = fs.readFileSync(path.join(ROOT, 'src/90-main.js'), 'utf8');
  const boot = source.slice(source.indexOf('function bootGame()'), source.indexOf('// ── 输入'));
  assert.ok(boot.indexOf('loadSettings()') >= 0 && boot.indexOf('loadSettings()') < boot.indexOf('initWorld('));
});
