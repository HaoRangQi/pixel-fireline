// 59-bot-tactics.js — 观测记忆、声源、交战位置与掩体；60-bots拥有行动优先级。

const BOT_TACTICS = {
  balanced: { engage: 3.2, push: 2.5, close: 10, hold: 1.2, spacing: 1.25 },
  assault: { engage: 1.4, push: 3.5, close: 6, hold: .3, spacing: 1.1 },
  flank: { engage: 2.2, push: 3.0, close: 8, hold: .7, spacing: 1.55 },
};
function botTactics() { return BOT_TACTICS[MATCH.rules?.botTactics] || BOT_TACTICS.balanced; }
function botSniperMode() { return MATCH.rules?.mode === 'sniper'; }

function botPositionFor(b, x, z, key, radius = 1.8, minRadius = 0) {
  if (b.slot?.key === key) return b.slot.point;
  const candidates = minRadius ? [] : [[x, z]];
  for (const r of [radius, radius * 1.6]) for (let i = 0; i < 12; i++) {
    const a = ((b.teamI || 0) * 2.39996 + i * TAU / 12);
    candidates.push([x + Math.sin(a) * r, z + Math.cos(a) * r]);
  }
  let best = [x, z], score = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const p = candidates[i];
    if (botBlocked(...p, .35) || !botTravelClear(x, z, ...p)) continue;
    let crowded = 0;
    for (const o of BOTS) if (o !== b && o.alive && o.team === b.team) {
      const q = o.slot?.point;
      if (q) crowded += Math.max(0, 2.3 - Math.hypot(p[0] - q[0], p[1] - q[1])) * 12;
      crowded += Math.max(0, 1.3 - Math.hypot(p[0] - o.x, p[1] - o.z)) * 4;
    }
    const value = crowded + i * .025 + Math.hypot(p[0] - b.x, p[1] - b.z) * .015;
    if (value < score) { best = p; score = value; }
  }
  b.slot = { key, point: best };
  return best;
}

function botSteer(b, dx, dz, dt) {
  const step = Math.hypot(dx, dz);
  if (!step) return 0;
  const ux = dx / step, uz = dz / step, space = botTactics().spacing;
  let sx = 0, sz = 0;
  for (const o of BOTS) {
    if (o === b || !o.alive || o.team !== b.team || Math.abs(o.y - b.y) > .65) continue;
    const ax = b.x - o.x, az = b.z - o.z, d = Math.hypot(ax, az);
    if (d >= space || d < .001 || !botTravelClear(b.x, b.z, o.x, o.z, .05)) continue;
    const strength = (space - d) / space;
    sx += ax / d * strength; sz += az / d * strength;
    // 同向入口排队时保留侧向超越空间，不把纵向排斥放大成后退。
    if ((o.x - b.x) * ux + (o.z - b.z) * uz > 0 && Math.abs(ax * uz - az * ux) < .5) {
      const side = (b.teamI || 0) % 2 ? 1 : -1;
      sx += uz * side * strength; sz -= ux * side * strength;
    }
  }
  let vx = ux + sx * 1.25, vz = uz + sz * 1.25;
  const forward = vx * ux + vz * uz;
  if (forward < .25) { vx += ux * (.25 - forward); vz += uz * (.25 - forward); }
  const len = Math.hypot(vx, vz) || 1;
  const nx = vx / len * step, nz = vz / len * step;
  return botTravelClear(b.x, b.z, b.x + nx, b.z + nz) ? botMove(b, nx, nz) : botMove(b, dx, dz);
}

