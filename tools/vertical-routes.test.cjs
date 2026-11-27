const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => { const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`; }).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);
function game() {
  const noop=()=>{};
  const c=vm.createContext({console,location:{hash:''},document:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop:noop}),fillRect:noop})})},window:{addEventListener:noop,matchMedia:()=>({matches:false})},matchMedia:()=>({matches:false}),UI:{menuOpen:false,paused:false,shopOpen:false,debugOpen:false},applyBattleEnvironment:noop,syncHUD:noop,syncShop:noop,applyBattleEnvironment:noop,sfx:noop,hurtFlash:noop,hitMarker:noop,clearGrenades:noop,clearDebris:noop,showcaseWeapon:noop,fxBlood:noop,fxTracer:noop,fxMuzzle:noop,fxImpact:noop,fxExplosion:noop});
  threeScript.runInContext(c);const run=code=>vm.runInContext(code,c);
  run(`const vu=()=>({value:new THREE.Vector4()});const R={scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),renderer:{setClearColor(){}},mats:{comp:{uniforms:{uGrade:vu(),uLift:vu(),uBloom:vu()}},atmo:{uniforms:{uMistAmb:vu(),uMist:vu()}}}};`);
  for(const f of ['00-util.js','01-i18n.js','05-data.js','08-objectives.js','06-arsenal.js','07-modern-arsenal.js','10-gfx.js','25-theme.js','26-map-data.js','28-expansion-maps.js','28-outdoor-maps.js','30-world.js','31-props.js','32-build.js','32-expansion-props.js','33-snowline.js','34-redcurtain.js','35-greenhouse.js','36-hydrodam.js','37-market.js','38-a-outdoor-props.js','38-forest.js','38-quarry.js','38-coast.js','39-vertical-routes.js','49-modern-models.js','49-viewmodels.js','50-soldier.js','51-weapon.js','52-viewmodel-motion.js','59-bot-tactics.js','60-bots.js','61-match.js','62-debug.js','90-main.js']) { const p=path.join(ROOT,'src',f);if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),c,{filename:f}); }
  run('MAT.world=new THREE.MeshBasicMaterial();MAT.water=new THREE.MeshBasicMaterial();MAT.backdrop=new THREE.MeshBasicMaterial();MAT.viewmodel=new THREE.MeshBasicMaterial();shatterSoldier=()=>{};initLights();');
  return run;
}
const IDS=['harbor','saltcity','railyard','snowline','redcurtain','greenhouse','hydrodam','market','pinefall','quarry','tidal'];
for(const id of IDS)test(`${id}: two real stair entrances connect ground to a supported 2–3m firing deck`,()=>{
  const run=game();run(`initWorld('${id}');`);
  assert.ok(run('MAP.verticalRoutes?.length>0'),'map has a playable raised route');
  const result=run(`(()=>{const v=MAP.verticalRoutes[0],bad=[];MAP.group.updateMatrixWorld(true);for(const p of v.path){const y=groundHeightAt(p[0],p[1],Infinity,.32);if(worldBodyBlocked(p[0],p[1],.32,y,1.75))bad.push({p,y,why:'clearance'});const supported=[0,-.31,.31].some(d=>{const hits=new THREE.Raycaster(new THREE.Vector3(p[0],y+.1,p[1]+d),new THREE.Vector3(0,-1,0),0,.16).intersectObjects(MAP.chunks.map(c=>c.mesh).filter(Boolean),false);return hits.length&&Math.abs(hits[0].point.y-y)<.03;});if(!supported)bad.push({p,y,why:'rendered support'});}return{height:groundHeightAt(...v.top),ends:v.path.filter((p,i)=>i===0||i===v.path.length-1).map(p=>groundHeightAt(...p)),bad,orphan:MAP.navOrphans.length};})()`);
  assert.ok(result.height>=2&&result.height<=3,JSON.stringify(result));assert.deepEqual(Array.from(result.ends),[0,0]);assert.equal(result.bad.length,0,JSON.stringify(result.bad));assert.equal(result.orphan,0);
  const oldGoals=run(`(()=>{const start=[MAP.playerSpawn.x,MAP.playerSpawn.z],goals=[...MAP.spawns.atk,...MAP.spawns.def,...Object.values(MAP.sites).map(s=>[s.x,s.z]),...Object.values(MAP.tactics.defendPosts).flat(),...Object.values(MAP.tactics.attackCover).flat(),...Object.values(MAP.tactics.attackStage).flat(),...MAP.tactics.attackLanes.flat()];return goals.filter(p=>botBlocked(...p,GAME.radius)||!navFindPath(...start,...p));})()`);
  assert.equal(oldGoals.length,0,JSON.stringify(oldGoals));
  const blockedDoors=run('MAP.portals.filter(p=>!navClear(...p.from,...p.to,.36)).map(p=>p.id)');assert.equal(blockedDoors.length,0,JSON.stringify(blockedDoors));
  const approached=run(`(()=>{const v=MAP.verticalRoutes[0],b=makeBot('atk','approach',v.drop,0);BOTS.length=0;BOTS.push(b);for(let i=0;i<1500&&Math.hypot(b.x-v.top[0],b.z-v.top[1])>.25;i++)botGo(b,...v.top,1/60,4.3);return{y:b.y,d:Math.hypot(b.x-v.top[0],b.z-v.top[1]),blocked:worldBodyBlocked(...v.drop,.32,0)};})()`);
  assert.ok(!approached.blocked&&approached.y>=2&&approached.d<.3,JSON.stringify(approached));
  const walked=run(`(()=>{const v=MAP.verticalRoutes[0],out=[];for(const reverse of[false,true]){const points=reverse?v.path.slice().reverse():v.path;Object.assign(PLAYER,{x:points[0][0],z:points[0][1],y:0,vx:0,vy:0,vz:0,onGround:true,alive:true,crouch:0,cur:'pistol',ads:false});INPUT.keys={};let max=0,miss=[];for(const p of points.slice(1)){let n=0;while(Math.hypot(PLAYER.x-p[0],PLAYER.z-p[1])>.12&&n++<300){PLAYER.yaw=Math.atan2(-(p[0]-PLAYER.x),-(p[1]-PLAYER.z));INPUT.keys={KeyW:true};updatePlayer(1/60);max=Math.max(max,PLAYER.y);}if(n>=300)miss.push(p);}INPUT.keys={};for(let i=0;i<90;i++)updatePlayer(1/60);out.push({max,end:PLAYER.y,miss});}return out;})()`);
  for(const walk of walked){assert.ok(walk.max>=2,JSON.stringify(walk));assert.equal(walk.miss.length,0,JSON.stringify(walk));assert.ok(walk.end<.05,JSON.stringify(walk));}
  const bot=run(`(()=>{const v=MAP.verticalRoutes[0],b=makeBot('atk','route',[...v.path[0]],0);BOTS.length=0;BOTS.push(b);let max=0;for(const p of v.path.slice(1)){let n=0;while(Math.hypot(b.x-p[0],b.z-p[1])>.15&&n++<400){botGo(b,...p,1/60,4.3);max=Math.max(max,b.y);}if(n>=400)return{x:b.x,z:b.z,y:b.y,target:p,max};}return{max,y:b.y,end:Math.hypot(b.x-v.path.at(-1)[0],b.z-v.path.at(-1)[1])};})()`);
  assert.ok(bot.max>=2&&bot.y<.05&&bot.end<.2,JSON.stringify(bot));
});
test('raised sides reject walking/climbing, jumping off lands on the lower floor, and flat movement stays flat',()=>{
  const run=game();run("initWorld('harbor');");assert.equal(run('typeof groundHeightAt'),'function');
  const out=run(`(()=>{const v=MAP.verticalRoutes[0],side=v.drop;Object.assign(PLAYER,{x:side[0],z:side[1],y:0,vx:0,vy:0,vz:0,onGround:true,alive:true,crouch:0,cur:'pistol',ads:false});const blocked=playerBlocked(v.top[0],v.top[1]);const straight=botTravelClear(side[0],side[1],...v.top);Object.assign(PLAYER,{x:v.top[0],z:v.top[1],y:groundHeightAt(...v.top),vx:0,vy:0,vz:0,onGround:true});INPUT.jump=true;INPUT.keys={};updatePlayer(1/60);const jumped=PLAYER.vy>0;PLAYER.x=side[0];PLAYER.z=side[1];for(let i=0;i<150;i++)updatePlayer(1/60);const landed=PLAYER.y;PLAYER.x=MAP.playerSpawn.x;PLAYER.z=MAP.playerSpawn.z;for(let i=0;i<60;i++)updatePlayer(1/60);return{blocked,straight,jumped,landed,flat:PLAYER.y};})()`);
  assert.equal(out.blocked,true);assert.equal(out.straight,false);assert.equal(out.jumped,true);assert.equal(out.landed,0);assert.equal(out.flat,0);
});
test('stair side guards block sideways steps between the visible rail posts',()=>{
  const run=game();run("initWorld('tidal');");
  assert.equal(run('groundHeightAt(8.38,-4.2,1.62,.29)'),1.5);
  assert.equal(run('walkHeightAt(8.38,-4.2,1.2,.29)'),null,'a circle touching the tread cannot climb through its side guard');
});
module.exports={game};
