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
  const revealedRows = [];
  const focusLineArgs = [];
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
    querySelector(selector) {
      return selector === '#codePane .b-target-line[data-line="2"]' ? target : null;
    },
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
    revealCodeRow: (row) => revealedRows.push(row),
    focusTargetLine: (...args) => { focusLineArgs.push(args); return true; },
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

  // E301: cross-row movement re-enters the destination target line through
  // the hit test — first visual line for a down move, last visual line for an
  // up move — carrying the same viewport x and remembering the landing line.
  revealedRows.length = 0;
  currentTop = 110;
  assert.strictEqual(moveApi.focusLineAtX(2, 42, false), true,
    'cross-row movement places the caret on the first visual line of the destination');
  assert.deepStrictEqual(hitPoint, { x: 42, y: 119 },
    'down into a destination line hit-tests its first visual line at the carried x');
  assert.deepStrictEqual(revealedRows, [target, target],
    'the overlay target line is revealed itself when it has no .code-row ancestor');
  assert.strictEqual(moveApi.visualLine(target).line, 0,
    'the first-line landing is remembered as the visual line');

  hitPoint = null;
  currentTop = 190;
  assert.strictEqual(moveApi.focusLineAtX(2, 42, true), true,
    'cross-row movement up places the caret on the last visual line of the destination');
  assert.deepStrictEqual(hitPoint, { x: 42, y: 199 },
    'up into a destination line hit-tests its last visual line at the carried x');
  assert.strictEqual(moveApi.visualLine(target).line, 2,
    'the last-line landing is remembered as the visual line');

  // An unrendered destination line falls back to the app focus path instead of
  // silently losing the arrow keypress.
  focusLineArgs.length = 0;
  assert.strictEqual(moveApi.focusLineAtX(9, 42, false), true,
    'a missing destination line falls through to focusTargetLine');
  assert.deepStrictEqual(focusLineArgs, [[9, true]],
    'down fallback asks for the line start; up would ask for the line end');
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

// E301: a pointer click on a target line and a Home move must seed the
// visual-line hint from the click / probed caret geometry. The hint wins over
// Chromium's ambiguous soft-wrap caret rect (same start node/offset but wrong
// visual line and x), so the next vertical move uses the intended line and x.
{
  const listeners = {};
  const timers = [];
  const previousSetTimeout = context.setTimeout;
  context.setTimeout = (callback) => { timers.push(callback); return timers.length; };
  context.getComputedStyle = () => ({
    lineHeight: '40px', fontSize: '16px', paddingTop: '0px', paddingBottom: '0px',
  });
  let rangeRect = { left: 5, top: 110, width: 0, height: 20 };
  const probeRect = { left: 88, top: 190, width: 8, height: 20 };
  const lineTops = [110, 150, 190];
  const node = { nodeType: 3, nodeValue: 'abcdef', parentElement: { closest: () => null } };
  const target = {
    contains: (value) => value === node || value === target,
    getBoundingClientRect: () => ({ top: 100, left: 10, width: 300, height: 120 }),
    clientHeight: 120,
  };
  let rangeStartOffset = 2;
  const range = {
    get startContainer() { return node; },
    get startOffset() { return rangeStartOffset; },
    isCollapsed: true,
    cloneRange() {
      return {
        startContainer: node,
        startOffset: rangeStartOffset,
        collapse() {},
        getBoundingClientRect: () => rangeRect,
      };
    },
    collapse() {},
    getBoundingClientRect: () => rangeRect,
  };
  const selection = {
    rangeCount: 1,
    isCollapsed: true,
    anchorNode: node,
    getRangeAt: () => range,
  };
  const doc = {
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    createRange() {
      let isProbe = false;
      return {
        selectNodeContents() {},
        getClientRects: () => lineTops.map((top) => ({ top, width: 200, height: 20 })),
        setStart() { isProbe = true; },
        setEnd() { isProbe = true; },
        getBoundingClientRect: () => (isProbe ? probeRect : rangeRect),
        collapse() {},
      };
    },
    createTreeWalker: () => ({ nextNode: () => false, currentNode: null }),
  };
  context.window.getSelection = () => selection;
  const hintApi = context.window.SerapiTargetCaret.create({
    document: doc,
    window: context.window,
    targetElementOf: (value) => (value === target || value === node ? target : null),
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });

  // Click on the second visual line (y=160) at x=77. Chromium then reports the
  // caret at the first line's start (top 110, left 5): the hint must win.
  listeners.pointerdown[0]({ target: { closest: () => target }, clientX: 77, clientY: 160 });
  listeners.pointerup[0]({});
  assert.strictEqual(timers.length, 1, 'pointerup defers the pointer-hint capture');
  while (timers.length) timers.shift()();
  assert.strictEqual(hintApi.viewportX(), 77,
    'a pointer click seeds the visual x from the click, not from the ambiguous caret rect');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(hintApi.visualLine(target))), { line: 1, total: 3 },
    'a pointer click seeds the visual line from the click y, not from the ambiguous caret rect');

  // Home on a later line: the probe range rect (top 190, left 88) is the truth.
  rangeStartOffset = 4;
  rangeRect = { left: 5, top: 110, width: 0, height: 20 };
  listeners.keydown[0]({
    key: 'Home', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, target: node,
  });
  assert.strictEqual(timers.length, 1, 'Home defers the visual-line hint capture');
  while (timers.length) timers.shift()();
  assert.strictEqual(hintApi.viewportX(), 88,
    'Home seeds the visual x from the probed first character, not from the ambiguous caret rect');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(hintApi.visualLine(target))), { line: 2, total: 3 },
    'Home seeds the visual line from the probed caret rect, not from the ambiguous caret rect');

  if (previousSetTimeout === undefined) delete context.setTimeout;
  else context.setTimeout = previousSetTimeout;
}

