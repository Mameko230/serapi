// QA unified list: one count source, no confidence bucket, rule cards.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nextQuery = () => null;
const context = { window: {}, console, JSON, Array, String, Object, Number, Map, Set, document: { querySelector: () => null } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-view.js'), 'utf8'), context);

const els = {
  '#qaCount': { textContent: '' },
  '#qaSeverity': { textContent: '', innerHTML: '' },
  '#qaList': { innerHTML: '' },
  '#railQualityCount': { textContent: '' },
};
context.document.querySelector = (selector) => els[selector] || null;
let qaIssues = [];
let quoteIssues = [];
const appliedWarnings = [];
const Q = context.window.SerapiQaView.create({
  document: { querySelector() { return null; } },
  $(selector) { return els[selector] || { textContent: '', innerHTML: '' }; },
  $$() { return []; },
  state: { current: 0 },
  esc: (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  getSegments: () => [{ no: 9, tgtLines: [] }],
  selectQaIssues: () => qaIssues,
  getQuoteIssues: () => quoteIssues,
  setQuoteIssues(v) { quoteIssues = v; },
  quoteIssuesFromLines: () => quoteIssues,
  activeRuleCount: () => 1,
  focusQA() {}, findQuoteOtherSide() {}, openQaSettings() {}, ignoreQaRule() {},
  applyQaTagWarnings: (issues) => appliedWarnings.push(issues),
});

const row = Q.rowHtml({ severity: 'error', line: 2, rule: 'tags', msg: 'bad <tag>', quoteFind: 1 }, 0);
assert.ok(row.includes('qa-item error'));
assert.ok(row.includes('qa-line">第 3 行'), 'line number moves before the reason');
assert.ok(row.includes('bad &lt;tag&gt;'));
assert.ok(row.includes('data-quote-find="0"'));
assert.ok(!row.includes('qa-ignore'), 'row has no repeated per-item ignore control');
assert.ok(!Q.rowHtml({ severity: 'warn', line: 0, rule: 'x', msg: 'm' }, 0).includes('qa-quote-find'));

const issues = [
  { severity: 'warn', rule: '术语', ruleKey: 'terms', line: 4, msg: '术语未采用：奖励 → 报酬', confidence: 'medium' },
  { severity: 'error', rule: '数字', ruleKey: 'digits', line: 2, msg: '原文数字 “0010” 在译文中缺少 1 处', confidence: 'high' },
  { severity: 'error', rule: 'Tag', ruleKey: 'tags', line: 0, msg: '缺少 tag <sprite=2>', confidence: 'high' },
  { severity: 'error', rule: '数字', ruleKey: 'digits', line: 3, msg: '译文多出数字 “2” 1 处', confidence: 'high' },
  { severity: 'warn', rule: '术语', ruleKey: 'terms', line: 1, msg: '术语未采用：exp → 经验', confidence: 'medium' },
];
const entries = issues.map((q, idx) => ({ q, idx }));
const cards = Q.groupEntries(entries, issues.length);
assert.ok(!cards.includes('待确认') && !cards.includes('confidence'), 'confidence is not an UI bucket');
assert.strictEqual((cards.match(/qa-group-card/g) || []).length, 3, 'one card per rule, including single/multiple groups');
assert.ok(cards.indexOf('qa-group-card error" data-qa-group="digits"') < cards.indexOf('qa-group-card warn" data-qa-group="terms"'),
  'errors are ordered before reminders');
assert.ok(cards.includes('qa-group-title">数字') && cards.includes('qa-group-count">2 处'));
assert.strictEqual((cards.match(/data-qa-group-ignore=/g) || []).length, 3, 'one ignore control per lint rule group');
assert.strictEqual((cards.match(/data-qa-ignore=/g) || []).length, 0, 'no per-row ignore buttons');
assert.ok(!/qa-item[^>]*>.*?(数字|术语|Tag)/.test(cards), 'child rows do not repeat rule labels');
assert.ok(cards.includes('第 3 行') && cards.includes('第 4 行') && cards.includes('缺少 tag &lt;sprite=2&gt;'));

// Render: badge, header, and list all derive from the same flat issue array.
qaIssues = issues;
Q.render();
assert.deepStrictEqual(appliedWarnings.at(-1), qaIssues,
  'QA rendering projects its current Tag warnings into the editor');
assert.strictEqual(els['#qaCount'].textContent, '5', 'tab badge counts every visible lint issue');
assert.strictEqual(els['#railQualityCount'].textContent, '5');
assert.ok(els['#qaSeverity'].innerHTML.includes('3 错误') && els['#qaSeverity'].innerHTML.includes('2 提醒'),
  'summary counts include terms as reminders, not hidden tips');
assert.ok(els['#qaList'].innerHTML.includes('qa-group-card error') && els['#qaList'].innerHTML.includes('qa-group-card warn'));
assert.ok(!els['#qaList'].innerHTML.includes('qa-tips') && !els['#qaList'].innerHTML.includes('待确认'));

// Quote-only warnings participate in the same count/group, but offer no rule ignore.
quoteIssues = [{ severity: 'warn', rule: '引号', line: 0, msg: '段末有开引号', quoteFind: false }];
qaIssues = issues.slice(0, 1);
Q.render();
assert.strictEqual(els['#qaCount'].textContent, '2', 'quote issues count in the same badge');
assert.ok(els['#qaList'].innerHTML.includes('data-qa-group="引号"'));
assert.ok(!/qa-group-card warn" data-qa-group="引号"[\s\S]*?data-qa-group-ignore/.test(els['#qaList'].innerHTML));

qaIssues = [];
quoteIssues = [];
Q.render();
assert.strictEqual(els['#qaCount'].textContent, '0');
assert.ok(els['#qaSeverity'].textContent.includes('无问题'));
const projectsBefore = appliedWarnings.length;
Q.render();
assert.strictEqual(appliedWarnings.length, projectsBefore + 1,
  'the inline warning projection still syncs when the QA rail skips an identical repaint');

// E392: identical QA results must not rewrite the rail DOM (the same lint
// result can arrive from cached hits and a background refresh). QA rail
// rendering also never touches CSS Custom Highlights.
{
  let listHtml = '';
  let countText = '';
  let severityText = '';
  let severityHtml = '';
  let railText = '';
  const writes = [];
  const tracked = {
    '#qaCount': {
      get textContent() { return countText; },
      set textContent(v) { writes.push('count'); countText = String(v); },
    },
    '#qaList': {
      get innerHTML() { return listHtml; },
      set innerHTML(v) { writes.push('list'); listHtml = String(v); },
    },
    '#qaSeverity': {
      get textContent() { return severityText; },
      set textContent(v) { writes.push('severity'); severityText = String(v); },
      get innerHTML() { return severityHtml; },
      set innerHTML(v) { writes.push('severity'); severityHtml = String(v); },
    },
    '#railQualityCount': {
      get textContent() { return railText; },
      set textContent(v) { writes.push('rail'); railText = String(v); },
    },
  };
  let issues2 = [];
  let quotes2 = [];
  let activeRules = 1;
  let highlightMutations = 0;
  const previousCss = context.CSS;
  context.CSS = { highlights: {
    set() { highlightMutations += 1; },
    delete() { highlightMutations += 1; },
    get() { return null; },
  } };
  try {
    const V = context.window.SerapiQaView.create({
      document: { querySelector: () => null },
      $(selector) { return tracked[selector] || { textContent: '', innerHTML: '' }; },
      $$() { return []; },
      state: { current: 0 },
      esc: (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
      getSegments: () => [{ no: 9, key: 'synthetic-9', tgtLines: [] }],
      selectQaIssues: () => issues2,
      getQuoteIssues: () => quotes2,
      setQuoteIssues(v) { quotes2 = v; },
      quoteIssuesFromLines: () => quotes2,
      activeRuleCount: () => activeRules,
      focusQA() {}, findQuoteOtherSide() {}, openQaSettings() {}, ignoreQaRule() {},
    });
    issues2 = [{ severity: 'warn', rule: '术语', ruleKey: 'terms', line: 0, msg: 'term' }];
    V.render();
    const firstWrites = writes.length;
    assert.ok(firstWrites > 0, 'the first QA render writes the rail');
    V.render();
    assert.strictEqual(writes.length, firstWrites,
      'identical QA results skip the rail DOM rewrite (no duplicate repaint)');
    activeRules = 0;
    V.render();
    assert.ok(writes.length > firstWrites,
      'an active-rule count change still re-renders the QA empty state');
    const beforeChange = writes.length;
    issues2 = [{ severity: 'error', rule: '数字', ruleKey: 'digits', line: 2, msg: 'digit' }];
    V.render();
    assert.ok(writes.length > beforeChange, 'changed QA issues re-render the rail');
    assert.strictEqual(highlightMutations, 0,
      'QA rail rendering never mutates CSS Custom Highlights');
  } finally {
    context.CSS = previousCss;
  }
}

// ---------------------------------------------------------------------------
// Live QA lint (real qa-intelligence.js + real TagCore + real async gate).
// Segment switch schedules a 320ms rerun with the latest TB hits; typing
// reschedules and cancels the older timer; a stale lint result is ignored.
// ---------------------------------------------------------------------------
async function liveQaLintBehavior() {
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Map, Set, Promise,
  };
  context.window = context;
  const store = new Map();
  context.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
  };
  const scheduled = new Map();
  let timerSeq = 0;
  context.setTimeout = (fn, ms) => {
    const id = ++timerSeq;
    scheduled.set(id, { fn, ms });
    return id;
  };
  context.clearTimeout = (id) => { scheduled.delete(id); };
  const flush = async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); };
  async function runTimer(ms) {
    const entries = [...scheduled.entries()].filter(([, timer]) => timer.ms === ms);
    assert.ok(entries.length > 0, 'expected a ' + ms + 'ms QA lint timer');
    for (const [id, timer] of entries) {
      scheduled.delete(id);
      await timer.fn();
      await flush();
    }
  }
  function fireTimer(ms) {
    const entry = [...scheduled.entries()].find(([, timer]) => timer.ms === ms);
    assert.ok(entry, 'expected a ' + ms + 'ms QA lint timer');
    scheduled.delete(entry[0]);
    return entry[1].fn();
  }
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'async-core.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-core.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-intelligence.js'), 'utf8'), context);

  const segA = { no: 3, key: 'row-a', srcRuns: [[{ t: 'text', v: 'SRC-A' }]], qa: 0 };
  const segB = { no: 4, key: 'row-b', srcRuns: [[{ t: 'text', v: 'SRC-B' }]], qa: 0 };
  segA._detailLoaded = true;
  segB._detailLoaded = true;
  const segments = [segA, segB];
  const state = { current: 0 };
  const lintCalls = [];
  const lintQueue = [];
  let qaIssues = [];
  let hits = [];
  let hitsPending = false;
  let renders = 0;
  let configCalls = 0;
  const flushMicrotasks = async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); };
  context.serapiHost = {
    sidecar: {
      call: async (name) => {
        assert.strictEqual(name, 'qa.config');
        configCalls += 1;
        return { ok: true, result: { rules: { digits: true, tags: true }, options: { terms: { caseSensitive: true } } } };
      },
    },
    lintEngine: async (payload) => {
      lintCalls.push(payload);
      const handler = lintQueue.shift();
      return handler ? handler(payload) : { ok: true, result: { ok: true, warnings: [] } };
    },
  };
  const QI = context.window.SerapiQaIntelligence.create({
    window: context,
    document: { querySelector: () => null },
    state,
    TagCore: context.window.SerapiTagCore,
    getSegments: () => segments,
    selectQaIssues: () => qaIssues,
    setQaIssues: (value) => { qaIssues = value; },
    getHits: () => hits,
    isHitsPending: () => hitsPending,
    getTagProfileUi: () => ({ getTagProfileSettings: () => ({
      lineLimit: 50, rowLimit: 2, maxLines: 3, compareSourceLines: true,
      compareSourceMaxLine: false, weighted: false,
    }) }),
    getWorkspaceSource: () => 'engine-listRows',
    getCurrentDocumentUrl: () => 'https://example.test/memoqweb/editor/projects/p/docs/d',
    sourceTokensFromRuns: (seg) => (seg.srcRuns || []).flat(),
    buildTargetTokensFromDom: () => [{ t: 'text', v: 'TGT' }],
    isProjectNewlineToken: () => false,
    renderQA: () => { renders += 1; },
    toast: () => {},
    loadSegmentDetail: () => {},
  });

  // 1) Segment switch: schedule with the 320ms delay; only the timer run calls lint.
  hits = [
    { type: 'TB', src: 'term-src', tgt: 'term-tgt' },
    { type: 'TM', src: 'memory-src', tgt: 'memory-tgt' },
    { type: 'TB', src: 'missing-target' },
  ];
  QI.scheduleLiveQaLint(segA, 320);
  assert.strictEqual(lintCalls.length, 0, 'lint must not run before its timer fires');
  assert.ok([...scheduled.values()].some((timer) => timer.ms === 320),
    'a segment switch schedules the live lint at 320ms');
  assert.strictEqual(configCalls, 0, 'QA config is read lazily when the lint actually runs');
  lintQueue.push(() => ({
    ok: true,
    result: {
      ok: true,
      warnings: [
        { rule: 'digits', label: '数字', message: 'missing digit', line: 1, match: '1', side: 'source' },
        { rule: 'terms', label: '术语', message: 'term not used', line: 0, match: 'a', side: 'source' },
        { rule: 'width', label: '全半角', message: 'width mismatch', line: 2 },
      ],
    },
  }));
  await runTimer(320);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 1, 'one scheduled lint call per timer run');
  assert.strictEqual(configCalls, 1, 'the lint loads qa.config before calling lintEngine');
  const call = lintCalls[0];
  assert.strictEqual(call.rules.digits, true, 'rules come from qa.config');
  assert.strictEqual(call.options.terms.caseSensitive, true);
  assert.ok(JSON.stringify(call.source).includes('SRC-A'), 'source tokens are the live row tokens');
  assert.ok(JSON.stringify(call.target).includes('TGT'), 'target tokens come from the edited DOM');
  assert.strictEqual(call.terms.length, 1, 'only TB hits with both sides become QA terms');
  assert.strictEqual(call.terms[0].source, 'term-src');
  assert.strictEqual(call.terms[0].target, 'term-tgt');
  assert.strictEqual(call.lineLimit, 50, 'project QA limits are forwarded');
  assert.strictEqual(call.rowLimit, 2);
  assert.strictEqual(call.maxLines, 3);
  assert.strictEqual(call.compareSourceLines, true);
  assert.strictEqual(call.compareSourceMaxLine, false);
  assert.strictEqual(call.weighted, false);
  assert.strictEqual(qaIssues.length, 3, 'lint warnings become visible QA issues');
  assert.strictEqual(qaIssues[0].severity, 'error', 'digit warnings are errors');
  assert.strictEqual(qaIssues[0].rule, '数字');
  assert.strictEqual(qaIssues[0].ruleKey, 'digits');
  assert.strictEqual(qaIssues[0].confidence, 'high');
  assert.strictEqual(qaIssues[1].severity, 'warn', 'term warnings are reminders');
  assert.strictEqual(qaIssues[2].severity, 'warn');
  assert.strictEqual(segA.qa, 3, 'the segment row QA count is updated');
  assert.ok(renders > 0, 'the QA panel re-renders after lint');

  // 2) Typing: a new schedule cancels the previous timer; the run reads latest hits.
  lintCalls.length = 0;
  scheduled.clear();
  qaIssues = [];
  hits = [{ type: 'TB', src: 'stale-src', tgt: 'stale-tgt' }];
  QI.scheduleLiveQaLint(segA, 0);
  hits = [{ type: 'TB', src: 'latest-src', tgt: 'latest-tgt' }];
  QI.scheduleLiveQaLint(segA, 0);
  assert.strictEqual(scheduled.size, 1, 'rescheduling live lint cancels the older pending timer');
  assert.ok([...scheduled.values()].every((timer) => timer.ms === 0),
    'delay 0 schedules live lint on the next macrotask, not the 320ms debounce');
  await runTimer(0);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 1, 'two immediate schedules still rerun lint once');
  assert.strictEqual(lintCalls[0].terms[0].source, 'latest-src',
    'QA reads TB hits when the lint runs, not when it was scheduled');

  // 3) Segment switch before the timer fires: the old row is skipped.
  lintCalls.length = 0;
  scheduled.clear();
  QI.scheduleLiveQaLint(segA, 320);
  state.current = 1;
  await runTimer(320);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 0,
    'a pending lint for the previous row must not lint the newly selected row');

  // 4) Building a new timer for the new row replaces the old one.
  scheduled.clear();
  state.current = 0;
  QI.scheduleLiveQaLint(segA, 320);
  state.current = 1;
  QI.scheduleLiveQaLint(segB, 320);
  assert.strictEqual(scheduled.size, 1, 'only the newest row lint timer remains');
  await runTimer(320);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 1);
  assert.ok(JSON.stringify(lintCalls[0].source).includes('SRC-B'),
    'the rerun lints the newly selected row tokens');

  // 5) Late result from the superseded generation cannot overwrite the newest lint.
  lintCalls.length = 0;
  scheduled.clear();
  state.current = 0;
  qaIssues = [];
  let releaseFirst = null;
  const firstLint = new Promise((resolve) => { releaseFirst = resolve; });
  lintQueue.push(() => firstLint);
  lintQueue.push(() => ({
    ok: true, result: { ok: true, warnings: [{ rule: 'terms', label: '术语', message: 'fresh', line: 0 }] },
  }));
  QI.scheduleLiveQaLint(segA, 0);
  const firstRun = fireTimer(0);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 1, 'the first lint request is in flight');
  QI.scheduleLiveQaLint(segA, 0);
  await runTimer(0);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 2);
  releaseFirst({
    ok: true, result: { ok: true, warnings: [{ rule: 'digits', label: '数字', message: 'stale', line: 0 }] },
  });
  await firstRun;
  await flushMicrotasks();
  assert.strictEqual(qaIssues.length, 1, 'only the newest lint result is applied');
  assert.strictEqual(qaIssues[0].msg, 'fresh', 'the late older-generation result is ignored');
  assert.strictEqual(segA.qa, 1);

  // 6) E392: immediate QA waits for in-flight hits and unfinished detail, then
  // runs on the next macrotask once both inputs are ready.
  lintCalls.length = 0;
  scheduled.clear();
  state.current = 0;
  qaIssues = [];
  hitsPending = true;
  segA._detailLoaded = true;
  QI.scheduleLiveQaLint(segA, 0);
  assert.strictEqual(scheduled.size, 0, 'immediate QA waits while a hits refresh is in flight');
  hitsPending = false;
  segA._detailLoaded = false;
  QI.scheduleLiveQaLint(segA, 0);
  assert.strictEqual(scheduled.size, 0, 'immediate QA waits for an unfinished detail load');
  segA._detailLoaded = true;
  QI.scheduleLiveQaLint(segA, 0);
  assert.ok([...scheduled.values()].some((timer) => timer.ms === 0),
    'immediate QA schedules once hits and detail are ready');
  await runTimer(0);
  await flushMicrotasks();
  assert.strictEqual(lintCalls.length, 1, 'ready inputs produce one immediate lint');
  assert.strictEqual(segA.qa, 0, 'empty lint result updates the segment QA count');
}

