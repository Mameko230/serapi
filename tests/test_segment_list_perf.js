// Performance guard: virtual-window height measurement must batch reads, do at
// most one corrective render, and never spin render→measure→render.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WIN = path.join(__dirname, '..', 'electron', 'workspace');
function makeHarness() {
  const raf = [];
  let rafId = 0;
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout, clearTimeout, requestAnimationFrame: (cb) => { raf.push(cb); return ++rafId; },
    cancelAnimationFrame: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WIN, 'segment-list.js'), 'utf8'), context);
  const segs = Array.from({ length: 18 }, (_, i) => ({
    no: i + 1, key: String(i), src: 's' + i, tgt: 't' + i, srcLines: ['s'], tgtLines: ['t'],
    status: 'edited', rate: 100, srcTags: [], tgtTags: [], locked: false,
  }));
  let current = 0;
  let windowState = null;
  let total = segs.length;
  let userScrollAt = 0;
  let programmaticUntil = 0;
  let innerHTML = '';
  let renderWrites = 0;
  const list = {
    clientHeight: 240, scrollTop: 0, nodes: [],
    set innerHTML(value) { innerHTML = String(value); renderWrites += 1; },
    get innerHTML() { return innerHTML; },
    querySelectorAll(selector) { return selector === '.seg' ? this.nodes : []; },
    addEventListener() {},
    querySelector() { return null; },
    getBoundingClientRect() { return { top: 0, bottom: 240 }; },
  };
  const document = {
    querySelector(selector) { return selector === '#segList' ? list : { hidden: true, textContent: '' }; },
  };
  const heights = new Map();
  const events = [];
  const originalSet = heights.set.bind(heights);
  heights.set = (no, h) => { events.push('write:' + no); originalSet(no, h); };
  const api = context.SerapiSegmentList.create({
    document, $: (selector) => document.querySelector(selector), esc: (value) => String(value),
    state: { current, currentLine: 0 }, getSegments: () => segs,
    perfOn: false, perfAdd: () => {}, uiConfig: {},
    segRowEstimate: () => 64, segWindowThreshold: 500, segWindowOverscan: 0, segRowHeights: heights,
    statusClassOf: () => '', statusLabel: () => '', normalizeStatus: (value) => value,
    renderContext: () => {}, applySnapshot: () => {}, localEditState: null,
    saveDraft: () => {}, textProjection: null, loadVirtualBlock: () => {}, scheduleVirtualScroll: () => {},
    visibleSegments: () => segs, renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(), getFilterMeta: () => null, getFilterBusy: () => false,
    getFilterIsActive: () => false, getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => {}, getVirtualRowsEnabled: () => true,
    getSegWindowState: () => windowState, setSegWindowState: (value) => { windowState = value; },
    getVirtualTotal: () => total, getSegListUserScrollAt: () => userScrollAt, setSegListUserScrollAt: (value) => { userScrollAt = value; },
    getSegProgrammaticScrollUntil: () => programmaticUntil, setSegProgrammaticScrollUntil: (value) => { programmaticUntil = value; },
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = Number(value) || 0; },
  });
  return { api, list, raf, events, heights, getWindowState: () => windowState, segs,
    getUserScrollAt: () => userScrollAt, getProgrammaticUntil: () => programmaticUntil,
    setScrollFlags(user, programmatic) { userScrollAt = user; programmaticUntil = programmatic; } };
}

function measureNodes(h, height) {
  const state = h.getWindowState();
  h.list.nodes = h.segs.slice(state.start, state.end).map((seg) => ({
    dataset: { no: String(seg.no) },
    getBoundingClientRect() { h.events.push('read:' + seg.no); return { height }; },
  }));
}

function makeListRow(no, overrides) {
  return Object.assign({
    no, key: 'k' + no, src: 's' + no, tgt: 't' + no,
    srcLines: ['s' + no], tgtLines: ['t' + no],
    srcRuns: [], tgtRuns: [], srcTags: [], tgtTags: [],
    status: 'edited', rate: 100, locked: false,
  }, overrides || {});
}

