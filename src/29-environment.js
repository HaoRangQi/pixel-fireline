// 29-environment.js — 单场天气、夜战照明和公平可见度；不拥有地图/AI/战斗状态。
const ENV = {
  mapId: null, weather: 'clear', timeOfDay: 'day', flashlight: false,
  root: null, torch: null, keyLights: [], precipitation: null, floorGrid: null,
  direction: new THREE.Vector3(), origin: new THREE.Vector3(),
};

function environmentTheme(weather, timeOfDay) {
  const theme = { ...BASE_THEME, ...MAP.descriptor.theme };
  if (weather === 'rain') Object.assign(theme, {
    hemiInt: theme.hemiInt * .78, sunInt: theme.sunInt * .32, fillInt: theme.fillInt * .75,
    skyTop: 0x384b5c, skyHor: 0x8d9da3, skyCloud: 0xa7b5bc, skyCloudDark: 0x3c505f,
    skyCloudAmt: .98, skyStars: 0, fogColor: 0x71848e, fogDensity: .011, waterSky: 0x536975,
    mistAmb: 0x617a89, mist: [-.35, .22, .035, .03],
  });
  else if (weather === 'fog') Object.assign(theme, {
    hemiInt: theme.hemiInt * .9, sunInt: theme.sunInt * .52,
    skyTop: 0x98abb7, skyHor: 0xb5c2c6, skyCloud: 0xbac7cb, skyCloudDark: 0x8e9fa9,
    skyCloudAmt: .85, skyStars: 0, fogColor: 0xa0b3bd, fogDensity: .0255,
    mistAmb: 0x8eabb7, mist: [-.35, .3, .055, .045], waterSky: 0x8cabb7,
  });
  else if (weather === 'snow') Object.assign(theme, {
    hemiInt: theme.hemiInt * .88, sunInt: theme.sunInt * .45,
    skyTop: 0x6e849a, skyHor: 0xbdccd5, skyCloud: 0xc8d4db, skyCloudDark: 0x748d9f,
    skyCloudAmt: .86, skyStars: 0, fogColor: 0x9bb4c5, fogDensity: .013,
    mistAmb: 0x8ba7bb, mist: [-.35, .2, .03, .025], waterSky: 0x819eb3,
  });
  if (timeOfDay === 'night') Object.assign(theme, {
    hemiSky: 0x718aa5, hemiGround: 0x1a2734, hemiInt: .42,
    sunColor: 0xa8bfd7, sunInt: weather === 'clear' ? .27 : .18, sunDir: [-.42, .7, -.2],
    fillColor: 0x6f8fab, fillInt: .1, skyTop: 0x040a15, skyHor: 0x17283e,
    skySun: 0x68839f, skyCloud: 0x34465a, skyCloudDark: 0x101b2b,
    skyCloudAmt: weather === 'clear' ? .3 : .9, skyStars: weather === 'clear' ? .75 : .1,
    fogColor: 0x142235, fogDensity: Math.max(.006, theme.fogDensity),
    exposure: Math.max(.98, theme.exposure), saturation: .92, lift: 0x03080d,
    lampInt: Math.max(170, theme.lampInt), mistAmb: 0x172c43, mist: [-.35, .2, .03, .02], waterSky: 0x0d2032,
  });
  return theme;
}

