// ─────────────────────────────────────────────────────────────
// 51-weapon.js — 玩家状态、射击/换弹/开镜、
// 命中判定（共用于 AI）、手雷投掷。
// ─────────────────────────────────────────────────────────────

const PLAYER = {
  x: 0, y: 0, z: 23.6, vx: 0, vy: 0, vz: 0,
  yaw: 0, pitch: 0, hp: 100, armor: 0, alive: true, team: 'def',
  crouch: 0, onGround: true, moveSpeed: 0, walkPhase: 0,
  slots: { 1: null, 2: 'pistol', 3: 'knife', 4: null }, cur: 'pistol', curSlot: 2, nextLoadout: null,
  mag: { pistol: 12 }, res: { pistol: 48 },
  nades: 0, ads: false, scoped: false, firing: false,
  fireCd: 0, reloadT: 0, reloadMax: 0, reloadPhase: null, switchT: 0, bloom: 0,
  recoilAcc: 0, recoilYaw: 0, lookDX: 0, lookDY: 0,
  cash: 1200, kills: 0, deaths: 0, damageDealt: 0, bombCarrier: false, plantT: 0, defuseT: 0,
  shake: 0, hurtT: 0, deathT: 0, respawnT: 0,
};

const WEAPON = {
  models: {}, muzzles: {}, parts: {}, muzzle: null, vmLight: null, adsK: 0, kick: 0, kickY: 0,
  swayX: 0, swayY: 0, switchK: 1, visible: true, base: null, phase: 0, lastFov: 0,
  recoilShots: 0, recoilTime: 0, recoilProfile: null,
};

const GRENADES = [];

// ── 命中判定 ─────────────────────────────────────────────────
const HIT = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, kind: '', bot: null, head: false, part: '' };
function rayAABB(ox, oy, oz, dx, dy, dz, b, tmax) {
  let t0 = 0, t1 = tmax, ax = -1, sg = 1;
  const o = [ox, oy, oz], d = [dx, dy, dz], mn = [b.x0, b.y0, b.z0], mx = [b.x1, b.y1, b.z1];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-8) { if (o[a] < mn[a] || o[a] > mx[a]) return -1; continue; }
    let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a], s = -1;
    if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; s = 1; }
    if (ta > t0) { t0 = ta; ax = a; sg = s; }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return -1;
  }
  if (t0 <= 0.0001 || t0 > tmax) return -1;
  HIT.nx = ax === 0 ? sg : 0; HIT.ny = ax === 1 ? sg : 0; HIT.nz = ax === 2 ? sg : 0;
  if (ax < 0) { HIT.nx = -dx; HIT.ny = -dy; HIT.nz = -dz; }
  return t0;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, tmax) {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz, c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c; if (disc < 0) return -1;
  const sq = Math.sqrt(disc); let t = -b - sq; if (t < 0) t = -b + sq;
  return t > 0 && t < tmax ? t : -1;
}
function hitscan(ox, oy, oz, dx, dy, dz, range, team, shooter) {
  let bt = range, kind = 'world', botHit = null, head = false;
  // 地面
  if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < bt) { bt = t; kind = 'world'; HIT.nx = 0; HIT.ny = 1; HIT.nz = 0; botHit = null; head = false; } }
  // 地图碰撞体
  for (const b of MAP.colliders) {
    const t = rayAABB(ox, oy, oz, dx, dy, dz, b, bt);
    if (t > 0) { bt = t; kind = 'world'; botHit = null; head = false; }
  }
  // 士兵
  const bots = (typeof BOTS !== 'undefined') ? BOTS : [];
  for (const b of bots) {
    if (!b.alive || b.team === team) continue;
    const eye = b.crouch > 0.5 ? 1.22 : 1.62;
    const hc = b.y + (b.crouch > 0.5 ? 1.18 : 1.56);
    const ht = raySphere(ox, oy, oz, dx, dy, dz, b.x, hc, b.z, 0.16, bt);
    if (ht > 0) { bt = ht; kind = 'bot'; botHit = b; head = true; HIT.nx = -dx; HIT.ny = -dy; HIT.nz = -dz; continue; }
    const body = { x0: b.x - 0.24, x1: b.x + 0.24, y0: b.y + 0.05, y1: b.y + eye - 0.1, z0: b.z - 0.24, z1: b.z + 0.24 };
    const t = rayAABB(ox, oy, oz, dx, dy, dz, body, bt);
    if (t > 0) { bt = t; kind = 'bot'; botHit = b; head = false; }
  }
  // 本地玩家（供 AI 使用）
  if (PLAYER.alive && PLAYER.team !== team && shooter !== PLAYER) {
    const eye = PLAYER.crouch > 0.5 ? 1.18 : 1.56;
    const hc = PLAYER.y + (PLAYER.crouch > 0.5 ? 1.14 : 1.6);
    const ht = raySphere(ox, oy, oz, dx, dy, dz, PLAYER.x, hc, PLAYER.z, 0.16, bt);
    if (ht > 0) { bt = ht; kind = 'player'; botHit = null; head = true; HIT.nx = -dx; HIT.ny = -dy; HIT.nz = -dz; }
    else {
      const body = { x0: PLAYER.x - 0.24, x1: PLAYER.x + 0.24, y0: PLAYER.y + 0.05, y1: PLAYER.y + eye - 0.1, z0: PLAYER.z - 0.24, z1: PLAYER.z + 0.24 };
      const t = rayAABB(ox, oy, oz, dx, dy, dz, body, bt);
      if (t > 0) { bt = t; kind = 'player'; botHit = null; head = false; }
    }
  }
  HIT.t = bt; HIT.kind = kind; HIT.bot = botHit; HIT.head = head;
  HIT.x = ox + dx * bt; HIT.y = oy + dy * bt; HIT.z = oz + dz * bt;
  return HIT;
}

