// P2-03: "remember last document" is opt-out by default; turning it off or
// removing the saved server clears lastDocumentUrl + row memory + project tag
// profiles without touching unsaved drafts; the explicit "clear local document
// traces" settings entry deletes drafts too, only after a danger confirmation.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Test-only substring check that never performs URL/host containment validation.
function textHas(text, part) { return String(text == null ? '' : text).split(String(part)).length > 1; }

const WS = path.join(__dirname, '..', 'electron', 'workspace');
const read = (name) => fs.readFileSync(path.join(WS, name), 'utf8');
const plain = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));
const HTML = fs.readFileSync(path.join(WS, 'index.html'), 'utf8');

// E457: settings-actions owns the confirmed "clear local document traces"
// transaction and several settings-persistence writes through `deps.storage`.
// The controller is created in boot-glue (not app.js), so the app-level wiring
// contract does not see it. Assert the real factory call supplies storage;
// without it cleanup receives undefined and leaves drafts/project tag profiles
// behind (observed on the installed 2.5.6 build).
{
  const bootGlue = read('boot-glue.js');
  const start = bootGlue.indexOf('function getSettingsActionsController()');
  const end = bootGlue.indexOf('function initSettings()', start);
  assert.ok(start >= 0 && end > start, 'settings-actions factory must exist in boot-glue.js');
  const block = bootGlue.slice(start, end);
  assert.match(block, /window\.SerapiSettingsActions/,
    'settings-actions factory must be resolved in boot-glue.js');
  assert.match(block, /factory\.create\(/,
    'settings-actions must be created through its factory');
  assert.match(block, /\bstorage\s*:\s*localStorage\b/,
    'E457: settings-actions must receive storage for cleanup and settings persistence');
}

const ORIGIN = 'https://memoq.example.test';
const PROJECT_GUID = 'project-guid-aaaa';
const DOC_GUID = 'doc-guid-1111';
const DOC_URL_A = ORIGIN + '/memoqweb/editor/projects/' + PROJECT_GUID + '/docs/' + DOC_GUID;
const DOC_URL_B = ORIGIN + '/memoqweb/editor/projects/' + PROJECT_GUID + '/docs/doc-guid-2222';
const PROJECT_KEY = ORIGIN + '|' + PROJECT_GUID;
const SERVER_URL = ORIGIN + '/memoqweb';
const LAST_DOC_KEY = 'serapi:lastDocumentUrl';
const ROW_MEMORY_KEY = 'serapi:lastSegmentByDocument';
const REMEMBER_KEY = 'serapi:rememberLastDocument';
const TAG_PREFIX = 'serapi:tagProfile:';
const GLOBAL_TAG_KEY = 'serapi:tagProfile:global';
const GLOBAL_MIGRATED_KEY = 'serapi:tagProfile:global:legacyMigrated';
const QUICK_TERM_MAP_KEY = 'serapi:quickTermMemoryByProject';

function memoryStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  const control = { failWrites: false };
  return {
    control,
    get length() { return data.size; },
    key(index) { const keys = Array.from(data.keys()); return keys[index] === undefined ? null : keys[index]; },
    getItem(key) { return data.has(String(key)) ? data.get(String(key)) : null; },
    setItem(key, value) {
      if (control.failWrites) throw new Error('synthetic quota failure');
      data.set(String(key), String(value));
    },
    removeItem(key) {
      if (control.failWrites) throw new Error('synthetic quota failure');
      data.delete(String(key));
    },
  };
}

const helperContext = { window: null, console, JSON, Object, Array, String, Number, Boolean, Date, URL, Math, Map, Set, RegExp };
helperContext.window = helperContext;
vm.createContext(helperContext);
vm.runInContext(read('persistence-core.js'), helperContext);
const P = helperContext.window.SerapiPersistenceCore;
const HASH = P.documentKeyHashForUrl(DOC_URL_A);
const ALIAS = P.hashedKeyAlias(PROJECT_KEY);