// ── 视线 / 听觉 ──────────────────────────────────────────────
function botEye(b) { return b.y + (b.crouch > 0.5 ? 1.12 : 1.52); }
function botCanSee(b, tx, ty, tz) {
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
  const visibility = typeof environmentVisibilityAt === 'function' ? environmentVisibilityAt(tx, ty, tz) : 1;
  if (d > 36 * (.35 + .65 * visibility)) return false;
  if (d > 4.5 && b.alertT <= 0) {
    const fw = Math.atan2(dx, dz), df = Math.abs(angDiff(fw, b.yaw));
    if (df > 1.15) return false;
  }
  return losClear(b.x, botEye(b), b.z, tx, ty, tz);
}
function findTargetFor(b) {
  let best = null, bestS = 1e9;
  const cand = [];
  if (PLAYER.alive && PLAYER.team !== b.team) cand.push({ kind: 'player', ref: PLAYER, x: PLAYER.x, y: PLAYER.y, z: PLAYER.z, crouch: PLAYER.crouch });
  for (const o of BOTS) if (o.alive && o.team !== b.team) cand.push({ kind: 'bot', ref: o, x: o.x, y: o.y, z: o.z, crouch: o.crouch });
  for (const c of cand) {
    const eye = c.y + (c.crouch > 0.5 ? 1.18 : 1.56);
    if (!botCanSee(b, c.x, eye, c.z)) continue;
    const d = Math.hypot(c.x - b.x, c.z - b.z);
    let s = d;
    if (b.target && b.target.ref === c.ref) s *= 0.85;
    // 近距离先自卫，远距离适度分散火力，不偏向玩家。
    if (d > 6) {
      const focused = BOTS.filter(o => o !== b && o.alive && o.team === b.team && o.target && o.target.ref === c.ref).length;
      s *= 1 + Math.min(3, focused) * 0.22;
    }
    if (s < bestS) { bestS = s; best = c; }
  }
  return best;
}
function alertBots(x, z, radius, byTeam) {
  for (const b of BOTS) {
    if (!b.alive || b.team === byTeam) continue;
    if (dist2(b.x, b.z, x, z) < radius * radius) {
      b.alertT = Math.max(b.alertT, 3.2);
      // 声音提供大致方向；不会创建可射击目标或持续跟踪声源。
      b.heard = { x: Math.round(x / 3) * 3, z: Math.round(z / 3) * 3 };
      b.heardT = 2.5;
    }
  }
}
function botNoise(b) { alertBots(b.x, b.z, 19, b.team); }

function resetBotAwareness(b) {
  b.lastSeen = null; b.memoryT = 0; b.heard = null; b.heardT = 0;
  b.combatPos = null; b.combatT = 0; b.stageT = 0;
  b.engageT = 0; b.pushT = 0; b.stuckT = 0; b.slot = null;
  b.stepAcc = 0; b.stepOrigin = null;
  b.patrolT = 0; b.patrolI = 0; b.sniperPos = null; b.sniperT = 0; b.relocatePos = null; b.relocateT = 0;
}
function rememberTarget(b, target) {
  b.lastSeen = { x: target.x, y: target.y, z: target.z, ref: target.ref };
  b.memoryT = b.diff.memory;
}
function observeBots(b, dt) {
  b.memoryT = Math.max(0, b.memoryT - dt);
  b.heardT = Math.max(0, b.heardT - dt);
  if (!b.memoryT) b.lastSeen = null;
  if (!b.heardT) b.heard = null;
  if (b.target) {
    const o = b.target.ref;
    // 扫描间隔内也验证当前射线；目标进墙后立即丢弃实时引用。
    if (!o.alive || !botCanSee(b, o.x, o.y + (o.crouch > .5 ? 1.05 : 1.35), o.z)) {
      b.target = null; b.combatPos = null;
    }
  }
  if (b.thinkT <= 0) {
    const next = findTargetFor(b);
    if (next && (!b.target || next.ref !== b.target.ref)) {
      const familiar = b.memoryT > 0 && b.lastSeen?.ref === next.ref;
      b.reactT = b.diff.react * (familiar ? .45 : .75 + rnd() * .5);
      b.combatT = 0;
    }
    b.target = next; b.thinkT = b.diff.sense + rnd() * .06;
  }
  if (b.target) {
    const o = b.target.ref;
    Object.assign(b.target, { x: o.x, y: o.y, z: o.z, crouch: o.crouch });
    rememberTarget(b, b.target);
    b.alertT = Math.max(b.alertT, 1);
  }
  return b.target;
}

function botWatchApproach(b, dt, planted = false) {
  const routes = MAP.tactics.attackLanes;
  const route = routes[b.site === 'A' ? 0 : b.site === 'B' ? 2 : 1];
  const p = planted ? MAP.playerSpawn : { x: route[0][0], z: route[0][1] };
  b.scan += dt * .65;
  b.yaw = angDamp(b.yaw, Math.atan2(p.x - b.x, p.z - b.z) + Math.sin(b.scan) * .35, 5, dt);
  b.aimPitch = damp(b.aimPitch, 0, 6, dt);
}