// ── 玩家受伤 / 死亡 ──────────────────────────────────────────
function hurtPlayer(dmg, attacker, head, weaponId) {
  if (!PLAYER.alive || SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.god) return;
  let d = dmg;
  if (PLAYER.armor > 0) {
    const absorb = Math.min(PLAYER.armor, d * 0.5);
    PLAYER.armor = Math.max(0, PLAYER.armor - absorb); d -= absorb;
  }
  if (typeof recordPlayerHit === 'function') recordPlayerHit({ attacker, head, damage: Math.min(PLAYER.hp, d), absorbed: dmg - d, weaponId: weaponId || attacker?.weaponId || 'botRifle' });
  PLAYER.hp -= d; PLAYER.hurtT = 0.35; PLAYER.shake = Math.max(PLAYER.shake, Math.min(0.6, d * 0.012));
  if (typeof hurtFlash === 'function') hurtFlash(head);
  if (PLAYER.hp <= 0) {
    PLAYER.hp = 0; PLAYER.alive = false; PLAYER.deathT = 0; PLAYER.deaths++;
    for (const k in WEAPON.models) WEAPON.models[k].visible = false;
    cancelReload();
    PLAYER.ads = false; PLAYER.scoped = false; PLAYER.firing = false;
    if (typeof onPlayerDied === 'function') onPlayerDied(attacker, head);
    else if (typeof killFeed === 'function') killFeed(attacker ? attacker.name : '?', '玩家', WEAPONS[PLAYER.cur] ? WEAPONS[PLAYER.cur].tag : '');
  }
  if (typeof syncHUD === 'function') syncHUD();
}

function damageBot(bot, dmg, attacker, head, weaponId, hx, hy, hz) {
  if (!bot.alive) return;
  if (typeof botHurt === 'function') botHurt(bot, dmg, attacker, head, weaponId, hx, hy, hz);
  else {
    bot.hp -= dmg; bot.flash = 0.12;
    if (head) bot.hp -= dmg * 0.6;
    if (bot.hp <= 0) bot.alive = false;
  }
}

function showcaseWeapon(id) {
  resetViewmodelParts();
  for (const k in WEAPON.models) WEAPON.models[k].visible = PLAYER.alive && (k === id);
}

