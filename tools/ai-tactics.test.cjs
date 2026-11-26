const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, simulate } = require('./ai-simulation.cjs');

test('harbor: an existing clear navigation edge cannot alternate direct and repath forever', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    for(const o of BOTS)o.alive=false;const b=BOTS[18];b.alive=true;
    b.x=-3.5424;b.z=5.928;b.path=null;b.pathTarget=null;
    for(let i=0;i<200;i++)botGo(b,0,1.5,.05,4.3);
    return {distance:Math.hypot(b.x,b.z-1.5),x:b.x,z:b.z};
  })()`);
  assert.ok(result.distance < .5, JSON.stringify(result));
});

test('movement does not penetrate a narrow collider between two clear endpoints', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    const b=BOTS[0];b.x=0;b.z=0;
    MAP.colliders=[{x0:.35,x1:.4,z0:-2,z1:2,y0:0,y1:2}];
    botMove(b,1,0);return {x:b.x,z:b.z};
  })()`);
  assert.ok(result.x < .35, JSON.stringify(result));
});

test('independent tactics change lane assignments while preserving the selected gun difficulty', () => {
  const run = game('saltcity');
  const result = run(`(()=>{
    const out={};for(const tactics of ['balanced','assault','flank']){
      MATCH.rules.botTactics=tactics;resetBots();
      out[tactics]=BOTS.filter(b=>b.team==='atk').map(b=>b.lane);
      if(!BOTS.every(b=>b.diff===DIFFICULTY.elite))throw Error('tactics changed gun difficulty');
    }return out;
  })()`);
  assert.notDeepEqual(result.balanced, result.assault);
  assert.notDeepEqual(result.assault, result.flank);
  assert.notDeepEqual(result.balanced, result.flank);
  run("MATCH.rules.botTactics='assault';SETTINGS.botTactics='flank';");
  assert.equal(run('botTactics()===BOT_TACTICS.assault'), true, 'live tactics read the match snapshot');
});

test('attackers keep advancing the objective during a prolonged distant side duel', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    MAP.colliders=[];MAP.navNodes=[];for(const o of BOTS)o.alive=false;
    const b=BOTS.find(b=>b.team==='atk');Object.assign(b,{alive:true,x:0,z:0,yaw:Math.PI/2,alertT:20,bombCarrier:false,role:'site',site:'A',stage:0,lane:0,routeI:0,departT:0,thinkT:0});
    MAP.tactics={...MAP.tactics,attackStage:{A:[[0,16],[3,17],[-3,17],[0,20]]},attackLanes:[[[0,10],[0,15]],[[0,10],[0,15]],[[0,10],[0,15]]]};
    PLAYER.alive=true;PLAYER.x=25;PLAYER.z=0;let shots=0;
    botFire=(bot)=>{shots++;bot.fireT=.18;bot.ammo--;};
    for(let i=0;i<240;i++)botThink(b,.05);
    return {z:b.z,shots,routeI:b.routeI};
  })()`);
  assert.ok(result.routeI > 0, JSON.stringify(result));
  assert.ok(result.shots > 0, 'the squad still returns visible fire');
});

test('teammates stopping around one site reserve different positions instead of one pile', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    MAP.colliders=[];MAP.navNodes=[];for(const o of BOTS)o.alive=false;
    const group=BOTS.filter(b=>b.team==='atk').slice(0,6);
    for(let i=0;i<group.length;i++)Object.assign(group[i],{alive:true,x:-3+i*1.2,z:-8,site:'A',role:'site',stage:0,routeI:99,departT:0,bombCarrier:false,postPlant:null});
    BOMB.state='planted';BOMB.x=0;BOMB.z=0;BOMB.site='A';BOMB.timer=40;
    for(let i=0;i<200;i++)for(const b of group)botAttack(b,.05);
    let min=Infinity;for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)min=Math.min(min,Math.hypot(group[i].x-group[j].x,group[i].z-group[j].z));
    return {min,positions:group.map(b=>[b.x,b.z])};
  })()`);
  assert.ok(result.min > .85, JSON.stringify(result));
});

test('snipers search without C4', () => {
  const run = game('saltcity', { mode: 'sniper' });
  assert.equal(run('typeof currentBotWeapon'), 'function');
  run("resetBots();BOMB.state='none';MATCH.phase='live';PLAYER.alive=false;");
  assert.ok(run("BOTS.every(b=>!b.bombCarrier&&['awm','scout'].includes(b.weaponId))"));
  const result = run(`(()=>{
    const b=BOTS.find(b=>b.team==='atk');for(const o of BOTS)if(o!==b)o.alive=false;
    const x=b.x,z=b.z;for(let i=0;i<200;i++)botThink(b,.05);
    return {distance:Math.hypot(b.x-x,b.z-z),bomb:BOMB.state};
  })()`);
  assert.ok(result.distance > 10, JSON.stringify(result));
  assert.equal(result.bomb, 'none');
});

