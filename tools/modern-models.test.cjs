const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const LEGACY_GUNS = ['pistol', 'deagle', 'm4', 'ak', 'awm', 'mp5', 'famas', 'aug', 'scout'];
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);

function game({ legacyOnly = false } = {}) {
  const noop = () => {};
  const context = vm.createContext({ console, location: { hash: '' },
    MAP: { playerSpawn: { x: 0, z: 0, yaw: 0 }, colliders: [], sites: {} }, BOTS: [],
    syncHUD: noop, syncShop: noop, sfx: noop, fxMuzzle: noop, fxTracer: noop,
    fxBlood: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(context);
  const run = source => vm.runInContext(source, context);
  run('var R={cam:new THREE.PerspectiveCamera(66,1,0.03,400),scene:new THREE.Scene()};var MAT={world:new THREE.MeshBasicMaterial({vertexColors:true}),viewmodel:new THREE.MeshBasicMaterial({vertexColors:true})};');
  const files = ['00-util.js', '05-data.js', '06-arsenal.js', ...(legacyOnly ? [] : ['07-modern-arsenal.js']),
    '10-gfx.js', '49-modern-models.js', '49-viewmodels.js', '51-weapon.js', '52-viewmodel-motion.js'];
  for (const file of files) {
    const p = path.join(ROOT, 'src', file);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), context, { filename: file });
  }
  return run;
}

function modelInventory(run) {
  return JSON.parse(run(`JSON.stringify(Object.fromEntries(Object.entries(WEAPON.models).map(([id,model])=>{
    const g=model.children[0].geometry;
    return [id,{vertices:g.attributes.position.count,bounds:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()],muzzle:WEAPON.muzzles[id].position.toArray(),visible:model.visible}];
  })))`));
}

function sightlineFailures(run, ids) {
  return run(`(()=>{
    const failures=[],ray=new THREE.Raycaster();
    for(const id of ${JSON.stringify(ids)}) {
      giveWeapon(id);PLAYER.cur=id;PLAYER.switchT=0;WEAPON.switchK=0;PLAYER.alive=true;
      for(const ads of [0,.25,.5,.75,1])for(const moving of [false,true]) {
        WEAPON.adsK=ads;PLAYER.ads=ads>0;PLAYER.scoped=Boolean(ads>0&&WEAPONS[id].scope);
        WEAPON.kick=moving?1:0;WEAPON.swayX=moving?.03:0;WEAPON.swayY=moving?.035:0;
        PLAYER.lookDX=PLAYER.lookDY=0;PLAYER.vx=moving?4:0;PLAYER.vz=0;PLAYER.walkPhase=1.3;
        updateWeapon(0);R.cam.updateMatrixWorld(true);
        const model=WEAPON.models[id];if(!model.visible)continue;
        ray.setFromCamera(new THREE.Vector2(0,0),R.cam);
        if(ray.intersectObject(model,true).some(h=>h.distance>=R.cam.near))failures.push({id,ads,moving});
      }
    }
    return failures;
  })()`);
}

if (process.env.FIRELINE_CAPTURE_LEGACY) {
  const run = game({ legacyOnly: true });run('buildViewModels();');
  fs.writeFileSync(path.join(ROOT, 'verification/2026-11-26-expansion/old-model-baseline.json'), JSON.stringify(modelInventory(run), null, 2) + '\n');
}

test('model and pose owners expose the preserved construction and pure presentation entry points', () => {
  const run = game({ legacyOnly: true });
  assert.equal(run('typeof buildViewModels'), 'function');
  assert.equal(run('typeof updateViewmodelMotion'), 'function');
  run('initWeapons();PLAYER.fireCd=.7;PLAYER.reloadT=1;PLAYER.reloadMax=2;PLAYER.mag.pistol=3;PLAYER.res.pistol=7;');
  run('updateViewmodelMotion(.2);');
  assert.equal(run('PLAYER.fireCd'), .7);
  assert.equal(run('PLAYER.reloadT'), 1);
  assert.equal(run('PLAYER.mag.pistol'), 3);
  assert.equal(run('PLAYER.res.pistol'), 7);
});

test('migrated legacy models preserve all eleven mesh shapes, muzzle locations and initial visibility', () => {
  const run = game({ legacyOnly: true });run('buildViewModels();');
  const expected = JSON.parse(fs.readFileSync(path.join(ROOT, 'verification/2026-11-26-expansion/old-model-baseline.json'), 'utf8'));
  assert.deepEqual(modelInventory(run), expected);
});

