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
  const host = opts.host || {};
  const ctx = {
    virtualRowsEnabled: true,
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
  });
  return {
    api, ctx, merged, loads,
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

(async () => {
  await testStaleBlockIsDiscarded();
  await testFreshBlockIsMerged();
  console.log('VIRTUAL_BLOCK_GENERATION_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
