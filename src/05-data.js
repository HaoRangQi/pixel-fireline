// ─────────────────────────────────────────────────────────────
// 05-data.js — 全部可调数据：队伍、武器、经济、回合、AI 难度
// 数据先于此文件之前的只有数学工具；模型/逻辑都在其后。
// ─────────────────────────────────────────────────────────────

const GAME = {
  title: '火线 · 灰港',
  subtitle: 'FIRELINE : GREY HARBOR',
  version: '0.1',
  maxPix: 1440000, maxIH: 900,
  fov: 66, fovAds: 54,
  eye: 1.62, eyeCrouch: 1.14, radius: 0.32, stepUp: 0.42,
  walk: 4.15, sprint: 6.1, crouchSpeed: 2.2, adsSpeed: 2.6,
  jump: 4.9, gravity: 13.5,
  mouseDefault: 0.0022,
  playerHp: 100, playerArmor: 100,
  botHp: 100,
  buyTime: 12, roundTime: 100, bombTime: 40, plantTime: 3.2, defuseTime: 5.0,
  tdmTarget: 30, tdmTime: 300,
  sniperTime: 480, intelTime: 1.5, extractTime: 2, winRounds: 6, teamSize: 6, maxTeamSize: 12, respawnDelay: 3,
  cashStart: 1200, cashKill: 300, cashWin: 3000, cashLoss: 1400, cashPlant: 300, cashDefuse: 300, cashCap: 9000,
};

const TEAMS = {
  def: {
    id: 'def', name: '保卫者', short: 'DEF', color: '#66b7e6', css: 'rgba(74,150,196,.9)',
    tint: [0.48, 0.82, 1.25], spawnYaw: 0,
    names: ['阿岚', '老徐', '小满'],
  },
  atk: {
    id: 'atk', name: '潜伏者', short: 'ATK', color: '#e8a24a', css: 'rgba(196,138,60,.9)',
    tint: [1.28, 0.78, 0.38], spawnYaw: PI,
    names: ['黑鲨', '灰鸦', '铁锤', '夜蜂'],
  },
};

// 视角模型在相机空间中的基准位置（x 右, y 上, z 向屏幕内为负）
const VIEW = {
  hip: [0.26, -0.235, -0.52],
  adsZ: -0.42,
  gunScale: 1.0,
};

