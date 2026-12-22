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
  console.log('SEGMENT_LIST_PERF_TEST: PASS');
})();
