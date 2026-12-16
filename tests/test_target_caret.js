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

// Visual-line geometry: rects on the same line-height bucket count once.
const textNode = { nodeType: 3, nodeValue: 'abc', parentElement: { closest: () => null } };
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
const geometryDoc = { createRange: () => contentRange };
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

// E301: an empty line / element-level caret can report a 0x0 rect. Vertical
// movement must still carry a visual x instead of falling back to line end.
{
  const emptyLine = {
    nodeType: 1,
    childNodes: [],
    closest: (selector) => (selector === '.b-target-line' ? emptyLine : null),
    getBoundingClientRect: () => ({ left: 40, top: 100, width: 200, height: 20 }),
  };
  const emptyRange = {
    startContainer: emptyLine,
    startOffset: 0,
    collapse() {},
    cloneRange() { return this; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };
  context.window.getSelection = () => ({ rangeCount: 1, getRangeAt: () => emptyRange });
  context.getComputedStyle = () => ({ paddingLeft: '2px', borderLeftWidth: '0px' });
  const emptyApi = context.window.SerapiTargetCaret.create({
    document: { createRange: () => ({}) },
    window: context.window,
    targetElementOf: () => null,
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });
  assert.strictEqual(emptyApi.viewportX(), 42,
    'empty line fallback x is the target line content left');

  const pill = { nodeType: 1 };
  const pillLine = {
    nodeType: 1,
    childNodes: [pill],
    closest: (selector) => (selector === '.b-target-line' ? pillLine : null),
    getBoundingClientRect: () => ({ left: 40, top: 100, width: 200, height: 20 }),
  };
  const afterPillRange = {
    startContainer: pillLine,
    startOffset: 1,
    collapse() {},
    cloneRange() { return this; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  };
  context.window.getSelection = () => ({ rangeCount: 1, getRangeAt: () => afterPillRange });
  const pillApi = context.window.SerapiTargetCaret.create({
    document: { createRange: () => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ right: 130, width: 30, height: 20 }) }) },
    window: context.window,
    targetElementOf: () => null,
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });
  assert.strictEqual(pillApi.viewportX(), 130,
    'element-level caret after a pill uses the previous child right edge');
}

// E301: Chromium skips pill-only visual lines inside a wrapped target line, so
// moving to the adjacent visual line must be explicit and carry the visual x.
{
  let currentTop = 110;
  let added = null;
  let hitCount = 0;
  let hitPoint = null;
  const sourceText = { nodeType: 3, parentElement: { closest: () => null } };
  const destText = { nodeType: 3, parentElement: { closest: () => null } };
  const target = {
    nodeType: 1,
    clientHeight: 120,
    focus() {},
    closest: (selector) => (selector === '.b-target-line' ? target : null),
    contains: (node) => node === sourceText || node === destText || node === target,
    getBoundingClientRect: () => ({ top: 100, left: 10, width: 300, height: 120 }),
  };
  const currentRange = {
    startContainer: sourceText,
    startOffset: 0,
    collapse() {},
    cloneRange() {
      return {
        startContainer: sourceText,
        startOffset: 0,
        collapse() {},
        getBoundingClientRect: () => ({ top: currentTop, left: 42, width: 0, height: 20 }),
      };
    },
    getBoundingClientRect: () => ({ top: currentTop, left: 42, width: 0, height: 20 }),
  };
  const contentRange = {
    selectNodeContents() {},
    getClientRects: () => [
      { top: 110, width: 200, height: 20 },
      { top: 150, width: 200, height: 20 },
      { top: 190, width: 200, height: 20 },
    ],
  };
  const hitRange = {
    startContainer: destText,
    startOffset: 0,
    collapse() {},
    cloneRange() { return this; },
    getBoundingClientRect: () => ({ top: currentTop, left: 999, width: 0, height: 20 }),
  };
  const boundaryText = { nodeType: 3, parentElement: { closest: () => null } };
  const boundaryRange = {
    startContainer: boundaryText,
    startOffset: 0,
    collapse() {},
    cloneRange() {
      return {
        startContainer: boundaryText,
        startOffset: 0,
        collapse() {},
        getBoundingClientRect: () => ({ top: currentTop, left: 42, width: 0, height: 20 }),
      };
    },
  };
  const moveDoc = {
    activeElement: target,
    createRange: () => contentRange,
    caretRangeFromPoint(x, y) { hitCount += 1; hitPoint = { x, y }; return hitRange; },
  };
  let activeRange = currentRange;
  const selection = {
    rangeCount: 1,
    getRangeAt: () => activeRange,
    removeAllRanges() {},
    addRange(range) { added = range; activeRange = range; },
  };
  context.window.getSelection = () => selection;
  context.getComputedStyle = () => ({ lineHeight: '40px', fontSize: '16px', paddingTop: '0px', paddingBottom: '0px' });
  context.markTargetLine = () => {};
  context.requestAnimationFrame = (fn) => fn();
  const moveApi = context.window.SerapiTargetCaret.create({
    document: moveDoc,
    window: context.window,
    targetElementOf: (node) => (node === target ? target : null),
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });
  assert.strictEqual(moveApi.moveVisualLine(1, 42), true,
    'down moves to the next visual line through DOM hit-testing');
  assert.deepStrictEqual(hitPoint, { x: 42, y: 159 },
    'hit test targets the middle of the adjacent visual line');
  assert.strictEqual(added, hitRange, 'the hit range becomes the active caret');
  assert.strictEqual(moveApi.viewportX(), 42,
    'the remembered visual x survives an ambiguous line-break geometry');
  currentTop = 110;
  assert.strictEqual(moveApi.moveVisualLine(1, moveApi.viewportX()), true,
    'the next move uses the remembered visual line, not the ambiguous rect');
  assert.deepStrictEqual(hitPoint, { x: 42, y: 199 },
    'the second move targets the following visual line');
  activeRange = boundaryRange;
  currentTop = 190;
  assert.strictEqual(moveApi.moveVisualLine(1, 42), false,
    'the last visual line is left for cross-row handling');
  assert.strictEqual(hitCount, 2, 'a boundary move does not perform an extra hit test');
}