// handling：adsIn/adsOut/recover 为指数速率(s⁻¹)，recoverDelay 为秒，maxPitch 为弧度，yawPattern 乘 recoilYaw。
const WEAPONS = {
  knife: {
    id: 'knife', slot: 3, name: '战术匕首', tag: 'KNIFE', melee: true,
    dmg: 55, headMul: 1.0, rate: 0.62, range: 2.05, mag: 0, reserve: 0,
    sound: 'knife', view: [0.3, -0.28, -0.46], vmScale: 0.9, vmYaw: -0.06, vmRoll: 0.02, hiddenInAds: false,
  },
  pistol: {
    id: 'pistol', slot: 2, name: 'USP 手枪', tag: 'USP', auto: false,
    dmg: 33, headMul: 3.0, rate: 0.16, mag: 12, reserve: 48, reload: 1.7,
    spread: 0.009, spreadMove: 0.02, spreadAds: 0.004, recoil: 0.013, recoilYaw: 0.004,
    handling: { adsIn: 18, adsOut: 22, recover: 12, recoverDelay: .04, maxPitch: .036, yawPattern: [.12, .2, -.1, -.2] },
    scope: 0, sound: 'pistol', tracer: [1.0, 0.72, 0.36],
    view: [0.25, -0.245, -0.5], sightY: 0.132, vmScale: 0.8, vmYaw: -0.12, vmRoll: 0.04,
  },
  deagle: {
    id: 'deagle', slot: 2, name: '沙漠之鹰', tag: 'DEAGLE', auto: false,
    dmg: 52, headMul: 3.2, rate: 0.28, mag: 7, reserve: 35, reload: 2.1,
    spread: 0.007, spreadMove: 0.03, spreadAds: 0.003, recoil: 0.03, recoilYaw: 0.009,
    handling: { adsIn: 15.5, adsOut: 20, recover: 8.8, recoverDelay: .065, maxPitch: .065, yawPattern: [.16, .3, -.12, -.26] },
    scope: 0, sound: 'deagle', tracer: [1.0, 0.8, 0.4], loud: 1.35,
    view: [0.25, -0.25, -0.48], sightY: 0.151, vmScale: 0.86, vmYaw: -0.12, vmRoll: 0.04,
  },
  m4: {
    id: 'm4', slot: 1, name: 'M4A1', tag: 'M4A1', auto: true,
    dmg: 27, headMul: 3.4, rate: 0.092, mag: 30, reserve: 90, reload: 2.45,
    spread: 0.0045, spreadMove: 0.034, spreadAds: 0.0016, recoil: 0.0068, recoilYaw: 0.0035,
    handling: { adsIn: 13, adsOut: 18, recover: 10, recoverDelay: .055, maxPitch: .032, yawPattern: [.1, .16, .24, .34, -.18, -.3, -.24, -.12] },
    scope: 0, sound: 'm4', tracer: [1.0, 0.78, 0.42],
    view: [0.26, -0.265, -0.6], sightY: 0.182, vmScale: 0.75, vmYaw: -0.1, vmRoll: 0.03,
  },
  ak: {
    id: 'ak', slot: 1, name: 'AK-47', tag: 'AK47', auto: true,
    dmg: 31, headMul: 3.2, rate: 0.1, mag: 30, reserve: 90, reload: 2.6,
    spread: 0.006, spreadMove: 0.04, spreadAds: 0.0024, recoil: 0.011, recoilYaw: 0.006,
    handling: { adsIn: 12, adsOut: 17, recover: 8.5, recoverDelay: .065, maxPitch: .044, yawPattern: [.16, .24, .36, .46, .18, -.28, -.4, -.3] },
    scope: 0, sound: 'ak', tracer: [1.0, 0.7, 0.34],
    view: [0.26, -0.265, -0.6], sightY: 0.182, vmScale: 0.75, vmYaw: -0.1, vmRoll: 0.03,
  },
  awm: {
    id: 'awm', slot: 1, name: 'AWM 狙击枪', tag: 'AWM', auto: false, bolt: 1.15,
    dmg: 118, headMul: 2.0, rate: 0.82, mag: 10, reserve: 30, reload: 3.1,
    spread: 0.055, spreadMove: 0.06, spreadAds: 0.0004, recoil: 0.075, recoilYaw: 0.012,
    handling: { adsIn: 8, adsOut: 13, recover: 6.5, recoverDelay: .08, maxPitch: .12, yawPattern: [.12, -.1, .16, -.14] },
    scope: 20, scoped: true, sound: 'awm', tracer: [1.0, 0.86, 0.6], loud: 1.6,
    view: [0.255, -0.265, -0.62], sightY: 0.175, vmScale: 0.72, vmYaw: -0.1, vmRoll: 0.03,
  },
  botRifle: {
    id: 'botRifle', name: '突击步枪', dmg: 11, headMul: 1.5, rate: 0.18, mag: 30, reload: 2.3, range: 60,
  },
  frag: {
    id: 'frag', slot: 4, name: '破片手雷', tag: 'FRAG', count: 1,
    fuse: 2.7, radius: 7.5, dmg: 95, throwSpeed: 13.5,
    view: [0.27, -0.27, -0.46], vmScale: 0.9, vmYaw: -0.06, vmRoll: 0.02,
  },
};

const SHOP = [
  { key: '1', id: 'm4', name: 'M4A1 步枪', price: 2900, kind: 'weapon', desc: '全能自动步枪 · 30 发' },
  { key: '2', id: 'awm', name: 'AWM 狙击枪', price: 4750, kind: 'weapon', desc: '一击致命 · 右键开镜' },
  { key: '3', id: 'deagle', name: '沙漠之鹰', price: 700, kind: 'weapon', desc: '大威力半自动手枪' },
  { key: '4', id: 'armor', name: '防弹衣 + 头盔', price: 650, kind: 'armor', desc: '吸收一半伤害' },
  { key: '5', id: 'frag', name: '破片手雷', price: 300, kind: 'nade', desc: '4 切换 · 左键投掷 · 每回合 1 颗' },
];
const ARMOR_PRICE = 650;

const DIFFICULTY = {
  rookie: { name: '新兵', aim: 1.9, react: 1.5, dmg: 0.72, burst: [2, 4], pause: [0.9, 1.8], sense: 0.26, memory: 2.5, reposition: 2.6, combatRange: 20 },
  veteran: { name: '老兵', aim: 1.0, react: 1.0, dmg: 1.0, burst: [3, 6], pause: [0.55, 1.15], sense: 0.2, memory: 4, reposition: 1.8, combatRange: 16 },
  elite: { name: '精英', aim: 0.62, react: 0.7, dmg: 1.12, burst: [4, 8], pause: [0.32, 0.7], sense: 0.12, memory: 6, reposition: 1.1, combatRange: 12 },
};

