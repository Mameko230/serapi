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

  // App adapter: the real scanDocumentPage/verifyRow closures are extracted from
  // app.js and executed with the real runsFor projection + run-lines module.
  await appAdapterBehavior();

  console.log('INLINE_ASSIST_V3_MEMORY_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

function makeAppAdapterHarness() {
  const workspace = path.join(__dirname, '..', 'electron', 'workspace');
  const appSource = fs.readFileSync(path.join(workspace, 'app.js'), 'utf8');
  const tagRenderSource = fs.readFileSync(path.join(workspace, 'tag-render.js'), 'utf8');
  const runsForMatch = /function runsFor\(seg, side\) \{[\s\S]*?\n\}/.exec(tagRenderSource);
  assert.ok(runsForMatch, 'tag-render.js exposes the real runsFor projection');
  const scanMarker = 'scanDocumentPage: async (start, count) => {';
  const verifyMarker = 'verifyRow: async (rowNo, rowKey) => {';
  const hitsMarker = '  getHits: selectHits,';
  const scanAt = appSource.indexOf(scanMarker);
  const verifyAt = appSource.indexOf(verifyMarker, scanAt);
  const hitsAt = appSource.indexOf(hitsMarker, verifyAt);
  assert.ok(scanAt >= 0 && verifyAt > scanAt && hitsAt > verifyAt,
    'app.js still wires the inline-assist page-scan and row-verification adapters');
  const scanSlice = appSource.slice(scanAt + 'scanDocumentPage: '.length, verifyAt).trim().replace(/,$/, '');
  const verifySlice = appSource.slice(verifyAt + 'verifyRow: '.length, hitsAt).trim().replace(/,$/, '');
  let corpusCalls = 0;
  const sandbox = {
    window: {}, console, Promise, Array, String, Object, Number, Boolean, JSON, Map, Set, Error, Date,
  };
  sandbox.window = sandbox;
  sandbox.loadFullTextCorpus = () => { corpusCalls += 1; return Promise.resolve({ rows: [] }); };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(workspace, 'run-lines.js'), 'utf8'), sandbox);
  vm.runInContext([
    'var tagRuleFor = function () { return { kind: "text" }; };',
    runsForMatch[0],
    'var __scanDocumentPage = ' + scanSlice + ';',
    'var __verifyRow = ' + verifySlice + ';',
  ].join('\n'), sandbox);
  const hostCalls = [];
  return {
    sandbox,
    scan: sandbox.__scanDocumentPage,
    verify: sandbox.__verifyRow,
    hostCalls,
    getCorpusCalls: () => corpusCalls,
    setHost(handler) {
      sandbox.serapiHost = {
        invokeEngineApi: async (name, args) => {
          hostCalls.push([name, args]);
          return handler(name, args);
        },
      };
    },
  };
}

