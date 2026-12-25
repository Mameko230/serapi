// Virtual block async results must not cross a document-generation boundary.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, JSON, Number, String, Object, Array, Math, Date, Promise,
  setTimeout, clearTimeout, Set, Map,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'virtual-block.js'), 'utf8'), context);
// Read the real configured 100-segment block size from app.js so the harness
// exercises the same measured block window the workspace wires into the module.
const APP_VIRTUAL_BLOCK_SIZE = Number((/const VIRTUAL_BLOCK_SIZE = (\d+);/.exec(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8')) || [])[1]);
assert.ok(Number.isFinite(APP_VIRTUAL_BLOCK_SIZE) && APP_VIRTUAL_BLOCK_SIZE > 0,
  'app.js declares the measured VIRTUAL_BLOCK_SIZE');

function deferred() {
  let resolve = null;
  let reject = null;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function makeHarness(options) {
  const opts = options || {};
  let generation = opts.generation || 0;
  const merged = [];
  const loads = [];
  const enableCalls = [];
  const patches = [];
  const listRenders = [];
  const editorRenders = [];
  const host = opts.host || {};
  const ctx = {
    virtualRowsEnabled: opts.virtualRowsEnabled !== false,
    virtualLoadedBlocks: new Set(),
    virtualLoadingBlocks: new Set(),
    virtualBlockLoadedAt: new Map(),
    virtualBlockStale: new Set(),
    segments: opts.segments || [{ no: 1, key: 'row-1', _virtual: false, _detailLoaded: true }],
    state: { current: 0 },
  };
  const api = context.window.SerapiVirtualBlock.create({
    document: opts.document || { querySelector: () => null },
    window: { serapiHost: host },
    ctx,
    VIRTUAL_BLOCK_SIZE: opts.virtualBlockSize || APP_VIRTUAL_BLOCK_SIZE,
    getDocumentGeneration: () => generation,
    mergeVirtualRows: (rows) => {
      merged.push(rows);
      if (typeof opts.mergeVirtualRows === 'function') opts.mergeVirtualRows(rows, ctx);
    },
    makeVirtualPlaceholder: (no) => {
      if (typeof opts.makeVirtualPlaceholder === 'function') return opts.makeVirtualPlaceholder(no);
      return { no, _virtual: true };
    },
    renderSegmentList: () => { listRenders.push('list'); },
    patchSegmentListRow: (seg) => { patches.push({ no: seg && seg.no, key: seg && seg.key }); },
    renderEditor: (seg) => { editorRenders.push(seg && seg.no); },
    loadSegmentDetail: (index) => { loads.push(index); },
    enableVirtualRows: (total, loaded) => {
      enableCalls.push([total, loaded]);
      return typeof opts.enableVirtualRows === "function" ? opts.enableVirtualRows(total, loaded) : true;
    },
    getDocumentRowTotal: () => Number(opts.documentRowTotal) || 100,
  });
  return {
    api, ctx, merged, loads, enableCalls, patches, listRenders, editorRenders,
    setGeneration(value) { generation = value; },
  };
}

async function testStaleBlockIsDiscarded() {
  const pendingRows = deferred();
  const pendingNormalize = deferred();
  const h = makeHarness({
    generation: 4,
    host: {
      invokeEngineApi: () => pendingRows.promise,
      sidecar: { call: () => pendingNormalize.promise },
    },
  });
  const loading = h.api.loadNow(1, false);
  h.setGeneration(5);
  pendingRows.resolve({ ok: true, value: { ok: true, rows: [{ rowNo: 1, key: 'old-row' }] } });
  assert.strictEqual(await loading, false,
    'a block response from the previous document generation must be discarded');
  assert.strictEqual(h.merged.length, 0, 'stale rows must never be merged');
  assert.strictEqual(h.ctx.virtualLoadedBlocks.size, 0);
  assert.strictEqual(h.ctx.virtualLoadingBlocks.size, 0,
    'the stale request must still release its loading marker');
}

async function testFreshBlockIsMerged() {
  const h = makeHarness({
    generation: 7,
    host: {
      invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [{ rowNo: 1, key: 'row-1' }] } }),
      sidecar: {
        call: async () => ({ ok: true, result: { segments: [{ no: 1, key: 'row-1' }] } }),
      },
    },
  });
  assert.strictEqual(await h.api.loadNow(1, false), true);
  assert.strictEqual(h.merged.length, 1);
  assert.deepStrictEqual(h.merged[0], [{ no: 1, key: 'row-1' }]);
  assert.ok(h.ctx.virtualLoadedBlocks.has(1));
  assert.strictEqual(h.ctx.virtualLoadingBlocks.size, 0);
}

async function testPreloadExpandsScaffoldBeforeFirstPaint() {
  const h = makeHarness({
    virtualRowsEnabled: false,
    documentRowTotal: 100,
    host: {
      invokeEngineApi: async (name) => {
        assert.strictEqual(name, "windowRows");
        return { ok: true, value: { ok: true, rows: [{ rowNo: 120, key: "row-120" }], total: 250 } };
      },
      sidecar: {
        call: async () => ({ ok: true, result: { segments: [{ no: 120, key: "row-120" }] } }),
      },
    },
  });
  assert.strictEqual(await h.api.preload(120, "row-120"), true,
    "a deep remembered row is fetched without waiting for an authoritative total");
  assert.strictEqual(h.enableCalls.length, 1, "the provisional scaffold is expanded after identity verification");
  assert.strictEqual(h.enableCalls[0][0], 250, "the measured window total seeds the scaffold");
  assert.strictEqual(h.enableCalls[0][1].length, 1, "existing loaded rows are preserved as scaffold input");
  assert.deepStrictEqual(h.merged, [[{ no: 120, key: "row-120" }]]);
  assert.ok(h.ctx.virtualLoadedBlocks.has(101), "the prefetched block is cached for the normal restore load");
  assert.strictEqual(h.ctx.virtualLoadingBlocks.size, 0);
}

async function testPreloadRejectsUnverifiedTarget() {
  const h = makeHarness({
    virtualRowsEnabled: false,
    host: {
      invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [{ rowNo: 120, key: "other-key" }], total: 250 } }),
      sidecar: { call: async () => ({ ok: true, result: { segments: [{ no: 120, key: "other-key" }] } }) },
    },
  });
  assert.strictEqual(await h.api.preload(120, "row-120"), false,
    "a block whose target key differs must not expand the scaffold");
  assert.strictEqual(h.enableCalls.length, 0);
  assert.strictEqual(h.merged.length, 0);
  assert.strictEqual(h.ctx.virtualLoadedBlocks.size, 0);
}

