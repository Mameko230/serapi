// Home view: config, view switching and engine route state.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, URL, URLSearchParams, Promise };
context.window = context;
context.window.location = { search: '', hash: '' };
context.window.serapiHost = null;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'home-view.js'), 'utf8'), context);

const classes = new Set();
const segments = [];
const keyHandlers = [];
const welcomeBack = {
  hidden: true, textContent: "返回工作区", attrs: {}, clickHandler: null,
  addEventListener(type, handler) { if (type === "click") this.clickHandler = handler; },
  setAttribute(name, value) { this.attrs[name] = String(value); },
};
const els = {
  '#homeScreen': { hidden: true },
  '#welcome': { hidden: true },
  '#welcomeBack': welcomeBack,
  '#homeStatus': { textContent: '', classList: { toggle() {} } },
};
const homeClasses = new Set();
els['#homeScreen'].classList = {
  add: (name) => homeClasses.add(name),
  remove: (name) => homeClasses.delete(name),
  contains: (name) => homeClasses.has(name),
};
const document = {
  body: { classList: { add: (...names) => names.forEach((n) => classes.add(n)), remove: (...names) => names.forEach((n) => classes.delete(n)), contains: (n) => classes.has(n) } },
  querySelector: (sel) => els[sel] || null,
  querySelectorAll: () => [],
  addEventListener: (type, handler) => { if (type === "keydown") keyHandlers.push(handler); },
};
const calls = [];
const noop = () => {};
const DOC_URL = 'https://example.test/memoqweb/editor/projects/p/docs/d';
const storageData = new Map();
const storage = {
  getItem: (key) => (storageData.has(key) ? storageData.get(key) : null),
  setItem: (key, value) => { storageData.set(key, String(value)); },
  removeItem: (key) => { storageData.delete(key); },
};
const api = context.window.SerapiHomeView.create({
  document, window: context.window, storage,
  esc: (s) => String(s), appConfirm: async () => true, toast: noop, toastError: () => '',
  i18nText: (key, params, fallback) => fallback,
  setConnectionState: (value) => calls.push(['connection', value]),
  showConnectError: (text) => calls.push(['connect-error', text]),
  scheduleEngineRefresh: (ms) => calls.push(['refresh', ms]),
  updateDataSource: () => calls.push(['data']),
  applyUiConfig: noop, openSettings: noop, runUpdateCheck: noop,
  getSegments: () => segments, getCurrentDocumentUrl: () => '', getVirtualDocumentUrl: () => '',
});
api.setHomeConfig({ memoq_url: 'https://example.test' });
assert.strictEqual(api.getHomeConfig().memoq_url, 'https://example.test');
api.showHomeView();
assert.ok(classes.has('home-mode'));
assert.ok(calls.some((c) => c[0] === 'data'));
api.enterWorkspaceView();
assert.ok(!classes.has('home-mode'));
assert.strictEqual(api.isEngineAuthRequired(), false);
assert.strictEqual(api.rememberDocumentEnabled(), false,
  'remember-document defaults off');
api.setRememberDocumentEnabled(true);
assert.strictEqual(api.rememberDocumentEnabled(), true,
  'the settings toggle can enable remember-document through the shared home-view owner');
assert.strictEqual(storageData.get('serapi:rememberLastDocument'), '1');
api.setRememberDocumentEnabled(false);
assert.strictEqual(api.rememberDocumentEnabled(), false);
assert.strictEqual(storageData.get('serapi:rememberLastDocument'), '0');
// P2-03: remembering the last document is explicit opt-in now; this scenario
// covers the opt-in path (the default-off path is covered by
// tests/test_audit_privacy_clear.js).
storageData.set('serapi:rememberLastDocument', '1');
context.window.serapiHost = { info: async () => ({ engineUrl: DOC_URL }) };
api.handleEngineDocumentOpened();
assert.ok(calls.some((c) => c[0] === 'connection' && c[1] === true),
  'opening a document shows the workspace as connected');
assert.ok(calls.some((c) => c[0] === 'refresh' && c[1] === 60),
  'engine-document-opened auto-loads the workspace within 60ms');
assert.strictEqual(api.isEngineAuthRequired(), false,
  'a document-open event clears any previous auth-required state');

// In home mode the document-open event tells the user the workspace is loading.
api.showHomeView();
assert.ok(classes.has('home-mode'));
api.handleEngineDocumentOpened();
assert.strictEqual(els['#homeStatus'].textContent, '文档已打开，正在载入工作区…',
  'home status acknowledges the document-open event');
api.enterWorkspaceView();

api.handleEngineNavFailed('boom');
assert.ok(calls.some((c) => c[0] === 'connect-error' && c[1] === 'boom'));

