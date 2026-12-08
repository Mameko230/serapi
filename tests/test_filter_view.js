// Filter summary and condition markup are DOM-light and injectable.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = {
  window: {
    SerapiFilter: {
      FIELDS: ['source', 'target'], OPS: ['contains'],
      FIELD_LABELS: { source: '原文', target: '译文' },
      OP_LABELS: { contains: '包含' },
      normalizeCondition: (c) => ({ field: c.field || 'source', op: c.op || 'contains', value: c.value || '' }),
    },
    SerapiFullFilter: { categoryLabel: (c) => `分类:${c}` },
  },
  console, JSON, Array, String, Object, Number,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'filter-view.js'), 'utf8'), context);
let info = '';
const state = { filterConditions: [] };
const V = context.window.SerapiFilterView.create({
  document: { querySelector() { return null; }, querySelectorAll() { return []; } },
  state,
  esc: (v) => String(v),
  fullFilter: context.window.SerapiFullFilter,
  isBusy: () => false,
  setFilterInfo: (v) => { info = v; },
  documentRowTotal: () => 100,
  getSegments: () => [{ _dirty: true }, {}],
  filterActive: () => true,
  filterMeta: () => ({ category: 'confirmed', total: 100, query: 'x', conditions: [{ value: 'a' }] }),
  filterHits: () => [1, 2],
  scheduleRun() {},
});
V.renderSummary();
assert.ok(info.includes('状态 分类:confirmed'));
assert.ok(info.includes('全文 100 段'));
assert.ok(info.includes('命中 2 段'));
assert.ok(info.includes('草稿 1 段按服务端内容'));
const row = V.conditionRow({ field: 'target', op: 'contains', value: 'abc' }, 0);
assert.ok(row.includes('原文') && row.includes('译文'));
assert.ok(row.includes('value="abc"'));
assert.ok(row.includes('data-filter-remove="0"'));
console.log('FILTER_VIEW_TEST: PASS');
