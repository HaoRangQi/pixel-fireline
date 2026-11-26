// ─────────────────────────────────────────────────────────────
// 31-props.js — 灰港物件库：集装箱、木箱、油桶、水泥护栏、
// 沙袋、路灯、叉车、卡车、轮胎、围栏、托盘、模板喷字
// 全部用 Soup 拼装，尺寸以米计，底部 y=0。
// ─────────────────────────────────────────────────────────────

const UP = new THREE.Vector3(0, 1, 0);
const _segA = new THREE.Vector3(), _segB = new THREE.Vector3(), _segD = new THREE.Vector3(), _segQ = new THREE.Quaternion();
function seg(S, a, b, r0, r1, c, o = {}) {
  _segA.set(a[0], a[1], a[2]); _segB.set(b[0], b[1], b[2]); _segD.subVectors(_segB, _segA);
  const len = _segD.length(); if (len < 1e-5) return;
  _segQ.setFromUnitVectors(UP, _segD.normalize());
  S.add(gCyl(o.n || 6, r0 > 0 ? r1 / r0 : 1), { s: [r0, len, r0], p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q: _segQ, c, l: o.l === undefined ? L_METAL : o.l, rough: o.rough === undefined ? 0.7 : o.rough, jit: o.jit === undefined ? 0.04 : o.jit, uvs: o.uvs });
}

// ── 5×7 模板喷字 ──────────────────────────────────────────────
const STF = {
  'A': '.###./#...#/#...#/#####/#...#/#...#/#...#', 'B': '####./#...#/#...#/####./#...#/#...#/####.',
  'C': '.###./#...#/#..../#..../#..../#...#/.###.', 'D': '####./#...#/#...#/#...#/#...#/#...#/####.',
  'E': '#####/#..../#..../####./#..../#..../#####', 'F': '#####/#..../#..../####./#..../#..../#....',
  'G': '.###./#...#/#..../#.###/#...#/#...#/.###.', 'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  'I': '###/.#./.#./.#./.#./.#./###', 'J': '...#/...#/...#/...#/...#/#..#/.##.',
  'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#', 'L': '#.../#.../#.../#.../#.../#.../####',
  'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', 'N': '#...#/#...#/##..#/#.#.#/#..##/#...#/#...#',
  'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.', 'P': '####./#...#/#...#/####./#..../#..../#....',
  'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', 'R': '####./#...#/#...#/####./#.#../#..#./#...#',
  'S': '.###./#...#/#..../.###./....#/#...#/.###.', 'T': '#####/..#../..#../..#../..#../..#../..#..',
  'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.', 'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  'W': '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.', 'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..', 'Z': '#####/....#/...#./..#../.#.../#..../#####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', '1': '..#../.##../..#../..#../..#../..#../.###.',
  '2': '.###./#...#/....#/...#./..#../.#.../#####', '3': '.###./#...#/....#/..##./....#/#...#/.###.',
  '4': '...#./..##./.#.#./#..#./#####/...#./...#.', '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '..##./.#.../#..../####./#...#/#...#/.###.', '7': '#####/....#/...#./..#../..#../..#../..#..',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.', '9': '.###./#...#/#...#/.####/....#/...#./.##..',
  '-': '###', '.': '#', '/': '..#/..#/.#./.#./.#./#../#..', ':': '#/././#', '+': '.#./###/.#.', '!': '#/#/#/#/#/./#',
};
const ST_GLYPH = (() => {
  const o = {};
  for (const k in STF) {
    const rows = STF[k].split('/');
    let w = 0; for (const r of rows) w = Math.max(w, r.length);
    const bits = [];
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) if (rows[y][x] === '#') bits.push([x, 6 - y]);
    o[k] = { w, bits, h: rows.length };
  }
  return o;
})();

