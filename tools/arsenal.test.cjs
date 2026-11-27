const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const NEW_GUNS = ['mp5', 'famas', 'aug', 'scout'];
const MODERN_GUNS = ['bren3', 'apc9', 'g28', 'beretta1301', 'evolys', 'mrad'];
const OLD_GUNS = ['pistol', 'deagle', 'm4', 'ak', 'awm'];
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);

function makeGame() {
  const noop = () => {};
  const events = { shots: [], muzzles: [], tracers: [] };
  const context = vm.createContext({
    console, location: { hash: '' },
    MAP: { playerSpawn: { x: 0, z: 0, yaw: 0 }, colliders: [], sites: {} },
    BOTS: [],
    syncHUD: noop, syncShop: noop,
    sfx: (...args) => events.shots.push(args),
    fxMuzzle: (...args) => events.muzzles.push(args),
    fxTracer: (...args) => events.tracers.push(args),
    fxBlood: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(context);
  const run = expression => vm.runInContext(expression, context);
  run('var R={cam:new THREE.PerspectiveCamera(66,1,0.03,400),scene:new THREE.Scene()}; R.cam.position.set(0,1.3,0); var MAT={world:new THREE.MeshBasicMaterial({vertexColors:true}),viewmodel:new THREE.MeshBasicMaterial({vertexColors:true})};');
  const load = file => vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', file), 'utf8'), context, { filename: file });
  load('00-util.js'); load('01-i18n.js'); load('05-data.js'); load('08-objectives.js');
  const originalWeapons = JSON.parse(run('JSON.stringify(WEAPONS)'));
  const originalShop = JSON.parse(run('JSON.stringify(SHOP)'));
  for (const file of ['06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '26-map-data.js', '49-modern-models.js', '49-viewmodels.js', '51-weapon.js', '52-viewmodel-motion.js', '61-match.js', '62-debug.js']) load(file);
  run("MATCH.started=true; MATCH.phase='live';");
  return { run, load, context, events, originalWeapons, originalShop };
}

function equip(game, id) {
  assert.ok(game.run(`WEAPONS[${JSON.stringify(id)}]`), `${id} data exists`);
  assert.equal(game.run(`giveWeapon(${JSON.stringify(id)})`), true);
  game.run('updateWeapon(0.5);');
  assert.equal(game.run('PLAYER.cur'), id);
}

test('purchase feedback distinguishes real payment from free debug acquisition without a combat banner', () => {
  const { run } = makeGame();
  run("MATCH.phase='buy';PLAYER.cash=3000;MATCH.banner=null;SETTINGS.debugMode=false;");
  const paid = run("(()=>{const r=buyItem('mp5');return {...r,msg:text(r.msg)}})()");
  assert.equal(paid.ok, true); assert.match(paid.msg || '', /花费.*1500.*余额.*1500/);
  assert.equal(run('MATCH.banner'), null);
  run('SETTINGS.debugMode=true;');
  const free = run("(()=>{const r=buyItem('famas');return {...r,msg:text(r.msg)}})()");
  assert.equal(free.ok, true); assert.match(free.msg || '', /调试免费.*FAMAS/);
  assert.equal(run('PLAYER.cash'), 1500); assert.equal(run('MATCH.banner'), null);
});

test('arsenal expansion preserves every original weapon and the first five shop shortcuts', () => {
  const { run, originalWeapons, originalShop } = makeGame();
  for (const [id, data] of Object.entries(originalWeapons)) {
    assert.deepEqual(JSON.parse(run(`JSON.stringify(WEAPONS.${id})`)), data, `${id} stays compatible`);
  }
  assert.deepEqual(JSON.parse(run('JSON.stringify(SHOP.slice(0,5))')), originalShop);
  assert.equal(run('SHOP.some(item=>item.id === "botRifle")'), false);
});

test('four firearms have complete distinct data and append shop keys 6 through 9', () => {
  const { run } = makeGame();
  for (const [i, id] of NEW_GUNS.entries()) {
    assert.ok(run(`WEAPONS.${id}`), `${id} data exists`);
    assert.equal(run(`WEAPONS.${id}.id`), id);
    assert.equal(run(`WEAPONS.${id}.slot`), 1);
    for (const field of ['dmg', 'headMul', 'rate', 'range', 'mag', 'reserve', 'reload', 'spread', 'spreadMove', 'spreadAds', 'recoil', 'recoilYaw']) {
      assert.ok(run(`Number.isFinite(WEAPONS.${id}.${field}) && WEAPONS.${id}.${field}>0`), `${id}.${field} is usable`);
    }
    assert.ok(run(`WEAPONS.${id}.view.length===3 && WEAPONS.${id}.view.every(Number.isFinite) && WEAPONS.${id}.vmScale>0`));
    assert.equal(run(`WEAPONS.${id}.sound`), id);
    assert.equal(run(`SHOP[${i + 5}].id`), id);
    assert.equal(run(`SHOP[${i + 5}].key`), String(i + 6));
    assert.equal(run(`SHOP[${i + 5}].kind`), 'weapon');
    assert.ok(run(`SHOP[${i + 5}].price>0`));
  }
  assert.equal(run('new Set(SHOP.map(item=>item.id)).size'), 9 + MODERN_GUNS.length);
  assert.ok(run('WEAPONS.mp5.dmg < WEAPONS.famas.dmg && WEAPONS.mp5.rate < WEAPONS.famas.rate && WEAPONS.mp5.range < WEAPONS.famas.range'));
  assert.ok(run('WEAPONS.famas.mag < WEAPONS.aug.mag && WEAPONS.famas.scope===0'));
  assert.ok(run('WEAPONS.aug.scope > WEAPONS.scout.scope && WEAPONS.scout.scope > WEAPONS.awm.scope'));
  assert.ok(run('WEAPONS.scout.dmg < 100 && WEAPONS.scout.dmg*WEAPONS.scout.headMul > 100 && WEAPONS.scout.bolt < WEAPONS.awm.bolt'));
});

test('all firearm models build real finite Soup geometry with their own forward muzzle', () => {
  const { run } = makeGame();
  run('buildViewModels();');
  const forms = [];
  for (const id of [...OLD_GUNS, ...NEW_GUNS, ...MODERN_GUNS, 'knife', 'frag']) {
    assert.ok(run(`WEAPON.models.${id} instanceof THREE.Group`), `${id} model exists`);
    assert.ok(run(`WEAPON.muzzles.${id} instanceof THREE.Object3D`), `${id} muzzle exists`);
    assert.ok(run(`WEAPON.muzzles.${id}.parent === WEAPON.models.${id}`));
    assert.ok(run(`WEAPON.models.${id}.children[0].geometry.attributes.position.count > 100`));
    assert.ok(run(`Object.values(WEAPON.models.${id}.children[0].geometry.attributes).every(a=>a.array.every(Number.isFinite))`), `${id} geometry is finite`);
    const form = JSON.parse(run(`JSON.stringify((()=>{const g=WEAPON.models.${id}.children[0].geometry;return [g.attributes.position.count,g.boundingBox.min.toArray(),g.boundingBox.max.toArray()];})())`));
    assert.ok(form[2][2] - form[1][2] > 0.2, `${id} has visible length`);
    assert.ok(run(`WEAPON.muzzles.${id}.position.z >= 0.2`), `${id} muzzle is forward of the grip`);
    if (NEW_GUNS.includes(id)) forms.push(JSON.stringify(form));
  }
  assert.equal(new Set(forms).size, 4, 'new models have four distinct silhouettes');
  assert.equal(run('new Set(Object.values(WEAPON.muzzles)).size'), 11 + MODERN_GUNS.length);
});

test('rebuilding viewmodels disposes old geometry and leaves exactly one model per weapon', () => {
  const { run } = makeGame();
  run('buildViewModels(); var oldModels=Object.values(WEAPON.models),disposed=0; for(const g of oldModels)g.children[0].geometry.addEventListener("dispose",()=>disposed++); buildViewModels();');
  assert.equal(run('disposed'), 11 + MODERN_GUNS.length);
  assert.equal(run('R.cam.children.length'), 11 + MODERN_GUNS.length);
  assert.equal(run('oldModels.some(g=>g.parent===R.cam)'), false);
});

test('every firearm keeps the camera aim ray clear at hip, during ADS, and while moving or firing in ADS', () => {
  const { run } = makeGame(); run('initWeapons();');
  const failures = run(`(()=>{
    const failures=[],ray=new THREE.Raycaster();
    for(const id of Object.values(WEAPONS).filter(w=>w.slot&&!w.melee&&w.id!=='frag').map(w=>w.id)) {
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
  assert.equal(failures.length, 0, JSON.stringify(failures));
});

for (const id of [...NEW_GUNS, ...OLD_GUNS, ...MODERN_GUNS]) {
  test(`${id}: equip, actual hitscan, shot effects and cooldown consume one round`, () => {
    const game = makeGame(), { run, events } = game;
    run('buildViewModels();');
    equip(game, id);
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag`));
    assert.equal(run(`PLAYER.res.${id}`), run(`WEAPONS.${id}.reserve`));
    assert.ok(run(`WEAPON.models.${id}.visible`));
    run("BOTS.push({x:0,y:0,z:-8,crouch:0,team:'atk',alive:true,hp:1000}); setAds(true); updateWeapon(1); tryFire();");
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`));
    assert.ok(run('BOTS[0].hp<1000'), `${id} hits a real target`);
    assert.equal(run('PLAYER.fireCd'), run(`WEAPONS.${id}.bolt || WEAPONS.${id}.rate`));
    assert.equal(events.shots.at(-1)[0], run(`WEAPONS.${id}.sound`));
    assert.equal(events.muzzles.length, 1);
    assert.equal(events.tracers.length, run(`WEAPONS.${id}.pellets || 1`));
    const actualMuzzle = Array.from(run(`WEAPON.muzzles.${id}.getWorldPosition(new THREE.Vector3()).toArray()`));
    assert.deepEqual(events.muzzles[0].slice(0, 3), actualMuzzle);
    run('tryFire();');
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`), 'cooldown blocks a second shot');
  });
}

