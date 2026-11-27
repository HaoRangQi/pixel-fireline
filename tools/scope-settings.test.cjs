const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');

function game() {
  const c = vm.createContext({ Math, THREE: { Color: class { set() { this.r = this.g = this.b = 0; } } } });
  for (const name of ['00-util.js', '05-data.js', '26-map-data.js', '52-viewmodel-motion.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', name), 'utf8'), c, { filename: name });
  }
  return code => vm.runInContext(code, c);
}

test('scope zoom preference defaults to 4× and normalizes to 2–12×', () => {
  const run = game();
  assert.equal(run('SETTINGS_DEFAULT.scopeZoom'), 4);
  assert.equal(run('normalizeSettings({scopeZoom:15}).scopeZoom'), 12);
  assert.equal(run('normalizeSettings({scopeZoom:1}).scopeZoom'), 2);
  assert.equal(run('normalizeSettings({scopeZoom:"bad"}).scopeZoom'), 4);
  assert.equal(run('normalizeSettings({language:"en"}).language'), 'en');
  assert.equal(run('normalizeSettings({language:"xx"}).language'), 'zh-CN');
});

test('higher scope magnification narrows the real camera field of view', () => {
  const run = game();
  const wide = run('scopeFieldOfView(2)');
  const normal = run('scopeFieldOfView(4)');
  const narrow = run('scopeFieldOfView(12)');
  assert.ok(wide > normal && normal > narrow);
  assert.ok(Math.abs(normal - 2 * Math.atan(Math.tan(66 * Math.PI / 360) / 4) * 180 / Math.PI) < 1e-10);
});