// 以原点和观察方向为基准喷字。plane: 'z+','z-','x+','x-','y+','y-'
function stencil(S, text, ox, oy, oz, size, color, plane = 'z+', o = {}) {
  const basis = {
    'z+': [[1, 0, 0], [0, 1, 0]], 'z-': [[-1, 0, 0], [0, 1, 0]],
    'x+': [[0, 0, -1], [0, 1, 0]], 'x-': [[0, 0, 1], [0, 1, 0]],
    'y+': [[1, 0, 0], [0, 0, -1]], 'y-': [[1, 0, 0], [0, 0, 1]],
  }[plane];
  const R = basis[0], U = basis[1];
  const layer = o.l === undefined ? L_PLAIN : o.l, rough = o.rough === undefined ? 0.95 : o.rough, uvs = o.uvs === undefined ? 0.6 : o.uvs;
  let cx = 0;
  text = String(text).toUpperCase();
  for (const ch of text) {
    const g = ST_GLYPH[ch] || ST_GLYPH['-'];
    const adv = (g.w + 1) * size;
    if (ch === ' ') { cx += adv; continue; }
    for (const [px, py] of g.bits) {
      const u0 = cx + px * size, u1 = u0 + size, v0 = py * size, v1 = v0 + size;
      const p = (u, v) => [ox + R[0] * u + U[0] * v, oy + R[1] * u + U[1] * v, oz + R[2] * u + U[2] * v];
      const a = p(u0, v0), b = p(u1, v0), c = p(u1, v1), d = p(u0, v1);
      const jit = o.jit === undefined ? 0.04 : o.jit;
      S.quad(a, b, c, d, color, layer, rough, { uvs, jit });
    }
    cx += adv;
  }
  return cx;
}
function stencilWidth(text, size) {
  let w = 0;
  for (const ch of String(text).toUpperCase()) { const g = ST_GLYPH[ch] || ST_GLYPH['-']; w += (g.w + 1) * size; }
  return Math.max(0, w - size);
}

