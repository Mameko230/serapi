// Document switch: target URL, remembered choice, and E303 transition ownership.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, URL, Promise, Set };
context.window = context;
vm.createContext(context);
for (const file of ['local-edit-state.js', 'document-switch.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context, { filename: file });
}

const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
const noop = () => {};
const calls = [];
const api = context.window.SerapiDocumentSwitch.create({
  document: { querySelector: () => null }, window: context.window, storage,
  saveDraftNow: noop, clearDraft: noop,
  getSegments: () => [], getState: () => ({ current: 0 }),
  getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
  getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
  taskPicker: { tasks: [], loading: false, expanded: new Set(), seq: 0 },
  rememberTaskProject: noop, waitForEngineReady: async () => true,
  cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
  refreshWorkspaceFromEngine: async () => {}, closeTaskPicker: noop,
  refreshWorkspaceForDocumentSwitch: async () => true,
  beginDocumentSwitch: () => true, endDocumentSwitch: noop,
  openTaskPicker: async () => calls.push('open-picker'), toast: noop,
});
assert.strictEqual(api.targetUrl(), 'https://memoq.example/memoqweb/webpm/webtrans/online-tasks');
assert.strictEqual(api.samePath('https://a/x/', 'https://a/x'), true);
api.rememberChoice('save');
assert.strictEqual(storage.getItem('serapi:switchDocumentChoice'), 'save');
api.request();
assert.deepStrictEqual(calls, ['open-picker']);

async function testFallbackReusesMaterializedRows() {
  const refreshCalls = [];
  const begins = [];
  const ends = [];
  const remembered = [];
  let listRowsCalls = 0;
  let engineUrl = '';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 7 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.rememberWorkspaceRows = (docUrl, rows, total) => remembered.push({ docUrl, rows, total });
  context.setTimeout = (fn) => { fn(); return 1; };
  context.serapiHost = {
    loadEngine: async (url) => { engineUrl = url; return { ok: true }; },
    info: async () => ({ engineUrl }),
    invokeEngineApi: async (name) => {
      assert.strictEqual(name, 'listRows');
      listRowsCalls += 1;
      if (listRowsCalls <= 8) return { ok: true, value: { ok: false } };
      return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'row-fixture' }], total: 1 } };
    },
  };
  const fallbackApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async (target, preloaded) => {
      refreshCalls.push({ target, preloaded });
      return true;
    },
    beginDocumentSwitch: (url, total) => { begins.push({ url, total }); return true; },
    endDocumentSwitch: () => ends.push(true),
    closeTaskPicker: () => { taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  await fallbackApi.openTaskDocument(0);
  assert.strictEqual(refreshCalls.length, 1);
  assert.strictEqual(refreshCalls[0].target, engineUrl);
  assert.ok(refreshCalls[0].preloaded, 'fallback rows must be passed to workspace refresh');
  assert.strictEqual(refreshCalls[0].preloaded.rows[0].key, 'row-fixture');
  assert.strictEqual(refreshCalls[0].preloaded.docUrl, engineUrl);
  assert.strictEqual(refreshCalls[0].preloaded.total, 7, 'task total keeps a deep scaffold ready');
  assert.strictEqual(begins.length, 1);
  assert.strictEqual(begins[0].total, 7);
  assert.strictEqual(ends.length, 1, 'the switch transaction closes after the waiter resolves');
  assert.strictEqual(listRowsCalls, 9, 'refresh must not repeat listRows after fallback success');
  assert.strictEqual(remembered.length, 1);
  assert.strictEqual(remembered[0].rows[0].key, 'row-fixture');
  assert.strictEqual(taskPicker.loading, false);
}

