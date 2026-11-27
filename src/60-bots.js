// ─────────────────────────────────────────────────────────────
// 60-bots.js — 可配置小队 AI。A* 走位、视线、
// 反应时间、点射、下包/拆包、包点攻防与碎块死亡。
// ─────────────────────────────────────────────────────────────

const BOTS = [];
const BOTDBG = { thinks: 0, frozen: 0, buy: 0, targets: 0, attack: 0, defend: 0, go: 0, moves: 0 };
const BOT_RIFLE = WEAPONS.botRifle;
function currentBotWeapon(b) { return WEAPONS[b.weaponId] || BOT_RIFLE; }

function initBots() {
  const rules = MATCH.rules || normalizeSettings(SETTINGS);
  BOTS.length = 0;
  for (const team of ['def', 'atk']) {
    const count = rules[team === 'def' ? 'defSize' : 'atkSize'] - (team === 'def' ? 1 : 0);
    const names = BOT_TITLES[team];
    for (let i = 0; i < count; i++) {
      const name = names[i % names.length] + (i >= names.length ? '·' + (Math.floor(i / names.length) + 1) : '');
      const b = makeBot(team, name, MAP.spawns[team][i], BOTS.length);
      b.teamI = i;
      const sp = safeSpawn(team, b.spawn, b);
      if (!sp) throw new Error('出生区没有可用位置：' + team);
      b.x = sp[0]; b.z = sp[1];
      BOTS.push(b);
    }
  }
}

function safeSpawn(team, preferred, who) {
  const units = BOTS.filter(b => b !== who && b.alive);
  if (who !== PLAYER && PLAYER.alive) units.push(PLAYER);
  const points = [preferred, ...MAP.spawns[team]];
  const [x0, x1, z0, z1] = MAP.spawnAreas[team];
  for (let z = z0; z <= z1; z += 1.5) for (let x = x0; x <= x1; x += 1.5) points.push([x, z]);
  let best = null, bestScore = -Infinity;
  for (const p of points) {
    if (!p || botBlocked(p[0], p[1], GAME.radius)) continue;
    const free = units.every(o => dist2(o.x, o.z, p[0], p[1]) >= 0.85 * 0.85);
    if (!free) continue;
    let danger = 50;
    for (const o of units) if (o.team !== team) danger = Math.min(danger, Math.hypot(o.x - p[0], o.z - p[1]));
    const score = danger - Math.hypot(p[0] - preferred[0], p[1] - preferred[1]) * 0.08;
    if (score > bestScore) { best = p; bestScore = score; }
  }
  return best;
}

function makeBot(team, name, sp, idx) {
  const diff = DIFFICULTY[SETTINGS.difficulty] || DIFFICULTY.veteran;
  return {
    id: 'bot' + idx, name, team, x: sp[0], z: sp[1], y: 0, spawn: sp,
    yaw: team === 'atk' ? 0 : PI, aimPitch: 0, hp: GAME.botHp, alive: true,
    crouch: 0, mv: 0, ph: rnd() * TAU, stepAcc: 0, flash: 0, kills: 0, deaths: 0,
    diff, role: 'mid', site: 'A', post: [0, 0], path: null, pathI: 0, pathT: 0, pathTarget: null,
    thinkT: rnd() * 0.4, target: null, targetT: 0, alertT: 0, seenT: 99, reactT: 0,
    burst: 0, fireT: 0, weaponId: 'botRifle', ammo: BOT_RIFLE.mag, reloadT: 0,
    plantT: 0, defuseT: 0, bombCarrier: false, scan: rnd() * TAU, muzzle: new THREE.Vector3(),
    lastHit: null, hurtT: 0, deathT: 0, respawnT: 0, burstPause: 0, postPlant: null,
    lane: 0, stage: 0, departT: 0, cover: null, coverT: 0, coverCd: 0,
    lastSeen: null, memoryT: 0, heard: null, heardT: 0, combatPos: null, combatT: 0, stageT: 0,
    tdmLaneStep: 0, tdmGoalI: 0, tdmHoldT: 0, tdmArrived: false,
  };
}

