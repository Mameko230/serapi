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
const editorKeyEl = { textContent: '' };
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
const listeners = {};
let focusoutSeg = null;
const renderingFlag = { value: false };
const inputDeps = {
  document: {
    body: { classList: { remove() { touched.push('class'); } } },
    addEventListener(type, cb) { listeners[type] = cb; },
  },
  state: { current: 0, currentLine: 0 },
  $: (selector) => (selector === '#editorKey' ? editorKeyEl : { textContent: '' }),
  targetElementOf: (t) => (t && t.isEditor ? t : null),
  targetEditorLines: () => targetRows,
  // E293: pill-aware clean text — in the app this skips tag badge text; the
  // synthetic rows have no pills, so it mirrors textContent.
  cleanTargetLines: () => targetRows.map((el) => String(el.textContent || "")),
  normalizeTargetEditorDom() { touched.push('normalize'); },
  buildTargetTokensFromDom: () => [{ t: 'text', v: 'synthetic draft text' }],
  canonicalizeTagTokens: (t) => t,
  // Audit (editor-state-auditor): handle() now writes the per-line wrapped run
  // shape all other editor writers produce. Single-line synthetic data maps to
  // one line; real RowCore.tokensToRuns is exercised in test_audit_editor_runs.js.
  tokensToRuns: (tokens) => [tokens],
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
  // E290: focusout reconcile needs the current segment from the app side.
  getCurrentSegment: () => focusoutSeg,
  // E291/E292: renderEditor rebuilds the pane under focus; the teardown focusout
  // must not reconcile a half-removed DOM back over the fresh model.
  isEditorRendering: () => renderingFlag.value,
};
const V = context.window.SerapiEditorInput.create(inputDeps);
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
assert.deepStrictEqual(seg.tgtRuns, [[{ t: 'text', v: 'synthetic draft text' }]]);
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

// E284：IME 组合状态机。仅目标编辑器内的 compositionstart 置位；
// compositionend（任意来源）复位。applyRemoteSegment/周期补丁/detail 合并
// 据此推迟重绘，避免销毁合成文字并把光标 clamp 到行尾。
assert.strictEqual(typeof V.isComposing, 'function');
assert.strictEqual(V.isComposing(), false, 'initial state is not composing');
listeners.compositionstart({ target: { isEditor: false } });
assert.strictEqual(V.isComposing(), false, 'composition outside the target editor is ignored');
listeners.compositionstart({ target: { isEditor: true } });
assert.strictEqual(V.isComposing(), true, 'composition inside the target editor sets the flag');
listeners.compositionend({ target: { isEditor: false } });
assert.strictEqual(V.isComposing(), false, 'compositionend clears the flag');
// E284 真机路径：contenteditable 根获得焦点时 targetElementOf 只认 .target-text，
// compositionstart 的 target 是 .b-target-editor 根；必须按编辑器范围判定。
const compositionRoot = { closest: (sel) => (sel === '.b-target-editor' ? {} : null) };
listeners.compositionstart({ target: compositionRoot });
assert.strictEqual(V.isComposing(), true, 'compositionstart on the contenteditable root arms the IME guard');
listeners.compositionend({ target: compositionRoot });
assert.strictEqual(V.isComposing(), false, 'compositionend on the root clears the guard');

