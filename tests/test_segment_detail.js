// Segment detail: response gating and native source identity preservation.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math,
  setTimeout, clearTimeout, Promise, performance: { now: () => 0 },
  document: { addEventListener() {}, querySelectorAll() { return []; }, querySelector() { return null; } },
  weightedLength: (text) => String(text == null ? '' : text).length,
};
context.window = context;
context.window.serapiHost = {
  invokeEngineApi: async () => null,
  sidecar: { call: async () => null },
};
vm.createContext(context);
for (const name of [
  'row-switch-orchestrator.js', 'run-lines.js', 'row-core.js', 'tag-core.js',
  'tag-render.js', 'segment-detail.js',
]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

const noop = () => {};
const isNewlineTag = (name, _display, token) => (
  name === 'mq:ch' || name === '\\n' || !!(token && token.name === 'mq:ch')
);
const tagRuleFor = (token) => {
  if (!token) return { kind: 'normal' };
  if (token.t === 'newline') return { kind: 'newline' };
  return isNewlineTag(String(token.name || ''), '', token) ? { kind: 'newline' } : { kind: 'normal' };
};
const textProjection = context.window.SerapiTagRender.create({
  document: context.document,
  esc: (value) => String(value == null ? '' : value),
  state: {}, uiConfig: {}, tagRuleFor,
  tagDisplayValue: () => '', isNewlineTag,
});
function harness(seg, detail, options) {
  const opts = options || {};
  const segments = [seg];
  const state = { current: 0 };
  const calls = [];
  const rowSwitch = context.window.SerapiRowSwitchOrchestrator.create();
  rowSwitch.begin(seg);
  const segmentDetailCache = new Map();
  if (detail) {
    segmentDetailCache.set(String(seg.key), {
      at: Date.now(), raw: { value: { tokens: [] } }, detail,
    });
  }
  // E282: the detail loader receives the app's live hits pane through ctx.
  // Track every assignment so a detail load that clears or replaces the pane
  // is observable (and cannot hide behind a same-length array).
  let hits = opts.hits || [];
  const hitsWrites = [];
  const contextCalls = [];
  const sharedDeps = {
    document: {
      querySelector: (selector) => (opts.alreadyPainted && selector === '#codePane .b-target-editor' ? {} : null),
    },
    window: context.window,
    ctx: {
      get workspaceSource() { return 'engine-listRows'; },
      get segments() { return segments; }, get state() { return state; },
      get virtualPriorityUntil() { return 0; }, set virtualPriorityUntil(v) {},
      get qaIssues() { return []; }, set qaIssues(v) {},
      get hits() { return hits; }, set hits(v) { hitsWrites.push(v); hits = v; },
    },
    rowSwitch,
    RowCore: context.window.SerapiRowCore,
    TagCore: context.window.SerapiTagCore,
    textProjection,
    segmentDetailCache, segmentDetailInFlight: new Map(),
    SEGMENT_DETAIL_CACHE_TTL_MS: 15000, PERF_ON: false, perfAdd: noop,
    loadVirtualBlock: async () => {}, renderEditor: () => calls.push('render'),
    applyTermHighlights: noop, scheduleTermHighlights: noop, scheduleAmbientWork: noop, markDraftPending: () => false,
    renderSegmentList: noop, loadHitsForSegment: async () => { calls.push('hits'); },
    loadContextForSegment: (target, index) => { calls.push('context'); contextCalls.push([target, index]); },
    scheduleLiveQaLint: noop, scheduleHitsPrefetch: noop,
    nextVisibleSegmentFrom: () => null, targetStateText: () => '', applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}), toast: () => {}, $: () => ({ textContent: '' }),
  };
  const extraDeps = typeof opts.deps === 'function' ? opts.deps(calls, seg, state) : (opts.deps || {});
  const api = context.window.SerapiSegmentDetail.create(Object.assign(sharedDeps, extraDeps));
  return { api, calls, hitsWrites, contextCalls, getHits: () => hits };
}

function token(output, display = '${x}') {
  const raw = {
    type: 2, name: 'mq:rxt', inlineTagType: 2,
    display: { text: display }, attributes: [{ name: 'val', type: 1, value: display }],
  };
  if (output !== null && output !== undefined) raw.output = output;
  return { t: 'tag', name: 'mq:rxt', display, raw };
}

