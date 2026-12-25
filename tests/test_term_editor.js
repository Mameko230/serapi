// Term editor: error normalization, local mutations, Ctrl+E/Ctrl+Q pane
// selection memory, and the app.js selection memory / click-preserve rules.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');

function makeEl(initial) {
  const classes = new Set();
  return Object.assign({
    hidden: false, textContent: '', innerHTML: '', value: '', disabled: false,
    focus() {},
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      toggle: (name, on) => {
        const next = on === undefined ? !classes.has(name) : !!on;
        if (next) classes.add(name); else classes.delete(name);
      },
      contains: (name) => classes.has(name),
    },
  }, initial || {});
}

const elements = new Map([
  ['#termOverlay', makeEl({ hidden: true })],
  ['#termStatus', makeEl()],
  ['#termTitle', makeEl()],
  ['#termSubmit', makeEl()],
  ['#termBase', makeEl()],
  ['#termSource', makeEl()],
  ['#termTarget', makeEl()],
  ['#termSourceDef', makeEl()],
  ['#termTargetDef', makeEl()],
  ['#termSourceExample', makeEl()],
  ['#termTargetExample', makeEl()],
]);
const document = { querySelector: (selector) => elements.get(selector) || null };
const context = {
  window: {}, console, JSON, Array, String, Object, Number, Map, Set, Promise,
  document,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(WS, 'term-editor.js'), 'utf8'), context);

let mutations = 0;
let workspaceRefreshes = 0;
let clearSelections = 0;
const toasts = [];
const engineCalls = [];
const selected = { '.source-text': '', '.target-text': '' };
const paneSelectionMemory = { source: '', target: '' };
let quickMemory = null;
const rememberedQuick = [];
let termContextItems = [];
const termBaseNamesByGuid = { 'tb-guid-1': 'Synthetic TB', 'tb-guid-2': 'Second TB' };
const V = context.window.SerapiTermEditor.create({
  document,
  esc: (value) => String(value),
  toast: (message) => { toasts.push(String(message)); },
  state: { current: 0 },
  nextTermReq: () => 1,
  termBaseDisplayName: (hit) => {
    if (!hit) return '';
    return String(hit.tbName || termBaseNamesByGuid[String(hit.tbGuid)] || '').trim();
  },
  readQuickTermMemory: () => quickMemory,
  rememberQuickTerm: (guid, name) => { rememberedQuick.push([guid, name]); quickMemory = { guid, name }; },
  selectedTextIn: (selector) => selected[selector] || '',
  paneSelectionMemory,
  getSegments: () => [],
  getHits: () => [],
  setHits() {},
  getTermBaseNames: () => ({}),
  getTbDetailPending: () => new Map(),
  getTermDeletePending: () => null,
  setTermDeletePending() {},
  selectHits: () => [],
  renderHits() {},
  renderHitDetail() {},
  scheduleTermHighlights() {},
  clearPaneSelections() { clearSelections += 1; },
  afterTermMutation() { mutations += 1; },
  refreshWorkspaceFromEngine() { workspaceRefreshes += 1; },
});
context.window.serapiHost = {
  invokeEngineApi: async (name, args) => {
    engineCalls.push([name, args]);
    if (name === 'termQuickAddReq') return { ok: true, value: { ok: true } };
    return { ok: true, value: { ok: true, items: termContextItems } };
  },
};

assert.strictEqual(V.errorText('term already exists'), '术语已存在');
assert.strictEqual(V.errorText('already present'), '术语已存在');
assert.ok(V.errorText('boom').startsWith('添加失败：'));