function resetBots() {
  const site = rnd() < 0.5 ? 'A' : 'B';
  BOTS.attackSite = site;
  BOTS.retrieval = null;
  let atkI = 0, defI = 0;
  for (const b of BOTS) b.alive = false;
  for (const b of BOTS) {
    const p = safeSpawn(b.team, b.spawn, b);
    if (!p) throw new Error('回合出生区没有可用位置：' + b.team);
    b.x = p[0]; b.z = p[1]; b.y = 0; b.hp = GAME.botHp; b.alive = true; b.respawnT = 0;
    b.yaw = b.team === 'atk' ? 0 : PI; b.aimPitch = 0; b.crouch = 0; b.mv = 0; b.flash = 0;
    b.path = null; b.pathI = 0; b.pathT = 0; b.pathTarget = null; b.target = null; b.targetT = 0;
    b.weaponId = botSniperMode() ? (b.teamI % 2 ? 'awm' : 'scout') : 'botRifle';
    b.alertT = 0; b.seenT = 99; b.reactT = 0; b.burst = 0; b.fireT = 0; b.ammo = currentBotWeapon(b).mag; b.reloadT = 0;
    b.plantT = 0; b.defuseT = 0; b.bombCarrier = false; b.deathT = 0; b.hurtT = 0; b.thinkT = rnd() * 0.3;
    b.burstPause = 0; b.postPlant = null; b.cover = null; b.coverT = 0; b.coverCd = 0;
    b.tdmLaneStep = 0; b.tdmGoalI = 0; b.tdmHoldT = 0; b.tdmArrived = false;
    resetBotAwareness(b);
    b.routeI = 0; b.departT = Math.floor(b.teamI / 3) * 0.35 + rnd() * 0.5;
    if (b.team === 'atk') {
      const near = site === 'A' ? -1 : 1;
      const lanes = MATCH.rules?.botTactics === 'assault' ? [near, 0, near] : MATCH.rules?.botTactics === 'flank' ? [near, -near, 0, -near] : [near, 0, -near];
      b.bombCarrier = atkI === 0 && !botSniperMode() && !botTdmMode();
      b.site = site; b.lane = lanes[atkI % lanes.length];
      b.role = b.bombCarrier ? 'carrier' : b.lane === near || MATCH.rules?.botTactics === 'assault' ? 'site' : 'flank';
      b.stage = atkI % MAP.tactics.attackStage[site].length;
      atkI++;
    } else {
      b.site = ['A', 'B', 'mid'][defI % 3];
      b.role = 'hold'; b.lane = botTdmMode() ? defI % 3 - 1 : defI % 2 ? 1 : -1;
      const posts = MAP.tactics.defendPosts[b.site];
      b.post = posts[Math.floor(defI / 3) % posts.length].slice();
      defI++;
    }
  }
}

