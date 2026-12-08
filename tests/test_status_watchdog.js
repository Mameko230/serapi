// Confirm watchdog decision: user edits/R2/text mismatch must stop re-confirm.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Promise, setTimeout, clearTimeout };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'status-sync.js'), 'utf8'), context);
const RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };
const api = context.window.SerapiStatusSync.create({
  window: context,
  ctx: {},
  statusRank: (s) => RANK[String(s)] ?? 0,
});
assert.strictEqual(api.watchdogDecision({ userEdited: true, status: 'confirmed' }), 'edited');
assert.strictEqual(api.watchdogDecision({ status: 'reviewer2' }), 'reviewer2');
assert.strictEqual(api.watchdogDecision({ status: 'confirmed', expectedText: '好的了', currentText: '好的' }), 'text-changed');
assert.strictEqual(api.watchdogDecision({ status: 'confirmed', expectedText: '好的了', currentText: '好的了' }), 'continue');
console.log('STATUS_WATCHDOG_TEST: PASS');
