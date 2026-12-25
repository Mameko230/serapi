// E288（P0-03 不丢译文）：整快照替换（applySnapshot）只保留 status，非活动行
// 的未保存编辑必须按 key 捕获并在替换后恢复到新段对象上，替换前尽力落盘草稿。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String, Number, Map };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'local-edit-state.js'), 'utf8'), context);
const L = context.window.SerapiLocalEditState;
assert(L && typeof L.capture === 'function' && typeof L.restore === 'function', 'module exports capture/restore');

const savedDrafts = [];
const saveDraft = (seg, lines) => savedDrafts.push({ key: String(seg.key), lines: lines.slice() });

// 1) 脏行被捕获、干净行/虚拟行被跳过。E293：tgtRuns 为文本权威源，
// fixture 保持 runs/lines 一致（lines 由 runs 推导）。
const segs = [
  { key: '1', no: 1, tgt: 'server-1', tgtLines: ['server-1'], _dirty: false, _userEdited: false },
  { key: '2', no: 2, tgt: 'typed text', tgtLines: ['typed', 'text'],
    tgtRuns: [[{ t: 'text', v: 'typed' }], [{ t: 'text', v: 'text' }]],
    _dirty: true, _userEdited: true, _localEditSeq: 4, _serverTgt: 'server-2' },
  { key: '3', no: 3, _virtual: true, _dirty: true },
  { key: '4', no: 4, tgt: 'w', tgtLines: ['w'], tgtRuns: [[{ t: 'text', v: 'w' }]],
    _localWrittenTgt: 'w', _dirty: false, _userEdited: false },
];
const states = L.capture(segs, saveDraft);
assert.strictEqual(states.size, 2, '捕获脏行 + 写回权威行，跳过干净行与虚拟行');
assert.deepStrictEqual([...states.keys()], ['2', '4']);
assert.deepStrictEqual(savedDrafts.map(d => d.key), ['2', '4'], '捕获时尽力落盘草稿');
assert.deepStrictEqual(JSON.parse(JSON.stringify(savedDrafts[0].lines)), ['typed', 'text'], '落盘草稿行为 runs 推导文本');

// 2) 整快照替换（全新对象，模拟 applySnapshot 的 setSegments）后恢复
const replaced = [
  { key: '1', no: 1, tgt: 'server-1', tgtLines: ['server-1'], status: 'confirmed' },
  { key: '2', no: 2, tgt: 'server-2', tgtLines: ['server-2'], status: 'edited' },
  { key: '4', no: 4, tgt: 'w2', tgtLines: ['w2'], status: 'edited' },
];
const restored = L.restore(replaced, states);
assert.strictEqual(restored, 2, '按 key 恢复两个本地编辑行');
assert.strictEqual(replaced[1].tgt, 'typed text', '恢复未保存译文 model');
assert.deepStrictEqual(JSON.parse(JSON.stringify(replaced[1].tgtLines)), ['typed', 'text']);
assert.strictEqual(replaced[1]._dirty, true, '恢复 _dirty 保护标记');
assert.strictEqual(replaced[1]._userEdited, true, '恢复 _userEdited 保护标记');
assert.strictEqual(replaced[1]._localEditSeq, 4, '恢复 _localEditSeq');
assert.strictEqual(replaced[1]._serverTgt, 'server-2', '恢复草稿基线');
assert.strictEqual(replaced[1]._localWrittenTgt, undefined);
assert.strictEqual(replaced[0].status, 'confirmed', '未编辑行保持快照状态');
assert.strictEqual(replaced[0].tgt, 'server-1', '未编辑行不被触碰');

// 3) tgtLines 被防御性拷贝：捕获后改原段行不影响已捕获快照
segs[1].tgtLines.push('later-keystroke');
assert.deepStrictEqual(JSON.parse(JSON.stringify(states.get('2').tgtLines)), ['typed', 'text']);

// 4) 快照中不存在的行（窗口滑出/跨文档）静默跳过，不抛错
const gone = L.restore([{ key: '9' }], states);
assert.strictEqual(gone, 0);

// 5) 空输入
assert.strictEqual(L.restore([], null), 0);
assert.strictEqual(L.capture(null, saveDraft).size, 0);

// 6) E293 自愈：tgtLines 含旧版徽章污染而 runs 干净 → 捕获态以 runs 重建纯文本，
// 且文本与服务端基线一致时清除假脏标记（写回权威行除外）。
const polluted = [{ key: '5', no: 5, tgt: 'clean text·badge', tgtLines: ['clean text·badge'],
  tgtRuns: [[{ t: 'text', v: 'clean text' }]], _dirty: true, _userEdited: true, _serverTgt: 'clean text' }];
