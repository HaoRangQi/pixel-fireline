// ─────────────────────────────────────────────────────────────
// 70-hud.js — 战斗信息、雷达、记分板；覆盖层与表单见71-panels。
// ─────────────────────────────────────────────────────────────

const UI = {
  menuOpen: true, paused: false, shopOpen: false, scoreOpen: false, debugOpen: false, debugWasPaused: false,
  booted: false, hitT: 0, hitHead: false, hurtT: 0, feedNodes: new WeakMap(), radarT: 0,
  bannerOn: false, scale: 1, last: {}, settingsOpen: false, helpOpen: false,
  settingsWasPaused: false, helpWasPaused: false, shopSelected: null, shopPage: 'classic', lockFailed: false, hintUntil: 0,
};

const $ = id => document.getElementById(id);
const EL = {};

// ── 同步 HUD ─────────────────────────────────────────────────
function syncHUD() {
  if (!EL.hud) return;
  const rules = MATCH.rules || SETTINGS, sniper = rules.mode === 'sniper';
  const w = currentWeapon();
  const hp = Math.max(0, Math.ceil(PLAYER.hp));
  setText('hpNum', hp); EL.hpNum.classList.toggle('low', hp <= 30);
  EL.hpFill.style.transform = 'scaleX(' + clamp(hp / 100, 0, 1) + ')';
  setText('arNum', Math.round(PLAYER.armor));
  EL.arFill.style.transform = 'scaleX(' + clamp(PLAYER.armor / 100, 0, 1) + ')';
  setText('cashNum', SETTINGS.debugMode ? '∞' : '$' + Math.floor(PLAYER.cash));
  setText('scoreDef', MATCH.defScore); setText('scoreAtk', MATCH.atkScore);
  setText('sbDef', MATCH.defScore); setText('sbAtk', MATCH.atkScore);
  setText('roundTag', sniper ? '先达 ' + GAME.sniperTarget + ' 击杀' : '第 ' + Math.max(1, MATCH.round) + ' 回合');
  const def = BOTS.filter(b => b.team === 'def'), atk = BOTS.filter(b => b.team === 'atk');
  setText('teamDefCount', (def.filter(b => b.alive).length + (PLAYER.alive ? 1 : 0)) + ' / ' + (def.length + 1));
  setText('teamAtkCount', atk.filter(b => b.alive).length + ' / ' + atk.length);
  setText('rulesTag', sniper ? '狙击精英 · 3 秒重生 · B 免费换装' : RESPAWN_LABELS[rules.respawnMode]);
  setText('radarMap', MAP.name ? MAP.name.split(' · ')[0] : '地图');
  EL.debugBadge.classList.toggle('hidden', !SETTINGS.debugMode);
  const activeDebug = SETTINGS.debugMode ? [['god', '无敌'], ['infiniteAmmo', '无限备弹'], ['freezeBots', '人机冻结'], ['freezeTimer', '计时冻结']].filter(([key]) => DEBUG[key]).map(([, label]) => label) : [];
  setText('debugBadge', '调试 · F2' + (activeDebug.length ? ' · ' + activeDebug.join(' / ') : ''));
  const infinite = !!(SETTINGS.debugMode && typeof DEBUG !== 'undefined' && DEBUG.infiniteAmmo && !w.melee && w.id !== 'frag');
  const firearm = !w.melee && w.id !== 'frag';
  EL.ammoBox.classList.toggle('noReserve', !firearm);
  if (w.melee) { setText('ammoMag', '近战'); setText('ammoRes', ''); }
  else if (w.id === 'frag') { setText('ammoMag', PLAYER.nades); setText('ammoRes', ''); }
  else {
    setText('ammoMag', PLAYER.mag[w.id] == null ? 0 : PLAYER.mag[w.id]);
    setText('ammoRes', infinite ? '∞' : PLAYER.res[w.id] == null ? 0 : PLAYER.res[w.id]);
  }
  EL.ammoMag.classList.toggle('low', !w.melee && w.id !== 'frag' && (PLAYER.mag[w.id] || 0) <= Math.ceil(w.mag * 0.25));
  setText('wpnName', w.id === 'scout' ? 'Scout' : w.melee ? '战术匕首' : w.id === 'frag' ? '破片手雷' : w.tag || w.name);
  setText('fireMode', (w.melee ? '近战' : w.id === 'frag' ? '投掷' : w.bolt ? '栓动' : w.auto ? '全自动' : '半自动') + (infinite ? ' · 无限备弹' : ''));
  setText('nadePips', '手雷 ' + (PLAYER.nades || 0));
  EL.nadePips.classList.toggle('hidden', sniper);
  EL.radar.setAttribute('aria-label', sniper ? '战术地图，显示队友与视线内敌人' : '战术地图，显示包点、队友与视线内敌人');
  setText('reloadTag', PLAYER.reloadT > 0 ? w.reloadMode === 'shell' ? '装填 ' + (PLAYER.mag[w.id] || 0) + '/' + w.mag + ((PLAYER.mag[w.id] || 0) > 0 ? ' · 左键中断' : ' · 装入首发') : '换弹中 ' + PLAYER.reloadT.toFixed(1) + ' 秒' : w.bolt && PLAYER.fireCd > 0 ? '拉栓中' : firearm && (PLAYER.mag[w.id] || 0) <= Math.ceil(w.mag * 0.25) ? 'R 换弹' : '');
  EL.reloadProgress.classList.toggle('hidden', PLAYER.reloadT <= 0);
  EL.reloadProgress.firstElementChild.style.width = (PLAYER.reloadT > 0 ? clamp(1 - PLAYER.reloadT / (PLAYER.reloadMax || w.reload), 0, 1) * 100 : 0) + '%';
  if (UI.shopOpen) syncShop();
}

