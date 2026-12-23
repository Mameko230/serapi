// Hits view row markup is pure enough to test without a browser DOM.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8'), context);
const H = context.window.SerapiHitsView.create({
  document: { createElement() { return { innerHTML: '' }; } },
  $() { return null; },
  state: { selectedHit: 0 },
  selectHits() { return []; },
  visibleHits() { return []; },
  visibleHitRows() { return []; },
  hitsRenderSignature() { return ''; },
  hitTagStats: () => ({ tags: 1, newlines: 0 }),
  hitDomKey: () => 'key-1',
  termBaseDisplayName: () => 'TB',
  tmHitSameDocument: () => true,
  esc: (v) => String(v),
  selectHit() {}, insertHit() {}, jumpToTmHit() {},
  renderHitDetail() {}, bindHitsEmptyActions() {},
  scheduleTermHighlights() {}, requestTermBaseNames() {},
  isLoading: () => false, getError: () => '',
});
const html = H.rowHtml({ type: 'TB', rate: '术语', src: 's', tgt: 't' }, 2, 0);
assert.ok(html.includes('data-index="2"'));
assert.ok(html.includes('Tag ×1'));
assert.ok(html.includes('data-hit-jump="2"'));
assert.ok(html.includes('hit-jump-spinner') && html.includes('hit-jump-label') && html.includes('定位中…'));
assert.ok(html.includes('Ctrl+1 插入'));
assert.ok(!html.includes('undefined'));
assert.strictEqual(typeof H.cancelPendingJump, 'function');

// Loading a next row with no cache must keep the previous list/detail context
// dimmed in place, show a row-specific hint, and never clear the whole pane.
let loading = true;
let detailCalls = 0;
const classes = () => {
  const set = new Set();
  return { add: (name) => set.add(name), remove: (name) => set.delete(name),
    contains: (name) => set.has(name),
    toggle(name, force) { if (force) set.add(name); else set.delete(name); return !!force; } };
};
const section = { classList: classes() };
const hitList = {
  innerHTML: '<div class="hit">previous-row</div>', classList: classes(), attrs: {},
  closest: (selector) => selector === '.hits-section' ? section : null,
  querySelector: () => ({}), querySelectorAll: () => [],
  setAttribute(name, value) { this.attrs[name] = value; },
};
const hint = { hidden: true, textContent: '' };
const loadingView = context.window.SerapiHitsView.create({
  document: { createElement() { return { innerHTML: '' }; }, querySelectorAll() { return []; } },
  $: (selector) => ({ '#hitList': hitList, '#hitsLoadingHint': hint }[selector] || null),
  state: { selectedHit: 0 },
  selectHits: () => [], visibleHits: () => [], visibleHitRows: () => [],
  hitsRenderSignature: () => '', getError: () => '', isLoading: () => loading,
  getCurrentNo: () => 7,
  hitTagStats: () => ({ tags: 0, newlines: 0 }), hitDomKey: () => '',
  ...Object.fromEntries(['termBaseDisplayName', 'tmHitSameDocument', 'esc', 'selectHit', 'insertHit',
    'jumpToTmHit', 'bindHitsEmptyActions', 'scheduleTermHighlights', 'requestTermBaseNames'].map((name) => [name, () => ''])),
  renderHitDetail: () => { detailCalls += 1; },
});
loadingView.renderHits();
assert.strictEqual(hitList.innerHTML, '<div class="hit">previous-row</div>',
  'loading a cache miss must not replace the previous TMTB list');
assert.strictEqual(detailCalls, 0, 'loading must not clear/re-render the detail pane');
assert.strictEqual(hint.hidden, false);
assert.ok(hint.textContent.includes('第 7 段'));
assert.ok(section.classList.contains('is-loading'));
assert.strictEqual(hitList.attrs['aria-busy'], 'true');
loading = false;
loadingView.renderHits();
assert.strictEqual(section.classList.contains('is-loading'), false, 'loading class clears after the result arrives');
assert.strictEqual(hint.hidden, true);

