// Confirm dialog resolves the pending promise exactly once.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Boolean };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'confirm-dialog.js'), 'utf8'), context);
const nodes = new Map();
const doc = {
  querySelector(sel) {
    if (!nodes.has(sel)) nodes.set(sel, { hidden: false, textContent: '' });
    return nodes.get(sel);
  },
};
const V = context.window.SerapiConfirmDialog.create({ document: doc });
assert.strictEqual(V.hasPending(), false);
const p = V.ask({ title: 'T', body: 'B', okText: 'OK' });
assert.strictEqual(V.hasPending(), true);
assert.strictEqual(nodes.get('#confirmTitle').textContent, 'T');
assert.strictEqual(nodes.get('#confirmOverlay').hidden, false);
V.finish(true);
assert.strictEqual(V.hasPending(), false);
p.then((value) => {
  assert.strictEqual(value, true);
  assert.strictEqual(nodes.get('#confirmOverlay').hidden, true);
  console.log('CONFIRM_DIALOG_TEST: PASS');
}).catch((err) => { console.error(err); process.exit(1); });
