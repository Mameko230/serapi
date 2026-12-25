// Routine draft-dialog outcomes already have visible feedback; they must not
// add another bottom toast after the user explicitly chose restore/discard.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const start = app.indexOf('function promptDraftRestore(seg) {');
const end = app.indexOf('\nlet draftRestoreDialog = null;', start);
assert.ok(start >= 0 && end > start, 'app.js exposes promptDraftRestore');

function makeHarness(choice) {
  const state = { opened: 0, applied: 0, cleared: 0, rendered: 0, toasts: [] };
  const seg = { no: 7, _draftPending: { lines: ['synthetic draft'], conflict: false } };
  const context = {
    Promise, Array, String, Object,
    segments: [seg],
    state: { current: 0 },
    getDraftRestoreDialog: () => ({
      open: () => { state.opened += 1; return Promise.resolve(choice); },
    }),
    applyDraftPayload: () => { state.applied += 1; return true; },
    clearDraft: () => { state.cleared += 1; },
    renderEditor: () => { state.rendered += 1; },
    toast: (message) => state.toasts.push(String(message)),
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end) + '\nthis.__prompt = promptDraftRestore;', context);
  return { context, state, seg };
}

(async () => {
  const restored = makeHarness('restore');
  restored.context.__prompt(restored.seg);
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(restored.state.opened, 1, 'the explicit draft decision dialog still opens');
  assert.strictEqual(restored.state.applied, 1, 'the chosen restore still applies the draft');
  assert.strictEqual(restored.state.rendered, 1, 'the restored draft still repaints');
  assert.deepStrictEqual(restored.state.toasts, [], 'restore choice has no duplicate toast');
  assert.strictEqual(restored.seg._draftPending, undefined);

  const discarded = makeHarness('discard');
  discarded.context.__prompt(discarded.seg);
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(discarded.state.opened, 1, 'the explicit draft decision dialog still opens');
  assert.strictEqual(discarded.state.cleared, 1, 'the chosen discard still clears the draft');
  assert.deepStrictEqual(discarded.state.toasts, [], 'discard choice has no duplicate toast');
  assert.strictEqual(discarded.seg._draftPending, undefined);
  console.log('QUIET_NOTIFICATIONS_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
