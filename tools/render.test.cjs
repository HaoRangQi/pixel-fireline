const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);

function renderer() {
  const c = vm.createContext({ console, location: { hash: '' }, document: { getElementById: () => null },
    window: { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1 }, getComputedStyle: () => ({}),
  });
  threeScript.runInContext(c);
  const run = code => vm.runInContext(code, c);
  run(`THREE.WebGLRenderer=class {
    constructor(){this.shadowMap={};this.info={reset(){}};this.passes=[];}
    setPixelRatio(){} setClearColor(){} setSize(){} setRenderTarget(t){this.target=t;}
    render(s){this.passes.push(s.children[0]?.material);}
  };`);
  for (const f of ['00-util.js','05-data.js','10-gfx.js','20-post.js','25-theme.js','26-map-data.js','28-expansion-maps.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), c, { filename: f });
  }
  run('initRenderer();initLights();resizeRenderer();');
  return run;
}

test('each map exposure survives the complete frame, including switching back to harbor', () => {
  const run = renderer();
  for (const id of [...Array.from(run('Object.keys(MAPS)')), 'harbor']) {
    run(`applyMapTheme(MAPS.${id}.theme);renderFrame();renderFrame();`);
    assert.equal(run('R.mats.comp.uniforms.uGrade.value.x'), run('THEME.exposure'), id);
  }
});

test('perspective scene reaches the final composition without a depth-of-field blur', () => {
  const run = renderer();run('renderFrame()');
  assert.equal(run('R.mats.comp.uniforms.tColor.value === R.rt.atmo.texture'), true);
  assert.equal(run('Boolean(R.mats.dof && R.renderer.passes.includes(R.mats.dof))'), false);
});

test('resize uses the high quality pixel budget and maintains perspective proportions', () => {
  const run = renderer();
  assert.ok(run('R.iw >= 1280 && R.ih >= 800'), '1440×900 must retain readable distant silhouettes');
  run('window.innerWidth=1920;window.innerHeight=1080;resizeRenderer();');
  assert.equal(run('R.cam.aspect'), 1920 / 1080);
  assert.ok(run('R.iw<=1600 && R.iw*R.ih<=GAME.maxPix+1600'));
  run('R.quality=.55;resizeRenderer();');
  assert.ok(run('R.iw>=800 && R.iw<1600'));
  run('window.innerWidth=800;window.innerHeight=1000;R.quality=1;resizeRenderer();');
  assert.equal(run('R.cam.aspect'), .8);
  assert.ok(run('R.iw<=800 && R.ih<=1000'));
});

test('modern first-person material keeps fine normal relief and cannot inherit world snow cover',()=>{
 const run=renderer();
 const result=run(`(()=>{const world=litMaterial('world'),view=litMaterial('viewmodel');const shader=()=>({uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader});const a=shader(),b=shader();world.onBeforeCompile(a);view.onBeforeCompile(b);return {worldBump:a.uniforms.uBump.value,viewBump:b.uniforms.uBump.value,cover:b.fragmentShader.includes('if (uCover.x > 0.001)'),worldCover:a.fragmentShader.includes('if (uCover.x > 0.001)')};})()`);
 assert.ok(result.viewBump < result.worldBump*.2);
 assert.equal(result.cover,false);assert.equal(result.worldCover,true);
});