async function testStalePreloadIsDiscarded() {
  const pendingRows = deferred();
  const pendingNormalize = deferred();
  const h = makeHarness({
    generation: 2,
    virtualRowsEnabled: false,
    host: {
      invokeEngineApi: () => pendingRows.promise,
      sidecar: { call: () => pendingNormalize.promise },
    },
  });
  const loading = h.api.preload(120, "row-120");
  pendingRows.resolve({ ok: true, value: { ok: true, rows: [{ rowNo: 120, key: "row-120" }], total: 250 } });
  await Promise.resolve();
  await Promise.resolve();
  h.setGeneration(3);
  pendingNormalize.resolve({ ok: true, result: { segments: [{ no: 120, key: "row-120" }] } });
  assert.strictEqual(await loading, false, "a preload from a previous document generation must be discarded");
  assert.strictEqual(h.enableCalls.length, 0);
  assert.strictEqual(h.merged.length, 0);
}

function makeBlockPatchHarness() {
  const placeholders = Array.from({ length: 100 }, (_, i) => ({
    no: i + 1, key: null, _virtual: true, _loading: true,
  }));
  const listNodes = [1, 2, 3].map((no) => ({ dataset: { no: String(no) } }));
  const list = {
    scrollTop: 512,
    querySelectorAll: (selector) => (selector === '.seg' ? listNodes : []),
  };
  const document = {
    querySelector: (selector) => (selector === '#segList' ? list : null),
  };
  const rows = [
    { rowNo: 1, key: 'row-1' },
    { rowNo: 2, key: 'row-2' },
    { rowNo: 3, key: 'row-3' },
  ];
  return makeHarness({
    segments: placeholders,
    document,
    host: {
      invokeEngineApi: async (name) => {
        assert.strictEqual(name, 'windowRows');
        return { ok: true, value: { ok: true, rows, total: 100 } };
      },
      sidecar: {
        call: async () => ({
          ok: true,
          result: {
            segments: rows.map((row) => ({
              no: row.rowNo, key: row.key, src: 's', tgt: 't', _detailLoaded: true,
            })),
          },
        }),
      },
    },
    mergeVirtualRows: (segments, ctx) => {
      for (const row of segments) {
        ctx.segments[Number(row.no) - 1] = Object.assign({}, row, {
          _virtual: false, _loading: false, _detailLoaded: true,
        });
      }
    },
  });
}

