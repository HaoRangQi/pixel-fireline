// ─────────────────────────────────────────────────────────────
// 40-fx.js — 火线特效：枪口焰、曳光、弹着火花/灰尘、烟、爆炸、
// 地面贴花。沿用 Cinderwatch 的精灵批处理与噪声贴片着色。
// ─────────────────────────────────────────────────────────────

const SPR_VERT = `
attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iMisc;
varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc;
#ifdef LIT
uniform vec3 uLightPos[${R.NL}]; uniform vec3 uLightCol[${R.NL}]; uniform vec3 uAmb;
#endif
void main(){
  vUv = position.xy; vCol = iCol; vMisc = iMisc;
  vec2 q = position.xy; q.y += iSize.w;
  float c = cos(iSize.z), s = sin(iSize.z); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iSize.xy * 0.5;
  #ifdef LIT
  vec3 L = uAmb; for (int i = 0; i < ${R.NL}; i++) { vec3 d = uLightPos[i] - iPos; L += uLightCol[i] / (dot(d, d) + 3.0); }
  vCol.rgb *= L;
  #endif
  if (iMisc.w > 0.5) { gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(q.x, 0.0, q.y), 1.0); }
  else { vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }
}`;
const SPR_NOISE = `
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const SPR_FRAG_ADD = `
precision highp float; varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; uniform float uTime;
${SPR_NOISE}
void main(){
  int type = int(vMisc.x + 0.5); float seed = vMisc.y, age = vMisc.z; vec2 p = vUv; float r = length(p);
  vec3 col = vCol.rgb; float a = 0.0;
  if (type == 0) { a = smoothstep(1.0, 0.0, r); a *= a; }
  else if (type == 1) {
    float y = p.y * 0.5 + 0.5, t = uTime * 1.5 + seed * 17.0;
    float n1 = noise(vec2(p.x * 2.6 + seed * 7.0, y * 3.2 - t * 2.3)), n2 = noise(vec2(p.x * 5.5 - seed * 3.0, y * 6.0 - t * 3.9));
    float x = p.x + (n1 - 0.5) * 0.55 * y;
    float w = mix(0.66, 0.02, pow(y, 0.85));
    float body = 1.0 - smoothstep(w * 0.35, w, abs(x));
    float d = body * (1.08 - y) + (n1 * 0.62 + n2 * 0.38 - 0.5) * (0.28 + 0.6 * y) - smoothstep(0.0, 0.07, 0.07 - y) * 0.6;
    a = smoothstep(0.1, 0.16, d);
    col *= mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.56, 0.1), smoothstep(0.26, 0.3, d));
    col = mix(col, vCol.rgb * vec3(1.0, 0.86, 0.42), smoothstep(0.46, 0.52, d));
    col = mix(col, vCol.rgb * vec3(1.15, 1.05, 0.8), smoothstep(0.7, 0.78, d));
  }
  else if (type == 2) { a = pow(max(0.0, 1.0 - r), 2.4); }
  else if (type == 3) {
    float n = noise(p * 2.4 + seed * 13.0 + vec2(0.0, -age * 1.6)) * 0.6 + noise(p * 5.2 - seed * 7.0) * 0.4;
    float d = (1.0 - r) + (n - 0.5) * 0.95 - age * 0.95;
    a = smoothstep(0.02, 0.1, d);
    vec3 hot = mix(vec3(0.9, 0.2, 0.03), vec3(1.0, 0.62, 0.16), smoothstep(0.16, 0.24, d));
    hot = mix(hot, vec3(1.1, 0.95, 0.7), smoothstep(0.42, 0.52, d));
    col *= hot * (1.0 - age * 0.55);
  }
  else if (type == 4) { float R0 = 0.25 + 0.75 * sqrt(age); a = smoothstep(0.14, 0.0, abs(r - R0)) * (1.0 - age) * (1.0 - age); }
  else if (type == 5) { float th = atan(p.y, p.x); a = pow(max(0.0, 1.0 - r), 1.6) * (0.25 + 0.75 * pow(abs(cos(th * 2.5 + seed)), 6.0)) * (1.0 - age); a += pow(max(0.0, 1.0 - r * 2.2), 2.0); }
  else if (type == 6) { a = smoothstep(1.0, 0.0, abs(p.y)) * smoothstep(1.0, 0.3, abs(p.x)); }
  gl_FragColor = vec4(col * a * vCol.a, 1.0);
}`;
const SPR_FRAG_ALPHA = `
precision highp float; varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; uniform float uTime;
${SPR_NOISE}
void main(){
  float seed = vMisc.y, age = vMisc.z; vec2 p = vUv; float r = length(p);
  float n = noise(p * 1.7 + seed * 9.0 + vec2(0.0, -age * 0.6)) * 0.65 + noise(p * 3.9 + seed * 5.0) * 0.35;
  float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9);
  a = floor(a * 4.0 + 0.5) / 4.0;
  gl_FragColor = vec4(vCol.rgb * (0.7 + 0.5 * n), a * vCol.a);
}`;

class SpriteBatch {
  constructor(cap, lit) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [this.aPos, this.aSize, this.aCol, this.aMisc]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iSize', this.aSize); g.setAttribute('iCol', this.aCol); g.setAttribute('iMisc', this.aMisc);
    const uniforms = { uTime: SH.uTime };
    if (lit) { uniforms.uLightPos = { value: R.lightPos }; uniforms.uLightCol = { value: R.lightCol }; uniforms.uAmb = { value: new THREE.Vector3(0.06, 0.075, 0.1) }; }
    const m = new THREE.ShaderMaterial({
      vertexShader: SPR_VERT, fragmentShader: lit ? SPR_FRAG_ALPHA : SPR_FRAG_ADD, uniforms, defines: lit ? { LIT: 1 } : {},
      transparent: true, depthWrite: false, depthTest: true,
      blending: lit ? THREE.NormalBlending : THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = lit ? 3 : 4; this.geo = g;
    R.scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(x, y, z, w, h, rot, anchor, r, g, b, a, type, seed, age, ground) {
    if (this.n >= this.cap) return; const i = this.n++;
    const P = this.aPos.array, S = this.aSize.array, C = this.aCol.array, M = this.aMisc.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; S[i * 4] = w; S[i * 4 + 1] = h; S[i * 4 + 2] = rot; S[i * 4 + 3] = anchor;
    C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = a; M[i * 4] = type; M[i * 4 + 1] = seed; M[i * 4 + 2] = age; M[i * 4 + 3] = ground;
  }
  end() {
    this.geo.instanceCount = this.n;
    for (const a of [this.aPos, this.aSize, this.aCol, this.aMisc]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}

class SegBatch {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [this.aA, this.aB, this.aCol]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.aA); g.setAttribute('iB', this.aB); g.setAttribute('iCol', this.aCol);
    const m = new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iCol; varying vec4 vCol; varying vec2 vUv;
void main(){ vec4 a = viewMatrix * vec4(iA.xyz, 1.0), b = viewMatrix * vec4(iB.xyz, 1.0); vec2 d = b.xy - a.xy; float l = max(length(d), 1e-4); vec2 nrm = vec2(-d.y, d.x) / l;
  vec4 p = mix(a, b, position.x); p.xy += nrm * position.y * mix(iA.w, iB.w, position.x); vCol = iCol; vUv = position.xy; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `precision highp float; varying vec4 vCol; varying vec2 vUv; void main(){ float a = 1.0 - abs(vUv.y); a = a * a * (3.0 - 2.0 * a); gl_FragColor = vec4(vCol.rgb * vCol.a * (0.35 + 0.65 * a) * step(0.0, a), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.geo = g;
    R.scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(ax, ay, az, aw, bx, by, bz, bw, r, g, b, a) {
    if (this.n >= this.cap) return; const i = this.n++ * 4;
    const A = this.aA.array, Bq = this.aB.array, C = this.aCol.array;
    A[i] = ax; A[i + 1] = ay; A[i + 2] = az; A[i + 3] = aw; Bq[i] = bx; Bq[i + 1] = by; Bq[i + 2] = bz; Bq[i + 3] = bw; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = a;
  }
  end() { this.geo.instanceCount = this.n; for (const a of [this.aA, this.aB, this.aCol]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}

class DecalBatch {
  constructor(cap) {
    this.cap = cap; this.G = 4; this.next = 0; this.slots = [];
    const vps = (this.G + 1) * (this.G + 1), g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(cap * vps * 3), 3); this.uv = new THREE.BufferAttribute(new Float32Array(cap * vps * 2), 2); this.col = new THREE.BufferAttribute(new Float32Array(cap * vps * 4), 4);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    const idx = [];
    for (let s = 0; s < cap; s++) {
      this.slots.push({ life: 0, max: 1, a: 0, seed: 0, dead: true, r: 0, g: 0, b: 0 });
      for (let j = 0; j <= this.G; j++) for (let i = 0; i <= this.G; i++) { const o = s * vps + j * (this.G + 1) + i; this.uv.array[o * 2] = i / this.G * 2 - 1; this.uv.array[o * 2 + 1] = j / this.G * 2 - 1; }
      for (let j = 0; j < this.G; j++) for (let i = 0; i < this.G; i++) { const a = s * vps + j * (this.G + 1) + i, b = a + 1, c = a + this.G + 2, d = a + this.G + 1; idx.push(a, d, c, a, c, b); }
    }
    g.setAttribute('position', this.pos); g.setAttribute('uv', this.uv); g.setAttribute('aCol', this.col); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: 'attribute vec4 aCol; varying vec4 vCol; varying vec2 vUv; void main(){ vCol = aCol; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `precision highp float; varying vec4 vCol; varying vec2 vUv; ${SPR_NOISE}
void main(){ float r = length(vUv); float sd = floor(vCol.a); float al = fract(vCol.a) * 1.02; float n = noise(vUv * 3.0 + sd * 3.7) * 0.6 + noise(vUv * 7.0 + sd) * 0.4;
  float a = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.8); float th = atan(vUv.y, vUv.x); a *= 0.75 + 0.25 * noise(vec2(th * 3.0, sd));
  gl_FragColor = vec4(vCol.rgb, a * al); }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.vps = vps;
    R.scene.add(this.mesh);
  }
  add(x, z, size, r, g, b, alpha, life, y = 0.045) {
    const s = this.next; this.next = (this.next + 1) % this.cap; const sl = this.slots[s];
    sl.life = life; sl.max = life; sl.a = alpha; sl.seed = Math.floor(rnd() * 90) + 1; sl.r = r; sl.g = g; sl.b = b; sl.dead = false;
    const P = this.pos.array, rot = rnd() * TAU, cs = Math.cos(rot), sn = Math.sin(rot);
    for (let j = 0; j <= this.G; j++) for (let i = 0; i <= this.G; i++) {
      const o = (s * this.vps + j * (this.G + 1) + i) * 3, lx = (i / this.G * 2 - 1) * size, lz = (j / this.G * 2 - 1) * size, wx = x + lx * cs - lz * sn, wz = z + lx * sn + lz * cs;
      P[o] = wx; P[o + 1] = y; P[o + 2] = wz;
    }
    this.pos.needsUpdate = true;
  }
  update(dt) {
    const C = this.col.array;
    for (let s = 0; s < this.cap; s++) {
      const sl = this.slots[s]; if (sl.dead) continue;
      sl.life -= dt; const k = sl.life <= 0 ? 0 : Math.min(1, sl.life / (sl.max * .25)) * sl.a; if (sl.life <= 0) sl.dead = true;
      for (let v = 0; v < this.vps; v++) { const o = (s * this.vps + v) * 4; C[o] = sl.r; C[o + 1] = sl.g; C[o + 2] = sl.b; C[o + 3] = sl.seed + Math.min(.97, k); }
    }
    this.col.needsUpdate = true;
  }
}

// ── 粒子状态 ─────────────────────────────────────────────────
const FX = { add: null, lit: null, seg: null, decal: null, parts: [], tracers: [], seed: 0, t: 0, ambient: 0 };

function initFX() {
  FX.add = new SpriteBatch(800, false);
  FX.lit = new SpriteBatch(320, true);
  FX.seg = new SegBatch(160);
  FX.decal = new DecalBatch(110);
  for (let i = 0; i < 900; i++) FX.parts.push({ on: false });
}

function _part(batch) {
  let p = null;
  for (let i = 0; i < FX.parts.length; i++) { const q = FX.parts[i]; if (!q.on) { p = q; break; } }
  if (!p) return null;
  p.on = true; p.lit = batch; p.seed = (FX.seed = (FX.seed + 1) % 97);
  return p;
}

function spawnSprite(batch, x, y, z, vx, vy, vz, life, w0, w1, h0, h1, r, g, b, a, type, grav = 0, drag = 1, ground = 0, rot = 0, spin = 0) {
  const p = _part(batch); if (!p) return;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = p.max = life;
  p.w0 = w0; p.w1 = w1; p.h0 = h0; p.h1 = h1; p.r = r; p.g = g; p.b = b; p.a = a; p.type = type;
  p.grav = grav; p.drag = drag; p.ground = ground; p.rot = rot; p.spin = spin;
}

function fxMuzzle(x, y, z, dx, dy, dz) {
  spawnSprite(FX.add, x, y, z, dx * 0.5, dy * 0.5, dz * 0.5, 0.055, 0.62, 0.9, 0.62, 0.9, 3.2, 2.4, 1.2, 1, 5, 0, 0.6, 0);
  spawnSprite(FX.add, x, y, z, 0, 0, 0, 0.14, 0.16, 0.3, 0.16, 0.3, 2.8, 1.8, 0.8, 0.9, 0);
  spawnSprite(FX.lit, x + dx * 0.1, y + 0.05, z + dz * 0.1, dx * 0.35, 0.35, dz * 0.35, 0.4, 0.1, 0.5, 0.1, 0.5, 0.42, 0.36, 0.28, 0.28, 3, -0.4, 0.9, 0);
  lightFlash(x, y, z, 0xffb060, 34, 0.09, 11);
}

function fxTracer(ax, ay, az, bx, by, bz, hot = 1) {
  if (FX.tracers.length > 90) FX.tracers.shift();
  FX.tracers.push({ ax, ay, az, bx, by, bz, t: 0, life: 0.09, hot });
}

function fxImpact(x, y, z, nx, ny, nz, kind = 'concrete', scale = 1) {
  const c = kind === 'metal' ? [2.2, 1.6, 0.9] : kind === 'wood' ? [1.4, 1.0, 0.6] : kind === 'flesh' ? [1.4, 0.5, 0.4] : [1.5, 1.35, 1.15];
  // 火花
  const n = kind === 'metal' ? 7 : 3;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, sp = 1.4 + rnd() * 3.2;
    spawnSprite(FX.add, x, y, z, nx * sp * 0.6 + Math.cos(a) * sp * 0.5, ny * sp * 0.6 + rnd() * 2.2, nz * sp * 0.6 + Math.sin(a) * sp * 0.5,
      0.12 + rnd() * 0.16, 0.035, 0.02, 0.035, 0.02, c[0], c[1], c[2], 1, 2, 5.5, 0.92, 1);
  }
  // 灰尘 / 碎屑
  for (let i = 0; i < 2; i++) spawnSprite(FX.lit, x + nx * 0.05, y + ny * 0.05, z + nz * 0.05,
    nx * 0.5 + (rnd() - 0.5) * 0.7, ny * 0.5 + 0.3 + rnd() * 0.5, nz * 0.5 + (rnd() - 0.5) * 0.7,
    0.5 + rnd() * 0.4, 0.14 * scale, 0.6 * scale, 0.14 * scale, 0.6 * scale, kind === 'flesh' ? 0.3 : 0.42, kind === 'flesh' ? 0.24 : 0.38, kind === 'flesh' ? 0.22 : 0.32, 0.5, 3, -0.2, 0.9, 0);
  if (ny > 0.6 && FX.decal) FX.decal.add(x, z, 0.14 + rnd() * 0.08, 0.035, 0.03, 0.028, 0.55, 14, 0.05);
}

