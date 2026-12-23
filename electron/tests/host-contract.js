// Static host-contract guard. Does not start Electron.
// Run: node tests/host-contract.test.js
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

const pkg = JSON.parse(read('package.json'));
const main = read('main.js');
const preload = read('preload.js');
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
// macOS reopens a running app through 'activate' (the OS forbids a real second
// instance), so a hidden window must be shown there, not just re-created.
// Bodies are sliced per handler: a loose regex would match the neighbouring
// 'second-instance' showWindow() and pass even when 'activate' only recreates.
const handlerBody = (name) => {
  const after = main.split(`app.on('${name}'`)[1] || '';
  return after.split("app.on('")[0];
};
const activateBody = handlerBody('activate');
assert.ok(activateBody.length > 0, "main registers an 'activate' handler");
assert.match(activateBody, /showWindow\(\)/,
  "'activate' shows the hidden window again on macOS reopen");
assert.match(handlerBody('second-instance'), /showWorkspace\(\)/,
  "'second-instance' keeps the baseline behaviour: focus and return to the workspace");
const showWindowBody = main.split('function showWindow()')[1].split('\nfunction ')[0];
assert.match(showWindowBody, /app\.focus\(\{ steal: true \}\)/,
  'showWindow brings the macOS app forward');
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
assert.ok(!/workspace\.normalize_context/.test(workspaceJs),
  'workspace does not pass preview source text through context normalization');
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
assert.ok(fs.existsSync(path.join(root, 'assets', 'icon-32.png')), 'tray icon exists');
// macOS status item is a template image so the glyph follows the menu bar
// colour and stays legible in dark mode; the coloured mark is the fallback.
assert.ok(fs.existsSync(path.join(root, 'assets', 'trayTemplate.png')), 'macOS tray template (1x) exists');
assert.ok(fs.existsSync(path.join(root, 'assets', 'trayTemplate@2x.png')), 'macOS tray template (2x) exists');
assert.ok(fs.existsSync(path.join(root, 'assets', 'tray-mac-22.png')), 'macOS tray icon (1x) exists');
assert.ok(fs.existsSync(path.join(root, 'assets', 'tray-mac-44.png')), 'macOS tray icon (2x) exists');
const trayIconBody = (main.split('function trayIcon()')[1] || '').split('\nfunction ')[0];
assert.ok(trayIconBody.length > 0, 'main has a trayIcon() helper');
assert.match(trayIconBody, /platform !== 'darwin'/, 'windows keeps the original tray artwork');
assert.match(trayIconBody, /trayTemplate\.png/,
  'darwin prefers the template image so the glyph follows the menu bar colour');
assert.match(trayIconBody, /tray-mac-22\.png/, 'darwin keeps the coloured mark as a fallback');
assert.match(trayIconBody, /scaleFactor: 2/, 'darwin tray fallback ships a Retina representation');
assert.match(preload, /onEngineEvent/, 'preload exposes Engine event forwarding');
assert.match(main, /engine:event/, 'main forwards Engine events to the workspace');
assert.match(workspaceJs, /tmHitsPoll/, 'TM/TB polling is wired through engine API');
assert.match(main, /engine:lint/, 'main exposes engine:lint IPC');

