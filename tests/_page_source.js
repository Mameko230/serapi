/* 离线契约测试的页面源：先注入纯模块，再加载 bridge.js（与生产注入顺序一致）。 */
const fs = require('fs');
const path = require('path');
const { transformEsmModule } = require(path.join(__dirname, '..', 'electron', 'bridge-esm'));
const APP = path.join(__dirname, '..', 'bridge');
const MODULES = ['adapter_dom.js', 'editor_detect.js', 'symbols.js', 'tag_identity.js', 'comments.js', 'hits.js', 'lint.js', 'rows_store.js', 'rows_api.js',
  'filter_api.js', 'legacy_api.js', 'terms_model.js', 'terms_api.js', 'segment_info.js',
  'concordance_api.js', 'row_ops.js', 'tm_hits.js', 'segment_api.js',
  'segment_view.js', 'capabilities.js', 'new_rows.js', 'row_focus.js',
  'page_info.js', 'page_api.js', 'tags_api.js', 'terms_add.js',
  'filter_workflow.js', 'new_rows_dom.js', 'page_helpers.js', 'hits_api.js',
  'rows_runtime.js', 'task_list_api.js'];
const graph = JSON.parse(fs.readFileSync(path.join(APP, 'module-graph.json'), 'utf8'));
const exportsMap = graph.exports || {};
const parts = [
  'window.__serapiBridge = { require: function (id) { return window[' + JSON.stringify(exportsMap) + '[id]]; } };',
  'window.__MD_PAGE_RULES = '
    + fs.readFileSync(path.join(APP, 'page_rules.json'), 'utf8') + ';',
];
const ESM = new Set(['adapter_dom.js', 'comments.js', 'tag_identity.js', 'symbols.js', 'row_status.js', 'editor_state.js', 'lint.js', 'terms_model.js', 'rows_store.js', 'hits.js', 'api_client.js', 'page_info.js', 'page_api.js', 'tags_api.js', 'tm_hits.js', 'concordance_api.js', 'row_focus.js', 'row_ops.js', 'segment_api.js', 'segment_view.js', 'segment_info.js', 'terms_api.js', 'new_rows.js', 'capabilities.js', 'filter_workflow.js', 'legacy_api.js', 'row_fetch.js', 'task_list_api.js', 'editor_detect.js', 'page_helpers.js', 'new_rows_dom.js', 'filter_api.js', 'hits_api.js', 'terms_add.js', 'rows_runtime.js', 'preview_context.js', 'rows_api.js', 'i18n.js', 'bridge.js']);
parts.push(...MODULES.map((name) => {
  const source = fs.readFileSync(path.join(APP, name), 'utf8');
  if (!ESM.has(name)) return source;
  // ESM sources are module-scoped; in this classic test harness wrap them so
  // top-level helper names (create, analyze, ...) cannot collide across files.
  return '(function () {\n' + transformEsmModule(source, name) + '\n})();';
}));
const bridgeSource = fs.readFileSync(path.join(APP, 'bridge.js'), 'utf8');
parts.push(ESM.has('bridge.js') ? transformEsmModule(bridgeSource, 'bridge.js') : bridgeSource);
module.exports = parts.join('\n');
