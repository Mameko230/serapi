// Host-contract guard: minimal static wiring + VM behavior tests that execute
// exact main.js slices with fake Electron/fs/net/timer boundaries.
// Does not start Electron.
// Run: node electron/tests/host-contract.js
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

const pkg = JSON.parse(read('package.json'));
const main = read('main.js');
const preload = read('preload.js');
const logRedact = read('log-redact.js');
const workspace = read(path.join('workspace', 'index.html'));
const workspaceCss = read(path.join('workspace', 'styles.css'));
const workspaceJs = read(path.join('workspace', 'app.js')) + '\n' + read(path.join('workspace', 'target-selection.js')) + '\n' + read(path.join('workspace', 'tag-render.js')) + '\n' + read(path.join('workspace', 'segment-list.js')) + '\n' + read(path.join('workspace', 'engine-sync.js')) + '\n' + read(path.join('workspace', 'segment-select.js')) + '\n' + read(path.join('workspace', 'tag-profile-ui.js')) + '\n' + read(path.join('workspace', 'editor-render.js')) + '\n' + read(path.join('workspace', 'write-back.js')) + '\n' + read(path.join('workspace', 'filter-glue.js')) + '\n' + read(path.join('workspace', 'workspace-panels.js')) + '\n' + read(path.join('workspace', 'boot-glue.js')) + '\n' + read(path.join('workspace', 'window-background.js')) + '\n' + read(path.join('workspace', 'home-view.js')) + '\n' + read(path.join('workspace', 'workspace-splitter.js')) + '\n' + read(path.join('workspace', 'engine-events.js')) + '\n' + read(path.join('workspace', 'segment-detail.js')) + '\n' + read(path.join('workspace', 'status-sync.js')) + '\n' + read(path.join('workspace', 'qa-intelligence.js')) + '\n' + read(path.join('workspace', 'dictionary-view.js'));
const enginePreload = read('engine-preload.js');
const bridgeInject = read('bridge-inject.js');
const bridge = read(path.join('..', 'bridge', 'bridge.js'));
const bridgeManifest = JSON.parse(read('bridge-scripts.json'));

assert.equal(pkg.main, 'main.js', 'package main must be main.js');
// A caret range here means any `npm install` can move Chromium by dozens of
// major versions: the 30.5.1 -> 45.5.0 jump was exactly that failure mode.
assert.match(pkg.devDependencies.electron, /^\d+\.\d+\.\d+$/,
  'Electron is pinned to an exact version, never a range');
assert.ok(fs.existsSync(path.join(root, 'engine', 'blank.html')), 'engine blank shell exists');
assert.ok(!fs.existsSync(path.join(root, 'engine', 'placeholder.html')), 'engine placeholder page removed');

