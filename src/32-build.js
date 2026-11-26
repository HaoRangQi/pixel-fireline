// ─────────────────────────────────────────────────────────────
// 32-build.js — 把灰港静态地图拼出来：地面、仓库、围墙、
// 集装箱阵、掩体、喷字、水面与灯光。所有静态几何合并进 chunk。
// ─────────────────────────────────────────────────────────────

const CHUNK = 8, NCH = 7;

function initChunks() {
  MAP.chunks = [];
  for (let j = 0; j < NCH; j++) for (let i = 0; i < NCH; i++) {
    MAP.chunks.push({ i, j, x0: -MAP.half + i * CHUNK, z0: -MAP.half + j * CHUNK, soup: new Soup(), water: null });
  }
}
function chunkAt(x, z) {
  const i = clamp(Math.floor((x + MAP.half) / CHUNK), 0, NCH - 1), j = clamp(Math.floor((z + MAP.half) / CHUNK), 0, NCH - 1);
  return MAP.chunks[j * NCH + i];
}
function cs(x, z) { return chunkAt(x, z).soup; }

const PROP_META = {
  container: { w: 6.06, d: 2.44, h: 2.6 },
  crate: { w: 1.3, d: 1.3, h: 1.3 },
  drum: { w: 0.68, d: 0.68, h: 0.92 },
  barrier: { w: 3.2, d: 0.62, h: 1.05 },
  sandbags: { w: 3.0, d: 0.62, h: 0.9 },
  lamp: { w: 0.28, d: 0.28, h: 4.85 },
  forklift: { w: 2.65, d: 1.35, h: 2.3 },
  trailer: { w: 8.0, d: 2.6, h: 3.6 },
  tires: { w: 1.2, d: 1.2, h: 1.15 },
  pallet: { w: 1.2, d: 1.1, h: 0.2, col: false },
  dumpster: { w: 2.05, d: 1.15, h: 1.35 },
  fence: { w: 3.2, d: 0.12, h: 2.2 },
};

function addColliderBox(x0, x1, z0, z1, y0, y1, tag) {
  MAP.colliders.push({ x0, x1, z0, z1, y0, y1, tag: tag || '' });
}

// 放置一个物件：旋转、合并、AABB 碰撞体
function addProp(kind, x, z, o = {}) {
  const meta = PROP_META[kind]; if (!meta) return null;
  const ry = o.ry || 0, y = o.y || 0;
  const S = new Soup();
  PROP[kind](S, o);
  chunkAt(x, z).soup.merge(S, { p: [x, y, z], ry });
  if ((o.col !== false && meta.col !== false)) {
    let w = o.len || meta.w, d = o.d || meta.d, h = (o.hs || meta.h);
    if (kind === 'crate') { const s = o.size || 1.3; w = d = s; h = s; }
    const ca = Math.abs(Math.cos(ry)), sa = Math.abs(Math.sin(ry));
    const ew = (w * ca + d * sa) / 2, ed = (w * sa + d * ca) / 2;
    addColliderBox(x - ew, x + ew, z - ed, z + ed, y, y + h, kind);
  }
  return { x, z, w: meta.w, d: meta.d };
}

function addBuilding(x0, x1, z0, z1, h, wallC, roofC, tag, layer = L_RUST) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const S = cs(cx, cz);
  S.box(w, h, d, cx, h / 2, cz, wallC, { l: layer, uvs: 0.45, rough: 0.8, jit: 0.02 });
  // 檐口与屋顶
  S.box(w + 0.25, 0.28, d + 0.25, cx, h + 0.02, cz, roofC, { l: L_METAL, rough: 0.6 });
  S.box(w - 0.5, 0.1, d - 0.5, cx, h + 0.19, cz, mulC(roofC, 0.7), { l: L_CONCRETE, uvs: 0.6 });
  addColliderBox(x0, x1, z0, z1, 0, h, tag || 'building');
  return { cx, cz, w, d, h };
}

function wallSign(text, x, y, z, size, color, plane, o = {}) {
  const S = cs(x, z);
  if (o.bg) {
    const w = stencilWidth(text, size) + size * 2, h = size * 9;
    // 背景板随平面朝向
    if (plane === 'x+' || plane === 'x-') S.box(0.04, h, w, x - (plane === 'x+' ? 0.03 : -0.03), y + h / 2 - size, z, o.bg, { l: o.bgL || L_METAL, rough: 0.8 });
    else S.box(w, h, 0.04, x, y + h / 2 - size, z - (plane === 'z+' ? 0.03 : -0.03), o.bg, { l: o.bgL || L_METAL, rough: 0.8 });
  }
  stencil(S, text, x, y, z, size, color, plane, { uvs: o.uvs === undefined ? 0.7 : o.uvs, rough: o.rough === undefined ? 0.9 : o.rough });
}

// ── 仓库 / 办公房 / 棚屋的立面细节 ────────────────────────────
function warehouseFace(side, x, z0, z1, h, c) {
  // side: +1 朝东（A 仓的 +X 面），-1 朝西（B 仓的 -X 面）
  const xn = x + side * 0.03, cz = (z0 + z1) / 2, len = z1 - z0;
  const S = cs(x, cz);
  const blue = c;
  // 竖向墙板
  for (let z = z0 + 0.6; z < z1; z += 1.2) S.box(0.08, h - 0.4, 0.16, x + side * 0.06, (h - 0.4) / 2 + 0.2, z, mulC(blue, 0.92 + soupRng() * 0.12), { l: L_RUST, uvs: 0.4, rough: 0.8 });
  // 檐下阴影带
  S.box(0.1, 0.35, len, x + side * 0.08, h - 0.4, cz, mulC(blue, 0.55), { l: L_METAL, rough: 0.6 });
  // 高窗
  for (let z = z0 + 2; z < z1 - 1; z += 2.4) {
    S.box(0.06, 0.75, 1.3, x + side * 0.1, h - 1.15, z, COL.glass, { l: L_PLAIN, rough: 0.2, jit: 0.02 });
    S.box(0.08, 0.06, 1.36, x + side * 0.11, h - 0.76, z, mulC(blue, 0.6), { l: L_METAL });
  }
  // 卷帘门
  const dz = cz - 0.4;
  S.box(0.1, 3.6, 4.2, x + side * 0.12, 1.8, dz, mulC(blue, 0.5), { l: L_RUST, uvs: 0.5, rough: 0.7 });
  for (let k = 0; k < 12; k++) S.box(0.05, 0.07, 4.1, x + side * 0.18, 0.18 + k * 0.3, dz, mulC(blue, 0.32), { l: L_METAL, rough: 0.6 });
  S.box(0.16, 0.22, 4.5, x + side * 0.2, 3.72, dz, COL.steelD, { l: L_METAL, rough: 0.5 });
  // 门框警示条
  for (let k = 0; k < 8; k++) S.box(0.04, 0.16, 0.34, x + side * 0.23, 0.22 + k * 0.42, dz - 2.12, k % 2 ? COL.hazard : COL.hazardD, { l: L_PLAIN });
  for (let k = 0; k < 8; k++) S.box(0.04, 0.16, 0.34, x + side * 0.23, 0.22 + k * 0.42, dz + 2.12, k % 2 ? COL.hazard : COL.hazardD, { l: L_PLAIN });
  // 屋顶通风机与检修梯
  S.box(1.4, 0.8, 1.1, x + side * 1.2, h + 0.6, cz + 2.6, mulC(blue, 0.45), { l: L_METAL, rough: 0.6 });
  S.cyl(0.32, 0.6, x + side * 1.2, h + 1.2, cz + 2.6, COL.steelD, { n: 8, l: L_METAL, rough: 0.5 });
  for (let yy = 0.5; yy < h - 0.3; yy += 0.45) S.box(0.05, 0.05, 0.6, x + side * 0.35, yy, z1 - 0.8, COL.steelD, { l: L_METAL, rough: 0.5 });
  for (const zz of [z1 - 1.05, z1 - 0.55]) S.box(0.05, h - 0.3, 0.05, x + side * 0.35, (h - 0.3) / 2, zz, COL.steelD, { l: L_METAL, rough: 0.5 });
}

