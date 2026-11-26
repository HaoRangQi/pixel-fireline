const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const GUNS = ['pistol', 'deagle', 'm4', 'ak', 'awm', 'mp5', 'famas', 'aug', 'scout', 'bren3', 'apc9', 'g28', 'beretta1301', 'evolys', 'mrad'];
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const exportsList = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${exportsList}}})();`);

function hardware() {
  const nodes = [];
  const param = () => ({ value: 0, events: [],
    setValueAtTime(v, t) { this.record('set', v, t); },
    linearRampToValueAtTime(v, t) { this.record('linear', v, t); },
    exponentialRampToValueAtTime(v, t) { assert.ok(v > 0, 'exponential endpoint is positive'); this.record('exp', v, t); },
    record(kind, v, t) { assert.ok(Number.isFinite(v) && Number.isFinite(t), 'finite AudioParam schedule'); this.value = v; this.events.push([kind, v, t]); },
  });
  const create = kind => () => {
    const node = { kind, frequency: param(), Q: param(), gain: param(), pan: param(), playbackRate: param(),
      connections: [], connect(target) { this.connections.push(target); return target; },
      disconnect() { this.disconnected = true; },
      start(time, offset = 0) { assert.ok(Number.isFinite(time) && offset >= 0 && offset < 2); this.started = time; this.offset = offset; },
      stop(time) { assert.ok(Number.isFinite(time) && time > this.started); this.stopped = time; },
    };
    nodes.push(node); return node;
  };
  return { nodes, ctx: { currentTime: 10, sampleRate: 48000,
    createBufferSource: create('noise'), createOscillator: create('tone'), createBiquadFilter: create('filter'),
    createGain: create('gain'), createStereoPanner: create('pan'),
  } };
}

function game() {
  const hw = hardware();
  const context = vm.createContext({ console, hardware: hw.ctx,
    MAP: { colliders: [], chunks: [], descriptor: {} }, PLAYER: { yaw: 0 },
    R: { cam: { position: { x: 0, y: 1.6, z: 0 } } }, SETTINGS: { volume: .7 },
  });
  const run = code => vm.runInContext(code, context);
  const load = name => vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', name), 'utf8'), context, { filename: name });
  threeScript.runInContext(context);
  load('00-util.js'); load('10-gfx.js'); load('80-audio.js');
  run('AUDIO.ctx=hardware;AUDIO.master={};AUDIO.noise={duration:2};AUDIO.unlocked=true;Math.random=()=>.5;');
  return { run, load, hw, context };
}

test('gunshots cross 30m smoothly; footsteps, rifles and explosions have different useful ranges', () => {
  const { run } = game();
  const a = run("spatial(0,1.6,-30,1,'m4')"), b = run("spatial(0,1.6,-30.01,1,'m4')");
  assert.ok(b.gain > .1 && Math.abs(a.gain - b.gain) < .001, `${a.gain} -> ${b.gain}`);
  assert.ok(run("spatial(0,1.6,-45,1,'m4').gain > .05"));
  assert.equal(run("spatial(0,1.6,-45,1,'step').gain"), 0);
  assert.ok(run("spatial(0,1.6,-95,1,'explode').gain > spatial(0,1.6,-95,1,'m4').gain"));
  const sequence = run("[0,2,5,10,20,29.9,30,30.1,50,70,90,120,200].map(d=>spatial(0,1.6,-d,1,'m4').gain)");
  assert.ok(sequence.every((v, i) => v >= 0 && (i === 0 || v <= sequence[i - 1])));
  assert.ok(run("spatial(0,1.6,-89.9,1,'m4').gain > 0 && spatial(0,1.6,-89.9,1,'m4').gain < .0001"), 'range fades to inaudibility before the final edge');
  assert.ok(run("Math.abs(spatial(0,31.6,0,1,'m4').gain-spatial(0,1.6,-30,1,'m4').gain)<1e-9"), 'vertical distance counts');
});

test('the camera yaw rotates stereo and rear sounds lose some high frequencies without muting nearby actions', () => {
  const { run } = game();
  assert.ok(run("spatial(10,1.6,0,1,'m4').pan > .5 && spatial(-10,1.6,0,1,'m4').pan < -.5"));
  const front = run("spatial(0,1.6,-10,1,'m4')"), rear = run("spatial(0,1.6,10,1,'m4')");
  assert.ok(rear.lowpass < front.lowpass * .6, `${rear.lowpass} < ${front.lowpass}`);
  assert.ok(rear.gain > front.gain * .7 && rear.gain < front.gain);
  run('PLAYER.yaw=Math.PI/2;');
  assert.ok(run("spatial(0,1.6,-10,1,'m4').pan>.5"));
  assert.equal(run("spatial(0,.1,0,.75,'step').gain"), .75);
  assert.equal(run("spatial(undefined,undefined,undefined,.7,'ui').gain"), .7);
});

test('only real 3D blocking colliders weaken and muffle a sound, without modifying combat HIT or reading actors', () => {
  const { run, context } = game();
  Object.defineProperty(context, 'BOTS', { get() { throw new Error('audio must not inspect bots'); } });
  run("var HIT={kind:'bot',t:3}; var clearSound=spatial(8,1.6,-10,1,'m4'); MAP.colliders=[{x0:2,x1:6,y0:0,y1:3,z0:-6,z1:-4}];var blockedSound=spatial(8,1.6,-10,1,'m4');");
  assert.ok(run('blockedSound.gain < clearSound.gain * .55'));
  assert.ok(run('blockedSound.lowpass < clearSound.lowpass * .35'));
  assert.ok(run('Math.abs(blockedSound.pan) < Math.abs(clearSound.pan)'));
  assert.equal(run('JSON.stringify(HIT)'), '{"kind":"bot","t":3}');
  run('MAP.colliders[0].y0=4;MAP.colliders[0].y1=6;');
  assert.equal(run("spatial(8,1.6,-10,1,'m4').gain"), run('clearSound.gain'), 'above-ear geometry leaves direct path clear');
  run('MAP.colliders=[{x0:-2,x1:2,y0:0,y1:3,z0:-5,z1:-4}];var oneWall=spatial(0,1.6,-10,1,"step");MAP.colliders.push({x0:-2,x1:2,y0:0,y1:3,z0:-8,z1:-7});');
  assert.ok(run('spatial(0,1.6,-10,1,"step").gain < oneWall.gain'), 'more walls cannot reveal a sound');
});

test('a real overhead roof adds one small short reflection while an open yard stays dry', () => {
  const { run, hw } = game();
  run("sfx('m4',0,1.6,-5);");
  const outside = hw.nodes.filter(n => n.kind === 'noise' || n.kind === 'tone').length;
  hw.nodes.length = 0;
  run("MAP.colliders=[{x0:-5,x1:5,z0:-8,z1:3,y0:4,y1:4.3}];sfx('m4',0,1.6,-5);");
  const inside = hw.nodes.filter(n => n.kind === 'noise' || n.kind === 'tone');
  assert.equal(inside.length, outside + 1);
  const echo = inside.filter(n => n.started > 10 && n.started < 10.1);
  assert.equal(echo.length, 1); assert.ok(echo[0].stopped < 10.25);
  assert.ok(run("spatial(0,1.6,-5,1,'m4').room > .5"));
});

test('footsteps use four different profiles and bounded pitch, gain and noise-slice variation', () => {
  const { run, hw } = game(), profiles = [];
  for (const surface of ['wood', 'metal', 'stone', 'dirt']) {
    hw.nodes.length = 0; run(`sfx('step',0,.1,0,{surface:'${surface}',vol:.75});`);
    const sources = hw.nodes.filter(n => n.kind === 'noise' || n.kind === 'tone');
    assert.ok(sources.length >= 2 && sources.length <= 3);
    profiles.push(JSON.stringify(hw.nodes.map(n => [n.kind, n.type, n.frequency.value, n.stopped])));
  }
  assert.equal(new Set(profiles).size, 4);
  const variants = [];
  for (const random of [0, .9999]) {
    hw.nodes.length = 0; run(`Math.random=()=>${random};sfx('step',0,.1,0,{surface:'wood'});`);
    const noise = hw.nodes.find(n => n.kind === 'noise');
    assert.ok(noise.playbackRate.value >= .94 && noise.playbackRate.value <= 1.06);
    variants.push([noise.playbackRate.value, noise.offset]);
    const peaks = hw.nodes.filter(n => n.kind === 'gain').flatMap(n => n.gain.events.filter(e => e[0] === 'linear').map(e => e[1]));
    assert.ok(peaks.every(v => v > 0 && v < .15));
  }
  assert.notDeepEqual(variants[0], variants[1]);
});

test('footstep material follows actual layered static geometry, including boards crossing chunk ownership', () => {
  const { run } = game();
  assert.equal(run('typeof audioSurfaceAt'), 'function');
  run(`var ground=new Soup();ground.box(20,.1,20,0,-.06,0,C(0x555555),{l:L_DIRT});
    var boards=new Soup();boards.box(2,.08,8,-3,.02,0,C(0x777777),{l:L_WOOD});
    boards.box(2,.08,2,3,.02,0,C(0x777777),{l:L_METAL});
    boards.box(2,.08,2,0,.02,3,C(0x777777),{l:L_CONCRETE});
    MAP.chunks=[ground,boards].map(s=>({mesh:new THREE.Mesh(s.build(),new THREE.MeshBasicMaterial())}));
    for(const ch of MAP.chunks)ch.mesh.updateMatrixWorld(true);`);
  assert.equal(run('audioSurfaceAt(-3,0,3)'), 'wood');
  assert.equal(run('audioSurfaceAt(3,0,0)'), 'metal');
  assert.equal(run('audioSurfaceAt(0,0,3)'), 'stone');
  assert.equal(run('audioSurfaceAt(7,0,0)'), 'dirt');
  run('MAP.chunks=[];');
  assert.equal(run('audioSurfaceAt(0,0,0)'), 'stone', 'missing geometry has one documented default');
});

test('all 15 existing firearms keep finite synthesis and share exactly one spatial output per shot', () => {
  const { run, hw } = game();
  for (const id of GUNS) {
    hw.nodes.length = 0; run(`sfx('${id}',10,1.6,-5);`);
    const sources = hw.nodes.filter(n => n.kind === 'noise' || n.kind === 'tone');
    assert.ok(sources.length >= 2 && sources.length <= 5, `${id} source budget`);
    assert.equal(hw.nodes.filter(n => n.kind === 'pan').length, 1, `${id} event has one panner`);
    for (const n of hw.nodes) for (const key of ['frequency', 'gain', 'Q', 'pan', 'playbackRate']) assert.ok(Number.isFinite(n[key].value));
    assert.ok(sources.every(n => n.stopped > n.started && n.stopped - n.started < 1));
    for (const n of sources) { assert.equal(typeof n.onended, 'function'); n.onended(); }
    assert.ok(hw.nodes.every(n => n.disconnected), `${id} one-shot nodes are released`);
  }
});

test('zero volume and invalid positions schedule no voice; existing local UI remains valid', () => {
  const { run, hw } = game();
  for (const command of ["sfx('m4',0,1.6,-4,{vol:0})", "sfx('step',0,.1,0,{vol:NaN})", "sfx('m4',Infinity,1.6,0)", "sfx('m4',0,NaN,0)"]) run(command);
  assert.equal(hw.nodes.length, 0);
  run("sfx('ui');sfx('buy');sfx('win');");
  assert.ok(hw.nodes.some(n => n.kind === 'tone'));
  assert.ok(hw.nodes.every(n => Number.isFinite(n.gain.value) && Number.isFinite(n.frequency.value)));
});

test('C4 world actions share the spatial path while round and purchase cues stay local even when the camera moved away', () => {
  const { run, hw } = game();
  run("sfx('defuse',8,.3,-3);");
  const panner = hw.nodes.find(n => n.kind === 'pan');
  assert.ok(panner && hw.nodes.filter(n => n.kind === 'gain').every(n => n.connections[0]?.kind === 'filter'));
  hw.nodes.length = 0; run("sfx('win',500,0,0,{vol:.9});sfx('buy',500,1,0);sfx('go',500,1,0);");
  assert.equal(hw.nodes.filter(n => n.kind === 'tone').length, 7);
  assert.equal(hw.nodes.filter(n => n.kind === 'pan').length, 0);
});

test('actual forest boardwalk and theatre stage use their authored materials and roof geometry', () => {
  const { game: realMap } = require('./ai-simulation.cjs');
  const audio = fs.readFileSync(path.join(ROOT, 'src/80-audio.js'), 'utf8');
  const run = realMap('pinefall', { defSize: 1, atkSize: 1 }); run(audio);
  assert.equal(run('audioSurfaceAt(-25,0,0)'), 'wood');
  assert.equal(run('audioSurfaceAt(6,0,2)'), 'dirt');
  assert.equal(run('audioRoomAt(-25,1.6,0)'), 0);
  run("initWorld('redcurtain');");
  assert.equal(run('audioSurfaceAt(-7,0,6)'), 'wood');
  assert.equal(run('audioRoomAt(-7,1.6,6)'), 1);
  assert.equal(run('audioRoomAt(0,1.6,25)'), 0);
});

module.exports = { game, GUNS };