// ---------------------------------------------------------------------------
// Ambient work: idle-scheduled, cancellable on row switch, and never blocks the
// live editor. Extract the real app.js scheduler source and drive fake timers.
// ---------------------------------------------------------------------------
function ambientIdleBehavior() {
  const APP = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const start = APP.indexOf('function cancelAmbientWork() {');
  const end = APP.indexOf('const SEGMENT_DETAIL_CACHE_TTL_MS', start);
  assert.ok(start >= 0 && end > start, 'app.js ambient scheduler function is available');
  const slice = APP.slice(start, end);
  const segA = { key: 'row-a', no: 1 };
  const segB = { key: 'row-b', no: 2 };
  const segments = [segA, segB];
  const state = { current: 0 };
  const log = [];
  const idleCalls = [];
  const idleQueue = new Map();
  const cancelledIdle = [];
  const timers = new Map();
  let idleSeq = 0;
  let timerSeq = 0;
  const context = {
    segments, state, console, Number, Math, JSON, String, Object, Array, Set, Map, Promise,
    PERF_ON: false, perfAdd: () => {}, performance: { now: () => 0 },
    hitsLoading: false,
    renderHits: () => log.push('hits'),
    renderQA: () => log.push('qa'),
    renderSegmentInfoExtras: () => log.push('extras'),
    requestIdleCallback: (fn, opts) => {
      const id = ++idleSeq;
      const entry = { id, fn, opts };
      idleCalls.push(entry);
      idleQueue.set(id, entry);
      return id;
    },
    cancelIdleCallback: (id) => {
      cancelledIdle.push(id);
      idleQueue.delete(id);
    },
    setTimeout: (fn, ms) => {
      const id = ++timerSeq;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => { timers.delete(id); },
    ambientWorkSeq: 0, ambientWorkTimer: 0, ambientWorkIdle: 0,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(slice, context);

  const reset = () => {
    log.length = 0;
    idleCalls.length = 0;
    idleQueue.clear();
    cancelledIdle.length = 0;
    timers.clear();
    state.current = 0;
    context.hitsLoading = false;
    context.cancelAmbientWork();
  };
  const runIdle = (entry) => {
    assert.ok(entry && typeof entry.fn === 'function', 'an idle callback is pending');
    idleQueue.delete(entry.id);
    entry.fn();
  };

  // 1) Idle-scheduled: nothing paints until the idle callback runs.
  reset();
  context.scheduleAmbientWork(segA, 0, 0);
  assert.strictEqual(log.length, 0, 'ambient work does not paint synchronously');
  assert.strictEqual(idleCalls.length, 1, 'ambient work is handed to requestIdleCallback');
  assert.strictEqual(idleCalls[0].opts.timeout, 200, 'idle work carries a bounded timeout');
  runIdle(idleCalls[0]);
  assert.deepStrictEqual(log, ['hits', 'qa', 'extras'],
    'one idle pass repaints hits, QA and segment extras in order');

  // 2) Row switch cancels the pending idle callback; a stale callback is inert.
  reset();
  context.scheduleAmbientWork(segA, 0, 0);
  const staleIdle = idleCalls[0];
  state.current = 1;
  context.scheduleAmbientWork(segB, 1, 0);
  assert.deepStrictEqual(cancelledIdle, [staleIdle.id],
    'scheduling the new row cancels the previous row idle callback');
  assert.strictEqual(idleQueue.size, 1, 'only the current row idle callback stays queued');
  runIdle(staleIdle);
  assert.deepStrictEqual(log, [], 'a cancelled/stale idle callback must not paint the old row');
  runIdle(idleCalls[1]);
  assert.deepStrictEqual(log, ['hits', 'qa', 'extras']);

  // 3) Delayed work goes through a timeout first and only then requests idle time.
  reset();
  context.scheduleAmbientWork(segA, 0, 60);
  assert.strictEqual(idleCalls.length, 0, 'a delayed schedule is not queued as idle work yet');
  assert.deepStrictEqual([...timers.values()].map((timer) => timer.ms), [60]);
  const delayed = [...timers.values()][0];
  timers.clear();
  delayed.fn();
  assert.strictEqual(idleCalls.length, 1, 'the delayed timer hands work to requestIdleCallback');
  runIdle(idleCalls[0]);
  assert.strictEqual(log.length, 3);

  // 4) cancelAmbientWork cancels both a pending timer and its eventual idle work.
  reset();
  context.scheduleAmbientWork(segA, 0, 60);
  const pendingTimer = [...timers.values()][0];
  const seqBefore = context.ambientWorkSeq;
  context.cancelAmbientWork();
  assert.ok(context.ambientWorkSeq > seqBefore, 'cancel bumps the ambient generation');
  assert.strictEqual(timers.size, 0, 'cancelAmbientWork clears the delayed timer');
  pendingTimer.fn();
  assert.strictEqual(idleCalls.length, 0, 'a cleared delayed timer cannot request idle work');
  context.scheduleAmbientWork(segA, 0, 0);
  const pendingIdle = idleCalls[0];
  context.cancelAmbientWork();
  assert.deepStrictEqual(cancelledIdle, [pendingIdle.id],
    'cancelAmbientWork cancels an already queued idle callback');
  runIdle(pendingIdle);
  assert.deepStrictEqual(log, [], 'a cancelled idle callback does not paint');

  // 5) While hits are loading the ambient pass must not render a second skeleton.
  reset();
  context.hitsLoading = true;
  context.scheduleAmbientWork(segA, 0, 0);
  runIdle(idleCalls[0]);
  assert.deepStrictEqual(log, ['qa', 'extras'],
    'hits loading keeps the single in-flight hit paint; other ambient panels still update');

  // 6) The live row must still be the scheduled row when the idle callback runs.
  reset();
  state.current = 1;
  context.scheduleAmbientWork(segA, 0, 0);
  runIdle(idleCalls[0]);
  assert.deepStrictEqual(log, [], 'ambient work for a row that is no longer live is skipped');

  // 7) Without requestIdleCallback support work falls back to a short timeout.
  reset();
  const savedIdle = context.requestIdleCallback;
  context.requestIdleCallback = undefined;
  context.scheduleAmbientWork(segA, 0, 0);
  assert.deepStrictEqual([...timers.values()].map((timer) => timer.ms), [16],
    'without requestIdleCallback ambient work falls back to a 16ms timeout');
  const fallbackTimer = [...timers.values()][0];
  timers.clear();
  fallbackTimer.fn();
  assert.deepStrictEqual(log, ['hits', 'qa', 'extras'],
    'the fallback timeout still runs the same ambient pass');
  context.requestIdleCallback = savedIdle;
}

// ---------------------------------------------------------------------------
// Segment switch (real segment-select.js): render editable first, then schedule
// the live QA rerun at 320ms and ambient work at 0ms.
// ---------------------------------------------------------------------------
function segmentSwitchRerunBehavior() {
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
    setTimeout: () => 0, clearTimeout: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8'), context);
  const noop = () => {};
  const segments = [
    { no: 1, key: 'k1', src: '', tgt: '', tgtLines: [''], _virtual: false, _loading: false, _detailLoaded: true, locked: false },
    { no: 2, key: 'k2', src: '', tgt: '', tgtLines: [''], _virtual: false, _loading: false, _detailLoaded: true, locked: false },
  ];
  const state = { current: 0, currentLine: 0, selectedHit: 0, selectedHitKey: '' };
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); },
  };
  const calls = [];
  const base = {
    window: context, document: { addEventListener: noop, removeEventListener: noop, body: {}, activeElement: null },
    storage, $: () => ({ textContent: '' }), state, PERF_ON: false, perfAdd: noop,
    rowSwitch: { begin: noop }, editorInput: { reconcile: noop },
    getSegments: () => segments,
    getCurrentDocumentUrl: () => 'https://example.test/memoqweb/editor/projects/p/docs/d',
    getDocumentGeneration: () => 1,
    getFilterIsActive: () => false,
    getJumpLockTarget: () => 0, setJumpLockTarget: noop,
    getJumpLockUntil: () => 0, setJumpLockUntil: noop,
    getHitsAutoRefreshTimer: () => 0, setHitsAutoRefreshTimer: noop,
    setHits: noop, setHitsLoading: noop, setHitsLoadingKey: noop, resetHitsRenderSignature: noop,
    setQaFocus: noop, clearQaFocusHighlight: noop, setQaIssues: noop, renderQA: noop,
    scheduleLiveQaLint: (seg, delay) => calls.push(['qa', seg && seg.no, delay]),
    scheduleAmbientWork: (seg, idx, delay) => calls.push(['ambient', seg && seg.no, idx, delay]),
    renderEditor: (seg) => calls.push(['render', seg && seg.no]),
    loadHitsForSegment: () => Promise.resolve(),
    scheduleSegmentListRender: noop, renderSegmentList: noop,
    scrollSegmentListTo: noop, updateSegReturn: noop, ensureSegmentVisible: noop,
    clearPaneSelections: noop, saveDraftNow: noop, loadSegmentDetail: noop,
    statusLabel: () => '编辑中', getWorkspaceSource: () => 'engine-listRows',
    getQaIssues: () => [], getJumpBusy: () => false,
  };
  const deps = new Proxy(base, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
      return noop;
    },
  });
  const api = context.window.SerapiSegmentSelect.create(deps);
  api.selectSegment(2, 'click');
  assert.strictEqual(state.current, 1, 'selectSegment moved to the chosen row');
  assert.deepStrictEqual(calls, [
    ['render', 2],
    ['qa', 2, 320],
    ['ambient', 2, 1, 0],
  ], 'the editable render comes first, then the 320ms QA rerun and idle ambient work');
}

(async () => {
  await liveQaLintBehavior();
  ambientIdleBehavior();
  segmentSwitchRerunBehavior();
  console.log('QA_VIEW_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