// ── 移动 ─────────────────────────────────────────────────────
function botBlocked(x, z, r, y = groundHeightAt(x, z, Infinity, r)) {
  return worldBodyBlocked(x, z, r, y, 1.7);
}
function botTravelClear(ax, az, bx, bz, pad = .29) {
  if (MAP.walkSurfaces.some(s => Math.max(ax, bx) + pad > s.x0 && Math.min(ax, bx) - pad < s.x1 && Math.max(az, bz) + pad > s.z0 && Math.min(az, bz) - pad < s.z1)) return navClear(ax, az, bx, bz, pad);
  if (Math.max(Math.abs(ax), Math.abs(bx), Math.abs(az), Math.abs(bz)) + pad > MAP.wallIn) return false;
  const dx = bx - ax, dz = bz - az, length2 = dx * dx + dz * dz;
  const crosses = (x0, x1, z0, z1) => {
    let lo = 0, hi = 1;
    for (const [a, d, min, max] of [[ax, dx, x0, x1], [az, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-8) { if (a <= min || a >= max) return false; }
      else {
        const u = (min - a) / d, v = (max - a) / d;
        lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      }
    }
    return lo < hi && hi > 0 && lo < 1;
  };
  // 连续检测避免0.35m采样点在箱角两侧交替漏检，引起直达/回路每帧切换。
  for (const c of MAP.colliders) {
    if (c.y0 >= 1.7 || c.y1 <= .15) continue;
    if (Math.max(ax, bx) + pad <= c.x0 || Math.min(ax, bx) - pad >= c.x1 || Math.max(az, bz) + pad <= c.z0 || Math.min(az, bz) - pad >= c.z1) continue;
    if (crosses(c.x0 - pad, c.x1 + pad, c.z0, c.z1) || crosses(c.x0, c.x1, c.z0 - pad, c.z1 + pad)) return false;
    for (const x of [c.x0, c.x1]) for (const z of [c.z0, c.z1]) {
      const t = length2 ? clamp(((x - ax) * dx + (z - az) * dz) / length2, 0, 1) : 0;
      if (dist2(ax + dx * t, az + dz * t, x, z) < pad * pad) return false;
    }
  }
  return true;
}
function botMove(b, dx, dz) {
  const r = 0.29, x = b.x, z = b.z;
  BOTDBG.moves++;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps, sz = dz / steps;
    const move = (nx, nz) => {
      const y = walkHeightAt(nx, nz, b.y, r);
      if (y === null) return false;
      b.x = nx; b.z = nz; b.y = y; return true;
    };
    if (move(b.x + sx, b.z + sz)) {}
    else {
      if (sx) move(b.x + sx, b.z);
      if (sz) move(b.x, b.z + sz);
    }
  }
  const moved = Math.hypot(b.x - x, b.z - z);
  if (b.alive && moved > 0) {
    b.stepOrigin ||= [x, z];
    b.stepAcc = Math.min(2.2, (b.stepAcc || 0) + moved);
    if (b.stepAcc >= 2 && dist2(b.x, b.z, ...b.stepOrigin) > .8 * .8) {
      b.stepAcc %= 2; b.stepOrigin = [b.x, b.z];
      if (typeof sfx === 'function') sfx('step', b.x, b.y + .1, b.z, { vol: .65 * (b.crouch > .5 ? .4 : 1) });
    }
  }
  return moved;
}
function setBotPath(b, tx, tz) {
  b.path = navFindPath(b.x, b.z, tx, tz); b.pathI = 0; b.pathT = 0; b.pathTarget = [tx, tz]; b.stuckT = 0;
  if (b.path && b.path.length) {
    while (b.pathI < b.path.length - 1 && botTravelClear(b.x, b.z, b.path[b.pathI + 1].x, b.path[b.pathI + 1].z)) b.pathI++;
  }
}
function botGo(b, tx, tz, dt, speed) {
  BOTDBG.go++;
  const direct = botTravelClear(b.x, b.z, tx, tz);
  if (direct) {
    b.path = null;
  } else if (!b.path || !b.pathTarget || dist2(b.pathTarget[0], b.pathTarget[1], tx, tz) > 1 || b.stuckT > .9) {
    setBotPath(b, tx, tz);
  }
  let wx = tx, wz = tz;
  if (b.path && b.path.length) {
    while (b.pathI < b.path.length - 1 && botTravelClear(b.x, b.z, b.path[b.pathI + 1].x, b.path[b.pathI + 1].z)) b.pathI++;
    wx = b.path[b.pathI].x; wz = b.path[b.pathI].z;
  }
  const dx = wx - b.x, dz = wz - b.z, d = Math.hypot(dx, dz);
  let moved = 0;
  if (d > 0.03) {
    const k = Math.min(d, speed * dt) / d;
    moved = botSteer(b, dx * k, dz * k, dt);
    const wantYaw = Math.atan2(dx, dz);
    b.yaw = angDamp(b.yaw, wantYaw, 8, dt);
  }
  b.stuckT = d > .7 && moved < speed * dt * .15 ? (b.stuckT || 0) + dt : 0;
  b.mv = clamp(moved / Math.max(dt, .001) / 4, 0, 1.1);
  b.ph += dt * (2.0 + speed * 1.5);
  b.crouch = damp(b.crouch, 0, 6, dt);
  return d;
}
function botStop(b, dt) {
  b.mv = damp(b.mv, 0, 10, dt);
  b.ph += dt * 0.4;
  if (b.crouch > 0.01) b.crouch = damp(b.crouch, 0, 5, dt);
}

