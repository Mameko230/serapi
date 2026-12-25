// Editor action/shortcut dispatch contract. Pure module, no DOM writes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, setTimeout, clearTimeout,
  JSON, Array, String, Object, Number, Math, RegExp,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-actions.js'), 'utf8'), context);

const calls = [];
const target = {
  tagName: 'DIV',
  isTarget: true,
  closest(sel) {
    if (sel === '#codePane .target-text' || sel === '#codePane') return this;
    return null;
  },
};
const inputTarget = { tagName: 'INPUT', isTarget: false, closest: () => null };
let allSelected = false;
let composingFlag = false;
let visible = [{ id: 1 }, { id: 2 }];
let selected = visible;

// E283: capture document listeners so the IME deferral flow is testable.
const docListeners = {};
const deps = {
  document: {
    addEventListener(type, fn) { docListeners[type] = fn; },
  },
  window: {}, esc: (s) => String(s),
  perfOn: false,
  perfAdd: () => calls.push('perf'),
  isComposing: () => composingFlag,
  selectionCoversAllTargets: () => allSelected,
  targetElementOf: (el) => (el && el.isTarget ? el : null),
  selectAllTargetText: () => calls.push('selectAll'),
  clearAllTargetText: () => calls.push('clear'),
  insertTargetLineBreak: () => calls.push('lineBreak'),
  saveCurrentSegment: (confirm) => calls.push(confirm ? 'saveConfirm' : 'save'),
  copySourceToTarget: () => calls.push('copySource'),
  rejectCurrentSegment: () => calls.push('reject'),
  insertNextTag: () => calls.push('insertTag'),
  openTermEditor: () => calls.push('term'),
  quickAddTerm: () => calls.push('quickTerm'),
  openFindReplace: () => calls.push('find'),
  toggleFilterBar: () => calls.push('filter'),
  openConcordance: (arg) => calls.push('concordance:' + arg),
  openAssetCapture: () => calls.push('asset'),
  openJumpDialog: () => calls.push('jump'),
  visibleHits: () => visible,
  selectHits: () => selected,
  insertHit: (index) => calls.push('hit:' + index),
  refreshWorkspaceFromEngine: () => calls.push('refresh'),
};
const api = context.window.SerapiEditorActions.create(deps);

function event(overrides) {
  return Object.assign({
    key: '', ctrlKey: false, metaKey: false, shiftKey: false,
    isComposing: false,
    target: { tagName: 'DIV' }, prevented: false,
    preventDefault() { this.prevented = true; },
  }, overrides || {});
}
function reset() { calls.length = 0; allSelected = false; }

reset();
assert.strictEqual(api.runAction('confirm'), true);
assert.strictEqual(api.runAction('save'), true);
assert.strictEqual(api.runAction('copy-source'), true);
assert.strictEqual(api.runAction('term'), true);
assert.strictEqual(api.runAction('quick-term'), true);
assert.strictEqual(api.runAction('next-tag'), true);
assert.strictEqual(api.runAction('unknown'), false);
assert.deepStrictEqual(calls, ['saveConfirm', 'save', 'copySource', 'term', 'quickTerm', 'insertTag']);

reset();
let e = event({ key: 'Enter', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['saveConfirm']);

reset();
e = event({ key: 's', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['save']);

reset();
e = event({ key: 's', ctrlKey: true, shiftKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['copySource']);

reset();
e = event({ key: 'Enter', shiftKey: true, target });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['reject']);

reset();
e = event({ key: 'F9' });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['insertTag']);

reset();
allSelected = true;
e = event({ key: 'Enter', target });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['clear']);

reset();
e = event({ key: 'Enter', target });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['lineBreak']);

reset();
allSelected = true;
e = event({ key: 'Backspace', target });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['clear']);

reset();
e = event({ key: 'a', ctrlKey: true, target });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['selectAll']);

// E279: a real Ctrl+A keydown targets the contenteditable root (not a
// .target-text line), so the gate must fall back to the selection anchor the
// way the sibling Backspace/Enter handlers already do.
reset();
const anchorLine = { tagName: 'DIV', isTarget: true, closest() { return this; } };
deps.window.getSelection = () => ({ anchorNode: anchorLine });
const ceRoot = { tagName: 'DIV', isTarget: false, closest: () => null };
e = event({ key: 'a', ctrlKey: true, target: ceRoot });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['selectAll']);
deps.window.getSelection = undefined;