const healedStates = L.capture(polluted, saveDraft);
const healed5 = healedStates.get('5');
assert.strictEqual(healed5.tgt, 'clean text', '污染文本按 runs 重建');
assert.deepStrictEqual(JSON.parse(JSON.stringify(healed5.tgtLines)), ['clean text']);
assert.strictEqual(healed5._dirty, false, '等于基线时假脏标记被清除');
assert.strictEqual(healed5._userEdited, false);
const written = [{ key: '6', no: 6, tgt: 'w·badge', tgtLines: ['w·badge'],
  tgtRuns: [[{ t: 'text', v: 'w' }]], _dirty: true, _userEdited: true,
  _serverTgt: 'w', _localWrittenTgt: 'w' }];
const writtenStates = L.capture(written, saveDraft);
assert.strictEqual(writtenStates.get('6')._dirty, true, '写回权威期间不清保护标记');
assert.strictEqual(writtenStates.get('6')._localWrittenTgt, 'w');

// 7) E288 同类：非虚拟窗口滑动（applySegmentWindow / loadMoreSegments）也会整份
// 替换 segments；非活动脏行的本地编辑与草稿必须在替换后保留。
function makeWindowSwapHarness() {
  const win = { window: {}, console, JSON, Object, Array, String, Number, Date, Map, Set, Math, Promise };
  win.window = win;
  vm.createContext(win);
  for (const file of ['local-edit-state.js', 'segment-list.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), win);
  }
  const oldSegments = [
    { key: '1', no: 1, tgt: 'server-1-old', tgtLines: ['server-1-old'], _dirty: false, _userEdited: false },
    { key: '2', no: 2, tgt: 'local-2', tgtLines: ['local-2'], _dirty: true, _userEdited: true,
      _localEditSeq: 5, _serverTgt: 'server-2-old' },
    { key: '3', no: 3, tgt: 'server-3-old', tgtLines: ['server-3-old'], _dirty: false, _userEdited: false },
  ];
  const fresh = [
    { key: '1', no: 1, tgt: 'server-1', tgtLines: ['server-1'], status: 'edited' },
    { key: '2', no: 2, tgt: 'server-2', tgtLines: ['server-2'], status: 'edited' },
    { key: '3', no: 3, tgt: 'server-3', tgtLines: ['server-3'], status: 'edited' },
    { key: '4', no: 4, tgt: 'server-4', tgtLines: ['server-4'], status: 'edited' },
  ];
  let segments = oldSegments;
  let total = 8;
  const state = { current: 0, currentLine: 0 };
  const savedDrafts = [];
  const requests = [];
  const listEl = {
    dataset: {}, scrollTop: 0, innerHTML: '', addEventListener() {},
    getBoundingClientRect: () => ({ top: 0, bottom: 600 }),
    querySelector: () => null, querySelectorAll: () => [],
  };
  const countEl = { textContent: '' };
  const returnBtn = { hidden: true, textContent: '' };
  const documentStub = {
    querySelector: (selector) => (selector === '#segList' ? listEl : selector === '#segReturn' ? returnBtn : null),
  };
  const dollar = (selector) => (selector === '#segList' ? listEl : selector === '#segReturn' ? returnBtn : countEl);
  win.serapiHost = {
    invokeEngineApi: async (name, args) => {
      assert.strictEqual(name, 'windowRows');
      requests.push(args);
      return { ok: true, value: { ok: true, total, rows: fresh.map((seg) => ({ rowNo: seg.no })) } };
    },
    sidecar: {
      call: async (name) => {
        assert.strictEqual(name, 'workspace.normalize');
        return { ok: true, result: { segments: fresh.map((seg) => Object.assign({}, seg)) } };
      },
    },
  };
  const api = win.SerapiSegmentList.create({
    document: documentStub, $: dollar,
    esc: (value) => String(value), state, getSegments: () => segments,
    perfOn: false, perfAdd: () => {}, uiConfig: {}, segRowEstimate: () => 20,
    segWindowThreshold: 100, segWindowOverscan: 10, segRowHeights: {},
    statusClassOf: () => '', statusLabel: (value) => String(value || ''), normalizeStatus: (value) => value,
    renderContext: () => {},
    applySnapshot: (snapshot) => { segments = snapshot.segments; return true; },
    localEditState: win.SerapiLocalEditState,
    saveDraft: (seg, lines, tokens) => savedDrafts.push({ key: String(seg.key), lines: lines.slice(), tokens }),
    textProjection: { cleanText: () => ({ lines: [], joined: '' }) },
    loadVirtualBlock: () => {}, scheduleVirtualScroll: () => {}, visibleSegments: () => segments,
    renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(), getFilterMeta: () => null, getFilterBusy: () => false,
    getFilterIsActive: () => false, getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => {}, getVirtualRowsEnabled: () => false,
    getSegWindowState: () => ({}), setSegWindowState: () => {}, getVirtualTotal: () => 0,
    getSegListUserScrollAt: () => 0, setSegListUserScrollAt: () => {},
    getSegProgrammaticScrollUntil: () => 0, setSegProgrammaticScrollUntil: () => {},
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = value; },
  });
  win.requestAnimationFrame = () => 1;
  return { api, getSegments: () => segments, requests, savedDrafts, state };
}