// ── 战斗 ─────────────────────────────────────────────────────
function botAimAt(b, tx, ty, tz, dt, quick = 0) {
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
  const wantYaw = Math.atan2(dx, dz);
  const wantPitch = Math.atan2(ty - botEye(b), Math.max(0.01, d));
  b.yaw = angDamp(b.yaw, wantYaw, quick ? 18 : 10, dt);
  b.aimPitch = damp(b.aimPitch, wantPitch, quick ? 18 : 10, dt);
  return { dx, dz, d, err: Math.abs(angDiff(wantYaw, b.yaw)) };
}
function botFire(b, tx, ty, tz) {
  if (b.ammo <= 0 || b.reloadT > 0) return;
  const ox = b.x, oy = botEye(b) - 0.05, oz = b.z;
  // 移动换位后重查枪线，不能沿缓存目标向墙里射击。
  if (!losClear(ox, oy, oz, tx, ty, tz)) return;
  const weapon = currentBotWeapon(b);
  b.ammo--; b.fireT = Math.max(weapon.rate, weapon.bolt || 0);
  let dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
  const d = dl;
  const diff = b.diff;
  const err = diff.aim * (0.0038 + d * 0.00042) * (b.mv > 0.35 ? 1.35 : 1) * (b.crouch > 0.5 ? 0.85 : 1) * (0.7 + rnd() * 0.7);
  const [ex, ey, ez] = spreadDir(dx, dy, dz, err);
  const hit = hitscan(ox, oy, oz, ex, ey, ez, weapon.range, b.team, b);
  const mz = b.muzzle;
  fxTracer(mz.x, mz.y, mz.z, hit.x, hit.y, hit.z, 0.9);
  fxMuzzle(mz.x, mz.y, mz.z, ex, ey, ez);
  if (typeof sfx === 'function') sfx(weapon.sound || weapon.id, ox, oy, oz, { vol: 0.85 });
  botNoise(b);
  if (hit.kind === 'player') {
    const fall = 1 - Math.min(0.3, d * 0.004);
    let dmg = weapon.dmg * diff.dmg * fall;
    if (hit.head) dmg *= weapon.headMul;
    hurtPlayer(dmg, b, hit.head);
  } else if (hit.kind === 'bot') {
    if (hit.bot.team !== b.team) {
      const fall = 1 - Math.min(0.3, d * 0.004);
      damageBot(hit.bot, weapon.dmg * diff.dmg * fall * (hit.head ? weapon.headMul : 1), b, hit.head, weapon.id, hit.x, hit.y, hit.z);
      fxBlood(hit.x, hit.y, hit.z, -ex, -ey, -ez);
    }
  } else if (hit.kind === 'world') fxImpact(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, 'concrete', 0.9);
  if (botSniperMode()) {
    chooseSniperRelocation(b, { x: tx, y: ty - 1.35, z: tz });
  }
}

function botEngage(b, tgt, dt, advancing = false) {
  const sniper = botSniperMode();
  if (sniper) {
    botStop(b, dt);
    if (!b.hurtT) b.crouch = damp(b.crouch, 1, 4, dt);
  } else if (!advancing) {
    moveInCombat(b, tgt, dt);
  }
  const ty = tgt.y + (tgt.crouch > 0.5 ? 1.05 : 1.35);
  const a = botAimAt(b, tgt.x, ty, tgt.z, dt, b.reactT <= 0);
  if (b.reloadT > 0) return;
  if (a.err < 0.1 && b.reactT <= 0 && b.fireT <= 0) {
    if (b.burst <= 0) {
      if (b.burstPause > 0) return;
      b.burst = sniper ? 1 : Math.round(lerp(b.diff.burst[0], b.diff.burst[1], rnd()));
      b.burstPause = 0;
    }
    botFire(b, tgt.x, ty, tgt.z);
    b.burst--;
    if (b.burst <= 0) b.burstPause = lerp(b.diff.pause[0], b.diff.pause[1], rnd());
    if (b.ammo <= 0) {
      b.reloadT = currentBotWeapon(b).reload;
      chooseBotCover(b, tgt.ref);
    }
  }
}

