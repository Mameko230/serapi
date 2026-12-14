// G1: delayed local drafts keep their input-time row snapshot.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'autosave-manager.js'), 'utf8'), context);

let nextTimer = 1;
const timers = new Map();
const saves = [];
const notes = [];
const dom = { lines: [], tokens: [] };
const api = context.window.SerapiAutosaveManager.create({
  delay: 280,
  setTimeout(fn, ms) {
    const id = nextTimer++;
    timers.set(id, { fn, ms });
    return id;
  },
  clearTimeout(id) { timers.delete(id); },
  readLines: () => dom.lines.slice(),
  readTokens: () => dom.tokens.slice(),
  saveDraft: (seg, lines, tokens) => saves.push({ key: seg.key, lines, tokens }),
  getNote: () => ({ set textContent(value) { notes.push(value); } }),
});
function runAllTimers() {
  const pending = Array.from(timers.values());
  timers.clear();
  for (const timer of pending) timer.fn();
}

const rowA = { no: 1, key: 'row-a' };
const rowB = { no: 2, key: 'row-b' };
const tokensA = [{ type: 'tag', id: 'a' }];

// The delayed callback must not read row B's DOM after row A schedules a save.
dom.lines = ['A input']; dom.tokens = tokensA;
api.saveSoon(rowA);
assert.strictEqual(Array.from(timers.values())[0].ms, 280);
dom.lines = ['B current DOM']; dom.tokens = [];
runAllTimers();
assert.deepStrictEqual(saves, [{ key: 'row-a', lines: ['A input'], tokens: tokensA }]);

// Same-row debouncing is latest-snapshot-wins, with one persisted write.
saves.length = 0;
dom.lines = ['A old']; dom.tokens = tokensA;
api.saveSoon(rowA);
dom.lines = ['A latest']; dom.tokens = [];
api.saveSoon(rowA);
runAllTimers();
assert.deepStrictEqual(saves, [{ key: 'row-a', lines: ['A latest'], tokens: [] }]);

// An immediate row-switch flush cancels the old callback instead of allowing it
// to overwrite the flushed snapshot later.
saves.length = 0;
dom.lines = ['A delayed']; dom.tokens = tokensA;
api.saveSoon(rowA);
dom.lines = ['B current DOM']; dom.tokens = [];
api.saveNow(rowA, ['A flushed'], tokensA);
runAllTimers();
assert.deepStrictEqual(saves, [{ key: 'row-a', lines: ['A flushed'], tokens: tokensA }]);

// Rows have independent timer slots and cancellation never touches storage.
saves.length = 0;
dom.lines = ['A pending']; api.saveSoon(rowA);
dom.lines = ['B pending']; api.saveSoon(rowB);
api.cancel(rowA);
runAllTimers();
assert.deepStrictEqual(saves, [{ key: 'row-b', lines: ['B pending'], tokens: [] }]);
assert.ok(notes.includes('草稿保存中…') && notes.includes('草稿已保存'));
console.log('AUTOSAVE_MANAGER_TEST: PASS (G1 draft snapshot)');
