// A document switch temporarily disables virtual rows while the full scaffold
// is swapped. The scroll reset in that window can start an async legacy
// loadMoreSegments request. Its reply must not overwrite the restored virtual
// scaffold with a 300-row window or move the active row to the window anchor.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-list.js'), 'utf8');

function makeHarness(options) {
  const opts = options || {};
  let virtualEnabled = false;
  let switching = !!opts.switching;
  let generation = 7;
  let docUrl = 'https://example.test/doc/new';
  let total = 2500;
  let stateCurrent = 33;
  const rows = Array.from({ length: 100 }, (_, index) => {
    const no = 1468 + index;
    return { no, key: 'k' + no, status: 'edited', rate: 0, src: 's', tgt: 't', srcLines: ['s'], tgtLines: ['t'], locked: false };
  });
  const calls = { api: [], normalize: 0, apply: 0, render: 0 };
  let pendingReply = null;
  const host = {
    invokeEngineApi(name, args) {
      calls.api.push([name, Array.from(args || [])]);
      return new Promise((resolve) => { pendingReply = resolve; });
    },
    sidecar: {
      call: async () => {
        calls.normalize += 1;
        return { ok: true, result: { segments: rows.slice(0, 300) } };
      },
    },
  };
  const list = {
    scrollTop: 0, clientHeight: 600,
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 0, bottom: 600 }; },
  };
  const document = {
    querySelector(selector) { return selector === '#segList' ? list : null; },
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout, clearTimeout,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  context.window = context;
  context.serapiHost = host;
  vm.createContext(context);
  vm.runInContext(source, context);
  const api = context.SerapiSegmentList.create({
    document, $: (selector) => document.querySelector(selector), esc: (value) => String(value),
    state: { get current() { return stateCurrent; }, set current(value) { stateCurrent = value; }, currentLine: 0 },
    getSegments: () => rows,
    perfOn: false, perfAdd: () => {}, uiConfig: {},
    segRowEstimate: () => 64, segWindowThreshold: 500, segWindowOverscan: 0, segRowHeights: new Map(),
    statusClassOf: () => '', statusLabel: () => 'edited', normalizeStatus: (value) => value,
    renderContext: () => {}, localEditState: { capture: () => [], restore: () => {} }, saveDraft: () => {},
    textProjection: null, loadVirtualBlock: () => Promise.resolve(false), scheduleVirtualScroll: () => {},
    visibleSegments: () => rows, renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(), getFilterMeta: () => null, getFilterBusy: () => false,
    getFilterIsActive: () => false, getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => {},
    getVirtualRowsEnabled: () => virtualEnabled,
    getSegWindowState: () => null, setSegWindowState: () => {},
    getVirtualTotal: () => total, getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = value; },
    getSegListUserScrollAt: () => 0, setSegListUserScrollAt: () => {},
    getSegProgrammaticScrollUntil: () => 0, setSegProgrammaticScrollUntil: () => {},
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentGeneration: () => generation,
    getCurrentDocumentUrl: () => docUrl,
    getDocumentSwitching: () => switching,
    applySnapshot: () => { calls.apply += 1; },
    renderSegmentList: () => { calls.render += 1; },
  });
  return {
    api, rows, calls,
    setVirtual(value) { virtualEnabled = value; },
    setSwitching(value) { switching = value; },
    get current() { return stateCurrent; },
    get pending() { return pendingReply; },
  };
}

(async () => {
  const h = makeHarness();
  const pending = h.api.loadMoreSegments('up');
  assert.deepStrictEqual(h.calls.api, [['windowRows', [1267, 300]]],
    'legacy loader starts its normal 300-row request for the first document window');
  // The real transition now installs the full virtual scaffold before the
  // legacy request returns. Its reply is stale even though generation and URL
  // are unchanged, because the list mode changed underneath it.
  h.setVirtual(true);
  h.pending({ ok: true, value: { ok: true, total: 2500, rows: h.rows.slice() } });
  assert.strictEqual(await pending, false, 'a legacy window reply is dropped after virtual mode resumes');
  assert.strictEqual(h.calls.normalize, 0, 'stale rows are not normalized');
  assert.strictEqual(h.calls.apply, 0, 'stale rows never replace the full virtual scaffold');
  assert.strictEqual(h.current, 33, 'the active row is not moved to the legacy window anchor');

  const blocked = makeHarness({ switching: true });
  assert.strictEqual(await blocked.api.loadMoreSegments('up'), false,
    'a switch transaction cannot start a new legacy window load');
  assert.deepStrictEqual(blocked.calls.api, [], 'blocked transition issues no windowRows request');
  console.log('SEGMENT_WINDOW_RACE_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
