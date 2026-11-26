// ─────────────────────────────────────────────────────────────
// 80-audio.js — 全程序化 WebAudio：枪声、换弹、脚步、C4 蜂鸣、
// 爆炸与环境噪声。首次点击后解锁。
// ─────────────────────────────────────────────────────────────

const AUDIO = { ctx: null, master: null, comp: null, noise: null, ambient: null, unlocked: false, surfaceRay: null };

function initAudio() {
  if (AUDIO.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = AUDIO.ctx = new AC();
  AUDIO.master = ctx.createGain();
  AUDIO.master.gain.value = SETTINGS.volume;
  AUDIO.comp = ctx.createDynamicsCompressor();
  AUDIO.comp.threshold.value = -14; AUDIO.comp.knee.value = 16; AUDIO.comp.ratio.value = 5; AUDIO.comp.attack.value = 0.003; AUDIO.comp.release.value = 0.22;
  AUDIO.master.connect(AUDIO.comp); AUDIO.comp.connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.72 + w * 0.28; d[i] = last; }
  AUDIO.noise = buf;
}
function unlockAudio() {
  initAudio(); if (!AUDIO.ctx) return;
  if (AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume();
  if (!AUDIO.unlocked) { AUDIO.unlocked = true; startAmbience(); }
}
AUDIO.setVolume = function () { if (AUDIO.master) AUDIO.master.gain.value = SETTINGS.volume; };

function outNode(pan) {
  const ctx = AUDIO.ctx;
  if (pan && pan.input) { pan.users++; return pan.input; }
  if (!pan) return AUDIO.master;
  const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(AUDIO.master); return p;
}

// Sound ranges are mix choices, independent of weapon damage and AI hearing.
const SHOT_SOUND_RANGE = {
  pistol: 52, deagle: 68, m4: 90, botRifle: 90, ak: 96, mp5: 52, famas: 86, aug: 90,
  scout: 110, awm: 120, bren3: 90, apc9: 50, g28: 105, beretta1301: 70, evolys: 98, mrad: 120,
};

function audioObstruction(ax, ay, az, bx, by, bz) {
  const spans = [], origin = [ax, ay, az], delta = [bx - ax, by - ay, bz - az];
  const length = Math.hypot(...delta);
  if (length < .05) return 0;
  for (const c of MAP.colliders) {
    if (Math.max(ax, bx) < c.x0 || Math.min(ax, bx) > c.x1 || Math.max(ay, by) < c.y0 || Math.min(ay, by) > c.y1 || Math.max(az, bz) < c.z0 || Math.min(az, bz) > c.z1) continue;
    let lo = .02 / length, hi = 1 - .02 / length;
    const min = [c.x0, c.y0, c.z0], max = [c.x1, c.y1, c.z1];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(delta[i]) < 1e-8) { if (origin[i] < min[i] || origin[i] > max[i]) { hi = -1; break; } }
      else {
        const a = (min[i] - origin[i]) / delta[i], b = (max[i] - origin[i]) / delta[i];
        lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      }
      if (lo >= hi) break;
    }
    if (lo < hi) spans.push([lo, hi]);
  }
  // Adjacent/overlapping collision pieces form one wall, not several acoustic barriers.
  spans.sort((a, b) => a[0] - b[0]);
  let end = -1, start = 0, obstruction = 0;
  const loss = width => .6 * Math.min(1, width / .3) + width * .25;
  for (const [lo, hi] of spans) {
    if (lo <= end + .01 / length) end = Math.max(end, hi);
    else { if (end >= 0) obstruction += loss((end - start) * length); start = lo; end = hi; }
  }
  if (end >= 0) obstruction += loss((end - start) * length);
  return Math.min(3, obstruction);
}

function audioRoomAt(x, y, z) {
  return MAP.colliders.some(c => c.y0 > y + .2 && c.y0 < y + 8 && c.x1 - c.x0 >= 2 && c.z1 - c.z0 >= 2 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) ? 1 : 0;
}

function audioSurfaceAt(x, y, z) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return 'stone';
  const ray = AUDIO.surfaceRay || (AUDIO.surfaceRay = new THREE.Raycaster());
  ray.ray.origin.set(x, y + .45, z); ray.ray.direction.set(0, -1, 0); ray.near = 0; ray.far = .9;
  const hits = [];
  // Static chunks store world-space vertices; wide decks can belong to an adjacent chunk.
  for (const ch of MAP.chunks) {
    const mesh = ch.mesh, box = mesh && mesh.geometry.boundingBox;
    if (!box || x < box.min.x || x > box.max.x || z < box.min.z || z > box.max.z || y + .45 < box.min.y || y - .45 > box.max.y) continue;
    mesh.updateWorldMatrix(true, false); ray.intersectObject(mesh, false, hits);
  }
  const hit = hits.find(h => h.face && h.face.normal.y > .45 && h.object.geometry.attributes.aSurf);
  if (!hit) return 'stone';
  const layer = Math.round(hit.object.geometry.attributes.aSurf.getX(hit.face.a));
  if (layer === L_WOOD) return 'wood';
  if (layer === L_METAL || layer === L_RUST) return 'metal';
  if (layer === L_DIRT || layer === L_THATCH || layer === L_CLOTH) return 'dirt';
  return 'stone';
}

