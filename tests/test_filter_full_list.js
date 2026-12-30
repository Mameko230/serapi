// Filter results must be a complete static list: no virtual window, no scroll
// triggered block loads, and selection updates must not rebuild the whole list.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SEGMENT_LIST = path.join(__dirname, '..', 'electron', 'workspace', 'segment-list.js');

function makeHarness(initialFilterActive) {
  let filterActive = initialFilterActive;
  let windowState = null;
  let writes = 0;
  const calls = { virtualLoad: 0, scheduleVirtual: 0, renderHtml: 0 };
  const segs = Array.from({ length: 900 }, (_, i) => ({
    no: i + 1, key: String(i), src: 'source ' + i, tgt: 'target ' + i,
    srcLines: ['source'], tgtLines: ['target'], status: 'edited', rate: 100,
    srcTags: [], tgtTags: [], locked: false,
  }));
  const hits = segs.slice(0, 600);
  let html = '';
  const scrollHandlers = [];
  const list = {
    clientHeight: 600, scrollTop: 0,
    get innerHTML() { return html; },
    set innerHTML(value) { html = String(value); writes += 1; },
    get childElementCount() { return (html.match(/class="seg /g) || []).length; },
    querySelectorAll(selector) {
      if (selector === '.seg') return [];
      if (selector === '.seg.active') return [];
      return [];
    },
    querySelector() { return null; },
    addEventListener(type, handler) { if (type === 'scroll') scrollHandlers.push(handler); },
    getBoundingClientRect() { return { top: 0, bottom: 600 }; },
  };
  const document = {
    querySelector(selector) {
      if (selector === '#segList') return list;
      return { textContent: '', hidden: true, classList: { toggle() {} } };
    },
    querySelectorAll() { return []; },
  };
  document.addEventListener = () => {};
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout, clearTimeout, document,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(SEGMENT_LIST, 'utf8'), context);
  const state = { current: 0, currentLine: 0 };
  const api = context.SerapiSegmentList.create({
    document,
    $: (selector) => document.querySelector(selector),
    esc: (value) => String(value),
    state,
    getSegments: () => segs,
    perfOn: false, perfAdd: () => {}, uiConfig: {},
    segRowEstimate: () => 64, segWindowThreshold: 500, segWindowOverscan: 0,
    segRowHeights: new Map(),
    statusClassOf: () => '', statusLabel: () => '', normalizeStatus: (v) => v,
    applySnapshot: () => {}, localEditState: null, saveDraft: () => {}, textProjection: null,
    loadVirtualBlock: () => { calls.virtualLoad += 1; },
    scheduleVirtualScroll: () => { calls.scheduleVirtual += 1; },
    visibleSegments: () => filterActive ? hits : segs,
    renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(),
    getFilterMeta: () => ({ total: 900 }),
    getFilterBusy: () => false,
    getFilterIsActive: () => filterActive,
    getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => {},
    getVirtualRowsEnabled: () => true,
    getSegWindowState: () => windowState,
    setSegWindowState: (value) => { windowState = value; },
    getVirtualTotal: () => segs.length,
    getSegListUserScrollAt: () => 0, setSegListUserScrollAt: () => {},
    getSegProgrammaticScrollUntil: () => 0, setSegProgrammaticScrollUntil: () => {},
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentRowTotal: () => segs.length, setDocumentRowTotal: () => {},
  });
  return { api, list, segs, state, calls, scrollHandlers,
    setFilterActive(value) { filterActive = value; },
    getWrites: () => writes, getWindowState: () => windowState };
}

function countRows(html) { return (html.match(/class="seg /g) || []).length; }

// Control: without a filter, a >500-row document still uses the virtual window.
{
  const h = makeHarness(false);
  h.api.renderSegmentList();
  assert.ok(h.getWindowState(), 'unfiltered long document still uses the virtual window');
  assert.ok(countRows(h.list.innerHTML) < h.segs.length, 'unfiltered list is windowed');
}

// Filter active: all 600 hits are present at once, no virtual window, and
// scrolling near both edges never loads virtual blocks or schedules one.
{
  const h = makeHarness(true);
  h.api.renderSegmentList();
  assert.strictEqual(h.getWindowState(), null, 'active filter must not keep a virtual window');
  assert.strictEqual(countRows(h.list.innerHTML), 600, 'all filtered hits are rendered in the list');
  h.list.scrollTop = 0;
  h.list.scrollTop = 100000;
  for (const handler of h.scrollHandlers) handler();
  assert.strictEqual(h.calls.virtualLoad, 0, 'filtered list scrolling must not load virtual blocks');
  assert.strictEqual(h.calls.scheduleVirtual, 0, 'filtered list scrolling must not schedule virtual scroll');
}

// Same filter selection: changing active row does not rebuild the full DOM.
{
  const h = makeHarness(true);
  h.api.renderSegmentList();
  const writesAfterFirst = h.getWrites();
  const htmlBefore = h.list.innerHTML;
  h.state.current = 3;
  h.api.renderSegmentList();
  assert.strictEqual(h.getWrites(), writesAfterFirst,
    'selecting a row inside an already rendered filtered list must not rebuild the list');
  assert.strictEqual(h.list.innerHTML, htmlBefore, 'the static filtered list DOM is preserved');
}

// Persisted-but-not-restored draft hits show a pending-restore marker without
// changing their server summary; pending verification never shows it.
{
  const h = makeHarness(true);
  h.segs[0]._localDraftPending = true;
  h.api.renderSegmentList({ force: true });
  assert.ok(h.list.innerHTML.includes('待恢复'), 'persisted draft row is marked for restore');
  h.segs[0]._localDraftPending = false;
  h.segs[0]._confirmSettling = true;
  h.segs[0]._dirty = true;
  h.segs[0]._userEdited = true;
  h.api.renderSegmentList({ force: true });
  assert.ok(!h.list.innerHTML.includes('待恢复'), 'pending verification is not a pending-restore draft');
}

// Clearing a deep-scrolled static filter list must clamp back into the real
// virtual range instead of producing an empty window with undefined spacer.
{
  const h = makeHarness(true);
  h.api.renderSegmentList();
  h.list.scrollTop = 167148;
  h.setFilterActive(false);
  h.api.renderSegmentList();
  assert.ok(h.getWindowState(), 'clearing filter restores the virtual window');
  assert.ok(h.getWindowState().start < h.getWindowState().end,
    'clamped virtual window has visible rows');
  assert.ok(!h.list.innerHTML.includes('undefined'), 'spacer height must be finite');
  assert.ok(/class="seg /.test(h.list.innerHTML), 'unfiltered rows are rendered after clearing');
}

console.log('FILTER_FULL_LIST_TEST: PASS');
