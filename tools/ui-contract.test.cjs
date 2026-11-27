const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'src/shell.html'), 'utf8');

// Minimal DOM contract fixture, not a browser/rendering or gameplay simulation.
class Element {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.id = attrs.id || '';
    this.children = []; this.events = {}; this.dataset = {}; this.value = attrs.value || '';
    this.checked = false; this.disabled = Object.hasOwn(attrs, 'disabled'); this.textContent = ''; this._html = '';
    const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
    this.classList = { contains: x => classes.has(x), add: x => classes.add(x), remove: x => classes.delete(x),
      toggle(x, on = !classes.has(x)) { on ? classes.add(x) : classes.delete(x); return on; } };
    this.style = { setProperty(k, v) { this[k] = v; } };
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  appendChild(e) { if(e.parentElement)e.remove(); this.children.push(e); e.parentElement = this; return e; }
  remove() { if(this.parentElement){const p=this.parentElement;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;} }
  insertBefore(e, ref) { if(e===ref)return e;if(e.parentElement)e.remove();const i=ref?this.children.indexOf(ref):this.children.length;this.children.splice(i,0,e);e.parentElement=this;return e; }
  contains(e) { return e===this || this.children.some(c=>c.contains(e)); }
  closest(s) { return this.matches(s)?this:this.parentElement?.closest(s)||null; }
  get firstChild() { return this.children[0]; }
  get firstElementChild() { return this.children[0]; }
  get childElementCount() { return this.children.length; }
  get src() { return this.attrs.src || ''; }
  set src(value) { this.attrs.src = String(value); this.srcWrites = (this.srcWrites || 0) + 1; }
  get innerHTML() { return this._html; }
  set innerHTML(s) {
    this._html = s; this.children = []; this.htmlWrites=(this.htmlWrites||0)+1;
    const price = s.match(/<div class="pr">([\s\S]*?)<\/div>/);
    if (price) { const e = new Element('div', { class: 'pr' }); e.innerHTML = price[1]; this.appendChild(e); }
    for (const [cls, value] of [['nm', s.match(/<span class="nm">([\s\S]*?)<\/span>/)?.[1]], ['ds', s.match(/<span class="ds">([\s\S]*?)<\/span>/)?.[1]]]) {
      if (value !== undefined) { const e = new Element('span', { class: cls }); e.textContent = value; this.appendChild(e); }
    }
    if (s.includes('class="pip"')) this.appendChild(new Element('span', { class: 'pip' }));
  }
  matches(selector) {
    return selector.split(',').some(s => {
      s = s.trim(); if (s.includes(':not(:disabled)') && this.disabled) return false;
      s = s.replaceAll(':not(:disabled)', '');
      if (s.startsWith('.')) return this.classList.contains(s.slice(1));
      const a = s.match(/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
      return a ? Object.hasOwn(this.attrs, a[1]) && (a[2] === undefined || this.attrs[a[1]] === a[2]) : s.toUpperCase() === this.tagName;
    });
  }
  querySelectorAll(s) { return this.children.flatMap(e => [...(e.matches(s) ? [e] : []), ...e.querySelectorAll(s)]); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
  dispatch(type, extra = {}) { const e = { target: this, preventDefault() {}, stopPropagation() {}, ...extra }; for (const fn of this.events[type] || []) fn(e); }
  scrollIntoView(options) { this.scrollRequests ||= []; this.scrollRequests.push(options); }
  scrollBy() {}
  setAttribute(k, v) { this.attrs[k] = String(v); if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  focus() { this.ownerDocument.activeElement = this; }
  blur() { this.ownerDocument.activeElement = this.ownerDocument.body; }
}
function fixture(saved) {
  const document = new Element('document'); const stack = [document]; const ids = new Map();
  for (const token of html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '').matchAll(/<(\/?)([a-z][\w-]*)([^>]*)>/gi)) {
    const [, close, tag, raw] = token;
    if (close) { if (stack.length > 1) stack.pop(); continue; }
    const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)].map(m => [m[1], m[2]]));
    const e = new Element(tag, attrs); e.ownerDocument = document; stack.at(-1).appendChild(e);
    if (e.id) { assert.ok(!ids.has(e.id), `duplicate DOM id ${e.id}`); ids.set(e.id, e); }
    if (tag === 'body') document.body = e;
    if (!['meta', 'input', 'br', 'hr', 'img', 'link'].includes(tag)) stack.push(e);
  }
  document.documentElement = { lang: 'zh-CN' };
  document.getElementById = id => ids.get(id) || null;
  document.createElement = tag => { const e = new Element(tag); e.ownerDocument = document; return e; };
  document.activeElement = document.body; document.pointerLockElement = null;
  const calls = { lock: 0, exit: 0, actions: [], buy: [], updates: 0, starts: 0 };
  document.exitPointerLock = () => { calls.exit++; document.pointerLockElement = null; };
  ids.get('gl').requestPointerLock = () => { calls.lock++; };
  const store = new Map(saved === undefined ? [] : [['fireline.settings.v1', saved]]);
  const window = new Element('window');
  const c = vm.createContext({ console, document, window, calls, location: { hash: '' },
    localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v) },
    requestAnimationFrame() {}, setTimeout() {}, THREE: { Color: class {}, Vector3: class {} } });
  const run = code => vm.runInContext(code, c);
  for (const f of ['00-util.js', '05-data.js','08-objectives.js', '06-arsenal.js', '07-modern-arsenal.js', '26-map-data.js', '27-map-previews.js', '28-expansion-maps.js', '28-outdoor-maps.js', '48-equipment-previews.js', '01-i18n.js', '02-i18n-core.js', '02-i18n-match.js', '02-i18n-ui.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), c, { filename: f });
  run(`
    const DEBUG = { god:false, infiniteAmmo:false, freezeBots:false, freezeTimer:false };
    const PLAYER = { team:'def', alive:true, hp:100, armor:0, cash:1200, kills:0, deaths:0, respawnT:0, deathT:0,
      cur:'pistol', slots:{1:null,2:'pistol',3:'knife'}, mag:{pistol:12}, res:{pistol:48}, nades:0, reloadT:0,
      x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,lookDX:0,lookDY:0,crouch:0,bloom:0,scoped:false,ads:false };
    const MATCH = { started:true, phase:'live', round:1, defScore:0, atkScore:0, timer:100, phaseT:0,
      playerDefuse:0, rules:normalizeSettings(SETTINGS), feed:[], banner:null };
    const BOMB = {state:'carried',x:20,y:.02,z:20,timer:40};
    const BOTS = []; const BOTDBG = {}; const WEAPON = {adsK:0,models:{}};
    const ENV = {flashlight:false};
    const SH = {uTime:{value:0}}; const MAP = {colliders:[],navOrphans:0};
    const R = {canvas:document.getElementById('gl'),cam:{position:{x:0,y:0,z:0},fov:70,updateProjectionMatrix(){} }};
    function currentWeapon(){return WEAPONS[PLAYER.cur];}
    function setAds(on){PLAYER.ads=on;PLAYER.scoped=on;}
    function setDebugMode(on){ SETTINGS.debugMode=!!on; if(!on) { for(const k in DEBUG) DEBUG[k]=false; if(typeof toggleDebug==='function' && UI.debugOpen) toggleDebug(false); } if(typeof syncHUD==='function')syncHUD(); }
    function debugAction(action,value){calls.actions.push([action,value]);if(!SETTINGS.debugMode)return {ok:false,msg:'调试未开启'};
      if(action==='defuse')return {ok:false,msg:'当前没有已安放的炸弹'};
      if(action in DEBUG)DEBUG[action]=!!value;
      return {ok:true,msg:'操作完成'};}
    function buyItem(id){calls.buy.push(id);return {ok:false,msg:'资金不足'};}
    function unlockAudio(){} function resizeRenderer(){} function announce(){} function sfx(){} function compensateRecoilInput(){}
    function groundHeightAt(){return 0;} function worldBodyBlocked(){return false;}
    function toggleFlashlight(){if(PLAYER.alive && MATCH.rules.timeOfDay==='night')ENV.flashlight=!ENV.flashlight;}
    function startMatch(){calls.starts++;MATCH.started=true;MATCH.phase='buy';MATCH.rules=normalizeSettings(SETTINGS);}
    function initMatch(){} function initBots(){} function renderBots(){} function renderFrame(){}
    function updateWeapon(){calls.updates++;} function updateBots(){calls.updates++;} function updateMatch(){calls.updates++;}
    function updateFX(){} function updateAtmosphere(){} function startReload(){} function switchWeapon(){} function tryFire(){calls.updates++;}
  `);
  for (const f of ['70-hud.js', '71-panels.js', '90-main.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), c, { filename: f });
  run('loadSettings();initHUD();bindInput();UI.radarT=100;');
  return { run, document, window, store, calls, get(id) { assert.ok(ids.has(id), `missing DOM #${id}`); return ids.get(id); } };
}
function panel(f) { assert.equal(f.run('typeof toggleDebug'), 'function', 'debug overlay controller exists'); }
function key(f, code, extra = {}) { f.run('0'); f.document.dispatch('keydown', { code, repeat: false, ...extra }); }

test('main/pause settings, debug groups and scrollable scoreboard exist in the actual shell', () => {
  const f = fixture();
  for (const suffix of ['', '2']) {
    for (const id of ['defSize', 'atkSize']) {
      const e = f.get(id + suffix); assert.equal(e.getAttribute('type'), 'number');
      assert.equal(e.getAttribute('min'), '1'); assert.equal(e.getAttribute('max'), '12');
      assert.ok(f.document.querySelectorAll('label').some(l => l.getAttribute('for') === id + suffix));
    }
    assert.deepEqual(f.get('teamPresets' + suffix).querySelectorAll('button').map(e => e.dataset.teamSize), ['4', '6', '8', '12']);
    assert.deepEqual(f.get('respawnMode' + suffix).querySelectorAll('option').map(e => e.value), ['all', 'player', 'off']);
    f.get('debugMode');
  }
  assert.equal(f.get('debugPanel').getAttribute('role'), 'dialog');
  assert.deepEqual(f.get('debugPanel').querySelectorAll('[data-debug-toggle]').map(e => e.dataset.debugToggle), ['god', 'infiniteAmmo', 'freezeBots', 'freezeTimer']);
  assert.deepEqual(f.get('debugPanel').querySelectorAll('[data-debug-action]').filter(e => e.dataset.debugAction === 'weapon').map(e => e.dataset.debugValue).sort(), Array.from(f.run('Object.values(WEAPONS).filter(w=>w.slot).map(w=>w.id)')).sort());
  assert.ok(['knife','pistol','deagle','m4','ak','awm','mp5','famas','aug','scout','frag'].every(id=>f.get('debugEquipment').children.some(e=>e.dataset.debugValue===id)));
  assert.match(html, /#score\s*\{[^}]*overflow(?:-y)?:auto/);
  assert.doesNotMatch(html, /<b>4 v 4<\/b>|和三名队友/);
  assert.match(html, /rel="icon" href="data:image\/svg\+xml,/);
});

test('settings normalize on load/save, including corrupt/legacy storage', () => {
  const f = fixture('{"defSize":99,"atkSize":0,"respawnMode":"bad","debugMode":"yes","sens":99}');
  assert.equal(f.run('SETTINGS.defSize'), 12); assert.equal(f.run('SETTINGS.atkSize'), 1);
  assert.equal(f.run('SETTINGS.respawnMode'), 'off'); assert.equal(f.run('SETTINGS.debugMode'), false);
  f.run('SETTINGS.defSize=-8;SETTINGS.atkSize=500;SETTINGS.respawnMode="bad";saveSettings();');
  const saved = JSON.parse(f.store.get('fireline.settings.v1'));
  assert.equal(saved.defSize, 1); assert.equal(saved.atkSize, 12); assert.equal(saved.respawnMode, 'off');
  assert.equal(fixture('not json').run('SETTINGS.defSize'), 6);
  assert.equal(fixture('{"sens":1.2}').run('SETTINGS.atkSize'), 6);
});

test('language and scope zoom settings persist and locale refresh translates dynamic UI without changing match rules', () => {
  const f = fixture('{"language":"en","scopeZoom":9.5}');
  assert.equal(f.run('SETTINGS.language'), 'en');
  assert.equal(f.run('SETTINGS.scopeZoom'), 9.5);
  assert.equal(f.get('languageSelect').value, 'en');
  assert.equal(Number(f.get('scopeZoom').value), 9.5);
  assert.equal(f.get('scopeZoomVal').textContent, '9.5×');
  assert.equal(f.get('mode').querySelectorAll('option').length, 3);
  f.run("MATCH.rules.mode='bomb';SETTINGS.mode='tdm';setLocale('en');");
  assert.equal(f.get('mode').querySelectorAll('option').map(o => o.textContent).join('|'), 'Team Deathmatch|Classic Demolition|Stealth Sniper');
  assert.equal(f.get('modeHint').textContent, 'Timed team kills · respawn · choose next loadout');
  assert.equal(f.get('pauseResume').textContent, 'Resume');
  assert.equal(f.run('MATCH.rules.mode'), 'bomb', 'changing locale does not alter active match snapshot');
  f.get('scopeZoom').value = '12'; f.get('scopeZoom').dispatch('input');
  assert.equal(f.run('SETTINGS.scopeZoom'), 12);
  assert.equal(f.get('scopeZoomVal').textContent, '12×');
  assert.equal(JSON.parse(f.store.get('fireline.settings.v1')).scopeZoom, 12);
  f.get('languageSelect').value = 'zh-CN'; f.get('languageSelect').dispatch('change');
  assert.equal(f.run('I18N.locale'), 'zh-CN');
  assert.equal(f.get('pauseResume').textContent, '继续行动');
  assert.equal(JSON.parse(f.store.get('fireline.settings.v1')).language, 'zh-CN');
  assert.equal(f.document.documentElement.lang, 'zh-CN');
});

test('both settings panels sync while the current match rules remain unchanged', () => {
  const f = fixture();
  f.get('defSize2').value = '20'; f.get('defSize2').dispatch('change');
  assert.equal(f.run('SETTINGS.defSize'), 12); assert.equal(Number(f.get('defSize').value), 12);
  f.get('respawnMode2').value = 'off'; f.get('respawnMode2').dispatch('change');
  assert.equal(f.get('respawnMode').value, 'off'); assert.equal(f.run('MATCH.rules.respawnMode'), 'off');
  f.get('teamPresets').querySelectorAll('button')[2].dispatch('click');
  assert.equal(f.run('SETTINGS.defSize'), 8); assert.equal(f.run('SETTINGS.atkSize'), 8);
  assert.match(f.get('menuTeams').textContent, /8\s*v\s*8/);
  assert.equal(f.run('MATCH.rules.defSize'), 6);
});

test('map choices persist and mirror both panels without changing the active match', () => {
  const f = fixture('{"mapId":"harbor"}');
  assert.deepEqual(f.get('mapId').querySelectorAll('option').map(e => e.value), Array.from(f.run('Object.keys(MAPS)')));
  assert.deepEqual(Array.from(f.run('Object.keys(MAPS).slice(0,3)')), ['harbor','saltcity','railyard']);
  assert.deepEqual(f.get('mapId2').querySelectorAll('option').map(e => e.value), Array.from(f.run('Object.keys(MAPS)')));
  f.get('mapId2').value = 'railyard'; f.get('mapId2').dispatch('change');
  assert.equal(f.run('SETTINGS.mapId'), 'railyard');
  assert.equal(f.get('mapId').value, 'railyard');
  assert.equal(JSON.parse(f.store.get('fireline.settings.v1')).mapId, 'railyard');
  assert.equal(f.run('MATCH.rules.mapId'), 'harbor', 'selection applies next match');
  assert.equal(fixture('{"mapId":"unknown"}').run('SETTINGS.mapId'), 'harbor');
  assert.equal(fixture('{"sens":1.2}').run('SETTINGS.mapId'), 'harbor');
});

test('map grid exposes the full catalog with names, themes and vertical selection visibility', () => {
  const f = fixture();
  const choices = f.get('mapChoices').children;
  assert.equal(choices.length, 11, 'all real maps, including the final two scrolling cards');
  assert.deepEqual(choices.map(e => e.dataset.mapId), Array.from(f.run('Object.keys(MAPS)')));
  for (const choice of choices) {
    assert.ok(choice.querySelector('b')?.textContent.length, 'each map has its Chinese name');
    assert.ok(choice.querySelector('small')?.textContent.length, 'each map has its terrain theme');
  }
  const last = choices.at(-1); last.dispatch('click');
  assert.equal(f.get('mapId').value, last.dataset.mapId);
  assert.equal(f.get('mapId2').value, last.dataset.mapId);
  assert.equal(last.getAttribute('aria-pressed'), 'true');
  assert.equal(last.scrollRequests.at(-1).block, 'nearest');
  last.dispatch('focus'); assert.equal(last.scrollRequests.at(-1).block, 'nearest');
  assert.equal(f.document.getElementById('mapPrev'), null);
  assert.equal(f.document.getElementById('mapNext'), null);
  const grid = html.match(/#mapChoices\{([^}]+)\}/)[1];
  assert.match(grid, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(grid, /overflow-y:auto/); assert.match(grid, /max-height:/);
});

test('crosshair controls persist and immediately update combat, scope and both target previews', () => {
  const f = fixture();
  for (const [id, value] of [['crosshairSize','2'],['crosshairThickness','4'],['crosshairGap','12']]) {
    f.get(id).value = value; f.get(id).dispatch('input');
    assert.equal(f.run('SETTINGS.' + id), +value);
    assert.equal(JSON.parse(f.store.get('fireline.settings.v1'))[id], +value);
  }
  const colors = f.get('crosshairColors').querySelectorAll('button');
  assert.equal(colors.length, 5);
  const color = colors[1]; color.dispatch('click');
  assert.equal(f.run('SETTINGS.crosshair'), color.dataset.crosshair);
  for (const id of ['crosshair', 'scope', 'crosshairPreviewLight', 'crosshairPreviewDark']) {
    const el = f.get(id);
    assert.equal(el.style['--col'], color.dataset.crosshair);
    assert.equal(el.style['--thickness'], '4px');
    assert.equal(el.style['--len'], '16px');
    assert.equal(el.style['--gap'], '24px');
  }
  for (const id of ['crosshairOutline','crosshairGlow','crosshairDot','crosshairDynamic']) {
    f.get(id).checked = false; f.get(id).dispatch('change');
    assert.equal(f.run('SETTINGS.' + id), false);
    assert.equal(JSON.parse(f.store.get('fireline.settings.v1'))[id], false);
  }
  assert.equal(f.get('crosshair').style['--dot-opacity'], '0');
  assert.equal(f.get('crosshair').style['--outline'], '0 0 0 0 transparent');
  assert.equal(f.get('scope').style['--glow'], '0 0 0 transparent');
  assert.equal(f.get('crosshairColors').querySelectorAll('button').filter(b => b.getAttribute('aria-pressed') === 'true').length, 1);
  const restored = fixture(f.store.get('fireline.settings.v1'));
  assert.equal(Number(restored.get('crosshairSize').value), 2);
  assert.equal(Number(restored.get('crosshairThickness').value), 4);
  assert.equal(restored.get('crosshairGlow').checked, false);
  assert.equal(restored.get('crosshairPreviewDark').style['--col'], color.dataset.crosshair);
  assert.equal(restored.get('scope').style['--dot-opacity'], '0');
});

test('crosshair geometry stays static by default; optional movement feedback never moves grenade aim or the center', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;PLAYER.cur="pistol";hudTick(0);');
  const gap = f.get('crosshair').style['--gap'];
  f.run('PLAYER.vx=4;PLAYER.vz=2;PLAYER.bloom=.03;hudTick(0);');
  assert.equal(f.get('crosshair').style['--gap'], gap, 'static aim survives movement and recoil bloom');
  f.get('crosshairDynamic').checked = true; f.get('crosshairDynamic').dispatch('change'); f.run('hudTick(0);');
  assert.ok(parseFloat(f.get('crosshair').style['--gap']) > parseFloat(gap));
  f.run('PLAYER.cur="frag";hudTick(0);'); assert.equal(f.get('crosshair').style['--gap'], gap);
  f.get('uiScale').value = '1.3'; f.get('uiScale').dispatch('input');
  assert.equal(f.get('crosshair').style['--gap'], gap, 'HUD scaling leaves screen-space reticle geometry unchanged');
  assert.match(html, /\.crosshair\{[^}]*left:50%;top:50%;width:0;height:0/);
});

test('mode and tactics selectors persist for the next match while summaries use the active rules', () => {
  const f = fixture(); f.run('UI.menuOpen=false;');
  for (const suffix of ['', '2']) {
    assert.deepEqual(f.get('mode' + suffix).querySelectorAll('option').map(e => e.value), ['tdm','bomb','sniper']);
    assert.deepEqual(f.get('botTactics' + suffix).querySelectorAll('option').map(e => e.value), ['balanced','assault','flank']);
  }
  f.get('mode2').value = 'sniper'; f.get('mode2').dispatch('change');
  f.get('botTactics2').value = 'flank'; f.get('botTactics2').dispatch('change');
  assert.equal(f.get('mode').value, 'sniper'); assert.equal(f.get('botTactics').value, 'flank');
  const saved = JSON.parse(f.store.get('fireline.settings.v1'));
  assert.equal(saved.mode, 'sniper'); assert.equal(saved.botTactics, 'flank');
  assert.equal(f.run('MATCH.rules.mode'), 'bomb'); assert.equal(f.run('MATCH.rules.botTactics'), 'balanced');
  assert.match(f.get('pauseSummary').textContent, /爆破.*均衡协同/);
  assert.match(f.get('pendingRules').textContent, /本场.*爆破.*下场.*隐蔽狙击.*分路包抄/);
  assert.match(f.get('modeHint').textContent, /指挥官.*撤离/);
  assert.equal(f.get('respawnMode').disabled, true, 'sniper respawn timing is part of the mode');
  assert.equal(f.get('respawnMode2').disabled, true);
});

test('sniper HUD presents the mission and extraction instead of kill race rules', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;MATCH.rules.mode="sniper";MATCH.rules.respawnMode="off";MATCH.mission={stage:"target",targetId:"bot1",targetName:"黑鲨",intel:{x:0,z:-23},extract:{x:0,z:25,r:2.5},extractT:0};SETTINGS.mode="bomb";syncHUD();hudTick(0);updateScoreboard();');
  assert.match(f.get('missionTitle').textContent, /指挥官.*黑鲨/);
  assert.doesNotMatch(f.get('roundTag').textContent + f.get('rulesTag').textContent, /30|重生|换装/);
  assert.doesNotMatch(f.get('scoreRules').textContent, /30.*击杀|6.*回合/);
  assert.equal(f.get('nadePips').classList.contains('hidden'), true);
  f.run('MATCH.mission.stage="extract";MATCH.mission.extractT=1;PLAYER.x=0;PLAYER.z=25;syncHUD();hudTick(0);');
  assert.match(f.get('missionTitle').textContent, /撤离/);
  assert.match(f.get('defuseTxt').textContent, /E|撤离/);
  assert.equal(f.get('defuseBox').classList.contains('on'), true);
});

test('TDM offers free live equipment with page shortcuts; sniper mission refuses the shop', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;MATCH.phase="live";MATCH.rules.mode="tdm";PLAYER.cash=0;openShop();');
  assert.equal(f.run('UI.shopOpen'), true);
  assert.match(f.get('shopMode').textContent, /免费.*暂停/);
  assert.equal(f.get('shopCash').textContent, '∞');
  key(f, 'Digit1'); assert.equal(f.calls.buy.at(-1), 'm4');
  f.run('selectShopPage("modern");'); key(f, 'Digit6'); assert.equal(f.calls.buy.at(-1), 'mrad');
  f.run('closeShop(true);MATCH.rules.mode="sniper";openShop();');
  assert.equal(f.run('UI.shopOpen'), false);
  assert.match(f.run('text(UI.notice)'), /任务.*换装/);
  f.run('MATCH.rules.mode="tdm";PLAYER.alive=false;openShop();');
  assert.equal(f.run('UI.shopOpen'), true, 'dead players can choose the next kit');
});

test('sniper help describes objective, no respawn and E extraction', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;MATCH.rules.mode="sniper";SETTINGS.mode="bomb";showHelp(true);');
  assert.match(f.get('helpRulesBody').textContent, /指挥官.*撤离/);
  assert.match(f.get('helpRulesTiming').textContent, /8.*分钟.*不重生/);
  assert.match(f.get('helpBuy').textContent, /不可.*换装/);
  assert.equal(f.get('helpDefuse').classList.contains('hidden'), false);
  assert.match(f.get('helpUse').textContent, /撤离/);
});

test('scope reticle hides with gameplay overlays and on death', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;PLAYER.cur="awm";PLAYER.scoped=true;WEAPON.adsK=1;hudTick(0);');
  assert.equal(f.get('scope').classList.contains('on'), true);
  f.run('UI.paused=true;hudTick(0);'); assert.equal(f.get('scope').classList.contains('on'), false);
  f.run('UI.paused=false;PLAYER.alive=false;hudTick(0);'); assert.equal(f.get('scope').classList.contains('on'), false);
});

test('an open scoreboard refreshes changed statistics after half a second', () => {
 const f=fixture();f.run('UI.menuOpen=false;setScoreboard(true);var oldRows=EL.scoreBody.innerHTML;PLAYER.kills=9;SH.uTime.value=5;hudTick(.05);');
 assert.equal(f.run('oldRows===EL.scoreBody.innerHTML'),false);assert.equal(f.run('UI.scoreT'),5);
});

test('objective prompts use the same height and movement requirements as mission progress', () => {
 const f=fixture();f.run('UI.menuOpen=false;MATCH.rules.mode="sniper";MATCH.mission={stage:"extract",extract:{x:0,y:0,z:25,r:2.5},extractT:0};PLAYER.x=0;PLAYER.z=25;PLAYER.y=2.4;hudTick(0);');
 assert.match(f.get('defuseTxt').textContent,/地面/);
 f.run('PLAYER.y=0;PLAYER.vx=1;hudTick(0);');assert.match(f.get('defuseTxt').textContent,/停止/);
 f.run('PLAYER.vx=0;hudTick(0);');assert.match(f.get('defuseTxt').textContent,/E.*2/);
});

test('brackets adjust scope zoom only during scoped play, respecting bounds and focus', () => {
 const f=fixture();f.run('UI.menuOpen=false;INPUT.locked=true;PLAYER.cur="scout";PLAYER.scoped=true;SETTINGS.scopeZoom=4;');
 key(f,'BracketRight');assert.equal(f.run('SETTINGS.scopeZoom'),4.5);
 key(f,'BracketLeft');assert.equal(f.run('SETTINGS.scopeZoom'),4);
 f.run('SETTINGS.scopeZoom=12;');key(f,'BracketRight');assert.equal(f.run('SETTINGS.scopeZoom'),12);
 f.run('UI.settingsOpen=true;SETTINGS.scopeZoom=4;');key(f,'BracketRight');assert.equal(f.run('SETTINGS.scopeZoom'),4);
});

test('sniper radar excludes bomb sites and C4 while retaining the actual current map', () => {
  const f = fixture(), labels = [];
  const ctx = { clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){},arc(){},fill(){},closePath(){},save(){},translate(){},rotate(){},restore(){},fillText(text){labels.push(text);} };
  f.get('radar').width = f.get('radar').height = 320; f.get('radar').getContext = () => ctx;
  f.run('camForward=()=>[0,0,-1];Object.assign(MAP,{half:28,sites:MAPS.harbor.sites});BOMB.state="dropped";drawRadar();');
  assert.deepEqual(labels, ['A','B','C4']); labels.length = 0;
  f.run('MATCH.rules.mode="sniper";drawRadar();'); assert.deepEqual(labels, []);
});

test('every map has a distinct embedded screenshot for offline menu previews', () => {
  const f = fixture();
  const images = f.run('Object.keys(MAPS).map(id => mapImage(id))');
  for (const image of images) {
    assert.match(image, /^data:image\/jpeg;base64,/, 'menu images are embedded JPEGs');
    assert.ok(Buffer.from(image.split(',')[1], 'base64').length > 1000, 'preview contains image data');
  }
  assert.equal(new Set(images).size, images.length);
});

test('debug opening/closing restores either prior pause state and clears all play input without relocking', () => {
  for (const paused of [false, true]) {
    const f = fixture(); panel(f);
    f.run(`UI.menuOpen=false;UI.paused=${paused};setDebugMode(true);INPUT.keys.KeyW=true;INPUT.use=true;INPUT.jump=true;INPUT.mouseL=true;INPUT.mouseR=true;INPUT.locked=true;PLAYER.firing=true;PLAYER.ads=true;`);
    f.document.pointerLockElement = f.get('gl');
    f.run('toggleDebug(true);');
    assert.equal(f.run('UI.debugOpen && UI.paused'), true); assert.equal(f.get('debugOverlay').classList.contains('hidden'), false);
    assert.equal(f.calls.exit, 1); assert.equal(f.run('Object.keys(INPUT.keys).length'), 0);
    assert.equal(f.run('INPUT.use || INPUT.jump || INPUT.mouseL || INPUT.mouseR || PLAYER.firing || PLAYER.ads'), false);
    f.run('toggleDebug(false);');
    assert.equal(f.run('UI.paused'), paused); assert.equal(f.get('debugOverlay').classList.contains('hidden'), true);
    assert.equal(f.calls.lock, 0); assert.equal(f.run('INPUT.locked'), false);
    f.document.dispatch('pointerlockchange'); assert.equal(f.run('UI.paused'), paused);
  }
});

test('F2 toggles once, Escape closes debug first and UI controls do not activate gameplay hotkeys', () => {
  const f = fixture(); panel(f); f.run('UI.menuOpen=false;setDebugMode(true);');
  key(f, 'F2'); assert.equal(f.run('UI.debugOpen'), true);
  key(f, 'F2', { repeat: true }); assert.equal(f.run('UI.debugOpen'), true);
  key(f, 'KeyE'); key(f, 'Space'); assert.equal(f.run('INPUT.use || INPUT.jump'), false);
  key(f, 'Escape'); assert.equal(f.run('UI.debugOpen || UI.paused'), false);
  key(f, 'Escape', { repeat: true }); assert.equal(f.run('UI.paused'), false);
  f.run('UI.menuOpen=true;'); key(f, 'Enter', { target: f.get('defSize') }); assert.equal(f.calls.starts, 0);
});

test('debug traps keyboard focus and ignores canvas/play mouse input', () => {
  const f = fixture(); panel(f); f.run('UI.menuOpen=false;setDebugMode(true);toggleDebug(true);');
  const controls = f.get('debugPanel').querySelectorAll('button:not(:disabled), input:not(:disabled)');
  controls.at(-1).focus(); key(f, 'Tab'); assert.equal(f.document.activeElement, controls[0]);
  controls[0].focus(); key(f, 'Tab', { shiftKey: true }); assert.equal(f.document.activeElement, controls.at(-1));
  f.run('INPUT.locked=true;'); f.document.dispatch('mousedown', { button: 0, target: controls[0] });
  f.get('gl').dispatch('click'); f.run('requestPlay();');
  assert.equal(f.run('INPUT.mouseL || PLAYER.firing'), false); assert.equal(f.calls.lock, 0); assert.equal(f.calls.updates, 0);
});

test('every debug action routes through the core contract and failure messages are readable', () => {
  const f = fixture(); panel(f); f.run('setDebugMode(true);toggleDebug(true);');
  const buttons = f.get('debugPanel').querySelectorAll('[data-debug-action]');
  for (const b of buttons) b.dispatch('click');
  assert.deepEqual(f.calls.actions.map(a => a[0]), buttons.map(b => b.dataset.debugAction));
  assert.ok(f.calls.actions.some(([a,v]) => a === 'weapon' && v === 'awm'));
  const defuse = buttons.find(b => b.dataset.debugAction === 'defuse'); defuse.dispatch('click');
  assert.equal(f.get('debugMessage').textContent, '当前没有已安放的炸弹');
  const god = f.get('debugPanel').querySelectorAll('[data-debug-toggle]')[0]; god.checked = true; god.dispatch('change');
  assert.equal(f.run('DEBUG.god'), true);
  f.get('debugMode').checked = false; f.get('debugMode').dispatch('change');
  assert.equal(f.run('UI.debugOpen || UI.paused || SETTINGS.debugMode || Object.values(DEBUG).some(Boolean)'), false);
  assert.equal(f.get('debugMode').checked, false); assert.equal(god.checked, false);
  const n = f.calls.actions.length; defuse.dispatch('click'); assert.equal(f.calls.actions.length, n);
});

test('HUD uses actual roster/current rules, respawn seconds and gated infinite reserve; scoreboard includes 24 players', () => {
  const f = fixture();
  f.run(`UI.menuOpen=false;for(let i=0;i<23;i++) BOTS.push({name:'bot'+i,team:i<11?'def':'atk',alive:true,kills:0,deaths:0});
    MATCH.rules.defSize=12;MATCH.rules.atkSize=12;MATCH.rules.respawnMode='all';SETTINGS.respawnMode='off';PLAYER.alive=false;PLAYER.hp=0;PLAYER.respawnT=3;
    syncHUD();hudTick(0);updateScoreboard();`);
  assert.match(f.get('teamDefCount').textContent, /11\s*\/\s*12/); assert.match(f.get('teamAtkCount').textContent, /12\s*\/\s*12/);
  assert.match(f.get('rulesTag').textContent, /全员/); assert.match(f.get('deadSub').textContent, /3\.0.*重生/);
  f.run('PLAYER.respawnT=1.2;hudTick(0);'); assert.match(f.get('deadSub').textContent, /1\.2/);
  assert.equal((f.get('scoreBody').innerHTML.match(/class="playerRow /g) || []).length, 24);
  f.run('setDebugMode(true);DEBUG.infiniteAmmo=true;syncHUD();'); assert.equal(f.get('ammoRes').textContent, '∞');
  f.run('SETTINGS.debugMode=false;syncHUD();'); assert.equal(f.get('ammoRes').textContent, '48');
  f.run('MATCH.rules.respawnMode="off";hudTick(0);'); assert.doesNotMatch(f.get('deadSub').textContent, /秒后重生/);
});

test('debugOpen alone freezes the simulation loop, and QA snapshots expose settings/rules/debug/UI', () => {
  const f = fixture(); panel(f);
  f.run('UI.menuOpen=false;UI.debugOpen=true;UI.paused=false;updateCamera=()=>{};hudTick=()=>{};syncHUD=()=>{};loop(16);');
  assert.equal(f.calls.updates, 0);
  const s = f.window.FIRELINE.state(); assert.equal(s.settings.defSize, 6); assert.equal(s.rules.respawnMode, 'off');
  assert.equal(s.debug.god, false); assert.equal(s.debugOpen, true); assert.equal(s.player.respawnT, 0);
  f.run('SETTINGS.debugMode=true;'); f.window.FIRELINE.ff(0.1); assert.equal(f.calls.updates, 0);
});

test('death panel shows the recorded hit snapshot and clears it on the next life', () => {
  const f = fixture();
  f.run(`UI.menuOpen=false;PLAYER.alive=false;PLAYER.respawnT=3;
    MATCH.deathRecap={attacker:'测试敌人',weaponId:'g28',distance:13,head:true,damage:100,absorbed:20,hits:2,headshots:1};hudTick(0);`);
  assert.match(f.get('deadKiller').textContent, /测试敌人/);
  assert.match(f.get('deadWeapon').textContent, /G28.*13.*头部/);
  assert.match(f.get('deadDamage').textContent, /100.*20.*2.*1/);
  f.run('PLAYER.alive=true;MATCH.deathRecap=null;hudTick(0);');
  assert.equal(f.get('dead').classList.contains('on'), false);
  assert.equal(f.get('deadKiller').textContent, '');
  assert.equal(f.get('deadWeapon').textContent, '');
  assert.equal(f.get('deadDamage').textContent, '');
});

test('drawn matches show a draw on the final result panel', () => {
  const f = fixture();f.run("MATCH.winner=null;MATCH.defScore=MATCH.atkScore=4;MATCH.reason='时间结束 · 平局';showOver();");
  assert.equal(f.get('overTitle').textContent, '平局');
  assert.equal(f.get('overScore').textContent, '4 : 4');
});

test('weather and time selectors persist for the next match without changing current combat', () => {
  const f = fixture();
  assert.deepEqual(f.get('weather').querySelectorAll('option').map(e=>e.value), ['clear','rain','fog','snow']);
  assert.deepEqual(f.get('timeOfDay2').querySelectorAll('option').map(e=>e.value), ['day','night']);
  f.get('weather').value='rain';f.get('weather').dispatch('change');
  f.get('timeOfDay2').value='night';f.get('timeOfDay2').dispatch('change');
  assert.equal(f.run('SETTINGS.weather'),'rain');assert.equal(f.get('weather2').value,'rain');
  assert.equal(f.get('timeOfDay').value,'night');assert.equal(f.run('MATCH.rules.timeOfDay'),'day');
  assert.equal(f.run('MATCH.rules.weather'),'clear');
  assert.match(f.get('menuSummary').textContent,/雨天.*夜战|夜战.*雨天/);
  const restored=fixture(f.store.get('fireline.settings.v1'));
  assert.equal(restored.get('weather').value,'rain');assert.equal(restored.get('timeOfDay').value,'night');
});

test('night flashlight key updates visible state and is suppressed by overlays', () => {
  const f=fixture();f.run("UI.menuOpen=false;MATCH.rules.timeOfDay='night';MATCH.rules.weather='rain';");
  key(f,'KeyF');f.run('hudTick(0);');assert.equal(f.run('ENV.flashlight'),true);
  assert.match(f.get('environmentTag').textContent,/夜战.*雨天.*手电开/);
  f.run('UI.settingsOpen=true;');key(f,'KeyF');assert.equal(f.run('ENV.flashlight'),true);
  f.run('UI.settingsOpen=false;');key(f,'KeyF');f.run('hudTick(0);');assert.match(f.get('environmentTag').textContent,/手电关/);
});

test('core-driven debug disable closes the overlay and immediately clears visible switches', () => {
  const f = fixture(); panel(f);
  f.run('UI.menuOpen=false;setDebugMode(true);DEBUG.god=true;toggleDebug(true);setDebugMode(false);');
  assert.equal(f.run('UI.debugOpen || UI.paused'), false);
  assert.equal(f.get('debugPanel').querySelectorAll('[data-debug-toggle]')[0].checked, false);
  assert.equal(f.get('debugMode').checked, false);
});

test('scoreboard is keyboard/scroll accessible and suppresses gameplay while open', () => {
  const f = fixture(); f.run('UI.menuOpen=false;INPUT.locked=true;INPUT.keys.KeyW=true;');
  f.document.pointerLockElement = f.get('gl'); f.run('setScoreboard(true);');
  assert.equal(f.calls.exit, 1); assert.equal(f.document.activeElement, f.get('score'));
  assert.equal(f.run('Object.keys(INPUT.keys).length'), 0);
  key(f, 'KeyW'); key(f, 'KeyE'); assert.equal(f.run('INPUT.use || !!INPUT.keys.KeyW'), false);
});

test('first canvas click after closing debug locks only, the next click may fire normally', () => {
  const f = fixture(); panel(f); f.run('UI.menuOpen=false;setDebugMode(true);toggleDebug(true);toggleDebug(false);');
  f.document.dispatch('mousedown', { button: 0, target: f.get('gl') }); assert.equal(f.calls.updates, 0);
  f.document.pointerLockElement = f.get('gl'); f.document.dispatch('pointerlockchange'); f.get('gl').dispatch('click');
  assert.equal(f.calls.updates, 0); assert.equal(f.run('PLAYER.firing'), false);
  f.document.dispatch('mousedown', { button: 0, target: f.get('gl') }); assert.equal(f.calls.updates, 1);
});

test('normal mode QA helpers cannot grant equipment, alter combat or skip the buy phase; purchases keep economy checks', () => {
  const f = fixture();
  for (const [name, args] of [['give',['ak']],['teleport',[4,5]],['fire',[1]],['kill',['atk']],['plant',[]],['defuse',[]],['explode',[]],['ff',[1]],['vmTest',[1,2,3]]]) {
    assert.equal(f.window.FIRELINE[name](...args).ok, false, `${name} requires debug mode`);
  }
  assert.equal(f.calls.actions.length, 0); assert.equal(f.calls.updates, 0); assert.equal(f.run('PLAYER.cash'), 1200);
  assert.equal(f.window.FIRELINE.buy('m4').ok, false); assert.deepEqual(f.calls.buy, ['m4']);
  f.window.FIRELINE.start({ live: true }); assert.equal(f.run('MATCH.phase'), 'buy');
});

test('debug mode shop visibly exposes unlimited funds and removes the insufficient-funds state', () => {
  const f = fixture();
  f.run('PLAYER.cash=0;syncShop();');
  assert.equal(f.get('shopCash').textContent, '$0');
  assert.equal(f.get('shopList').children[0].classList.contains('poor'), true);
  f.run('SETTINGS.debugMode=true;syncShop();syncHUD();');
  assert.equal(f.get('shopCash').textContent, '∞');
  assert.equal(f.get('cashNum').textContent, '∞');
  assert.equal(f.get('shopList').children[0].classList.contains('poor'), false);
  assert.match(f.get('shopList').children[0].querySelector('.pr').innerHTML, /免费.*点击领取/);
  f.run('SETTINGS.debugMode=false;syncShop();');
  assert.match(f.get('shopList').children[0].querySelector('.pr').innerHTML, /\$2900.*还差.*2900/);
});

test('shop shortcuts reach new entries 6–9 and preserve the original 1–5', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;UI.shopOpen=true;');
  for (let i = 1; i <= 9; i++) key(f, 'Digit' + i);
  assert.deepEqual(f.calls.buy, ['m4','awm','deagle','armor','frag','mp5','famas','aug','scout']);
});

test('scope HUD and hip-fire gap follow weapon data for any scoped rifle', () => {
  const f = fixture();
  f.run(`WEAPONS.awm.spread=0.001;WEAPONS.scout={...WEAPONS.awm,id:'scout',name:'Scout'};
    UI.menuOpen=false;PLAYER.cur='scout';PLAYER.scoped=false;WEAPON.adsK=0;hudTick(0);`);
  const scoutGap = f.get('crosshair').style['--gap'];
  f.run(`PLAYER.cur='awm';hudTick(0);`);
  assert.equal(scoutGap, f.get('crosshair').style['--gap'], 'scoped rifle hip-fire warning follows data');
  f.run(`PLAYER.cur='scout';PLAYER.scoped=true;WEAPON.adsK=1;hudTick(0);`);
  assert.equal(f.get('scope').classList.contains('on'), true);
  assert.equal(f.get('crosshair').style.display, 'none');
  f.run(`PLAYER.cur='pistol';PLAYER.scoped=false;hudTick(0);`);
  assert.equal(f.get('scope').classList.contains('on'), false);
  assert.equal(f.get('crosshair').style.display, 'block');
});

test('bolt-action fire mode is labeled on the HUD', () => {
  const f = fixture();
  f.run(`PLAYER.cur='awm';syncHUD();`);
  assert.match(f.get('fireMode').textContent, /栓动/);
});

test('held grenade has a stable aim reticle and throw hint, respecting overlays and weapon changes', () => {
  const f = fixture();
  f.run("UI.menuOpen=false;PLAYER.cur='frag';PLAYER.nades=1;SETTINGS.showHints=false;hudTick(0);");
  assert.equal(f.get('crosshair').style.display, 'block');
  const gap = f.get('crosshair').style['--gap'];
  assert.ok(Number.isFinite(parseFloat(gap)));
  assert.match(f.get('hints').textContent, /左键投掷/);
  f.run('PLAYER.vx=4;PLAYER.bloom=.02;hudTick(0);');
  assert.equal(f.get('crosshair').style['--gap'], gap, 'grenade aim does not use firearm spread');
  f.run('UI.paused=true;hudTick(0);');
  assert.equal(f.get('crosshair').style.display, 'none');
  assert.equal(f.get('hints').textContent, '');
  f.run("UI.paused=false;PLAYER.cur='pistol';hudTick(0);");
  assert.equal(f.get('crosshair').style.display, 'block');
  assert.equal(f.get('crosshair').style['--gap'], gap, 'static firearm reticle keeps the same configured center gap');
  assert.doesNotMatch(f.get('hints').textContent, /投掷/);
  f.run("PLAYER.cur='knife';hudTick(0);");
  assert.equal(f.get('crosshair').style.display, 'none');
  f.run("PLAYER.cur='frag';PLAYER.alive=false;hudTick(0);");
  assert.equal(f.get('crosshair').style.display, 'none');
});

test('UI preferences default for old saves, clamp scale and persist independently of render quality', () => {
  const f = fixture('{"quality":0.7}');
  assert.equal(f.run('SETTINGS.uiScale'), 1);
  assert.equal(f.run('SETTINGS.showHints'), true);
  f.run('SETTINGS.uiScale=9;SETTINGS.showHints=false;saveSettings();');
  const saved = JSON.parse(f.store.get('fireline.settings.v1'));
  assert.equal(saved.uiScale, 1.3); assert.equal(saved.showHints, false); assert.equal(saved.quality, 0.7);
});

test('Escape from a paused scoreboard closes the top panel and keeps the match paused', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;showPause();setScoreboard(true);');
  key(f, 'Escape');
  assert.equal(f.run('UI.scoreOpen'), false);
  assert.equal(f.run('UI.paused'), true);
  assert.equal(f.calls.lock, 0);
});

test('settings and nested help return to their origin without resuming or firing', () => {
  const f = fixture();
  assert.equal(f.run('typeof openSettings'), 'function');
  f.run('UI.menuOpen=false;showPause();openSettings("device");showHelp(true);');
  key(f, 'Escape');
  assert.equal(f.run('UI.settingsOpen'), true);
  assert.equal(f.run('UI.helpOpen'), false);
  key(f, 'Escape');
  assert.equal(f.run('UI.settingsOpen'), false);
  assert.equal(f.run('UI.paused'), true);
  assert.equal(f.calls.lock, 0);
});

test('shop keyboard shortcuts still work with a purchase button focused', () => {
  const f = fixture(); f.run('UI.menuOpen=false;UI.shopOpen=true;');
  const row = f.get('shopList').children[0]; row.tagName = 'BUTTON';
  key(f, 'Digit6', {target:row});
  assert.deepEqual(f.calls.buy, ['mp5']);
});

test('shop rows are keyboard controls and report a precise insufficient-funds state', () => {
  const f = fixture(); f.run('PLAYER.cash=1200;syncShop();');
  assert.equal(f.get('shopList').children[0].tagName, 'BUTTON');
  assert.match(f.get('shopList').children[0].querySelector('.pr').innerHTML, /还差.*1700/);
});

test('combat HUD uses concise names and contextual prompts instead of permanent controls', () => {
  const f = fixture();
  f.run('UI.menuOpen=false;PLAYER.cur="scout";syncHUD();hudTick(0);');
  assert.equal(f.get('wpnName').textContent, 'Scout');
  f.run('SETTINGS.showHints=false;MATCH.phase="live";hudTick(0);');
  assert.equal(f.get('hints').textContent, '');
  f.run('MATCH.phase="buy";hudTick(0);');
  assert.match(f.get('hints').textContent, /B.*采购/);
});

test('kill feed keeps existing row nodes across timer ticks and new arrivals', () => {
  const f = fixture(); f.run('UI.menuOpen=false;MATCH.feed.push({killer:"玩家",victim:"bot",weapon:"MP5",head:false,t:0});hudTick(0);');
  const first = f.get('feed').children[0];
  f.run('MATCH.feed[0].t=0.6;hudTick(0);'); assert.equal(f.get('feed').children[0], first);
  f.run('MATCH.feed.unshift({killer:"bot",victim:"玩家",weapon:"AK47",head:true,t:0});hudTick(0);');
  assert.equal(f.get('feed').children[1], first);
  f.run('MATCH.feed[1].t=8;hudTick(0);'); assert.equal(f.get('feed').children.length, 1);
});

test('unchanged procurement frames do not replace price content or lose focused button', () => {
  const f = fixture(); f.run('syncShop();');
  const row = f.get('shopList').children[0], price = row.querySelector('.pr'); row.focus();
  const writes = price.htmlWrites; f.run('syncShop();syncShop();');
  assert.equal(price.htmlWrites, writes); assert.equal(f.document.activeElement, row);
});

test('every procurement row presents its equipment image beside the existing purchase controls', () => {
  const f = fixture();
  for (const row of f.get('shopList').children) {
    const image = row.querySelector('img');
    assert.ok(image, row.dataset.id + ' has a recognizable equipment thumbnail');
    assert.equal(image.src, f.run('UI_EQUIPMENT_SHOTS[' + JSON.stringify(row.dataset.id) + ']'));
    assert.equal(image.alt, '', 'the adjacent equipment name labels this decorative thumbnail');
    assert.ok(row.querySelector('.pr'), 'price and purchase state remain available');
  }
});

test('equipment detail image follows hover, keyboard focus, page selection and purchase', () => {
  const f = fixture(), image = f.get('shopDetailImage');
  const expectDetail = id => {
    assert.equal(f.run('UI.shopSelected'), id);
    assert.equal(image.src, f.run('UI_EQUIPMENT_SHOTS[' + JSON.stringify(id) + ']'));
    assert.equal(image.alt, f.get('shopDetailName').textContent + '装备预览');
  };
  const row = id => f.get('shopList').children.find(e => e.dataset.id === id);
  expectDetail('m4');
  row('armor').dispatch('mouseenter'); expectDetail('armor');
  row('frag').focus(); row('frag').dispatch('focus'); expectDetail('frag');
  f.run("selectShopPage('modern');"); expectDetail('bren3');
  f.run("UI.menuOpen=false;MATCH.phase='buy';openShop();buyItem=id=>{calls.buy.push(id);PLAYER.slots[1]=id;return {ok:true,msg:'已购买 '+id};};");
  row('mp5').focus(); row('mp5').dispatch('click'); expectDetail('mp5');
  assert.equal(f.calls.buy.at(-1), 'mp5');
  assert.equal(f.document.activeElement, row('mp5'), 'purchase retains keyboard focus');
  assert.match(row('mp5').querySelector('.pr').innerHTML, /已装备/);
});

test('unchanged procurement frames retain the preview image and do not reload its data URL', () => {
  const f = fixture(), image = f.get('shopDetailImage');
  const row = f.get('shopList').children[0], thumb = row.querySelector('img'); row.focus();
  const detailWrites = image.srcWrites, thumbWrites = thumb.srcWrites;
  f.run('syncShop();syncShop();syncShop();');
  assert.equal(f.get('shopDetailImage'), image);
  assert.equal(row.querySelector('img'), thumb);
  assert.equal(image.srcWrites, detailWrites);
  assert.equal(thumb.srcWrites, thumbWrites);
  assert.equal(f.document.activeElement, row);
});

test('procurement detail preview has a bounded display height independent of the source image dimensions', () => {
  const rule = html.match(/#shopDetailImage\{([^}]+)\}/)[1];
  const height = rule.match(/(?:^|;)height:(\d+)px(?:;|$)/);
  assert.ok(height, 'explicit display height overrides the image intrinsic height');
  assert.ok(+height[1] >= 190 && +height[1] <= 210, 'preview leaves room for title and specifications at 720px');
  assert.match(rule, /object-fit:contain/, 'the complete equipment silhouette remains visible');
});

test('shop pages map number keys only to the visible catalog and reopening restores classic shortcuts', () => {
  const f=fixture();
  f.run(`WEAPONS.qaModern={...WEAPONS.m4,id:'qaModern'};UI_EQUIPMENT_SHOTS.qaModern=UI_EQUIPMENT_SHOTS.m4;SHOP.push({id:'qaModern',name:'测试现代枪',key:'9',kind:'weapon',price:3100,page:'modern',desc:'目录扩展'});buildShop();UI.menuOpen=false;MATCH.phase='buy';openShop();`);
  assert.equal(f.run('UI.shopPage'),'classic');
  key(f,'Digit1');assert.equal(f.calls.buy.at(-1),'m4');
  assert.equal(f.run('typeof selectShopPage'),'function');
  f.run("selectShopPage('modern');");
  assert.equal(f.get('shopList').children.filter(e=>!e.classList.contains('hidden')).length,f.run("SHOP.filter(it=>it.page==='modern').length"));
  key(f,'Digit9');assert.equal(f.calls.buy.at(-1),'qaModern');
  const count=f.calls.buy.length;key(f,'Digit7');assert.equal(f.calls.buy.length,count,'hidden classic entries cannot be bought');
  f.run('closeShop(true);openShop();');key(f,'Digit6');assert.equal(f.calls.buy.at(-1),'mp5');
});

test('debug equipment is generated from all player slots, excludes bot-only data and binds actions', () => {
  const f=fixture();
  f.run(`WEAPONS.qaModern={...WEAPONS.m4,id:'qaModern',name:'测试现代枪'};buildDebugEquipment();SETTINGS.debugMode=true;`);
  const entries=f.get('debugEquipment').children;
  assert.deepEqual(entries.map(e=>e.dataset.debugValue).sort(),Array.from(f.run('Object.values(WEAPONS).filter(w=>w.slot).map(w=>w.id)')).sort());
  entries.find(e=>e.dataset.debugValue==='qaModern').dispatch('click');
  assert.deepEqual(Array.from(f.calls.actions.at(-1)),['weapon','qaModern']);
});

test('shell reload HUD reports committed rounds and the current single-shell phase', () => {
  const f=fixture();f.run(`WEAPONS.qaShell={...WEAPONS.m4,id:'qaShell',reloadMode:'shell',mag:8};PLAYER.cur='qaShell';PLAYER.mag.qaShell=3;PLAYER.res.qaShell=5;PLAYER.reloadT=.26;PLAYER.reloadMax=.52;PLAYER.reloadPhase='insert';syncHUD();`);
  assert.match(f.get('reloadTag').textContent,/装填\s*3\/8.*左键中断/);
  assert.equal(f.get('reloadProgress').firstElementChild.style.width,'50%');
});

test('weapon movement scale multiplies walk, sprint, crouch and ADS while absent legacy values remain one',()=>{
 const f=fixture();
 for(const [keys,ads] of [[{KeyW:true},false],[{KeyW:true,ShiftLeft:true},false],[{KeyW:true,KeyC:true},false],[{KeyW:true},true]]) {
  f.run(`WEAPONS.qaHeavy={...WEAPONS.m4,id:'qaHeavy',moveScale:.85};MAP.wallIn=27.3;PLAYER.onGround=true;PLAYER.y=0;PLAYER.vy=0;PLAYER.yaw=0;PLAYER.cur='m4';PLAYER.ads=${ads};INPUT.keys=${JSON.stringify(keys)};PLAYER.vx=PLAYER.vz=PLAYER.x=PLAYER.z=0;updatePlayer(.05);var originalSpeed=PLAYER.moveSpeed;PLAYER.cur='qaHeavy';PLAYER.vx=PLAYER.vz=PLAYER.x=PLAYER.z=0;updatePlayer(.05);`);
  assert.ok(Math.abs(f.run('PLAYER.moveSpeed / originalSpeed')-.85)<1e-8);
 }
});