// General real segment-list harness: virtual window, nearest/center scrolling,
// ensure/reveal, row DOM and anchor-preserving full re-renders.
function makeListHarness(options) {
  const opts = options || {};
  let currentRows = opts.rows || Array.from({ length: 30 }, (_, i) => makeListRow(i + 1));
  let total = opts.total === undefined ? currentRows.length : Number(opts.total);
  const virtualEnabled = opts.virtualRowsEnabled !== false;
  const threshold = opts.threshold === undefined ? 500 : opts.threshold;
  let segWindowState = null;
  let userScrollAt = opts.userScrollAt || 0;
  let programmaticUntil = opts.programmaticUntil || 0;
  let priorityUntil = 0;
  let topOf = opts.topOf || ((no) => (no - 1) * 64);
  const timers = [];
  const events = [];
  const raf = [];
  const listNodes = [];
  let html = '';
  let renderWrites = 0;
  const returnBtn = { hidden: true, textContent: '', addEventListener() {} };
  const countEl = { textContent: '' };
  const list = {
    clientHeight: opts.clientHeight || (virtualEnabled ? 600 : 240),
    scrollTop: opts.scrollTop || 0,
    addEventListener() {},
    getBoundingClientRect() { return { top: 0, bottom: this.clientHeight }; },
    querySelectorAll(selector) { return selector === '.seg' ? listNodes.slice() : []; },
    querySelector(selector) {
      const match = /data-no="(\d+)"/.exec(selector || '');
      if (!match) return null;
      return listNodes.find((node) => Number(node.dataset.no) === Number(match[1])) || null;
    },
    set innerHTML(value) {
      html = String(value);
      renderWrites += 1;
      listNodes.length = 0;
      for (const match of html.matchAll(/data-no="(\d+)"/g)) {
        const no = Number(match[1]);
        const baseTop = topOf(no);
        listNodes.push({
          dataset: { no: String(no) },
          getBoundingClientRect: () => ({
            top: baseTop - list.scrollTop,
            bottom: baseTop + 64 - list.scrollTop,
            height: 64,
          }),
        });
      }
    },
    get innerHTML() { return html; },
  };
  const document = {
    querySelector(selector) {
      if (selector === '#segList') return list;
      if (selector === '#segReturn') return returnBtn;
      if (selector === '#segCount') return countEl;
      return null;
    },
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout: opts.fakeTimers
      ? (fn, ms) => { timers.push({ fn, ms }); return timers.length; }
      : setTimeout,
    clearTimeout: opts.fakeTimers ? () => {} : clearTimeout,
    requestAnimationFrame: (cb) => { raf.push(cb); return raf.length; },
    cancelAnimationFrame: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WIN, 'segment-list.js'), 'utf8'), context);
  const state = { current: opts.current === undefined ? 0 : opts.current, currentLine: 0 };
  const api = context.SerapiSegmentList.create({
    document, $: (selector) => document.querySelector(selector), esc: (value) => String(value),
    state, getSegments: () => currentRows,
    perfOn: false, perfAdd: () => {}, uiConfig: {},
    segRowEstimate: () => 64, segWindowThreshold: threshold, segWindowOverscan: 0,
    segRowHeights: opts.heights || new Map(),
    statusClassOf: () => '', statusLabel: () => 'edited', normalizeStatus: (value) => value,
    renderContext: () => {}, applySnapshot: () => {}, localEditState: null, saveDraft: () => {},
    textProjection: null, loadVirtualBlock: () => Promise.resolve(false), scheduleVirtualScroll: () => {},
    visibleSegments: () => currentRows, renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(), getFilterMeta: () => null, getFilterBusy: () => false,
    getFilterIsActive: () => false, getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => '',
    getVirtualRowsEnabled: () => virtualEnabled,
    getSegWindowState: () => segWindowState, setSegWindowState: (value) => { segWindowState = value; },
    getVirtualTotal: () => total, getDocumentRowTotal: () => total,
    setDocumentRowTotal: (value) => { total = Number(value) || 0; },
    getSegListUserScrollAt: () => userScrollAt, setSegListUserScrollAt: (value) => { userScrollAt = value; },
    getSegProgrammaticScrollUntil: () => programmaticUntil,
    setSegProgrammaticScrollUntil: (value) => { programmaticUntil = value; },
    getVirtualPriorityUntil: () => priorityUntil, setVirtualPriorityUntil: (value) => { priorityUntil = value; },
  });
  return {
    api, list, context, state, events, timers, raf,
    getHtml: () => html,
    renderWrites: () => renderWrites,
    getProgrammaticUntil: () => programmaticUntil,
    setProgrammaticUntil: (value) => { programmaticUntil = value; },
    setUserScrollAt: (value) => { userScrollAt = value; },
    getWindowState: () => segWindowState,
    setTopOf: (fn) => { topOf = fn; },
    setRows: (next) => { currentRows = next; },
    flushRaf() { while (raf.length) raf.shift()(); },
  };
}