function fxDust(x, y, z, strength = 1, lit = true) {
  for (let i = 0; i < 3; i++) spawnSprite(lit ? FX.lit : FX.add, x + (rnd() - 0.5) * 0.4, y + 0.1, z + (rnd() - 0.5) * 0.4,
    (rnd() - 0.5) * 0.9 * strength, 0.2 + rnd() * 0.4, (rnd() - 0.5) * 0.9 * strength,
    0.7 + rnd() * 0.5, 0.2, 0.8 * strength, 0.2, 0.8 * strength, 0.45, 0.4, 0.33, 0.3, 3, -0.3, 0.92, 0);
}

function fxBlood(x, y, z, nx, ny, nz) {
  for (let i = 0; i < 4; i++) spawnSprite(FX.lit, x, y, z, nx * 1.2 + (rnd() - 0.5) * 1.4, ny * 1.2 + rnd() * 1.2, nz * 1.2 + (rnd() - 0.5) * 1.4,
    0.45 + rnd() * 0.3, 0.1, 0.5, 0.1, 0.5, 0.32, 0.12, 0.1, 0.4, 3, 1.6, 0.9, 0);
  if (FX.decal) FX.decal.add(x, z, 0.28, 0.09, 0.02, 0.02, 0.45, 18, 0.05);
}

