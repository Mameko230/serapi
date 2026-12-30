# -*- coding: utf-8 -*-
"""2.0.5 全文操作守卫（只保留 docs / 架构 / 策略 / 账本）。

行为守卫已迁移到真实执行生产代码的测试；本文件不再 grep 测试源码，也不再 pin
实现 token / 旧路径名：
- `tests/test_status_filter.js`：五分类映射、memoQ 原生枚举、原生命中段号
  （0 基 rowId → 段号 +1）、扫描兜底不冒充 native、旧请求/清除后迟到结果丢弃、
  缺失行计数；
- `tests/test_new_editor_filter.js`：bridge `filterSet.status` 请求体、
  `rangesByRowIds` 行号换算、只读 `filterState`、旧分类迟到响应丢弃、`clearFilterReq`；
- `tests/test_filter_runtime.js`：真实 workspace 启动，点击分类只走原生
  `filterReq`/`filterState`、不做 `rowStatuses` 全文扫描、命中段号驱动列表、
  原生失败回退扫描并标注“回退全文扫描”、过滤中确认/拒绝只补单行、文本过滤命中
  未加载块与缓存复用、点选命中段绑定真实 rowId、清除恢复骨架/滚动；
- `tests/test_filter_run.js`：过滤态 `nextVisibleSegmentFrom` 只走命中段；
- `tests/test_rows_scan.js`：`scanRows` 分页读取整份文档且不替换/通知可见窗口；
- `tests/test_filter_native.js`：原生状态过滤 canUse/native/clear 与
  `filterNativeStatusActive`；
- `tests/test_api_fixtures.py`：`filter_status.json` 合成夹具（synthetic、rangesByRowIds）。

本文件只保留静态层无法行为化的部分：
- `docs/design/FULL_DOCUMENT_OPS.md` 的操作/策略/待真机契约（docs）；
- `index.html` 过滤按钮的 data-filter / aria-pressed 最小标记，以及 `styles.css` 状态筛选行的横向滚动/间距/焦点最小视觉契约；
- `electron/engine-api-allowlist.json` 的过滤与全文扫描白名单（安全策略）；
- LIMITATIONS / SMOKE / BUGS / FEATURE_GUARD_INDEX 账本登记（docs）。

原先三条 deferred 静态 pin 已由行为断言替换：
- 切文档清空全文过滤缓存：NODE_SCRIPT 驱动真实 engine-sync.js 的 docChanged
  路径断言 `resetDocumentFilterForDocumentChange` 被调用（且此时不会继续 listRows），
  并执行真实 filter-glue reset 函数断言状态/命中/缓存/原生过滤全部归零；
- 过滤状态下跳行到非命中段提示：tests/test_tm_jump_virtual.js 用真实
  jump-dialog.js 的 perform() 断言警告文案且不选中/不发 Engine 请求（过滤内目标
  仍正常跳转作为正向对照）；
- 写回成功后补语料：NODE_SCRIPT 驱动真实 write-back.js 保存成功路径断言
  `patchFilterCorpusRow(seg)` 在正文/状态更新后调用一次，失败路径不调用；并执行
  真实 filter-run.patchFilterCorpusRow 断言只补当前行、不重扫其它行。
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

NODE_SCRIPT = r"""
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = process.argv[2];
const engineSource = fs.readFileSync(path.join(WS, 'engine-sync.js'), 'utf8');
const filterGlueSource = fs.readFileSync(path.join(WS, 'filter-glue.js'), 'utf8');
const filterRunSource = fs.readFileSync(path.join(WS, 'filter-run.js'), 'utf8');
const writeBackSource = fs.readFileSync(path.join(WS, 'write-back.js'), 'utf8');