test('sniper deaths score once and respawn with the assigned sniper capacity and no stale relocation', () => {
  const run = game('saltcity', { mode: 'sniper' });
  const result = run(`(()=>{
    const victim=BOTS.find(b=>b.team==='def'),attacker=BOTS.find(b=>b.team==='atk');
    victim.relocateT=2;victim.combatPos=[12,4];victim.slot={key:'old',point:[2,3]};
    const before=MATCH.atkScore,id=victim.weaponId;
    killBot(victim,attacker,false,attacker.weaponId,victim.x,1,victim.z);
    killBot(victim,attacker,false,attacker.weaponId,victim.x,1,victim.z);
    const scored=MATCH.atkScore-before;updateRespawns(3.1);
    return {scored,alive:victim.alive,id,weaponId:victim.weaponId,ammo:victim.ammo,mag:WEAPONS[id].mag,relocateT:victim.relocateT,slot:victim.slot,bomb:BOMB.state};
  })()`);
  assert.equal(result.scored, 1);
  assert.equal(result.alive, true);
  assert.equal(result.weaponId, result.id);
  assert.equal(result.ammo, result.mag);
  assert.equal(result.relocateT, 0);
  assert.equal(result.slot, null);
  assert.equal(result.bomb, 'none');
});

test('sniper fire is a single shot followed by a real relocation before the next shot', () => {
  const run = game('saltcity', { mode: 'sniper' });
  const result = run(`(()=>{
    resetBots();MATCH.phase='live';MAP.colliders=[];MAP.navNodes=[];BOMB.state='none';
    for(const o of BOTS)o.alive=false;const b=BOTS[0];Object.assign(b,{alive:true,x:0,z:0,yaw:0,reactT:0,fireT:0,thinkT:0,team:'atk'});
    PLAYER.alive=true;PLAYER.x=0;PLAYER.z=22;PLAYER.team='def';PLAYER.hp=100000;
    const x=b.x,z=b.z,ammo=b.ammo;botFire(b,0,1.35,22);
    const first={ammo:b.ammo,fireT:b.fireT};
    for(let i=0;i<14;i++)botThink(b,.05);
    return {weapon:b.weaponId,spent:ammo-first.ammo,cooldown:first.fireT,remainingAmmo:b.ammo,distance:Math.hypot(b.x-x,b.z-z)};
  })()`);
  assert.equal(result.spent, 1);
  assert.ok(result.cooldown >= .7, JSON.stringify(result));
  assert.ok(result.distance > .7, JSON.stringify(result));
});

test('harbor: the real 12v12 movement loop has no sustained route stalls or wall penetration', () => {
  const result = simulate('harbor', { seconds: 35, peace: true });
  assert.equal(result.stalls.length, 0, JSON.stringify(result.stalls));
  assert.equal(result.blocked, 0);
  assert.ok(result.closeTeam < .08, JSON.stringify({ closeTeam: result.closeTeam }));
  assert.equal(result.attackersReachedMid.length, 12);
  assert.equal(result.plants, 1);
});

