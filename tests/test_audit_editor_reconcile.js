// Audit guard (editor-state-auditor): editor-input.reconcile used to assign
// the model fields itself and skip the local-edit transaction that handle()
// owns. A real DOM-only edit captured on focusout (IME preedit) or before a
// repaint therefore never scheduled a draft, never cleared the pending-confirm
// watchdog / 待核验 badge / pending status, and never updated the status text.
// reconcile must delegate to the single handle() path ONLY when the clean DOM
// text actually differs from the model; a matching DOM (programmatic render /
// plain focusout) must stay a no-op without false dirty/save side effects.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createHarness(extraDeps) {
  const listeners = {};
  const calls = {
    drafts: [], draftsWithArgs: [], watchdogClears: [], pendingDeletes: [],
    punctuation: 0, highlights: [], qa: [], layouts: 0, limits: [],
    builds: 0, runs: 0, normalize: 0, stabilize: [],
  };
  const statusNote = { textContent: '' };
  const targetState = { textContent: '' };
  const editorKey = { textContent: 'audit-row' };
  const state = { current: 0, currentLine: 0 };
  const targetRows = [{ textContent: '' }];
  let currentLines = [''];
  let currentSeg = null;
  const context = {
    window: {}, console, JSON, Array, String, Object, Number, Math,
    setTimeout, clearTimeout,
    requestAnimationFrame: (cb) => { cb(); return 1; },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-input.js'), 'utf8'),
    context, { filename: 'editor-input.js' });
  const deps = {
    document: {
      body: { classList: { remove() {} } },
      addEventListener(type, cb) { listeners[type] = cb; },
    },
    state,
    $: (selector) => (selector === '#editorKey' ? editorKey
      : (selector === '#statusNote' ? statusNote
        : (selector === '#targetState' ? targetState : { textContent: '' }))),
    targetElementOf: (t) => (t && t.isEditor ? t : null),
    targetEditorLines: () => targetRows,
    normalizeTargetEditorDom() { calls.normalize += 1; },
    buildTargetTokensFromDom() { calls.builds += 1; return [{ t: 'text', v: currentLines.join('\n') }]; },
    canonicalizeTagTokens: (tokens) => tokens,
    tokensToRuns: (tokens) => [tokens],
    cleanTargetLines: () => currentLines.slice(),
    syncTargetEditorLayout() { calls.layouts += 1; },
    stabilizeCaretViewport(lineEl) { calls.stabilize.push(lineEl); },
    applyLimitSnapshot(seg, snapshot) { calls.limits.push([seg, snapshot]); },
    computeLimitSnapshot: () => ({ remaining: 3 }),
    schedulePunctuationView() { calls.punctuation += 1; },
    scheduleTermHighlights(options) { calls.highlights.push(options); },
    saveDraftSoon(seg, lines, tokens) {
      calls.drafts.push(seg);
      calls.draftsWithArgs.push({ seg, lines, tokens });
    },
    scheduleLiveQaLint(seg, delay) { calls.qa.push([seg, delay]); },
    clearQaFocus() {},
    deletePendingRowStatus(key) { calls.pendingDeletes.push(key); },
    clearConfirmWatchdog(key) { calls.watchdogClears.push(key); },
    getCurrentSegment: () => currentSeg,
    isEditorRendering: () => false,
    perfOn: false,
    perfAdd() {},
    ...(extraDeps || {}),
  };
  const input = context.window.SerapiEditorInput.create(deps);
  return {
    context, listeners, calls, statusNote, targetState, editorKey, state, targetRows, input,
    setDomText(lines) {
      currentLines = Array.isArray(lines) ? lines.slice() : [String(lines || '')];
      targetRows[0].textContent = currentLines.join(' ');
    },
    setCurrentSeg(seg) { currentSeg = seg; },
  };
}

const editorRoot = { isEditor: true, closest: (sel) => (sel === '.b-target-editor' ? editorRoot : null) };