function tagProfileBody(projectKey) {
  return JSON.stringify({
    version: 1,
    projectKey,
    rules: [{ id: 'project:rxt', category: 'color', pattern: 'mq:rxt', display: '${x}', color: '#123456' }],
    deleted: [],
    settings: { lineLimit: 120, rowLimit: 0, maxLines: 0, comparing: false, weighted: true },
    updatedAt: 7,
  });
}

function privacySeed(overrides) {
  const seed = {
    [REMEMBER_KEY]: '1',
    [LAST_DOC_KEY]: DOC_URL_B,
    [ROW_MEMORY_KEY]: JSON.stringify({ [HASH]: { no: 2, key: 'k2' } }),
    [TAG_PREFIX + ALIAS]: tagProfileBody(ALIAS),
    [GLOBAL_TAG_KEY]: JSON.stringify({ version: 1, projectKey: 'serapi:tagProfile:global', rules: [], deleted: [] }),
    [GLOBAL_MIGRATED_KEY]: '1',
    [QUICK_TERM_MAP_KEY]: JSON.stringify({ [ALIAS]: { guid: 'tb-guid-1', name: 'TB' } }),
    ['serapi:draft:v3:' + HASH + ':k2:12']: JSON.stringify({ v: 2, lines: ['未保存译文'], tokens: null, baseTgt: '', srcLen: '12', at: 1 }),
    ['serapi:draft:v2:legacy']: 'legacy-draft',
    'serapi:personal': '{"entries":[]}',
    'serapi:theme': 'paper',
    'serapi:unrelated': 'keep-me',
  };
  return Object.assign(seed, overrides || {});
}

function tagKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key) continue;
    if (key.startsWith(TAG_PREFIX) && key !== GLOBAL_TAG_KEY && !key.startsWith(GLOBAL_TAG_KEY + ':')) keys.push(key);
  }
  return keys.sort();
}

const settle = async () => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