// ---------------------------------------------------------------------------
// Q14 Option A: both source rows show real text. Current-only runs get a red
// minus mark on 当前原文; TM-only runs get a jade plus mark on TM 原文文本.
const escHtml = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const textOf = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
function makeView(state, overrides) {
  return context.window.SerapiHitsView.create({
    document: { querySelector: () => null, createElement: () => ({ innerHTML: '' }) },
    $: () => null,
    state,
    selectHits: () => [], visibleHits: () => [], visibleHitRows: () => [],
    hitsRenderSignature: () => '', hitTagStats: () => ({ tags: 0, newlines: 0 }),
    hitDomKey: (hit) => (hit && (hit.key || hit.src)) || '',
    termBaseDisplayName: () => '', tmHitSameDocument: () => false,
    isNewlineTag: (name) => name === 'mq:ch',
    runsFor: () => [[{ t: 'text', v: 'x' }]],
    esc: escHtml,
    selectHit() {}, insertHit() {}, jumpToTmHit() {}, renderHitDetail() {},
    bindHitsEmptyActions() {}, scheduleTermHighlights() {}, requestTermBaseNames() {},
    isLoading: () => false, getError: () => '',
    ...overrides,
  });
}
function sideHtml(html, side) {
  const start = html.indexOf(`data-diff-side="${side}"`);
  assert.ok(start >= 0, `diff ${side} row exists`);
  const from = html.lastIndexOf('<p', start);
  const end = html.indexOf('</p>', from);
  assert.ok(from >= 0 && end > from, `diff ${side} row is a paragraph`);
  return html.slice(from, end);
}
const diffState = { selectedHit: 0, current: 0 };
const DV = makeView(diffState);

// Shorter TM: the deleted current-only text must stay on the current row and
// must never be injected into the TM row.
const shorterHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 81, src: 'Hello', key: 'shorter' },
  { src: 'Hello old' }, '', '<span>译文</span>');
const shorterCurrent = sideHtml(shorterHtml, 'current');
const shorterCandidate = sideHtml(shorterHtml, 'candidate');
assert.ok(shorterCurrent.includes('tm-inline-del') && shorterCurrent.includes('old'),
  'current row marks the run missing from TM');
assert.ok(!shorterCurrent.includes('tm-inline-add'), 'current row never contains TM additions');
assert.ok(shorterCandidate.includes('Hello'), 'TM row keeps the real candidate text');
assert.ok(!shorterCandidate.includes('old'), 'deleted current text is not injected into the TM row');
assert.ok(!shorterCandidate.includes('tm-inline-del'), 'TM row never gets the current-only deletion mark');
assert.ok(textOf(shorterHtml).includes('− TM 缺少 1 处'), 'missing-run summary counts the short TM run');
assert.ok(textOf(shorterHtml).includes('＋ TM 多出 0 处'), 'extra-run summary is zero for a shorter TM');
assert.ok(shorterHtml.includes('只看差异') && shorterHtml.includes('aria-pressed="false"'),
  '只看差异 defaults to off and is keyboard-focusable button markup');

// Longer TM: the added run is only marked on the TM row.
const longerHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 81, src: 'Hello new', key: 'longer' },
  { src: 'Hello' }, '', '<span>译文</span>');
const longerCurrent = sideHtml(longerHtml, 'current');
const longerCandidate = sideHtml(longerHtml, 'candidate');
assert.ok(!longerCurrent.includes('new') && !longerCurrent.includes('tm-inline-add'),
  'current row stays untouched when TM has an extra run');
assert.ok(longerCandidate.includes('tm-inline-add') && longerCandidate.includes('new'),
  'TM row marks its extra run with a plus');
assert.ok(textOf(longerHtml).includes('− TM 缺少 0 处'));
assert.ok(textOf(longerHtml).includes('＋ TM 多出 1 处'));

// Both directions at once: each row owns only its side of the change.
const bothHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 81, src: 'Hello new', key: 'both' },
  { src: 'Hello old' }, '', '<span>译文</span>');
const bothCurrent = sideHtml(bothHtml, 'current');
const bothCandidate = sideHtml(bothHtml, 'candidate');
assert.ok(bothCurrent.includes('tm-inline-del') && bothCurrent.includes('old') && !bothCurrent.includes('new'));
assert.ok(bothCandidate.includes('tm-inline-add') && bothCandidate.includes('new') && !bothCandidate.includes('old'));
assert.ok(textOf(bothHtml).includes('− TM 缺少 1 处') && textOf(bothHtml).includes('＋ TM 多出 1 处'));

// Two separate missing runs are counted as 2 (runs, not characters).
const runsHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 81, src: 'one three five', key: 'runs' },
  { src: 'one two three four five' }, '', '<span>译文</span>');