// ---------------------------------------------------------------------------
// 1) Real DOM-only edit on focusout: the whole local-edit transaction runs.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.setDomText(['abcx']);
  const seg = {
    key: 'audit-row', locked: false, tgt: 'abc', tgtLines: ['abc'],
    _localEditSeq: 0, _confirmSettling: true, _dirty: false, _userEdited: false,
  };
  h.setCurrentSeg(seg);
  h.listeners.focusout({ target: editorRoot });
  assert.strictEqual(seg.tgt, 'abcx', 'reconcile adopts the DOM-only text');
  assert.deepStrictEqual(seg.tgtLines, ['abcx']);
  assert.strictEqual(seg._dirty, true, 'adopted DOM-only text marks the row dirty');
  assert.strictEqual(seg._userEdited, true);
  assert.strictEqual(seg._localEditSeq, 1);
  assert.ok(!('_confirmSettling' in seg), 'new local edit clears the stale 待核验 flag');
  assert.deepStrictEqual(h.calls.watchdogClears, ['audit-row'], 'new local edit clears the confirm watchdog');
  assert.deepStrictEqual(h.calls.pendingDeletes, ['audit-row'], 'new local edit clears the pending row status');
  assert.strictEqual(h.calls.drafts.length, 1, 'adopted DOM-only text schedules a draft save');
  assert.strictEqual(h.calls.drafts[0], seg);
  assert.strictEqual(h.statusNote.textContent, '草稿 · 有未保存修改', 'status text reflects the adopted edit');
  assert.strictEqual(h.targetState.textContent, '草稿', 'target state badge reflects the adopted edit');
  assert.strictEqual(h.calls.punctuation, 1, 'adopted edit repaints punctuation');
  assert.strictEqual(h.calls.highlights.length, 1, 'adopted edit refreshes term highlights');
  assert.strictEqual(h.calls.highlights[0].targetOnly, true);
  assert.strictEqual(h.calls.qa.length, 1, 'adopted edit schedules live QA lint');
  assert.strictEqual(h.calls.layouts, 1, 'adopted edit re-syncs editor layout');
  assert.strictEqual(h.calls.limits.length, 1, 'adopted edit refreshes the limit snapshot');

  // A second focusout with no further DOM edit must not schedule another
  // draft or bump localEditSeq (reconcile only commits a real DOM difference).
  const draftsBefore = h.calls.drafts.length;
  const seqBefore = seg._localEditSeq;
  const watchdogBefore = h.calls.watchdogClears.length;
  h.listeners.focusout({ target: editorRoot });
  assert.strictEqual(h.calls.drafts.length, draftsBefore, 'unchanged DOM schedules no duplicate draft');
  assert.strictEqual(seg._localEditSeq, seqBefore, 'unchanged DOM does not bump localEditSeq again');
  assert.strictEqual(h.calls.watchdogClears.length, watchdogBefore, 'unchanged DOM does not re-fire watchdog clear');
}

// ---------------------------------------------------------------------------
// 2) Matching DOM (programmatic render / plain focusout): strict no-op and no
//    false dirty. This is the regression guard against over-eager commit.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.setDomText(['already rendered']);
  const seg = {
    key: 'audit-row', locked: false, tgt: 'already rendered', tgtLines: ['already rendered'],
    _localEditSeq: 0, _confirmSettling: true, _dirty: false, _userEdited: false,
  };
  h.setCurrentSeg(seg);
  assert.strictEqual(h.input.reconcile(seg), false, 'matching DOM is not reconciled');
  assert.strictEqual(seg._dirty, false, 'matching DOM must not mark dirty');
  assert.strictEqual(seg._userEdited, false);
  assert.strictEqual(seg._localEditSeq, 0, 'matching DOM does not bump localEditSeq');
  assert.strictEqual(seg.tgt, 'already rendered');
  assert.strictEqual(seg._confirmSettling, true, 'matching DOM does not disturb a pending confirm');
  assert.deepStrictEqual(h.calls.drafts, [], 'matching DOM does not schedule a draft');
  assert.deepStrictEqual(h.calls.watchdogClears, [], 'matching DOM does not clear the confirm watchdog');
  assert.strictEqual(h.statusNote.textContent, '', 'matching DOM leaves the status text alone');
  h.listeners.focusout({ target: editorRoot });
  assert.strictEqual(seg._dirty, false, 'focusout on matching DOM stays clean');
  assert.deepStrictEqual(h.calls.drafts, [], 'focusout on matching DOM schedules no draft');
  assert.deepStrictEqual(h.calls.watchdogClears, [], 'focusout on matching DOM leaves confirm watchdogs alone');
}

// ---------------------------------------------------------------------------
// 3) Locked row: reconcile never adopts or runs the transaction.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.setDomText(['locked dom']);
  const seg = { key: 'locked-row', locked: true, tgt: 'server', _localEditSeq: 0, _confirmSettling: true };
  h.setCurrentSeg(seg);
  assert.strictEqual(h.input.reconcile(seg), false, 'locked rows are never reconciled');
  h.listeners.focusout({ target: editorRoot });
  assert.strictEqual(seg.tgt, 'server', 'locked row text untouched');
  assert.strictEqual(seg._dirty, undefined, 'locked row not dirtied');
  assert.ok('_confirmSettling' in seg, 'locked row pending-confirm flag untouched');
  assert.deepStrictEqual(h.calls.drafts, [], 'locked row schedules no draft');
  assert.deepStrictEqual(h.calls.watchdogClears, [], 'locked row does not clear the confirm watchdog');
}

