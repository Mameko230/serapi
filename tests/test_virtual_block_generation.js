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
  const host = opts.host || {};
  const ctx = {
    virtualRowsEnabled: opts.virtualRowsEnabled !== false,
    virtualLoadedBlocks: new Set(),
    virtualLoadingBlocks: new Set(),
    virtualBlockLoadedAt: new Map(),
    virtualBlockStale: new Set(),
    segments: [{ no: 1, key: 'row-1', _virtual: false, _detailLoaded: true }],
    state: { current: 0 },
  };
  const api = context.window.SerapiVirtualBlock.create({
    document: { querySelector: () => null },
    window: { serapiHost: host },
    ctx,
    VIRTUAL_BLOCK_SIZE: 100,
    getDocumentGeneration: () => generation,
    mergeVirtualRows: (rows) => { merged.push(rows); },
    makeVirtualPlaceholder: (no) => ({ no, _virtual: true }),
    renderSegmentList: () => {},
    patchSegmentListRow: () => {},
    renderEditor: () => {},
    loadSegmentDetail: (index) => { loads.push(index); },
    enableVirtualRows: (total, loaded) => {
      enableCalls.push([total, loaded]);
      return typeof opts.enableVirtualRows === "function" ? opts.enableVirtualRows(total, loaded) : true;
    },
    getDocumentRowTotal: () => Number(opts.documentRowTotal) || 100,
  });
  return {
    api, ctx, merged, loads, enableCalls,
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

(async () => {
  await testStaleBlockIsDiscarded();
  await testFreshBlockIsMerged();
  await testPreloadExpandsScaffoldBeforeFirstPaint();
  await testPreloadRejectsUnverifiedTarget();
  await testStalePreloadIsDiscarded();
  console.log('VIRTUAL_BLOCK_GENERATION_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