function botHurt(b, dmg, attacker, head, weaponId, hx, hy, hz) {
  if (!b.alive) return;
  b.hp -= dmg; b.flash = 0.16; b.hurtT = 0.3;
  b.alertT = Math.max(b.alertT, 4.5);
  b.lastHit = attacker;
  if (attacker === PLAYER) PLAYER.damageDealt += dmg;
  if (typeof sfx === 'function' && rnd() < 0.5) sfx('flesh', hx, hy, hz, { vol: 0.5 });
  if (b.hp <= 0) killBot(b, attacker, head, weaponId, hx, hy, hz);
  else if (attacker && attacker.team !== b.team) {
    if (botSniperMode()) { b.cover = null; b.coverT = 0; chooseSniperRelocation(b, attacker); }
    else chooseBotCover(b, attacker);
  }
  if (attacker && attacker !== PLAYER) { b.alertT = Math.max(b.alertT, 3); }
  if (PLAYER.alive && attacker === PLAYER) b.alertT = Math.max(b.alertT, 4);
  if (typeof syncHUD === 'function') syncHUD();
}

function killBot(b, attacker, head, weaponId, hx, hy, hz) {
  if (!b.alive) return;
  b.alive = false; b.deaths++; b.deathT = 0;
  b.respawnT = respawnsFor(b) && matchLive() ? GAME.respawnDelay : 0;
  b.mv = 0; b.target = null;
  const dirx = hx !== undefined ? clamp(b.x - hx, -1, 1) : -Math.sin(b.yaw);
  const dirz = hz !== undefined ? clamp(b.z - hz, -1, 1) : -Math.cos(b.yaw);
  const pose = botPose(b);
  shatterSoldier(e => rigSoldier(SOLDIER[b.team], e), pose, [dirx * 4, 2.6, dirz * 4]);
  if (b.bombCarrier) {
    b.bombCarrier = false;
    if (typeof bombDropAt === 'function') bombDropAt(b.x, b.z, b);
  }
  if (attacker === PLAYER) {
    PLAYER.kills++;
    PLAYER.cash = Math.min(GAME.cashCap, PLAYER.cash + GAME.cashKill);
    if (typeof killFeed === 'function') killFeed('玩家', b.name, WEAPONS[weaponId] ? WEAPONS[weaponId].tag : 'FRAG', head);
  } else {
    if (attacker) attacker.kills = (attacker.kills || 0) + 1;
    if (typeof killFeed === 'function') killFeed(attacker ? attacker.name : '环境', b.name, weaponId === 'frag' ? 'FRAG' : WEAPONS[weaponId]?.tag || (attacker && attacker.team === 'atk' ? 'AK47' : 'M4A1'), head);
  }
  if (typeof recordMatchKill === 'function') recordMatchKill(attacker, b);
  if (typeof sfx === 'function') sfx('bodyfall', b.x, b.y + 0.7, b.z, { vol: 1 });
  if (typeof checkRoundEnd === 'function') checkRoundEnd();
  if (typeof syncHUD === 'function') syncHUD();
}

// ── 目标点与回合行为 ─────────────────────────────────────────
function botPose(b) {
  return {
    x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.aimPitch, crouch: b.crouch,
    mv: b.mv, ph: b.ph, flash: clamp(b.flash / 0.16, 0, 1) * 0.8, tint: TEAMS[b.team].tint,
  };
}

