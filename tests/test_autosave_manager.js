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
let saveResult = true;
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
  saveDraft: (seg, lines, tokens) => { saves.push({ key: seg.key, lines, tokens }); return saveResult; },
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

// E337: programmatic model mutations pass the new snapshot explicitly; the
// delayed draft must not fall back to the pre-render editor DOM.
saves.length = 0;
dom.lines = ['old rendered DOM']; dom.tokens = [{ type: 'old' }];
api.saveSoon(rowA, ['new model line'], [{ t: 'text', v: 'new model line' }]);
dom.lines = ['even newer DOM']; dom.tokens = [{ type: 'newer-dom' }];
runAllTimers();
assert.deepStrictEqual(saves, [{
  key: 'row-a', lines: ['new model line'], tokens: [{ t: 'text', v: 'new model line' }],
}], 'explicit model snapshot wins over stale DOM');
dom.tokens = [];

// Rows have independent timer slots and cancellation never touches storage.
saves.length = 0;
dom.lines = ['A pending']; api.saveSoon(rowA);
dom.lines = ['B pending']; api.saveSoon(rowB);
api.cancel(rowA);
runAllTimers();
assert.deepStrictEqual(saves, [{ key: 'row-b', lines: ['B pending'], tokens: [] }]);
assert.ok(notes.includes('草稿保存中…') && notes.includes('草稿已保存'));

// E289：立即冲刷（切行 saveNow）也必须更新指示——此前只有防抖路径更新，
// 打字后 280ms 内切走的用户永远看不到指示变化。
notes.length = 0;
dom.lines = ['A flush']; dom.tokens = [];
api.saveNow(rowA, ['A flush'], []);
assert.ok(notes.includes('草稿已保存'), 'saveNow 成功后指示应翻转为已保存');

// E289：拒存（E280 基线未知）时指示必须诚实，不得声称已保存。
saveResult = false;
notes.length = 0;
api.saveNow(rowA, ['A refused'], []);
assert.ok(notes.includes('草稿未落盘（等待段详情）'), '拒存时指示不得显示已保存');
saveResult = true;

// E289：防抖路径同样诚实。
saveResult = false;
notes.length = 0;
dom.lines = ['A pending']; dom.tokens = [];
api.saveSoon(rowA);
runAllTimers();
assert.ok(notes.includes('草稿未落盘（等待段详情）'), '防抖拒存时指示同样不得显示已保存');
saveResult = true;

// E385 follow-up: an autosave scheduled before a document switch keeps its own
// document identity. It must never persist old-document text under the new
// document's draft key, and same-row timers in two documents are independent.
{
  let currentDoc = 'https://example.test/doc/A';
  const docSaves = [];
  const pending = new Map();
  let timerId = 1;
  const scoped = context.window.SerapiAutosaveManager.create({
    delay: 280,
    setTimeout(fn) { const id = timerId++; pending.set(id, fn); return id; },
    clearTimeout(id) { pending.delete(id); },
    readLines: () => ['DOM'],
    readTokens: () => [],
    getDocumentUrl: () => currentDoc,
    saveDraft: (seg, lines, tokens) => {
      docSaves.push({ key: seg.key, lines, documentUrl: currentDoc });
      return true;
    },
    getNote: () => null,
  });
  const base = { no: 42, key: 'r42' };
  scoped.saveSoon(base, ['old document text'], []);
  scoped.saveNow(base, ['old document text'], []);
  scoped.saveSoon(base, ['old document unsaved tail'], []);
  const oldTimer = Array.from(pending.values())[0];
  currentDoc = 'https://example.test/doc/B';
  scoped.saveSoon(base, ['new document draft'], []);
  assert.strictEqual(pending.size, 2, 'same row id in two documents keeps independent timers');
  for (const fn of Array.from(pending.values())) fn();
  oldTimer();
  pending.clear();
  assert.deepStrictEqual(docSaves, [
    { key: 'r42', lines: ['old document text'], documentUrl: 'https://example.test/doc/A' },
    { key: 'r42', lines: ['new document draft'], documentUrl: 'https://example.test/doc/B' },
  ], 'old-document timers are cancelled by the switch; only the explicit old-doc flush and new-doc draft persist');
}

console.log('AUTOSAVE_MANAGER_TEST: PASS (G1 draft snapshot + E289 note honesty)');
