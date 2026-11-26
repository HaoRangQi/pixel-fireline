const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const previewPath = path.join(ROOT, 'src/48-equipment-previews.js');

test('every player equipment and shop item has a complete offline WebP preview', () => {
  const ctx = vm.createContext({ PI: Math.PI });
  for (const file of ['05-data.js', '06-arsenal.js', '07-modern-arsenal.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', file), 'utf8'), ctx);
  assert.ok(fs.existsSync(previewPath), 'generated equipment previews exist');
  vm.runInContext(fs.readFileSync(previewPath, 'utf8'), ctx);
  const required = JSON.parse(vm.runInContext('JSON.stringify([...new Set([...Object.values(WEAPONS).filter(w=>w.slot).map(w=>w.id),...SHOP.map(i=>i.id)])].sort())', ctx));
  const shots = JSON.parse(vm.runInContext('JSON.stringify(UI_EQUIPMENT_SHOTS)', ctx));
  assert.deepEqual(Object.keys(shots).sort(), required, 'player and shop inventories are fully represented');
  assert.equal(required.length, 18);
  for (const id of required) {
    assert.match(shots[id], /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/, id);
    const bytes = Buffer.from(shots[id].split(',')[1], 'base64');
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF', id);
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP', id);
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, `${id} complete RIFF payload`);
    assert.ok(bytes.length > 1000, `${id} rendered image has content`);
  }
  assert.ok(fs.statSync(previewPath).size < 900000, 'embedded resource stays below 900 KB');
});

test('preview asset module only declares static image data', () => {
  assert.ok(fs.existsSync(previewPath), 'generated equipment previews exist');
  const source = fs.readFileSync(previewPath, 'utf8');
  assert.doesNotMatch(source, /new THREE|WebGLRenderer|fetch\(|document\.|window\.|PLAYER\.|WEAPON\./);
  assert.match(source, /const UI_EQUIPMENT_SHOTS = \{/);
});
