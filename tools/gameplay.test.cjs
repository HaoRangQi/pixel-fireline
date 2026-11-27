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
  const noop = () => {};
  const c = vm.createContext({ console, location: { hash: '' },
    SH: { uTime: { value: 0 } }, LT: { bomb: { intensity: 0 } },
    R: { scene: { remove: noop }, cam: { position: { x: 0, y: 1.62, z: 23.6 } } },
    INPUT: { keys: {}, use: false, mouseL: false, mouseR: false }, UI: { paused: false, shopOpen: false, debugOpen: false },
    syncHUD: noop, syncShop: noop, sfx: noop, hurtFlash: noop, applyBattleEnvironment: noop,
    fxBlood: noop, fxTracer: noop, fxMuzzle: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(c);
  for (const f of ['00-util.js', '01-i18n.js', '02-i18n-core.js', '02-i18n-match.js', '02-i18n-ui.js', '05-data.js','08-objectives.js', '06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '26-map-data.js', '30-world.js', '50-soldier.js', '49-modern-models.js', '49-viewmodels.js', '51-weapon.js', '52-viewmodel-motion.js', '59-bot-tactics.js', '60-bots.js', '61-match.js', '63-mode-objectives.js', '62-debug.js']) {
    const p = path.join(ROOT, 'src', f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), c, { filename: f });
  }
  // 仅隔离渲染副作用，游戏状态、伤害、计时、AI 和回合实现均为真实源码。
  vm.runInContext('shatterSoldier=()=>{};initBots();', c);
  return code => vm.runInContext(code, c);
}

test('保卫者开局提示守住包点，不要求安放炸弹', () => {
  const run = game();
  run("MATCH.started=true;MATCH.phase='buy';MATCH.phaseT=0.01;MATCH.rules=normalizeSettings(SETTINGS);updateMatch(0.02);");
  assert.match(run('text(MATCH.banner.sub)'), /守住.*A.*B/);
  assert.doesNotMatch(run('text(MATCH.banner.sub)'), /安放炸弹/);
});

test('新设置默认6v6、爆破不重生、调试关闭，旧重生偏好保留', () => {
  const run = game();
  assert.equal(run('SETTINGS_DEFAULT.defSize'), 6);
  assert.equal(run('SETTINGS_DEFAULT.atkSize'), 6);
  assert.equal(run('SETTINGS_DEFAULT.respawnMode'), 'off');
  assert.equal(run('SETTINGS_DEFAULT.debugMode'), false);
  assert.equal(run('normalizeSettings({sens:1.2}).defSize'), 6);
  assert.equal(run('normalizeSettings({defSize:99,atkSize:0}).defSize'), 12);
  assert.equal(run('normalizeSettings({defSize:99,atkSize:0}).atkSize'), 1);
  assert.equal(run('normalizeSettings({respawnMode:"bad", difficulty:"bad"}).respawnMode'), 'off');
  assert.equal(run('normalizeSettings(null).defSize'), 6);
});

test('队伍按比赛规则快照生成，最大23bot唯一姓名且不重叠', () => {
  const run = game();
  run('SETTINGS.defSize=12; SETTINGS.atkSize=12; startMatch();');
  assert.equal(run('BOTS.length'), 23);
  assert.equal(run('new Set(BOTS.map(b=>b.id)).size'), 23);
  assert.equal(run('new Set(BOTS.map(b=>b.name)).size'), 23);
  assert.equal(run('new Set(BOTS.map(b=>`${b.x},${b.z}`)).size'), 23);
  assert.ok(run('BOTS.every(b=>!botBlocked(b.x,b.z,0.32))'));
  run('SETTINGS.defSize=1; SETTINGS.atkSize=1;');
  assert.equal(run('MATCH.rules.defSize'), 12);
  run('startMatch();');
  assert.equal(run('BOTS.length'), 1);
  assert.equal(run('BOTS[0].team'), 'atk');
});

test('重生资格覆盖全员、仅玩家、关闭三档', () => {
  const run = game(); run('startMatch();');
  for (const [mode, player, bot] of [['all', true, true], ['player', true, false], ['off', false, false]]) {
    run(`MATCH.rules.respawnMode='${mode}';`);
    assert.equal(run('respawnsFor(PLAYER)'), player);
    assert.equal(run('respawnsFor(BOTS[0])'), bot);
  }
});

test('全员死亡不提前结算，3秒后复活保留统计且不重置C4', () => {
  const run = game();
  run("SETTINGS.respawnMode='all';startMatch(); MATCH.phase='live'; giveWeapon('m4'); PLAYER.mag.m4=11; PLAYER.kills=2; PLAYER.deaths=3; PLAYER.alive=false; PLAYER.hp=0; PLAYER.respawnT=3; for(const b of BOTS){b.alive=false;b.hp=0;b.respawnT=3;} BOMB.state='dropped'; BOMB.x=7; checkRoundEnd();");
  assert.equal(run('MATCH.phase'), 'live');
  run('updateRespawns(2.9);'); assert.equal(run('PLAYER.alive'), false);
  run('updateRespawns(0.2);');
  assert.equal(run('PLAYER.alive'), true);
  assert.ok(run('BOTS.every(b=>b.alive)'));
  assert.equal(run('PLAYER.mag.m4'), 11);
  assert.equal(run('PLAYER.kills'), 2);
  assert.equal(run('PLAYER.deaths'), 3);
  assert.equal(run('BOMB.state'), 'dropped');
  assert.equal(run('BOMB.x'), 7);
  assert.equal(run('BOTS.filter(b=>b.bombCarrier).length'), 0);
});

test('关闭重生仍全灭结算，仅玩家重生时敌方全灭可获胜', () => {
  for (const mode of ['off', 'player']) {
    const run = game();
    run(`SETTINGS.respawnMode='${mode}'; startMatch(); MATCH.phase='live'; for(const b of BOTS)if(b.team==='atk')b.alive=false; checkRoundEnd();`);
    assert.equal(run('MATCH.phase'), 'ended');
    assert.equal(run('MATCH.defScore'), 1);
  }
});

test('结束阶段不复活，暂停不能推进重生', () => {
  const run = game(); run("startMatch(); MATCH.phase='ended'; PLAYER.alive=false; PLAYER.respawnT=1; updateRespawns(4);");
  assert.equal(run('PLAYER.alive'), false);
  run("MATCH.phase='live'; UI.paused=true; updateRespawns(4);");
  assert.equal(run('PLAYER.alive'), false);
});

test('阵亡只记录一次，携包者掉包，重生不重新分配炸弹', () => {
  const run = game(); run("SETTINGS.respawnMode='all';startMatch(); MATCH.phase='live'; var c=BOMB.carrier; damageBot(c,999,PLAYER,false,'m4',c.x,1,c.z); damageBot(c,999,PLAYER,false,'m4',c.x,1,c.z);");
  assert.equal(run('c.deaths'), 1);
  assert.equal(run('PLAYER.kills'), 1);
  assert.equal(run('BOMB.state'), 'dropped');
  assert.equal(run('c.respawnT'), 3);
  run('updateRespawns(3.1);');
  assert.equal(run('c.alive'), true);
  assert.equal(run('c.bombCarrier'), false);
});

test('多人岗位与进攻路线分配不会全员重复原4人职责', () => {
  const run = game(); run('SETTINGS.defSize=12; SETTINGS.atkSize=12; startMatch();');
  assert.ok(run('new Set(BOTS.filter(b=>b.team==="def").map(b=>b.post.join(","))).size>=8'));
  assert.ok(run('new Set(BOTS.filter(b=>b.team==="atk").map(b=>b.lane)).size>=2'));
});

test('新目标反应只触发一次，警觉也不直接免除首次反应', () => {
  const run = game();
  run("startMatch(); MATCH.phase='live'; PLAYER.x=0;PLAYER.z=0;var b=BOTS.find(b=>b.team==='atk');b.x=0;b.z=-8;b.yaw=0;b.alertT=3;b.target=null;b.thinkT=0; botThink(b,0.05);");
  assert.ok(run('b.reactT>0'));
  const t = run('b.reactT');
  run('botThink(b,0.05);'); assert.ok(run('b.reactT') < t);
});

test('没有敌人时换弹照常完成', () => {
  const run = game(); run("startMatch();MATCH.phase='live';var b=BOTS[0];b.reloadT=0.1;b.ammo=0;for(const o of BOTS)if(o.team!==b.team)o.alive=false;PLAYER.alive=false;botThink(b,0.2);");
  assert.equal(run('b.ammo'), 30);
});

test('调试关闭时拒绝动作，开启后补给装备与无敌可以关闭', () => {
  const run = game(); run('startMatch();PLAYER.hp=25;');
  assert.equal(run("debugAction('supply').ok"), false);
  assert.equal(run('PLAYER.hp'), 25);
  run('setDebugMode(true);');
  assert.equal(run("debugAction('supply').ok"), true);
  assert.equal(run('PLAYER.hp'), 100);
  assert.equal(run('PLAYER.armor'), 100);
  assert.equal(run('PLAYER.cash'), 9000);
  assert.equal(run("debugAction('weapon','ak').ok"), true);
  assert.equal(run('PLAYER.slots[1]'), 'ak');
  run("debugAction('god',true); hurtPlayer(999,null,false);");
  assert.equal(run('PLAYER.alive'), true);
  run('setDebugMode(false); hurtPlayer(999,null,false);');
  assert.equal(run('PLAYER.alive'), false);
});

test('无限备弹仍消耗弹匣且可正常完成换弹', () => {
  const run = game();
  run("startMatch();MATCH.phase='live';setDebugMode(true);debugAction('weapon','m4');debugAction('infiniteAmmo',true);PLAYER.switchT=0;PLAYER.mag.m4=10;PLAYER.res.m4=0;startReload();");
  assert.ok(run('PLAYER.reloadT>0'));
  run('finishReload();');
  assert.equal(run('PLAYER.mag.m4'), 30);
  run('PLAYER.reloadT=0;PLAYER.switchT=0;tryFire();');
  assert.equal(run('PLAYER.mag.m4'), 29);
});

test('冻结人机及计时可逆，C4结束不受冻结计时破坏', () => {
  const run = game();
  run("startMatch();MATCH.phase='live';setDebugMode(true);debugAction('freezeBots',true);var x=BOTS[0].x,z=BOTS[0].z;updateBots(1);");
  assert.equal(run('BOTS[0].x===x && BOTS[0].z===z'), true);
  run("debugAction('freezeTimer',true);var timer=MATCH.timer;updateMatch(1);");
  assert.equal(run('MATCH.timer'), run('timer'));
  run("debugAction('freezeTimer',false);updateMatch(1);");
  assert.ok(run('MATCH.timer<timer'));
  assert.equal(run("debugAction('plant','B').ok"), true);
  assert.equal(run('BOMB.site'), 'B');
  assert.equal(run("debugAction('explode').ok"), true);
  assert.equal(run('MATCH.phase'), 'ended');
  assert.equal(run('MATCH.atkScore'), 1);
});

test('玩家死亡只排队一次，同回合保留装备备弹，关闭模式丢失装备', () => {
  const run = game();
  run("SETTINGS.respawnMode='all';startMatch();MATCH.phase='live';giveWeapon('ak');PLAYER.mag.ak=7;PLAYER.res.ak=18;PLAYER.nades=1;PLAYER.slots[4]='frag';hurtPlayer(999,null,false);hurtPlayer(999,null,false);");
  assert.equal(run('PLAYER.deaths'), 1);
  assert.equal(run('PLAYER.respawnT'), 3);
  run('updateRespawns(3.1);');
  assert.equal(run('PLAYER.alive'), true);
  assert.equal(run('PLAYER.mag.ak'), 7);
  assert.equal(run('PLAYER.res.ak'), 18);
  assert.equal(run('PLAYER.nades'), 1);
  assert.equal(run('PLAYER.lostLoadout'), false);
  run("MATCH.rules.respawnMode='off';hurtPlayer(999,null,false);");
  assert.equal(run('PLAYER.respawnT'), 0);
  assert.equal(run('PLAYER.lostLoadout'), true);
});

test('C4爆炸先锁定潜伏者胜利，不被全灭回调抢先或重复计分', () => {
  const run = game();
  run("SETTINGS.defSize=1;SETTINGS.atkSize=1;SETTINGS.respawnMode='off';startMatch();MATCH.phase='planted';BOMB.state='planted';BOMB.x=BOTS[0].x;BOMB.z=BOTS[0].z;bombExploded();checkRoundEnd();");
  assert.equal(run('BOTS[0].alive'), false);
  assert.equal(run('MATCH.phase'), 'ended');
  assert.equal(run('MATCH.atkScore'), 1);
  assert.equal(run('MATCH.defScore'), 0);
});

test('回合结束立即取消待重生队列，新回合不继承', () => {
  const run = game();
  run("startMatch();MATCH.phase='live';hurtPlayer(999,null,false);damageBot(BOTS[0],999,PLAYER,false,'m4',0,1,0);endRound('def','测试');");
  assert.equal(run('PLAYER.respawnT'), 0);
  assert.ok(run('BOTS.every(b=>b.respawnT===0)'));
  run('startRound();');
  assert.equal(run('PLAYER.respawnT'), 0);
  assert.equal(run('PLAYER.alive'), true);
});

test('调试装备逐项立即切换，不能获取人机专用步枪', () => {
  const run = game();run('startMatch();setDebugMode(true);');
  for (const id of ['m4','ak','awm','pistol','deagle','knife','frag']) {
    assert.equal(run(`debugAction('weapon','${id}').ok`), true);
    assert.equal(run('PLAYER.cur'), id);
  }
  assert.equal(run("debugAction('weapon','botRifle').ok"), false);
  assert.equal(run("debugAction('weapon','missing').ok"), false);
});

test('调试动作阶段校验、复活、重开与C4流程使用真实状态', () => {
  const run = game();run('setDebugMode(true);');
  assert.equal(run("debugAction('supply').ok"), false);
  run('startMatch();');
  assert.equal(run("debugAction('defuse').ok"), false);
  assert.equal(run("debugAction('live').ok"), true);
  run('hurtPlayer(999,null,false);');
  assert.equal(run("debugAction('supply').ok"), false);
  assert.equal(run("debugAction('respawn').ok"), true);
  assert.equal(run('PLAYER.alive'), true);
  assert.equal(run("debugAction('plant','A').ok"), true);
  assert.equal(run('BOMB.state'), 'planted');
  assert.equal(run('BOMB.x'), run('MAP.sites.A.x'));
  assert.equal(run("debugAction('defuse').ok"), true);
  assert.equal(run('MATCH.defScore'), 1);
  assert.equal(run("debugAction('round').ok"), true);
  assert.equal(run('MATCH.round'), 1);
  assert.equal(run('MATCH.defScore'), 1);
  assert.equal(run('MATCH.phase'), 'buy');
});

test('调试冻结计时仍可重生，关闭模式清空全部开关', () => {
  const run = game();run("SETTINGS.respawnMode='all';startMatch();MATCH.phase='live';setDebugMode(true);debugAction('freezeTimer',true);hurtPlayer(999,null,false);updateMatch(3.1);");
  assert.equal(run('PLAYER.alive'), true);
  assert.equal(run('MATCH.timer'), 100);
  run("debugAction('god',true);debugAction('infiniteAmmo',true);debugAction('freezeBots',true);setDebugMode(false);");
  assert.ok(run('Object.values(DEBUG).every(v=>v===false)'));
});

test('调试模式下购买不受余额限制也不扣钱，普通模式仍检查资金', () => {
  const run = game(); run('startMatch(); MATCH.phase="buy"; PLAYER.cash=1200;');
  assert.equal(run("buyItem('awm').ok"), false);
  run('setDebugMode(true);');
  assert.equal(run("buyItem('awm').ok"), true);
  assert.equal(run('PLAYER.cash'), 1200);
  assert.equal(run('PLAYER.slots[1]'), 'awm');
  assert.equal(run("buyItem('armor').ok"), true);
  assert.equal(run('PLAYER.armor'), 100);
  assert.equal(run("buyItem('frag').ok"), true);
  assert.equal(run('PLAYER.nades'), 1);
  assert.equal(run('PLAYER.cash'), 1200);
  run("buyItem('m4');");
  assert.equal(run('PLAYER.cash'), 1200);
  assert.equal(run('PLAYER.slots[1]'), 'm4');
  run('setDebugMode(false); PLAYER.cash=1200;');
  assert.equal(run("buyItem('awm').ok"), false);
  assert.equal(run('PLAYER.cash'), 1200);
});

test('受击时寻找遮挡掩体并换位，而不是继续原地挨打', () => {
  const run = game();
  run("startMatch();MATCH.phase='live';var b=BOTS.find(b=>b.team==='atk');b.x=0;b.z=-8;b.hp=100;b.coverCd=0;PLAYER.x=0;PLAYER.z=0;MAP.colliders=[{x0:1,x1:2,y0:0,y1:2,z0:-7,z1:-5}];MAP.navNodes=[{i:0,x:3,z:-8}];damageBot(b,20,PLAYER,false,'m4',b.x,1,b.z);");
  assert.ok(run('b.cover && b.coverT>0'));
  const x = run('b.x');run('botThink(b,0.1);');
  assert.ok(run('b.x') > x);
});

test('人机感知按周期刷新，首次反应结束后不再每帧重置', () => {
  const run = game();
  run("startMatch();MATCH.phase='live';PLAYER.x=0;PLAYER.z=0;var b=BOTS.find(b=>b.team==='atk');b.x=0;b.z=-8;b.target=null;b.thinkT=0;var scans=0;var originalFind=findTargetFor;findTargetFor=x=>{scans++;return originalFind(x);};for(var i=0;i<25;i++)botThink(b,0.05);");
  assert.ok(run('scans') < 12);
  assert.equal(run('b.reactT'), 0);
});

function duel(run, distance = 24) {
  run(`startMatch();MATCH.phase='live';BOMB.state='carried';MAP.colliders=[];MAP.navNodes=[];
    PLAYER.x=0;PLAYER.z=${distance};PLAYER.y=0;PLAYER.alive=true;
    for(const o of BOTS)o.alive=false;var b=BOTS.find(b=>b.team==='atk');b.alive=true;b.x=0;b.z=0;b.yaw=0;
    b.diff=DIFFICULTY.elite;b.bombCarrier=false;b.role='flank';b.site='A';b.departT=0;b.routeI=99;b.thinkT=0;
    var fired=[];botFire=(bot,x,y,z)=>{fired.push([x,y,z]);bot.fireT=.12;bot.ammo--;};`);
}

test('两翼守点朝向敌方进攻入口，而非背对来路', () => {
  const run = game();run("startMatch();MATCH.phase='live';BOMB.state='carried';");
  for (const [site,x] of [['A',-15],['B',15]]) {
    run(`var b=BOTS[0];b.site='${site}';b.x=${x};b.z=10;b.post=[b.x,b.z];b.yaw=0;for(var i=0;i<60;i++)botDefend(b,.05);`);
    assert.ok(run('Math.cos(b.yaw)<-.6'), site + ' watches the northern approaches');
  }
});

test('精英接敌会推进射程并换位，不能24m外永久站桩', () => {
  const run=game();duel(run);
  run('for(var i=0;i<80;i++)botThink(b,.05);');
  assert.ok(run('Math.hypot(b.x,b.z)>3'), 'moves to a useful combat position');
  assert.ok(run('fired.length>0'), 'keeps returning fire');
});

test('敌人进墙后立即停火，保留最后目击位置而不跟踪隐藏坐标', () => {
  const run=game();duel(run,12);
  run('botThink(b,.05);b.reactT=0;b.fireT=0;b.thinkT=.2;var observed=[PLAYER.x,PLAYER.z];MAP.colliders=[{x0:-10,x1:10,y0:0,y1:3,z0:4,z1:5}];PLAYER.x=7;var ammo=b.ammo;botThink(b,.05);');
  assert.equal(run('b.ammo'),run('ammo'), 'no cached target shot through a wall');
  assert.ok(run('b.lastSeen && b.memoryT>0'), 'retains an observation');
  assert.equal(run('b.lastSeen.x'),run('observed[0]'));
  assert.equal(run('b.lastSeen.z'),run('observed[1]'));
  run('PLAYER.x=-9;for(var i=0;i<12;i++)botThink(b,.05);');
  assert.equal(run('b.lastSeen.x'),0, 'hidden movement does not update memory');
});

test('失去目标后会追查最后可见位置，记忆到期才回归岗位', () => {
  const run=game();duel(run,12);run('botThink(b,.05);PLAYER.x=45;PLAYER.z=20;var startZ=b.z;for(var i=0;i<30;i++)botThink(b,.05);');
  assert.ok(run('b.z>startZ+2'), 'investigates observed point');
  assert.equal(run('b.lastSeen.x'),0);
  run('for(var i=0;i<180;i++)botThink(b,.05);');
  assert.equal(run('b.lastSeen'),null, 'memory expires');
});

test('枪声引导转头观察，但不授予隔墙锁定与精确目标', () => {
  const run=game();duel(run,12);
  run('PLAYER.x=14;PLAYER.z=-4;MAP.colliders=[{x0:5,x1:6,y0:0,y1:3,z0:-10,z1:10}];alertBots(PLAYER.x,PLAYER.z,20,PLAYER.team);for(var i=0;i<20;i++)botThink(b,.05);');
  assert.ok(run('Math.sin(b.yaw)>.6'), 'looks toward the sound');
  assert.equal(run('b.target'),null);
  assert.equal(run('fired.length'),0);
});

test('非携包进攻者到达阶段点后继续推进，不永久停在预设坐标', () => {
  const run=game();duel(run,40);
  run("b.stage=0;var p=MAP.tactics.attackStage.A[0];b.x=p[0];b.z=p[1];var start=[b.x,b.z];for(var i=0;i<100;i++)botAttack(b,.05);");
  assert.ok(run('Math.hypot(b.x-start[0],b.z-start[1])>2'));
});

test('重生清空目击和声源记忆，不沿用死前目标调查', () => {
  const run=game();run("SETTINGS.respawnMode='all';startMatch();MATCH.phase='live';var b=BOTS[0];b.alive=false;b.respawnT=.01;b.lastSeen={x:1,z:2};b.memoryT=5;b.heard={x:4,z:5};b.heardT=2;updateRespawns(.02);");
  assert.equal(run('b.lastSeen'),null);assert.equal(run('b.memoryT'),0);
  assert.equal(run('b.heard'),null);assert.equal(run('b.heardT'),0);
});

test('连续枪声只改变观察方向，不让未接敌进攻队员停住路线', () => {
  const run=game();duel(run,40);
  run("PLAYER.alive=false;b.x=-20;b.z=-20;b.lane=0;b.routeI=0;var start=[b.x,b.z];for(var i=0;i<40;i++){alertBots(0,-18,30,'def');botThink(b,.05);}");
  assert.ok(run('Math.hypot(b.x-start[0],b.z-start[1])>4'));
});

test('临近爆炸的拆包者不中断拆包，掩护队员继续处理敌人', () => {
  const run=game();duel(run,7);
  run("b.team='def';PLAYER.team='atk';b.x=0;b.z=0;b.defuseT=1;BOMB.state='planted';BOMB.x=0;BOMB.z=0;BOMB.site='A';BOMB.timer=5;MATCH.phase='planted';b.cover=[2,0];b.coverT=2;botThink(b,.1);");
  assert.ok(run('b.defuseT>1'), 'objective remains committed');
  assert.equal(run('fired.length'),0);
});

test('躲进掩体换弹完成后恢复交战，空弹匣也能主动开始换弹', () => {
  const run=game();duel(run,12);
  run('b.ammo=0;botThink(b,.05);');assert.ok(run('b.reloadT>0'));
  run('b.cover=[b.x,b.z];b.coverT=1.3;b.reloadT=.01;b.hp=100;botThink(b,.02);');
  assert.equal(run('b.cover'),null);assert.equal(run('b.ammo'),30);
});

test('debug equipment may be selected immediately in every phase and while dead without changing the match', () => {
  const run=game();run('setDebugMode(true);');
  for(const phase of ['menu','buy','live','planted','ended','matchover']) {
    run(`MATCH.phase='${phase}';PLAYER.alive=false;PLAYER.hp=0;PLAYER.switchT=1;PLAYER.reloadT=1;PLAYER.reloadPhase='insert';PLAYER.fireCd=2;BOMB.state='dropped';BOMB.x=7;`);
    assert.equal(run("debugAction('weapon','ak').ok"),true,phase);
    assert.equal(run('PLAYER.cur'),'ak');assert.equal(run('PLAYER.alive'),false);
    assert.equal(run('PLAYER.switchT+PLAYER.reloadT+PLAYER.fireCd'),0);
    assert.equal(run('PLAYER.reloadPhase'),null);
    assert.equal(run('BOMB.state'),'dropped');assert.equal(run('BOMB.x'),7);
    assert.equal(run('MATCH.phase'),phase);
  }
});

test('new aim and match settings normalize legacy values and bound user inputs',()=>{
 const run=game();
 assert.equal(run('normalizeSettings({}).mode'),'bomb');assert.equal(run('normalizeSettings({}).botTactics'),'balanced');
 assert.equal(run('normalizeSettings({}).crosshairGlow'),true);assert.equal(run('normalizeSettings({}).crosshairDynamic'),false);
 assert.equal(run('normalizeSettings({crosshairSize:99}).crosshairSize'),2.5);
 assert.equal(run('normalizeSettings({crosshairThickness:-1}).crosshairThickness'),1);
 assert.equal(run('normalizeSettings({crosshairGap:99}).crosshairGap'),16);
 assert.equal(run('normalizeSettings({mode:"sniper",botTactics:"flank"}).mode'),'sniper');
 assert.equal(run('normalizeSettings({mode:"bad",botTactics:"bad"}).botTactics'),'balanced');
});

test('sniper starts live with a rifle, no C4 and fixed respawn rules without changing saved bomb preferences',()=>{
 const run=game();run("SETTINGS.mode='sniper';SETTINGS.respawnMode='off';SETTINGS.botTactics='assault';startMatch();");
 assert.equal(run('MATCH.phase'),'live');assert.equal(run('MATCH.timer'),480);assert.equal(run('PLAYER.cur'),'scout');
 assert.equal(run('BOMB.state'),'none');assert.equal(run('BOTS.some(b=>b.bombCarrier)'),false);
 assert.equal(run('MATCH.rules.respawnMode'),'off');assert.equal(run('SETTINGS.respawnMode'),'off');
 assert.equal(run('MATCH.rules.botTactics'),'assault');run("SETTINGS.botTactics='flank';");assert.equal(run('MATCH.rules.botTactics'),'assault');
});

test('TDM kills score once, respawn replenishes ammo and C4 stays unavailable',()=>{
 const run=game();run("SETTINGS.mode='tdm';startMatch();var target=BOTS.find(b=>b.team==='atk');damageBot(target,999,PLAYER,false,'m4',target.x,1,target.z);damageBot(target,999,PLAYER,false,'m4',target.x,1,target.z);");
 assert.equal(run('MATCH.defScore'),1);assert.equal(run('PLAYER.kills'),1);
 run("PLAYER.mag.m4=0;PLAYER.res.m4=0;hurtPlayer(999,target,false);");assert.equal(run('MATCH.atkScore'),1);assert.equal(run('PLAYER.respawnT'),3);
 run('updateRespawns(3.1);');assert.equal(run('PLAYER.alive'),true);assert.equal(run('PLAYER.mag.m4'),30);assert.equal(run('BOMB.state'),'none');
 run('setDebugMode(true);');assert.equal(run("debugAction('plant','A').ok"),false);
});

test('TDM target score and time expiry finish directly, including a drawn game',()=>{
 const run=game();run("SETTINGS.mode='tdm';startMatch();MATCH.defScore=29;var target=BOTS.find(b=>b.team==='atk');damageBot(target,999,PLAYER,false,'m4',target.x,1,target.z);");
 assert.equal(run('MATCH.phase'),'matchover');assert.equal(run('MATCH.defScore'),30);assert.equal(run('MATCH.winner'),'def');
 run("startMatch();MATCH.defScore=2;MATCH.atkScore=3;MATCH.timer=.01;updateMatch(.02);");assert.equal(run('MATCH.phase'),'matchover');assert.equal(run('MATCH.winner'),'atk');
 run("startMatch();MATCH.defScore=MATCH.atkScore=4;MATCH.timer=.01;updateMatch(.02);");assert.equal(run('MATCH.winner'),null);assert.match(run('text(MATCH.reason)'),/平局/);
});

test('sniper mission rejects combat procurement; TDM equipment is free and bomb economy is unchanged',()=>{
 const run=game();run("SETTINGS.mode='sniper';startMatch();PLAYER.cash=0;");
 assert.equal(run("buyItem('mrad').ok"),false);assert.equal(run('PLAYER.cur'),'scout');
 assert.equal(run("buyItem('m4').ok"),false);assert.equal(run("buyItem('frag').ok"),false);
 run("SETTINGS.mode='tdm';startMatch();PLAYER.cash=0;");assert.equal(run("buyItem('mrad').ok"),true);assert.equal(run('PLAYER.cash'),0);
 run("PLAYER.alive=false;");assert.equal(run("buyItem('awm').ok"),true);
 run("SETTINGS.mode='bomb';startMatch();PLAYER.cash=0;");assert.equal(run('MATCH.phase'),'buy');assert.equal(run('BOMB.state'),'carried');assert.equal(run("buyItem('mrad').ok"),false);
});

test('death recap captures applied health and armor damage with stable attacker identity',()=>{
 const run=game();run("SETTINGS.respawnMode='all';startMatch();MATCH.phase='live';PLAYER.armor=20;var source={name:'测试敌人',team:'atk',weaponId:'g28',x:PLAYER.x+12,z:PLAYER.z+5};hurtPlayer(30,source,false);hurtPlayer(100,source,true);");
 assert.equal(run('PLAYER.alive'),false);
 assert.ok(run('MATCH.deathRecap'));
 assert.equal(run('MATCH.deathRecap.attacker'),'测试敌人');assert.equal(run('MATCH.deathRecap.weaponId'),'g28');
 assert.equal(run('MATCH.deathRecap.distance'),13);assert.equal(run('MATCH.deathRecap.damage'),100);assert.equal(run('MATCH.deathRecap.absorbed'),20);
 assert.equal(run('MATCH.deathRecap.hits'),2);assert.equal(run('MATCH.deathRecap.headshots'),1);
 run("source.name='已移动';source.x+=30;");assert.equal(run('MATCH.deathRecap.attacker'),'测试敌人');assert.equal(run('MATCH.deathRecap.distance'),13);
 run('updateRespawns(3.1);');assert.equal(run('MATCH.deathRecap'),null);assert.equal(run('MATCH.lifeDamage.hits'),0);
});
test('death recap distinguishes explosions and resets between rounds without changing damage',()=>{
 const run=game();run("startMatch();MATCH.phase='live';PLAYER.armor=0;hurtPlayer(200,null,false,'frag');");
 assert.ok(run('MATCH.deathRecap'));
 assert.equal(run('MATCH.deathRecap.weaponId'),'frag');assert.equal(run('MATCH.deathRecap.distance'),null);assert.equal(run('MATCH.deathRecap.damage'),100);
 run('startRound();');assert.equal(run('MATCH.deathRecap'),null);assert.equal(run('MATCH.lifeDamage.hits'),0);
});

test('damage flash follows actual player damage including explosions and respects invulnerability',()=>{
 const run=game();run("startMatch();MATCH.phase='live';var flashes=[];hurtFlash=head=>flashes.push(head);hurtPlayer(10,null,false,'frag');");
 assert.deepEqual(Array.from(run('flashes')), [false]);
 run('setDebugMode(true);DEBUG.god=true;hurtPlayer(10,null,true);');
 assert.equal(run('flashes.length'),1);
 run('DEBUG.god=false;hurtPlayer(10,null,true);');assert.deepEqual(Array.from(run('flashes')), [false,true]);
});

test('weather rules normalize old saves and apply on every new match including the same map',()=>{
 const run=game();
 assert.equal(run('normalizeSettings({}).weather'),'clear');assert.equal(run('normalizeSettings({timeOfDay:"bad"}).timeOfDay'),'day');
 run("var environments=[];applyBattleEnvironment=r=>environments.push([r.weather,r.timeOfDay]);SETTINGS.weather='rain';SETTINGS.timeOfDay='night';startMatch();SETTINGS.weather='snow';");
 assert.equal(run('MATCH.rules.weather'),'rain');assert.equal(run('MATCH.rules.timeOfDay'),'night');
 run('startMatch();');assert.equal(run('environments.length'),2);assert.equal(run('environments[1][0]'),'snow');
});

test('darkness and fog shorten bot discovery range without bypassing walls or changing close sight',()=>{
 const run=game();run("startMatch();var watcher=BOTS.find(b=>b.team==='atk');watcher.x=watcher.z=0;watcher.y=0;watcher.yaw=0;watcher.alertT=1;MAP.colliders=[];environmentVisibilityAt=()=>0;");
 assert.equal(run('botCanSee(watcher,0,1.56,25)'),false);
 assert.equal(run('botCanSee(watcher,0,1.56,8)'),true);
 run('environmentVisibilityAt=()=>1;');assert.equal(run('botCanSee(watcher,0,1.56,25)'),true);
 run('MAP.colliders=[{x0:-3,x1:3,z0:4,z1:5,y0:0,y1:3}];');assert.equal(run('botCanSee(watcher,0,1.56,8)'),false);
});
