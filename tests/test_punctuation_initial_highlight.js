// E380: punctuation highlights must paint automatically once the selected row's
// detail lifecycle settles. Drives the real segment-detail / term-highlight /
// punctuation-view modules with a fake DOM + deterministic timers/rAF, so the
// lifecycle order is exercised rather than only asserting source strings.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');
const read = (name) => fs.readFileSync(path.join(WS, name), 'utf8');
const noop = () => {};

// ---- deterministic timers, animation frames and clock ----
const clock = { now: 0, timers: new Map(), nextTimer: 1, rafs: new Map(), nextRaf: 1 };
function fakeSetTimeout(fn, ms) {
  const id = clock.nextTimer++;
  clock.timers.set(id, { at: clock.now + (Number(ms) || 0), fn });
  return id;
}
function fakeClearTimeout(id) { clock.timers.delete(id); }
function fakeRaf(cb) {
  const id = clock.nextRaf++;
  clock.rafs.set(id, cb);
  return id;
}
function advance(ms) {
  clock.now += ms;
  for (;;) {
    let due = null;
    for (const [id, timer] of clock.timers) {
      if (timer.at > clock.now) continue;
      if (!due || timer.at < due.timer.at || (timer.at === due.timer.at && id < due.id)) due = { id, timer };
    }
    if (!due) break;
    clock.timers.delete(due.id);
    due.timer.fn();
  }
}
function flushFrames() {
  for (;;) {
    if (!clock.rafs.size) break;
    const batch = [...clock.rafs.values()];
    clock.rafs.clear();
    for (const cb of batch) cb(clock.now);
  }
}

// ---- fake editor DOM (only what punctuation-view + term-highlight read) ----
function Highlight() { this.items = []; }
Highlight.prototype.add = function add(range) { this.items.push(range); };
Highlight.prototype.clear = function clear() { this.items = []; };
Highlight.prototype.delete = function del(range) {
  this.items = this.items.filter((item) => item !== range);
};
Object.defineProperty(Highlight.prototype, 'size', { get() { return this.items.length; } });
function FakeRange() {}
FakeRange.START_TO_END = 1;
FakeRange.END_TO_START = 2;