// ── 玩家/武器初始化 ──────────────────────────────────────────
function initWeapons() {
  buildViewModels();
  WEAPON.vmLight = new THREE.PointLight(0xffd8b0, 2.6, 3.0, 2);
  WEAPON.vmLight.position.set(0.18, 0.12, -0.18);
  R.cam.add(WEAPON.vmLight);
  resetPlayerForRound(true);
}
function resetPlayerForRound(full) {
  PLAYER.last = null;
  PLAYER.x = MAP.playerSpawn.x; PLAYER.z = MAP.playerSpawn.z; PLAYER.y = 0;
  PLAYER.vx = PLAYER.vy = PLAYER.vz = 0; PLAYER.yaw = MAP.playerSpawn.yaw; PLAYER.pitch = 0;
  PLAYER.hp = GAME.playerHp; PLAYER.alive = true; PLAYER.deathT = 0; PLAYER.respawnT = 0; PLAYER.firing = false;
  PLAYER.ads = false; PLAYER.scoped = false; PLAYER.crouch = 0; PLAYER.onGround = true;
  cancelReload(); PLAYER.switchT = 0; PLAYER.fireCd = 0; PLAYER.bloom = 0;
  PLAYER.recoilAcc = 0; PLAYER.recoilYaw = 0; PLAYER.hurtT = 0;
  PLAYER.bombCarrier = false; PLAYER.plantT = 0; PLAYER.defuseT = 0;
  if (full) {
    PLAYER.cash = GAME.cashStart; PLAYER.slots = { 1: null, 2: 'pistol', 3: 'knife', 4: null };
    PLAYER.mag = { pistol: WEAPONS.pistol.mag }; PLAYER.res = { pistol: WEAPONS.pistol.reserve };
    PLAYER.nades = 0; PLAYER.cur = 'pistol'; PLAYER.curSlot = 2; PLAYER.kills = 0; PLAYER.deaths = 0; PLAYER.damageDealt = 0;
  } else {
    for (const id in PLAYER.mag) {
      const w = WEAPONS[id]; if (!w) continue;
      PLAYER.mag[id] = Math.min(w.mag, PLAYER.mag[id] + 0); PLAYER.res[id] = Math.max(PLAYER.res[id] || 0, w.reserve);
    }
    if (PLAYER.nades > 0) PLAYER.nades = Math.max(PLAYER.nades, 1);
  }
  PLAYER.armor = Math.max(PLAYER.armor, 0);
  WEAPON.adsK = 0; WEAPON.kick = 0; WEAPON.switchK = 1;
  WEAPON.recoilShots = 0; WEAPON.recoilTime = 0; WEAPON.recoilProfile = null;
  showcaseWeapon(PLAYER.cur);
  if (WEAPON.models[PLAYER.cur]) WEAPON.models[PLAYER.cur].visible = true;
  if (typeof syncHUD === 'function') syncHUD();
}
function giveWeapon(id) {
  const w = WEAPONS[id]; if (!w) return false;
  if (w.slot === 1 || w.slot === 2) {
    PLAYER.slots[w.slot] = id; PLAYER.mag[id] = w.mag; PLAYER.res[id] = w.reserve;
    // 装备替换必须完成，即使商店暂停了上一把枪的切换计时。
    PLAYER.switchT = 0;
    switchWeapon(id);
  }
  else if (w.slot === 3) { PLAYER.slots[3] = 'knife'; }
  else if (id === 'frag') { PLAYER.nades++; PLAYER.slots[4] = 'frag'; }
  if (typeof syncHUD === 'function') syncHUD();
  return true;
}
function switchWeapon(id) {
  if (!ownsWeapon(id)) return;
  if (id === PLAYER.cur) return;
  if (PLAYER.switchT > 0) return;
  PLAYER.last = ownsWeapon(PLAYER.cur) ? PLAYER.cur : null;
  PLAYER.cur = id; PLAYER.curSlot = WEAPONS[id].slot;
  cancelReload(); PLAYER.ads = false; PLAYER.scoped = false;
  PLAYER.switchT = 0.4; WEAPON.switchK = 1;
  WEAPON.recoilShots = 0;
  showcaseWeapon(id);
  if (typeof syncHUD === 'function') syncHUD();
}
function ownsWeapon(id) {
  const w = WEAPONS[id];
  return !!w?.slot && PLAYER.slots[w.slot] === id && (id !== 'frag' || PLAYER.nades > 0)
    && !(typeof MATCH !== 'undefined' && MATCH.rules?.mode === 'sniper' && !SNIPER_WEAPONS.includes(id));
}
function currentWeapon() { return WEAPONS[PLAYER.cur] || WEAPONS.knife; }
function cancelReload() {
  PLAYER.reloadT = 0; PLAYER.reloadMax = 0; PLAYER.reloadPhase = null;
  resetViewmodelParts();
}
function startReload() {
  const w = currentWeapon(); if (!PLAYER.alive || !w || w.melee || w.id === 'frag') return;
  if (PLAYER.reloadT > 0 || PLAYER.switchT > 0) return;
  const mag = PLAYER.mag[w.id] || 0, res = PLAYER.res[w.id] || 0;
  if (mag >= w.mag || res <= 0 && !(SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.infiniteAmmo)) return;
  PLAYER.reloadPhase = w.reloadMode === 'shell' ? 'start' : 'magazine';
  PLAYER.reloadT = PLAYER.reloadMax = w.reloadMode === 'shell' ? w.reloadStart : w.reload;
  PLAYER.ads = false; PLAYER.scoped = false;
  if (typeof sfx === 'function') sfx('reload', PLAYER.x, PLAYER.y + 1.1, PLAYER.z, { vol: 0.7 });
  if (typeof syncHUD === 'function') syncHUD();
}
function finishReload() {
  const w = currentWeapon(); if (!w || w.melee) return;
  const id = w.id, mag = PLAYER.mag[id] || 0, res = PLAYER.res[id] || 0;
  const infinite = SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.infiniteAmmo;
  const need = w.mag - mag, take = infinite ? need : Math.min(need, res);
  PLAYER.mag[id] = mag + take; PLAYER.res[id] = infinite ? res : res - take;
  PLAYER.bloom = 0; cancelReload();
  if (typeof syncHUD === 'function') syncHUD();
}

