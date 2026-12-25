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
  const stats = { paints: 0, renderEditor: 0, termSchedules: [], layoutSync: 0, queries: [] };
  const highlights = new Map();
  const docState = { hasEditor: false, textNodes: [], targetRoot: null };
  let overlay = null;
  // Segment-list rows carry their own copy of the text. A term highlight must
  // never be ranged into these nodes: the list is a read-only projection.
  const segListNodes = [{
    nodeType: 3,
    nodeValue: '译文 术语',
    isConnected: true,
    parentElement: { className: 'seg-tgt', closest: () => null },
  }];
  const segListRoot = {
    isConnected: true,
    className: 'segments',
    closest: () => null,
  };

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
    docState.targetRoot = {
      isConnected: true,
      className: 'line-text target-text',
      closest(sel) {
        if (sel === '.target-text') return docState.targetRoot;
        return null;
      },
    };
    docState.hasEditor = true;
    return node;
  }

  const documentListeners = {};
  const body = { classList: { add: noop, remove: noop, toggle: noop } };
  const showSpacesToggle = {
    checked: false,
    handlers: {},
    addEventListener(type, handler) { this.handlers[type] = handler; },
  };
  const document = {
    body,
    querySelector(sel) {
      if (sel === '#codePane') return pane;
      if (sel === '#codePane .b-target-editor') return docState.hasEditor ? {} : null;
      if (sel === '#showSpacesToggle') return showSpacesToggle;
      return null;
    },
    querySelectorAll(sel) {
      const selector = String(sel);
      stats.queries.push(selector);
      if (selector.includes('#segList')) return [segListRoot];
      if (selector.includes('.target-text')) return docState.hasEditor && docState.targetRoot ? [docState.targetRoot] : [];
      if (selector.includes('.source-text')) return [];
      return [];
    },
    createTreeWalker(root, _show, filter) {
      // punctuation-view's only TreeWalker is the #codePane source scan; each
      // one is one real paint pass. term-highlight creates its own TreeWalker
      // over the target root; if it ever walks the segment list, hand back the
      // list's text node so a leaked range would be observable.
      if (root === pane) stats.paints += 1;
      const nodes = root === segListRoot ? segListNodes : docState.textNodes;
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
      const el = {
        className: '',
        style: {},
        children: [],
        setAttribute() {},
        appendChild(child) { child.parent = el; el.children.push(child); return child; },
        querySelectorAll(sel) {
          const text = String(sel);
          const wantSpace = text.includes('space-dot');
          const wantQuote = text.includes('quote-dot');
          return el.children.filter((child) => {
            const name = String(child.className);
            return (wantSpace && name.includes('space-dot')) || (wantQuote && name.includes('quote-dot'));
          });
        },
        remove() {
          if (!el.parent) return;
          const at = el.parent.children.indexOf(el);
          if (at >= 0) el.parent.children.splice(at, 1);
        },
      };
      return el;
    },
    addEventListener(type, handler) {
      (documentListeners[type] = documentListeners[type] || []).push(handler);
    },
    removeEventListener() {},
    fire(type, event) {
      for (const handler of documentListeners[type] || []) handler(event || { type });
    },
  };

  const prefs = { showSpaces: '0', punctMode: 'weak', punctTip: '0' };
  const storage = {
    getItem(key) {
      if (key === 'serapi:showSpaces') return prefs.showSpaces;
      if (key === 'serapi:punctMode') return prefs.punctMode;
      if (key === 'serapi:punctTip') return prefs.punctTip;
      return null;
    },
    setItem(key, value) {
      if (key === 'serapi:showSpaces') prefs.showSpaces = String(value);
      else if (key === 'serapi:punctMode') prefs.punctMode = String(value);
      else if (key === 'serapi:punctTip') prefs.punctTip = String(value);
    },
  };

  const windowListeners = new Map();
  const resizeObservers = [];
  const fireWindow = (type, event) => {
    for (const handler of windowListeners.get(type) || []) handler(event || { type });
  };
  const context = {
    window: {},
    console, Date, JSON, Array, String, Object, Number, Math, Map, Set, WeakMap, Promise,
    setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout, requestAnimationFrame: fakeRaf,
    performance: { now: () => clock.now },
    NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    CSS: { highlights }, Highlight, Range: FakeRange,
    document,
    addEventListener(type, handler) {
      const list = windowListeners.get(type) || [];
      list.push(handler);
      windowListeners.set(type, list);
    },
    removeEventListener: noop,
  };
  context.window = context;
  context.ResizeObserver = function ResizeObserverStub(callback) {
    this.callback = callback;
    this.observed = [];
    resizeObservers.push(this);
  };
  context.ResizeObserver.prototype.observe = function observe(el) {
    this.observed.push(el);
  };
  context.innerWidth = 1200;
  context.innerHeight = 800;
  vm.createContext(context);
  for (const name of ['term-highlight.js', 'punctuation-view.js', 'segment-detail.js']) {
    vm.runInContext(read(name), context, { filename: name });
  }

  const env = { segments: [], state: { current: 0 } };
  let term = null;
  let quoteEvents = [];
  let selectedHits = [];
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
    quoteTextEvents: (side) => (side === 'target' ? quoteEvents : []),
    rangeOverlapsTerm: (range) => term.overlapsTerm(range),
    scheduleTermHighlights: (opts) => { stats.termSchedules.push(opts || {}); term.schedule(opts); },
    syncTargetEditorLayout: () => { stats.layoutSync += 1; },
  });
  punct.loadPrefs(); // showSpaces=0; punctMode stays weak
  term = context.window.SerapiTermHighlight.create({
    document,
    selectHits: () => selectedHits,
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

  return {
    context, env, stats, highlights, punct, term, makeSeg, select, detail, resolveRead, detailValue,
    paintedRanges, assertPainted, setEditorText, prefs, storage, resizeObservers,
    segListNodes, segListRoot, showSpacesToggle, editorTextNodes: () => docState.textNodes,
    setQuoteEvents: (events) => { quoteEvents = events || []; },
    setHits: (hits) => { selectedHits = hits || []; },
    getOverlay: () => overlay,
    fireDocument: (type, event) => document.fire(type, event),
    fireWindow,
  };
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

  // 7. Highlight range reuse: an unchanged punctuation pass must keep the same
  //    Highlight object instead of replacing it every frame; changed/removed
  //    ranges must replace the old object and clear the registry entry.
  //    The old contract pinned `function sameHighlightRanges` and
  //    `function updateCssHighlight` as source strings.
  {
    const seg = E.makeSeg('k-reuse', 6);
    seg._detailLoaded = true;
    E.env.segments = [seg];
    E.env.state.current = 0;
    E.highlights.clear();
    E.select(seg);
    advance(35); flushFrames();
    E.setEditorText('甲。乙！');
    E.punct.render();
    const first = E.highlights.get('punct-full');
    assert.ok(first && first.items.length === 2,
      'two full-width punctuation glyphs paint two ranges');
    const firstRanges = first.items.slice();
    E.punct.render();
    assert.strictEqual(E.highlights.get('punct-full'), first,
      're-rendering identical ranges reuses the same Highlight object');
    assert.strictEqual(first.items.length, firstRanges.length,
      'the reused Highlight keeps exactly the same ranges');

    E.setEditorText('丙。');
    E.punct.render();
    const second = E.highlights.get('punct-full');
    assert.ok(second && second !== first,
      'changed editor nodes/offsets replace the old Highlight object');
    assert.strictEqual(second.items.length, 1, 'the replacement holds only the current punctuation range');
    assert.ok(!second.items.includes(firstRanges[0]), 'old ranges are not carried into the replacement');

    E.setEditorText('no punctuation here');
    E.punct.render();
    assert.strictEqual(E.highlights.has('punct-full'), false,
      'an empty range set deletes the registry entry instead of leaving stale paint');
  }

  // 8. Overlay reconcile: space dots are updated in place, extra dots are
  //    appended, and leftover dots are removed when the text shrinks; the
  //    overlay itself is sized to the scrollable pane.
  //    The old contract pinned `function reconcilePunctuationOverlay`.
  {
    const seg = E.makeSeg('k-overlay', 7);
    seg._detailLoaded = true;
    E.env.segments = [seg];
    E.env.state.current = 0;
    E.highlights.clear();
    E.select(seg);
    advance(35); flushFrames();
    E.setQuoteEvents([]);
    const spacesToggle = E.showSpacesToggle;
    spacesToggle.checked = true;
    spacesToggle.handlers.change();
    E.setEditorText('a b c');
    E.punct.render();
    const overlay = E.getOverlay();
    assert.ok(overlay, 'rendering creates the punctuation overlay on the pane');
    const spaceNodes = () => overlay.children
      .filter((child) => String(child.className).includes('space-dot'));
    assert.strictEqual(spaceNodes().length, 2, 'two spaces create two overlay dots');
    assert.ok(spaceNodes().every((dot) => dot.className === 'space-dot half'),
      'space dots carry the half-width dot class');
    assert.strictEqual(overlay.style.width, '800px', 'overlay width covers the pane scroll/client width');
    assert.strictEqual(overlay.style.height, '400px', 'overlay height covers the pane scroll/client height');
    const firstDots = spaceNodes().slice();

    E.punct.render();
    assert.strictEqual(spaceNodes().length, 2);
    assert.strictEqual(spaceNodes()[0], firstDots[0], 'an unchanged pass reuses the first overlay dot node');
    assert.strictEqual(spaceNodes()[1], firstDots[1], 'an unchanged pass reuses the second overlay dot node');

    E.setEditorText('a b c d');
    E.punct.render();
    assert.strictEqual(spaceNodes().length, 3, 'a new space appends one more overlay dot');
    assert.strictEqual(spaceNodes()[0], firstDots[0], 'existing overlay dots are reconciled in place (first)');
    assert.strictEqual(spaceNodes()[1], firstDots[1], 'existing overlay dots are reconciled in place (second)');
    const extraDot = spaceNodes()[2];
    assert.ok(extraDot !== firstDots[0] && extraDot !== firstDots[1], 'the extra dot is a new DOM node');

    E.setEditorText('a b');
    E.punct.render();
    assert.strictEqual(spaceNodes().length, 1, 'removing spaces removes the extra overlay nodes');
    assert.strictEqual(spaceNodes()[0], firstDots[0], 'the first reconciled node survives and is reused');
    assert.ok(!overlay.children.includes(firstDots[1]), 'the removed dot is detached from the overlay');
    assert.ok(!overlay.children.includes(extraDot), 'the appended extra dot is detached from the overlay');
    spacesToggle.checked = false;
    spacesToggle.handlers.change();
  }

  // 9. Quote pairs are quiet by default: any stale quote-pair highlight is
  //    cleared, paired quotes paint nothing, and only boundary/error quotes are
  //    marked (both CSS highlight ranges and overlay dots).
  //    The old contract pinned `updateCssHighlight("quote-pair", [])`.
  {
    const seg = E.makeSeg('k-quote', 8);
    seg._detailLoaded = true;
    E.env.segments = [seg];
    E.env.state.current = 0;
    E.highlights.clear();
    E.select(seg);
    advance(35); flushFrames();
    E.prefs.showSpaces = '0';
    E.punct.loadPrefs();
    const node = E.setEditorText('“甲”');
    E.highlights.set('quote-pair', { items: [] });
    const paired = [
      { status: 'paired', node, offset: 0 },
      { status: 'paired', node, offset: 2 },
    ];
    E.setQuoteEvents(paired);
    E.punct.render();
    assert.strictEqual(E.highlights.has('quote-pair'), false,
      'paired quotes leave no quote-pair highlight (quiet default)');
    assert.strictEqual(E.highlights.has('quote-boundary'), false,
      'paired quotes are not painted as boundary warnings');
    assert.strictEqual(E.highlights.has('quote-error'), false,
      'paired quotes are not painted as errors');
    const overlay = E.getOverlay();
    assert.ok(!overlay.children.some((child) => String(child.className).includes('quote-dot')),
      'paired quotes create no overlay dots');

    E.setQuoteEvents([
      paired[0],
      { status: 'boundary', node, offset: 1 },
      { status: 'error', node, offset: 2 },
    ]);
    E.punct.render();
    assert.strictEqual(E.highlights.has('quote-pair'), false,
      'quote-pair stays unset even when unpaired quotes are present');
    const boundary = E.highlights.get('quote-boundary');
    const error = E.highlights.get('quote-error');
    assert.ok(boundary && boundary.items.length === 1, 'one boundary quote paints one boundary range');
    assert.strictEqual(boundary.items[0].startContainer, node, 'the boundary range points at the editor text node');
    assert.strictEqual(boundary.items[0].startOffset, 1, 'the boundary range covers the reported quote offset');
    assert.ok(error && error.items.length === 1, 'one error quote paints one error range');
    assert.strictEqual(error.items[0].startOffset, 2, 'the error range covers the reported quote offset');
    const quoteDots = overlay.children
      .filter((child) => String(child.className).includes('quote-dot'));
    assert.strictEqual(quoteDots.length, 2, 'only the boundary/error quotes get overlay dots');
    assert.ok(quoteDots.every((dot) => !String(dot.className).includes('paired')),
      'no paired quote dot is rendered');
    assert.ok(quoteDots.some((dot) => String(dot.className).includes('boundary')),
      'the boundary quote renders a boundary dot');
    assert.ok(quoteDots.some((dot) => String(dot.className).includes('error')),
      'the error quote renders an error dot');

    E.setQuoteEvents([]);
    E.punct.render();
    assert.ok(!E.highlights.has('quote-boundary') && !E.highlights.has('quote-error'),
      'clearing quote events removes boundary/error paint');
  }

  // 10. Resize/fullscreen: the window resize listener schedules both a
  //     punctuation repaint and a next-frame target overlay re-measure; the
  //     ResizeObserver path re-measures too.
  //     The old contract pinned `requestAnimationFrame(deps.syncTargetEditorLayout)`
  //     and `window.addEventListener("resize"` as source strings.
  {
    E.stats.layoutSync = 0;
    E.stats.paints = 0;
    flushFrames();
    E.fireWindow('resize', { type: 'resize' });
    assert.strictEqual(E.stats.layoutSync, 0,
      'resize defers the overlay re-measure to the next animation frame');
    flushFrames();
    assert.strictEqual(E.stats.layoutSync, 1,
      'resize re-measures the target editor overlay on the next frame');
    assert.strictEqual(E.stats.paints, 1,
      'resize also releases one coalesced punctuation paint pass');

    E.stats.layoutSync = 0;
    assert.ok(E.resizeObservers.length >= 1, 'punctuation init observes layout changes');
    const observer = E.resizeObservers[0];
    assert.ok(observer.observed.includes(E.context.document.body),
      'the layout observer watches the document body');
    assert.ok(observer.observed.length >= 2, 'the layout observer also watches the code pane');
    observer.callback([]);
    flushFrames();
    assert.strictEqual(E.stats.layoutSync, 1,
      'a ResizeObserver tick re-measures the target overlay on the next frame');
  }

  // 11. Term highlight ranges live only in the editor: the segment list is a
  //     read-only projection and must never receive term ranges.
  //     The old contract pinned `!app.includes('#segList .seg-src')` etc.
  {
    const seg = E.makeSeg('k-segl', 9);
    seg._detailLoaded = true;
    seg.tgt = '译文。';
    E.env.segments = [seg];
    E.env.state.current = 0;
    E.highlights.clear();
    E.setQuoteEvents([]);
    E.select(seg);
    advance(35); flushFrames();
    E.stats.queries.length = 0;
    E.stats.paints = 0;
    E.setHits([{ type: 'TB', src: '原文', tgt: '译文' }]);
    E.term.apply({ force: true });
    const painted = E.highlights.get('serapi-term-tgt');
    assert.ok(painted && painted.items.length >= 1,
      'a TB term paints a target highlight range in the editor');
    assert.ok(painted.items.every((range) => E.editorTextNodes().includes(range.startContainer)),
      'every term range points at a live editor text node');
    assert.ok(painted.items.every((range) => range.startContainer !== E.segListNodes[0]),
      'no term range points at the segment-list text node');
    assert.ok(!E.stats.queries.some((selector) => selector.includes('#segList')),
      'term highlighting never queries the segment list as a highlight root');
    E.setHits([]);
    E.term.apply({ force: true });
    flushFrames();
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
