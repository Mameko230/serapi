// Per-document last-segment memory: record, restore, fallbacks and gating.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Number, String, Object, Array, Math, Date, Promise,
  setTimeout: () => 0, clearTimeout: () => {},
};
context.window = context;
const rafQueue = [];
context.requestAnimationFrame = (callback) => { rafQueue.push(callback); return rafQueue.length; };
function flushRaf() {
  while (rafQueue.length) {
    const callback = rafQueue.shift();
    callback();
  }
}
vm.createContext(context);
const segmentSelectSource = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8');
vm.runInContext(segmentSelectSource, context);

const STORE_KEY = 'serapi:lastSegmentByDocument';
const REMEMBER_KEY = 'serapi:rememberLastDocument';
const DOC_URL = 'https://example.test/doc/1';

function makeSegment(no, overrides) {
  return Object.assign({
    no, key: 'k' + no, src: '', tgt: '', tgtLines: [''],
    _virtual: false, _loading: false, _detailLoaded: false, _detailLoading: false,
    locked: false,
  }, overrides || {});
}

function makeHarness(options) {
  const opts = options || {};
  const segments = opts.segments || [makeSegment(1), makeSegment(2), makeSegment(3)];
  const state = { current: 0, currentLine: 0, selectedHit: 0, selectedHitKey: '' };
  const data = new Map();
  const storage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
  if (opts.remember === false) storage.setItem(REMEMBER_KEY, '0');
  if (opts.memory) storage.setItem(STORE_KEY, JSON.stringify(opts.memory));
  let filterActive = !!opts.filterActive;
  let filterHits = opts.filterHits || [];
  let docUrl = opts.docUrl || DOC_URL;
  let total = opts.total === undefined ? segments.length : opts.total;
  let switching = !!opts.switching;
  let generation = opts.generation || 0;
  const calls = [];
  const noop = () => {};
  const loadVirtualBlock = async (no, background) => {
    calls.push(['loadVirtualBlock', Number(no), !!background]);
    if (typeof opts.loadVirtualBlock === 'function') return opts.loadVirtualBlock(segments, no, background);
    return false;
  };
  const preloadRememberedBlock = async (no, key) => {
    calls.push(['preload', Number(no), String(key || '')]);
    if (typeof opts.preloadRememberedBlock === 'function') return opts.preloadRememberedBlock(segments, no, key);
    return false;
  };
  const listenerMap = new Map();
  const body = { id: 'body' };
  const document = {
    activeElement: body,
    body,
    addEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      list.push(handler);
      listenerMap.set(type, list);
    },
    removeEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      const index = list.indexOf(handler);
      if (index >= 0) list.splice(index, 1);
    },
    fire(type, event) {
      for (const handler of (listenerMap.get(type) || []).slice()) handler(event || { type });
    },
  };
  const api = context.window.SerapiSegmentSelect.create({
    window: context.window, document,
    storage, $: () => ({ textContent: '' }), state, PERF_ON: false, perfAdd: noop,
    statusAuthority: {}, statusVerifyTimers: new Map(), statusVerifyInFlight: new Set(),
    statusDowngradeAllowed: new Set(), statusRank: () => 0, noteFilterStatusChange: noop,
    renderSegmentList: () => calls.push('renderList'), targetStateText: () => '',
    statusLabel: () => '', canUseFreshStatuses: () => false, legacySyncRowStatuses: noop,
    editorInput: { reconcile: noop }, saveDraftNow: noop, rowSwitch: { begin: noop },
    clearQaFocusHighlight: noop, resetHitsRenderSignature: noop,
    focusTargetLine: (line, atStart) => calls.push(['focus', line, atStart]),
    loadHitsForSegment: () => Promise.resolve(), renderEditor: (seg) => calls.push(['render', seg.no]),
    renderQA: noop, scheduleLiveQaLint: noop, scheduleAmbientWork: noop,
    scheduleSegmentListRender: noop, scrollSegmentListTo: noop, updateSegReturn: noop,
    ensureSegmentVisible: noop, loadSegmentDetail: (index) => calls.push(['detail', index]),
    loadContextForSegment: noop, scheduleSimilarRefresh: noop, clearPaneSelections: noop,
    getSegments: () => segments,
    getSegLoadMoreInFlight: () => false, getDetailSyncInFlight: () => false,
    setDetailSyncInFlight: noop, getDetailSyncTimer: () => 0, setDetailSyncTimer: noop,
    getFilterIsActive: () => filterActive, getFilterHits: () => filterHits,
    getDocumentRowTotal: () => total,
    getCurrentDocumentUrl: () => docUrl, loadVirtualBlock, preloadRememberedBlock,
    isDocumentSwitching: () => switching,
    getDocumentGeneration: () => generation,
    getFreshStatusAvailable: () => false, setFreshStatusAvailable: noop,
    getHits: () => [], setHits: noop, getHitsAutoRefreshTimer: () => 0,
    setHitsAutoRefreshTimer: noop, getHitsLoading: () => false, setHitsLoading: noop,
    getHitsLoadingKey: () => '', setHitsLoadingKey: noop, getJumpBusy: () => false,
    getJumpLockTarget: () => 0, setJumpLockTarget: noop, getJumpLockUntil: () => 0,
    setJumpLockUntil: noop, getQaFocus: () => null, setQaFocus: noop,
    getQaIssues: () => [], setQaIssues: noop, getSimilarDetailOpen: () => false,
    setSimilarDetailOpen: noop, getStatusRefreshSeq: () => 0, setStatusRefreshSeq: noop,
    getStatusSyncInFlight: () => false, setStatusSyncInFlight: noop,
    getStatusSyncTimer: () => 0, setStatusSyncTimer: noop, getWorkspaceSource: () => 'engine-listRows',
  });
  return {
    api, segments, state, storage, calls, document,
    setFilter(value, hits) { filterActive = !!value; filterHits = hits || []; },
    setDocUrl(value) { docUrl = String(value || ''); },
    setTotal(value) { total = Number(value); },
    setSwitching(value) { switching = !!value; },
    setGeneration(value) { generation = Number(value) || 0; },
    memory() {
      const raw = storage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    },
  };
}