// 每个插入阶段结束才提交一发；大dt沿用剩余时间，不丢阶段也不提前补满。
function updateReload(dt) {
  if (!PLAYER.alive) { cancelReload(); return; }
  const w = currentWeapon();
  while (PLAYER.reloadT > 0 && dt >= PLAYER.reloadT) {
    dt -= PLAYER.reloadT;
    if (w.reloadMode !== 'shell') { finishReload(); return; }
    const infinite = SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.infiniteAmmo;
    if (PLAYER.reloadPhase === 'end') { cancelReload(); break; }
    if (PLAYER.reloadPhase === 'insert' && (infinite || PLAYER.res[w.id] > 0) && PLAYER.mag[w.id] < w.mag) {
      PLAYER.mag[w.id]++; if (!infinite) PLAYER.res[w.id]--;
      PLAYER.bloom = 0;
    }
    const more = PLAYER.mag[w.id] < w.mag && (infinite || PLAYER.res[w.id] > 0);
    PLAYER.reloadPhase = more ? 'insert' : 'end';
    PLAYER.reloadT = PLAYER.reloadMax = more ? w.reloadInsert : w.reloadEnd;
    if (more && typeof sfx === 'function') sfx('shell', PLAYER.x, PLAYER.y + 1.1, PLAYER.z, { vol: .55 });
  }
  if (PLAYER.reloadT > 0) PLAYER.reloadT -= dt;
  if (typeof syncHUD === 'function') syncHUD();
}