// ---------------------------------------------------------------------------
// Home view harness (real home-view.js + persistence-core.js)
// ---------------------------------------------------------------------------
function makeHomeHarness(initialStorage, options) {
  const opts = options || {};
  const storage = memoryStorage(initialStorage || {});
  const timers = new Map();
  let nextTimer = 1;
  const bodyClasses = new Set();
  const els = new Map();
  function parseButtons(html) {
    const out = [];
    const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/g;
    let match;
    while ((match = re.exec(String(html || '')))) {
      const child = makeEl('');
      const attrs = match[1];
      const cls = /class="([^"]*)"/.exec(attrs);
      if (cls) cls[1].split(/\s+/).filter(Boolean).forEach((name) => child.classList.add(name));
      for (const item of attrs.matchAll(/data-([a-z0-9-]+)="([^"]*)"/g)) {
        child.dataset[item[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = item[2];
      }
      child.textContent = String(match[2]).split('<').map((part, i) => i === 0 ? part : part.slice(Math.max(0, part.indexOf('>') + 1))).join('');
      out.push(child);
    }
    return out;
  }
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
        toggle(name, on) { const next = on === undefined ? !classes.has(name) : !!on; if (next) classes.add(name); else classes.delete(name); return next; },
        contains: (name) => classes.has(name),
      },
      addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
      removeEventListener() {},
      fire(type, event) {
        const ev = Object.assign({ type, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {} }, event || {});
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
        return [];
      },
    };
    Object.defineProperty(el, 'innerHTML', {
      get: () => el._html,
      set: (value) => { el._html = String(value); el._children = parseButtons(el._html); },
    });
    return el;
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
    querySelector: docFor,
    querySelectorAll: () => [],
  };
  const calls = { clear: 0, refresh: [], toasts: [], loads: [], confirms: [], sidecar: [], errors: [] };
  let confirmResult = opts.confirm === undefined ? true : !!opts.confirm;
  let forgetOk = opts.forgetOk !== false;
  let serverConfig = JSON.parse(JSON.stringify(opts.config || {
    memoq_url: SERVER_URL, server_history: [DOC_URL_A, DOC_URL_B], server_names: {},
  }));
  const host = {
    sidecar: {
      call: async (name, params) => {
        calls.sidecar.push([name, params]);
        if (name === 'config.get') return { ok: true, result: JSON.parse(JSON.stringify(serverConfig)) };
        if (name === 'config.remember_server') return { ok: true, result: { ok: true } };
        if (name === 'config.forget_server') {
          if (!forgetOk) return { ok: true, result: { ok: false, error: 'synthetic-failure' } };
          const url = params && params.url;
          serverConfig = Object.assign({}, serverConfig, {
            memoq_url: serverConfig.memoq_url === url ? '' : serverConfig.memoq_url,
            server_history: (serverConfig.server_history || []).filter((item) => item !== url),
          });
          return { ok: true, result: { ok: true, config: JSON.parse(JSON.stringify(serverConfig)) } };
        }
        return { ok: true, result: { ok: true } };
      },
    },
    loadEngine: async (url, loadOptions) => { calls.loads.push([url, loadOptions]); return { ok: true }; },
    info: async () => ({ engineUrl: opts.engineUrl || DOC_URL_A }),
    hideEngine: async () => true,
    onCloseWelcome: null,
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set, URL, URLSearchParams,
    document, esc: (value) => String(value),
    appConfirm: async (options) => { calls.confirms.push(options); return confirmResult; },
    toast: (message) => calls.toasts.push(String(message)),
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  context.window = context;
  context.window.location = { search: '', hash: '' };
  context.window.serapiHost = host;
  context.window.matchMedia = () => ({ matches: false });
  vm.createContext(context);
  vm.runInContext(read('persistence-core.js'), context, { filename: 'persistence-core.js' });
  vm.runInContext(read('home-view.js'), context, { filename: 'home-view.js' });
  const api = context.window.SerapiHomeView.create({
    document, window: context, storage,
    esc: context.esc, appConfirm: context.appConfirm, toast: context.toast, toastError: () => '',
    i18nText: (_key, _params, fallback) => fallback || '',
    setConnectionState: () => {}, showConnectError: () => {}, scheduleEngineRefresh: () => {},
    updateDataSource: () => {}, applyUiConfig: () => {}, openSettings: () => {}, runUpdateCheck: () => {},
    getSegments: () => [], getCurrentDocumentUrl: () => '', getVirtualDocumentUrl: () => '',
    clearSegmentMemory: () => { calls.clear += 1; },
    refreshTagProfile: (force) => { calls.refresh.push(force); return Promise.resolve(); },
  });
  return {
    api, storage, context, calls, host,
    el: docFor,
    setConfirm(value) { confirmResult = !!value; },
    setForgetOk(value) { forgetOk = !!value; },
    setConfig(value) { serverConfig = JSON.parse(JSON.stringify(value)); },
  };
}

function removeButton(home, url) {
  const history = home.el('#serverHistory');
  const button = history.querySelectorAll('.quick-server-remove').find((btn) => btn.dataset.url === url);
  assert.ok(button, 'the saved server exposes its remove button: ' + url);
  return button;
}