// ── 物件 ─────────────────────────────────────────────────────
const PROP = {
  container(S, o = {}) {
    const L = o.len || 6.06, W = o.w || 2.44, H = o.h || 2.6;
    const c = o.color || COL.red, dark = mulC(c, 0.58), trim = o.trim || mulC(c, 0.44);
    const rust = mixC(c, COL.rustD, 0.25);
    // 四壁
    S.box(L, H, 0.08, 0, H / 2, W / 2 - 0.04, c, { l: L_RUST, uvs: 0.55, rough: 0.78, jit: 0.025 });
    S.box(L, H, 0.08, 0, H / 2, -W / 2 + 0.04, mulC(c, 0.9), { l: L_RUST, uvs: 0.55, rough: 0.78, jit: 0.025 });
    S.box(0.08, H, W, L / 2 - 0.04, H / 2, 0, mulC(c, 1.05), { l: L_RUST, uvs: 0.55, rough: 0.75, jit: 0.025 });
    S.box(0.08, H, W, -L / 2 + 0.04, H / 2, 0, mulC(c, 0.92), { l: L_RUST, uvs: 0.55, rough: 0.75, jit: 0.025 });
    // 底 / 顶
    S.box(L, 0.1, W, 0, 0.05, 0, COL.steelD, { l: L_METAL, rough: 0.8 });
    S.box(L - 0.06, 0.12, W - 0.04, 0, H - 0.06, 0, trim, { l: L_METAL, rough: 0.64 });
    S.box(L - 0.2, 0.06, W - 0.2, 0, H + 0.02, 0, mulC(c, 0.8), { l: L_RUST, uvs: 0.8 });
    // 角柱
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.16, H, 0.16, sx * (L / 2 - 0.08), H / 2, sz * (W / 2 - 0.08), trim, { l: L_METAL, rough: 0.6 });
    // 门（+X 端）：竖锁杆与铰链
    for (let i = -1; i <= 1; i++) S.box(0.06, H * 0.8, 0.06, L / 2 + 0.02, H * 0.48, i * W * 0.26, COL.steelD, { l: L_METAL, rough: 0.5 });
    S.box(0.1, 0.12, W * 0.8, L / 2 + 0.04, H * 0.38, 0, rust, { l: L_RUST, rough: 0.8 });
    // 侧壁喷字与编号
    const num = o.num || 'GH-2041';
    const sz = o.textSize || 0.085;
    stencil(S, num, -stencilWidth(num, sz) / 2, H * 0.58, W / 2 + 0.012, sz, o.textCol || COL.paint, 'z+', { uvs: 0.7 });
    stencil(S, 'GREY HARBOR', -stencilWidth('GREY HARBOR', sz * 0.8) / 2, H * 0.3, W / 2 + 0.012, sz * 0.8, mulC(o.textCol || COL.paint, 0.8), 'z+', { uvs: 0.7 });
    stencil(S, num, -stencilWidth(num, sz) / 2, H * 0.58, -W / 2 - 0.012, sz, mulC(o.textCol || COL.paint, 0.7), 'z-', { uvs: 0.7 });
    // 少量锈迹贴块
    for (let i = 0; i < 4; i++) {
      const rx = (soupRng() - 0.5) * (L - 0.6), ry = 0.3 + soupRng() * (H - 0.7);
      S.box(0.3 + soupRng() * 0.5, 0.16 + soupRng() * 0.4, 0.015, rx, ry, W / 2 + 0.005, rust, { l: L_RUST, rough: 0.9, jit: 0.1 });
    }
  },

  crate(S, o = {}) {
    const s = o.size || 1.3, c = o.color || COL.wood, d = mulC(c, 0.62), l = mulC(c, 1.12);
    S.box(s, s, s, 0, s / 2, 0, c, { l: L_WOOD, uvs: 1.5, rough: 0.88, jit: 0.05 });
    // 框架
    for (const yy of [s * 0.1, s * 0.9]) {
      for (const sz of [-1, 1]) S.box(s + 0.04, s * 0.12, 0.05, 0, yy, sz * (s / 2 + 0.005), d, { l: L_WOOD, uvs: 1.2 });
      for (const sx of [-1, 1]) S.box(0.05, s * 0.12, s + 0.04, sx * (s / 2 + 0.005), yy, 0, d, { l: L_WOOD, uvs: 1.2 });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.08, s, 0.08, sx * (s / 2 - 0.01), s / 2, sz * (s / 2 - 0.01), d, { l: L_WOOD, uvs: 1.2 });
    // 斜撑
    for (const sz of [-1, 1]) S.box(s * 0.1, s * 1.28, 0.06, 0, s / 2, sz * (s / 2 + 0.01), l, { l: L_WOOD, uvs: 1.1, r: [0, 0, PI / 4] });
    stencil(S, o.mark || 'GH', -stencilWidth(o.mark || 'GH', s * 0.075) / 2, s * 0.38, s / 2 + 0.045, s * 0.075, mulC(COL.black, 3.5), 'z+', { uvs: 0.9 });
  },

  drum(S, o = {}) {
    const c = o.color || COL.olive, h = o.h || 0.92, r = o.r || 0.32;
    S.cyl(r, h, 0, h / 2, 0, c, { n: 10, l: L_METAL, rough: 0.56, uvs: 0.9, jit: 0.05 });
    for (const y of [0.06, h * 0.36, h * 0.66, h - 0.05]) S.cyl(r + 0.012, 0.035, 0, y, 0, mulC(c, 0.6), { n: 10, l: L_METAL, rough: 0.5 });
    S.cyl(r * 0.28, 0.03, r * 0.45, h + 0.01, 0, COL.steelD, { n: 8, l: L_METAL });
    S.cyl(r * 0.3, 0.02, -r * 0.4, h + 0.01, 0, COL.steelD, { n: 8, l: L_METAL });
    if (o.lie) { /* 由外层旋转 */ }
    const rc = mixC(COL.rust, c, 0.4);
    S.box(r * 0.9, 0.2, 0.02, (soupRng() - 0.5) * r, h * 0.4, r + 0.005, rc, { l: L_RUST, rough: 0.9, jit: 0.15 });
  },

  barrier(S, o = {}) {
    const L = o.len || 3.2, H = o.h || 1.05, W = 0.62;
    const c = o.color || COL.concrete;
    S.box(L, 0.24, W, 0, 0.12, 0, mulC(c, 0.9), { l: L_CONCRETE, uvs: 0.7 });
    S.box(L, 0.36, W * 0.78, 0, 0.42, 0, c, { l: L_CONCRETE, uvs: 0.7 });
    S.box(L, 0.3, W * 0.56, 0, 0.74, 0, mulC(c, 1.04), { l: L_CONCRETE, uvs: 0.7 });
    S.box(L, 0.16, W * 0.5, 0, 0.95, 0, mulC(c, 0.96), { l: L_CONCRETE, uvs: 0.7 });
    // 反光条 / 警示漆
    for (let i = 0; i < 4; i++) {
      const x = -L / 2 + 0.5 + i * (L / 4);
      S.box(0.42, 0.16, W * 0.58, x, 0.74, 0, i % 2 ? COL.hazard : COL.hazardD, { l: L_PLAIN, rough: 0.7, jit: 0.06, uvs: 1.2 });
    }
    S.box(L + 0.01, 0.05, W * 0.5, 0, 1.045, 0, mulC(c, 1.1), { l: L_CONCRETE, uvs: 0.6 });
    // 顶部掉角
    if (o.worn !== false) S.box(0.4, 0.12, 0.3, L / 2 - 0.3, 1.02, 0.1, mulC(c, 0.8), { l: L_CONCRETE, rough: 1, jit: 0.2 });
  },

  sandbags(S, o = {}) {
    const L = o.len || 3.0, rows = o.rows || 3, c = o.color || COL.sand;
    for (let r = 0; r < rows; r++) {
      const n = Math.max(2, Math.round(L / 0.46));
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + (i + 0.5) * (L / n) + (r % 2 ? 0.08 : 0) + (soupRng() - 0.5) * 0.05;
        const y = 0.12 + r * 0.24;
        S.ico(0.2, x, y, (soupRng() - 0.5) * 0.06, mulC(c, 0.85 + soupRng() * 0.25),
          { sc: [1.25, 0.72, 1.0], l: L_CLOTH, uvs: 2.2, jit: 0.08, rough: 0.96, d: 1 });
      }
    }
    S.box(L, 0.06, 0.6, 0, 0.03, 0, mulC(COL.sandD, 0.9), { l: L_CLOTH, uvs: 1.2, jit: 0.05 });
  },

  lamp(S, o = {}) {
    const h = o.h || 4.85, c = COL.steelD;
    S.cyl(0.16, 0.14, 0, 0.07, 0, COL.concreteD, { n: 8, l: L_CONCRETE, uvs: 1.4 });
    S.cyl(0.075, h, 0, h / 2, 0, c, { n: 8, l: L_METAL, rough: 0.56 });
    S.cyl(0.11, 0.07, 0, h - 0.1, 0, c, { n: 8, l: L_METAL, rough: 0.56 });
    const dir = o.armDir === undefined ? 1 : o.armDir;
    S.box(0.9, 0.09, 0.09, dir * 0.42, h - 0.08, 0, c, { l: L_METAL, rough: 0.56 });
    S.box(0.5, 0.14, 0.28, dir * 0.85, h - 0.16, 0, mulC(c, 0.8), { l: L_METAL, rough: 0.5 });
    S.box(0.42, 0.03, 0.2, dir * 0.85, h - 0.245, 0, COL.lamp, { l: L_PLAIN, emis: 0.9, jit: 0, uvs: 1 });
    S.box(0.5, 0.05, 0.3, dir * 0.85, h - 0.105, 0, c, { l: L_METAL, rough: 0.5 });
    // 告示牌
    S.box(0.4, 0.28, 0.03, 0, 2.1, 0.1, COL.canvas, { l: L_CLOTH, uvs: 1.1 });
    stencil(S, 'DANGER', -stencilWidth('DANGER', 0.035) / 2, 2.03, 0.12, 0.035, mulC(COL.hazard, 1.0), 'z+', { uvs: 1.2 });
  },

  forklift(S, o = {}) {
    const c = o.color || C(0xb08a3a), d = mulC(c, 0.6), tire = COL.black;
    S.box(1.55, 0.55, 1.05, 0, 0.58, 0, c, { l: L_METAL, rough: 0.55, uvs: 1.2 });
    S.box(0.55, 0.6, 1.0, -0.45, 0.62, 0, d, { l: L_METAL, rough: 0.6 });
    S.box(0.5, 0.35, 0.7, 0.2, 1.0, 0, mulC(c, 0.8), { l: L_METAL, rough: 0.6 });
    S.box(0.45, 0.12, 0.5, 0.05, 1.22, 0, COL.black, { l: L_PLAIN, uvs: 1 });
    // 护顶架
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.45, 0.45]) S.box(0.06, 1.35, 0.06, sx, 1.5, sz, d, { l: L_METAL });
    S.box(1.2, 0.07, 1.0, 0, 2.2, 0, d, { l: L_METAL });
    // 门架与货叉
    for (const sz of [-0.32, 0.32]) S.box(0.12, 2.5, 0.12, 0.95, 1.35, sz, COL.steelD, { l: L_METAL, rough: 0.5 });
    S.box(0.14, 0.25, 0.85, 0.95, 2.45, 0, COL.steelD, { l: L_METAL });
    for (const sz of [-0.25, 0.25]) S.box(1.2, 0.07, 0.16, 1.55, 0.13, sz, COL.steel, { l: L_METAL, rough: 0.45 });
    // 轮
    for (const sx of [-0.45, 0.55]) for (const sz of [-0.53, 0.53]) {
      S.cyl(0.34, 0.2, sx, 0.34, sz, tire, { n: 10, l: L_PLAIN, rough: 0.95, r: [HPI, 0, 0] });
      S.cyl(0.16, 0.22, sx, 0.34, sz, COL.steelD, { n: 8, l: L_METAL, rough: 0.4, r: [HPI, 0, 0] });
    }
    S.box(0.2, 0.12, 0.12, -0.7, 1.5, 0, COL.hazard, { l: L_PLAIN, emis: 0.05 });
    stencil(S, 'GH-07', -0.5, 0.72, 0.535, 0.05, COL.black, 'z+', { uvs: 1 });
  },

  trailer(S, o = {}) {
    const c = o.color || COL.olive, box = o.boxColor || COL.rust;
    // 拖车平板 + 集装箱
    S.box(7.6, 0.22, 2.5, 0, 1.0, 0, COL.steelD, { l: L_METAL, rough: 0.6 });
    S.box(6.1, 2.55, 2.44, 0.2, 2.25, 0, box, { l: L_RUST, uvs: 0.5, jit: 0.02 });
    for (let i = -2; i <= 2; i++) S.box(0.06, 2.3, 2.5, i * 1.2, 2.2, 0, mulC(box, 0.7), { l: L_RUST, uvs: 0.6 });
    for (const sz of [-1, 1]) for (const x of [-2.6, -0.9, 0.9, 2.6]) S.cyl(0.42, 0.26, x, 0.42, sz * 1.22, COL.black, { n: 10, l: L_PLAIN, rough: 0.95, r: [HPI, 0, 0] });
    S.box(0.8, 0.5, 2.2, -3.5, 0.9, 0, c, { l: L_METAL, rough: 0.55 });
    S.box(0.12, 0.4, 0.16, -3.95, 0.95, 0, COL.hazard, { l: L_PLAIN });
    stencil(S, 'GH 4419', -1.4, 1.7, 1.235, 0.07, COL.paint, 'z+', { uvs: 1 });
  },

  railcar(S, o = {}) {
    const len = o.len || 10, c = o.color || COL.rust, dark = mulC(c, 0.52);
    S.box(3.0, 0.3, len, 0, 0.85, 0, COL.steelD, { l: L_METAL, rough: 0.65 });
    for (const z of [-len * 0.32, len * 0.32]) for (const x of [-1.25, 1.25]) {
      S.cyl(0.45, 0.22, x, 0.45, z, COL.steelD, { n: 10, l: L_METAL, r: [0, 0, HPI], rough: 0.7 });
      S.cyl(0.23, 0.25, x, 0.45, z, COL.rustD, { n: 8, l: L_RUST, r: [0, 0, HPI] });
    }
    if (o.tanker) {
      S.cyl(1.38, len - 0.5, 0, 2.2, 0, c, { n: 12, l: L_RUST, r: [HPI, 0, 0], rough: 0.7 });
      for (const z of [-len * 0.32, 0, len * 0.32]) S.cyl(1.42, 0.12, 0, 2.2, z, dark, { n: 12, l: L_METAL, r: [HPI, 0, 0] });
      S.box(0.8, 0.22, 0.8, 0, 3.62, 0, COL.steelD, { l: L_METAL });
    } else {
      S.box(2.8, 2.6, len - 0.2, 0, 2.28, 0, c, { l: L_RUST, uvs: 0.55, rough: 0.82 });
      S.box(2.95, 0.16, len, 0, 3.65, 0, dark, { l: L_METAL });
      for (const x of [-1.43, 1.43]) {
        for (let z = -len / 2 + 0.5; z < len / 2; z += 1.1) S.box(0.08, 2.55, 0.08, x, 2.3, z, dark, { l: L_METAL });
        S.box(0.1, 2.3, 2.2, x, 2.2, 0, mulC(c, 0.8), { l: L_RUST, uvs: 0.7 });
      }
      stencil(S, 'IRON  08', 1.46, 2.6, 3, 0.12, COL.paint, 'x+', { uvs: 0.8 });
    }
    for (const z of [-len / 2 - 0.25, len / 2 + 0.25]) S.box(0.45, 0.25, 0.6, 0, 0.72, z, COL.steelD, { l: L_METAL });
  },

  tires(S, o = {}) {
    const n = o.n || 4;
    for (let i = 0; i < n; i++) {
      S.add(gTorus(10, 0.32, 5), { s: [0.55, 0.55, 0.55], p: [0, 0.18 + i * 0.3, 0], c: mulC(COL.black, 2.2), l: L_PLAIN, rough: 0.95, r: [HPI, 0, 0], jit: 0.03 });
      S.add(gTorus(10, 0.2, 4), { s: [0.4, 0.4, 0.4], p: [0, 0.18 + i * 0.3, 0], c: COL.steelD, l: L_METAL, rough: 0.5, r: [HPI, 0, 0] });
    }
  },

  pallet(S, o = {}) {
    const c = COL.woodL, d = COL.woodD;
    for (let i = 0; i < 5; i++) S.box(1.2, 0.035, 0.16, 0, 0.14, -0.48 + i * 0.24, mulC(c, 0.85 + soupRng() * 0.2), { l: L_WOOD, uvs: 1.6 });
    for (let i = 0; i < 3; i++) S.box(1.2, 0.1, 0.1, 0, 0.06, -0.44 + i * 0.44, d, { l: L_WOOD, uvs: 1.4 });
    S.box(1.1, 0.03, 1.0, 0, 0.03, 0, d, { l: L_WOOD, uvs: 1.2 });
    if (o.boxed) S.box(0.8, 0.6, 0.8, 0.1, 0.45, 0.05, COL.canvas, { l: L_CLOTH, uvs: 1.2 });
  },

  dumpster(S, o = {}) {
    const c = o.color || COL.teal, d = mulC(c, 0.6);
    S.box(2.0, 1.1, 1.1, 0, 0.72, 0, c, { l: L_METAL, rough: 0.7, uvs: 0.8 });
    S.box(2.04, 0.1, 1.14, 0, 1.3, 0, d, { l: L_METAL, rough: 0.6 });
    for (const sz of [-0.58, 0.58]) S.cyl(0.15, 0.16, -0.75, 0.17, sz, COL.black, { n: 8, l: L_PLAIN, r: [HPI, 0, 0] });
    stencil(S, 'WASTE', -stencilWidth('WASTE', 0.05) / 2, 0.65, 0.56, 0.05, COL.paint, 'z+', { uvs: 1 });
  },

  fence(S, o = {}) {
    const L = o.len || 3.2, H = o.h || 2.2, c = COL.steelD;
    for (let i = 0; i <= 2; i++) S.box(0.08, H, 0.08, -L / 2 + i * L / 2, H / 2, 0, c, { l: L_METAL, rough: 0.55 });
    S.box(L, 0.06, 0.06, 0, H - 0.08, 0, c, { l: L_METAL, rough: 0.55 });
    S.box(L, 0.05, 0.05, 0, 0.22, 0, c, { l: L_METAL, rough: 0.55 });
    for (let i = 0; i < Math.floor(L / 0.22); i++) S.box(0.025, H - 0.2, 0.025, -L / 2 + 0.12 + i * 0.22, (H - 0.2) / 2 + 0.1, 0, mulC(c, 0.9), { l: L_METAL, rough: 0.6 });
    // 斜拉链网（简化成交叉细杆）
    for (let i = 0; i < Math.floor(L / 0.5); i++) seg(S, [-L / 2 + i * 0.5, 0.24, 0], [-L / 2 + i * 0.5 + 0.5, H - 0.1, 0], 0.012, 0.012, mulC(c, 0.8), { n: 3, l: L_METAL, rough: 0.7 });
  },

  cable(S, a, b, sag = 0.5, c = COL.black) {
    let prev = a;
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * PI) * sag, lerp(a[2], b[2], t)];
      seg(S, prev, p, 0.012, 0.012, c, { n: 3, l: L_PLAIN, rough: 0.9 });
      prev = p;
    }
  },
};