// ── 射击 ─────────────────────────────────────────────────────
function spreadDir(dx, dy, dz, spread) {
  if (spread <= 0) return [dx, dy, dz];
  const a = rnd() * TAU, r = Math.sqrt(rnd()) * spread;
  // 构造基向量
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; }
  let rx = uy * dz - uz * dy, ry = uz * dx - ux * dz, rz = ux * dy - uy * dx;
  const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
  const bx = dy * rz - dz * ry, by = dz * rx - dx * rz, bz = dx * ry - dy * rx;
  const ox = Math.cos(a) * r, oy = Math.sin(a) * r;
  let nx = dx + rx * ox + bx * oy, ny = dy + ry * ox + by * oy, nz = dz + rz * ox + bz * oy;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
function camForward() {
  const cp = Math.cos(PLAYER.pitch), sp = Math.sin(PLAYER.pitch), cy = Math.cos(PLAYER.yaw), sy = Math.sin(PLAYER.yaw);
  return [-sy * cp, sp, -cy * cp];
}
function matchLive() {
  if (typeof MATCH === 'undefined') return true;
  return MATCH.phase === 'live' || MATCH.phase === 'planted';
}
function tryFire() {
  if (!PLAYER.alive || !matchLive() || PLAYER.switchT > 0) return;
  const w = currentWeapon(); if (!w) return;
  if (typeof MATCH !== 'undefined' && MATCH.rules?.mode === 'sniper' && !SNIPER_WEAPONS.includes(w.id)) return;
  if (PLAYER.fireCd > 0) return;
  if (PLAYER.reloadT > 0) {
    if (w.reloadMode !== 'shell' || !(PLAYER.mag[w.id] > 0)) return;
    cancelReload();
  }
  if (w.id === 'frag') { throwGrenade(); return; }
  if (w.melee) {
    PLAYER.fireCd = w.rate;
    const [dx, dy, dz] = camForward();
    const hit = hitscan(R.cam.position.x, R.cam.position.y, R.cam.position.z, dx, dy, dz, w.range, PLAYER.team, PLAYER);
    if (typeof sfx === 'function') sfx('knife', PLAYER.x, PLAYER.y + 1, PLAYER.z, { vol: 0.8 });
    WEAPON.kick = 1;
    if (hit.kind === 'bot') {
      damageBot(hit.bot, w.dmg, PLAYER, hit.head, 'knife', hit.x, hit.y, hit.z);
      fxBlood(hit.x, hit.y, hit.z, -dx, -dy, -dz);
    } else if (hit.kind === 'world') fxImpact(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, 'concrete', 0.8);
    return;
  }
  const mag = PLAYER.mag[w.id] || 0;
  if (mag <= 0) { startReload(); if (typeof sfx === 'function') sfx('empty', PLAYER.x, PLAYER.y + 1, PLAYER.z); return; }
  PLAYER.mag[w.id] = mag - 1;
  PLAYER.fireCd = w.rate;
  const moving = Math.min(1, Math.hypot(PLAYER.vx, PLAYER.vz) / GAME.walk);
  const ads = WEAPON.adsK;
  let spread = lerp(w.spread + w.spreadMove * moving + (PLAYER.crouch > 0.5 ? -w.spread * 0.4 : 0), w.spreadAds, ads);
  if (w.pellets > 1) spread += w.spreadMove * moving * ads;
  spread += PLAYER.bloom * (1 - ads * 0.6);
  PLAYER.bloom = Math.min(0.02, PLAYER.bloom + w.spread * 0.55);
  const forward = camForward(), eye = R.cam.position;
  const mp = new THREE.Vector3(), muzzle = WEAPON.muzzles[w.id] || WEAPON.muzzle;
  if (muzzle) muzzle.getWorldPosition(mp); else mp.copy(eye);
  const targets = new Map(); let shotDirection;
  for (let pellet = 0; pellet < (w.pellets || 1); pellet++) {
    const [dx, dy, dz] = spreadDir(...forward, spread);
    if (!shotDirection) shotDirection = [dx, dy, dz];
    // hitscan复用HIT；当场累积目标/数值，绝不保存待下一条射线覆写的引用。
    const hit = hitscan(eye.x, eye.y, eye.z, dx, dy, dz, w.range || 220, PLAYER.team, PLAYER);
    fxTracer(mp.x, mp.y, mp.z, hit.x, hit.y, hit.z, w.loud ? 1.35 : 1);
    if (hit.kind === 'bot') {
      const falloff = w.falloffEnd
        ? lerp(1, w.falloffMin, clamp((hit.t - w.falloffStart) / (w.falloffEnd - w.falloffStart), 0, 1))
        : 1 - Math.min(.28, hit.t * .0022);
      const damage = w.dmg * falloff * (hit.head ? w.headMul : 1);
      const target = targets.get(hit.bot);
      if (target) { target.damage += damage; target.head ||= hit.head; }
      else targets.set(hit.bot, { damage, head: hit.head, x: hit.x, y: hit.y, z: hit.z, dx, dy, dz });
    } else if (hit.kind === 'world') fxImpact(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, 'concrete', .9);
  }
  fxMuzzle(mp.x, mp.y, mp.z, ...shotDirection);
  if (typeof sfx === 'function') sfx(w.sound, PLAYER.x, PLAYER.y + 1, PLAYER.z, { vol: 1, loud: w.loud || 1 });
  if (typeof alertBots === 'function') alertBots(PLAYER.x, PLAYER.z, 20, PLAYER.team);
  for (const [bot, hit] of targets) {
    damageBot(bot, hit.damage, PLAYER, hit.head, w.id, hit.x, hit.y, hit.z);
    fxBlood(hit.x, hit.y, hit.z, -hit.dx, -hit.dy, -hit.dz);
    if (typeof hitMarker === 'function') hitMarker(hit.head);
  }
  // 固定节奏可压枪；只记录实际施加的角度，回正不越过玩家选择的视点。
  const h = w.handling, stance = (1 - ads * .25) * (PLAYER.crouch > .5 ? .78 : 1);
  const kick = Math.min(w.recoil * (1 + Math.min(WEAPON.recoilShots, 5) * .04) * stance,
    Math.max(0, h.maxPitch * stance - PLAYER.recoilAcc), Math.max(0, 1.45 - PLAYER.pitch));
  PLAYER.pitch += kick; PLAYER.recoilAcc += kick;
  const yaw = w.recoilYaw * h.yawPattern[WEAPON.recoilShots % h.yawPattern.length] * stance;
  const ky = clamp(PLAYER.recoilYaw + yaw, -w.recoilYaw * 2.5, w.recoilYaw * 2.5) - PLAYER.recoilYaw;
  PLAYER.yaw += ky; PLAYER.recoilYaw += ky;
  WEAPON.recoilShots++; WEAPON.recoilTime = 0; WEAPON.recoilProfile = h;
  WEAPON.kick = Math.min(1.6, WEAPON.kick + 1);
  PLAYER.shake = Math.max(PLAYER.shake, Math.min(.16, w.recoil * 2));
  if (typeof syncHUD === 'function') syncHUD();
  // 拉栓枪使用独立的循环间隔。
  if (w.bolt) { PLAYER.fireCd = w.bolt; }
  if (PLAYER.mag[w.id] === 0) startReload();
}