// ---------------------------------------------------------------------------
// Settings harness (real settings-actions.js + persistence-core.js)
// ---------------------------------------------------------------------------
function makeSettingsHarness(initialStorage) {
  const storage = memoryStorage(initialStorage || {});
  const els = new Map();
  function makeEl(id) {
    const listeners = {};
    return {
      id, hidden: false, value: '', checked: false, textContent: '', innerHTML: '', files: null,
      dataset: {}, style: {},
      addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
      fire(type, event) {
        const ev = Object.assign({ type, target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} }, event || {});
        for (const handler of (listeners[type] || []).slice()) handler(ev);
        return ev;
      },
      click() { this.fire('click'); },
      querySelector: () => null, querySelectorAll: () => [],
      focus() {}, select() {}, scrollIntoView() {}, appendChild() {}, remove() {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    };
  }
  const docFor = (selector) => {
    if (!els.has(selector)) els.set(selector, makeEl(selector));
    return els.get(selector);
  };
  const document = {
    querySelector: docFor,
    querySelectorAll: () => [],
    getElementById: (id) => docFor('#' + id),
    body: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {} },
  };
  const calls = { confirms: [], toasts: [], clear: 0, refresh: [], renders: 0 };
  let confirmResult = true;
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set, URL,
    document, setTimeout, clearTimeout,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read('persistence-core.js'), context, { filename: 'persistence-core.js' });
  vm.runInContext(read('settings-actions.js'), context, { filename: 'settings-actions.js' });
  const noop = () => {};
  const api = context.window.SerapiSettingsActions.create({
    document, window: context.window, storage,
    initUpdateProgress: noop, initFontSettings: noop, initTour: noop,
    applyInfoCollapsed: noop, infoSectionCollapsed: () => false, toggleInfoSection: noop,
    rememberQuickTerm: noop, bindSettingsWordLimits: noop, bindLimitPopover: noop,
    initPunctuationUI: noop, saveUiConfig: noop, getUiConfig: () => ({ editor_font_size: 16 }),
    engineAutoCloseEnabled: () => true, applyEngineAutoClose: noop,
    getTbDetailPrefs: () => ({}), setTbDetailPrefs: noop, renderHitDetail: noop,
    openQaSettings: noop, closeQaSettings: noop, clearQuickTermMemory: noop,
    toast: (message) => calls.toasts.push(String(message)),
    runUpdateCheck: noop, applyWindowBackground: noop,
    readWindowBackgroundConfigFromControls: () => ({}), applyWindowBackgroundConfig: noop,
    restoreWindowBackground: noop, skipCurrentUpdate: noop,
    renderSettingsState: () => { calls.renders += 1; }, initQaSettings: noop,
    appConfirm: async (options) => { calls.confirms.push(options); return confirmResult; },
    clearSegmentMemory: () => { calls.clear += 1; },
    refreshTagProfile: async (force) => { calls.refresh.push(force); },
  });
  api.init();
  return {
    storage, calls, el: docFor, api,
    setConfirm(value) { confirmResult = !!value; },
  };
}