async function appAdapterBehavior() {
  const plain = (value) => JSON.parse(JSON.stringify(value));
  const adapter = makeAppAdapterHarness();
  const rawRows = [
    {
      rowNo: 2, rowId: 'r1', status: 'edited', src: 'ignored-src', tgt: 'ignored-tgt', extra: 'drop-me',
      srcRuns: [{ t: 'text', v: 'Alpha' }, { t: 'newline' }, { t: 'text', v: 'Beta' }],
      tgtRuns: [{ t: 'text', v: '訳' }, { t: 'newline' }, { t: 'text', v: '文' }],
    },
    {
      rowNo: 3, rowId: 'r2', status: 'untranslated', src: 'flat', tgt: '',
      srcRuns: [{ t: 'text', v: 'Gamma' }], tgtRuns: [],
    },
  ];

  // Bounded page request: scanRows receives [count, start] and the raw flat
  // bridge runs are projected into per-line workspace runs without retaining
  // unrelated row fields or loading the full-document filter corpus.
  adapter.setHost(() => ({ ok: true, value: { ok: true, done: true, rows: rawRows.map((row) => ({ ...row })) } }));
  const page = await adapter.scan(4, 8);
  assert.deepStrictEqual(plain(adapter.hostCalls), [['scanRows', [8, 4]]],
    'the V3 snapshot requests only the current bounded page via scanRows(count, start)');
  assert.deepStrictEqual(plain(page), {
    rows: [
      {
        rowNo: 2, rowId: 'r1', status: 'edited',
        srcRuns: [[{ t: 'text', v: 'Alpha' }], [{ t: 'text', v: 'Beta' }]],
        tgtRuns: [[{ t: 'text', v: '訳' }], [{ t: 'text', v: '文' }]],
      },
      {
        rowNo: 3, rowId: 'r2', status: 'untranslated',
        srcRuns: [[{ t: 'text', v: 'Gamma' }]], tgtRuns: [[]],
      },
    ],
    done: true,
  }, 'scanDocumentPage converts flat bridge runs into per-line runs and keeps a minimal page payload');
  assert.ok(!('extra' in page.rows[0]), 'scanDocumentPage does not forward unrelated bridge row fields');
  assert.strictEqual(adapter.getCorpusCalls(), 0,
    'the snapshot scan must bypass the full-document filter corpus loader');

  // The app adapter forwards the authoritative document total to scanRows so an
  // early scan is not cut off by a transient 100-row DOM total.
  adapter.sandbox.documentRowTotal = 100;
  adapter.sandbox.ensureDocumentTotal = async () => 250;
  adapter.hostCalls.length = 0;
  adapter.setHost(() => ({ ok: true, value: { ok: true, done: false, rows: rawRows.map((row) => ({ ...row })) } }));
  await adapter.scan(4, 8);
  assert.deepStrictEqual(plain(adapter.hostCalls), [['scanRows', [8, 4, 250]]],
    'the V3 page scan receives the authoritative document total');
  delete adapter.sandbox.ensureDocumentTotal;
  delete adapter.sandbox.documentRowTotal;

  // Failure paths return null instead of throwing or fabricating rows.
  adapter.setHost(() => ({ ok: true, value: { ok: true, rows: null } }));
  assert.strictEqual(await adapter.scan(0, 16), null,
    'a malformed scanRows payload returns null instead of throwing');
  adapter.setHost(() => ({ ok: false, error: 'synthetic failure' }));
  assert.strictEqual(await adapter.scan(0, 16), null, 'a failed scanRows reply returns null');
  adapter.setHost(() => { throw new Error('synthetic scan failure'); });
  assert.strictEqual(await adapter.scan(0, 16), null, 'a thrown scanRows failure returns null');
  adapter.setHost(() => ({ ok: true, value: { ok: true, done: false, rows: [] } }));
  assert.deepStrictEqual(plain(await adapter.scan(16, 16)), { rows: [], done: false },
    'the done flag is preserved for a non-final page');
  adapter.sandbox.serapiHost = null;
  assert.strictEqual(await adapter.scan(0, 16), null,
    'scanDocumentPage returns null when no host bridge is available');

  // Row verification uses windowRows [rowNo - 1, 1], matches rowId + rowNo and
  // projects the returned flat runs the same way.
  adapter.hostCalls.length = 0;
  adapter.setHost((name) => (name === 'windowRows'
    ? { ok: true, value: { ok: true, rows: rawRows.map((row) => ({ ...row })) } }
    : { ok: true, value: { ok: true } }));
  const verified = await adapter.verify(2, 'r1');
  assert.deepStrictEqual(plain(adapter.hostCalls), [['windowRows', [1, 1]]],
    'verifyRow asks windowRows for the single row at rowNo - 1');
  assert.deepStrictEqual(plain(verified), {
    ok: true,
    row: {
      rowNo: 2, rowId: 'r1', status: 'edited', src: 'ignored-src', tgt: 'ignored-tgt', extra: 'drop-me',
      srcRuns: [[{ t: 'text', v: 'Alpha' }], [{ t: 'text', v: 'Beta' }]],
      tgtRuns: [[{ t: 'text', v: '訳' }], [{ t: 'text', v: '文' }]],
    },
  }, 'verifyRow converts the Tab-verification row runs before returning it');
  assert.strictEqual(await adapter.verify(3, 'r1'), null,
    'verifyRow requires both rowNo and rowId to match the requested row');
  assert.strictEqual(await adapter.verify(99, 'missing'), null,
    'verifyRow returns null when the bridge window has no matching row');
  adapter.setHost(() => ({ ok: false }));
  assert.strictEqual(await adapter.verify(2, 'r1'), null, 'a failed windowRows reply returns null');

  adapter.hostCalls.length = 0;
  const zeroRow = { ...rawRows[0], rowNo: 0 };
  adapter.setHost(() => ({ ok: true, value: { ok: true, rows: [zeroRow] } }));
  assert.ok(await adapter.verify(0, 'r1'), 'rowNo 0 can be verified from the first window');
  assert.deepStrictEqual(plain(adapter.hostCalls), [['windowRows', [0, 1]]],
    'verifyRow clamps the window offset at 0 for rowNo 0');
  adapter.sandbox.serapiHost = null;
  assert.strictEqual(await adapter.verify(2, 'r1'), null,
    'verifyRow returns null when no host bridge is available');
  assert.strictEqual(adapter.getCorpusCalls(), 0,
    'neither the snapshot scan nor row verification touches the filter corpus');
}