// ── 主构建 ───────────────────────────────────────────────────
function buildStaticMap() {
  initChunks();
  MAP.descriptor.build();
  if (typeof buildVerticalRoutes === 'function') buildVerticalRoutes();
  finalizeStatic();
}

function buildHarborMap() {
  buildGround();
  buildWalls();
  buildWarehouses();
  buildOffices();
  buildContainerYard();
  buildMid();
  buildSites();
  buildSpawnAreas();
  buildLamps();
  buildDetails();
  buildPuddles();
}

function buildGround() {
  for (const ch of MAP.chunks) {
    const S = ch.soup, x0 = ch.x0, z0 = ch.z0, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    const tone = 0.86 + h2(ch.i, ch.j, 5) * 0.16;
    groundQuad(S, x0, z0, x1, z1, 0, mulC(COL.asphalt, tone), { uvs: 0.32, jit: 0.02 });
    // 沥青修补与混凝土块
    for (let k = 0; k < 3; k++) {
      const px = x0 + 0.6 + soupRng() * 6.6, pz = z0 + 0.6 + soupRng() * 6.6;
      const w = 1.2 + soupRng() * 2.6, d = 0.8 + soupRng() * 2.2;
      const c = soupRng() < 0.55 ? mulC(COL.asphalt, 0.72 + soupRng() * 0.2) : mulC(COL.concreteD, 0.7 + soupRng() * 0.2);
      groundQuad(S, px - w / 2, pz - d / 2, px + w / 2, pz + d / 2, 0.004, c, { uvs: 0.55, l: soupRng() < 0.5 ? L_CONCRETE : L_ASPHALT, jit: 0.06 });
    }
    // 裂缝
    for (let k = 0; k < 2; k++) {
      const px = x0 + soupRng() * 8, pz = z0 + soupRng() * 8;
      paintLine(S, px, pz, px + (soupRng() - 0.5) * 3, pz + (soupRng() - 0.5) * 3, 0.035, mulC(COL.black, 4.5), 0.008);
    }
    // 排水沟
    if (ch.j === 3 && ch.i === 3) {
      S.box(4.5, 0.05, 0.42, 0, 0.02, 3, mulC(COL.steelD, 0.8), { l: L_METAL, rough: 0.7 });
      for (let i = 0; i < 12; i++) S.box(0.16, 0.03, 0.36, -2.1 + i * 0.38, 0.045, 3, COL.black, { l: L_PLAIN });
    }
  }
  // 场地主路压实带
  const wear = mulC(COL.asphaltD, 0.9);
  for (const [x0, z0, x1, z1] of [[-22, -18, -18, 16], [18, -18, 22, 16], [-2, -18, 2, 18], [-17, -17, -9, -20], [9, -17, 17, -20], [-15, 14, 15, 18]]) {
    const S = cs((x0 + x1) / 2, (z0 + z1) / 2);
    groundQuad(S, x0, z0, x1, z1, 0.003, wear, { uvs: 0.4, jit: 0.03 });
  }
  // 场心黄线
  const lineC = mulC(COL.paint, 0.55);
  paintLine(cs(0, 3), -23, 3, -2, 3, 0.1, lineC);
  paintLine(cs(0, 3), 2, 3, 23, 3, 0.1, lineC);
  paintLine(cs(0, -12), -22, -12, 21, -12, 0.08, mulC(COL.paint, 0.35));
}

