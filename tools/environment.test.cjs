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
function game() {
  const noop=()=>{};
  const context=vm.createContext({console,location:{hash:''},window:{matchMedia:()=>({matches:false})},matchMedia:()=>({matches:false}),
    document:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop:noop}),fillRect:noop})})},syncHUD:noop});
  threeScript.runInContext(context);
  const run=source=>vm.runInContext(source,context);
  run(`const v=()=>({value:new THREE.Vector4()});const R={scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(66,1.6,.03,300),quality:1,NL:6,
    lightPos:Array.from({length:6},()=>new THREE.Vector3()),lightCol:Array.from({length:6},()=>new THREE.Vector3()),renderer:{setClearColor(){}},
    mats:{comp:{uniforms:{uGrade:v(),uLift:v(),uBloom:v()}},atmo:{uniforms:{uMistAmb:v(),uMist:v(),uTime:{value:0}}}}};
    const PLAYER={x:0,y:0,z:24,yaw:0,pitch:0,crouch:0,alive:true};const UI={menuOpen:false};const MATCH={phase:'live'};`);
  for(const file of ['00-util.js','05-data.js','10-gfx.js','25-theme.js','26-map-data.js','28-expansion-maps.js','28-outdoor-maps.js','29-environment.js','30-world.js','31-props.js','32-build.js','32-expansion-props.js','33-snowline.js','34-redcurtain.js','35-greenhouse.js','36-hydrodam.js','37-market.js','38-a-outdoor-props.js','38-forest.js','38-quarry.js','38-coast.js','39-vertical-routes.js']) {
    const p=path.join(ROOT,'src',file);if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),context,{filename:file});
  }
  run(`MAT.world=new THREE.MeshBasicMaterial();MAT.viewmodel=new THREE.MeshBasicMaterial();MAT.water=new THREE.MeshBasicMaterial();MAT.backdrop=new THREE.MeshBasicMaterial({vertexColors:true});initLights();initWorld('pinefall');`);
  return run;
}

test('clear daytime preserves map lighting, sky, shared materials and gameplay random sequence',()=>{
 const run=game();assert.equal(run('typeof applyBattleEnvironment'),'function');
 const expected=run('JSON.stringify({...BASE_THEME,...MAP.descriptor.theme})');
 run("var cover=SH.uCover.value.toArray(),originalWorld=MAT.world,originalView=MAT.viewmodel;applyBattleEnvironment({weather:'clear',timeOfDay:'day'});");
 assert.equal(run('JSON.stringify(THEME)'),expected);
 assert.ok(run('MAT.world===originalWorld&&MAT.viewmodel===originalView'));
 assert.deepEqual(Array.from(run('SH.uCover.value.toArray()')),Array.from(run('cover')));
 const a=game(),b=game();a("applyBattleEnvironment({weather:'rain',timeOfDay:'night'});updateBattleEnvironment(.016,1);");
 assert.equal(a('rnd()'),b('rnd()'),'weather uses its own deterministic source');
});

test('same-map weather and time changes update sky, backdrop and return exactly to the day theme',()=>{
 const run=game();run("applyBattleEnvironment({weather:'clear',timeOfDay:'day'});var initial=JSON.stringify(THEME),skyDay=LT.skyMat.uniforms.uHor.value.clone();");
 for(const weather of ['clear','rain','fog','snow']) {
  run(`applyBattleEnvironment({weather:'${weather}',timeOfDay:'night'});`);
  assert.equal(run('ENV.timeOfDay'),'night');assert.equal(run('ENV.weather'),weather);
  assert.ok(run('LT.hemi.intensity>0.15&&LT.hemi.intensity<.65&&LT.sun.intensity<.5'));
  assert.ok(run('Math.hypot(LT.skyMat.uniforms.uHor.value.r-skyDay.r,LT.skyMat.uniforms.uHor.value.g-skyDay.g,LT.skyMat.uniforms.uHor.value.b-skyDay.b)>.1'));
  assert.ok(run('MAT.backdrop.color.r<.3&&MAT.backdrop.color.b<.5'));
  assert.equal(run('R.scene.children.filter(n=>n.name==="fireline-environment").length'),1);
 }
 run("applyBattleEnvironment({weather:'clear',timeOfDay:'day'});");
 assert.equal(run('JSON.stringify(THEME)'),run('initial'));assert.equal(run('MAT.backdrop.color.getHex()'),0xffffff);
 assert.equal(run('ENV.precipitation'),null);assert.equal(run('ENV.flashlight'),false);
});

test('night has two bounded shadowed fixture lights and an optional shadowed player torch',()=>{
 const run=game();run("applyBattleEnvironment({weather:'clear',timeOfDay:'night'});updateAtmosphere(.016,1);");
 assert.equal(run('ENV.keyLights.length'),2);
 assert.ok(run('ENV.keyLights.every(e=>e.light.isSpotLight&&e.light.castShadow&&e.light.shadow.mapSize.x<=512)'));
 assert.ok(run('ENV.torch.isSpotLight&&ENV.torch.castShadow&&ENV.torch.shadow.mapSize.x===1024'));
 assert.ok(run('LT.pool.every(l=>!l.castShadow)'));
 assert.ok(run('ENV.keyLights.every(e=>LT.pool[e.index].intensity===0)'),'a fixture is not double-lit');
 assert.ok(run('ENV.keyLights.every(e=>e.light.position.distanceTo(MAP.lampGlows[e.index].position)<.06)'),'light starts at its visible lamp emitter');
 run('PLAYER.y=3.2;PLAYER.yaw=.4;PLAYER.pitch=.2;updateBattleEnvironment(.016,2);');
 assert.ok(run('ENV.torch.position.y>4.5&&ENV.torch.position.y<5'));
 assert.ok(run('ENV.torch.intensity>0'));
 assert.equal(run('toggleFlashlight()'),false);run('updateBattleEnvironment(.016,3);');assert.equal(run('ENV.torch.intensity'),0);
 run('toggleFlashlight();PLAYER.alive=false;updateBattleEnvironment(.016,4);');assert.equal(run('ENV.torch.intensity'),0);
});