for (const id of [...NEW_GUNS, ...MODERN_GUNS.filter(id=>id!=='beretta1301')]) {
  test(`${id}: reload timing transfers only available reserve and cancels ADS`, () => {
    const game = makeGame(), { run } = game;
    equip(game, id);
    run(`PLAYER.mag.${id}=2; PLAYER.res.${id}=5; setAds(true); startReload();`);
    assert.equal(run('PLAYER.reloadT'), run(`WEAPONS.${id}.reload`));
    assert.equal(run('PLAYER.ads'), false);
    assert.equal(run('PLAYER.scoped'), false);
    run(`tryFire(); updateWeapon(WEAPONS.${id}.reload-0.01);`);
    assert.equal(run(`PLAYER.mag.${id}`), 2, 'no shots or early ammo transfer during reload');
    run('updateWeapon(0.02);');
    assert.equal(run('PLAYER.reloadT'), 0);
    assert.equal(run(`PLAYER.mag.${id}`), 7);
    assert.equal(run(`PLAYER.res.${id}`), 0);
    run('startReload();');
    assert.equal(run('PLAYER.reloadT'), 0, 'empty reserve cannot start another reload');
    run(`setDebugMode(true);DEBUG.infiniteAmmo=true;startReload();updateWeapon(WEAPONS.${id}.reload+0.01);tryFire();`);
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`));
    assert.equal(run(`PLAYER.res.${id}`), 0, 'debug reserve stays unchanged while magazine still depletes');
  });

  test(`${id}: ADS uses its data FOV and returns the visible model on release`, () => {
    const game = makeGame(), { run } = game;
    run('buildViewModels();');
    equip(game, id);
    run('setAds(true);updateWeapon(1);');
    assert.equal(run('PLAYER.ads'), true);
    assert.equal(run('PLAYER.scoped'), run(`Boolean(WEAPONS.${id}.scope)`));
    assert.ok(Math.abs(run('R.cam.fov') - run(`SNIPER_WEAPONS.includes('${id}') ? scopeFieldOfView(SETTINGS.scopeZoom) : WEAPONS.${id}.scope || GAME.fovAds`)) < 0.03);
    assert.equal(run(`WEAPON.models.${id}.visible`), !run(`Boolean(WEAPONS.${id}.scope)`));
    run('setAds(false);updateWeapon(1);');
    assert.equal(run('PLAYER.scoped'), false);
    assert.ok(Math.abs(run('R.cam.fov') - run('GAME.fov')) < 0.03);
    assert.equal(run(`WEAPON.models.${id}.visible`), true);
  });
}

test('MP5, FAMAS and AUG repeat while held; Scout requires a new trigger and obeys its bolt delay', () => {
  for (const id of [...NEW_GUNS, 'awm']) {
    const game = makeGame(), { run } = game;
    equip(game, id);
    run('PLAYER.firing=true;updateWeapon(0.01);');
    if (run(`WEAPONS.${id}.auto`)) {
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`));
      run(`updateWeapon(WEAPONS.${id}.rate+0.01);`);
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-2`));
    } else {
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag`));
      run(`tryFire();updateWeapon(WEAPONS.${id}.rate+0.01);tryFire();`);
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`), 'bolt outlasts the trigger interval');
      run(`updateWeapon(WEAPONS.${id}.bolt || WEAPONS.${id}.rate);`);
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-1`), 'held trigger does not cycle bolt guns');
      run('tryFire();');
      assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag-2`));
    }
  }
});

test('new firearm hitscan range comes from data while original guns retain their 220m reach', () => {
  for (const id of [...NEW_GUNS, ...MODERN_GUNS, 'm4']) {
    const game = makeGame(), { run, events } = game;
    equip(game, id);
    run(`BOTS.push({x:0,y:0,z:-(WEAPONS.${id}.range || 220)-10,crouch:0,team:'atk',alive:true,hp:1000});setAds(true);updateWeapon(1);tryFire();`);
    assert.equal(run('BOTS[0].hp'), 1000, `${id} does not hit beyond effective range`);
    const end = events.tracers[0].slice(3, 6);
    assert.ok(Math.abs(Math.hypot(end[0], end[1] - 1.3, end[2]) - run(`WEAPONS.${id}.range || 220`)) < 1e-6);
  }
});

test('all new shop weapons obey phase, funds and ownership rules; debug purchase remains free', () => {
  for (const id of [...NEW_GUNS, ...MODERN_GUNS]) {
    const { run } = makeGame();
    assert.ok(run(`SHOP.some(item=>item.id==='${id}')`), `${id} is purchasable`);
    run('PLAYER.cash=9000;');
    assert.equal(run(`buyItem('${id}').ok`), false, 'live phase rejects purchases');
    run("MATCH.phase='buy';PLAYER.cash=0;");
    assert.equal(run(`buyItem('${id}').ok`), false, 'normal purchases require funds');
    run('PLAYER.cash=9000;');
    assert.equal(run(`buyItem('${id}').ok`), true);
    assert.equal(run('PLAYER.cash'), run(`9000-SHOP.find(item=>item.id==='${id}').price`));
    assert.equal(run('PLAYER.slots[1]'), id);
    assert.equal(run(`buyItem('${id}').ok`), false, 'owned weapon cannot be bought twice');
    run("PLAYER.slots[1]=null; PLAYER.cash=0;setDebugMode(true);");
    assert.equal(run(`buyItem('${id}').ok`), true);
    assert.equal(run('PLAYER.cash'), 0);
    run("MATCH.phase='live'; PLAYER.slots[1]=null;");
    assert.equal(run(`buyItem('${id}').ok`), false, 'debug mode still respects purchase phase');
  }
});

test('sequential free shop purchases equip each new and old firearm without simulation ticks', () => {
  const { run } = makeGame();
  run("buildViewModels(); var UI={shopOpen:true,paused:false,debugOpen:false}; MATCH.phase='buy';setDebugMode(true);PLAYER.cash=1200;");
  for (const id of [...NEW_GUNS, 'm4', 'awm', 'deagle']) {
    assert.equal(run(`buyItem('${id}').ok`), true, `${id} purchase succeeds`);
    assert.equal(run('PLAYER.cur'), id, `${id} purchase equips immediately while shop pauses time`);
    assert.equal(run('PLAYER.curSlot'), run(`WEAPONS.${id}.slot`));
    assert.equal(run(`PLAYER.slots[WEAPONS.${id}.slot]`), id);
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag`));
    assert.equal(run(`PLAYER.res.${id}`), run(`WEAPONS.${id}.reserve`));
    assert.equal(run(`WEAPON.models.${id}.visible`), true);
    assert.equal(run('Object.values(WEAPON.models).filter(g=>g.visible).length'), 1);
    assert.equal(run('PLAYER.switchT'), 0.4, 'latest acquisition retains its draw delay');
    assert.equal(run('PLAYER.cash'), 1200, 'debug purchases remain free');
  }
});