async function testForegroundBlockLoadPatchesVisibleRows() {
  const h = makeBlockPatchHarness();
  assert.strictEqual(await h.api.loadNow(1, false), true);
  assert.deepStrictEqual(h.patches.map((patch) => patch.no), [1, 2, 3],
    'foreground block load patches each visible row that changed from a virtual placeholder');
  assert.deepStrictEqual(h.listRenders, [],
    'foreground block load patches rows in place instead of repainting the whole list');
  assert.deepStrictEqual(h.editorRenders, [1],
    'a focused row that was a skeleton is re-rendered once the block arrives');
  assert.deepStrictEqual(h.loads, [0],
    'the focused row detail is reloaded once after its block arrives');
  assert.strictEqual(h.ctx.virtualLoadedBlocks.has(1), true);
  assert.strictEqual(h.ctx.virtualLoadingBlocks.size, 0);
}

async function testBackgroundBlockLoadDoesNotRepaintOrPatch() {
  const h = makeBlockPatchHarness();
  assert.strictEqual(await h.api.loadNow(1, true), true);
  assert.strictEqual(h.merged.length, 1, 'the background block rows are still merged into the model');
  assert.deepStrictEqual(h.patches, [],
    'background block loads do not patch segments');
  assert.deepStrictEqual(h.listRenders, [],
    'background block loads do not repaint the segment list');
  assert.deepStrictEqual(h.editorRenders, [],
    'background block loads do not re-render the editor or steal caret focus');
  assert.deepStrictEqual(h.loads, [],
    'background block loads do not trigger detail/status repaints');
  assert.strictEqual(h.ctx.virtualLoadedBlocks.has(1), true);
}

// The block cache must stay bounded: after a ninth distinct 100-row block is
// loaded, far blocks are evicted and their rows revert to placeholders, while
// the focused/dirty/user-edited rows and the current block's neighbours remain.
async function testBlockCacheIsBoundedAndEvictable() {
  const preloadedKeys = [1, 101, 201, 301, 401, 501, 601, 701];
  const loadedRow = (no) => Math.floor((no - 1) / 100) * 100 + 1 <= 701;
  const segments = Array.from({ length: 1000 }, (_, i) => (loadedRow(i + 1)
    ? { no: i + 1, key: 'row-' + (i + 1), _virtual: false, _loading: false, _detailLoaded: true }
    : { no: i + 1, key: null, _virtual: true, _loading: true }));
  const placeholders = [];
  let requestArgs = null;
  const h = makeHarness({
    segments,
    documentRowTotal: 1000,
    makeVirtualPlaceholder: (no) => {
      placeholders.push(no);
      return { no, key: null, _virtual: true, _loading: true };
    },
    host: {
      invokeEngineApi: async (name, args) => {
        assert.strictEqual(name, 'windowRows');
        requestArgs = Array.from(args);
        return { ok: true, value: { ok: true, rows: [{ rowNo: 901, key: 'row-901' }], total: 1000 } };
      },
      sidecar: {
        call: async () => ({ ok: true, result: { segments: [{ no: 901, key: 'row-901' }] } }),
      },
    },
    mergeVirtualRows: (rows, ctx) => {
      for (const row of rows) {
        ctx.segments[Number(row.no) - 1] = Object.assign({}, row, { _virtual: false, _loading: false });
      }
    },
  });
  for (const key of preloadedKeys) {
    h.ctx.virtualLoadedBlocks.add(key);
    h.ctx.virtualBlockLoadedAt.set(key, Date.now());
  }
  h.ctx.virtualBlockStale.add(101);
  h.ctx.state.current = 0;
  h.ctx.segments[9]._dirty = true;
  h.ctx.segments[19]._userEdited = true;

  assert.strictEqual(await h.api.loadNow(901, false), true);
  assert.deepStrictEqual(requestArgs, [900, 100],
    'windowRows requests the configured 100-row window starting at the block start');
  const loaded = Array.from(h.ctx.virtualLoadedBlocks).sort((a, b) => a - b);
  assert.deepStrictEqual(loaded, [701, 901],
    'the ninth block evicts blocks outside the current ±2-block window');
  assert.ok(h.ctx.virtualLoadedBlocks.size <= 8, 'the block cache stays bounded to eight blocks');
  assert.strictEqual(h.ctx.virtualLoadedBlocks.has(601), false, 'the far block key is removed');
  assert.strictEqual(h.ctx.virtualBlockLoadedAt.has(601), false, 'the evicted block timestamp is removed');
  assert.strictEqual(h.ctx.virtualBlockStale.has(101), false, 'the evicted block stale marker is removed');
  assert.strictEqual(h.ctx.segments[4]._virtual, true, 'an evicted block row becomes a placeholder again');
  assert.ok(placeholders.includes(5), 'the eviction recreates placeholders through makeVirtualPlaceholder');
  assert.strictEqual(h.ctx.segments[0]._virtual, false, 'the focused row is never evicted');
  assert.strictEqual(h.ctx.segments[9]._virtual, false, 'dirty rows survive eviction');
  assert.strictEqual(h.ctx.segments[19]._virtual, false, 'user-edited rows survive eviction');
  assert.strictEqual(h.ctx.segments[704]._virtual, false, 'neighbouring retained-block rows stay loaded');
  assert.strictEqual(h.ctx.segments[900]._virtual, false, 'the newly loaded block stays loaded');

  // Eight distinct loaded blocks are still within the bound: no eviction yet.
  const sevenKeys = [1, 101, 201, 301, 401, 501, 601];
  const under = makeHarness({
    segments: Array.from({ length: 800 }, (_, i) => ({
      no: i + 1, key: 'row-' + (i + 1), _virtual: false, _loading: false,
    })),
    host: {
      invokeEngineApi: async () => ({ ok: true, value: { ok: true, rows: [{ rowNo: 701, key: 'row-701' }], total: 800 } }),
      sidecar: { call: async () => ({ ok: true, result: { segments: [{ no: 701, key: 'row-701' }] } }) },
    },
    mergeVirtualRows: (rows, ctx) => {
      for (const row of rows) ctx.segments[Number(row.no) - 1] = Object.assign({}, row, { _virtual: false });
    },
  });
  for (const key of sevenKeys) under.ctx.virtualLoadedBlocks.add(key);
  assert.strictEqual(await under.api.loadNow(701, false), true);
  assert.strictEqual(under.ctx.virtualLoadedBlocks.size, 8, 'eight loaded blocks are kept without eviction');
  assert.strictEqual(under.ctx.segments[4]._virtual, false, 'no row is evicted below the nine-block threshold');
}

