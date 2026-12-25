// Concordance view: direction, open/close, safe highlight markup, metadata
// priority over match rate, and Tag rendering through the editor tag pill owner.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Map, Set, setTimeout, clearTimeout, Promise };
context.window = context;
context.window.getSelection = () => null;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'concordance-view.js'), 'utf8'), context);

function makeEl() {
  return { hidden: false, innerHTML: '', textContent: '', value: '', querySelectorAll: () => [], addEventListener() {} };
}
const overlay = makeEl();
overlay.hidden = true;
const query = { value: '', focus() {}, select() {} };
const listEl = makeEl();
const detailEl = makeEl();
const statusEl = makeEl();
const countEl = makeEl();
const labelEl = makeEl();
const buttons = [
  { dataset: { direction: 'source' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
  { dataset: { direction: 'target' }, classList: { values: new Set(), toggle(n, on) { if (on) this.values.add(n); else this.values.delete(n); } } },
];
const document = {
  querySelector(sel) {
    if (sel === '#concordanceOverlay') return overlay;
    if (sel === '#concordanceQuery') return query;
    if (sel === '#concordanceList') return listEl;
    if (sel === '#concordanceDetail') return detailEl;
    if (sel === '#concordanceStatus') return statusEl;
    if (sel === '#concordanceCount') return countEl;
    if (sel === '#concordanceQueryLabel') return labelEl;
    return null;
  },
  querySelectorAll(sel) { return sel === '#concordanceDirection button' ? buttons : []; },
};
const pillCalls = [];
const ruleCalls = [];
let pairInfoArg = null;
const tokenA = { t: 'tag', name: 'mq:rxt', display: { text: 'rxt-1' }, output: '1' };
const tokenB = { t: 'tag', attrs: { name: 'attrs-name' }, display: 'plain' };
const pairInfo = new Map([[tokenA, 'pair-A']]);
const state = { req: 0, items: [], selected: 0, text: '', query: '', direction: 'source', timer: null };
const api = context.window.SerapiConcordanceView.create({
  document, window: context.window, state,
  esc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  toast: () => {}, currentLookupWord: () => '',
  f3PairInfo: (tokens) => { pairInfoArg = tokens; return pairInfo; },
  renderTagPill: (run, rule, info, focusable) => {
    pillCalls.push({ run, rule, info, focusable });
    return `<span class="tag-pill synthetic">${run.label}</span>`;
  },
  tagRuleFor: (token) => {
    ruleCalls.push(token);
    return { kind: 'synthetic-rule', token };
  },
  selectedTokensFromRoot: () => [], getSegments: () => [], getState: () => ({ current: 0 }),
  mapFragmentTokensToSource: () => ({ tokens: [] }), wholeInsertMode: () => 'caret',
  insertWholeTokensAtTarget: () => true, insertTokenFragmentAtTarget: () => true,
  insertWholeTextAtTarget: () => true, insertTextAtTarget: () => true,
});

// --- Existing interactions ---------------------------------------------------
api.setDirection('target');
assert.strictEqual(buttons[1].classList.values.has('active'), true);
api.open();
assert.strictEqual(overlay.hidden, false);
assert.strictEqual(query.value, '');
api.close();
assert.strictEqual(overlay.hidden, true);
const html = api.highlightHtml('abcABC', 'a');
assert.ok(html.includes('<mark class="ci-hit">a</mark>'));
assert.ok(api.highlightHtml('<x>', '') === '&lt;x&gt;');

// --- Tags reuse the editor tag pill renderer ---------------------------------
pillCalls.length = 0;
ruleCalls.length = 0;
pairInfoArg = null;
const tokenHtml = api.tokenHtml([
  { t: 'text', v: 'Hello needle world' }, tokenA, { t: 'newline' }, tokenB,
], 'needle');
assert.strictEqual(pillCalls.length, 2, 'every Tag token is rendered by the shared tag pill renderer');
assert.strictEqual(ruleCalls.length, 2, 'the tag rule owner is consulted for every Tag token');
assert.strictEqual(ruleCalls[0].t, 'tag', 'tagRuleFor receives the tag token built for the pill');
assert.strictEqual(ruleCalls[0].name, 'mq:rxt');
assert.strictEqual(pairInfoArg.length, 4, 'pair info is computed over the whole token list');
assert.strictEqual(pillCalls[0].run.t, 'tag');
assert.strictEqual(pillCalls[0].run.name, 'mq:rxt');
assert.strictEqual(pillCalls[0].run.label, 'rxt-1');
assert.strictEqual(pillCalls[0].run.token.output, '1', 'the original token fields are preserved for pairing/hydration');
assert.strictEqual(pillCalls[0].rule.kind, 'synthetic-rule');
assert.strictEqual(pillCalls[0].info, 'pair-A', 'the tag pair info for this token is forwarded');
assert.strictEqual(pillCalls[0].focusable, true);
assert.strictEqual(pillCalls[1].run.name, 'attrs-name', 'attrs.name is the fallback name for a tag token');
assert.strictEqual(pillCalls[1].run.label, 'plain');
assert.strictEqual(pillCalls[1].run.token.attrs.name, 'attrs-name');
assert.strictEqual(pillCalls[1].info, undefined, 'a tag without pair info gets undefined pairing');
assert.ok(tokenHtml.includes('<mark class="ci-hit">needle</mark>'), 'text tokens are still search-highlighted');
assert.ok(tokenHtml.includes('data-token-index="0"') && tokenHtml.includes('data-token-index="1"'));
assert.ok(tokenHtml.includes('<br>'), 'newline tokens render a line break');
assert.ok(tokenHtml.includes('data-token-index="2"'));
assert.strictEqual(api.tokenHtml([], 'x'), '', 'empty tokens render nothing');
assert.strictEqual(api.tokenHtml(null, 'x'), '');

// --- Metadata priority over match rate --------------------------------------
state.query = 'needle';
state.selected = 0;
state.items = [];
const richItem = {
  src: 'Alpha needle', tgt: 'Beta needle', user: 'Editor A', time: '2026-12-25T01:02:03Z',
  project: 'Project X', doc: 'TM-File-A.tmx', res: 'tm-0001', rate: 100, match: 100,
  langSrc: 'en', langTgt: 'zh',
};
const fallbackItem = { src: 'No meta needle', tgt: 'No meta tgt', rate: 99, match: 99 };
const resOnlyItem = { src: 'Res only needle', tgt: 'Res only tgt', res: 'TM-RES-ONLY', rate: 5, match: 5 };
api.renderResults({ items: [richItem, fallbackItem, resOnlyItem], total: 3, text: 'needle' });
assert.ok(listEl.innerHTML.includes('Alpha <mark'), 'results list keeps search highlighting');
assert.ok(listEl.innerHTML.includes('Editor A') && listEl.innerHTML.includes('2026-12-25'));
assert.strictEqual(statusEl.textContent, '共 3 条语词检索结果');
assert.strictEqual(countEl.textContent, '3');
assert.strictEqual(labelEl.textContent, 'needle');

const richDetail = detailEl.innerHTML;
assert.ok(richDetail.includes('<span class="cd-file">TM-File-A.tmx</span>'),
  'the detail file header uses item.doc before item.res');
assert.ok(richDetail.includes('Editor A'), 'the editor is shown');
assert.ok(richDetail.includes('2026-12-25T01:02:03Z'), 'the edit time is shown');
assert.ok(richDetail.includes('Project X'), 'the project is shown');
assert.ok(richDetail.includes('cd-meta-grid'), 'metadata lives in the meta grid');
const metaStart = richDetail.indexOf('cd-meta-grid');
const grid = richDetail.slice(metaStart);
assert.ok(grid.indexOf('编辑者') >= 0 && grid.indexOf('编辑时间') >= 0
  && grid.indexOf('项目') >= 0 && grid.indexOf('TM 来源') >= 0);
assert.ok(grid.indexOf('编辑者') < grid.indexOf('编辑时间')
  && grid.indexOf('编辑时间') < grid.indexOf('项目')
  && grid.indexOf('项目') < grid.indexOf('TM 来源'),
'metadata priority order is editor -> time -> project -> TM source');
assert.ok(!richDetail.includes('匹配 <b>'), 'the old match-rate hero is gone from the detail');
assert.ok(!richDetail.includes('100%') && !richDetail.includes('>100<'),
  'the match rate is not displayed as a hero value');
assert.ok(richDetail.includes('Alpha <mark class="ci-hit">needle</mark>')
  && richDetail.includes('Beta <mark class="ci-hit">needle</mark>'),
'source/target context is still rendered with the search highlight');
assert.ok(!richDetail.includes('No meta'), 'only the selected item is rendered in the detail');

// Missing metadata falls back to placeholders and item.res supplies the file.
api.select(1);
const fallbackDetail = detailEl.innerHTML;
assert.ok(fallbackDetail.includes('No meta <mark class="ci-hit">needle</mark>')
  && fallbackDetail.includes('No meta tgt'));
assert.ok(fallbackDetail.includes('未知作者'), 'missing editor falls back to the placeholder');
assert.ok(fallbackDetail.includes('<b>—</b>'), 'missing time/project/file fall back to dashes');
assert.ok(!fallbackDetail.includes('未知作者') || !fallbackDetail.includes('Editor A'),
  'the previous item metadata does not leak into the next detail');

api.select(2);
const resDetail = detailEl.innerHTML;
assert.ok(resDetail.includes('<span class="cd-file">TM-RES-ONLY</span>'),
  'when doc is missing, the detail file header falls back to item.res');
assert.ok(resDetail.includes('Res only <mark class="ci-hit">needle</mark>'));
assert.ok(!resDetail.includes('TM-File-A.tmx'), 'the previous item TM file does not leak');
assert.strictEqual(state.selected, 2);

// Empty results: list and detail both explain the empty state.
api.renderResults({ items: [], total: 0, text: 'needle' });
assert.ok(listEl.innerHTML.includes('没有匹配的翻译记忆片段'));
assert.ok(statusEl.textContent.includes('没有匹配的翻译记忆片段'));
assert.strictEqual(countEl.textContent, '0');
assert.ok(detailEl.innerHTML.includes('选择左侧结果查看完整上下文'));

console.log('CONCORDANCE_VIEW_TEST: PASS');
