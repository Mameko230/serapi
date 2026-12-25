// Task picker: hiding Engine before the picker shows, grouping render/project
// memory, and the unauthorized task-document path clearing the old workspace.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');
const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Map, Set };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(WS, 'task-picker.js'), 'utf8'), context);

const list = { innerHTML: '', querySelectorAll: () => [] };
const statusClasses = new Set();
const status = {
  textContent: '',
  classList: {
    add: (name) => statusClasses.add(name),
    remove: (name) => statusClasses.delete(name),
    contains: (name) => statusClasses.has(name),
  },
};
const overlay = { hidden: true };
const document = {
  querySelector(sel) {
    if (sel === '#taskPickerList') return list;
    if (sel === '#taskPickerStatus') return status;
    if (sel === '#taskPickerOverlay') return overlay;
    return null;
  },
};
const taskPicker = { tasks: [{ documentName: 'Doc A', projectName: 'Project', projectGuid: 'g1', documentGuid: 'd1', sourceLangCode: 'zh', targetLangCode: 'en', workflowStatus: 'trInProgress', wordsAll: 100 }], loading: false, expanded: new Set(), seq: 0 };
const taskPickerCache = { tasks: [], at: 0 };
const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
const api = context.window.SerapiTaskPicker.create({
  document, window: context.window, esc: (s) => String(s), taskPicker, taskPickerCache,
  openTaskDocument: () => {}, storage,
});
api.render();
assert.ok(list.innerHTML.includes('Doc A'));
assert.ok(list.innerHTML.includes('Project'));
assert.ok(list.innerHTML.includes('TR') && list.innerHTML.includes('task-role-track'),
  'task rows render the three workflow role progress bars');
assert.strictEqual(api.statusLabel('trInProgress'), '编辑中');
api.rememberProject('g1');
assert.ok(storage.getItem('serapi:lastTaskProject'));
assert.ok(!storage.getItem('serapi:lastTaskProject').includes('g1'),
  'project memory stores an opaque key, not the raw project GUID');

const tick = () => new Promise((resolve) => setImmediate(resolve));

