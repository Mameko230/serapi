// Segment detail: response gating and native source identity preservation.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math,
  setTimeout, clearTimeout, Promise, performance: { now: () => 0 },
};
context.window = context;
context.window.serapiHost = {
  invokeEngineApi: async () => null,
  sidecar: { call: async () => null },
};
vm.createContext(context);
for (const name of ['row-switch-orchestrator.js', 'row-core.js', 'tag-core.js', 'segment-detail.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

const noop = () => {};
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
    segmentDetailCache, segmentDetailInFlight: new Map(),
    SEGMENT_DETAIL_CACHE_TTL_MS: 15000, PERF_ON: false, perfAdd: noop,
    loadVirtualBlock: async () => {}, renderEditor: () => calls.push('render'),
    applyTermHighlights: noop, scheduleAmbientWork: noop, restoreDraft: () => false,
    renderSegmentList: noop, loadHitsForSegment: async () => {},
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
  const earlyHarness = harness(earlyTyping, serverDetail);
  await earlyHarness.api.load(0);
  assert.strictEqual(earlyTyping._serverTgt, 'server-base',
    'localEditing branch must record the server baseline for drafts');

  console.log('SEGMENT_DETAIL_TEST: PASS');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