// E281 anchor: a full list re-render after rows above change height keeps the
// first visible row at the same viewport offset instead of yanking the list.
function testListAnchorPreservedAcrossRerender() {
  const rows = Array.from({ length: 30 }, (_, i) => makeListRow(i + 1));
  const h = makeListHarness({ rows, virtualRowsEnabled: false, threshold: 500 });
  h.list.scrollTop = 160;
  h.api.renderSegmentList();
  assert.strictEqual(h.list.scrollTop, 160, 'a first render keeps the pre-existing scroll offset');
  const anchorBefore = h.list.querySelector('.seg[data-no="3"]').getBoundingClientRect().top -
    h.list.getBoundingClientRect().top;
  assert.strictEqual(anchorBefore, -32, 'row 3 is the partly visible anchor before the relayout');

  // Rows 1 and 2 grew from 64px to 100px each before the status refresh.
  h.setTopOf((no) => (no <= 2 ? (no - 1) * 100 : 200 + (no - 3) * 64));
  h.api.renderSegmentList();
  assert.strictEqual(h.list.scrollTop, 232,
    'the viewport offset is corrected by the anchor row growth (160 + 40 - (-32))');
  const anchorAfter = h.list.querySelector('.seg[data-no="3"]').getBoundingClientRect().top -
    h.list.getBoundingClientRect().top;
  assert.strictEqual(anchorAfter, anchorBefore, 'the anchor row stays at the same viewport position');

  // If the anchor row is no longer in the new list, the scroll offset still
  // stays at the previous top instead of resetting to zero.
  h.setRows(rows.slice(3));
  h.api.renderSegmentList();
  assert.strictEqual(h.list.scrollTop, 232, 'a missing anchor falls back to the previous scrollTop');
}

// E282: `nearest` scrolling must not move a row that is already fully visible,
// but still brings rows above/below the viewport into view, and `center`
// centers the target row.
function testNearestScrollDoesNotMoveFullyVisibleRow() {
  const rows = Array.from({ length: 600 }, (_, i) => makeListRow(i + 1));
  const make = (scrollTop) => makeListHarness({
    rows, virtualRowsEnabled: true, threshold: 500, clientHeight: 600, scrollTop,
  });

  const visible = make(640);
  visible.setProgrammaticUntil(12345);
  visible.api.scrollSegmentListTo(15, 'nearest');
  assert.strictEqual(visible.list.scrollTop, 640, 'a fully visible row is not moved by nearest scrolling');
  assert.strictEqual(visible.getProgrammaticUntil(), 12345, 'no programmatic scroll stamp is written when nothing moves');
  assert.strictEqual(visible.renderWrites(), 0, 'no list repaint is triggered when nothing moves');
  assert.strictEqual(visible.getWindowState(), null);

  const nearBottom = make(640);
  nearBottom.api.scrollSegmentListTo(19, 'nearest');
  assert.strictEqual(nearBottom.list.scrollTop, 640, 'a row fully visible at the lower edge is not moved either');

  const below = make(640);
  const now = Date.now();
  below.api.scrollSegmentListTo(20, 'nearest');
  assert.strictEqual(below.list.scrollTop, 684,
    'a row below the viewport is scrolled into view with the 4px margin');
  assert.ok(below.getProgrammaticUntil() >= now + 400,
    'the scroll is stamped as programmatic so the async scroll event is not treated as a user gesture');
  assert.strictEqual(below.renderWrites(), 1, 'moving updates the virtual window once');
  below.flushRaf();

  const above = make(640);
  above.api.scrollSegmentListTo(5, 'nearest');
  assert.strictEqual(above.list.scrollTop, 252, 'a row above the viewport is scrolled up to the 4px margin');

  const centered = make(640);
  centered.api.scrollSegmentListTo(15, 'center');
  assert.strictEqual(centered.list.scrollTop, 628, 'center mode centers the target row in the viewport');

  const missing = make(640);
  missing.setProgrammaticUntil(777);
  missing.api.scrollSegmentListTo(9999, 'nearest');
  assert.strictEqual(missing.list.scrollTop, 640, 'an unknown row does not scroll the list');
  assert.strictEqual(missing.getProgrammaticUntil(), 777);
}