function buildWalls() {
  const wallC = mixC(COL.concrete, COL.concreteW, 0.4), cap = COL.concreteD;
  const H = 5.4, T = 0.6;
  for (const side of [[0, -27.7, 1, 0], [0, 27.7, 1, 0], [-27.7, 0, 0, 1], [27.7, 0, 0, 1]]) {
    const [cx, cz, ax, az] = side;
    const S = cs(cx, cz);
    const len = 55.4;
    if (ax) S.box(len, H, T, cx, H / 2, cz, wallC, { l: L_CONCRETE, uvs: 0.5, jit: 0.02 });
    else S.box(T, H, len, cx, H / 2, cz, wallC, { l: L_CONCRETE, uvs: 0.5, jit: 0.02 });
    // 面板缝与壁柱
    for (let k = -26; k <= 26; k += 4) {
      if (ax) {
        S.box(0.12, H - 0.5, T + 0.06, cx + k, (H - 0.5) / 2, cz, mulC(wallC, 0.78), { l: L_CONCRETE, uvs: 0.6 });
        if (k % 8 === 0) S.box(0.5, H - 0.8, T + 0.2, cx + k, (H - 0.8) / 2, cz, mulC(wallC, 1.06), { l: L_CONCRETE, uvs: 0.45 });
      } else {
        S.box(T + 0.06, H - 0.5, 0.12, cx, (H - 0.5) / 2, cz + k, mulC(wallC, 0.78), { l: L_CONCRETE, uvs: 0.6 });
        if (k % 8 === 0) S.box(T + 0.2, H - 0.8, 0.5, cx, (H - 0.8) / 2, cz + k, mulC(wallC, 1.06), { l: L_CONCRETE, uvs: 0.45 });
      }
    }
    // 顶部压顶与锈水痕
    if (ax) {
      S.box(len, 0.22, T + 0.18, cx, H + 0.1, cz, cap, { l: L_CONCRETE, uvs: 0.5 });
      for (let k = -25; k < 26; k += 7) S.box(0.05, 1.2 + soupRng() * 3.5, T + 0.02, cx + k + soupRng() * 2, H - 1.4 - soupRng() * 1.6, cz + (cz > 0 ? -T / 2 - 0.01 : T / 2 + 0.01), mulC(COL.rustD, 0.7), { l: L_RUST, uvs: 0.6, jit: 0.1 });
    } else {
      S.box(T + 0.18, 0.22, len, cx, H + 0.1, cz, cap, { l: L_CONCRETE, uvs: 0.5 });
      for (let k = -25; k < 26; k += 7) S.box(T + 0.02, 1.2 + soupRng() * 3.5, 0.05, cx + (cx > 0 ? -T / 2 - 0.01 : T / 2 + 0.01), H - 1.4 - soupRng() * 1.6, cz + k + soupRng() * 2, mulC(COL.rustD, 0.7), { l: L_RUST, uvs: 0.6, jit: 0.1 });
    }
    // 带刺铁丝
    for (const yy of [H + 0.35, H + 0.7]) {
      if (ax) seg(S, [cx - len / 2, yy, cz], [cx + len / 2, yy, cz], 0.015, 0.015, COL.steelD, { n: 3, l: L_METAL, rough: 0.7 });
      else seg(S, [cx, yy, cz - len / 2], [cx, yy, cz + len / 2], 0.015, 0.015, COL.steelD, { n: 3, l: L_METAL, rough: 0.7 });
    }
    for (let k = -26; k <= 26; k += 3.4) {
      const px = ax ? cx + k : cx, pz = ax ? cz : cz + k;
      S.box(0.07, 0.9, 0.07, px, H + 0.45, pz, COL.steelD, { l: L_METAL, rough: 0.6 });
      for (let b = 0; b < 3; b++) S.box(0.02, 0.16, 0.02, px + 0.05, H + 0.2 + b * 0.28, pz + 0.05, COL.steelD, { l: L_METAL, rough: 0.7, r: [0.6, 0, 0.6] });
    }
    addColliderBox(ax ? cx - len / 2 : cx - T / 2 - 0.1, ax ? cx + len / 2 : cx + T / 2 + 0.1, ax ? cz - T / 2 - 0.1 : cz - len / 2, ax ? cz + T / 2 + 0.1 : cz + len / 2, 0, H + 0.8, 'wall');
  }
  // 南北门楣（装饰）
  wallSign('GREY HARBOR  03', -6, 3.2, -27.35, 0.22, mulC(COL.paint, 0.75), 'z+', { uvs: 0.8 });
  wallSign('KEEP CLEAR', 4, 2.9, 27.35, 0.18, mulC(COL.hazard, 0.8), 'z-', { uvs: 0.8 });
  // 岗楼（东北角，装饰）
  for (const [x, z] of [[-31, -31], [31, 31]]) {
    const S = cs(clamp(x, -27.5, 27.5), clamp(z, -27.5, 27.5));
    S.box(0.2, 7, 0.2, x - 1, 3.5, z - 1, COL.steelD, { l: L_METAL, uvs: 0.5 });
    S.box(0.2, 7, 0.2, x + 1, 3.5, z - 1, COL.steelD, { l: L_METAL, uvs: 0.5 });
    S.box(0.2, 7, 0.2, x - 1, 3.5, z + 1, COL.steelD, { l: L_METAL, uvs: 0.5 });
    S.box(0.2, 7, 0.2, x + 1, 3.5, z + 1, COL.steelD, { l: L_METAL, uvs: 0.5 });
    S.box(2.8, 0.18, 2.8, x, 7.0, z, COL.steelD, { l: L_METAL, uvs: 0.5 });
    S.add(gDome(8, 3), { s: [1.7, 1.1, 1.7], p: [x, 7.1, z], c: COL.rustD, l: L_RUST, uvs: 0.5 });
    S.box(2.4, 0.5, 2.4, x, 7.5, z, mulC(COL.canvas, 0.5), { l: L_CLOTH, uvs: 0.8 });
    S.box(0.3, 0.3, 0.3, x, 8.1, z, COL.lamp, { l: L_PLAIN, emis: 1, jit: 0 });
  }
}

function buildWarehouses() {
  // A 仓（西） / B 仓（东）
  addBuilding(-27.2, -21.5, -2, 14, 5.8, mixC(COL.olive, COL.concreteD, 0.55), COL.rustD, 'warehouseA');
  addBuilding(21.5, 27.2, -2, 14, 5.6, mixC(COL.blue, COL.concreteD, 0.5), COL.steelD, 'warehouseB');
  warehouseFace(1, -21.5, -2, 14, 5.8, mixC(COL.olive, COL.concreteD, 0.55));
  warehouseFace(-1, 21.5, -2, 14, 5.6, mixC(COL.blue, COL.concreteD, 0.5));
  // 大号 A / B 标识
  wallSign('A', -21.34, 3.6, 11.2, 0.4, COL.hazard, 'x+', { uvs: 0.7 });
  wallSign('A-1', -21.34, 4.25, 6.5, 0.26, COL.paint, 'x+', { uvs: 0.7 });
  wallSign('GREY HARBOR', -21.34, 3.55, 5.9, 0.16, mulC(COL.paint, 0.8), 'x+', { uvs: 0.7 });
  wallSign('B', 21.34, 3.4, 11.2, 0.4, COL.hazard, 'x-', { uvs: 0.7 });
  wallSign('B-2', 21.34, 4.05, 6.5, 0.26, COL.paint, 'x-', { uvs: 0.7 });
  wallSign('GREY HARBOR', 21.34, 3.35, 5.9, 0.16, mulC(COL.paint, 0.8), 'x-', { uvs: 0.7 });
  // 仓库北端小门与台阶
  for (const s of [-1, 1]) {
    const x = s < 0 ? -24.3 : 24.3;
    const S = cs(x, 0);
    S.box(1.1, 2.1, 0.1, x, 1.1, -2.03, mulC(COL.steelD, 0.8), { l: L_METAL, rough: 0.6 });
    S.box(0.14, 0.3, 0.1, x + 0.6, 1.0, -2.08, COL.steelL, { l: L_METAL });
    S.box(1.5, 0.12, 0.9, x, 0.06, -2.5, COL.concreteD, { l: L_CONCRETE });
  }
}