test('all ninety legacy aim-ray checks remain clear after the model and pose migration', () => {
  const run = game({ legacyOnly: true });run('initWeapons();');
  const failures = sightlineFailures(run, LEGACY_GUNS);
  assert.equal(failures.length, 0, JSON.stringify(failures));
});

test('BREN sample registers its modern shop entry and complete movable model parts', () => {
  const run = game();
  assert.equal(run("Boolean(WEAPONS.bren3)"), true);
  run('buildViewModels();');
  assert.equal(run("SHOP.find(i=>i.id==='bren3').page"), 'modern');
  assert.equal(run("SHOP.find(i=>i.id==='bren3').key"), '1');
  for (const key of ['magazine', 'spareMagazine', 'bolt', 'handL', 'handR']) {
    assert.equal(run(`WEAPON.parts.bren3.${key} instanceof THREE.Group`), true, key);
    assert.ok(run(`WEAPON.parts.bren3.${key}.userData.bind.position instanceof THREE.Vector3`), `${key} bind transform`);
  }
});

test('BREN has finite nondegenerate geometry, real guard and muzzle openings and a forward muzzle', () => {
  const run = game();
  assert.equal(run("Boolean(WEAPONS.bren3)"), true);
  run('buildViewModels();var sample=WEAPON.models.bren3;sample.updateMatrixWorld(true);');
  assert.equal(run(`(()=>{let invalid=0;sample.traverse(o=>{if(!o.geometry)return;for(const a of Object.values(o.geometry.attributes))if(!a.array.every(Number.isFinite))invalid++;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-18)invalid++;}});return invalid;})()`), 0);
  assert.ok(run('WEAPON.muzzles.bren3.position.z>.65'));
  const open = run(`(()=>{const r=new THREE.Raycaster();const fixed=sample.children[0];r.set(new THREE.Vector3(.2,.105,.38),new THREE.Vector3(-1,0,0));const vent=r.intersectObject(fixed).filter(h=>Math.abs(h.point.x)>.025);r.set(new THREE.Vector3(0,.08,.95),new THREE.Vector3(0,0,-1));const bore=r.intersectObject(fixed)[0];return {vent:vent.length,bore:bore&&bore.point.z};})()`);
  assert.equal(open.vent, 0, 'handguard side slot is genuinely open');
  assert.ok(open.bore < .76, 'muzzle bore is recessed behind its crown');
});

test('BREN aim ray stays clear through all five ADS levels with motion and recoil', () => {
  const run = game();
  assert.equal(run("Boolean(WEAPONS.bren3)"), true);
  run('initWeapons();');
  const failures = sightlineFailures(run, ['bren3']);
  assert.equal(failures.length, 0, JSON.stringify(failures));
});

test('modern reload moves real parts from shared timing without advancing or writing ammunition', () => {
  const run = game();
  assert.equal(run("Boolean(WEAPONS.bren3)"), true);
  run("buildViewModels();giveWeapon('bren3');PLAYER.switchT=0;WEAPON.switchK=0;PLAYER.reloadMax=2.55;PLAYER.reloadT=1.275;PLAYER.mag.bren3=4;PLAYER.res.bren3=20;updateViewmodelMotion(0);");
  assert.ok(run('WEAPON.parts.bren3.handL.position.distanceTo(WEAPON.parts.bren3.handL.userData.bind.position)>.05'));
  assert.equal(run('WEAPON.parts.bren3.spareMagazine.visible'), true);
  assert.equal(run('PLAYER.mag.bren3'), 4);assert.equal(run('PLAYER.res.bren3'), 20);assert.equal(run('PLAYER.reloadT'), 1.275);
  run('PLAYER.reloadT=0;updateViewmodelMotion(0);');
  assert.equal(run('Object.values(WEAPON.parts.bren3).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.visible===p.userData.bind.visible)'), true);
  run('PLAYER.reloadT=1.275;updateViewmodelMotion(0);PLAYER.alive=false;updateViewmodelMotion(0);');
  assert.equal(run('Object.values(WEAPON.parts.bren3).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.visible===p.userData.bind.visible)'), true);
});

if (process.env.FIRELINE_MODEL_STATS) {
  const run=game();run('buildViewModels();');
  const report=run(`JSON.stringify(Object.fromEntries(Object.keys(WEAPON.parts).map(id=>{const meshes={};let total=0;WEAPON.models[id].traverse(o=>{if(o.geometry){const n=o.geometry.attributes.position.count/3;meshes[o.parent.name||o.name]=n;total+=n;}});return [id,{triangles:total,parts:Object.keys(WEAPON.parts[id]),meshes,sightY:WEAPONS[id].sightY,scale:WEAPONS[id].vmScale,eyeOffset:WEAPONS[id].sightY*WEAPONS[id].vmScale,muzzle:WEAPON.muzzles[id].position.toArray(),bind:Object.fromEntries(Object.entries(WEAPON.parts[id]).map(([name,p])=>[name,{position:p.userData.bind.position.toArray(),quaternion:p.userData.bind.quaternion.toArray(),visible:p.userData.bind.visible}]))}];})),null,2)`);
  fs.writeFileSync(path.join(ROOT,'verification/2026-11-26-expansion/model-inventory.json'),report+'\n');
  console.log(report);
}