assert.ok(textOf(runsHtml).includes('− TM 缺少 2 处'), 'summary counts contiguous change runs');
assert.ok(textOf(runsHtml).includes('＋ TM 多出 0 处'));
assert.ok(sideHtml(runsHtml, 'candidate').includes('one ') && sideHtml(runsHtml, 'candidate').includes('three'));
assert.ok(!sideHtml(runsHtml, 'candidate').includes('two') && !sideHtml(runsHtml, 'candidate').includes('four'),
  'deleted runs are absent from the TM row');

// Identical (or 100%) text: both rows are plain and the summary says 完全一致.
const equalHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 91, src: 'Same text', key: 'eq' },
  { src: 'Same text' }, '', '<span>译文</span>');
assert.ok(!equalHtml.includes('tm-inline-add') && !equalHtml.includes('tm-inline-del') && !equalHtml.includes('tm-inline-badge'),
  'equal text renders no diff markers');
assert.ok(textOf(equalHtml).includes('完全一致') && !textOf(equalHtml).includes('TM 缺少'));
assert.ok(sideHtml(equalHtml, 'current').includes('Same text') && sideHtml(equalHtml, 'candidate').includes('Same text'));
const hundredHtml = DV.tmDetailHtml(
  { type: 'TM', rate: '100%', src: 'New', key: 'hundred' },
  { src: 'Old' }, '', '<span>译文</span>');
assert.ok(!hundredHtml.includes('tm-inline-add') && !hundredHtml.includes('tm-inline-del'),
  '100% hits skip diff marking');
assert.ok(textOf(hundredHtml).includes('完全一致'));
assert.ok(sideHtml(hundredHtml, 'current').includes('Old') && sideHtml(hundredHtml, 'candidate').includes('New'),
  'both rows still show their real text at 100%');

// All current/TM text is untrusted and must stay escaped.
const escapeHtml = DV.tmDetailHtml(
  { type: 'TM', rate: 81, src: '<i>&y</i>', key: 'esc' },
  { src: '<b>&x</b>' }, '', '<span>译文</span>');
assert.ok(!escapeHtml.includes('<b>') && !escapeHtml.includes('<i>'), 'diff text is escaped, not injected as HTML');
assert.ok(escapeHtml.includes('&lt;') && escapeHtml.includes('&gt;') && escapeHtml.includes('&amp;'),
  'escaped source text is visible');

// 只看差异: off by default, collapses long equal runs on both rows with context,
// and resets when the segment (or selected hit) changes.
{
  const state = { selectedHit: 0, current: 0 };
  const view = makeView(state, { hitDomKey: (hit) => hit.key });
  const prefix = 'あ'.repeat(80);
  const suffix = 'い'.repeat(80);
  const seg = { src: `${prefix}OLD${suffix}` };
  const hit = { type: 'TM', rate: 60, src: `${prefix}NEW${suffix}`, key: 'long' };
  const full = view.tmDetailHtml(hit, seg, '', '');
  assert.ok(full.includes(prefix) && full.includes(suffix), '默认展示完整等值上下文');
  assert.ok(!full.includes('…'), '默认不折叠');
  assert.ok(full.includes('aria-pressed="false"'));
  view.setDiffOnly(true);
  const only = view.tmDetailHtml(hit, seg, '', '');
  assert.ok(only.includes('aria-pressed="true"') && only.includes('tm-inline-only active'),
    '只看差异 exposes its active state');
  assert.ok(only.includes('…'), '只看差异 collapses long equal runs');
  assert.ok(!only.includes('あ'.repeat(15)) && only.includes('あ'.repeat(14)),
    'collapsed prefix keeps 14 chars of context');
  assert.ok(!only.includes('い'.repeat(15)) && only.includes('い'.repeat(14)),
    'collapsed suffix keeps 14 chars of context');
  assert.ok(sideHtml(only, 'current').includes('…') && sideHtml(only, 'candidate').includes('…'),
    'both rows collapse the same long equal runs');
  assert.ok(sideHtml(only, 'current').includes('OLD') && sideHtml(only, 'candidate').includes('NEW'),
    'diff runs stay visible when equal context is collapsed');
  state.current = 1;
  const reset = view.tmDetailHtml(hit, seg, '', '');
  assert.ok(!reset.includes('…'), 'segment change resets 只看差异 to off');
  assert.ok(reset.includes(prefix) && reset.includes(suffix));
  assert.strictEqual(view.getDiffOnly(hit), false);
  view.setDiffOnly(true);
  view.tmDetailHtml(hit, seg, '', '');
  const other = { ...hit, key: 'other' };
  const otherHtml = view.tmDetailHtml(other, seg, '', '');
  assert.ok(!otherHtml.includes('…') && otherHtml.includes('aria-pressed="false"'),
    'selecting another hit resets 只看差异 to off');
}