function buildOffices() {
  // 北侧调度室 / 安保室
  addBuilding(-13, -7, -25, -18, 4.2, mixC(COL.concrete, COL.olive, 0.25), COL.concreteD, 'officeW');
  addBuilding(7, 13, -25, -18, 4.2, mixC(COL.concrete, COL.blue, 0.18), COL.concreteD, 'officeE');
  for (const [x0, x1, name] of [[-13, -7, 'DISPATCH'], [7, 13, 'SECURITY']]) {
    const cx = (x0 + x1) / 2, S = cs(cx, -18);
    // 面向场地的高窗带
    S.box(x1 - x0 - 0.8, 0.9, 0.08, cx, 3.0, -18.02, COL.glass, { l: L_PLAIN, rough: 0.18 });
    S.box(x1 - x0 - 0.6, 0.12, 0.12, cx, 2.5, -18.05, COL.steelD, { l: L_METAL });
    for (let x = x0 + 0.9; x < x1 - 0.6; x += 1.2) S.box(0.08, 1.0, 0.1, x, 3.0, -18.04, COL.steelD, { l: L_METAL });
    // 门与雨棚
    S.box(0.95, 2.1, 0.1, cx + 1.4, 1.05, -18.02, mulC(COL.steelD, 0.7), { l: L_METAL, rough: 0.6 });
    S.box(1.5, 0.1, 0.8, cx + 1.4, 2.3, -18.4, COL.steelD, { l: L_METAL });
    S.box(0.1, 2.3, 0.1, cx + 2.05, 1.15, -18.6, COL.steelD, { l: L_METAL });
    wallSign(name, cx + 2.4, 3.2, -18.06, 0.13, COL.paint, 'z-', { uvs: 0.8 });
    // 屋顶设备
    S.box(1.2, 0.7, 0.9, x0 + 1.5, 4.55, -22.5, COL.steelD, { l: L_METAL, rough: 0.6 });
    S.cyl(0.22, 0.7, x1 - 1.2, 4.6, -20.5, COL.rustD, { n: 8, l: L_RUST, rough: 0.8 });
  }
  // 南侧工具棚 / 军械棚
  addBuilding(-14, -8, 20, 25, 3.6, mixC(COL.olive, COL.concreteD, 0.6), COL.rustD, 'shedW');
  addBuilding(8, 14, 20, 25, 3.6, mixC(COL.blue, COL.concreteD, 0.55), COL.steelD, 'shedE');
  for (const [x0, x1, name] of [[-14, -8, 'TOOLS'], [8, 14, 'ARMORY']]) {
    const cx = (x0 + x1) / 2, S = cs(cx, 20);
    S.box(2.6, 2.5, 0.1, cx, 1.25, 19.97, mulC(COL.steelD, 0.65), { l: L_RUST, uvs: 0.6 });
    for (let k = 0; k < 8; k++) S.box(2.5, 0.05, 0.04, cx, 0.2 + k * 0.3, 19.93, mulC(COL.steelD, 0.4), { l: L_METAL });
    S.box(3.2, 0.14, 1.0, cx, 2.75, 19.7, COL.steelD, { l: L_METAL });
    wallSign(name, cx - 1.5, 2.9, 19.99, 0.12, COL.paint, 'z-', { uvs: 0.8 });
    S.box(1.0, 0.7, 0.7, x0 + 1.3, 3.95, 23.2, COL.steelD, { l: L_METAL });
  }
}

function buildContainerYard() {
  const C = COL;
  // A 点：红、橄榄、叠放蓝
  addProp('container', -17, 1.4, { color: C.red, num: 'GX-1984', textCol: C.paint });
  addProp('container', -10.5, 3.8, { ry: HPI, color: C.olive, num: 'GH-2041', textCol: C.paint });
  addProp('container', -10.5, 3.8, { y: 2.62, ry: HPI + 0.02, color: C.blue, num: 'GH-2042', textCol: C.paint });
  addProp('container', -18.5, 13, { color: C.grey, num: 'GX-7712', textCol: C.paint });
  // B 点：蓝、橙、叠放橄榄
  addProp('container', 15, 1.4, { color: C.blue, num: 'GH-3320', textCol: C.paint });
  addProp('container', 20.5, 3.8, { ry: HPI, color: C.orange, num: 'GX-8891', textCol: C.paint });
  addProp('container', 20.5, 3.8, { y: 2.62, ry: HPI, color: C.olive, num: 'GX-8892', textCol: C.paint });
  addProp('container', 18.5, 13, { color: C.teal, num: 'GH-5507', textCol: C.paint });
  // 中路：两节蓝色与灰色集装箱构成 S 弯
  addProp('container', -1.5, -7, { color: C.blue, num: 'GX-0917', textCol: C.paint });
  addProp('container', 7, -11, { ry: HPI, color: C.grey, num: 'GH-5501', textCol: C.paint });
  // 卡车拖车
  addProp('trailer', 12, -8, { color: C.olive, boxColor: C.rust, ry: 0 });
  // 木箱：A 点
  addProp('crate', -12, 7.5, { size: 1.4, mark: 'AMMO' });
  addProp('crate', -12, 7.5, { y: 1.42, size: 1.1, mark: '7.62' });
  addProp('crate', -19, 11, { size: 1.4, mark: 'GH-3' });
  addProp('crate', -11.8, 12.5, { size: 1.3, mark: 'C4' });
  // B 点
  addProp('crate', 12, 7.5, { size: 1.4, mark: 'AMMO' });
  addProp('crate', 12, 7.5, { y: 1.42, size: 1.1, mark: '5.56' });
  addProp('crate', 19, 11, { size: 1.4, mark: 'GH-4' });
  addProp('crate', 11.8, 12.5, { size: 1.3, mark: 'C4' });
  // 出生区与后巷
  addProp('crate', -9, -16, { size: 1.25, mark: 'GH' });
  addProp('crate', 9, -16, { size: 1.25, mark: 'GH' });
  addProp('crate', -10, 15.5, { size: 1.2, mark: 'MED' });
  addProp('crate', 10, 15.5, { size: 1.2, mark: 'MED' });
}

