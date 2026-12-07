// Locked/IME input must not touch target model or draft state.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-input.js'), 'utf8'), context);
const touched = [];
const V = context.window.SerapiEditorInput.create({
  document: { body: { classList: { remove() { touched.push('class'); } } } },
  state: { current: 0, currentLine: 0 },
  $: () => ({ textContent: '' }),
  targetElementOf: () => null,
  targetEditorLines: () => [],
  normalizeTargetEditorDom() { touched.push('normalize'); },
  buildTargetTokensFromDom: () => [],
  canonicalizeTagTokens: (t) => t,
  syncTargetEditorLayout() {},
  applyLimitSnapshot() {},
  computeLimitSnapshot: () => ({}),
  schedulePunctuationView() {},
  scheduleTermHighlights() {},
  saveDraftSoon() {},
  scheduleLiveQaLint() {},
  scheduleHitsRefresh() {},
  clearQaFocus() { touched.push('qa'); },
  deletePendingRowStatus() {},
  perfAdd() {},
  perfOn: false,
});
V.handle({ target: {}, isComposing: false }, null, { locked: true, key: 'k' });
V.handle({ target: {}, isComposing: true }, null, { locked: false, key: 'k' });
assert.deepStrictEqual(touched, []);
console.log('EDITOR_INPUT_TEST: PASS');