function botDefend(b, dt) {
  if (botSniperMode()) { botSniperSearch(b, dt); return; }
  if (typeof BOMB !== 'undefined' && BOMB.state === 'planted') {
    const defuser = bombDefender();
    if (defuser !== b) {
      b.defuseT = 0;
      const posts = MAP.tactics.defendPosts[BOMB.site] || MAP.tactics.defendPosts.A;
      const base = posts[b.teamI % posts.length];
      const p = botPositionFor(b, ...base, 'retake:' + BOMB.site, 2);
      if (dist2(b.x, b.z, p[0], p[1]) > .7 * .7) botGo(b, p[0], p[1], dt, 3.9);
      else { botStop(b, dt); botWatchApproach(b, dt); }
      return;
    }
    const d = Math.hypot(BOMB.x - b.x, BOMB.z - b.z);
    if (d > 1.35 || Math.abs(b.y - (BOMB.y || 0)) > .65) {
      botGo(b, BOMB.x, BOMB.z, dt, 3.9);
      b.defuseT = 0;
      b.yaw = angDamp(b.yaw, Math.atan2(BOMB.x - b.x, BOMB.z - b.z), 8, dt);
    } else {
      botStop(b, dt);
      b.crouch = damp(b.crouch, 1, 6, dt);
      b.aimPitch = damp(b.aimPitch, -0.35, 8, dt);
      b.yaw = angDamp(b.yaw, Math.atan2(BOMB.x - b.x, BOMB.z - b.z), 8, dt);
      b.defuseT += dt;
      if (b.defuseT > GAME.defuseTime) {
        b.defuseT = 0;
        if (typeof bombDefusedBy === 'function') bombDefusedBy(b);
      }
    }
    return;
  }
  // 守点：走到岗位后左右观察
  const post = b.post;
  const d = Math.hypot(post[0] - b.x, post[1] - b.z);
  if (d > .7) { botGo(b, post[0], post[1], dt, 4.0); b.defuseT = 0; }
  else {
    botStop(b, dt);
    botWatchApproach(b, dt);
    // 偶尔蹲下
    if (rnd() < dt * 0.05) b.crouch = b.crouch > 0.5 ? 0 : 1;
    b.patrolT += dt;
    if (b.patrolT > 4 + botTactics().hold * 3) {
      const posts = MAP.tactics.defendPosts[b.site];
      b.patrolT = 0; b.patrolI++;
      const base = posts[(Math.floor(b.teamI / 3) + b.patrolI) % posts.length];
      b.post = botPositionFor(b, ...base, 'patrol:' + b.patrolI, 1.7).slice();
    }
  }
}

function botTdmPatrol(b, dt) {
  const p = tdmPatrolGoal(b);
  const goal = botPositionFor(b, ...p, 'tdm:' + b.team + ':' + b.lane + ':' + b.tdmLaneStep + ':' + b.tdmGoalI, 2.1);
  if (Math.hypot(goal[0] - b.x, goal[1] - b.z) > .85) {
    b.tdmArrived = false; b.tdmHoldT = 0;
    botGo(b, goal[0], goal[1], dt, 3.6);
  } else {
    botStop(b, dt); botWatchApproach(b, dt);
    if (!b.tdmArrived) { b.tdmArrived = true; b.tdmHoldT = 1.1 + (b.teamI % 3) * .25; }
    else if (b.tdmHoldT > 0) b.tdmHoldT = Math.max(0, b.tdmHoldT - dt);
    else { if (rnd() < dt * .1) b.crouch = b.crouch > .5 ? 0 : .45; advanceTdmPatrol(b); }
  }
}