// VIRTUAL_BLOCK_SIZE (100) defines the request window and the block key: rows
// 1..100 are block key 1, rows 101..200 share block key 101, and a second
// request inside an already loaded window is skipped instead of re-fetched.
async function testBlockWindowMappingUsesMeasuredBlockSize() {
  const requests = [];
  const h = makeHarness({
    segments: Array.from({ length: 400 }, (_, i) => ({ no: i + 1, _virtual: true, _loading: true })),
    documentRowTotal: 400,
    host: {
      invokeEngineApi: async (name, args) => {
        requests.push([name, Array.from(args)]);
        return {
          ok: true,
          value: { ok: true, rows: [{ rowNo: Number(args[0]) + 1, key: 'row-' + (Number(args[0]) + 1) }], total: 400 },
        };
      },
      sidecar: {
        call: async (name, args) => ({
          ok: true, result: { segments: (args.rows || []).map((row) => ({ no: row.rowNo, key: row.key })) },
        }),
      },
    },
    mergeVirtualRows: (rows, ctx) => {
      for (const row of rows) ctx.segments[Number(row.no) - 1] = Object.assign({}, row, { _virtual: false });
    },
  });
  assert.strictEqual(await h.api.loadNow(100, false), true);
  assert.deepStrictEqual(requests[0], ['windowRows', [0, 100]], 'row 100 belongs to the first 100-row block');
  assert.ok(h.ctx.virtualLoadedBlocks.has(1));
  assert.strictEqual(await h.api.loadNow(101, false), true);
  assert.deepStrictEqual(requests[1], ['windowRows', [100, 100]], 'row 101 opens the next measured window');
  assert.ok(h.ctx.virtualLoadedBlocks.has(101));
  assert.strictEqual(await h.api.loadNow(150, false), false,
    'a row inside an already loaded block does not issue another windowRows request');
  assert.strictEqual(requests.length, 2);
  assert.strictEqual(await h.api.loadNow(201, false), true);
  assert.deepStrictEqual(requests[2], ['windowRows', [200, 100]], 'row 201 opens the third measured window');
  assert.ok(h.ctx.virtualLoadedBlocks.has(201));
  assert.strictEqual(h.ctx.virtualLoadedBlocks.has(301), false, 'the next block is not loaded by a nearby row');
}

