// 71-panels.js — 菜单、设置、采购与覆盖层。游戏状态仍由比赛/调试核心拥有。
let settingsReturnFocus = null, helpReturnFocus = null, debugReturnFocus = null;

function initHUD() {
  UI.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const e of document.querySelectorAll('[id]')) EL[e.id] = e;
  const on = (id, event, fn) => EL[id].addEventListener(event, fn);
  for (const [id, key, label, format] of [
    ['sens', 'sens', 'sensVal', v => Number(v).toFixed(2)],
    ['vol', 'volume', 'volVal', v => Math.round(v * 100) + '%'],
    ['quality', 'quality', 'qualVal', v => Math.round(v * 100) + '%'],
    ['uiScale', 'uiScale', 'uiScaleVal', v => Math.round(v * 100) + '%'],
  ]) {
    EL[id].value = SETTINGS[key]; setText(label, format(SETTINGS[key]));
    on(id, 'input', e => {
      SETTINGS[key] = +e.target.value; saveSettings();
      setText(label, format(SETTINGS[key]));
      if (key === 'quality') { R.quality = SETTINGS.quality; resizeRenderer(); }
      if (key === 'volume' && typeof AUDIO !== 'undefined' && AUDIO.setVolume) AUDIO.setVolume();
      if (key === 'uiScale') applyUIPreferences();
    });
  }
  EL.showHints.checked = SETTINGS.showHints;
  on('showHints', 'change', e => { SETTINGS.showHints = e.target.checked; saveSettings(); });
  initCrosshairSettings();
  on('debugMode', 'change', e => { setDebugMode(e.target.checked); saveSettings(); syncRuleSettings(); syncDebugPanel(); });
  for (const b of EL.diffSeg.querySelectorAll('button')) b.addEventListener('click', () => {
    SETTINGS.difficulty = b.dataset.diff; applyDifficulty(); saveSettings(); syncRuleSettings();
  });
  for (const suffix of ['', '2']) {
    const selector = EL['mapId' + suffix]; selector.innerHTML = '';
    for (const map of Object.values(MAPS)) {
      const option = document.createElement('option'); option.value = map.id; option.textContent = map.name;
      selector.appendChild(option);
    }
    for (const [key, labels] of [['mode', MODE_LABELS], ['botTactics', BOT_TACTICS_LABELS], ['weather', WEATHER_LABELS], ['timeOfDay', TIME_LABELS]]) {
      EL[key + suffix].innerHTML = '';
      for (const [value, label] of Object.entries(labels)) {
        const option = document.createElement('option'); option.value = value; option.textContent = label;
        EL[key + suffix].appendChild(option);
      }
    }
    for (const key of ['defSize', 'atkSize', 'respawnMode', 'mapId', 'mode', 'botTactics', 'weather', 'timeOfDay']) on(key + suffix, 'change', e => {
      SETTINGS[key] = e.target.value; saveSettings(); syncRuleSettings();
    });
    for (const b of EL['teamPresets' + suffix].querySelectorAll('button')) b.addEventListener('click', () => {
      SETTINGS.defSize = SETTINGS.atkSize = +b.dataset.teamSize;
      saveSettings(); syncRuleSettings();
    });
  }
  EL.mapChoices.innerHTML = '';
  for (const map of Object.values(MAPS)) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'mapChoice';
    button.dataset.mapId = map.id;
    const img = document.createElement('img'); img.alt = ''; img.src = mapImage(map.id);
    button.setAttribute('aria-label', map.name + ' · ' + map.terrain);
    const text = document.createElement('span'); text.className = 'mapChoiceCopy';
    const name = document.createElement('b'); name.textContent = map.name.split(' · ')[0];
    const theme = document.createElement('small'); theme.textContent = map.terrain;
    text.appendChild(name); text.appendChild(theme); button.appendChild(img); button.appendChild(text);
    button.addEventListener('click', () => { SETTINGS.mapId = map.id; saveSettings(); syncRuleSettings(); });
    button.addEventListener('focus', () => button.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    EL.mapChoices.appendChild(button);
  }
  const click = (id, fn) => on(id, 'click', fn);
  for (const b of EL.shopTabs.querySelectorAll('[data-shop-page]')) b.addEventListener('click', () => selectShopPage(b.dataset.shopPage));
  buildDebugEquipment();
  click('menuStart', () => beginGame()); click('menuHelp', () => showHelp(true));
  click('menuSettings', () => openSettings('device')); click('settingsClose', closeSettings);
  click('settingsHelp', () => showHelp(true)); click('helpClose', () => showHelp(false));
  click('pauseResume', () => resumeGame()); click('pauseScore', () => setScoreboard(true));
  click('pauseSettings', () => openSettings('device')); click('pauseRules', () => openSettings('rules'));
  click('pauseQuit', () => returnToMenu()); click('pauseDebug', () => toggleDebug(true));
  click('debugClose', () => toggleDebug(false)); click('scoreClose', () => setScoreboard(false));
  click('overRestart', () => restartGame()); click('overMenu', () => returnToMenu());
  click('shopClose', () => closeShop());
  for (const tab of EL.settingsPanel.querySelectorAll('[data-settings-tab]')) {
    tab.addEventListener('click', () => selectSettingsPage(tab.dataset.settingsTab));
  }
  for (const b of EL.debugPanel.querySelectorAll('[data-debug-action]')) {
    if (b.dataset.debugAction === 'weapon') continue;
    b.addEventListener('click', () => runDebugAction(b.dataset.debugAction, b.dataset.debugValue));
  }
  for (const box of EL.debugPanel.querySelectorAll('[data-debug-toggle]')) {
    box.addEventListener('change', () => runDebugAction(box.dataset.debugToggle, box.checked));
  }
  for (const id of ['settingsOverlay', 'debugOverlay', 'shop', 'score', 'pause', 'help', 'over', 'menu']) {
    for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'contextmenu']) {
      EL[id].addEventListener(type, e => e.stopPropagation());
    }
  }
  applyUIPreferences(); applyCrosshairSettings(); syncRuleSettings(); syncDebugPanel(); buildShop();
  UI.booted = true;
}

