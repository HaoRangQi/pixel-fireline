// ─────────────────────────────────────────────────────────────
// 61-match.js — 爆破/狙击状态机、经济、C4、比分与本次生命伤害快照。
// 人数与三态重生使用本场 MATCH.rules 快照。
// ─────────────────────────────────────────────────────────────

const MATCH = {
  phase: 'menu', round: 0, defScore: 0, atkScore: 0,
  timer: 0, phaseT: 0, attackSite: 'A', winner: null, reason: '',
  banner: null, feed: [], playerDefuse: 0, beepT: 0, pendingOver: false,
  roundT: 0, started: false, rules: null, mission: null,
  lifeDamage: { damage: 0, absorbed: 0, hits: 0, headshots: 0, lastHit: null }, deathRecap: null,
};
const BOMB = { state: 'none', x: 0, z: 0, y: 0.1, carrier: null, timer: 0, mesh: null, site: null, defuser: null };

function initMatch() {
  const S = new Soup();
  // C4：黑色壳体、键盘、红灯、线束
  S.box(0.3, 0.13, 0.22, 0, 0.065, 0, C(0x1e2022), { l: L_METAL, rough: 0.5, uvs: 1.4 });
  S.box(0.34, 0.03, 0.26, 0, 0.015, 0, C(0x15171a), { l: L_METAL, rough: 0.6 });
  S.box(0.16, 0.02, 0.12, 0, 0.135, -0.02, C(0x3a3d36), { l: L_PLAIN, rough: 0.4 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) S.box(0.035, 0.008, 0.03, -0.05 + i * 0.05, 0.148, -0.05 + j * 0.045, C(0x60645a), { l: L_PLAIN, jit: 0 });
  S.box(0.035, 0.045, 0.02, 0.11, 0.16, 0.02, C(0x2a2c2a), { l: L_METAL });
  S.box(0.4, 0.006, 0.015, 0, 0.11, 0.11, C(0x8a2a20), { l: L_PLAIN, emis: 0.2, jit: 0 });
  S.box(0.4, 0.006, 0.015, 0, 0.09, 0.1, C(0x2a3a58), { l: L_PLAIN, jit: 0 });
  S.sph(0.022, 0.13, 0.18, 0.0, C(0xff3a20), { w: 6, h: 4, emis: 1, jit: 0, l: L_PLAIN });
  S.box(0.025, 0.04, 0.025, 0.13, 0.115, 0.0, C(0x222426), { l: L_METAL, jit: 0 });
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = true;
  R.scene.add(mesh); BOMB.mesh = mesh;
}

function announce(title, sub, dur = 3, color = '#d8cfae') {
  MATCH.banner = { title: typeof title === 'string' ? msg(title) : title,
    sub: !sub ? '' : typeof sub === 'string' ? msg(sub) : sub, t: 0, dur, color };
}
function modeIs(id) { return !!(MATCH.rules && MATCH.rules.mode === id); }
function isTeamDeathmatch() { return modeIs('tdm'); }
function killFeed(killer, victim, weapon, head) {
  MATCH.feed.unshift({ killer, victim, weapon, head: !!head, t: 0 });
  if (MATCH.feed.length > 5) MATCH.feed.length = 5;
  if (typeof syncHUD === 'function') syncHUD();
}
function clearBombVisual() {
  if (BOMB.mesh) BOMB.mesh.visible = false;
  LT.bomb.intensity = 0;
}

function startMatch() {
  MATCH.rules = normalizeSettings(SETTINGS);
  if (isTeamDeathmatch() || modeIs('sniper')) MATCH.rules.respawnMode = isTeamDeathmatch() ? 'all' : 'off';
  if (MAP.id !== MATCH.rules.mapId) initWorld(MATCH.rules.mapId);
  applyBattleEnvironment(MATCH.rules);
  MATCH.defScore = 0; MATCH.atkScore = 0; MATCH.round = 0; MATCH.winner = null; MATCH.reason = '';
  MATCH.feed.length = 0; MATCH.started = true; MATCH.pendingOver = false;
  MATCH.mission = null;
  PLAYER.nextLoadout = null;
  for (const b of BOTS) b.isMissionTarget = false;
  PLAYER.cash = GAME.cashStart; PLAYER.kills = 0; PLAYER.deaths = 0; PLAYER.damageDealt = 0;
  PLAYER.armor = 0; PLAYER.lostLoadout = false; PLAYER.respawnT = 0;
  PLAYER.slots = { 1: null, 2: 'pistol', 3: 'knife', 4: null };
  PLAYER.mag = { pistol: WEAPONS.pistol.mag }; PLAYER.res = { pistol: WEAPONS.pistol.reserve };
  PLAYER.cur = 'pistol'; PLAYER.curSlot = 2; PLAYER.nades = 0;
  resetPlayerForRound(true);
  initBots();
  startRound();
}

function startRound() {
  MATCH.round++;
  resetLifeDamage();
  MATCH.roundT = 0; MATCH.pendingOver = false; MATCH.playerDefuse = 0;
  clearGrenades(); clearDebris();
  if (PLAYER.lostLoadout) {
    PLAYER.slots = { 1: null, 2: 'pistol', 3: 'knife', 4: null };
    PLAYER.mag = { pistol: WEAPONS.pistol.mag }; PLAYER.res = { pistol: WEAPONS.pistol.reserve };
    PLAYER.cur = 'pistol'; PLAYER.curSlot = 2; PLAYER.lostLoadout = false;
  }
  // 每回合补满弹药
  for (const slot of [1, 2]) {
    const id = PLAYER.slots[slot];
    if (id && WEAPONS[id]) { PLAYER.mag[id] = WEAPONS[id].mag; PLAYER.res[id] = WEAPONS[id].reserve; }
  }
  PLAYER.nades = 0;
  if (PLAYER.slots[4] === 'frag') PLAYER.slots[4] = null;
  if (PLAYER.curSlot === 4) PLAYER.cur = PLAYER.slots[1] || 'pistol', PLAYER.curSlot = WEAPONS[PLAYER.cur].slot;
  resetPlayerForRound(false);
  resetBots();
  if (isTeamDeathmatch()) { startTeamDeathmatch(); return; }
  if (modeIs('sniper')) { startSniperRound(); return; }
  BOTS.attackSite = BOTS.attackSite || 'A';
  MATCH.attackSite = BOTS.attackSite;
  BOMB.state = 'carried'; BOMB.timer = 0; BOMB.site = null; BOMB.defuser = null;
  BOMB.carrier = BOTS.find(b => b.alive && b.bombCarrier) || null;
  if (!BOMB.carrier) {
    const a = BOTS.find(b => b.alive && b.team === 'atk');
    if (a) { a.bombCarrier = true; BOMB.carrier = a; }
  }
  clearBombVisual(); if (BOMB.mesh) BOMB.mesh.visible = true;
  MATCH.phase = 'buy'; MATCH.phaseT = GAME.buyTime; MATCH.timer = GAME.roundTime; MATCH.beepT = 0;
  announce(msg('第 {round} 回合', { round: MATCH.round }), msg('购买阶段 · B 打开购买菜单'), 2.6, '#d8cfae');
  showcaseWeapon(PLAYER.cur);
  if (typeof syncHUD === 'function') syncHUD();
}

function startTeamDeathmatch() {
  MATCH.round = 1;
  MATCH.mission = null;
  for (const b of BOTS) { b.isMissionTarget = false; b.bombCarrier = false; }
  PLAYER.nextLoadout = { ...DEFAULT_TDM_LOADOUT };
  applyTeamLoadout();
  PLAYER.cash = GAME.cashStart; PLAYER.lostLoadout = false;
  BOMB.state = 'none'; BOMB.carrier = null; BOMB.site = null; BOMB.timer = 0; BOMB.defuser = null;
  clearBombVisual(); publishBombState();
  MATCH.phase = 'live'; MATCH.phaseT = 0; MATCH.timer = GAME.tdmTime; MATCH.beepT = 0;
  announce(msg('团队竞技'), msg('率先达到 {target} 击杀，或时间结束时领先', { target: GAME.tdmTarget }), 3, '#a8ff8a');
  showcaseWeapon(PLAYER.cur);
  if (typeof syncHUD === 'function') syncHUD();
}

function applyTeamLoadout() {
  const kit = PLAYER.nextLoadout;
  PLAYER.slots = { 1: kit.primary, 2: kit.secondary, 3: 'knife', 4: kit.frag ? 'frag' : null };
  PLAYER.mag = {}; PLAYER.res = {};
  for (const id of [kit.primary, kit.secondary]) { PLAYER.mag[id] = WEAPONS[id].mag; PLAYER.res[id] = WEAPONS[id].reserve; }
  PLAYER.cur = kit.primary; PLAYER.curSlot = 1; PLAYER.last = null;
  PLAYER.armor = kit.armor ? GAME.playerArmor : 0; PLAYER.nades = kit.frag ? 1 : 0;
  PLAYER.switchT = 0; WEAPON.switchK = 0; showcaseWeapon(PLAYER.cur);
}

function startSniperRound() {
  const target = BOTS.find(b => b.team !== PLAYER.team);
  for (const b of BOTS) b.isMissionTarget = b === target;
  MATCH.mission = { stage: 'target', targetId: target?.id || null, targetName: target?.name || '',
    intel: {x: target.x, y: target.y, z: target.z, r: 2.3}, secureT: 0,
    extract: { x: MAP.playerSpawn.x, y: groundHeightAt(MAP.playerSpawn.x, MAP.playerSpawn.z), z: MAP.playerSpawn.z, r: 2.5 }, extractT: 0 };
  PLAYER.slots = { 1: MATCH.rules.sniperWeapon, 2: null, 3: null, 4: null };
  PLAYER.last = null; PLAYER.nades = 0; PLAYER.armor = 0;
  giveWeapon(PLAYER.slots[1]);
  PLAYER.switchT = 0; WEAPON.switchK = 0;
  for (const b of BOTS) b.bombCarrier = false;
  BOMB.state = 'none'; BOMB.carrier = null; BOMB.site = null; BOMB.timer = 0;
  clearBombVisual(); publishBombState();
  MATCH.phase = 'live'; MATCH.phaseT = 0; MATCH.timer = GAME.sniperTime;
  announce(msg('狙击精英：清除指挥官 {targetName}', { targetName: MATCH.mission.targetName }), msg('清除目标后返回起点并撤离'), 4, '#a8ff8a');
  showcaseWeapon(PLAYER.cur);
  if (typeof syncHUD === 'function') syncHUD();
}
function recordMatchKill(attacker, victim) {
  if (MATCH.phase !== 'live' || !attacker || !victim || attacker.team === victim.team) return;
  if (isTeamDeathmatch()) {
    if (attacker.team === 'def') MATCH.defScore++;
    else if (attacker.team === 'atk') MATCH.atkScore++;
    checkRoundEnd();
    return;
  }
  if (!modeIs('sniper') || !MATCH.mission || MATCH.mission.stage !== 'target' || victim.id !== MATCH.mission.targetId) return;
  MATCH.mission.stage = 'secure'; MATCH.mission.secureT = 0;
  MATCH.mission.intel = { x: victim.x, y: victim.y, z: victim.z, r: 2.3 };
  announce(msg('目标已清除'), msg('前往目标位置，按住 E 回收情报'), 4, '#a8ff8a');
  if (typeof syncHUD === 'function') syncHUD();
}
function endSniperMatch(winner, reason, stage) {
  cancelReload(); PLAYER.firing = PLAYER.ads = PLAYER.scoped = false;
  PLAYER.respawnT = 0; for (const b of BOTS) b.respawnT = 0;
  if (MATCH.mission) MATCH.mission.stage = stage;
  MATCH.reason = typeof reason === 'string' ? msg(reason) : reason; endMatch(winner, MATCH.reason);
  announce(msg(stage === 'done' ? '撤离完成' : '任务失败'), MATCH.reason, 30,
    stage === 'done' ? TEAMS.def.color : TEAMS.atk.color);
}
function endTeamDeathmatch(winner, reason) {
  PLAYER.respawnT = 0; for (const b of BOTS) b.respawnT = 0;
  MATCH.reason = typeof reason === 'string' ? msg(reason) : reason; endMatch(winner, MATCH.reason);
}
function endRound(winner, reason) {
  cancelReload();
  if (MATCH.phase === 'ended' || MATCH.phase === 'matchover') return;
  MATCH.phase = 'ended'; MATCH.phaseT = 4.8; MATCH.winner = winner; MATCH.reason = typeof reason === 'string' ? msg(reason) : reason;
  PLAYER.respawnT = 0;
  for (const b of BOTS) b.respawnT = 0;
  if (winner === 'def') MATCH.defScore++; else MATCH.atkScore++;
  const win = winner === PLAYER.team;
  PLAYER.cash = Math.min(GAME.cashCap, PLAYER.cash + (win ? GAME.cashWin : GAME.cashLoss));
  MATCH.pendingOver = MATCH.defScore >= GAME.winRounds || MATCH.atkScore >= GAME.winRounds;
  announce(msg(winner === 'def' ? '保卫者胜利' : '潜伏者胜利'), MATCH.reason, 4.2, winner === 'def' ? TEAMS.def.color : TEAMS.atk.color);
  if (typeof sfx === 'function') sfx(win ? 'win' : 'lose', PLAYER.x, PLAYER.y, PLAYER.z, { vol: 0.9 });
  if (typeof syncHUD === 'function') syncHUD();
}
function endMatch(winner = undefined, reason = undefined) {
  MATCH.phase = 'matchover';
  MATCH.winner = winner === undefined ? MATCH.defScore === MATCH.atkScore ? null : MATCH.defScore > MATCH.atkScore ? 'def' : 'atk' : winner;
  if (reason !== undefined) MATCH.reason = reason;
  announce(msg(!MATCH.winner ? '平局' : MATCH.winner === 'def' ? '保卫者赢得比赛' : '潜伏者赢得比赛'),
    msg('{defScore} : {atkScore}', { defScore: MATCH.defScore, atkScore: MATCH.atkScore }), 30, '#d8cfae');
  if (typeof syncHUD === 'function') syncHUD();
}
function restartMatch() {
  BOMB.state = 'none'; clearBombVisual();
  clearGrenades();
  clearDebris(); MATCH.feed.length = 0;
  startMatch();
}

function checkRoundEnd() {
  if (MATCH.phase !== 'live' && MATCH.phase !== 'planted') return;
  if (isTeamDeathmatch()) {
    if (MATCH.defScore >= GAME.tdmTarget || MATCH.atkScore >= GAME.tdmTarget) {
      endTeamDeathmatch(MATCH.defScore > MATCH.atkScore ? 'def' : 'atk', msg('击杀目标已达成'));
    } else if (MATCH.timer <= 0) {
      const winner = MATCH.defScore === MATCH.atkScore ? null : MATCH.defScore > MATCH.atkScore ? 'def' : 'atk';
      endTeamDeathmatch(winner, msg(MATCH.defScore === MATCH.atkScore ? '时间结束 · 平局' : '时间结束 · 击杀数领先'));
    }
    return;
  }
  if (modeIs('sniper')) {
    if (MATCH.timer <= 0 && MATCH.mission && !['done', 'failed'].includes(MATCH.mission.stage)) {
      endSniperMatch('atk', msg('任务超时'), 'failed');
    }
    return;
  }
  const atkAlive = BOTS.filter(b => b.team === 'atk' && (b.alive || b.respawnT > 0)).length;
  const defAlive = BOTS.filter(b => b.team === 'def' && (b.alive || b.respawnT > 0)).length + (PLAYER.alive || PLAYER.respawnT > 0 ? 1 : 0);
  const atkCanRespawn = BOTS.some(b => b.team === 'atk' && respawnsFor(b));
  const defCanRespawn = respawnsFor(PLAYER) || BOTS.some(b => b.team === 'def' && respawnsFor(b));
  if (MATCH.phase === 'live') {
    if (atkAlive === 0 && !atkCanRespawn) return endRound('def', '潜伏者全部被歼灭');
    if (defAlive === 0 && !defCanRespawn) return endRound('atk', '保卫者全部被歼灭');
    if (MATCH.timer <= 0) return endRound('def', '时间耗尽');
  } else {
    if (defAlive === 0 && !defCanRespawn) return endRound('atk', '保卫者全部被歼灭');
    if (BOMB.state === 'defused') return endRound('def', '炸弹已拆除');
    if (BOMB.state === 'exploded') return endRound('atk', '炸弹爆炸');
  }
}

function respawnsFor(who) {
  if (modeIs('sniper')) return false;
  if (isTeamDeathmatch()) return true;
  const mode = MATCH.rules && MATCH.rules.respawnMode || 'all';
  return mode === 'all' || mode === 'player' && who === PLAYER;
}
function respawnPlayer() {
  if (modeIs('sniper')) return false;
  const p = safeSpawn('def', [MAP.playerSpawn.x, MAP.playerSpawn.z], PLAYER);
  if (!p) return false;
  resetLifeDamage();
  const ammo = { mag: { ...PLAYER.mag }, res: { ...PLAYER.res }, nades: PLAYER.nades };
  resetPlayerForRound(false);
  PLAYER.mag = ammo.mag; PLAYER.res = ammo.res; PLAYER.nades = ammo.nades;
  if (isTeamDeathmatch()) {
    applyTeamLoadout();
  }
  PLAYER.x = p[0]; PLAYER.z = p[1]; PLAYER.lostLoadout = false;
  if (typeof syncHUD === 'function') syncHUD();
  return true;
}
function updateRespawns(dt) {
  if (UI.paused || UI.shopOpen || UI.debugOpen || MATCH.phase !== 'live' && MATCH.phase !== 'planted') return;
  if (!PLAYER.alive && PLAYER.respawnT > 0 && respawnsFor(PLAYER)) {
    PLAYER.respawnT = Math.max(0, PLAYER.respawnT - dt);
    if (!PLAYER.respawnT && !respawnPlayer()) PLAYER.respawnT = 0.25;
  }
  for (const b of BOTS) {
    if (b.alive || b.respawnT <= 0 || !respawnsFor(b)) continue;
    b.respawnT = Math.max(0, b.respawnT - dt);
    if (b.respawnT) continue;
    const p = safeSpawn(b.team, b.spawn, b);
    if (!p) { b.respawnT = 0.25; continue; }
    b.x = p[0]; b.z = p[1]; b.y = 0; b.hp = GAME.botHp; b.alive = true; b.deathT = 0;
    b.mv = 0; b.path = null; b.pathI = 0; b.pathT = 0; b.pathTarget = null; b.target = null;
    b.yaw = b.team === 'atk' ? 0 : PI; b.aimPitch = 0; b.crouch = 0; b.flash = 0;
    b.alertT = 0; b.reactT = 0; b.seenT = 99; b.ammo = currentBotWeapon(b).mag; b.reloadT = 0;
    b.fireT = 0; b.plantT = 0; b.defuseT = 0; b.bombCarrier = false;
    b.burst = 0; b.burstPause = 0; b.cover = null; b.coverT = 0; b.coverCd = 0; b.postPlant = null;
    resetBotAwareness(b);
    b.thinkT = rnd() * 0.2; b.departT = rnd() * 0.5; b.routeI = 0;
    if (typeof syncHUD === 'function') syncHUD();
  }
}

// ── 炸弹 ─────────────────────────────────────────────────────
function bombDropAt(x, z, by) {
  if (isTeamDeathmatch() || modeIs('sniper')) return;
  if (BOMB.state !== 'carried' && BOMB.state !== 'dropped') return;
  BOMB.state = 'dropped'; BOMB.carrier = null; BOMB.x = clamp(x, -MAP.wallIn, MAP.wallIn); BOMB.z = clamp(z, -MAP.wallIn, MAP.wallIn);
  BOMB.y = groundHeightAt(BOMB.x, BOMB.z) + 0.02;
  for (const b of BOTS) b.bombCarrier = false;
  announce(msg('炸弹掉落'), msg('潜伏者需要拾取 C4'), 2, '#e8a24a');
  if (typeof sfx === 'function') sfx('bombdrop', BOMB.x, 0.4, BOMB.z, { vol: 0.8 });
  if (typeof syncHUD === 'function') syncHUD();
}
function bombPickupBy(b) {
  if (isTeamDeathmatch() || modeIs('sniper')) return;
  if (BOMB.state !== 'dropped' || !b || !b.alive) return;
  BOMB.state = 'carried'; BOMB.carrier = b; b.bombCarrier = true;
  // 捡包已完成重新集结，直接推进包点，不重走开局入口（包括重生后捡包）。
  b.routeI = MAP.tactics.attackLanes[b.lane + 1].length;
  announce(msg('{name} 拾取了炸弹', { name: b.name }), '', 1.6, '#e8a24a');
  if (typeof syncHUD === 'function') syncHUD();
}
function bombPlantedBy(b, site) {
  if (isTeamDeathmatch() || modeIs('sniper')) return;
  if (BOMB.state !== 'carried') return;
  BOMB.state = 'planted'; BOMB.carrier = null; BOMB.site = site || b.site;
  BOMB.x = b.x; BOMB.z = b.z; BOMB.y = b.y + 0.02; BOMB.timer = GAME.bombTime; BOMB.defuser = null;
  b.bombCarrier = false;
  MATCH.phase = 'planted'; MATCH.timer = GAME.bombTime; MATCH.beepT = 0;
  announce(msg('炸弹已安放'), msg('C4 将在 {time} 秒后爆炸', { time: GAME.bombTime }), 3, '#ff7a4a');
  killFeed(b.name, 'A/B 点', 'C4', false);
  if (typeof sfx === 'function') sfx('plant', BOMB.x, 0.4, BOMB.z, { vol: 1 });
  if (typeof checkRoundEnd === 'function') checkRoundEnd();
  if (typeof syncHUD === 'function') syncHUD();
}
function bombDefusedBy(who) {
  if (isTeamDeathmatch() || modeIs('sniper')) return;
  if (BOMB.state !== 'planted') return;
  BOMB.state = 'defused'; BOMB.defuser = who;
  if (who === PLAYER) {
    PLAYER.cash = Math.min(GAME.cashCap, PLAYER.cash + GAME.cashDefuse);
    killFeed('玩家', '炸弹', '拆弹', false);
  } else if (who && who.name) killFeed(who.name, '炸弹', '拆弹', false);
  announce(msg('炸弹已拆除'), who === PLAYER ? msg('干得漂亮') : (who && who.name ? msg('{name} 拆除了炸弹', { name: who.name }) : ''), 3, TEAMS.def.color);
  if (typeof sfx === 'function') sfx('defuse', BOMB.x, 0.3, BOMB.z, { vol: 1 });
  endRound('def', '炸弹已拆除');
}
function bombExploded() {
  if (isTeamDeathmatch() || modeIs('sniper')) return;
  if (BOMB.state !== 'planted') return;
  BOMB.state = 'exploded';
  // 先锁定结算，爆炸伤害回调不能新建重生队列或抢先结束回合。
  endRound('atk', '炸弹爆炸');
  fxExplosion(BOMB.x, 0.3, BOMB.z, 2.6);
  if (typeof sfx === 'function') sfx('explode', BOMB.x, 0.5, BOMB.z, { vol: 1.5 });
  PLAYER.shake = Math.max(PLAYER.shake, 1);
  const R0 = 13;
  for (const b of BOTS) {
    if (!b.alive) continue;
    const d = Math.hypot(b.x - BOMB.x, b.z - BOMB.z);
    if (d > R0) continue;
    const dmg = 180 * Math.pow(1 - d / R0, 1.4);
    if (typeof botHurt === 'function') botHurt(b, dmg, null, false, 'frag', b.x, b.y + 1, b.z);
  }
  if (PLAYER.alive) {
    const d = Math.hypot(PLAYER.x - BOMB.x, PLAYER.z - BOMB.z);
    if (d < R0) hurtPlayer(180 * Math.pow(1 - d / R0, 1.4), null, false, 'c4');
  }
  killFeed('C4', MAP.name, '爆炸', false);
}

function updateBomb(dt, t) {
  const mesh = BOMB.mesh; if (!mesh) return;
  if (BOMB.state === 'carried' && BOMB.carrier && BOMB.carrier.alive) {
    const b = BOMB.carrier;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    mesh.visible = true;
    mesh.position.set(b.x - fx * 0.22, 1.02 + b.y - b.crouch * 0.35, b.z - fz * 0.22);
    mesh.rotation.set(0.15, b.yaw, 0.1);
    LT.bomb.intensity = 0;
  } else if (BOMB.state === 'dropped') {
    mesh.visible = true; mesh.position.set(BOMB.x, BOMB.y + 0.02, BOMB.z); mesh.rotation.set(0, t * 0.2, 0);
    LT.bomb.position.set(BOMB.x, 0.5, BOMB.z);
    LT.bomb.color.setHex(0xff3a1a);
    LT.bomb.intensity = 3 + Math.sin(t * 8) * 2;
  } else if (BOMB.state === 'planted') {
    mesh.visible = true; mesh.position.set(BOMB.x, BOMB.y + 0.02, BOMB.z); mesh.rotation.set(0, 0.4, 0);
    LT.bomb.position.set(BOMB.x, 0.55, BOMB.z);
    LT.bomb.color.setHex(0xff2a12);
    const f = BOMB.timer < 12 ? (0.5 + 0.5 * Math.sin(t * 22)) : (0.5 + 0.5 * Math.sin(t * 9));
    LT.bomb.intensity = 4 + f * 10;
    // 闪灯球由材质常亮表示，光强负责氛围
  } else {
    mesh.visible = false;
    LT.bomb.intensity = 0;
  }
}

// ── 购买 ─────────────────────────────────────────────────────
function buyItem(id) {
  const sniper = modeIs('sniper'), tdm = isTeamDeathmatch();
  if (sniper) return { ok: false, msg: msg('任务中不可换装；按 R 装填现有弹药') };
  if (tdm && MATCH.phase !== 'live') return { ok: false, msg: msg('比赛进行时可选择重生装备') };
  if (!tdm && MATCH.phase !== 'buy') return { ok: false, msg: msg('现在不能购买') };
  const item = SHOP.find(s => s.id === id); if (!item) return { ok: false, msg: msg('无此商品') };
  if (tdm) {
    const kit = PLAYER.nextLoadout;
    if (loadoutHasItem(kit, item)) return { ok: false, msg: msg('已选为重生装备') };
    if (item.kind === 'armor') kit.armor = true;
    else if (item.kind === 'nade') kit.frag = true;
    else kit[WEAPONS[id].slot === 1 ? 'primary' : 'secondary'] = id;
    if (typeof syncShop === 'function') syncShop();
    return { ok: true, msg: msg('已选择 {item} · 下次重生生效', {item: item.name}) };
  }
  const free = SETTINGS.debugMode || tdm;
  if (!free && PLAYER.cash < item.price) return { ok: false, msg: msg('资金不足') };
  if (item.kind === 'weapon') {
    if (PLAYER.slots[1] === id || PLAYER.slots[2] === id) return { ok: false, msg: msg('已拥有该武器') };
    if (!free) PLAYER.cash -= item.price;
    giveWeapon(id);
    if (typeof sfx === 'function') sfx('buy', PLAYER.x, PLAYER.y + 1, PLAYER.z);
  } else if (item.kind === 'armor') {
    if (PLAYER.armor >= GAME.playerArmor) return { ok: false, msg: msg('护甲已满') };
    if (!free) PLAYER.cash -= item.price; PLAYER.armor = GAME.playerArmor;
    if (typeof sfx === 'function') sfx('buy', PLAYER.x, PLAYER.y + 1, PLAYER.z);
  } else if (item.kind === 'nade') {
    if (PLAYER.nades > 0) return { ok: false, msg: msg('本回合已有手雷') };
    if (!free) PLAYER.cash -= item.price; PLAYER.nades = 1; PLAYER.slots[4] = 'frag';
    if (typeof sfx === 'function') sfx('buy', PLAYER.x, PLAYER.y + 1, PLAYER.z);
  }
  if (typeof syncHUD === 'function') syncHUD();
  if (typeof syncShop === 'function') syncShop();
  return { ok: true, msg: free ? msg(tdm ? '免费领取：{item}' : '调试免费：{item}', { item: item.name })
    : msg('已购买 {item} · 花费 ${price} · 余额 ${cash}', { item: item.name, price: item.price, cash: PLAYER.cash }) };
}

function updateMissionObjective(dt) {
  const mission = MATCH.mission;
  if (UI.paused || UI.shopOpen || UI.debugOpen) return;
  if (!modeIs('sniper') || MATCH.phase !== 'live') return;
  const action = missionInteractionStatus(mission, PLAYER);
  if (!action.active) return;
  const key = action.secure ? 'secureT' : 'extractT';
  if (!action.ready || !INPUT.use) { mission[key] = 0; return; }
  mission[key] += dt;
  if (mission[key] < action.duration) return;
  if (action.secure) {
    mission.stage = 'extract'; mission.extractT = 0;
    announce(msg('情报已回收'), msg('返回撤离点并按住 E'), 4, '#a8ff8a');
    if (typeof syncHUD === 'function') syncHUD();
  } else {
    endSniperMatch('def', msg('任务完成'), 'done');
    if (typeof syncHUD === 'function') syncHUD();
  }
}

// ── 玩家死亡回调 ─────────────────────────────────────────────
function resetLifeDamage() {
  MATCH.lifeDamage = { damage: 0, absorbed: 0, hits: 0, headshots: 0, lastHit: null };
  MATCH.deathRecap = null;
}
function recordPlayerHit({ attacker, head, damage, absorbed, weaponId }) {
  const life = MATCH.lifeDamage;
  life.damage += damage; life.absorbed += absorbed; life.hits++; life.headshots += head ? 1 : 0;
  life.lastHit = {
    attacker: attacker?.name || (weaponId === 'c4' ? 'C4 爆炸' : '爆炸'), weaponId, head: !!head,
    distance: attacker ? Math.hypot(attacker.x - PLAYER.x, attacker.z - PLAYER.z) : null,
  };
}
function onPlayerDied(attacker, head) {
  const life = MATCH.lifeDamage;
  MATCH.deathRecap = life.lastHit ? { ...life.lastHit, damage: life.damage, absorbed: life.absorbed, hits: life.hits, headshots: life.headshots } : null;
  const respawning = respawnsFor(PLAYER) && matchLive();
  PLAYER.respawnT = respawning ? GAME.respawnDelay : 0;
  PLAYER.lostLoadout = !respawning;
  PLAYER.armor = 0;
  const tag = WEAPONS[MATCH.deathRecap?.weaponId]?.tag || (attacker && attacker.team ? 'AK47' : 'C4');
  killFeed(attacker ? attacker.name : MAP.name, '玩家', attacker ? tag : '爆炸', head);
  if (modeIs('sniper') && MATCH.phase === 'live' && MATCH.mission && !['done', 'failed'].includes(MATCH.mission.stage)) {
    endSniperMatch('atk', msg('你已阵亡'), 'failed');
  }
  recordMatchKill(attacker, PLAYER);
  if (typeof syncHUD === 'function') syncHUD();
  checkRoundEnd();
}

// ── 主更新 ───────────────────────────────────────────────────
function updateMatch(dt) {
  if (UI.paused || UI.shopOpen || UI.debugOpen) return;
  const t = SH.uTime.value;
  if (MATCH.banner) { MATCH.banner.t += dt; if (MATCH.banner.t > MATCH.banner.dur) MATCH.banner = null; }
  for (const f of MATCH.feed) f.t += dt;
  if (MATCH.phase === 'menu' || MATCH.phase === 'matchover') return;
  updateRespawns(dt);
  const frozen = typeof DEBUG !== 'undefined' && DEBUG.freezeTimer;
  if (MATCH.rules?.mode === 'sniper') {
    if (MATCH.phase === 'live' && !frozen) MATCH.timer = Math.max(0, MATCH.timer - dt);
    checkRoundEnd();
    if (MATCH.phase === 'live') updateMissionObjective(dt);
    return;
  }
  if (isTeamDeathmatch()) {
    if (!frozen) MATCH.timer = Math.max(0, MATCH.timer - dt);
    checkRoundEnd();
    return;
  }
  if (MATCH.phase === 'buy') {
    if (!frozen) MATCH.phaseT -= dt;
    if (MATCH.phaseT <= 0) {
      MATCH.phase = 'live'; MATCH.timer = GAME.roundTime;
      announce(msg('行动开始'), msg('守住 A/B 点，阻止爆破'), 2.2, '#d8cfae');
      if (typeof sfx === 'function') sfx('go', PLAYER.x, PLAYER.y + 1, PLAYER.z);
      if (typeof syncHUD === 'function') syncHUD();
    }
  } else if (MATCH.phase === 'live') {
    if (!frozen) MATCH.timer -= dt;
    if (MATCH.timer <= 0) { MATCH.timer = 0; endRound('def', '时间耗尽'); }
  } else if (MATCH.phase === 'planted') {
    if (!frozen) MATCH.timer -= dt;
    BOMB.timer = Math.max(0, MATCH.timer);
    MATCH.playerDefuse = 0;
    if (PLAYER.alive) {
      PLAYER.defuseT = PLAYER.defuseT || 0;
      const near = dist2(PLAYER.x, PLAYER.z, BOMB.x, BOMB.z) < 1.6 * 1.6 && Math.abs(PLAYER.y - BOMB.y) < .65;
      const holding = (typeof INPUT !== 'undefined' && INPUT.use) && near && Math.hypot(PLAYER.vx, PLAYER.vz) < 0.6;
      if (holding) {
        PLAYER.defuseT += dt; MATCH.playerDefuse = clamp(PLAYER.defuseT / GAME.defuseTime, 0, 1);
        if (PLAYER.defuseT >= GAME.defuseTime) { PLAYER.defuseT = 0; bombDefusedBy(PLAYER); }
      } else PLAYER.defuseT = 0;
    }
    // C4 蜂鸣
    if (!frozen) MATCH.beepT -= dt;
    if (!frozen && MATCH.beepT <= 0) {
      const k = clamp(MATCH.timer / GAME.bombTime, 0, 1);
      MATCH.beepT = 0.22 + k * 1.0;
      if (typeof sfx === 'function') sfx('beep', BOMB.x, 0.3, BOMB.z, { vol: 0.7 + (1 - k) * 0.5 });
    }
    if (MATCH.timer <= 0) { MATCH.timer = 0; bombExploded(); }
  } else if (MATCH.phase === 'ended') {
    if (!frozen) MATCH.phaseT -= dt;
    if (MATCH.phaseT <= 0) {
      if (MATCH.pendingOver) endMatch();
      else startRound();
    }
  }
  // 炸弹携带者死亡后保险
  if (BOMB.state === 'carried') {
    if (!BOMB.carrier || !BOMB.carrier.alive) {
      const c = BOMB.carrier;
      bombDropAt(c ? c.x : 0, c ? c.z : 0, c);
    }
  }
  updateBomb(dt, t);
  publishBombState();
}
function publishBombState() {
  if (typeof BOMBSTATE !== 'undefined') {
    BOMBSTATE.x = BOMB.x; BOMBSTATE.z = BOMB.z; BOMBSTATE.state = BOMB.state;
  }
}