function buildMid() {
  // 中路过道掩体：交错的水泥护栏与沙袋
  addProp('barrier', -3.0, 2.4, { len: 3.0 });
  addProp('barrier', 3.0, 5.4, { len: 3.0 });
  addProp('barrier', 0, 16.0, { len: 3.0 });
  addProp('sandbags', -4.5, -4.5, { len: 2.4 });
  addProp('sandbags', 4.5, -6.0, { len: 2.4 });
  addProp('sandbags', -22.4, -6, { len: 2.2 });
  addProp('sandbags', 22.4, -6, { len: 2.2 });
  addProp('forklift', -8.5, -7.5, { ry: 0.15 });
  addProp('tires', 11, -2, {});
  addProp('tires', 5, 6.8, {});
  addProp('tires', -11, -13, {});
  addProp('tires', 14.5, 14.2, { n: 3 });
  addProp('dumpster', -25.4, -22, { color: COL.teal, ry: HPI });
  addProp('dumpster', 25.4, 23, { color: COL.olive, ry: HPI });
  // 木箱
  addProp('crate', -6, -1.5, { size: 1.3, mark: 'GH' });
  addProp('crate', 5, -1, { size: 1.4, mark: 'GH' });
  addProp('crate', -5.9, -0.4, { y: 1.32, size: 1.0, mark: 'XO' });
  // 油桶
  for (const [x, z, c] of [[-9.6, -11, COL.olive], [-8.9, -10.6, COL.rust], [2.8, -11, COL.blue], [7.4, -3.4, COL.olive], [-20, 9, COL.rust], [20, 9, COL.blue], [-12, -15, COL.olive], [-12.7, -14.6, COL.rust], [13.5, -3.2, COL.blue]]) addProp('drum', x, z, { color: c });
  // 托盘
  for (const [x, z, ry] of [[-13, 8.5, 0.3], [13, 8.5, -0.2], [7.2, -5.6, 0.5], [-7.4, 10.8, -0.4], [0, -15.5, 0.15]]) addProp('pallet', x, z, { ry, boxed: soupRng() < 0.5 });
  // 围栏（装饰，靠边）
  addProp('fence', -26.4, -6, { ry: HPI, len: 6.4 });
  addProp('fence', 26.4, 2, { ry: HPI, len: 6.4 });
  // 电缆横跨中路
  seg(cs(0, -12), [-13, 4.4, -18], [-8, 4.2, -18], 0.012, 0.012, COL.black, { n: 3, l: L_PLAIN });
  PROP.cable(cs(0, 0), [-21.4, 5.2, 0], [21.4, 5.0, 0], 0.8, COL.black);
  PROP.cable(cs(0, 12), [-21.4, 5.2, 12], [21.4, 5.0, 12], 0.8, COL.black);
}

function buildSites() {
  for (const key of ['A', 'B']) {
    const s = MAP.sites[key], sign = key === 'A' ? -1 : 1;
    const cx = s.x, cz = s.z, r = s.r;
    // 地坪
    const S = cs(cx, cz);
    groundQuad(S, cx - r - 1.6, cz - r - 1.6, cx + r + 1.6, cz + r + 1.6, 0.006, mulC(COL.concrete, 0.92), { l: L_CONCRETE, uvs: 0.55, jit: 0.03 });
    // 警示带边框
    const b = r + 1.1;
    hazardBand(S, cx - b, cz - b, cx + b, cz - b, 0.42, 0.016);
    hazardBand(S, cx + b, cz - b, cx + b, cz + b, 0.42, 0.016);
    hazardBand(S, cx + b, cz + b, cx - b, cz + b, 0.42, 0.016);
    hazardBand(S, cx - b, cz + b, cx - b, cz - b, 0.42, 0.016);
    // 地面字母与安放点圆环
    stencil(S, key, cx - stencilWidth(key, 0.58) / 2, 0.02, cz + 1.7, 0.58, mulC(COL.hazard, 0.9), 'y+', { uvs: 0.8, jit: 0.05 });
    for (let i = 0; i < 20; i++) {
      const a0 = i / 20 * TAU, a1 = (i + 1) / 20 * TAU, rr2 = 2.2;
      paintLine(S, cx + Math.cos(a0) * rr2, cz + Math.sin(a0) * rr2, cx + Math.cos(a1) * rr2, cz + Math.sin(a1) * rr2, 0.08, mulC(COL.hazard, 0.7), 0.018);
    }
    // 地面油渍
    for (let k = 0; k < 3; k++) {
      const ox = cx + (soupRng() - 0.5) * 7, oz = cz + (soupRng() - 0.5) * 7, rad = 0.5 + soupRng() * 1.2;
      S.add(gCyl(10), { s: [rad, 0.005, rad * 0.7], p: [ox, 0.008, oz], c: mulC(COL.black, 3.0), l: L_PLAIN, rough: 0.55, jit: 0.1 });
    }
    // 站点旁沙袋
    addProp('sandbags', cx + sign * 3.2, cz - 3.4, { len: 2.2, rows: 3 });
    addProp('sandbags', cx - sign * 2.6, cz + 3.6, { len: 2.0, rows: 2 });
    // 木箱与油桶
    addProp('drum', cx + sign * 2.8, cz + 2.6, { color: COL.olive });
    addProp('drum', cx + sign * 3.4, cz + 2.9, { color: COL.rust });
    addProp('pallet', cx - sign * 1.8, cz - 2.2, { ry: 0.2 });
    // 上方的 A/B 小灯牌
    const S2 = cs(cx + sign * 8.2, cz);
    S2.box(0.14, 2.2, 0.14, cx + sign * 8.4, 2.6, cz - 2.4, COL.steelD, { l: L_METAL });
    S2.box(1.5, 0.9, 0.1, cx + sign * 8.4, 3.6, cz - 2.4, COL.black, { l: L_PLAIN });
    S2.box(1.2, 0.05, 0.02, cx + sign * 8.4, 3.6, cz - 2.34, COL.hazard, { l: L_PLAIN, emis: 0.6, jit: 0 });
    stencil(S2, key, cx + sign * 8.4 - stencilWidth(key, 0.12) / 2, 3.42, cz - 2.33, 0.12, COL.hazard, 'z+', { uvs: 1, jit: 0 });
  }
  // A/B 连接处的箭头
  paintArrow(cs(-6, 9), -6, 9, -0.4, mulC(COL.hazard, 0.55), 1.1);
  paintArrow(cs(6, 9), 6, 9, 0.4, mulC(COL.hazard, 0.55), 1.1);
}