test('illumination and fog affect visibility, while walls block lamp and flashlight contributions',()=>{
 const run=game();run("MAP.lamps=[{x:0,y:4,z:0,intensity:160,dist:20}];MAP.lampGlows=[];MAP.colliders=[];PLAYER.x=0;PLAYER.z=14;PLAYER.yaw=0;applyBattleEnvironment({weather:'clear',timeOfDay:'night'});ENV.flashlight=false;updateBattleEnvironment(.016,0);");
 const dark=run('environmentVisibilityAt(18,1.5,12)'),lit=run('environmentVisibilityAt(2,1.5,0)');
 assert.ok(dark>=.2&&dark<=.4);assert.ok(lit>dark+.35);
 const open=run('environmentVisibilityAt(7,1.5,0)');
 run('MAP.colliders.push({x0:3,x1:3.4,z0:-3,z1:3,y0:0,y1:6});');
 assert.ok(run('environmentVisibilityAt(7,1.5,0)')<open-.2);
 run("MAP.lamps=[];MAP.colliders=[];applyBattleEnvironment({weather:'clear',timeOfDay:'night'});updateBattleEnvironment(.016,0);");
 const beam=run('environmentVisibilityAt(0,1.5,4)');assert.ok(beam>dark+.4);
 run('MAP.colliders.push({x0:-3,x1:3,z0:7,z1:7.4,y0:0,y1:6});');assert.ok(run('environmentVisibilityAt(0,1.5,4)')<beam-.3);
 run("applyBattleEnvironment({weather:'fog',timeOfDay:'day'});");assert.ok(run('environmentVisibilityAt(12,1.5,12)')<.7);
 run("applyBattleEnvironment({weather:'clear',timeOfDay:'day'});");assert.equal(run('environmentVisibilityAt(12,1.5,12)'),1);
});

test('rain and snow stop at roofs and raised solid surfaces with bounded persistent geometry',()=>{
 const run=game();run('MAP.colliders=[{x0:-3,x1:3,z0:-3,z1:3,y0:3,y1:3.3},{x0:8,x1:12,z0:8,z1:12,y0:0,y1:2.4}];');
 for(const weather of ['rain','snow']) {
  run(`applyBattleEnvironment({weather:'${weather}',timeOfDay:'day'});var geometry=ENV.precipitation.mesh.geometry;`);
  assert.ok(run('ENV.precipitation.count>100&&ENV.precipitation.count<=480'));
  assert.ok(run('precipitationFloorAt(0,0)>=3.3&&precipitationFloorAt(10,10)>=2.4'));
  run('PLAYER.x=PLAYER.z=0;PLAYER.y=1;for(let i=0;i<90;i++)updateBattleEnvironment(1/60,i/60);');
  assert.ok(run('ENV.precipitation.mesh.geometry===geometry'));
  assert.ok(run('Array.from(geometry.attributes.position.array).every(Number.isFinite)'));
  assert.ok(run('ENV.precipitation.particles.every(p=>p.y>=precipitationFloorAt(p.x,p.z))'));
 }
});

test('environment resources are disposed once and never dispose shared world materials',()=>{
 const run=game();run("applyBattleEnvironment({weather:'rain',timeOfDay:'night'});var disposed={geometry:0,material:0,shared:0},oldRoot=ENV.root;ENV.precipitation.mesh.geometry.addEventListener('dispose',()=>disposed.geometry++);ENV.precipitation.mesh.material.addEventListener('dispose',()=>disposed.material++);MAT.world.addEventListener('dispose',()=>disposed.shared++);applyBattleEnvironment({weather:'snow',timeOfDay:'day'});");
 assert.equal(run('oldRoot.parent'),null);assert.equal(run('disposed.geometry'),1);assert.equal(run('disposed.material'),1);assert.equal(run('disposed.shared'),0);
 run('clearBattleEnvironment();clearBattleEnvironment();');
 assert.equal(run('R.scene.children.filter(n=>n.name==="fireline-environment").length'),0);
 assert.equal(run('ENV.root'),null);assert.equal(run('ENV.flashlight'),false);
});

test('harbor sea and every registered map respond to night without stale daylight assets',()=>{
 const run=game();
 for(const id of Array.from(run('Object.keys(MAPS)'))) {
  run(`initWorld('${id}');applyBattleEnvironment({weather:'rain',timeOfDay:'night'});updateAtmosphere(.016,1);`);
  assert.equal(run('MAP.id'),id);assert.equal(run('ENV.mapId'),id);
  assert.ok(run('THEME.skyHor===0x17283e&&R.scene.fog.density>0'));
  assert.ok(run('ENV.precipitation.mesh.parent===ENV.root'));
  if(id==='harbor')assert.ok(run('MAP.sea.material.uniforms.uSky.value.r<.1&&MAP.sea.material.uniforms.uSun.value.r<.35'));
 }
});