// ---------------------------------------------------------------------------
// 4) E385 cross-document ownership: the old document's mounted DOM (same dense
//    rowId) must not reconcile into the new document's model or touch its
//    confirm/draft bookkeeping.
// ---------------------------------------------------------------------------
{
  let generation = 8;
  const pane = { dataset: { editorDocumentGeneration: '7' } };
  const querySelector = (sel) => (sel === '#codePane' ? pane : null);
  // Build a generation-aware instance with its own document/deps.
  const context2 = {
    window: {}, console, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout,
    requestAnimationFrame: (cb) => { cb(); return 1; },
  };
  context2.window = context2;
  vm.createContext(context2);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-input.js'), 'utf8'),
    context2, { filename: 'editor-input.js' });
  const listeners2 = {};
  const calls2 = { drafts: [], watchdogClears: [], pendingDeletes: [] };
  const statusNote2 = { textContent: '' };
  const targetState2 = { textContent: '' };
  const editorKey2 = { textContent: 'dense-42' };
  const targetRows = [{ textContent: 'old document DOM' }];
  const input2 = context2.window.SerapiEditorInput.create({
    document: {
      body: { classList: { remove() {} } },
      addEventListener(type, cb) { listeners2[type] = cb; },
      querySelector,
      getSelection: () => null,
    },
    state: { current: 0, currentLine: 0 },
    $: (selector) => (selector === '#editorKey' ? editorKey2
      : (selector === '#statusNote' ? statusNote2
        : (selector === '#targetState' ? targetState2 : { textContent: '' }))),
    targetElementOf: () => null,
    targetEditorLines: () => targetRows,
    normalizeTargetEditorDom() {},
    buildTargetTokensFromDom: () => [{ t: 'text', v: 'old document DOM' }],
    canonicalizeTagTokens: (tokens) => tokens,
    tokensToRuns: (tokens) => [tokens],
    cleanTargetLines: () => ['old document DOM'],
    syncTargetEditorLayout() {},
    stabilizeCaretViewport() {},
    applyLimitSnapshot() {},
    computeLimitSnapshot: () => ({}),
    schedulePunctuationView() {},
    scheduleTermHighlights() {},
    saveDraftSoon() { calls2.drafts.push(1); },
    scheduleLiveQaLint() {},
    clearQaFocus() {},
    deletePendingRowStatus(key) { calls2.pendingDeletes.push(key); },
    clearConfirmWatchdog(key) { calls2.watchdogClears.push(key); },
    getCurrentSegment: () => seg2,
    isEditorRendering: () => false,
    perfOn: false, perfAdd() {},
    getDocumentGeneration: () => generation,
  });
  const seg2 = { key: 'dense-42', locked: false, tgt: 'new doc server', _localEditSeq: 0, _confirmSettling: true };
  pane.dataset.editorDocumentGeneration = '7';
  assert.strictEqual(input2.reconcile(seg2), false, 'old-document DOM never reconciles into the new document model');
  listeners2.focusout({ target: editorRoot });
  assert.strictEqual(seg2.tgt, 'new doc server', 'new document model text untouched');
  assert.strictEqual(seg2._dirty, undefined, 'new document model not falsely dirtied');
  assert.strictEqual(seg2._localEditSeq, 0);
  assert.ok('_confirmSettling' in seg2, 'new document pending-confirm flag untouched');
  assert.deepStrictEqual(calls2.drafts, [], 'no draft scheduled from old-document DOM');
  assert.deepStrictEqual(calls2.watchdogClears, [], 'no confirm watchdog cleared from old-document DOM');
  assert.strictEqual(statusNote2.textContent, '', 'status text untouched for old-document DOM');

  // Same generation handed over to the new document: DOM becomes owned again
  // and a real difference reconciles through the transaction path.
  pane.dataset.editorDocumentGeneration = '8';
  assert.strictEqual(input2.reconcile(seg2), true, 'same-generation DOM reconciles after the new document renders');
  assert.strictEqual(seg2.tgt, 'old document DOM');
  assert.strictEqual(seg2._dirty, true);
  assert.strictEqual(calls2.drafts.length, 1, 'the adopted same-generation edit schedules one draft');
  assert.deepStrictEqual(calls2.watchdogClears, ['dense-42']);
  assert.deepStrictEqual(calls2.pendingDeletes, ['dense-42']);
  assert.ok(!('_confirmSettling' in seg2), 'the adopted edit clears the stale pending-confirm flag');
}

console.log('AUDIT_EDITOR_RECONCILE_TEST: PASS');