// E301: source-only scaffold rows can sit between editable target rows. They
// are not arrow-key stops; the next editable target row is chosen, and a real
// boundary still returns false so the caller can advance to the next segment.
{
  const revealCalls = [];
  const focusLineArgs = [];
  const focused = [];
  const makeRow = (line, options = {}) => {
    const targetText = {
      nodeType: 1,
      isContentEditable: options.editable !== false,
      textContent: 'row' + line,
      focus() { focused.push(line); },
      closest(selector) {
        if (selector === '.code-row') return row;
        if (selector === '.b-target-line') return targetText;
        return null;
      },
    };
    const row = {
      dataset: { line: String(line) },
      classList: { contains: (name) => options.sourceOnly === true && name === 'source-only' },
      querySelector: (selector) => (selector === '.target-text' ? targetText : null),
      closest: (selector) => (selector === '.code-row' ? row : null),
    };
    return { row, targetText };
  };
  const r0 = makeRow(0, { sourceOnly: true });
  const r1 = makeRow(1);
  const r2 = makeRow(2, { sourceOnly: true });
  const r3 = makeRow(3);
  const rows = [r0.row, r1.row, r2.row, r3.row];
  const selection = { rangeCount: 1, anchorNode: r1.targetText, removeAllRanges() {}, addRange() {} };
  const walkDoc = {
    activeElement: r1.targetText,
    createTreeWalker: () => ({ nextNode: () => false, currentNode: null }),
    createRange: () => ({ selectNodeContents() {}, collapse() {}, cloneRange() { return this; }, setStart() {} }),
    querySelectorAll: (selector) => (selector === '#codePane .code-row' ? rows : []),
    querySelector: () => null,
  };
  context.window.getSelection = () => selection;
  context.markTargetLine = () => {};
  context.requestAnimationFrame = (fn) => fn();
  const skipApi = context.window.SerapiTargetCaret.create({
    document: walkDoc,
    window: context.window,
    targetElementOf: (node) => (node === r1.targetText ? r1.targetText : (node === r3.targetText ? r3.targetText : null)),
    revealCodeRow: (row) => revealCalls.push(row),
    focusTargetLine: (...args) => { focusLineArgs.push(args); return true; },
  });

  assert.strictEqual(skipApi.move(1, null), true, 'ArrowDown skips the source-only scaffold row');
  assert.deepStrictEqual(revealCalls, [r3.row], 'the caret lands on the next editable target row');
  assert.deepStrictEqual(focused, [3], 'the skipped source-only row never receives focus');

  walkDoc.activeElement = r3.targetText;
  assert.strictEqual(skipApi.move(-1, null), true, 'ArrowUp skips the source-only scaffold row');
  assert.strictEqual(revealCalls[1], r1.row, 'the caret lands on the previous editable target row');
  assert.deepStrictEqual(focused, [3, 1]);

  walkDoc.activeElement = r1.targetText;
  revealCalls.length = 0;
  focused.length = 0;
  assert.strictEqual(skipApi.move(-1, null), false,
    'a source-only row above the first editable row is not a fake stop');
  assert.deepStrictEqual(revealCalls, [], 'the top boundary moves no caret');
  assert.deepStrictEqual(focused, [], 'the top boundary focuses nothing');

  walkDoc.activeElement = r3.targetText;
  assert.strictEqual(skipApi.move(1, null), false,
    'a source-only row below the last editable row is not a fake stop');
  assert.deepStrictEqual(revealCalls, [], 'the bottom boundary moves no caret');
  assert.deepStrictEqual(focused, [], 'the bottom boundary focuses nothing');
  assert.deepStrictEqual(focusLineArgs, [], 'x-less row moves never take the hit-test focus path');
}