function spatial(x, y, z, vol = 1, name = 'm4') {
  const gain = Number.isFinite(vol) ? clamp(vol, 0, 2) : 0;
  const result = { gain, pan: 0, lowpass: 18000, room: 0, obstruction: 0, local: x === undefined };
  if (x === undefined) return result;
  const cam = R.cam.position, yaw = PLAYER.yaw;
  if (![x, y, z, cam.x, cam.y, cam.z, yaw].every(Number.isFinite)) return { ...result, gain: 0 };
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = Math.hypot(dx, dy, dz), horizontal = Math.hypot(dx, dz);
  const range = SHOT_SOUND_RANGE[name] || (name === 'explode' ? 135 : name === 'step' ? 22 : name === 'beep' ? 36 : 18);
  const falloff = name === 'step' ? .15 : SHOT_SOUND_RANGE[name] ? .075 : name === 'explode' ? .045 : .13;
  const distanceGain = (1 - smooth(range * .62, range, d)) / (1 + Math.max(0, d - 1.8) * falloff);
  if (!Number.isFinite(d) || distanceGain <= 0 || !gain) return { ...result, gain: 0 };
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const rear = clamp((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(1, horizontal), 0, 1) * smooth(1.8, 4, d);
  const obstruction = audioObstruction(cam.x, cam.y, cam.z, x, y, z);
  result.gain = gain * distanceGain * (1 - rear * .16) * Math.exp(-obstruction * 1.7);
  result.pan = clamp(right / Math.max(2, horizontal) * .85, -.9, .9) / (1 + obstruction * 1.5);
  result.lowpass = clamp(18000 / (1 + d * .025) * (1 - rear * .68) / (1 + obstruction * 6), 550, 18000);
  result.obstruction = obstruction;
  result.room = (audioRoomAt(cam.x, cam.y, cam.z) + audioRoomAt(x, y, z)) * .5;
  return result;
}

function spatialOutput(sp) {
  if (sp.local) return 0;
  const f = AUDIO.ctx.createBiquadFilter(), p = AUDIO.ctx.createStereoPanner();
  f.type = 'lowpass'; f.frequency.value = sp.lowpass; f.Q.value = .5;
  p.pan.value = sp.pan; f.connect(p); p.connect(AUDIO.master);
  return { input: f, nodes: [f, p], users: 0 };
}

function releaseSound(nodes, pan, output) {
  for (const node of nodes) node.disconnect();
  if (pan && pan.input) {
    if (--pan.users === 0) for (const node of pan.nodes) node.disconnect();
  } else if (output !== AUDIO.master) output.disconnect();
}
function noiseBurst(dur, freq, q, gain, pan, type = 'bandpass', when = 0, rate = 1) {
  const ctx = AUDIO.ctx; if (!ctx) return;
  const src = ctx.createBufferSource(); src.buffer = AUDIO.noise; src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const output = outNode(pan);
  src.connect(f); f.connect(g); g.connect(output);
  src.onended = () => releaseSound([src, f, g], pan, output);
  src.start(t0, Math.random() * Math.max(0, (AUDIO.noise.duration || 2) - (dur + .03) * rate)); src.stop(t0 + dur + 0.02);
  return { src, g, f, t0 };
}
function tone(freq, dur, type, gain, pan, when = 0, slide = 0, attack = 0.004) {
  const ctx = AUDIO.ctx; if (!ctx) return;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + when);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), ctx.currentTime + when + dur);
  const g = ctx.createGain(); const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const output = outNode(pan);
  o.connect(g); g.connect(output); o.onended = () => releaseSound([o, g], pan, output);
  o.start(t0); o.stop(t0 + dur + 0.02);
  return { o, g };
}

function startAmbience() {
  const ctx = AUDIO.ctx; if (!ctx || AUDIO.ambient) return;
  const src = ctx.createBufferSource(); src.buffer = AUDIO.noise; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0.055;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 0.02;
  lfo.connect(lg); lg.connect(g.gain);
  const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 54; const hg = ctx.createGain(); hg.gain.value = 0.018;
  src.connect(lp); lp.connect(g); g.connect(AUDIO.master);
  hum.connect(hg); hg.connect(AUDIO.master);
  src.start(); lfo.start(); hum.start();
  AUDIO.ambient = { src, g };
}