// Two callers asking for the same still-loading block must not issue parallel
// bridge/normalize requests; the loading marker is released after completion.
async function testConcurrentBlockLoadIsNotDuplicated() {
  const pendingRows = deferred();
  let requests = 0;
  const h = makeHarness({
    documentRowTotal: 100,
    host: {
      invokeEngineApi: () => { requests += 1; return pendingRows.promise; },
      sidecar: { call: async () => ({ ok: true, result: { segments: [{ no: 1, key: 'row-1' }] } }) },
    },
  });
  const first = h.api.loadNow(1, false);
  const second = h.api.loadNow(50, false);
  assert.strictEqual(requests, 1, 'the windowRows request is shared, not duplicated');
  assert.strictEqual(h.ctx.virtualLoadingBlocks.has(1), true, 'the loading marker stays until the block settles');
  pendingRows.resolve({ ok: true, value: { ok: true, rows: [{ rowNo: 1, key: 'row-1' }], total: 100 } });
  assert.strictEqual(await first, true);
  assert.strictEqual(await second, false,
    'a second request for a block that is already loading is skipped');
  assert.strictEqual(h.merged.length, 1, 'the shared block is merged exactly once');
  assert.strictEqual(h.ctx.virtualLoadingBlocks.size, 0, 'the loading marker is released after completion');
  assert.strictEqual(h.ctx.virtualLoadedBlocks.has(1), true);
  assert.strictEqual(await h.api.loadNow(1, false), false,
    'a loaded block is not requested again through the direct load path');
}

// Extracted real renderVirtualEditor: an unloaded row paints its row number
// and an honest loading skeleton (never stale content) in the editor shell.
function testVirtualEditorSkeletonShowsRowNumberAndLoadingState() {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8');
  const start = editorSource.indexOf('function renderVirtualEditor(seg) {');
  const end = editorSource.indexOf('\nfunction repairTargetTagIdentities', start);
  assert.ok(start >= 0 && end > start, 'renderVirtualEditor source is available in editor-render.js');
  const elements = {
    '#editorRow': { textContent: '' },
    '#editorKey': { textContent: '' },
    '#codePane': { innerHTML: '' },
    '#statusCurrent': { textContent: '' },
    '#railId': { textContent: '' },
    '#targetState': { textContent: '' },
    '#statusNote': { textContent: '' },
    '#infoExtras': { innerHTML: '' },
    '#infoPreviewLines': { hidden: false, innerHTML: 'stale preview' },
  };
  let total = 250;
  const sandbox = {
    console, JSON, Number, String, Object, Array, Math, Date,
    document: { querySelector: (selector) => elements[selector] || null },
    $: (selector) => elements[selector] || { textContent: '' },
    esc: (value) => String(value),
    getDocumentRowTotal: () => total,
    virtualTotal: 250,
  };
  vm.createContext(sandbox);
  vm.runInContext(editorSource.slice(start, end), sandbox);
  sandbox.renderVirtualEditor({ no: 42 });
  assert.strictEqual(elements['#editorRow'].textContent, '第 42 段', 'skeleton header shows the row number');
  assert.strictEqual(elements['#editorKey'].textContent, '加载中', 'skeleton marks the row key as loading');
  assert.ok(elements['#codePane'].innerHTML.includes('editor-loading')
    && elements['#codePane'].innerHTML.includes('第 42 段加载中'),
    'skeleton editor shows the loading row number instead of stale body content');
  assert.strictEqual(elements['#statusCurrent'].textContent, '42 / 250', 'status counter uses the document total');
  assert.strictEqual(elements['#railId'].textContent, '#42');
  assert.strictEqual(elements['#targetState'].textContent, '加载中');
  assert.ok(elements['#statusNote'].textContent.includes('第 42 段') && elements['#statusNote'].textContent.includes('加载中'));
  assert.ok(elements['#infoExtras'].innerHTML.includes('info-loading'), 'segment info also shows a loading placeholder');
  assert.strictEqual(elements['#infoPreviewLines'].hidden, true, 'stale preview lines are hidden for an unloaded row');
  assert.strictEqual(elements['#infoPreviewLines'].innerHTML, '', 'stale preview content is cleared');

  total = 0;
  sandbox.renderVirtualEditor({ no: 7 });
  assert.strictEqual(elements['#statusCurrent'].textContent, '7 / 250',
    'before the authoritative total arrives the scaffold total is used');
}

(async () => {
  await testStaleBlockIsDiscarded();
  await testFreshBlockIsMerged();
  await testPreloadExpandsScaffoldBeforeFirstPaint();
  await testPreloadRejectsUnverifiedTarget();
  await testStalePreloadIsDiscarded();
  await testForegroundBlockLoadPatchesVisibleRows();
  await testBackgroundBlockLoadDoesNotRepaintOrPatch();
  await testBlockCacheIsBoundedAndEvictable();
  await testBlockWindowMappingUsesMeasuredBlockSize();
  await testConcurrentBlockLoadIsNotDuplicated();
  testVirtualEditorSkeletonShowsRowNumberAndLoadingState();
  console.log('VIRTUAL_BLOCK_GENERATION_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
