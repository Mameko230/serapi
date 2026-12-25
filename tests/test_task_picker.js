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