function segment(output, display = '${x}', editing = false) {
  const label = '[' + display + ']';
  const item = token(output, display);
  return {
    no: 2, key: 'k2', src: label, srcLines: [label],
    srcRuns: [[{ t: 'tag', name: 'mq:rxt', label: display, token: item }]],
    tgt: '', tgtLines: [''], tgtRuns: [[]],
    _virtual: false, _detailLoaded: false, _detailLoading: false,
    _userEdited: editing, _localEditSeq: editing ? 1 : 0,
  };
}

function detail(output, display = '${x}') {
  const value = segment(output, display, false);
  return {
    no: value.no, key: value.key, src: value.src, srcLines: value.srcLines,
    srcRuns: value.srcRuns, tgt: value.tgt, tgtLines: value.tgtLines, tgtRuns: value.tgtRuns,
  };
}

function sourceOutput(seg) {
  const tokens = context.window.SerapiRowCore.rawTokens(seg.srcRuns);
  const canonical = context.window.SerapiTagCore.canonicalToken(tokens[0]);
  return canonical.nativeRef && canonical.nativeRef.symbol.output;
}

// Selection/auto-advance/detail load must never activate the Engine row. The
// fake host records every Engine API call (and gates readSegment) so the test
// proves zero activateRow/jumpToRow activation for the whole read.
async function selectionDetailNeverActivatesEngineRow() {
  const seg = {
    no: 6, key: 'k6', src: 'server source', srcLines: ['server source'],
    srcRuns: [[{ t: 'text', v: 'server source' }]],
    tgt: 'old', tgtLines: ['old'], tgtRuns: [[{ t: 'text', v: 'old' }]],
    _virtual: false, _detailLoaded: false, _detailLoading: false,
    _userEdited: false, _localEditSeq: 0,
  };
  const engineCalls = [];
  let readStarted = false;
  let releaseRead;
  const readGate = new Promise((resolve) => { releaseRead = resolve; });
  const savedHost = context.window.serapiHost;
  context.window.serapiHost = {
    invokeEngineApi: async (method, args) => {
      engineCalls.push([method, args]);
      if (method === 'readSegment') {
        readStarted = true;
        await readGate;
        return {
          ok: true,
          value: {
            no: 6, key: 'k6', src: 'server source', srcLines: ['server source'],
            srcRuns: seg.srcRuns, tgt: 'server tgt', tgtLines: ['server tgt'],
            tgtRuns: [[{ t: 'text', v: 'server tgt' }]],
          },
        };
      }
      return { ok: true, value: { ok: true } };
    },
    sidecar: { call: async (_method, payload) => ({
      ok: true, result: { ok: true, segment: payload.segment },
    }) },
  };
  const h = harness(seg, null);
  try {
    const loading = h.api.load(0);
    assert.strictEqual(readStarted, true, 'detail load started the readSegment request');
    assert.ok(engineCalls.some(([method]) => method === 'readSegment'));
    const activatedWhileReading = engineCalls.filter(([method]) => (
      method === 'activateRow' || method === 'jumpToRow' || method === 'jumpToRows'
    ));
    assert.deepStrictEqual(activatedWhileReading, [],
      'selection/auto-advance detail load must issue zero Engine row activation while readSegment runs');
    releaseRead();
    await loading;
    const activated = engineCalls.filter(([method]) => method === 'activateRow');
    assert.deepStrictEqual(activated, [],
      'completing a selection/detail load still issues zero activateRow calls');
    assert.strictEqual(seg.tgt, 'server tgt', 'the selected row detail was actually applied');
    assert.strictEqual(seg._detailLoading, false);
  } finally {
    context.window.serapiHost = savedHost;
  }
}