function setText(id, v) {
  const el = EL[id] || $(id); if (!el) return;
  const s = String(v);
  if (el.textContent !== s) el.textContent = s;
}

function fmtClock(sec) {
  const total = Math.max(0, Math.ceil(sec));
  const m = Math.floor(total / 60), s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function hitMarker(head) {
  UI.hitT = 0.18; UI.hitHead = !!head;
  EL.hitmark.classList.toggle('head', !!head);
  EL.hitmark.style.opacity = '1';
}
function hurtFlash(head) {
  UI.hurtT = head ? 0.55 : 0.4;
  EL.dmg.style.opacity = head ? '1' : '0.7';
}

// ── 记分板 ───────────────────────────────────────────────────
function updateScoreboard() {
  if (!EL.scoreBody || typeof BOTS === 'undefined') return;
  setText('scoreMap', MAP.name);
  const rules = MATCH.rules || SETTINGS;
  setText('scoreRules', ruleSummary(rules) + (rules.mode === 'sniper' ? ' · 先达 ' + GAME.sniperTarget + ' 击杀' : ' · 先赢 6 回合'));
  const rows = [];
  rows.push({ name: '玩家 · 你', team: 'def', kills: PLAYER.kills, deaths: PLAYER.deaths, alive: PLAYER.alive, respawnT: PLAYER.respawnT, me: true });
  for (const b of BOTS) rows.push({ name: b.name, team: b.team, kills: b.kills, deaths: b.deaths, alive: b.alive, respawnT: b.respawnT, me: false });
  rows.sort((a, b) => (a.team === b.team ? b.kills - a.kills : (a.team === 'def' ? -1 : 1)));
  let html = '', team = '';
  for (const r of rows) {
    if (r.team !== team) { team = r.team; html += '<tr class="scoreTeam ' + team + '"><th colspan="5">' + (team === 'def' ? '保卫者' : '潜伏者') + '</th></tr>'; }
    const state = r.alive ? MATCH.phase === 'buy' ? '待命' : '存活' : r.respawnT > 0 ? '重生 ' + r.respawnT.toFixed(1) + ' 秒' : '阵亡';
    html += '<tr class="playerRow ' + (r.me ? 'me ' : '') + (r.alive ? '' : 'dead') + '"><td>' + r.name + '</td><td><span class="tm ' + r.team + '">' + (r.team === 'def' ? '保卫者' : '潜伏者') + '</span></td><td class="num">' + r.kills + '</td><td class="num">' + r.deaths + '</td><td>' + state + '</td></tr>';
  }
  if (EL.scoreBody.innerHTML !== html) EL.scoreBody.innerHTML = html;
}

function syncKillFeed() {
  const visible = MATCH.feed.filter(f => f.t < 7).slice(0, 4);
  const nodes = visible.map(f => {
    let row = UI.feedNodes.get(f);
    if (!row) {
      row = document.createElement('div');
      const killer = BOTS.find(b => b.name === f.killer);
      const def = f.killer === '玩家' || killer?.team === 'def';
      row.className = 'feedRow ' + (def ? 'blue' : 'orange') + (f.killer === '玩家' || f.victim === '玩家' ? ' involved' : '');
      for (const [text, cls] of [[f.killer, 'who'], [f.weapon, 'w'], ...(f.head ? [['爆头', 'head']] : []), [f.victim, 'who victim']]) {
        const span = document.createElement('span'); span.className = cls; span.textContent = text; span.title = text; row.appendChild(span);
      }
      UI.feedNodes.set(f, row);
    }
    return row;
  });
  for (const row of [...EL.feed.children]) if (!nodes.includes(row)) row.remove();
  nodes.forEach((row, i) => { if (EL.feed.children[i] !== row) EL.feed.insertBefore(row, EL.feed.children[i] || null); });
}

// ── 雷达 ─────────────────────────────────────────────────────
function drawRadar() {
  const cv = EL.radar; if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const S = W / (MAP.half * 2 + 4), ox = W / 2, oz = H / 2;
  const sniper = (MATCH.rules || SETTINGS).mode === 'sniper';
  const px = x => ox + x * S, pz = z => oz + z * S;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(10,14,15,.92)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(126,158,150,.10)'; g.lineWidth = 1;
  for (let i = -20; i <= 20; i += 10) {
    g.beginPath(); g.moveTo(px(i), pz(-MAP.half)); g.lineTo(px(i), pz(MAP.half)); g.stroke();
    g.beginPath(); g.moveTo(px(-MAP.half), pz(i)); g.lineTo(px(MAP.half), pz(i)); g.stroke();
  }
  // 静态几何
  for (const c of MAP.colliders) {
    const isBig = c.y0 < 1.8 && Math.max(c.x1 - c.x0, c.z1 - c.z0) >= 2;
    if (!isBig) continue;
    const w = Math.max(2, (c.x1 - c.x0) * S), h = Math.max(2, (c.z1 - c.z0) * S);
    g.fillStyle = c.tag === 'container' ? 'rgba(150,137,105,.16)' : 'rgba(165,158,138,.24)';
    g.fillRect(px(c.x0), pz(c.z0), w, h);
    g.strokeStyle = 'rgba(210,196,166,.18)';
    g.strokeRect(px(c.x0), pz(c.z0), w, h);
  }
  // 包点
  for (const k of sniper ? [] : ['A', 'B']) {
    const s = MAP.sites[k];
    g.beginPath(); g.arc(px(s.x), pz(s.z), s.r * S, 0, TAU);
    g.fillStyle = 'rgba(224,165,76,.07)'; g.fill();
    g.strokeStyle = 'rgba(224,165,76,.5)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(224,165,76,.75)'; g.font = 'bold ' + (S * 2.4) + 'px ui-monospace,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(k, px(s.x), pz(s.z));
  }
  // 炸弹
  if (!sniper && typeof BOMB !== 'undefined' && (BOMB.state === 'planted' || BOMB.state === 'dropped')) {
    const bt = BOMB.state === 'planted' ? MATCH.timer : BOMB.timer;
    const blink = BOMB.state === 'planted' && !UI.reducedMotion ? (0.7 + 0.3 * Math.abs(Math.sin(SH.uTime.value * (bt < 12 ? 6 : 3)))) : 1;
    g.fillStyle = 'rgba(228,70,40,' + blink + ')';
    g.beginPath(); g.moveTo(px(BOMB.x), pz(BOMB.z) - 6); g.lineTo(px(BOMB.x) + 6, pz(BOMB.z)); g.lineTo(px(BOMB.x), pz(BOMB.z) + 6); g.lineTo(px(BOMB.x) - 6, pz(BOMB.z)); g.closePath(); g.fill();
    g.fillStyle = '#f4ead8'; g.font = 'bold 12px monospace'; g.fillText('C4', px(BOMB.x), pz(BOMB.z) - 12);
  }
  // 队友
  for (const b of BOTS) {
    if (!b.alive || b.team !== PLAYER.team) continue;
    g.beginPath(); g.arc(px(b.x), pz(b.z), 3.4, 0, TAU); g.fillStyle = 'rgba(127,196,216,.9)'; g.fill();
  }
  // 敌人（只在玩家视线与无遮挡时显示）
  const eye = PLAYER.y + (PLAYER.crouch > 0.5 ? 1.15 : 1.6);
  const [fx, , fz] = camForward();
  for (const b of BOTS) {
    if (!b.alive || b.team === PLAYER.team) continue;
    const dx = b.x - PLAYER.x, dz = b.z - PLAYER.z, d = Math.hypot(dx, dz);
    if (d > 28) continue;
    if (d > 3 && (dx * fx + dz * fz) / (d || 1) < 0.4) continue;
    if (!losClear(PLAYER.x, eye, PLAYER.z, b.x, b.y + 1.2, b.z)) continue;
    const x = px(b.x), y = pz(b.z);
    g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.closePath();
    g.fillStyle = 'rgba(239,171,84,.95)'; g.fill();
  }
  // 玩家
  const ang = Math.atan2(fx, -fz);
  g.save(); g.translate(px(PLAYER.x), pz(PLAYER.z)); g.rotate(ang);
  g.fillStyle = '#e8dfc4'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fill();
  g.restore();
  // 外框
  g.strokeStyle = 'rgba(210,196,166,.2)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
}

// ── 每帧 ─────────────────────────────────────────────────────
function hudTick(dt) {
  if (UI.debugOpen && !SETTINGS.debugMode) toggleDebug(false);
  if (!EL.hud || UI.menuOpen) return;
  const t = SH.uTime.value, rules = MATCH.rules || SETTINGS, sniper = rules.mode === 'sniper';
  // 时钟
  let clock = '--:--', label = '行动中';
  if (MATCH.phase === 'buy') { clock = '0:' + String(Math.ceil(MATCH.phaseT)).padStart(2, '0'); label = '购买阶段'; }
  else if (MATCH.phase === 'live') { clock = fmtClock(MATCH.timer); label = sniper ? '狙击精英' : '行动中'; }
  else if (MATCH.phase === 'planted') { clock = fmtClock(MATCH.timer); label = 'C4 已安放' + (BOMB.site ? ' · ' + BOMB.site + ' 点' : ''); }
  else if (MATCH.phase === 'ended') { clock = '—'; label = '回合结束'; }
  else if (MATCH.phase === 'matchover') { clock = '—'; label = '比赛结束'; }
  else if (MATCH.phase === 'menu') { clock = '1:40'; label = '待命'; }
  setText('clock', clock);
  EL.clock.style.color = MATCH.phase === 'planted' ? 'var(--red)' : 'var(--ink)';
  setText('phaseLbl', label);
  EL.phaseLbl.style.color = MATCH.phase === 'planted' ? 'var(--red)' : 'var(--ink3)';
  setText('scoreDef', MATCH.defScore); setText('scoreAtk', MATCH.atkScore);
  setText('roundTag', sniper ? '先达 ' + GAME.sniperTarget + ' 击杀' : '第 ' + Math.max(1, MATCH.round) + ' 回合');
  EL.rulesTag.classList.toggle('hidden', t > UI.hintUntil);
  const night = rules.timeOfDay === 'night';
  setText('environmentTag', TIME_LABELS[rules.timeOfDay] + ' · ' + WEATHER_LABELS[rules.weather]
    + (night ? ' · F 手电' + (ENV.flashlight ? '开' : '关') : ''));
  EL.environmentTag.classList.toggle('hidden', !night && rules.weather === 'clear');

  // 准星
  const w = currentWeapon();
  const alive = PLAYER.alive && (MATCH.phase === 'live' || MATCH.phase === 'planted' || MATCH.phase === 'buy');
  const overlay = UI.paused || UI.shopOpen || UI.scoreOpen || UI.debugOpen || UI.settingsOpen || UI.helpOpen;
  const scoped = alive && !overlay && PLAYER.scoped && WEAPON.adsK > 0.55;
  EL.crosshair.style.display = alive && !overlay && !scoped && !w.melee ? 'block' : 'none';
  if (alive && !w.melee) {
    const moving = SETTINGS.crosshairDynamic && w.id !== 'frag' ? Math.min(1, Math.hypot(PLAYER.vx, PLAYER.vz) / GAME.walk) : 0;
    const spreadGap = moving ? Math.min(22, w.spreadMove * moving * (1 - WEAPON.adsK * 0.7) * 1500) : 0;
    EL.crosshair.style.setProperty('--gap', (SETTINGS.crosshairGap + spreadGap) * SETTINGS.crosshairSize + 'px');
  }
  // 开镜
  EL.scope.classList.toggle('on', scoped);
  EL.scope.style.opacity = scoped ? String(clamp((WEAPON.adsK - 0.55) / 0.35, 0, 1)) : '0';
  EL.hud.style.setProperty('--scope', scoped ? 1 : 0);
  // 命中 / 受伤反馈
  if (UI.hitT > 0) { UI.hitT -= dt; if (UI.hitT <= 0) EL.hitmark.style.opacity = '0'; }
  if (UI.hurtT > 0) { UI.hurtT -= dt; if (UI.hurtT <= 0) EL.dmg.style.opacity = '0'; }
  // 阵亡
  const dead = !PLAYER.alive && (MATCH.phase === 'live' || MATCH.phase === 'planted' || MATCH.phase === 'buy');
  EL.dead.classList.toggle('on', dead);
  const recap = dead ? MATCH.deathRecap : null;
  setText('deadKiller', recap ? recap.attacker : '');
  setText('deadWeapon', recap ? (WEAPONS[recap.weaponId]?.name || 'C4 爆炸')
    + (recap.distance === null ? '' : ' · ' + recap.distance.toFixed(1) + ' 米') + (recap.head ? ' · 最后一击命中头部' : '') : '');
  setText('deadDamage', recap ? '本次生命受到 ' + Math.round(recap.damage) + ' 伤害 · 护甲吸收 ' + Math.round(recap.absorbed)
    + ' · ' + recap.hits + ' 次命中 / ' + recap.headshots + ' 次头部' : '');
  if (dead) {
    const aliveDef = BOTS.filter(b => b.alive && b.team === PLAYER.team).length;
    const mode = (MATCH.rules || SETTINGS).respawnMode;
    const respawning = (mode === 'all' || mode === 'player') && PLAYER.respawnT > 0 && (MATCH.phase === 'live' || MATCH.phase === 'planted');
    setText('deadSub', respawning ? Math.max(0, PLAYER.respawnT).toFixed(1) + ' 秒后重生' : aliveDef > 0 ? '小队仍有 ' + aliveDef + ' 人存活 · 等待回合结束' : '小队已全灭');
  }
  // 拆弹提示与进度
  const defusing = !sniper && MATCH.playerDefuse > 0;
  const c4Near = !sniper && MATCH.phase === 'planted' && PLAYER.alive && dist2(PLAYER.x, PLAYER.z, BOMB.x, BOMB.z) < 1.6 * 1.6 && Math.abs(PLAYER.y - BOMB.y) < .65;
  EL.defuseBox.classList.toggle('on', defusing || c4Near);
  if (defusing) { EL.defuseBar.firstElementChild.style.width = (MATCH.playerDefuse * 100).toFixed(0) + '%'; setText('defuseTxt', '正在拆弹 · 剩余 ' + ((1 - MATCH.playerDefuse) * GAME.defuseTime).toFixed(1) + ' 秒'); }
  else if (c4Near) { EL.defuseBar.firstElementChild.style.width = '0%'; setText('defuseTxt', '按住 E 拆除炸弹'); }
  // 横幅
  if (MATCH.banner && !overlay && MATCH.phase !== 'matchover') {
    EL.banner.classList.add('on');
    setText('bTitle', MATCH.banner.title); setText('bSub', MATCH.banner.sub);
    EL.bTitle.style.color = MATCH.banner.color || 'var(--ink)';
  } else EL.banner.classList.remove('on');
  // 击杀信息
  syncKillFeed();
  const hint = !alive || overlay || c4Near ? '' : UI.noticeUntil > t ? UI.notice
    : MATCH.phase === 'buy' ? 'B 采购 · 关闭采购后倒计时继续'
    : sniper && SETTINGS.showHints && t < UI.hintUntil ? '右键开镜 · B 免费换装 · 先达 ' + GAME.sniperTarget + ' 击杀'
    : w.id === 'frag' ? '左键投掷 · 鼠标调整方向与仰角'
    : SETTINGS.showHints && t < UI.hintUntil ? 'WASD 移动 · 左键射击 · 右键瞄准 · Tab 战况' : '';
  setText('hints', hint); EL.hints.classList.toggle('hidden', !hint);
  // 雷达
  UI.radarT -= dt;
  if (UI.radarT <= 0) { UI.radarT = 0.12; drawRadar(); }
  // 商店计时器
  if (UI.scoreOpen) { if (t - (UI.scoreT || 0) > 0.5) { UI.scoreT = t; updateScoreboard(); } }
  // 比赛结束
  if (MATCH.phase === 'matchover' && EL.over.classList.contains('hidden')) showOver();
  // 鼠标锁定提示
  setText('lockHint', UI.lockFailed ? '未取得鼠标控制，请再次点击画面' : '点击画面继续控制');
  if (!overlay && MATCH.started && !document.pointerLockElement && alive) EL.lockHint.classList.add('on');
  else EL.lockHint.classList.remove('on');
}
