// memoQ 行状态枚举映射：纯前端契约测试，不依赖 bridge/DOM。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const ctx = { window: null };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(readBridgeSource('adapter_dom.js'), ctx, { filename: 'adapter_dom.js' });
ctx.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? ctx.__mdAdapterDom : null };
vm.runInContext(readBridgeSource('row_status.js'),
  ctx, { filename: 'row_status.js' });

const f = ctx.__mdRowStatus.fromMeta;
assert.strictEqual(f({ status: 'notStarted' }, false), 'untranslated');
assert.strictEqual(f({ status: 'notStarted' }, true), 'untranslated');
assert.strictEqual(f({ status: 'edited' }, false), 'untranslated');
assert.strictEqual(f({ status: 'edited' }, true), 'edited');
assert.strictEqual(f({ status: 'trConfirmed' }, true), 'confirmed');
assert.strictEqual(f({ status: 'translated' }, true), 'confirmed');
assert.strictEqual(f({ status: 'translatedConfirmed' }, true), 'confirmed');
assert.strictEqual(f({ status: 'manuallyConfirmed' }, true), 'confirmed');
assert.strictEqual(f({ status: 'reviewer1Confirmed' }, true), 'reviewer1');
assert.strictEqual(f({ status: 'reviewer2Confirmed' }, true), 'reviewer2');
assert.strictEqual(f({ status: 'proofread' }, true), 'reviewer2');
assert.strictEqual(f({ status: 'reviewed' }, true), 'reviewer1');
assert.strictEqual(f({ status: 'rejected' }, true), 'rejected');
assert.strictEqual(f({ status: 'pretranslated' }, false), 'untranslated');
assert.strictEqual(f({ status: 'pretranslated' }, true), 'edited');
assert.strictEqual(f({ status: 'machineTranslated' }, true), 'edited');
assert.strictEqual(f({ status: 'assembled' }, true), 'edited');
assert.strictEqual(f({}, true), 'edited');
assert.strictEqual(f({}, false), 'untranslated');

// rowStatuses 必须把单个 rowId（尤其 "2099"）当成一个行号，不能按字符串
// 逐字符拆成 2/0/9；深层行确认验证曾因此读取邻行并把结论判错。执行 bridge
// 暴露的真实 wrapper，断言传给 rowStatuses runtime 的参数形状。
const bridge = fs.readFileSync(path.join(__dirname, '..', 'bridge', 'bridge.js'), 'utf8');
const wrapperMatch = bridge.match(/window\.__md\.api\.rowStatuses = (function \(rowIds\) \{.*?\});/);
assert.ok(wrapperMatch, 'bridge exposes the rowStatuses wrapper');
const seenStatusIds = [];
const wrapperContext = {
  window: {}, newRowsRuntime: () => ({ newRowsApiStatuses(ids) { seenStatusIds.push(Array.from(ids)); return { ok: true, ids: Array.from(ids) }; } }),
};
wrapperContext.window = wrapperContext;
vm.createContext(wrapperContext);
vm.runInContext('window.__md = { api: {} }; window.__md.api.rowStatuses = ' + wrapperMatch[1] + ';', wrapperContext);
const rowStatusesApi = wrapperContext.window.__md.api.rowStatuses;
assert.deepStrictEqual(JSON.parse(JSON.stringify(rowStatusesApi('2099'))), { ok: true, ids: ['2099'] },
  'a scalar rowId such as "2099" stays one id and is never split into characters');
rowStatusesApi(['1', '2']);
rowStatusesApi();
assert.deepStrictEqual(JSON.parse(JSON.stringify(seenStatusIds)), [['2099'], ['1', '2'], []],
  'rowStatuses passes arrays through, wraps scalars, and maps null/undefined to an empty id list');