for (const sequence of [['mp5', 'famas'], ['m4', 'awm'], ['famas', 'deagle'], ['awm', 'scout']]) {
  test(`sequential paid shop purchases (${sequence.join(' → ')}) equip immediately without simulation ticks`, () => {
    const { run } = makeGame();
    run("var UI={shopOpen:true,paused:false,debugOpen:false}; MATCH.phase='buy';PLAYER.cash=9000;");
    let balance = 9000;
    for (const id of sequence) {
      assert.equal(run(`buyItem('${id}').ok`), true);
      assert.equal(run('PLAYER.cur'), id, `${sequence.join(' → ')} equips its latest purchase`);
      balance -= run(`SHOP.find(item=>item.id==='${id}').price`);
      assert.equal(run('PLAYER.cash'), balance);
      assert.equal(run(`PLAYER.slots[WEAPONS.${id}.slot]`), id);
    }
  });
}

test('manual switching and firing still respect the draw cooldown after acquisition', () => {
  for (const id of ['mp5', 'm4', 'scout', 'deagle']) {
    const { run } = makeGame();
    run(`giveWeapon('${id}');switchWeapon('knife');tryFire();`);
    assert.equal(run('PLAYER.cur'), id, 'manual switch is blocked during acquisition draw');
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag`), 'draw delay still blocks shooting');
    run("updateWeapon(0.41);switchWeapon('knife');");
    assert.equal(run('PLAYER.cur'), 'knife');
    assert.equal(run('PLAYER.switchT'), 0.4);
    run(`switchWeapon('${id}');`);
    assert.equal(run('PLAYER.cur'), 'knife', 'manual cooldown still prevents rapid switching');
    run(`updateWeapon(0.41);switchWeapon('${id}');`);
    assert.equal(run('PLAYER.cur'), id);
  }
});

test('debug equipment immediately equips each new weapon and still rejects bot-only guns', () => {
  const { run } = makeGame();
  run('setDebugMode(true);');
  for (const id of NEW_GUNS) {
    assert.equal(run(`debugAction('weapon','${id}').ok`), true);
    assert.equal(run('PLAYER.cur'), id);
    assert.equal(run(`PLAYER.mag.${id}`), run(`WEAPONS.${id}.mag`));
  }
  assert.equal(run("debugAction('weapon','botRifle').ok"), false);
  run('setDebugMode(false);');
  assert.equal(run("debugAction('weapon','mp5').ok"), false);
});

function audioHardware() {
  const nodes = [];
  const parameter = () => ({ value: 0, setValueAtTime(value) { this.value = value; }, linearRampToValueAtTime(value) { this.value = value; }, exponentialRampToValueAtTime(value) { this.value = value; } });
  const create = kind => () => {
    const node = { kind, frequency: parameter(), Q: parameter(), gain: parameter(), pan: parameter(), playbackRate: parameter(),
      connect() {}, start(time) { this.started = time; }, stop(time) { this.stopped = time; } };
    nodes.push(node); return node;
  };
  return { nodes, ctx: { currentTime: 10, createBufferSource: create('noise'), createOscillator: create('tone'), createBiquadFilter: create('filter'), createGain: create('gain'), createStereoPanner: create('pan') } };
}

test('all four dedicated shot sounds schedule distinct valid WebAudio profiles', () => {
  const game = makeGame(), hardware = audioHardware();
  game.context.audioHardware = hardware.ctx;
  game.load('80-audio.js');
  game.run('AUDIO.ctx=audioHardware;AUDIO.master={};AUDIO.noise={};AUDIO.unlocked=true;');
  const profiles = [];
  for (const id of [...NEW_GUNS, ...OLD_GUNS, ...MODERN_GUNS]) {
    const before = hardware.nodes.length;
    game.run(`sfx('${id}',0,1.3,0);`);
    const nodes = hardware.nodes.slice(before);
    const sources = nodes.filter(node => node.kind === 'noise' || node.kind === 'tone');
    assert.ok(sources.length >= 2, `${id} schedules audible sources`);
    assert.ok(sources.every(node => Number.isFinite(node.started) && node.stopped > node.started));
    assert.ok(nodes.filter(node => node.kind === 'filter').every(node => node.frequency.value > 0 && node.Q.value > 0));
    if (NEW_GUNS.includes(id)) profiles.push(JSON.stringify(nodes.map(node => [node.kind, node.frequency.value, node.started, node.stopped])));
  }
  assert.equal(new Set(profiles).size, 4);
});

function shellGame() {
  const g=makeGame();
  g.run(`WEAPONS.qaShell={...WEAPONS.pistol,id:'qaShell',slot:1,mag:8,reserve:32,reloadMode:'shell',reload:4.91,reloadStart:.45,reloadInsert:.52,reloadEnd:.30,pellets:8,dmg:13,headMul:1.2,range:32,falloffStart:6,falloffEnd:24,falloffMin:.15,spread:.045,spreadMove:.025,spreadAds:.035,rate:.42,sound:'beretta1301'};giveWeapon('qaShell');PLAYER.switchT=0;`);
  return g;
}
test('shell reload commits one round per completed insertion and conserves ammunition across interruption', () => {
  const {run}=shellGame();run('PLAYER.mag.qaShell=2;PLAYER.res.qaShell=3;startReload();');
  assert.equal(run('PLAYER.reloadPhase'),'start');
  run('updateWeapon(.44);');assert.equal(run('PLAYER.mag.qaShell'),2);
  run('updateWeapon(.02);');assert.equal(run('PLAYER.reloadPhase'),'insert');
  run('updateWeapon(.50);');assert.equal(run('PLAYER.mag.qaShell'),2);
  run('updateWeapon(.02);');assert.equal(run('PLAYER.mag.qaShell'),3);assert.equal(run('PLAYER.res.qaShell'),2);
  run('tryFire();');assert.equal(run('PLAYER.reloadPhase'),null);assert.equal(run('PLAYER.reloadT'),0);
  assert.equal(run('PLAYER.mag.qaShell'),2);assert.equal(run('PLAYER.res.qaShell'),2);
});
test('shell reload empty trigger cannot conjure a shell, and the final reserve round proceeds to closing', () => {
  const {run}=shellGame();run('PLAYER.mag.qaShell=0;PLAYER.res.qaShell=1;startReload();tryFire();');
  assert.equal(run('PLAYER.mag.qaShell'),0);assert.equal(run('PLAYER.reloadPhase'),'start');
  run('updateWeapon(.98);');assert.equal(run('PLAYER.mag.qaShell'),1);assert.equal(run('PLAYER.res.qaShell'),0);
  assert.equal(run('PLAYER.reloadPhase'),'end');run('updateWeapon(.31);');assert.equal(run('PLAYER.reloadPhase'),null);
  run('startReload();');assert.equal(run('PLAYER.reloadT'),0);
});
test('shell reload full, infinite reserve, switch, death and round-reset paths keep only committed rounds', () => {
  const {run}=shellGame();run('startReload();');assert.equal(run('PLAYER.reloadT'),0);
  run('PLAYER.mag.qaShell=6;PLAYER.res.qaShell=0;SETTINGS.debugMode=true;DEBUG.infiniteAmmo=true;startReload();updateWeapon(.98);');
  assert.equal(run('PLAYER.mag.qaShell'),7);assert.equal(run('PLAYER.res.qaShell'),0);
  run("switchWeapon('pistol');");assert.equal(run('PLAYER.reloadT'),0);assert.equal(run('PLAYER.reloadPhase'),null);
  run("PLAYER.switchT=0;switchWeapon('qaShell');PLAYER.switchT=0;startReload();updateWeapon(.2);hurtPlayer(999,null,false);updateWeapon(2);");
  assert.equal(run('PLAYER.mag.qaShell'),7);assert.equal(run('PLAYER.reloadPhase'),null);
  run("PLAYER.alive=true;PLAYER.hp=100;startReload();resetPlayerForRound(false);");assert.equal(run('PLAYER.reloadPhase'),null);
});
test('pellets consume once and aggregate reused HIT records per target before awarding a kill', () => {
  const {run,events}=shellGame();
  run(`var victim={alive:true,hp:100,team:'atk'},rayCount=0,settles=0,awards=0;hitscan=()=>{rayCount++;HIT.kind='bot';HIT.bot=victim;HIT.head=false;HIT.t=3;HIT.x=0;HIT.y=1;HIT.z=-3;return HIT;};botHurt=(b,d)=>{settles++;b.hp-=d;if(b.hp<=0){b.alive=false;awards++;}};tryFire();`);
  assert.equal(run('rayCount'),8);assert.equal(run('settles'),1);assert.equal(run('awards'),1);
  assert.equal(run('PLAYER.mag.qaShell'),7);assert.equal(events.muzzles.length,1);assert.equal(events.shots.filter(s=>s[0]==='beretta1301').length,1);
  assert.equal(events.tracers.length,8);assert.equal(run('PLAYER.fireCd'),.42);
});
test('pellets independently respect actual world obstruction and use their close-range falloff', () => {
  const {run}=shellGame();
  run(`WEAPONS.qaShell.spread=WEAPONS.qaShell.spreadMove=WEAPONS.qaShell.spreadAds=0;BOTS.push({x:0,y:0,z:-3,crouch:0,team:'atk',alive:true,hp:1000});tryFire();var nearDamage=1000-BOTS[0].hp;`);
  assert.ok(run('nearDamage > 90 && nearDamage < 110'));
  run('PLAYER.fireCd=0;PLAYER.bloom=0;PLAYER.yaw=PLAYER.pitch=0;BOTS[0].hp=1000;BOTS[0].z=-24;tryFire();');
  assert.ok(run('(1000-BOTS[0].hp)<nearDamage*.2'));
  run(`PLAYER.fireCd=0;PLAYER.bloom=0;PLAYER.yaw=PLAYER.pitch=0;BOTS[0].hp=1000;MAP.colliders.push({x0:-2,x1:2,y0:0,y1:3,z0:-4,z1:-3});tryFire();`);
  assert.equal(run('BOTS[0].hp'),1000);
});

test('pellet results copy each reused HIT before the next world or different-target hit',()=>{
 const {run,events}=shellGame();
 run(`var victims=[{alive:true,hp:1000},{alive:true,hp:1000}],rayN=0,settled=[];hitscan=()=>{const n=rayN++;Object.assign(HIT,{kind:n%3===0?'world':'bot',bot:victims[n%2],head:n===1,t:3,x:n,y:1,z:-3});return HIT;};botHurt=(b,d,a,head)=>{b.hp-=d;settled.push({who:victims.indexOf(b),d,head});};tryFire();`);
 assert.equal(run('rayN'),8);assert.equal(run('settled.length'),2);
 assert.ok(Math.abs(run('1000-victims[0].hp')-26)<1e-7);
 assert.ok(Math.abs(run('1000-victims[1].hp')-41.6)<1e-7);
 assert.equal(events.tracers.length,8);
});

test('shell ADS retains its extra moving cone while legacy rifles keep their established ADS spread',()=>{
 const {run}=shellGame();
 run(`WEAPON.adsK=1;PLAYER.vx=GAME.walk;var spreadUsed=[];spreadDir=(x,y,z,s)=>{spreadUsed.push(s);return [x,y,z]};tryFire();`);
 assert.ok(run('spreadUsed.every(s=>Math.abs(s-.060)<1e-10)'));
 run("giveWeapon('m4');PLAYER.switchT=PLAYER.fireCd=PLAYER.bloom=0;WEAPON.adsK=1;spreadUsed=[];tryFire();");
 assert.ok(Math.abs(run('spreadUsed[0]-WEAPONS.m4.spreadAds'))<1e-12);
});

test('modern trigger modes and real 1301 data drive complete single-shell loading', () => {
  for (const id of MODERN_GUNS) {
    const g = makeGame(), {run}=g; equip(g,id);
    run('PLAYER.firing=true;updateWeapon(.01);');
    assert.equal(run(`PLAYER.mag.${id}`),run(`WEAPONS.${id}.mag-(WEAPONS.${id}.auto?1:0)`));
    if (!run(`WEAPONS.${id}.auto`)) {
      run('tryFire();updateWeapon(2);');
      assert.equal(run(`PLAYER.mag.${id}`),run(`WEAPONS.${id}.mag-1`),'held semi-auto cannot repeat');
    }
  }
  const {run}=makeGame();run("giveWeapon('beretta1301');PLAYER.switchT=0;PLAYER.mag.beretta1301=0;PLAYER.res.beretta1301=2;startReload();updateWeapon(.98);");
  assert.equal(run('PLAYER.mag.beretta1301'),1);assert.equal(run('PLAYER.res.beretta1301'),1);
  run('updateWeapon(.52);');assert.equal(run('PLAYER.mag.beretta1301'),2);assert.equal(run('PLAYER.reloadPhase'),'end');
  run('updateWeapon(.3);');assert.equal(run('PLAYER.reloadT'),0);
});

function playerCameraGame() {
  const g=makeGame();
  g.context.window={addEventListener(){}};g.context.renderBots=()=>{};
  g.context.UI={menuOpen:false,paused:false,shopOpen:false,scoreOpen:false,debugOpen:false,settingsOpen:false,helpOpen:false};
  g.load('90-main.js');
  return g;
}
test('visible camera centre stays on the real aim axis while the player is shaken',()=>{
  const {run}=playerCameraGame();
  run('PLAYER.yaw=.35;PLAYER.pitch=.12;PLAYER.shake=.8;PLAYER.alive=true;PLAYER.onGround=true;SH.uTime.value=1.37;updateCamera(0);R.cam.updateMatrixWorld(true);');
  assert.ok(run('new THREE.Vector3(...camForward()).distanceTo(R.cam.getWorldDirection(new THREE.Vector3())) < 1e-9'));
});
test('aim sensitivity follows the rendered FOV continuously',()=>{
  const {run}=playerCameraGame();run('INPUT.locked=true;PLAYER.yaw=PLAYER.pitch=0;PLAYER.scoped=false;R.cam.fov=GAME.fov;onMouseMove({movementX:100,movementY:0});var hipTurn=-PLAYER.yaw;PLAYER.yaw=0;PLAYER.scoped=true;R.cam.fov=24;onMouseMove({movementX:100,movementY:0});');
  assert.ok(Math.abs(run('(-PLAYER.yaw/hipTurn)-(Math.tan(24*Math.PI/360)/Math.tan(GAME.fov*Math.PI/360))'))<1e-9);
});

test('downward shots hit a raised platform before the ground or targets beneath it',()=>{
 const {run}=makeGame();
 run('MAP.colliders=[{x0:-3,x1:3,z0:-8,z1:0,y0:2,y1:2.4}];');
 assert.ok(Math.abs(run('hitscan(0,4,-4,0,-1,0,220,PLAYER.team,PLAYER).y')-2.4)<1e-8);
});

test('a falling grenade bounces on the raised deck surface without sinking into its collider',()=>{
 const {run}=makeGame();
 run(`MAP.colliders=[{x0:-3,x1:3,z0:-8,z1:0,y0:0,y1:2.4}];GRENADES.push({x:0,y:2.6,z:-4,vx:0,vy:-3,vz:0,t:2,mesh:new THREE.Object3D(),spin:new THREE.Vector3()});updateGrenades(.1);`);
 assert.ok(run('GRENADES[0].y>=2.475&&GRENADES[0].vy>0'));
});
