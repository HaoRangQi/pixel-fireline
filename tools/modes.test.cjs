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
const SOURCES = ['00-util.js', '01-i18n.js', '02-i18n-core.js', '02-i18n-match.js', '02-i18n-ui.js', '05-data.js', '06-arsenal.js',
  '07-modern-arsenal.js', '10-gfx.js', '26-map-data.js', '30-world.js', '50-soldier.js',
  '49-modern-models.js', '49-viewmodels.js', '51-weapon.js', '52-viewmodel-motion.js',
  '59-bot-tactics.js', '60-bots.js', '61-match.js', '63-mode-objectives.js', '62-debug.js'];

function game() {
  const noop = () => {};
  const c = vm.createContext({ console, location: { hash: '' },
    SH: { uTime: { value: 0 } }, LT: { bomb: { intensity: 0 } },
    R: { scene: { remove: noop }, cam: { position: { x: 0, y: 1.62, z: 23.6 } } },
    INPUT: { keys: {}, use: false, mouseL: false, mouseR: false },
    UI: { paused: false, shopOpen: false, debugOpen: false },
    syncHUD: noop, syncShop: noop, sfx: noop, hurtFlash: noop, applyBattleEnvironment: noop,
    fxBlood: noop, fxTracer: noop, fxMuzzle: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(c);
  for (const f of SOURCES) {
    const p = path.join(ROOT, 'src', f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), c, { filename: f });
  }
  vm.runInContext('shatterSoldier=()=>{};initBots();', c);
  return code => vm.runInContext(code, c);
}

test('TDM starts a free-loadout live match with no C4 and ends on its kill target', () => {
  const run = game();
  run("SETTINGS.mode='tdm'; startMatch();");
  assert.equal(run('MATCH.phase'), 'live');
  assert.equal(run('MATCH.rules.mode'), 'tdm');
  assert.equal(run('MATCH.timer'), run('GAME.tdmTime'));
  assert.equal(run('BOMB.state'), 'none');
  assert.ok(run('PLAYER.slots[1]'));
  run("var foe=BOTS.find(b=>b.team==='atk'); MATCH.defScore=GAME.tdmTarget-1; damageBot(foe,999,PLAYER,false,'m4',foe.x,1,foe.z);");
  assert.equal(run('MATCH.defScore'), run('GAME.tdmTarget'));
  assert.equal(run('MATCH.phase'), 'matchover');
  assert.equal(run('MATCH.winner'), 'def');
});

test('sniper mission marks a target, requires extraction, and never respawns', () => {
  const run = game();
  run("SETTINGS.mode='sniper'; startMatch();");
  assert.equal(run('MATCH.phase'), 'live');
  assert.equal(run('MATCH.mission.stage'), 'target');
  assert.equal(run('MATCH.rules.respawnMode'), 'off');
  assert.equal(run('BOTS.filter(b=>b.isMissionTarget).length'), 1);
  const target = run('BOTS.find(b=>b.isMissionTarget)');
  run(`damageBot(BOTS.find(b=>b.id==='${target.id}'),999,PLAYER,false,'scout',0,1,0);`);
  assert.equal(run('MATCH.phase'), 'live', 'target kill alone is not victory');
  assert.equal(run('MATCH.mission.stage'), 'extract');
  run('PLAYER.x=MAP.playerSpawn.x;PLAYER.z=MAP.playerSpawn.z;INPUT.use=true;for(let i=0;i<39;i++)updateMatch(.05);');
  assert.equal(run('MATCH.mission.stage'), 'extract', 'hold must complete two seconds');
  run('updateMatch(.1);');
  assert.equal(run('MATCH.mission.stage'), 'done');
  assert.equal(run('MATCH.phase'), 'matchover');
  assert.equal(run('MATCH.winner'), 'def');
});

test('sniper death and timeout fail the mission; ordinary bomb custom respawn remains respected', () => {
  const run = game();
  run("SETTINGS.mode='sniper'; startMatch(); hurtPlayer(999,null,false);");
  assert.equal(run('MATCH.mission.stage'), 'failed');
  assert.equal(run('MATCH.phase'), 'matchover');
  assert.equal(run('MATCH.winner'), 'atk');
  assert.equal(run('PLAYER.respawnT'), 0);

  run("SETTINGS.mode='bomb';SETTINGS.respawnMode='player';startMatch();");
  assert.equal(run('MATCH.rules.respawnMode'), 'player');
  assert.equal(run("respawnsFor(PLAYER)"), true);
  assert.equal(run("respawnsFor(BOTS[0])"), false);
});

test('sniper extraction stops on movement, release, height, and pauses; timeout still fails after target kill', () => {
 const run=game();run("SETTINGS.mode='sniper';startMatch();var foe=BOTS.find(b=>b.isMissionTarget);damageBot(foe,999,PLAYER,false,'scout',0,1,0);PLAYER.x=MATCH.mission.extract.x;PLAYER.z=MATCH.mission.extract.z;INPUT.use=true;");
 run('updateMatch(.6);');assert.equal(run('MATCH.mission.extractT'),.6);
 run('UI.paused=true;var before=MATCH.timer;updateMatch(2);');assert.equal(run('MATCH.mission.extractT'),.6);assert.equal(run('MATCH.timer'),run('before'));
 run('UI.paused=false;INPUT.use=false;updateMatch(.1);');assert.equal(run('MATCH.mission.extractT'),0);
 run('INPUT.use=true;PLAYER.vx=1;updateMatch(3);');assert.equal(run('MATCH.mission.extractT'),0);
 run('PLAYER.vx=0;PLAYER.y=3;updateMatch(3);');assert.equal(run('MATCH.mission.extractT'),0);
 run('PLAYER.y=0;MATCH.timer=.01;updateMatch(.02);');assert.equal(run('MATCH.mission.stage'),'failed');assert.equal(run('text(MATCH.reason)'),'任务超时');
 run("SETTINGS.mode='tdm';startMatch();");assert.equal(run('MATCH.mission'),null);assert.equal(run('BOTS.some(b=>b.isMissionTarget)'),false);
});
