// Target caret: text node collection and selection offset measurement.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 } };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-caret.js'), 'utf8'), context);

const nodes = [
  { nodeValue: 'abc', parentElement: { closest: () => null } },
  { nodeValue: 'def', parentElement: { closest: () => null } },
];
let index = -1;
const walker = { currentNode: null, nextNode() { index += 1; if (index >= nodes.length) return false; this.currentNode = nodes[index]; return true; } };
const selection = {
  rangeCount: 1,
  getRangeAt: () => ({ startContainer: nodes[0], startOffset: 2 }),
};
const document = {
  createTreeWalker: () => walker,
  createRange: () => { let end = 0; return { selectNodeContents() {}, setEnd(node, offset) { end = offset; }, toString: () => 'abcdef'.slice(0, 2 + end - 2), getBoundingClientRect: () => ({}) }; },
};
context.window.getSelection = () => selection;
const api = context.window.SerapiTargetCaret.create({
  document,
  window: context.window,
  targetElementOf: (node) => (node ? { closest: () => null } : null),
  revealCodeRow: () => {},
  focusTargetLine: () => {},
});
const collected = api.nodes({ contains: () => true });
assert.strictEqual(collected.length, 2);
assert.strictEqual(api.offset({ contains: () => true }), 2);

// Visual-line geometry: rects on the same line-height bucket count once; the
// caret offset at a viewport point is measured by a range probe.
const textNode = { nodeType: 3, nodeValue: 'abc', parentElement: { closest: () => null } };
const pointRange = { startContainer: textNode, startOffset: 1 };
const caretRange = {
  startContainer: textNode, startOffset: 1, collapsed: false,
  collapse() { this.collapsed = true; },
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 20 }),
  getClientRects: () => [{ top: 0, width: 0, height: 20 }],
  cloneRange() { return this; },
  setStart() {}, setEnd() {}, selectNodeContents() {},
};
const contentRange = {
  selectNodeContents() {},
  getClientRects: () => [{ top: 0, width: 100, height: 20 }, { top: 10, width: 20, height: 20 }],
};
let probeText = '';
let rangeMode = 'content';
const probeRange = { selectNodeContents() {}, setEnd() {}, toString: () => probeText };
const geometryDoc = {
  createRange: () => (rangeMode === 'content' ? contentRange : probeRange),
  caretRangeFromPoint: () => pointRange,
};
const geometryTarget = {
  getBoundingClientRect: () => ({ top: 0, left: 0, right: 100, bottom: 20 }),
  clientHeight: 20,
  contains: (node) => node === textNode,
};
context.window.getSelection = () => ({ rangeCount: 1, getRangeAt: () => caretRange });
context.getComputedStyle = () => ({ lineHeight: '20px', fontSize: '16px', paddingTop: '0px', paddingBottom: '0px' });
const geometryApi = context.window.SerapiTargetCaret.create({
  document: geometryDoc,
  window: context.window,
  targetElementOf: () => null,
  revealCodeRow: () => {},
  focusTargetLine: () => {},
});
assert.deepStrictEqual(JSON.parse(JSON.stringify(geometryApi.visualLine(geometryTarget))), { line: 0, total: 1 });
assert.deepStrictEqual(JSON.parse(JSON.stringify(geometryApi.visualRect(geometryTarget, false))), { top: 0, height: 20 });
probeText = 'a';
rangeMode = 'probe';
assert.strictEqual(geometryApi.offsetAtPoint(geometryTarget, 10, 10), 1);

// E281: place() must reveal the line even without a .code-row ancestor —
// target lines live in the .b-target-editor overlay, so the old
// closest('.code-row') was always null and the reveal never ran.
{
  let revealedWith = null;
  const lineEl = {
    closest(sel) { return sel === '.b-target-line' ? lineEl : null; },
    focus() {},
    contains: () => false,
  };
  const walkDoc = {
    createTreeWalker: () => ({ nextNode: () => false, currentNode: null }),
    createRange: () => ({
      selectNodeContents() {}, setStart() {}, collapse() {},
      cloneRange() { return this; },
    }),
  };
  context.window.getSelection = () => ({ removeAllRanges() {}, addRange() {} });
  context.markTargetLine = () => {};
  context.requestAnimationFrame = (fn) => fn();
  const placeApi = context.window.SerapiTargetCaret.create({
    document: walkDoc,
    window: context.window,
    targetElementOf: () => null,
    revealCodeRow: (row) => { revealedWith = row; },
    focusTargetLine: () => {},
  });
  placeApi.place(lineEl, 0);
  assert.strictEqual(revealedWith, lineEl,
    'place() reveals the .b-target-line fallback when no .code-row exists');
}

console.log('TARGET_CARET_TEST: PASS');
// Wrapper regression: the owning module must declare the lazily-created controller
// before getTargetCaretController() reads it（批次6e-1 迁至 workspace-panels.js）。
const panelsSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-panels.js'), 'utf8');
const declAt = panelsSource.indexOf('let targetCaretController = null;');
const lazyAt = panelsSource.indexOf('function getTargetCaretController()');
assert.ok(declAt >= 0 && lazyAt > declAt,
  'workspace-panels.js declares targetCaretController before lazy creation');