// 输入层传入实际应用的弧度；手动压回的部分不再由自动回正重复扣除。
function compensateRecoilInput(deltaYaw, deltaPitch) {
  if (deltaPitch < 0) PLAYER.recoilAcc = Math.max(0, PLAYER.recoilAcc + deltaPitch);
  if (deltaYaw * PLAYER.recoilYaw < 0) {
    PLAYER.recoilYaw = Math.sign(PLAYER.recoilYaw) * Math.max(0, Math.abs(PLAYER.recoilYaw) - Math.abs(deltaYaw));
  }
}

function setAds(on) {
  const w = currentWeapon();
  PLAYER.ads = !!on && PLAYER.alive && !w.melee && w.id !== 'frag';
  if (!PLAYER.ads) PLAYER.scoped = false;
  if (PLAYER.ads && w.scope) PLAYER.scoped = true;
  if (typeof syncHUD === 'function') syncHUD();
}

// ── 手雷 ─────────────────────────────────────────────────────
function makeGrenadeMesh() {
  const S = new Soup();
  S.sph(0.075, 0, 0, 0, C(0x39422c), { w: 8, h: 6, l: L_METAL, rough: 0.6 });
  for (let i = 0; i < 3; i++) S.box(0.16, 0.014, 0.16, 0, -0.03 + i * 0.03, 0, C(0x272e20), { l: L_METAL, r: [0, i * 0.7, 0] });
  S.box(0.035, 0.04, 0.025, 0, 0.09, 0, C(0x33363a), { l: L_METAL });
  const m = new THREE.Mesh(S.build(), MAT.world); m.castShadow = true;
  return m;
}
function throwGrenade() {
  if (PLAYER.nades <= 0) return;
  PLAYER.nades--; PLAYER.fireCd = 0.8;
  if (PLAYER.nades === 0) { PLAYER.slots[4] = null; if (PLAYER.curSlot === 4) switchWeapon(PLAYER.slots[1] || 'pistol'); }
  const [dx, dy, dz] = camForward();
  const p = R.cam.position;
  const mesh = makeGrenadeMesh(); R.scene.add(mesh);
  GRENADES.push({ x: p.x + dx * 0.4, y: p.y - 0.05, z: p.z + dz * 0.4, vx: dx * 13.5, vy: dy * 13.5 + 3.2, vz: dz * 13.5, t: WEAPONS.frag.fuse, mesh, spin: new THREE.Vector3(rnd() * 8, rnd() * 8, rnd() * 8) });
  if (typeof sfx === 'function') sfx('throw', PLAYER.x, PLAYER.y + 1, PLAYER.z);
  if (typeof syncHUD === 'function') syncHUD();
}
function clearGrenades() {
  for (const g of GRENADES) { R.scene.remove(g.mesh); g.mesh.geometry.dispose(); }
  GRENADES.length = 0;
}
function updateGrenades(dt) {
  for (let i = GRENADES.length - 1; i >= 0; i--) {
    const g = GRENADES[i]; g.t -= dt;
    g.vy -= 20 * dt;
    const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt, nz = g.z + g.vz * dt;
    // 从上方落下时先解算顶面，避免高台把手雷反复夹在盒体内部。
    let floor = 0;
    if (g.vy < 0) for (const b of MAP.colliders) {
      if (nx > b.x0 - .075 && nx < b.x1 + .075 && nz > b.z0 - .075 && nz < b.z1 + .075
        && g.y >= b.y1 + .065 && ny <= b.y1 + .075) floor = Math.max(floor, b.y1);
    }
    if (ny < floor + 0.075) { g.y = floor + 0.075; g.vy = -g.vy * 0.42; g.vx *= 0.72; g.vz *= 0.72; }
    else g.y = ny;
    // 墙体与箱体：单步盒测试
    let bounced = false;
    for (const b of MAP.colliders) {
      const r = 0.08;
      if (b.y1 > floor + .001 && nx > b.x0 - r && nx < b.x1 + r && g.y > b.y0 - r && g.y < b.y1 + r && nz > b.z0 - r && nz < b.z1 + r) {
        // 用位移轴近似反弹
        if (g.x <= b.x0 - r || g.x >= b.x1 + r) g.vx = -g.vx * 0.45; else if (g.z <= b.z0 - r || g.z >= b.z1 + r) g.vz = -g.vz * 0.45; else g.vy = Math.abs(g.vy) * 0.3;
        g.x = nx; g.z = nz; bounced = true; break;
      }
    }
    if (!bounced) { g.x = nx; g.z = nz; }
    g.mesh.position.set(g.x, g.y, g.z);
    g.mesh.rotation.x += g.spin.x * dt; g.mesh.rotation.y += g.spin.y * dt; g.mesh.rotation.z += g.spin.z * dt;
    if (g.t <= 0) {
      fxExplosion(g.x, g.y + 0.15, g.z, 1);
      if (typeof sfx === 'function') sfx('explode', g.x, g.y, g.z, { vol: 1.2 });
      explodeDamage(g.x, g.y + 0.2, g.z, WEAPONS.frag.radius, WEAPONS.frag.dmg, PLAYER.team, PLAYER);
      PLAYER.shake = Math.max(PLAYER.shake, 0.55 / (1 + dist2(g.x, g.z, PLAYER.x, PLAYER.z) * 0.02));
      R.scene.remove(g.mesh); g.mesh.geometry.dispose();
      GRENADES.splice(i, 1);
    }
  }
}
function explodeDamage(x, y, z, radius, dmg, team, owner) {
  const bots = (typeof BOTS !== 'undefined') ? BOTS : [];
  for (const b of bots) {
    if (!b.alive) continue;
    const d = Math.hypot(b.x - x, (b.y + 1 - y) * 0.8, b.z - z);
    if (d > radius) continue;
    if (!losClear(x, y, z, b.x, b.y + 1.2, b.z)) continue;
    const f = 1 - d / radius;
    damageBot(b, dmg * f * f, owner, false, 'frag', b.x, b.y + 1, b.z);
  }
  if (PLAYER.alive && PLAYER.team !== team) {
    const d = Math.hypot(PLAYER.x - x, (PLAYER.y + 1 - y) * 0.8, PLAYER.z - z);
    if (d < radius && losClear(x, y, z, PLAYER.x, PLAYER.y + 1.2, PLAYER.z)) hurtPlayer(dmg * Math.pow(1 - d / radius, 2), owner, false, 'frag');
  }
}
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
  if (len < 0.01) return true;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  for (const b of MAP.colliders) if (rayAABB(ax, ay, az, ux, uy, uz, b, len) > 0) return false;
  return true;
}