// E281: place() must reveal the line even without a .code-row ancestor —
// target lines live in the .b-target-editor overlay, so the old
// closest('.code-row') was always null and the reveal never ran.
{
  let revealedWith = null;
  const collapses = [];
  const lineEl = {
    closest(sel) { return sel === '.b-target-line' ? lineEl : null; },
    focus() {},
    contains: () => false,
  };
  const walkDoc = {
    createTreeWalker: () => ({ nextNode: () => false, currentNode: null }),
    createRange: () => ({
      selectNodeContents() {}, setStart() {}, collapse(value) { collapses.push(value); },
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
  assert.deepStrictEqual(collapses, [true],
    'a pill-only line with offset 0 collapses at line start');
  placeApi.place(lineEl, 5);
  assert.deepStrictEqual(collapses, [true, false],
    'a pill-only line with a positive offset collapses at line end');
}

// E301: x/y navigation uses DOM hit-testing. A hit inside a pill label is
// normalized to the pill boundary selected by viewport x.
{
  let selected = null;
  const pill = {
    nodeType: 1,
    getBoundingClientRect: () => ({ left: 100, right: 140, top: 0, bottom: 20, width: 40, height: 20 }),
    closest: (selector) => (selector === '.tag-pill' ? pill : null),
  };
  const pillText = { nodeType: 3, parentElement: pill };
  const target = {
    contains: (node) => node === target || node === pill || node === pillText,
    focus() {},
    closest: (selector) => (selector === '.b-target-line' ? target : null),
  };
  const makeRange = () => ({
    startContainer: null, startOffset: 0, boundary: null,
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
    setStartBefore() { this.startContainer = target; this.startOffset = 0; this.boundary = 'before'; },
    setStartAfter() { this.startContainer = target; this.startOffset = 1; this.boundary = 'after'; },
    selectNodeContents() {},
    collapse(flag) { this.collapsed = true; this.collapsedToStart = flag; },
    cloneRange() { return Object.assign(makeRange(), this); },
  });
  const hit = { startContainer: pillText, startOffset: 0 };
  const pointDoc = { caretRangeFromPoint: () => hit, createRange: makeRange };
  context.window.getSelection = () => ({
    rangeCount: 0,
    removeAllRanges() {},
    addRange(range) { selected = range; },
  });
  context.markTargetLine = () => {};
  context.requestAnimationFrame = (fn) => fn();
  const pointApi = context.window.SerapiTargetCaret.create({
    document: pointDoc,
    window: context.window,
    targetElementOf: () => null,
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });
  assert.strictEqual(pointApi.placeAtPoint(target, 105, 10), true);
  assert.strictEqual(selected.boundary, 'before', 'left half of a pill lands before it');
  assert.strictEqual(pointApi.placeAtPoint(target, 135, 10), true);
  assert.strictEqual(selected.boundary, 'after', 'right half of a pill lands after it');
}

console.log('TARGET_CARET_TEST: PASS');
// Wrapper regression: the owning module must declare the lazily-created controller
// before getTargetCaretController() reads it（批次6e-1 迁至 workspace-panels.js）。
const panelsSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-panels.js'), 'utf8');
const declAt = panelsSource.indexOf('let targetCaretController = null;');
const lazyAt = panelsSource.indexOf('function getTargetCaretController()');
assert.ok(declAt >= 0 && lazyAt > declAt,
  'workspace-panels.js declares targetCaretController before lazy creation');
