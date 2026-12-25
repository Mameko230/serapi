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
function harness(seg, detail) {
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
  const api = context.window.SerapiSegmentDetail.create({
    document: { querySelector: () => null }, window: context.window,
    ctx: {
      get workspaceSource() { return 'engine-listRows'; },
      get segments() { return segments; }, get state() { return state; },
      get virtualPriorityUntil() { return 0; }, set virtualPriorityUntil(v) {},
      get qaIssues() { return []; }, set qaIssues(v) {},
      get hits() { return []; }, set hits(v) {},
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
    loadContextForSegment: noop, scheduleLiveQaLint: noop, scheduleHitsPrefetch: noop,
    nextVisibleSegmentFrom: () => null, targetStateText: () => '', applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}), toast: () => {}, $: () => ({ textContent: '' }),
  });
  return { api, calls };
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

async function main() {
  const unavailable = { no: 1, key: 'k1', _virtual: false, _detailLoaded: false, _detailLoading: false };
  const first = harness(unavailable, null);
  await first.api.load(0);
  assert.strictEqual(unavailable._detailUnavailable, true);
  assert.strictEqual(unavailable._detailLoading, false);
  assert.ok(first.calls.includes('render'));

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

  console.log('SEGMENT_DETAIL_TEST: PASS');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