function investigateBot(b, dt) {
  const point = b.lastSeen;
  if (!point) return false;
  // 只追查有限期观测，守方追查范围有限，C4目标由上层优先处理。
  const canPursue = botSniperMode() || b.team === 'atk' || dist2(b.x, b.z, ...b.post) < 12 * 12;
  if (canPursue && dist2(b.x, b.z, point.x, point.z) > 2.2 * 2.2) {
    botGo(b, point.x, point.z, dt, 3.5);
  } else botStop(b, dt);
  botAimAt(b, point.x, (point.y || 0) + 1.35, point.z, dt, 1);
  return true;
}

function bombDefender() {
  let best = null, bestDistance = Infinity;
  for (const b of BOTS) if (b.alive && b.team === 'def') {
    // 已经开始拆包的队员继续执行，其他人不因为移动近一点反复抢角色。
    if (b.defuseT > 0) return b;
    const d = dist2(b.x, b.z, BOMB.x, BOMB.z);
    if (d < bestDistance) { best = b; bestDistance = d; }
  }
  return best;
}

function bombRetriever() {
  if (botSniperMode() || BOMB.state !== 'dropped' || BOMB.carrier) { BOTS.retrieval = null; return null; }
  const current = BOTS.retrieval;
  if (current?.bot.alive && current.x === BOMB.x && current.z === BOMB.z) return current.bot;
  let best = null, distance = Infinity;
  for (const b of BOTS) if (b.alive && b.team === 'atk') {
    const d = dist2(b.x, b.z, BOMB.x, BOMB.z);
    if (d < distance) { best = b; distance = d; }
  }
  BOTS.retrieval = best ? { bot: best, x: BOMB.x, z: BOMB.z } : null;
  return best;
}

function chooseCombatPosition(b, target) {
  const dx = target.x - b.x, dz = target.z - b.z, d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d, side = b.teamI % 2 ? 1 : -1;
  const advance = d > b.diff.combatRange ? Math.min(4.5, d - b.diff.combatRange) : d < 5 ? -3 : 0;
  let best = null, score = -Infinity;
  for (const lateral of [side * 3, -side * 3, side * 1.5, -side * 1.5, 0]) {
    const x = b.x + ux * advance + uz * lateral, z = b.z + uz * advance - ux * lateral;
    if (botBlocked(x, z, .35) || !botTravelClear(b.x, b.z, x, z)) continue;
    const floor = groundHeightAt(x, z);
    if (!losClear(x, floor + botEye(b) - b.y, z, target.x, target.y + 1.35, target.z)) continue;
    const occupied = BOTS.some(o => o !== b && o.alive && dist2(x, z, o.x, o.z) < 1.8 * 1.8);
    const cover = !losClear(target.x, target.y + 1.35, target.z, x, floor + .65, z);
    const value = (cover ? 3 : 0) - (occupied ? 8 : 0) + Math.abs(lateral) * .15 - Math.abs(lateral - side * 3) * .03;
    if (value > score) { score = value; best = [x, z]; }
  }
  b.combatPos = best; b.combatT = b.diff.reposition + .35 + rnd() * .35;
}

function moveInCombat(b, target, dt) {
  b.combatT -= dt;
  if (!b.combatPos || b.combatT <= 0) chooseCombatPosition(b, target);
  const p = b.combatPos;
  if (!p || b.burst > 0 && b.fireT > 0) { botStop(b, dt); return; }
  const dx = p[0] - b.x, dz = p[1] - b.z, d = Math.hypot(dx, dz);
  if (d < .25) { botStop(b, dt); return; }
  const step = Math.min(d, 2.8 * dt) / d;
  const moved = botSteer(b, dx * step, dz * step, dt); b.mv = moved / Math.max(dt, .001) / 4; b.ph += dt * 6;
  b.crouch = damp(b.crouch, 0, 7, dt);
}

