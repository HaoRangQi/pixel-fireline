const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');

function i18n() {
  const c = vm.createContext({ document: { documentElement: { lang: 'zh-CN' }, querySelectorAll: () => [] } });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/01-i18n.js'), 'utf8'), c);
  return c;
}

test('English translation interpolates values and leaves missing keys in Chinese', () => {
  const c = i18n();
  vm.runInContext("Object.assign(I18N.en, {'狙击镜倍率 {value}×':'Scope zoom {value}×'}); I18N.locale='en';", c);
  assert.equal(vm.runInContext("t('狙击镜倍率 {value}×',{value:'4'})", c), 'Scope zoom 4×');
  assert.equal(vm.runInContext("t('未翻译的原文')", c), '未翻译的原文');
});

test('deferred messages translate only when rendered', () => {
  const c = i18n();
  vm.runInContext("Object.assign(I18N.en, {'任务失败 · {reason}':'Mission failed · {reason}', '已装备 {weapon}':'Equipped {weapon}', 'AWM 狙击枪':'AWM Sniper Rifle'}); const result=msg('任务失败 · {reason}',{reason:'timeout'}); const gear=msg('已装备 {weapon}',{weapon:'AWM 狙击枪'});", c);
  assert.equal(vm.runInContext('text(result)', c), '任务失败 · timeout');
  vm.runInContext("I18N.locale='en';", c);
  assert.equal(vm.runInContext('text(gear)', c), 'Equipped AWM Sniper Rifle');
  assert.equal(vm.runInContext('text(result)', c), 'Mission failed · timeout');
});

test('locale refresh changes static text or just the requested attribute', () => {
  const title = { dataset: { i18n: '菜单' }, textContent: '菜单', setAttribute(name, value) { this[name] = value; } };
  const button = { dataset: { i18n: '关闭', i18nAttr: 'aria-label' }, textContent: 'nested control', setAttribute(name, value) { this[name] = value; } };
  const c = vm.createContext({ document: { documentElement: { lang: '' }, querySelectorAll: () => [title, button] } });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/01-i18n.js'), 'utf8'), c);
  vm.runInContext("Object.assign(I18N.en, {'菜单':'Menu','关闭':'Close'}); I18N.locale='en'; translateDOM();", c);
  assert.equal(title.textContent, 'Menu');
  assert.equal(button['aria-label'], 'Close');
  assert.equal(button.textContent, 'nested control');
  assert.equal(c.document.documentElement.lang, 'en');
});

test('all registered UI, mode, map and equipment copy has an English entry with matching placeholders', () => {
  const c=vm.createContext({THREE:{Color:class{}}});
  const names=['00-util.js','01-i18n.js','02-i18n-core.js','02-i18n-match.js','02-i18n-ui.js','05-data.js','08-objectives.js','06-arsenal.js','07-modern-arsenal.js','26-map-data.js','28-expansion-maps.js','28-outdoor-maps.js'];
  for(const f of names)vm.runInContext(fs.readFileSync(path.join(ROOT,'src',f),'utf8'),c);
  const catalog=vm.runInContext('I18N.en',c),needed=new Set();
  const placeholders=s=>[...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();
  for(const [key,value] of Object.entries(catalog))assert.deepEqual(placeholders(value),placeholders(key),key);
  for(const m of fs.readFileSync(path.join(ROOT,'src/shell.html'),'utf8').matchAll(/data-i18n="([^"]+)"/g))needed.add(m[1]);
  for(const f of ['61-match.js','62-debug.js','70-hud.js','71-panels.js','90-main.js']) {
    for(const m of fs.readFileSync(path.join(ROOT,'src',f),'utf8').matchAll(/\b(?:t|msg|announce)\('([^']*[\u4e00-\u9fff][^']*)'/g))needed.add(m[1]);
  }
  for(const item of vm.runInContext('[...Object.values(MAPS),...Object.values(WEAPONS),...SHOP]',c))for(const field of ['name','brief','terrain','desc'])if(item[field]&&/[\u4e00-\u9fff]/.test(item[field]))needed.add(item[field]);
  for(const key of needed)assert.ok(Object.hasOwn(catalog,key),'missing English: '+key);
});