// Virtual block loading / viewport scrolling are read-only paths for focus:
// they load data around the viewport but must never change state.current or
// rebuild the live editor for a row that is already rendered.
function makeBlockHarness(options) {
  const opts = options || {};
  const ctx = {
    window: {}, console, Date, JSON, Object, Array, String, Number, Math, Promise, Set, Map,
    setTimeout, clearTimeout,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'virtual-block.js'), 'utf8'), ctx);
  const makePlaceholder = (no) => ({ no, key: 'virt-' + no, _virtual: true, _detailLoaded: false });
  const makeReal = (no, extra) => Object.assign({
    no, key: 'row-' + no, _virtual: false, _detailLoaded: true, status: 'edited',
  }, extra || {});
  const total = Number(opts.total) || 300;
  const segments = [];
  for (let no = 1; no <= total; no += 1) segments.push(makePlaceholder(no));
  const focusIndex = opts.focusIndex === undefined ? 0 : opts.focusIndex;
  const focusNo = focusIndex + 1;
  if (opts.focusVirtual) segments[focusIndex] = makePlaceholder(focusNo);
  else segments[focusIndex] = makeReal(focusNo, { _detailLoaded: opts.focusDetailLoaded !== false });
  const state = { current: focusIndex, currentLine: 0 };
  const calls = { renderEditor: [], loadSegmentDetail: [], patch: [], merge: [], scrollWrites: [] };
  const listNodes = [];
  for (let no = 1; no <= total; no += 1) {
    if (segments[no - 1]._virtual) listNodes.push({ dataset: { no: String(no) } });
  }
  const list = {
    _scrollTop: 512,
    get scrollTop() { return this._scrollTop; },
    set scrollTop(value) { calls.scrollWrites.push(value); this._scrollTop = value; },
    querySelectorAll(selector) { return selector === '.seg' ? listNodes : []; },
  };
  const document = {
    querySelector(selector) {
      if (selector === '#segList') return list;
      if (selector === '#codePane .editor-loading') return opts.editorLoading ? {} : null;
      return null;
    },
  };
  const rowsForBlock = (blockStart) => Array.from({ length: 100 }, (_, i) => ({
    rowNo: blockStart + i + 1,
    key: 'row-' + (blockStart + i + 1),
    src: 's', tgt: 't',
  }));
  const ctxState = {
    virtualRowsEnabled: true,
    virtualLoadedBlocks: new Set(),
    virtualLoadingBlocks: new Set(),
    virtualBlockLoadedAt: new Map(),
    virtualBlockStale: new Set(),
    segments,
    state,
  };
  const api = ctx.SerapiVirtualBlock.create({
    document,
    window: { serapiHost: {
      invokeEngineApi: async (name, args) => {
        assert.strictEqual(name, 'windowRows');
        const blockStart = Number(args[0]) || 0;
        return { ok: true, value: { ok: true, total, rows: rowsForBlock(blockStart) } };
      },
      sidecar: { call: async (_name, payload) => ({
        ok: true,
        result: {
          ok: true,
          segments: (payload.rows || []).map((row) => makeReal(row.rowNo, { key: row.key })),
        },
      }) },
    } },
    ctx: ctxState,
    VIRTUAL_BLOCK_SIZE: 100,
    getDocumentGeneration: () => 0,
    getDocumentRowTotal: () => total,
    enableVirtualRows: () => true,
    mergeVirtualRows: (rows) => {
      calls.merge.push(rows.length);
      for (const row of rows || []) if (row && row.no) segments[row.no - 1] = row;
    },
    makeVirtualPlaceholder: makePlaceholder,
    renderSegmentList: () => {},
    patchSegmentListRow: (seg) => calls.patch.push(seg && seg.no),
    renderEditor: (seg) => calls.renderEditor.push(seg && seg.no),
    loadSegmentDetail: (index) => calls.loadSegmentDetail.push(index),
  });
  return { api, ctx, ctxState, state, segments, list, calls, focusIndex, focusNo };
}

