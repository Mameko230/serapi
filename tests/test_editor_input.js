// Locked/IME input must not touch target model or draft state.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-input.js'), 'utf8'), context);
const touched = [];
const targetRows = [{ textContent: 'synthetic draft text' }];
const calls = {
  hits: 0,
  highlights: [],
  drafts: [],
  qa: [],
  layouts: 0,
  limits: [],
  punctuation: 0,
  confirmClears: [],
  pendingDeletes: [],
  stabilize: [],
};
const V = context.window.SerapiEditorInput.create({
  document: { body: { classList: { remove() { touched.push('class'); } } } },
  state: { current: 0, currentLine: 0 },
  $: () => ({ textContent: '' }),
  targetElementOf: () => null,
  targetEditorLines: () => targetRows,
  normalizeTargetEditorDom() { touched.push('normalize'); },
  buildTargetTokensFromDom: () => [{ type: 'text', value: 'synthetic draft text' }],
  canonicalizeTagTokens: (t) => t,
  syncTargetEditorLayout() { calls.layouts += 1; },
  // E281: after the layout sync the input handler must stabilize the caret
  // viewport (restore scrollTop / minimal reveal) exactly once per real edit.
  stabilizeCaretViewport(lineEl) { calls.stabilize.push(lineEl); },
  applyLimitSnapshot(seg, snapshot) { calls.limits.push([seg, snapshot]); },
  computeLimitSnapshot: () => ({ remaining: 3 }),
  schedulePunctuationView() { calls.punctuation += 1; },
  scheduleTermHighlights(options) { calls.highlights.push(options); },
  saveDraftSoon(seg) { calls.drafts.push(seg); },
  scheduleLiveQaLint(seg, delay) { calls.qa.push([seg, delay]); },
  scheduleHitsRefresh() { calls.hits += 1; },
  clearQaFocus() { touched.push('qa'); },
  clearConfirmWatchdog(key) { calls.confirmClears.push(key); },
  deletePendingRowStatus(key) { calls.pendingDeletes.push(key); },
  perfAdd() {},
  perfOn: false,
});
V.handle({ target: {}, isComposing: false }, null, { locked: true, key: 'k' });
V.handle({ target: {}, isComposing: true }, null, { locked: false, key: 'k' });
assert.deepStrictEqual(touched, []);
assert.deepStrictEqual(calls.stabilize, [], 'locked/IME input must not stabilize the viewport');

// A real target edit keeps all local feedback but does not re-query server hits.
const el = { syntheticTargetLine: true };
const seg = { locked: false, key: 'synthetic-row', _localEditSeq: 2, tgt: 'old' };
V.handle({ target: {}, isComposing: false }, el, seg);
assert.strictEqual(seg._dirty, true);
assert.strictEqual(seg._userEdited, true);
assert.strictEqual(seg._localEditSeq, 3);
assert.deepStrictEqual(seg.tgtLines, ['synthetic draft text']);
assert.strictEqual(seg.tgt, 'synthetic draft text');
assert.deepStrictEqual(seg.tgtRuns, [{ type: 'text', value: 'synthetic draft text' }]);
assert.deepStrictEqual(touched, ['class', 'qa', 'normalize']);
assert.deepStrictEqual(calls.confirmClears, ['synthetic-row']);
assert.deepStrictEqual(calls.pendingDeletes, ['synthetic-row']);
assert.strictEqual(calls.layouts, 1);
assert.strictEqual(calls.punctuation, 1);
assert.deepStrictEqual(calls.limits, [[seg, { remaining: 3 }]]);
assert.strictEqual(calls.highlights.length, 1);
assert.strictEqual(calls.highlights[0].targetOnly, true);
assert.strictEqual(calls.highlights[0].root, el);
assert.strictEqual(calls.highlights[0].side, 'tgt');
assert.deepStrictEqual(calls.drafts, [seg]);
assert.deepStrictEqual(calls.qa, [[seg, 320]]);
assert.strictEqual(calls.hits, 0, 'target input must not schedule a server TM/TB refresh');
// E281: exactly one stabilize call per real edit, on the edited line element.
assert.deepStrictEqual(calls.stabilize, [el]);
console.log('EDITOR_INPUT_TEST: PASS');
