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

function makeGame(id = 'm4') {
  const noop = () => {};
  const context = vm.createContext({
    console, location: { hash: '' },
    MAP: { playerSpawn: { x: 0, z: 0, yaw: 0 }, colliders: [], sites: {} }, BOTS: [],
    sfx: noop, fxMuzzle: noop, fxTracer: noop, fxBlood: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(context);
  const run = expression => vm.runInContext(expression, context);
  run('var R={cam:new THREE.PerspectiveCamera(66,1,.03,400),scene:new THREE.Scene()};R.cam.position.set(0,1.62,0);');
  for (const file of ['00-util.js', '05-data.js', '06-arsenal.js', '07-modern-arsenal.js', '51-weapon.js', '52-viewmodel-motion.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', file), 'utf8'), context, { filename: file });
  }
  run(`giveWeapon(${JSON.stringify(id)});PLAYER.switchT=0;WEAPON.switchK=0;`);
  return { run, context };
}

const IDS = ['pistol', 'deagle', 'mp5', 'apc9', 'm4', 'ak', 'famas', 'aug', 'bren3', 'g28', 'beretta1301', 'evolys', 'scout', 'awm', 'mrad'];

test('a single AWM shot remains readable after one 60 Hz tick and then recovers gradually', () => {
  const { run } = makeGame('awm');
  run('tryFire();var peak=PLAYER.pitch;updateWeapon(1/60);');
  assert.ok(run('peak > .05'));
  assert.ok(run('PLAYER.pitch > peak*.5'), `one tick retained ${run('PLAYER.pitch')} rad of ${run('peak')}`);
  run('updateWeapon(.2);');
  assert.ok(run('PLAYER.pitch > 0 && PLAYER.pitch < peak*.8'), 'the visible kick eases back, without snapping to zero');
  run('updateWeapon(1);');
  assert.ok(run('Math.abs(PLAYER.pitch) < .001'), 'the next bolt cycle has a settled sightline');
});

test('light, rifle, precision and heavy weapons take distinct time to shoulder', () => {
  const samples = {};
  for (const id of ['pistol', 'mp5', 'm4', 'g28', 'evolys', 'awm']) {
    const { run } = makeGame(id);
    run('setAds(true);updateWeapon(.12);'); samples[id] = run('WEAPON.adsK');
  }
  assert.ok(samples.pistol > samples.mp5 && samples.mp5 > samples.m4 && samples.m4 > samples.g28 && samples.g28 > samples.evolys && samples.evolys > samples.awm, JSON.stringify(samples));
  assert.ok(samples.pistol - samples.awm > .2, 'the weight difference is visible during the transition');
});

test('all 15 guns repeat their first eight recoil impulses independently of spread randomness', () => {
  function burst(id, randomCalls) {
    const { run } = makeGame(id);
    return JSON.parse(run(`JSON.stringify((()=>{
      const shots=[];PLAYER.mag[PLAYER.cur]=9;PLAYER.res[PLAYER.cur]=0;
      for(let i=0;i<8;i++){
        for(let j=0;j<${randomCalls};j++)rnd();
        const pitch=PLAYER.pitch,yaw=PLAYER.yaw;tryFire();
        shots.push([PLAYER.pitch-pitch,PLAYER.yaw-yaw]);
        updateWeapon(currentWeapon().bolt||currentWeapon().rate);
      }
      return shots;
    })())`));
  }
  for (const id of IDS) assert.deepEqual(burst(id, 0), burst(id, 17), `${id} can be learned without lucky horizontal rolls`);
});