// Behavior: execute the real app.js status normalization helpers. Raw memoQ
// statuses (notably partiallyEdited, which is in progress, not confirmed) must
// normalize before they drive labels, badge classes and the confirm watchdog.
function statusNormalizationBehavior() {
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const start = app.indexOf('const statusLabels = {');
  const end = app.indexOf('function setConnectionState(connected) {', start);
  assert.ok(start >= 0 && end > start, 'app.js exposes the real status mapping block');
  const statusContext = { console, String, Object, Array };
  vm.createContext(statusContext);
  vm.runInContext(
    app.slice(start, end)
      + '\nthis.__statusHelpers = { normalizeStatus, statusLabel, statusClassOf, targetStateText };',
    statusContext);
  const { normalizeStatus, statusLabel, statusClassOf, targetStateText } = statusContext.__statusHelpers;

  // normalizeStatus: raw memoQ vocabulary, case/space/hyphen variants, empty.
  const normalizeCases = [
    ['partiallyEdited', 'edited'],
    ['Partially Edited', 'edited'],
    ['partially_edited', 'edited'],
    ['partially-edited', 'edited'],
    ['PartiallyEdited', 'edited'],
    ['partial', 'edited'],
    ['inProgress', 'edited'],
    ['edited', 'edited'],
    ['draft', 'edited'],
    ['manuallyConfirmed', 'confirmed'],
    ['Manually Confirmed', 'confirmed'],
    ['trConfirmed', 'confirmed'],
    ['translated', 'confirmed'],
    ['translatedConfirmed', 'confirmed'],
    ['translated_confirmed', 'confirmed'],
    ['confirmed', 'confirmed'],
    ['reviewer1Confirmed', 'reviewer1'],
    ['reviewer 1 confirmed', 'reviewer1'],
    ['reviewed', 'reviewer1'],
    ['r1Confirmed', 'reviewer1'],
    ['reviewer1', 'reviewer1'],
    ['reviewer2Confirmed', 'reviewer2'],
    ['reviewer-2-confirmed', 'reviewer2'],
    ['proofread', 'reviewer2'],
    ['r2Confirmed', 'reviewer2'],
    ['reviewer2', 'reviewer2'],
    ['rejected', 'rejected'],
    ['untranslated', 'untranslated'],
    ['notStarted', 'untranslated'],
    ['not started', 'untranslated'],
  ];
  for (const [raw, expected] of normalizeCases) {
    assert.strictEqual(normalizeStatus(raw), expected,
      `normalizeStatus(${JSON.stringify(raw)}) should normalize to ${expected}`);
  }
  assert.strictEqual(normalizeStatus(''), 'untranslated', 'an empty status is untranslated');
  assert.strictEqual(normalizeStatus(null), 'untranslated', 'a missing status is untranslated');
  assert.strictEqual(normalizeStatus('   '), 'untranslated', 'a blank status is untranslated');
  assert.strictEqual(normalizeStatus('  Unknown State  '), 'Unknown State',
    'an unknown raw status keeps its trimmed text for a safe unknown display');

  // statusLabel: internal status -> localized label; unknown -> em dash.
  const labelCases = [
    ['partiallyEdited', '编辑'],
    ['Partially Edited', '编辑'],
    ['edited', '编辑'],
    ['draft', '编辑'],
    ['manuallyConfirmed', '已确认'],
    ['confirmed', '已确认'],
    ['reviewer1Confirmed', 'R1'],
    ['reviewer2Confirmed', 'R2'],
    ['rejected', '拒绝'],
    ['untranslated', '未译'],
    ['', '未译'],
  ];
  for (const [raw, expected] of labelCases) {
    assert.strictEqual(statusLabel(raw), expected,
      `statusLabel(${JSON.stringify(raw)}) should show ${expected}`);
  }
  assert.strictEqual(statusLabel('mysteryState'), '—',
    'an unknown raw status is displayed as the em dash, never as raw internal text');

  // targetStateText consumes the same normalization for locked/settling rows.
  assert.strictEqual(targetStateText({ status: 'partiallyEdited' }), '编辑',
    'a partiallyEdited row shows the edited label, not raw/unknown text');
  assert.strictEqual(targetStateText({ status: 'partiallyEdited', locked: true }), '编辑 · 锁定',
    'a locked partiallyEdited row keeps the edited label plus the lock marker');
  assert.strictEqual(targetStateText({ status: 'manuallyConfirmed', _confirmSettling: true }), '已确认 · 待核验',
    'a settling manuallyConfirmed row shows the confirmed label plus the pending marker');

  // statusClassOf: internal status -> badge class token, unknown -> edited.
  const classCases = [
    ['partiallyEdited', 'edited'],
    ['edited', 'edited'],
    ['draft', 'edited'],
    ['manuallyConfirmed', 'confirmed'],
    ['confirmed', 'confirmed'],
    ['reviewer1Confirmed', 'r1'],
    ['reviewer2Confirmed', 'r2'],
    ['rejected', 'rejected'],
    ['untranslated', 'untranslated'],
    ['', 'untranslated'],
  ];
  for (const [raw, expected] of classCases) {
    assert.strictEqual(statusClassOf(raw), expected,
      `statusClassOf(${JSON.stringify(raw)}) should be badge class ${expected}`);
  }
  assert.strictEqual(statusClassOf('mysteryState'), 'edited',
    'an unknown raw status falls back to the edited badge class');
  assert.strictEqual(statusClassOf(null), 'untranslated',
    'a missing status uses the untranslated badge class');
}
statusNormalizationBehavior();

