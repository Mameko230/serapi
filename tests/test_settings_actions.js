// Settings shell: section persistence and open wiring.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Promise };
context.window = context;
const readerQueue = [];
const pickBackgroundCalls = [];
context.FileReader = function SyntheticFileReader() {
  this.result = '';
  this.onload = null;
  this.onerror = null;
  this.readAsDataURL = (file) => { readerQueue.push({ reader: this, file }); };
};
context.serapiHost = {
  pickBackground: async () => { pickBackgroundCalls.push('native'); return { ok: true, dataUrl: 'data:native' }; },
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'settings-actions.js'), 'utf8'), context);

const storage = { data: {}, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); } };
const initCalls = [];
const calls = [];
const saveCalls = [];
const bgConfigCalls = [];
let bgControlConfig = {
  intensity: 24, blur: 12, dim: 18, panelOpacity: 86, editorOpacity: 96,
  fit: 'contain', edgeOnly: true, clearMode: false,
};
const autoEls = new Map();
const groups = new Map();
function makeSettingsElement(key) {
  const listeners = {};
  const classes = new Set();
  const el = {
    key, hidden: false, value: '', checked: false, textContent: '', innerHTML: '', files: null,
    dataset: {}, style: {}, _clicks: 0,
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle(name, on) {
        const value = on === undefined ? !classes.has(name) : !!on;
        if (value) classes.add(name); else classes.delete(name);
        return value;
      },
      contains: (name) => classes.has(name),
    },
    addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
    fire(type, event) {
      const ev = Object.assign({
        type, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {},
      }, event || {});
      for (const handler of (listeners[type] || []).slice()) handler(ev);
      return ev;
    },
    click() { el._clicks += 1; el.fire('click'); },
    focus() {}, select() {}, scrollIntoView() {},
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    querySelector: () => null, querySelectorAll: () => [], appendChild() {}, remove() {},
  };
  return el;
}
function autoEl(selector) {
  if (!autoEls.has(selector)) autoEls.set(selector, makeSettingsElement(selector));
  return autoEls.get(selector);
}
const overlay = autoEl('#settings');
overlay.hidden = true;
const panels = ['appearance', 'editor', 'memory', 'quality', 'background', 'about'].map((name) => ({ dataset: { settingsPanel: name }, hidden: true }));
const nav = panels.map((panel) => ({
  dataset: { settingsSection: panel.dataset.settingsPanel },
  classList: { set: new Set(), toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name); } },
  addEventListener() {},
}));
const document = {
  querySelector(sel) {
    if (sel === '#settings') return overlay;
    const panel = /data-settings-panel="([^"]+)"/.exec(sel);
    if (panel) return panels.find((p) => p.dataset.settingsPanel === panel[1]) || null;
    if (sel === '#settingsNav [data-settings-section]') return nav;
    return autoEl(sel);
  },
  querySelectorAll(sel) {
    if (sel === '[data-settings-panel]') return panels;
    if (sel === '#settingsNav [data-settings-section]') return nav;
    if (groups.has(sel)) return groups.get(sel);
    return [];
  },
  getElementById: (id) => autoEl('#' + id),
  body: { classList: { toggle() {}, add() {}, remove() {} }, dataset: {} },
};
const noop = () => {};
let infoCollapsed = false;
const rememberDocumentCalls = [];
const api = context.window.SerapiSettingsActions.create({
  document, window: context.window, storage,
  initUpdateProgress: noop, initFontSettings: noop, initTour: noop,
  applyInfoCollapsed: (value) => initCalls.push(['applyInfo', value]),
  infoSectionCollapsed: () => infoCollapsed,
  toggleInfoSection: () => initCalls.push(['toggleInfo']),
  rememberQuickTerm: noop, bindSettingsWordLimits: noop, bindLimitPopover: noop,
  initPunctuationUI: noop, saveUiConfig: (patch) => saveCalls.push(patch), getUiConfig: () => ({ editor_font_size: 16 }),
  engineAutoCloseEnabled: () => true, applyEngineAutoClose: noop,
  setRememberDocumentEnabled: (value) => { rememberDocumentCalls.push(value); },
  getTbDetailPrefs: () => ({}), setTbDetailPrefs: noop, renderHitDetail: noop,
  openQaSettings: () => calls.push('qa'), closeQaSettings: noop,
  toast: (message) => calls.push(['toast', String(message)]),
  clearQuickTermMemory: noop, runUpdateCheck: noop,
  applyWindowBackground: (value, persist) => initCalls.push(['applyBackground', value, persist]),
  readWindowBackgroundConfigFromControls: () => bgControlConfig,
  applyWindowBackgroundConfig: (config, persist) => bgConfigCalls.push({ config, persist }),
  restoreWindowBackground: noop, skipCurrentUpdate: noop,
  renderSettingsState: () => calls.push('render'), initQaSettings: () => calls.push('qaInit'),
});
const lineCountButtons = ['all', 'over'].map((mode) => {
  const el = makeSettingsElement('lineCount-' + mode);
  el.dataset.linecount = mode;
  return el;
});
groups.set('#lineCountMode button', lineCountButtons);
const showDictToggle = autoEl('#showDictCard');
const qaOpenMemoq = autoEl('#qaOpenMemoq');
api.showSection('quality');
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'quality').hidden, false);
assert.strictEqual(storage.getItem('serapi:lastSettingsSection'), 'quality');
api.open('settingFontSize');
assert.strictEqual(overlay.hidden, false);
assert.deepStrictEqual(calls, ['render', 'qaInit']);
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'editor').hidden, false);
api.showSection('background');
api.open();
assert.strictEqual(panels.find((p) => p.dataset.settingsPanel === 'background').hidden, false,
  'reopening settings restores the last visited section');