// ---------------------------------------------------------------------------
// Q10 reading mode in hits-detail.js: compact list mode by default, explicit
// 展开详情/收起详情 toggle, whole-section body, reset on segment/hit change.
const classListFor = () => {
  const set = new Set();
  return {
    add: (...names) => names.forEach((name) => set.add(name)),
    remove: (...names) => names.forEach((name) => set.delete(name)),
    contains: (name) => set.has(name),
    toggle(name, force) {
      const next = force === undefined ? !set.has(name) : !!force;
      if (next) set.add(name); else set.delete(name);
      return next;
    },
  };
};
const detailContext = {
  window: {}, console, JSON, Array, String, Object, Number, Math, Intl, Uint16Array,
  localStorage: {
    reads: 0, writes: 0,
    getItem() { this.reads += 1; return '1'; },
    setItem() { this.writes += 1; },
  },
};
vm.createContext(detailContext);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-detail.js'), 'utf8'), detailContext);

const rState = { current: 0, selectedHit: 0, hitFilter: 'all' };
const rHits = [
  { type: 'TM', rate: '81%', src: 'Hello old', tgt: '你好', key: 'r1' },
  { type: 'TM', rate: '92%', src: 'World', tgt: '世界', key: 'r2' },
];
const rSegs = [
  { src: 'Hello old', srcRuns: [[{ t: 'text', v: 'Hello old' }]] },
  { src: 'World', srcRuns: [[{ t: 'text', v: 'World' }]] },
];
const rView = makeView(rState, { hitDomKey: (hit) => hit.key });
const rSection = { classList: classListFor() };
const rHost = {
  innerHTML: '',
  classList: classListFor(),
  get firstChild() { return this.innerHTML ? { tagName: 'DIV' } : null; },
  closest(selector) { return selector === '.hits-section' ? rSection : null; },
};
const detailButtons = {};
const rDocument = {
  querySelector(selector) {
    const id = selector.replace(/^#/, '');
    if (!rHost.innerHTML.includes(`id="${id}"`)) return null;
    const el = { listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn || null; } };
    detailButtons[id] = el;
    return el;
  },
};
function clickDetail(id) {
  const el = detailButtons[id];
  assert.ok(el && el.listeners.click, `detail button #${id} is bound`);
  el.listeners.click({ stopPropagation() {}, preventDefault() {} });
}
const detail = detailContext.window.SerapiHitsDetail.create({
  document: rDocument,
  $: (selector) => (selector === '#hitDetail' ? rHost : null),
  esc: escHtml,
  getState: () => rState,
  selectHits: () => rHits,
  getSegments: () => rSegs,
  hitIdentity: (h) => h.key,
  hitTagStats: () => ({ tags: 0, newlines: 0 }),
  hitTokenLabel: (token) => token.label || token.name || 'tag',
  termBaseDisplayName: () => '',
  getTbDetailPrefs: () => ({ languages: true, definitions: true, examples: true }),
  getTbDetailPending: () => new Map(),
  nextTbDetailReq: () => 1,
  getProjectInfo: () => ({ sourceLang: 'ja', targetLang: 'zh' }),
  invokeEngineApi: async () => ({}),
  hitsView: rView,
  sourceInlineHtml: () => '',
  renderTagPill: () => '',
  tagRuleFor: () => ({}),
  f3PairInfo: () => new Map(),
  tagSignature: () => '',
  tagDisplayValue: () => '',
  isNewlineTag: () => false,
  sourceTokensFromRuns: () => [],
  isProjectNewlineToken: () => false,
});

detail.render();
assert.ok(rHost.innerHTML.includes('>展开详情</button>'), 'detail defaults to compact list mode');
assert.ok(rHost.innerHTML.includes('aria-expanded="false"') && rHost.innerHTML.includes('aria-controls="hitDetail"'));
assert.ok(!rHost.classList.contains('expanded') && !rHost.classList.contains('reading'), 'default detail is not expanded');
assert.ok(!rSection.classList.contains('detail-reading'), 'default hits section is not in reading mode');
assert.strictEqual(detailContext.localStorage.reads, 0, 'reading mode is not read from localStorage');
assert.strictEqual(detailContext.localStorage.writes, 0, 'rendering never writes reading mode');