function chooseBotCover(b, threat) {
  if (!threat || b.coverCd > 0) return;
  const candidates = MAP.navNodes.map(n => [n.x, n.z]).concat(MAP.tactics.attackCover[b.site] || []);
  let best = null, bestScore = Infinity;
  for (const p of candidates) {
    const d = Math.hypot(p[0] - b.x, p[1] - b.z);
    if (d < 1 || d > 10 || botBlocked(p[0], p[1], 0.35) || !botTravelClear(b.x, b.z, p[0], p[1])) continue;
    if (losClear(threat.x, threat.y + 1.4, threat.z, p[0], groundHeightAt(...p) + 1.15, p[1])) continue;
    const occupied = BOTS.some(o => o !== b && o.alive && dist2(o.x, o.z, p[0], p[1]) < 1.2);
    const score = d + (occupied ? 5 : 0);
    if (score < bestScore) { best = p; bestScore = score; }
  }
  if (best) {
    b.cover = best; b.coverT = 2.4; b.coverCd = 3.5; b.path = null;
  }
}

function chooseSniperRelocation(b, threat) {
  const angle = threat ? Math.atan2(threat.x - b.x, threat.z - b.z) : b.yaw;
  const side = (b.teamI || 0) % 2 ? 1 : -1;
  let best = null, bestScore = -Infinity;
  for (const r of [3.8, 2.4, 5.5]) for (const turn of [side * HPI, -side * HPI, PI, side * 2.2, -side * 2.2]) {
    const x = b.x + Math.sin(angle + turn) * r, z = b.z + Math.cos(angle + turn) * r;
    if (botBlocked(x, z, .35) || !botTravelClear(b.x, b.z, x, z)) continue;
    const cover = threat && !losClear(threat.x, (threat.y || 0) + 1.35, threat.z, x, groundHeightAt(x, z) + botEye(b) - b.y, z);
    const occupied = BOTS.some(o => o !== b && o.alive && o.team === b.team && (dist2(x, z, o.x, o.z) < 2.25 || o.relocatePos && dist2(x, z, ...o.relocatePos) < 2.25));
    const score = (cover ? 8 : 0) - (occupied ? 10 : 0) - Math.abs(r - 3.8) - Math.abs(turn - side * HPI) * .1;
    if (score > bestScore) { bestScore = score; best = [x, z]; }
  }
  b.relocatePos = best; b.relocateT = 1.6; b.sniperPos = null;
}

function relocateSniper(b, dt) {
  const p = b.relocatePos;
  b.relocateT = Math.max(0, b.relocateT - dt);
  if (!p || !b.relocateT || dist2(b.x, b.z, ...p) < .5 * .5) { b.relocateT = 0; b.relocatePos = null; return false; }
  botGo(b, ...p, dt, 3.6);
  if (b.lastSeen) botAimAt(b, b.lastSeen.x, b.lastSeen.y + 1.35, b.lastSeen.z, dt);
  return true;
}

function botSniperSearch(b, dt) {
  if (!b.sniperPos) {
    const lane = b.lane || 0;
    const z = (b.team === 'atk' ? 1 : -1) * [2, -7, 12, -12][b.patrolI % 4];
    const x = lane * (MATCH.rules?.botTactics === 'flank' ? 21 : 16);
    let score = Infinity;
    for (const n of MAP.navNodes) {
      const d = Math.hypot(n.x - b.x, n.z - b.z);
      if (d < 4 || Math.abs(n.z) > 18 || botBlocked(n.x, n.z, .35)) continue;
      const occupied = BOTS.some(o => o !== b && o.alive && o.team === b.team && o.sniperPos && dist2(n.x, n.z, ...o.sniperPos) < 3 * 3);
      const value = Math.hypot(n.x - x, n.z - z) + d * .12 + (occupied ? 15 : 0);
      if (value < score) { score = value; b.sniperPos = [n.x, n.z]; }
    }
    b.sniperT = 0;
  }
  const p = b.sniperPos;
  if (p && dist2(b.x, b.z, ...p) > .7 * .7) botGo(b, ...p, dt, 3.8);
  else {
    botStop(b, dt); botWatchApproach(b, dt, b.team === 'atk'); b.sniperT += dt;
    if (b.sniperT > botTactics().hold + 1.5) { b.sniperPos = null; b.patrolI++; }
  }
}