async function testPickerWaitsForRefreshCommit() {
  let taskPickerClosed = 0;
  let ended = 0;
  let engineApiCalls = 0;
  let releaseRefresh = null;
  let refreshStarted = null;
  const refreshStartedPromise = new Promise((resolve) => { refreshStarted = resolve; });
  const refreshPromise = new Promise((resolve) => { releaseRefresh = resolve; });
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.serapiHost = {
    loadEngine: async () => ({ ok: true }),
    info: async () => ({ engineUrl: targetUrl }),
    invokeEngineApi: async () => {
      engineApiCalls += 1;
      return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'row-fixture' }], total: 1 } };
    },
  };
  const waitApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => targetUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => ({ rows: [{ no: 1, key: 'row-fixture' }], total: 1 }),
    clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async () => {
      refreshStarted();
      return refreshPromise;
    },
    beginDocumentSwitch: () => true,
    endDocumentSwitch: () => { ended += 1; },
    closeTaskPicker: () => { taskPickerClosed += 1; taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  const opening = waitApi.openTaskDocument(0);
  await refreshStartedPromise;
  assert.strictEqual(taskPickerClosed, 0, 'picker must stay open while the transaction is pending');
  assert.strictEqual(ended, 0, 'transaction must not end before refresh commits');
  assert.strictEqual(engineApiCalls, 0,
    'an already-installed target must not repeat listRows before the restore waiter');
  releaseRefresh(true);
  await opening;
  assert.strictEqual(taskPickerClosed, 1, 'picker closes only after the transaction completes');
  assert.strictEqual(ended, 1, 'transaction ends after the picker is released');
}

async function testPickerStaysOpenOnFailure() {
  let taskPickerClosed = 0;
  let ended = 0;
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 1 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  context.serapiHost = {
    loadEngine: async () => ({ ok: true }),
    info: async () => ({ engineUrl: targetUrl }),
    invokeEngineApi: async () => { throw new Error('should not be called'); },
  };
  const failureApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => targetUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {},
    refreshWorkspaceForDocumentSwitch: async () => false,
    beginDocumentSwitch: () => true,
    endDocumentSwitch: () => { ended += 1; },
    closeTaskPicker: () => { taskPickerClosed += 1; taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });

  await failureApi.openTaskDocument(0);
  assert.strictEqual(taskPickerClosed, 0,
    'a failed/timed-out transaction must not expose the old workspace as committed');
  assert.strictEqual(ended, 1, 'the failed transaction still releases its lock');
  assert.strictEqual(taskPicker.loading, false, 'the picker becomes retryable after failure');
}

