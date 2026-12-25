// Hit insertion rejects an empty hit list before touching target insertion,
// and resolves a non-empty list by the global hit index the overlay uses.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const messages = [];
const inserted = [];
let hits = [];
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hit-insert.js'), 'utf8'), context);
const V = context.window.SerapiHitInsert.create({
  document: { querySelector() { return null; } },
  selectHits: () => hits,
  getSegments: () => [],
  state: { current: 0 },
  toast: (msg) => messages.push(msg),
  selectedTokensFromRoot: () => null,
  mapFragmentTokensToSource: () => ({ tokens: [], dropped: 0 }),
  insertTokenFragmentAtTarget: () => false,
  hitTagStats: () => ({ tags: 0, newlines: 0 }),
  wholeInsertMode: () => 'caret',
  insertWholeTokensAtTarget: () => false,
  insertTokensAtTarget: () => false,
  insertWholeTextAtTarget: () => false,
  insertTextAtTarget: (text) => { inserted.push(text); return true; },
  stripHitTagMarkers: (v) => v,
});
V.insertHit(0);
assert.ok(messages.some((m) => m.includes('没有可插入')));

// index 1 must select the second global hit, not another field or the first.
hits = [{ type: 'TB', tgt: 'synthetic-first' }, { type: 'TM', tgt: 'synthetic-second' }];
inserted.length = 0;
messages.length = 0;
V.insertHit(1);
assert.deepStrictEqual(inserted, ['synthetic-second'],
  'insertHit(index) inserts the global list entry at that index');
assert.ok(messages.some((m) => m.includes('已插入 TM 命中')), messages);
console.log('HIT_INSERT_TEST: PASS');
