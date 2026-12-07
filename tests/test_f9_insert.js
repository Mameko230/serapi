// F9 insert must reject locked segments before touching DOM/selection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const messages = [];
const context = {
  window: { serapiHost: {} },
  console, JSON, Array, String, Object, Number,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'f9-insert.js'), 'utf8'), context);
const V = context.window.SerapiF9Insert.create({
  document: { querySelector() { return null; }, createRange() { throw new Error('must not create range'); } },
  state: { current: 0 },
  getSegments: () => [{ locked: true }],
  getWorkspaceSource: () => 'engine-listRows',
  setSavedRange() {},
  normalizeTargetEditorDom() {},
  buildTargetTokensFromDom: () => [],
  draftLinesFromDom: () => [],
  tokensToRuns: () => [],
  saveDraftSoon() {},
  activeTargetText: () => null,
  markTargetLine() {},
  revealCodeRow() {},
  renderTagPill: () => '',
  toast: (msg) => messages.push(msg),
  $: () => ({}),
  autosaveNote: () => null,
  runsFor: () => [],
  canonicalTagToken: (t) => t,
  canonicalizeTagTokens: (t) => t,
  tagSignature: () => 'sig',
  tagVisualKey: () => 'visual',
  isNewlineTag: () => false,
});
V.insertNextTag();
assert.ok(messages.some((m) => m.includes('锁定')));
console.log('F9_INSERT_TEST: PASS');
