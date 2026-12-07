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
const els = {
  '#homeScreen': { hidden: true },
  '#welcome': { hidden: true },
  '#homeStatus': { textContent: '', classList: { toggle() {} } },
};
const document = {
  body: { classList: { add: (...names) => names.forEach((n) => classes.add(n)), remove: (...names) => names.forEach((n) => classes.delete(n)), contains: (n) => classes.has(n) } },
  querySelector: (sel) => els[sel] || null,
  querySelectorAll: () => [],
  addEventListener: () => {},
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
  getSegments: () => [], getCurrentDocumentUrl: () => '', getVirtualDocumentUrl: () => '',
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
console.log('HOME_VIEW_TEST: PASS');