function buildSpawnAreas() {
  for (const [team, zs] of [['atk', -1], ['def', 1]]) {
    const cz = zs * 22.5;
    const S = cs(0, cz);
    const col = team === 'atk' ? COL.hazard : COL.tealL;
    const b = 7.2, h = 3.2;
    paintLine(S, -b, cz - h, b, cz - h, 0.08, col, 0.016);
    paintLine(S, -b, cz + h, b, cz + h, 0.08, col, 0.016);
    paintLine(S, -b, cz - h, -b, cz + h, 0.08, col, 0.016);
    paintLine(S, b, cz - h, b, cz + h, 0.08, col, 0.016);
    stencil(S, team === 'atk' ? 'ATTACK' : 'DEFEND', -stencilWidth(team === 'atk' ? 'ATTACK' : 'DEFEND', 0.2) / 2, 0.02, cz + 1.6, 0.2, mulC(col, 0.95), 'y+', { uvs: 0.8 });
    // 出生区防爆墙
    if (team === 'atk') {
      addProp('barrier', -8, -20.5, { len: 2.6, ry: 0.3 });
      addProp('barrier', 8, -20.5, { len: 2.6, ry: -0.3 });
    } else {
      addProp('barrier', -8, 21, { len: 2.6, ry: -0.3 });
      addProp('barrier', 8, 21, { len: 2.6, ry: 0.3 });
    }
    // 地面箭头（朝中路）
    paintArrow(S, -4, cz - zs * 1.6, zs > 0 ? PI : 0, mulC(col, 0.7), 1.0);
    paintArrow(S, 4, cz - zs * 1.6, zs > 0 ? PI : 0, mulC(col, 0.7), 1.0);
  }
  // 车道箭头
  paintArrow(cs(-20, -8), -20, -8, 0, mulC(COL.paint, 0.4), 1.2);
  paintArrow(cs(20, -8), 20, -8, 0, mulC(COL.paint, 0.4), 1.2);
  paintArrow(cs(-20, 10), -20, 10, PI, mulC(COL.tealL, 0.4), 1.2);
  paintArrow(cs(20, 10), 20, 10, PI, mulC(COL.tealL, 0.4), 1.2);
  // 斑马线
  for (let i = 0; i < 6; i++) {
    const x = -3 + i * 1.2;
    groundQuad(cs(0, -18), x - 0.35, -18.1, x + 0.35, -17.6, 0.012, mulC(COL.paint, 0.5), { uvs: 0.8 });
    groundQuad(cs(0, 18.2), x - 0.35, 18.2, x + 0.35, 18.7, 0.012, mulC(COL.tealL, 0.45), { uvs: 0.8 });
  }
}

function buildLamps() {
  MAP.lamps.forEach((l, i) => {
    addProp('lamp', l.x, l.z, { armDir: l.x > 0 ? -1 : 1 });
    // 灯头光晕
    const glow = new THREE.Sprite(makeGlowSpriteMaterial());
    glow.position.set(l.x + (l.x > 0 ? -0.85 : 0.85), l.y - 0.28, l.z);
    glow.scale.set(2.6, 2.6, 1);
    MAP.group.add(glow); MAP.lampGlows.push(glow);
  });
}

function buildDetails() {
  // 大门与围栏缺口的地贴、排水格栅、井盖
  for (const [x, z] of [[-8, 4], [9, -8], [-15, -9], [14, 10], [-4, 12.5], [4, -14]]) {
    const S = cs(x, z);
    S.cyl(0.42, 0.035, x, 0.022, z, mulC(COL.steelD, 0.8), { n: 12, l: L_METAL, rough: 0.5 });
    for (let k = 0; k < 4; k++) S.box(0.7, 0.015, 0.06, x, 0.041, z - 0.24 + k * 0.16, COL.black, { l: L_PLAIN });
  }
  // 靠墙的杂物
  addProp('tires', -20.8, -1.5, { n: 3 });
  addProp('pallet', -20.9, 10.2, { ry: 1.2, boxed: false });
  addProp('pallet', 20.9, 10.4, { ry: -1.2, boxed: true });
  addProp('drum', -20.5, -0.2, { color: COL.rust });
  addProp('drum', 20.6, -0.1, { color: COL.blue });
  for (const x of [-26.6, 26.6]) for (const z of [-14, -4, 6]) addProp('drum', x, z, { color: soupRng() < 0.5 ? COL.olive : COL.rust });
  // 场内零散木箱
  addProp('crate', -24.6, -20, { size: 1.1, mark: '03' });
  addProp('crate', 24.6, -20, { size: 1.1, mark: '04' });
  addProp('crate', -2, -20.5, { size: 1.2, mark: 'GATE' });
  // 围墙上的告示
  wallSign('PELIGRO  NO ENTRY', -14, 2.7, -27.35, 0.1, mulC(COL.hazard, 0.7), 'z+', { uvs: 0.8 });
  wallSign('GATE 03', 0, 3.5, -27.35, 0.2, mulC(COL.paint, 0.7), 'z+', { uvs: 0.8 });
  wallSign('DOCK 03', 0, 3.1, 27.35, 0.16, mulC(COL.paint, 0.65), 'z-', { uvs: 0.8 });
  // 地面轮胎印
  for (const [x, z, a] of [[-14, 16.5, 0.3], [13, -13, -0.5], [2, 9, 0.1]]) {
    const S = cs(x, z);
    for (const off of [-0.7, 0.7]) {
      paintLine(S, x + Math.cos(a) * off, z + Math.sin(a) * off, x + Math.cos(a) * off + Math.cos(a + 1.2) * 3, z + Math.sin(a) * off + Math.sin(a + 1.2) * 3, 0.12, mulC(COL.black, 3.2), 0.01);
    }
  }
}

let GLOW_MAT = null;
function makeGlowSpriteMaterial() {
  if (GLOW_MAT) return GLOW_MAT;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,214,150,0.9)'); g.addColorStop(0.25, 'rgba(255,180,90,0.42)'); g.addColorStop(0.6, 'rgba(255,150,60,0.12)'); g.addColorStop(1, 'rgba(255,140,50,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  GLOW_MAT = new THREE.SpriteMaterial({ map: tex, color: 0xffc888, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 });
  return GLOW_MAT;
}

function buildPuddles() {
  const S = new Soup();
  const spots = [[-7, 2.2, 1.5], [3.5, 8.5, 1.1], [-13, 17.5, 1.3], [12.5, 16.5, 1.5], [-18.5, 4.5, 0.9], [16, -11, 1.25], [-2, -4, 1.0], [8.5, 1.5, 0.8], [-9, -18, 1.2], [21, 13, 0.9]];
  for (const [x, z, r] of spots) {
    S.add(gCyl(12), { s: [r, 0.008, r * 0.62], p: [x, 0.015, z], c: WHITE, l: L_PLAIN, jit: 0 });
    for (let k = 0; k < 3; k++) {
      const a = soupRng() * TAU, rr2 = r * (0.5 + soupRng() * 0.4);
      S.add(gCyl(10), { s: [r * 0.3, 0.008, r * 0.2], p: [x + Math.cos(a) * rr2, 0.015, z + Math.sin(a) * rr2], c: WHITE, l: L_PLAIN, jit: 0 });
    }
  }
  const mesh = new THREE.Mesh(S.build(), MAT.water);
  mesh.receiveShadow = true;
  MAP.group.add(mesh); MAP.puddles = mesh;
}

function finalizeStatic() {
  for (const ch of MAP.chunks) {
    if (!ch.soup.P.length) continue;
    const mesh = new THREE.Mesh(ch.soup.build(), MAT.world);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    MAP.group.add(mesh); ch.mesh = mesh;
    ch.soup = null;
  }
}