(async () => {
  // -------------------------------------------------------------------------
  // 1) Default is opt-out; boot migration removes the legacy full URL while
  //    hashing/migrating row memory, tag profiles and the quick-term map.
  //    Unsaved drafts and the global tag layer are untouched.
  // -------------------------------------------------------------------------
  {
    const legacyRow = JSON.stringify({ [DOC_URL_A]: { no: 2, key: 'k2' } });
    const legacyTagKey = TAG_PREFIX + PROJECT_KEY;
    const legacyQuick = JSON.stringify({ [PROJECT_KEY]: { guid: 'tb-guid-1', name: 'TB' } });
    const seed = privacySeed({
      [REMEMBER_KEY]: undefined,
      [LAST_DOC_KEY]: DOC_URL_B,
      [ROW_MEMORY_KEY]: legacyRow,
      [TAG_PREFIX + ALIAS]: undefined,
      [legacyTagKey]: tagProfileBody(PROJECT_KEY),
      [QUICK_TERM_MAP_KEY]: legacyQuick,
    });
    // `undefined` overrides are not real entries.
    Object.keys(seed).forEach((key) => { if (seed[key] === undefined) delete seed[key]; });
    const home = makeHomeHarness(seed);
    await home.api.initWelcome(false);
    assert.strictEqual(home.el('#rememberDocument').checked, false,
      'remember-last-document is unchecked by default (explicit opt-in)');
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), null,
      'legacy default-on lastDocumentUrl is removed at boot when no opt-in was saved');
    assert.ok(!textHas(home.storage.getItem(ROW_MEMORY_KEY), ORIGIN),
      'legacy plaintext row-memory keys are migrated at boot');
    assert.deepStrictEqual(JSON.parse(home.storage.getItem(ROW_MEMORY_KEY))[HASH], { no: 2, key: 'k2' },
      'row memory survives the boot migration');
    assert.strictEqual(home.storage.getItem(legacyTagKey), null,
      'the legacy plaintext tag-profile key is removed after migration');
    const migratedTag = home.storage.getItem(TAG_PREFIX + ALIAS);
    assert.ok(migratedTag && !textHas(migratedTag, ORIGIN) && !textHas(migratedTag, PROJECT_GUID),
      'the migrated tag profile contains no real origin/project GUID');
    assert.strictEqual(JSON.parse(migratedTag).projectKey, ALIAS);
    assert.strictEqual(JSON.parse(migratedTag).rules.length, 1, 'project tag rules survive migration');
    const quickRaw = home.storage.getItem(QUICK_TERM_MAP_KEY);
    assert.ok(!textHas(quickRaw, ORIGIN) && !textHas(quickRaw, PROJECT_GUID) && !textHas(quickRaw, PROJECT_KEY),
      'the boot migration also hashes quick-term map keys');
    assert.deepStrictEqual(JSON.parse(quickRaw)[ALIAS], { guid: 'tb-guid-1', name: 'TB' });
    assert.strictEqual(home.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'),
      JSON.stringify({ v: 2, lines: ['未保存译文'], tokens: null, baseTgt: '', srcLen: '12', at: 1 }),
      'boot migration never deletes or rewrites an unsaved draft');
    assert.strictEqual(home.storage.getItem('serapi:draft:v2:legacy'), 'legacy-draft');
    assert.ok(home.storage.getItem(GLOBAL_TAG_KEY), 'the global tag layer is not a project profile');
  }

  // -------------------------------------------------------------------------
  // 2) Default-off document-open does not write lastDocumentUrl; explicit
  //    opt-in still remembers and restores it.
  // -------------------------------------------------------------------------
  {
    const off = makeHomeHarness({});
    await off.api.initWelcome(false);
    off.api.handleEngineDocumentOpened();
    await settle();
    assert.strictEqual(off.storage.getItem(LAST_DOC_KEY), null,
      'default-off document-open does not persist the real document URL');
    await off.api.maybeRestoreSession({ memoq_url: SERVER_URL });
    assert.deepStrictEqual(plain(off.calls.loads), [[SERVER_URL, { show: false }]],
      'default-off boot connects to the configured server instead of auto-opening a document');

    const on = makeHomeHarness({ [REMEMBER_KEY]: '1' });
    await on.api.initWelcome(false);
    assert.strictEqual(on.el('#rememberDocument').checked, true,
      'an explicit saved opt-in keeps the checkbox checked');
    on.api.handleEngineDocumentOpened();
    await settle();
    assert.strictEqual(on.storage.getItem(LAST_DOC_KEY), DOC_URL_A,
      'explicit opt-in still remembers the opened document URL');
    await on.api.maybeRestoreSession({ memoq_url: SERVER_URL });
    assert.deepStrictEqual(plain(on.calls.loads), [[DOC_URL_A, { show: false }]],
      'explicit opt-in still auto-restores the remembered document');
  }

  // -------------------------------------------------------------------------
  // 3) Turning "remember" off clears lastDocumentUrl + row memory + project
  //    tag profiles (including legacy plaintext keys) and leaves drafts,
  //    the global tag layer and unrelated settings untouched.
  // -------------------------------------------------------------------------
  {
    const legacyTagKey = TAG_PREFIX + ORIGIN + '|another-project-guid';
    const seed = privacySeed({
      [legacyTagKey]: tagProfileBody(ORIGIN + '|another-project-guid'),
      [ROW_MEMORY_KEY]: JSON.stringify({
        [HASH]: { no: 2, key: 'k2' },
        [DOC_URL_A.replace(DOC_GUID, 'other-doc-guid')]: { no: 3, key: 'k3' },
      }),
    });
    const home = makeHomeHarness(seed);
    await home.api.initWelcome(false);
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), DOC_URL_B,
      'an explicit opt-in keeps the remembered URL until the user turns it off');
    assert.strictEqual(tagKeys(home.storage).length, 2, 'both project profiles exist before opt-out');
    const remember = home.el('#rememberDocument');
    remember.checked = false;
    remember.fire('change');
    await settle();
    assert.strictEqual(home.storage.getItem(REMEMBER_KEY), '0');
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), null,
      'turning remember off clears lastDocumentUrl');
    assert.strictEqual(home.storage.getItem(ROW_MEMORY_KEY), null,
      'turning remember off clears all per-document row memory');
    assert.deepStrictEqual(tagKeys(home.storage), [],
      'turning remember off clears every project tag profile');
    assert.ok(home.storage.getItem(GLOBAL_TAG_KEY), 'the global tag profile is not project data');
    assert.strictEqual(home.storage.getItem(GLOBAL_MIGRATED_KEY), '1');
    assert.ok(home.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'),
      'turning remember off must not delete unsaved drafts');
    assert.ok(home.storage.getItem('serapi:draft:v2:legacy'));
    assert.strictEqual(home.storage.getItem('serapi:unrelated'), 'keep-me');
    assert.strictEqual(home.calls.clear, 1, 'in-memory row-restore state is cleared once');
    assert.ok(textHas(home.calls.refresh, true), 'the tag-profile projection is refreshed after clearing');
    assert.strictEqual(home.el('#homeOpenLast').hidden, true);

    remember.checked = true;
    remember.fire('change');
    await settle();
    assert.strictEqual(home.storage.getItem(REMEMBER_KEY), '1');
    assert.strictEqual(home.calls.clear, 1, 're-enabling remember does not clear anything');
  }

  {
    // Connecting while the switch is already off must not wipe project tag
    // profiles the user configured in the meantime; only an explicit on->off
    // transition clears them.
    const home = makeHomeHarness(privacySeed({ [REMEMBER_KEY]: '0' }));
    await home.api.initWelcome(false);
    assert.strictEqual(home.el('#rememberDocument').checked, false);
    assert.strictEqual(tagKeys(home.storage).length, 1, 'project tag profile exists before reconnect');
    home.el('#serverInput').value = SERVER_URL;
    home.el('#connectBtn').fire('click');
    await settle();
    assert.strictEqual(tagKeys(home.storage).length, 1,
      'a connect with remember already off keeps project tag profiles');
    assert.ok(home.storage.getItem(ROW_MEMORY_KEY),
      'a connect with remember already off keeps the already-hashed row memory');
    assert.strictEqual(home.calls.clear, 0);
  }

  // -------------------------------------------------------------------------
  // 4) config.forget_server clears only after success; cancel/failure keep all
  //    document traces. Unsaved drafts always survive a server removal.
  // -------------------------------------------------------------------------
  {
    const home = makeHomeHarness(privacySeed(), { confirm: true });
    await home.api.initWelcome(false);
    const initialTagKeys = tagKeys(home.storage);
    assert.strictEqual(initialTagKeys.length, 1);
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), DOC_URL_B);

    // Cancel: no sidecar call, nothing cleared.
    home.setConfirm(false);
    removeButton(home, DOC_URL_B).fire('click', { stopPropagation() {} });
    await settle();
    assert.strictEqual(home.calls.sidecar.filter(([name]) => name === 'config.forget_server').length, 0,
      'cancelling the confirm does not call config.forget_server');
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), DOC_URL_B);
    assert.strictEqual(home.storage.getItem(ROW_MEMORY_KEY) !== null, true);
    assert.strictEqual(tagKeys(home.storage).length, 1);
    assert.strictEqual(home.calls.clear, 0);

    // Failed forget: no local document data is cleared, and no clear callback fires.
    home.setConfirm(true);
    home.setForgetOk(false);
    removeButton(home, DOC_URL_B).fire('click', { stopPropagation() {} });
    await settle();
    assert.strictEqual(home.calls.sidecar.filter(([name]) => name === 'config.forget_server').length, 1);
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), DOC_URL_B,
      'a failed forget_server must not clear lastDocumentUrl');
    assert.ok(home.storage.getItem(ROW_MEMORY_KEY), 'a failed forget_server must not clear row memory');
    assert.strictEqual(tagKeys(home.storage).length, 1, 'a failed forget_server must not clear tag profiles');
    assert.strictEqual(home.calls.clear, 0);

    // Successful forget: document traces cleared, drafts preserved.
    home.setForgetOk(true);
    removeButton(home, DOC_URL_B).fire('click', { stopPropagation() {} });
    await settle();
    assert.strictEqual(home.storage.getItem(LAST_DOC_KEY), null,
      'successful forget_server clears lastDocumentUrl');
    assert.strictEqual(home.storage.getItem(ROW_MEMORY_KEY), null,
      'successful forget_server clears row memory');
    assert.deepStrictEqual(tagKeys(home.storage), [],
      'successful forget_server clears project tag profiles');
    assert.ok(home.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'),
      'successful forget_server preserves unsaved drafts');
    assert.ok(home.storage.getItem('serapi:draft:v2:legacy'));
    assert.ok(home.storage.getItem(GLOBAL_TAG_KEY));
    assert.strictEqual(home.calls.clear, 1, 'successful forget clears in-memory row-restore state');
    assert.ok(textHas(home.calls.refresh, true), 'successful forget refreshes the tag-profile projection');
    const lastConfirm = home.calls.confirms[home.calls.confirms.length - 1];
    assert.ok(lastConfirm && /草稿/.test(lastConfirm.body) && /Tag/.test(lastConfirm.body),
      'the remove-server confirmation states that document traces/project tag profiles are cleared and drafts are kept');
  }

  // -------------------------------------------------------------------------
  // 5) Explicit "clear local document traces" entry: danger confirmation names
  //    drafts; cancel/failure keep everything; confirm deletes traces + drafts
  //    but keeps login state, global tag layer, dictionaries and other settings.
  // -------------------------------------------------------------------------
  {
    const legacyTagKey = TAG_PREFIX + PROJECT_KEY + '|legacy';
    const seed = privacySeed({ [legacyTagKey]: tagProfileBody(PROJECT_KEY + '|legacy') });
    const settings = makeSettingsHarness(seed);
    const button = settings.el('#clearLocalDocumentData');
    assert.strictEqual(settings.calls.confirms.length, 0);

    settings.setConfirm(false);
    button.fire('click');
    await settle();
    assert.strictEqual(settings.calls.confirms.length, 1,
      'clearing local document traces always asks for explicit confirmation first');
    const confirm = settings.calls.confirms[0];
    assert.ok(/不可撤销/.test(confirm.body), 'the confirmation states the action is irreversible');
    assert.ok(/未保存/.test(confirm.body) && /草稿/.test(confirm.body),
      'the confirmation explicitly says unsaved drafts are deleted');
    assert.ok(/不会退出登录/.test(confirm.body), 'the confirmation states that login is not touched');
    assert.ok(confirm.okText && /清除/.test(confirm.okText), 'the confirm action is named for the clear operation');
    assert.ok(settings.storage.getItem(LAST_DOC_KEY), 'cancelling the clear entry keeps lastDocumentUrl');
    assert.ok(settings.storage.getItem(ROW_MEMORY_KEY));
    assert.strictEqual(tagKeys(settings.storage).length, 2);
    assert.ok(settings.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'));
    assert.ok(settings.storage.getItem('serapi:draft:v2:legacy'));
    assert.strictEqual(settings.calls.clear, 0);

    // A failed storage write reports failure instead of pretending success.
    settings.setConfirm(true);
    settings.storage.control.failWrites = true;
    button.fire('click');
    await settle();
    assert.ok(settings.calls.toasts.some((message) => /未能清除|失败/.test(message)),
      'a failed clear reports failure to the user');
    assert.ok(!textHas(settings.calls.toasts, '已清除本机文档痕迹'));
    assert.ok(settings.storage.getItem(LAST_DOC_KEY), 'failed clear keeps the stored traces');
    assert.ok(settings.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'));

    // Successful clear.
    settings.storage.control.failWrites = false;
    settings.calls.toasts.length = 0;
    const clearBeforeSuccess = settings.calls.clear;
    const refreshBeforeSuccess = settings.calls.refresh.length;
    button.fire('click');
    await settle();
    assert.strictEqual(settings.storage.getItem(LAST_DOC_KEY), null,
      'the explicit clear entry removes lastDocumentUrl');
    assert.strictEqual(settings.storage.getItem(ROW_MEMORY_KEY), null,
      'the explicit clear entry removes row memory');
    assert.deepStrictEqual(tagKeys(settings.storage), [],
      'the explicit clear entry removes hashed and legacy project tag profiles');
    assert.strictEqual(settings.storage.getItem('serapi:draft:v3:' + HASH + ':k2:12'), null,
      'the confirmed clear entry removes unsaved v3 drafts');
    assert.strictEqual(settings.storage.getItem('serapi:draft:v2:legacy'), null,
      'the confirmed clear entry also removes legacy v2 drafts');
    assert.ok(settings.storage.getItem(GLOBAL_TAG_KEY), 'the global tag layer is not document data');
    assert.strictEqual(settings.storage.getItem(GLOBAL_MIGRATED_KEY), '1');
    assert.strictEqual(settings.storage.getItem('serapi:personal'), '{"entries":[]}',
      'dictionaries/personal library are untouched');
    assert.strictEqual(settings.storage.getItem('serapi:theme'), 'paper');
    assert.strictEqual(settings.storage.getItem('serapi:unrelated'), 'keep-me');
    assert.ok(settings.storage.getItem(QUICK_TERM_MAP_KEY),
      'quick-term memory is not part of the explicitly listed document-trace cleanup scope');
    assert.strictEqual(settings.calls.clear, clearBeforeSuccess + 1,
      'in-memory row-restore state is cleared after confirm');
    assert.ok(textHas(settings.calls.refresh.slice(refreshBeforeSuccess), true),
      'the tag-profile projection is refreshed after confirm');
    assert.ok(textHas(settings.calls.toasts, '已清除本机文档痕迹'));
    assert.ok(settings.calls.renders >= 1, 'the settings view re-renders after clearing');
  }

  // -------------------------------------------------------------------------
  // 6) Markup: default opt-out checkbox, discoverable clear entry, honest copy.
  // -------------------------------------------------------------------------
  {
    assert.ok(!/id="rememberDocument"[^>]*\schecked/.test(HTML),
      '#rememberDocument must not ship checked by default');
    assert.ok(/id="rememberDocumentSetting"/.test(HTML),
      'settings exposes the remember-document toggle');
    assert.ok(!/id="rememberDocumentSetting"[^>]*\schecked/.test(HTML),
      '#rememberDocumentSetting must not ship checked by default');
    assert.ok(/id="clearLocalDocumentData"/.test(HTML),
      'the settings memory panel exposes the local document trace clear entry');
    assert.ok(/清除本机文档痕迹/.test(HTML));
    assert.ok(/清除登录态或升级 profile 不会清除/.test(HTML),
      'the UI states that clearing login state or a profile migration does not clear localStorage');
    const welcome = HTML.slice(HTML.indexOf('id="welcome"'), HTML.indexOf('id="qaSettings"'));
    assert.ok(/本机保存/.test(welcome) && /草稿/.test(welcome) && /设置/.test(welcome),
      'the connection sheet explains which local document data is stored and where to clear it');
    assert.ok(/class="danger-btn" id="confirmOk"/.test(HTML),
      'confirmation of the destructive clear keeps the danger-button semantics');
  }

  console.log('AUDIT_PRIVACY_CLEAR_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
