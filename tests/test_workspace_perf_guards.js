// Whole-app performance guards for document switch and preview context.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const SYNC = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
const EDITOR = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8');
const FILTER = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'filter-run.js'), 'utf8');

// A document switch must keep the old virtual window alive until the new
// snapshot is installed. Disabling it early lets an interim renderSegmentList
// fall back to the full 3618-row HTML path during the swap.
(function virtualSwitchGuard() {
  const applyAt = SYNC.indexOf('applySnapshot(normalized.result, { documentChanged: docChanged });');
  const disableAt = SYNC.indexOf('setVirtualRowsEnabled(false);');
  assert.ok(applyAt > 0 && disableAt > applyAt, 'virtual rows stay enabled until replacement snapshot install');
  const earlyBlock = SYNC.slice(SYNC.indexOf('if (docChanged) {'), applyAt);
  assert.ok(earlyBlock.length > 0 && !earlyBlock.includes('setVirtualRowsEnabled(false)'));
  assert.ok(earlyBlock.includes('setVirtualDocumentUrl("")'),
    'document identity is still invalidated while the swap is in flight');
  const after = SYNC.slice(disableAt);
  assert.ok(after.includes('setVirtualTotal(0)'), 'new-document virtual total is reset only after swap');
  // E333: a no-memory fallback selects row 1 without selectSegment, so the
  // document swap itself must clear the old deep viewport before any scaffold
  // render and refresh progress metadata for the new file.
  const resetAt = SYNC.indexOf('resetSegmentListForDocumentChange();', applyAt);
  const scaffoldAt = SYNC.indexOf('ensureVirtualScaffold();', applyAt);
  assert.ok(resetAt > applyAt && resetAt < scaffoldAt,
    'document swap resets list scroll/anchor before building/rendering the new scaffold');
  assert.ok(SYNC.includes('refreshPageMeta()'), 'document swap refreshes progress metadata for the new document');
  assert.ok(SYNC.includes('if (!docChanged) window.SerapiLocalEditState.restore(getSegments(), localEditStates);'),
    'previous-document dirty edits are never restored onto same-numbered rows after a document switch');
  assert.ok(SYNC.includes('if (!getVirtualDocumentUrl() || getVirtualDocumentUrl() !== getCurrentDocumentUrl()) return Promise.resolve(false);'),
    'virtual loads are gated while the next document snapshot is still being fetched');
})();

(function filterPreflightGuard() {
  assert.ok(FILTER.includes('const preflightSeq = Number(runState.seq || 0) + 1;')
    && FILTER.includes('const preflightCurrent = () => Number(runState.seq) === preflightSeq;')
    && FILTER.includes('if (!preflightCurrent()) return false;'),
    'filter preflight awaits cannot revive a superseded run state');
  assert.ok(FILTER.includes('ctx.segments[no - 1] = Object.assign({}, row);'),
    'live rows are copies, not aliases of the cached saved corpus');
})();

// applyPreviewContext must be O(rows + segments), not rows × segments, and must
// keep only the compact fields the workspace reads.
(function previewContextGuard() {
  const start = APP.indexOf('function applyPreviewContext(rows, sourceMeta) {');
  const end = APP.indexOf('const contextGate', start);
  assert.ok(start > 0 && end > start);
  const source = APP.slice(start, end);
  assert.ok(source.includes('segmentByNo = new Map()') && !source.includes('segments.find('),
    'preview context uses a rowNo map instead of a per-row linear find');
  assert.ok(source.includes('previewRows[rowNo] = {') && !source.includes('previewRows[rowNo] = row'));

  const segments = Array.from({ length: 80 }, (_, i) => ({
    no: i + 1, key: 'k' + (i + 1), maxLen: 0, speaker: '', previewTextLines: [],
  }));
  segments.find = () => { throw new Error('O(N^2) segments.find must not be called'); };
  const previewRows = {};
  let infoCalls = 0;
  let contextCalls = 0;
  const context = {
    segments, previewRows, state: { current: 0 }, Number, Array, Map, console,
    engineSync: { getDocumentGeneration: () => 7 },
    renderSegmentInfoExtras: () => { infoCalls += 1; },
    renderContext: () => { contextCalls += 1; },
  };
  vm.createContext(context);
  vm.runInContext(source + '\ncontextApply = applyPreviewContext;', context);
  const rows = Array.from({ length: 80 }, (_, i) => ({
    rowNo: i + 1, maxLen: i === 0 ? 40 : 0, speaker: 'speaker-' + i,
    previewTextLines: [{ label: '字数上限', value: String(i) }],
    extras: [{ label: 'speaker', value: 'not-retained' }], src: 'do-not-retain', tgt: 'do-not-retain',
  }));
  rows.push({ rowNo: 999, maxLen: 1 }, { rowNo: 'bad', maxLen: 2 }, null);
  context.contextApply(rows);
  assert.strictEqual(infoCalls, 1);
  assert.strictEqual(contextCalls, 1);
  assert.strictEqual(Object.keys(previewRows).length, 80);
  assert.strictEqual(previewRows[1].maxLen, 40);
  assert.strictEqual(previewRows[1].speaker, undefined, 'speaker is applied to seg, not retained twice');
  assert.strictEqual(previewRows[1].extras, undefined, 'preview extras are not retained');
  assert.strictEqual(previewRows[1].src, undefined);
  assert.strictEqual(previewRows[1].tgt, undefined);
  assert.strictEqual(segments[0].maxLen, 40);
  assert.strictEqual(segments[0].speaker, 'speaker-0');
  assert.strictEqual(segments[0].previewTextLines.length, 1);
  assert.strictEqual(segments[2].maxLen, 0, 'falsy maxLen leaves the existing value untouched');
  assert.strictEqual(context.contextApply([{ rowNo: 1, maxLen: 999 }], { token: '6:1' }), false,
    'a preview push from an old document generation is rejected');
  assert.strictEqual(previewRows[1].maxLen, 40, 'stale preview push does not mutate current rows');
  assert.strictEqual(context.contextApply([{ rowNo: 1, maxLen: 41 }], { token: '7:1' }), undefined);
  assert.strictEqual(previewRows[1].maxLen, 41, 'current-generation preview push still applies');
})();

// Target-line geometry must read natural heights in one batch, then write all
// heights. A per-row read→write loop forced a synchronous layout for every line.
(function editorLayoutGuard() {
  const start = EDITOR.indexOf('function syncTargetEditorLayout() {');
  const end = EDITOR.indexOf('function renderVirtualEditor', start);
  assert.ok(start > 0 && end > start);
  const block = EDITOR.slice(start, end);
  const readPos = block.indexOf('const lineHeights = lines.map');
  const writePos = block.indexOf('.style.height = heights[index]');
  assert.ok(readPos > 0 && writePos > readPos, 'all natural line heights are read before shared-height writes');
  assert.ok(block.includes('const rowHeights = rows.map'), 'both row and target-line heights are batched');
})();

console.log('WORKSPACE_PERF_GUARDS_TEST: PASS');