assert.match(main, /BrowserWindow/, 'main creates a BrowserWindow');
assert.match(main, /installSafeConsole/, 'main has an EPIPE-safe console wrapper');
assert.match(main, /process\.stdout\.on\('error'/, 'main swallows broken stdout pipe errors');
assert.match(main, /BrowserView/, 'main creates BrowserViews');
assert.match(main, /engine:show/, 'main exposes engine:show IPC');
assert.match(main, /engine:hide/, 'main exposes engine:hide IPC');
assert.match(main, /persist:serapi/, 'both views use the persisted profile');
assert.match(main, /getUserDataPath/, 'host chooses a platform-appropriate profile path');
assert.match(main, /copyMissingTree/, 'legacy assets are merged, not skipped wholesale');
assert.match(main, /personal-migration-v2/, 'an existing old migration marker still repairs the personal dictionary once');
assert.match(main, /SERAPI_CAPTURE/, 'capture hook exists');
// Behavior: tests below execute the real activate / second-instance /
// showWindow / showWorkspace / restoreEngineDocument slices in a VM
// (testLifecycleHandlers), so hidden-window reopen, second-instance focus and
// the macOS-only app.focus are asserted by observable calls, not source text.
assert.match(preload, /contextBridge\.exposeInMainWorld\('serapiHost'/, 'workspace host API is exposed');
assert.match(main, /titleBarStyle: 'hidden'/, 'Windows uses a hidden native caption');
assert.match(main, /titleBarOverlay/, 'Windows keeps native caption buttons');
assert.match(main, /setTitleBarOverlay/, 'caption colors follow the app theme');
assert.match(preload, /onWindowState/, 'workspace receives maximize/fullscreen state');
assert.match(preload, /platform: process\.platform/, 'workspace can gate Windows-only caption CSS');
assert.match(preload, /showEngine/, 'host API can show the engine view');
assert.match(preload, /loadEngine/, 'host API can load a memoQ URL');
assert.match(preload, /invokeEngineApi/, 'host API can call the engine API');
assert.match(preload, /sidecar/, 'host API exposes the sidecar');
assert.ok(fs.existsSync(path.join(root, 'sidecar.py')), 'sidecar script exists');
assert.ok(fs.existsSync(path.join(root, 'sidecar-client.js')), 'sidecar client exists');
assert.ok(Array.isArray(require(path.join(root, 'engine-api-allowlist.json')).methods),
  'engine API allowlist exists');
assert.match(main, /sidecar:call/, 'main exposes sidecar:call IPC');
assert.match(main, /engine:api/, 'main exposes engine:api IPC');
assert.match(main, /invokeEngineApi/, 'engine API calls are guarded by one helper');
assert.match(main, /engine-api-timeout/, 'engine API calls cannot hang the workspace forever');
assert.match(main, /hitMethod \? 5000 : 12000/, 'hit APIs have a shorter bridge timeout');
assert.match(main, /startSidecar/, 'sidecar is started with the host');
assert.match(main, /SERAPI_ENGINE_INVOKE/, 'engine API has a smoke hook');
assert.match(main, /SERAPI_SIDECAR_SMOKE/, 'sidecar has a smoke hook');
assert.match(enginePreload, /engine:bridge/, 'engine preload forwards bridge events');
assert.match(main, /engine:bridge/, 'main receives bridge events');
assert.match(main, /injectBridge/, 'main injects the bridge bundle');
assert.match(main, /engine:load/, 'main validates engine URL loading');
assert.ok(Array.isArray(bridgeManifest.scripts) && bridgeManifest.scripts.length >= 30,
  'bridge manifest covers the memoQ page bundles');
assert.match(main, /function noteEngineNavigation\(url\)/,
  'engine navigation is a hoisted function, safe for early did-finish-load');
assert.doesNotMatch(main, /const noteEngineNavigation/,
  'engine navigation must not be a const captured by an earlier load callback');
assert.match(bridgeInject, /qwebchannel-shim/, 'bridge injector uses the QWebChannel shim');
assert.match(bridgeInject, /page_rules\.json/, 'bridge injector carries page rules');
assert.match(bridgeInject, /registry\.js/, 'bridge injector loads the module registry');
assert.match(bridgeInject, /module-graph\.json/, 'bridge injector resolves real module dependencies');
assert.match(bridgeInject, /__serapiBridge\.start\('bridge\.js'\)/, 'bridge injector starts the entry last');

assert.match(workspace, /id="codePane"/, 'workspace has paired code rows');
assert.match(workspace, /id="colResizer"/, 'workspace has a source/target splitter');
assert.match(workspace, /id="welcome"/, 'workspace has a Web welcome surface');
assert.match(workspaceCss, /--src-fr/, 'splitter drives source column width');
assert.match(workspaceCss, /--tgt-fr/, 'splitter drives target column width');
assert.match(workspaceJs, /initSplitter/, 'splitter is initialized');
assert.match(workspaceJs, /serapi:split/, 'splitter ratio is persisted');
assert.match(workspaceJs, /serapiHost\.showEngine/, 'engine button calls host API');
assert.match(workspaceJs, /config\.get/, 'welcome reads config from the sidecar');
assert.match(workspaceJs, /config\.remember_server/, 'welcome saves the server through the sidecar');
assert.match(workspaceJs, /initSettings/, 'workspace has a Web settings surface');
assert.match(workspaceJs, /config\.update/, 'settings persist through the sidecar');
assert.match(workspaceJs, /applyUiConfig/, 'UI preferences are applied to the workspace');
assert.ok(!workspaceJs.includes('workspace.snapshot'), 'workspace has no synthetic snapshot fallback');
assert.match(workspaceJs, /initWelcome/, 'empty workspace shows the connection welcome');
assert.match(workspaceJs, /loadEngineSnapshot/, 'workspace tries real Engine rows first');
assert.match(workspaceJs, /workspace\.normalize/, 'workspace normalizes Engine rows in the sidecar');
assert.match(workspaceJs, /loadSegmentDetail/, 'workspace loads per-segment detail from the Engine');
assert.match(workspaceJs, /workspace\.normalize_segment/, 'workspace normalizes segment tokens in the sidecar');
assert.match(workspaceJs, /lintEngine/, 'workspace runs QA through the Engine lint engine');
assert.match(workspaceJs, /qa\.config/, 'workspace reads QA rules from the sidecar');
assert.match(workspaceJs, /loadHitsForSegment/, 'workspace loads TM/TB hits');
assert.match(workspaceJs, /workspace\.normalize_hits/, 'workspace normalizes hits in the sidecar');
assert.match(workspaceJs, /initEngineEvents/, 'workspace listens to forwarded Engine events');
assert.match(workspaceJs, /previewContextReq/, 'workspace reads preview table metadata');
assert.match(workspaceJs, /dictionary\.query/, 'workspace queries the local dictionary');
assert.match(workspaceJs, /initDictionarySelection/, 'workspace looks up only the selected word');
assert.match(workspaceJs, /lookupSelectedWord/, 'dictionary lookup is selection-driven');
assert.match(workspaceJs, /saveCurrentSegment/, 'workspace has a save/confirm path');
assert.match(workspaceJs, /write\.decide/, 'workspace asks the sidecar WritePolicy before writing');
assert.match(workspaceJs, /writeSegment/, 'workspace calls Engine writeSegment');
assert.match(main, /SERAPI_CAPTURE_WRITE/, 'write path has a fixture smoke hook');
assert.match(main, /requestSingleInstanceLock/, 'host owns a single-instance lock');
assert.match(main, /!app\.isPackaged/, 'dev (unpacked) runs default to dual-instance so the installed copy stays usable');
assert.match(main, /SERAPI_DISABLE_SINGLE_INSTANCE !== '0'/, 'single-instance default can be forced back on in dev via env');
assert.match(main, /new Tray/, 'host creates a system tray');
assert.match(main, /globalShortcut/, 'host owns a global workspace shortcut');
// macOS status item is a template image so the glyph follows the menu bar
// colour and stays legible in dark mode; the coloured mark is the fallback.
// The asset files must exist for every path trayIcon() can select; which one is
// selected per platform is asserted by executing the real trayIcon() slice
// below (testTrayIconSelection), not by matching its source.
for (const asset of ['icon-32.png', 'trayTemplate.png', 'trayTemplate@2x.png', 'tray-mac-22.png', 'tray-mac-44.png']) {
  assert.ok(fs.existsSync(path.join(root, 'assets', asset)), `tray asset exists: ${asset}`);
}
assert.match(preload, /onEngineEvent/, 'preload exposes Engine event forwarding');
assert.match(main, /engine:event/, 'main forwards Engine events to the workspace');
assert.match(workspaceJs, /tmHitsPoll/, 'TM/TB polling is wired through engine API');
assert.match(main, /engine:lint/, 'main exposes engine:lint IPC');

// A navigation failure has to be visible: the Engine pane used to fail silently.
// Subframe failures (SSO widgets) and ERR_ABORTED (redirect/refresh) must stay
// out of this path or the view would be torn down mid-login.
// Behavior: testDidFailLoadGuards below runs the real did-fail-load handler
// with subframe, ERR_ABORTED and real main-frame failures.
assert.match(main, /require\('\.\/engine-errors'\)/, 'main maps Chromium error codes through one helper');
assert.match(main, /path\.join\(USER_DATA_PATH, 'session'\)/, 'the Chromium profile is outside electronDist');
assert.ok(!/path\.join\(path\.dirname\(process\.execPath\), 'SerapiSession'\),\n\s*\]\.filter/.test(main), 'exe-local profile is only a last-resort fallback');
assert.match(main, /function createExtraEngineView/, 'each Engine tab can own a separate BrowserView');
assert.match(main, /function switchEngineView/, 'Engine tab switching swaps the active BrowserView');
assert.ok(!/engine\.webContents\.loadURL\(tab\.url\)/.test(main), 'switching tabs does not reload the shared view');
assert.match(main, /host:project-info/, 'main exposes real project info to the workspace');
assert.match(main, /api\/translation.*\/info/, 'project info uses the editor translation info endpoint');
assert.match(main, /documentInfo\.counts/, 'project info carries native rows/words/characters totals');
assert.match(main, /LEGACY_WINDOW_THEMES[\s\S]*dark:\s*'graphite'/, 'legacy dark config maps to readable graphite caption symbols');
assert.match(main, /window:apply-chrome/, 'theme changes can repaint the native caption overlay');
assert.match(preload, /applyWindowChrome/, 'preload exposes caption repaint to the workspace');
assert.match(preload, /projectInfo:/, 'preload exposes projectInfo to the workspace');
assert.match(main, /host:load-background/, 'main loads the persisted background from user data');
assert.match(main, /host:save-background/, 'main saves the background and its settings to user data');
assert.match(main, /background-meta\.json/, 'background settings live beside the persisted image');
assert.match(preload, /loadBackground:/, 'preload exposes loadBackground');
assert.match(preload, /saveBackground:/, 'preload exposes saveBackground');
assert.match(workspaceJs, /persistBackgroundToHost/, 'workspace writes background changes to the host');
assert.match(workspaceJs, /restoreWindowBackground/, 'workspace restores the host background on launch');
assert.match(workspaceJs, /editorOpacity/, 'editor opacity is a first-class background setting');
assert.match(workspaceJs, /engine-nav-failed/, 'workspace renders the navigation failure reason');
assert.match(workspaceJs, /showConnectError/, 'workspace has one error surface for connection failures');

// Login diagnostics must stay opt-in and must never write a real server URL.
assert.match(main, /SERAPI_NET_LOG/, 'engine session can log requests for diagnosis');
assert.match(main, /attachNetLog\(/, 'the net log attaches to the shared engine session');
assert.match(logRedact, /<host>/, 'the net log masks the server host');
assert.match(main, /onErrorOccurred/, 'the net log records failed requests, not only completed ones');
// Clean-room login test: a stale Chromium profile can make memoQ answer 400 on
// the login POST, so the diagnostic run must be able to ignore the old snapshot.
assert.match(main, /SERAPI_ISOLATED_PROFILE/, 'a clean-room login test remains available');
assert.match(main, /removeCookieSnapshots\(\);/, 'startup removes old cookie snapshots');
// Behavior: testStaleLoginPageCookies / testProfileMarkerMigration /
// testLegacyCookieCleanup below execute the real main.js slices for:
//   - stale login-page cookie cleanup limited to the memoQ login page + log;
//   - profile marker read/write + Chromium-major migration decision;
//   - session-dir marker path, login-only clearStorageData storages, welcome
//     query after migration, PREEXISTING_PROFILE detection and missing-marker
//     preservation, marker refresh on startup, and legacy cookie snapshot
//     deletion (deduped, no writes, Windows-only registry cleanup).
assert.ok(!/restoreSessionCookies/.test(main), 'no JSON cookie snapshot is restored');
assert.ok(!/scheduleCookieSave/.test(main), 'no JSON cookie snapshot is written');
assert.ok(!/DURABLE_SESSION_STORE/.test(main), 'native Chromium cookies are the only source of truth');
// A profile written by an older Chromium major poisons memoQ login (400), so the
// host drops the login jar once per major change, and never the UI preferences.
assert.match(main, /if \(PROFILE_MIGRATION\) await clearStaleLoginState\(profile, PROFILE_MIGRATION\);/,
  'startup runs the profile migration before any window talks to memoQ');

const { describeLoadError } = require(path.join(root, 'engine-errors.js'));
assert.match(describeLoadError(-105, 'ERR_NAME_NOT_RESOLVED'), /域名解析失败/, 'DNS failures are explained');
assert.match(describeLoadError(-102, 'ERR_CONNECTION_REFUSED'), /拒绝连接/, 'refused connections are explained');
assert.match(describeLoadError(-202, 'ERR_CERT_AUTHORITY_INVALID'), /证书不受信任/, 'certificate failures are explained');
assert.match(describeLoadError(-379, 'ERR_HTTP_RESPONSE_CODE_FAILURE'), /错误状态码/, 'HTTP failures are explained');
assert.ok(describeLoadError(-9999, 'WEIRD').includes('WEIRD'), 'unknown codes keep the raw description');

// ---------------------------------------------------------------------------
// Behavior harnesses. Every function below executes an exact main.js slice;
// nothing re-implements the production logic being guarded. Only boundaries
// (Electron app/BrowserWindow/dialog, fs, net, timers, clock, random) are faked.
// ---------------------------------------------------------------------------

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

function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

// ----- update pipeline -----------------------------------------------------

function createUpdateHarness(options = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-update-main-'));
  const dirs = {
    temp: path.join(base, 'temp'),
    data: path.join(base, 'data'),
    downloads: path.join(base, 'downloads'),
    home: path.join(base, 'home'),
  };
  for (const dir of Object.values(dirs)) fs.mkdirSync(dir, { recursive: true });
  const cachePath = path.join(dirs.data, 'update-cache.json');
  const clock = { now: 1700000000000 };
  const log = {
    requests: [], progress: [], spawns: [], renames: [], unlinks: [],
    writeStreams: [], writes: [], mkdirs: [], timers: [], dialogs: [], quits: [], opened: [],
  };
  const failMkdir = new Set();
  const fsx = {
    readFileSync: (...args) => fs.readFileSync(...args),
    existsSync: (target) => fs.existsSync(target),
    mkdirSync: (dir, opts) => {
      log.mkdirs.push(String(dir));
      if (failMkdir.has(path.resolve(String(dir)))) {
        const err = new Error('EACCES: permission denied, mkdir ' + dir);
        err.code = 'EACCES';
        throw err;
      }
      return fs.mkdirSync(dir, opts);
    },
    writeFileSync: (target, data, opts) => {
      log.writes.push(String(target));
      return fs.writeFileSync(target, data, opts);
    },
    unlinkSync: (target) => {
      log.unlinks.push(String(target));
      return fs.unlinkSync(target);
    },
    renameSync: (from, to) => {
      log.renames.push([String(from), String(to)]);
      return fs.renameSync(from, to);
    },
    createWriteStream: (target) => {
      log.writeStreams.push(String(target));
      const chunks = [];
      const out = new EventEmitter();
      out.write = (chunk) => { chunks.push(Buffer.from(chunk)); return true; };
      out.end = (cb) => {
        fs.writeFileSync(target, Buffer.concat(chunks));
        if (cb) cb();
      };
      return out;
    },
  };
  const harness = {
    base, dirs, cachePath, clock, log, failMkdir,
    onRequest(req) { throw new Error('unexpected update request: ' + req.url); },
    dispose() { fs.rmSync(base, { recursive: true, force: true }); },
  };
  const net = {
    request(spec) {
      const req = {
        url: String(spec && spec.url || ''),
        method: String(spec && spec.method || 'GET'),
        headers: {}, aborted: false, _listeners: {},
        setHeader(name, value) { req.headers[name] = String(value); },
        on(name, fn) { req._listeners[name] = fn; return req; },
        end() {
          log.requests.push(req);
          queueMicrotask(() => {
            let result;
            try { result = harness.onRequest(req); } catch (err) { result = { error: err }; }
            if (!result) result = { error: new Error('no update response scripted for ' + req.url) };
            if (result.error) {
              if (req._listeners.error) req._listeners.error(result.error);
              return;
            }
            const res = new EventEmitter();
            res.statusCode = result.statusCode;
            res.headers = result.headers || {};
            if (req._listeners.response) req._listeners.response(res);
            const chunks = result.chunks
              || (result.body !== undefined ? [Buffer.from(String(result.body))] : []);
            for (const chunk of chunks) res.emit('data', chunk);
            res.emit('end');
          });
        },
        abort() { req.aborted = true; },
      };
      return req;
    },
  };
  const sender = {
    destroyed: false,
    isDestroyed() { return this.destroyed; },
    send(channel, payload) { log.progress.push({ channel, ...payload }); },
  };
  const app = {
    getVersion: () => options.version || '1.0.0',
    getPath(name) {
      if (name === 'temp') return dirs.temp;
      if (name === 'downloads') return dirs.downloads;
      if (name === 'home') return dirs.home;
      if (name === 'userData') return dirs.data;
      throw new Error('unexpected app.getPath ' + name);
    },
    quit() { log.quits.push(true); },
  };
  const proc = {
    pid: 4242,
    platform: options.platform || 'win32',
    env: Object.assign({ SERAPI_UPDATE_MIRRORS: 'https://mirror.invalid/' }, options.env || {}),
  };
  const dialog = {
    answers: [],
    async showMessageBox(_winArg, opts) {
      log.dialogs.push(opts);
      return dialog.answers.length ? dialog.answers.shift() : { response: 1 };
    },
  };
  const shell = {
    // Electron's shell.openExternal resolves undefined on success.
    async openExternal(url) { log.opened.push(String(url)); return undefined; },
  };
  let timerSeq = 0;
  class FakeDate extends Date {
    static now() { return clock.now; }
  }
  const sandbox = {
    console: silentConsole(),
    process: proc,
    app,
    dialog,
    shell,
    fs: fsx,
    path,
    URL,
    crypto,
    Buffer,
    spawn: (file, args, opts) => {
      log.spawns.push({ file: String(file), args: Array.from(args || []), opts: opts || {} });
      return { unref() {} };
    },
    setTimeout: (fn, ms) => {
      timerSeq += 1;
      log.timers.push({ id: timerSeq, fn, ms });
      return timerSeq;
    },
    clearTimeout: () => {},
    electronNet: net,
    Date: FakeDate,
    USER_DATA_DIR: dirs.data,
    UPDATE_CACHE_PATH: cachePath,
    UPDATE_CACHE_TTL_MS: 15 * 60 * 1000,
    releaseApiMeta: null,
    win: null,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function versionParts(value) {', "ipcMain.handle('host:check-update'"),
    context, { filename: 'main.js#update-pipeline' });
  harness.api = sandbox;
  harness.sandbox = sandbox;
  harness.dialog = dialog;
  harness.shell = shell;
  harness.sender = sender;
  harness.app = app;
  return harness;
}

function updateRespondOk(body, headers = {}) {
  return { statusCode: 200, headers, body };
}

function updateRespondStatus(statusCode, headers = {}) {
  return { statusCode, headers, body: '' };
}

function updatePayload(version, digest, extra = {}) {
  return {
    version,
    url: `https://github.com/example/serapi/releases/download/v${version}/Serapi-Setup-${version}.exe`,
    digest: 'sha256:' + digest,
    ...extra,
  };
}

function syntheticRelease(version, digestHex) {
  return {
    tag_name: 'v' + version,
    html_url: `https://github.com/example/serapi/releases/tag/v${version}`,
    body: '## 更新摘要\n- 修复合成问题\n- 优化合成流程\n\n## 其他\n- 不展示',
    draft: false,
    prerelease: false,
    assets: [{
      name: `Serapi-Setup-${version}.exe`,
      size: 1234,
      digest: digestHex ? 'sha256:' + digestHex : '',
      browser_download_url: `https://github.com/example/serapi/releases/download/v${version}/Serapi-Setup-${version}.exe`,
    }],
  };
}

function syntheticAtomFeed(version, digestHex) {
  const lines = ['release notes'];
  if (digestHex) {
    lines.push(`installer: Serapi-Setup-${version}.exe 1,234 bytes SHA256 ${digestHex}`);
  }
  lines.push('', '## 更新摘要', '- 修复合成问题', '- 优化合成流程');
  const escaped = lines.join('\n')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '<entry>',
    `<title>v${version}</title>`,
    `<link rel="alternate" type="text/html" href="https://github.com/example/serapi/releases/tag/v${version}"/>`,
    `<content type="html">${escaped}</content>`,
    '</entry>',
    '</feed>',
  ].join('\n');
}

// Run the official check (Atom feed) so main binds its trusted installer
// descriptor, then return the payload a legitimate renderer would send back.
// Network requests made by the check itself are removed from the log so each
// download test still counts only its own requests.
async function authorizeUpdate(h, version, digestHex, extra = {}) {
  h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed(version, digestHex)), null);
  const checked = await h.api.checkForUpdates(false, {});
  assert.equal(checked.ok, true, 'authorize helper: official check succeeds');
  assert.ok(checked.installer && checked.installer.url && checked.installer.digest,
    'authorize helper: official installer resolved');
  h.log.requests.length = 0;
  return Object.assign({ version, url: checked.installer.url, digest: checked.installer.digest }, extra);
}