function makeEnv() {
  const stats = { paints: 0, renderEditor: 0, termSchedules: [] };
  const highlights = new Map();
  const docState = { hasEditor: false, textNodes: [] };
  let overlay = null;

  const pane = {
    id: 'codePane',
    style: {},
    addEventListener: noop,
    removeEventListener: noop,
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth: 800,
    clientWidth: 800,
    scrollHeight: 400,
    clientHeight: 400,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400 }),
    querySelector(sel) { return sel === '.punct-overlay' ? overlay : null; },
    appendChild(el) { if (el && el.className === 'punct-overlay') overlay = el; return el; },
    querySelectorAll() { return []; },
  };

  function setEditorText(text) {
    for (const node of docState.textNodes) node.isConnected = false;
    const node = {
      nodeType: 3,
      nodeValue: String(text),
      isConnected: true,
      parentElement: {
        className: 'line-text target-text',
        closest(sel) {
          if (sel.includes('tag-pill') || sel.includes('punct-overlay')) return null;
          if (sel.includes('line-text')) return this;
          return null;
        },
      },
    };
    docState.textNodes = [node];
    docState.hasEditor = true;
    return node;
  }

  const documentListeners = {};
  const body = { classList: { add: noop, remove: noop, toggle: noop } };
  const document = {
    body,
    querySelector(sel) {
      if (sel === '#codePane') return pane;
      if (sel === '#codePane .b-target-editor') return docState.hasEditor ? {} : null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes('.source-text') || sel.includes('.target-text')) return [];
      return [];
    },
    createTreeWalker(root, _show, filter) {
      // punctuation-view's only TreeWalker is the #codePane source scan; each
      // one is one real paint pass. term-highlight roots are intentionally [].
      if (root === pane) stats.paints += 1;
      const nodes = docState.textNodes;
      let index = -1;
      return {
        get currentNode() { return nodes[index]; },
        nextNode() {
          index += 1;
          while (index < nodes.length) {
            const node = nodes[index];
            const verdict = filter && typeof filter.acceptNode === 'function'
              ? filter.acceptNode(node) : 1;
            if (verdict === 1) return node;
            index += 1;
          }
          return null;
        },
      };
    },
    createRange() {
      return {
        startContainer: null,
        startOffset: 0,
        endContainer: null,
        endOffset: 0,
        setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
        setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 8, height: 16, right: 8, bottom: 16 }; },
        compareBoundaryPoints() { return 0; },
      };
    },
    createElement() {
      return {
        className: '',
        style: {},
        children: [],
        setAttribute() {},
        appendChild(child) { this.children.push(child); return child; },
        querySelectorAll(sel) {
          const key = sel.includes('space-dot') ? 'space-dot' : 'quote-dot';
          return this.children.filter((child) => String(child.className).includes(key));
        },
        remove() {},
      };
    },
    addEventListener(type, handler) {
      (documentListeners[type] = documentListeners[type] || []).push(handler);
    },
    removeEventListener() {},
    fire(type, event) {
      for (const handler of documentListeners[type] || []) handler(event || { type });
    },
  };

  const storage = {
    getItem(key) {
      if (key === 'serapi:showSpaces') return '0';
      return null;
    },
    setItem: noop,
  };

  const context = {
    window: {},
    console, Date, JSON, Array, String, Object, Number, Math, Map, Set, WeakMap, Promise,
    setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout, requestAnimationFrame: fakeRaf,
    performance: { now: () => clock.now },
    NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    CSS: { highlights }, Highlight, Range: FakeRange,
    document,
    addEventListener: noop,
    removeEventListener: noop,
  };
  context.window = context;
  context.innerWidth = 1200;
  context.innerHeight = 800;
  vm.createContext(context);
  for (const name of ['term-highlight.js', 'punctuation-view.js', 'segment-detail.js']) {
    vm.runInContext(read(name), context, { filename: name });
  }

  const env = { segments: [], state: { current: 0 } };
  let term = null;
  const punctKind = (ch) => {
    if ('。！？，、；：'.includes(ch)) return 'full';
    if (',.;:!?'.includes(ch)) return 'half';
    if (ch === ' ' || ch === '\u3000' || ch === '\u00a0') return 'space';
    return '';
  };
  const isSpaceChar = (ch) => ch === ' ' || ch === '\u3000' || ch === '\u00a0';
  const punct = context.window.SerapiPunctuationView.create({
    document,
    window: context,
    storage,
    getSegments: () => env.segments,
    getState: () => env.state,
    isSpaceChar,
    punctKind,
    punctReplacement: () => '',
    punctName: () => '',
    quoteTextEvents: () => [],
    rangeOverlapsTerm: (range) => term.overlapsTerm(range),
    scheduleTermHighlights: (opts) => { stats.termSchedules.push(opts || {}); term.schedule(opts); },
    syncTargetEditorLayout: noop,
  });
  punct.loadPrefs(); // showSpaces=0; punctMode stays weak
  term = context.window.SerapiTermHighlight.create({
    document,
    selectHits: () => [],
    scheduleHighlightView: () => punct.scheduleHighlight(),
    Range: FakeRange,
    Highlight,
  });
  // initPunctuationUI registers the real compositionstart/compositionend and
  // selection listeners; the fake document records them so IME behavior can be
  // driven through those listeners (not by poking module internals).
  punct.init();
  flushFrames(); // initial init paint; every behavior block resets stats first

  let pendingRead = null;
  const host = {
    invokeEngineApi(method) {
      assert.strictEqual(method, 'readSegment');
      return new Promise((resolve) => { pendingRead = resolve; });
    },
    sidecar: {
      call: async (method, payload) => {
        assert.strictEqual(method, 'workspace.normalize_segment');
        return { ok: true, result: { ok: true, segment: payload.segment } };
      },
    },
  };
  context.serapiHost = host;

  const ctx = {
    get workspaceSource() { return 'engine-listRows'; },
    get segments() { return env.segments; },
    get state() { return env.state; },
    get virtualPriorityUntil() { return 0; },
    set virtualPriorityUntil(_v) {},
    get qaIssues() { return []; },
    set qaIssues(_v) {},
    get hits() { return []; },
    set hits(_v) {},
  };
  const rowSwitch = {
    capture: (seg) => ({ key: seg.key }),
    beginRequest: (selection) => ({ selection }),
    isCurrent: () => true,
    begin: noop,
    invalidate: noop,
  };
  const segmentDetailCache = new Map();
  const detail = context.window.SerapiSegmentDetail.create({
    document,
    window: context,
    ctx,
    rowSwitch,
    RowCore: { rawTokens: () => [] },
    TagCore: { canonicalize: (tokens) => tokens, hasWritableNativeRef: () => false },
    textProjection: null,
    segmentDetailCache,
    segmentDetailInFlight: new Map(),
    SEGMENT_DETAIL_CACHE_TTL_MS: 15000,
    PERF_ON: false,
    perfAdd: noop,
    loadVirtualBlock: async () => {},
    renderEditor: (seg) => {
      stats.renderEditor += 1;
      setEditorText(String(seg.tgt || '译文。'));
      // editor-render.js ends every real render with this same schedule.
      term.schedule({ force: true });
    },
    applyTermHighlights: () => { term.apply(); },
    scheduleTermHighlights: (opts) => { stats.termSchedules.push(opts || {}); term.schedule(opts); },
    scheduleAmbientWork: noop,
    markDraftPending: () => false,
    renderSegmentList: noop,
    loadHitsForSegment: async () => {},
    loadContextForSegment: noop,
    scheduleLiveQaLint: noop,
    scheduleHitsPrefetch: noop,
    nextVisibleSegmentFrom: () => null,
    targetStateText: () => '',
    applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}),
    toast: noop,
    $: () => ({ textContent: '' }),
    isComposing: () => false,
  });

  function makeSeg(key, no) {
    return {
      no, key,
      src: '原文。', srcLines: ['原文。'],
      tgt: '译文。', tgtLines: ['译文。'],
      status: 'edited', locked: false,
      _virtual: false, _loading: false,
      _detailLoaded: false, _detailLoading: false, _detailUnavailable: false,
      _userEdited: false, _localEditSeq: 0,
    };
  }
  function select(seg) {
    env.state.current = env.segments.indexOf(seg);
    // selectSegment sets the loading flag before the provisional renderEditor.
    if (!seg._detailLoaded) { seg._detailLoading = true; seg._detailUnavailable = false; }
    stats.renderEditor += 1;
    setEditorText(String(seg.tgt || '译文。'));
    term.schedule({ force: true });
  }
  function resolveRead(result) {
    assert.ok(pendingRead, 'a readSegment request must be pending');
    const resolve = pendingRead;
    pendingRead = null;
    resolve(result);
  }
  function detailValue(seg, tgt) {
    return {
      ok: true,
      value: {
        no: seg.no, key: seg.key,
        src: '原文。', srcLines: ['原文。'],
        tgt: tgt || '译文。', tgtLines: [tgt || '译文。'],
        tokens: [],
      },
    };
  }
  function paintedRanges() {
    const highlight = highlights.get('punct-full');
    if (!highlight) return [];
    return highlight.items || Array.from(highlight);
  }
  function assertPainted(label) {
    const ranges = paintedRanges();
    assert.ok(ranges.length > 0, label + ': punct-full ranges were painted');
    assert.ok(ranges.every((range) => range.startContainer && range.startContainer.isConnected
      && docState.textNodes.includes(range.startContainer)),
    label + ': painted ranges point at the live editor DOM');
  }

  return { context, env, stats, highlights, punct, term, makeSeg, select, detail, resolveRead, detailValue, paintedRanges, assertPainted, fireDocument: (type, event) => document.fire(type, event) };
}