// E281/E301: app.focusTargetLine() is the composition-root placement used by
// cross-row arrow navigation and programmatic focus. Executed from real app.js:
// - target lines live in the .b-target-editor overlay, so reveal must fall back
//   to the line element itself when there is no .code-row ancestor;
// - a pill-only line has no text nodes, so atStart must choose the line-start
//   collapse instead of unconditionally collapsing to the end;
// - programmatic focus must never let Chromium scroll the pane.
function appFunctionSource(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `app function ${name} exists`);
  const brace = source.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced function ${name}`);
}
{
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  let currentLine = null;
  let rowObject = null;
  const reveals = [];
  const collapses = [];
  const focusCalls = [];
  const addedRanges = [];
  const selected = { removeAllRanges() {}, addRange(range) { addedRanges.push(range); } };
  const editor = { focus(options) { focusCalls.push({ who: 'editor', options }); } };
  const range = {
    selectNodeContents() {},
    setStart() {},
    collapse(flag) { collapses.push(flag); },
  };
  const ctx = {
    console, Math, Date, JSON, Array, Number, String, Object,
    document: {
      querySelector: (selector) => (selector === '#codePane .b-target-line[data-line="0"]' ? currentLine : null),
      createRange: () => range,
    },
    caretTextNodes: () => [],
    window: { getSelection: () => selected },
    requestAnimationFrame: (callback) => callback(),
    revealCodeRow: (node) => reveals.push(node),
  };
  vm.createContext(ctx);
  vm.runInContext(
    appFunctionSource(appSource, 'focusTargetLine') + '\nthis.__focusTargetLine = focusTargetLine;',
    ctx,
  );
  const focusTargetLine = ctx.__focusTargetLine;
  const makePillLine = (hasRow) => {
    rowObject = hasRow ? { row: true } : null;
    const line = {
      closest(selector) {
        if (selector === '.b-target-editor') return editor;
        if (selector === '.b-target-line') return line;
        if (selector === '.code-row') return rowObject;
        return null;
      },
      focus(options) { focusCalls.push({ who: 'line', options }); },
    };
    return line;
  };

  currentLine = makePillLine(false);
  assert.strictEqual(focusTargetLine(0), true, 'focusTargetLine places a pill-only target line');
  assert.deepStrictEqual(collapses.slice(), [true, true],
    'atStart collapses before the first pill (atStart collapse, then the final collapsed caret)');
  assert.deepStrictEqual(reveals, [currentLine],
    'reveal falls back to the .b-target-line when it has no .code-row ancestor');
  assert.strictEqual(addedRanges.length, 1, 'the collapsed range becomes the active selection');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(focusCalls)), [
    { who: 'editor', options: { preventScroll: true } },
    { who: 'line', options: { preventScroll: true } },
  ], 'programmatic focus asks Chromium not to scroll the pane');

  currentLine = makePillLine(false);
  collapses.length = 0;
  reveals.length = 0;
  addedRanges.length = 0;
  focusTargetLine(0, false);
  assert.deepStrictEqual(collapses.slice(), [false, true],
    'atStart=false selects the pill-only line end instead of the line start');

  currentLine = makePillLine(true);
  collapses.length = 0;
  reveals.length = 0;
  focusTargetLine(0);
  assert.strictEqual(reveals.length, 1, 'a row-owning line is revealed once');
  assert.strictEqual(reveals[0], rowObject,
    'reveal prefers the .code-row ancestor when the target line is inside one');

  currentLine = null;
  assert.strictEqual(focusTargetLine(5), false, 'a missing target line is reported as not focused');
}

// E301: the document-level ArrowUp/ArrowDown handler lives in workspace-panels.
// For a caret inside the target editor every wrapped visual-line move goes
// through DOM hit-testing (moveVisualLine), never Chromium's native visual-line
// shortcut; only when the adjacent visual line does not exist does it move to
// another target row (hit-test placement at the carried x) or the adjacent
// segment. Executed against the real workspace-panels keydown registration.
{
  const panelsSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-panels.js'), 'utf8');
  const keydownHandlers = [];
  const doc = {
    addEventListener(type, fn) { if (type === 'keydown') keydownHandlers.push(fn); },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const state = { current: 0, currentLine: 0 };
  const lines = [{ dataset: { line: '0' } }, { dataset: { line: '1' } }, { dataset: { line: '2' } }];
  const lineEl = { dataset: { line: '0' } };
  const editor = {};
  const target = {
    closest(selector) {
      if (selector === '.b-target-editor') return editor;
      if (selector === '.b-target-line') return lineEl;
      return null;
    },
  };
  const selection = { rangeCount: 1, anchorNode: target, isCollapsed: true };
  const wsContext = {
    console, Date, JSON, Array, String, Object, Number, Math, Set, Map, Promise,
    setTimeout, clearTimeout,
  };
  wsContext.window = wsContext;
  wsContext.document = doc;
  wsContext.getSelection = () => selection;
  wsContext.SerapiConfirmDialog = { create: () => ({ ask() {}, finish() {} }) };
  wsContext.SerapiCacheCore = { createTtlCache: () => ({ get() {}, set() {} }) };
  wsContext.SerapiEditorDom = { isTextEntry: () => false };
  wsContext.segments = [{ no: 1 }, { no: 2 }];
  wsContext.filterIsActive = false;
  wsContext.filterHits = [];
  const controllerCalls = { visual: [], move: [], focusAtX: [], moveCaret: [] };
  let visualLineResult = { line: 0, total: 3 };
  let moveVisualResult = true;
  let moveCaretResult = false;
  const adjacentCalls = [];
  const selectCalls = [];
  const nextSegment = { no: 2 };
  wsContext.SerapiTargetCaret = {
    create: (deps) => {
      wsContext.__targetCaretDeps = deps;
      return {
        nodes: () => [],
        offset: () => 0,
        place() {},
        placeAtPoint: () => false,
        visualLine: (value) => { controllerCalls.visual.push(value); return visualLineResult; },
        viewportX: () => 42,
        visualRect: () => null,
        moveVisualLine: (delta, x) => { controllerCalls.move.push([delta, x]); return moveVisualResult; },
        focusLineAtX: (line, x, atLastLine) => { controllerCalls.focusAtX.push([line, x, atLastLine]); return true; },
        move: (delta, x) => { controllerCalls.moveCaret.push([delta, x]); return moveCaretResult; },
      };
    },
  };
  vm.createContext(wsContext);
  vm.runInContext(panelsSource, wsContext);
  wsContext.SerapiWorkspacePanels.create({
    $: (selector) => (selector === '#segList'
      ? { addEventListener() {} }
      : { addEventListener() {}, style: {}, classList: { add() {}, remove() {} } }),
    state,
    esc: (value) => String(value),
    targetElementOf: (node) => (node === target ? target : null),
    targetEditorLines: () => lines,
    focusTargetLine: () => true,
    revealCodeRow: () => {},
    adjacentVisibleSegment: (delta) => { adjacentCalls.push(delta); return nextSegment; },
    selectSegment: (no, reason) => { selectCalls.push([no, reason]); },
    syncTargetEditorLayout() {},
    syncTargetEditorGeometry() {},
    schedulePunctuationView() {},
    isComposing: () => false,
  });
  const press = (key, overrides = {}) => {
    const event = Object.assign({
      key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false,
      isComposing: false, defaultPrevented: false, target,
      preventDefault() { this.defaultPrevented = true; },
    }, overrides);
    for (const handler of keydownHandlers) handler(event);
    return event;
  };
  const reset = () => {
    controllerCalls.visual.length = 0;
    controllerCalls.move.length = 0;
    controllerCalls.focusAtX.length = 0;
    controllerCalls.moveCaret.length = 0;
    adjacentCalls.length = 0;
    selectCalls.length = 0;
    nextSegment._focusOnRender = false;
    nextSegment._focusAtLastLine = false;
    nextSegment._focusX = null;
    lineEl.dataset.line = '0';
    visualLineResult = { line: 0, total: 3 };
    moveVisualResult = true;
    moveCaretResult = false;
  };

  // Wrapped target line: both arrows move one visual line at the caret x and
  // prevent the native default. caretVisualLineInfo is not consulted.
  reset();
  let event = press('ArrowDown');
  assert.strictEqual(event.defaultPrevented, true, 'the target-editor ArrowDown is handled (native prevented)');
  assert.deepStrictEqual(controllerCalls.move, [[1, 42]],
    'ArrowDown inside a wrapped target line moves one visual line through DOM hit-testing at the caret x');
  assert.deepStrictEqual(controllerCalls.visual, [],
    'the target-editor branch never hands wrapped movement to the native visual-line shortcut');
  assert.deepStrictEqual(controllerCalls.focusAtX, [], 'a wrapped move does not move to another target row');
  assert.deepStrictEqual(selectCalls, [], 'a wrapped move does not move to another segment');
  reset();
  event = press('ArrowUp');
  assert.strictEqual(event.defaultPrevented, true, 'the target-editor ArrowUp is handled (native prevented)');
  assert.deepStrictEqual(controllerCalls.move, [[-1, 42]],
    'ArrowUp inside a wrapped target line moves one visual line through DOM hit-testing at the caret x');
  assert.deepStrictEqual(controllerCalls.visual, [], 'wrapped ArrowUp also avoids the native shortcut');

  // At the last visual line of a non-final row: move to the next target row
  // with hit-test placement at the carried x, landing on its first visual line.
  reset();
  moveVisualResult = false;
  event = press('ArrowDown');
  assert.strictEqual(event.defaultPrevented, true, 'cross-row ArrowDown is handled');
  assert.deepStrictEqual(controllerCalls.move, [[1, 42]], 'the last visual line is left to cross-row handling');
  assert.deepStrictEqual(controllerCalls.focusAtX, [[1, 42, false]],
    'ArrowDown at a row boundary hit-tests the next row first visual line at the same x');
  assert.deepStrictEqual(adjacentCalls, [], 'moving to another target row is not a segment advance');

  // At the first visual line of a non-first row: move up to the previous row,
  // landing on its last visual line.
  reset();
  lineEl.dataset.line = '2';
  moveVisualResult = false;
  press('ArrowUp');
  assert.deepStrictEqual(controllerCalls.focusAtX, [[1, 42, true]],
    'ArrowUp at a row boundary hit-tests the previous row last visual line at the same x');
  assert.deepStrictEqual(adjacentCalls, [], 'moving to the previous target row is not a segment advance');

  // At the last target row: ArrowDown advances to the adjacent visible segment
  // and arms focus on its first line, carrying x.
  reset();
  lineEl.dataset.line = '2';
  moveVisualResult = false;
  press('ArrowDown');
  assert.deepStrictEqual(adjacentCalls, [1], 'ArrowDown past the last target row asks for the next segment');
  assert.deepStrictEqual(selectCalls, [[2, 'auto-advance']], 'the next visible segment is selected for auto-advance');
  assert.strictEqual(nextSegment._focusOnRender, true, 'the destination segment is armed for focus');
  assert.strictEqual(nextSegment._focusAtLastLine, false, 'down lands on the destination first line');
  assert.strictEqual(nextSegment._focusX, 42, 'the destination focus keeps the carried x');
  assert.deepStrictEqual(controllerCalls.focusAtX, [], 'no cross-row placement happens past the last row');

  // At the first target row: ArrowUp advances to the previous segment and arms
  // focus on its last line.
  reset();
  moveVisualResult = false;
  press('ArrowUp');
  assert.deepStrictEqual(adjacentCalls, [-1], 'ArrowUp before the first target row asks for the previous segment');
  assert.deepStrictEqual(selectCalls, [[2, 'auto-advance']], 'the previous visible segment is selected for auto-advance');
  assert.strictEqual(nextSegment._focusOnRender, true, 'the destination segment is armed for focus');
  assert.strictEqual(nextSegment._focusAtLastLine, true, 'up lands on the destination last line');
  assert.strictEqual(nextSegment._focusX, 42, 'the destination focus keeps the carried x');

  // Modified arrows stay with the browser (selection extension etc.).
  reset();
  event = press('ArrowDown', { shiftKey: true });
  assert.strictEqual(event.defaultPrevented, false, 'Shift+ArrowDown is not swallowed');
  assert.deepStrictEqual(controllerCalls.move, [], 'Shift+ArrowDown does not move a visual line');
  assert.deepStrictEqual(selectCalls, [], 'Shift+ArrowDown does not advance the segment');
}

console.log('TARGET_CARET_TEST: PASS');