(async () => {
  await V.handleEvent({ type: 'term-quick-result', data: { ok: true, tbName: 'synthetic-tb' } });
  assert.strictEqual(mutations, 1);
  assert.strictEqual(workspaceRefreshes, 0, 'term success must not rebuild the workspace');
  assert.ok(toasts.some((message) => message.includes('synthetic-tb')));
  V.close();
  assert.strictEqual(elements.get('#termOverlay').hidden, true);

  // --- Editing an existing term entry resolves the real TB name ------------
  // hit-menu passes the clicked hit as the fallback; the dialog must resolve
  // its label through termBaseDisplayName(fallback), not read a stale shape.
  engineCalls.length = 0;
  await V.openEdit('tb-guid-1', 'entry-7', { tbGuid: 'tb-guid-1', entryId: 'entry-7', src: '旧源', tgt: '旧译' });
  assert.strictEqual(elements.get('#termOverlay').hidden, false, 'openEdit opens the term editor');
  assert.strictEqual(elements.get('#termTitle').textContent, '编辑术语', 'openEdit labels the dialog as an edit');
  assert.strictEqual(elements.get('#termBase').disabled, true, 'the termbase is fixed while editing an entry');
  assert.ok(elements.get('#termBase').innerHTML.includes('Synthetic TB'),
    'the edit dialog shows the TB name resolved through termBaseDisplayName(fallback): '
      + elements.get('#termBase').innerHTML);
  assert.strictEqual(elements.get('#termSource').value, '旧源', 'the clicked entry source seeds the edit form');
  assert.strictEqual(elements.get('#termTarget').value, '旧译', 'the clicked entry target seeds the edit form');
  const entryCall = engineCalls.find(([name]) => name === 'termEntryReq');
  assert.ok(entryCall, 'openEdit requests the term entry from Engine');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(entryCall[1][1])), { tbGuid: 'tb-guid-1', entryId: 'entry-7' },
    'the term entry request targets the clicked termbase entry');
  V.close();

  // No resolvable TB name: fall back to the generic label, and never render a
  // stale fallback.meta value as if it were the termbase name.
  await V.openEdit('tb-guid-unknown', 'entry-8', {
    tbGuid: 'tb-guid-unknown', entryId: 'entry-8', meta: 'LEGACY-META',
  });
  const fallbackBase = elements.get('#termBase').innerHTML;
  assert.ok(fallbackBase.includes('>术语库<'),
    'with no resolvable TB name the edit dialog falls back to the generic 术语库 label: ' + fallbackBase);
  assert.ok(!fallbackBase.includes('LEGACY-META'),
    'the edit dialog must not render the stale fallback.meta value: ' + fallbackBase);
  V.close();

  // --- Ctrl+E uses remembered pane selections when no live selection exists ---
  paneSelectionMemory.source = '源记忆';
  paneSelectionMemory.target = '目标记忆';
  selected['.source-text'] = '';
  selected['.target-text'] = '';
  engineCalls.length = 0;
  await V.openEditor();
  assert.strictEqual(elements.get('#termOverlay').hidden, false, 'the term editor opens');
  assert.strictEqual(elements.get('#termSource').value, '源记忆',
    'the source field falls back to the remembered source selection');
  assert.strictEqual(elements.get('#termTarget').value, '目标记忆',
    'the target field falls back to the remembered target selection');
  assert.strictEqual(engineCalls[0][0], 'termContextReq', 'the editor still requests the termbase context');
  assert.ok(elements.get('#termBase').innerHTML.includes('正在读取术语库'));
  V.close();

  // A live selection wins over the remembered one.
  selected['.source-text'] = '选中源';
  selected['.target-text'] = '选中目标';
  await V.openEditor();
  assert.strictEqual(elements.get('#termSource').value, '选中源');
  assert.strictEqual(elements.get('#termTarget').value, '选中目标');
  V.close();
  selected['.source-text'] = '';
  selected['.target-text'] = '';

  // --- Ctrl+Q uses the same memory, and prefers live selections ------------
  paneSelectionMemory.source = '';
  paneSelectionMemory.target = '';
  quickMemory = { guid: 'tb-guid-1' };
  toasts.length = 0;
  engineCalls.length = 0;
  await V.quickAdd();
  assert.ok(toasts.some((message) => message.includes('请分别在原文和译文里选中术语')),
    'Ctrl+Q without any selection explains how to pick the pair');
  assert.strictEqual(engineCalls.length, 0, 'no term write happens without both terms');

  paneSelectionMemory.source = '源记忆';
  paneSelectionMemory.target = '目标记忆';
  toasts.length = 0;
  engineCalls.length = 0;
  await V.quickAdd();
  const quickCall = engineCalls.find(([name]) => name === 'termQuickAddReq');
  assert.ok(quickCall, 'Ctrl+Q with remembered source+target calls termQuickAddReq');
  assert.strictEqual(quickCall[1][1].source, '源记忆',
    'Ctrl+Q source comes from pane selection memory');
  assert.strictEqual(quickCall[1][1].target, '目标记忆',
    'Ctrl+Q target comes from pane selection memory');
  assert.strictEqual(quickCall[1][1].tbGuid, 'tb-guid-1',
    'Ctrl+Q uses the remembered termbase');
  assert.ok(!engineCalls.some(([name]) => name === 'termContextReq'),
    'Ctrl+Q with a remembered termbase does not open the full editor');

  // Live selections take priority over memory for quick add too.
  selected['.source-text'] = '选中源';
  selected['.target-text'] = '选中目标';
  engineCalls.length = 0;
  await V.quickAdd();
  const liveQuick = engineCalls.find(([name]) => name === 'termQuickAddReq');
  assert.strictEqual(liveQuick[1][1].source, '选中源');
  assert.strictEqual(liveQuick[1][1].target, '选中目标');
  selected['.source-text'] = '';
  selected['.target-text'] = '';

  // Only one side remembered: guide the user and open the editor.
  paneSelectionMemory.source = '只有源';
  paneSelectionMemory.target = '';
  toasts.length = 0;
  engineCalls.length = 0;
  await V.quickAdd();
  assert.ok(toasts.some((message) => message.includes('已记住原文')),
    'a half-selected pair tells the user the source term was remembered');
  assert.ok(engineCalls.some(([name]) => name === 'termContextReq'), 'the editor opens for the missing side');
  assert.ok(!engineCalls.some(([name]) => name === 'termQuickAddReq'));
  V.close();

  // First Ctrl+Q with no remembered termbase must not guess a termbase.
  paneSelectionMemory.source = '源记忆';
  paneSelectionMemory.target = '目标记忆';
  quickMemory = null;
  toasts.length = 0;
  engineCalls.length = 0;
  await V.quickAdd();
  assert.ok(toasts.some((message) => message.includes('首次使用 Ctrl+Q')),
    'first Ctrl+Q asks the user to choose a termbase explicitly');
  assert.ok(engineCalls.some(([name]) => name === 'termContextReq'));
  assert.ok(!engineCalls.some(([name]) => name === 'termQuickAddReq'));
  V.close();

  // --- App selection memory + click preservation (real app.js source) ------
  const appSrc = fs.readFileSync(path.join(WS, 'app.js'), 'utf8');
  const start = appSrc.indexOf('const paneSelectionMemory = { source: "", target: "" };');
  const end = appSrc.indexOf('const termEditor = window.SerapiTermEditor.create({', start);
  assert.ok(start >= 0 && end > start, 'app.js pane selection memory block is available');
  const slice = appSrc.slice(start, end);
  const listeners = new Map();
  const highlights = new Map();
  function Highlight(...ranges) { this.ranges = ranges; }
  let selection = null;
  const appContext = {
    window: {}, console, JSON, Array, String, Object, Number, Map, Set, Math, Promise,
    PERF_ON: false, perfAdd: () => {},
    Highlight,
    CSS: { highlights },
    document: {
      addEventListener(type, handler) {
        const list = listeners.get(type) || [];
        list.push(handler);
        listeners.set(type, list);
      },
      body: { classList: { contains: () => false } },
    },
  };
  appContext.window = appContext;
  appContext.getSelection = () => selection;
  vm.createContext(appContext);
  vm.runInContext(slice + '\nthis.__paneMemory = paneSelectionMemory; this.__paneRanges = paneSelectionRanges;'
    + ' this.__selectedTextIn = selectedTextIn;', appContext);
  const fire = (type, event) => {
    for (const handler of listeners.get(type) || []) handler(event || { type });
  };
  assert.ok((listeners.get('selectionchange') || []).length >= 1,
    'app.js listens to selectionchange for pane selections');
  assert.ok((listeners.get('pointerdown') || []).length >= 1,
    'app.js listens to pointerdown for click-preserve rules');

  function paneElement(kind) {
    const el = { nodeType: 1, kind };
    el.closest = (selector) => (selector === '.' + kind ? el : null);
    return el;
  }
  function select(kind, text, collapsed) {
    const el = kind ? paneElement(kind) : null;
    let clones = 0;
    function makeRange(container, cloneOf) {
      return {
        commonAncestorContainer: container,
        cloneOf: cloneOf || null,
        get clones() { return clones; },
        cloneRange() {
          clones += 1;
          return makeRange(container, this);
        },
      };
    }
    const range = makeRange(el || appContext.document.body, null);
    selection = {
      rangeCount: el ? 1 : 0,
      isCollapsed: !!collapsed,
      anchorNode: el,
      getRangeAt: () => range,
      toString: () => text,
    };
    return { el, range };
  }

  // Source selection is remembered and highlighted while target selection is not.
  const sourceSel = select('source-text', '源术语');
  fire('selectionchange');
  assert.strictEqual(appContext.__paneMemory.source, '源术语',
    'selectionchange records a source pane selection');
  assert.strictEqual(appContext.__paneMemory.target, '', 'the target memory is untouched');
  assert.ok(appContext.__paneRanges.source, 'a source range clone is retained for visual memory');
  assert.notStrictEqual(appContext.__paneRanges.source, sourceSel.range,
    'the retained range is a clone, not the live selection range');
  assert.strictEqual(appContext.__paneRanges.source.commonAncestorContainer, sourceSel.el,
    'the retained clone keeps the selected source pane container');
  assert.ok(sourceSel.range.clones >= 1, 'the live selection range is cloned for memory');
  const sourceHighlight = highlights.get('serapi-source-memory');
  assert.ok(sourceHighlight && sourceHighlight.ranges.length === 1,
    'the source selection is painted with the serapi-source-memory CSS highlight');
  assert.ok(!highlights.has('serapi-target-memory'), 'no target highlight exists yet');

  // Target selection is remembered alongside the source selection.
  select('target-text', '目标术语');
  fire('selectionchange');
  assert.strictEqual(appContext.__paneMemory.source, '源术语',
    'selecting the target pane keeps the remembered source selection');
  assert.strictEqual(appContext.__paneMemory.target, '目标术语',
    'selectionchange records a target pane selection');
  assert.ok(appContext.__paneRanges.target);
  assert.ok(highlights.get('serapi-target-memory') && highlights.get('serapi-target-memory').ranges.length === 1,
    'the target selection gets its own serapi-target-memory highlight');

  // Toolbar clicks must not clear either remembered selection/highlight.
  const toolbarTarget = {
    closest: (selector) => (selector === '.source-text, .target-text, #editorActions' ? {} : null),
  };
  fire('pointerdown', { target: toolbarTarget });
  assert.strictEqual(appContext.__paneMemory.source, '源术语',
    'an editor action toolbar click preserves the remembered source selection');
  assert.strictEqual(appContext.__paneMemory.target, '目标术语',
    'an editor action toolbar click preserves the remembered target selection');
  assert.ok(highlights.has('serapi-source-memory') && highlights.has('serapi-target-memory'),
    'toolbar clicks keep both visual highlights');

  // A pane click also preserves the selection pair.
  const paneTarget = {
    closest: (selector) => (selector === '.source-text, .target-text, #editorActions' ? {} : null),
  };
  fire('pointerdown', { target: paneTarget });
  assert.strictEqual(appContext.__paneMemory.source, '源术语');
  assert.strictEqual(appContext.__paneMemory.target, '目标术语');
  assert.ok(highlights.has('serapi-source-memory') && highlights.has('serapi-target-memory'),
    'pane clicks keep both visual highlights');

  // Clicking outside both panes and the toolbar clears memory, ranges, at both highlights.
  fire('pointerdown', { target: { closest: () => null } });
  assert.strictEqual(appContext.__paneMemory.source, '', 'an outside click clears the source memory');
  assert.strictEqual(appContext.__paneMemory.target, '', 'an outside click clears the target memory');
  assert.strictEqual(appContext.__paneRanges.source, null);
  assert.strictEqual(appContext.__paneRanges.target, null);
  assert.ok(!highlights.has('serapi-source-memory') && !highlights.has('serapi-target-memory'),
    'an outside click removes both CSS highlights');

  // selectedTextIn still reads a live selection anchored inside the pane.
  select('source-text', '源术语');
  assert.strictEqual(appContext.__selectedTextIn('.source-text'), '源术语',
    'selectedTextIn reads a live source pane selection');
  assert.strictEqual(appContext.__selectedTextIn('.target-text'), '',
    'selectedTextIn ignores a source selection when asked for the target pane');

  console.log('TERM_EDITOR_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