test('modern rebuild disposes every fixed and moving mesh and leaves one mounted group per weapon', () => {
  const run=game();run('buildViewModels();var previous=Object.values(WEAPON.models),expected=0,disposed=0;for(const g of previous)g.traverse(o=>{if(o.geometry){expected++;o.geometry.addEventListener("dispose",()=>disposed++);}});buildViewModels();');
  assert.equal(run('disposed'),run('expected'));
  assert.equal(run('previous.some(g=>g.parent===R.cam)'),false);
  assert.equal(run('R.cam.children.length'),run('Object.keys(WEAPON.models).length'));
  assert.equal(run('Object.keys(WEAPON.models).length'),run('Object.keys(WEAPON.muzzles).length'));
});

test('switching away from a modern reload immediately restores both the old and newly selected parts', () => {
  const run=game();run("buildViewModels();giveWeapon('bren3');PLAYER.switchT=0;PLAYER.reloadMax=2.55;PLAYER.reloadT=1.2;updateViewmodelMotion(0);switchWeapon('pistol');");
  assert.equal(run('Object.values(WEAPON.parts.bren3).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.visible===p.userData.bind.visible)'),true);
});

test('modern reload staging keeps the active spare magazine in the playable lower-center view', () => {
  const run=game();run("buildViewModels();giveWeapon('bren3');PLAYER.switchT=0;WEAPON.switchK=0;PLAYER.reloadMax=2.55;PLAYER.reloadT=1.275;updateViewmodelMotion(0);R.cam.updateMatrixWorld(true);");
  const p=run('WEAPON.parts.bren3.spareMagazine.getWorldPosition(new THREE.Vector3()).project(R.cam).toArray()');
  assert.ok(p[0]>-.7&&p[0]<.65,`magazine x ${p[0]}`);
  assert.ok(p[1]>-.85&&p[1]<.5,`magazine y ${p[1]}`);
});

for(const id of ['apc9','g28','beretta1301']) {
  test(`${id}: complete model, real material, finite parts and unobstructed ADS`,()=>{
    const run=game();assert.equal(run(`Boolean(WEAPONS.${id})`),true);
    run('buildViewModels();');
    assert.equal(run(`WEAPON.models.${id}.children[0].material===MAT.viewmodel`),true);
    const invalid=run(`(()=>{let n=0;WEAPON.models.${id}.traverse(o=>{if(o.geometry&&Object.values(o.geometry.attributes).some(a=>!a.array.every(Number.isFinite)))n++;});return n;})()`);
    assert.equal(invalid,0);
    for(const key of ['bolt','handL','handR'])assert.equal(run(`WEAPON.parts.${id}.${key} instanceof THREE.Group`),true);
    const failures=sightlineFailures(run,[id]);assert.equal(failures.length,0,JSON.stringify(failures));
  });
}
test('1301 shell insertion consumes the existing per-shell phase and restores when canceled',()=>{
  const run=game();assert.equal(run('Boolean(WEAPONS.beretta1301)'),true);
  run("buildViewModels();giveWeapon('beretta1301');PLAYER.switchT=0;PLAYER.reloadPhase='insert';PLAYER.reloadMax=.52;PLAYER.reloadT=.26;PLAYER.mag.beretta1301=3;updateViewmodelMotion(0);");
  assert.equal(run('WEAPON.parts.beretta1301.shell.visible'),true);
  assert.equal(run('PLAYER.mag.beretta1301'),3);assert.equal(run('PLAYER.reloadT'),.26);
  assert.equal(run("Object.hasOwn(WEAPON.parts.beretta1301,'magazine')"),false);
  run('PLAYER.reloadT=0;PLAYER.reloadPhase=null;updateViewmodelMotion(0);');
  assert.equal(run('WEAPON.parts.beretta1301.shell.visible'),false);
  assert.equal(run('WEAPON.parts.beretta1301.handL.position.equals(WEAPON.parts.beretta1301.handL.userData.bind.position)'),true);
});

