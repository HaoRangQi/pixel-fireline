// ─────────────────────────────────────────────────────────────
// 90-main.js — 启动、输入、移动碰撞、相机、主循环与调试接口
// ─────────────────────────────────────────────────────────────

const INPUT = { keys: {}, use: false, jump: false, locked: false, mouseL: false, mouseR: false };
const BOOT = { time: 0, started: false, failed: false };
let LAST_TS = 0, STEP_ACC = 0, STEP_ACC2 = 0;

function showErr(msg) {
  const e = document.getElementById('err'); if (!e) return;
  e.style.display = 'block'; e.textContent = String(msg);
}

function bootGame() {
  try {
    loadSettings();
    setLocale(SETTINGS.language, false);
    initRenderer();
    initMaterials();
    initLights();
    initWorld();
    initFX();
    initSoldierKit();
    initWeapons();
    initHUD();
    initBots();
    initMatch();
    resizeRenderer();
    applyDifficulty();
    R.quality = SETTINGS.quality;
    resizeRenderer();
    window.addEventListener('resize', resizeRenderer);
    window.addEventListener('error', e => { if (!BOOT.failed) showErr(e.message); BOOT.failed = true; });
    bindInput();
    // 菜单背后的相机
    R.cam.position.set(24, 9, 30); R.cam.lookAt(0, 2, 2);
    renderFrame();
    if (typeof hideBoot === 'function') hideBoot();
    showMenu();
    // 自动启动：#play / #auto / ?live
    if (hashFlag('play') || hashFlag('auto') || hashFlag('live')) {
      setTimeout(() => {
        hideMenu(); UI.menuOpen = false;
        unlockAudio(); startMatch();
        if (hashFlag('live') && SETTINGS.debugMode) debugAction('live');
        syncHUD();
      }, 60);
    }
    requestAnimationFrame(loop);
  } catch (err) { showErr(err && err.stack || err); console.error(err); }
}

// ── 输入 ─────────────────────────────────────────────────────
function bindInput() {
  const unlock = () => { unlockAudio(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    const wasLocked = INPUT.locked, locked = document.pointerLockElement === R.canvas;
    INPUT.locked = locked;
    if (locked) UI.lockFailed = false;
    if (locked && (UI.debugOpen || UI.settingsOpen || UI.helpOpen || UI.paused || UI.shopOpen || UI.scoreOpen || UI.menuOpen)) { INPUT.locked = false; document.exitPointerLock(); return; }
    if (!locked && wasLocked && MATCH.started && !UI.menuOpen && !UI.paused && !UI.shopOpen && !UI.scoreOpen && !UI.debugOpen && MATCH.phase !== 'matchover') {
      showPause();
    }
  });
  document.addEventListener('pointerlockerror', () => { UI.lockFailed = true; });
  R.canvas.addEventListener('click', () => requestPlay());
  R.canvas.addEventListener('pointerdown', e => { if (UI.paused || UI.menuOpen || UI.shopOpen || UI.scoreOpen || UI.debugOpen || UI.settingsOpen || UI.helpOpen) e.stopPropagation(); }, true);
  window.addEventListener('blur', clearPlayInput);
}

