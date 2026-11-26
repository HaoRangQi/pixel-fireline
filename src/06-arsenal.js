// 06-arsenal.js — 玩家武器库扩充；沿用自动、开镜与拉栓射击契约。
Object.assign(WEAPONS, {
  mp5: {
    id: 'mp5', slot: 1, name: 'MP5 冲锋枪', tag: 'MP5', auto: true,
    dmg: 22, headMul: 3.0, rate: 0.075, range: 72, mag: 30, reserve: 120, reload: 2.05,
    spread: 0.006, spreadMove: 0.024, spreadAds: 0.0027, recoil: 0.0045, recoilYaw: 0.0028,
    handling: { adsIn: 17, adsOut: 21, recover: 12, recoverDelay: .045, maxPitch: .022, yawPattern: [.08, .12, .2, -.12, -.2, -.08] },
    scope: 0, sound: 'mp5', tracer: [1.0, 0.75, 0.38],
    view: [0.245, -0.25, -0.52], sightY: 0.136, vmScale: 0.85, vmYaw: -0.1, vmRoll: 0.03,
  },
  famas: {
    id: 'famas', slot: 1, name: 'FAMAS 突击步枪', tag: 'FAMAS', auto: true,
    dmg: 25, headMul: 3.4, rate: 0.085, range: 160, mag: 25, reserve: 100, reload: 2.2,
    spread: 0.0052, spreadMove: 0.036, spreadAds: 0.0019, recoil: 0.0064, recoilYaw: 0.0042,
    handling: { adsIn: 13.5, adsOut: 18, recover: 10.5, recoverDelay: .05, maxPitch: .03, yawPattern: [-.1, -.18, -.28, .12, .28, .18] },
    scope: 0, sound: 'famas', tracer: [1.0, 0.8, 0.44],
    view: [0.25, -0.27, -0.58], sightY: 0.264, vmScale: 0.78, vmYaw: -0.1, vmRoll: 0.03,
  },
  aug: {
    id: 'aug', slot: 1, name: 'AUG 瞄准步枪', tag: 'AUG', auto: true,
    dmg: 29, headMul: 3.4, rate: 0.103, range: 190, mag: 30, reserve: 90, reload: 2.85,
    spread: 0.0055, spreadMove: 0.039, spreadAds: 0.0011, recoil: 0.008, recoilYaw: 0.0038,
    handling: { adsIn: 11.5, adsOut: 16.5, recover: 9.5, recoverDelay: .06, maxPitch: .034, yawPattern: [.08, .16, .24, .28, -.16, -.24, -.2, -.12] },
    scope: 36, scoped: true, sound: 'aug', tracer: [1.0, 0.82, 0.5],
    view: [0.25, -0.27, -0.58], sightY: 0.205, vmScale: 0.79, vmYaw: -0.1, vmRoll: 0.03,
  },
  scout: {
    id: 'scout', slot: 1, name: 'Scout 轻型狙击枪', tag: 'SCOUT', auto: false, bolt: 0.95,
    dmg: 76, headMul: 2.4, rate: 0.72, range: 220, mag: 10, reserve: 50, reload: 2.6,
    spread: 0.043, spreadMove: 0.052, spreadAds: 0.00065, recoil: 0.05, recoilYaw: 0.008,
    handling: { adsIn: 10.5, adsOut: 16, recover: 8, recoverDelay: .065, maxPitch: .09, yawPattern: [-.1, .12, -.14, .1] },
    scope: 26, scoped: true, sound: 'scout', tracer: [1.0, 0.86, 0.58], loud: 1.25,
    view: [0.25, -0.265, -0.61], sightY: 0.19, vmScale: 0.74, vmYaw: -0.1, vmRoll: 0.03,
  },
});

SHOP.push(
  { key: '6', id: 'mp5', name: 'MP5 冲锋枪', price: 1500, kind: 'weapon', desc: '轻后坐近战连射 · 30 发' },
  { key: '7', id: 'famas', name: 'FAMAS 突击步枪', price: 2250, kind: 'weapon', desc: '经济型全自动步枪 · 25 发' },
  { key: '8', id: 'aug', name: 'AUG 瞄准步枪', price: 3300, kind: 'weapon', desc: '低倍瞄准镜 · 稳定中远程' },
  { key: '9', id: 'scout', name: 'Scout 轻型狙击枪', price: 2150, kind: 'weapon', desc: '快速拉栓 · 爆头致命' },
);