const MODE_LABELS = { tdm: '团队竞技', bomb: '经典爆破', sniper: '隐蔽狙击' };
const MODE_DESCRIPTIONS = {
  tdm: '限时团队击杀 · 全员重生 · 免费选择重生装备',
  bomb: '经典战术爆破 · 采购、安放与拆除 C4',
  sniper: '击毙指挥官 · 回收情报 · 返回撤离',
};
const WEATHER_LABELS = { clear: '晴天', rain: '雨天', fog: '薄雾', snow: '飘雪' };
const TIME_LABELS = { day: '日间', night: '夜战' };
const BOT_TACTICS_LABELS = { balanced: '均衡协同', assault: '主动推进', flank: '分路包抄' };
const BOT_TACTICS_DESCRIPTIONS = { balanced: '分散控点与交替推进', assault: '缩短停留，持续压向目标', flank: '分开走两翼，绕开正面火力' };
const SNIPER_WEAPONS = ['awm', 'scout', 'g28', 'mrad'];

const BOT_TITLES = {
  def: ['阿岚', '老徐', '小满'],
  atk: ['黑鲨', '灰鸦', '铁锤', '夜蜂'],
};

const SETTINGS_KEY = 'fireline.settings.v1';
const SETTINGS_DEFAULT = {
  sens: 1.0, volume: 0.8, difficulty: 'veteran', quality: 1.0, crosshair: '#a8ff8a',
  language: 'zh-CN', scopeZoom: 4, sniperWeapon: 'scout',
  crosshairSize: 1, crosshairThickness: 2, crosshairGap: 6, crosshairOutline: true, crosshairGlow: true, crosshairDot: true, crosshairDynamic: false,
  mode: 'bomb', botTactics: 'balanced', weather: 'clear', timeOfDay: 'day',
  defSize: 6, atkSize: 6, respawnMode: 'off', debugMode: false, mapId: 'harbor',
  uiScale: 1, showHints: true,
};
const RESPAWN_LABELS = { all: '全员无限重生', player: '仅玩家无限重生', off: '阵亡等待下一回合' };
function normalizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const n = (key, lo, hi, round = false) => {
    const v = Number(r[key]);
    const safe = Number.isFinite(v) && r[key] != null ? clamp(v, lo, hi) : SETTINGS_DEFAULT[key];
    return round ? Math.round(safe) : safe;
  };
  return {
    sens: n('sens', 0.3, 2.2), volume: n('volume', 0, 1), quality: n('quality', 0.55, 1),
    language: r.language === 'en' ? 'en' : 'zh-CN', scopeZoom: Math.round(n('scopeZoom', 2, 12) * 2) / 2,
    sniperWeapon: SNIPER_WEAPONS.includes(r.sniperWeapon) ? r.sniperWeapon : 'scout',
    difficulty: Object.hasOwn(DIFFICULTY, r.difficulty) ? r.difficulty : SETTINGS_DEFAULT.difficulty,
    crosshair: typeof r.crosshair === 'string' && /^#[0-9a-f]{6}$/i.test(r.crosshair) ? r.crosshair : SETTINGS_DEFAULT.crosshair,
    defSize: n('defSize', 1, GAME.maxTeamSize, true), atkSize: n('atkSize', 1, GAME.maxTeamSize, true),
    respawnMode: Object.hasOwn(RESPAWN_LABELS, r.respawnMode) ? r.respawnMode : SETTINGS_DEFAULT.respawnMode,
    debugMode: r.debugMode === true,
    mode: Object.hasOwn(MODE_LABELS, r.mode) ? r.mode : 'bomb',
    weather: Object.hasOwn(WEATHER_LABELS, r.weather) ? r.weather : 'clear',
    timeOfDay: Object.hasOwn(TIME_LABELS, r.timeOfDay) ? r.timeOfDay : 'day',
    botTactics: Object.hasOwn(BOT_TACTICS_LABELS, r.botTactics) ? r.botTactics : 'balanced',
    crosshairSize: n('crosshairSize', .75, 2.5), crosshairThickness: n('crosshairThickness', 1, 4), crosshairGap: n('crosshairGap', 2, 16),
    crosshairOutline: r.crosshairOutline !== false, crosshairGlow: r.crosshairGlow !== false, crosshairDot: r.crosshairDot !== false, crosshairDynamic: r.crosshairDynamic === true,
    mapId: Object.hasOwn(MAPS, r.mapId) ? r.mapId : SETTINGS_DEFAULT.mapId,
    uiScale: n('uiScale', 0.9, 1.3), showHints: r.showHints !== false,
  };
}
const SETTINGS = Object.assign({}, SETTINGS_DEFAULT);
const BOMBSTATE = { x: 0, z: 0, state: 'none' };