function assertLocalEditSurvivedWindowSwap(label, harness) {
  assert.strictEqual(harness.getSegments()[0].tgt, 'server-1', label + ' replaces rows with the new snapshot');
  const row2 = harness.getSegments().find((seg) => seg.key === '2');
  assert(row2, label + ' keeps the non-active row present in the new window');
  assert.strictEqual(row2.tgt, 'local-2', label + ' keeps the unsaved target text');
  assert.strictEqual(row2._dirty, true, label + ' keeps dirty state');
  assert.strictEqual(row2._userEdited, true, label + ' keeps user-edited state');
  assert.strictEqual(row2._serverTgt, 'server-2-old', label + ' keeps the draft baseline');
  assert.strictEqual(row2._localEditSeq, 5, label + ' keeps the edit sequence');
  assert.ok(harness.savedDrafts.some((draft) => draft.key === '2'), label + ' saves the local draft before replacement');
  assert.ok(harness.requests.length === 1, label + ' fetches one window');
}

async function verifyWindowReplacementsPreserveLocalEdits() {
  const windowHarness = makeWindowSwapHarness();
  await windowHarness.api.applySegmentWindow(1, 1);
  assertLocalEditSurvivedWindowSwap('applySegmentWindow', windowHarness);
  const moreHarness = makeWindowSwapHarness();
  await moreHarness.api.loadMoreSegments('down');
  assertLocalEditSurvivedWindowSwap('loadMoreSegments', moreHarness);
  console.log('SEGMENT_WINDOW_LOCAL_EDITS_TEST: PASS');
}

function appFunctionSource(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `app function ${name} exists`);
  const brace = source.indexOf("{", start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced function ${name}`);
}

// E280: applying a restored draft must turn the row into local user content:
// without _draftRestored/_dirty/_userEdited/_localEditSeq the next 3s poll or
// virtual patch would paint server text over the restored draft.
{
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const statusCleared = [];
  const ctx = {
    console,
    tokensToRuns: (tokens) => [{ restored: tokens }],
    statusAuthority: { clear: (key) => statusCleared.push(key) },
  };
  vm.createContext(ctx);
  vm.runInContext(appFunctionSource(app, 'applyDraftPayload') + '\nthis.__applyDraftPayload = applyDraftPayload;', ctx);
  const applyDraftPayload = ctx.__applyDraftPayload;
  const seg = { no: 7, key: 'draft-row', tgt: 'server text', tgtLines: ['server text'], _localEditSeq: 2 };
  const tokens = [{ t: 'text', v: 'restored draft' }];
  const ok = applyDraftPayload(seg, { lines: ['restored', 'draft'], joined: 'restored draft', tokens });
  assert.strictEqual(ok, true, 'a valid draft payload applies');
  assert.strictEqual(seg.tgt, 'restored draft');
  assert.deepStrictEqual(Array.from(seg.tgtLines), ['restored', 'draft']);
  assert.deepStrictEqual(seg.tgtRuns, [{ restored: tokens }]);
  assert.strictEqual(seg._draftRestored, true, 'restored draft is marked as restored');
  assert.strictEqual(seg._dirty, true, 'restored draft participates in dirty-edit protection');
  assert.strictEqual(seg._userEdited, true, 'restored draft participates in user-edited protection');
  assert.strictEqual(seg._localEditSeq, 3, 'restored draft advances the local edit sequence so stale snapshots cannot clobber it');
  assert.deepStrictEqual(statusCleared, ['draft-row'], 'restoring a draft clears any pending status authority');

  const before = { tgt: seg.tgt, tgtLines: seg.tgtLines.slice(), _localEditSeq: seg._localEditSeq };
  assert.strictEqual(applyDraftPayload(seg, null), false, 'a missing plan is rejected');
  assert.strictEqual(applyDraftPayload(seg, { lines: null }), false, 'a malformed plan is rejected');
  assert.strictEqual(seg.tgt, before.tgt, 'rejected payload leaves the model untouched');
  assert.strictEqual(seg._localEditSeq, before._localEditSeq);
}

(async () => {
  await verifyWindowReplacementsPreserveLocalEdits();
  console.log('TEST_LOCAL_EDIT_STATE: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
