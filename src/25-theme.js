// ─────────────────────────────────────────────────────────────
// 25-theme.js — 地图材质、天空与灯光；天气/夜战组合由29-environment拥有。
// ─────────────────────────────────────────────────────────────

const MAT = { tex: null, world: null, viewmodel: null, inst: null, water: null, dark: null, glow: null, glass: null, caster: null, sky: null, backdrop: null, waterSea: null };

const THEME = {
  hemiSky: 0xb1c3d5, hemiGround: 0x747573, hemiInt: 1.65,
  sunColor: 0xffca94, sunInt: 1.8, sunDir: [-0.55, 0.34, -0.42],
  fillColor: 0xa2bcd3, fillInt: 0.85,
  fogColor: 0x4a4a55, fogDensity: 0.0045,
  skyTop: 0x18202e, skyHor: 0xb07a58, skySun: 0xffbb77, skyCloud: 0x6a5a60, skyCloudDark: 0x2a2c38,
  exposure: 1.12, saturation: 1.0, vignette: 0.14, bloomA: 0.16, bloomB: 0.12,
  lift: 0x0a1418,
  lampColor: 0xffb35a, lampInt: 165, lampDist: 19,
  mistAmb: 0x2a3440, mist: [-0.35, 0.35, 0.12, 0.075],
  gradeBloom: 255, waterSky: 0x6a5e55,
  skyCloudAmt: 0.52, skyStars: 0.22,
};
const BASE_THEME = { ...THEME };

function applyMapTheme(overrides) {
  Object.assign(THEME, BASE_THEME, overrides);
  R.scene.fog = new THREE.FogExp2(THEME.fogColor, THEME.fogDensity);
  R.renderer.setClearColor(new THREE.Color(...C(THEME.skyHor)), 1);
  const comp = R.mats.comp.uniforms;
  comp.uGrade.value.set(THEME.exposure, THEME.saturation, THEME.vignette, 1);
  comp.uLift.value.set(...C(THEME.lift));
  comp.uBloom.value.set(THEME.bloomA, THEME.bloomB, THEME.gradeBloom);
  R.mats.atmo.uniforms.uMistAmb.value.set(...C(THEME.mistAmb));
  R.mats.atmo.uniforms.uMist.value.set(...THEME.mist);
  SH.uSky.value.set(...C(THEME.waterSky));
  LT.hemi.color.setHex(THEME.hemiSky); LT.hemi.groundColor.setHex(THEME.hemiGround); LT.hemi.intensity = THEME.hemiInt;
  LT.sun.color.setHex(THEME.sunColor); LT.sun.intensity = THEME.sunInt;
  LT.sunDir.set(...THEME.sunDir).normalize(); LT.sun.position.copy(LT.sunDir).multiplyScalar(80);
  LT.fill.color.setHex(THEME.fillColor); LT.fill.intensity = THEME.fillInt;
}

function initMaterials() {
  MAT.tex = makeDetailTextures();
  SH.uTexA.value = MAT.tex.albedo;
  SH.uTexH.value = MAT.tex.height;
  MAT.world = litMaterial('world');
  MAT.viewmodel = litMaterial('viewmodel');
  MAT.inst = litMaterial('inst');
  MAT.water = litMaterial('water');
  MAT.dark = new THREE.MeshBasicMaterial({ color: 0x05070a, fog: false });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  MAT.glass = new THREE.MeshStandardMaterial({ color: 0x16202a, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.65 });
  MAT.caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
  MAT.backdrop = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });

  R.scene.fog = new THREE.FogExp2(THEME.fogColor, THEME.fogDensity);
  R.renderer.setClearColor(new THREE.Color(...C(THEME.skyHor)), 1);
  const comp = R.mats.comp.uniforms;
  comp.uGrade.value.set(THEME.exposure, THEME.saturation, THEME.vignette, 1);
  comp.uLift.value.set(...C(THEME.lift));
  comp.uBloom.value.set(THEME.bloomA, THEME.bloomB, THEME.gradeBloom);
  R.mats.atmo.uniforms.uMistAmb.value.set(...C(THEME.mistAmb));
  R.mats.atmo.uniforms.uMist.value.set(...THEME.mist);
  SH.uSky.value.set(...C(THEME.waterSky));
}

const LT = {
  hemi: null, sun: null, fill: null, lamps: [], pool: [], flashes: [], bomb: null,
  sky: null, skyMat: null, sunDir: new THREE.Vector3(), tick: 0,
};

function initLights() {
  const S = R.scene;
  LT.hemi = new THREE.HemisphereLight(THEME.hemiSky, THEME.hemiGround, THEME.hemiInt); S.add(LT.hemi);
  const sm = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 0.75 : 1;
  const sun = LT.sun = new THREE.DirectionalLight(THEME.sunColor, THEME.sunInt);
  sun.castShadow = true; sun.shadow.mapSize.set(2048 * sm, 2048 * sm);
  const sc = sun.shadow.camera;
  sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 4; sc.far = 160;
  sun.shadow.bias = -0.00055; sun.shadow.normalBias = 0.05;
  LT.sunDir.set(...THEME.sunDir).normalize();
  sun.position.copy(LT.sunDir).multiplyScalar(80);
  S.add(sun); S.add(sun.target);
  LT.fill = new THREE.DirectionalLight(THEME.fillColor, THEME.fillInt);
  LT.fill.position.set(40, 26, 40); S.add(LT.fill);
  for (let i = 0; i < 8; i++) {
    const l = new THREE.PointLight(THEME.lampColor, 0, THEME.lampDist, 2);
    l.castShadow = false; S.add(l); LT.pool.push(l);
  }
  for (let i = 0; i < 2; i++) {
    const l = new THREE.PointLight(0xffc070, 0, 18, 2); S.add(l);
    LT.flashes.push({ l, t: 1, dur: 0.12, i0: 0 });
  }
  LT.bomb = new THREE.PointLight(0xff2a1a, 0, 6, 2); S.add(LT.bomb);
}