// ── 内陆地图：盐城与铁路共享地面/边界/包点标记，各自构建路线 ──
function buildTacticalGround() {
  const desert = MAP.environment === 'desert';
  for (const ch of MAP.chunks) {
    const col = C(desert ? 0xb29d78 : 0x495052), k = 0.92 + h2(ch.i, ch.j, 17) * 0.12;
    groundQuad(ch.soup, ch.x0, ch.z0, ch.x0 + CHUNK, ch.z0 + CHUNK, 0, mulC(col, k), { l: desert ? L_DIRT : L_ASPHALT, uvs: 0.5 });
    if (desert) for (let i = 0; i < 6; i++) {
      const x = ch.x0 + 0.5 + soupRng() * 7, z = ch.z0 + 0.5 + soupRng() * 7;
      ch.soup.rock(0.1 + soupRng() * 0.12, x, 0.02, z, C(0x927b5a), { sq: 0.2, l: L_ROCK });
    }
  }
  if (desert) groundQuad(cs(0, 0), -5.5, -20, 6, 19, 0.006, C(0x9b9481), { l: L_COBBLE, uvs: 0.55 });
}

function buildTacticalWalls() {
  const desert = MAP.environment === 'desert', color = C(desert ? 0xb69b75 : 0x596569), trim = C(desert ? 0x8e7353 : 0x35424a);
  const h = desert ? 5.3 : 4.1;
  for (const [x, z, horizontal] of [[0, -27.7, true], [0, 27.7, true], [-27.7, 0, false], [27.7, 0, false]]) {
    const S = cs(x, z), w = horizontal ? 55.4 : 0.6, d = horizontal ? 0.6 : 55.4;
    S.box(w, h, d, x, h / 2, z, color, { l: desert ? L_MASON : L_RUST, uvs: 0.4 });
    S.box(w + 0.15, 0.22, d + 0.15, x, h + 0.1, z, trim, { l: L_CONCRETE });
    for (let p = -26; p <= 26; p += 4) {
      const px = horizontal ? p : x, pz = horizontal ? z : p;
      S.box(0.65, h + 0.4, 0.65, px, (h + 0.4) / 2, pz, trim, { l: desert ? L_MASON : L_METAL, uvs: 0.4 });
    }
    addColliderBox(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, h + 0.4, 'wall');
  }
  wallSign(desert ? 'SALT CITY  /  OLD BAZAAR' : 'IRON SIDING  /  FREIGHT 08', -8, 2.8, -27.35, 0.18, COL.paint, 'z+');
  wallSign('DEFEND  /  A + B', 6, 2.5, 27.35, 0.17, COL.paint, 'z-');
}

function buildTacticalSites() {
  for (const [key, site] of Object.entries(MAP.sites)) {
    const { x, z, r } = site, S = cs(x, z), col = MAP.environment === 'desert' ? C(0xa56038) : COL.hazard;
    groundQuad(S, x - r - 0.8, z - r - 0.8, x + r + 0.8, z + r + 0.8, 0.012, C(MAP.environment === 'desert' ? 0xc7b48d : 0x697375), { l: L_CONCRETE, uvs: 0.5 });
    for (const sign of [-1, 1]) {
      groundQuad(S, x - r, z + sign * r - 0.07, x + r, z + sign * r + 0.07, 0.022, col);
      groundQuad(S, x + sign * r - 0.07, z - r, x + sign * r + 0.07, z + r, 0.022, col);
    }
    stencil(S, key, x - stencilWidth(key, 0.55) / 2, 0.025, z + 1.6, 0.55, col, 'y+');
    const sx = key === 'A' ? -26.9 : 26.9;
    wallSign(key, sx, 2.4, z + 1.3, 0.5, col, key === 'A' ? 'x+' : 'x-');
  }
  for (const [team, points] of Object.entries(MAP.spawns)) {
    const z = points[0][1], text = team === 'atk' ? 'ATTACK' : 'DEFEND';
    stencil(cs(0, z), text, -stencilWidth(text, 0.17) / 2, 0.025, z + 0.7, 0.17, team === 'atk' ? COL.hazard : COL.tealL, 'y+');
  }
}

function sandHouse(x0, x1, z0, z1, h, tint) {
  const color = C(tint), roof = mulC(color, 0.72), b = addBuilding(x0, x1, z0, z1, h, color, roof, 'building', L_MASON);
  const S = cs(b.cx, b.cz);
  for (const z of [z0 - 0.03, z1 + 0.03]) {
    for (let x = x0 + 1.2; x < x1 - 0.5; x += 2) {
      S.box(0.65, 1.0, 0.05, x, h - 1.3, z, C(0x243c40), { l: L_WOOD, uvs: 0.9 });
      S.box(0.85, 0.12, 0.12, x, h - 1.85, z, roof, { l: L_MASON });
    }
    S.box(1.5, 2.6, 0.05, b.cx, 1.3, z, C(0x3c514d), { l: L_WOOD, uvs: 0.7 });
  }
  for (let x = x0; x < x1; x += 1.5) for (const z of [z0, z1]) S.box(0.7, 0.6, 0.5, x + 0.4, h + 0.5, z, roof, { l: L_MASON });
  S.box(b.w + 0.08, 0.22, b.d + 0.08, b.cx, 0.4, b.cz, mulC(color, 0.68), { l: L_MASON });
}

function saltArch(x, z) {
  const S = cs(x, z), color = C(0xbba582), dark = C(0x8b7354);
  for (const side of [-1, 1]) {
    S.box(0.9, 3.1, 0.9, x + side * 3.1, 1.55, z, color, { l: L_MASON, uvs: 0.7 });
    addColliderBox(x + side * 3.1 - 0.45, x + side * 3.1 + 0.45, z - 0.45, z + 0.45, 0, 3.1, 'building');
  }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * PI, b = (i + 1) / 10 * PI;
    for (const face of [-0.46, 0.46]) {
      const quad = [[x + Math.cos(a) * 2.65, 2 + Math.sin(a) * 2.65, z + face],
        [x + Math.cos(b) * 2.65, 2 + Math.sin(b) * 2.65, z + face],
        [x + Math.cos(b) * 3.5, 2 + Math.sin(b) * 3.5, z + face],
        [x + Math.cos(a) * 3.5, 2 + Math.sin(a) * 3.5, z + face]];
      if (face > 0) quad.reverse();
      S.quad(...quad, i % 2 ? color : dark, L_MASON, 0.9, { uvs: 0.6 });
    }
  }
  S.box(7.1, 0.35, 1.0, x, 5.6, z, dark, { l: L_MASON });
}

