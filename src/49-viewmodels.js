// 49-viewmodels.js — 原有视角模型与装配；战斗状态由51持有。
// ── 视角模型构建 ─────────────────────────────────────────────
const VMC = { mat: C(0x3e403a), grip: C(0x2c2d26), skin: C(0xa87e60), sleeve: C(0x46503f) };

function vmHand(S, x, y, z, rot = 0, left = false) {
  S.box(0.075, 0.1, 0.11, x, y, z, VMC.grip, { l: L_LEATHER, rough: 0.8, uvs: 1.6 });
  S.box(0.09, 0.045, 0.075, x, y + 0.03, z + 0.02, VMC.grip, { l: L_LEATHER, rough: 0.85 });
  S.box(0.105, 0.105, 0.2, x + (left ? -0.04 : 0.05), y - 0.06, z - 0.14, VMC.sleeve, { l: L_CLOTH, uvs: 1.4, r: [0.18, 0, 0] });
}
function gunBase(S, c) {
  const body = C(0x3a3e44), body2 = C(0x565c63), metal = C(0x2b2f34), furn = C(0x6a6048);
  S.box(0.052, 0.075, 0.3, 0, 0.02, 0.08, body, { l: L_METAL, rough: 0.42, uvs: 1.3, emis: 0.05 });
  S.box(0.06, 0.02, 0.26, 0, 0.062, 0.06, body2, { l: L_METAL, rough: 0.35, emis: 0.05 });
  S.box(0.045, 0.13, 0.06, 0, -0.045, -0.02, c || VMC.grip, { l: L_LEATHER, rough: 0.75, r: [0.22, 0, 0] });
  S.box(0.05, 0.025, 0.09, 0, -0.045, 0.09, metal, { l: L_METAL, rough: 0.4, emis: 0.04 });
  return { body, body2, metal, furn };
}
function buildMP5Model(S) {
  const { body, metal } = gunBase(S);
  const polymer = C(0x252b30), edge = C(0x69727a);
  S.cyl(0.038, 0.32, 0, 0.07, 0.12, body, { n: 8, l: L_METAL, rough: 0.4, r: [HPI, 0, 0] });
  S.box(0.065, 0.085, 0.24, 0, 0.045, 0.34, polymer, { l: L_LEATHER, rough: 0.7 });
  for (let i = 0; i < 5; i++) S.box(0.07, 0.008, 0.012, 0, 0.077, 0.25 + i * 0.04, edge, { l: L_METAL, jit: 0 });
  S.cyl(0.014, 0.18, 0, 0.075, 0.5, metal, { n: 7, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
  S.cyl(0.022, 0.035, 0, 0.075, 0.59, edge, { n: 7, l: L_METAL, r: [HPI, 0, 0] });
  S.add(gTorus(10, 0.18, 4), { s: 0.026, p: [0, 0.13, 0.48], c: edge, l: L_METAL, rough: 0.35 });
  S.box(0.008, 0.03, 0.012, 0, 0.118, 0.48, metal, { l: L_METAL, jit: 0 });
  // 后照门必须有实际通孔，不能用封盖圆柱挡住视线。
  S.add(gTorus(12, 0.2, 4), { s: 0.019, p: [0, WEAPONS.mp5.sightY, -0.025], c: edge, l: L_METAL, rough: 0.4 });
  S.box(0.012, 0.022, 0.025, 0, 0.108, -0.025, metal, { l: L_METAL, jit: 0 });
  for (let i = 0; i < 3; i++) S.box(0.035, 0.085, 0.055, 0, -0.075 - i * 0.055, 0.13 + i * 0.018, metal, { l: L_METAL, rough: 0.55, r: [-0.08 - i * 0.12, 0, 0] });
  for (const x of [-0.028, 0.028]) S.box(0.012, 0.014, 0.31, x, 0.045, -0.18, edge, { l: L_METAL, rough: 0.35 });
  S.box(0.067, 0.13, 0.035, 0, 0.005, -0.34, polymer, { l: L_LEATHER, rough: 0.75 });
  S.cyl(0.008, 0.1, -0.041, 0.105, 0.22, edge, { n: 6, l: L_METAL, r: [HPI, 0, 0] });
  vmHand(S, 0, -0.02, 0.015);
  vmHand(S, 0.018, -0.055, 0.34, 0, true);
}
function buildFamasModel(S) {
  const { metal } = gunBase(S, C(0x292e34));
  const shell = C(0x3b4651), edge = C(0x7b858b), dark = C(0x22292d);
  S.box(0.08, 0.1, 0.48, 0, 0.075, 0.1, shell, { l: L_METAL, rough: 0.5 });
  S.box(0.095, 0.14, 0.26, 0, 0.035, -0.22, shell, { l: L_LEATHER, rough: 0.65 });
  S.box(0.1, 0.17, 0.035, 0, 0.02, -0.36, dark, { l: L_LEATHER, rough: 0.8 });
  // 高提把和握把后弹匣构成无托步枪轮廓。
  for (const z of [-0.07, 0.31]) S.box(0.036, 0.1, 0.035, 0, 0.17, z, dark, { l: L_METAL, rough: 0.55 });
  S.box(0.047, 0.03, 0.45, 0, 0.225, 0.12, shell, { l: L_METAL, rough: 0.4 });
  S.box(0.014, 0.006, 0.42, 0, 0.243, 0.12, edge, { l: L_METAL, jit: 0 });
  S.box(0.007, 0.025, 0.012, 0, 0.245, 0.31, edge, { l: L_METAL, jit: 0 });
  // 提把上方的后照门，中间留出与前准星一致的观察缺口。
  for (const x of [-0.014, 0.014]) S.box(0.009, 0.025, 0.018, x, WEAPONS.famas.sightY - 0.01, -0.07, dark, { l: L_METAL, jit: 0 });
  S.box(0.045, 0.17, 0.075, 0, -0.1, -0.19, dark, { l: L_METAL, rough: 0.55, r: [-0.13, 0, 0] });
  for (let i = 0; i < 4; i++) S.box(0.048, 0.006, 0.068, 0, -0.05 - i * 0.032, -0.19, edge, { l: L_METAL, rough: 0.6 });
  S.box(0.07, 0.075, 0.2, 0, 0.04, 0.35, dark, { l: L_LEATHER, rough: 0.7 });
  S.cyl(0.014, 0.28, 0, 0.075, 0.57, metal, { n: 7, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
  S.cyl(0.023, 0.055, 0, 0.075, 0.72, edge, { n: 7, l: L_METAL, r: [HPI, 0, 0] });
  for (const x of [-0.046, 0.046]) S.box(0.012, 0.018, 0.21, x, 0.01, 0.4, metal, { l: L_METAL, r: [0.05, 0, 0] });
  vmHand(S, 0, -0.02, 0.015);
  vmHand(S, 0.018, -0.055, 0.34, 0, true);
}
function buildAUGModel(S) {
  const { metal } = gunBase(S, C(0x51583b));
  const polymer = C(0x72784b), dark = C(0x333a2b), optic = C(0x222a25), amber = C(0x7b6840);
  S.box(0.095, 0.13, 0.52, 0, 0.035, -0.015, polymer, { l: L_LEATHER, rough: 0.64 });
  S.box(0.09, 0.16, 0.24, 0, 0.045, -0.27, polymer, { l: L_LEATHER, rough: 0.65 });
  S.box(0.1, 0.18, 0.035, 0, 0.025, -0.4, dark, { l: L_LEATHER, rough: 0.85 });
  S.box(0.055, 0.08, 0.34, 0, 0.105, 0.25, metal, { l: L_METAL, rough: 0.4 });
  S.box(0.037, 0.08, 0.18, 0, 0.16, 0.095, polymer, { l: L_METAL, rough: 0.5 });
  S.cyl(0.035, 0.29, 0, 0.205, 0.105, optic, { n: 8, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
  for (const z of [-0.045, 0.255]) S.cyl(0.041, 0.035, 0, 0.205, z, dark, { n: 8, l: L_METAL, r: [HPI, 0, 0] });
  S.cyl(0.03, 0.008, 0, 0.205, 0.278, C(0x3c7778), { n: 8, l: L_PLAIN, rough: 0.1, emis: 0.13, jit: 0, r: [HPI, 0, 0] });
  S.box(0.05, 0.2, 0.085, 0, -0.11, -0.19, amber, { l: L_PLAIN, rough: 0.42, r: [-0.13, 0, 0] });
  for (let i = 0; i < 4; i++) S.box(0.054, 0.006, 0.075, 0, -0.04 - i * 0.04, -0.19, dark, { l: L_METAL, rough: 0.5 });
  S.box(0.035, 0.17, 0.05, 0, -0.035, 0.37, polymer, { l: L_LEATHER, rough: 0.65, r: [0.13, 0, 0] });
  S.cyl(0.014, 0.34, 0, 0.1, 0.6, metal, { n: 7, l: L_METAL, rough: 0.32, r: [HPI, 0, 0] });
  S.cyl(0.023, 0.055, 0, 0.1, 0.78, dark, { n: 7, l: L_METAL, r: [HPI, 0, 0] });
  vmHand(S, 0, -0.02, 0.015);
  vmHand(S, 0.018, -0.085, 0.36, 0, true);
}
function buildScoutModel(S) {
  const { metal } = gunBase(S, C(0x71634b));
  const stock = C(0x9b8966), edge = C(0x6c7376), rubber = C(0x30322d);
  S.box(0.06, 0.065, 0.46, 0, 0.06, 0.25, stock, { l: L_LEATHER, rough: 0.62 });
  S.cyl(0.025, 0.31, 0, 0.1, 0.08, edge, { n: 8, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
  for (const y of [-0.035, 0.05]) S.box(0.045, 0.025, 0.26, 0, y, -0.25, stock, { l: L_LEATHER, rough: 0.6 });
  S.box(0.055, 0.15, 0.04, 0, 0.005, -0.39, rubber, { l: L_LEATHER, rough: 0.85 });
  S.box(0.05, 0.03, 0.12, 0, 0.08, -0.26, stock, { l: L_LEATHER, rough: 0.65 });
  S.box(0.04, 0.1, 0.085, 0, -0.07, 0.12, rubber, { l: L_METAL, rough: 0.6 });
  S.cyl(0.012, 0.65, 0, 0.1, 0.69, metal, { n: 7, l: L_METAL, rough: 0.27, r: [HPI, 0, 0] });
  S.cyl(0.02, 0.05, 0, 0.1, 1.02, edge, { n: 7, l: L_METAL, r: [HPI, 0, 0] });
  // 前置短镜、细枪管与中空枪托区别于重型 AWM。
  for (const z of [0.21, 0.38]) S.box(0.03, 0.06, 0.035, 0, 0.145, z, metal, { l: L_METAL });
  S.cyl(0.035, 0.29, 0, 0.19, 0.295, rubber, { n: 8, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
  for (const z of [0.14, 0.45]) S.cyl(0.044, 0.035, 0, 0.19, z, edge, { n: 8, l: L_METAL, r: [HPI, 0, 0] });
  S.cyl(0.034, 0.008, 0, 0.19, 0.472, C(0x34708a), { n: 8, l: L_PLAIN, rough: 0.1, emis: 0.12, jit: 0, r: [HPI, 0, 0] });
  S.cyl(0.008, 0.075, 0.05, 0.085, 0.03, edge, { n: 6, l: L_METAL, r: [0, 0, HPI] });
  S.sph(0.018, 0.086, 0.085, 0.03, rubber, { w: 6, h: 4, l: L_METAL });
  vmHand(S, 0, -0.02, 0.015);
  vmHand(S, 0.018, -0.045, 0.4, 0, true);
}
function buildViewModels() {
  const M = WEAPON.models;
  for (const k in M) { if (M[k]) { R.cam.remove(M[k]); M[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); } }
  WEAPON.models = {}; WEAPON.muzzles = {}; WEAPON.parts = {};
  const mk = (id, build, muzzle, extra = {}) => {
    const S = new Soup(); build(S);
    const mesh = new THREE.Mesh(S.build(), MAT.world);
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    const g = new THREE.Group(); g.add(mesh);
    const mz = new THREE.Object3D(); mz.position.set(muzzle[0], muzzle[1], muzzle[2]); g.add(mz);
    g.visible = false; R.cam.add(g);
    WEAPON.models[id] = g; WEAPON.muzzles[id] = mz; WEAPON.muzzle = mz;
    return g;
  };
  mk('knife', S => {
    S.box(0.09, 0.045, 0.1, 0, 0.02, 0.03, VMC.grip, { l: L_LEATHER, uvs: 1.8 });
    S.box(0.1, 0.02, 0.02, 0, 0.05, 0.09, C(0x2a2b26), { l: L_METAL });
    S.box(0.03, 0.012, 0.24, 0, 0.075, 0.22, C(0xb8bcc0), { l: L_METAL, rough: 0.25 });
    S.tri([-0.015, 0.081, 0.34], [0.015, 0.081, 0.34], [0, 0.081, 0.42], C(0xd0d4d6), L_METAL, 0.25);
    S.tri([-0.015, 0.069, 0.34], [0, 0.069, 0.42], [0.015, 0.069, 0.34], C(0x9aa0a6), L_METAL, 0.35);
    for (let i = 0; i < 6; i++) S.box(0.07, 0.005, 0.02, 0, 0.025, -0.01 + i * 0.025, C(0x14140f), { l: L_LEATHER, jit: 0 });
    vmHand(S, 0.005, -0.02, 0.01, 0);
  }, [0, 0.08, 0.45]);
  mk('pistol', S => {
    const { body, body2, metal } = gunBase(S);
    S.box(0.05, 0.055, 0.24, 0, 0.073, 0.1, body2, { l: L_METAL, rough: 0.32, emis: 0.05 });
    S.box(0.048, 0.078, 0.06, 0, 0.03, -0.02, body, { l: L_METAL });
    S.cyl(0.012, 0.13, 0, 0.078, 0.25, metal, { n: 5, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
    S.box(0.03, 0.02, 0.03, 0, 0.102, 0.03, C(0x0b0d0e), { l: L_METAL, jit: 0 });
    S.box(0.008, 0.012, 0.008, 0, 0.12, 0.13, C(0x9aa0a4), { l: L_METAL, jit: 0 });
    S.box(0.008, 0.012, 0.008, 0, 0.12, 0.185, C(0x9aa0a4), { l: L_METAL, jit: 0 });
    S.box(0.05, 0.02, 0.16, 0, 0.045, 0.1, body2, { l: L_METAL, rough: 0.38 });
    // 套筒顶面高光、后部防滑纹、左侧空仓挂机与分解杆
    S.box(0.012, 0.005, 0.2, 0, 0.104, 0.1, C(0x9aa2a8), { l: L_METAL, rough: 0.18, jit: 0 });
    for (let i = 0; i < 5; i++) S.box(0.052, 0.03, 0.006, 0, 0.072, 0.005 + i * 0.012, C(0x2a2d30), { l: L_METAL, rough: 0.5, jit: 0 });
    S.box(0.006, 0.012, 0.05, -0.028, 0.058, 0.06, C(0x767c82), { l: L_METAL, rough: 0.3, jit: 0 });
    S.box(0.006, 0.014, 0.014, -0.028, 0.04, 0.01, C(0x6a7076), { l: L_METAL, rough: 0.32, jit: 0 });
    // 扳机护圈
    S.box(0.02, 0.01, 0.09, 0, -0.002, 0.06, body, { l: L_METAL, rough: 0.5 });
    S.box(0.02, 0.04, 0.01, 0, 0.015, 0.015, body, { l: L_METAL, rough: 0.5 });
    S.box(0.02, 0.04, 0.01, 0, 0.015, 0.105, body, { l: L_METAL, rough: 0.5 });
    S.box(0.01, 0.03, 0.012, 0, 0.018, 0.045, metal, { l: L_METAL, rough: 0.4, r: [0.3, 0, 0] });
    vmHand(S, 0.0, -0.02, 0.015, 0);
    S.box(0.1, 0.06, 0.12, 0.02, -0.055, 0.06, VMC.grip, { l: L_LEATHER, rough: 0.8 });
    vmHand(S, 0.02, -0.06, 0.07, 0, true);
    // 握把防滑纹与弹匣底板
    for (let i = 0; i < 3; i++) S.box(0.05, 0.007, 0.055, 0, -0.04 - i * 0.028, -0.026 + i * 0.006, C(0x232420), { l: L_LEATHER, rough: 0.85, jit: 0, r: [0.22, 0, 0] });
    S.box(0.052, 0.012, 0.065, 0, -0.115, -0.012, C(0x1e1f1b), { l: L_METAL, rough: 0.6 });
  }, [0, 0.08, 0.33]);
  mk('deagle', S => {
    const { body, body2, metal } = gunBase(S, C(0x26241f));
    S.box(0.058, 0.075, 0.28, 0, 0.08, 0.11, body2, { l: L_METAL, rough: 0.3 });
    S.box(0.06, 0.02, 0.09, 0, 0.115, 0.24, metal, { l: L_METAL, rough: 0.3 });
    S.cyl(0.017, 0.11, 0, 0.085, 0.31, metal, { n: 6, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
    S.box(0.012, 0.03, 0.02, 0, 0.13, 0.3, C(0x9a7a3a), { l: L_PLAIN, rough: 0.4, jit: 0 });
    vmHand(S, 0.0, -0.02, 0.015, 0);
    vmHand(S, 0.025, -0.07, 0.08, 0, true);
  }, [0, 0.085, 0.37]);
  const rifleBuild = (wood) => S => {
    const { body, body2, metal, furn } = gunBase(S, VMC.grip);
    const fu = wood ? C(0x5a4328) : furn;
    S.box(0.05, 0.07, 0.42, 0, 0.07, 0.36, wood ? fu : body2, { l: wood ? L_WOOD : L_METAL, rough: 0.5, uvs: 1.4 });
    S.box(0.045, 0.045, 0.2, 0, 0.045, 0.33, metal, { l: L_METAL, rough: 0.4 });
    S.cyl(0.015, 0.34, 0, 0.075, 0.7, metal, { n: 6, l: L_METAL, rough: 0.32, r: [HPI, 0, 0] });
    S.cyl(0.024, 0.1, 0, 0.075, 0.82, C(0x474d53), { n: 6, l: L_METAL, rough: 0.35, emis: 0.05, r: [HPI, 0, 0] });
    // 顶部导轨高光与准星
    S.box(0.026, 0.006, 0.34, 0, 0.108, 0.39, C(0x8a9096), { l: L_METAL, rough: 0.22, emis: 0.06, jit: 0 });
    S.box(0.008, 0.026, 0.008, 0, 0.1, 0.6, C(0x9aa0a4), { l: L_METAL, rough: 0.3, jit: 0 });
    S.box(0.05, 0.02, 0.2, 0, 0.108, 0.38, wood ? fu : body, { l: wood ? L_WOOD : L_METAL, rough: 0.5 });
    S.box(0.05, 0.16, 0.07, 0, -0.015, 0.17, wood ? fu : VMC.grip, { l: wood ? L_WOOD : L_LEATHER, rough: 0.65, r: [-0.15, 0, 0] });
    // 弯弹匣
    const mag = wood ? C(0x3a2c1c) : C(0x24262a);
    for (let i = 0; i < 3; i++) S.box(0.04, 0.09, 0.07, 0, -0.09 - i * 0.055, 0.14 + i * 0.045, mag, { l: L_METAL, rough: 0.6, r: [-0.15 - i * 0.18, 0, 0] });
    // 枪托
    S.box(0.045, 0.09, 0.24, 0, 0.03, -0.24, wood ? fu : body, { l: wood ? L_WOOD : L_METAL, rough: 0.55 });
    S.box(0.05, 0.15, 0.05, 0, 0.0, -0.33, wood ? fu : VMC.grip, { l: wood ? L_WOOD : L_LEATHER, rough: 0.7 });
    // 瞄具
    S.box(0.03, 0.035, 0.13, 0, 0.135, 0.19, metal, { l: L_METAL, rough: 0.3 });
    S.box(0.01, 0.02, 0.01, 0, 0.165, 0.2, C(0x9a5a3a), { l: L_PLAIN, emis: 0.4, jit: 0 });
    // 护木与手
    vmHand(S, 0.0, -0.015, 0.015, 0);
    vmHand(S, 0.018, -0.055, 0.4, 0, true);
    S.box(0.115, 0.06, 0.18, 0.02, -0.075, 0.31, VMC.sleeve, { l: L_CLOTH, r: [0.35, 0.2, 0] });
  };
  mk('m4', rifleBuild(false), [0, 0.075, 0.9]);
  mk('ak', rifleBuild(true), [0, 0.075, 0.9]);
  mk('mp5', buildMP5Model, [0, 0.075, 0.612]);
  mk('famas', buildFamasModel, [0, 0.075, 0.755]);
  mk('aug', buildAUGModel, [0, 0.1, 0.815]);
  mk('scout', buildScoutModel, [0, 0.1, 1.055]);
  mk('awm', S => {
    const { body, body2, metal } = gunBase(S, C(0x2b3228));
    const stock = C(0x3a4234);
    S.box(0.055, 0.08, 0.5, 0, 0.06, 0.3, body2, { l: L_METAL, rough: 0.42 });
    S.box(0.06, 0.1, 0.36, 0, 0.03, -0.22, stock, { l: L_WOOD, rough: 0.6, uvs: 1.3 });
    S.box(0.05, 0.16, 0.05, 0, -0.04, -0.4, stock, { l: L_WOOD, rough: 0.65 });
    S.cyl(0.016, 0.7, 0, 0.075, 0.74, metal, { n: 6, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
    S.cyl(0.028, 0.14, 0, 0.075, 1.05, metal, { n: 6, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
    // 瞄准镜
    S.cyl(0.05, 0.34, 0, 0.175, 0.16, C(0x14181a), { n: 8, l: L_METAL, rough: 0.35, r: [HPI, 0, 0] });
    S.cyl(0.063, 0.06, 0, 0.175, 0.33, metal, { n: 8, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
    S.cyl(0.058, 0.05, 0, 0.175, -0.01, metal, { n: 8, l: L_METAL, rough: 0.3, r: [HPI, 0, 0] });
    S.cyl(0.045, 0.02, 0, 0.175, 0.36, C(0x2a5a70), { n: 8, l: L_PLAIN, rough: 0.1, emis: 0.1, jit: 0 });
    S.box(0.02, 0.06, 0.08, 0.035, 0.13, 0.08, metal, { l: L_METAL });
    S.box(0.04, 0.02, 0.12, 0, 0.12, 0.08, metal, { l: L_METAL });
    S.box(0.04, 0.2, 0.08, 0, -0.02, 0.12, C(0x25281f), { l: L_CLOTH, rough: 0.8 });
    // 两脚架
    for (const s of [-1, 1]) S.box(0.012, 0.26, 0.012, s * 0.04, -0.08, 0.7, metal, { l: L_METAL, rough: 0.4, r: [0, 0, s * 0.35] });
    vmHand(S, 0.0, -0.02, 0.0, 0);
    vmHand(S, 0.018, -0.06, 0.42, 0, true);
  }, [0, 0.075, 1.14]);
  mk('frag', S => {
    S.sph(0.055, 0, 0.03, 0, C(0x39422c), { w: 8, h: 6, l: L_METAL, rough: 0.65, sc: [1, 1.15, 1] });
    for (let i = 0; i < 3; i++) S.box(0.115, 0.012, 0.115, 0, 0.005 + i * 0.026, 0, C(0x272e20), { l: L_METAL, rough: 0.65, r: [0, i * 0.7, 0] });
    S.box(0.03, 0.03, 0.02, 0, 0.1, 0, C(0x2b2e30), { l: L_METAL });
    S.box(0.018, 0.07, 0.015, 0.035, 0.06, 0, C(0x555a52), { l: L_METAL, rough: 0.4 });
    vmHand(S, 0, -0.02, 0.02, 0, true);
  }, [0, 0.05, 0.2]);
  buildModernViewModels();
}
