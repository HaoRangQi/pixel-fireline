// ─────────────────────────────────────────────────────────────
// 30-world.js — 当前地图状态、场景生命周期、环境与导航图
// ─────────────────────────────────────────────────────────────

const MAP = {
  ...MAPS.harbor, descriptor: MAPS.harbor,
  colliders: [], navNodes: [], navEdges: [], group: null, chunks: [], lampGlows: [],
  sea: null, quay: null, backdrop: null, puddles: null,
  ownedMaterials: new Set(), portals: [], assets: [], walkSurfaces: [], verticalRoutes: [],
};

function clearWorld() {
  if (typeof clearBattleEnvironment === 'function') clearBattleEnvironment();
  if (MAP.group) {
    MAP.group.traverse(node => { if (node.isMesh) node.geometry.dispose(); });
    MAP.group.removeFromParent();
  }
  if (LT.skyMat) LT.skyMat.dispose();
  if (MAP.sea) MAP.sea.material.dispose();
  for (const material of MAP.ownedMaterials) material.dispose();
  MAP.ownedMaterials.clear();
  LT.sky = null; LT.skyMat = null;
  for (const l of LT.pool) l.intensity = 0;
  for (const f of LT.flashes) { f.l.intensity = 0; f.t = 1; }
  LT.bomb.intensity = 0;
  MAP.colliders = []; MAP.navNodes = []; MAP.navEdges = []; MAP.navAdj = [];
  MAP.chunks = []; MAP.lampGlows = [];
  MAP.portals = []; MAP.assets = [];
  MAP.walkSurfaces = []; MAP.verticalRoutes = [];
  MAP.sea = MAP.quay = MAP.backdrop = MAP.puddles = null;
}

function initWorld(mapId = SETTINGS.mapId) {
  clearWorld();
  const descriptor = MAPS[mapId] || MAPS.harbor;
  Object.assign(MAP, descriptor, { descriptor });
  MAP.group = new THREE.Group();
  MAP.group.name = 'fireline-map-' + MAP.id; MAP.group.userData.mapId = MAP.id;
  R.scene.add(MAP.group);
  applyMapTheme(descriptor.theme);
  buildSky();
  if (MAP.environment === 'harbor') { buildSea(); buildQuay(); }
  buildStaticMap();
  descriptor.backdrop();
  buildNav();
  if (typeof applyBattleEnvironment === 'function') applyBattleEnvironment(SETTINGS);
}

// Only authored floors can support actors; roofs/props do not become climbable by accident.
function groundHeightAt(x, z, maxY = Infinity, radius = 0) {
  let y = 0;
  for (const s of MAP.walkSurfaces) {
    if (s.y > maxY + .001 || s.y <= y) continue;
    const dx = Math.max(s.x0 - x, 0, x - s.x1), dz = Math.max(s.z0 - z, 0, z - s.z1);
    if (dx * dx + dz * dz <= radius * radius + 1e-8) y = s.y;
  }
  return y;
}
function worldBodyBlocked(x, z, radius, y = 0, height = 1.75, colliders = MAP.colliders) {
  if (Math.abs(x) + radius > MAP.wallIn || Math.abs(z) + radius > MAP.wallIn) return true;
  for (const c of colliders) {
    if (c.y1 <= y + .05 || c.y0 >= y + height) continue;
    if (circleBox(x, z, radius, c).hit) return true;
  }
  return false;
}
function walkHeightAt(x, z, fromY, radius = .29) {
  const y = groundHeightAt(x, z, fromY + GAME.stepUp, radius);
  return Math.abs(y - fromY) <= GAME.stepUp + .01 && !worldBodyBlocked(x, z, radius, y) ? y : null;
}