assert.strictEqual(storage.getItem('serapi:lastSettingsSection'), 'background');

const settle = async (times = 6) => {
  for (let i = 0; i < (times || 1); i += 1) await new Promise((resolve) => setImmediate(resolve));
};
const plain = (value) => JSON.parse(JSON.stringify(value));

(async () => {
  // --- Settings shell init: info rail + header icon collapse wiring ---------
  infoCollapsed = true;
  initCalls.length = 0;
  api.init();
  assert.ok(initCalls.some((entry) => entry[0] === 'applyInfo' && entry[1] === true),
    'settings init applies the persisted info-section collapse state');
  autoEl('#infoToggleRail').fire('click');
  autoEl('#infoToggleIcon').fire('click');
  assert.strictEqual(initCalls.filter((entry) => entry[0] === 'toggleInfo').length, 2,
    'both the rail toggle and the editor-header icon toggle drive the shared info collapse action');
  infoCollapsed = false;

  // --- Background picker: in-page input bypass + FileReader data URL --------
  const bgInput = autoEl('#bgFileInput');
  bgInput.value = 'stale-value';
  bgInput._clicks = 0;
  pickBackgroundCalls.length = 0;
  initCalls.length = 0;
  calls.length = 0;
  autoEl('#backgroundPick').fire('click');
  await settle();
  assert.strictEqual(bgInput.value, '', 'the in-page background input is reset before each pick');
  assert.strictEqual(bgInput._clicks, 1, 'the background picker clicks the in-page file input');
  assert.deepStrictEqual(pickBackgroundCalls, [],
    'the background picker bypasses host.pickBackground / the native Electron dialog');

  bgInput.files = [{ name: 'synthetic-bg.png', size: 1024, type: 'image/png' }];
  readerQueue.length = 0;
  bgInput.fire('change');
  assert.strictEqual(readerQueue.length, 1,
    'a picked background file is read with FileReader.readAsDataURL');
  assert.strictEqual(readerQueue[0].file, bgInput.files[0]);
  readerQueue[0].reader.result = 'data:image/png;base64,AAAA';
  readerQueue[0].reader.onload();
  assert.ok(initCalls.some(([kind, value, persist]) => kind === 'applyBackground'
    && value === 'data:image/png;base64,AAAA' && persist === true),
    'the read background data URL is applied as the window background');
  assert.ok(calls.some(([kind, message]) => kind === 'toast' && String(message).includes('窗口背景已更新')),
    'a successful background pick tells the user the window background changed');

  // Oversized images are rejected before any FileReader work.
  readerQueue.length = 0;
  calls.length = 0;
  initCalls.length = 0;
  bgInput.files = [{ name: 'synthetic-huge.png', size: 9 * 1024 * 1024, type: 'image/png' }];
  bgInput.fire('change');
  assert.strictEqual(readerQueue.length, 0, 'oversized background images are not read');
  assert.strictEqual(initCalls.length, 0, 'oversized background images are not applied');
  assert.ok(calls.some(([kind, message]) => kind === 'toast' && String(message).includes('8MB')),
    'oversized background images report the size limit');

  // A failed read keeps the old background and reports failure.
  readerQueue.length = 0;
  calls.length = 0;
  bgInput.files = [{ name: 'synthetic-unreadable.png', size: 10, type: 'image/png' }];
  bgInput.fire('change');
  assert.strictEqual(readerQueue.length, 1);
  readerQueue[0].reader.result = '';
  readerQueue[0].reader.onload();
  assert.ok(calls.some(([kind, message]) => kind === 'toast' && String(message).includes('读取背景图片失败')),
    'an empty FileReader result reports a background read failure');

  // --- E395: wallpaper clarity presets and clear-mode toggle -----------------
  bgConfigCalls.length = 0;
  calls.length = 0;
  autoEl('#bgPresetClear').fire('click');
  assert.strictEqual(bgConfigCalls.length, 1, 'the clear wallpaper preset applies one config');
  assert.deepStrictEqual(plain(bgConfigCalls[0].config), {
    intensity: 72, blur: 0, dim: 6, panelOpacity: 70, editorOpacity: 90,
    fit: 'contain', edgeOnly: true, clearMode: true,
  }, 'clear preset sharpens the wallpaper and enables clear mode while preserving fit/edge-only');
  assert.strictEqual(bgConfigCalls[0].persist, true, 'the clear preset is persisted');
  assert.ok(calls.some(([kind]) => kind === 'toast'), 'applying the clear preset reports success');

  bgConfigCalls.length = 0;
  calls.length = 0;
  autoEl('#bgPresetSoft').fire('click');
  assert.strictEqual(bgConfigCalls.length, 1, 'the soft glass preset applies one config');
  assert.deepStrictEqual(plain(bgConfigCalls[0].config), {
    intensity: 24, blur: 12, dim: 18, panelOpacity: 86, editorOpacity: 96,
    fit: 'contain', edgeOnly: true, clearMode: false,
  }, 'soft preset restores the default soft glass values and clears clear mode');
  assert.strictEqual(bgConfigCalls[0].persist, true, 'the soft preset is persisted');
  assert.ok(calls.some(([kind]) => kind === 'toast'), 'applying the soft preset reports success');

  bgConfigCalls.length = 0;
  bgControlConfig = Object.assign({}, bgControlConfig, { clearMode: true });
  autoEl('#bgClearMode').fire('change');
  assert.strictEqual(bgConfigCalls.length, 1, 'toggling clear mode applies the controls config');
  assert.strictEqual(bgConfigCalls[0].config.clearMode, true,
    'toggling clear mode forwards the checked state');
  assert.strictEqual(bgConfigCalls[0].persist, true, 'toggling clear mode is persisted');

  // --- Line-count mode buttons persist the exact mode ------------------------
  saveCalls.length = 0;
  lineCountButtons[1].fire('click');
  assert.deepStrictEqual(plain(saveCalls.pop()), { line_count_mode: 'over' },
    'the over-only line-count button saves line_count_mode=over');
  lineCountButtons[0].fire('click');
  assert.deepStrictEqual(plain(saveCalls.pop()), { line_count_mode: 'all' },
    'the all-rows line-count button saves line_count_mode=all');

  // --- Dictionary card visibility toggle -------------------------------------
  showDictToggle.checked = true;
  showDictToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { show_dict_card: true },
    'checking the dictionary card saves an explicit true flag');
  showDictToggle.checked = false;
  showDictToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { show_dict_card: false },
    'unchecking the dictionary card saves an explicit false flag');
  const dictPersonalToggle = autoEl('#dictPersonalFirst');
  dictPersonalToggle.checked = false;
  dictPersonalToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { dict_personal_first: false },
    'unchecking dictionary personal-first saves an explicit false flag');
  dictPersonalToggle.checked = true;
  dictPersonalToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { dict_personal_first: true },
    'checking dictionary personal-first saves an explicit true flag');
  const filterKeepToggle = autoEl('#filterKeepOnStatusChange');
  filterKeepToggle.checked = false;
  filterKeepToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { filter_keep_on_status_change: false },
    'unchecking filter status-change retention saves an explicit false flag');
  filterKeepToggle.checked = true;
  filterKeepToggle.fire('change');
  assert.deepStrictEqual(plain(saveCalls.pop()), { filter_keep_on_status_change: true },
    'checking filter status-change retention saves an explicit true flag');
  rememberDocumentCalls.length = 0;
  const rememberDocumentToggle = autoEl('#rememberDocumentSetting');
  rememberDocumentToggle.checked = true;
  rememberDocumentToggle.fire('change');
  assert.deepStrictEqual(rememberDocumentCalls, [true],
    'checking the settings remember-document toggle enables the shared persistence key');
  rememberDocumentToggle.checked = false;
  rememberDocumentToggle.fire('change');
  assert.deepStrictEqual(rememberDocumentCalls, [true, false],
    'unchecking the settings remember-document toggle turns it off');

  // --- Native batch QA entry -------------------------------------------------
  // No engine host: explains that batch QA needs memoQ and does not pretend to open it.
  calls.length = 0;
  qaOpenMemoq.fire('click');
  assert.ok(calls.some((entry) => entry[0] === 'toast' && String(entry[1]).includes('当前没有连接到 memoQ')),
    'batch QA without an Engine host reports that memoQ is not connected');
  // Connected: surfaces the native Engine page and explains batch QA runs there.
  const shown = [];
  context.serapiHost = { ...context.serapiHost, showEngine: () => shown.push(true) };
  calls.length = 0;
  qaOpenMemoq.fire('click');
  assert.strictEqual(shown.length, 1, 'the batch QA entry opens the native memoQ Engine page');
  assert.ok(calls.some((entry) => entry[0] === 'toast'
    && String(entry[1]).includes('批量 QA 与一致性检查请在 memoQ 中运行')),
    'the batch QA entry tells the user batch QA and consistency checks run in memoQ');
  assert.ok(calls.some((entry) => entry[0] === 'toast' && String(entry[1]).includes('已打开 memoQ')),
    'the batch QA entry confirms memoQ was opened');

  await accountAndRememberTests();
  console.log('SETTINGS_ACTIONS_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });

// Real home-view module for the account page (server name/ID opt-in save,
// saved-server removal + list refresh) and remember-last-document behavior.
function makeHomeHarness(options) {
  const noop = () => {};
  const bodyClasses = new Set();
  const store = {};
  const storage = {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: (key) => { delete store[key]; },
  };
  const fakeTimers = new Map();
  let nextTimer = 1;
  const els = new Map();
  function makeEl(id) {
    const listeners = {};
    const classes = new Set();
    const attrs = {};
    const el = {
      id, hidden: false, value: '', checked: false, textContent: '', title: '', dataset: {}, style: {},
      _html: '', _children: [],
      classList: {
        add(...names) { names.forEach((name) => classes.add(name)); },
        remove(...names) { names.forEach((name) => classes.delete(name)); },
        toggle(name, on) {
          const value = on === undefined ? !classes.has(name) : !!on;
          if (value) classes.add(name); else classes.delete(name);
          return value;
        },
        contains: (name) => classes.has(name),
      },
      addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
      removeEventListener() {},
      fire(type, event) {
        const ev = Object.assign({
          type, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {},
        }, event || {});
        for (const handler of (listeners[type] || []).slice()) handler(ev);
        return ev;
      },
      setAttribute(name, value) { attrs[name] = String(value); },
      getAttribute(name) { return attrs[name] === undefined ? null : attrs[name]; },
      focus() {}, select() {}, appendChild() {}, remove() {},
      querySelector(selector) { return el.querySelectorAll(selector)[0] || null; },
      querySelectorAll(selector) {
        const list = el._children || [];
        if (selector === '.quick-server-fill') return list.filter((child) => child.classList.contains('quick-server-fill'));
        if (selector === '.quick-server-remove') return list.filter((child) => child.classList.contains('quick-server-remove'));
        if (selector === '[data-home-server]') return list.filter((child) => child.dataset.homeServer !== undefined);
        if (selector === '[data-history-word]') return list.filter((child) => child.dataset.historyWord !== undefined);
        return [];
      },
    };
    Object.defineProperty(el, 'innerHTML', {
      get: () => el._html,
      set: (value) => { el._html = String(value); el._children = parseButtons(el._html); },
    });
    return el;
  }
  function parseButtons(html) {
    const out = [];
    const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/g;
    let match;
    while ((match = re.exec(String(html || '')))) {
      const child = makeEl('');
      const attrsText = match[1];
      const classMatch = /class="([^"]*)"/.exec(attrsText);
      if (classMatch) classMatch[1].split(/\s+/).filter(Boolean).forEach((name) => child.classList.add(name));
      for (const dataMatch of attrsText.matchAll(/data-([a-z0-9-]+)="([^"]*)"/g)) {
        const key = dataMatch[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        child.dataset[key] = dataMatch[2];
      }
      child.textContent = match[2].replace(/<[^>]+>/g, '');
      out.push(child);
    }
    return out;
  }
  const docFor = (selector) => {
    if (!els.has(selector)) els.set(selector, makeEl(selector));
    return els.get(selector);
  };
  const document = {
    body: {
      classList: {
        add: (...names) => names.forEach((name) => bodyClasses.add(name)),
        remove: (...names) => names.forEach((name) => bodyClasses.delete(name)),
        contains: (name) => bodyClasses.has(name),
      },
    },
    querySelector: (selector) => docFor(selector),
    querySelectorAll: () => [],
    getElementById: (id) => docFor('#' + id),
    addEventListener() {},
    removeEventListener() {},
  };
  let serverConfig = JSON.parse(JSON.stringify(options.config));
  const sidecarCalls = [];
  const loadCalls = [];
  const rememberFallback = [];
  const toasts = [];
  const clearMemoryCalls = [];
  let confirmResult = true;
  let infoUrl = '';
  const host = {
    sidecar: {
      call: async (name, params) => {
        sidecarCalls.push([name, params]);
        if (name === 'config.get') return { ok: true, result: JSON.parse(JSON.stringify(serverConfig)) };
        if (name === 'config.remember_server') return { ok: true, result: { ok: true } };
        if (name === 'config.forget_server') {
          const url = params && params.url;
          const names = {};
          for (const [key, value] of Object.entries(serverConfig.server_names || {})) {
            if (key !== url) names[key] = value;
          }
          serverConfig = {
            ...serverConfig,
            server_history: (serverConfig.server_history || []).filter((item) => item !== url),
            server_names: names,
          };
          return { ok: true, result: { ok: true, config: JSON.parse(JSON.stringify(serverConfig)) } };
        }
        return { ok: true, result: { ok: true } };
      },
    },
    loadEngine: async (url, loadOptions) => { loadCalls.push([url, loadOptions]); return { ok: true }; },
    rememberServer: async (url, name) => { rememberFallback.push([url, name]); return { ok: true }; },
    info: async () => ({ engineUrl: infoUrl }),
    hideEngine: async () => true,
    onCloseWelcome: null,
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
    URL, URLSearchParams, document,
    setTimeout(fn, ms) { const id = nextTimer++; fakeTimers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { fakeTimers.delete(id); },
    esc: (value) => String(value),
    appConfirm: async () => confirmResult,
    toast: (message) => toasts.push(String(message)),
  };
  context.window = context;
  context.window.location = { search: '', hash: '' };
  context.window.serapiHost = host;
  context.window.matchMedia = () => ({ matches: false });
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'home-view.js'), 'utf8'), context);
  const api = context.window.SerapiHomeView.create({
    document, window: context, storage,
    esc: context.esc, appConfirm: context.appConfirm, toast: context.toast,
    toastError: () => '', i18nText: (_key, _params, fallback) => fallback || '',
    setConnectionState: noop, showConnectError: noop,
    scheduleEngineRefresh: noop, updateDataSource: noop,
    applyUiConfig: noop, openSettings: noop, runUpdateCheck: noop,
    clearSegmentMemory: () => clearMemoryCalls.push(1),
    getSegments: () => [], getCurrentDocumentUrl: () => '', getVirtualDocumentUrl: () => '',
  });
  return {
    api, storage, sidecarCalls, loadCalls, rememberFallback, toasts, clearMemoryCalls,
    el: (selector) => docFor(selector),
    setConfirm(value) { confirmResult = !!value; },
    setConfig(next) { serverConfig = JSON.parse(JSON.stringify(next)); },
  };
}

