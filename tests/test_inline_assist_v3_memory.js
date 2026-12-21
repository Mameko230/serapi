// E329 regression: V3 must read bounded pages (never one whole-document IPC),
// release every page chunk by chunk, and drop/cancel the old generation as soon
// as the document changes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, JSON, Array, Object, String, Number, Math, Set, Map, Float64Array, Promise, setTimeout, clearTimeout, Date };
context.window = context;
vm.createContext(context);
for (const name of ['inline-assist-core.js', 'inline-assist-v3-core.js', 'inline-assist-v3.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

const runs = (text) => [[{ t: 'text', v: text }]];
function syntheticRows(prefix, count) {
  return Array.from({ length: count }, (_, i) => ({
    rowNo: i + 1, rowId: String(i), status: 'edited',
    srcRuns: runs(prefix + ' source sentence ' + i + '.'), tgtRuns: runs(prefix + ' 译文 ' + i + '。'),
  }));
}
const waitFor = async (fn, limit = 1500) => {
  const end = Date.now() + limit;
  while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 5)); }
  return false;
};

(async () => {
  let generation = 1;
  let deferred = null;
  let nextRows = null;
  let loadCalls = 0;
  const loadStarts = [];
  const returnedPages = [];
  const deps = {
    getDocumentGeneration: () => generation,
    scanDocumentPage: async (start, count) => {
      loadCalls += 1;
      loadStarts.push([start, count]);
      if (deferred) return deferred.promise;
      const rows = nextRows.slice(start, start + count);
      returnedPages.push(rows);
      return { rows, done: start + rows.length >= nextRows.length };
    },
    getRuns: (row, side) => side === 'src' ? row._srcRuns : row._tgtRuns,
  };
  const layer = context.SerapiInlineAssistV3.create(deps);

  // 500 rows are enough to cross the chunked builder's yield points.
  const raw = syntheticRows('R1', 500);
  nextRows = raw;
  layer.prepare();
  assert.ok(await waitFor(() => !!layer.getSnapshot()), 'snapshot completes');
  const snap = layer.getSnapshot();
  assert.strictEqual(snap.rows, undefined, 'raw full-document rows are not retained on the snapshot');
  assert.strictEqual(snap.byRow.size, 500, 'compact per-row index built');
  assert.deepStrictEqual(loadStarts, [[0, 256], [256, 256]],
    'the scan is fetched as bounded pages until the short last page');
  assert.ok(returnedPages.length === 2 && returnedPages.every((page) => page.every((row) => row === null)),
    'each returned page is released chunk by chunk after indexing');
  assert.ok(!JSON.stringify(snap.entries).includes('sourceTextKey'),
    'redundant source text copies are not retained in entries');

  // A document switch drops the previous index before the new scan resolves:
  // the old-generation snapshot must not stay resident during the new build.
  let resolveDeferred;
  const raw2 = syntheticRows('R2', 32);
  nextRows = raw2;
  deferred = { promise: new Promise((resolve) => { resolveDeferred = resolve; }) };
  generation = 2;
  layer.prepare();
  await Promise.resolve();
  assert.strictEqual(layer.getSnapshot(), null,
    'old-generation snapshot is released immediately on generation change');
  const page2 = raw2.slice();
  resolveDeferred({ rows: page2, done: true });
  deferred = null;
  assert.ok(await waitFor(() => !!layer.getSnapshot() && layer.getSnapshot().gen === 2),
    'new generation snapshot replaces the dropped one');
  assert.strictEqual(layer.getSnapshot().byRow.size, 32);
  assert.ok(page2.every((row) => row === null), 'second raw page is also released');

  // Own successful writes may refresh one row without requiring the dropped
  // raw corpus reference.
  const seg = {
    no: 3, key: '2', status: 'edited', _dirty: false, _userEdited: false, _writeDiverged: false,
    _srcRuns: runs('R2 source sentence 2.'), _tgtRuns: runs('R2 译文 2。'),
  };
  const before = layer.getSnapshot().byRow.get(3);
  const changed = layer.refreshRow(seg);
  assert.strictEqual(changed, false, 'identical row content is a no-op');
  assert.strictEqual(layer.getSnapshot().byRow.get(3), before);
  seg._tgtRuns = runs('R2 译文 2 修改。');
  assert.strictEqual(layer.refreshRow(seg), true, 'a cleaned own write refreshes only that row');
  assert.strictEqual(layer.getSnapshot().byRow.size, 32, 'other rows remain indexed');
  assert.strictEqual(layer.getSnapshot().rows, undefined, 'refresh still keeps no raw corpus');

  // The app wiring must use the raw bridge scan, not the filter corpus
  // (which caches a huge normalized copy for full-document filter runs).
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const start = app.indexOf('scanDocumentPage: async');
  const end = app.indexOf('verifyRow: async', start);
  assert.ok(start > 0 && end > start);
  const block = app.slice(start, end);
  assert.ok(block.includes('"scanRows"') && !block.includes('loadFullTextCorpus'),
    'V3 snapshot scan bypasses filter normalization cache');
  assert.ok(block.includes('host.invokeEngineApi("scanRows", [count, start])'),
    'V3 requests only the current bounded page from the bridge');
  assert.ok(block.includes('runsFor(row, "src")') && block.includes('runsFor(row, "tgt")'),
    'raw flat bridge runs are converted to typed workspace line runs before indexing');
  const verifyStart = app.indexOf('verifyRow: async', start);
  const verifyEnd = app.indexOf('getHits:', verifyStart);
  const verifyBlock = app.slice(verifyStart, verifyEnd);
  assert.ok(verifyBlock.includes('row.srcRuns = runsFor(row, "src")')
    && verifyBlock.includes('row.tgtRuns = runsFor(row, "tgt")'),
    'Tab verification reply is converted from flat bridge runs too');

  console.log('INLINE_ASSIST_V3_MEMORY_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