reset();
e = event({ key: '1', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['hit:0']);

// Filtered hit rows: the shortcut picks from visibleHits() but must pass the
// GLOBAL index to insertHit so the row actually inserted matches the visible
// row the user chose (the hits list behind the overlay is unfiltered).
const filteredHit = { id: 3 };
visible = [filteredHit];
selected = [{ id: 1 }, { id: 2 }, filteredHit];
reset();
e = event({ key: '1', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['hit:2'],
  'a filtered Ctrl+1 maps the first visible hit back to its global selectHits index');
reset();
e = event({ key: '2', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['hit:-1'],
  'a shortcut with no visible row inserts nothing rather than another hit');
visible = [{ id: 1 }, { id: 2 }];
selected = visible;

reset();
e = event({ key: 's', ctrlKey: true, target: inputTarget });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false);
assert.deepStrictEqual(calls, []);

reset();
e = event({ key: 'e', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['term']);

reset();
e = event({ key: 'q', ctrlKey: true });
api.handleKeydown(e);
assert.ok(e.prevented);
assert.deepStrictEqual(calls, ['quickTerm']);

reset();
e = event({ key: 'h', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['find']);

reset();
e = event({ key: 'f', ctrlKey: true, shiftKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['filter']);

reset();
e = event({ key: 'k', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['concordance:']);

reset();
e = event({ key: 'd', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['asset']);

reset();
e = event({ key: 'g', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['jump']);

reset();
e = event({ key: 'r', ctrlKey: true });
api.handleKeydown(e);
assert.deepStrictEqual(calls, ['refresh']);


reset();
// --- E276: Enter must intercept when the editor root holds focus ---
// contenteditable lives on .b-target-editor, so a real keydown targets the
// root, not a .target-text line; the line is resolved from the selection.
const editorRoot = {
  tagName: 'DIV',
  closest(sel) {
    if (sel === '#codePane .b-target-editor' || sel === '#codePane') return this;
    return null;
  },
};
const selLine = {
  tagName: 'DIV', isTarget: true,
  closest(sel) {
    if (sel === '#codePane .target-text' || sel === '#codePane') return this;
    return null;
  },
};
deps.window.getSelection = () => ({ anchorNode: selLine, rangeCount: 1 });
e = event({ key: 'Enter', target: editorRoot });
api.handleKeydown(e);
assert.ok(e.prevented, 'Enter from the editor root is intercepted');
assert.deepStrictEqual(calls, ['lineBreak'], 'line break fires via the selection-resolved line');

// IME composition Enter commits the composition; it must not insert a break.
reset();
e = event({ key: 'Enter', target: editorRoot, isComposing: true });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'composition Enter is left to the IME');
assert.deepStrictEqual(calls, []);

// E306: the app-level IME flag may be armed before the browser marks the
// keydown as composing; Enter must still be left to the IME.
reset();
composingFlag = true;
e = event({ key: 'Enter', target: editorRoot });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'armed IME flag leaves Enter to the IME');
assert.deepStrictEqual(calls, []);
composingFlag = false;

// A stale editor selection must not hijack Enter in dialogs etc.
reset();
const dialogEl = { tagName: 'DIV', closest: () => null };
e = event({ key: 'Enter', target: dialogEl });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'Enter outside the editor is not intercepted');
assert.deepStrictEqual(calls, []);
delete deps.window.getSelection;

reset();
const textEntry = { tagName: 'INPUT', closest: (sel) => (String(sel).includes('input') ? textEntry : null) };
e = event({ key: 'F9', target: textEntry });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'F9 in a form input is left to the input');
e = event({ key: '1', ctrlKey: true, target: textEntry });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'hit shortcuts in a form input are left to the input');
e = event({ key: 'Backspace', target: textEntry });
api.handleKeydown(e);
assert.strictEqual(e.prevented, false, 'Backspace in a form input is left to the input');
assert.deepStrictEqual(calls, [], 'no editor action fires from a form input');

// --- Cross-line selection marks covered Tag pills (real target-selection.js) ---
function selectionCoverageBehavior() {
  const selContext = {
    window: {}, console, JSON, Array, String, Object, Number, Map, Set, Date, Math, Promise,
    setTimeout, clearTimeout,
    SerapiClipboardCore: { create: () => ({}) },
  };
  selContext.window = selContext;
  const listeners = new Map();
  function pill(name) {
    const classes = new Set(['tag-pill']);
    return {
      name,
      classList: {
        add: (cls) => classes.add(cls),
        remove: (cls) => classes.delete(cls),
        toggle: (cls, on) => {
          const next = on === undefined ? !classes.has(cls) : !!on;
          if (next) classes.add(cls); else classes.delete(cls);
        },
        contains: (cls) => classes.has(cls),
      },
    };
  }
  const pillA = pill('A');
  const pillB = pill('B');
  const pillC = pill('C');
  let selection = null;
  const selDocument = {
    body: { classList: { contains: () => false, add() {}, remove() {} } },
    addEventListener(type, handler) {
      const list = listeners.get(type) || [];
      list.push(handler);
      listeners.set(type, list);
    },
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: (selector) => (selector === '#codePane .tag-pill' ? [pillA, pillB, pillC] : []),
  };
  selContext.document = selDocument;
  selContext.getSelection = () => selection;
  vm.createContext(selContext);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-selection.js'), 'utf8'),
    selContext,
  );
  selContext.window.SerapiTargetSelection.create({ window: selContext, document: selDocument });
  const fire = (type) => {
    for (const handler of listeners.get(type) || []) handler({ type });
  };
  assert.ok((listeners.get('selectionchange') || []).length >= 1,
    'target-selection registers a selectionchange listener for pill coverage');
  assert.ok((listeners.get('pointerdown') || []).length >= 1,
    'target-selection registers a pointerdown listener');

  // A cross-line selection spanning two lines covers both line-end Tag pills
  // but not a Tag pill outside the range.
  const crossLine = { intersectsNode: (node) => node === pillA || node === pillB };
  selection = {
    rangeCount: 1, isCollapsed: false, getRangeAt: () => crossLine,
    anchorNode: null, toString: () => 'cross-line',
  };
  fire('selectionchange');
  assert.strictEqual(pillA.classList.contains('selection-covered'), true,
    'the first Tag pill covered by a cross-line selection is marked');
  assert.strictEqual(pillB.classList.contains('selection-covered'), true,
    'the other line-end Tag pill covered by the selection is marked');
  assert.strictEqual(pillC.classList.contains('selection-covered'), false,
    'a Tag pill outside the selection is not marked');

  // Multi-range selections mark the union of covered pills.
  const onlyA = { intersectsNode: (node) => node === pillA };
  const onlyC = { intersectsNode: (node) => node === pillC };
  selection = {
    rangeCount: 2, isCollapsed: false,
    getRangeAt: (index) => (index === 0 ? onlyA : onlyC), anchorNode: null,
  };
  fire('selectionchange');
  assert.strictEqual(pillA.classList.contains('selection-covered'), true);
  assert.strictEqual(pillB.classList.contains('selection-covered'), false,
    'a pill no longer covered by the new selection loses the marker');
  assert.strictEqual(pillC.classList.contains('selection-covered'), true,
    'pills covered by any selection range are marked');

  // Collapsed caret clears every covered pill.
  selection = { rangeCount: 1, isCollapsed: true, getRangeAt: () => onlyA };
  fire('selectionchange');
  assert.strictEqual(pillA.classList.contains('selection-covered'), false,
    'a collapsed selection clears Tag pill coverage');
  assert.strictEqual(pillC.classList.contains('selection-covered'), false);

  // A null selection clears leftovers too.
  selection = { rangeCount: 2, isCollapsed: false, getRangeAt: () => crossLine };
  fire('selectionchange');
  assert.strictEqual(pillA.classList.contains('selection-covered'), true);
  selection = null;
  fire('selectionchange');
  assert.ok([pillA, pillB, pillC].every((item) => !item.classList.contains('selection-covered')),
    'no selection leaves no Tag pill marked as covered');
}

// --- E283: Ctrl+Enter/Ctrl+S during IME composition must not write back ---
// immediately; the intent is deferred and flushed on compositionend. Escape
// (composition abort) must drop the pending intent.
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

(async () => {
  selectionCoverageBehavior();
  reset();
  e = event({ key: 'Enter', ctrlKey: true, isComposing: true });
  api.handleKeydown(e);
  assert.ok(e.prevented, 'composing Ctrl+Enter is still preventDefaulted (no browser side effect)');
  assert.deepStrictEqual(calls, [], 'composing Ctrl+Enter does not write back immediately');
  assert.strictEqual(typeof docListeners.compositionend, 'function', 'compositionend listener registered');
  docListeners.compositionend({ type: 'compositionend' });
  await tick();
  assert.deepStrictEqual(calls, ['saveConfirm'], 'compositionend flushes the deferred confirm');

  reset();
  e = event({ key: 's', ctrlKey: true, isComposing: true });
  api.handleKeydown(e);
  assert.deepStrictEqual(calls, [], 'composing Ctrl+S does not save immediately');
  docListeners.compositionend({ type: 'compositionend' });
  await tick();
  assert.deepStrictEqual(calls, ['save'], 'compositionend flushes the deferred save');

  reset();
  e = event({ key: 'Enter', ctrlKey: true, isComposing: true });
  api.handleKeydown(e);
  docListeners.keydown({ key: 'Escape' });
  docListeners.compositionend({ type: 'compositionend' });
  await tick();
  assert.deepStrictEqual(calls, [], 'Escape aborts the composition and drops the pending write');

  reset();
  composingFlag = true;
  e = event({ key: 'Enter', ctrlKey: true });
  api.handleKeydown(e);
  assert.deepStrictEqual(calls, [], 'armed IME flag defers Ctrl+Enter write-back');
  composingFlag = false;
  docListeners.compositionend({ type: 'compositionend' });
  await tick();
  assert.deepStrictEqual(calls, ['saveConfirm'], 'compositionend flushes the flag-deferred confirm');

  console.log('EDITOR_ACTIONS_TEST: PASS');
})().catch((err) => { console.error(err); process.exit(1); });