function syncEnvironmentPalette() {
  if (LT.skyMat) {
    const u = LT.skyMat.uniforms;
    for (const [key, field] of [['uTop', 'skyTop'], ['uHor', 'skyHor'], ['uSun', 'skySun'], ['uCloud', 'skyCloud'], ['uCloudD', 'skyCloudDark']]) u[key].value.set(...C(THEME[field]));
    u.uCloudAmt.value = THEME.skyCloudAmt; u.uStars.value = THEME.skyStars;
  }
  MAT.backdrop.color.setHex(ENV.timeOfDay === 'night' ? 0x425774 : ENV.weather === 'rain' ? 0xb8c3ca : 0xffffff);
  if (MAP.sea) {
    const u = MAP.sea.material.uniforms;
    const base = MAP.sea.userData.environmentPalette ||= { deep: u.uDeep.value.clone(), sky: u.uSky.value.clone(), sun: u.uSun.value.clone() };
    const night = ENV.timeOfDay === 'night';
    u.uDeep.value.copy(base.deep); u.uSky.value.copy(base.sky); u.uSun.value.copy(base.sun);
    if (night) { u.uDeep.value.set(...C(0x07111c)); u.uSky.value.set(...C(THEME.waterSky)); u.uSun.value.set(...C(0x52677d)); }
    else if (ENV.weather !== 'clear') { u.uSky.value.set(...C(THEME.waterSky)); u.uSun.value.multiplyScalar(.35); }
    u.uFog.value.set(...C(THEME.fogColor)); u.uFogD.value = THEME.fogDensity; u.uSunDir.value.copy(LT.sunDir);
  }
}

function clearBattleEnvironment() {
  if (ENV.root) {
    ENV.root.traverse(node => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) node.material.dispose();
      if (node.isLight && node.shadow) node.shadow.dispose();
    });
    ENV.root.removeFromParent();
  }
  ENV.root = ENV.torch = ENV.precipitation = ENV.floorGrid = null;
  ENV.keyLights = []; ENV.flashlight = false; ENV.mapId = null;
}

function environmentSpot(color, intensity, distance, angle, shadowSize) {
  const light = new THREE.SpotLight(color, intensity, distance, angle, .65, 2);
  light.castShadow = true; light.shadow.mapSize.set(shadowSize, shadowSize);
  light.shadow.camera.near = .15; light.shadow.camera.far = distance;
  light.shadow.bias = -.00025; light.shadow.normalBias = .035;
  ENV.root.add(light, light.target);
  return light;
}
function nightLampPosition(index) { return MAP.lampGlows[index]?.position || MAP.lamps[index]; }

function applyBattleEnvironment(rules) {
  clearBattleEnvironment();
  ENV.weather = ['clear', 'rain', 'fog', 'snow'].includes(rules.weather) ? rules.weather : 'clear';
  ENV.timeOfDay = rules.timeOfDay === 'night' ? 'night' : 'day'; ENV.mapId = MAP.id;
  ENV.root = new THREE.Group(); ENV.root.name = 'fireline-environment'; R.scene.add(ENV.root);
  applyMapTheme(environmentTheme(ENV.weather, ENV.timeOfDay)); syncEnvironmentPalette();
  if (ENV.timeOfDay === 'night') {
    // Two existing fixtures illuminate the actual sites; the remaining pool lights keep their budget.
    const selected = new Set();
    for (const site of Object.values(MAP.sites)) {
      let index = -1, distance = Infinity;
      for (let i = 0; i < MAP.lamps.length; i++) {
        const e = MAP.lamps[i], d = dist2(e.x, e.z, site.x, site.z);
        if (!selected.has(i) && d < distance) { distance = d; index = i; }
      }
      if (index < 0) continue;
      selected.add(index); const e = MAP.lamps[index], p = nightLampPosition(index);
      const light = environmentSpot(e.color || THEME.lampColor, 0, e.dist || THEME.lampDist, 1.12, 512);
      light.position.set(p.x, p.y - .05, p.z); light.target.position.set(p.x, p.y - 8, p.z);
      ENV.keyLights.push({ index, light });
    }
    ENV.torch = environmentSpot(0xd7e5ed, 0, 32, .32, 1024); ENV.flashlight = true;
  }
  if (ENV.weather === 'rain' || ENV.weather === 'snow') {
    buildPrecipitationFloor(); buildPrecipitation();
  }
  updateBattleEnvironment(0, SH.uTime.value);
}

function toggleFlashlight() {
  if (ENV.timeOfDay !== 'night' || !PLAYER.alive) return false;
  ENV.flashlight = !ENV.flashlight;
  updateBattleEnvironment(0, SH.uTime.value);
  return ENV.flashlight;
}