// E306: Chrome sends the final composition input with isComposing=true before
// compositionend. The committed DOM text must be reconciled before any model
// authoritative edit can rebuild other lines from a stale model.
assert.strictEqual(typeof V.commit, 'function', 'editor-input exposes a DOM→model commit for structural edits');
targetRows[0].textContent = 'synthetic draft text';
focusoutSeg = { locked: false, key: 'row-ime', tgt: 'synthetic draft text', _localEditSeq: 0 };
const draftsBeforeCommit = calls.drafts.length;
listeners.compositionstart({ target: compositionRoot });
targetRows[0].textContent = 'synthetic draft textx';
listeners.compositionend({ target: compositionRoot });
assert.strictEqual(focusoutSeg.tgt, 'synthetic draft textx', 'compositionend adopts the committed DOM text');
assert.deepStrictEqual(focusoutSeg.tgtLines, ['synthetic draft textx']);
assert.strictEqual(focusoutSeg._dirty, true);
assert.strictEqual(focusoutSeg._userEdited, true);
assert.strictEqual(focusoutSeg._localEditSeq, 1);
assert.strictEqual(calls.drafts.length, draftsBeforeCommit + 1, 'compositionend schedules a draft save');
assert.strictEqual(V.isComposing(), false);
// An aborted/empty composition must not dirty the row.
focusoutSeg = { locked: false, key: 'row-ime-empty', tgt: 'abc', _localEditSeq: 0 };
targetRows[0].textContent = 'abc';
listeners.compositionstart({ target: compositionRoot });
listeners.compositionend({ target: compositionRoot });
assert.strictEqual(focusoutSeg.tgt, 'abc');
assert.strictEqual(focusoutSeg._dirty, undefined, 'empty composition does not mark the row dirty');
assert.strictEqual(focusoutSeg._localEditSeq, 0);
// DOM from another segment must not be committed into the current model.
focusoutSeg = { locked: false, key: 'row-ime-other', tgt: 'abc', _localEditSeq: 0 };
targetRows[0].textContent = 'foreign-dom';
editorKeyEl.textContent = 'other-key';
assert.strictEqual(V.commit(focusoutSeg), false,
  'commit refuses when the rendered editor key belongs to another segment');
editorKeyEl.textContent = 'row-ime-other';
assert.strictEqual(V.commit(focusoutSeg), true, 'commit adopts the current segment DOM');
assert.strictEqual(focusoutSeg.tgt, 'foreign-dom');
editorKeyEl.textContent = '';

// E290：reconcile（切走前收编 DOM 未同步文本，含 IME preedit）。
assert.strictEqual(typeof V.reconcile, 'function');
// DOM 与 model 一致：不动、不置脏。
targetRows[0].textContent = 'synthetic draft text';
const segR = { locked: false, key: 'row-r', tgt: 'synthetic draft text', _localEditSeq: 0 };
assert.strictEqual(V.reconcile(segR), false, '一致的 DOM/model 不收编');
assert.strictEqual(segR._dirty, undefined);
// DOM 有 model 没有的文本（preedit 场景）：收编进 model 并置脏，
// 让 selectSegment 的草稿冲刷与所有编辑保护门接管。
targetRows[0].textContent = 'synthetic draft textceshi';
assert.strictEqual(V.reconcile(segR), true, '不一致必须收编');
assert.strictEqual(segR.tgt, 'synthetic draft textceshi');
assert.deepStrictEqual(segR.tgtLines, ['synthetic draft textceshi']);
assert.strictEqual(segR._dirty, true);
assert.strictEqual(segR._userEdited, true);
assert.strictEqual(segR._localEditSeq, 1);
// 锁定段不收编。
targetRows[0].textContent = 'locked preedit';
assert.strictEqual(V.reconcile({ locked: true, tgt: 'x' }), false, '锁定段不收编');