// Behavior: execute the real readStatusSources/statusProbe slice from app.js.
// The probe is exposed on window, reads the same row from the three read-only
// sources (meta/window/list), forces one row-cache refresh between the before
// and after snapshots, and never calls a write API.
async function statusProbeBehavior() {
  const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const start = app.indexOf('async function readStatusSources(rowNo) {');
  const endMarker = 'window.__statusTrace = [];';
  const end = app.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'app.js exposes the real status probe source');
  const probeSource = app.slice(start, end + endMarker.length);

  const probeCtx = {
    window: {}, console, Date, JSON, Array, Object, String, Number, Math, Promise,
    segments: [{ no: 5, key: 'k5', status: 'edited' }],
    segmentRowId: (seg) => (seg && seg.key === 'k5' ? '2099' : null),
    delays: [],
  };
  probeCtx.window = probeCtx;
  probeCtx.setTimeout = (fn, ms) => { probeCtx.delays.push(ms); fn(); return 1; };
  probeCtx.clearTimeout = () => {};
  const calls = [];
  let phase = 'before';
  probeCtx.serapiHost = {
    invokeEngineApi: async (name, args) => {
      calls.push([name, Array.from(args || [])]);
      if (name === 'refreshRowCacheByRow') { phase = 'after'; return { ok: true, value: { ok: true } }; }
      if (name === 'rowStatuses') {
        return { ok: true, value: { rows: [{ rowId: '2099', status: 'confirmed' }] } };
      }
      if (name === 'windowRows') {
        return { ok: true, value: { rows: [{ rowNo: 5, status: phase === 'before' ? 'edited' : 'translated' }] } };
      }
      if (name === 'listRows') {
        return { ok: true, value: { rows: [{ rowNo: 5, status: phase === 'before' ? 'rejected' : 'edited' }] } };
      }
      throw new Error('unexpected engine API ' + name);
    },
  };
  vm.createContext(probeCtx);
  vm.runInContext(probeSource, probeCtx);
  assert.strictEqual(typeof probeCtx.window.__statusProbe, 'function',
    'the read-only status probe is exposed on window for the console');
  assert.strictEqual(probeCtx.window.__statusProbe, probeCtx.statusProbe,
    'window.__statusProbe is the real statusProbe function');

  const out = await probeCtx.window.__statusProbe(5);
  assert.strictEqual(out.rowNo, 5);
  const snapshot = (value) => {
    const copy = JSON.parse(JSON.stringify(value));
    assert.strictEqual(typeof copy.at, 'number', 'each snapshot records its timestamp');
    delete copy.at;
    return copy;
  };
  assert.deepStrictEqual(snapshot(out.before), {
    rowNo: 5, rowId: '2099', meta: 'confirmed', window: 'edited', list: 'rejected',
  }, 'the before snapshot compares meta, window and list sources for the same row');
  assert.deepStrictEqual(snapshot(out.after), {
    rowNo: 5, rowId: '2099', meta: 'confirmed', window: 'translated', list: 'edited',
  }, 'the after snapshot re-reads all three sources after the forced row-cache refresh');
  assert.deepStrictEqual(calls.map((call) => call[0]), [
    'rowStatuses', 'windowRows', 'listRows', 'refreshRowCacheByRow',
    'rowStatuses', 'windowRows', 'listRows',
  ], 'the probe reads three sources, refreshes the row cache once, then re-reads in that order');
  const argsOf = (name) => calls.filter((call) => call[0] === name).map((call) => JSON.parse(JSON.stringify(call[1])));
  assert.deepStrictEqual(argsOf('rowStatuses'), [[['2099']], [['2099']]],
    'rowStatuses receives the scalar rowId wrapped in an array on both reads');
  assert.deepStrictEqual(argsOf('windowRows'), [[4, 1], [4, 1]],
    'windowRows asks for the zero-based row window of this row');
  assert.deepStrictEqual(argsOf('listRows'), [[], []], 'listRows is read without arguments');
  assert.deepStrictEqual(argsOf('refreshRowCacheByRow'), [[5]], 'the forced refresh uses the 1-based row number');
  assert.deepStrictEqual(probeCtx.delays, [120], 'the probe waits 120ms after the forced cache refresh');
  assert.ok(calls.every((call) => ['rowStatuses', 'windowRows', 'listRows', 'refreshRowCacheByRow'].includes(call[0])),
    'the status probe only issues read-only engine calls (no write API)');
}


// Observer contract: element/attribute and text-node mutations under a memoQ
// role=row are reported; non-row text nodes are ignored.
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
(async () => {
  await statusProbeBehavior();
  const observerBox = {};
  class FakeMutationObserver {
    constructor(cb) { this.cb = cb; observerBox.instance = this; }
    observe(target, options) { this.target = target; this.options = options; }
  }
  const row = {
    nodeType: 1,
    closest(selector) { return selector === '[role="row"]' ? row : null; },
    querySelector(selector) { return selector === '.translation-row' ? { getAttribute: () => '7' } : null; },
  };
  ctx.document = { body: {} };
  ctx.MutationObserver = FakeMutationObserver;
  ctx.setTimeout = setTimeout;
  ctx.clearTimeout = clearTimeout;
  let changed = [];
  ctx.__mdRowStatus.observe((ids) => { changed = ids; });
  observerBox.instance.cb([{ type: 'attributes', target: row }]);
  await sleep(300);
  assert.strictEqual(JSON.stringify(changed), '["7"]');
  changed = [];
  observerBox.instance.cb([{ type: 'characterData', target: { nodeType: 3, parentElement: row } }]);
  await sleep(300);
  assert.strictEqual(JSON.stringify(changed), '["7"]');
  changed = [];
  observerBox.instance.cb([{ type: 'characterData', target: { nodeType: 3, parentElement: null } }]);
  await sleep(300);
  assert.strictEqual(JSON.stringify(changed), '[]');
  console.log('ROW_STATUS_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
