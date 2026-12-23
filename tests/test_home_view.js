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
const document = {
  body: { classList: { add: (...names) => names.forEach((n) => classes.add(n)), remove: (...names) => names.forEach((n) => classes.delete(n)), contains: (n) => classes.has(n) } },
  querySelector: (sel) => els[sel] || null,
  querySelectorAll: () => [],
  addEventListener: (type, handler) => { if (type === "keydown") keyHandlers.push(handler); },
};
const calls = [];
const noop = () => {};
const api = context.window.SerapiHomeView.create({
  document, window: context.window, storage: { getItem: () => null, setItem: noop, removeItem: noop },
  esc: (s) => String(s), appConfirm: async () => true, toast: noop, toastError: () => '',
  i18nText: (key, params, fallback) => fallback,
  setConnectionState: (value) => calls.push(['connection', value]),
  showConnectError: (text) => calls.push(['connect-error', text]),
  scheduleEngineRefresh: () => calls.push(['refresh']),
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
api.handleEngineDocumentOpened();
assert.ok(calls.some((c) => c[0] === 'connection' && c[1] === true));
assert.ok(calls.some((c) => c[0] === 'refresh'));
api.handleEngineNavFailed('boom');
assert.ok(calls.some((c) => c[0] === 'connect-error' && c[1] === 'boom'));

// E368: the account/server sheet must always offer a way back. The old
// syncWelcomeBack() referenced undefined free helpers, threw, and left the
// back button hidden. Escape and the global shortcut now share that path.
let closeWelcomeHandler = null;
let hideCalls = 0;
context.window.serapiHost = {
  hideEngine: async () => { hideCalls += 1; return true; },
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

const mainJs = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
const preloadJs = fs.readFileSync(path.join(__dirname, '..', 'electron', 'preload.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'index.html'), 'utf8');
assert.ok(mainJs.includes("workspace:close-welcome") && mainJs.includes('welcomeOpen = await workspace.webContents.executeJavaScript')
  && preloadJs.includes('onCloseWelcome'), 'the global shortcut closes an open account sheet before toggling engine visibility');
assert.ok(html.includes('Esc 返回工作区') || html.includes('Esc</b><span>返回工作区'),
  'connection-page shortcut copy matches the implemented Escape return');
console.log('HOME_VIEW_TEST: PASS');
