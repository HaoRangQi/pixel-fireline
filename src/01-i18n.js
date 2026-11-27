// 01-i18n.js — 静态界面和延迟战斗消息共用的简洁翻译入口。
const I18N = { locale: 'zh-CN', en: {} };

function t(source, params = {}) {
  let value = String(source ?? '');
  if (I18N.locale === 'en') value = Object.hasOwn(I18N.en, value) ? I18N.en[value] : value;
  return value.replace(/\{([\w]+)\}/g, (all, key) => Object.hasOwn(params, key) ? text(params[key]) : all);
}
function msg(source, params = {}) { return { key: String(source ?? ''), params: { ...params } }; }
function text(value) { return value && typeof value === 'object' && typeof value.key === 'string' ? t(value.key, value.params) : t(value); }
function translateDOM() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = I18N.locale;
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const value = t(el.dataset.i18n);
    if (el.dataset.i18nAttr) el.setAttribute(el.dataset.i18nAttr, value);
    else el.textContent = value;
  }
}
function refreshUITranslations() {
  translateDOM();
  if (typeof UI === 'undefined' || !UI.booted) return;
  if (typeof syncRuleSettings === 'function') syncRuleSettings();
  if (typeof syncDebugPanel === 'function') syncDebugPanel();
  if (typeof syncHUD === 'function') syncHUD();
  if (typeof syncShop === 'function') syncShop();
  if (typeof updateScoreboard === 'function') updateScoreboard();
  if (typeof syncHelp === 'function') syncHelp();
  if (typeof EL !== 'undefined' && UI.settingsOpen) selectSettingsPage(EL.settingsRules.classList.contains('hidden') ? 'device' : 'rules');
  if (typeof EL !== 'undefined' && !EL.over.classList.contains('hidden')) renderOver();
}
function setLocale(locale, persist = true) {
  I18N.locale = locale === 'en' ? 'en' : 'zh-CN';
  if (typeof SETTINGS !== 'undefined') {
    SETTINGS.language = I18N.locale;
    if (persist && typeof saveSettings === 'function') saveSettings();
  }
  refreshUITranslations();
}