const E = makeEnv();

(async () => {
  // 1. Provisional render while detail is loading must not paint. A slow detail
  // failure keeps the already-painted body (no renderEditor), then releases
  // exactly one coalesced highlight pass once _detailLoading clears.
  {
    const seg = E.makeSeg('k-fail', 1);
    E.env.segments = [seg];
    E.highlights.clear();
    E.stats.paints = 0;
    E.stats.renderEditor = 0;
    E.select(seg);
    assert.strictEqual(seg._detailLoading, true);
    const load = E.detail.load(0);
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 0, 'provisional render does not paint while detail is loading');
    assert.strictEqual(E.stats.renderEditor, 1);
    E.resolveRead({ ok: false, error: 'synthetic-detail-fail' });
    await load;
    assert.strictEqual(seg._detailLoading, false);
    assert.strictEqual(seg._detailUnavailable, true);
    assert.strictEqual(E.stats.renderEditor, 1, 'failed detail must not repaint the already-painted editor');
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'detail failure releases exactly one highlight pass after loading clears');
    E.assertPainted('detail failure');
    advance(100); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'no second highlight pass after failure settles');
  }

  // 2. Provisional render -> slow detail success -> authoritative renderEditor.
  // The detail-success render must reschedule the shared pass exactly once.
  {
    const seg = E.makeSeg('k-ok', 2);
    E.env.segments = [seg];
    E.highlights.clear();
    E.stats.paints = 0;
    E.stats.renderEditor = 0;
    E.select(seg);
    const load = E.detail.load(0);
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 0, 'no provisional paint on the success path');
    E.resolveRead(E.detailValue(seg, '译文。'));
    await load;
    assert.strictEqual(seg._detailLoaded, true);
    assert.strictEqual(seg._detailLoading, false);
    assert.strictEqual(E.stats.renderEditor, 2, 'detail success re-renders the authoritative body');
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'detail-success render schedules one coalesced highlight pass');
    E.assertPainted('detail success');
    advance(100); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'no duplicate pass after detail success');
  }

  // 3. Typing while detail is in flight: input's own paint is skipped while
  // _detailLoading is true, and localEditing success does not renderEditor.
  // The lifecycle boundary must still release one pass after the read settles.
  {
    const seg = E.makeSeg('k-edit', 3);
    E.env.segments = [seg];
    E.highlights.clear();
    E.stats.paints = 0;
    E.stats.renderEditor = 0;
    E.select(seg);
    const load = E.detail.load(0);
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 0);
    seg._userEdited = true;
    seg._localEditSeq = 1;
    seg.tgt = '译文。x';
    seg.tgtLines = ['译文。x'];
    // editor-input.handle calls schedulePunctuationView() directly; model it
    // through the controller's public schedule entry.
    E.punct.schedule();
    flushFrames();
    assert.strictEqual(E.stats.paints, 0, 'input paint is skipped while the provisional body is still loading');
    E.resolveRead(E.detailValue(seg, 'server copy'));
    await load;
    assert.strictEqual(seg._detailLoading, false);
    assert.strictEqual(seg._userEdited, true);
    assert.strictEqual(E.stats.renderEditor, 1, 'local editing keeps the live DOM (no detail re-render)');
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'local-editing detail success releases exactly one highlight pass');
    E.assertPainted('local editing');
  }

  // 4. Cached / already-loaded row reselect: no loading flash guard is set;
  // the post-render term schedule paints once.
  {
    const seg = E.makeSeg('k-cached', 4);
    seg._detailLoaded = true;
    E.env.segments = [seg];
    E.highlights.clear();
    E.stats.paints = 0;
    E.stats.renderEditor = 0;
    E.select(seg);
    assert.strictEqual(seg._detailLoading, false, 'detailLoaded row never enters the loading guard');
    await E.detail.load(0);
    advance(35); flushFrames();
    assert.strictEqual(E.stats.renderEditor, 1);
    assert.strictEqual(E.stats.paints, 1, 'cached/reselect schedules the post-render highlight pass once');
    E.assertPainted('cached reselect');
  }

  // 5. The scheduler still coalesces same-frame requests and repeated term
  // debounce requests into one paint pass (no second independent loop).
  {
    const before = E.stats.paints;
    E.punct.schedule(); E.punct.schedule(); E.punct.schedule();
    flushFrames();
    assert.strictEqual(E.stats.paints - before, 1, 'same-frame highlight requests coalesce into one pass');
    const beforeTerm = E.stats.paints;
    E.term.schedule({ force: true }); E.term.schedule({ force: true });
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints - beforeTerm, 1, 'repeated term-highlight debounce requests coalesce into one pass');

    // A punctuation request and the term-highlight debounce landing in the
    // same frame must share the one pending rAF: a second independent paint
    // channel would render this as two passes.
    const beforeShared = E.stats.paints;
    E.punct.schedule();
    E.term.schedule({ force: true });
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints - beforeShared, 1,
      'punctuation and term-highlight requests share one coalesced highlight pass');
  }

  // 6. IME composition: the shared scheduler must not paint while a
  // composition is active (input/term requests are dropped, not queued into a
  // second channel); the real compositionend listener releases exactly one
  // pass and re-arms target-only term highlights.
  {
    const seg = E.makeSeg('k-ime', 5);
    seg._detailLoaded = true;
    E.env.segments = [seg];
    E.env.state.current = 0;
    E.highlights.clear();
    E.stats.paints = 0;
    E.stats.termSchedules.length = 0;
    E.select(seg);
    advance(35); flushFrames();
    assert.ok(E.stats.paints >= 1, 'baseline paint before composition');
    E.stats.paints = 0;
    E.stats.termSchedules.length = 0;
    E.fireDocument('compositionstart');
    E.punct.schedule();
    flushFrames();
    assert.strictEqual(E.stats.paints, 0, 'IME composition blocks the shared highlight pass');
    E.term.schedule({ force: true });
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 0,
      'term-highlight debounce is also dropped while the IME composition is active');
    E.fireDocument('compositionend');
    flushFrames();
    assert.strictEqual(E.stats.paints, 1,
      'compositionend releases exactly one coalesced highlight pass');
    E.assertPainted('after compositionend');
    assert.ok(E.stats.termSchedules.some((opts) => opts && opts.targetOnly === true),
      'compositionend re-arms target-only term highlights');
    advance(35); flushFrames();
    assert.strictEqual(E.stats.paints, 1, 'compositionend does not leave a second paint pass queued');
  }

  // ---- wiring / ownership guards ----
  // The behavior blocks above execute the real punctuation-view /
  // term-highlight / segment-detail modules with the real rAF + timer clock,
  // so the coalescing, IME guard, shared channel and no-render detail re-arm
  // are behavior-tested. What remains below is genuine wiring the in-file
  // harness stubs out: editor-render must re-arm the same shared highlight
  // path (never a second punctuation channel), and app.js must inject the
  // scheduler into segment-detail.
  const editorRender = read('editor-render.js');
  const app = read('app.js');
  assert.ok(editorRender.includes('scheduleTermHighlights({ force: true })'),
    'renderEditor re-arms the shared term/punctuation highlight path after a render');
  assert.ok(!editorRender.includes('schedulePunctuationView') && !editorRender.includes('renderPunctuationView'),
    'editor-render does not start a second independent punctuation paint');
  const sdStart = app.indexOf('function getSegmentDetailController()');
  const sdEnd = app.indexOf('return segmentDetailController;', app.indexOf('factory.create({', sdStart));
  assert.ok(sdStart > 0 && sdEnd > sdStart && /scheduleTermHighlights/.test(app.slice(sdStart, sdEnd)),
    'app.js wires scheduleTermHighlights into segment-detail');

  console.log('PUNCTUATION_INITIAL_HIGHLIGHT_TEST: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
