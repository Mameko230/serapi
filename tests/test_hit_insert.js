// Hit insertion rejects an empty hit list before touching target insertion.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const messages = [];
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hit-insert.js'), 'utf8'), context);
const V = context.window.SerapiHitInsert.create({
  document: { querySelector() { return null; } },
  selectHits: () => [],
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
  insertTextAtTarget: () => false,
  stripHitTagMarkers: (v) => v,
});
V.insertHit(0);
assert.ok(messages.some((m) => m.includes('没有可插入')));
console.log('HIT_INSERT_TEST: PASS');