test('bot footsteps use travelled ground distance and reset on respawn', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    const b=BOTS[0],steps=[];sfx=(name,x,y,z,opt)=>{if(name==='step')steps.push({x,y,z,opt});};
    MAP.colliders=[];b.x=0;b.z=0;resetBotAwareness(b);
    for(let i=0;i<21;i++)botMove(b,.1,0);
    const walking=steps.length;
    for(let i=0;i<30;i++)botMove(b,0,0);
    const standing=steps.length;
    MAP.colliders=[{x0:b.x+.29,x1:b.x+4,z0:-5,z1:5,y0:0,y1:4}];
    for(let i=0;i<30;i++)botMove(b,.1,0);
    const blocked=steps.length;
    MAP.colliders=[];b.y=2;for(let i=0;i<30;i++)botMove(b,.1,0);
    const airborne=steps.length;
    b.y=0;resetBotAwareness(b);b.crouch=1;for(let i=0;i<21;i++)botMove(b,.1,0);
    const crouched=steps.at(-1)?.opt.vol;
    b.alive=false;b.respawnT=.01;updateRespawns(.02);
    return {walking,standing,blocked,airborne,crouched,stepAcc:b.stepAcc};
  })()`);
  assert.equal(result.walking, 1);
  assert.equal(result.standing, 1);
  assert.equal(result.blocked, 1);
  assert.equal(result.airborne, 1);
  assert.ok(result.crouched < .5);
  assert.equal(result.stepAcc, 0);
});

test('tiny back-and-forth correction cannot generate repeated running footsteps', () => {
  const run = game('harbor');
  assert.equal(run(`(()=>{MAP.colliders=[];const b=BOTS[0];b.x=b.z=0;resetBotAwareness(b);let steps=0;sfx=name=>{if(name==='step')steps++;};for(let i=0;i<100;i++)botMove(b,i%2?.1:-.1,0);return steps;})()`),0);
});

test('a dropped bomb does not collapse every other attacker out of its flank entry route', () => {
  const run = game('harbor');
  const goal = run(`(()=>{
    MAP.colliders=[];for(const o of BOTS)o.alive=false;
    const [retriever,b]=BOTS.filter(o=>o.team==='atk');
    Object.assign(retriever,{alive:true,x:0,z:0});Object.assign(b,{alive:true,x:7,z:-24,bombCarrier:false,lane:-1,routeI:0,site:'B',stage:0});
    BOMB.state='dropped';BOMB.carrier=null;BOMB.x=BOMB.z=0;
    let goal;botGo=(bot,x,z)=>{goal=[x,z];};botAttack(b,.05);return goal;
  })()`);
  assert.deepEqual(Array.from(goal), [-17,-20]);
});

test('intermittent sightings cannot repeatedly reset the attack push commitment', () => {
  const run = game('harbor');
  const result = run(`(()=>{
    MAP.colliders=[];MAP.navNodes=[];for(const o of BOTS)o.alive=false;
    const b=BOTS.find(o=>o.team==='atk');Object.assign(b,{alive:true,x:0,z:0,bombCarrier:false,role:'site',lane:0,routeI:0,departT:0});
    MAP.tactics={...MAP.tactics,attackLanes:[[[0,10]],[[0,10]],[[0,10]]]};
    PLAYER.x=25;PLAYER.z=0;PLAYER.alive=true;botFire=()=>{};let time=0;
    observeBots=()=>{time+=.05;const target={x:25,z:0,y:0,crouch:0,ref:PLAYER};if(Math.floor(time*2)%2===0){rememberTarget(b,target);return target;}return null;};
    for(let i=0;i<240;i++)botThink(b,.05);
    return {routeI:b.routeI,z:b.z};
  })()`);
  assert.ok(result.routeI>0,JSON.stringify(result));
});

test('a sniper keeps the selected relocation when the target disappears behind cover', () => {
  const run = game('saltcity', { mode: 'sniper' });
  const result = run(`(()=>{
    MAP.colliders=[];MAP.navNodes=[];for(const o of BOTS)o.alive=false;
    const b=BOTS[0];Object.assign(b,{alive:true,team:'atk',x:0,z:0,yaw:0,alertT:2,thinkT:1});
    PLAYER.alive=true;PLAYER.team='def';PLAYER.x=0;PLAYER.z=20;PLAYER.hp=10000;
    b.target={kind:'player',ref:PLAYER,x:0,y:0,z:20,crouch:0};rememberTarget(b,b.target);
    botFire(b,0,1.35,20);
    const destination=(b.relocatePos||b.combatPos).slice();
    MAP.colliders=[{x0:-20,x1:20,z0:8,z1:9,y0:0,y1:4}];
    botThink(b,.05);
    return {destination,x:b.x,z:b.z,remaining:b.relocateT};
  })()`);
  assert.ok(Math.abs(result.x)>.1&&result.remaining>0,JSON.stringify(result));
});

test('player damage to an enemy bot never flashes the player injury overlay', () => {
  const run=game('harbor');
  const result=run(`(()=>{let flashes=0;hurtFlash=()=>flashes++;const b=BOTS.find(b=>b.team==='atk'),damage=PLAYER.damageDealt;botHurt(b,5,PLAYER,false,'m4',b.x,1,b.z);return {flashes,damage:PLAYER.damageDealt-damage};})()`);
  assert.equal(result.flashes,0);
  assert.equal(result.damage,5);
});

test('a bot shot delegates the single player injury flash to hurtPlayer', () => {
  const run=game('harbor');
  const result=run(`(()=>{let flashes=0;hurtFlash=()=>flashes++;MAP.colliders=[];const b=BOTS.find(b=>b.team==='atk');b.x=0;b.z=0;b.ammo=10;
    hitscan=()=>({kind:'player',x:0,y:1.35,z:8,head:false});PLAYER.alive=true;PLAYER.hp=100;PLAYER.armor=0;
    botFire(b,0,1.35,8);return {flashes,hp:PLAYER.hp};})()`);
  assert.equal(result.flashes,1);
  assert.ok(result.hp<100);
});

test('dropped C4 retrieval remains assigned until its executor dies or the C4 state changes', () => {
  const run=game('harbor');
  const result=run(`(()=>{MAP.colliders=[];for(const b of BOTS)b.alive=false;
    const [first,next]=BOTS.filter(b=>b.team==='atk');Object.assign(first,{alive:true,x:0,z:3});Object.assign(next,{alive:true,x:0,z:4});
    BOMB.state='dropped';BOMB.carrier=null;BOMB.x=BOMB.z=0;
    botAttack(first,.05);next.z=2.4;let goal=null;botGo=(b,x,z)=>{if(b===first)goal=[x,z];};botAttack(first,.05);
    return goal;})()`);
  assert.deepEqual(Array.from(result),[0,0]);
});
