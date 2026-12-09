// Bridge buildBundle must stay classic-script parseable and wrap every module.
const assert = require('assert');
const path = require('path');
const vm = require('vm');
const { buildBundle } = require(path.join(__dirname, '..', 'electron', 'bridge-inject.js'));
const bundle = buildBundle(path.join(__dirname, '..', 'bridge'), { probe: 'ok' });
assert.ok(bundle.includes("window.__serapiBridge.start('bridge.js')"));
assert.ok(bundle.includes('define("symbols.js"'));
assert.ok(bundle.includes('define("bridge.js"'));
assert.ok(bundle.includes('"bridge.js",'));
assert.strictEqual((bundle.match(/__serapiBridge\.define\(/g) || []).length, 38);
assert.ok(bundle.includes('function texts(items)') && !bundle.includes('export function texts'),
  'bridge esm source is transformed to classic script at build time');
assert.ok(bundle.includes('window.__SERAPI_I18N'));
new vm.Script(bundle, { filename: 'bridge-bundle.js' });
const context = { window: {}, console: { error() {}, log() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
vm.createContext(context);
vm.runInContext(bundle, context, { filename: 'bridge-bundle.js' });
assert.strictEqual(context.window.__serapiBridgeInjected, true);
const comments = context.window.__serapiBridge.require('comments.js');
assert.strictEqual(JSON.stringify(comments.texts([{ text: ' x ' }])), '["x"]');
assert.strictEqual(JSON.stringify(comments.ranges([{ commentId: 1, range: { start: 2, length: 3 }, byMe: true }])),
  '[{"from":2,"to":5,"commentId":"1","own":true}]');
const symbols = context.window.__serapiBridge.require('symbols.js');
const lint = context.window.__serapiBridge.require('lint.js');
const termsModel = context.window.__serapiBridge.require('terms_model.js');
const editorState = context.window.__serapiBridge.require('editor_state.js');
assert.strictEqual(typeof editorState.flags, 'function');
assert.strictEqual(typeof termsModel.termEntryToGui, 'function');
assert.strictEqual(typeof lint.analyze, 'function');
assert.strictEqual(symbols.text({ symbols: [{ type: 1, value: 20320 }] }), '你');
const rowStatus = context.window.__serapiBridge.require('row_status.js');
assert.strictEqual(rowStatus.fromMeta({ status: 'rejected' }, true), 'rejected');
assert.ok(bundle.includes('function activeRowId()'), 'remote row refresh can infer the active grid row');
assert.ok(bundle.includes("addEventListener('input'"), 'engine text edits trigger a row refresh');
const tagIdentity = context.window.__serapiBridge.require('tag_identity.js');
const detect = context.window.__serapiBridge.require('editor_detect.js');
const rowFetch = context.window.__serapiBridge.require('row_fetch.js');
const legacyApi = context.window.__serapiBridge.require('legacy_api.js');
assert.strictEqual(typeof legacyApi.post, 'function');
const pageHelpers = context.window.__serapiBridge.require('page_helpers.js');
assert.strictEqual(typeof pageHelpers.page, 'function');
assert.ok(pageHelpers.PAGE);
for (const id of ['page_info.js', 'capabilities.js', 'page_api.js', 'new_rows.js', 'new_rows_dom.js']) {
  const api = context.window.__serapiBridge.require(id);
  assert.strictEqual(typeof api.create, 'function', id);
}
for (const id of ['rows_runtime.js', 'hits_api.js', 'segment_view.js', 'filter_workflow.js', 'row_focus.js', 'tags_api.js', 'row_ops.js', 'segment_api.js', 'preview_context.js', 'terms_api.js', 'terms_add.js', 'segment_info.js', 'concordance_api.js', 'tm_hits.js']) {
  const api = context.window.__serapiBridge.require(id);
  assert.strictEqual(typeof api.create, 'function', id);
}
const rowsApi = context.window.__serapiBridge.require('rows_api.js');
assert.strictEqual(typeof rowsApi.start, 'function');
const tasksApi = context.window.__serapiBridge.require('task_list_api.js');
assert.strictEqual(typeof tasksApi.fetch, 'function');
const i18n = context.window.__serapiBridge.require('i18n.js');
assert.strictEqual(typeof i18n, 'function');
for (const [id, method] of [['api_client.js', 'fetch'], ['hits.js', 'map'], ['rows_store.js', 'state'], ['filter_api.js', 'state']]) {
  const api = context.window.__serapiBridge.require(id);
  assert.strictEqual(typeof api[method], 'function', id);
}
assert.strictEqual(typeof rowFetch.fetchRow, 'function');
assert.strictEqual(typeof detect.detectEditor, 'function');
assert.strictEqual(typeof detect.fingerprintHash, 'function');
assert.strictEqual(tagIdentity.displayOf({ display: '${x}' }), '${x}');
console.log('BRIDGE_BUNDLE_TEST: PASS');
for (const globalName of ['__mdComments', '__mdSymbols', '__mdLint', '__mdRowsStore', '__mdFilter', 'serapiT']) {
  assert.strictEqual(context.window[globalName], undefined,
    'production bundle must not expose module global ' + globalName);
}
assert.ok(context.window.__md && context.window.__md.api,
  'only the entry window.__md API is exposed');

