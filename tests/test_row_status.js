// memoQ 行状态枚举映射：纯前端契约测试，不依赖 bridge/DOM。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: null };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'bridge', 'row_status.js'), 'utf8'),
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
// 逐字符拆成 2/0/9；深层行确认验证曾因此读取邻行并把结论判错。
const bridge = fs.readFileSync(path.join(__dirname, '..', 'bridge', 'bridge.js'), 'utf8');
assert.ok(bridge.includes('Array.isArray(rowIds) ? rowIds :'), 'rowStatuses normalizes scalar rowIds');
assert.ok(bridge.includes('newRowsApiStatuses(ids)'), 'rowStatuses passes normalized id array');

const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
assert.ok(app.includes('rowStatuses", [[rowId]], url'), 'confirm watchdog passes the scoped rowId as an array');
assert.ok(app.includes('window.__statusProbe = statusProbe'), 'read-only status probe is exposed');
assert.ok(app.includes('readStatusSources') && app.includes('meta') && app.includes('window') && app.includes('list'),
  'status probe compares meta/window/list sources');

console.log('ROW_STATUS_TEST: PASS');
