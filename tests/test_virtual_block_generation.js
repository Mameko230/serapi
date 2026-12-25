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
    VIRTUAL_BLOCK_SIZE: 100,
    getDocumentGeneration: () => generation,
    mergeVirtualRows: (rows) => {
      merged.push(rows);
      if (typeof opts.mergeVirtualRows === 'function') opts.mergeVirtualRows(rows, ctx);
    },
    makeVirtualPlaceholder: (no) => ({ no, _virtual: true }),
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

(async () => {
  await testStaleBlockIsDiscarded();
  await testFreshBlockIsMerged();
  await testPreloadExpandsScaffoldBeforeFirstPaint();
  await testPreloadRejectsUnverifiedTarget();
  await testStalePreloadIsDiscarded();
  await testForegroundBlockLoadPatchesVisibleRows();
  await testBackgroundBlockLoadDoesNotRepaintOrPatch();
  console.log('VIRTUAL_BLOCK_GENERATION_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