async function testUpdateDownloadIntegrity() {
  // A download whose SHA-256 matches the expected digest proceeds to the silent
  // installer; progress, rename and spawn order are observable.
  for (const [tomoshi, expectedArgs] of [[false, ['/S']], [true, ['/S', '/tomoshi']]]) {
    const h = createUpdateHarness();
    try {
      const bytes = Buffer.from('synthetic-installer-bytes-' + tomoshi);
      const digest = sha256Hex(bytes);
      const payload = await authorizeUpdate(h, '1.2.0', digest, { tomoshi });
      h.onRequest = () => ({ statusCode: 200, headers: { 'content-length': String(bytes.length) }, chunks: [bytes] });
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: true, installing: true }, 'a verified download installs');
      assert.equal(h.log.requests.length, 1, 'a verified primary download must not try mirrors');
      assert.equal(h.log.writeStreams.length, 1);
      const part = h.log.writeStreams[0];
      assert.match(part, /Serapi-Setup-1\.2\.0-4242-1700000000000\.part$/,
        'the download target is a unique .part file (version + pid + timestamp)');
      assert.equal(part, path.join(h.dirs.temp, 'Serapi-Setup-1.2.0-4242-1700000000000.part'),
        'the temp directory is tried first');
      assert.equal(h.log.renames.length, 1, 'a verified .part file is promoted to .exe');
      assert.equal(h.log.renames[0][0], part);
      assert.equal(h.log.renames[0][1], path.join(h.dirs.temp, 'Serapi-Setup-1.2.0-4242-1700000000000.exe'));
      assert.ok(fs.existsSync(h.log.renames[0][1]), 'the verified installer exists after the rename');
      assert.ok(!fs.existsSync(part), 'the .part file is gone after verification');
      assert.equal(h.log.spawns.length, 1, 'the installer is spawned only after the digest matches');
      assert.equal(h.log.spawns[0].file, h.log.renames[0][1], 'the installer runs from the verified .exe path');
      assert.deepEqual(h.log.spawns[0].args, expectedArgs, 'Tomoshi is forwarded only when the user opted in');
      assert.equal(h.log.spawns[0].opts.detached, true);
      assert.equal(h.log.spawns[0].opts.stdio, 'ignore');
      assert.equal(h.log.spawns[0].opts.windowsHide, true);
      const phases = h.log.progress.map((p) => p.phase);
      assert.ok(phases.includes('source') && phases.includes('download')
        && phases.includes('verified') && phases.includes('installing'),
        'progress covers source, download, verified and installing');
      assert.ok(phases.indexOf('verified') < phases.indexOf('installing'),
        'verification is reported before installation starts');
      assert.equal(h.log.timers.filter((t) => t.ms === 500).length, 1,
        'the host quits shortly after handing off to the installer');
    } finally { h.dispose(); }
  }

  // Two installs of the same version get distinct .part names (no clobbering).
  {
    const h = createUpdateHarness();
    try {
      const bytes = Buffer.from('synthetic-installer');
      const digest = sha256Hex(bytes);
      const payload = await authorizeUpdate(h, '1.2.0', digest);
      h.onRequest = () => ({ statusCode: 200, headers: {}, chunks: [bytes] });
      h.clock.now = 1700000000000;
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, payload),
        { ok: true, installing: true });
      h.clock.now = 1700000000001;
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, payload),
        { ok: true, installing: true });
      assert.equal(h.log.writeStreams.length, 2);
      assert.notEqual(h.log.writeStreams[0], h.log.writeStreams[1],
        'two downloads of the same version use distinct .part targets');
      assert.match(h.log.writeStreams[1], /Serapi-Setup-1\.2\.0-4242-1700000000001\.part$/);
    } finally { h.dispose(); }
  }

  // A checksum mismatch is fatal: no rename, no verified/installing progress,
  // no installer spawn, and every rejected .part is cleaned up.
  {
    const h = createUpdateHarness();
    try {
      const tampered = Buffer.from('tampered-installer');
      const expected = sha256Hex('expected-installer');
      const payload = await authorizeUpdate(h, '1.2.0', expected);
      h.onRequest = () => ({ statusCode: 200, headers: {}, chunks: [tampered] });
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: false, error: 'checksum-mismatch' },
        'a SHA-256 mismatch fails the install and is not reported as a permission fallback');
      assert.equal(h.log.spawns.length, 0, 'a checksum mismatch must never spawn the installer');
      assert.equal(h.log.renames.length, 0, 'a mismatched file is never promoted to .exe');
      assert.ok(!h.log.progress.some((p) => p.phase === 'verified' || p.phase === 'installing'),
        'a mismatched download never reports verified or installing');
      assert.equal(h.log.requests.length, 6,
        'each of the three target dirs × two sources is tried before giving up');
      assert.equal(h.log.unlinks.length, 6, 'every rejected .part file is deleted');
      for (const written of h.log.writeStreams) {
        assert.ok(!fs.existsSync(written), 'no rejected .part file survives');
      }
      assert.ok(!fs.existsSync(path.join(h.dirs.temp, 'Serapi-Setup-1.2.0-4242-1700000000000.exe')),
        'a mismatched download leaves no .exe behind');
    } finally { h.dispose(); }
  }

  // A mismatch on the primary URL falls through to the mirror, and the mirror
  // bytes are still verified before install.
  {
    const h = createUpdateHarness();
    try {
      const bytes = Buffer.from('authentic-installer');
      const digest = sha256Hex(bytes);
      const payload = await authorizeUpdate(h, '1.2.0', digest);
      h.onRequest = (req) => (req.url === payload.url
        ? { statusCode: 200, headers: {}, body: 'tampered' }
        : { statusCode: 200, headers: {}, chunks: [bytes] });
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: true, installing: true });
      assert.equal(h.log.requests.length, 2, 'a primary checksum mismatch falls through to the mirror');
      assert.equal(h.log.requests[0].url, payload.url);
      assert.equal(h.log.requests[1].url, 'https://mirror.invalid/' + payload.url);
      assert.equal(h.log.spawns.length, 1, 'the installer spawns only after the mirror digest matches');
      assert.equal(h.log.spawns[0].file, path.join(h.dirs.temp, 'Serapi-Setup-1.2.0-4242-1700000000000.exe'));
    } finally { h.dispose(); }
  }

  // Invalid payloads are rejected before any network request.
  {
    const h = createUpdateHarness();
    try {
      const valid = await authorizeUpdate(h, '1.2.0', sha256Hex('x'));
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, { ...valid, digest: '' }),
        { ok: false, error: 'missing-digest' });
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, { ...valid, digest: 'sha256:xyz' }),
        { ok: false, error: 'missing-digest' });
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender,
        { ...valid, url: 'https://evil.invalid/Serapi-Setup-1.2.0.exe' }), { ok: false, error: 'invalid-update' });
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender,
        { ...valid, url: 'http://github.com/example/Serapi-Setup-1.2.0.exe' }), { ok: false, error: 'invalid-update' });
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender,
        { ...valid, url: 'https://github.com/attacker/serapi/releases/download/v1.2.0/Serapi-Setup-1.2.0.exe' }),
        { ok: false, error: 'invalid-update' },
        'a different GitHub repo is not an installable update even on the allowed host');
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender,
        { ...valid, digest: 'sha256:' + sha256Hex('forged-installer') }),
        { ok: false, error: 'invalid-update' },
        'a renderer-supplied digest must match the official feed digest');
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, { ...valid, version: '9.9.9' }),
        { ok: false, error: 'invalid-update' }, 'a version other than the checked release is rejected');
      assert.equal(h.log.requests.length, 0, 'rejected update payloads never touch the network');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }
}

async function testUpdateDownloadTargets() {
  // Unwritable temp dir falls back to userData/updates, then to Downloads.
  for (const [label, fail, expectedDir] of [
    ['userData/updates', ['temp'], 'updates'],
    ['downloads', ['temp', 'dataUpdates'], 'downloads'],
  ]) {
    const h = createUpdateHarness();
    try {
      const bytes = Buffer.from('synthetic-installer');
      const digest = sha256Hex(bytes);
      const payload = await authorizeUpdate(h, '1.2.0', digest);
      h.onRequest = () => ({ statusCode: 200, headers: {}, chunks: [bytes] });
      for (const rel of fail) {
        h.failMkdir.add(path.resolve(rel === 'dataUpdates' ? path.join(h.dirs.data, 'updates') : h.dirs[rel]));
      }
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: true, installing: true }, 'fallback directory ' + label + ' is usable');
      const targetDir = expectedDir === 'updates' ? path.join(h.dirs.data, 'updates') : h.dirs.downloads;
      assert.equal(h.log.writeStreams[0], path.join(targetDir, 'Serapi-Setup-1.2.0-4242-1700000000000.part'),
        'the download falls back to ' + label + ' as a unique .part target');
      assert.equal(h.log.spawns[0].file, path.join(targetDir, 'Serapi-Setup-1.2.0-4242-1700000000000.exe'),
        'the verified installer is spawned from the fallback directory');
    } finally { h.dispose(); }
  }

  // No writable directory at all -> permission failure, no network, no spawn.
  {
    const h = createUpdateHarness();
    try {
      const payload = await authorizeUpdate(h, '1.2.0', sha256Hex('x'));
      for (const rel of ['temp', 'downloads']) h.failMkdir.add(path.resolve(h.dirs[rel]));
      h.failMkdir.add(path.resolve(h.dirs.data, 'updates'));
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: false, error: 'download-path-unavailable', code: 'permission' });
      assert.equal(h.log.requests.length, 0, 'no directory means no download is attempted');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }

  // Permission-only failures surface code=permission so the renderer opens the
  // Release page; other failures leave the normal retry toast.
  {
    const h = createUpdateHarness();
    try {
      const payload = await authorizeUpdate(h, '1.2.0', sha256Hex('x'));
      h.onRequest = () => ({
        error: Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }),
      });
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: false, error: 'EACCES: permission denied', code: 'permission' },
        'permission-only failures are flagged so the renderer opens the Release page');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }
  {
    const h = createUpdateHarness();
    try {
      const payload = await authorizeUpdate(h, '1.2.0', sha256Hex('x'));
      h.onRequest = () => updateRespondStatus(500);
      const result = await h.api.downloadAndInstallUpdate(h.sender, payload);
      assert.deepEqual(result, { ok: false, error: 'HTTP 500' },
        'a plain HTTP download failure is retryable, not a permission fallback');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }

  // A non-Windows host must not download the Windows Setup just to reject the
  // platform after the transfer (the old check ran only after a 100+ MB
  // download). The platform gate runs before any network request.
  {
    const h = createUpdateHarness({ platform: 'darwin' });
    try {
      h.onRequest = () => { throw new Error('no download may start on a non-Windows host'); };
      const result = await h.api.downloadAndInstallUpdate(h.sender, updatePayload('1.2.0', sha256Hex('x')));
      assert.deepEqual(result, { ok: false, error: 'unsupported-platform' });
      assert.equal(h.log.requests.length, 0, 'no network request is made before the platform gate');
      assert.equal(h.log.writeStreams.length, 0, 'no installer file is written');
      assert.equal(h.log.spawns.length, 0, 'no installer is spawned');
    } finally { h.dispose(); }
  }
}

async function testUpdateDownloadTrustBinding() {
  // Before any official check there is no trusted installer: even a
  // self-consistent attacker URL + digest on github.com must be rejected with
  // zero network activity (P1-02).
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = () => { throw new Error('an unauthorized update must not touch the network'); };
      const attacker = updatePayload('1.2.0', sha256Hex('attacker-installer'));
      attacker.url = 'https://github.com/attacker/serapi/releases/download/v1.2.0/Serapi-Setup-1.2.0.exe';
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, attacker),
        { ok: false, error: 'invalid-update' });
      assert.equal(h.log.requests.length, 0, 'no request is made for an unbound payload');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }

  // After the official check, only its exact {version,url,digest} triple is
  // installable. An attacker repo, a forged digest and a different version are
  // all refused before any download; the genuine triple still installs.
  {
    const h = createUpdateHarness();
    try {
      const officialBytes = Buffer.from('official-installer-bytes');
      const digest = sha256Hex(officialBytes);
      const official = await authorizeUpdate(h, '1.2.0', digest);
      h.onRequest = () => { throw new Error('a forged update must not touch the network'); };
      const attacker = {
        version: '1.2.0',
        url: 'https://github.com/attacker/serapi/releases/download/v1.2.0/Serapi-Setup-1.2.0.exe',
        digest: 'sha256:' + sha256Hex('attacker-installer'),
      };
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, attacker),
        { ok: false, error: 'invalid-update' },
        'an attacker repo with a self-consistent digest is not the official feed package');
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender,
        { ...official, digest: 'sha256:' + sha256Hex('forged-installer') }),
        { ok: false, error: 'invalid-update' }, 'a forged digest for the official URL is rejected');
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, { ...official, version: '9.9.9' }),
        { ok: false, error: 'invalid-update' }, 'a different version for the official package is rejected');
      assert.equal(h.log.requests.length, 0, 'forged payloads never reach the network');
      assert.equal(h.log.spawns.length, 0);

      h.onRequest = () => ({ statusCode: 200, headers: {}, chunks: [officialBytes] });
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, official),
        { ok: true, installing: true }, 'the official installer resolved by checkForUpdates still installs');
      assert.equal(h.log.spawns.length, 1);
      assert.deepEqual(h.log.spawns[0].args, ['/S']);
    } finally { h.dispose(); }
  }

  // A later official check that resolves no installable newer release clears
  // the previous binding (no stale installer stays executable).
  {
    const h = createUpdateHarness();
    try {
      const official = await authorizeUpdate(h, '1.2.0', sha256Hex('official-installer'));
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '')), updateRespondStatus(500));
      const later = await h.api.checkForUpdates(false, {});
      assert.equal(later.ok, true);
      assert.equal(later.installer, null);
      assert.deepEqual(await h.api.downloadAndInstallUpdate(h.sender, official),
        { ok: false, error: 'invalid-update' },
        'the previous installer is no longer installable after a check without an installer');
      assert.equal(h.log.spawns.length, 0);
    } finally { h.dispose(); }
  }
}

function updateRouter(atom, api) {
  return (req) => {
    if (req.url.includes('releases.atom')) {
      if (typeof atom === 'function') return atom(req);
      if (atom) return atom;
      throw new Error('unexpected Atom request');
    }
    if (req.url.includes('api.github.com')) {
      if (typeof api === 'function') return api(req);
      if (api) return api;
      throw new Error('unexpected API request');
    }
    throw new Error('unexpected update URL: ' + req.url);
  };
}