function loadSettings() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch (e) { }
  Object.assign(SETTINGS, normalizeSettings(raw));
}
function saveSettings() {
  Object.assign(SETTINGS, normalizeSettings(SETTINGS));
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); } catch (e) { }
}
function mapImage(id) { return UI_MAP_SHOTS[id]; }
function applyUIPreferences() { EL.ui.style.setProperty('--ui-scale', SETTINGS.uiScale); }
function ruleSummary(r) {
  return MAPS[r.mapId].name.split(' · ')[0] + ' · ' + r.defSize + 'v' + r.atkSize + ' · ' + MODE_LABELS[r.mode] + ' · ' + TIME_LABELS[r.timeOfDay] + ' / ' + WEATHER_LABELS[r.weather] + ' · ' + BOT_TACTICS_LABELS[r.botTactics] + ' · ' + (r.mode === 'sniper' ? '3 秒重生' : RESPAWN_LABELS[r.respawnMode]);
}
function syncRuleSettings() {
  for (const suffix of ['', '2']) {
    for (const key of ['defSize', 'atkSize', 'respawnMode', 'mapId', 'mode', 'botTactics', 'weather', 'timeOfDay']) EL[key + suffix].value = SETTINGS[key];
    const sniper = SETTINGS.mode === 'sniper';
    EL['respawnMode' + suffix].disabled = sniper;
    if (sniper) EL['respawnMode' + suffix].value = 'all';
    setText('modeHint' + suffix, sniper ? '先 ' + GAME.sniperTarget + ' 击杀 · ' + GAME.sniperTime / 60 + ' 分钟 · 3 秒重生' : '守住 A/B 点，阻止爆破 · 先赢 6 回合');
    setText('botTacticsHint' + suffix, BOT_TACTICS_DESCRIPTIONS[SETTINGS.botTactics]);
    for (const b of EL['teamPresets' + suffix].querySelectorAll('button')) {
      const active = SETTINGS.defSize === +b.dataset.teamSize && SETTINGS.atkSize === +b.dataset.teamSize;
      b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
    }
  }
  const mapCount = Object.keys(MAPS).length;
  setText('mapCount', mapCount + ' 张' + (mapCount > 9 ? ' · 滚动查看更多' : ''));
  EL.debugMode.checked = SETTINGS.debugMode; EL.pauseDebug.disabled = !SETTINGS.debugMode;
  EL.pauseDebug.classList.toggle('hidden', !SETTINGS.debugMode);
  for (const b of EL.diffSeg.querySelectorAll('button')) {
    const active = b.dataset.diff === SETTINGS.difficulty;
    b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
  }
  setText('diffName', DIFFICULTY[SETTINGS.difficulty].name);
  for (const b of EL.mapChoices.children) {
    const active = b.dataset.mapId === SETTINGS.mapId;
    b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
    if (active && UI.menuOpen) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const map = MAPS[SETTINGS.mapId];
  EL.mapPreview.src = mapImage(map.id); EL.mapPreview.alt = map.name + '实景';
  setText('menuTeams', SETTINGS.defSize + ' v ' + SETTINGS.atkSize);
  setText('menuBrief', map.brief); setText('menuMapSubtitle', map.name); setText('menuTerrain', map.terrain);
  setText('menuSummary', ruleSummary(SETTINGS) + ' · ' + DIFFICULTY[SETTINGS.difficulty].name);
  const current = MATCH.rules || SETTINGS;
  setText('pauseSummary', ruleSummary(current));
  const different = ['mapId', 'defSize', 'atkSize', 'respawnMode', 'mode', 'botTactics', 'weather', 'timeOfDay'].some(k => current[k] !== SETTINGS[k]);
  setText('pendingRules', !UI.menuOpen && different
    ? '本场：' + ruleSummary(current) + '。已保存下场：' + ruleSummary(SETTINGS)
    : '已保存：' + ruleSummary(SETTINGS) + '。下次新比赛生效。');
  if (SETTINGS.defSize !== SETTINGS.atkSize || ![4, 6, 8, 12].includes(SETTINGS.defSize)) EL.customTeams.open = true;
}

function topPanel() {
  if (UI.helpOpen) return EL.help;
  if (UI.settingsOpen) return EL.settingsPanel;
  if (UI.debugOpen) return EL.debugPanel;
  if (UI.shopOpen) return EL.shop;
  if (UI.scoreOpen) return EL.score;
  if (!EL.over.classList.contains('hidden')) return EL.over;
  if (UI.paused) return EL.pause;
  if (UI.menuOpen) return EL.menu;
  return null;
}
function trapPanelFocus(e, panel = topPanel()) {
  if (!panel) return;
  const controls = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary')]
    .filter(el => !el.closest?.('.hidden') && (!el.getClientRects || el.getClientRects().length));
  if (!controls.length) { e.preventDefault(); panel.focus(); return; }
  const first = controls[0], last = controls[controls.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
function releasePlayInput() {
  clearPlayInput(); INPUT.locked = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
function openSettings(page = 'device') {
  if (UI.debugOpen || UI.helpOpen || UI.shopOpen || UI.scoreOpen) return;
  if (!UI.settingsOpen) { UI.settingsWasPaused = UI.paused; settingsReturnFocus = document.activeElement; }
  UI.settingsOpen = true; UI.paused = true; releasePlayInput();
  syncRuleSettings(); selectSettingsPage(page);
  EL.settingsOverlay.classList.remove('hidden'); EL.settingsClose.focus();
}
function selectSettingsPage(page) {
  const rules = page === 'rules';
  for (const p of EL.settingsPanel.querySelectorAll('[data-settings-page]')) p.classList.toggle('hidden', (p.dataset.settingsPage === 'rules') !== rules);
  for (const b of EL.settingsPanel.querySelectorAll('[data-settings-tab]')) {
    const active = (b.dataset.settingsTab === 'rules') === rules;
    b.classList.toggle('on', active); b.setAttribute('aria-selected', String(active));
  }
  setText('settingsTitle', rules ? '下场比赛设置' : '设置');
}
function closeSettings() {
  if (!UI.settingsOpen) return;
  UI.settingsOpen = false; UI.paused = UI.settingsWasPaused; UI.settingsWasPaused = false;
  EL.settingsOverlay.classList.add('hidden'); clearPlayInput();
  if (settingsReturnFocus) settingsReturnFocus.focus(); settingsReturnFocus = null;
}
function showHelp(on) {
  if (on === UI.helpOpen) return;
  if (on) {
    helpReturnFocus = document.activeElement; UI.helpWasPaused = UI.paused;
    UI.helpOpen = true; UI.paused = true; releasePlayInput();
    const sniper = (UI.menuOpen ? SETTINGS : MATCH.rules || SETTINGS).mode === 'sniper';
    setText('helpBuy', sniper ? '存活时免费换装' : '采购（购买阶段）');
    EL.helpDefuse.classList.toggle('hidden', sniper);
    setText('helpRulesTitle', sniper ? '狙击精英 · 团队击杀' : '守住 A/B 点，阻止爆破');
    setText('helpRulesBody', sniper ? '双方使用狙击枪。率先达到 ' + GAME.sniperTarget + ' 击杀的一方获胜；时间到时，击杀更多的一方获胜。' : '你是保卫者。C4 安放后，靠近炸弹并按住 E 拆除；先赢 6 回合的一方获胜。');
    setText('helpRulesTiming', sniper ? GAME.sniperTime / 60 + ' 分钟 · 全员 3 秒重生 · 按 B 免费换装，打开面板时暂停。' : '购买阶段 12 秒 · 行动阶段 100 秒 · C4 倒计时 40 秒 · 拆除需要 5 秒。');
    EL.help.classList.remove('hidden'); EL.helpClose.focus();
  } else {
    UI.helpOpen = false; UI.paused = UI.helpWasPaused;
    EL.help.classList.add('hidden'); clearPlayInput();
    if (helpReturnFocus) helpReturnFocus.focus(); helpReturnFocus = null;
  }
}
function toggleDebug(force) {
  const on = force === undefined ? !UI.debugOpen : !!force;
  if (on && (!SETTINGS.debugMode || UI.settingsOpen || UI.helpOpen)) return false;
  if (on === UI.debugOpen) return on;
  if (on) {
    UI.debugWasPaused = UI.paused; debugReturnFocus = document.activeElement;
    UI.debugOpen = true; UI.paused = true;
    closeShop(true); setScoreboard(false); EL.pause.classList.add('hidden'); releasePlayInput();
    EL.debugOverlay.classList.remove('hidden');
    setText('debugMessage', '世界已暂停，选择动作后关闭面板返回。'); EL.debugMessage.classList.remove('error');
    syncDebugPanel(); EL.debugClose.focus();
  } else {
    UI.debugOpen = false; UI.paused = UI.debugWasPaused; UI.debugWasPaused = false;
    EL.debugOverlay.classList.add('hidden');
    EL.pause.classList.toggle('hidden', !UI.paused || UI.menuOpen || MATCH.phase === 'matchover');
    clearPlayInput(); syncRuleSettings(); syncDebugPanel();
    if ((UI.paused || UI.menuOpen) && debugReturnFocus) debugReturnFocus.focus();
    else if (document.activeElement) document.activeElement.blur();
    debugReturnFocus = null;
  }
  return on;
}
function trapDebugFocus(e) { trapPanelFocus(e, EL.debugPanel); }
function buildDebugEquipment() {
  EL.debugEquipment.innerHTML = '';
  for (const w of Object.values(WEAPONS).filter(w => w.slot)) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn';
    button.setAttribute('data-debug-action', 'weapon'); button.setAttribute('data-debug-value', w.id);
    button.textContent = w.tag || w.name;
    button.addEventListener('click', () => runDebugAction('weapon', w.id));
    EL.debugEquipment.appendChild(button);
  }
}
function syncDebugPanel() {
  for (const box of EL.debugPanel.querySelectorAll('[data-debug-toggle]')) box.checked = !!(SETTINGS.debugMode && DEBUG[box.dataset.debugToggle]);
}
function runDebugAction(action, value) {
  const result = SETTINGS.debugMode ? debugAction(action, value) : { ok: false, msg: '请先在设置中开启调试模式' };
  setText('debugMessage', result.msg || '当前状态不允许此操作');
  EL.debugMessage.classList.toggle('error', !result.ok); syncDebugPanel(); syncHUD(); return result;
}
function applyDifficulty() { if (typeof BOTS !== 'undefined') for (const b of BOTS) b.diff = DIFFICULTY[SETTINGS.difficulty]; }
function initCrosshairSettings() {
  for (const [key, format] of [['crosshairSize', v => Math.round(v * 100) + '%'], ['crosshairThickness', v => v + ' px'], ['crosshairGap', v => v + ' px']]) {
    EL[key].value = SETTINGS[key]; setText(key + 'Val', format(SETTINGS[key]));
    EL[key].addEventListener('input', e => {
      SETTINGS[key] = +e.target.value; saveSettings(); setText(key + 'Val', format(SETTINGS[key])); applyCrosshairSettings();
    });
  }
  for (const key of ['crosshairOutline', 'crosshairGlow', 'crosshairDot', 'crosshairDynamic']) {
    EL[key].checked = SETTINGS[key];
    EL[key].addEventListener('change', e => { SETTINGS[key] = e.target.checked; saveSettings(); applyCrosshairSettings(); });
  }
  for (const b of EL.crosshairColors.querySelectorAll('button')) b.addEventListener('click', () => {
    SETTINGS.crosshair = b.dataset.crosshair; saveSettings(); applyCrosshairSettings();
  });
}
function applyCrosshairSettings() {
  const props = {
    '--col': SETTINGS.crosshair, '--len': 8 * SETTINGS.crosshairSize + 'px',
    '--gap': SETTINGS.crosshairGap * SETTINGS.crosshairSize + 'px', '--thickness': SETTINGS.crosshairThickness + 'px',
    '--dot-size': Math.max(2, SETTINGS.crosshairThickness + 1) + 'px', '--dot-opacity': SETTINGS.crosshairDot ? '1' : '0',
    '--outline': SETTINGS.crosshairOutline ? '0 0 0 1px #07100a' : '0 0 0 0 transparent',
    '--glow': SETTINGS.crosshairGlow ? '0 0 6px var(--col)' : '0 0 0 transparent',
  };
  for (const id of ['crosshair', 'scope', 'crosshairPreviewLight', 'crosshairPreviewDark']) {
    for (const [key, value] of Object.entries(props)) EL[id].style.setProperty(key, value);
  }
  for (const b of EL.crosshairColors.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.crosshair === SETTINGS.crosshair.toLowerCase()));
}
function hideBoot() { EL.boot.style.opacity = '0'; setTimeout(() => EL.boot.classList.add('hidden'), 520); }
function showMenu() {
  showHelp(false); closeSettings(); toggleDebug(false);
  UI.menuOpen = true; UI.shopOpen = UI.scoreOpen = UI.paused = false;
  for (const id of ['hud', 'shop', 'pause', 'score', 'over']) EL[id].classList.add('hidden');
  EL.menu.classList.remove('hidden'); EL.lockHint.classList.remove('on');
  syncRuleSettings(); EL.menuStart.focus();
}
function hideMenu() {
  UI.menuOpen = false; EL.menu.classList.add('hidden'); EL.hud.classList.remove('hidden');
  UI.hintUntil = SH.uTime.value + 12; UI.lockFailed = false;
  if (document.activeElement) document.activeElement.blur();
}
function showPause() {
  if (UI.debugOpen || UI.menuOpen || UI.settingsOpen || UI.helpOpen || !MATCH.started) return;
  UI.paused = true; releasePlayInput(); syncRuleSettings();
  EL.pause.classList.remove('hidden'); EL.pauseResume.focus();
}
function hidePause() { UI.paused = false; EL.pause.classList.add('hidden'); }
function setScoreboard(on) {
  if (on && (UI.debugOpen || UI.settingsOpen || UI.helpOpen)) return;
  const wasOpen = UI.scoreOpen; UI.scoreOpen = !!on;
  EL.score.classList.toggle('hidden', !on);
  if (on) { releasePlayInput(); updateScoreboard(); EL.score.focus(); }
  else if (wasOpen) {
    if (UI.paused) EL.pauseScore.focus(); else if (document.activeElement) document.activeElement.blur();
  }
}
function showOver() {
  if (!MATCH.started) return;
  showHelp(false); closeSettings(); toggleDebug(false); closeShop(true); setScoreboard(false); hidePause();
  const win = MATCH.winner === PLAYER.team, draw = !MATCH.winner;
  setText('overTitle', draw ? '平局' : win ? '保卫者胜利' : '潜伏者胜利');
  EL.overTitle.style.color = draw ? 'var(--ink)' : win ? 'var(--cyan)' : 'var(--amber)';
  setText('overScore', MATCH.defScore + ' : ' + MATCH.atkScore);
  setText('overSub', MAP.name + ' · ' + (MATCH.reason || (draw ? '双方比分相同' : win ? '防守成功' : '防线失守')));
  setText('overStats', '击杀 ' + PLAYER.kills + ' · 阵亡 ' + PLAYER.deaths);
  EL.over.classList.remove('hidden'); releasePlayInput(); EL.overRestart.focus();
}
function hideOver() { EL.over.classList.add('hidden'); }

function buildShop() {
  EL.shopList.innerHTML = '';
  for (const it of SHOP) {
    const row = document.createElement('button'); row.type = 'button'; row.className = 'shopItem'; row.dataset.id = it.id;
    row.innerHTML = '<span class="key">' + it.key + '</span><span class="shopCopy"><span class="nm">' + it.name + '</span><span class="ds">' + it.desc + '</span></span><div class="pr"></div>';
    const image = document.createElement('img'); image.className = 'shopThumb'; image.alt = '';
    image.src = UI_EQUIPMENT_SHOTS[it.id]; image.width = 96; image.height = 58; image.draggable = false;
    row.insertBefore(image, row.querySelector('.shopCopy'));
    row.addEventListener('click', () => { if (UI.shopOpen) shopBuyIndex(SHOP.indexOf(it)); });
    row.addEventListener('mouseenter', () => showShopDetail(it.id));
    row.addEventListener('focus', () => showShopDetail(it.id));
    EL.shopList.appendChild(row);
  }
  selectShopPage(UI.shopPage);
}
function shopItemVisible(item) {
  return (item.page || 'classic') === UI.shopPage && ((MATCH.rules || SETTINGS).mode !== 'sniper' || SNIPER_WEAPONS.includes(item.id));
}
function selectShopPage(page) {
  UI.shopPage = page === 'modern' ? 'modern' : 'classic';
  for (const b of EL.shopTabs.querySelectorAll('[data-shop-page]')) {
    const active = b.dataset.shopPage === UI.shopPage;
    b.classList.toggle('on', active); b.setAttribute('aria-selected', String(active));
  }
  for (const row of EL.shopList.children) {
    const item = SHOP.find(it => it.id === row.dataset.id);
    row.classList.toggle('hidden', !shopItemVisible(item));
  }
  const items = SHOP.filter(shopItemVisible);
  UI.shopSelected = items[0]?.id || null;
  if (UI.shopSelected) showShopDetail(UI.shopSelected);
  const keys = items.map(it => it.key), shortcuts = keys.every((key, i) => +key === i + 1) ? '1–' + keys.length : keys.join(' / ');
  setText('shopMessage', (MATCH.rules || SETTINGS).mode === 'sniper' ? '狙击换装 · 按 ' + shortcuts + ' 或点击免费换装。' : '数字键 ' + shortcuts + ' 采购本页装备；关闭后继续倒计时。');
}
function shopBuyKey(key) {
  const index = SHOP.findIndex(it => shopItemVisible(it) && it.key === key);
  if (index >= 0) shopBuyIndex(index);
}
function showShopDetail(id) {
  UI.shopSelected = id;
  const item = SHOP.find(it => it.id === id), w = WEAPONS[id];
  for (const row of EL.shopList.children) row.classList.toggle('selected', row.dataset.id === id);
  if (EL.shopDetailImage.dataset.equipment !== id) {
    EL.shopDetailImage.src = UI_EQUIPMENT_SHOTS[id];
    EL.shopDetailImage.alt = item.name + '装备预览'; EL.shopDetailImage.dataset.equipment = id;
  }
  setText('shopDetailName', item.name);
  setText('shopDetailType', item.kind === 'armor' ? '防护装备' : item.kind === 'nade' ? '投掷装备' : w.bolt ? '栓动狙击枪' : w.auto ? '全自动武器' : '半自动武器');
  setText('shopDetailDesc', item.desc);
  const stats = item.kind === 'armor' ? [['护甲', GAME.playerArmor], ['作用', '吸收部分伤害']]
    : item.kind === 'nade' ? [['携带', '1 颗'], ['引信', WEAPONS.frag.fuse + ' 秒']]
    : [['弹匣', w.mag + ' 发'], ['换弹', w.reloadMode === 'shell' ? '逐发 · ' + w.reloadInsert + ' 秒/发' : w.reload + ' 秒'], ['瞄具', w.scope ? '瞄准镜' : '机械瞄准']];
  const html = stats.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('');
  if (EL.shopDetailStats.innerHTML !== html) EL.shopDetailStats.innerHTML = html;
  const previous = w && PLAYER.slots[w.slot];
  setText('shopReplaceHint', item.kind === 'weapon' && previous && previous !== id
    ? ((MATCH.rules || SETTINGS).mode === 'sniper' ? '换装后替换当前' : '购买后替换当前') + (w.slot === 1 ? '主武器：' : '副武器：') + WEAPONS[previous].name
    : (MATCH.rules || SETTINGS).mode === 'sniper' ? '完成换装后关闭面板，继续战斗。' : '采购完成后关闭面板，继续准备阶段。');
}
function syncShop() {
  const sniper = (MATCH.rules || SETTINGS).mode === 'sniper', free = SETTINGS.debugMode || sniper;
  setText('shopTitle', sniper ? '狙击换装' : '战术采购');
  setText('shopClose', sniper ? '完成换装' : '完成采购');
  setText('shopCash', free ? '∞' : '$' + PLAYER.cash);
  setText('shopMode', sniper ? '狙击换装 · 免费 · 已暂停' : SETTINGS.debugMode ? '调试采购 · 免费 · 已暂停' : '采购中 · 已暂停');
  setText('shopClockLabel', sniper ? '本场剩余' : '准备时间');
  for (const row of EL.shopList.children) {
    const it = SHOP.find(s => s.id === row.dataset.id);
    const owned = it.kind === 'weapon' ? PLAYER.slots[1] === it.id || PLAYER.slots[2] === it.id
      : it.kind === 'armor' ? PLAYER.armor >= GAME.playerArmor : PLAYER.nades > 0;
    const poor = !free && PLAYER.cash < it.price && !owned;
    row.classList.toggle('poor', poor); row.classList.toggle('owned', owned);
    row.setAttribute('aria-disabled', String(owned || poor));
    const price = owned ? it.kind === 'armor' ? '护甲已满' : it.kind === 'nade' ? '已有手雷' : '已装备' : free ? '免费' : '$' + it.price;
    const detail = owned ? '无需购买' : poor ? '还差 $' + (it.price - PLAYER.cash) : free ? '点击领取' : '点击购买';
    const html = '<span class="price">' + price + '</span><small>' + detail + '</small>';
    const p = row.querySelector('.pr'); if (p.innerHTML !== html) p.innerHTML = html;
  }
  setText('shopTimer', sniper ? fmtClock(MATCH.timer) : Math.max(0, Math.ceil(MATCH.phase === 'buy' ? MATCH.phaseT : 0)) + ' 秒');
  if (UI.shopSelected) showShopDetail(UI.shopSelected);
}
function openShop() {
  const sniper = (MATCH.rules || SETTINGS).mode === 'sniper';
  if ((sniper ? MATCH.phase !== 'live' || !PLAYER.alive : MATCH.phase !== 'buy') || UI.menuOpen || UI.paused || UI.debugOpen || UI.settingsOpen || UI.helpOpen || UI.scoreOpen) {
    UI.notice = sniper ? '存活时按 B 免费更换狙击枪' : '本回合采购已结束'; UI.noticeUntil = SH.uTime.value + 2; return;
  }
  UI.shopOpen = true; releasePlayInput(); EL.shop.classList.remove('hidden');
  selectShopPage('classic'); EL.shopMessage.classList.remove('error');
  syncShop();
  (sniper ? [...EL.shopList.children].find(row => !row.classList.contains('hidden')) : EL.shopClose).focus();
  sfx('ui', 0, 0, 0, { vol: 0.4 });
}
function closeShop(silent) {
  UI.shopOpen = false; EL.shop.classList.add('hidden'); clearPlayInput();
  if (!silent && !UI.menuOpen && !UI.paused && !UI.debugOpen) { if (document.activeElement) document.activeElement.blur(); requestPlay(); }
}
function shopBuyIndex(i) {
  if (!UI.shopOpen) return;
  const item = SHOP[i]; if (!item || !shopItemVisible(item)) return;
  const result = buyItem(item.id);
  setText('shopMessage', result.msg || (result.ok ? '已购买 ' + item.name : '当前不能购买'));
  EL.shopMessage.classList.toggle('error', !result.ok);
  showShopDetail(item.id); syncShop();
}