test('manual counter-steering consumes the recovered portion instead of pulling the aim below the chosen point', () => {
  const { run } = makeGame('ak');
  assert.equal(run('typeof compensateRecoilInput'), 'function');
  run('tryFire();var down=-PLAYER.recoilAcc,side=-PLAYER.recoilYaw;PLAYER.pitch+=down;PLAYER.yaw+=side;compensateRecoilInput(side,down);updateWeapon(2);');
  assert.ok(run('Math.abs(PLAYER.pitch)<1e-10 && Math.abs(PLAYER.yaw)<1e-10'), 'full compensation stays on the original aim');
  run('tryFire();var down=-PLAYER.recoilAcc*.5,side=-PLAYER.recoilYaw*.5;PLAYER.pitch+=down;PLAYER.yaw+=side;compensateRecoilInput(side,down);updateWeapon(2);');
  assert.ok(run('Math.abs(PLAYER.pitch)<1e-5 && Math.abs(PLAYER.yaw)<1e-5'), 'partial compensation only returns the remainder');
});

test('looking with the recoil preserves the player turn while the kick settles', () => {
  const { run } = makeGame('m4');
  assert.equal(run('typeof compensateRecoilInput'), 'function');
  run('tryFire();PLAYER.pitch+=.2;PLAYER.yaw+=.3;compensateRecoilInput(.3,.2);updateWeapon(2);');
  assert.ok(run('Math.abs(PLAYER.pitch-.2)<1e-5 && Math.abs(PLAYER.yaw-.3)<1e-5'));
});

test('every automatic gun has a readable rise and a bounded full-magazine burst', () => {
  for (const id of ['mp5', 'apc9', 'm4', 'ak', 'famas', 'aug', 'bren3', 'evolys']) {
    const { run } = makeGame(id);
    run(`PLAYER.res[PLAYER.cur]=0;PLAYER.firing=true;var maxPitch=0,maxYaw=0;
      for(let i=0;i<900 && PLAYER.mag[PLAYER.cur]>0;i++){
        updateWeapon(1/120);maxPitch=Math.max(maxPitch,PLAYER.pitch);maxYaw=Math.max(maxYaw,Math.abs(PLAYER.yaw));
      }PLAYER.firing=false;`);
    assert.ok(run('maxPitch > currentWeapon().recoil*1.7'), `${id} sustained fire rises beyond one isolated impulse`);
    assert.ok(run('maxPitch < .06 && maxYaw < .025'), `${id} stays below 3.5° vertical / 1.5° horizontal`);
    run('updateWeapon(2);');
    assert.ok(run('Math.abs(PLAYER.pitch)<1e-5 && Math.abs(PLAYER.yaw)<1e-5'), `${id} returns after release`);
  }
});

test('recoil recovery is independent of frame rate and never reverses direction', () => {
  for (const id of ['pistol', 'm4', 'g28', 'evolys', 'awm']) {
    const results = [30, 60, 120].map(hz => {
      const { run } = makeGame(id);
      return run(`(()=>{tryFire();let last=PLAYER.pitch;for(let i=0;i<${hz / 2};i++){
        updateWeapon(1/${hz});if(PLAYER.pitch>last+1e-10||PLAYER.pitch<-1e-10)throw Error('non-monotonic recovery');last=PLAYER.pitch;
      }return PLAYER.pitch;})()`);
    });
    assert.ok(Math.max(...results) - Math.min(...results) < 1e-9, `${id}: ${results.join(', ')}`);
  }
});

test('vertical look limit only accrues the recoil angle actually applied', () => {
  const { run } = makeGame('awm');
  run('PLAYER.pitch=1.44;tryFire();');
  assert.ok(run('PLAYER.pitch<=1.45 && PLAYER.recoilAcc<=.0100000001'));
  run('updateWeapon(2);');
  assert.ok(run('Math.abs(PLAYER.pitch-1.44)<1e-5'), 'clipped recoil cannot create a later downward pull');
});

test('switching to knife or frag settles the fired weapon without resetting the camera or breaking ADS rules', () => {
  for (const id of ['knife', 'frag']) {
    const { run } = makeGame('awm');
    if (id === 'frag') run("giveWeapon('frag');");
    run(`tryFire();var before=PLAYER.pitch;switchWeapon('${id}');setAds(true);`);
    assert.equal(run('PLAYER.ads'), false);
    assert.equal(run('PLAYER.pitch'), run('before'));
    run('updateWeapon(1/60);');
    assert.ok(run('PLAYER.pitch > before*.5'), `${id} does not snap the previous gun recoil`);
    run('updateWeapon(2);');
    assert.ok(run('Math.abs(PLAYER.pitch)<1e-5'));
  }
});