// ── 海面 ─────────────────────────────────────────────────────
function buildSea() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: SH.uTime, uDeep: { value: new THREE.Color(...C(0x111b22)) }, uSky: { value: new THREE.Color(...C(0x5a4a4a)) },
      uSun: { value: new THREE.Color(...C(0xffb070)) }, uSunDir: { value: LT.sunDir.clone() },
      uFog: { value: new THREE.Color(...C(THEME.fogColor)) }, uFogD: { value: THEME.fogDensity },
      uCam: { value: new THREE.Vector3() },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `precision highp float;
varying vec3 vW;
uniform float uTime; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uSun; uniform vec3 uSunDir; uniform vec3 uFog; uniform float uFogD; uniform vec3 uCam;
float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vW.xz * 0.22;
  float w = n(p * 1.3 + vec2(uTime * 0.05, uTime * 0.02)) * 0.6 + n(p * 3.1 - vec2(uTime * 0.03, uTime * 0.06)) * 0.4;
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
  vec3 col = mix(uDeep, uSky, 0.28 + fres * 0.5 + w * 0.08);
  float glint = smoothstep(0.66, 0.75, n(vec2(vW.x * 0.09, vW.z * 0.35 + uTime * 0.05)) * 0.6 + n(vW.xz * 0.4 + uTime * 0.12) * 0.4);
  float sunA = pow(max(dot(normalize(vec3(V.x, 0.14, V.z)), uSunDir), 0.0), 8.0);
  col += uSun * glint * sunA * 0.5;
  col += uSun * smoothstep(0.86, 0.95, w) * 0.05;
  float d = length(uCam - vW);
  col = mix(col, uFog, clamp(1.0 - exp(-uFogD * uFogD * d * d), 0.0, 0.94));
  gl_FragColor = vec4(col, 1.0);
}`,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-HPI), mat);
  mesh.position.y = -1.32; mesh.renderOrder = -10;
  MAP.group.add(mesh);
  MAP.sea = mesh;
}

// ── 码头甲板外壁（漂浮沙盘的切面） ─────────────────────────────
function buildQuay() {
  const S = new Soup();
  const H = MAP.half + 0.8;
  const bands = [[-1.4, -1.1, 0.55], [-1.1, -0.75, 0.72], [-0.75, -0.4, 0.62], [-0.4, 0, 0.82]];
  const w = MAP.half * 2 + 1.6, d = 0.22;
  for (const side of [[0, -H, 1, 0], [0, H, 1, 0], [-H, 0, 0, 1], [H, 0, 0, 1]]) {
    const [cx, cz, ax, az] = side;
    for (let b = 0; b < bands.length; b++) {
      const [y0, y1, k] = bands[b];
      const col = mulC(b === 0 ? COL.concreteD : COL.concrete, k);
      if (ax) S.box(w, y1 - y0, d, cx, (y0 + y1) / 2, cz + (cz > 0 ? d / 2 : -d / 2), col, { l: L_CONCRETE, uvs: 0.32 });
      else S.box(d, y1 - y0, w, cx + (cx > 0 ? d / 2 : -d / 2), (y0 + y1) / 2, cz, col, { l: L_CONCRETE, uvs: 0.32 });
    }
    // 底部锈水痕
    const wet = mulC(COL.rustD, 0.7);
    if (ax) S.box(w, 0.5, 0.25, cx, -1.05, cz + (cz > 0 ? 0.18 : -0.18), wet, { l: L_RUST, uvs: 0.3, jit: 0.05 });
    else S.box(0.25, 0.5, w, cx + (cx > 0 ? 0.18 : -0.18), -1.05, cz, wet, { l: L_RUST, uvs: 0.3, jit: 0.05 });
  }
  // 系缆桩
  for (let i = -3; i <= 3; i++) {
    for (const [x, z] of [[MAP.half + 0.35, i * 6.5], [-MAP.half - 0.35, i * 6.5], [i * 6.5, MAP.half + 0.35], [i * 6.5, -MAP.half - 0.35]]) {
      S.cyl(0.16, 0.55, x, 0.1, z, COL.iron, { n: 8, l: L_METAL, rough: 0.55 });
      S.cyl(0.23, 0.08, x, 0.38, z, COL.rustD, { n: 8, l: L_RUST, rough: 0.8 });
    }
  }
  const mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = true; mesh.receiveShadow = true;
  MAP.group.add(mesh); MAP.quay = mesh;
}