async function testDirtyDraftModes() {
  const tagToken = { t: 'tag', name: 'x-tag', display: '1', attrs: { name: 'x-tag', output: '1', NumID: '2' } };
  const segs = [
    { no: 1, key: 'a', _dirty: true, _userEdited: false, _draftRestored: true, _draftConflict: true, tgt: 'A1', tgtLines: ['A1', 'A2'] },
    { no: 2, key: 'b', _dirty: false, _userEdited: true, _draftRestored: false, _draftConflict: false, tgt: 'B', tgtLines: ['B'] },
    { no: 3, key: 'c', _dirty: true, _userEdited: true, _virtual: true, tgt: 'C', tgtLines: ['C'] },
    { no: 4, key: 'd', _dirty: false, _userEdited: false, tgt: 'D', tgtLines: ['D'] },
    { no: 5, key: 'e', _dirty: true, _userEdited: true, _draftRestored: false, _draftConflict: false, tgt: 'E', tgtLines: ['E1', 'E2'],
      tgtRuns: [[{ t: 'text', v: 'E1' }, { t: 'tag', label: '1', name: 'x-tag', token: tagToken }], [{ t: 'text', v: 'E2' }]] },
  ];
  const cleared = [];
  const saved = [];
  const picker = [];
  const button = { disabled: false };
  const overlay = { hidden: true };
  const body = { textContent: '' };
  const remember = { checked: true };
  const localStore = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
  const dialogDocument = {
    querySelector(sel) {
      if (sel === '#switchDocBtn') return button;
      if (sel === '#switchDocOverlay') return overlay;
      if (sel === '#switchDocBody') return body;
      if (sel === '#switchDocRemember') return remember;
      return null;
    },
  };
  const modeApi = context.window.SerapiDocumentSwitch.create({
    document: dialogDocument, window: context.window, storage: localStore,
    saveDraftNow: (...args) => saved.push(args),
    clearDraft: (seg) => cleared.push(seg.no),
    getSegments: () => segs, getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker: { tasks: [], loading: false, expanded: new Set(), seq: 0 },
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {}, closeTaskPicker: noop,
    refreshWorkspaceForDocumentSwitch: async () => true,
    beginDocumentSwitch: () => true, endDocumentSwitch: noop,
    openTaskPicker: async () => { picker.push({ disabled: button.disabled }); }, toast: noop,
  });
  assert.deepStrictEqual(modeApi.dirtySegments().map((seg) => seg.no), [1, 2, 5],
    'dirty switch set includes _dirty/_userEdited rows but excludes virtual rows and clean rows');

  // Unremembered choice: show the dialog with the dirty count and no side effects.
  modeApi.rememberChoice('');
  modeApi.request();
  assert.strictEqual(overlay.hidden, false, 'a dirty document with no remembered choice opens the confirm dialog');
  assert.ok(body.textContent.includes('3 段未保存的本地草稿'), 'dialog counts only the dirty non-virtual rows: ' + body.textContent);
  assert.ok(body.textContent.includes('保存草稿并退出') && body.textContent.includes('强制退出'),
    'dialog explains both save-local and force-exit outcomes');
  assert.strictEqual(remember.checked, false, 'the remember checkbox starts unchecked every time');
  assert.deepStrictEqual(picker, [], 'opening the dialog must not open the task picker');
  assert.strictEqual(cleared.length + saved.length, 0, 'opening the dialog must not touch drafts');
  modeApi.closeDialog();
  assert.strictEqual(overlay.hidden, true);
  assert.strictEqual(modeApi.dirtySegments().length, 3, 'closing the dialog preserves the dirty state');

  // Remembered save: flush the current row with the autosave owner's single-arg
  // form and other dirty rows with their explicit target lines.
  modeApi.rememberChoice('save');
  saved.length = 0; picker.length = 0;
  modeApi.request();
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(saved.length, 3, 'save mode flushes exactly the dirty non-virtual rows');
  assert.strictEqual(saved[0].length, 1, 'the current row uses saveDraftNow(seg) (cancels its timer + snapshots)');
  assert.strictEqual(saved[0][0], segs[0]);
  assert.strictEqual(saved[1].length, 3, 'non-current rows pass explicit target lines + tokens');
  assert.strictEqual(saved[1][0], segs[1]);
  assert.deepStrictEqual(Array.from(saved[1][1]), ['B']);
  assert.strictEqual(saved[1][2], null, 'a row with no runs keeps the null-token fallback (lines still restore as plain text)');
  assert.deepStrictEqual(Array.from(saved[2][1]), ['E1', 'E2']);
  const expectedTokens = JSON.parse(JSON.stringify(context.window.SerapiLocalEditState.tokensFromRuns(segs[4].tgtRuns)));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(saved[2][2])), expectedTokens,
    'a non-current dirty row passes target tokens rebuilt from tgtRuns instead of null');
  assert.ok(saved[2][2].some((token) => token && token.t === 'tag' && token.name === 'x-tag'),
    'the rebuilt draft tokens keep the Tag identity (so the restored draft is not shadowed by stale server runs)');
  assert.strictEqual(cleared.length, 0, 'save mode never clears the local drafts');
  assert.strictEqual(segs[0]._dirty, true, 'save mode keeps the dirty flags for the following task-picker switch');
  assert.strictEqual(segs[4]._userEdited, true);
  assert.strictEqual(picker.length, 1, 'saving drafts then opens the task picker');
  assert.strictEqual(picker[0].disabled, true, 'the switch button stays disabled while the picker opens');
  assert.strictEqual(button.disabled, false, 'the switch button is re-enabled after the mode completes');

  // Remembered discard: clear storage drafts AND the in-memory dirty flags so
  // the next document refresh is not blocked by stale _dirty/_userEdited state.
  modeApi.rememberChoice('discard');
  cleared.length = 0; picker.length = 0;
  modeApi.request();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepStrictEqual(cleared, [1, 2, 5], 'discard mode clears exactly the dirty non-virtual rows');
  assert.strictEqual(picker.length, 1, 'discard mode also leads to the task picker');
  for (const no of [1, 2, 5]) {
    const seg = segs.find((item) => item.no === no);
    assert.strictEqual(seg._dirty, false, 'row ' + no + ' drops its in-memory _dirty flag');
    assert.strictEqual(seg._userEdited, false, 'row ' + no + ' drops its _userEdited flag');
    assert.strictEqual(seg._draftRestored, false, 'row ' + no + ' drops its _draftRestored flag');
    assert.strictEqual(seg._draftConflict, false, 'row ' + no + ' drops its _draftConflict flag');
  }
  assert.strictEqual(segs[2]._dirty, true, 'virtual row flags are not rewritten by the discard');
  assert.strictEqual(segs[3]._userEdited, false, 'clean row remains clean');
  assert.strictEqual(modeApi.dirtySegments().length, 0, 'no rows remain dirty after force exit');

  // A third request with no dirty rows skips the dialog and opens the picker.
  overlay.hidden = true; picker.length = 0; cleared.length = 0; saved.length = 0;
  modeApi.request();
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(overlay.hidden, true, 'a clean document does not open the unsaved-drafts dialog');
  assert.strictEqual(picker.length, 1);
  assert.strictEqual(cleared.length + saved.length, 0, 'a clean switch touches no drafts');

  // Unknown remembered values fall back to asking again.
  segs[0]._dirty = true;
  modeApi.rememberChoice('synthetic-bogus');
  modeApi.request();
  assert.strictEqual(overlay.hidden, false, 'an unrecognized remembered choice is ignored and the dialog is shown');

  // Re-entrancy: a second perform while the picker is opening is ignored and
  // the button only re-enables when the first switch opens the picker.
  let releasePicker = null;
  let pickerCalls = 0;
  const button2 = { disabled: false };
  const busyApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: (sel) => (sel === '#switchDocBtn' ? button2 : null) },
    window: context.window, storage: localStore,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => 'https://memoq.example/projects/p/docs/d',
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker: { tasks: [], loading: false, expanded: new Set(), seq: 0 },
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => {}, closeTaskPicker: noop,
    refreshWorkspaceForDocumentSwitch: async () => true,
    beginDocumentSwitch: () => true, endDocumentSwitch: noop,
    openTaskPicker: () => { pickerCalls += 1; return new Promise((resolve) => { releasePicker = resolve; }); },
    toast: noop,
  });
  const firstSwitch = busyApi.perform('');
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(pickerCalls, 1, 'the first switch opens the picker once');
  assert.strictEqual(button2.disabled, true, 'the switch button is disabled while the picker is pending');
  await busyApi.perform('');
  assert.strictEqual(pickerCalls, 1, 'a second perform while busy is ignored (single-flight)');
  assert.strictEqual(button2.disabled, true, 'the ignored second call does not re-enable the button');
  releasePicker();
  await firstSwitch;
  assert.strictEqual(button2.disabled, false, 'the button re-enables only after the first perform finishes');
}

