// Workspace connection label must follow the workspace source even when the
// legacy #dataSource status node no longer exists in the current DOM.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const start = app.indexOf('function setConnectionState(connected) {');
const end = app.indexOf('\nfunction progressUnitLabel', start);
assert.ok(start >= 0 && end > start, 'app.js exposes the real connection/data-source functions');

function makeHarness(options) {
  const opts = options || {};
  const classes = new Set(['conn', 'offline']);
  const conn = {
    classList: {
      toggle(name, force) {
        if (force) classes.add(name); else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
  };
  const text = { textContent: 'memoQ 未连接' };
  const legacy = opts.legacy ? {
    textContent: '',
    classList: {
      _values: new Set(),
      add(name) { this._values.add(name); },
      remove(name) { this._values.delete(name); },
      contains(name) { return this._values.has(name); },
    },
  } : null;
  const toastCalls = [];
  const context = {
    console, String, Object, Array,
    segments: Array.from({ length: 2500 }, (_, index) => ({ no: index + 1 })),
    workspaceSource: 'engine-listRows',
    toast: (message) => { toastCalls.push(String(message)); },
    document: {
      querySelector(selector) {
        if (selector === '#connState') return conn;
        if (selector === '#connText') return text;
        if (selector === '#dataSource') return legacy;
        return null;
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(
    app.slice(start, end)
      + '\nthis.__connection = { setConnectionState, updateDataSource };',
    context);
  return { context, classes, text, legacy, toastCalls };
}

{
  const h = makeHarness({ legacy: false });
  h.context.__connection.updateDataSource();
  assert.strictEqual(h.text.textContent, 'memoQ 已连接',
    'restored engine rows update the visible connection label without #dataSource');
  assert.ok(!h.classes.has('offline'), 'the connection indicator loses its offline styling');
  assert.deepStrictEqual(h.toastCalls, [],
    'routine data-source initialization must not reintroduce the removed success toast');

  h.context.workspaceSource = 'synthetic';
  h.context.__connection.updateDataSource();
  assert.strictEqual(h.text.textContent, 'memoQ 未连接',
    'a non-engine source still shows disconnected');
  assert.ok(h.classes.has('offline'));
}

{
  const h = makeHarness({ legacy: true });
  h.context.__connection.updateDataSource();
  assert.strictEqual(h.text.textContent, 'memoQ 已连接');
  assert.strictEqual(h.legacy.textContent, '数据：memoQ 实时 · 2500 段',
    'older DOM shells keep their optional inline row counter');
  assert.ok(h.legacy.classList.contains('live'));
  assert.deepStrictEqual(h.toastCalls, [],
    'an explicit status node does not make routine loading announce a toast');
}

console.log('WORKSPACE_CONNECTION_STATE_TEST: PASS');
