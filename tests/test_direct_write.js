const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = require('./_bridge_source').readBridgeSource('segment_api.js');
const context = { window: {}, console };
vm.createContext(context);
vm.runInContext(source, context);

const calls = [];
const pushes = [];
const cachedRow = { rowNo: 11, rowId: '10', locked: false, srcTags: [] };
const fakeView = { state: { doc: { attrs: {} } } };
const deps = {
  detect: () => 'new',
  tryFocus: () => false,
  findViewByRow: () => null,
  activeView: () => fakeView,
  anyView: () => fakeView,
  editFlags: () => ({ tracking: false, readOnly: false }),
  rowsState: () => ({ rows: { 11: cachedRow } }),
  putRow: (rid, body) => {
    calls.push({ rid: String(rid), side: body.side, symbols: body.symbols });
    return {
      id: 10,
      meta: { status: 'edited' },
      source: { symbols: [] },
      target: { symbols: body.symbols },
    };
  },
  tokenSymbols: (tokens) => tokens.map((t) => (t.t === 'text' ? { type: 1, value: t.v.charCodeAt(0) } : { type: 2, name: t.name })),
  symbolsText: () => 'T',
  symbolsPlain: () => '',
  rowStatus: () => 'edited',
  push: (type, data) => pushes.push({ type, data }),
  refreshRow: () => {},
};

const api = context.window.__mdSegmentApi.create(deps);
const result = api.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result && result.ok, 'direct write should succeed without a mounted view');
assert(result.direct === true, 'direct path is reported');
assert.strictEqual(result.rowNo, 11);
assert.strictEqual(calls.length, 1, 'one PUT is issued');
assert.strictEqual(calls[0].rid, '10');
assert.strictEqual(calls[0].side, 'target');
assert.deepStrictEqual(calls[0].symbols, [{ type: 1, value: 84 }]);
const unmountedStale = pushes.find((p) => p.type === 'row-view-stale');
assert.ok(unmountedStale && String(unmountedStale.data.rowId) === '10',
  'E456: an unmounted Engine view write still marks the view stale so the host refreshes it before a later read/display');


// Stale/unmounted view + row absent from window cache: fetch just this row
// and PUT it directly. Never fall back to the active view.
const fetchedCalls = [];
const deps2 = {
  ...deps,
  rowsState: () => ({ rows: {} }),
  fetchRowForWrite: (rid) => { fetchedCalls.push(String(rid)); return cachedRow; },
};
const api2 = context.window.__mdSegmentApi.create(deps2);
const result2 = api2.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result2 && result2.ok && result2.direct === true, 'cache-miss direct write should fetch the target row');
assert.deepStrictEqual(fetchedCalls, ['10'], 'only the selected rowId is fetched');

// A: even when the Engine target view IS mounted, writeSegment must use the
// single rowId PUT path. Dispatching the live ProseMirror editor arms memoQ's
// own autosave, which can land after confirm and revert the row to edited.
calls.length = 0;
pushes.length = 0;
let viewWrites = 0;
const mountedView = {
  state: { doc: { attrs: { rowId: '10', segmentType: 'target', locked: false } } },
  dispatch() { throw new Error('writeSegment must not dispatch the mounted Engine view'); },
};
const api3 = context.window.__mdSegmentApi.create({
  ...deps,
  findViewByRow: () => mountedView,
  activeView: () => mountedView,
  anyView: () => mountedView,
  readView: () => ({ srcTokens: [] }),
  writeView: () => { viewWrites += 1; return { ok: true }; },
  push: (type, data) => pushes.push({ type, data }),
});
const result3 = api3.writeSegment([{ t: 'text', v: 'T' }], '10');
assert(result3 && result3.ok && result3.direct === true, 'mounted view still uses the direct rowId PUT');
assert.strictEqual(viewWrites, 0, 'mounted view must not be dispatched (no second writer)');
assert.strictEqual(calls.length, 1, 'single-writer: exactly one PUT even with a mounted view');
assert.strictEqual(calls[0].rid, '10');
const stalePush = pushes.find((p) => p.type === 'row-view-stale');
assert.ok(stalePush && String(stalePush.data.rowId) === '10',
  'mounted view write requests read-only Engine view refresh');

