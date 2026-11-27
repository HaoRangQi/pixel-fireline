// 71-panels.js — 菜单、设置、采购与覆盖层。游戏状态仍由比赛/调试核心拥有。
let settingsReturnFocus = null, helpReturnFocus = null, debugReturnFocus = null;

function initHUD() {
  UI.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const e of document.querySelectorAll('[id]')) EL[e.id] = e;
  setLocale(SETTINGS.language, false);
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
  EL.menuLanguage.value = EL.languageSelect.value = SETTINGS.language;
  EL.scopeZoom.value = SETTINGS.scopeZoom;
  setText('scopeZoomVal', SETTINGS.scopeZoom + '×');
  on('scopeZoom', 'input', e => {
    SETTINGS.scopeZoom = +e.target.value; saveSettings();
    setText('scopeZoomVal', SETTINGS.scopeZoom + '×');
  });
  EL.menuLanguage.value = EL.languageSelect.value = SETTINGS.language;
  on('languageSelect', 'change', e => setLocale(e.target.value));
  on('menuLanguage', 'change', e => setLocale(e.target.value));
  EL.showHints.checked = SETTINGS.showHints;
  on('showHints', 'change', e => { SETTINGS.showHints = e.target.checked; saveSettings(); });
  initCrosshairSettings();
  on('debugMode', 'change', e => { setDebugMode(e.target.checked); saveSettings(); syncRuleSettings(); syncDebugPanel(); });
  for (const b of EL.diffSeg.querySelectorAll('button')) b.addEventListener('click', () => {
    SETTINGS.difficulty = b.dataset.diff; applyDifficulty(); saveSettings(); syncRuleSettings();
  });
  for (const suffix of ['', '2']) {
    for (const id of SNIPER_WEAPONS) { const option = document.createElement('option'); option.value = id; option.textContent = t(WEAPONS[id].name); EL['sniperWeapon' + suffix].appendChild(option); }
    const selector = EL['mapId' + suffix]; selector.innerHTML = '';
    for (const map of Object.values(MAPS)) {
      const option = document.createElement('option'); option.value = map.id; option.textContent = t(map.name);
      selector.appendChild(option);
    }
    for (const [key, labels] of [['mode', MODE_LABELS], ['botTactics', BOT_TACTICS_LABELS], ['weather', WEATHER_LABELS], ['timeOfDay', TIME_LABELS]]) {
      EL[key + suffix].innerHTML = '';
      for (const [value, label] of Object.entries(labels)) {
        const option = document.createElement('option'); option.value = value; option.textContent = t(label);
        EL[key + suffix].appendChild(option);
      }
    }
    for (const key of ['defSize', 'atkSize', 'respawnMode', 'mapId', 'mode', 'botTactics', 'weather', 'timeOfDay', 'sniperWeapon']) on(key + suffix, 'change', e => {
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
    button.setAttribute('aria-label', t(map.name) + ' · ' + t(map.terrain));
    const text = document.createElement('span'); text.className = 'mapChoiceCopy';
    const name = document.createElement('b'); name.textContent = t(map.name.split(' · ')[0]);
    const theme = document.createElement('small'); theme.textContent = t(map.terrain);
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
  const map = t(MAPS[r.mapId].name.split(' · ')[0]);
  const respawn = r.mode === 'sniper' || r.mode === 'tdm' ? '' : ' · ' + t(RESPAWN_LABELS[r.respawnMode]);
  return map + ' · ' + r.defSize + 'v' + r.atkSize + ' · ' + t(MODE_LABELS[r.mode]) + ' · ' + t(TIME_LABELS[r.timeOfDay]) + ' / ' + t(WEATHER_LABELS[r.weather]) + ' · ' + t(BOT_TACTICS_LABELS[r.botTactics]) + respawn + (r.mode === 'sniper' ? ' · ' + t(WEAPONS[r.sniperWeapon].name) : '');
}
function syncRuleSettings() {
  for (const suffix of ['', '2']) {
    for (const key of ['defSize', 'atkSize', 'respawnMode', 'mapId', 'mode', 'botTactics', 'weather', 'timeOfDay', 'sniperWeapon']) EL[key + suffix].value = SETTINGS[key];
    for (const map of Object.values(MAPS)) {
      const option = [...EL['mapId' + suffix].children].find(e => e.value === map.id);
      if (option) option.textContent = t(map.name);
    }
    for (const [key, labels] of [['mode', MODE_LABELS], ['botTactics', BOT_TACTICS_LABELS], ['weather', WEATHER_LABELS], ['timeOfDay', TIME_LABELS]]) {
      for (const option of EL[key + suffix].children) option.textContent = t(labels[option.value]);
    }
    EL['sniperLoadout' + suffix].classList.toggle('hidden', SETTINGS.mode !== 'sniper');
    for (const option of EL['sniperWeapon' + suffix].children) option.textContent = t(WEAPONS[option.value].name);
    const fixedRespawn = SETTINGS.mode === 'sniper' || SETTINGS.mode === 'tdm';
    EL['respawnMode' + suffix].disabled = fixedRespawn;
    if (fixedRespawn) EL['respawnMode' + suffix].value = SETTINGS.mode === 'tdm' ? 'all' : 'off';
    setText('modeHint' + suffix, t(MODE_DESCRIPTIONS[SETTINGS.mode]));
    setText('botTacticsHint' + suffix, t(BOT_TACTICS_DESCRIPTIONS[SETTINGS.botTactics]));
    for (const b of EL['teamPresets' + suffix].querySelectorAll('button')) {
      const active = SETTINGS.defSize === +b.dataset.teamSize && SETTINGS.atkSize === +b.dataset.teamSize;
      b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
    }
  }
  const mapCount = Object.keys(MAPS).length;
  setText('mapCount', t(mapCount > 9 ? '共 {count} 张地图 · 滚动查看更多' : '共 {count} 张地图', { count: mapCount }));
  EL.debugMode.checked = SETTINGS.debugMode; EL.pauseDebug.disabled = !SETTINGS.debugMode;
  EL.pauseDebug.classList.toggle('hidden', !SETTINGS.debugMode);
  for (const b of EL.diffSeg.querySelectorAll('button')) {
    const active = b.dataset.diff === SETTINGS.difficulty;
    b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
  }
  setText('diffName', t(DIFFICULTY[SETTINGS.difficulty].name));
  EL.menuLanguage.value = EL.languageSelect.value = SETTINGS.language;
  EL.scopeZoom.value = SETTINGS.scopeZoom;
  setText('scopeZoomVal', SETTINGS.scopeZoom + '×');
  for (const b of EL.mapChoices.children) {
    const active = b.dataset.mapId === SETTINGS.mapId;
    b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
    const choiceMap = MAPS[b.dataset.mapId];
    b.setAttribute('aria-label', t(choiceMap.name) + ' · ' + t(choiceMap.terrain));
    b.querySelector('b').textContent = t(choiceMap.name.split(' · ')[0]);
    b.querySelector('small').textContent = t(choiceMap.terrain);
    if (active && UI.menuOpen) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const map = MAPS[SETTINGS.mapId];
  EL.mapPreview.src = mapImage(map.id); EL.mapPreview.alt = t(map.name) + t('实景');
  setText('menuTeams', SETTINGS.defSize + ' v ' + SETTINGS.atkSize);
  setText('menuBrief', t(map.brief)); setText('menuMapSubtitle', t(map.name)); setText('menuTerrain', t(map.terrain));
  setText('menuSummary', ruleSummary(SETTINGS) + ' · ' + t(DIFFICULTY[SETTINGS.difficulty].name));
  const current = MATCH.rules || SETTINGS;
  setText('pauseSummary', ruleSummary(current));
  const different = ['mapId', 'defSize', 'atkSize', 'respawnMode', 'mode', 'botTactics', 'weather', 'timeOfDay', 'sniperWeapon'].some(k => current[k] !== SETTINGS[k]);
  setText('pendingRules', !UI.menuOpen && different
    ? t('本场：{current}。已保存下场：{next}', { current: ruleSummary(current), next: ruleSummary(SETTINGS) })
    : t('已保存：{rules}。下次新比赛生效。', { rules: ruleSummary(SETTINGS) }));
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
  setText('settingsTitle', t(rules ? '下场比赛设置' : '设置'));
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
    syncHelp();
    EL.help.classList.remove('hidden'); EL.helpClose.focus();
  } else {
    UI.helpOpen = false; UI.paused = UI.helpWasPaused;
    EL.help.classList.add('hidden'); clearPlayInput();
    if (helpReturnFocus) helpReturnFocus.focus(); helpReturnFocus = null;
  }
}
function syncHelp() {
  const mode = (UI.menuOpen ? SETTINGS : MATCH.rules || SETTINGS).mode;
  const sniper = mode === 'sniper', bomb = mode === 'bomb';
  setText('helpBuy', t(sniper ? '任务中不可换装' : mode === 'tdm' ? '选择下次重生装备' : '采购（购买阶段）'));
  EL.helpDefuse.classList.toggle('hidden', !bomb && !sniper);
  setText('helpUse', t(sniper ? '按住回收情报 / 撤离' : '按住拆除炸弹'));
  setText('helpRulesTitle', t(mode === 'sniper' ? '隐蔽狙击 · 指定目标与撤离' : mode === 'tdm' ? '团队竞技 · 限时团队击杀' : '守住 A/B 点，阻止爆破'));
  setText('helpRulesBody', t(mode === 'sniper' ? '击毙指挥官后，靠近目标位置回收情报，再返回起点撤离。队友负责入口掩护。' : mode === 'tdm' ? '率先达到目标击杀数的一方获胜。装备免费选择，在下次重生生效。' : '你是保卫者。C4 安放后，靠近炸弹并按住 E 拆除；先赢 {n} 回合的一方获胜。', { n: GAME.winRounds }));
  setText('helpRulesTiming', t(sniper ? '8 分钟 · 不重生 · 回收情报需 E 1.5 秒，撤离需 E 2 秒。' : mode === 'tdm' ? '双方全员重生 · 选择重生装备 · 比赛限时。' : '购买阶段 12 秒 · 行动阶段 100 秒 · C4 倒计时 40 秒 · 拆除需要 5 秒。'));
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
    setText('debugMessage', t('世界已暂停，选择动作后关闭面板返回。')); EL.debugMessage.classList.remove('error');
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
    button.textContent = t(w.tag || w.name);
    button.addEventListener('click', () => runDebugAction('weapon', w.id));
    EL.debugEquipment.appendChild(button);
  }
}
function syncDebugPanel() {
  for (const box of EL.debugPanel.querySelectorAll('[data-debug-toggle]')) box.checked = !!(SETTINGS.debugMode && DEBUG[box.dataset.debugToggle]);
}
function runDebugAction(action, value) {
  const result = SETTINGS.debugMode ? debugAction(action, value) : { ok: false, msg: '请先在设置中开启调试模式' };
  setText('debugMessage', result.msg || t('当前状态不允许此操作'));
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
  renderOver();
  EL.over.classList.remove('hidden'); releasePlayInput(); EL.overRestart.focus();
}
function renderOver() {
  const win = MATCH.winner === PLAYER.team, draw = !MATCH.winner, sniper = MATCH.rules?.mode === 'sniper';
  setText('overTitle', t(sniper ? win ? '任务完成' : '任务失败' : draw ? '平局' : win ? '保卫者胜利' : '潜伏者胜利'));
  EL.overTitle.style.color = draw ? 'var(--ink)' : win ? 'var(--cyan)' : 'var(--amber)';
  EL.overScore.classList.toggle('hidden', sniper);
  setText('overScore', MATCH.defScore + ' : ' + MATCH.atkScore);
  setText('overSub', t(MAP.name) + ' · ' + (MATCH.reason ? text(MATCH.reason) : t(draw ? '双方比分相同' : win ? '防守成功' : '防线失守')));
  setText('overStats', t('击杀 {kills} · 阵亡 {deaths}', { kills: PLAYER.kills, deaths: PLAYER.deaths }));
}
function hideOver() { EL.over.classList.add('hidden'); }

function shopDescription(item) {
  return t(item.id === 'frag' && (MATCH.rules || SETTINGS).mode === 'tdm' ? '4 切换 · 左键投掷 · 每次重生 1 颗' : item.desc);
}
function buildShop() {
  EL.shopList.innerHTML = '';
  for (const it of SHOP) {
    const row = document.createElement('button'); row.type = 'button'; row.className = 'shopItem'; row.dataset.id = it.id;
    row.innerHTML = '<span class="key">' + it.key + '</span><span class="shopCopy"><span class="nm">' + t(it.name) + '</span><span class="ds">' + shopDescription(it) + '</span></span><div class="pr"></div>';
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
  setText('shopMessage', (MATCH.rules || SETTINGS).mode === 'tdm'
    ? t('按 {keys} 选择装备，下次重生时领取。', { keys: shortcuts })
    : t('数字键 {keys} 采购本页装备；关闭后继续倒计时。', { keys: shortcuts }));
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
    EL.shopDetailImage.dataset.equipment = id;
  }
  EL.shopDetailImage.alt = t(item.name) + t('装备预览');
  setText('shopDetailName', t(item.name));
  setText('shopDetailType', t(item.kind === 'armor' ? '防护装备' : item.kind === 'nade' ? '投掷装备' : w.bolt ? '栓动狙击枪' : w.auto ? '全自动武器' : '半自动武器'));
  setText('shopDetailDesc', shopDescription(item));
  const stats = item.kind === 'armor' ? [[t('护甲'), GAME.playerArmor], [t('作用'), t('吸收部分伤害')]]
    : item.kind === 'nade' ? [[t('携带'), '1' + t(' 颗')], [t('引信'), t('{seconds} 秒', { seconds: WEAPONS.frag.fuse })]]
    : [[t('弹匣'), w.mag + t(' 发')], [t('换弹'), w.reloadMode === 'shell' ? t('逐发 · {seconds} 秒/发', { seconds: w.reloadInsert }) : t('{seconds} 秒', { seconds: w.reload })], [t('瞄具'), t(w.scope ? '瞄准镜' : '机械瞄准')]];
  const html = stats.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('');
  if (EL.shopDetailStats.innerHTML !== html) EL.shopDetailStats.innerHTML = html;
  if ((MATCH.rules || SETTINGS).mode === 'tdm') { setText('shopReplaceHint', '选择不会改变当前装备；下次重生时应用并补充弹药。'); return; }
  const previous = w && PLAYER.slots[w.slot];
  setText('shopReplaceHint', item.kind === 'weapon' && previous && previous !== id
    ? t((MATCH.rules || SETTINGS).mode === 'tdm' ? '换装后替换当前' : '购买后替换当前') + (w.slot === 1 ? t('主武器：') : t('副武器：')) + t(WEAPONS[previous].name)
    : t((MATCH.rules || SETTINGS).mode === 'tdm' ? '完成换装后关闭面板，继续战斗。' : '采购完成后关闭面板，继续准备阶段。'));
}
function syncShop() {
  const tdm = (MATCH.rules || SETTINGS).mode === 'tdm', free = SETTINGS.debugMode || tdm;
  setText('shopTitle', t(tdm ? '重生装备' : '战术采购'));
  setText('shopClose', t(tdm ? '保存选择' : '完成采购'));
  setText('shopCash', free ? '∞' : '$' + PLAYER.cash);
  setText('shopMode', t(tdm ? '免费选择 · 下次重生生效 · 已暂停' : SETTINGS.debugMode ? '调试采购 · 免费 · 已暂停' : '采购中 · 已暂停'));
  setText('shopClockLabel', t(tdm ? '本场剩余' : '准备时间'));
  for (const row of EL.shopList.children) {
    const it = SHOP.find(s => s.id === row.dataset.id);
    row.querySelector('.nm').textContent = t(it.name);
    row.querySelector('.ds').textContent = shopDescription(it);
    const owned = tdm ? loadoutHasItem(PLAYER.nextLoadout || DEFAULT_TDM_LOADOUT, it) : it.kind === 'weapon' ? PLAYER.slots[1] === it.id || PLAYER.slots[2] === it.id
      : it.kind === 'armor' ? PLAYER.armor >= GAME.playerArmor : PLAYER.nades > 0;
    const poor = !free && PLAYER.cash < it.price && !owned;
    row.classList.toggle('poor', poor); row.classList.toggle('owned', owned);
    row.setAttribute('aria-disabled', String(owned || poor));
    const price = owned && tdm ? t('已选择') : owned ? t(it.kind === 'armor' ? '护甲已满' : it.kind === 'nade' ? '已有手雷' : '已装备') : free ? t('免费') : '$' + it.price;
    const detail = tdm ? '' : owned ? t('无需购买') : poor ? t('还差 ${amount}', { amount: it.price - PLAYER.cash }) : free ? t('点击领取') : t('点击购买');
    const html = '<span class="price">' + price + '</span>' + (detail ? '<small>' + detail + '</small>' : '');
    const p = row.querySelector('.pr'); if (p.innerHTML !== html) p.innerHTML = html;
  }
  setText('shopTimer', tdm ? fmtClock(MATCH.timer) : t('{seconds} 秒', { seconds: Math.max(0, Math.ceil(MATCH.phase === 'buy' ? MATCH.phaseT : 0)) }));
  if (UI.shopSelected) showShopDetail(UI.shopSelected);
}
function openShop() {
  const mode = (MATCH.rules || SETTINGS).mode, tdm = mode === 'tdm';
  if (mode === 'sniper') { UI.notice = msg('任务中不可换装；按 R 装填现有弹药'); UI.noticeUntil = SH.uTime.value + 3; return; }
  if ((tdm ? MATCH.phase !== 'live' : MATCH.phase !== 'buy') || UI.menuOpen || UI.paused || UI.debugOpen || UI.settingsOpen || UI.helpOpen || UI.scoreOpen) {
    UI.notice = msg(tdm ? '比赛进行时按 B 选择重生装备' : '本回合采购已结束'); UI.noticeUntil = SH.uTime.value + 2; return;
  }
  UI.shopOpen = true; releasePlayInput(); EL.shop.classList.remove('hidden');
  selectShopPage('classic'); EL.shopMessage.classList.remove('error');
  syncShop();
  (tdm ? [...EL.shopList.children].find(row => !row.classList.contains('hidden')) : EL.shopClose).focus();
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
  setText('shopMessage', result.msg || (result.ok ? t('已购买 {item}', { item: t(item.name) }) : t('当前不能购买')));
  EL.shopMessage.classList.toggle('error', !result.ok);
  showShopDetail(item.id); syncShop();
}