// ── 地面标线与贴花 ────────────────────────────────────────────
function groundQuad(S, x0, z0, x1, z1, y, c, o = {}) {
  S.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], c, o.l === undefined ? L_PLAIN : o.l, o.rough === undefined ? 0.9 : o.rough, { uvs: o.uvs === undefined ? 0.5 : o.uvs, jit: o.jit === undefined ? 0.03 : o.jit, emis: o.emis || 0 });
}
function paintLine(S, x0, z0, x1, z1, w, c, y = 0.012) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < 1e-4) return;
  const nx = -dz / len * w / 2, nz = dx / len * w / 2;
  groundQuad(S, x0 + nx, z0 + nz, x1 + nx, z1 + nz, y, c);
  groundQuad(S, x0 - nx, z0 - nz, x1 - nx, z1 - nz, y, c);
}
function paintArrow(S, x, z, dir, c, s = 1, y = 0.014) {
  const dx = Math.sin(dir), dz = Math.cos(dir), px = -dz, pz = dx;
  const tip = [x + dx * 0.9 * s, z + dz * 0.9 * s], back = [x - dx * 0.3 * s, z - dz * 0.3 * s];
  const a = [back[0] + px * 0.42 * s, back[1] + pz * 0.42 * s], b = [back[0] - px * 0.42 * s, back[1] - pz * 0.42 * s];
  S.tri([tip[0], y, tip[1]], [a[0], y, a[1]], [b[0], y, b[1]], c, L_PLAIN, 0.9, { jit: 0.02 });
  S.tri([tip[0], y, tip[1]], [b[0], y, b[1]], [a[0], y, a[1]], c, L_PLAIN, 0.9, { jit: 0.02 });
  S.tri([tip[0], y, tip[1]], [a[0], y, a[1]], [b[0], y, b[1]], c, L_PLAIN, 0.9, { jit: 0.02, uvs: 1 });
  S.tri([tip[0], y, tip[1]], [b[0], y, b[1]], [a[0], y, a[1]], c, L_PLAIN, 0.9, { jit: 0.02, uvs: 1 });
}
function hazardBand(S, x0, z0, x1, z1, w, y = 0.015) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 0.45));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const a = [x0 + dx * t0, z0 + dz * t0], b = [x0 + dx * t1, z0 + dz * t1];
    const nx = -dz / len * w / 2, nz = dx / len * w / 2;
    groundQuad(S, a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, y, i % 2 ? COL.hazard : COL.hazardD);
    groundQuad(S, a[0] - nx, a[1] - nz, b[0] - nx, b[1] - nz, y, i % 2 ? COL.hazard : COL.hazardD);
  }
}