async function blockLoadsNeverStealFocusOrCaret() {
  // A background prefetch of a block far from the focused row, while the editor
  // is still showing the loading skeleton, must not render/detail-load the focus row.
  const bg = makeBlockHarness({ editorLoading: true, focusIndex: 4, focusDetailLoaded: false });
  assert.strictEqual(await bg.api.loadNow(101, true), true);
  assert.strictEqual(bg.state.current, 4, 'background block load keeps the focus row index');
  assert.strictEqual(bg.segments[4].no, 5, 'background block load keeps the focus row in the list model');
  assert.strictEqual(bg.calls.renderEditor.length, 0,
    'a background block load never re-renders a normal editor (would steal the caret)');
  assert.strictEqual(bg.calls.loadSegmentDetail.length, 0,
    'a background block load never reloads the focus row detail');
  assert.strictEqual(bg.calls.patch.length, 0, 'background block loads do not patch row DOM');
  assert.strictEqual(bg.list.scrollTop, 512, 'background block load restores the list scroll position');
  assert.ok(bg.ctxState.virtualLoadedBlocks.has(101), 'the background block is cached');
  assert.strictEqual(bg.ctxState.virtualLoadingBlocks.size, 0, 'the loading marker is released');

  // The scroll path calls loadVirtualBlock without a background flag. It still
  // must not rebuild a live focused editor; only placeholder rows are patched.
  const fg = makeBlockHarness({ editorLoading: false, focusIndex: 4, focusDetailLoaded: true });
  assert.strictEqual(await fg.api.loadNow(101, false), true);
  assert.strictEqual(fg.state.current, 4, 'viewport block load keeps the focus row');
  assert.strictEqual(fg.calls.renderEditor.length, 0,
    'viewport block load keeps the live editor when the focus row is already rendered');
  assert.strictEqual(fg.calls.loadSegmentDetail.length, 0,
    'viewport block load does not re-read detail for a loaded focus row');
  assert.ok(fg.calls.patch.includes(101), 'virtual rows in the loaded block are patched in place');
  assert.strictEqual(fg.list.scrollTop, 512, 'the viewport scroll position is preserved');

  // Contrast: when the focused row itself was a skeleton, resolving its block
  // must render that row once (the guard must not suppress legitimate renders).
  const skeleton = makeBlockHarness({ focusVirtual: true, focusIndex: 4 });
  assert.strictEqual(await skeleton.api.loadNow(1, false), true);
  assert.strictEqual(skeleton.state.current, 4, 'the focus index is unchanged while its skeleton resolves');
  assert.deepStrictEqual(skeleton.calls.renderEditor, [5], 'a resolved skeleton focus row is rendered once');
  assert.deepStrictEqual(skeleton.calls.loadSegmentDetail, [4], 'a resolved skeleton focus row loads its detail once');
}