async function main() {
  {
    const h = makeHarness();
    h.api.selectSegment(2);
    assert.deepStrictEqual(h.memory()[DOC_URL], { no: 2, key: 'k2' },
      'selecting a row records its document-scoped row number and stable key');
    assert.ok(!h.segments[1]._focusOnRender, 'ordinary selection must not auto-focus the editor');
    h.state.current = 0;
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'a visible remembered row is restored');
    assert.strictEqual(h.state.current, 1);
    assert.strictEqual(h.segments[1]._focusOnRender, true,
      'restoring a remembered row requests first-line editor focus');
    assert.strictEqual(h.state.currentLine, 0);
  }

  {
    const h = makeHarness();
    h.api.selectSegment(2);
    h.setDocUrl('https://example.test/doc/2');
    h.state.current = 0;
    h.api.selectSegment(3);
    const memory = h.memory();
    assert.deepStrictEqual(memory[DOC_URL], { no: 2, key: 'k2' });
    assert.deepStrictEqual(memory['https://example.test/doc/2'], { no: 3, key: 'k3' },
      'row memory is kept separately for each document');
    h.setDocUrl(DOC_URL);
    h.state.current = 0;
    await h.api.restoreRememberedRow();
    assert.strictEqual(h.state.current, 1, 'restoring one document uses its own row');
  }

  {
    const h = makeHarness({ memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } } });
    h.segments[1].locked = true;
    h.api.selectSegment(2);
    h.state.current = 0;
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    assert.strictEqual(h.segments[1]._focusOnRender, false,
      'locked restored rows are selected without auto-focusing the editor');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
      filterActive: true, filterHits: [3],
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    assert.strictEqual(h.state.current, 2, 'a filtered-out remembered row falls back to the first visible row');
    assert.ok(!h.segments[2]._focusOnRender, 'fallback does not auto-focus');
    assert.deepStrictEqual(h.memory()['https://example.test/doc/1'], { no: 2, key: 'k2' },
      'filter fallback preserves the remembered row');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'old-key' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), false,
      'an identity mismatch is not restored');
    assert.strictEqual(h.memory(), null,
      'an identity mismatch clears the permanently invalid row memory');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), false);
    assert.strictEqual(h.memory(), null,
      'an out-of-range row memory is cleared');
  }

  {
    const h = makeHarness({
      segments: [makeSegment(1)], total: 1,
      memory: { 'https://example.test/doc/1': { no: 3, key: 'k3' } },
    });
    const realSetTimeout = context.setTimeout;
    const realClearTimeout = context.clearTimeout;
    const timers = [];
    context.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    context.clearTimeout = () => {};
    try {
      assert.strictEqual(await h.api.restoreRememberedRow({ totalAuthoritative: false }), false,
        'a provisional total must not restore a deep remembered row yet');
      assert.deepStrictEqual(h.memory()['https://example.test/doc/1'], { no: 3, key: 'k3' },
        'a provisional total must not delete the remembered deep row');
      h.segments.push(makeSegment(2), makeSegment(3));
      h.setTotal(3);
      const retry = timers.find((timer) => timer.ms === 150);
      assert.ok(retry, 'a provisional restore keeps a retry scheduled');
      retry.fn();
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(h.state.current, 2,
        'the remembered row restores once the full row scaffold arrives');
      assert.strictEqual(h.segments[2]._focusOnRender, true);
    } finally {
      context.setTimeout = realSetTimeout;
      context.clearTimeout = realClearTimeout;
    }
  }

  {
    // E385: reopening a document whose first listRows window only holds rows
    // 1..100 must fetch the remembered block before selection, not queue a
    // pending retry after painting the first window.
    let h = null;
    h = makeHarness({
      segments: [makeSegment(1)], total: 1,
      memory: { 'https://example.test/doc/1': { no: 3, key: 'k3' } },
      preloadRememberedBlock: (segments, no, key) => {
        assert.strictEqual(Number(no), 3);
        assert.strictEqual(String(key), 'k3');
        segments.push(makeSegment(2), makeSegment(3));
        h.setTotal(3);
        return true;
      },
    });
    assert.strictEqual(await h.api.restoreRememberedRow({ totalAuthoritative: false }), true,
      'a provisional first window prefetches the remembered block and restores immediately');
    assert.strictEqual(h.state.current, 2, 'the remembered row becomes current before any fallback');
    assert.strictEqual(h.segments[2]._focusOnRender, true);
    const preloadAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'preload' && call[1] === 3);
    const renderAt = h.calls.findIndex((call) => Array.isArray(call) && call[0] === 'render' && call[1] === 3);
    assert.ok(preloadAt >= 0 && renderAt > preloadAt,
      'the target block is prefetched before the remembered row renders');
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), true,
      'a deep remembered row starts its block preload at boot');
    assert.deepStrictEqual(h.calls.find((call) => call[0] === 'preload'), ['preload', 99, 'k99']);
  }

  {
    const h = makeHarness({
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), false,
      'an already loaded remembered row skips the boot preload');
    assert.ok(!h.calls.some((call) => call[0] === 'preload'));
  }

  {
    const h = makeHarness({
      segments: [makeSegment(1, { key: null, _virtual: true, _loading: true }), makeSegment(2)],
      memory: { 'https://example.test/doc/1': { no: 1, key: 'k1' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), true);
    assert.deepStrictEqual(h.calls.find((call) => call[0] === 'preload'), ['preload', 1, 'k1']);
  }

  {
    const h = makeHarness({
      remember: false,
      memory: { 'https://example.test/doc/1': { no: 99, key: 'k99' } },
      preloadRememberedBlock: () => true,
    });
    assert.strictEqual(await h.api.preloadRememberedRowForBoot(), false,
      'the remember-last-document switch disables the boot preload');
    assert.ok(!h.calls.some((call) => call[0] === 'preload'));
  }

  {
    const h = makeHarness({ switching: true });
    assert.strictEqual(h.api.selectSegment(2), false,
      'selection is ignored while a document switch transaction is active');
    assert.strictEqual(h.state.current, 0);
    assert.strictEqual(h.memory(), null);
    h.setSwitching(false);
    h.api.selectSegment(2);
    assert.strictEqual(h.state.current, 1,
      'selection works after the document switch transaction ends');
  }

  {
    const h = makeHarness({
      switching: true,
      memory: { 'https://example.test/doc/1': { no: 2, key: 'k2' } },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'the internal restore path remains allowed inside the transaction');
    assert.strictEqual(h.state.current, 1);
  }

  {
    const h = makeHarness({ remember: false });
    h.api.selectSegment(2);
    assert.strictEqual(h.memory(), null, 'disabled remember-last-document stops row writes');
    assert.strictEqual(await h.api.restoreRememberedRow(), false,
      'disabled remember-last-document prevents row restoration');
    h.storage.setItem(REMEMBER_KEY, '1');
    h.api.selectSegment(2);
    assert.ok(h.memory(), 're-enabling starts recording again');
    h.api.clearRememberedRows();
    assert.strictEqual(h.memory(), null, 'clearRememberedRows removes the row memory map');
  }

  {
    const virtual = makeSegment(1, { key: null, _virtual: true, _loading: true });
    const h = makeHarness({
      segments: [virtual, makeSegment(2)],
      memory: { 'https://example.test/doc/1': { no: 1, key: 'k1' } },
      loadVirtualBlock: (segments, no) => {
        if (no === 1) segments[0] = makeSegment(1);
        return true;
      },
    });
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'an unloaded virtual row is loaded before identity verification');
    assert.deepStrictEqual(h.calls.find((call) => Array.isArray(call) && call[0] === 'loadVirtualBlock'),
      ['loadVirtualBlock', 1, true]);
    assert.strictEqual(h.state.current, 0);
    assert.strictEqual(h.segments[0]._focusOnRender, true);
  }

  // E386: auto-advance focus recovery must not fight a deliberate source
  // selection, but must still recover focus lost to a late app repaint.
  {
    rafQueue.length = 0;
    const h = makeHarness();
    h.document.activeElement = h.document.body;
    h.api.selectSegment(2, 'auto-advance');
    h.calls.length = 0;
    h.document.fire('pointerdown', { target: {} });
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(!h.calls.some((call) => Array.isArray(call) && call[0] === 'focus'),
      'a pointerdown-driven focus loss (selecting source) must not be overridden by target refocus');
    h.calls.length = 0;
    h.document.fire('focusout', {});
    flushRaf();
    assert.ok(h.calls.some((call) => Array.isArray(call) && call[0] === 'focus' && call[1] === 0 && call[2] === true),
      'a repaint-only focus loss still recovers the auto-advanced target line');
  }

  const homeView = fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', 'home-view.js'), 'utf8');
  assert.ok(/function writeRememberLastDocument[\s\S]*?if \(!enabled\) \{[\s\S]*?clearSegmentMemory/.test(homeView),
    'disabling remember-last-document clears row memory');
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const bootGlue = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'boot-glue.js'), 'utf8');
  const engineSync = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
  const virtualBlock = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'virtual-block.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
  const targetCaret = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-caret.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'index.html'), 'utf8');
  assert.ok(html.includes('记住上次打开的文档及所在段'),
    'the remember-last-document control describes that it also remembers the row');
  const segSelectAt = app.indexOf('const segSelect = window.SerapiSegmentSelect.create({');
  const segSelectBlock = segSelectAt >= 0
    ? app.slice(segSelectAt, app.indexOf('const tagProfileUi = window.SerapiTagProfileUi.create({', segSelectAt))
    : '';
  const engineSyncAt = app.indexOf('const engineSync = window.SerapiEngineSync.create({');
  const engineSyncBlock = engineSyncAt >= 0
    ? app.slice(engineSyncAt, app.indexOf('const segSelect = window.SerapiSegmentSelect.create({', engineSyncAt))
    : '';
  assert.ok(segSelectBlock.includes('isDocumentSwitching: () => engineSync.isDocumentSwitching()')
    && segSelectBlock.includes('getDocumentGeneration: () => engineSync.getDocumentGeneration()')
    && app.includes('function restoreRememberedRowForDocument(options) { return segSelect.restoreRememberedRow(options); }')
    && app.includes('function hasPendingRememberedRowRestoreForDocument() { return segSelect.hasPendingRestore(); }')
    && engineSyncBlock.includes('hasPendingRememberedRowRestore: hasPendingRememberedRowRestoreForDocument')
    && bootGlue.includes('restoreRememberedRow({ totalAuthoritative: false })')
    && bootGlue.includes('if (!restoredRememberedRow) loadSegmentDetail(state.current)')
    && engineSync.includes('restoreRememberedRow({')
    && engineSync.includes('totalAuthoritative: expectedTotal > 0')
    && engineSync.includes('refreshWorkspaceForDocumentSwitch')
    && engineSync.includes('beginDocumentSwitch')
    && app.includes('refreshWorkspaceForDocumentSwitch')
    && app.includes('restoreRememberedRow: restoreRememberedRowForDocument')
    && app.includes('clearSegmentMemory: clearSegmentMemoryForDocument')
    && app.includes('storage: localStorage') && app.includes('getFilterHits: () => filterHits'),
    'workspace boot/document changes restore rows and honor the switch transaction');
  const bootStart = bootGlue.indexOf('async function bootWorkspace()');
  const bootBody = bootStart >= 0 ? bootGlue.slice(bootStart) : '';
  assert.ok(segmentSelectSource.includes('async function preloadRememberedRowForBoot()')
    && app.includes('preloadRememberedBlock: (rowNo, savedKey) => engineSync.preloadRememberedBlock(rowNo, savedKey)')
    && engineSync.includes('async function preloadRememberedBlock(rowNo, expectedKey)')
    && virtualBlock.includes('async function preload(rowNo, expectedKey)')
    && bootBody.includes('preloadRememberedRowForBoot()')
    && bootBody.includes('await bootMemoryPreload')
    && app.includes('preloadRememberedRowForBoot: () => segSelect.preloadRememberedRowForBoot()')
    && bootBody.indexOf('preloadRememberedRowForBoot()') > bootBody.indexOf('await loadWorkspaceSnapshot();')
    && bootBody.indexOf('preloadRememberedRowForBoot()') < bootBody.indexOf('renderSegmentList();')
    && bootBody.indexOf('await bootMemoryPreload') < bootBody.indexOf('restoreRememberedRow({ totalAuthoritative: false })')
    && bootBody.indexOf('restoreRememberedRow({ totalAuthoritative: false })') < bootBody.indexOf('enterWorkspaceView();')
    && bootBody.indexOf('document.body.classList.add("workspace-booting")') < bootBody.indexOf('renderSegmentList();')
    && bootBody.indexOf('restoreRememberedRow({ totalAuthoritative: false })')
      < bootBody.indexOf('document.body.classList.remove("workspace-booting")',
        bootBody.indexOf('restoreRememberedRow({ totalAuthoritative: false })'))
    && styles.includes('body.workspace-booting .workspace { opacity: 0; pointer-events: none; }'),
    'boot starts the remembered block prefetch before first paint, hides the first window, and restores before revealing');
  assert.ok(app.includes('function focusTargetLine') && app.includes('target.closest(".b-target-editor")')
    && targetCaret.includes('el.closest && el.closest(".b-target-editor")')
    && segmentSelectSource.includes('const focusAfterRender = source === "auto-advance" || (source === "restore" && !chosen.locked)'),
    'programmatic restore focus targets the contenteditable root and recovers after same-row repaints');
  assert.ok(segmentSelectSource.includes('if (previous && previous._dirty) saveDraftNow(previous);')
    && !segmentSelectSource.includes('saveCurrentSegment'),
    'E298/ADR-0015: leaving a dirty segment preserves only the local draft and never auto-writes');
  console.log('SEGMENT_MEMORY_TEST: PASS');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