// E368: the account/server sheet must always offer a way back. The old
// syncWelcomeBack() referenced undefined free helpers, threw, and left the
// back button hidden. Escape and the global shortcut now share that path.
let closeWelcomeHandler = null;
let hideCalls = 0;
context.window.serapiHost = {
  hideEngine: async () => { hideCalls += 1; return true; },
  info: async () => ({ engineUrl: DOC_URL }),
  onCloseWelcome: (handler) => { closeWelcomeHandler = handler; return () => {}; },
};
api.initHomeBindings();
segments.push({ no: 1, key: '1' });
api.enterWorkspaceView();
api.openConnectionSheet();
assert.strictEqual(els['#welcome'].hidden, false, 'account sheet opens');
assert.strictEqual(welcomeBack.hidden, false, 'account sheet exposes its back button when a workspace is loaded');
assert.strictEqual(welcomeBack.textContent, '返回工作区');
assert.strictEqual(welcomeBack.attrs['aria-label'], '返回工作区');
welcomeBack.clickHandler();
assert.strictEqual(els['#welcome'].hidden, true, 'back button closes the account sheet');
assert.strictEqual(hideCalls, 1, 'returning to the workspace hides an engine page that was covering it');
api.openConnectionSheet();
const escape = { key: 'Escape', defaultPrevented: false, isComposing: false, preventDefault() { this.defaultPrevented = true; } };
keyHandlers[0](escape);
assert.strictEqual(escape.defaultPrevented, true, 'Escape is consumed by the account sheet');
assert.strictEqual(els['#welcome'].hidden, true, 'Escape closes the account sheet');
assert.strictEqual(hideCalls, 2, 'Escape returns to the workspace the same way as the back button');
api.openConnectionSheet();
closeWelcomeHandler();
assert.strictEqual(els['#welcome'].hidden, true, 'Ctrl+Shift+W close event shares the same return path');
assert.strictEqual(hideCalls, 3);
segments.length = 0;
api.showHomeView();
api.openConnectionSheet();
assert.strictEqual(welcomeBack.textContent, '返回首页');
assert.strictEqual(welcomeBack.hidden, false);
welcomeBack.clickHandler();
assert.strictEqual(els['#welcome'].hidden, true);
assert.strictEqual(hideCalls, 3, 'home-only close does not touch an engine that has no workspace to restore');

// E376: home -> workspace is a two-step handoff (home leaves 280ms, workspace
// settles 360ms) and only runs for an explicit animated transition. Reduced
// motion and the startup-booting gate take the original instant path.
const pendingTimers = new Map();
let nextTimerId = 1;
context.setTimeout = (fn, ms) => {
  const id = nextTimerId++;
  pendingTimers.set(id, { fn, ms });
  return id;
};
context.clearTimeout = (id) => { pendingTimers.delete(id); };
function runNextTimer(expectedMs) {
  const [id, timer] = pendingTimers.entries().next().value || [];
  assert.ok(timer, 'expected a pending transition timer');
  pendingTimers.delete(id);
  assert.strictEqual(timer.ms, expectedMs);
  timer.fn();
}

context.window.matchMedia = () => ({ matches: false });
api.showHomeView();
assert.strictEqual(els['#homeScreen'].hidden, false);
api.enterWorkspaceView({ animate: true });
assert.strictEqual(els['#homeScreen'].hidden, false, 'home stays painted while it leaves');
assert.ok(homeClasses.has('is-leaving'), 'home gets the leave class');
assert.ok(classes.has('home-mode'), 'home-mode persists until the leave completes');
assert.ok(!classes.has('view-entering-workspace'));
runNextTimer(280);
assert.strictEqual(els['#homeScreen'].hidden, true, 'home hides when its 280ms exit ends');
assert.ok(!homeClasses.has('is-leaving'));
assert.ok(!classes.has('home-mode'));
assert.ok(classes.has('view-entering-workspace'), 'workspace settles only after home is gone');
runNextTimer(420);
assert.ok(!classes.has('view-entering-workspace'));
assert.strictEqual(pendingTimers.size, 0);

context.window.matchMedia = () => ({ matches: true });
api.showHomeView();
api.enterWorkspaceView({ animate: true });
assert.strictEqual(els['#homeScreen'].hidden, true, 'reduced motion switches immediately');
assert.ok(!classes.has('view-entering-workspace'));
assert.strictEqual(pendingTimers.size, 0);

context.window.matchMedia = () => ({ matches: false });
api.showHomeView();
classes.add('startup-booting');
api.enterWorkspaceView({ animate: true });
assert.strictEqual(els['#homeScreen'].hidden, true, 'startup veil suppresses the handoff animation');
assert.strictEqual(pendingTimers.size, 0);
classes.delete('startup-booting');

api.showHomeView();
api.enterWorkspaceView();
assert.strictEqual(els['#homeScreen'].hidden, true, 'boot and other callers keep the instant path');
assert.strictEqual(pendingTimers.size, 0);

// B wiring only: the Escape/back-button path is behavior-tested above through
// the real home-view handlers; the main<->preload global-shortcut bridge
// (`workspace:close-welcome` -> `onCloseWelcome`) is host wiring that the
// renderer harness cannot execute. The connection-page Escape hint text is
// user-facing copy covered by SMOKE E368, not a static pin.
const mainJs = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
const preloadJs = fs.readFileSync(path.join(__dirname, '..', 'electron', 'preload.js'), 'utf8');
assert.ok(mainJs.includes("workspace:close-welcome") && mainJs.includes('welcomeOpen = await workspace.webContents.executeJavaScript')
  && preloadJs.includes('onCloseWelcome'), 'the global shortcut closes an open account sheet before toggling engine visibility');

(async () => {
  // rememberCurrentDocument() is fire-and-forget from the event handler.
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(storageData.get('serapi:lastDocumentUrl'), DOC_URL,
    'engine-document-opened remembers the opened document URL for the home screen');
  console.log('HOME_VIEW_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