// Scrolling only loads blocks around the viewport. It must never move the
// focus row, touch the active line, or rebuild the editor.
async function virtualScrollNeverChangesFocusRow() {
  const timers = [];
  const loadedRowNos = [];
  const renderListCalls = [];
  const selectCalls = [];
  const renderEditorCalls = [];
  const state = { current: 2, currentLine: 1 };
  const segs = Array.from({ length: 300 }, (_, i) => ({ no: i + 1, _virtual: false }));
  const winState = {
    rows: segs,
    offsets: segs.map((_, i) => i * 64),
    start: 0, end: 10,
  };
  const list = {
    scrollTop: 5 * 64 + 10,
    getBoundingClientRect: () => ({ top: 0, bottom: 600 }),
    querySelectorAll: () => [],
  };
  let scrollTimer = 0;
  let priorityUntil = Date.now() + 10000;
  const ctx = {
    window: {}, console, Date, JSON, Object, Array, String, Number, Math, Promise, Set, Map,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8'), ctx);
  const base = {
    document: { querySelector: (sel) => sel === '#segList' ? list : null },
    window: ctx,
    state,
    getSegments: () => segs,
    getVirtualRowsEnabled: () => true,
    getVirtualDocumentUrl: () => 'https://example.test/doc/1',
    getCurrentDocumentUrl: () => 'https://example.test/doc/1',
    getVirtualScrollTimer: () => scrollTimer,
    setVirtualScrollTimer: (value) => { scrollTimer = value; },
    getSegWindowState: () => winState,
    segRowHeight: () => 64,
    renderSegmentList: (options) => renderListCalls.push(options || null),
    loadVirtualBlock: (rowNo) => { loadedRowNos.push(rowNo); return Promise.resolve(true); },
    getVirtualPriorityUntil: () => priorityUntil,
    renderEditor: (seg) => renderEditorCalls.push(seg && seg.no),
    selectSegment: (no) => selectCalls.push(no),
    VIRTUAL_BLOCK_SIZE: 100,
    VIRTUAL_BLOCK_TTL_MS: 60000,
    virtualLoadedBlocks: new Set(),
    virtualLoadingBlocks: new Set(),
    virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(),
    virtualBlockStale: new Set(),
  };
  const deps = new Proxy(base, {
    get(target, prop) {
      if (Object.prototype.hasOwnProperty.call(target, prop)) return target[prop];
      return () => undefined;
    },
  });
  // engine-sync owns loadVirtualBlock() itself and delegates the actual block
  // await to the virtual-block controller; record the requested rows there.
  ctx.window.SerapiVirtualBlock = {
    create: () => ({
      loadNow: (rowNo, background) => {
        loadedRowNos.push(rowNo);
        return Promise.resolve(true);
      },
    }),
  };
  const api = ctx.window.SerapiEngineSync.create(deps);
  api.scheduleVirtualScroll();
  assert.strictEqual(timers.length, 1, 'scroll schedules one debounced virtual-scroll pass');
  assert.strictEqual(timers[0].ms, 90, 'the scroll pass is debounced');
  timers[0].fn();
  assert.deepStrictEqual(loadedRowNos, [6], 'scroll loads the block around the viewport anchor row');
  assert.strictEqual(renderListCalls.length, 1, 'scroll repaints the virtual window once');
  assert.strictEqual(renderListCalls[0].followScroll, true,
    'scroll moves the rendered window with the viewport');
  assert.strictEqual(state.current, 2, 'scroll loading never changes the focus row index');
  assert.strictEqual(state.currentLine, 1, 'scroll loading never changes the active line');
  assert.strictEqual(segs[state.current].no, 3, 'the focused segment is still row 3');
  assert.strictEqual(renderEditorCalls.length, 0, 'scroll loading never rebuilds the editor');
  assert.strictEqual(selectCalls.length, 0, 'scroll loading never selects another segment');
  assert.strictEqual(timers.length, 2, 'the priority window defers neighbor prefetch');
  await new Promise((resolve) => setImmediate(resolve));
  priorityUntil = 0;
  timers[1].fn();
  assert.deepStrictEqual(loadedRowNos, [6, 106, 1],
    'neighbor blocks are still prefetched around the viewport');
  assert.strictEqual(state.current, 2, 'neighbor prefetch also keeps the focus row');
  assert.strictEqual(renderEditorCalls.length, 0, 'neighbor prefetch does not rebuild the editor');
}

// E282: detail arrival is independent of the TM/TB hits pane. The hits
// lifecycle belongs solely to loadHitsForSegment (rowId identity), so neither
// a fresh detail response, a locally edited row, an unavailable detail, nor a
// cached-detail refresh may clear or replace ctx.hits. Clearing here made the
// ambient renderHits paint real hits as "no memory or term hits" until the
// next refresh.
async function detailLoadNeverClearsHits() {
  const sentinel = [{ type: 'TM', res: 'tm', doc: 'd', rowNo: 2, src: 'keep-src', tgt: 'keep-tgt' }];
  const checkPreserved = (h, label, expectedCall) => {
    assert.strictEqual(h.getHits(), sentinel, `E282: ${label} must leave the hits pane array untouched`);
    assert.deepStrictEqual(h.hitsWrites, [], `E282: ${label} must not assign ctx.hits at all`);
    if (expectedCall) {
      assert.ok(h.calls.includes(expectedCall), `E282: ${label} still drives the ${expectedCall} dependency`);
    }
  };
  {
    const seg = segment('native-strong', '${x}', false);
    const h = harness(seg, detail(null), { hits: sentinel });
    await h.api.load(0);
    assert.strictEqual(seg._detailLoaded, true, 'detail arrival applied the cached detail');
    checkPreserved(h, 'detail arrival');
  }
  {
    const seg = segment('native-strong', '${x}', true);
    const h = harness(seg, detail(null), { hits: sentinel });
    await h.api.load(0);
    assert.strictEqual(seg._detailLoaded, true, 'late detail for a locally edited row still arrives (metadata only)');
    checkPreserved(h, 'detail arrival while locally editing');
  }
  {
    const seg = {
      no: 2, key: 'k2', src: '', srcLines: [''], srcRuns: [[]],
      tgt: '', tgtLines: [''], tgtRuns: [[]],
      _virtual: false, _detailLoaded: false, _detailLoading: false,
    };
    const h = harness(seg, null, { hits: sentinel });
    await h.api.load(0);
    assert.strictEqual(seg._detailUnavailable, true, 'a detail read failure was surfaced as unavailable');
    checkPreserved(h, 'detail unavailable');
  }
  {
    const seg = segment('native-strong', '${x}', false);
    seg._detailLoaded = true;
    seg._hitsStartedOnSelect = false;
    const h = harness(seg, null, { hits: sentinel });
    await h.api.load(0);
    checkPreserved(h, 'cached-detail refresh', 'hits');
    assert.ok(h.calls.includes('context'),
      'refocusing a cached-detail segment still refreshes the preview context table');
    assert.strictEqual(h.contextCalls.length, 1,
      'the cached-detail refocus requests the preview context exactly once');
    assert.strictEqual(h.contextCalls[0][0], seg,
      'the preview-context request targets the refocused segment');
    assert.strictEqual(h.contextCalls[0][1], 0,
      'the preview-context request carries the refocused segment index');
  }
  {
    // The early-hits branch on a cached row must also keep the pane intact.
    const seg = segment('native-strong', '${x}', false);
    seg._detailLoaded = true;
    seg._hitsStartedOnSelect = true;
    const h = harness(seg, null, { hits: sentinel });
    await h.api.load(0);
    checkPreserved(h, 'cached-detail refresh with early hits');
    assert.ok(!h.calls.includes('hits'),
      'a cached detail refresh must not duplicate the hits request already started on select');
    assert.ok(h.calls.includes('context'),
      'a cached-detail refresh with early hits still refreshes the preview context table');
  }
}

// First editable frame: when the detail arrives the editor must render before
// optional QA lint, TM/TB, preview context, and the deferred list/ambient
// repaint. Hanging hits/context requests and the 60ms list timer must not block
// the editable body.
async function firstEditableRenderNotBlockedByMetadataOrQa() {
  const seg = segment('native-strong', '${x}', false);
  seg._detailLoaded = false;
  seg._detailLoading = false;
  const serverDetail = detail(null);
  serverDetail.tgt = 'server-tgt';
  serverDetail.tgtLines = ['server-tgt'];
  serverDetail.tgtRuns = [[{ t: 'text', v: 'server-tgt' }]];
  const realSetTimeout = context.setTimeout;
  const scheduled = [];
  context.setTimeout = (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; };
  let renderedSeg = null;
  let loadingAtRender = null;
  try {
    const h = harness(seg, serverDetail, {
      alreadyPainted: true,
      deps: (calls) => ({
        renderEditor: (target) => {
          calls.push('render');
          renderedSeg = target;
          loadingAtRender = target._detailLoading;
        },
        loadHitsForSegment: () => { calls.push('hits'); return new Promise(() => {}); },
        loadContextForSegment: () => { calls.push('context'); return new Promise(() => {}); },
        scheduleLiveQaLint: (target, delay) => {
          calls.push('qa');
          assert.strictEqual(target, seg);
          assert.strictEqual(delay, 0);
        },
        scheduleAmbientWork: () => calls.push('ambient'),
        renderSegmentList: () => calls.push('list'),
      }),
    });
    await h.api.load(0);
    assert.strictEqual(h.calls.filter((call) => call === 'render').length, 1,
      'an already painted row gets exactly one editable render when detail arrives');
    assert.strictEqual(renderedSeg, seg);
    assert.strictEqual(loadingAtRender, false,
      'the detail loading guard is cleared before the first editable render');
    assert.strictEqual(seg._detailLoading, false);
    assert.strictEqual(seg._detailLoaded, true);
    const pos = (name) => h.calls.indexOf(name);
    assert.ok(pos('render') >= 0, 'the editable body was rendered');
    assert.ok(pos('render') < pos('hits'), 'render happens before the slow TM/TB request starts');
    assert.ok(pos('render') < pos('context'), 'render happens before the preview-context request starts');
    assert.ok(pos('render') < pos('qa'), 'render happens before QA lint is scheduled');
    assert.strictEqual(pos('list'), -1, 'the segment list repaint is deferred out of the first frame');
    const ambientBeforeTimer = h.calls.filter((call) => call === 'ambient').length;
    assert.strictEqual(ambientBeforeTimer, 1,
      'only the pre-read ambient schedule has run; the post-detail ambient pass is deferred');
    assert.strictEqual(scheduled.length, 1, 'one deferred list/ambient timer is pending');
    assert.strictEqual(scheduled[0].ms, 60, 'metadata/list repaint is deferred by 60ms');
    scheduled[0].fn();
    assert.ok(h.calls.includes('list'), 'the deferred timer repaints the segment list');
    assert.strictEqual(h.calls.filter((call) => call === 'ambient').length, ambientBeforeTimer + 1,
      'the post-detail ambient pass runs only after the deferred timer fires');
    assert.ok(pos('render') < pos('list'), 'the editable render precedes the deferred list repaint');
    assert.ok(pos('list') < h.calls.lastIndexOf('ambient'),
      'the post-detail ambient pass runs after the list repaint');
  } finally {
    context.setTimeout = realSetTimeout;
  }
}

async function main() {
  const unavailable = { no: 1, key: 'k1', _virtual: false, _detailLoaded: false, _detailLoading: false };
  const first = harness(unavailable, null);
  await first.api.load(0);
  assert.strictEqual(unavailable._detailUnavailable, true);
  assert.strictEqual(unavailable._detailLoading, false);
  assert.ok(first.calls.includes('render'));
  assert.ok(first.calls.includes('context'),
    'an unavailable readSegment still loads the first segment preview context (separate document API)');
  assert.ok(first.calls.includes('hits'),
    'hits load independently even when readSegment is unavailable');

  for (const editing of [false, true]) {
    const current = segment('native-strong', '${x}', editing);
    const next = harness(current, detail(null));
    await next.api.load(0);
    assert.strictEqual(sourceOutput(current), 'native-strong',
      'weak detail must not downgrade strong source identity; editing=' + editing);
  }

  // E282: a row whose hits request was already started at selection must not
  // issue a duplicate hits request when its cached detail is refreshed.
  const hitGate = segment('native-strong', '${x}', false);
  hitGate._detailLoaded = true;
  hitGate._hitsStartedOnSelect = true;
  const hitGateHarness = harness(hitGate, null);
  await hitGateHarness.api.load(0);
  assert.ok(!hitGateHarness.calls.includes('hits'),
    'a detail refresh skips the duplicate hits request already started on select');
  const noEarlyHits = segment('native-strong', '${x}', false);
  noEarlyHits._detailLoaded = true;
  noEarlyHits._hitsStartedOnSelect = false;
  const noEarlyHitsHarness = harness(noEarlyHits, null);
  await noEarlyHitsHarness.api.load(0);
  assert.ok(noEarlyHitsHarness.calls.includes('hits'),
    'a cached detail without an early hits request still starts the hits request');

  const changed = segment('old-native', '${x}', true);
  const changedHarness = harness(changed, detail(null, '${y}'));
  await changedHarness.api.load(0);
  assert.strictEqual(sourceOutput(changed), undefined,
    'changed source must not reuse the old native identity');

  // E280: typing before the detail request finished must still record the
  // server baseline (_serverTgt). Without it every later draft captures the
  // user's own text as baseTgt and is falsely rejected on restore.
  const earlyTyping = segment('native-strong', '${x}', true);
  const serverDetail = detail(null);
  serverDetail.tgt = 'server-base';
  serverDetail.tgtLines = ['server-base'];
  serverDetail.tgtRuns = [[{ t: 'text', v: 'server-base' }]];
  const earlyHarness = harness(earlyTyping, serverDetail);
  await earlyHarness.api.load(0);
  assert.strictEqual(earlyTyping._serverTgt, 'server-base',
    'localEditing branch must record the server baseline for drafts');

  // E294/ADR-0013: detail arrival must derive the model baseline from the
  // workspace run projection, not sidecar's flat non-visual text.
  const mqch = { t: 'tag', name: 'mq:ch', display: { text: 'br' } };
  const projectedSeg = {
    no: 3, key: 'k3', src: 'legacy-src', srcLines: ['legacy-src'],
    srcRuns: [[{ t: 'text', v: 'S' }]],
    tgt: 'AB', tgtLines: ['AB'],
    tgtRuns: [[{ t: 'text', v: 'A' }, { t: 'text', v: 'A2' },
      { t: 'tag', name: 'mq:ch', label: 'br', token: mqch }, { t: 'text', v: 'B' }]],
    _virtual: false, _detailLoaded: false, _detailLoading: false,
  };
  const projectedDetail = {
    no: 3, key: 'k3', src: 'legacy-src', srcLines: ['legacy-src'],
    srcRuns: projectedSeg.srcRuns,
    tgt: 'AA2B', tgtLines: ['AA2B'], tgtRuns: projectedSeg.tgtRuns,
  };
  const projectionHarness = harness(projectedSeg, projectedDetail);
  await projectionHarness.api.load(0);
  assert.strictEqual(projectedSeg.tgt, 'AA2 B', 'detail baseline must project mq:ch as a line break');
  assert.strictEqual(projectedSeg.tgtLines.join('|'), 'AA2|B');
  assert.strictEqual(projectedSeg.src, 'S', 'detail source baseline must use the run projection');
  assert.strictEqual(projectedSeg._legacySrcLen, String('legacy-src').length,
    'legacy source summary length must be retained for draft compatibility');

  // An edit that arrives after the detail read started bumps _localEditSeq;
  // even without _userEdited being set, the late detail must not replace the
  // target model or trigger a second render.
  {
    const lateSeg = {
      no: 4, key: 'k4', src: 'server source', srcLines: ['server source'],
      srcRuns: [[{ t: 'text', v: 'server source' }]],
      tgt: 'typed after request', tgtLines: ['typed after request'],
      tgtRuns: [[{ t: 'text', v: 'typed after request' }]],
      _virtual: false, _detailLoaded: false, _detailLoading: false,
      _userEdited: false, _localEditSeq: 0,
    };
    let releaseDetail;
    const pendingDetail = new Promise((resolve) => { releaseDetail = resolve; });
    const savedHost = context.window.serapiHost;
    context.window.serapiHost = {
      invokeEngineApi: async (method) => {
        assert.strictEqual(method, 'readSegment');
        return pendingDetail;
      },
      sidecar: { call: async (_method, payload) => ({
        ok: true, result: { ok: true, segment: payload.segment },
      }) },
    };
    const lateHarness = harness(lateSeg, null);
    try {
      const loading = lateHarness.api.load(0);
      lateSeg._localEditSeq = 1;
      releaseDetail({
        ok: true, value: {
          no: lateSeg.no, key: lateSeg.key,
          src: lateSeg.src, srcLines: lateSeg.srcLines, srcRuns: lateSeg.srcRuns,
          tgt: 'server-late', tgtLines: ['server-late'], tgtRuns: [[{ t: 'text', v: 'server-late' }]],
        },
      });
      await loading;
    } finally {
      context.window.serapiHost = savedHost;
    }
    assert.strictEqual(lateSeg.tgt, 'typed after request',
      'a detail read that started before a local edit cannot replace the typed target text');
    assert.strictEqual(lateSeg._serverTgt, 'server-late',
      'the local-editing branch still records the late detail as the draft baseline');
    assert.strictEqual(lateSeg._detailLoaded, true);
    assert.strictEqual(lateHarness.calls.filter((call) => call === 'render').length, 1,
      'the provisional render happened once at load start; the late detail must not render again');
  }

  await detailLoadNeverClearsHits();
  await selectionDetailNeverActivatesEngineRow();
  await blockLoadsNeverStealFocusOrCaret();
  await virtualScrollNeverChangesFocusRow();
  await firstEditableRenderNotBlockedByMetadataOrQa();
  console.log('SEGMENT_DETAIL_TEST: PASS');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