// ── 远景：龙门吊、货轮、油罐、城市剪影 ─────────────────────────
function buildBackdrop() {
  const S = new Soup();
  const dark = C(0x1a2230), dark2 = C(0x232c3a), dark3 = C(0x141a24);
  const win = C(0xffc98a), winC = C(0x9fd0e0), beacon = C(0xff5a3a);
  // 城市楼群
  const rng = makeRng(9917);
  for (let i = 0; i < 34; i++) {
    const a = rng() * TAU, rad = 105 + rng() * 70;
    const x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    const w = 8 + rng() * 16, d = 8 + rng() * 16, h = 8 + rng() * 34;
    const c = mixC(dark, dark2, rng());
    S.box(w, h, d, x, h / 2 - 1.2, z, c, { jit: 0.03, uvs: 0.08 });
    // 稀疏窗灯，朝向地图的一面
    const nx = -Math.sign(x) || 1, nz = -Math.sign(z) || 1;
    for (let k = 0; k < 9; k++) {
      if (rng() > 0.55) continue;
      const wy = 2.5 + rng() * (h - 5), wx = (rng() - 0.5) * w * 0.7;
      const side = rng() < 0.5;
      const px = side ? x + wx : x + nx * (w / 2 + 0.05);
      const pz = side ? z + nz * (d / 2 + 0.05) : z + wx * d / w;
      const cw = 0.7 + rng() * 0.6, ch = 0.5 + rng() * 0.5;
      S.box(side ? cw : 0.06, ch, side ? 0.06 : cw, px, wy, pz, rng() < 0.75 ? win : winC, { jit: 0.05, emis: 0, uvs: 0.2 });
    }
  }
  // 龙门吊（北侧集装箱码头）
  for (let i = 0; i < 3; i++) {
    const x = -46 + i * 46, z = -78 - i * 6, h = 30 + i * 3;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.box(0.9, h, 0.9, x + sx * 7, h / 2 - 1.2, z + sz * 4, dark2, { jit: 0, uvs: 0.2 });
      S.box(2.2, 0.8, 2.2, x + sx * 7, h - 1.2, z + sz * 4, dark3, { jit: 0, uvs: 0.2 });
    }
    S.box(17, 1.4, 1.2, x, h - 1.8, z, dark2, { jit: 0, uvs: 0.2 });
    S.box(30, 1.0, 1.0, x + 12, h - 3.2, z, dark3, { jit: 0, uvs: 0.2 });
    S.box(2.2, 3.0, 2.4, x - 8, h - 6, z, dark2, { jit: 0, uvs: 0.2 });
    S.box(0.5, 0.5, 0.5, x + 26, h - 3.2, z, beacon, { jit: 0, uvs: 1 });
  }
  // 货轮（西侧）
  S.box(58, 9, 15, -92, 3.2, 22, dark2, { jit: 0.02, uvs: 0.08 });
  S.box(9, 7, 12, -114, 9.5, 22, dark, { jit: 0.02, uvs: 0.1 });
  S.box(4, 10, 4, -114, 16, 22, dark3, { jit: 0, uvs: 0.1 });
  for (let i = 0; i < 14; i++) {
    S.box(3.6, 2.0, 4.2, -110 + (i % 7) * 4.2, 9.2 + Math.floor(i / 7) * 2.2, 18 + (i % 3) * 1.2, mixC(COL.red, dark2, 0.5), { jit: 0.05, uvs: 0.2 });
  }
  for (let i = 0; i < 7; i++) S.box(0.4, 0.3, 0.3, -118 + i * 4.4, 6.2, 14.5, win, { jit: 0.05, uvs: 0.4 });
  // 东侧油罐与烟囱
  for (let i = 0; i < 4; i++) {
    const x = 86 + i * 13, z = -6 + (i % 2) * 16;
    S.cyl(7, 11, x, 4.3, z, dark2, { n: 12, l: L_PLAIN, uvs: 0.09, jit: 0.03 });
    S.add(gDome(12, 4), { s: [7, 2.2, 7], p: [x, 9.8, z], c: dark, uvs: 0.09 });
    S.cyl(7.2, 0.5, x, 9.2, z, dark3, { n: 12, l: L_PLAIN, uvs: 0.09 });
  }
  S.cyl(2.2, 44, 54, 20, -54, dark3, { n: 10, rt: 0.7, uvs: 0.1 });
  S.cyl(2.8, 3, 54, 41, -54, dark, { n: 10, uvs: 0.1 });
  S.box(0.4, 0.4, 0.4, 54, 43.4, -54, beacon, { jit: 0, uvs: 1 });
  // 灯塔（西北远角）
  S.cyl(3.2, 24, -74, 10, -96, dark2, { n: 10, rt: 0.7, uvs: 0.08 });
  S.cyl(2.4, 2.6, -74, 23.4, -96, dark3, { n: 10, uvs: 0.2 });
  S.cyl(2.0, 2.0, -74, 23.4, -96, C(0xffd9a0), { n: 10, emis: 0, uvs: 0.4, jit: 0 });
  S.add(gDome(10, 4), { s: [2.6, 1.2, 2.6], p: [-74, 24.4, -96], c: dark3, uvs: 0.2 });
  // 近处防波堤
  for (let i = 0; i < 22; i++) {
    const x = -60 + i * 6, z = 62 + Math.sin(i * 0.7) * 3;
    S.rock(2.4 + (i % 3) * 0.5, x, -0.6, z, mixC(COL.stoneD, COL.concreteD, 0.4), { sq: 0.5, uvs: 0.2 });
  }
  const mesh = new THREE.Mesh(S.build(), MAT.backdrop);
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  MAP.group.add(mesh); MAP.backdrop = mesh;
}