function botAttack(b, dt) {
  if (botSniperMode()) { botSniperSearch(b, dt); return; }
  if (typeof BOMB === 'undefined') return;
  b.pushT = Math.max(0, (b.pushT || 0) - dt);
  // 捡包
  if (BOMB.state === 'dropped' && !BOMB.carrier) {
    if (bombRetriever() === b) {
      const d = Math.hypot(BOMB.x - b.x, BOMB.z - b.z);
      if (d > 1.0 || Math.abs(b.y - (BOMB.y || 0)) > .65) { botGo(b, BOMB.x, BOMB.z, dt, 4.3); return; }
      if (typeof bombPickupBy === 'function') bombPickupBy(b);
      return;
    }
  }
  // 三条进攻路线先经过各自入口；捡包和守包不绕回入口。
  if (BOMB.state === 'carried' || BOMB.state === 'dropped') {
    const route = MAP.tactics.attackLanes[b.lane + 1];
    b.routeI = b.routeI || 0;
    while (b.routeI < route.length && dist2(b.x, b.z, ...route[b.routeI]) < 1.2 * 1.2) b.routeI++;
    if (b.routeI < route.length) {
      const p = route[b.routeI];
      botGo(b, p[0], p[1], dt, b.bombCarrier ? 4.0 : 4.3);
      return;
    }
  }
  // 下包
  if (b.bombCarrier && BOMB.state === 'carried') {
    const site = MAP.sites[b.site];
    const d = Math.hypot(site.x - b.x, site.z - b.z);
    if (d < 2.2 && Math.abs(b.y - groundHeightAt(site.x, site.z)) < .65) {
      botStop(b, dt);
      b.crouch = damp(b.crouch, 1, 5, dt);
      b.yaw = angDamp(b.yaw, Math.atan2(site.x - b.x, site.z - b.z), 8, dt);
      b.plantT += dt;
      if (b.plantT > GAME.plantTime) {
        b.plantT = 0; b.bombCarrier = false;
        if (typeof bombPlantedBy === 'function') bombPlantedBy(b, b.site);
      }
      return;
    }
    botGo(b, site.x, site.z, dt, 4.2); return;
  }
  // 已下包：守包
  if (BOMB.state === 'planted') {
    if (!b.postPlant) {
      b.postPlant = botPositionFor(b, BOMB.x, BOMB.z, 'guard:' + BOMB.site, 4.2, 3).slice();
    }
    const post = b.postPlant;
    const d = Math.hypot(post[0] - b.x, post[1] - b.z);
    if (d > .65) botGo(b, post[0], post[1], dt, 3.9);
    else {
      botStop(b, dt);
      botWatchApproach(b, dt, true);
      if (rnd() < dt * 0.07) b.crouch = b.crouch > 0.5 ? 0 : 1;
    }
    return;
  }
  // 进攻阶段
  const st = MAP.tactics.attackStage[b.site];
  const base = st[b.stage % st.length];
  const goal = botPositionFor(b, ...base, 'stage:' + b.site + ':' + b.stage, botTactics().spacing * 1.5);
  const d = Math.hypot(goal[0] - b.x, goal[1] - b.z);
  if (d > .65) botGo(b, goal[0], goal[1], dt, 4.3);
  else {
    botStop(b, dt);
    botWatchApproach(b, dt, true);
    b.stageT += dt;
    if (b.stageT > botTactics().hold) {
      b.stageT = 0; b.stage = (b.stage + 1) % MAP.tactics.attackStage[b.site].length; b.path = null;
    }
  }
}