// ensureSegmentVisible / revealSegmentInList: bring the current row into view
// after a settle timer, but never fight a recent user wheel/scrollbar gesture.
function testEnsureAndRevealScrollBehavior() {
  const rows = Array.from({ length: 18 }, (_, i) => makeListRow(i + 1));
  const h = makeListHarness({ rows, virtualRowsEnabled: false, threshold: 500, clientHeight: 240, current: 2 });
  h.api.renderSegmentList();
  h.setUserScrollAt(0);
  h.api.ensureSegmentVisible(3);
  assert.strictEqual(h.list.scrollTop, 0, 'a fully visible current row needs no ensure scroll');

  h.list.scrollTop = 160;
  h.api.ensureSegmentVisible(3);
  assert.strictEqual(h.list.scrollTop, 124, 'an above-viewport current row scrolls up to the 4px margin');

  h.list.scrollTop = 160;
  h.setUserScrollAt(Date.now());
  h.api.ensureSegmentVisible(3);
  assert.strictEqual(h.list.scrollTop, 160, 'a recent user scroll gesture is not fought by ensureSegmentVisible');
  h.setUserScrollAt(0);

  h.list.scrollTop = 0;
  h.state.current = 5;
  h.api.ensureSegmentVisible(6);
  assert.strictEqual(h.list.scrollTop, 148, 'a below-viewport current row scrolls down to the 4px margin');

  h.list.scrollTop = 0;
  h.state.current = 0;
  h.api.ensureSegmentVisible(6);
  assert.strictEqual(h.list.scrollTop, 0, 'ensureSegmentVisible ignores a row that is not current');
  h.state.current = 2;

  // revealSegmentInList scrolls immediately and then re-asserts visibility on
  // settle timers (virtual rows may be replaced after the first paint).
  const reveal = makeListHarness({
    rows, virtualRowsEnabled: false, threshold: 500, clientHeight: 240, current: 2, fakeTimers: true,
  });
  reveal.api.renderSegmentList();
  // The scroll stamp is written from Date.now() inside reveal, so compare it
  // with a timestamp captured *before* the call. Reading Date.now() again in
  // the assertion makes the check depend on both calls landing in the same
  // millisecond (flaky on slower CI runners).
  const revealStartedAt = Date.now();
  reveal.api.revealSegmentInList(3, 'center');
  assert.ok(reveal.getProgrammaticUntil() >= revealStartedAt + 400,
    'reveal marks the scroll as programmatic');
  assert.deepStrictEqual(reveal.timers.map((timer) => timer.ms), [0, 90, 260],
    'reveal re-asserts visibility on the 0/90/260ms settle timers');
  reveal.list.scrollTop = 160;
  reveal.setUserScrollAt(0);
  reveal.timers[0].fn();
  assert.strictEqual(reveal.list.scrollTop, 124, 'the settle timer pulls the current row back into view');
  reveal.list.scrollTop = 160;
  reveal.setUserScrollAt(Date.now());
  reveal.timers[1].fn();
  assert.strictEqual(reveal.list.scrollTop, 160, 'a settle timer does not fight a recent user gesture');
}

// singleLine inline rendering: the left row list must never emit line breaks
// (no <br>, no newline text) for source or target lines, while target tags stay
// inline pills. The row template itself renders through that single-line path.
function testSingleLineInlineRendering() {
  const h = makeListHarness({ rows: [makeListRow(1)], virtualRowsEnabled: false, threshold: 500 });
  const multi = makeListRow(5, {
    src: 'alpha\nbeta', tgt: 'one\ntwo',
    srcRuns: [[{ t: 'text', v: 'alpha\nbeta' }], [{ t: 'text', v: 'gamma' }]],
    tgtRuns: [[{ t: 'text', v: 'one' }], [{ t: 'tag', label: '[br]' }, { t: 'text', v: 'two' }]],
    tgtTags: [{ label: '[br]' }],
  });
  const srcHtml = h.api.sourceInlineHtml(multi, 'seg-tag', true);
  assert.ok(!srcHtml.includes('<br>'), 'singleLine source rendering emits no line breaks');
  assert.ok(!srcHtml.includes('\n'), 'singleLine source rendering emits no raw newlines');
  assert.ok(srcHtml.includes('alpha beta') && srcHtml.includes('gamma'),
    'source lines are joined by a space in the row snippet');
  const tgtHtml = h.api.targetInlineHtml(multi, 'seg-tag', true);
  assert.ok(!tgtHtml.includes('<br>') && !tgtHtml.includes('\n'),
    'singleLine target rendering emits no line breaks either');
  assert.ok(tgtHtml.includes('one') && tgtHtml.includes('two'), 'target text stays inline');
  assert.ok(/<span class="seg-tag"[^>]*>\[br\]<\/span>/.test(tgtHtml), 'target Tag pills stay inline');
  assert.ok(h.api.inlineRunHtml(multi, multi.srcRuns, multi.src, [], 'seg-tag', false).includes('<br>'),
    'the non-singleLine path still uses <br> (singleLine is the operative flag)');
  const rowHtml = h.api.segmentRowHtml(multi, false);
  assert.ok(!rowHtml.includes('<br>'), 'the full segment row never renders source line breaks');
  assert.ok(rowHtml.includes('alpha beta') && rowHtml.includes('gamma'),
    'the row renders the single-line joined source');
  assert.ok(rowHtml.includes('one') && rowHtml.includes('seg-tag'),
    'the row renders the single-line target and its tags');
}