// Half-metre conservative cells stop drops at roofs, stairs and raised solids without per-drop raycasts.
function buildPrecipitationFloor() {
  const cell = .5, half = MAP.half + 24, size = Math.ceil(half * 2 / cell), heights = new Float32Array(size * size);
  for (const b of MAP.colliders) {
    if (b.y1 <= 0) continue;
    const x0 = clamp(Math.floor((b.x0 + half) / cell), 0, size - 1), x1 = clamp(Math.floor((b.x1 + half) / cell), 0, size - 1);
    const z0 = clamp(Math.floor((b.z0 + half) / cell), 0, size - 1), z1 = clamp(Math.floor((b.z1 + half) / cell), 0, size - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) heights[z * size + x] = Math.max(heights[z * size + x], b.y1 + .015);
  }
  ENV.floorGrid = { cell, half, size, heights };
}
function precipitationFloorAt(x, z) {
  const g = ENV.floorGrid; if (!g) return 0;
  const ix = Math.floor((x + g.half) / g.cell), iz = Math.floor((z + g.half) / g.cell);
  return ix < 0 || iz < 0 || ix >= g.size || iz >= g.size ? 0 : g.heights[iz * g.size + ix];
}

function buildPrecipitation() {
  const rain = ENV.weather === 'rain', count = Math.round((rain ? 420 : 260) * clamp(R.quality || 1, .55, 1));
  const random = makeRng(731 + Array.from(MAP.id).reduce((s, c) => s + c.charCodeAt(0), 0));
  const particles = Array.from({ length: count }, () => ({ x: PLAYER.x + random() * 44 - 22, z: PLAYER.z + random() * 44 - 22, y: PLAYER.y + random() * 16, seed: random() }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * (rain ? 6 : 3)), 3).setUsage(THREE.DynamicDrawUsage));
  const material = rain ? new THREE.LineBasicMaterial({ color: ENV.timeOfDay === 'night' ? 0x789bb8 : 0x7695a8, transparent: true, opacity: .42, depthWrite: false })
    : new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(ENV.timeOfDay === 'night' ? 0x91a7b9 : 0xd8e3e9) } },
      vertexShader: 'void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(80.0/max(2.0,-p.z),1.0,4.0);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform vec3 uColor;void main(){float a=smoothstep(.5,.13,length(gl_PointCoord-.5))*.72;gl_FragColor=vec4(uColor,a);}',
    });
  const mesh = rain ? new THREE.LineSegments(geometry, material) : new THREE.Points(geometry, material);
  mesh.name = 'weather-' + ENV.weather; mesh.frustumCulled = false; mesh.renderOrder = 2; ENV.root.add(mesh);
  ENV.precipitation = { count, particles, mesh, rain };
}

