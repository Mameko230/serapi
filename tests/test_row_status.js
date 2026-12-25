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

const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
assert.ok(app.includes('window.__statusProbe = statusProbe'), 'read-only status probe is exposed');
assert.ok(app.includes('readStatusSources') && app.includes('meta') && app.includes('window') && app.includes('list'),
  'status probe compares meta/window/list sources');


// Observer contract: element/attribute and text-node mutations under a memoQ
// role=row are reported; non-row text nodes are ignored.
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
(async () => {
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