async function testUpdateFeedAndCache() {
  // Feed-first: a feed entry with a checksum line is used without the API.
  {
    const h = createUpdateHarness();
    try {
      const hex = 'b'.repeat(64);
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', hex)), null);
      const result = await h.api.checkForUpdates(false, {});
      assert.equal(result.ok, true);
      assert.equal(result.source, 'atom', 'the Atom feed satisfies the check first');
      assert.equal(result.current, '1.0.0');
      assert.equal(result.latest, '1.2.0');
      assert.equal(result.newer, true);
      assert.equal(result.installer.digest, 'sha256:' + hex, 'the feed SHA-256 becomes the installer digest');
      assert.equal(result.installer.url,
        'https://github.com/Mameko230/serapi/releases/download/v1.2.0/Serapi-Setup-1.2.0.exe',
        'the feed checksum line maps to the release asset download URL');
      assert.equal(result.notes, '· 修复合成问题\n· 优化合成流程', 'releaseSummary fills the popup notes');
      assert.equal(result.tomoshiInstalled, false);
      assert.equal(h.log.requests.length, 1, 'the GitHub API is not called when the feed has a digest');
      assert.ok(h.log.requests[0].url.endsWith('/releases.atom'));
      assert.equal(h.log.requests[0].headers['User-Agent'], 'Serapi-Electron/1.0.0');
      assert.equal(h.log.requests[0].headers.Accept, 'application/atom+xml');
      const cached = h.api.readUpdateCache();
      assert.equal(cached.release.tag_name, 'v1.2.0', 'the feed release is cached');
      assert.equal(cached.at, h.clock.now);
    } finally { h.dispose(); }
  }

  // Atom entry without a checksum line -> API asset digest fallback, and the
  // API ETag/Last-Modified validators are stored with the cache.
  {
    const h = createUpdateHarness();
    try {
      const hex = 'c'.repeat(64);
      const etag = 'W/"release-list-1"';
      const lastModified = 'Wed, 01 Jan 2026 00:00:00 GMT';
      const release = syntheticRelease('1.2.0', hex);
      h.onRequest = updateRouter(
        updateRespondOk(syntheticAtomFeed('1.2.0', '')),
        updateRespondOk(JSON.stringify([release]), { etag, 'last-modified': lastModified })
      );
      const result = await h.api.fetchLatestRelease(false);
      assert.equal(result.source, 'api', 'a checksum-less Atom entry falls back to the API digest');
      assert.equal(result.release.tag_name, 'v1.2.0');
      assert.equal(result.release.assets[0].digest, 'sha256:' + hex);
      assert.equal(h.log.requests.length, 2);
      assert.ok(h.log.requests[0].url.includes('releases.atom'));
      assert.ok(h.log.requests[1].url.includes('/releases?per_page=20'));
      const cached = h.api.readUpdateCache();
      assert.equal(cached.release.assets[0].digest, 'sha256:' + hex);
      assert.equal(cached.apiEtag, etag, 'the API ETag is cached with the release');
      assert.equal(cached.apiLastModified, lastModified, 'the API Last-Modified is cached with the release');
    } finally { h.dispose(); }
  }

  // Feed entry without checksum + API failure -> the feed release is returned
  // (no verifiable installer -> renderer opens the Release page).
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '')), updateRespondStatus(500));
      const result = await h.api.fetchLatestRelease(false);
      assert.equal(result.source, 'atom');
      assert.equal(result.release.tag_name, 'v1.2.0');
      assert.equal(h.api.updateInstaller(result.release), null,
        'a checksum-less feed release keeps no installer (browser fallback)');
    } finally { h.dispose(); }
  }

  // ETag/Last-Modified validators are sent on the next API call and a 304 reuses
  // the cached release without losing the validators.
  {
    const h = createUpdateHarness();
    try {
      const hex = 'd'.repeat(64);
      const etag = 'W/"release-list-7"';
      const lastModified = 'Wed, 01 Jan 2026 00:00:00 GMT';
      const release = syntheticRelease('1.2.0', hex);
      const atomFail = () => updateRespondStatus(503);
      h.onRequest = updateRouter(atomFail, (req) => {
        if (req.headers['If-None-Match'] === undefined && req.headers['If-Modified-Since'] === undefined) {
          return updateRespondOk(JSON.stringify([release]), { etag, 'last-modified': lastModified });
        }
        return updateRespondStatus(304, { etag, 'last-modified': lastModified });
      });
      const first = await h.api.fetchLatestRelease(false);
      assert.equal(first.source, 'api');
      assert.equal(first.release.tag_name, 'v1.2.0');
      assert.equal(h.log.requests[1].headers['If-None-Match'], undefined,
        'the first API call has no cached validator to send');
      h.api.releaseApiMeta = null;
      const second = await h.api.fetchLatestRelease(false);
      assert.equal(second.source, 'api');
      assert.equal(second.release.tag_name, 'v1.2.0', 'a 304 reuses the cached release');
      const apiRequests = h.log.requests.filter((r) => r.url.includes('api.github.com'));
      assert.equal(apiRequests.length, 2);
      assert.equal(apiRequests[1].headers['If-None-Match'], etag, 'the cached ETag is sent as If-None-Match');
      assert.equal(apiRequests[1].headers['If-Modified-Since'], lastModified,
        'the cached Last-Modified is sent as If-Modified-Since');
      const after304 = h.api.readUpdateCache();
      assert.equal(after304.apiEtag, etag, 'a 304 keeps the cached ETag');
      assert.equal(after304.apiLastModified, lastModified, 'a 304 keeps the cached Last-Modified');
      assert.equal(after304.release.tag_name, 'v1.2.0');
    } finally { h.dispose(); }
  }

  // A 304 with no cached release is an error, not an empty update.
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = updateRouter(updateRespondStatus(503), updateRespondStatus(304));
      await assert.rejects(() => h.api.fetchLatestRelease(false), /HTTP 304/,
        'a 304 without a cached release surfaces as an HTTP error');
    } finally { h.dispose(); }
  }

  // Cache is a network-failure fallback only: a fresh cache does not suppress
  // the network, force bypasses it, and a stale cache is not served.
  {
    const h = createUpdateHarness();
    try {
      const oldRelease = syntheticRelease('1.1.0', 'e'.repeat(64));
      h.api.writeUpdateCache(oldRelease, { etag: '', lastModified: '' });
      h.clock.now += 60 * 1000; // fresh: 1 minute into a 15-minute TTL
      h.onRequest = updateRouter(updateRespondStatus(503), updateRespondStatus(500));
      const fallback = await h.api.fetchLatestRelease(false);
      assert.equal(fallback.source, 'cache', 'a fresh cache is used only after feed and API both fail');
      assert.equal(fallback.release.tag_name, 'v1.1.0');
      assert.equal(h.log.requests.length, 2, 'the cache is consulted only after the network attempts');
      await assert.rejects(() => h.api.fetchLatestRelease(true), /HTTP 503; HTTP 500/,
        'force bypasses a fresh cache and surfaces the network failure');
      h.clock.now += 15 * 60 * 1000;
      await assert.rejects(() => h.api.fetchLatestRelease(false), /HTTP 503; HTTP 500/,
        'a cache older than the TTL is not served');
    } finally { h.dispose(); }
  }

  // Network success always wins over a fresh cache and replaces it.
  {
    const h = createUpdateHarness();
    try {
      h.api.writeUpdateCache(syntheticRelease('1.1.0', 'f'.repeat(64)), { etag: '', lastModified: '' });
      h.clock.now += 60 * 1000;
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.3.0', '1'.repeat(64))), null);
      const result = await h.api.fetchLatestRelease(false);
      assert.equal(result.source, 'atom', 'a fresh cache never suppresses a successful network check');
      assert.equal(result.release.tag_name, 'v1.3.0');
      assert.equal(h.api.readUpdateCache().release.tag_name, 'v1.3.0',
        'a successful network result replaces the cached release');
    } finally { h.dispose(); }
  }

  // GitHub rate limit: the reset time is exposed as retryAt (and a fresh cache
  // still works as fallback when force is not set).
  {
    const h = createUpdateHarness();
    try {
      const retryAt = 1700000000000;
      h.onRequest = updateRouter(updateRespondStatus(503), () => updateRespondStatus(403, {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(retryAt / 1000),
      }));
      const result = await h.api.checkForUpdates(false, {});
      assert.equal(result.ok, false);
      assert.equal(result.code, 'rate-limited', 'rate limiting is identified as its own error code');
      assert.equal(result.retryAt, retryAt, 'the rate-limit reset is exposed as retryAt for the UI');
      h.api.writeUpdateCache(syntheticRelease('1.1.0', '2'.repeat(64)), { etag: '', lastModified: '' });
      h.clock.now += 1000;
      const fallback = await h.api.checkForUpdates(false, {});
      assert.equal(fallback.ok, true, 'a fresh cache covers a rate-limited check');
      assert.equal(fallback.source, 'cache');
    } finally { h.dispose(); }
  }

  // Drafts are ignored and versions compare numerically.
  {
    const h = createUpdateHarness();
    try {
      const releases = [
        syntheticRelease('1.9.0', '4'.repeat(64)),
        { ...syntheticRelease('9.0.0', '5'.repeat(64)), draft: true },
        syntheticRelease('1.10.0', '6'.repeat(64)),
      ];
      h.onRequest = updateRouter(updateRespondStatus(503), updateRespondOk(JSON.stringify(releases)));
      const result = await h.api.fetchLatestRelease(false);
      assert.equal(result.release.tag_name, 'v1.10.0',
        'draft releases are ignored and 1.10.0 sorts above 1.9.0');
    } finally { h.dispose(); }
  }

  // The installer asset must belong to the release it is offered for. A stale
  // Setup left on a newer release (or an old `installer:` line in the Atom
  // body) must never be installed while the app reports the newer version.
  {
    const h = createUpdateHarness();
    try {
      const hex = 'a'.repeat(64);
      const release = syntheticRelease('1.2.0', hex);
      const correct = release.assets[0];
      const stale = {
        ...correct,
        name: 'Serapi-Setup-1.1.0.exe',
        browser_download_url: correct.browser_download_url.replace('Serapi-Setup-1.2.0.exe', 'Serapi-Setup-1.1.0.exe'),
      };
      assert.equal(h.api.updateInstaller({ ...release, assets: [stale, correct] }).name,
        'Serapi-Setup-1.2.0.exe', 'a stale older asset listed first is skipped in favour of the tag version');
      assert.equal(h.api.updateInstaller({ ...release, assets: [stale] }), null,
        'an asset for another version is not an installable update');

      // End to end: the Atom body names a stale Setup file; it cannot be used,
      // so the API asset list is consulted and the tag-version Setup is chosen.
      const wrongFeed = updateRespondOk(syntheticAtomFeed('1.2.0', hex)
        .replace('installer: Serapi-Setup-1.2.0.exe', 'installer: Serapi-Setup-1.1.0.exe'));
      h.onRequest = updateRouter(wrongFeed, updateRespondOk(JSON.stringify([release])));
      const result = await h.api.fetchLatestRelease(false);
      assert.equal(result.source, 'api', 'a mismatched feed installer falls back to the API asset list');
      assert.equal(h.api.updateInstaller(result.release).name, 'Serapi-Setup-1.2.0.exe',
        'the API asset matching the release tag is the one offered');
    } finally { h.dispose(); }
  }
}

async function testUpdateDialog() {
  // The manual dialog offers the silent installer + opt-in Tomoshi, and
  // declining it never starts a download.
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '3'.repeat(64))), null);
      h.dialog.answers.push({ response: 1 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(h.log.dialogs.length, 1);
      const shown = h.log.dialogs[0];
      assert.equal(shown.title, 'Serapi 更新');
      assert.equal(shown.message, '发现新版本');
      assert.deepEqual(shown.buttons, ['下载并安装', '稍后']);
      assert.match(shown.detail, /当前版本 1\.0\.0，最新版本 1\.2\.0/);
      assert.match(shown.detail, /可选：同时安装 Tomoshi 完整日中词典/);
      assert.equal(shown.checkboxLabel, '同时安装 Tomoshi 完整日中词典（约 19 MB）');
      assert.equal(shown.checkboxChecked, false, 'Tomoshi is opt-in and unchecked by default');
      assert.equal(h.log.requests.length, 1, 'declining the dialog does not start a download');
    } finally { h.dispose(); }
  }

  // An installed Tomoshi dictionary hides the optional checkbox and is reported.
  {
    const h = createUpdateHarness();
    try {
      const dictDir = path.join(h.dirs.home, '.serapi', 'dictionaries', 'tomoshi');
      fs.mkdirSync(dictDir, { recursive: true });
      fs.writeFileSync(path.join(dictDir, 'tomoshi.ifo'), '');
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '3'.repeat(64))), null);
      h.dialog.answers.push({ response: 1 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.tomoshiInstalled, true);
      assert.equal(h.log.dialogs[0].checkboxLabel, undefined, 'no Tomoshi offer when it is already installed');
      assert.ok(!/可选：同时安装 Tomoshi/.test(h.log.dialogs[0].detail));
    } finally { h.dispose(); }
  }

  // An up-to-date check tells the user instead of offering the installer.
  {
    const h = createUpdateHarness({ version: '2.0.0' });
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '3'.repeat(64))), null);
      h.dialog.answers.push({ response: 0 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(result.newer, false);
      assert.equal(h.log.dialogs[0].message, '已是最新版本');
      assert.deepEqual(h.log.dialogs[0].buttons, ['确定']);
      assert.equal(h.log.requests.length, 1);
    } finally { h.dispose(); }
  }

  // A newer release without a verifiable installer must not offer the silent
  // installer (clicking it used to do nothing because downloadAndInstallUpdate
  // resolved {ok:false,error:'invalid-update'} which was discarded). The native
  // dialog opens the Release page instead.
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '')), updateRespondStatus(500));
      h.dialog.answers.push({ response: 0 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(result.newer, true);
      assert.equal(result.installer, null, 'no installer can be verified for this release');
      assert.equal(h.log.dialogs.length, 1, 'opening the Release page needs no extra dialog');
      const shown = h.log.dialogs[0];
      assert.deepEqual(shown.buttons, ['打开下载页', '稍后'],
        'the primary action matches what can actually happen without an installer');
      assert.match(shown.detail, /没有可校验的安装包/);
      assert.doesNotMatch(shown.detail, /是否下载并安装/);
      assert.equal(shown.checkboxLabel, undefined, 'no Tomoshi install offer without an installable package');
      assert.deepEqual(h.log.opened, [result.url], 'the native dialog opens the Release page in the browser');
      assert.equal(h.log.spawns.length, 0, 'no installer is spawned');
      assert.equal(h.log.writeStreams.length, 0, 'no download is attempted without an installer');
    } finally { h.dispose(); }
  }

  // A failing download from the native dialog is reported, not swallowed.
  {
    const h = createUpdateHarness();
    try {
      const hex = '9'.repeat(64);
      h.onRequest = (req) => (req.url.includes('releases.atom')
        ? updateRespondOk(syntheticAtomFeed('1.2.0', hex))
        : updateRespondStatus(500));
      h.dialog.answers.push({ response: 0 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(h.log.spawns.length, 0, 'a failed download never spawns the installer');
      assert.equal(h.log.dialogs.length, 2,
        'the install outcome is awaited and a failure opens a visible warning dialog');
      const failure = h.log.dialogs[1];
      assert.equal(failure.type, 'warning');
      assert.equal(failure.message, '更新未启动');
      assert.match(failure.detail, /HTTP 500/, 'the failure reason is shown to the user');
      assert.deepEqual(failure.buttons, ['确定']);
    } finally { h.dispose(); }
  }

  // An unopenable Release page is also reported instead of failing silently.
  {
    const h = createUpdateHarness();
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '')), updateRespondStatus(500));
      h.shell.openExternal = async () => { throw new Error('synthetic open failed'); };
      h.dialog.answers.push({ response: 0 });
      await h.api.checkForUpdates(true, {});
      assert.equal(h.log.dialogs.length, 2, 'a failed openExternal surfaces a warning dialog');
      assert.equal(h.log.dialogs[1].message, '无法打开下载页');
    } finally { h.dispose(); }
  }

  // The happy path still downloads, verifies and spawns the silent installer
  // with the opt-in Tomoshi flag, and no failure dialog is shown.
  {
    const h = createUpdateHarness();
    try {
      const bytes = Buffer.from('synthetic-installer-dialog');
      const digest = sha256Hex(bytes);
      h.onRequest = (req) => (req.url.includes('releases.atom')
        ? updateRespondOk(syntheticAtomFeed('1.2.0', digest))
        : { statusCode: 200, headers: { 'content-length': String(bytes.length) }, chunks: [bytes] });
      h.dialog.answers.push({ response: 0, checkboxChecked: true });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(h.log.dialogs.length, 1, 'a successful install adds no failure dialog');
      assert.equal(h.log.spawns.length, 1, 'the verified installer is spawned');
      assert.deepEqual(h.log.spawns[0].args, ['/S', '/tomoshi'], 'the checked Tomoshi option is honored');
    } finally { h.dispose(); }
  }

  // The Setup is Windows-only: a non-Windows host is not offered "download and
  // install" (which would fail with unsupported-platform); it opens the Release
  // page instead.
  {
    const h = createUpdateHarness({ platform: 'darwin' });
    try {
      h.onRequest = updateRouter(updateRespondOk(syntheticAtomFeed('1.2.0', '7'.repeat(64))), null);
      h.dialog.answers.push({ response: 0 });
      const result = await h.api.checkForUpdates(true, {});
      assert.equal(result.ok, true);
      assert.equal(result.newer, true);
      assert.equal(result.installer, null, 'the Windows Setup is not offered on another platform');
      assert.deepEqual(h.log.dialogs[0].buttons, ['打开下载页', '稍后']);
      assert.equal(h.log.dialogs[0].checkboxLabel, undefined, 'no Windows-only Tomoshi install offer');
      assert.deepEqual(h.log.opened, [result.url], 'the Release page is opened instead');
      assert.equal(h.log.writeStreams.length, 0, 'no Windows installer is downloaded');
    } finally { h.dispose(); }
  }
}