// E290：focusout 捕获阶段立即收编——浏览器在 focusout 之后、click 之前丢弃
// 组合，selectSegment 的 reconcile 来不及，失焦瞬间是最后的收编时机。
// 真实 DOM 里行 div 不可聚焦，打字焦点在 contenteditable 根（.b-target-editor）
// 上，focusout 的 event.target 就是根——门必须按"是否在编辑器内"判断，
// 只看 .target-text 会把正常失焦全挡掉（CDP 探针实测 preedit 仍丢）。
targetRows[0].textContent = 'abcceshi';
focusoutSeg = { locked: false, key: 'row-f', tgt: 'abc', _localEditSeq: 0 };
const editorRoot = { closest: (sel) => (sel === '.b-target-editor' ? {} : null) };
listeners.focusout({ target: editorRoot });
assert.strictEqual(focusoutSeg.tgt, 'abcceshi', 'focusout 时必须收编 preedit（根失焦路径）');
assert.strictEqual(focusoutSeg._dirty, true);
// 编辑器外的 focusout 不触发收编。
focusoutSeg = { locked: false, key: 'row-g', tgt: 'abc', _localEditSeq: 0 };
listeners.focusout({ target: { closest: () => null } });
assert.strictEqual(focusoutSeg.tgt, 'abc', '编辑器外 focusout 不收编');
// 行内可聚焦子元素失焦（未来出现 tabindex 控件时）同样命中。
focusoutSeg = { locked: false, key: 'row-h', tgt: 'abc', _localEditSeq: 0 };
targetRows[0].textContent = 'abcxyz';
const lineChild = { closest: (sel) => (sel === '.b-target-editor' || sel === '.target-text' ? {} : null) };
listeners.focusout({ target: lineChild });
assert.strictEqual(focusoutSeg.tgt, 'abcxyz', '编辑器内任意元素失焦都收编');

// E291/E292：renderEditor 重建 DOM 移除聚焦行会同步触发 focusout；此刻
// DOM 半拆除，收编会把 merge/deleteRange 刚写完的模型覆盖回旧行结构
// （dev CDP 插桩实测 model 被顶回旧行数）。渲染中必须跳过这次合成失焦。
targetRows[0].textContent = 'stale-dom-text';
focusoutSeg = { locked: false, key: 'row-i', tgt: 'fresh-model', _localEditSeq: 0 };
renderingFlag.value = true;
listeners.focusout({ target: editorRoot });
assert.strictEqual(focusoutSeg.tgt, 'fresh-model', '渲染期间的合成 focusout 不得收编（防模型被旧 DOM 顶回）');
assert.strictEqual(focusoutSeg._dirty, undefined, '渲染期间 focusout 不得置脏');
renderingFlag.value = false;
// 渲染结束后正常失焦仍收编（E290 行为不变）。
listeners.focusout({ target: editorRoot });
assert.strictEqual(focusoutSeg.tgt, 'stale-dom-text', '渲染结束后失焦恢复收编');

// E385 regression: before the first render of the new document, the old
// document's DOM is still mounted and dense rowIds can have the same key.
// Document generation ownership must reject reconcile/commit even when the
// visible #editorKey happens to match.
let ownedGeneration = 7;
const ownedPane = { dataset: { editorDocumentGeneration: '7' } };
inputDeps.getDocumentGeneration = () => ownedGeneration;
inputDeps.document.querySelector = (sel) => (sel === '#codePane' ? ownedPane : null);
const ownedInput = context.window.SerapiEditorInput.create(inputDeps);
const ownedSeg = { locked: false, key: 'dense-42', tgt: 'new-doc-server', _localEditSeq: 0 };
editorKeyEl.textContent = 'dense-42';
targetRows[0].textContent = 'old-doc-dom';
ownedGeneration = 8;
assert.strictEqual(ownedInput.reconcile(ownedSeg), false, 'old-generation DOM must not reconcile into new document model');
assert.strictEqual(ownedInput.commit(ownedSeg), false, 'old-generation DOM must not commit into new document model');
assert.strictEqual(ownedSeg.tgt, 'new-doc-server');
assert.strictEqual(ownedSeg._dirty, undefined);
ownedPane.dataset.editorDocumentGeneration = '8';
assert.strictEqual(ownedInput.reconcile(ownedSeg), true, 'same-generation DOM still reconciles on row switch');
assert.strictEqual(ownedSeg.tgt, 'old-doc-dom');
assert.strictEqual(ownedSeg._dirty, true);
console.log('EDITOR_INPUT_TEST: PASS');