// The host must consume that request: mark stale and reload only on next show
// (never write into the live editor and never reload while settlement runs).
// Behavior: execute the real main.js engine-view slices (state declarations,
// setEngineVisible, reloadEngineNow, the bridge-event handler and engine:reload)
// with fake Electron boundaries, then assert the observable reloads.
function makeEngineViewHarness() {
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8');
  function slice(from, to) {
    const start = mainSrc.indexOf(from);
    assert.ok(start >= 0, 'main.js has the engine-view slice start: ' + from);
    const end = mainSrc.indexOf(to, start + from.length);
    assert.ok(end > start, 'main.js has the engine-view slice end after ' + from + ': ' + to);
    return mainSrc.slice(start, end);
  }
  const declStart = mainSrc.indexOf('let engineVisible = false;');
  const declEnd = mainSrc.indexOf('let engineViewStale = false;', declStart);
  assert.ok(declStart >= 0 && declEnd > declStart,
    'main.js declares engineVisible before engineViewStale');
  const decls = mainSrc.slice(declStart, mainSrc.indexOf('\n', declEnd) + 1);
  const setVisibleSrc = slice('function setEngineVisible(visible) {', 'async function captureAndQuit(target) {');
  const reloadSrc = slice('function reloadEngineNow() {', "ipcMain.handle('engine:reload'");
  const reloadHandlerSrc = slice("ipcMain.handle('engine:reload', () => {", "ipcMain.handle('tabs:list'");
  const bridgeHandlerSrc = slice("ipcMain.on('engine:bridge',",
    "ipcMain.handle('engine:hide'");
  // P1-03: engine:bridge now validates the sender WebContents + frame URL and
  // the event type. The harness must present a registered Engine sender on a
  // configured memoQ origin rather than a null event.
  const trustedOriginHelpers = slice('function engineOriginOf(raw) {', 'function loadBridgeBundle() {');

  const listeners = {};
  const handlers = {};
  const reloads = [];
  const sent = [];
  const engineUrl = 'https://memoq.example.com/memoqweb/editor/projects/p/docs/d';
  const engineFrame = { url: engineUrl };
  const context = {
    window: {}, console: { log() {}, info() {}, warn() {}, error() {}, debug() {} },
    JSON, Date, String, Boolean, Number, Array, Object, Promise, URL,
    process: { env: {} },
    ENGINE_URL: '',
    ENGINE_FIXTURE_MODE: false,
    readAppConfig: () => ({ memoq_url: 'https://memoq.example.com/memoqweb' }),
    engineTabs: [],
    ipcMain: {
      on(channel, fn) { listeners[channel] = fn; },
      handle(channel, fn) { handlers[channel] = fn; },
    },
    engine: {
      __serapiInjected: true, __serapiBridgeReady: true, __serapiInjectRetries: 1,
      isDestroyed: () => false,
      setBounds() {},
      webContents: {
        isDestroyed: () => false,
        reload() { reloads.push(reloads.length + 1); },
        focus() {},
        mainFrame: engineFrame,
        getURL: () => engineUrl,
      },
    },
    tabStrip: { setBounds() {} },
    workspace: {
      webContents: {
        isDestroyed: () => false,
        focus() {},
        send(...args) { sent.push(args); },
      },
    },
    win: { isDestroyed: () => false, addBrowserView() {}, removeBrowserView() {} },
    engineAreaBounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    tabStripBounds: () => ({ x: 0, y: 0, width: 100, height: 36 }),
    broadcastTabs() {},
    maybeFinishSmoke() {},
    currentInjectExpectation: null,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext([
    decls, setVisibleSrc, reloadSrc, reloadHandlerSrc, trustedOriginHelpers, bridgeHandlerSrc,
  ].join('\n'), context, { filename: 'main.js#engine-view-stale' });
  return {
    reloads, sent,
    read: (expr) => vm.runInContext(expr, context),
    show() { vm.runInContext('setEngineVisible(true)', context); },
    hide() { vm.runInContext('setEngineVisible(false)', context); },
    fire(type, data) {
      listeners['engine:bridge'](
        { sender: context.engine.webContents, senderFrame: engineFrame },
        JSON.stringify({ type, data }));
    },
    explicitReload() { return handlers['engine:reload'](); },
  };
}

const view = makeEngineViewHarness();
view.show();
assert.deepStrictEqual(view.reloads, [], 'first show has no pending stale reload');
view.hide();
view.fire('row-view-stale', { rowNo: 11, rowId: '10' });
assert.strictEqual(view.read('engineViewStale'), true,
  'a row-view-stale event while hidden records the pending reload');
assert.deepStrictEqual(view.reloads, [],
  'the hidden Engine view is not reloaded while the user stays in the workspace');
assert.ok(view.sent.some(([channel, payload]) => channel === 'engine:event'
  && payload && payload.type === 'row-view-stale'),
  'the stale request is still forwarded to the workspace');
view.show();
assert.deepStrictEqual(view.reloads, [1], 'the next show reloads the Engine view read-only');
assert.strictEqual(view.read('engineViewStale'), false,
  'the pending stale flag is consumed by the next-show reload');
view.hide();
view.show();
assert.deepStrictEqual(view.reloads, [1],
  'a later show does not reload again without a new stale request');
view.fire('row-view-stale', { rowNo: 11, rowId: '10' });
assert.deepStrictEqual(view.reloads, [1, 2],
  'a stale request while the Engine view is visible reloads immediately');
assert.strictEqual(view.read('engineViewStale'), false,
  'an immediate visible reload leaves no pending flag');
view.hide();
view.fire('row-view-stale', { rowNo: 12, rowId: '11' });
assert.strictEqual(view.read('engineViewStale'), true);
assert.deepStrictEqual(view.reloads, [1, 2]);
assert.strictEqual(view.explicitReload(), true, 'engine:reload reports that the reload was issued');
assert.deepStrictEqual(view.reloads, [1, 2, 3]);
assert.strictEqual(view.read('engineViewStale'), false,
  'an explicit reload consumes the pending stale flag');
view.show();
assert.deepStrictEqual(view.reloads, [1, 2, 3],
  'showing after an explicit reload does not reload a second time');

// P0-08: write failures must be stable/redacted before they reach the
// workspace. Drive the real writeSegment catch path.
const secretGuid = '11111111-2222-3333-4444-555555555555';
const leakApi = context.window.__mdSegmentApi.create({
  ...deps,
  tokenSymbols: () => {
    throw new Error('boom https://secret.example/projects/x?token=secret-value id ' + secretGuid);
  },
});
const leak = leakApi.writeSegment([{ t: 'text', v: 'T' }], '10');
assert.strictEqual(leak.ok, false);
assert.ok(leak.err.startsWith('write ERR '), leak.err);
assert.ok(leak.err.includes('[redacted-url]'), 'URLs are redacted before returning write errors: ' + leak.err);
assert.ok(leak.err.includes('[redacted-id]'), 'GUIDs are redacted before returning write errors: ' + leak.err);
assert.ok(!leak.err.includes('secret.example') && !leak.err.includes(secretGuid) && !leak.err.includes('secret-value'),
  'the raw URL/GUID/query never surfaces in the write error: ' + leak.err);
const networkApi = context.window.__mdSegmentApi.create({
  ...deps,
  tokenSymbols: () => { throw new Error('Failed to load resource: net::ERR_CONNECTION_RESET'); },
});
const network = networkApi.writeSegment([{ t: 'text', v: 'T' }], '10');
assert.strictEqual(network.ok, false);
assert.strictEqual(network.err, 'write ERR network-error',
  'network failures map to the stable network-error code instead of raw XHR/URL details');

console.log('DIRECT_WRITE_TEST: PASS');