for(const id of ['evolys','mrad']) {
  test(`${id}: second-batch geometry and all ADS states are valid`,()=>{
    const run=game();assert.equal(run(`Boolean(WEAPONS.${id})`),true);run('buildViewModels();');
    assert.equal(run(`(()=>{let invalid=0;WEAPON.models.${id}.traverse(o=>{if(o.geometry&&Object.values(o.geometry.attributes).some(a=>!a.array.every(Number.isFinite)))invalid++;});return invalid;})()`),0);
    const failures=sightlineFailures(run,[id]);assert.equal(failures.length,0,JSON.stringify(failures));
  });
}
test('EVOLYS side feed cover, box and belt follow the shared 4.8s reload and reset',()=>{
  const run=game();assert.equal(run('Boolean(WEAPONS.evolys)'),true);
  run("buildViewModels();giveWeapon('evolys');PLAYER.switchT=0;PLAYER.reloadMax=4.8;PLAYER.reloadT=2.4;PLAYER.mag.evolys=5;updateViewmodelMotion(0);");
  assert.ok(run('Math.abs(WEAPON.parts.evolys.feedCover.rotation.z)>1'));
  assert.equal(run('WEAPON.parts.evolys.spareAmmoBox.visible'),true);
  assert.equal(run("Object.hasOwn(WEAPON.parts.evolys,'magazine')"),false);
  assert.equal(run('PLAYER.mag.evolys'),5);assert.equal(run('PLAYER.reloadT'),2.4);
  run('PLAYER.reloadT=0;updateViewmodelMotion(0);');
  assert.equal(run('Object.values(WEAPON.parts.evolys).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.visible===p.userData.bind.visible)'),true);
});
test('MRAD bolt and trigger hand cycle after firing without another action clock',()=>{
  const run=game();assert.equal(run('Boolean(WEAPONS.mrad)'),true);
  run("buildViewModels();giveWeapon('mrad');PLAYER.switchT=0;PLAYER.fireCd=WEAPONS.mrad.bolt*.52;PLAYER.mag.mrad=9;updateViewmodelMotion(0);");
  assert.ok(run('WEAPON.parts.mrad.bolt.position.z<WEAPON.parts.mrad.bolt.userData.bind.position.z-.06'));
  assert.ok(run('WEAPON.parts.mrad.handR.position.distanceTo(WEAPON.parts.mrad.handR.userData.bind.position)>.04'));
  assert.equal(run('PLAYER.fireCd'),run('WEAPONS.mrad.bolt*.52'));assert.equal(run('PLAYER.mag.mrad'),9);
  run('PLAYER.fireCd=0;updateViewmodelMotion(0);');
  assert.equal(run('WEAPON.parts.mrad.bolt.position.equals(WEAPON.parts.mrad.bolt.userData.bind.position)'),true);
});

test('all modern meshes are nondegenerate, bounded, use real muzzle ends, and dispose no shared material',()=>{
  const run=game();run('buildViewModels();');
  const issues=run(`(()=>{const issues=[];for(const id of Object.keys(WEAPON.parts)){const model=WEAPON.models[id];model.traverse(o=>{if(!o.geometry)return;const g=o.geometry,p=g.attributes.position;for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-18)issues.push(id+':degenerate');}if(o.material!==MAT.viewmodel)issues.push(id+':material');});const fixed=model.children[0].geometry.boundingBox,mz=WEAPON.muzzles[id].position;if(mz.z<fixed.max.z||mz.z-fixed.max.z>.04)issues.push(id+':muzzle');if(fixed.max.z-fixed.min.z<.6||fixed.max.z-fixed.min.z>1.9)issues.push(id+':length');}return issues;})()`);
  assert.equal(issues.length,0,JSON.stringify(issues));
  run('var materialDisposed=0;MAT.viewmodel.addEventListener("dispose",()=>materialDisposed++);buildViewModels();');
  assert.equal(run('materialDisposed'),0);
});

test('both optical model tubes are physically open along their own optical axis',()=>{
  const run=game();run('buildViewModels();');
  for(const id of ['g28','mrad']) {
    const hits=run(`(()=>{const ray=new THREE.Raycaster(new THREE.Vector3(0,WEAPONS.${id}.sightY,-.3),new THREE.Vector3(0,0,1),0,.8);WEAPON.models.${id}.updateMatrixWorld(true);return ray.intersectObject(WEAPON.models.${id}.children[0]).length;})()`);
    assert.equal(hits,0,`${id} no end-cap or mount intersects optical axis`);
  }
});

