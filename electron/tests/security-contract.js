// Security regression guards for the 2026-12-26 privacy/security audit
// (P1-01..P1-04). Each behavior test runs the real main.js slice with fake
// Electron boundaries; the sidecar test spawns the real Python sidecar with
// synthetic temp data only.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { getVenvPythonPath } = require('../platform-paths');

const root = path.join(__dirname, '..');
const repo = path.join(root, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');

function mainSlice(from, to) {
  const start = main.indexOf(from);
  assert.ok(start >= 0, `main.js slice start present: ${from}`);
  const end = main.indexOf(to, start + from.length);
  assert.ok(end > start, `main.js slice end present after ${from}: ${to}`);
  return main.slice(start, end);
}
function silentConsole() {
  return { log() {}, info() {}, warn() {}, error() {}, debug() {} };
}

// ---------------------------------------------------------------------------
// P1-01: the workspace WebContents (full serapiHost preload) must never leave
// its local file:// entry.
// ---------------------------------------------------------------------------
function workspaceGuardHarness(platform) {
  const paths = platform === 'win32' ? path.win32 : path.posix;
  const entry = platform === 'win32' ? 'C:\\app\\workspace\\index.html' : '/app/workspace/index.html';
  const sandbox = {
    URL, decodeURIComponent, path: paths,
    process: { platform, env: {} },
    WORKSPACE_ENTRY: entry,
    console: silentConsole(),
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function isWorkspaceEntryUrl(raw) {', 'function createViews() {'),
    context, { filename: 'main.js#workspace-navigation-guard' });
  return sandbox;
}

function fakeWebContents() {
  const listeners = {};
  let openHandler = null;
  return {
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    setWindowOpenHandler(fn) { openHandler = fn; },
    emit(name, event, url) { for (const fn of listeners[name] || []) fn(event, url); },
    open(details) { return openHandler ? openHandler(details) : null; },
  };
}

function testWorkspaceNavigationGuard() {
  // Windows paths: only the exact workspace entry path is allowed, with any
  // query/hash; everything else (remote, local HTML, traversal, host, scheme)
  // is blocked.
  const win = workspaceGuardHarness('win32');
  for (const allowed of [
    'file:///C:/app/workspace/index.html',
    'file:///C:/app/workspace/index.html?workspace=1',
    'file:///C:/app/workspace/index.html#settings',
    'file:///c:/APP/workspace/index.html',
  ]) {
    assert.equal(win.isWorkspaceEntryUrl(allowed), true, `workspace entry stays allowed: ${allowed}`);
  }
  for (const blocked of [
    'https://evil.invalid/',
    'http://localhost:3000/',
    'file:///C:/app/workspace/evil.html',
    'file:///C:/evil/index.html',
    'file:///C:/app/workspace/index.html/../evil.html',
    'file://evil.invalid/C:/app/workspace/index.html',
    'javascript:alert(1)',
    'data:text/html,<h1>x</h1>',
    'about:blank',
    'file:///C:/app/workspace/index.html%00evil',
  ]) {
    assert.equal(win.isWorkspaceEntryUrl(blocked), false, `foreign workspace URL is refused: ${blocked}`);
  }
  const wc = fakeWebContents();
  win.installWorkspaceGuards(wc);
  for (const name of ['will-navigate', 'will-redirect']) {
    for (const url of ['https://evil.invalid/', 'file:///C:/evil.html']) {
      let prevented = false;
      wc.emit(name, { preventDefault() { prevented = true; } }, url);
      assert.equal(prevented, true, `${name} blocks ${url}`);
    }
    let prevented = false;
    wc.emit(name, { preventDefault() { prevented = true; } }, 'file:///C:/app/workspace/index.html?workspace=1');
    assert.equal(prevented, false, `${name} allows the workspace entry itself`);
  }
  assert.deepEqual(wc.open({ url: 'https://evil.invalid/' }), { action: 'deny' },
    'window.open from the workspace is denied');
  assert.deepEqual(wc.open({ url: 'file:///C:/app/workspace/index.html' }), { action: 'deny' },
    'workspace window.open is denied outright (single local view only)');

  // POSIX paths behave the same.
  const posix = workspaceGuardHarness('linux');
  assert.equal(posix.isWorkspaceEntryUrl('file:///app/workspace/index.html'), true);
  assert.equal(posix.isWorkspaceEntryUrl('file:///app/workspace/index.html?x=1'), true);
  assert.equal(posix.isWorkspaceEntryUrl('file:///app/workspace/other.html'), false);
  assert.equal(posix.isWorkspaceEntryUrl('file:///tmp/index.html'), false);
  assert.equal(posix.isWorkspaceEntryUrl('https://evil.invalid/'), false);

  // Wiring: the guards are installed on the workspace and drag/drop navigation
  // is disabled at the webPreferences level. SSO popups explicitly opt out of
  // inheriting the engine preload.
  assert.match(main, /installWorkspaceGuards\(workspace\.webContents\);/,
    'createViews installs the workspace navigation guards');
  assert.match(main, /navigateOnDragDrop:\s*false/, 'workspace disables navigateOnDragDrop');
  assert.ok((main.match(/preload: ''/g) || []).length >= 2,
    'both engine popup handlers explicitly clear the inherited preload');
}

// ---------------------------------------------------------------------------
// P1-03: bridge injection + engine:bridge events are limited to registered
// Engine WebContents whose frame URL belongs to a configured memoQ origin.
// ---------------------------------------------------------------------------
function engineOriginHarness(overrides = {}) {
  const sandbox = Object.assign({
    URL,
    ENGINE_URL: '',
    ENGINE_FIXTURE_MODE: false,
    readAppConfig: () => ({
      memoq_url: 'https://memoq.example.com/memoqweb',
      server_history: ['https://other.example.com/memoqweb'],
    }),
    console: silentConsole(),
  }, overrides);
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function engineOriginOf(raw) {', 'function loadBridgeBundle() {'),
    context, { filename: 'main.js#trusted-engine-origins' });
  return sandbox;
}

function testEngineInjectionOrigins() {
  const h = engineOriginHarness();
  assert.equal(h.shouldInject('https://memoq.example.com/memoqweb/login'), true,
    'the configured memoQ origin gets the bridge');
  assert.equal(h.shouldInject('https://memoq.example.com/memoqweb/editor/projects/p/docs/d'), true);
  assert.equal(h.shouldInject('https://other.example.com/memoqweb'), true,
    'a previously configured server origin stays trusted');
  for (const blocked of [
    'https://evil.invalid/memoqweb',
    'https://memoq.example.com.evil.invalid/memoqweb',
    'http://memoq.example.com/memoqweb',
    'https://memoq.example.com:8443/memoqweb',
    'https://login.microsoftonline.com/common/oauth2',
    'file:///C:/evil.html',
    'javascript:alert(1)',
    'about:blank',
    '',
  ]) {
    assert.equal(h.shouldInject(blocked), false, `third-party/non-memoQ URL is not injected: ${blocked}`);
  }

  // SERAPI_ENGINE_URL is the other explicit trusted source.
  const env = engineOriginHarness({
    ENGINE_URL: 'https://env.example.com/memoqweb/editor',
    readAppConfig: () => ({}),
  });
  assert.equal(env.shouldInject('https://env.example.com/memoqweb/login'), true);
  assert.equal(env.shouldInject('https://memoq.example.com/memoqweb'), false);

  // Synthetic fixture mode keeps working for file fixture pages.
  const fixture = engineOriginHarness({
    ENGINE_FIXTURE_MODE: true,
    readAppConfig: () => ({}),
  });
  assert.equal(fixture.shouldInject('file:///C:/repo/electron/engine/fixture.html'), true);
  assert.equal(fixture.shouldInject('https://evil.invalid/'), false);

  // Third-party pages that mimic /memoqweb/... paths must not drive workspace
  // route/document state either.
  assert.match(main, /if \(routeKind && !isTrustedEngineUrl\(url\)\) return;/,
    'noteEngineNavigation ignores route-like URLs from untrusted origins');
}

function engineEventHandlerHarness() {
  const memoqUrl = 'https://memoq.example.com/memoqweb/editor/projects/p/docs/d';
  const engineFrame = { url: memoqUrl };
  const engineWc = { getURL: () => memoqUrl, mainFrame: engineFrame };
  const extraFrame = { url: memoqUrl + '2' };
  const extraWc = { getURL: () => extraFrame.url, mainFrame: extraFrame };
  const evilFrame = { url: 'https://evil.invalid/memoqweb/editor/projects/p/docs/d' };
  const evilWc = { getURL: () => evilFrame.url, mainFrame: evilFrame };
  const workspaceWc = { getURL: () => 'file:///C:/serapi/workspace/index.html', mainFrame: { url: 'file:///C:/serapi/workspace/index.html' }, isDestroyed: () => false };
  const sent = [];
  const workspace = { webContents: Object.assign(workspaceWc, {
    send(channel, payload) { sent.push({ channel, payload }); },
  }) };
  const handlers = {};
  const sandbox = {
    URL, JSON, String, Object, Array, Error,
    console: silentConsole(),
    process: { env: {} },
    ENGINE_URL: '',
    ENGINE_FIXTURE_MODE: false,
    readAppConfig: () => ({ memoq_url: 'https://memoq.example.com/memoqweb' }),
    engine: { webContents: engineWc },
    engineTabs: [
      { id: 'tab-1', view: { webContents: engineWc } },
      { id: 'tab-2', view: { webContents: extraWc } },
      { id: 'tab-3', view: { webContents: evilWc } },
    ],
    workspace,
    currentInjectExpectation: { injectId: 'inj-2', buildId: 'build-2' },
    lastEngineEvent: null,
    engineViewStale: false,
    engineVisible: false,
    engineBridgeReady: false,
    maybeFinishSmoke() {},
    reloadEngineNow() { return true; },
    ipcMain: {
      on(name, fn) { handlers[name] = fn; },
      handle() {},
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function engineOriginOf(raw) {', 'function loadBridgeBundle() {'),
    context, { filename: 'main.js#trusted-engine-origins' });
  vm.runInContext(mainSlice("ipcMain.on('engine:bridge'", "ipcMain.handle('engine:hide'"),
    context, { filename: 'main.js#engine-bridge-ipc' });
  const fire = (payload, sender = engineWc, frame = sender.mainFrame) => handlers['engine:bridge'](
    { sender, senderFrame: frame }, typeof payload === 'string' ? payload : JSON.stringify(payload));
  return { sandbox, sent, fire, engineWc, extraWc, evilWc, workspaceWc, engineFrame, evilFrame };
}

function testEngineBridgeEventValidation() {
  const h = engineEventHandlerHarness();

  // A genuine main-frame event from a registered Engine view is forwarded.
  h.fire({ type: 'row-action-result', data: { action: 'confirm', ok: true, rowNo: 7 } });
  assert.equal(h.sent.length, 1, 'a trusted Engine event reaches the workspace');
  assert.equal(h.sent[0].channel, 'engine:event');
  assert.equal(h.sent[0].payload.type, 'row-action-result');

  // Extra Engine tabs are controlled Engine WebContents too.
  h.fire({ type: 'row-changed', data: { editor: 'new', key: 'row-7' } }, h.extraWc);
  assert.equal(h.sent.length, 2, 'a registered extra Engine tab event is forwarded');

  // Workspace cannot impersonate the Engine channel.
  h.fire({ type: 'row-action-result', data: { action: 'confirm', ok: true, rowNo: 7 } }, h.workspaceWc);
  assert.equal(h.sent.length, 2, 'workspace sender is rejected on engine:bridge');

  // A registered Engine view navigated to a third-party origin is rejected by
  // the frame-URL origin check even though the WebContents is registered.
  h.fire({ type: 'row-action-result', data: { action: 'confirm', ok: true, rowNo: 7 } }, h.evilWc);
  assert.equal(h.sent.length, 2, 'a third-party Engine page cannot inject workspace events');

  // Subframe senders are rejected too.
  h.fire({ type: 'row-action-result', data: { action: 'confirm', ok: true, rowNo: 7 } },
    h.engineWc, { url: 'https://memoq.example.com/memoqweb/iframe' });
  assert.equal(h.sent.length, 2, 'subframe engine:bridge senders are rejected');

  // Unknown and host-only event types are refused; malformed JSON is harmless.
  h.fire({ type: 'totally-fake', data: { action: 'confirm', ok: true, rowNo: 7 } });
  h.fire({ type: 'engine-route', data: { kind: 'document' } });
  h.fire({ type: 'engine-document-opened', data: {} });
  h.fire('{not json');
  assert.equal(h.sent.length, 2, 'unknown/host-only event types are not forwarded');

  // bridge-ready / bridge-status are owned by main's out-of-band handshake:
  // page-pushed copies must not unlock or alter workspace health.
  h.fire({ type: 'bridge-ready', data: { injectId: 'inj-2', buildId: 'build-2' } });
  h.fire({ type: 'bridge-status', data: { injectId: 'inj-2', state: 'ready', adapterSchema: 1 } });
  assert.equal(h.sent.length, 2, 'page-pushed bridge-ready/bridge-status are not forwarded');
  assert.equal(h.sandbox.engineBridgeReady, false, 'page-pushed bridge-ready does not mark the bridge ready');
  assert.equal(h.sandbox.currentInjectExpectation.validated, undefined,
    'page-pushed bridge-ready does not validate the injection expectation');

  // A trusted row-view-stale still takes effect.
  h.fire({ type: 'row-view-stale', data: {} });
  assert.equal(h.sandbox.engineViewStale, true, 'a trusted row-view-stale still requests a reload');
  assert.equal(h.sent.length, 3, 'row-view-stale is still forwarded for the workspace');

  // P2-06: main strips real pathnames again as defense in depth, even if an
  // older bridge bundle still attaches them. Display-only doc names survive.
  h.fire({ type: 'row-changed', data: {
    editor: 'new', key: 'row-7',
    url: '/memoqweb/editor/projects/secret-project/docs/secret-doc',
    doc: '/memoqweb/editor/projects/secret-project/docs/secret-doc',
  } });
  assert.equal(h.sent.length, 4, 'the P2-06 row-changed event is forwarded');
  assert.equal(Object.prototype.hasOwnProperty.call(h.sent[3].payload.data, 'url'), false,
    'main strips data.url before forwarding to the workspace');
  assert.equal(Object.prototype.hasOwnProperty.call(h.sent[3].payload.data, 'doc'), false,
    'main strips pathname/URL data.doc before forwarding to the workspace');
  h.fire({ type: 'row-changed', data: { editor: 'new', key: 'row-7', doc: 'synthetic.docx' } });
  assert.equal(h.sent[4].payload.data.doc, 'synthetic.docx',
    'a display-only document name is not a pathname and remains readable');
}

// E455: a direct row write can leave the mounted Engine view stale while the
// workspace is hidden. Reloading the workspace must revive that view, otherwise
// readSegment details come from the stale DOM while listRows already has the
// saved text. The helper is a no-op when the view is fresh and uses the same
// guarded reload path when stale.
function testWorkspaceReloadRevivesStaleEngineView() {
  let reloads = 0;
  const engineWc = { isDestroyed: () => false, reload: () => { reloads += 1; } };
  const sandbox = {
    console: silentConsole(),
    engine: { webContents: engineWc },
    engineViewStale: false,
    engineInjected: true,
    engineBridgeReady: true,
    bridgeBundle: { stale: true },
    ipcMain: { handle() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(mainSlice('function reloadEngineNow()', "ipcMain.handle('tabs:list'"),
    sandbox, { filename: 'main.js#workspace-reload-stale-engine' });
  assert.equal(typeof sandbox.reviveStaleEngineAfterWorkspaceReload, 'function',
    'the workspace-reload Engine revive helper exists');
  assert.equal(sandbox.reviveStaleEngineAfterWorkspaceReload(), false,
    'a fresh Engine view is not reloaded by a workspace load');
  assert.equal(reloads, 0, 'a fresh Engine view performs no reload');

  sandbox.engineViewStale = true;
  assert.equal(sandbox.reviveStaleEngineAfterWorkspaceReload(), true,
    'a stale Engine view is revived by a workspace load');
  assert.equal(sandbox.engineViewStale, false, 'reviving clears the stale marker before reload');
  assert.equal(reloads, 1, 'reviving uses the guarded reload path exactly once');
  assert.equal(sandbox.engineInjected, false, 'revive resets the injection handshake for re-injection');
  assert.equal(sandbox.engineBridgeReady, false, 'revive resets bridge readiness for the reloaded page');
  assert.equal(sandbox.bridgeBundle, null, 'revive drops the cached bridge bundle');

  assert.ok(main.includes("workspace.webContents.on('did-finish-load', reviveStaleEngineAfterWorkspaceReload)"),
    'every workspace load (not only the first) is wired to revive a stale Engine view');
}

// ---------------------------------------------------------------------------
// P1-04: sidecar:call sender + method allowlist; legacy cookie methods are not
// callable through the renderer (or the sidecar method table).
// ---------------------------------------------------------------------------
const RENDERER_SIDECAR_METHODS = [
  'config.get', 'config.remember_server', 'config.forget_server', 'config.update',
  'workspace.normalize', 'workspace.normalize_segment', 'workspace.normalize_hits',
  'qa.config', 'dictionary.query', 'dictionary.personal.export',
  'dictionary.personal.replace', 'write.decide',
];

async function testSidecarCallAllowlist() {
  const calls = [];
  const workspaceWc = { isDestroyed: () => false };
  const workspace = { webContents: workspaceWc };
  const handlers = {};
  const sandbox = {
    console: silentConsole(),
    process: { env: {} },
    JSON, String, Object, Promise, Error, Array,
    workspace,
    sidecar: {
      async call(name, params) {
        calls.push({ name, params });
        return { ok: true, echoed: name, params };
      },
    },
    errorPayload: (input) => ({
      code: typeof input === 'string' ? input : (input && (input.code || input.error)) || 'sidecar-error',
      params: {}, detail: undefined,
    }),
    ipcMain: { handle(name, fn) { handlers[name] = fn; }, on() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(mainSlice('const RENDERER_SIDECAR_METHODS = new Set([', "ipcMain.on('perf:enabled'"),
    sandbox, { filename: 'main.js#sidecar-call-allowlist' });
  const call = (method, sender = workspaceWc, params = { probe: 1 }) => handlers['sidecar:call'](
    sender === null ? null : { sender }, method, params);

  for (const method of RENDERER_SIDECAR_METHODS) {
    const result = await call(method);
    assert.equal(result.ok, true, `allowed sidecar method reaches the sidecar: ${method}`);
    assert.equal(result.result.echoed, method);
  }
  assert.equal(calls.length, RENDERER_SIDECAR_METHODS.length, 'only allowlisted methods were forwarded');

  const rejected = [
    'cookie.load', 'cookie.save', 'cookie.load_secure', 'cookie.save_secure',
    'workspace.snapshot', 'dictionary.add', 'dictionary.info', 'ping', 'version',
    '__proto__', 'constructor', 'toString', 'config.get; rm -rf', '', null,
  ];
  for (const method of rejected) {
    const result = await call(method);
    assert.equal(result.ok, false, `non-allowlisted sidecar method is refused: ${String(method)}`);
    assert.equal(result.error.code, 'method-not-allowed', `refusal names method-not-allowed: ${String(method)}`);
  }
  assert.equal(calls.length, RENDERER_SIDECAR_METHODS.length,
    'refused methods never reach the sidecar process');

  // Sender validation: a non-workspace WebContents (another view/popup) cannot
  // invoke even an allowed method.
  const foreign = await call('config.get', { isDestroyed: () => false });
  assert.equal(foreign.ok, false);
  assert.equal(foreign.error.code, 'forbidden', 'a foreign sender is refused');
  const missingEvent = await call('config.get', null);
  assert.equal(missingEvent.ok, false);
  assert.equal(missingEvent.error.code, 'forbidden', 'a missing event/sender is refused');
  assert.equal(calls.length, RENDERER_SIDECAR_METHODS.length, 'forbidden callers never reach the sidecar');
}

function findPython() {
  const candidates = [
    process.env.SERAPI_PYTHON,
    getVenvPythonPath(repo, process.platform),
    process.platform === 'win32' ? 'python' : 'python3',
    process.platform === 'win32' ? 'python3' : 'python',
  ].filter(Boolean);
  return candidates.find((candidate) => {
    if (candidate === 'python' || candidate === 'python3') {
      return spawnSync(candidate, ['--version'], { stdio: 'ignore' }).status === 0;
    }
    return fs.existsSync(candidate);
  });
}

function testSidecarCookieMethodsRemoved() {
  const python = findPython();
  assert.ok(python, 'no Python interpreter found for sidecar security test');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-security-sidecar-'));
  const dataDir = path.join(dir, 'data');
  const configPath = path.join(dir, 'app.json');
  const secretPath = path.join(dir, 'secret.json');
  const cookieTarget = path.join(dir, 'cookies.json');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify({ memoq_url: '' }), 'utf8');
  fs.writeFileSync(secretPath, JSON.stringify(['SYNTHETIC_SECRET_MARKER']), 'utf8');
  const requests = [
    { id: 1, method: 'cookie.load', params: { path: secretPath } },
    { id: 2, method: 'cookie.save', params: { path: cookieTarget, cookies: [{ name: 'x', value: 'y' }] } },
    { id: 3, method: 'cookie.load_secure', params: {} },
    { id: 4, method: 'cookie.save_secure', params: { cookies: [{ name: 'x', value: 'y' }] } },
    { id: 5, method: 'config.get', params: {} },
  ];
  try {
    const result = spawnSync(python, ['-u', path.join(root, 'sidecar.py')], {
      cwd: repo,
      input: requests.map((request) => JSON.stringify(request)).join('\n') + '\n',
      encoding: 'utf8',
      timeout: 15000,
      env: Object.assign({}, process.env, {
        SERAPI_CONFIG_PATH: configPath,
        SERAPI_DATA_DIR: dataDir,
      }),
    });
    assert.equal(result.status, 0, String(result.stderr || 'sidecar exited non-zero'));
    const lines = String(result.stdout || '').trim().split(/\r?\n/).filter(Boolean);
    const responses = lines.map((line) => JSON.parse(line));
    assert.equal(responses.length, requests.length, 'one response per sidecar request');
    for (const response of responses.slice(0, 4)) {
      assert.equal(response.ok, false, `legacy cookie method is not registered: ${response.id}`);
      assert.match(String(response.error || ''), /unknown-method/, 'legacy cookie method is unknown');
    }
    assert.equal(responses[4].ok, true, 'a normal workspace sidecar method still works');
    assert.ok(responses[4].result && typeof responses[4].result === 'object');
    assert.ok(!String(result.stdout || '').includes('SYNTHETIC_SECRET_MARKER'),
      'cookie.load cannot read an arbitrary JSON array file');
    assert.equal(fs.readFileSync(secretPath, 'utf8'), JSON.stringify(['SYNTHETIC_SECRET_MARKER']),
      'the synthetic secret file is untouched');
    assert.ok(!fs.existsSync(cookieTarget), 'cookie.save cannot create a cookies.json file');

    // Even if an old caller imports the helper functions directly, they must
    // refuse instead of reading/writing arbitrary files or DPAPI snapshots.
    const probeScript = [
      'import sys, json',
      'sys.path.insert(0, ' + JSON.stringify(path.dirname(path.join(root, 'sidecar.py'))) + ')',
      'import sidecar',
      'out = [',
      '  sidecar._cookie_load({"path": ' + JSON.stringify(secretPath) + '}),',
      '  sidecar._cookie_save({"path": ' + JSON.stringify(cookieTarget) + ', "cookies": []}),',
      '  sidecar._cookie_load_secure({}),',
      '  sidecar._cookie_save_secure({"cookies": []}),',
      ']',
      'print(json.dumps(out))',
    ].join('\n');
    const direct = spawnSync(python, ['-c', probeScript], {
      cwd: repo, encoding: 'utf8', timeout: 15000,
      env: Object.assign({}, process.env, { SERAPI_CONFIG_PATH: configPath, SERAPI_DATA_DIR: dataDir }),
    });
    assert.equal(direct.status, 0, String(direct.stderr || 'direct helper probe failed'));
    const directResults = JSON.parse(String(direct.stdout || '[]').trim());
    assert.equal(directResults.length, 4);
    for (const entry of directResults) {
      assert.equal(entry.ok, false, 'legacy cookie helper refuses even when imported directly');
      assert.equal(entry.error, 'method-not-allowed');
    }
    assert.equal(fs.readFileSync(secretPath, 'utf8'), JSON.stringify(['SYNTHETIC_SECRET_MARKER']),
      'direct cookie helper calls do not read the synthetic secret');
    assert.ok(!fs.existsSync(cookieTarget), 'direct cookie helper calls do not write cookies.json');
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch (_) {}
  }
}

async function run() {
  testWorkspaceNavigationGuard();
  testEngineInjectionOrigins();
  testEngineBridgeEventValidation();
  testWorkspaceReloadRevivesStaleEngineView();
  await testSidecarCallAllowlist();
  testSidecarCookieMethodsRemoved();
}

run().then(() => {
  console.log('SECURITY_CONTRACT: PASS');
}, (err) => {
  console.error(err);
  process.exitCode = 1;
});