function fxExplosion(x, y, z, scale = 1) {
  lightFlash(x, y + 0.6, z, 0xff8a3a, 420 * scale, 0.34, 26 * scale);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU, sp = (0.6 + rnd() * 2.6) * scale;
    spawnSprite(FX.add, x, y + 0.3, z, Math.cos(a) * sp, 0.6 + rnd() * 2.2, Math.sin(a) * sp,
      0.3 + rnd() * 0.5, 0.7 * scale, 2.2 * scale, 0.7 * scale, 2.2 * scale, 2.4, 1.25, 0.5, 1, 3, -0.6, 0.9, 0);
  }
  for (let i = 0; i < 10; i++) {
    const a = rnd() * TAU, sp = (0.4 + rnd() * 1.6) * scale;
    spawnSprite(FX.lit, x, y + 0.5, z, Math.cos(a) * sp, 0.8 + rnd() * 1.6, Math.sin(a) * sp,
      1.2 + rnd() * 1.1, 0.7 * scale, 2.6 * scale, 0.7 * scale, 2.6 * scale, 0.1, 0.09, 0.08, 0.7, 3, -0.25, 0.94, 0);
  }
  spawnSprite(FX.add, x, y + 0.3, z, 0, 0, 0, 0.55, 2.2 * scale, 9 * scale, 2.2 * scale, 9 * scale, 2.2, 1.4, 0.7, 0.8, 4, 0, 1, 0);
  for (let i = 0; i < 18; i++) {
    const a = rnd() * TAU, sp = (3 + rnd() * 7) * scale;
    spawnSprite(FX.add, x, y + 0.35, z, Math.cos(a) * sp, 2 + rnd() * 5, Math.sin(a) * sp,
      0.24 + rnd() * 0.4, 0.09, 0.05, 0.09, 0.05, 2.6, 1.7, 0.8, 1, 6, 8, 0.95, 1, rnd() * TAU, 6);
  }
  if (FX.decal) FX.decal.add(x, z, 1.6 * scale, 0.02, 0.018, 0.016, 0.8, 24, 0.05);
}

