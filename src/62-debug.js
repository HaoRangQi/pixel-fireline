// 62-debug.js — 玩家可见调试动作统一门控；关闭模式不影响正常经济与战斗。
const DEBUG = { god: false, infiniteAmmo: false, freezeBots: false, freezeTimer: false };

function setDebugMode(on) {
  SETTINGS.debugMode = on === true;
  if (!SETTINGS.debugMode) {
    for (const key of Object.keys(DEBUG)) DEBUG[key] = false;
    if (typeof toggleDebug === 'function' && UI.debugOpen) toggleDebug(false);
  }
  if (typeof syncHUD === 'function') syncHUD();
}

function debugAction(action, value) {
  const fail = source => ({ ok: false, msg: msg(source) });
  if (!SETTINGS.debugMode) return fail('请先在设置中开启调试模式');
  if (action !== 'weapon' && (!MATCH.started || MATCH.phase === 'menu' || MATCH.phase === 'matchover')) return fail('请先开始一场比赛');
  if (action === 'weapon') {
    if (!Object.hasOwn(WEAPONS, value) || !WEAPONS[value].slot) return fail('无此玩家装备');
    if (modeIs('sniper') && !SNIPER_WEAPONS.includes(value)) return fail('狙击精英仅使用狙击装备');
    cancelReload(); PLAYER.switchT = 0;
    giveWeapon(value); switchWeapon(value);
    PLAYER.switchT = 0; PLAYER.fireCd = 0; PLAYER.ads = PLAYER.scoped = PLAYER.firing = false;
    WEAPON.switchK = WEAPON.adsK = WEAPON.kick = 0; showcaseWeapon(value);
  } else if (Object.hasOwn(DEBUG, action)) {
    DEBUG[action] = value === true;
  } else if (action === 'armor' || action === 'supply') {
    if (!PLAYER.alive) return fail('当前已阵亡，请先使用“立即复活”');
    PLAYER.armor = modeIs('sniper') ? 0 : GAME.playerArmor;
    if (action === 'supply') {
      PLAYER.hp = GAME.playerHp; PLAYER.cash = GAME.cashCap;
      for (const slot of [1, 2]) {
        const id = PLAYER.slots[slot];
        if (id) { PLAYER.mag[id] = WEAPONS[id].mag; PLAYER.res[id] = WEAPONS[id].reserve; }
      }
      PLAYER.nades = modeIs('sniper') ? 0 : 1;
      PLAYER.slots[4] = modeIs('sniper') ? null : 'frag'; cancelReload();
    }
  } else if (action === 'respawn') {
    if (!matchLive()) return fail('仅行动或 C4 阶段可复活');
    if (PLAYER.alive) return fail('玩家仍然存活');
    if (!respawnPlayer()) return fail('出生区暂时被占用，请稍后重试');
  } else if (action === 'round') {
    if (modeIs('sniper') || isTeamDeathmatch()) { startMatch(); return { ok: true, msg: msg('已重新开始比赛') }; }
    MATCH.round = Math.max(0, MATCH.round - 1);
    startRound();
  } else if (action === 'live') {
    if (MATCH.phase !== 'buy') return fail('当前不在购买阶段');
    MATCH.phase = 'live'; MATCH.phaseT = 0; MATCH.timer = GAME.roundTime;
    announce(msg('行动开始'), msg('调试：已跳过购买阶段'), 2);
  } else if (action === 'plant') {
    if (modeIs('sniper')) return fail('狙击精英没有 C4');
    if (isTeamDeathmatch()) return fail('团队竞技没有 C4');
    if (!matchLive() && MATCH.phase !== 'buy') return fail('请先重开本回合');
    if (BOMB.state === 'planted') return fail('C4 已安放，请先拆除或引爆');
    if (!Object.hasOwn(MAP.sites, value)) return fail('请选择 A 或 B 包点');
    const site = MAP.sites[value];
    for (const b of BOTS) b.bombCarrier = false;
    BOMB.state = 'carried';
    bombPlantedBy({ name: '调试', x: site.x, z: site.z, site: value, bombCarrier: false }, value);
  } else if (action === 'defuse' || action === 'explode') {
    if (MATCH.phase !== 'planted' || BOMB.state !== 'planted') return fail('请先安放 C4');
    if (action === 'defuse') bombDefusedBy(PLAYER);
    else bombExploded();
  } else return fail('无此调试动作');
  if (typeof syncHUD === 'function') syncHUD();
  if (typeof syncShop === 'function') syncShop();
  const labels = { god: '玩家无敌', infiniteAmmo: '无限备弹', freezeBots: '冻结人机', freezeTimer: '冻结计时',
    armor: '已补满护甲', supply: '已补充生命、护甲与装备', respawn: '玩家已复活', round: '已重开本回合',
    live: '已进入行动阶段', plant: 'A 点已安放 C4', defuse: 'C4 已拆除', explode: 'C4 已引爆' };
  const message = action === 'weapon' ? msg('已装备 {weapon}', { weapon: WEAPONS[value].name })
    : Object.hasOwn(DEBUG, action) ? msg(labels[action] + (DEBUG[action] ? '：已开启' : '：已关闭'))
      : msg(action === 'plant' ? value + ' 点已安放 C4' : labels[action]);
  return { ok: true, msg: message };
}