function buildSky() {
  const uniforms = {
    uTop: { value: new THREE.Color(...C(THEME.skyTop)) }, uHor: { value: new THREE.Color(...C(THEME.skyHor)) },
    uSun: { value: new THREE.Color(...C(THEME.skySun)) }, uCloud: { value: new THREE.Color(...C(THEME.skyCloud)) },
    uCloudD: { value: new THREE.Color(...C(THEME.skyCloudDark)) }, uSunDir: { value: LT.sunDir.clone() },
    uTime: SH.uTime, uCloudAmt: { value: THEME.skyCloudAmt }, uStars: { value: THEME.skyStars },
  };
  LT.skyMat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float;
varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uCloud; uniform vec3 uCloudD; uniform vec3 uSunDir; uniform float uTime; uniform float uCloudAmt; uniform float uStars;
float ih(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float inoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(ih(i), ih(i+vec2(1,0)), f.x), mix(ih(i+vec2(0,1)), ih(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0, n = 0.0; for (int i = 0; i < 5; i++){ s += a * inoise(p); n += a; p *= 2.03; a *= 0.5; } return s / n; }
void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uTop, pow(h, 0.5));
  if (d.y < 0.0) col = mix(uHor, uHor * 0.55, min(1.0, -d.y * 5.0));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSun * (pow(sd, 3.0) * 0.075 + pow(sd, 28.0) * 0.34 + pow(sd, 700.0) * 2.2);
  col += vec3(0.55, 0.62, 0.8) * step(0.9995, ih(floor(d.xz * 900.0))) * smoothstep(0.28, 0.7, d.y) * uStars;
  if (d.y > 0.01) {
    vec2 cp = d.xz / (d.y + 0.15);
    vec2 drift = vec2(uTime * 0.0022, uTime * 0.0009);
    float cl = fbm(cp * 0.55 + drift) * 0.66 + fbm(cp * 1.5 - drift * 1.6) * 0.34;
    float mask = smoothstep(0.55 - uCloudAmt * 0.12, 0.76, cl) * smoothstep(0.01, 0.14, d.y) * smoothstep(0.9, 0.28, d.y + 0.06);
    float shade = smoothstep(0.52, 0.84, cl);
    vec3 cc = mix(uCloudD, uCloud, shade);
    cc += uSun * pow(sd, 5.0) * 0.32;
    col = mix(col, cc, mask * 0.7);
  }
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 40, 20), LT.skyMat);
  mesh.frustumCulled = false; mesh.renderOrder = -100;
  LT.sky = mesh; MAP.group.add(mesh);
}

function lightFlash(x, y, z, color, intensity, dur, range = 16) {
  let best = LT.flashes[0];
  for (const f of LT.flashes) { if (f.t >= 1) { best = f; break; } if (f.l.intensity < best.l.intensity) best = f; }
  best.l.position.set(x, y, z); best.l.color.set(color); best.l.distance = range;
  best.i0 = intensity; best.t = 0; best.dur = dur; best.l.intensity = intensity;
}

function collectMistLights() {
  let k = 0;
  const put = (l, gain) => {
    if (k >= R.NL) return;
    R.lightPos[k].copy(l.position);
    R.lightCol[k].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * gain);
    k++;
  };
  for (const f of LT.flashes) if (f.l.intensity > 0) put(f.l, 0.05);
  if (LT.bomb.intensity > 0) put(LT.bomb, 0.03);
  if (typeof ENV !== 'undefined') for (const e of ENV.keyLights) if (e.light.intensity > 0) put(e.light, 0.08);
  const lit = LT.pool.filter(l => l.intensity > 0).sort((a, b) => b.intensity - a.intensity);
  for (const l of lit) put(l, 0.1);
  for (; k < R.NL; k++) R.lightCol[k].set(0, 0, 0);
}

function updateAtmosphere(dt, t) {
  SH.uTime.value = t;
  SH.uWind.value = 0.55 + Math.sin(t * 0.06) * 0.1;
  // 钠灯：轻微闪烁，不是每盏都开满
  for (let i = 0; i < LT.pool.length; i++) {
    const l = LT.pool[i], e = MAP.lamps[i];
    if (!e) { l.intensity = 0; continue; }
    l.position.set(e.x, e.y, e.z);
    l.color.setHex(e.color || THEME.lampColor);
    l.distance = e.dist || THEME.lampDist;
    const fl = 0.92 + 0.06 * n1(t * 5.5 + i * 7.3, i) + 0.02 * n1(t * 19 + i, i + 3);
    l.intensity = (e.intensity || THEME.lampInt) * fl * (e.on === undefined ? 1 : e.on);
  }
  for (const f of LT.flashes) {
    if (f.t < 1) { f.t += dt / f.dur; const k = Math.max(0, 1 - f.t); f.l.intensity = f.i0 * k * k; }
    else f.l.intensity = 0;
  }
  if (LT.sky) {
    LT.sky.position.copy(R.cam.position);
    const su = LT.skyMat.uniforms;
    su.uTime.value = t;
    su.uSunDir.value.copy(LT.sunDir);
  }
  if (typeof updateBattleEnvironment === 'function') updateBattleEnvironment(dt, t);
  collectMistLights();
  R.mats.atmo.uniforms.uTime.value = t;
}