function buildInlandBackdrop() {
  const S = new Soup(), desert = MAP.environment === 'desert', rng = makeRng(desert ? 1819 : 4317);
  const ground = C(desert ? 0x9e8765 : 0x303c43), dark = C(desert ? 0x9e8569 : 0x253747);
  S.box(420, 0.3, 420, 0, -0.35, 0, ground, { l: L_DIRT, uvs: 0.1 });
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU, radius = 55 + rng() * 60;
    const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
    const w = 6 + rng() * 12, d = 6 + rng() * 10, h = 5 + rng() * 13;
    const c = mulC(dark, 0.7 + rng() * 0.5);
    S.box(w, h, d, x, h / 2, z, c, { l: desert ? L_MASON : L_RUST, uvs: 0.12 });
    S.box(w + 0.4, 0.35, d + 0.4, x, h, z, mulC(c, 0.7), { l: L_CONCRETE, uvs: 0.2 });
    if (desert && i % 5 === 0) S.add(gDome(12, 5), { s: [w * 0.4, w * 0.35, w * 0.4], p: [x, h + 0.1, z], c: mulC(c, 1.05), l: L_MASON, uvs: 0.2 });
    if (!desert) {
      S.cyl(0.8, h * 1.8, x + w * 0.4, h * 0.9, z, mulC(c, 0.65), { n: 8, l: L_RUST, uvs: 0.12 });
      for (let k = 0; k < 3; k++) S.box(0.5, 0.5, 0.06, x - w / 3 + k * 2, h * 0.65, z + d / 2 + 0.05, C(0xd1a168), { l: L_PLAIN, jit: 0 });
    }
  }
  if (desert) {
    for (const [x, z] of [[-43, -42], [52, 34]]) {
      S.cyl(1.6, 24, x, 12, z, C(0xb3a084), { n: 8, l: L_MASON, uvs: 0.16 });
      S.cyl(2.2, 0.5, x, 20, z, C(0x77654f), { n: 8, l: L_MASON });
      S.add(gDome(8, 4), { s: [1.8, 2.4, 1.8], p: [x, 24, z], c: C(0xa18560), l: L_MASON });
    }
  } else {
    for (const x of [-40, 40]) {
      S.box(0.8, 24, 1.0, x, 12, -42, C(0x34495c), { l: L_METAL });
      S.box(74, 1.3, 1.3, 0, 23.5, -42, C(0x34495c), { l: L_METAL });
    }
  }
  const mesh = new THREE.Mesh(S.build(), MAT.backdrop);
  mesh.frustumCulled = false; MAP.group.add(mesh); MAP.backdrop = mesh;
}