async function accountAndRememberTests() {
  const URL_A = 'https://one.example/memoqweb/editor/projects/p/docs/d1';
  const URL_B = 'https://one.example/memoqweb/editor/projects/p/docs/d2';
  const URL_OTHER = 'https://elsewhere.example/memoqweb/editor/projects/p/docs/d3';
  const initialConfig = {
    memoq_url: URL_A,
    server_names: { [URL_A]: 'Main Server' },
    server_history: [URL_A, URL_B],
  };
  const env = makeHomeHarness({ config: initialConfig });
  env.storage.setItem('serapi:rememberLastDocument', '1');
  env.storage.setItem('serapi:lastDocumentUrl', URL_A);
  env.el('#serverRemember').checked = true;

  const loaded = await env.api.initWelcome(false);
  assert.ok(loaded && loaded.memoq_url === URL_A, 'initWelcome reads the persisted server config');
  assert.strictEqual(env.el('#serverName').value, 'Main Server',
    'a saved server name/ID prefills the account form');
  assert.strictEqual(env.el('#rememberDocument').checked, true,
    'an explicit saved opt-in keeps remember-last-document checked');
  assert.ok(env.el('#serverHistory').innerHTML.includes('Main Server'),
    'the saved-server list shows the custom name');
  assert.strictEqual(env.el('#serverHistory').querySelectorAll('.quick-server-remove').length, 2,
    'every saved server exposes a remove action');
  env.api.setHomeConfig(initialConfig);
  env.api.initHome(initialConfig);
  assert.strictEqual(env.el('#homeOpenLast').hidden, false,
    'a same-origin remembered document exposes the open-last action on home');

  // Opt-in save: the checked toggle stores the custom server name/ID with URL.
  env.el('#serverName').value = 'Renamed Server';
  env.el('#serverInput').value = URL_A;
  env.el('#serverRemember').checked = true;
  env.el('#connectBtn').fire('click');
  await settle();
  const saveCalls = env.sidecarCalls.filter(([name]) => name === 'config.remember_server');
  assert.deepStrictEqual(plain(saveCalls), [['config.remember_server', { url: URL_A, name: 'Renamed Server' }]],
    'opting in saves the server name/ID together with the URL');
  assert.strictEqual(env.loadCalls[0][0], URL_A,
    'connecting still loads the Engine for the entered URL');
  assert.strictEqual(env.loadCalls[0][1], undefined, 'connect loads the Engine without forced-show options');
  assert.strictEqual(env.el('#welcome').hidden, true, 'a successful connect closes the connection sheet');

  // Opt-out: unchecking the explicit save toggle persists nothing.
  env.el('#serverRemember').checked = false;
  env.el('#serverName').value = 'Must Not Be Saved';
  env.el('#serverInput').value = URL_B;
  env.el('#connectBtn').fire('click');
  await settle();
  assert.strictEqual(env.sidecarCalls.filter(([name]) => name === 'config.remember_server').length, 1,
    'unchecking the save toggle must not call config.remember_server');
  assert.strictEqual(env.rememberFallback.length, 0,
    'the fallback rememberServer path is also skipped when the user opts out');
  assert.strictEqual(env.loadCalls.length, 2);
  assert.strictEqual(env.loadCalls[1][0], URL_B,
    'opting out of saving still connects to the entered server');

  // Removal: confirm -> config.forget_server -> refreshed list -> input cleared.
  env.el('#serverInput').value = URL_B;
  env.el('#serverName').value = 'Name For B';
  const removeFor = (url) => env.el('#serverHistory').querySelectorAll('.quick-server-remove')
    .find((btn) => btn.dataset.url === url);
  assert.ok(removeFor(URL_B), 'the saved server has a remove button');
  const forgetBefore = env.sidecarCalls.filter(([name]) => name === 'config.forget_server').length;
  removeFor(URL_B).fire('click', { stopPropagation() {} });
  await settle();
  const forgetCalls = env.sidecarCalls.filter(([name]) => name === 'config.forget_server');
  assert.strictEqual(forgetCalls.length, forgetBefore + 1,
    'removing a saved server calls config.forget_server');
  assert.deepStrictEqual(plain(forgetCalls[forgetCalls.length - 1][1]), { url: URL_B },
    'removal forgets the selected server URL');
  assert.ok(!env.el('#serverHistory').innerHTML.includes(URL_B),
    'the removed server disappears from the refreshed saved-server list');
  assert.strictEqual(env.el('#serverInput').value, '',
    'removing the selected server clears the URL input');
  assert.strictEqual(env.el('#serverName').value, '',
    'removing the selected server clears its custom name');

  // Cancel: appConfirm false must not forget anything.
  env.setConfig(initialConfig);
  env.api.openConnectionSheet();
  await settle();
  assert.ok(env.el('#serverHistory').innerHTML.includes(URL_B),
    'reopening the account page refreshes the saved-server list');
  env.setConfirm(false);
  const forgetBeforeCancel = env.sidecarCalls.filter(([name]) => name === 'config.forget_server').length;
  removeFor(URL_B).fire('click', { stopPropagation() {} });
  await settle();
  assert.strictEqual(env.sidecarCalls.filter(([name]) => name === 'config.forget_server').length, forgetBeforeCancel,
    'cancelling the confirm dialog must not remove the saved server');
  assert.ok(env.el('#serverHistory').innerHTML.includes(URL_B),
    'the cancelled removal keeps the server in the list');

  // Reopening refreshes from config.get again and syncs URL + custom name.
  env.setConfirm(true);
  env.setConfig({ memoq_url: URL_OTHER, server_names: { [URL_OTHER]: 'Refreshed Server' }, server_history: [URL_OTHER] });
  const configGetsBefore = env.sidecarCalls.filter(([name]) => name === 'config.get').length;
  env.api.openConnectionSheet();
  await settle();
  assert.ok(env.sidecarCalls.filter(([name]) => name === 'config.get').length > configGetsBefore,
    'reopening the account page asks config.get for the current saved-server list');
  assert.ok(env.el('#serverHistory').innerHTML.includes('Refreshed Server'),
    'reopening renders the refreshed saved-server list');
  assert.strictEqual(env.el('#serverInput').value, URL_OTHER, 'reopening syncs the configured server URL');
  assert.strictEqual(env.el('#serverName').value, 'Refreshed Server',
    'reopening syncs the configured custom server name');

  // Remember-last-document: same-origin auto-restore, cross-origin fallback.
  env.api.setHomeConfig(initialConfig);
  env.storage.setItem('serapi:rememberLastDocument', '1');
  env.storage.setItem('serapi:lastDocumentUrl', URL_A);
  env.el('#rememberDocument').checked = true;
  env.api.initHome(initialConfig);
  assert.strictEqual(env.el('#homeOpenLast').hidden, false,
    'a same-origin last document is offered on home');
  env.loadCalls.length = 0;
  await env.api.maybeRestoreSession(initialConfig);
  assert.deepStrictEqual(plain(env.loadCalls), [[URL_A, { show: false }]],
    'default-on remember restores a same-origin last document with show:false');
  assert.ok(String(env.el('#homeStatus').textContent).includes('正在恢复上次文档'),
    'the home status says it is restoring the last document');

  env.storage.setItem('serapi:lastDocumentUrl', URL_OTHER);
  env.api.initHome(initialConfig);
  assert.strictEqual(env.el('#homeOpenLast').hidden, true,
    'a cross-origin last document is not offered on home');
  env.loadCalls.length = 0;
  await env.api.maybeRestoreSession(initialConfig);
  assert.deepStrictEqual(plain(env.loadCalls), [[URL_A, { show: false }]],
    'a cross-origin remembered document is not auto-opened; connect to the saved server origin');
  assert.ok(String(env.el('#homeStatus').textContent).includes('正在连接 memoQ'),
    'the home status falls back to connecting to the server for a foreign last document');

  // Turning the remember toggle off clears the stored doc and segment memory.
  env.storage.setItem('serapi:lastDocumentUrl', URL_B);
  const clearCallsBeforeToggle = env.clearMemoryCalls.length;
  env.el('#rememberDocument').checked = false;
  env.el('#rememberDocument').fire('change');
  assert.strictEqual(env.storage.getItem('serapi:rememberLastDocument'), '0',
    'unchecking remember-last-document persists the opt-out');
  assert.strictEqual(env.storage.getItem('serapi:lastDocumentUrl'), null,
    'unchecking remember-last-document clears the saved URL');
  assert.strictEqual(env.clearMemoryCalls.length, clearCallsBeforeToggle + 1,
    'unchecking remember-last-document clears remembered segment memory');
  assert.strictEqual(env.el('#homeOpenLast').hidden, true,
    'with remember off the open-last action is hidden');
  assert.strictEqual(env.el('#rememberDocument').checked, false,
    'the control reflects the stored opt-out');

  env.storage.setItem('serapi:lastDocumentUrl', URL_B);
  env.el('#rememberDocument').checked = false;
  env.api.initHome(initialConfig);
  assert.strictEqual(env.el('#homeOpenLast').hidden, true,
    'with remember off even a same-origin last document is not offered');
  env.loadCalls.length = 0;
  await env.api.maybeRestoreSession(initialConfig);
  assert.deepStrictEqual(plain(env.loadCalls), [[URL_A, { show: false }]],
    'with remember off the last document is ignored and the configured server is loaded');
}