function clearPlayInput() {
  INPUT.keys = {}; INPUT.use = false; INPUT.jump = false;
  INPUT.mouseL = false; INPUT.mouseR = false;
  PLAYER.firing = false; PLAYER.lookDX = 0; PLAYER.lookDY = 0;
  setAds(false);
}
function onKeyDown(e) {
  const c = e.code;
  if (c === 'Escape') {
    e.preventDefault(); if (e.repeat) return;
    if (UI.helpOpen) { showHelp(false); return; }
    if (UI.settingsOpen) { closeSettings(); return; }
    if (UI.debugOpen) { toggleDebug(false); return; }
    if (UI.shopOpen) { closeShop(); return; }
    if (UI.scoreOpen) { setScoreboard(false); return; }
    if (UI.paused) { resumeGame(); return; }
    if (!UI.menuOpen && MATCH.phase !== 'matchover') showPause();
    return;
  }
  if (UI.helpOpen || UI.settingsOpen) { if (c === 'Tab') trapPanelFocus(e); return; }
  if (c === 'F2') { e.preventDefault(); if (!e.repeat) toggleDebug(); return; }
  if (UI.debugOpen) { if (c === 'Tab') trapDebugFocus(e); return; }
  const editing = e.target && e.target.matches('input, select, textarea, [contenteditable="true"]');
  if (UI.shopOpen) {
    if (c === 'Tab') { trapPanelFocus(e); return; }
    if (editing) return;
    if (c === 'KeyB') { e.preventDefault(); closeShop(); return; }
    const n = /^Digit[1-9]$/.test(c) ? +c.slice(5) - 1 : -1;
    if (n >= 0 && !e.repeat) { e.preventDefault(); shopBuyKey(String(n + 1)); }
    return;
  }
  if (UI.scoreOpen) { if (c === 'Tab' && UI.paused) trapPanelFocus(e); return; }
  if (UI.paused || UI.menuOpen || MATCH.phase === 'matchover') {
    if (c === 'Tab') trapPanelFocus(e);
    if (c === 'Enter' && UI.menuOpen && !editing && !e.target?.matches('button, summary')) { e.preventDefault(); beginGame(); }
    return;
  }
  if (editing || e.target?.matches('button, summary')) return;
  if ((c === 'BracketLeft' || c === 'BracketRight') && INPUT.locked && PLAYER.alive && PLAYER.scoped && SNIPER_WEAPONS.includes(PLAYER.cur)) {
    e.preventDefault(); SETTINGS.scopeZoom = clamp(SETTINGS.scopeZoom + (c === 'BracketRight' ? .5 : -.5), 2, 12); saveSettings(); setText('scopeZoomVal', SETTINGS.scopeZoom + '×'); return;
  }
  if (c === 'Tab') { e.preventDefault(); setScoreboard(true); return; }
  if (c === 'KeyB') { UI.shopOpen ? closeShop() : openShop(); return; }
  if (c === 'KeyR') { startReload(); return; }
  if (c === 'KeyF') { if (!e.repeat) toggleFlashlight(); return; }
  if (c === 'KeyE') { INPUT.use = true; return; }
  if (c === 'Space') { if (PLAYER.onGround && PLAYER.alive && !UI.shopOpen) INPUT.jump = true; e.preventDefault(); return; }
  if (c === 'Digit1') { if (PLAYER.slots[1]) switchWeapon(PLAYER.slots[1]); return; }
  if (c === 'Digit2') { if (PLAYER.slots[2]) switchWeapon(PLAYER.slots[2]); return; }
  if (c === 'Digit3') { if (PLAYER.slots[3]) switchWeapon(PLAYER.slots[3]); return; }
  if (c === 'Digit4') {
    if (PLAYER.nades > 0) { PLAYER.slots[4] = 'frag'; switchWeapon('frag'); }
    else announce('没有手雷', MATCH.rules?.mode === 'tdm' ? '按 B 选择下次重生装备' : '在购买阶段按 B 采购', 1.2, '#e0553a');
    return;
  }
  if (c === 'KeyQ') { if (PLAYER.last) switchWeapon(PLAYER.last); return; }
  INPUT.keys[c] = true;
}
function onKeyUp(e) {
  const c = e.code;
  if (c === 'Tab') { if (!UI.debugOpen && !UI.settingsOpen && !UI.helpOpen && !UI.menuOpen && !UI.paused) { e.preventDefault(); setScoreboard(false); } return; }
  if (c === 'KeyE') { INPUT.use = false; }
  INPUT.keys[c] = false;
}
function onMouseMove(e) {
  if (!INPUT.locked || UI.menuOpen || UI.paused || UI.shopOpen || UI.scoreOpen || UI.debugOpen || UI.settingsOpen || UI.helpOpen) return;
  const oldYaw = PLAYER.yaw, oldPitch = PLAYER.pitch;
  const sens = GAME.mouseDefault * SETTINGS.sens * Math.tan(R.cam.fov * PI / 360) / Math.tan(GAME.fov * PI / 360);
  PLAYER.yaw -= e.movementX * sens;
  PLAYER.pitch -= e.movementY * sens;
  PLAYER.pitch = clamp(PLAYER.pitch, -1.45, 1.45);
  compensateRecoilInput(PLAYER.yaw - oldYaw, PLAYER.pitch - oldPitch);
  PLAYER.lookDX += e.movementX * 0.5;
  PLAYER.lookDY += e.movementY * 0.5;
}
function onMouseDown(e) {
  if (UI.menuOpen || UI.paused || UI.shopOpen || UI.scoreOpen || UI.debugOpen || UI.settingsOpen || UI.helpOpen || MATCH.phase === 'matchover') return;
  if (!INPUT.locked) { if (e.target === R.canvas) requestPlay(); return; }
  if (e.target !== R.canvas) return;
  if (e.button === 0) {
    INPUT.mouseL = true; PLAYER.firing = true;
    if (PLAYER.ads && currentWeapon().id === 'frag') return;
    tryFire();
  } else if (e.button === 2) {
    INPUT.mouseR = true; setAds(true);
  }
}
function onMouseUp(e) {
  if (e.button === 0) { INPUT.mouseL = false; PLAYER.firing = false; }
  if (e.button === 2) { INPUT.mouseR = false; setAds(false); }
}
function requestPlay() {
  if (UI.menuOpen || UI.paused || UI.shopOpen || UI.scoreOpen || UI.debugOpen || UI.settingsOpen || UI.helpOpen || MATCH.phase === 'matchover') return;
  if (!R.canvas.requestPointerLock) { UI.lockFailed = true; return; }
  if (document.pointerLockElement !== R.canvas) {
    try {
      const p = R.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { UI.lockFailed = true; });
    } catch (e) { UI.lockFailed = true; }
  }
}