// ---------------------------------------------------------------------------
// 1) Real engine-sync docChanged path invokes resetDocumentFilterForDocumentChange.
// ---------------------------------------------------------------------------
async function engineDocumentChangeResetsFilter() {
  const OLD_DOC = 'https://example.test/projects/p/docs/old';
  const NEW_DOC = 'https://example.test/projects/p/docs/new';
  const events = [];
  const segments = [{ no: 1, key: 'k1', status: 'edited', tgt: 'old', tgtLines: ['old'], _dirty: false, _userEdited: false }];
  const state = { current: 0, currentLine: 0 };
  let docUrl = OLD_DOC;
  let inFlight = false;
  let refreshTimer = 0;
  let tries = 0;
  const timers = [];
  const context = {
    window: {}, console, Date, JSON, URL, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
    document: { querySelector: () => null, body: { classList: { contains: () => false, add() {}, remove() {} } } },
  };
  context.window = context;
  // app.js declares these two maps at top level; classic scripts in the
  // workspace share that global lexical scope with engine-sync.js.
  context.segmentDetailCache = new Map();
  context.segmentDetailInFlight = new Map();
  context.serapiHost = {
    info: async () => ({ engineUrl: NEW_DOC }),
    invokeEngineApi: async (name) => { events.push(['api', name]); return { ok: true, value: { ok: true, rows: [] } }; },
    sidecar: { call: async () => ({ ok: true, result: { ok: true, segments: [] } }) },
  };
  vm.createContext(context);
  vm.runInContext(engineSource, context);
  const deps = {
    window: context, document: context.document, state, PERF_ON: false, perfAdd: () => {},
    statusAuthority: { clearAll: () => events.push(['authorityClear']), canProject: () => true },
    rowSwitch: { invalidate: () => events.push(['rowSwitchInvalidate']) },
    statusDowngradeAllowed: new Set(),
    similarSeen: new Set(),
    setSimilarFullCorpus: (value) => events.push(['similarCorpus', value]),
    setSimilarCandidates: (value) => events.push(['similarCandidates', value]),
    setVirtualDocumentUrl: (value) => events.push(['virtualUrl', value]),
    virtualLoadedBlocks: new Set(), virtualLoadingBlocks: new Set(), virtualBlockPromises: new Map(),
    virtualBlockLoadedAt: new Map(), virtualBlockStale: new Set(),
    remoteContentRows: new Map(),
    getRemoteContentTimer: () => 0, setRemoteContentTimer: () => {},
    segmentDetailCache: new Map(), segmentDetailInFlight: new Map(),
    setPreviewRows: (value) => events.push(['previewRows']), setPreviewContextDoc: (value) => events.push(['previewDoc']),
    setSimilarDetailOpen: () => {},
    scheduleSimilarRefresh: (delay) => events.push(['similarRefresh', delay]),
    resetDocumentFilterForDocumentChange: () => events.push(['resetFilter']),
    setJumpLockTarget: () => {}, setJumpLockUntil: () => {},
    statusVerifyTimers: new Map(),
    getCurrentDocumentUrl: () => docUrl,
    setCurrentDocumentUrl: (value) => { docUrl = String(value || ''); },
    getSegments: () => segments,
    getState: () => state,
    getEngineRefreshInFlight: () => inFlight,
    setEngineRefreshInFlight: (value) => { inFlight = !!value; },
    getEngineRefreshQuietUntil: () => 0,
    getJumpBusy: () => false,
    getWorkspaceEpoch: () => 0,
    // Block after the docChanged reset block so this harness stays focused on
    // the reset ordering without a full listRows/normalize loop.
    getFilterNativeStatusActive: () => true,
    getEngineRefreshTries: () => tries, setEngineRefreshTries: (value) => { tries = Number(value) || 0; },
    getEngineRefreshTimer: () => refreshTimer, setEngineRefreshTimer: (value) => { refreshTimer = value; },
    scheduleEngineRefresh: () => events.push(['scheduleEngineRefresh']),
  };
  const api = context.window.SerapiEngineSync.create(deps);
  const result = await api.refreshWorkspaceFromEngine(true);
  assert.strictEqual(result, false, 'the blocked native-filter check returns false after the reset');
  assert.ok(events.some((event) => event[0] === 'resetFilter'),
    'a real document change must call resetDocumentFilterForDocumentChange');
  assert.ok(events.some((event) => event[0] === 'virtualUrl' && event[1] === ''),
    'the previous document virtual URL is cleared in the same transition');
  assert.ok(events.some((event) => event[0] === 'authorityClear')
    && events.some((event) => event[0] === 'rowSwitchInvalidate'),
    'status authority and row switching are invalidated for the new document');
  assert.ok(!events.some((event) => event[0] === 'api'),
    'the native-filter gate short-circuits after the reset, before any listRows request');
  assert.ok(events.some((event) => event[0] === 'similarRefresh' && event[1] === 180),
    'similar refresh is scheduled for the new document');
  assert.ok(events.some((event) => event[0] === 'resetFilter')
    && events.some((event) => event[0] === 'virtualUrl' && event[1] === ''),
  'the reset filter/URL diagnostics are recorded');
  console.log('DOC_CHANGE_FILTER_RESET_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 2) Real filter-glue reset clears state, hits, native filter and caches.
// ---------------------------------------------------------------------------
function filterResetBehavior() {
  const start = filterGlueSource.indexOf('function resetDocumentFilterForDocumentChange() {');
  const end = filterGlueSource.indexOf('$$("#filters .filter").forEach(', start);
  assert.ok(start >= 0 && end > start, 'filter-glue exposes the real reset function');
  const events = [];
  const state = { statusFilter: 'edited', filterText: 'old', filterConditions: [{ field: 'source', op: 'contains', value: 'x' }] };
  const filterText = { value: 'old' };
  const filterRunState = { synthetic: true };
  const context = {
    console, String, Number, Array, Object, Set, Map,
    state, filterText, filterRunState,
    filterDebounceTimer: 11,
    filterIsActive: true,
    filterHits: [1, 2, 3],
    filterMeta: { category: 'edited' },
    window: {},
    events,
    clearTimeout: (id) => events.push(['clearTimeout', id]),
    getFilterRecomputeTimer: () => 77,
    resetDocumentFilterCaches: () => events.push(['resetCaches']),
    setFilterNativeStatusActive: (value) => events.push(['nativeActive', value]),
    setFilterNativeStatusBusy: (value) => events.push(['nativeBusy', value]),
    setFilterNativeStatusHits: (value) => events.push(['nativeHits', value]),
    setFilterNativeFallbackNotified: (value) => events.push(['nativeFallback', value]),
    setFilterNativeLastError: (value) => events.push(['nativeError', value]),
    setFilterNativeClearRetryAt: (value) => events.push(['nativeRetryAt', value]),
    setFilterSavedScrollTop: (value) => events.push(['savedScrollTop', value]),
    setFilterBusyState: (value) => events.push(['busyState', value]),
    renderFilterButtons: () => events.push(['renderButtons']),
    renderFilterChips: () => events.push(['renderChips']),
    renderFilterConditionEditor: () => events.push(['renderConditionEditor']),
    setFilterBusy: (value) => events.push(['busy', value]),
    setFilterInfo: (value) => events.push(['info', value]),
    getSegments: () => [{ no: 1 }],
    renderSegmentList: () => events.push(['renderList']),
  };
  context.window = context;
  context.SerapiFullFilter = { cancel: (value) => events.push(['cancel', value]) };
  vm.createContext(context);
  vm.runInContext(filterGlueSource.slice(start, end)
    + '\nwindow.contextReset = resetDocumentFilterForDocumentChange;'
    + '\nwindow.contextResetSnapshot = () => ({ state: JSON.parse(JSON.stringify(state)), filterTextValue: filterText.value,'
    + ' filterIsActive, filterHits: filterHits.slice(), filterMeta });', context);
  context.window.contextReset();
  const snapshot = context.window.contextResetSnapshot();
  assert.strictEqual(snapshot.state.statusFilter, 'all', 'the status category returns to all');
  assert.strictEqual(snapshot.state.filterText, '', 'the text filter is cleared');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(snapshot.state.filterConditions)), [],
    'condition rows are cleared');
  assert.strictEqual(snapshot.filterTextValue, '', 'the filter text input is cleared');
  assert.strictEqual(snapshot.filterIsActive, false, 'the active filter flag is cleared');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(snapshot.filterHits)), [],
    'old document filter hits are dropped');
  assert.strictEqual(snapshot.filterMeta, null, 'old document filter metadata is dropped');
  const names = events.map((event) => event[0]);
  for (const expected of ['clearTimeout', 'cancel', 'resetCaches', 'nativeActive', 'nativeBusy', 'nativeHits',
    'nativeFallback', 'nativeError', 'nativeRetryAt', 'savedScrollTop', 'busyState', 'renderButtons',
    'renderChips', 'renderConditionEditor', 'busy', 'info', 'renderList']) {
    assert.ok(names.includes(expected), 'reset must also ' + expected);
  }
  assert.deepStrictEqual(events.filter((event) => event[0] === 'clearTimeout').map((event) => event[1]), [11, 77],
    'both the debounce and recompute timers are cancelled');
  assert.deepStrictEqual(events.filter((event) => event[0] === 'nativeActive').map((event) => event[1]), [false]);
  assert.deepStrictEqual(events.filter((event) => event[0] === 'nativeBusy').map((event) => event[1]), [0]);
  assert.deepStrictEqual(events.filter((event) => event[0] === 'nativeHits').map((event) => event[1]), [null]);
  assert.ok(events.some((event) => event[0] === 'cancel' && event[1] === filterRunState),
    'the in-flight full-filter run is cancelled for that run state');
  assert.deepStrictEqual(events.filter((event) => event[0] === 'savedScrollTop').map((event) => event[1]), [null]);
  assert.ok(events.some((event) => event[0] === 'busy' && event[1] === false));
  assert.ok(events.some((event) => event[0] === 'info' && event[1] === ''));
  assert.strictEqual(names[names.length - 1], 'renderList', 'the list is repainted last if segments exist');
  console.log('FILTER_RESET_BEHAVIOR_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 3) Real filter-run.patchFilterCorpusRow updates only the written row.
// ---------------------------------------------------------------------------
function patchCorpusRowBehavior() {
  const start = filterRunSource.indexOf('function patchFilterCorpusRow(seg) {');
  const end = filterRunSource.indexOf('function noteRowsUpdatedForFilter() {', start);
  assert.ok(start >= 0 && end > start, 'filter-run exposes the real patchFilterCorpusRow function');
  const row5 = { no: 5, key: 'k5', src: 'old-src', tgt: 'old-tgt', status: 'edited', srcLines: ['old-src'], tgtLines: ['old-tgt'] };
  const row6 = { no: 6, key: 'k6', src: 'other-src', tgt: 'other-tgt', status: 'edited' };
  const corpus = { byNo: new Map([[5, row5], [6, row6]]), patchedAt: 0 };
  const context = {
    console, Number, String, Array, Object, Date: { now: () => 1234 },
    ctx: { filterTextCorpus: corpus },
  };
  vm.createContext(context);
  vm.runInContext(filterRunSource.slice(start, end) + '\ncontextPatchCorpusRow = patchFilterCorpusRow;', context);
  context.contextPatchCorpusRow({
    no: 5, key: 'k5', src: 'new-src', tgt: 'new-tgt', srcLines: ['new-src'], tgtLines: ['new-tgt'],
    srcRuns: [{ t: 'text', v: 'new-src' }], tgtRuns: [{ t: 'text', v: 'new-tgt' }],
    status: 'confirmed', speaker: 'S',
  });
  assert.strictEqual(row5.src, 'new-src', 'the written source text replaces the corpus row');
  assert.strictEqual(row5.tgt, 'new-tgt', 'the written target text replaces the corpus row');
  assert.strictEqual(row5.status, 'confirmed', 'the written status is patched into the corpus row');
  assert.deepStrictEqual(row5.srcLines, ['new-src']);
  assert.deepStrictEqual(row5.tgtLines, ['new-tgt']);
  assert.strictEqual(row5.speaker, 'S');
  assert.strictEqual(corpus.patchedAt, 1234, 'patchedAt is stamped so external refresh does not discard the patch');
  assert.strictEqual(corpus.byNo.get(5), row5, 'the existing corpus row object is patched in place');
  assert.deepStrictEqual(row6, { no: 6, key: 'k6', src: 'other-src', tgt: 'other-tgt', status: 'edited' },
    'other corpus rows are untouched (no full rescan)');
  assert.strictEqual(corpus.byNo.size, 2, 'no corpus rows are added or removed');

  const patchedAt = corpus.patchedAt;
  context.contextPatchCorpusRow({ no: 99, src: 'ghost', tgt: 'ghost' });
  assert.strictEqual(corpus.patchedAt, patchedAt, 'a row outside the corpus does not stamp or mutate it');
  assert.strictEqual(corpus.byNo.size, 2);
  context.contextPatchCorpusRow(null);
  assert.strictEqual(corpus.size, undefined);
  console.log('PATCH_FILTER_CORPUS_ROW_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 4) Real write-back success path calls patchFilterCorpusRow(seg); failure does not.
// ---------------------------------------------------------------------------
async function writeBackPatchAfterWrite() {
  const context = {
    window: {}, console, Date, JSON, Array, Object, String, Number, Math, Promise, Map, Set, Error,
    setTimeout, clearTimeout,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(writeBackSource, context);

  function makeHarness(writeReply) {
    const order = [];
    const seg = {
      no: 7, key: '6', tgt: 'old', tgtLines: ['old'], status: 'edited',
      _serverTgt: 'old', _dirty: true, _userEdited: true, _draftRestored: false,
      _detailLoaded: true, _localEditSeq: 0, locked: false,
    };
    const segments = [seg];
    const state = { current: 0, currentLine: 0 };
    const calls = { patch: [], note: [], hitRefresh: [], clearedDraft: [], patchRow: [] };
    context.serapiHost = {
      invokeEngineApi: async (name) => {
        if (name === 'editorState') return { ok: true, value: { tracking: false, readOnly: false } };
        if (name === 'writeSegment') return writeReply;
        if (name === 'refreshRowCacheByRow') return { ok: true, value: { ok: true } };
        throw new Error('unexpected engine API ' + name);
      },
      sidecar: {
        call: async (name) => {
          if (name === 'write.decide') return { ok: true, result: { ok: true, allowed: true } };
          throw new Error('unexpected sidecar ' + name);
        },
      },
    };
    const api = context.window.SerapiWriteBack.create({
      document: {}, $: () => ({ textContent: '' }), state,
      i18nText: (key, params, fallback) => fallback || key,
      toast: () => {}, toastError: () => '',
      isProjectNewlineToken: () => false, renderEditor: () => {}, selectSegment: () => {},
      sourceTokensFromRuns: () => [], clearDraft: (target) => calls.clearedDraft.push(target.key),
      saveDraft: () => true, renderSegmentList: () => {}, statusLabel: () => '', targetStateText: () => '',
      autosaveNote: () => null, buildTargetTokensFromDom: () => [{ t: 'text', v: 'new' }],
      tokensToRuns: (tokens) => tokens,
      normalizeStatus: (value) => String(value || '').toLowerCase() === 'confirmed' ? 'confirmed' : String(value || '').toLowerCase(),
      patchSegmentListRow: (target) => { calls.patchRow.push(target.no); order.push('patchRow'); },
      refreshHitsAfterAction: (target, reason, delay) => { calls.hitRefresh.push([target.no, reason, delay]); order.push('hits'); },
      refreshNativeProgress: async () => {}, noteFilterStatusChange: (...args) => { calls.note.push(args); order.push('note'); },
      patchFilterCorpusRow: (target) => {
        calls.patch.push({ no: target.no, tgt: target.tgt, serverTgt: target._serverTgt, status: target.status });
        order.push('patchCorpus');
      },
      nextVisibleSegmentFrom: () => null, adjacentVisibleSegment: () => null,
      refreshVisibleStatuses: async () => {}, scheduleStatusSync: () => {},
      armConfirmWatchdog: () => {}, armConfirmSettlement: () => false, clearConfirmWatchdog: () => {},
      traceStatusSources: () => {}, canUseFreshStatuses: async () => false,
      statusAuthority: { begin: () => ({ op: 1 }), clear: () => {} },
      tagWritePlan: { write: (tokens) => tokens },
      getEngineRefreshQuietUntil: () => 0, setEngineRefreshQuietUntil: () => {},
      getWorkspaceSource: () => 'engine-listRows',
      getSegmentDetailCache: () => new Map(), getStatusDowngradeAllowed: () => new Set(),
      getSegments: () => segments, getDocumentGeneration: () => 0,
      getBridgeStatus: () => ({ state: 'ready', adapterSchema: 1 }),
      refreshInlineAssistRow: () => {}, cleanTargetLines: () => ['new'],
    });
    return { api, seg, calls, order };
  }

  // Success: the corpus hook fires once after the row content/model is updated,
  // before the status index patch and the hits refresh.
  const ok = makeHarness({ ok: true, value: { ok: true, targetSymbols: [], status: 'Confirmed' } });
  const result = await ok.api.saveCurrentSegment(false);
  assert.strictEqual(result.ok, true, 'the non-confirm write succeeded');
  assert.strictEqual(ok.calls.patch.length, 1, 'a successful write patches the filter corpus exactly once');
  assert.deepStrictEqual(ok.calls.patch[0], { no: 7, tgt: 'new', serverTgt: 'new', status: 'confirmed' },
    'the corpus patch sees the post-write text, baseline and normalized status');
  assert.ok(ok.order.indexOf('patchCorpus') > -1
    && ok.order.indexOf('patchCorpus') < ok.order.indexOf('note')
    && ok.order.indexOf('note') < ok.order.indexOf('hits'),
  'corpus patch order: patch after write, then status note, then hits refresh');
  assert.deepStrictEqual(ok.calls.note[0].slice(0, 2), [7, 'confirmed'], 'status index patch follows the corpus patch');
  assert.deepStrictEqual(ok.calls.hitRefresh, [[7, 'write', 120]], 'the hit pane refresh still runs after the write');
  assert.deepStrictEqual(ok.calls.clearedDraft, ['6'], 'the draft is cleared after the successful write');
  assert.ok(ok.calls.patchRow.includes(7), 'the row status patch still runs');

  // Failure: a rejected PUT must not patch the corpus with uncommitted text.
  const failed = makeHarness({ ok: true, value: { ok: false, err: 'synthetic server down' } });
  const failResult = await failed.api.saveCurrentSegment(false);
  assert.strictEqual(failResult.ok, false, 'a server write failure is reported as failure');
  assert.strictEqual(failed.calls.patch.length, 0, 'a failed write never patches the filter corpus');
  assert.strictEqual(failed.calls.note.length, 0, 'a failed write never patches the status index');
  assert.deepStrictEqual(failed.calls.hitRefresh, [], 'a failed write does not refresh hits');
  assert.deepStrictEqual(failed.calls.clearedDraft, [], 'a failed write keeps the local draft');
  console.log('WRITE_BACK_CORPUS_PATCH_TEST: PASS');
}

(async () => {
  await engineDocumentChangeResetsFilter();
  filterResetBehavior();
  patchCorpusRowBehavior();
  await writeBackPatchAfterWrite();
  console.log('FULL_DOCUMENT_OPS_BEHAVIOR_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exit(1); });
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_full_document_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("FULL_DOCUMENT_OPS_TEST: node not found; cannot run the deferred behavior harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "full_document_ops_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS)],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "FULL_DOCUMENT_OPS_BEHAVIOR_TEST: PASS" in proc.stdout else 1


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def main():
    # ------------------------------------------------------------------
    # docs 契约：全文操作审计必须在、且每个操作都标注数据来源。
    # ------------------------------------------------------------------
    doc = read("docs/design/FULL_DOCUMENT_OPS.md")
    required_ops = [
        "状态分类过滤", "原文/译文过滤", "查找替换", "相似句全文扫描",
        "跳行", "状态刷新", "TM/TB", "写回/确认",
    ]
    for op in required_ops:
        assert op in doc, f"FULL_DOCUMENT_OPS.md 缺少操作：{op}"
    for marker in ("全文 API", "全量 scan", "视口块"):
        assert marker in doc, f"FULL_DOCUMENT_OPS.md 缺少策略标记：{marker}"
    table_lines = [line for line in doc.splitlines() if line.startswith("| ") and "---" not in line]
    assert len(table_lines) >= 10, "FULL_DOCUMENT_OPS.md 审计表行数不足"
    for op in required_ops:
        row = next((line for line in table_lines if line.startswith("| " + op)), "")
        assert row, f"审计表缺少 {op} 的行"
        assert any(marker in row for marker in ("全文 API", "全量 scan", "视口块")), \
            f"{op} 行没有标注数据来源（全文 API / 全量 scan / 视口块）"
    assert "待真机验证" in doc and "filterSet" in doc, \
        "memoQ 原生 filterSet.status 与真实返回行必须标注待真机验证"
    for enum in ("trConfirmed", "r1Confirmed", "r2Confirmed", "rejected"):
        assert enum in doc, f"FULL_DOCUMENT_OPS.md 缺少原生状态枚举 {enum}"
    assert "rowId" in doc and "+1" in doc, "必须写明 rangesByRowIds 0 基 rowId → 段号 +1 换算"
    assert "回退" in doc, "必须写明原生 filter 不可用/失败时的显式回退"
    assert "scanRows" in doc and "rowStatuses" in doc and "windowRows" in doc, \
        "全量 scan / 状态扫描（回退）/ 视口块 API 必须写清楚"
    assert "序号守卫" in doc and "局部结果" in doc, "必须写明旧请求丢弃与不冒充全文"
    # 文档的“守卫位置”必须链接行为守卫（docs/process contract）。
    for behavior_test in ("tests/test_status_filter.js", "tests/test_new_editor_filter.js",
                          "tests/test_filter_runtime.js"):
        assert behavior_test in doc, \
            f"FULL_DOCUMENT_OPS.md 守卫位置必须链接行为测试：{behavior_test}"

    # ------------------------------------------------------------------
    # UI 接线：过滤按钮的分类键与无障碍按下状态（最小 markup 事实）。
    # 分类语义/标签：tests/test_status_filter.js；点击与 aria-pressed 状态切换：
    # tests/test_filter_runtime.js。旧分类（attention/review/done）不在这里
    # 做旧路径负向 pin，由上面两条行为守卫保证不再生效。
    # ------------------------------------------------------------------
    html = read("electron/workspace/index.html")
    start = html.find('<div class="filters" id="filters"')
    end = html.find("</div>", start) if start >= 0 else -1
    filters = html[start:end] if start >= 0 and end > start else ""
    keys = []
    cursor = 0
    while True:
        pos = filters.find('data-filter="', cursor)
        if pos < 0:
            break
        quote = pos + len('data-filter="')
        close = filters.find('"', quote)
        keys.append(filters[quote:close])
        cursor = close
    assert keys == ["all", "unstarted", "edited", "confirmed", "r1", "r2", "rejected", "drafts"], keys
    assert "aria-pressed" in filters, "分类按钮必须保留无障碍按下状态"

    # 状态筛选栏在默认左栏宽度下会超出；必须允许横向滚动而不能裁切标签。
    # 这是稳定的视觉布局契约，无法用当前 Node 假 DOM 行为测试验证。
    css = read("electron/workspace/styles.css")
    filters_rule = re.search(r"\.filters\s*\{([^}]*)\}", css)
    assert filters_rule, "styles.css 必须定义 .filters"
    rule = re.sub(r"\s+", " ", filters_rule.group(1))
    assert "overflow-x: auto" in rule, "状态筛选栏必须允许横向滚动而不是裁切"
    assert "overflow-y: hidden" in rule, "状态筛选栏不能产生竖向滚动条"
    assert "flex: 0 0 auto" in rule, "状态筛选栏应保持单行高度，不参与纵向压缩"
    assert "padding: 0 11px 6px" in rule and "margin-bottom: 4px" in rule, \
        "状态筛选栏需与下方文本筛选保持明确间距"
    assert re.search(r"\.filters\s+\.filter\s*\{[^}]*flex:\s*0 0 auto", css), \
        "状态筛选按钮不能被压缩截断；溢出应交给横向滚动"
    assert re.search(r"\.filters::-webkit-scrollbar\s*\{[^}]*height:\s*6px", css), \
        "状态筛选栏需要细横向滚动条"
    assert re.search(r"\.filters::-webkit-scrollbar-button\s*\{[^}]*display:\s*none", css), \
        "状态筛选栏滚动条不应显示旧式箭头按钮"
    assert re.search(r"\.filter:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--jade\)", css), \
        "滚动裁切不能移除筛选按钮的可见键盘焦点"

    # ------------------------------------------------------------------
    # 安全策略：全文过滤 / 全文扫描 / 状态 API 必须在 allowlist 中。
    # ------------------------------------------------------------------
    allowlist = read("electron/engine-api-allowlist.json")
    for api in ('"filterReq"', '"clearFilterReq"', '"filterState"', '"scanRows"', '"rowStatuses"'):
        assert api in allowlist, f"全文过滤/扫描 API 未加入 allowlist：{api}"

    # ------------------------------------------------------------------
    # 账本：LIMITATIONS 不得再声称“过滤只作用于已加载段”。
    # ------------------------------------------------------------------
    limitations = read("docs/LIMITATIONS.md")
    assert "过滤只作用于已加载段" not in limitations, \
        "LIMITATIONS 仍声称过滤只覆盖已加载段"
    assert "行状态过滤只作用于已加载缓存窗" not in limitations, \
        "LIMITATIONS 仍保留旧的局部状态过滤限制"
    assert "FULL_DOCUMENT_OPS.md" in limitations, "LIMITATIONS 必须链接全文操作审计"
    assert "待真机验证" in limitations, "LIMITATIONS 必须标注待真机验证"

    # ------------------------------------------------------------------
    # 登记：SMOKE / BUGS / 功能守卫索引必须登记行为守卫与功能行。
    # ------------------------------------------------------------------
    smoke = read("docs/SMOKE.md")
    for marker in ("E104", "E105", "状态分类", "全文"):
        assert marker in smoke, f"SMOKE.md 缺少 {marker}"
    bugs = read("docs/BUGS.md")
    assert "tests/test_status_filter.js" in bugs, "BUGS.md 必须登记状态过滤守卫"
    assert "tests/test_filter_runtime.js" in bugs, "BUGS.md 必须登记工作区运行时守卫"
    assert "状态分类" in bugs or "全文过滤" in bugs, "BUGS.md 缺少本次过滤条目"
    guard = read("docs/FEATURE_GUARD_INDEX.md")
    assert "tests/test_status_filter.js" in guard, "FEATURE_GUARD_INDEX 必须登记本次守卫"
    assert "tests/test_filter_runtime.js" in guard, "FEATURE_GUARD_INDEX 必须登记运行时守卫"
    assert "全文过滤" in guard or "状态分类" in guard, "FEATURE_GUARD_INDEX 缺少功能行"

    # ------------------------------------------------------------------
    # 原先三条 deferred 静态 pin 已迁移为行为测试：
    # - 切文档清空全文过滤缓存 + filter-glue reset 状态归零 + filter-run
    #   patchFilterCorpusRow 单行补丁 + write-back 成功/失败路径调用该补丁：
    #   本文件 NODE_SCRIPT（真实 engine-sync.js / filter-glue.js / filter-run.js /
    #   write-back.js 在 node VM 中执行）。
    # - 过滤状态下跳行到非命中段警告：tests/test_tm_jump_virtual.js
    #   （真实 jump-dialog.js perform()，含过滤内目标正常跳转正向对照）。
    # 不再保留 reset/patch/jump-warning 的源码字符串 pin。
    # ------------------------------------------------------------------
    print("FULL_DOCUMENT_OPS_TEST: PASS", len(required_ops), "ops")


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    code = run_full_document_behavior()
    if code != 0:
        sys.exit(code)
    main()