// Unloaded rows keep their document row number and show skeleton placeholders
// (made by the real app.js makeVirtualPlaceholder), never stale text.
function testUnloadedRowsKeepNumbersAndSkeletonContent() {
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const pStart = appSource.indexOf('function makeVirtualPlaceholder(no) {');
  const pEnd = appSource.indexOf('\nfunction ensureVirtualScaffold()', pStart);
  assert.ok(pStart >= 0 && pEnd > pStart, 'makeVirtualPlaceholder source is available in app.js');
  const makeVirtualPlaceholder = vm.runInNewContext(
    appSource.slice(pStart, pEnd) + '\nmakeVirtualPlaceholder;', {});
  const placeholder = makeVirtualPlaceholder(42);
  assert.strictEqual(placeholder.no, 42, 'the placeholder keeps its document row number');
  assert.strictEqual(placeholder._virtual, true, 'the placeholder row is marked as not yet loaded');
  assert.strictEqual(placeholder._loading, true, 'the placeholder row is marked as loading');
  assert.strictEqual(placeholder.key, null, 'an unloaded row has no row key yet');
  assert.strictEqual(placeholder.src, '');
  assert.strictEqual(placeholder.tgt, '');
  assert.deepStrictEqual(Array.from(placeholder.srcLines), []);
  assert.deepStrictEqual(Array.from(placeholder.tgtLines), ['']);

  const h = makeListHarness({ rows: [makeListRow(1)], virtualRowsEnabled: false, threshold: 500 });
  const html = h.api.segmentRowHtml(placeholder, false);
  assert.ok(html.includes('data-no="42"'), 'the unloaded row exposes its row number for block patches');
  assert.ok(html.includes('<div class="seg-no">42</div>'), 'the row-number column shows the real document number');
  assert.ok(/class="seg[^"]*loading/.test(html), 'the unloaded row carries the loading state class');
  assert.ok(html.includes('seg-skeleton'), 'the row body renders skeleton bars, not stale text');
  assert.ok(html.includes('加载中'), 'the placeholder badge is honest about the loading state');
  assert.ok(!html.includes('undefined'), 'placeholder fields do not leak undefined into the row markup');
  const activeHtml = h.api.segmentRowHtml(placeholder, true);
  assert.ok(/class="seg[^"]*active[^"]*loading/.test(activeHtml), 'the focused unloaded row is both active and loading');
}