// ── 玩家移动 ─────────────────────────────────────────────────
function playerBlocked(x, z, y = PLAYER.y) {
  return worldBodyBlocked(x, z, GAME.radius, y, PLAYER.crouch > .5 ? 1.25 : 1.75);
}
function updatePlayer(dt) {
  if (!PLAYER.alive) {
    PLAYER.deathT += dt;
    PLAYER.vx = PLAYER.vy = PLAYER.vz = 0;
    PLAYER.shake = Math.max(0, PLAYER.shake - dt * 1.5);
    return;
  }
  const K = INPUT.keys;
  const ads = PLAYER.ads;
  const crouchHeld = !!(K.ControlLeft || K.ControlRight || K.KeyC);
  PLAYER.crouch = damp(PLAYER.crouch, crouchHeld ? 1 : 0, 10, dt);
  const fw = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
  const st = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const sprint = !!(K.ShiftLeft || K.ShiftRight) && fw > 0 && !crouchHeld && !ads;
  let speed = GAME.walk;
  if (crouchHeld) speed = GAME.crouchSpeed;
  else if (ads) speed = GAME.adsSpeed;
  else if (sprint) speed = GAME.sprint;
  speed *= currentWeapon().moveScale ?? 1;
  const cy = Math.cos(PLAYER.yaw), sy = Math.sin(PLAYER.yaw);
  let mx = -sy * fw + cy * st, mz = -cy * fw - sy * st;
  const ml = Math.hypot(mx, mz);
  if (ml > 0.01) { mx /= ml; mz /= ml; }
  const accel = PLAYER.onGround ? 14 : 4;
  PLAYER.vx = damp(PLAYER.vx, mx * speed, accel, dt);
  PLAYER.vz = damp(PLAYER.vz, mz * speed, accel, dt);
  if (ml < 0.01) { PLAYER.vx = damp(PLAYER.vx, 0, PLAYER.onGround ? 12 : 2, dt); PLAYER.vz = damp(PLAYER.vz, 0, PLAYER.onGround ? 12 : 2, dt); }
  if (INPUT.jump && PLAYER.onGround && !crouchHeld) { PLAYER.vy = GAME.jump; PLAYER.onGround = false; }
  INPUT.jump = false;
  PLAYER.vy -= GAME.gravity * dt;
  // A step is admitted only when its floor and full body clearance agree.
  const moveAxis = (x, z) => {
    const floor = groundHeightAt(x, z, PLAYER.y + (PLAYER.onGround ? GAME.stepUp : .02), GAME.radius);
    const y = PLAYER.onGround && floor > PLAYER.y ? floor : PLAYER.y;
    if (playerBlocked(x, z, y)) return false;
    PLAYER.x = x; PLAYER.z = z;
    if (PLAYER.onGround && floor >= PLAYER.y - GAME.stepUp) PLAYER.y = floor;
    return true;
  };
  const steps = Math.max(1, Math.ceil(Math.hypot(PLAYER.vx, PLAYER.vz) * dt / .12));
  for (let i = 0; i < steps; i++) {
    if (!moveAxis(PLAYER.x + PLAYER.vx * dt / steps, PLAYER.z)) PLAYER.vx = 0;
    if (!moveAxis(PLAYER.x, PLAYER.z + PLAYER.vz * dt / steps)) PLAYER.vz = 0;
  }
  PLAYER.x = clamp(PLAYER.x, -MAP.wallIn + 0.4, MAP.wallIn - 0.4);
  PLAYER.z = clamp(PLAYER.z, -MAP.wallIn + 0.4, MAP.wallIn - 0.4);
  const previousY = PLAYER.y, nextY = PLAYER.y + PLAYER.vy * dt;
  const floor = groundHeightAt(PLAYER.x, PLAYER.z, previousY + .02, GAME.radius);
  if (PLAYER.vy <= 0 && nextY <= floor) { PLAYER.y = floor; PLAYER.vy = 0; PLAYER.onGround = true; }
  else {
    PLAYER.onGround = false;
    if (PLAYER.vy > 0 && playerBlocked(PLAYER.x, PLAYER.z, nextY)) PLAYER.vy = 0;
    else PLAYER.y = nextY;
  }
  PLAYER.moveSpeed = Math.hypot(PLAYER.vx, PLAYER.vz);
  // 脚步声
  STEP_ACC += PLAYER.moveSpeed * dt * (crouchHeld ? 0.5 : 1);
  if (STEP_ACC > (sprint ? 2.4 : 2.0) && PLAYER.onGround) {
    STEP_ACC = 0;
    if (typeof sfx === 'function') sfx('step', PLAYER.x, PLAYER.y + 0.1, PLAYER.z, { vol: crouchHeld ? 0.4 : 0.75 });
  }
}

