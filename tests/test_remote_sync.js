// ADR-0008: remote row revisions are monotonic; duplicate/stale events do not
// mutate or re-render; dirty local rows keep their draft.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number, Map, Math, Date };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'remote-sync.js'), 'utf8'), context);
const segs = [
  { key: 'row-0', no: 1, src: 'a', tgt: 'old', status: 'reviewer2' },
  { key: 'row-1', no: 2, src: 'b', tgt: 'draft', status: 'edited', _dirty: true },
];
const api = context.window.SerapiRemoteSync.create({ getSegments: () => segs });

let result = api.apply({ no: 1, rowId: 'row-0', rev: 10, src: 'a', tgt: 'new', status: 'reviewer2' });
assert.strictEqual(result.kind, 'applied');
assert.strictEqual(segs[0].tgt, 'new');
assert.strictEqual(api.apply({ no: 1, rowId: 'row-0', rev: 10, src: 'a', tgt: 'new', status: 'reviewer2' }).kind, 'stale');
assert.strictEqual(api.apply({ no: 1, rowId: 'row-0', rev: 9, src: 'a', tgt: 'older', status: 'edited' }).kind, 'stale');
assert.strictEqual(segs[0].tgt, 'new');
result = api.apply({ no: 1, rowId: 'row-0', rev: 11, src: 'a', tgt: 'new', status: 'reviewer2' });
assert.strictEqual(result.kind, 'noop');
result = api.apply({ no: 2, rowId: 'row-1', rev: 20, src: 'b', tgt: 'server-change', status: 'edited' });
assert.strictEqual(result.kind, 'conflict');
assert.strictEqual(segs[1].tgt, 'draft');
assert.strictEqual(api.applyStatus(segs[0], 'reviewer1'), true);
assert.strictEqual(segs[0].status, 'reviewer1');
assert.strictEqual(api.applyStatus(segs[0], 'reviewer1'), false);
console.log('REMOTE_SYNC_TEST: PASS');