function updateFX(dt, camX, camY, camZ) {
  const t = FX.t += dt;
  for (const p of FX.parts) {
    if (!p.on) continue;
    p.life -= dt;
    if (p.life <= 0) { p.on = false; continue; }
    p.vy -= p.grav * dt;
    p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60); p.vz *= Math.pow(p.drag, dt * 60);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.03 && p.ground) { p.y = 0.03; p.vy *= -0.24; p.vx *= 0.7; p.vz *= 0.7; }
    p.rot += p.spin * dt;
  }
  // 环境尘
  FX.ambient -= dt;
  if (FX.ambient <= 0) {
    FX.ambient = 0.05;
    spawnSprite(FX.lit, camX + (rnd() - 0.5) * 22, 0.4 + rnd() * 4.5, camZ + (rnd() - 0.5) * 22,
      (rnd() - 0.5) * 0.2, 0.03 + rnd() * 0.1, (rnd() - 0.5) * 0.2, 5 + rnd() * 4, 0.03, 0.09, 0.03, 0.09, 0.55, 0.48, 0.38, 0.22, 2, 0, 1, 0);
  }
  // 绘制
  FX.add.begin(); FX.lit.begin();
  for (const p of FX.parts) {
    if (!p.on) continue;
    const age = 1 - p.life / p.max, k = 1 - age;
    const w = lerp(p.w0, p.w1, age), h = lerp(p.h0, p.h1, age);
    const a = p.a * (p.type === 3 ? 1 : Math.min(1, k * 3));
    const b = p.lit === FX.add ? FX.add : FX.lit;
    b.push(p.x, p.y, p.z, w, h, p.rot, 0, p.r, p.g, p.b, a, p.type, p.seed, age, p.ground);
  }
  FX.add.end(); FX.lit.end();
  // 曳光
  FX.seg.begin();
  for (let i = FX.tracers.length - 1; i >= 0; i--) {
    const tr = FX.tracers[i]; tr.t += dt;
    if (tr.t >= tr.life) { FX.tracers.splice(i, 1); continue; }
    const k = 1 - tr.t / tr.life;
    const tail = 0.16 + 0.12 * k;
    const ax = lerp(tr.ax, tr.bx, 1 - tail), ay = lerp(tr.ay, tr.by, 1 - tail), az = lerp(tr.az, tr.bz, 1 - tail);
    FX.seg.push(ax, ay, az, 0.012 * tr.hot, tr.bx, tr.by, tr.bz, 0.028 * tr.hot, 3.0 * k * tr.hot, 2.1 * k * tr.hot, 1.0 * k * tr.hot, 0.9);
  }
  FX.seg.end();
  FX.decal.update(dt);
}

// 子弹落点贴花（地面）可能是持久痕迹，地面高度使用 0
function fxImpactDecal(x, z, size, r, g, b) { if (FX.decal) FX.decal.add(x, z, size, r, g, b, 0.4, 20); }