async function testCachedRowsPaintFirst() {
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const oldUrl = 'https://memoq.example/memoqweb/editor/projects/old/docs/old';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 9 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  const events = [];
  const timers = [];
  const begins = [];
  const refreshCalls = [];
  let refreshEngineCalls = 0;
  const realSetTimeout = context.setTimeout;
  context.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  context.serapiHost = {
    loadEngine: async (url) => { events.push('load'); return { ok: true }; },
    info: async () => ({ engineUrl: targetUrl }),
    invokeEngineApi: async (name) => { events.push('api:' + name); return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'fresh-row' }], total: 1 } }; },
  };
  const cachedApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => oldUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: (url) => { events.push('cache'); return { rows: [{ no: 1, key: 'cached-row' }], total: 3 }; },
    clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => { refreshEngineCalls += 1; events.push('refresh-engine'); },
    refreshWorkspaceForDocumentSwitch: async (url, preloaded) => {
      events.push('refresh');
      refreshCalls.push({ url, preloaded });
      return true;
    },
    beginDocumentSwitch: (url, total) => { events.push('begin'); begins.push({ url, total }); return true; },
    endDocumentSwitch: () => events.push('end'),
    closeTaskPicker: () => { events.push('close'); taskPicker.loading = false; },
    openTaskPicker: async () => {}, toast: noop,
  });
  try {
    await cachedApi.openTaskDocument(0);
  } finally {
    context.setTimeout = realSetTimeout;
  }
  assert.strictEqual(taskPicker.loading, false, 'the cached-row switch releases the picker loading state');
  assert.deepStrictEqual(begins, [{ url: targetUrl, total: 9 }],
    'the transaction registers the target URL and the task total before navigation');
  assert.ok(events.indexOf('begin') < events.indexOf('load'),
    'beginDocumentSwitch runs before loadEngine starts navigating');
  assert.strictEqual(refreshCalls.length, 1);
  assert.strictEqual(refreshCalls[0].url, targetUrl);
  assert.strictEqual(refreshCalls[0].preloaded.rows[0].key, 'cached-row',
    'cached rows are passed to the workspace refresh so the document paints immediately');
  assert.strictEqual(refreshCalls[0].preloaded.total, 9,
    'the task total (9) wins over the smaller cached total (3) so a deep restore keeps its scaffold');
  assert.strictEqual(refreshCalls[0].preloaded.docUrl, targetUrl);
  assert.ok(!events.some((event) => event.startsWith('api:')),
    'cached rows avoid any listRows round-trip before the first paint: ' + JSON.stringify(events));
  assert.strictEqual(refreshEngineCalls, 0, 'no background revalidation starts before the 350ms timer');
  assert.strictEqual(events.includes('close'), true, 'the picker closes after the workspace refresh commits');
  const background = timers.find((timer) => timer.ms === 350);
  assert.ok(background, 'a successful cached-row switch schedules the background revalidation timer');
  await background.fn();
  assert.strictEqual(refreshEngineCalls, 1,
    'the 350ms background refresh revalidates the cached rows after the first paint');
  assert.ok(events.indexOf('refresh') < events.indexOf('refresh-engine'),
    'the workspace refresh commits before the background revalidation');
  assert.strictEqual(events.filter((event) => event === 'end').length, 1,
    'the switch transaction ends exactly once after the cached rows commit');
}