function buildSaltcityMap() {
  buildTacticalGround(); buildTacticalWalls();
  sandHouse(-16, -7, -18, -4, 5.6, 0xb49a70);
  sandHouse(8, 17, -19, -7, 6.6, 0xc1a77e);
  sandHouse(-3, 3, -18, -14, 7.8, 0xa98c64);
  sandHouse(-11, -6, 2, 13, 4.5, 0xbba889);
  sandHouse(8, 11, 0, 14, 5.2, 0x9c8b70);
  saltArch(-21, -3); saltArch(21, 0);
  const S = cs(0, -2);
  S.cyl(1.5, 0.75, 0, 0.375, -2, C(0x8f856e), { n: 12, l: L_MASON, uvs: 0.8 });
  S.cyl(1.24, 0.04, 0, 0.77, -2, C(0x38525a), { n: 12, l: L_PLAIN, rough: 0.25 });
  addColliderBox(-1.5, 1.5, -3.5, -0.5, 0, 0.8, 'well');
  for (const [x, z, size] of [[-23.5, 2, 2.0], [-15, 13, 1.8], [23, 11, 2.2], [14, 3.5, 1.8]]) addProp('crate', x, z, { size, mark: 'SALT', color: C(0x79664d) });
  for (const x of [-18, 18]) addProp('sandbags', x, 17.5, { len: 3.0 });
  // 遮阳篷靠建筑立面，保留长街与中路通行净宽。
  for (const [x, z, tint] of [[-16.8, -10, 0x697c77], [17.8, -12, 0xa27050]]) {
    const T = cs(x, z);
    T.box(2.5, 0.08, 5.0, x, 3.6, z, C(tint), { l: L_CLOTH, uvs: 0.5, rough: 1 });
    for (const side of [-1, 1]) T.box(2.5, 0.4, 0.06, x, 3.4, z + side * 2.5, mulC(C(tint), 0.7), { l: L_CLOTH });
  }
  wallSign('BAZAAR', -16.05, 3.1, -11, 0.2, C(0x405d5b), 'x-');
  wallSign('A', -6.95, 2.7, 8, 0.38, C(0x914d2b), 'x+');
  wallSign('B', 11.05, 2.9, 8, 0.38, C(0x914d2b), 'x+');
  buildTacticalSites(); buildLamps();
}

function addRailcar(x, z, len, color, tanker = false) {
  const S = new Soup(); PROP.railcar(S, { len, color, tanker });
  cs(x, z).merge(S, { p: [x, 0, z] });
  addColliderBox(x - 1.5, x + 1.5, z - len / 2 - 0.3, z + len / 2 + 0.3, 0, 3.8, 'railcar');
}

function buildRails() {
  for (const x of [-10, 1, 12]) {
    const S = cs(x, 0);
    groundQuad(S, x - 2, -26, x + 2, 26, 0.006, C(0x3b3f3e), { l: L_COBBLE, uvs: 0.6 });
    for (let z = -25.5; z < 26; z += 0.8) S.box(2.8, 0.07, 0.22, x, 0.055, z, COL.woodD, { l: L_WOOD, uvs: 0.6 });
    for (const side of [-1, 1]) S.box(0.09, 0.12, 52, x + side * 0.8, 0.12, 0, COL.steel, { l: L_METAL, rough: 0.4 });
    for (const z of [-1.5, 8]) groundQuad(S, x - 2.3, z - 1.2, x + 2.3, z + 1.2, 0.18, C(0x726957), { l: L_WOOD, uvs: 0.75 });
  }
}

function buildRailGantry() {
  const S = cs(0, 0), c = C(0x9a713f);
  for (const x of [-6, 7]) for (const z of [-5, 7]) {
    S.box(0.5, 7, 0.5, x, 3.5, z, c, { l: L_RUST, uvs: 0.45 });
    S.box(0.9, 0.2, 0.9, x, 0.1, z, COL.concrete, { l: L_CONCRETE });
    addColliderBox(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 0, 7, 'gantry');
  }
  for (const z of [-5, 7]) {
    S.box(14, 0.65, 0.5, 0.5, 7.1, z, c, { l: L_RUST });
    S.box(14.3, 0.08, 0.8, 0.5, 7.45, z, COL.steelD, { l: L_METAL });
  }
  S.box(0.4, 0.5, 12.5, 0.5, 7.5, 1, COL.steelD, { l: L_METAL });
  S.box(1.4, 0.75, 1.5, 0.5, 7.1, 1, c, { l: L_RUST });
  seg(S, [0.5, 6.8, 1], [0.5, 4.4, 1], 0.035, 0.035, COL.steelD);
  S.add(gTorus(10, 0.3, 5), { s: [0.35, 0.35, 0.35], p: [0.5, 4.2, 1], c: COL.steelD, l: L_METAL });
}

function buildRailyardMap() {
  buildTacticalGround(); buildTacticalWalls(); buildRails();
  addBuilding(-26, -21, -18, -3, 5.0, C(0x6d7875), COL.rustD, 'building');
  addBuilding(-26, -21, 0, 13, 4.5, C(0x68584a), COL.steelD, 'building');
  addBuilding(21, 26, 6, 20, 5.8, C(0x627a81), COL.rustD, 'building');
  addBuilding(21, 26, -14, -4, 4.2, C(0x817158), COL.steelD, 'building');
  for (const [x, z, h, color] of [[-21, -10.5, 5, C(0x6d7875)], [-21, 6.5, 4.5, C(0x68584a)], [21, 13, 5.8, C(0x627a81)]]) warehouseFace(x < 0 ? 1 : -1, x, z - 4, z + 4, h, color);
  addRailcar(-10, -12, 10, C(0x855039));
  addRailcar(1, -1, 9, C(0x566958), true);
  addRailcar(12, -10, 10, C(0x446e7c));
  addRailcar(-10, 12, 6, C(0x9b743a));
  addRailcar(12, 18, 7, C(0x77534b), true);
  buildRailGantry();
  for (const [x, z, size] of [[-15, -7, 1.7], [8, 9, 2.0], [-5, 14, 1.5], [24, 1, 1.6]]) addProp('crate', x, z, { size, mark: 'IRON' });
  addProp('barrier', 3, -15, { len: 3.2 });
  addProp('tires', -24, -22, { n: 4 });
  wallSign('A  /  LOADING', -20.95, 2.5, 7, 0.18, COL.hazard, 'x+');
  wallSign('B  /  SIGNAL', 20.95, 3.3, 16, 0.18, COL.hazard, 'x-');
  wallSign('MACHINE SHOP', -20.95, 3.2, -6, 0.14, COL.paint, 'x+');
  buildTacticalSites(); buildLamps(); buildPuddles();
}