function updateBattleEnvironment(dt, t) {
  if (!ENV.root) return;
  if (ENV.timeOfDay === 'night') for (let i = 0; i < MAP.lamps.length && i < LT.pool.length; i++) {
    const p = nightLampPosition(i); LT.pool[i].position.set(p.x, p.y - .05, p.z);
  }
  for (const e of ENV.keyLights) {
    const lamp = MAP.lamps[e.index], fl = .92 + .06 * n1(t * 5.5 + e.index * 7.3, e.index) + .02 * n1(t * 19 + e.index, e.index + 3);
    e.light.intensity = (lamp.intensity || THEME.lampInt) * fl * (lamp.on === undefined ? 1 : lamp.on);
    LT.pool[e.index].intensity = 0;
  }
  if (ENV.torch) {
    const eye = lerp(GAME.eye, GAME.eyeCrouch, PLAYER.crouch), cp = Math.cos(PLAYER.pitch);
    ENV.direction.set(-Math.sin(PLAYER.yaw) * cp, Math.sin(PLAYER.pitch), -Math.cos(PLAYER.yaw) * cp);
    ENV.origin.set(PLAYER.x, PLAYER.y + eye - .06, PLAYER.z);
    ENV.torch.position.copy(ENV.origin); ENV.torch.target.position.copy(ENV.origin).addScaledVector(ENV.direction, 24);
    ENV.torch.intensity = ENV.flashlight && PLAYER.alive && !UI.menuOpen ? 145 : 0;
  }
  const p = ENV.precipitation; if (!p) return;
  const center = UI.menuOpen ? R.cam.position : { x: PLAYER.x, y: PLAYER.y + GAME.eye, z: PLAYER.z };
  const positions = p.mesh.geometry.attributes.position.array;
  for (let i = 0; i < p.count; i++) {
    const f = p.particles[i], speed = p.rain ? 16 + f.seed * 7 : .8 + f.seed;
    f.x += dt * (p.rain ? 1.8 : .35 + Math.sin(t * .6 + f.seed * 30) * .5);
    f.z += dt * (p.rain ? -.65 : Math.cos(t * .4 + f.seed * 23) * .3);
    f.x = center.x + (((f.x - center.x + 22) % 44 + 44) % 44) - 22;
    f.z = center.z + (((f.z - center.z + 22) % 44 + 44) % 44) - 22;
    const floor = precipitationFloorAt(f.x, f.z) + .04; f.y -= dt * speed;
    if (f.y < floor || f.y > Math.max(center.y, floor) + 18) f.y = Math.max(center.y, floor) + 5 + f.seed * 12;
    const j = i * (p.rain ? 6 : 3); positions[j] = f.x; positions[j + 1] = f.y; positions[j + 2] = f.z;
    if (p.rain) { positions[j + 3] = f.x - .08; positions[j + 4] = f.y + .65 + f.seed * .25; positions[j + 5] = f.z + .025; }
  }
  p.mesh.geometry.attributes.position.needsUpdate = true;
}

// A pure segment test: lighting queries never overwrite the shared bullet HIT record.
function environmentLightClear(ax, ay, az, bx, by, bz) {
  const o = [ax, ay, az], d = [bx - ax, by - ay, bz - az];
  for (const c of MAP.colliders) {
    const lo = [c.x0, c.y0, c.z0], hi = [c.x1, c.y1, c.z1]; let enter = .001, exit = .999;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(d[k]) < 1e-8) { if (o[k] < lo[k] || o[k] > hi[k]) { exit = -1; break; } }
      else { const a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b)); }
      if (enter > exit) break;
    }
    if (enter <= exit) return false;
  }
  return true;
}

function environmentVisibilityAt(x, y, z) {
  const weather = { clear: 1, rain: .82, fog: .62, snow: .84 }[ENV.weather];
  if (ENV.timeOfDay !== 'night') return weather;
  let light = .22;
  for (let i = 0; i < MAP.lamps.length; i++) {
    const e = MAP.lamps[i], p = nightLampPosition(i);
    if (e.on === 0) continue;
    const d = Math.hypot(x - p.x, y - (p.y - .05), z - p.z), range = (e.dist || THEME.lampDist) * .7;
    if (d >= range || !environmentLightClear(p.x, p.y - .05, p.z, x, y, z)) continue;
    light = Math.max(light, 1 - d / range * .65);
  }
  if (ENV.flashlight && PLAYER.alive && !UI.menuOpen) {
    const dx = x - ENV.origin.x, dy = y - ENV.origin.y, dz = z - ENV.origin.z, d = Math.hypot(dx, dy, dz);
    if (d < .9) light = Math.max(light, .95);
    else if (d < 30 && (dx * ENV.direction.x + dy * ENV.direction.y + dz * ENV.direction.z) / d > Math.cos(.32)
      && environmentLightClear(ENV.origin.x, ENV.origin.y, ENV.origin.z, x, y, z)) light = Math.max(light, .95 - d * .009);
  }
  for (const f of LT.flashes) if (f.l.intensity > 0 && Math.hypot(x - f.l.position.x, y - f.l.position.y, z - f.l.position.z) < 2) light = Math.max(light, .95);
  return clamp(light * weather, .15, 1);
}