// ── 相机 ─────────────────────────────────────────────────────
const _camTmp = new THREE.Vector3();
function updateCamera(dt) {
  const cam = R.cam;
  if (UI.menuOpen || MATCH.phase === 'menu') {
    const t = SH.uTime.value;
    const a = t * 0.035 + 2.2;
    cam.position.set(Math.cos(a) * 33, 9.2 + Math.sin(t * 0.09) * 0.8, Math.sin(a) * 30 + 4);
    cam.lookAt(0, 2.1, 3);
    cam.rotateZ(Math.sin(t * 0.05) * 0.01);
    if (cam.fov !== GAME.fov) { cam.fov = GAME.fov; cam.updateProjectionMatrix(); }
    for (const k in WEAPON.models) WEAPON.models[k].visible = false;
    return;
  }
  const eye = lerp(GAME.eye, GAME.eyeCrouch, PLAYER.crouch);
  const speed = Math.hypot(PLAYER.vx, PLAYER.vz);
  const bobK = Math.min(1, speed / GAME.walk) * (1 - WEAPON.adsK * 0.85);
  const bobY = Math.sin(PLAYER.walkPhase * 2) * 0.018 * bobK + (PLAYER.onGround ? 0 : 0.01);
  PLAYER.shake = Math.max(0, PLAYER.shake - dt * 2.4);
  const sh = PLAYER.shake * PLAYER.shake;
  const sx = n1(SH.uTime.value * 31, 3) * 0.06 * sh, sy = n1(SH.uTime.value * 27, 7) * 0.05 * sh;
  if (PLAYER.alive) {
    cam.position.set(PLAYER.x + sx, PLAYER.y + eye + bobY + sy, PLAYER.z + sy * 0.5);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(PLAYER.pitch, PLAYER.yaw, 0);
  } else {
    const k = Math.min(1, PLAYER.deathT * 1.6);
    cam.position.set(PLAYER.x, PLAYER.y + lerp(eye, 0.34, k), PLAYER.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(clamp(PLAYER.pitch * (1 - k) - 0.08 * k, -1.4, 1.4), PLAYER.yaw, 0.55 * k);
  }
}

// ── 菜单与流程 ───────────────────────────────────────────────
function beginGame() {
  toggleDebug(false); clearPlayInput();
  unlockAudio();
  hideMenu();
  UI.menuOpen = false; UI.paused = false; UI.shopOpen = false;
  startMatch();
  R.cam.fov = GAME.fov; R.cam.updateProjectionMatrix(); WEAPON.lastFov = GAME.fov;
  requestPlay();
}
function restartGame() {
  toggleDebug(false); clearPlayInput();
  hideOver();
  UI.menuOpen = false; UI.paused = false; UI.shopOpen = false;
  startMatch();
  requestPlay();
}
function resumeGame() {
  if (UI.debugOpen || UI.settingsOpen || UI.helpOpen) return;
  clearPlayInput();
  hidePause(); setScoreboard(false); closeShop(true);
  UI.paused = false;
  requestPlay();
}
function returnToMenu() {
  toggleDebug(false); clearPlayInput();
  if (document.pointerLockElement) document.exitPointerLock();
  MATCH.phase = 'menu'; MATCH.started = false;
  UI.paused = false; UI.shopOpen = false; UI.scoreOpen = false;
  hideOver(); hidePause(); setScoreboard(false);
  EL.shop.classList.add('hidden');
  showMenu();
}

// ── 主循环 ───────────────────────────────────────────────────
function loop(now) {
  requestAnimationFrame(loop);
  if (!LAST_TS) LAST_TS = now;
  let dt = (now - LAST_TS) / 1000; LAST_TS = now;
  if (!isFinite(dt) || dt <= 0) dt = 0.016;
  dt = Math.min(dt, 0.05);
  SH.uTime.value = (SH.uTime.value || 0) + dt;
  const t = SH.uTime.value;
  UI.gameTime = t;
  const menu = UI.menuOpen;
  const paused = UI.paused || UI.shopOpen || UI.debugOpen;
  if (!menu && !paused && MATCH.phase !== 'matchover') {
    updatePlayer(dt);
    updateWeapon(dt);
    updateBots(dt);
    updateMatch(dt);
  }
  if (!menu) {
    updateFX(dt, R.cam.position.x, R.cam.position.y, R.cam.position.z);
  } else {
    updateFX(dt, R.cam.position.x, R.cam.position.y, R.cam.position.z);
  }
  updateAtmosphere(dt, t);
  updateCamera(dt);
  renderBots(dt);
  if (typeof hudTick === 'function') hudTick(dt);
  if (typeof syncHUD === 'function' && !menu) syncHUD();
  renderFrame();
}

// ── 调试接口 ─────────────────────────────────────────────────
function debugState() {
  return {
    map: { id: MAP.id, name: MAP.name, sites: MAP.sites },
    settings: normalizeSettings(SETTINGS), rules: MATCH.rules ? { ...MATCH.rules } : null,
    debug: typeof DEBUG !== 'undefined' ? { ...DEBUG } : null, debugOpen: UI.debugOpen,
    ui: { settingsOpen: UI.settingsOpen, helpOpen: UI.helpOpen, lockFailed: UI.lockFailed, menuOpen: UI.menuOpen, paused: UI.paused, shopOpen: UI.shopOpen, scoreOpen: UI.scoreOpen, debugOpen: UI.debugOpen },
    mission: MATCH.mission ? JSON.parse(JSON.stringify(MATCH.mission)) : null,
    phase: MATCH.phase, round: MATCH.round, def: MATCH.defScore, atk: MATCH.atkScore,
    timer: Math.round(MATCH.timer * 10) / 10, buy: Math.round(MATCH.phaseT * 10) / 10,
    player: {
      x: +PLAYER.x.toFixed(2), y: +PLAYER.y.toFixed(2), z: +PLAYER.z.toFixed(2),
      hp: Math.round(PLAYER.hp), armor: Math.round(PLAYER.armor), alive: PLAYER.alive,
      respawnT: +(PLAYER.respawnT || 0).toFixed(2),
      cur: PLAYER.cur, mag: PLAYER.mag[PLAYER.cur], res: PLAYER.res[PLAYER.cur],
      fov: R.cam.fov, scopeZoom: SETTINGS.scopeZoom,
      scoped: PLAYER.scoped, ads: +WEAPON.adsK.toFixed(2), cash: PLAYER.cash, nextLoadout: PLAYER.nextLoadout ? {...PLAYER.nextLoadout} : null, kills: PLAYER.kills, deaths: PLAYER.deaths,
      defuse: +MATCH.playerDefuse.toFixed(2), yaw: +PLAYER.yaw.toFixed(2), pitch: +PLAYER.pitch.toFixed(2),
    },
    bomb: { state: BOMB.state, x: +BOMB.x.toFixed(1), z: +BOMB.z.toFixed(1), timer: +BOMB.timer.toFixed(1) },
    bots: BOTS.map(b => ({ id: b.id, missionTarget: !!b.isMissionTarget, crouch: +b.crouch.toFixed(2), name: b.name, team: b.team, alive: b.alive, hp: Math.round(b.hp), respawnT: +(b.respawnT || 0).toFixed(2), x: +b.x.toFixed(1), z: +b.z.toFixed(1), carrier: b.bombCarrier, role: b.role })),
    navOrphans: MAP.navOrphans, colliders: MAP.colliders.length,
    feed: MATCH.feed.length,
  };
}

window.FIRELINE = {
  maps() { return Object.values(MAPS).map(({ id, name, brief }) => ({ id, name, brief })); },
  selectMap(id) {
    if (!Object.hasOwn(MAPS, id)) return { ok: false, msg: '无此地图' };
    SETTINGS.mapId = id; saveSettings(); syncRuleSettings();
    return { ok: true, mapId: id, msg: '下次新比赛生效' };
  },
  start(opts) {
    toggleDebug(false); clearPlayInput();
    hideMenu(); UI.menuOpen = false; UI.paused = false;
    hidePause(); setScoreboard(false); closeShop(true);
    unlockAudio(); startMatch();
    if (opts && opts.live && SETTINGS.debugMode) debugAction('live');
    syncHUD();
    return debugState();
  },
  menu() { returnToMenu(); },
  restart() { restartGame(); return debugState(); },
  state() { return debugState(); },
  readDebugState() { return debugState(); },
  debug(action, value) { return runDebugAction(action, value); },
  live() { const r = runDebugAction('live'); return r.ok ? debugState() : r; },
  teleport(x, z, yaw, pitch) {
    PLAYER.x = x; PLAYER.z = z; PLAYER.y = 0; PLAYER.vx = PLAYER.vz = 0;
    if (yaw !== undefined) PLAYER.yaw = yaw; if (pitch !== undefined) PLAYER.pitch = pitch;
    return debugState();
  },
  look(yaw, pitch) { PLAYER.yaw = yaw; if (pitch !== undefined) PLAYER.pitch = pitch; return debugState(); },
  ray() {
    const [dx, dy, dz] = camForward();
    const h = hitscan(R.cam.position.x, R.cam.position.y, R.cam.position.z, dx, dy, dz, 220, PLAYER.team, PLAYER);
    return { kind: h.kind, bot: h.bot ? h.bot.name : null, head: h.head, t: +h.t.toFixed(2), hit: [+h.x.toFixed(2), +h.y.toFixed(2), +h.z.toFixed(2)], cam: R.cam.position.toArray().map(v => +v.toFixed(2)), yaw: +PLAYER.yaw.toFixed(2), pitch: +PLAYER.pitch.toFixed(2), fwd: [dx, dy, dz].map(v => +v.toFixed(2)) };
  },
  aimAt(x, z, h = 1.2) {
    const eye = PLAYER.y + 1.6;
    PLAYER.yaw = Math.atan2(-(x - PLAYER.x), -(z - PLAYER.z));
    PLAYER.pitch = Math.atan2(h - eye, Math.hypot(x - PLAYER.x, z - PLAYER.z));
    return this.ray();
  },
  fire(n = 1) {
    for (let i = 0; i < n; i++) { PLAYER.fireCd = 0; PLAYER.switchT = 0; tryFire(); }
    return debugState();
  },
  fireAt(x, z, n = 1) {
    PLAYER.yaw = Math.atan2(-(x - PLAYER.x), -(z - PLAYER.z));
    const eye = PLAYER.y + 1.6;
    PLAYER.pitch = Math.atan2(1.2 - eye, Math.hypot(x - PLAYER.x, z - PLAYER.z));
    for (let i = 0; i < n; i++) { PLAYER.fireCd = 0; tryFire(); }
    return debugState();
  },
  ads(v) { setAds(v !== false); return debugState(); },
  reload() { startReload(); return debugState(); },
  switch(id) { switchWeapon(id); return debugState(); },
  buy(id) { return buyItem(id); },
  give(id) { const r = runDebugAction('weapon', id); return r.ok ? debugState() : r; },
  ff(sec = 1) {
    if (UI.menuOpen || UI.paused || UI.shopOpen || UI.debugOpen || MATCH.phase === 'matchover') return debugState();
    const step = 1 / 40;
    let left = sec;
    while (left > 0) {
      const d = Math.min(step, left); left -= d;
      SH.uTime.value += d;
      updatePlayer(d); updateWeapon(d); updateBots(d); updateMatch(d);
    }
    syncHUD();
    return debugState();
  },
  kill(team) {
    for (const b of BOTS) if (b.alive && (!team || b.team === team)) damageBot(b, 999, PLAYER, false, 'm4', b.x, b.y + 1, b.z);
    return debugState();
  },
  killCarrier() {
    const b = BOTS.find(o => o.alive && o.bombCarrier);
    if (b) damageBot(b, 999, PLAYER, false, 'm4', b.x, b.y + 1, b.z);
    return debugState();
  },
  plant(site = BOTS.attackSite || 'A') { const r = runDebugAction('plant', site); return r.ok ? debugState() : r; },
  defuse() { const r = runDebugAction('defuse'); return r.ok ? debugState() : r; },
  use(on = true) { if (!UI.debugOpen) INPUT.use = !!on; return debugState(); },
  explode() { const r = runDebugAction('explode'); return r.ok ? debugState() : r; },
  scan() {
    return { mapId: MAP.id, mapRoots: R.scene.children.filter(n => n.userData.mapId).length, mapObjects: MAP.group.children.length, lamps: MAP.lamps.length, navOrphans: MAP.navOrphans, nodes: MAP.navNodes.length, edges: MAP.navEdges.length, colliders: MAP.colliders.length, meshes: R.scene.children.length, chunks: MAP.chunks.length, calls: R.renderer.info.render.calls, tris: R.renderer.info.render.triangles };
  },
  probe() {
    return { dbg: BOTDBG, phase: MATCH.phase, bots: BOTS.map(b => ({ n: b.name, team: b.team, x: +b.x.toFixed(1), z: +b.z.toFixed(1), blocked: botBlocked(b.x, b.z, 0.29), path: b.path ? b.path.length : -1, pathPts: b.path ? b.path.map(n => [n.x, n.z]) : null, pathI: b.pathI, bomb: !!b.bombCarrier, site: b.site, role: b.role })) };
  },
  vmTest(x, y, z, scale, ry, rx, rz) {
    WEAPON.dbgLock = (x === undefined) ? null : { pos: [x, y, z], scale: scale || 1, rot: [rx || 0, ry || 0, rz || 0] };
    return this.vm();
  },
  vm() {
    const g = WEAPON.models[PLAYER.cur]; if (!g) return null;
    const box = new THREE.Box3().setFromObject(g);
    return {
      cur: PLAYER.cur, vis: g.visible, parentCam: g.parent === R.cam, pos: g.position.toArray(), rot: [g.rotation.x, g.rotation.y, g.rotation.z],
      scale: g.scale.x, meshes: g.children.length, boxMin: box.min.toArray().map(v => +v.toFixed(2)), boxMax: box.max.toArray().map(v => +v.toFixed(2)),
      camPos: R.cam.position.toArray().map(v => +v.toFixed(2)), near: R.cam.near, fov: R.cam.fov, adsK: +WEAPON.adsK.toFixed(2), dbg: !!WEAPON.dbgLock,
    };
  },
  collidersAt(x, z) {
    return MAP.colliders.filter(c => x >= c.x0 - 0.3 && x <= c.x1 + 0.3 && z >= c.z0 - 0.3 && z <= c.z1 + 0.3 && c.y0 < 1.7 && c.y1 > 0.15);
  },
  renderBots, initMatch, startMatch,
};

// 保留旧 QA 入口，但不能在正常模式中跳过装备、经济或战斗规则。
for (const name of ['live', 'teleport', 'look', 'aimAt', 'fire', 'fireAt', 'ads', 'reload', 'switch', 'give', 'ff',
  'kill', 'killCarrier', 'plant', 'defuse', 'use', 'explode', 'vmTest', 'renderBots', 'initMatch', 'startMatch']) {
  const action = window.FIRELINE[name];
  window.FIRELINE[name] = function (...args) {
    if (!SETTINGS.debugMode) return { ok: false, msg: '请先在设置中开启调试模式' };
    return action.apply(this, args);
  };
}

window.addEventListener('load', () => { setTimeout(bootGame, 30); });
