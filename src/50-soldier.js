// ─────────────────────────────────────────────────────────────
// 50-soldier.js — 保卫者 / 潜伏者 的拼装士兵、骨架姿态与碎块
// 复用 Cinderwatch 的 PartBatch 实例化角色方案。
// ─────────────────────────────────────────────────────────────

class PartBatch {
  constructor(build, cap, o = {}) {
    const S = new Soup(); build(S); const geo = S.build();
    this.cap = cap; this.n = 0;
    const m = this.mesh = new THREE.InstancedMesh(geo, MAT.inst, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.flash = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.flash.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFlash', this.flash);
    m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.count = 0; m.visible = false;
    this.rad = o.rad || 0.1;
    R.scene.add(m); PartBatch.all.push(this);
  }
  put(mat, flash = 0, tint = null) {
    if (RIG_CAPTURE) { RIG_CAPTURE(this, mat, tint); return; }
    if (this.n >= this.cap) return; const i = this.n++;
    mat.toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = this.mesh.instanceColor.array;
    if (tint) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; } else { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; }
    this.flash.array[i] = flash;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) for (const a of [m.instanceMatrix, m.instanceColor, this.flash]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}
PartBatch.all = [];
let RIG_CAPTURE = null;
function beginParts() { for (const b of PartBatch.all) b.n = 0; }
function endParts() { for (const b of PartBatch.all) b.end(); }

const _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rv = new THREE.Vector3(), _rs = new THREE.Vector3(), _rm = new THREE.Matrix4();
const _M = []; for (let i = 0; i < 30; i++) _M.push(new THREE.Matrix4());
function xf(out, parent, px, py, pz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  _rq.setFromEuler(_re.set(rx, ry, rz, 'XYZ')); _rm.compose(_rv.set(px, py, pz), _rq, _rs.set(sx, sy, sz));
  if (parent) out.multiplyMatrices(parent, _rm); else out.copy(_rm); return out;
}

const SOLDIER = {};
const RIGOUT = { head: null, handR: new THREE.Vector3(), handL: new THREE.Vector3(), muzzle: new THREE.Vector3(), gun: new THREE.Vector3() };
const SPEC_MIL = { hip: 0.9, pelvisH: 0.09, torsoH: 0.47, shX: 0.22, shY: 0.4, uArm: 0.27, lArm: 0.27, hipX: 0.095, uLeg: 0.44, lLeg: 0.44, stride: 0.6, top: 1.78 };

function soldierKit(cap) {
  const K = {};
  // 中明度布料与深护甲形成可读色块；实例色提供蓝/赭黄队伍识别。
  const uni = C(0x9aaba6), uniD = mulC(uni, 0.82), vest = C(0x69757a), vestD = mulC(vest, 0.8), gear = C(0x50595c);
  const boot = C(0x1c1c18), glove = C(0x22221c), skin = C(0xba9275), steel = C(0x96a4a8), steelL = C(0xb1babb);

  K.pelvis = new PartBatch(S => {
    S.box(0.3, 0.17, 0.2, 0, 0, 0, uniD, { l: L_CLOTH, uvs: 1.6, jit: 0.03 });
    S.box(0.32, 0.05, 0.22, 0, 0.07, 0, gear, { l: L_LEATHER, uvs: 1.4 });
    S.box(0.09, 0.1, 0.03, 0.13, 0.03, 0.105, gear, { l: L_LEATHER });
    S.box(0.07, 0.08, 0.06, -0.15, 0.02, 0.06, mulC(gear, 0.8), { l: L_CLOTH });
    for (const s of [-1, 1]) S.cyl(0.085, 0.13, s * 0.1, 0.03, 0, uniD, { n: 8, l: L_CLOTH, uvs: 1.2 });
  }, cap, { rad: 0.14 });

  K.torso = new PartBatch(S => {
    // 躯干与战术背心
    S.box(0.36, 0.46, 0.22, 0, 0.22, 0, uni, { l: L_CLOTH, uvs: 1.4, jit: 0.02 });
    S.box(0.35, 0.34, 0.16, 0, 0.25, 0.1, vest, { l: L_LEATHER, uvs: 1.2, rough: 0.75 });
    S.box(0.29, 0.12, 0.03, 0, 0.3, 0.19, vestD, { l: L_LEATHER, uvs: 1.5 });
    S.box(0.27, 0.2, 0.035, 0, 0.1, 0.19, vestD, { l: L_LEATHER, uvs: 1.5 });
    // 弹匣袋
    for (const x of [-0.1, 0, 0.1]) S.box(0.075, 0.12, 0.06, x, 0.1, 0.215, mulC(gear, 1.1), { l: L_CLOTH, uvs: 2 });
    // 肩垫
    for (const s of [-1, 1]) S.box(0.12, 0.1, 0.2, s * 0.19, 0.42, 0, vest, { l: L_LEATHER, uvs: 1.3 });
    // 背包、卷毯、天线
    S.box(0.3, 0.32, 0.14, 0, 0.24, -0.17, mulC(uni, 0.78), { l: L_CLOTH, uvs: 1.4, jit: 0.04 });
    S.cyl(0.07, 0.28, 0, 0.42, -0.19, mulC(uni, 0.86), { n: 7, l: L_CLOTH, r: [0, 0, HPI], uvs: 1.5 });
    S.box(0.018, 0.34, 0.018, 0.11, 0.52, -0.19, COL.black, { l: L_METAL, jit: 0 });
    // 领口
    S.box(0.16, 0.07, 0.16, 0, 0.45, 0.02, uniD, { l: L_CLOTH });
  }, cap, { rad: 0.2 });

  K.head = new PartBatch(S => {
    S.box(0.17, 0.2, 0.18, 0, 0.11, 0, skin, { jit: 0.04 });
    S.box(0.185, 0.05, 0.19, 0, 0.02, 0, mulC(skin, 0.7), { jit: 0.03 });
    // 面罩
    S.box(0.175, 0.11, 0.04, 0, 0.07, 0.095, gear, { l: L_CLOTH, uvs: 2.2 });
    S.box(0.16, 0.03, 0.02, 0, 0.11, 0.115, mulC(gear, 0.7), { l: L_CLOTH });
    // 护目镜
    S.box(0.19, 0.055, 0.04, 0, 0.165, 0.095, C(0x0a1014), { rough: 0.15, jit: 0 });
    S.box(0.2, 0.02, 0.05, 0, 0.2, 0.09, gear, { l: L_LEATHER });
    // 头盔
    S.add(gDome(10, 4), { s: [0.145, 0.15, 0.155], p: [0, 0.2, -0.005], c: steel, l: L_METAL, rough: 0.62, jit: 0.02 });
    S.cyl(0.155, 0.03, 0, 0.205, -0.005, steelL, { n: 10, l: L_METAL, rough: 0.55 });
    S.box(0.11, 0.03, 0.05, 0, 0.285, 0.06, mulC(steel, 0.7), { l: L_METAL, rough: 0.6 });
    // 侧耳罩
    for (const s of [-1, 1]) S.box(0.03, 0.08, 0.09, s * 0.1, 0.11, 0.01, gear, { l: L_LEATHER });
    // 盔带
    S.box(0.016, 0.12, 0.04, 0.085, 0.05, 0.04, gear, { l: L_CLOTH, r: [0, 0, 0.15] });
  }, cap, { rad: 0.16 });

  K.uArm = new PartBatch(S => {
    S.box(0.1, 0.24, 0.11, 0, -0.12, 0, uni, { l: L_CLOTH, uvs: 1.5, jit: 0.02 });
    S.box(0.11, 0.07, 0.12, 0, -0.24, 0, mulC(uni, 0.8), { l: L_CLOTH, uvs: 1.4 });
    S.box(0.12, 0.045, 0.12, 0, -0.04, 0, vest, { l: L_LEATHER, uvs: 1.3 });
  }, cap * 2, { rad: 0.08, shadow: false });

  K.lArm = new PartBatch(S => {
    S.box(0.085, 0.22, 0.095, 0, -0.11, 0, mulC(uni, 0.92), { l: L_CLOTH, uvs: 1.6, jit: 0.02 });
    S.box(0.075, 0.06, 0.09, 0, -0.25, 0, glove, { l: L_LEATHER, uvs: 1.5 });
    S.box(0.09, 0.02, 0.1, 0, -0.27, 0, mulC(glove, 1.3), { l: L_LEATHER });
  }, cap * 2, { rad: 0.07, shadow: false });

  K.uLeg = new PartBatch(S => {
    S.box(0.125, 0.3, 0.13, 0, -0.15, 0, uniD, { l: L_CLOTH, uvs: 1.5, jit: 0.02 });
    S.box(0.135, 0.09, 0.14, 0, -0.06, 0, mulC(uni, 0.85), { l: L_CLOTH, uvs: 1.3 });
    S.box(0.09, 0.1, 0.03, 0, -0.13, 0.075, gear, { l: L_LEATHER });
  }, cap * 2, { rad: 0.09, shadow: false });

  K.lLeg = new PartBatch(S => {
    S.box(0.105, 0.3, 0.11, 0, -0.15, 0, uniD, { l: L_CLOTH, uvs: 1.5, jit: 0.02 });
    S.box(0.11, 0.08, 0.12, 0, -0.07, 0.02, gear, { l: L_LEATHER }); // 护膝
    S.box(0.12, 0.09, 0.2, 0, -0.3, 0.035, boot, { l: L_LEATHER, uvs: 1.4 });
    S.box(0.125, 0.03, 0.21, 0, -0.33, 0.04, mulC(boot, 1.5), { l: L_LEATHER });
  }, cap * 2, { rad: 0.09, shadow: false });

  // 枪：原点在握把，+Z 指向前，+Y 上
  K.gun = new PartBatch(S => {
    const body = C(0x2a2b2c), bodyL = C(0x3c3d3e), furn = C(0x3e4634), metal = C(0x22262a);
    S.box(0.055, 0.11, 0.34, 0, 0.09, 0.1, body, { l: L_METAL, rough: 0.42, uvs: 1.2 });
    S.box(0.045, 0.07, 0.22, 0, 0.08, -0.16, bodyL, { l: L_METAL, rough: 0.4, uvs: 1.2 });
    S.box(0.05, 0.1, 0.2, 0, 0.085, 0.32, furn, { l: L_METAL, rough: 0.55 });
    S.cyl(0.02, 0.34, 0, 0.105, 0.6, metal, { n: 6, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
    S.box(0.035, 0.08, 0.06, 0, 0.08, -0.32, furn, { l: L_METAL, rough: 0.55 });
    S.box(0.04, 0.14, 0.07, 0, -0.02, -0.02, body, { l: L_METAL, rough: 0.5, r: [0.25, 0, 0] });
    S.box(0.05, 0.11, 0.055, 0, -0.01, 0.13, furn, { l: L_METAL, rough: 0.6, r: [-0.18, 0, 0] });
    S.box(0.03, 0.05, 0.07, 0, 0.145, 0.02, metal, { l: L_METAL, rough: 0.35 });
    S.box(0.02, 0.07, 0.1, 0, 0.14, -0.12, metal, { l: L_METAL, rough: 0.35 });
    S.box(0.028, 0.028, 0.02, 0, 0.172, 0.16, bodyL, { l: L_METAL });
    S.cyl(0.03, 0.12, 0, 0.105, 0.47, metal, { n: 6, l: L_METAL, rough: 0.4, r: [HPI, 0, 0] });
    S.box(0.05, 0.14, 0.07, 0, -0.015, 0.13, metal, { l: L_METAL, rough: 0.5, r: [-0.2, 0, 0] });
  }, cap, { rad: 0.1, shadow: false });

  return K;
}

function initSoldierKit() {
  // 存活角色先占位，剩余实例留给死亡碎块，避免大队伍出现隐形士兵。
  SOLDIER.def = soldierKit(GAME.maxTeamSize * 2 + 32);
  // 两队共享几何与批次，以稳定的大色块区分。
  SOLDIER.atk = SOLDIER.def;
  // 死亡碎块沿用同一批素材
}

function rigSoldier(K, e) {
  const s = e.scale || 1, mv = e.mv || 0, ph = e.ph || 0, fl = e.flash || 0, tint = e.tint || null;
  const crouch = e.crouch || 0, pitch = e.pitch || 0, reload = e.reload || 0;
  const sw = Math.sin(ph) * SPEC_MIL.stride * mv * (1 - crouch * 0.35);
  const bob = -SPEC_MIL.uLeg * (1 - Math.cos(sw)) * 0.55 - crouch * 0.34 + Math.abs(Math.sin(ph)) * 0.015 * mv;
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const M1 = xf(_M[1], M0, 0, SPEC_MIL.hip + bob, 0, crouch * 0.22, 0, 0);
  K.pelvis.put(M1, fl, tint);
  const lean = crouch * 0.24 + mv * 0.06 - pitch * 0.16;
  const M2 = xf(_M[2], M1, 0, SPEC_MIL.pelvisH, 0, lean, 0, 0);
  K.torso.put(M2, fl, tint);
  const M3 = xf(_M[3], M2, 0, SPEC_MIL.torsoH, 0, -pitch * 0.42 - lean * 0.4, 0, 0);
  K.head.put(M3, fl, tint);

  // 持枪双臂：肘部弯曲把枪端在胸前
  let shR = -1.18 - pitch * 0.42 + Math.sin(ph) * 0.03 * mv, elR = -0.78 + pitch * 0.1;
  let shL = -1.32 - pitch * 0.36 + Math.sin(ph + PI) * 0.025 * mv, elL = -1.05;
  let rzR = -0.16, rzL = 0.34;
  if (reload > 0) {
    const u = Math.sin(Math.min(1, reload) * PI);
    shL = lerp(shL, -0.75, u); elL = lerp(elL, -0.5, u); rzL = lerp(rzL, 0.75, u);
    shR = lerp(shR, -1.45, u * 0.5); elR = lerp(elR, -1.15, u * 0.5);
  }
  const M4 = xf(_M[4], M2, SPEC_MIL.shX, SPEC_MIL.shY, 0, shL, 0.06, rzL);
  const M5 = xf(_M[5], M4, 0, -SPEC_MIL.uArm, 0, elL, 0, 0);
  K.uArm.put(M4, fl, tint); K.lArm.put(M5, fl, tint);
  const M6 = xf(_M[6], M2, -SPEC_MIL.shX, SPEC_MIL.shY, 0, shR, -0.06, rzR);
  const M7 = xf(_M[7], M6, 0, -SPEC_MIL.uArm, 0, elR, 0, 0);
  K.uArm.put(M6, fl, tint); K.lArm.put(M7, fl, tint);
  RIGOUT.handR.set(0, -SPEC_MIL.lArm, 0).applyMatrix4(M7);
  RIGOUT.handL.set(0, -SPEC_MIL.lArm, 0).applyMatrix4(M5);

  // 枪口方向以躯干为基准，抵消手臂俯仰
  const psiR = shR + elR;
  const gunPitch = -psiR - pitch * 0.72 + (reload > 0 ? Math.sin(Math.min(1, reload) * PI) * 0.35 : 0);
  const M8 = xf(_M[8], M7, 0, -SPEC_MIL.lArm, 0.02, gunPitch, 0, 0);
  K.gun.put(M8, fl, null);
  RIGOUT.muzzle.set(0, 0.105, 0.82).applyMatrix4(M8);
  RIGOUT.gun.copy(RIGOUT.handR);

  // 腿
  const kL = Math.max(0, Math.cos(ph)) * mv, kR = Math.max(0, -Math.cos(ph)) * mv;
  const crouchK = crouch * 0.5;
  const M10 = xf(_M[10], M1, SPEC_MIL.hipX, 0, 0, -sw - kL * 0.2 - crouch * 0.55, 0, 0);
  const M11 = xf(_M[11], M10, 0, -SPEC_MIL.uLeg, 0, kL * 0.7 + crouchK, 0, 0);
  const M12 = xf(_M[12], M1, -SPEC_MIL.hipX, 0, 0, sw - kR * 0.2 - crouch * 0.55, 0, 0);
  const M13 = xf(_M[13], M12, 0, -SPEC_MIL.uLeg, 0, kR * 0.7 + crouchK, 0, 0);
  K.uLeg.put(M10, fl, tint); K.lLeg.put(M11, fl, tint);
  K.uLeg.put(M12, fl, tint); K.lLeg.put(M13, fl, tint);
  RIGOUT.head = M3;
  return M3;
}

// ── 碎块：死亡时把整套模型打散 ───────────────────────────────
const DEB = [];
function addDebris(batch, mat, tint, vx, vy, vz, spin, life) {
  if (DEB.length > 420) return null;
  const d = { batch, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), vx, vy, vz, w: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ws: spin, life, max: life, tint: tint ? tint.slice() : null, rad: batch.rad, rest: false };
  mat.decompose(d.p, d.q, d.s); d.rad *= Math.max(d.s.x, d.s.y); DEB.push(d); return d;
}
function shatterSoldier(rigFn, e, impulse) {
  const ix = impulse[0], iy = impulse[1], iz = impulse[2];
  RIG_CAPTURE = (batch, mat, tint) => { addDebris(batch, mat, tint, ix + rr(-1.4, 1.4), iy + rr(0.4, 2.0), iz + rr(-1.4, 1.4), rr(2, 9), rr(2.8, 4.6)); };
  try { rigFn(e); } finally { RIG_CAPTURE = null; }
}
function updateDebris(dt, camX, camZ) {
  for (let i = DEB.length - 1; i >= 0; i--) {
    const d = DEB[i]; d.life -= dt;
    if (d.life <= 0) { DEB[i] = DEB[DEB.length - 1]; DEB.pop(); continue; }
    const far = dist2(d.p.x, d.p.z, camX, camZ) > 90 * 90;
    if (far) { d.hold = true; } else {
      d.vx *= Math.pow(0.4, dt); d.vz *= Math.pow(0.4, dt); d.vy -= 22 * dt;
      d.p.x += d.vx * dt; d.p.y += d.vy * dt; d.p.z += d.vz * dt;
      if (d.p.y < d.rad) { d.p.y = d.rad; if (Math.abs(d.vy) > 0.6) { d.vy = -d.vy * 0.34; d.vx *= 0.6; d.vz *= 0.6; } else { d.vy = 0; d.vx *= 0.85; d.vz *= 0.85; d.rest = true; } d.ws *= 0.7; }
      if (!d.rest) { _rq.setFromAxisAngle(d.w, d.ws * dt); d.q.multiply(_rq); }
    }
    _rm.compose(d.p, d.q, d.s);
    d.batch.put(_rm, 0, d.tint);
  }
}
function clearDebris() { DEB.length = 0; }