// ----- persisted window background ------------------------------------------

function createBackgroundHarness() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-background-main-'));
  const sandbox = {
    console: silentConsole(),
    fs, path, Buffer,
    USER_DATA_DIR: dir,
    ipcMain: { handle() {} },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('const BACKGROUND_IMAGE_PATH =', 'let engineProjectInfoCache'),
    context, { filename: 'main.js#persisted-background' });
  return {
    dir, sandbox,
    dispose() { fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

function testBackgroundPersistence() {
  // A legacy bg.png is imported while no new background has been chosen, but an
  // explicit clear must remove it too: otherwise it reappears on the next boot.
  {
    const h = createBackgroundHarness();
    try {
      fs.writeFileSync(path.join(h.dir, 'bg.png'), 'legacy-png');
      const legacy = h.sandbox.readPersistedBackground();
      assert.equal(legacy.dataUrl, 'data:image/png;base64,' + Buffer.from('legacy-png').toString('base64'),
        'an old bg.png is still imported for upgrades');
      assert.deepEqual(h.sandbox.writePersistedBackground('', {}), { ok: true });
      assert.equal(h.sandbox.readPersistedBackground().dataUrl, '',
        'clearing the background must not resurrect the legacy bg.png');
      assert.ok(!fs.existsSync(path.join(h.dir, 'bg.png')), 'clearing retires the legacy bg.png');
    } finally { h.dispose(); }
  }

  // A new image supersedes the legacy files, and clearing the new image leaves
  // no stale background behind (neither the new file nor the legacy one).
  {
    const h = createBackgroundHarness();
    try {
      fs.writeFileSync(path.join(h.dir, 'bg.jpg'), 'legacy-jpg');
      fs.writeFileSync(path.join(h.dir, 'bg.jpeg'), 'legacy-jpeg');
      const pending = path.join(h.dir, 'unrelated.png');
      fs.writeFileSync(pending, 'keep-me');
      const dataUrl = 'data:image/png;base64,' + Buffer.from('new-image').toString('base64');
      assert.deepEqual(h.sandbox.writePersistedBackground(dataUrl, { intensity: 30, clearMode: true }), { ok: true });
      assert.ok(!fs.existsSync(path.join(h.dir, 'bg.jpg')), 'saving a new background retires legacy bg.jpg');
      assert.ok(!fs.existsSync(path.join(h.dir, 'bg.jpeg')), 'saving a new background retires legacy bg.jpeg');
      assert.ok(fs.existsSync(pending), 'unrelated user files are untouched');
      const loaded = h.sandbox.readPersistedBackground();
      assert.equal(loaded.dataUrl, dataUrl, 'the new background is what loads');
      assert.deepEqual(loaded.config, { intensity: 30, clearMode: true }, 'the new background config round-trips');
      assert.deepEqual(h.sandbox.writePersistedBackground('', {}), { ok: true });
      assert.equal(h.sandbox.readPersistedBackground().dataUrl, '',
        'after clearing the new image no old background comes back');
      assert.ok(!fs.existsSync(path.join(h.dir, 'background-image')), 'the persisted image is deleted');
      assert.ok(!fs.existsSync(path.join(h.dir, 'background-meta.json')), 'the persisted meta is deleted');
    } finally { h.dispose(); }
  }
}

// ----- hidden Engine route restore -----------------------------------------

function createRouteHarness() {
  const events = [];
  const handlers = {};
  let currentUrl = '';
  let releaseLoad = null;
  const engine = {
    __serapiInjected: false,
    __serapiBridgeReady: false,
    webContents: {
      isDestroyed: () => false,
      getURL: () => currentUrl,
      loadURL: (target) => {
        events.push({ type: 'loadURL', target: String(target) });
        currentUrl = String(target);
        return new Promise((resolve) => {
          releaseLoad = () => { events.push({ type: 'load-resolved' }); releaseLoad = null; resolve(); };
        });
      },
      executeJavaScript: (expr) => {
        events.push({ type: 'execute', url: currentUrl, expr: String(expr) });
        return Promise.resolve({ ok: true, value: { ok: true, rows: [] } });
      },
    },
  };
  const sandbox = {
    console: silentConsole(),
    process: { env: {}, platform: 'win32', pid: 4242 },
    URL, JSON, String, Number, Array, Object, Set, Error, Promise, Buffer,
    setTimeout: () => 0,
    clearTimeout: () => {},
    ipcMain: { handle(name, fn) { handlers[name] = fn; } },
    externalEngine: {},
    ENGINE_API_ALLOWED: new Set(['concordanceReq', 'listRows', 'tmHitsReq', 'tmHitsPoll', 'invalidateHits']),
    EXTERNAL_ENGINE_DEBUG: '',
    engine,
    win: null,
    app: { focus() {} },
    describeLoadError,
    lastEngineDocumentUrl: '',
    engineDocumentRestore: null,
    engineVisible: false,
    autoReturnArmed: false,
    setEngineVisible(visible) {
      events.push({ type: 'setEngineVisible', visible });
      sandbox.engineVisible = visible;
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function showWindow() {', 'function trayIcon() {'),
    context, { filename: 'main.js#window-functions' });
  vm.runInContext(mainSlice('async function invokeEngineApi(name, args) {', "ipcMain.on('i18n:catalog'"),
    context, { filename: 'main.js#engine-api' });
  const hideStart = main.indexOf("ipcMain.handle('engine:hide'");
  assert.ok(hideStart >= 0, 'main.js registers the engine:hide handler');
  vm.runInContext(main.slice(hideStart, main.indexOf('\n', hideStart) + 1),
    context, { filename: 'main.js#engine-hide' });
  return {
    events, handlers, engine, sandbox,
    setUrl: (url) => { currentUrl = String(url); },
    getUrl: () => currentUrl,
    loads: () => events.filter((e) => e.type === 'loadURL').length,
    release: () => { if (releaseLoad) releaseLoad(); },
  };
}

function createAutoReturnHarness() {
  const events = [];
  const handlers = {};
  const timers = new Map();
  let nextTimer = 1;
  let apiResult = { ok: true, value: { ok: true, rows: [{ rowNo: 42 }], total: 100 } };
  const engine = {
    webContents: {
      isDestroyed: () => false,
      executeJavaScript: () => Promise.resolve(apiResult),
    },
  };
  const sandbox = {
    console: silentConsole(),
    process: { env: {}, platform: 'win32', pid: 4242 },
    URL, JSON, String, Number, Array, Object, Set, Error, Promise,
    setTimeout(fn, ms) {
      const id = nextTimer++;
      timers.set(id, { fn, ms: Number(ms) || 0 });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    ipcMain: { handle(name, fn) { handlers[name] = fn; } },
    externalEngine: {},
    ENGINE_API_ALLOWED: new Set(['listRows', 'jumpToRows']),
    EXTERNAL_ENGINE_DEBUG: '',
    engine,
    engineVisible: false,
    autoReturnArmed: true,
    engineAutoClose: true,
    setEngineVisible(visible) {
      sandbox.engineVisible = !!visible;
      events.push({ type: 'visibility', visible: !!visible });
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('async function invokeEngineApi(name, args) {', "ipcMain.on('i18n:catalog'"),
    context, { filename: 'main.js#engine-api' });
  const autoCloseStart = main.indexOf("ipcMain.handle('engine:auto-close'");
  assert.ok(autoCloseStart >= 0, 'main.js registers the engine:auto-close handler');
  vm.runInContext(main.slice(autoCloseStart, main.indexOf('\n', autoCloseStart) + 1),
    context, { filename: 'main.js#engine-auto-close' });
  return {
    events,
    handlers,
    sandbox,
    runTimers(maxMs = 350) {
      let ran = 0;
      for (const [id, timer] of Array.from(timers.entries())) {
        if (timer.ms > maxMs) continue;
        timers.delete(id);
        timer.fn();
        ran += 1;
      }
      return ran;
    },
  };
}

async function testEngineAutoReturn() {
  // E404: E385's remembered-row bootstrap gets its first real rows from
  // jumpToRows instead of listRows. Both entry points must let the default-on
  // auto-close preference return to the workspace after a fresh login.
  {
    const h = createAutoReturnHarness();
    h.sandbox.engineVisible = true;
    const result = await h.handlers['engine:api'](null, 'jumpToRows', [42]);
    assert.equal(result.ok, true, 'the remembered-row jump result reaches the workspace');
    assert.equal(h.events.filter((event) => event.type === 'visibility').length, 0,
      'jumpToRows must not hide Engine before the renderer has received the rows');
    assert.ok(h.runTimers(350) >= 1, 'a successful remembered-row jump schedules the auto-return');
    assert.deepEqual(h.events.filter((event) => event.type === 'visibility').map((event) => event.visible),
      [false], 'engine auto-close on jumpToRows returns to the workspace after a cold-login row open');
  }

  // The ordinary no-remembered-row path still works.
  {
    const h = createAutoReturnHarness();
    h.sandbox.engineVisible = true;
    await h.handlers['engine:api'](null, 'listRows', []);
    h.runTimers(350);
    assert.deepEqual(h.events.filter((event) => event.type === 'visibility').map((event) => event.visible),
      [false], 'listRows still auto-returns when auto-close is enabled');
  }

  // Explicitly disabling auto-close is honored (the IPC preference was
  // previously stored in main but never consulted by the auto-return gate).
  for (const method of ['listRows', 'jumpToRows']) {
    const h = createAutoReturnHarness();
    h.sandbox.engineVisible = true;
    assert.equal(h.handlers['engine:auto-close'](null, false), true);
    await h.handlers['engine:api'](null, method, []);
    h.runTimers(350);
    assert.deepEqual(h.events.filter((event) => event.type === 'visibility'), [],
      `disabling auto-close keeps Engine visible after ${method}`);
    h.sandbox.autoReturnArmed = true;
    assert.equal(h.handlers['engine:auto-close'](null, true), true);
    h.runTimers(350);
    assert.deepEqual(h.events.filter((event) => event.type === 'visibility'), [],
      're-enabling auto-close does not retroactively hide an already viewed Engine');
  }
}

async function testEngineRouteRestore() {
  const docUrl = 'https://memoq.invalid/memoqweb/editor/projects/p1/docs/d1';
  const qaUrl = docUrl + '/qa';

  // Hidden Engine on a QA route: the saved document is loaded first, and the
  // concordance call only runs after that navigation completes.
  {
    const h = createRouteHarness();
    h.setUrl(qaUrl);
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = false;
    const pending = h.handlers['engine:api'](null, 'concordanceReq', []);
    assert.equal(h.loads(), 1, 'a hidden-route concordance request restores the saved document page');
    assert.equal(h.events.some((e) => e.type === 'execute'), false,
      'the concordance request waits for the restored document page');
    h.release();
    const result = await pending;
    assert.equal(result.ok, true);
    const kinds = h.events.map((e) => e.type);
    assert.ok(kinds.indexOf('loadURL') < kinds.indexOf('load-resolved')
      && kinds.indexOf('load-resolved') < kinds.indexOf('execute'),
      'restore navigation resolves before executeJavaScript issues the concordance request');
    const execute = h.events.find((e) => e.type === 'execute');
    assert.equal(execute.url, docUrl, 'concordance runs against the document URL, not the QA route');
    assert.ok(execute.expr.includes('"concordanceReq"'), 'the request really is the concordance API call');
    assert.equal(h.events.find((e) => e.type === 'loadURL').target, docUrl);
  }

  // A visible Engine page is left untouched (no restore navigation).
  {
    const h = createRouteHarness();
    h.setUrl(qaUrl);
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = true;
    const result = await h.handlers['engine:api'](null, 'concordanceReq', []);
    assert.equal(result.ok, true);
    assert.equal(h.loads(), 0, 'a visible Engine route is left alone');
    assert.equal(h.events.find((e) => e.type === 'execute').url, qaUrl);
  }

  // Already on the document page: no redundant restore navigation.
  {
    const h = createRouteHarness();
    h.setUrl(docUrl);
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = false;
    await h.handlers['engine:api'](null, 'concordanceReq', []);
    assert.equal(h.loads(), 0, 'already on the document page: no redundant restore navigation');
    assert.equal(h.events.find((e) => e.type === 'execute').url, docUrl);
  }

  // Nothing to restore (no document visited yet): the request runs as before.
  {
    const h = createRouteHarness();
    h.setUrl(qaUrl);
    h.sandbox.lastEngineDocumentUrl = '';
    h.sandbox.engineVisible = false;
    await h.handlers['engine:api'](null, 'concordanceReq', []);
    assert.equal(h.loads(), 0, 'no saved document means nothing to restore');
    assert.equal(h.events.find((e) => e.type === 'execute').url, qaUrl);
  }

  // Two hidden-route requests share one in-flight restore instead of navigating
  // twice; both wait until the restored page is ready.
  {
    const h = createRouteHarness();
    h.setUrl(qaUrl);
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = false;
    const first = h.handlers['engine:api'](null, 'concordanceReq', []);
    const second = h.handlers['engine:api'](null, 'concordanceReq', []);
    assert.equal(h.loads(), 1, 'a second hidden-route request reuses the in-flight restore');
    assert.equal(h.events.some((e) => e.type === 'execute'), false);
    h.release();
    const [r1, r2] = await Promise.all([first, second]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    const executed = h.events.filter((e) => e.type === 'execute');
    assert.equal(executed.length, 2, 'both concordance requests still run after the restore');
    assert.ok(executed.every((e) => e.url === docUrl));
  }

  // engine:hide restores the document page before switching the view away.
  {
    const h = createRouteHarness();
    h.setUrl(qaUrl);
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = true;
    const hidden = h.handlers['engine:hide']();
    assert.equal(hidden, true);
    assert.deepEqual(h.events.slice(0, 2).map((e) => e.type), ['loadURL', 'setEngineVisible'],
      'hiding the QA route restores the document page before hiding the view');
    assert.equal(h.events[0].target, docUrl);
    assert.equal(h.events[1].visible, false);
    h.release();
    await Promise.resolve();
    await Promise.resolve();
  }
}

// ----- activate / second-instance / showWindow ------------------------------

function createLifecycleHarness(platform) {
  const calls = [];
  const handlers = {};
  let windows = [];
  let currentUrl = '';
  let releaseLoad = null;
  const win = {
    destroyed: false,
    minimized: false,
    visible: false,
    isDestroyed() { return this.destroyed; },
    isMinimized() { return this.minimized; },
    restore() { this.minimized = false; calls.push('restore'); },
    show() { this.visible = true; calls.push('show'); },
    focus() { calls.push('win.focus'); },
  };
  const engine = {
    webContents: {
      isDestroyed: () => false,
      getURL: () => currentUrl,
      loadURL: (target) => {
        currentUrl = String(target);
        calls.push('restore-document');
        return new Promise((resolve) => { releaseLoad = resolve; });
      },
    },
  };
  const sandbox = {
    console: silentConsole(),
    process: { platform, env: { SERAPI_GRACEFUL_QUIT_MS: '0' }, pid: 4242 },
    app: {
      on(name, fn) { handlers[name] = fn; },
      focus(opts) { calls.push('app.focus:' + JSON.stringify(opts)); },
      quit() { calls.push('app.quit'); },
    },
    BrowserWindow: { getAllWindows: () => windows },
    createWindow: () => { calls.push('createWindow'); windows = [win]; },
    win, engine,
    lastEngineDocumentUrl: '',
    engineDocumentRestore: null,
    engineVisible: false,
    autoReturnArmed: false,
    setTimeout: () => 0,
    clearTimeout: () => {},
    URL, JSON, String, Number, Array, Object, Set, Error, Promise,
    setEngineVisible(visible) {
      sandbox.engineVisible = visible;
      calls.push('setEngineVisible:' + visible);
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function showWindow() {', 'function trayIcon() {'),
    context, { filename: 'main.js#window-functions' });
  const activateStart = main.indexOf("app.on('activate'");
  const allClosedStart = main.indexOf("app.on('window-all-closed'", activateStart);
  const willQuitStart = main.indexOf("app.on('will-quit'", activateStart);
  assert.ok(activateStart >= 0 && allClosedStart > activateStart && willQuitStart > allClosedStart,
    'main.js registers the activate/second-instance handlers');
  // The activate handler sits inside the whenReady callback; drop only the
  // callback's closing "});" so the exact handler bodies can run standalone.
  const activateRegion = main.slice(activateStart, allClosedStart).replace(/\n\}\);\s*$/, '\n');
  const lifecycleRegion = activateRegion + '\n' + main.slice(allClosedStart, willQuitStart);
  vm.runInContext(lifecycleRegion, context, { filename: 'main.js#lifecycle' });
  return {
    sandbox, calls, handlers, win,
    setWindows: (list) => { windows = list; },
    setUrl: (url) => { currentUrl = String(url); },
    release: () => { if (releaseLoad) releaseLoad(); },
  };
}

async function testLifecycleHandlers() {
  // macOS reopens a running app through 'activate'; with no window it recreates.
  {
    const h = createLifecycleHarness('darwin');
    h.setWindows([]);
    h.handlers.activate();
    assert.deepEqual(h.calls, ['createWindow'], 'activate with no windows recreates the window');
  }
  // macOS activate with a hidden/minimized window restores, shows and focuses it,
  // and brings the app itself forward.
  {
    const h = createLifecycleHarness('darwin');
    h.setWindows([h.win]);
    h.win.minimized = true;
    h.win.visible = false;
    h.handlers.activate();
    assert.deepEqual(h.calls, ['restore', 'show', 'win.focus', 'app.focus:{"steal":true}'],
      'activate restores the hidden window and focuses the macOS app');
    assert.equal(h.win.visible, true);
  }
  // Non-macOS activate shows the window but never steals app focus.
  {
    const h = createLifecycleHarness('win32');
    h.setWindows([h.win]);
    h.win.minimized = true;
    h.handlers.activate();
    assert.deepEqual(h.calls, ['restore', 'show', 'win.focus'],
      'Windows activate refocuses the window without app.focus');
  }
  // showWindow is a no-op when the window is gone.
  {
    const h = createLifecycleHarness('win32');
    h.setWindows([h.win]);
    h.win.destroyed = true;
    h.sandbox.showWindow();
    assert.deepEqual(h.calls, [], 'showWindow does nothing after the window is destroyed');
  }
  // second-instance focuses the workspace, restores a hidden Engine document,
  // and returns to the workspace view.
  {
    const h = createLifecycleHarness('win32');
    h.setWindows([h.win]);
    const docUrl = 'https://memoq.invalid/memoqweb/editor/projects/p1/docs/d1';
    h.setUrl(docUrl + '/qa');
    h.sandbox.lastEngineDocumentUrl = docUrl;
    h.sandbox.engineVisible = true;
    h.handlers['second-instance']();
    assert.ok(h.calls.includes('show') && h.calls.includes('win.focus'),
      'second-instance shows and focuses the workspace window');
    assert.ok(h.calls.includes('restore-document'),
      'second-instance restores the saved Engine document when the Engine is on another route');
    assert.ok(h.calls.includes('setEngineVisible:false'),
      'second-instance returns to the workspace view');
    assert.ok(h.calls.indexOf('restore-document') < h.calls.indexOf('setEngineVisible:false'),
      'the document restore is requested before Engine is hidden');
    h.release();
    await Promise.resolve();
    await Promise.resolve();
  }
  // second-instance also brings the macOS app forward when the window is hidden.
  {
    const h = createLifecycleHarness('darwin');
    h.setWindows([h.win]);
    h.handlers['second-instance']();
    assert.ok(h.calls.includes('show') && h.calls.includes('win.focus'));
    assert.ok(h.calls.includes('app.focus:{"steal":true}'));
    assert.ok(h.calls.includes('setEngineVisible:false'));
  }
}

// ----- did-fail-load guards --------------------------------------------------

function createDidFailHarness() {
  const events = [];
  const visibility = [];
  const errors = [];
  const listeners = {};
  const sandbox = {
    console: { log() {}, warn() {}, info() {}, debug() {}, error: (...args) => errors.push(args) },
    process: { env: {}, platform: 'win32' },
    describeLoadError,
    sendWorkspaceEvent: (payload) => events.push(payload),
    setEngineVisible: (visible) => visibility.push(visible),
    engineLastLoadOk: true,
    engine: { webContents: { on(name, fn) { listeners[name] = fn; } } },
  };
  const context = vm.createContext(sandbox);
  const start = main.indexOf("engine.webContents.on('did-fail-load'");
  const end = main.indexOf("engine.webContents.on('dom-ready'", start);
  assert.ok(start >= 0 && end > start, 'main.js registers the did-fail-load handler');
  vm.runInContext(main.slice(start, end), context, { filename: 'main.js#did-fail-load' });
  return { didFail: listeners['did-fail-load'], events, visibility, errors, sandbox };
}

function testDidFailLoadGuards() {
  const h = createDidFailHarness();
  assert.equal(typeof h.didFail, 'function', 'the Engine did-fail-load handler is registered');

  // Subframe failures (SSO widgets) must not tear down the Engine view.
  h.didFail(null, -105, 'ERR_NAME_NOT_RESOLVED', 'https://sso.invalid/frame', false);
  assert.equal(h.events.length, 0, 'subframe failures do not surface as Engine navigation failures');
  assert.equal(h.visibility.length, 0, 'subframe failures do not hide the Engine view');
  assert.equal(h.sandbox.engineLastLoadOk, true, 'subframe failures do not mark the main document as failed');

  // ERR_ABORTED is a superseded navigation (redirect/refresh), not a failure.
  h.didFail(null, -3, 'ERR_ABORTED', 'https://memoq.invalid/', true);
  assert.equal(h.events.length, 0, 'ERR_ABORTED is not surfaced as a failure');
  assert.equal(h.visibility.length, 0, 'ERR_ABORTED does not hide the Engine view');
  assert.equal(h.sandbox.engineLastLoadOk, true);

  // A real main-frame failure is reported with a localized reason and returns
  // the user to the welcome screen.
  h.didFail(null, -105, 'ERR_NAME_NOT_RESOLVED', 'https://memoq.invalid/', true);
  assert.equal(h.sandbox.engineLastLoadOk, false);
  assert.equal(h.events.length, 1);
  assert.equal(h.events[0].type, 'engine-nav-failed');
  assert.equal(h.events[0].data.code, -105);
  assert.equal(h.events[0].data.desc, 'ERR_NAME_NOT_RESOLVED');
  assert.match(h.events[0].data.message, /域名解析失败/, 'the failure carries the localized reason');
  assert.deepEqual(h.visibility, [false], 'a failed main-frame navigation returns to the welcome screen');
  assert.equal(h.errors.length, 1, 'the failure is still logged for diagnosis');

  // Unknown error codes keep the raw Chromium description.
  h.didFail(null, -9999, 'WEIRD', 'https://memoq.invalid/', true);
  assert.equal(h.events.length, 2);
  assert.ok(h.events[1].data.message.includes('WEIRD'));
}

// ----- tray icon selection ----------------------------------------------------

function trayImage(name, empty = false) {
  return {
    name,
    representations: [],
    isEmpty: () => empty,
    toPNG: () => Buffer.from('synthetic-png:' + name),
    addRepresentation(representation) { this.representations.push(representation); },
  };
}

function runTrayIconSlice(platform, images) {
  const created = [];
  const sandbox = {
    process: { platform },
    path,
    __dirname: root,
    nativeImage: {
      createFromPath(file) {
        const name = path.basename(file);
        assert.ok(fs.existsSync(file), 'tray asset must exist on disk: ' + name);
        created.push(name);
        return images[name] || trayImage(name);
      },
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function trayIcon() {', 'let trayTimer = null;'),
    context, { filename: 'main.js#tray-icon' });
  return { image: vm.runInContext('trayIcon()', context), created };
}

function testTrayIconSelection() {
  // Windows and non-macOS platforms keep the coloured 32px tile.
  for (const platform of ['win32', 'linux']) {
    const result = runTrayIconSlice(platform, {});
    assert.equal(result.image.name, 'icon-32.png', `${platform} uses the coloured 32px app tile`);
    assert.deepEqual(result.created, ['icon-32.png']);
    assert.equal(result.image.representations.length, 0);
  }
  // macOS prefers the template image so the glyph follows the menu bar colour.
  {
    const template = trayImage('trayTemplate.png');
    const result = runTrayIconSlice('darwin', { 'trayTemplate.png': template });
    assert.equal(result.image, template, 'macOS uses the template image when it is available');
    assert.deepEqual(result.created, ['trayTemplate.png'], 'the coloured fallback is not even loaded');
  }
  // An empty template falls back to the coloured mark with the @2x representation.
  {
    const low = trayImage('tray-mac-22.png');
    const hi = trayImage('tray-mac-44.png');
    const result = runTrayIconSlice('darwin', {
      'trayTemplate.png': trayImage('trayTemplate.png', true),
      'tray-mac-22.png': low,
      'tray-mac-44.png': hi,
    });
    assert.equal(result.image, low, 'macOS falls back to the coloured mark when the template is empty');
    assert.deepEqual(result.created,
      ['trayTemplate.png', 'tray-mac-22.png', 'tray-mac-44.png'],
      'the fallback loads the 1x mark and its 2x companion');
    assert.equal(low.representations.length, 1, 'the fallback adds one Retina representation');
    assert.equal(low.representations[0].scaleFactor, 2);
    assert.deepEqual(low.representations[0].buffer, Buffer.from('synthetic-png:tray-mac-44.png'));
  }
  // An empty @2x image adds no representation.
  {
    const low = trayImage('tray-mac-22.png');
    const result = runTrayIconSlice('darwin', {
      'trayTemplate.png': trayImage('trayTemplate.png', true),
      'tray-mac-22.png': low,
      'tray-mac-44.png': trayImage('tray-mac-44.png', true),
    });
    assert.equal(result.image, low);
    assert.equal(low.representations.length, 0, 'no Retina rep is added when the @2x image is empty');
  }
}

// ----- profile marker / migration + legacy cookie cleanup ---------------------

function profileMigrationCase({ markerText = null, isolated = false, chromiumMajor = 150, files = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-profile-main-'));
  const markerPath = path.join(dir, 'profile-version.json');
  if (markerText !== null) fs.writeFileSync(markerPath, markerText, 'utf8');
  for (const name of files) fs.writeFileSync(path.join(dir, name), 'synthetic');
  const sandbox = {
    console: silentConsole(),
    process: { platform: 'win32', env: {}, versions: { chrome: '150.0.0.0', electron: '45.0.0' }, pid: 4242 },
    fs, path,
    PROFILE_MARKER: markerPath,
    CHROMIUM_MAJOR: chromiumMajor,
    ISOLATED_PROFILE: isolated,
    USER_DATA_PATH: dir,
    sessionDataDir: dir,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(
    mainSlice('function readProfileMarker() {', 'function writeProfileMarker() {')
      + '\n; globalThis.__profileOut = { marker: readProfileMarker(), migration: PROFILE_MIGRATION, preexisting: PREEXISTING_PROFILE };',
    context, { filename: 'main.js#profile-marker' });
  const out = vm.runInContext('__profileOut', context);
  return {
    marker: out.marker,
    migration: out.migration,
    preexisting: out.preexisting,
    dispose() { fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

function testProfileMarkerMigration() {
  // Marker read + Chromium-major migration decision.
  {
    const c = profileMigrationCase({ markerText: JSON.stringify({ chromiumMajor: 100 }) });
    try {
      assert.equal(c.migration, 'Chromium 100 -> 150',
        'a marker from another Chromium major schedules one login-state migration');
      assert.equal(c.marker.chromiumMajor, 100);
    } finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: JSON.stringify({ chromiumMajor: 150 }) });
    try { assert.equal(c.migration, '', 'the same Chromium major does not clear login state'); }
    finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: null });
    try {
      assert.equal(c.migration, '', 'a missing marker never wipes an existing login');
      assert.equal(c.marker, null);
    } finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: '\uFEFF' + JSON.stringify({ chromiumMajor: 100 }) });
    try {
      assert.equal(c.marker.chromiumMajor, 100, 'a BOM-prefixed marker is still parsed');
      assert.equal(c.migration, 'Chromium 100 -> 150');
    } finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: JSON.stringify({ chromiumMajor: 100 }), isolated: true });
    try { assert.equal(c.migration, '', 'the isolated clean-room login test never migrates'); }
    finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: JSON.stringify({}) });
    try { assert.equal(c.migration, '', 'a marker without a major is not treated as a mismatch'); }
    finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: null, files: ['Local State'] });
    try { assert.equal(c.preexisting, true, 'a legacy Chromium store is recognised as a preexisting profile'); }
    finally { c.dispose(); }
  }
  {
    const c = profileMigrationCase({ markerText: null });
    try { assert.equal(c.preexisting, false, 'a fresh profile is not reported as preexisting'); }
    finally { c.dispose(); }
  }

  // The marker path prefers the writable session dir and falls back to userData.
  {
    const userData = path.join(os.tmpdir(), 'serapi-profile-path-user');
    const sessionDir = path.join(os.tmpdir(), 'serapi-profile-path-session');
    const line = mainSlice('const PROFILE_MARKER = ', '\n');
    for (const [configuredSessionDir, label] of [[sessionDir, 'session directory'], ['', 'userData fallback']]) {
      const context = vm.createContext({ path, sessionDataDir: configuredSessionDir, USER_DATA_PATH: userData });
      vm.runInContext(line + '\n; globalThis.__marker = PROFILE_MARKER;', context,
        { filename: 'main.js#profile-marker-path' });
      assert.equal(vm.runInContext('__marker', context),
        path.join(configuredSessionDir || userData, 'profile-version.json'),
        'the profile marker lives in the ' + label);
    }
  }

  // writeProfileMarker records the current Chromium/Electron majors.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-profile-write-'));
    try {
      const markerPath = path.join(dir, 'nested', 'profile-version.json');
      const sandbox = {
        console: silentConsole(),
        process: { versions: { chrome: '150.0.0.0', electron: '45.0.0' }, platform: 'win32', env: {} },
        fs, path,
        PROFILE_MARKER: markerPath,
        CHROMIUM_MAJOR: 150,
      };
      const context = vm.createContext(sandbox);
      vm.runInContext(mainSlice('function writeProfileMarker() {', 'const remoteDebugPort ='),
        context, { filename: 'main.js#write-profile-marker' });
      vm.runInContext('writeProfileMarker()', context);
      const written = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
      assert.equal(written.chromiumMajor, 150, 'the marker records the Chromium major');
      assert.equal(written.chromium, '150.0.0.0');
      assert.equal(written.electron, '45.0.0');
      assert.ok(!Number.isNaN(Date.parse(written.updated)), 'the marker records an ISO timestamp');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }

  // Startup refreshes the marker when missing, mismatched, or just migrated,
  // and never during an isolated clean-room run.
  {
    const whenReadyAt = main.indexOf('app.whenReady()');
    const blockStart = main.indexOf('if (!ISOLATED_PROFILE) {', whenReadyAt);
    const blockEnd = main.indexOf('  startSidecar();', blockStart);
    assert.ok(blockStart > whenReadyAt && blockEnd > blockStart,
      'whenReady has the profile-marker refresh block');
    const markerBlock = main.slice(blockStart, blockEnd);
    for (const [label, marker, migration, isolated, expectedWrites] of [
      ['matching marker', { chromiumMajor: 150 }, '', false, 0],
      ['missing marker', null, '', false, 1],
      ['mismatched marker', { chromiumMajor: 100 }, 'Chromium 100 -> 150', false, 1],
      ['isolated run', { chromiumMajor: 100 }, 'Chromium 100 -> 150', true, 0],
      ['post-migration marker', { chromiumMajor: 150 }, 'Chromium 100 -> 150', false, 1],
    ]) {
      let writes = 0;
      const context = vm.createContext({
        ISOLATED_PROFILE: isolated,
        PROFILE_MIGRATION: migration,
        CHROMIUM_MAJOR: 150,
        readProfileMarker: () => marker,
        writeProfileMarker: () => { writes += 1; },
      });
      vm.runInContext(markerBlock, context, { filename: 'main.js#when-ready-profile-marker' });
      assert.equal(writes, expectedWrites, label + ': profile-marker write decision');
    }
  }

  // A migrated profile opens the workspace on the connect screen (welcome=1);
  // a normal profile loads the workspace without that query.
  {
    const entryStart = main.indexOf('const loadWorkspaceEntry = () => {');
    const entryEnd = main.indexOf('  if (app.isPackaged) {', entryStart);
    assert.ok(entryStart >= 0 && entryEnd > entryStart, 'main.js has the workspace entry loader');
    for (const [label, migration, expected] of [
      ['migrated profile', 'Chromium 100 -> 150', ['/synthetic/index.html', { query: { welcome: '1' } }]],
      ['normal profile', '', ['/synthetic/index.html', null]],
    ]) {
      const calls = [];
      const context = vm.createContext({
        process: { env: {} },
        PROFILE_MIGRATION: migration,
        WORKSPACE_ENTRY: '/synthetic/index.html',
        workspace: { webContents: { loadFile: (...args) => { calls.push(args); } } },
      });
      vm.runInContext(main.slice(entryStart, entryEnd) + '\nloadWorkspaceEntry();', context,
        { filename: 'main.js#workspace-entry' });
      assert.equal(calls.length, 1, label + ': the workspace entry is loaded once');
      assert.equal(JSON.stringify(calls[0]), JSON.stringify(expected),
        label + ': workspace entry arguments');
    }
  }
}

function createCookieHarness(platform = 'win32') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-cookie-main-'));
  const paths = {
    userData: path.join(dir, 'userData'),
    documents: path.join(dir, 'documents'),
    home: path.join(dir, 'home'),
    tmp: path.join(dir, 'tmp'),
    exe: path.join(dir, 'exe', 'Serapi.exe'),
    session: path.join(dir, 'session'),
  };
  for (const target of [paths.userData, paths.documents, path.join(paths.documents, 'Serapi'),
    path.join(paths.home, '.serapi'), paths.tmp, path.dirname(paths.exe), paths.session]) {
    fs.mkdirSync(target, { recursive: true });
  }
  const events = [];
  const reg = [];
  const fsx = {
    unlinkSync: (target) => {
      events.push({ type: 'unlink', target: String(target) });
      try { fs.unlinkSync(target); } catch (_) {}
    },
    existsSync: (target) => fs.existsSync(target),
    readFileSync: (...args) => fs.readFileSync(...args),
    writeFileSync: (...args) => {
      events.push({ type: 'write', target: String(args[0]) });
      return fs.writeFileSync(...args);
    },
  };
  const profile = {
    async clearStorageData(opts) { events.push({ type: 'clearStorageData', opts }); },
    async clearCache() { events.push({ type: 'clearCache' }); },
    cookies: {
      async flushStore() { events.push({ type: 'flushStore' }); },
      async get() { throw new Error('native cookies must not be read during snapshot cleanup'); },
      async set() { throw new Error('native cookies must not be written during snapshot cleanup'); },
    },
  };
  const sandbox = {
    console: silentConsole(),
    process: { platform, env: {}, pid: 4242, execPath: paths.exe },
    fs: fsx,
    path,
    os: { homedir: () => paths.home, tmpdir: () => paths.tmp },
    app: { getPath: (name) => paths[name] },
    sessionDataDir: paths.session,
    require: (id) => {
      if (id === 'node:child_process') {
        return { execFile: (...args) => { reg.push(args); } };
      }
      return require(id);
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(
    mainSlice('function legacyCookieSnapshotCandidates() {', '// memoQ hands out its login as session cookies')
      + '\n; globalThis.__cookieOut = { candidates: () => [...cookieSnapshotCandidates(), ...legacyCookieSnapshotCandidates()] };',
    context, { filename: 'main.js#cookie-cleanup' });
  return {
    dir, paths, events, reg, profile, sandbox,
    clearStaleLoginState: sandbox.clearStaleLoginState,
    removeCookieSnapshots: sandbox.removeCookieSnapshots,
    candidates: sandbox.__cookieOut.candidates,
    dispose() { fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

async function testLegacyCookieCleanup() {
  // Every known legacy snapshot location (plus the session dir) is deleted, and
  // nothing else; no cookie file is written.
  {
    const h = createCookieHarness('win32');
    try {
      const candidates = h.candidates();
      assert.equal(candidates.length, 6, 'one session snapshot plus five legacy snapshot locations are checked');
      for (const expected of [
        path.join(h.paths.userData, 'cookies.json'),
        path.join(h.paths.documents, 'Serapi', 'cookies.json'),
        path.join(h.paths.home, '.serapi', 'cookies.json'),
        path.join(path.dirname(h.paths.exe), 'serapi-cookies.json'),
        path.join(h.paths.tmp, 'serapi-cookies.json'),
        path.join(h.paths.session, 'cookies.json'),
      ]) {
        assert.ok(candidates.includes(expected), 'cookie snapshot candidate: ' + expected);
      }
      for (const candidate of candidates) fs.writeFileSync(candidate, 'synthetic');
      const unrelated = path.join(h.paths.userData, 'cookies-backup.json');
      fs.writeFileSync(unrelated, 'synthetic');
      h.removeCookieSnapshots();
      for (const candidate of candidates) {
        assert.ok(!fs.existsSync(candidate), 'legacy cookie snapshot deleted: ' + path.basename(candidate));
      }
      assert.ok(fs.existsSync(unrelated), 'only known cookie snapshot files are deleted');
      assert.equal(h.reg.length, 1, 'the Windows registry snapshot is removed once');
      assert.equal(h.reg[0][0], 'reg');
      assert.deepEqual(h.reg[0][1].slice(0, 1), ['delete']);
      assert.equal(h.reg[0][1][1], 'HKCU\\Software\\Serapi',
        'the legacy cookie snapshot is removed from the real HKCU\\Software\\Serapi key');
      assert.deepEqual(h.reg[0][1].slice(2), ['/v', 'CookieSnapshot', '/f']);
      assert.match(h.reg[0][1][1], /^HKCU.*Serapi$/);
      assert.equal(h.reg[0][2].windowsHide, true);
      assert.equal(h.events.filter((e) => e.type === 'write').length, 0,
        'snapshot cleanup never writes a cookie file');
    } finally { h.dispose(); }
  }
  // POSIX does not probe the exe-local Windows snapshot or touch the registry.
  {
    const h = createCookieHarness('linux');
    try {
      const candidates = h.candidates();
      assert.equal(candidates.length, 5, 'POSIX does not probe the exe-local Windows snapshot');
      for (const candidate of candidates) fs.writeFileSync(candidate, 'synthetic');
      h.removeCookieSnapshots();
      for (const candidate of candidates) assert.ok(!fs.existsSync(candidate));
      assert.equal(h.reg.length, 0, 'the registry snapshot is only removed on Windows');
    } finally { h.dispose(); }
  }
  // A migrating profile clears only login storage, then cache, then snapshots,
  // then flushes native cookies; localStorage (UI preferences) is never cleared.
  {
    const h = createCookieHarness('win32');
    try {
      for (const candidate of h.candidates()) fs.writeFileSync(candidate, 'synthetic');
      await h.clearStaleLoginState(h.profile, 'Chromium 100 -> 150');
      assert.deepEqual(h.events.map((e) => e.type),
        ['clearStorageData', 'clearCache', ...Array(6).fill('unlink'), 'flushStore'],
        'migration clears login storage, cache and snapshots, then flushes native cookies');
      const storages = [...h.events[0].opts.storages].sort();
      assert.deepEqual(storages, ['cachestorage', 'cookies', 'serviceworkers'],
        'only login state is cleared on a Chromium major change');
      assert.ok(!h.events[0].opts.storages.includes('localstorage'),
        'UI preferences in localStorage survive a profile migration');
      assert.equal(h.reg.length, 1);
    } finally { h.dispose(); }
  }
  // A failing clearStorageData still clears cache/snapshots and flushes.
  {
    const h = createCookieHarness('win32');
    try {
      h.profile.clearStorageData = async () => {
        h.events.push({ type: 'clearStorageData' });
        throw new Error('denied');
      };
      for (const candidate of h.candidates()) fs.writeFileSync(candidate, 'synthetic');
      await h.clearStaleLoginState(h.profile, 'Chromium 100 -> 150');
      const kinds = h.events.map((e) => e.type);
      assert.ok(kinds.includes('clearCache') && kinds.includes('flushStore'),
        'a failed storage clear still clears the cache, removes snapshots and flushes');
      assert.equal(h.events.filter((e) => e.type === 'unlink').length, 6);
    } finally { h.dispose(); }
  }
}

function createLoginPageCookieHarness() {
  const logs = [];
  const errors = [];
  const sandbox = {
    console: {
      log: (...args) => logs.push(args.join(' ')),
      error: (...args) => errors.push(args.join(' ')),
      warn() {}, info() {}, debug() {},
    },
    URL, WeakSet, String, Promise, Object,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('const loginCookieResetViews = new WeakSet();', 'function attachNetLog(profile, target) {'),
    context, { filename: 'main.js#login-page-cookies' });
  return {
    logs, errors, sandbox,
    isMemoqLoginUrl: sandbox.isMemoqLoginUrl,
    clearStaleLoginCookiesOnView: sandbox.clearStaleLoginCookiesOnView,
  };
}

function loginPageView(cookies) {
  const calls = [];
  const removed = [];
  const view = {
    webContents: {
      isDestroyed: () => false,
      session: {
        cookies: {
          get: async (opts) => { calls.push(['get', opts]); return cookies; },
          remove: async (url, name) => { removed.push([url, name]); calls.push(['remove', url, name]); },
          flushStore: async () => { calls.push(['flush']); },
        },
      },
      loadURL: (url) => { calls.push(['loadURL', url]); return Promise.resolve(); },
    },
  };
  return { view, calls, removed };
}

async function testStaleLoginPageCookies() {
  const h = createLoginPageCookieHarness();

  // The cleanup is limited to the memoQ login URL.
  assert.equal(h.isMemoqLoginUrl('https://memoq.invalid/memoqweb/login?return=1'), true);
  assert.equal(h.isMemoqLoginUrl('https://memoq.invalid/memoqweb/login'), true);
  assert.equal(h.isMemoqLoginUrl('https://memoq.invalid/memoqweb/editor/projects/p/docs/d'), false);
  assert.equal(h.isMemoqLoginUrl('not a url'), false);

  // Non-login routes never touch cookies.
  {
    const { view, calls } = loginPageView([]);
    await h.clearStaleLoginCookiesOnView(view, 'https://memoq.invalid/memoqweb/editor/projects/p/docs/d');
    assert.deepEqual(calls, [], 'a non-login Engine route leaves cookies alone');
  }

  // A login page drops stale native memoQ cookies once, flushes and reloads.
  {
    const { view, calls, removed } = loginPageView([
      { name: 'X-CSRF-TOKEN', domain: '.memoqworld.com', path: '/' },
      { name: 'session', domain: 'memoqworld.com', path: '/memoqweb' },
      { name: 'other', domain: 'other.invalid', path: '/' },
    ]);
    const loginUrl = 'https://memoq.invalid/memoqweb/login?return=1';
    await h.clearStaleLoginCookiesOnView(view, loginUrl);
    assert.deepEqual(calls[0], ['get', { url: 'https://memoq.invalid' }],
      'only cookies for the login origin are inspected');
    assert.deepEqual(removed, [
      ['https://memoq.invalid/', 'X-CSRF-TOKEN'],
      ['https://memoq.invalid/memoqweb', 'session'],
    ], 'only stale memoQ-world cookies are removed, each at its origin+path');
    assert.ok(calls.some((c) => c[0] === 'flush'), 'cookies are flushed after removal');
    assert.ok(calls.some((c) => c[0] === 'loadURL' && c[1] === loginUrl),
      'the login page is reloaded after clearing stale cookies');
    assert.ok(h.logs.some((line) => line.includes('stale memoQ login cookies cleared: 2')),
      'the cleanup is observable in the log');
    const before = calls.length;
    await h.clearStaleLoginCookiesOnView(view, loginUrl);
    assert.equal(calls.length, before, 'a view is cleaned up only once');
  }

  // No memoQ cookies -> no removal and no reload.
  {
    const { view, calls } = loginPageView([{ name: 'other', domain: 'other.invalid', path: '/' }]);
    await h.clearStaleLoginCookiesOnView(view, 'https://memoq.invalid/memoqweb/login');
    assert.ok(!calls.some((c) => c[0] === 'remove'), 'unrelated cookies are never removed');
    assert.ok(!calls.some((c) => c[0] === 'loadURL'), 'the page is not reloaded when nothing was removed');
  }
}

// SERAPI_NET_LOG defaults to request metadata only (P2-11). Response bodies are
// opt-in (SERAPI_NET_LOG_BODY=1) and then structurally redacted (P2-02): hosts,
// query values, project/document names, GUIDs and long hex ids never survive;
// readable names and short ids are masked by path position.
async function testEngineBodyLogRedaction() {
  const { redactRequestUrl, redactResponseBody, redactSourceUrl } = require('../log-redact');
  const guid = '11111111-2222-3333-4444-555555555555';
  const docGuid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const hexId = '0123456789abcdef0123456789abcdef';
  const requestUrl = `https://memoq.invalid/memoqweb/editor/projects/secret-project/docs/secret-doc?token=secret-token`;
  const body = JSON.stringify({
    error: 'bad request',
    request: `https://memoq.invalid/memoqweb/editor/projects/secret-project/docs/secret-doc?token=secret-token`,
    related: `https://memoq.invalid/admin/projects/${guid}?tab=1`,
    documentId: guid,
    hash: hexId,
    account: 'alice@example.test',
    content: 'SYNTHETIC_BODY_TEXT_MARKER',
  });

  function bodyLogHarness(bodyEnabled) {
    const lines = [];
    const sandbox = {
      console: silentConsole(),
      URL, JSON, String, RegExp, Object, Promise, Error, Buffer,
      process: { env: bodyEnabled ? { SERAPI_NET_LOG_BODY: '1' } : {} },
      fs: { appendFileSync: (_target, line) => lines.push(String(line)) },
      redactRequestUrl, redactResponseBody, redactSourceUrl,
    };
    const context = vm.createContext(sandbox);
    vm.runInContext(mainSlice('function attachEngineBodyLog(webContents, target) {', 'function engineOriginOf(raw) {'),
      context, { filename: 'main.js#net-log-body' });
    let debugMessage = null;
    let attachCalls = 0;
    const webContents = {
      debugger: {
        attach() { attachCalls += 1; },
        detach() {},
        on(_event, cb) { debugMessage = cb; },
        sendCommand(command, params) {
          if (command === 'Network.getResponseBody') {
            if (params && params.requestId === 'r2') {
              return Promise.resolve({ base64Encoded: true, body: Buffer.from(body, 'utf8').toString('base64') });
            }
            return Promise.resolve({ body });
          }
          return Promise.resolve();
        },
      },
      once() {},
    };
    sandbox.attachEngineBodyLog(webContents, 'synthetic-net.log');
    return {
      lines, sandbox, webContents,
      attachCalls: () => attachCalls,
      hasListener: () => typeof debugMessage === 'function',
      fire: (id, status) => debugMessage(null, 'Network.responseReceived', { requestId: id, response: { status, url: requestUrl } }),
      finish: (id) => debugMessage(null, 'Network.loadingFinished', { requestId: id }),
    };
  }

  // Default: no response body, no CDP debugger attach. Account/project/content
  // markers in the synthetic body must never reach the log file.
  {
    const h = bodyLogHarness(false);
    assert.equal(h.attachCalls(), 0, 'by default no CDP debugger is attached for body logging');
    assert.equal(h.hasListener(), false, 'no response-body listener exists by default');
    assert.deepEqual(h.lines, [], 'the default net log contains no #BODY lines and no body markers');
    const joined = h.lines.join('\n');
    for (const marker of ['alice@example.test', 'secret-project', 'secret-doc', 'SYNTHETIC_BODY_TEXT_MARKER']) {
      assert.ok(!joined.includes(marker), `default net log never contains ${marker}`);
    }
  }

  // Opt-in: structurally redacted body is logged; the free-text caveat remains.
  {
    const h = bodyLogHarness(true);
    assert.equal(h.attachCalls(), 1, 'SERAPI_NET_LOG_BODY=1 attaches the passive debugger');
    assert.equal(h.hasListener(), true, 'the opt-in debugger message listener is attached');
    h.fire('r1', 400);
    h.finish('r1');
    await new Promise((resolve) => setTimeout(resolve, 0));

    const bodyLine = h.lines.find((line) => line.startsWith('#BODY '));
    assert.ok(bodyLine, 'the opt-in 4xx body is logged');
    assert.match(bodyLine, /^#BODY 400 https:\/\/<host>\/memoqweb\/editor\/projects\/<project>\/docs\/<doc>\?<query> /,
      'the request URL keeps only its structural redacted shape');
    assert.ok(!bodyLine.includes('memoq.invalid'), 'the real host never enters the log');
    assert.ok(!bodyLine.includes('secret-token'), 'query values in the body are removed');
    assert.ok(!bodyLine.includes('secret-project') && !bodyLine.includes('secret-doc'),
      'readable project/document names echoed in the body are masked');
    assert.ok(!bodyLine.includes(guid), 'document GUIDs echoed in the body are masked');
    assert.ok(!bodyLine.includes(hexId), 'long hex ids echoed in the body are masked');
    assert.ok(bodyLine.includes('<project>') && bodyLine.includes('<doc>'), 'structural placeholders are written');
    assert.ok(bodyLine.includes('<guid>'), 'GUID placeholders are written for standalone ids');
    assert.ok(bodyLine.includes('<id>'), 'id placeholders are written');
    assert.ok(bodyLine.includes('https://<host>/admin/projects/<project>?<query>'),
      'absolute URLs embedded in the body are structurally redacted');
    assert.ok(bodyLine.includes('bad request'), 'non-identifying diagnostic text remains usable');
    assert.ok(bodyLine.length < 700, 'the body stays truncated');

    // CDP may return the body base64-encoded. Decode before redacting; otherwise
    // the raw encoded request URL/identifiers would be written untouched.
    h.fire('r2', 500);
    h.finish('r2');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const encodedLine = h.lines.find((line) => line.startsWith('#BODY 500 '));
    assert.ok(encodedLine, 'the base64 body is decoded and logged');
    assert.ok(!encodedLine.includes('memoq.invalid'), 'a base64 body does not leak the host');
    assert.ok(!encodedLine.includes(guid) && !encodedLine.includes('secret-project'),
      'a base64 body does not leak identifiers/names');
    assert.ok(!encodedLine.includes('secret-token'), 'a base64 body does not leak query values');
    assert.ok(encodedLine.includes('<project>') && encodedLine.includes('<doc>'),
      'identifiers in a base64 body are replaced with structural placeholders');
  }
}

async function runHostBehavior() {
  await testUpdateDownloadIntegrity();
  await testUpdateDownloadTargets();
  await testUpdateDownloadTrustBinding();
  await testUpdateFeedAndCache();
  await testUpdateDialog();
  testBackgroundPersistence();
  await testEngineRouteRestore();
  await testEngineAutoReturn();
  await testLifecycleHandlers();
  testDidFailLoadGuards();
  testTrayIconSelection();
  testProfileMarkerMigration();
  await testLegacyCookieCleanup();
  await testStaleLoginPageCookies();
  await testEngineBodyLogRedaction();
}

runHostBehavior().then(() => {
  // Temporary diagnostic trace was removed for privacy: no env gate, no IPC,
  // no renderer writer, no bridge event route.
  assert.ok(!main.includes('SERAPI_TRACE'), 'host has no temporary trace env gate');
  assert.ok(!main.includes("ipcMain.handle('trace:"), 'host has no trace IPC handlers');
  assert.ok(!preload.includes('trace:'), 'preload exposes no trace IPC');
  assert.ok(!workspaceJs.includes('traceEvent'), 'workspace has no trace writer');
  assert.ok(!bridge.includes("'trace'"), 'bridge has no trace event route');
  console.log('HOST_CONTRACT: PASS');
}, (err) => {
  console.error(err);
  process.exitCode = 1;
});
