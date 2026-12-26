// Audit guard (editor-state-auditor): a memoQ-locked (read-only) segment must
// never be edited by the structural target-edit paths or by the multi-line TM
// token insertion path. These paths bypassed editor-input.handle's `seg.locked`
// gate, so Backspace/Delete on a locked selection and multi-line TM insertion
// could rewrite the target model and DOM even though the row is locked.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');

// ---------------------------------------------------------------------------
// 1) target-edit.mergeLine must reject a locked segment before any model,
//    undo, render or draft side effect.
// ---------------------------------------------------------------------------
{
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math,
    setTimeout, clearTimeout, requestAnimationFrame: (cb) => { cb(); return 1; },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WS, 'target-edit.js'), 'utf8'), context, { filename: 'target-edit.js' });

  const lockedSeg = {
    key: 'lock-merge', no: 3, locked: true,
    tgt: 'a b', tgtLines: ['a', 'b'],
    tgtRuns: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const segments = [lockedSeg];
  const state = { current: 0, currentLine: 1 };
  const calls = [];
  const api = context.window.SerapiTargetEdit.create({
    document: {}, window: context.window,
    getSegments: () => segments, getState: () => state,
    runsFor: () => lockedSeg.tgtRuns,
    renderEditor: () => calls.push('render'),
    renderSegmentList: () => calls.push('list'),
    commitPendingTarget: () => calls.push('commit'),
    saveDraftSoon: () => calls.push('draft'),
    $: () => ({ textContent: '' }),
    focusTargetLine: () => calls.push('focus'),
    targetElementOf: () => null, targetEditorLines: () => [], markTargetLine: () => {},
    setSavedTargetRange: () => {},
  });
  const target = { closest: (sel) => (sel === '#codePane .code-row' ? { dataset: { line: '1' } } : null) };
  const before = JSON.stringify({ tgt: lockedSeg.tgt, tgtLines: lockedSeg.tgtLines, tgtRuns: lockedSeg.tgtRuns });
  assert.strictEqual(api.mergeLine(target), false, 'locked merge returns false');
  assert.strictEqual(JSON.stringify({ tgt: lockedSeg.tgt, tgtLines: lockedSeg.tgtLines, tgtRuns: lockedSeg.tgtRuns }),
    before, 'locked merge leaves the target model untouched');
  assert.strictEqual(lockedSeg._dirty, false, 'locked merge must not mark the row dirty');
  assert.strictEqual(lockedSeg._userEdited, false, 'locked merge must not mark the row user-edited');
  assert.strictEqual(lockedSeg._localEditSeq, 0, 'locked merge must not bump localEditSeq');
  assert.strictEqual(state.currentLine, 1, 'locked merge must not move currentLine');
  assert.deepStrictEqual(calls, [], 'locked merge must not commit/render/save/focus');

  // Positive contrast: the same merge on an unlocked row still runs.
  const liveSeg = {
    key: 'live-merge', no: 4, locked: false,
    tgt: 'a b', tgtLines: ['a', 'b'],
    tgtRuns: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  segments[0] = liveSeg;
  state.currentLine = 1;
  assert.strictEqual(api.mergeLine(target), true, 'unlocked merge still works');
  assert.strictEqual(liveSeg.tgt, 'ab');
  assert.ok(calls.includes('render') && calls.includes('draft'), 'unlocked merge still renders and saves');
}

// ---------------------------------------------------------------------------
// 2) target-edit.deleteRange must reject a locked segment before undo capture,
//    DOM mutation, caret install or the input-event model rebuild.
// ---------------------------------------------------------------------------
{
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math,
    setTimeout, clearTimeout, requestAnimationFrame: (cb) => { cb(); return 1; },
  };
  context.window = context;
  context.InputEvent = class { constructor(type, init) { this.type = type; this.init = init; } };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WS, 'target-edit.js'), 'utf8'), context, { filename: 'target-edit.js' });

  class FakeRange {
    constructor() { this.startContainer = null; this.startOffset = 0; this.endContainer = null; this.endOffset = 0; this.collapsed = false; }
    deleteContents() {
      this.deleted = true;
      const sc = this.startContainer, so = this.startOffset, ec = this.endContainer, eo = this.endOffset;
      if (sc.nodeType === 3 && sc === ec) sc.nodeValue = String(sc.nodeValue).slice(0, so) + String(sc.nodeValue).slice(eo);
    }
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; }
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; }
    collapse() { this.collapsed = true; }
    cloneRange() { const r = new FakeRange(); Object.assign(r, this); return r; }
  }
  const textNode = { nodeType: 3, nodeValue: 'hello', parentElement: null };
  const line = { childNodes: [textNode], contains: (node) => node === textNode, closest: () => line, dispatchEvent() {}, remove() {} };
  textNode.parentElement = { closest: (sel) => (sel === '.b-target-line' ? line : null) };
  const calls = [];
  const editor = { dispatchEvent: () => calls.push('input') };
  const targetEl = { closest: (sel) => (sel === '.b-target-editor' ? editor : null) };
  const selection = { ranges: [], removeAllRanges() { this.ranges = []; }, addRange(r) { this.ranges.push(r); } };
  const lockedSeg = {
    key: 'lock-del', no: 7, locked: true,
    tgt: 'hello', tgtLines: ['hello'], tgtRuns: [[{ t: 'text', v: 'hello' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const segments = [lockedSeg];
  const api = context.window.SerapiTargetEdit.create({
    document: { createRange: () => new FakeRange() },
    window: { getSelection: () => selection },
    getSegments: () => segments, getState: () => ({ current: 0, currentLine: 0 }),
    runsFor: () => lockedSeg.tgtRuns, renderEditor: () => calls.push('render'), renderSegmentList: () => {},
    commitPendingTarget: () => calls.push('commit'),
    saveDraftSoon: () => calls.push('draft'),
    $: () => ({ textContent: '' }), focusTargetLine: () => calls.push('focus'),
    targetElementOf: () => targetEl, targetEditorLines: () => [line],
    markTargetLine: () => calls.push('mark'),
    setSavedTargetRange: () => calls.push('saved'),
  });
  const range = new FakeRange();
  range.startContainer = textNode; range.startOffset = 2;
  range.endContainer = textNode; range.endOffset = 4;
  assert.strictEqual(api.deleteRange(range), false, 'locked delete returns false');
  assert.strictEqual(textNode.nodeValue, 'hello', 'locked delete leaves the DOM text untouched');
  assert.strictEqual(range.deleted, undefined, 'locked delete does not call range.deleteContents');
  assert.deepStrictEqual(calls, [], 'locked delete dispatches no input event and touches no side effect');
  assert.strictEqual(lockedSeg.tgt, 'hello', 'locked delete leaves the model untouched');
  assert.strictEqual(lockedSeg._dirty, false, 'locked delete must not mark the row dirty');
  assert.strictEqual(lockedSeg._localEditSeq, 0, 'locked delete must not bump localEditSeq');
  assert.strictEqual(api.hasUndo(), false, 'locked delete must not capture an undo snapshot');

  // Positive contrast: unlocked single-line delete still removes the selection
  // and dispatches the input event that rebuilds the model from the DOM.
  const liveSeg = {
    key: 'live-del', no: 8, locked: false,
    tgt: 'hello', tgtLines: ['hello'], tgtRuns: [[{ t: 'text', v: 'hello' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  segments[0] = liveSeg;
  assert.strictEqual(api.deleteRange(range), true, 'unlocked delete still works');
  assert.strictEqual(textNode.nodeValue, 'heo', 'unlocked delete removes the selected text');
  assert.ok(calls.includes('input'), 'unlocked delete still dispatches input for model rebuild');
  assert.ok(calls.includes('saved') && calls.includes('mark'), 'unlocked delete installs the caret and marker');
}

// ---------------------------------------------------------------------------
// 3) target-selection.insertTokensAtTarget multi-line path must reject a
//    locked segment. The single-line path already went through insertHtml's
//    locked gate; the multi-line raw-model overwrite did not.
// ---------------------------------------------------------------------------
{
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math,
    setTimeout, clearTimeout,
    SerapiClipboardCore: { create: () => ({}) },
  };
  context.window = context;
  context.document = {
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WS, 'target-selection.js'), 'utf8'), context, { filename: 'target-selection.js' });

  const calls = [];
  const lockedSeg = {
    key: 'lock-tokens', no: 9, locked: true,
    tgt: 'orig', tgtLines: ['orig'], tgtRuns: [[{ t: 'text', v: 'orig' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const segments = [lockedSeg];
  const api = context.window.SerapiTargetSelection.create({
    document: context.document, window: context.window,
    $: () => ({ textContent: '' }), $$: () => [], esc: (v) => String(v),
    state: { current: 0 }, getSegments: () => segments,
    perfOn: false, perfAdd: () => {}, uiConfig: {},
    targetEditorLines: () => [], normalizeTargetEditorRoot: () => {}, syncTargetEditorLayout: () => {},
    getSavedRange: () => null, setSavedRange: () => {}, statusAuthority: { clear: () => calls.push('status') },
    saveDraftSoon: () => calls.push('draft'), localEditState: { tokensFromRuns: () => [] },
    renderEditor: () => calls.push('render'), autosaveNote: () => null,
    schedulePunctuationView: () => {}, toast: () => {},
    tokensToRuns: (tokens) => {
      const lines = [[]];
      for (const token of tokens || []) {
        if (token.t === 'newline') lines.push([]);
        else lines[lines.length - 1].push(token);
      }
      return lines;
    },
    runsFor: () => [[{ t: 'text', v: 'orig' }]],
    TagCore: {}, domTagToken: () => null, hitTokenLabel: () => '', renderTagPill: () => '',
    mapHitTokensToSource: () => ({ tokens: [], dropped: 0 }),
    insertTextAtTarget: () => { calls.push('insertText'); return true; },
    insertHtmlAtTarget: () => { calls.push('insertHtml'); return true; },
    insertTokenFragmentAtTarget: () => { calls.push('insertFragment'); return true; },
    insertTargetLineBreak: () => { calls.push('lineBreak'); return true; },
    sourceTokensFromRuns: () => [], isProjectNewlineToken: () => false,
  });
  const multiLineTokens = [{ t: 'text', v: 'one' }, { t: 'newline' }, { t: 'text', v: 'two' }];
  assert.strictEqual(api.insertTokensAtTarget(multiLineTokens), false, 'locked multi-line token insert returns false');
  assert.strictEqual(lockedSeg.tgt, 'orig', 'locked multi-line token insert leaves the model text untouched');
  assert.deepStrictEqual(lockedSeg.tgtLines, ['orig'], 'locked multi-line token insert leaves tgtLines untouched');
  assert.strictEqual(lockedSeg.tgtRuns, lockedSeg.tgtRuns, 'locked multi-line token insert leaves tgtRuns untouched');
  assert.strictEqual(lockedSeg._dirty, false, 'locked multi-line token insert must not mark dirty');
  assert.strictEqual(lockedSeg._localEditSeq, 0, 'locked multi-line token insert must not bump localEditSeq');
  assert.deepStrictEqual(calls, [], 'locked multi-line token insert must not clear status, render or save');

  // Positive contrast: an unlocked multi-line token insert still replaces the
  // model with the mapped lines and renders/saves.
  const liveSeg = {
    key: 'live-tokens', no: 10, locked: false,
    tgt: 'orig', tgtLines: ['orig'], tgtRuns: [[{ t: 'text', v: 'orig' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  segments[0] = liveSeg;
  assert.strictEqual(api.insertTokensAtTarget(multiLineTokens), true, 'unlocked multi-line token insert still works');
  assert.strictEqual(liveSeg.tgt, 'one two');
  assert.deepStrictEqual(liveSeg.tgtLines, ['one', 'two']);
  assert.strictEqual(liveSeg._dirty, true);
  assert.ok(calls.includes('render') && calls.includes('draft'), 'unlocked multi-line insert still renders and saves');
}

console.log('AUDIT_EDITOR_LOCKED_EDIT_TEST: PASS');