test('a paused burst and a round reset restart the learnable pattern', () => {
  const { run } = makeGame('m4');
  run('tryFire();var first=[PLAYER.pitch,PLAYER.yaw];updateWeapon(.1);tryFire();updateWeapon(2);tryFire();');
  assert.ok(run('Math.abs(PLAYER.pitch-first[0])<1e-5 && Math.abs(PLAYER.yaw-first[1])<1e-5'));
  run('resetPlayerForRound(false);tryFire();');
  assert.ok(run('Math.abs(PLAYER.pitch-first[0])<1e-10 && Math.abs(PLAYER.yaw-first[1])<1e-10'));
});

test('weapon feel preserves existing damage, ammunition, spread, timing and headshot values', () => {
  const expected = {
    pistol: [33,3,.16,12,48,1.7,.009,.02,.004], deagle: [52,3.2,.28,7,35,2.1,.007,.03,.003],
    m4: [27,3.4,.092,30,90,2.45,.0045,.034,.0016], ak: [31,3.2,.1,30,90,2.6,.006,.04,.0024],
    awm: [118,2,.82,10,30,3.1,.055,.06,.0004], mp5: [22,3,.075,30,120,2.05,.006,.024,.0027],
    famas: [25,3.4,.085,25,100,2.2,.0052,.036,.0019], aug: [29,3.4,.103,30,90,2.85,.0055,.039,.0011],
    scout: [76,2.4,.72,10,50,2.6,.043,.052,.00065], bren3: [29,3.4,.095,30,90,2.55,.0048,.033,.0015],
    apc9: [23,3,.07,30,120,2.05,.0056,.022,.0023], g28: [54,2,.27,20,60,3,.013,.04,.0009],
    beretta1301: [13,1.2,.42,8,32,4.91,.045,.025,.035], evolys: [28,3.2,.095,80,160,4.8,.006,.052,.0018],
    mrad: [95,2.4,.8,10,40,2.8,.044,.06,.00045],
  };
  const { run } = makeGame();
  for (const id of IDS) {
    const values = JSON.parse(run(`JSON.stringify(['dmg','headMul','rate','mag','reserve','reload','spread','spreadMove','spreadAds'].map(key=>WEAPONS.${id}[key]))`));
    assert.deepEqual(values, expected[id], id);
  }
});

test('damage reporting captures actual health loss and absorbed armor before lethal state changes', () => {
  const { run } = makeGame();
  run(`var received=[];function recordPlayerHit(hit){received.push({...hit,hpAtHit:PLAYER.hp})}
    PLAYER.armor=40;PLAYER.hp=30;hurtPlayer(100,{name:'shooter',weaponId:'awm'},true);`);
  const hits = JSON.parse(run('JSON.stringify(received)'));
  assert.equal(hits.length, 1);
  assert.deepEqual(hits[0], { attacker: { name: 'shooter', weaponId: 'awm' }, head: true, damage: 30, absorbed: 40, weaponId: 'awm', hpAtHit: 30 });
  assert.equal(run('PLAYER.hp'), 0);
  assert.equal(run('PLAYER.alive'), false);
  run('hurtPlayer(100,null,false);');
  assert.equal(run('received.length'), 1, 'dead players do not gain a second hit');
});

test('grenade reports retain grenade identity and debug invulnerability cannot create a hit record', () => {
  const { run } = makeGame();
  run(`var received=[];function recordPlayerHit(hit){received.push(hit)}
    PLAYER.x=PLAYER.y=PLAYER.z=0;explodeDamage(0,1,0,7.5,95,'atk',{weaponId:'m4'});`);
  assert.equal(run('received.length'), 1);
  assert.equal(run('received[0].weaponId'), 'frag');
  run('var DEBUG={god:true};SETTINGS.debugMode=true;hurtPlayer(30,null,false);');
  assert.equal(run('received.length'), 1);
});