// ── 每帧更新 ─────────────────────────────────────────────────
function updateWeapon(dt) {
  const w = currentWeapon();
  PLAYER.fireCd = Math.max(0, PLAYER.fireCd - dt);
  if (PLAYER.switchT > 0) PLAYER.switchT = Math.max(0, PLAYER.switchT - dt);
  if (PLAYER.reloadT > 0) updateReload(dt);
  if (PLAYER.hurtT > 0) PLAYER.hurtT -= dt;
  PLAYER.bloom = Math.max(0, PLAYER.bloom - dt * 0.045);
  WEAPON.recoilTime += dt;
  if (WEAPON.recoilTime > .28) WEAPON.recoilShots = 0;
  // 切到刀/雷仍按上一发的重量回正；跨过等待边界时只积分实际回正的时间。
  const recoil = WEAPON.recoilProfile;
  if (recoil) {
    const recoverDt = clamp(WEAPON.recoilTime - recoil.recoverDelay, 0, dt);
    const rest = Math.exp(-recoil.recover * recoverDt);
    const pitch = PLAYER.recoilAcc * rest, yaw = PLAYER.recoilYaw * rest;
    PLAYER.pitch -= PLAYER.recoilAcc - pitch; PLAYER.recoilAcc = pitch;
    PLAYER.yaw -= PLAYER.recoilYaw - yaw; PLAYER.recoilYaw = yaw;
  }
  PLAYER.pitch = clamp(PLAYER.pitch, -1.45, 1.45);
  if (PLAYER.firing && PLAYER.alive && w.auto && matchLive()) tryFire();
  // 开镜插值
  const wantAds = PLAYER.ads && PLAYER.alive ? 1 : 0;
  WEAPON.adsK = damp(WEAPON.adsK, wantAds, w.handling ? (wantAds ? w.handling.adsIn : w.handling.adsOut) : 14, dt);
  WEAPON.kick = damp(WEAPON.kick, 0, w.handling ? w.handling.recover * 1.3 : 13, dt);
  WEAPON.switchK = damp(WEAPON.switchK, PLAYER.switchT > 0 ? 1 : 0, 12, dt);
  updateViewmodelMotion(dt);
  updateGrenades(dt);
}