test('all modern reload stages are finite and cancel to bind state without changing ammunition',()=>{
  const run=game();run('buildViewModels();');
  for(const id of ['bren3','apc9','g28','beretta1301','evolys','mrad']) {
    const results=run(`(()=>{giveWeapon('${id}');PLAYER.alive=true;PLAYER.switchT=0;const phases=WEAPONS.${id}.reloadMode==='shell'?['start','insert','end']:['magazine'];let invalid=0;for(const phase of phases)for(const p of [0,.1,.25,.5,.75,.9,.99]){PLAYER.reloadPhase=phase;PLAYER.reloadMax=1;PLAYER.reloadT=1-p;updateViewmodelMotion(0);for(const part of Object.values(WEAPON.parts.${id}))if(![...part.position.toArray(),...part.quaternion.toArray(),...part.scale.toArray()].every(Number.isFinite))invalid++;}const ammo=[PLAYER.mag.${id},PLAYER.res.${id}];PLAYER.reloadT=0;updateViewmodelMotion(0);return {invalid,ammo,restored:Object.values(WEAPON.parts.${id}).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.visible===p.userData.bind.visible)};})()`);
    assert.equal(results.invalid,0,id);assert.equal(results.restored,true,id);
    assert.deepEqual(Array.from(results.ammo),Array.from(run(`[WEAPONS.${id}.mag,WEAPONS.${id}.reserve]`)));
  }
});

test('1301 front sight has a real pedestal joining its base to the barrel',()=>{
  const run=game();run('buildViewModels();WEAPON.models.beretta1301.updateMatrixWorld(true);');
  assert.ok(run(`new THREE.Raycaster(new THREE.Vector3(.2,.12,.753),new THREE.Vector3(-1,0,0),0,.4).intersectObject(WEAPON.models.beretta1301.children[0]).length>0`));
});

test('1301 underside loading opening has depth before the internal receiver roof',()=>{
  const run=game();run('buildViewModels();WEAPON.models.beretta1301.updateMatrixWorld(true);');
  const hit=run(`(()=>{const r=new THREE.Raycaster(new THREE.Vector3(0,-.15,.03),new THREE.Vector3(0,1,0));const h=r.intersectObject(WEAPON.models.beretta1301.children[0])[0];return h&&h.point.y;})()`);
  assert.ok(hit>.018,`loading port roof y=${hit}`);
});

test('active replacement magazine is exposed beside the fixed receiver during the transfer',()=>{
  const run=game();run('buildViewModels();');
  for(const id of ['bren3','apc9','g28','mrad']) {
    const blocked=run(`(()=>{giveWeapon('${id}');PLAYER.switchT=0;WEAPON.switchK=0;WEAPON.adsK=0;PLAYER.reloadMax=1;PLAYER.reloadT=.45;updateViewmodelMotion(0);R.cam.updateMatrixWorld(true);const part=WEAPON.parts.${id}.spareMagazine;const center=part.children[0].geometry.boundingBox.getCenter(new THREE.Vector3());part.localToWorld(center);const eye=R.cam.getWorldPosition(new THREE.Vector3()),dist=eye.distanceTo(center),ray=new THREE.Raycaster(eye,center.clone().sub(eye).normalize(),0,dist-.01);return ray.intersectObjects([WEAPON.models.${id}.children[0],WEAPON.parts.${id}.handR],true).length;})()`);
    assert.equal(blocked,0,`${id} gun or trigger hand obstructs replacement magazine center`);
  }
});

test('actual cancel, switch, death and round-reset entry points restore every modern moving part immediately',()=>{
  const run=game();run('buildViewModels();');
  for(const id of ['bren3','apc9','g28','beretta1301','evolys','mrad'])for(const exit of ['cancelReload()','switchWeapon("pistol")','hurtPlayer(1000,null,false)','resetPlayerForRound(false)','resetPlayerForRound(true)']) {
    run(`PLAYER.alive=true;PLAYER.hp=100;PLAYER.armor=0;PLAYER.switchT=0;giveWeapon('${id}');PLAYER.switchT=0;PLAYER.reloadPhase=WEAPONS.${id}.reloadMode==='shell'?'insert':'magazine';PLAYER.reloadMax=1;PLAYER.reloadT=.5;updateViewmodelMotion(0);${exit};`);
    assert.equal(run(`Object.values(WEAPON.parts.${id}).every(p=>p.position.equals(p.userData.bind.position)&&p.quaternion.equals(p.userData.bind.quaternion)&&p.scale.equals(p.userData.bind.scale)&&p.visible===p.userData.bind.visible)`),true,`${id} after ${exit}`);
    assert.equal(run('PLAYER.reloadT'),0);assert.equal(run('PLAYER.reloadPhase'),null);
  }
});