clickDetail('hitDetailToggle');
assert.ok(rHost.innerHTML.includes('>收起详情</button>'), 'toggle label switches to 收起详情');
assert.ok(rHost.innerHTML.includes('aria-expanded="true"'));
assert.ok(rHost.classList.contains('expanded') && rHost.classList.contains('reading'),
  'reading mode marks the detail as expanded/reading');
assert.ok(rSection.classList.contains('detail-reading'), 'hits section gets detail-reading for CSS to hide the list');
assert.ok(rHost.innerHTML.includes('Hello old'), 'reading mode still shows the selected hit');
assert.strictEqual(rState.current, 0, 'reading mode never switches segment');
assert.strictEqual(rState.selectedHit, 0, 'reading mode keeps the selected hit');
assert.strictEqual(detailContext.localStorage.writes, 0, 'toggling reading mode is not persisted');

// A same-hit re-render (for example a refreshed hit or TB detail arrival) must
// not drop the reader back to list mode.
rHits[0].rate = '83%';
detail.render();
assert.ok(rHost.classList.contains('expanded') && rSection.classList.contains('detail-reading'),
  'same selected hit keeps reading mode across re-render');

// 只看差异 state is part of the detail signature and re-renders immediately.
clickDetail('tmDiffOnly');
assert.ok(rHost.innerHTML.includes('aria-pressed="true"') && rHost.innerHTML.includes('tm-inline-only active'),
  'diff-only toggle shows its active state');
clickDetail('tmDiffOnly');
assert.ok(rHost.innerHTML.includes('aria-pressed="false"'), 'diff-only toggle can be turned off again');

// Selecting another hit returns to list mode.
rState.selectedHit = 1;
detail.render();
assert.ok(rHost.innerHTML.includes('>展开详情</button>'));
assert.ok(!rHost.classList.contains('expanded') && !rHost.classList.contains('reading'));
assert.ok(!rSection.classList.contains('detail-reading'));

// Re-enter reading mode, then change the current segment: return to list mode.
clickDetail('hitDetailToggle');
assert.ok(rSection.classList.contains('detail-reading'));
rState.current = 1;
detail.render();
assert.ok(!rHost.classList.contains('expanded') && !rHost.classList.contains('reading'));
assert.ok(!rSection.classList.contains('detail-reading'));
assert.ok(rHost.innerHTML.includes('>展开详情</button>'));
assert.ok(!rHost.innerHTML.includes('aria-expanded="true"'));

// The filter chips stay in the section head while reading; changing a filter
// returns to the list so the (now filtered) list is visible instead of hidden.
clickDetail('hitDetailToggle');
assert.ok(rSection.classList.contains('detail-reading'));
rState.hitFilter = 'TM';
detail.render();
assert.ok(!rHost.classList.contains('expanded') && !rHost.classList.contains('reading'));
assert.ok(!rSection.classList.contains('detail-reading'));
assert.ok(rHost.innerHTML.includes('>展开详情</button>'));

// No hits: the detail is cleared and no stale reading class remains.
rHits.length = 0;
detail.render();
assert.strictEqual(rHost.innerHTML, '');
assert.ok(!rHost.classList.contains('expanded') && !rSection.classList.contains('detail-reading'));
assert.strictEqual(detailContext.localStorage.writes, 0, 'no reading-mode persistence was ever written');

// CSS guard for Q10: reading mode hides the list and lets the detail own the
// section body with its own scroll; the old fixed 44% share is gone.
const detailCss = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'styles.css'), 'utf8');
assert.ok(/\.hits-section\.detail-reading\s+\.hits-scroll\s*\{[^}]*display:\s*none\s*;/.test(detailCss),
  'reading mode CSS hides the hit list');
assert.ok(/\.hits-section\.detail-reading\s+\.hit-detail\s*\{[^}]*flex:\s*1 1 auto\s*;[^}]*min-height:\s*0\s*;[^}]*max-height:\s*none\s*;/.test(detailCss),
  'reading mode detail fills the section body');
assert.ok(/\.hit-detail\.expanded\s*\{[^}]*flex:\s*1 1 auto\s*;[^}]*min-height:\s*0\s*;[^}]*max-height:\s*none\s*;/.test(detailCss),
  'expanded detail grows instead of keeping the old fixed 44% share');
assert.ok(/\.hit-detail\s*\{[^}]*overflow-y:\s*auto\s*;/.test(detailCss),
  'reading mode detail scrolls internally');
console.log('HITS_VIEW_TEST: PASS');