// A navigation failure has to be visible: the Engine pane used to fail silently.
// Subframe failures (SSO widgets) and ERR_ABORTED (redirect/refresh) must stay
// out of this path or the view would be torn down mid-login.
const didFailBody = (main.split("engine.webContents.on('did-fail-load'")[1] || '').split('\n  });')[0];
assert.ok(didFailBody.length > 0, 'main handles Engine navigation failures');
assert.match(didFailBody, /isMainFrame === false/, 'subframe failures do not tear down the Engine view');
assert.match(didFailBody, /Number\(code\) === -3/, 'ERR_ABORTED (redirect/refresh) is not a failure');
assert.match(didFailBody, /engine-nav-failed/, 'main forwards a nav-failure event to the workspace');
assert.match(didFailBody, /setEngineVisible\(false\)/, 'a failed navigation returns to the welcome screen');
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
assert.match(main, /<host>/, 'the net log masks the server host');
assert.match(main, /onErrorOccurred/, 'the net log records failed requests, not only completed ones');
// Clean-room login test: a stale Chromium profile can make memoQ answer 400 on
// the login POST, so the diagnostic run must be able to ignore the old snapshot.
assert.match(main, /SERAPI_ISOLATED_PROFILE/, 'a clean-room login test remains available');
assert.match(main, /function clearStaleLoginCookiesOnView/, 'a login page drops stale native memoQ cookies before POST');
assert.match(main, /isMemoqLoginUrl/, 'stale-cookie cleanup is limited to the memoQ login page');
assert.match(main, /stale memoQ login cookies cleared/, 'stale-cookie cleanup is observable in logs');
assert.match(main, /function removeCookieSnapshots/, 'the host has one startup cleanup for legacy cookie snapshots');
assert.match(main, /removeCookieSnapshots\(\);/, 'startup removes old cookie snapshots');
assert.ok(!/restoreSessionCookies/.test(main), 'no JSON cookie snapshot is restored');
assert.ok(!/scheduleCookieSave/.test(main), 'no JSON cookie snapshot is written');
assert.ok(!/DURABLE_SESSION_STORE/.test(main), 'native Chromium cookies are the only source of truth');
// A profile written by an older Chromium major poisons memoQ login (400), so the
// host drops the login jar once per major change, and never the UI preferences.
assert.match(main, /profile-version\.json/, 'the host records which Chromium wrote the profile');
assert.match(main, /clearStorageData\(\{ storages: \['cookies', 'cachestorage', 'serviceworkers'\] \}\)/,
  'a Chromium major change clears login state only');
assert.ok(!/storages:\s*\[[^\]]*localstorage/.test(main),
  'UI preferences in localStorage survive a profile migration');
assert.match(main, /path\.join\(sessionDataDir \|\| USER_DATA_PATH, 'profile-version\.json'\)/, 'the profile marker lives in the writable session directory');
assert.ok(!/first run with an existing profile/.test(main), 'an unmarked legacy profile is preserved instead of wiping its login on the first marker run');
assert.match(main, /if \(!marker\) return '';/, 'missing marker does not trigger a login reset');
assert.ok(main.indexOf('PROFILE_MIGRATION') < main.indexOf('removeCookieSnapshots();'),
  'profile migration runs before legacy cookie snapshots are cleaned');
assert.match(main, /if \(PROFILE_MIGRATION\) query\.welcome = '1'/,
  'a migrated profile opens on the connect screen instead of a silent empty workspace');

const { describeLoadError } = require(path.join(root, 'engine-errors.js'));
assert.match(describeLoadError(-105, 'ERR_NAME_NOT_RESOLVED'), /域名解析失败/, 'DNS failures are explained');
assert.match(describeLoadError(-102, 'ERR_CONNECTION_REFUSED'), /拒绝连接/, 'refused connections are explained');
assert.match(describeLoadError(-202, 'ERR_CERT_AUTHORITY_INVALID'), /证书不受信任/, 'certificate failures are explained');
assert.match(describeLoadError(-379, 'ERR_HTTP_RESPONSE_CODE_FAILURE'), /错误状态码/, 'HTTP failures are explained');
assert.ok(describeLoadError(-9999, 'WEIRD').includes('WEIRD'), 'unknown codes keep the raw description');

console.log('HOST_CONTRACT: PASS');

// Temporary diagnostic trace was removed for privacy: no env gate, no IPC,
// no renderer writer, no bridge event route.
assert.ok(!main.includes('SERAPI_TRACE'), 'host has no temporary trace env gate');
assert.ok(!main.includes("ipcMain.handle('trace:"), 'host has no trace IPC handlers');
assert.ok(!preload.includes('trace:'), 'preload exposes no trace IPC');
assert.ok(!workspaceJs.includes('traceEvent'), 'workspace has no trace writer');
assert.ok(!bridge.includes("'trace'"), 'bridge has no trace event route');