function botThink(b, dt) {
  BOTDBG.thinks++;
  if (!b.alive) { b.deathT += dt; return; }
  if (b.hurtT > 0) b.hurtT -= dt;
  if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
  if (b.alertT > 0) b.alertT -= dt;
  b.thinkT -= dt;
  const frozen = (typeof MATCH !== 'undefined' && (MATCH.phase === 'freeze' || MATCH.phase === 'ended' || MATCH.phase === 'menu' || MATCH.phase === 'matchover'));
  if (frozen) { BOTDBG.frozen++; botStop(b, dt); b.aimPitch = damp(b.aimPitch, 0, 6, dt); return; }
  if (typeof MATCH !== 'undefined' && MATCH.phase === 'buy') { BOTDBG.buy++; botStop(b, dt); return; }
  b.fireT = Math.max(0, b.fireT - dt);
  b.reactT = Math.max(0, b.reactT - dt);
  b.burstPause = Math.max(0, b.burstPause - dt);
  b.coverCd = Math.max(0, b.coverCd - dt);
  const weapon = currentBotWeapon(b), sniper = botSniperMode(), tdm = botTdmMode();
  if (b.reloadT > 0) {
    b.reloadT = Math.max(0, b.reloadT - dt);
    if (!b.reloadT) b.ammo = weapon.mag;
  }
  // 空枪始终换弹；安全间歇也整理剩余很少的弹药。
  if (!b.reloadT && (b.ammo <= 0 || !b.target && b.seenT > 2 && b.ammo < weapon.mag * .35)) {
    b.reloadT = weapon.reload;
    if (b.lastSeen && !sniper) chooseBotCover(b, b.lastSeen);
  }
  let tgt = observeBots(b, dt);
  const retriever = sniper || tdm ? null : bombRetriever();
  const tactics = botTactics();
  if (!sniper && !tdm && b.team === 'atk' && BOMB.state !== 'planted') {
    b.engageT = tgt || b.lastSeen ? (b.engageT || 0) + dt : 0;
    if (b.engageT > tactics.engage && b.pushT <= 0) { b.pushT = tactics.push; b.engageT = 0; }
  }
  const defuser = !sniper && !tdm && BOMB.state === 'planted' && b.team === 'def' && bombDefender() === b;
  const urgentDefuse = defuser && BOMB.timer < GAME.defuseTime + Math.hypot(BOMB.x - b.x, BOMB.z - b.z) / 3.9 + 4;
  // 携包者 / 捡包者 / 临危拆包者：目标太远时优先完成任务，别在远距离对枪
  if (tgt && !sniper && !tdm) {
    const td = Math.hypot(tgt.x - b.x, tgt.z - b.z);
    if (b.team === 'atk' && b.bombCarrier && BOMB.state === 'carried' && (td > 15 || b.plantT > 0 && td > 6)) tgt = null;
    else if (defuser && (urgentDefuse || b.defuseT > 0 || td > 10)) tgt = null;
    else if (retriever === b && td > 10) tgt = null;
  }
  if (sniper && b.relocateT > 0 && relocateSniper(b, dt)) return;
  if (b.cover && b.coverT > 0 && !urgentDefuse) {
    b.coverT = Math.max(0, b.coverT - dt);
    if (dist2(b.x, b.z, b.cover[0], b.cover[1]) > 0.6 * 0.6) botGo(b, b.cover[0], b.cover[1], dt, 4.0);
    else { botStop(b, dt); b.crouch = damp(b.crouch, 1, 6, dt); }
    if (tgt) botAimAt(b, tgt.x, tgt.y + 1.3, tgt.z, dt);
    if (!b.coverT || !b.reloadT && b.coverT < 1.4 && b.hp > 25) { b.cover = null; b.combatT = 0; }
    return;
  }
  if (tgt) {
    BOTDBG.targets++; b.seenT = 0; b.plantT = 0; b.defuseT = 0;
    const pushing = !sniper && !tdm && b.team === 'atk' && BOMB.state !== 'planted' && Math.hypot(tgt.x - b.x, tgt.z - b.z) > tactics.close;
    const advancing = pushing && b.pushT > 0;
    if (advancing) botAttack(b, dt);
    botEngage(b, tgt, dt, advancing);
    return;
  }
  b.seenT += dt;
  const objective = !sniper && !tdm && (b.bombCarrier || BOMB.state === 'planted' || BOMB.state === 'dropped');
  if (!sniper && !objective && !(b.team === 'atk' && b.pushT > 0) && investigateBot(b, dt)) return;
  if (!tdm && b.departT > 0 && b.team === 'atk') { b.departT -= dt; botStop(b, dt); return; }
  if (sniper && botSniperInvestigateNoise(b, dt)) return;
  if (sniper) botSniperSearch(b, dt);
  else if (tdm) botTdmPatrol(b, dt);
  else if (b.team === 'atk') { BOTDBG.attack++; botAttack(b, dt); }
  else { BOTDBG.defend++; botDefend(b, dt); }
  // 听声观察不暂停推进；否则持续枪声会让全队停在出生路线上。
  if (b.heard && !b.defuseT && !b.plantT) botAimAt(b, b.heard.x, 1.35, b.heard.z, dt, 1);
}

function updateBots(dt) {
  if (SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.freezeBots) return;
  for (const b of BOTS) botThink(b, dt);
  // 简单互斥，避免叠在一起
  for (let i = 0; i < BOTS.length; i++) for (let j = i + 1; j < BOTS.length; j++) {
    const a = BOTS[i], c = BOTS[j];
    if (!a.alive || !c.alive || Math.abs(a.y - c.y) > .65) continue;
    const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.66 && d > 0.001) {
      const push = Math.min(.08, (0.66 - d) * 0.5), nx = dx / d, nz = dz / d;
      const ay = walkHeightAt(a.x - nx * push, a.z - nz * push, a.y), cy = walkHeightAt(c.x + nx * push, c.z + nz * push, c.y);
      if (ay !== null) { a.x -= nx * push; a.z -= nz * push; a.y = ay; }
      if (cy !== null) { c.x += nx * push; c.z += nz * push; c.y = cy; }
    }
  }
}

function renderBots(dt) {
  beginParts();
  for (const b of BOTS) {
    if (!b.alive) continue;
    const pose = botPose(b);
    rigSoldier(SOLDIER[b.team], pose);
    b.muzzle.copy(RIGOUT.muzzle);
  }
  updateDebris(dt, PLAYER.x, PLAYER.z);
  endParts();
}