(async () => {
  // --- Opening the picker always hides a previously visible Engine page -----
  const events = [];
  let refreshGate = null;
  context.serapiHost = {
    hideEngine: async () => {
      events.push(['hide', overlay.hidden]);
      return true;
    },
    invokeEngineApi: (name) => {
      events.push(['api', name]);
      return new Promise((resolve) => { refreshGate = resolve; });
    },
  };
  taskPickerCache.tasks = [{
    documentName: 'Cached Doc', projectName: 'Project', projectGuid: 'g1', documentGuid: 'd1',
    sourceLangCode: 'zh', targetLangCode: 'en', workflowStatus: 'trInProgress',
  }];
  taskPickerCache.at = 1;
  taskPicker.tasks = [];
  taskPicker.expanded.clear();
  overlay.hidden = true;
  const opening = api.open();
  await tick();
  assert.ok(events.some(([kind, hidden]) => kind === 'hide' && hidden === true),
    'hideEngine is awaited while the workspace picker is still hidden (no Engine page flash)');
  assert.strictEqual(overlay.hidden, false, 'the picker is shown after hiding Engine');
  assert.ok(events.findIndex(([kind]) => kind === 'hide') < events.findIndex(([kind]) => kind === 'api'),
    'hideEngine runs before the online task request');
  assert.ok(list.innerHTML.includes('Cached Doc'), 'cached tasks paint immediately (stale-while-revalidate)');
  assert.strictEqual(status.textContent, '正在刷新在线任务…');
  assert.ok(taskPicker.expanded.has('g1'),
    'opening from cached tasks auto-expands the last used project (from the opaque memory key)');
  assert.ok(list.innerHTML.includes('aria-expanded="true"'),
    'the remembered project group renders expanded while the refresh is in flight');
  assert.ok(events.some(([kind, name]) => kind === 'api' && name === 'onlineTasksReq'));
  refreshGate({
    ok: true,
    value: {
      ok: true,
      tasks: [{
        documentName: 'Refreshed Doc', projectName: 'Other', projectGuid: 'g2', documentGuid: 'd2',
        sourceLangCode: 'zh', targetLangCode: 'en', workflowStatus: 'trInProgress',
      }],
    },
  });
  await opening;
  assert.ok(list.innerHTML.includes('Refreshed Doc'), 'the refreshed task list replaces the cached list');
  assert.strictEqual(taskPickerCache.tasks.length, 1);
  assert.strictEqual(taskPickerCache.tasks[0].projectGuid, 'g2');
  assert.ok(status.textContent.includes('1 个在线任务') && status.textContent.includes('1 个项目'));
  assert.ok(!taskPicker.expanded.has('g1'),
    'a refreshed list without the remembered project clears the stale expansion');

  // A hideEngine failure must not block the workspace picker or its refresh.
  context.serapiHost = {
    hideEngine: async () => { throw new Error('engine already closed'); },
    invokeEngineApi: async () => ({ ok: true, value: { ok: false, error: 'synthetic read failed' } }),
  };
  taskPickerCache.tasks = [];
  taskPicker.tasks = [];
  overlay.hidden = true;
  await api.open();
  assert.strictEqual(overlay.hidden, false, 'hideEngine rejection is swallowed and the picker still opens');
  assert.ok(status.textContent.includes('读取在线任务失败'), 'the failed refresh is reported in the picker status');
  assert.ok(statusClasses.has('error'), 'the failed refresh marks the picker status as an error');

  // No host: open must not show a stale picker.
  context.serapiHost = null;
  overlay.hidden = true;
  await api.open();
  assert.strictEqual(overlay.hidden, true, 'without the Engine host the picker stays closed');

  // --- Project grouping, workflow roles and long progress bars ---------------
  const groupTasks = [
    {
      documentName: 'Doc A1', projectName: 'Alpha', projectGuid: 'ga', documentGuid: 'da1',
      sourceLangCode: 'zh', targetLangCode: 'en', workflowStatus: 'trInProgress', segmentsAll: 10,
      wordsAll: 100, wordsTranslatorConfirmed: 50, wordsReviewer1Confirmed: 0, wordsReviewer2Confirmed: 100,
      deadline: '2026-12-31T00:00:00Z',
    },
    {
      documentName: 'Doc A2', projectName: 'Alpha', projectGuid: 'ga', documentGuid: 'da2',
      sourceLangCode: 'ja', targetLangCode: 'zh', workflowStatus: 'r2InProgress',
      wordsAll: 300, wordsTranslatorConfirmed: 100, wordsReviewer1Confirmed: 50, wordsReviewer2Confirmed: 25,
    },
    {
      documentName: 'Doc B1', projectName: 'Beta', projectGuid: 'gb', documentGuid: 'db1',
      sourceLangCode: 'en', targetLangCode: 'zh', workflowStatus: 'r1Confirmed',
      wordsAll: 50, wordsTranslatorConfirmed: 150, wordsReviewer1Confirmed: 80, wordsReviewer2Confirmed: 50,
    },
    {
      documentName: 'Doc C1', projectGuid: 'gc', documentGuid: 'dc1',
      sourceLangCode: 'zh', targetLangCode: 'ja', workflowStatus: 'rejected',
      wordsAll: 0, wordsTranslatorConfirmed: 'synthetic-not-a-number',
    },
  ];
  const groupStorage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
  const groupPicker = { tasks: groupTasks, loading: false, expanded: new Set(['ga']), seq: 0 };
  const groupCache = { tasks: [], at: 0 };
  const openedRows = [];
  const groupApi = context.window.SerapiTaskPicker.create({
    document, window: context.window, esc: (s) => String(s), taskPicker: groupPicker,
    taskPickerCache: groupCache, openTaskDocument: (index) => openedRows.push(index), storage: groupStorage,
  });
  const headHandlers = new Map();
  const rowHandlers = new Map();
  const realQuerySelectorAll = list.querySelectorAll;
  list.querySelectorAll = (selector) => {
    if (selector === '[data-project-key]') {
      return ['ga', 'gb', 'unknown'].map((key) => ({
        dataset: { projectKey: key },
        addEventListener(type, handler) { if (type === 'click') headHandlers.set(key, handler); },
      }));
    }
    if (selector === '[data-task-index]') {
      return groupTasks.map((_, index) => ({
        dataset: { taskIndex: String(index) },
        addEventListener(type, handler) { if (type === 'click') rowHandlers.set(String(index), handler); },
      }));
    }
    return [];
  };
  try {
    groupApi.render();
    assert.strictEqual((list.innerHTML.match(/class="task-project"/g) || []).length, 3,
      'tasks are grouped into one section per project');
    assert.ok(list.innerHTML.indexOf('<b>Alpha</b>') < list.innerHTML.indexOf('<b>Beta</b>')
      && list.innerHTML.indexOf('<b>Beta</b>') < list.innerHTML.indexOf('<b>未命名项目</b>'),
      'groups render in first-seen project order and fall back to an unnamed-project label');
    assert.strictEqual((list.innerHTML.match(/data-task-index="/g) || []).length, 4,
      'every task renders exactly one selectable row');
    const chunkFor = (name) => {
      const idx = list.innerHTML.indexOf(`<b>${name}</b>`);
      assert.ok(idx >= 0, 'missing project group ' + name);
      const start = list.innerHTML.lastIndexOf('<div class="task-project">', idx);
      const next = list.innerHTML.indexOf('<div class="task-project">', idx);
      return list.innerHTML.slice(start, next < 0 ? undefined : next);
    };
    const rowFor = (index) => {
      const at = list.innerHTML.indexOf(`data-task-index="${index}"`);
      assert.ok(at >= 0, 'missing task row ' + index);
      return list.innerHTML.slice(at, list.innerHTML.indexOf('</button>', at));
    };
    const rolePct = (row, role) => {
      const match = new RegExp('aria-label="' + role + '"[^>]*aria-valuenow="(\\d+)"').exec(row);
      return match ? Number(match[1]) : null;
    };
    const roleWidth = (row, role) => {
      const match = new RegExp('aria-label="' + role + '"[\\s\\S]*?<i style="width:(\\d+)%"></i>').exec(row);
      return match ? Number(match[1]) : null;
    };
    const roleSpan = (row, role) => {
      const match = new RegExp('<span class="task-role[^>]*aria-label="' + role + '"[^>]*>').exec(row);
      return match ? match[0] : '';
    };

    // Expanded state: the pre-expanded group is open, the others stay collapsed.
    const alpha = chunkFor('Alpha');
    const beta = chunkFor('Beta');
    const unnamed = chunkFor('未命名项目');
    assert.ok(alpha.includes('aria-expanded="true"') && alpha.includes('▾'),
      'the expanded project head reflects aria-expanded and the open caret');
    assert.ok(alpha.includes('2 个任务'), 'the group shows its task count');
    assert.ok(alpha.includes('<div class="task-project-body" >'), 'the expanded group body is visible');
    assert.ok(beta.includes('aria-expanded="false"') && beta.includes('▸')
      && beta.includes('<div class="task-project-body" hidden>'), 'collapsed groups keep their body hidden');

    // Workflow labels come from the status mapping with a readable fallback.
    assert.strictEqual(groupApi.statusLabel('trNotStarted'), '未开始');
    assert.strictEqual(groupApi.statusLabel('r1Confirmed'), 'R1 已确认');
    assert.strictEqual(groupApi.statusLabel('r2InProgress'), 'R2 编辑中');
    assert.strictEqual(groupApi.statusLabel('rejected'), '拒绝');
    assert.strictEqual(groupApi.statusLabel('trSynthetic'), 'TR Synthetic',
      'unknown workflow statuses keep a humanized role prefix');

    // Role progress: memoQ sends percentages, NOT counts — never divide by wordsAll.
    const row0 = rowFor(0);
    assert.ok(row0.includes('Doc A1') && row0.includes('zh → en') && row0.includes('编辑中'),
      'task row renders name, language pair and workflow label');
    assert.strictEqual(rolePct(row0, 'TR'), 50, 'translatorConfirmed=50 is shown as 50%');
    assert.strictEqual(roleWidth(row0, 'TR'), 50, 'the TR bar width follows the percentage');
    assert.strictEqual(rolePct(row0, 'R1'), 0, 'a 0% reviewer bar is kept');
    assert.strictEqual(roleWidth(row0, 'R1'), 0);
    assert.strictEqual(rolePct(row0, 'R2'), 100, 'a completed reviewer bar shows 100%');
    assert.ok(roleSpan(row0, 'R2').includes('task-role done'),
      'a 100% role bar is marked done');
    assert.ok(!roleSpan(row0, 'TR').includes('done') && !roleSpan(row0, 'TR').includes('muted'),
      'an in-progress role bar is not marked done');
    assert.ok(row0.includes('10 段'), 'task row shows the segment count');
    assert.ok(row0.includes('2026-12-31'), 'task row shows the deadline date');

    // Every workflow role renders for every task, even when the current user's
    // role is only one of them; unknown status label falls back gracefully.
    const row1 = rowFor(1);
    assert.ok(row1.includes('R2 编辑中'), 'r2InProgress maps to the R2 label');
    assert.ok(row1.includes('Doc A2') && row1.includes('ja → zh'));
    assert.strictEqual(rolePct(row1, 'TR'), 100);
    assert.ok(roleSpan(row1, 'TR').includes('task-role done'));
    assert.strictEqual(rolePct(row1, 'R1'), 50);
    assert.strictEqual(rolePct(row1, 'R2'), 25);
    assert.ok(!row1.includes('21%') && !row1.includes('width:21%'),
      'role percentages are not divided by wordsAll');

    // Long progress: values > 100 are clamped to a full 100% bar.
    const row2 = rowFor(2);
    assert.strictEqual(rolePct(row2, 'TR'), 100, 'a 150% source value is clamped to 100');
    assert.strictEqual(roleWidth(row2, 'TR'), 100, 'the clamped bar never overflows its track');
    assert.ok(!row2.includes('width:150%'), 'the raw >100 width never reaches the DOM');
    assert.ok(roleSpan(row2, 'TR').includes('task-role done'));
    assert.strictEqual(rolePct(row2, 'R1'), 80);
    assert.strictEqual(rolePct(row2, 'R2'), 50);

    // Missing/invalid percentages render as muted "—" bars, not 0/NaN/Infinity.
    const row3 = rowFor(3);
    assert.strictEqual(rolePct(row3, 'TR'), 0, 'missing percentage reports aria-valuenow 0');
    assert.ok(!row3.includes('NaN') && !row3.includes('Infinity'),
      'missing percentage never leaks NaN into the bar markup');
    assert.strictEqual((row3.match(/class="task-role muted"/g) || []).length, 3,
      'all three missing role percentages are marked muted');
    assert.strictEqual((row3.match(/<b class="task-role-pct">—<\/b>/g) || []).length, 3,
      'missing roles show a dash instead of a fake 0%');
    assert.ok(row3.includes('拒绝'));

    // Project progress is weighted by task word count (Alpha: 50*100 + 100*300 = 35000 / 400 = 88).
    assert.ok(alpha.includes('style="width:88%"') && alpha.includes('TR 88%'),
      'project TR progress is word-weighted across its tasks: ' + alpha);
    assert.ok(beta.includes('style="width:100%"') && beta.includes('TR 100%'),
      'a project whose TR work is complete shows 100%');
    assert.ok(unnamed.includes('style="width:0%"') && unnamed.includes('task-project-pct">—<'),
      'a project with no valid progress shows a dash, not a fake percentage');

    // Clicking a project head toggles expansion, remembers the opaque project
    // key and re-renders; clicking a task row requests that task index.
    assert.ok(headHandlers.has('gb') && rowHandlers.has('2'));
    headHandlers.get('gb')();
    assert.ok(groupPicker.expanded.has('gb'), 'clicking a collapsed project head expands it');
    assert.ok(list.innerHTML.includes('<b>Beta</b>') && chunkFor('Beta').includes('aria-expanded="true"'),
      'the expanded group re-renders open');
    const rememberedKey = groupStorage.getItem('serapi:lastTaskProject');
    assert.ok(rememberedKey && !rememberedKey.includes('gb'),
      'expanding a project remembers an opaque key, never the project GUID');
    headHandlers.get('gb')();
    assert.ok(!groupPicker.expanded.has('gb'), 'clicking the expanded head collapses it again');
    rowHandlers.get('2')();
    assert.deepStrictEqual(openedRows, [2], 'clicking a task row opens that task index');
  } finally {
    list.querySelectorAll = realQuerySelectorAll;
    list.innerHTML = '';
    taskPicker.tasks = [];
  }

  // --- Unauthorized task document: clear old workspace + show unavailable ----
  async function unauthorizedDocumentBehavior() {
    const switchContext = {
      window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout,
      URL, Promise, Set, Map,
    };
    switchContext.window = switchContext;
    vm.createContext(switchContext);
    vm.runInContext(fs.readFileSync(path.join(WS, 'document-switch.js'), 'utf8'), switchContext);
    const noop = () => {};
    const statusEl = {
      textContent: '', error: false,
      classList: {
        add: (name) => { if (name === 'error') statusEl.error = true; },
        remove: (name) => { if (name === 'error') statusEl.error = false; },
      },
    };
    const cleared = [];
    const closed = [];
    let ended = 0;
    let refreshCalls = 0;
    const picker = {
      tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }],
      loading: false, expanded: new Set(), seq: 0,
    };
    switchContext.serapiHost = { loadEngine: async () => ({ ok: true }) };
    const switchApi = switchContext.window.SerapiDocumentSwitch.create({
      document: { querySelector: (selector) => (selector === '#taskPickerStatus' ? statusEl : null) },
      window: switchContext,
      storage: { getItem: () => null, setItem: noop, removeItem: noop },
      saveDraftNow: noop, clearDraft: noop,
      getSegments: () => [], getState: () => ({ current: 0 }),
      getCurrentDocumentUrl: () => 'https://memoq.example/memoqweb/editor/projects/old/docs/old',
      getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
      taskPicker: picker,
      rememberTaskProject: noop,
      waitForEngineReady: async () => false,
      cachedWorkspaceRows: () => null,
      clearWorkspaceForUnavailableDocument: (message) => cleared.push(String(message)),
      refreshWorkspaceFromEngine: async () => { refreshCalls += 1; },
      refreshWorkspaceForDocumentSwitch: async () => { refreshCalls += 1; return true; },
      beginDocumentSwitch: () => true,
      endDocumentSwitch: () => { ended += 1; },
      closeTaskPicker: () => { closed.push(true); picker.loading = false; },
      openTaskPicker: async () => {}, toast: noop,
    });

    // 1) Engine never becomes ready for the task document (memoQ denies access).
    await switchApi.openTaskDocument(0);
    assert.strictEqual(cleared.length, 1,
      'an unauthorized task document clears the previous workspace instead of leaving it visible');
    assert.ok(cleared[0].includes('无权查看该文档'), cleared[0]);
    assert.ok(cleared[0].includes('文档已被移除'), 'the error explains the document is unavailable: ' + cleared[0]);
    assert.ok(cleared[0].includes('请重新选择在线任务'));
    assert.strictEqual(closed.length, 0, 'the picker stays open so another task can be chosen');
    assert.strictEqual(refreshCalls, 0, 'an unauthorized document never installs rows into the old workspace');
    assert.strictEqual(ended, 1, 'the failed switch releases its transition lock');
    assert.strictEqual(picker.loading, false, 'the picker becomes retryable after the unauthorized error');
    assert.ok(statusEl.textContent.includes('无法打开') && statusEl.textContent.includes('无权查看'),
      'the picker status reports the unavailable state: ' + statusEl.textContent);
    assert.strictEqual(statusEl.error, true, 'the picker status is marked as an error');

    // 2) The Engine load itself fails: same clear + error path, not stale rows.
    picker.tasks = [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }];
    picker.loading = false;
    picker.seq += 1;
    switchContext.serapiHost = { loadEngine: async () => { throw new Error('synthetic load failure'); } };
    cleared.length = 0;
    closed.length = 0;
    ended = 0;
    refreshCalls = 0;
    statusEl.error = false;
    await switchApi.openTaskDocument(0);
    assert.strictEqual(cleared.length, 1, 'a failed Engine load also clears the previous workspace');
    assert.ok(cleared[0].includes('无法打开该文档'), cleared[0]);
    assert.ok(statusEl.textContent.includes('无法打开文档，请选择其他任务'), statusEl.textContent);
    assert.strictEqual(statusEl.error, true);
    assert.strictEqual(refreshCalls, 0);
    assert.strictEqual(closed.length, 0, 'a failed load keeps the picker open for retry');
    assert.strictEqual(ended, 1);
    assert.strictEqual(picker.loading, false);
  }

  // --- The real clearWorkspaceForUnavailableDocument empties state + DOM -----
  function clearWorkspaceBehavior() {
    const panelsSource = fs.readFileSync(path.join(WS, 'workspace-panels.js'), 'utf8');
    const start = panelsSource.indexOf('function clearWorkspaceForUnavailableDocument(message) {');
    const end = panelsSource.indexOf('let documentSwitchController = null;', start);
    assert.ok(start >= 0 && end > start, 'workspace-panels clear function is available');
    const src = panelsSource.slice(start, end);

    const elements = new Map();
    function fakeEl() {
      const classes = new Set();
      return {
        textContent: '', innerHTML: '', hidden: false,
        classList: {
          add: (name) => classes.add(name),
          remove: (name) => classes.delete(name),
          contains: (name) => classes.has(name),
        },
      };
    }
    const pick = (selector) => {
      if (!elements.has(selector)) elements.set(selector, fakeEl());
      return elements.get(selector);
    };
    const state = { current: 5, currentLine: 3 };
    let segments = [{ no: 1 }, { no: 2 }];
    const drops = {
      virtualLoadedBlocks: new Set(['a']),
      virtualLoadingBlocks: new Set(['b']),
      virtualBlockLoadedAt: new Map([['a', 1]]),
      virtualBlockStale: new Set(['c']),
      segmentDetailCache: new Map([['k', {}]]),
      segmentDetailInFlight: new Map([['k2', {}]]),
    };
    const calls = [];
    const vmContext = {
      console, JSON, Array, String, Object, Number, Map, Set, Math,
      state, segments,
      hits: [{ type: 'TM', id: 'old-hit' }],
      hitsLoading: true,
      filterHits: [1, 2],
      filterMeta: { total: 2 },
      filterIsActive: true,
      clearTmReturn: () => calls.push('clearTmReturn'),
      setSegments: (value) => { segments = value; calls.push(['segments', value.length]); },
      rowSwitch: { invalidate: () => calls.push('invalidate') },
      setDocumentRowTotal: (value) => calls.push(['rowTotal', value]),
      setVirtualRowsEnabled: (value) => calls.push(['virtualEnabled', value]),
      setVirtualTotal: (value) => calls.push(['virtualTotal', value]),
      setVirtualDocumentUrl: (value) => calls.push(['virtualUrl', value]),
      virtualLoadedBlocks: drops.virtualLoadedBlocks,
      virtualLoadingBlocks: drops.virtualLoadingBlocks,
      virtualBlockLoadedAt: drops.virtualBlockLoadedAt,
      virtualBlockStale: drops.virtualBlockStale,
      segmentDetailCache: drops.segmentDetailCache,
      segmentDetailInFlight: drops.segmentDetailInFlight,
      setCurrentDocumentUrl: (value) => calls.push(['docUrl', value]),
      setLastRowsSignature: (value) => calls.push(['sig', value]),
      setWorkspaceSource: (value) => calls.push(['source', value]),
      resetDocumentFilterForDocumentChange: () => calls.push('resetFilter'),
      document: { querySelector: pick },
      esc: (value) => String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
      resetHeaderPlaceholder: () => calls.push('resetHeader'),
      setConnectionState: (value) => calls.push(['connection', value]),
    };
    vmContext.window = vmContext;
    vm.createContext(vmContext);
    vm.runInContext(src, vmContext);
    const message = 'memoQ 返回无权查看该文档，或文档已被移除。请重新选择在线任务。';
    vmContext.clearWorkspaceForUnavailableDocument(message);

    assert.strictEqual(segments.length, 0, 'the previous document rows are removed');
    assert.strictEqual(state.current, 0, 'selection is reset');
    assert.strictEqual(state.currentLine, 0, 'the current line is reset');
    assert.ok(calls.includes('invalidate'), 'pending row requests are invalidated');
    assert.ok(calls.some(([kind, value]) => kind === 'rowTotal' && value === 0));
    assert.ok(calls.some(([kind, value]) => kind === 'virtualEnabled' && value === false));
    assert.ok(calls.some(([kind, value]) => kind === 'virtualTotal' && value === 0));
    assert.ok(calls.some(([kind, value]) => kind === 'virtualUrl' && value === ''));
    assert.strictEqual(drops.virtualLoadedBlocks.size, 0, 'the loaded virtual block cache is cleared');
    assert.strictEqual(drops.virtualLoadingBlocks.size, 0, 'in-flight block tracking is cleared');
    assert.strictEqual(drops.virtualBlockLoadedAt.size, 0);
    assert.strictEqual(drops.virtualBlockStale.size, 0);
    assert.strictEqual(drops.segmentDetailCache.size, 0, 'cached segment details from the old document are dropped');
    assert.strictEqual(drops.segmentDetailInFlight.size, 0);
    assert.strictEqual(vmContext.hits.length, 0, 'old TM/TB hits are cleared');
    assert.strictEqual(vmContext.hitsLoading, false, 'hits loading state is reset');
    assert.strictEqual(vmContext.filterHits.length, 0, 'old filter hits are cleared');
    assert.strictEqual(vmContext.filterMeta, null);
    assert.strictEqual(vmContext.filterIsActive, false, 'the filter is deactivated for the unavailable document');
    assert.ok(calls.some(([kind, value]) => kind === 'docUrl' && value === ''));
    assert.ok(calls.some(([kind, value]) => kind === 'sig' && value === ''));
    assert.ok(calls.some(([kind, value]) => kind === 'source' && value === 'empty'));
    assert.ok(calls.includes('resetFilter'), 'document-scoped filter state is reset');
    assert.ok(calls.includes('clearTmReturn'), 'the TM return state is cleared');
    assert.ok(calls.includes('resetHeader'));
    assert.ok(calls.some(([kind, value]) => kind === 'connection' && value === true),
      'the unavailable state is shown as connected-but-unavailable, not a login failure');

    assert.ok(pick('#codePane').innerHTML.includes('无法打开文档'), 'the editor shows the unavailable state');
    assert.ok(pick('#codePane').innerHTML.includes('无权查看该文档'), 'the editor shows the denied/removed message');
    assert.ok(pick('#segList').innerHTML.includes('文档不可用'), 'the segment list says the document is unavailable');
    assert.strictEqual(pick('#segCount').textContent, '0');
    assert.strictEqual(pick('#editorRow').textContent, '文档');
    assert.strictEqual(pick('#editorKey').textContent, '');
    assert.strictEqual(pick('#statusNote').textContent, message);
    assert.strictEqual(pick('#targetState').textContent, '—');
    assert.strictEqual(pick('#statusCurrent').textContent, '—');
    assert.strictEqual(pick('#statusProgress').textContent, '—');
    assert.strictEqual(pick('#qaList').innerHTML, '');
    assert.strictEqual(pick('#hitList').innerHTML, '');
    assert.strictEqual(pick('#hitDetail').innerHTML, '');
    assert.strictEqual(pick('#hitCount').textContent, '0');
    assert.strictEqual(pick('#dataSource').textContent, '数据：文档不可用');
    assert.ok(!pick('#dataSource').classList.contains('live'));
  }

  await unauthorizedDocumentBehavior();
  clearWorkspaceBehavior();
  console.log('TASK_PICKER_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