(function run() {
  const h = makeHarness();
  h.api.renderSegmentWindow(h.segs, false);
  assert.strictEqual(h.raf.length, 1, 'first virtual render schedules one measurement frame');
  // Another render before measurement is coalesced instead of queueing a
  // second measure→render chain.
  h.api.renderSegmentWindow(h.segs, false);
  assert.strictEqual(h.raf.length, 1, 'repeated renders coalesce into one pending measurement');
  measureNodes(h, 88);
  const writesBefore = h.raf.length;
  assert.ok(writesBefore === 1);
  h.raf.shift()();

  assert.strictEqual(h.raf.length, 0, 'corrective render must not schedule another measurement');
  assert.strictEqual(h.api.segRowHeight(1), 88, 'measured height is cached');
  const writes = h.events.filter((name) => name.startsWith('write:'));
  const reads = h.events.filter((name) => name.startsWith('read:'));
  assert.ok(reads.length > 1 && writes.length >= 1, 'measurement read and updated rows');
  assert.strictEqual(h.events.findIndex((name) => name.startsWith('write:')),
    reads.length, 'all reads precede the batched height writes');
  assert.strictEqual(h.events.slice(0, reads.length).every((name) => name.startsWith('read:')), true);

  h.events.length = 0;
  h.api.renderSegmentWindow(h.segs, false);
  assert.strictEqual(h.raf.length, 1, 'a later independent render schedules its own measurement');
  measureNodes(h, 88);
  h.raf.shift()();
  assert.strictEqual(h.raf.length, 0);
  assert.strictEqual(h.events.filter((name) => name.startsWith('write:')).length, 0,
    'cached heights require no corrective write/render loop');

  // E333: after switching to an unremembered document, reset must discard the
  // previous document's deep scroll offset AND cached virtual-window anchor.
  h.api.renderSegmentWindow(h.segs, false);
  assert.ok(h.getWindowState(), 'virtual window state exists before document switch');
  h.list.scrollTop = 777;
  h.setScrollFlags(123456, 123999);
  const oldState = h.getWindowState();
  const resetAt = Date.now();
  h.api.resetSegmentListForDocumentChange();
  assert.strictEqual(h.list.scrollTop, 0, 'new document starts at the top, not old deep scrollTop');
  assert.strictEqual(h.getWindowState(), null, 'old virtual-window anchor is cleared');
  assert.notStrictEqual(h.getWindowState(), oldState);
  assert.strictEqual(h.getUserScrollAt(), 0, 'old user scroll stamp cannot suppress reveal');
  assert.ok(h.getProgrammaticUntil() >= resetAt + 900,
    'reset marks its own scrollTop write as programmatic so the async scroll event cannot look like a user scroll');
  assert.notStrictEqual(h.api.segRowHeight(1), 88, 'document-dependent row heights are not reused across documents');
  testListAnchorPreservedAcrossRerender();
  testNearestScrollDoesNotMoveFullyVisibleRow();
  testEnsureAndRevealScrollBehavior();
  testSingleLineInlineRendering();
  testUnloadedRowsKeepNumbersAndSkeletonContent();

  // E393: segment-list scrollbar visibility is a stable visual-token contract:
  // its own theme-derived capsule track/thumb (independent of --line/glass alpha),
  // wider hit area with a slim painted thumb, and hover/active states.
  function testSegListScrollbarVisibility() {
    const css = fs.readFileSync(path.join(WIN, 'styles.css'), 'utf8');
    const segStart = css.indexOf('#segList {');
    assert.ok(segStart >= 0, '#segList base rule exists');
    const segBlock = css.slice(segStart, css.indexOf('}', segStart) + 1);
    assert.ok(segBlock.includes('scrollbar-gutter: stable'),
      'segment list reserves the scrollbar gutter to avoid row-width jumps');
    assert.ok(!segBlock.includes('scrollbar-color'),
      'standard scrollbar-color must not override the custom thumb/track states');
    const listBaseStart = css.indexOf('.seg-list {');
    const listBase = css.slice(listBaseStart, css.indexOf('}', listBaseStart) + 1);
    assert.ok(listBaseStart >= 0 && !listBase.includes('scrollbar-width'),
      'base .seg-list must not set standard scrollbar-width (Chromium would drop the custom thumb/track)');
    const sbStart = css.indexOf('#segList::-webkit-scrollbar {');
    const sbEnd = css.indexOf('\n.seg.loading', sbStart);
    assert.ok(sbStart >= 0 && sbEnd > sbStart, '#segList scrollbar rules exist');
    const sb = css.slice(sbStart, sbEnd);
    const width = Number((sb.match(/width:\s*(\d+)px/) || [])[1] || 0);
    assert.ok(width >= 10, 'scrollbar hit area is wide enough to grab, got ' + width + 'px');
    assert.ok(/track\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--panel\)/.test(sb),
      'scrollbar track derives from the theme panel color, not glass --line alpha');
    assert.ok(/thumb\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--ink\)/.test(sb),
      'scrollbar thumb derives from the theme ink color');
    assert.ok(!/background:[^;]*--line/.test(sb),
      'scrollbar visibility must not follow the low-contrast --line token');
    assert.ok(sb.includes('background-clip: content-box') && sb.includes('min-height: 36px'),
      'painted thumb is slim inside the wider hit area with a usable minimum length');
    assert.ok(sb.includes('#segList:hover::-webkit-scrollbar-thumb')
      && sb.includes('#segList::-webkit-scrollbar-thumb:hover')
      && sb.includes('#segList::-webkit-scrollbar-thumb:active'),
      'list hover, thumb hover and drag states have distinct visibility');
  }
  testSegListScrollbarVisibility();
  console.log('SEGMENT_LIST_PERF_TEST: PASS');
})();