async function testReadinessRowsPassThrough() {
  const targetUrl = 'https://memoq.example/memoqweb/editor/projects/project-fixture/docs/document-fixture';
  const oldUrl = 'https://memoq.example/memoqweb/editor/projects/old/docs/old';
  const taskPicker = {
    tasks: [{ projectGuid: 'project-fixture', documentGuid: 'document-fixture', documentName: 'Fixture', segmentsAll: 5 }],
    loading: false, expanded: new Set(), seq: 0,
  };
  const events = [];
  const refreshCalls = [];
  let listRowsCalls = 0;
  let infoCalls = 0;
  context.serapiHost = {
    loadEngine: async () => { events.push('load'); return { ok: true }; },
    info: async () => { infoCalls += 1; events.push('info'); return { engineUrl: targetUrl }; },
    invokeEngineApi: async (name) => {
      events.push('api:' + name);
      if (name !== 'listRows') throw new Error('unexpected API ' + name);
      listRowsCalls += 1;
      return { ok: true, value: { ok: true, rows: [{ no: 1, key: 'ready-row' }], total: 1 } };
    },
  };
  const readyApi = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null }, window: context.window, storage,
    saveDraftNow: noop, clearDraft: noop,
    getSegments: () => [], getState: () => ({ current: 0 }),
    getCurrentDocumentUrl: () => oldUrl,
    getHomeConfig: () => ({ memoq_url: 'https://memoq.example' }),
    taskPicker,
    rememberTaskProject: noop, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null,
    clearWorkspaceForUnavailableDocument: noop,
    refreshWorkspaceFromEngine: async () => { events.push('refresh-engine'); },
    refreshWorkspaceForDocumentSwitch: async (url, preloaded) => {
      events.push('refresh');
      refreshCalls.push({ url, preloaded });
      return true;
    },
    beginDocumentSwitch: () => true, endDocumentSwitch: noop,
    closeTaskPicker: () => { taskPicker.loading = false; }, openTaskPicker: async () => {}, toast: noop,
  });
  await readyApi.openTaskDocument(0);
  assert.strictEqual(listRowsCalls, 1,
    'without cached rows the readiness listRows result is reused instead of a second round-trip');
  assert.strictEqual(infoCalls, 1, 'readiness polling stops as soon as the target document reports ready');
  assert.strictEqual(refreshCalls.length, 1);
  assert.strictEqual(refreshCalls[0].preloaded.rows[0].key, 'ready-row',
    'the readiness rows are passed through to the workspace refresh');
  assert.strictEqual(refreshCalls[0].preloaded.total, 5,
    'the task total (5) still wins over a smaller readiness total (1)');
  assert.ok(events.indexOf('load') < events.indexOf('info') && events.indexOf('info') < events.indexOf('api:listRows'),
    'navigation -> readiness info -> one listRows read: ' + JSON.stringify(events));
  assert.ok(events.indexOf('api:listRows') < events.indexOf('refresh'),
    'listRows runs before the workspace refresh that consumes its rows');
  assert.ok(!events.includes('refresh-engine'),
    'readiness rows do not schedule a redundant background revalidation');
}

(async () => {
  await testFallbackReusesMaterializedRows();
  await testPickerWaitsForRefreshCommit();
  await testPickerStaysOpenOnFailure();
  await testDirtyDraftModes();
  await testCachedRowsPaintFirst();
  await testReadinessRowsPassThrough();
  console.log('DOCUMENT_SWITCH_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