// ── 导航 ─────────────────────────────────────────────────────
function navClear(ax, az, bx, bz, pad = 0.42, y0, y1 = 1.8) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), n = Math.max(2, Math.ceil(len / 0.12));
  const near = MAP.colliders.filter(c => Math.max(ax, bx) + pad > c.x0 && Math.min(ax, bx) - pad < c.x1 && Math.max(az, bz) + pad > c.z0 && Math.min(az, bz) - pad < c.z1);
  let y = y0 === undefined ? groundHeightAt(ax, az) : y0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = ax + dx * t, z = az + dz * t;
    const next = groundHeightAt(x, z, y + GAME.stepUp, pad);
    if (Math.abs(next - y) > GAME.stepUp + .01 || worldBodyBlocked(x, z, pad, next, y1, near)) return false;
    y = next;
  }
  if (Math.abs(y - groundHeightAt(bx, bz)) > GAME.stepUp + .01) return false;
  return true;
}

function buildNav() {
  const tactical = MAP.tactics;
  const points = [...MAP.navPoints, ...MAP.spawns.atk, ...MAP.spawns.def,
    [MAP.playerSpawn.x, MAP.playerSpawn.z], ...Object.values(MAP.sites).map(s => [s.x, s.z]),
    ...Object.values(tactical.defendPosts).flat(), ...Object.values(tactical.attackCover).flat(),
    ...Object.values(tactical.attackStage).flat(), ...tactical.attackLanes.flat(), ...MAP.verticalRoutes.flatMap(v => v.path)];
  const unique = new Map();
  for (const p of points) if (navClear(...p, ...p, 0.36)) unique.set(p.join(','), p);
  const P = [...unique.values()];
  MAP.navNodes = P.map((p, i) => ({ i, x: p[0], z: p[1], y: groundHeightAt(p[0], p[1]) }));
  const E = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j], d = Math.hypot(a[0] - b[0], a[1] - b[1], MAP.navNodes[i].y - MAP.navNodes[j].y);
    if (d <= 13.5 && navClear(...a, ...b, 0.36)) E.push([i, j, d]);
  }
  MAP.navEdges = E;
  MAP.navAdj = P.map(() => []);
  for (const [i, j, d] of E) { MAP.navAdj[i].push([j, d]); MAP.navAdj[j].push([i, d]); }
  const seen = new Uint8Array(P.length), q = [0]; seen[0] = 1;
  while (q.length) { const i = q.pop(); for (const [j] of MAP.navAdj[i]) if (!seen[j]) { seen[j] = 1; q.push(j); } }
  MAP.navOrphans = MAP.navNodes.filter(n => !seen[n.i]).map(n => n.i);
  MAP.navDead = MAP.navNodes.map(n => !seen[n.i]);
}

function navNearest(x, z, requireLOS = false) {
  let best = -1, bd = 1e9;
  for (const n of MAP.navNodes) {
    if (MAP.navDead && MAP.navDead[n.i]) continue;
    const d = dist2(x, z, n.x, n.z);
    if (d < bd && (!requireLOS || navClear(x, z, n.x, n.z, 0.3))) { bd = d; best = n.i; }
  }
  return best;
}

function navFindPath(sx, sz, tx, tz) {
  let a = navNearest(sx, sz, true), b = navNearest(tx, tz, true);
  // 目标/起点贴墙时 LOS 检查会全部失败；退化为纯距离最近点，避免整条路径为 null
  if (b < 0) b = navNearest(tx, tz, false);
  if (a < 0) a = navNearest(sx, sz, false);
  if (a < 0 || b < 0) return null;
  const N = MAP.navNodes.length, g = new Float32Array(N).fill(1e9), prev = new Int16Array(N).fill(-1), done = new Uint8Array(N);
  g[a] = 0; const open = [[0, a]];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, u] = open.splice(bi, 1)[0];
    if (done[u]) continue; done[u] = 1;
    if (u === b) break;
    for (const [v, d] of MAP.navAdj[u]) {
      if (done[v]) continue;
      const ng = g[u] + d;
      if (ng < g[v]) { g[v] = ng; prev[v] = u; open.push([ng + Math.hypot(MAP.navNodes[v].x - tx, MAP.navNodes[v].z - tz), v]); }
    }
  }
  if (prev[b] < 0 && b !== a) return null;
  const path = [];
  for (let v = b; v !== -1; v = prev[v]) { path.push(v); if (v === a) break; }
  path.reverse();
  return path.map(i => MAP.navNodes[i]);
}