const MODERN_SHOT_PROFILES = {
  bren3: [.08, 1660, .16, 390, 126], apc9: [.052, 2600, .085, 720, 178],
  g28: [.12, 1280, .28, 310, 86], beretta1301: [.14, 1050, .32, 220, 66],
  evolys: [.095, 1450, .19, 360, 104], mrad: [.13, 1560, .36, 270, 76],
};
const STEP_SOUND_PROFILES = {
  wood: { dur: .085, freq: 740, q: .85, gain: .074, type: 'bandpass', thud: 155, body: .038 },
  metal: { dur: .075, freq: 2100, q: 1.8, gain: .068, type: 'bandpass', thud: 410, body: .025 },
  stone: { dur: .048, freq: 1450, q: .9, gain: .08, type: 'bandpass', thud: 205, body: .028 },
  dirt: { dur: .105, freq: 530, q: .65, gain: .072, type: 'lowpass', thud: 95, body: .022 },
};
function sfx(name, x, y, z, o = {}) {
  if (!AUDIO.ctx || !AUDIO.unlocked) return;
  const local = name === 'ui' || name === 'buy' || name === 'go' || name === 'win' || name === 'lose';
  const sp = spatial(local ? undefined : x, y, z, o.vol === undefined ? 1 : o.vol, name);
  const v = sp.gain;
  if (v < .0005) return;
  const pan = spatialOutput(sp);
  switch (name) {
    case 'bren3': case 'apc9': case 'g28': case 'beretta1301': case 'evolys': case 'mrad': {
      const profile = MODERN_SHOT_PROFILES[name];
      noiseBurst(profile[0], profile[1], .9, .5 * v, pan);
      noiseBurst(profile[2], profile[3], .65, .32 * v, pan, 'lowpass');
      tone(profile[4], profile[2] * .8, 'triangle', .32 * v, pan, 0, profile[4] * .45);
      break;
    }
    case 'shell': noiseBurst(.045, 1900, 2.2, .14 * v, pan); tone(240, .035, 'triangle', .08 * v, pan); break;
    case 'm4': case 'botRifle':
      noiseBurst(0.09, 1500, 0.9, 0.5 * v, pan, 'bandpass');
      noiseBurst(0.15, 420, 0.7, 0.32 * v, pan, 'lowpass');
      tone(120, 0.11, 'triangle', 0.35 * v, pan, 0, 55);
      break;
    case 'ak':
      noiseBurst(0.11, 1100, 0.85, 0.55 * v, pan);
      noiseBurst(0.2, 320, 0.6, 0.38 * v, pan, 'lowpass');
      tone(92, 0.15, 'triangle', 0.42 * v, pan, 0, 42);
      break;
    case 'mp5':
      noiseBurst(0.055, 2400, 1.2, 0.32 * v, pan);
      noiseBurst(0.085, 650, 0.8, 0.18 * v, pan, 'lowpass');
      tone(165, 0.065, 'triangle', 0.19 * v, pan, 0, 85);
      break;
    case 'famas':
      noiseBurst(0.075, 1900, 1.0, 0.47 * v, pan);
      noiseBurst(0.13, 470, 0.75, 0.28 * v, pan, 'lowpass');
      tone(138, 0.095, 'triangle', 0.3 * v, pan, 0, 63);
      break;
    case 'aug':
      noiseBurst(0.085, 1350, 0.85, 0.48 * v, pan);
      noiseBurst(0.17, 370, 0.65, 0.32 * v, pan, 'lowpass');
      tone(108, 0.13, 'triangle', 0.34 * v, pan, 0, 48);
      break;
    case 'scout':
      noiseBurst(0.1, 1750, 0.8, 0.6 * v, pan);
      noiseBurst(0.26, 340, 0.6, 0.36 * v, pan, 'lowpass');
      tone(90, 0.2, 'sine', 0.36 * v, pan, 0, 40);
      for (let i = 0; i < 2; i++) noiseBurst(0.025, 3400, 2.5, 0.07 * v, pan, 'highpass', 0.38 + i * 0.15);
      break;
    case 'pistol':
      noiseBurst(0.07, 2100, 1.1, 0.4 * v, pan);
      tone(190, 0.07, 'square', 0.18 * v, pan, 0, 90);
      break;
    case 'deagle':
      noiseBurst(0.1, 1600, 0.8, 0.58 * v, pan);
      noiseBurst(0.22, 300, 0.6, 0.34 * v, pan, 'lowpass');
      tone(110, 0.16, 'triangle', 0.4 * v, pan, 0, 48);
      break;
    case 'awm':
      noiseBurst(0.13, 1200, 0.7, 0.7 * v, pan);
      noiseBurst(0.4, 240, 0.5, 0.5 * v, pan, 'lowpass');
      tone(70, 0.3, 'sine', 0.5 * v, pan, 0, 34);
      for (let i = 0; i < 2; i++) noiseBurst(0.03, 3000, 2, 0.08 * v, pan, 'highpass', 0.5 + i * 0.18);
      break;
    case 'knife':
      noiseBurst(0.18, 2600, 1.3, 0.2 * v, pan, 'highpass');
      tone(520, 0.09, 'sine', 0.05 * v, pan, 0.02, 180);
      break;
    case 'reload':
      for (let i = 0; i < 3; i++) noiseBurst(0.04, 2200 + i * 300, 3, 0.16 * v, pan, 'bandpass', 0.06 + i * 0.32);
      break;
    case 'empty': noiseBurst(0.025, 3200, 4, 0.16 * v, pan, 'highpass'); break;
    case 'buy': tone(660, 0.08, 'square', 0.1 * v, 0, 0); tone(990, 0.12, 'square', 0.08 * v, 0, 0.09); break;
    case 'ui': tone(440, 0.05, 'triangle', 0.06 * v, 0); break;
    case 'beep': tone(1750, 0.055, 'square', 0.16 * v, pan); break;
    case 'plant':
      for (let i = 0; i < 3; i++) tone(760 + i * 120, 0.08, 'square', 0.12 * v, pan, i * 0.13);
      noiseBurst(0.2, 600, 1.2, 0.2 * v, pan, 'bandpass', 0.5);
      break;
    case 'defuse': tone(420, 0.28, 'sine', 0.12 * v, pan, 0, 880); tone(640, 0.22, 'triangle', 0.07 * v, pan, 0.24, 1200); break;
    case 'explode':
      noiseBurst(0.8, 260, 0.35, 1.1 * v, pan, 'lowpass');
      noiseBurst(0.5, 900, 0.5, 0.8 * v, pan);
      tone(58, 0.9, 'sine', 0.85 * v, pan, 0, 24);
      break;
    case 'throw': noiseBurst(0.16, 1800, 1.4, 0.12 * v, pan, 'bandpass'); break;
    case 'bodyfall': noiseBurst(0.18, 240, 0.9, 0.4 * v, pan, 'lowpass'); tone(70, 0.14, 'sine', 0.2 * v, pan, 0, 40); break;
    case 'flesh': noiseBurst(0.07, 380, 0.8, 0.2 * v, pan, 'lowpass'); break;
    case 'bombdrop': noiseBurst(0.05, 2400, 3, 0.22 * v, pan, 'bandpass'); noiseBurst(0.14, 500, 1, 0.2 * v, pan, 'bandpass', 0.05); break;
    case 'step': {
      const surface = STEP_SOUND_PROFILES[o.surface] ? o.surface : audioSurfaceAt(x, y, z);
      const p = STEP_SOUND_PROFILES[surface], pitch = .95 + Math.random() * .1, level = v * (.93 + Math.random() * .14);
      noiseBurst(p.dur, p.freq * pitch, p.q, p.gain * level, pan, p.type, 0, pitch);
      tone(p.thud * pitch, p.dur * .8, 'triangle', p.body * level, pan, 0, p.thud * .55);
      if (surface === 'metal') tone(840 * pitch, .11, 'sine', .009 * level, pan, .012, 680 * pitch);
      break;
    }
    case 'go': tone(520, 0.12, 'square', 0.08 * v, 0); tone(780, 0.16, 'square', 0.07 * v, 0, 0.13); break;
    case 'win': tone(523, 0.25, 'triangle', 0.1 * v, 0); tone(659, 0.25, 'triangle', 0.1 * v, 0, 0.16); tone(784, 0.4, 'triangle', 0.11 * v, 0, 0.32); break;
    case 'lose': tone(330, 0.3, 'sine', 0.1 * v, 0); tone(262, 0.35, 'sine', 0.1 * v, 0, 0.22); tone(196, 0.5, 'sine', 0.11 * v, 0, 0.44); break;
    default: break;
  }
  // A single quiet early reflection per event; no delay feedback or additional gameplay event.
  if (sp.room && (SHOT_SOUND_RANGE[name] || name === 'step' || name === 'explode')) {
    noiseBurst(name === 'step' ? .055 : .11, 620, .6, (name === 'step' ? .008 : .05) * v * sp.room, pan, 'lowpass', .045);
  }
  if (pan && !pan.users) for (const node of pan.nodes) node.disconnect();
}
