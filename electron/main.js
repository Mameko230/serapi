// Serapi Electron host — migration skeleton (step 1).
// Two WebContentsViews: local workspace UI + memoQ engine page.
// The engine View is only attached when requested; later steps load the real
// memoQ URL and inject the existing bridge.

const { app, BrowserWindow, BrowserView, ipcMain, session, Tray, Menu, nativeImage, globalShortcut, dialog, shell, nativeTheme, net: electronNet } = require('electron');
function installSafeConsole() {
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = console[level] ? console[level].bind(console) : () => {};
    console[level] = (...args) => {
      try { original(...args); } catch (_) {}
    };
  }
  try { process.stdout.on('error', () => {}); } catch (_) {}
  try { process.stderr.on('error', () => {}); } catch (_) {}
}
installSafeConsole();
if (process.platform === 'win32') {
  try { app.setAppUserModelId('com.serapi.app'); } catch (_) {}
}
const { jsLiteral } = require('./bridge-esm');
const externalEngine = require('./external-engine');
const netTrust = require('./net-trust');
const { describeLoadError } = require('./engine-errors');
const sessionCookies = require('./session-cookies');
const { SidecarClient } = require('./sidecar-client');
const {
  getUserDataPath,
  getFallbackLockPath,
  getPackagedSidecarPath,
  resolveDevelopmentPython,
  isExecutablePath,
} = require('./platform-paths');
const { shouldDisableHardwareAcceleration } = require('./gpu-policy');
const ENGINE_API = require('./engine-api-allowlist.json').methods;
const EXTERNAL_ENGINE_DEBUG = String(process.env.SERAPI_EXTERNAL_ENGINE_DEBUG || '').trim();
// Passive network log for the Engine session. Off unless an explicit path is
// given: it exists to answer "which request made memoQ say 服务器不可用" without
// asking the user to drive DevTools. Hosts are masked and tokens redacted.
const NET_LOG_PATH = String(process.env.SERAPI_NET_LOG || '').trim();
// Clean-room login test: a fresh Chromium profile must not be re-poisoned by the
// saved cookie snapshot, and the run must not overwrite the real snapshot.
const ISOLATED_PROFILE = process.env.SERAPI_ISOLATED_PROFILE === '1';
const { buildPayload } = require('./i18n');
const { normalize: normalizeError } = require('./error-codes');
const { redactRequestUrl, redactResponseBody, redactSourceUrl } = require('./log-redact');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const https = require('node:https');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

// Lightweight, opt-in performance diagnostics. No document text, URLs or GUIDs
// are logged: only durations, counts, process CPU/memory and long-task numbers.
const PERF_ENABLED = process.env.SERAPI_PERF === '1';
const PERF_LOG_PATH = String(process.env.SERAPI_PERF_LOG || '').trim()
  || path.join(os.tmpdir(), 'serapi-perf.log');

// perf:log accepts only the exact numeric/boolean protocol the workspace perf
// aggregator produces. Unknown keys and every string value are dropped, so a
// compromised/future caller cannot write document text or URLs into the log.
const PERF_NAME_RE = /^[A-Za-z][A-Za-z0-9_.:-]{0,47}$/;
const PERF_META_KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,31}$/;
function perfFiniteNumber(value, min = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min) return null;
  return Math.min(Number.MAX_SAFE_INTEGER, value);
}
function sanitizePerfBucket(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const bucket = {};
  for (const key of ['count', 'avg', 'max', 'slow']) {
    const value = perfFiniteNumber(raw[key]);
    if (value !== null) bucket[key] = value;
  }
  if (raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta)) {
    const meta = {};
    let keys = 0;
    for (const key of Object.keys(raw.meta)) {
      if (keys >= 20) break;
      if (!PERF_META_KEY_RE.test(key)) continue;
      const value = raw.meta[key];
      if (typeof value === 'boolean') { meta[key] = value; keys += 1; continue; }
      if (typeof value === 'number' && Number.isFinite(value)) {
        meta[key] = Math.max(-Number.MAX_SAFE_INTEGER, Math.min(Number.MAX_SAFE_INTEGER, value));
        keys += 1;
      }
    }
    if (keys) bucket.meta = meta;
  }
  return bucket;
}
function sanitizePerfPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const clean = {};
  if (typeof payload.hidden === 'boolean') clean.hidden = payload.hidden;
  if (typeof payload.focused === 'boolean') clean.focused = payload.focused;
  const at = perfFiniteNumber(payload.at);
  if (at !== null) clean.at = at;
  if (payload.buckets && typeof payload.buckets === 'object' && !Array.isArray(payload.buckets)) {
    const buckets = {};
    let count = 0;
    for (const name of Object.keys(payload.buckets)) {
      if (count >= 64) break;
      if (!PERF_NAME_RE.test(name)) continue;
      const bucket = sanitizePerfBucket(payload.buckets[name]);
      if (!bucket) continue;
      buckets[name] = bucket;
      count += 1;
    }
    if (count) clean.buckets = buckets;
  }
  for (const key of ['longTasks', 'longFrames']) {
    const list = payload[key];
    if (!Array.isArray(list)) continue;
    const out = [];
    for (const entry of list.slice(0, 50)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const start = perfFiniteNumber(entry.start);
      const ms = perfFiniteNumber(entry.ms);
      if (start === null || ms === null) continue;
      out.push({ start, ms });
    }
    if (out.length) clean[key] = out;
  }
  return clean;
}

let perfWriteWarned = false;
function perfWrite(payload) {
  if (!PERF_ENABLED) return;
  try {
    const line = JSON.stringify({ at: new Date().toISOString(), ...payload });
    fs.appendFileSync(PERF_LOG_PATH, line + '\n', 'utf8');
  } catch (err) {
    if (perfWriteWarned) return;
    perfWriteWarned = true;
    console.error('[serapi] perf log write failed:', err && err.code, PERF_LOG_PATH);
  }
}

if (PERF_ENABLED) {
  try {
    fs.mkdirSync(path.dirname(PERF_LOG_PATH), { recursive: true });
    fs.writeFileSync(PERF_LOG_PATH, '');
    console.log('[serapi] perf log:', PERF_LOG_PATH);
  } catch (err) {
    console.error('[serapi] perf log init failed:', err && err.code, PERF_LOG_PATH);
  }
}

// Renderer-visible sidecar failures carry {code, params, detail} so the workspace
// can map them to electron.error.<code> and fall back to the generic entry.
function errorPayload(input) {
  const info = normalizeError(input);
  return { code: info.code || 'sidecar-error', params: info.params, detail: info.detail };
}

// Keep the Chromium profile in the platform's user-data area. Windows uses
// LocalAppData; macOS/Linux use Electron's normal per-user application-data path.
const USER_DATA_PATH = getUserDataPath({
  platform: process.platform,
  env: process.env,
  appDataPath: app.getPath('appData'),
  appDir: __dirname,
  // dev 默认独立配置目录与安装版并存（Chromium profile 锁按 userData 互斥）；
  // SERAPI_DEV_SHARED_PROFILE=1 可强制 dev 共用安装版配置。
  devProfile: !app.isPackaged && process.env.SERAPI_DEV_SHARED_PROFILE !== '1',
});
app.setPath('userData', USER_DATA_PATH);
// Chromium's own cookie/network store must live in a writable directory. On
// Windows the LocalAppData profile is ACL-denied on this machine, while the
// install/exe directory is writable and survives in-place upgrades. macOS must
// not use the exe directory: process.execPath sits inside Serapi.app, so writing
// there breaks the bundle signature and loses the session on upgrade. Keep an
// env override for testing; otherwise probe the platform directory.
function isWritableDir(candidate) {
  try {
    fs.mkdirSync(candidate, { recursive: true });
    const probe = path.join(candidate, '.write-probe');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch (_) { return false; }
}

function chooseSessionDataDir() {
  const override = String(process.env.SERAPI_SESSION_DIR || '').trim();
  if (override) {
    const resolved = path.resolve(override);
    return isWritableDir(resolved) ? resolved : '';
  }
  // Never put the Chromium profile under process.execPath: on Windows dev that
  // is node_modules/electron/dist, so builds copied SerapiSession into the
  // package and failed on locked Cookies-journal files. Prefer the real user
  // profile first, then app-data/Documents fallbacks; exe-local is only a last
  // resort for portable builds.
  const candidates = process.platform === 'win32'
    ? [
      path.join(USER_DATA_PATH, 'session'),
      path.join(String(process.env.APPDATA || ''), 'Serapi', 'session'),
      path.join(os.homedir(), 'Documents', 'Serapi', 'session'),
      path.join(path.dirname(process.execPath), 'SerapiSession'),
    ]
    : [path.join(USER_DATA_PATH, 'session')];
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (isWritableDir(candidate)) return candidate;
  }
  return '';
}
const sessionDataDir = chooseSessionDataDir();
if (sessionDataDir) {
  try { app.setPath('sessionData', sessionDataDir); } catch (_) {}
}
// The Chromium profile is an artifact too. Opening a profile written by an older
// Chromium major is what turned memoQ login into a permanent "服务器不可用": the
// page sent an antiforgery cookie the server no longer recognised and every
// login POST came back 400. Remember which Chromium wrote the profile and drop
// ONLY the login state when the major changes; UI preferences live in
// localStorage and must survive.
// On this Windows host LocalAppData is ACL-denied, so the marker used to
// fail silently and every start looked like a stale profile -> login wiped.
// Put it with the writable Chromium session store instead.
const PROFILE_MARKER = path.join(sessionDataDir || USER_DATA_PATH, 'profile-version.json');
const CHROMIUM_MAJOR = parseInt(String(process.versions.chrome || '0'), 10) || 0;

function readProfileMarker() {
  try {
    // Strip a UTF-8 BOM: editors and PowerShell write it, JSON.parse rejects it.
    const text = fs.readFileSync(PROFILE_MARKER, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(text);
  } catch (_) { return null; }
}

// Computed before this process creates any Chromium store, so "preexisting"
// really means "left behind by an earlier build".
const PREEXISTING_PROFILE = (() => {
  const dirs = [USER_DATA_PATH, sessionDataDir].filter(Boolean);
  const names = ['Local State', 'Network', 'Partitions'];
  try {
    return dirs.some((dir) => names.some((name) => fs.existsSync(path.join(dir, name))));
  } catch (_) { return false; }
})();

const PROFILE_MIGRATION = (() => {
  if (ISOLATED_PROFILE) return '';
  const marker = readProfileMarker();
  // No marker: this may be a profile from a build before markers existed, or a
  // fresh user-reset profile. Never wipe a working login just because the
  // marker is missing; write one and preserve the session.
  if (!marker) return '';
  const major = Number(marker.chromiumMajor || 0);
  if (major && major !== CHROMIUM_MAJOR) return `Chromium ${major} -> ${CHROMIUM_MAJOR}`;
  return '';
})();

function writeProfileMarker() {
  try {
    fs.mkdirSync(path.dirname(PROFILE_MARKER), { recursive: true });
    fs.writeFileSync(PROFILE_MARKER, JSON.stringify({
      chromiumMajor: CHROMIUM_MAJOR,
      chromium: String(process.versions.chrome || ''),
      electron: String(process.versions.electron || ''),
      updated: new Date().toISOString(),
    }, null, 1), 'utf8');
  } catch (err) {
    console.error('[serapi] profile marker write failed:', err && err.message);
  }
}

const remoteDebugPort = String(process.env.SERAPI_REMOTE_DEBUG || '').trim();
// Diagnostics only: packaged builds never open a CDP endpoint. When enabled in
// an unpacked/dev run, allow only loopback origins (never the old `*`).
if (!app.isPackaged && /^\d+$/.test(remoteDebugPort)) {
  app.commandLine.appendSwitch('remote-debugging-port', remoteDebugPort);
  app.commandLine.appendSwitch('remote-allow-origins',
    `http://127.0.0.1:${remoteDebugPort},http://localhost:${remoteDebugPort}`);
}
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('disable-features', 'NetworkServiceSandbox,CalculateNativeWinOcclusion');
}
// E382 / ADR-0029: follow Electron's GPU default on Windows (hardware
// acceleration when available). Only an explicit opt-out may force software
// rendering: SERAPI_DISABLE_HW_ACCEL=1 or the standard --disable-gpu switch.
if (shouldDisableHardwareAcceleration(process.env, process.argv)) {
  app.disableHardwareAcceleration();
}

let win = null;
let workspace = null;
let engine = null;
let tabStrip = null;
const engineTabs = [];
let activeTabId = '';
let engineTabSeq = 0;
let engineVisible = false;
let lastEngineDocumentUrl = '';
let engineDocumentRestore = null;
let autoReturnArmed = true;
let engineAutoClose = true;
let engineInjected = false;
let bridgeBundle = null;
let lastEngineEvent = null;
let engineBridgeReady = false;
let engineLastLoadOk = false;
let engineViewStale = false;
let sidecar = null;
let sidecarReady = false;
let tray = null;
let isQuitting = false;
let cookieFlushDone = false;
// 开发（未打包）默认双实例：译者常需安装版同时干活，dev 不再抢单实例锁。
// 安装版行为不变；仍可用 SERAPI_DISABLE_SINGLE_INSTANCE=0 强制 dev 单实例。
const SINGLE_INSTANCE_DISABLED = process.env.SERAPI_DISABLE_SINGLE_INSTANCE === '1'
  || (process.env.SERAPI_DISABLE_SINGLE_INSTANCE !== '0' && !app.isPackaged);
const FALLBACK_LOCK = getFallbackLockPath(USER_DATA_PATH);
let fallbackLocked = false;

function acquireFallbackLock() {
  try {
    fs.mkdirSync(path.dirname(FALLBACK_LOCK), { recursive: true });
    fs.writeFileSync(FALLBACK_LOCK, String(process.pid), { encoding: 'utf8', flag: 'wx' });
    fallbackLocked = true;
    return true;
  } catch (err) {
    if (err && err.code === 'EEXIST') {
      try {
        const pid = Number(String(fs.readFileSync(FALLBACK_LOCK, 'utf8')).trim());
        if (pid && pid !== process.pid) {
          process.kill(pid, 0);
          return false;
        }
      } catch (_) {}
      try { fs.unlinkSync(FALLBACK_LOCK); } catch (_) {}
      try {
        fs.writeFileSync(FALLBACK_LOCK, String(process.pid), { encoding: 'utf8', flag: 'wx' });
        fallbackLocked = true;
        return true;
      } catch (_) {}
    }
    return false;
  }
}

let gotSingleInstanceLock = SINGLE_INSTANCE_DISABLED ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock && !SINGLE_INSTANCE_DISABLED) {
  // Some Windows profiles deny Chromium's singleton lock file. The named-pipe
  // fallback below is the authoritative election on this machine.
  gotSingleInstanceLock = acquireFallbackLock();
  if (gotSingleInstanceLock) console.log('[serapi] single-instance: fallback PID lock');
  else console.log('[serapi] single-instance: falling back to named-pipe election');
}
if (!gotSingleInstanceLock && !SINGLE_INSTANCE_DISABLED
    && process.env.SERAPI_STRICT_SINGLE_INSTANCE === '1') app.quit();

// The named-pipe election is a Windows-only fallback: some Windows profiles deny
// Chromium's singleton lock file, and a Windows named pipe vanishes with the
// process. POSIX has no equivalent guarantee: a unix socket file survives a
// crash, so the next launch would see EADDRINUSE, fail to connect, and quit as if
// another instance were running. macOS enforces single instance in the OS anyway
// (a relaunch only fires 'activate'), so keep this Windows-only.
const INSTANCE_PIPE = process.platform === 'win32'
  ? '\\\\.\\pipe\\serapi-single-instance'
  : '';
let instancePipeServer = null;

function acquireInstancePipe() {
  return new Promise((resolve) => {
    const pipe = INSTANCE_PIPE;
    const server = net.createServer((socket) => {
      socket.on('data', (chunk) => {
        if (String(chunk || '').trim() === 'show') showWorkspace();
      });
      socket.on('error', () => {});
    });
    let settled = false;
    const finish = (primary) => {
      if (settled) return;
      settled = true;
      if (!primary) { try { server.close(); } catch (_) {} }
      resolve(primary);
    };
    server.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        const client = net.connect(pipe, () => {
          try { client.write('show'); } catch (_) {}
          try { client.end(); } catch (_) {}
          finish(false);
        });
        client.on('error', () => finish(false));
        setTimeout(() => finish(false), 700);
        return;
      }
      // A broken pipe namespace must not prevent the app from starting.
      finish(true);
    });
    server.listen(pipe, () => { instancePipeServer = server; finish(true); });
  });
}

const PRELOAD = path.join(__dirname, 'preload.js');
const TABSTRIP_PRELOAD = path.join(__dirname, 'tabstrip-preload.js');
const TABSTRIP_ENTRY = path.join(__dirname, 'tabstrip', 'index.html');
const CAPTION_HEIGHT = 36;
const TABSTRIP_HEIGHT = CAPTION_HEIGHT;
const WORKSPACE_ENTRY = path.join(__dirname, 'workspace', 'index.html');
const ENGINE_FIXTURE = path.join(__dirname, 'engine', 'fixture.html');
const ENGINE_FIXTURE_API = path.join(__dirname, 'engine', 'fixture-api.html');
const APP_DIR = app.isPackaged ? path.join(process.resourcesPath, 'bridge') : path.join(__dirname, '..', 'bridge');
const ENGINE_URL = String(process.env.SERAPI_ENGINE_URL || '').trim();
const ENGINE_FIXTURE_MODE = process.env.SERAPI_ENGINE_FIXTURE === '1';
const ENGINE_FIXTURE_API_MODE = process.env.SERAPI_ENGINE_FIXTURE_API === '1';
const ENGINE_SHOW_ON_START = process.env.SERAPI_ENGINE_SHOW === '1';
const ENGINE_API_ALLOWED = new Set(ENGINE_API);
const USER_DATA_DIR = process.env.SERAPI_DATA_DIR
  ? path.resolve(process.env.SERAPI_DATA_DIR)
  : path.join(os.homedir(), '.serapi');
const UPDATE_CACHE_PATH = path.join(USER_DATA_DIR, 'update-cache.json');
const UPDATE_CACHE_TTL_MS = 15 * 60 * 1000;
let releaseApiMeta = null;
const LEGACY_USER_DATA_DIR = path.join(os.homedir(), '.memodesk');
const USER_DATA_MIGRATION_MARKER = '.migrated-from-memodesk';
const USER_DATA_MIGRATION_FILES = [
  'app.json', 'drafts.json', 'ui.json', 'ui_state.json', 'tag_rules.json',
  'qa_rules.json', 'bg.png', 'bg.jpg', 'bg.jpeg', 'update.json',
];

function copyMissingTree(from, to) {
  if (!fs.existsSync(from)) return;
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) copyMissingTree(path.join(from, name), path.join(to, name));
    return;
  }
  if (stat.isFile() && !fs.existsSync(to)) fs.copyFileSync(from, to);
}

function migrateLegacyUserData() {
  if (process.env.SERAPI_CONFIG_PATH) return;
  try {
    if (!fs.existsSync(LEGACY_USER_DATA_DIR)) return;
    fs.mkdirSync(USER_DATA_DIR, { recursive: true });
    const marker = path.join(USER_DATA_DIR, USER_DATA_MIGRATION_MARKER);
    const firstRun = !fs.existsSync(marker);
    if (firstRun) {
      for (const name of USER_DATA_MIGRATION_FILES) {
        const from = path.join(LEGACY_USER_DATA_DIR, name);
        const to = path.join(USER_DATA_DIR, name);
        if (fs.existsSync(from) && fs.statSync(from).isFile() && !fs.existsSync(to)) {
          fs.copyFileSync(from, to);
        }
      }
      fs.writeFileSync(
        marker,
        JSON.stringify({ from: LEGACY_USER_DATA_DIR, migratedAt: new Date().toISOString() }, null, 1),
        'utf8',
      );
    }
    // Older builds could create .serapi/assets before migrating .memodesk and
    // then skip the legacy assets directory as a whole. Repair only the personal
    // dictionary once, without overwriting anything already in the new folder.
    const legacyAssets = path.join(LEGACY_USER_DATA_DIR, 'assets');
    const nextAssets = path.join(USER_DATA_DIR, 'assets');
    const personalMarker = path.join(nextAssets, '.personal-migration-v2');
    if (fs.existsSync(legacyAssets) && !fs.existsSync(personalMarker)) {
      for (const name of ['personal.json', 'personal']) {
        copyMissingTree(path.join(legacyAssets, name), path.join(nextAssets, name));
      }
      fs.mkdirSync(nextAssets, { recursive: true });
      fs.writeFileSync(personalMarker, new Date().toISOString(), 'utf8');
    }
    if (firstRun) copyMissingTree(legacyAssets, nextAssets);
  } catch (err) {
    console.error('[serapi] user data migration failed:', String((err && err.message) || err).slice(0, 160));
  }
}

migrateLegacyUserData();
const CONFIG_PATH = process.env.SERAPI_CONFIG_PATH
  || path.join(USER_DATA_DIR, 'app.json');

function readAppConfig() {
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch (_) { return {}; }
}

function writeAppConfig(config) {
  const dir = path.dirname(CONFIG_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(config, null, 1), 'utf8');
  try {
    fs.renameSync(tmp, CONFIG_PATH);
  } catch (_) {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 1), 'utf8');
    try { fs.unlinkSync(tmp); } catch (_) {}
  }
}

function publicAppConfig(config) {
  return {
    memoq_url: config.memoq_url || '',
    server_history: config.server_history || [],
    server_names: config.server_names || {},
    outer_theme: config.outer_theme || 'paper',
    editor_theme: config.editor_theme || 'follow',
    tag_palette: config.tag_palette || 'follow',
    editor_font_size: config.editor_font_size || 16,
    editor_line_style: config.editor_line_style || 'zebra',
    tag_display: config.tag_display || 'long',
  };
}

// QtWebEngine answers certificate errors with a native prompt; Electron denies
// them unless the host does. Deny by default and accept only an origin the user
// listed in `trusted_origins`; log origin plus issuer/subject on every decision.
function installNetworkTrust(profile) {
  app.on('certificate-error', (event, contents, url, error, certificate, callback) => {
    event.preventDefault();
    if (!contents || contents.session !== profile) {
      if (process.env.SERAPI_DEBUG === '1') {
        console.log('[serapi] net: certificate-error ignored for a non-engine session');
      }
      callback(false);
      return;
    }
    const trusted = netTrust.isTrustedOrigin(readAppConfig().trusted_origins, url);
    const label = netTrust.certLabel(certificate);
    const originTag = netTrust.originTag(url);
    const subjectTag = netTrust.textTag(label.subject);
    console.warn('[serapi] net: certificate-error', JSON.stringify({
      origin: originTag, originTag, error: String(error || ''), trusted,
      issuer: label.issuer, subject: subjectTag, subjectTag,
    }));
    callback(trusted);
  });
}

let i18nCache = new Map();
function getI18nPayload(namespace) {
  if (!i18nCache.has(namespace)) {
    try {
      i18nCache.set(namespace, buildPayload(namespace));
    } catch (err) {
      console.error('[serapi] i18n load failed:', err && err.message);
      i18nCache.set(namespace, {
        source: 'zh-CN', fallback: 'zh-CN', locale: 'zh-CN',
        namespace, messages: {},
      });
    }
  }
  return i18nCache.get(namespace);
}

function viewBounds() {
  const [width, height] = win.getContentSize();
  return { x: 0, y: 0, width, height };
}

function resizeViews() {
  if (!win || win.isDestroyed()) return;
  const bounds = viewBounds();
  if (workspace) workspace.setBounds(bounds);
  if (tabStrip) tabStrip.setBounds(engineVisible ? tabStripBounds() : { x: -10000, y: -10000, width: 1, height: 1 });
  if (engine) engine.setBounds(engineVisible ? engineAreaBounds() : { x: -10000, y: -10000, width: 1, height: 1 });
}

function activeEngineTab() {
  return engineTabs.find((tab) => tab.id === activeTabId) || null;
}

function tabPayload() {
  return {
    active: activeTabId,
    tabs: engineTabs.map((tab) => ({ id: tab.id, title: tab.title || 'memoQ', url: tab.url || '' })),
  };
}

function broadcastTabs() {
  if (!tabStrip || tabStrip.webContents.isDestroyed()) return;
  try { tabStrip.webContents.send('tabs:updated', tabPayload()); } catch (_) {}
}

function addEngineTab(url, title, activate) {
  engineTabSeq += 1;
  const tab = { id: 'tab-' + engineTabSeq, url: String(url || ''), title: String(title || 'memoQ') };
  engineTabs.push(tab);
  if (activate !== false) activeTabId = tab.id;
  broadcastTabs();
  return tab;
}

function detachEngineView(view) {
  if (!view || !win || win.isDestroyed()) return;
  try { view.setBounds({ x: -10000, y: -10000, width: 1, height: 1 }); } catch (_) {}
  try { win.removeBrowserView(view); } catch (_) {}
}

function attachEngineView(view) {
  if (!view || !win || win.isDestroyed() || !engineVisible) return;
  try { win.addBrowserView(view); } catch (_) {}
  try { view.setBounds(engineAreaBounds()); view.webContents.focus(); } catch (_) {}
}

function switchEngineView(view) {
  if (!view || view === engine) return;
  detachEngineView(engine);
  engine = view;
  engineInjected = !!view.__serapiInjected;
  engineBridgeReady = !!view.__serapiBridgeReady;
  engineLastLoadOk = !!view.__serapiLoadOk;
  attachEngineView(engine);
  resizeViews();
}

function createExtraEngineView(tab) {
  const view = new BrowserView({
    webPreferences: {
      preload: path.join(__dirname, 'engine-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: 'persist:serapi',
    },
  });
  tab.view = view;
  view.__serapiTabId = tab.id;
  if (NET_LOG_PATH) attachEngineBodyLog(view.webContents, path.resolve(NET_LOG_PATH));
  const startUrl = String(tab.url || ENGINE_URL || '');
  if (startUrl) view.webContents.loadURL(startUrl).catch(() => {});
  else view.webContents.loadFile(ENGINE_FIXTURE_API_MODE ? ENGINE_FIXTURE_API : (ENGINE_FIXTURE_MODE ? ENGINE_FIXTURE : path.join(__dirname, 'engine', 'blank.html')));
  view.webContents.on('did-finish-load', () => { view.__serapiLoadOk = true; if (view === engine) { engineLastLoadOk = true; maybeFinishSmoke(); } });
  view.webContents.on('did-fail-load', (_e, code, desc, _url, isMainFrame) => {
    if (isMainFrame === false || Number(code) === -3) return;
    view.__serapiLoadOk = false;
    if (view !== engine) return;
    engineLastLoadOk = false;
    const message = describeLoadError(code, desc);
    console.error('[serapi] engine load failed:', code, String(desc || '').slice(0, 80));
    sendWorkspaceEvent({ type: 'engine-nav-failed', data: { code: Number(code), desc: String(desc || '').slice(0, 120), message } });
    setEngineVisible(false);
  });
  view.webContents.on('dom-ready', () => { if (view === engine) injectBridge(view); });
  view.webContents.on('did-start-navigation', () => {
    view.__serapiInjected = false; view.__serapiBridgeReady = false;
    if (view === engine) { engineInjected = false; engineBridgeReady = false; }
  });
  view.webContents.on('page-title-updated', (_event, title) => {
    if (!title) return;
    tab.title = String(title).slice(0, 80);
    if (view === engine) broadcastTabs();
  });
  view.webContents.on('did-navigate', (_event, url) => {
    if (/^https?:/.test(String(url || ''))) { tab.url = String(url); if (view === engine) broadcastTabs(); }
    clearStaleLoginCookiesOnView(view, url).catch(() => {});
  });
  view.webContents.setWindowOpenHandler((details) => {
    try {
      const target = new URL(String(details.url || ''));
      const current = new URL(view.webContents.getURL());
      if (!['http:', 'https:'].includes(target.protocol)) return { action: 'deny' };
      const sameSite = target.host === current.host || target.host.endsWith('.' + current.host);
      if (sameSite) { view.webContents.loadURL(target.toString()); return { action: 'deny' }; }
      return { action: 'allow', overrideBrowserWindowOptions: { parent: win, width: 560, height: 760, minWidth: 380, minHeight: 480, autoHideMenuBar: true, title: 'memoQ 登录', webPreferences: { preload: '', partition: 'persist:serapi', contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    } catch (_) {}
    return { action: 'deny' };
  });
  view.webContents.on('before-input-event', (event, input) => {
    if (view !== engine || input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    if (key === 'escape') { event.preventDefault(); restoreEngineDocument(); setEngineVisible(false); return; }
    if (!input.control) return;
    if (key === 'tab') {
      event.preventDefault();
      cycleEngineTab(input.shift ? -1 : 1);
      return;
    }
    if (key === 't' && !input.shift) {
      event.preventDefault();
      const next = addEngineTab(view.webContents.getURL(), 'memoQ', false);
      activateEngineTab(next.id);
      return;
    }
    if (key === 'w' && !input.shift) { event.preventDefault(); closeEngineTab(activeTabId); return; }
    if (key === 'w' && input.shift) { event.preventDefault(); restoreEngineDocument(); setEngineVisible(false); }
  });
  return view;
}

function activateEngineTab(id) {
  const tab = engineTabs.find((item) => item.id === id);
  if (!tab) return false;
  activeTabId = tab.id;
  let view = tab.view && !tab.view.webContents.isDestroyed() ? tab.view : null;
  if (!view) view = createExtraEngineView(tab);
  switchEngineView(view);
  if (!view.__serapiInjected && shouldInject(view.webContents.getURL())) injectBridge(view).catch(() => {});
  broadcastTabs();
  return true;
}

function cycleEngineTab(delta) {
  if (engineTabs.length < 2) return;
  const index = Math.max(0, engineTabs.findIndex((tab) => tab.id === activeTabId));
  const next = engineTabs[(index + delta + engineTabs.length) % engineTabs.length];
  if (next) activateEngineTab(next.id);
}

function closeEngineTab(id) {
  const index = engineTabs.findIndex((item) => item.id === id);
  if (index < 0) return false;
  if (engineTabs.length <= 1) return false;
  const closing = engineTabs[index];
  const wasActive = activeTabId === id;
  engineTabs.splice(index, 1);
  if (closing.view && !closing.view.webContents.isDestroyed()) {
    if (closing.view === engine) detachEngineView(engine);
    try { closing.view.webContents.destroy(); } catch (_) {}
  }
  if (wasActive) {
    const next = engineTabs[Math.max(0, index - 1)] || engineTabs[0];
    if (next) activateEngineTab(next.id);
  }
  broadcastTabs();
  return true;
}

function createTabStrip() {
  tabStrip = new BrowserView({
    webPreferences: {
      preload: TABSTRIP_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: 'persist:serapi',
    },
  });
  tabStrip.setBackgroundColor('#f3f1eb');
  tabStrip.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '');
    if (key === 'Escape' || (input.control && input.shift && key.toLowerCase() === 'w')) {
      event.preventDefault();
      restoreEngineDocument();
      setEngineVisible(false);
    }
  });
  tabStrip.webContents.on('did-finish-load', () => broadcastTabs());
  tabStrip.webContents.loadFile(TABSTRIP_ENTRY);
}

function tabStripBounds() {
  const [width] = win.getContentSize();
  return { x: 0, y: 0, width, height: TABSTRIP_HEIGHT };
}

function engineAreaBounds() {
  const bounds = viewBounds();
  if (!engineVisible) return bounds;
  return { x: 0, y: TABSTRIP_HEIGHT, width: bounds.width, height: Math.max(1, bounds.height - TABSTRIP_HEIGHT) };
}

// The workspace is a local file:// page holding the full serapiHost preload.
// It must never navigate to another document (remote page, local HTML drop,
// redirect): a foreign page would inherit the preload and its IPC authority.
// Only the exact workspace entry (same file path, any query/hash) is allowed.
function isWorkspaceEntryUrl(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    if (parsed.protocol !== 'file:' || parsed.host) return false;
    const actual = decodeURIComponent(parsed.pathname).replace(/^\/([A-Za-z]:)/, '$1');
    const expected = path.resolve(WORKSPACE_ENTRY);
    const normalize = (value) => {
      const text = String(value || '').replace(/\\/g, '/');
      return process.platform === 'win32' ? text.toLowerCase() : text;
    };
    return normalize(actual) === normalize(expected);
  } catch (_) { return false; }
}

function installWorkspaceGuards(webContents) {
  if (!webContents) return;
  const blockForeign = (event, url) => {
    if (isWorkspaceEntryUrl(url)) return;
    try { event.preventDefault(); } catch (_) {}
    if (process.env.SERAPI_DEBUG === '1') console.warn('[serapi] workspace navigation blocked');
  };
  webContents.on('will-navigate', blockForeign);
  webContents.on('will-redirect', blockForeign);
  if (typeof webContents.setWindowOpenHandler === 'function') {
    webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  }
}

function createViews() {
  workspace = new BrowserView({
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      navigateOnDragDrop: false,
      partition: 'persist:serapi',
    },
  });
  installWorkspaceGuards(workspace.webContents);
  if (process.env.SERAPI_DEBUG === '1') {
    workspace.webContents.on('console-message', (_event, level, message, line, source) => {
      console.log('[workspace console]', level, redactResponseBody(String(message || '')).slice(0, 300), line || '', redactSourceUrl(source));
    });
  }
  const loadWorkspaceEntry = () => {
    const query = {};
    if (process.env.SERAPI_WORKSPACE_ONLY === '1') query.workspace = '1';
    // After a profile migration the stored login is gone; open on the connect
    // screen instead of a workspace that silently says "未连接".
    if (PROFILE_MIGRATION) query.welcome = '1';
    return workspace.webContents.loadFile(WORKSPACE_ENTRY,
      Object.keys(query).length ? { query } : undefined);
  };
  if (app.isPackaged) {
    loadWorkspaceEntry();
  } else {
    // During source-only iteration Chromium may serve stale app.js/styles from
    // the file:// cache. Clear only the HTTP cache; cookies stay intact.
    workspace.webContents.session.clearCache()
      .catch(() => {})
      .then(loadWorkspaceEntry);
  }
  win.addBrowserView(workspace);

  engine = new BrowserView({
    webPreferences: {
      preload: path.join(__dirname, 'engine-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: 'persist:serapi',
    },
  });
  if (NET_LOG_PATH) attachEngineBodyLog(engine.webContents, path.resolve(NET_LOG_PATH));
  if (ENGINE_URL) {
    engine.webContents.loadURL(ENGINE_URL);
  } else {
    engine.webContents.loadFile(ENGINE_FIXTURE_API_MODE ? ENGINE_FIXTURE_API : (ENGINE_FIXTURE_MODE ? ENGINE_FIXTURE : path.join(__dirname, 'engine', 'blank.html')));
  }
  try { engine.webContents.setBackgroundThrottling(false); } catch (_) {}
  try { workspace.webContents.setBackgroundThrottling(false); } catch (_) {}
  // Attach once, offscreen. The workspace remains the visible view; the engine
  // renderer stays alive so listRows/bridge work before the user opens Engine.
  try {
    win.addBrowserView(engine);
    engine.setBounds({ x: -10000, y: -10000, width: 1200, height: 800 });
  } catch (_) {}
  engine.webContents.on('did-finish-load', () => {
    engineLastLoadOk = true;
    noteEngineNavigation(engine.webContents.getURL());
    maybeFinishSmoke();
    scheduleSessionCookiePromotion(engine.webContents.session, 600);
  });
  engine.webContents.on('did-fail-load', (_e, code, desc, _url, isMainFrame) => {
    // Subframe failures (SSO widgets, telemetry) must not tear down the Engine
    // view or mark the main document as failed. ERR_ABORTED is a superseded
    // navigation (redirect/refresh), not a failure: hiding the view there would
    // fight the login redirect chain.
    if (isMainFrame === false) return;
    if (Number(code) === -3) return;
    engineLastLoadOk = false;
    const message = describeLoadError(code, desc);
    console.error('[serapi] engine load failed:', code, String(desc || '').slice(0, 80));
    sendWorkspaceEvent({
      type: 'engine-nav-failed',
      data: { code: Number(code), desc: String(desc || '').slice(0, 120), message },
    });
    // Put the user back on the welcome screen with the reason. An empty Engine
    // pane plus a silent console line is the failure mode this handler removes.
    setEngineVisible(false);
  });
  engine.webContents.on('dom-ready', () => injectBridge());
  if (ENGINE_FIXTURE_API_MODE) {
    // The synthetic Engine fixture does not run the bridge bundle, but QA needs
    // the same pure lint.js engine as the real page.
    engine.webContents.executeJavaScript(
      fs.readFileSync(path.join(APP_DIR, 'lint.js'), 'utf8'), true
    ).catch((err) => console.error('[serapi] fixture lint injection failed:', err));
  }
  engine.webContents.setWindowOpenHandler((details) => {
    // memoQ opens project/document links via window.open/target=_blank. Keep
    // same-site navigations inside our Engine BrowserView so the bridge,
    // workspace polling, and auto-return keep working. Cross-site popups are
    // SSO/OAuth windows: allow them only in a sandboxed child window that
    // shares the memoQ session partition, never as a bridge-less app window.
    try {
      const target = new URL(String(details.url || ''));
      const current = new URL(engine.webContents.getURL());
      if (!['http:', 'https:'].includes(target.protocol)) return { action: 'deny' };
      const sameSite = target.host === current.host || target.host.endsWith('.' + current.host);
      if (sameSite) {
        engine.webContents.loadURL(target.toString());
        return { action: 'deny' };
      }
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          parent: win,
          width: 560,
          height: 760,
          minWidth: 380,
          minHeight: 480,
          autoHideMenuBar: true,
          title: 'memoQ 登录',
          webPreferences: {
            // Never let an SSO popup inherit the engine preload (and with it
            // window.serapiEngine.push). The popup only needs the shared
            // session partition to complete the login flow.
            preload: '',
            partition: 'persist:serapi',
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    } catch (_) {}
    return { action: 'deny' };
  });
  engine.webContents.on('did-create-window', (child) => {
    try {
      child.setMenuBarVisibility(false);
      child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      child.webContents.on('did-navigate', (_event, url) => {
        try {
          const target = new URL(url);
          const current = new URL(engine.webContents.getURL());
          if (target.host === current.host || target.host.endsWith('.' + current.host)) {
            setTimeout(() => { try { child.close(); } catch (_) {} }, 450);
          }
        } catch (_) {}
      });
    } catch (_) {}
  });
  engine.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && String(input.key || '') === 'Escape') {
      event.preventDefault();
      setEngineVisible(false);
      return;
    }
    if (input.type !== 'keyDown' || !input.control) return;
    const key = String(input.key || '').toLowerCase();
    if (key === 'tab') {
      event.preventDefault();
      cycleEngineTab(input.shift ? -1 : 1);
      return;
    }
    if (key === 't' && !input.shift) {
      event.preventDefault();
      const tab = addEngineTab(engine.webContents.getURL(), 'memoQ', false);
      activateEngineTab(tab.id);
      return;
    }
    if (key === 'w' && !input.shift) {
      event.preventDefault();
      closeEngineTab(activeTabId);
      return;
    }
    if (key === 'w' && input.shift) {
      event.preventDefault();
      setEngineVisible(false);
    }
  });
  engine.webContents.on('did-start-navigation', (_event, _url, _isInPlace, isMainFrame) => {
    if (isMainFrame === false) return;
    engineInjected = false; engineBridgeReady = false; engine.__serapiInjected = false; engine.__serapiBridgeReady = false;
    engine.__serapiNavigationEpoch = Number(engine.__serapiNavigationEpoch || 0) + 1;
  });
  engine.webContents.on('page-title-updated', (_event, title) => {
    const tab = activeEngineTab();
    if (tab && title) { tab.title = String(title).slice(0, 80); broadcastTabs(); }
  });
  function engineRouteKind(raw) {
    try {
      const parsed = new URL(String(raw || ''));
      if (/^\/memoqweb\/login(?:[?#]|$)/.test(parsed.pathname || '')) return 'login';
      if (/\/memoqweb\/editor\/projects\/[^/]+\/docs\//i.test(parsed.pathname || '')) return 'document';
      if (/^\/memoqweb(?:\/|$)/.test(parsed.pathname || '')) return 'server';
    } catch (_) {}
    return '';
  }
  // Function declaration, not const: did-finish-load can fire before the
  // definition line executes (notably for the installed app's blank/cached
  // engine page), which previously threw a TDZ ReferenceError and skipped the
  // route/document event that reveals the workspace.
  function noteEngineNavigation(url) {
    const tab = activeEngineTab();
    if (tab && /^https?:/.test(String(url || ''))) { tab.url = String(url); broadcastTabs(); }
    const routeKind = engineRouteKind(url);
    // Only the configured memoQ origin may drive workspace route/document
    // state. A third-party page that mimics /memoqweb/... paths is ignored.
    if (routeKind && !isTrustedEngineUrl(url)) return;
    if (routeKind) {
      // Route only, never the URL: the workspace needs "login / server /
      // document" to drive the home/restore state machine.
      sendWorkspaceEvent({ type: 'engine-route', data: { kind: routeKind } });
    }
    // Every navigation re-arms the one-shot auto-return. When memoQ moves from
    // the task list into a document, the next successful listRows brings the
    // workspace forward again instead of requiring the user to click back.
    if (routeKind === 'document') {
      // Do not let a QA/quality route under /docs/ overwrite the editable
      // document URL; it would make the hidden Engine page the target for
      // document APIs.
      let qaLike = false;
      try { qaLike = /\/(?:qa|quality|checks?)(?:\/|$)/i.test(new URL(String(url)).pathname); } catch (_) {}
      if (!qaLike) lastEngineDocumentUrl = String(url);
      autoReturnArmed = true;
      sendWorkspaceEvent({ type: 'engine-document-opened' });
    }
  }
  engine.webContents.on('did-navigate', (_event, url) => noteEngineNavigation(url));
  engine.webContents.on('did-navigate-in-page', (_event, url) => noteEngineNavigation(url));
  const initialTab = addEngineTab(ENGINE_URL, 'memoQ', true);
  initialTab.view = engine;
  engine.__serapiTabId = initialTab.id;
  createTabStrip();
  // Do not attach the engine view until needed; keeps it out of the workspace.
  resizeViews();
}


function profileForSession() {
  return session.fromPartition('persist:serapi');
}

const loginCookieResetViews = new WeakSet();

function isMemoqLoginUrl(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    return /^\/memoqweb\/login(?:[?#]|$)/.test(parsed.pathname || '');
  } catch (_) { return false; }
}

async function clearStaleLoginCookiesOnView(view, url) {
  if (!view || view.webContents.isDestroyed()) return;
  if (!isMemoqLoginUrl(url)) { loginCookieResetViews.delete(view); return; }
  if (loginCookieResetViews.has(view)) return;
  loginCookieResetViews.add(view);
  try {
    const parsed = new URL(url);
    const cookies = await view.webContents.session.cookies.get({ url: parsed.origin });
    const memoq = cookies.filter((cookie) => String(cookie.domain || '').includes('memoqworld'));
    if (!memoq.length) return;
    for (const cookie of memoq) {
      const cookieUrl = parsed.origin + String(cookie.path || '/');
      await view.webContents.session.cookies.remove(cookieUrl, cookie.name).catch(() => {});
    }
    await view.webContents.session.cookies.flushStore().catch(() => {});
    console.log('[serapi] stale memoQ login cookies cleared:', memoq.length);
    if (!view.webContents.isDestroyed()) view.webContents.loadURL(url).catch(() => {});
  } catch (err) {
    console.error('[serapi] stale login cookie cleanup failed:', String(err && err.message || err).slice(0, 120));
  }
}


function attachNetLog(profile, target) {
  let warned = false;
  const write = (line) => {
    try { fs.appendFileSync(target, `${line}\n`, 'utf8'); }
    catch (err) {
      if (warned) return;
      warned = true;
      // Silence here would look like "no requests happened"; say why instead.
      console.error('[serapi] net log write failed:', err && err.code, target);
    }
  };
  write(`# serapi net log ${new Date().toISOString()}`);
  const isHttp = (url) => /^https?:/i.test(String(url || ''));
  try {
    profile.webRequest.onCompleted((details) => {
      if (!isHttp(details.url)) return;
      write(`${new Date().toISOString()} ${details.method} ${details.statusCode} ${details.resourceType} ${redactRequestUrl(details.url)}`);
    });
    profile.webRequest.onErrorOccurred((details) => {
      if (!isHttp(details.url)) return;
      write(`${new Date().toISOString()} ${details.method} ERR:${details.error} ${details.resourceType} ${redactRequestUrl(details.url)}`);
    });
    // Header *names* only: never values, so no cookie or token is written.
    profile.webRequest.onBeforeSendHeaders((details, callback) => {
      try {
        if (details.method === 'POST' && isHttp(details.url)) {
          const headers = details.requestHeaders || {};
          const contentType = headers['Content-Type'] || headers['content-type'] || '';
          const names = Object.keys(headers)
            .filter((name) => /token|csrf|xsrf|origin|referer|content-type/i.test(name))
            .sort();
          write(`#REQ ${details.method} ${redactRequestUrl(details.url)} ct=${String(contentType).slice(0, 60)} hdr=${names.join(',').slice(0, 160)}`);
        }
      } catch (_) {}
      callback({ requestHeaders: details.requestHeaders });
    });
  } catch (err) {
    console.error('[serapi] net log attach failed:', err);
  }
}

// A 400 body is the server telling us which rule we broke. CDP is the only way
// to read a response body from the main process, so attach the debugger (passive,
// no DevTools window) and log error bodies when SERAPI_NET_LOG_BODY=1 is set.
// They are structurally redacted and truncated, but may still contain free text.
function attachEngineBodyLog(webContents, target) {
  // Response bodies can still contain account names, project/document names or
  // translation text after identifier redaction. They are off by default; only
  // an explicit SERAPI_NET_LOG_BODY=1 adds them to the local net log.
  if (String(process.env.SERAPI_NET_LOG_BODY || '') !== '1') return;
  try {
    webContents.debugger.attach('1.3');
  } catch (err) {
    console.error('[serapi] response body log attach failed:', err && err.message);
    return;
  }
  const write = (line) => { try { fs.appendFileSync(target, `${line}\n`, 'utf8'); } catch (_) {} };
  const pending = new Map();
  webContents.debugger.on('message', (_event, method, params) => {
    try {
      if (method === 'Network.responseReceived') {
        const response = params.response || {};
        if (Number(response.status) >= 400) pending.set(params.requestId, response);
        return;
      }
      if (method === 'Network.loadingFinished' && pending.has(params.requestId)) {
        const id = params.requestId;
        const response = pending.get(id);
        pending.delete(id);
        webContents.debugger.sendCommand('Network.getResponseBody', { requestId: id })
          .then((result) => {
            const rawBody = result && result.base64Encoded
              ? Buffer.from(String(result.body || ''), 'base64').toString('utf8')
              : ((result && result.body) || '');
            const body = redactResponseBody(rawBody);
            write(`#BODY ${response.status} ${redactRequestUrl(response.url)} ${body}`);
          })
          .catch(() => write(`#BODY ${response.status} ${redactRequestUrl(response.url)} <unavailable>`));
      }
    } catch (_) {}
  });
  webContents.debugger.sendCommand('Network.enable').catch(() => {});
  webContents.once('destroyed', () => { try { webContents.debugger.detach(); } catch (_) {} });
}

function engineOriginOf(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch (_) { return ''; }
}

// Only the configured memoQ server origin(s) may receive the bridge. A link,
// redirect or SSO hop to any third-party page must never get window.__md or
// the engine preload helpers (P1-03).
let trustedEngineOriginsCache = { at: 0, origins: new Set() };
function trustedEngineOrigins() {
  const now = Date.now();
  if (now - trustedEngineOriginsCache.at >= 0 && now - trustedEngineOriginsCache.at < 1000) {
    return trustedEngineOriginsCache.origins;
  }
  const origins = new Set();
  const add = (raw) => { const origin = engineOriginOf(raw); if (origin) origins.add(origin); };
  add(ENGINE_URL);
  try {
    const config = readAppConfig();
    add(config.memoq_url);
    if (Array.isArray(config.server_history)) for (const item of config.server_history) add(item);
  } catch (_) {}
  trustedEngineOriginsCache = { at: now, origins };
  return origins;
}

function isTrustedEngineUrl(raw) {
  const text = String(raw || '');
  if (ENGINE_FIXTURE_MODE && text.startsWith('file:')) return true;
  const origin = engineOriginOf(text);
  return !!origin && trustedEngineOrigins().has(origin);
}

function shouldInject(url) {
  return isTrustedEngineUrl(url);
}

// Event types the bridge itself pushes. Host-only routes (engine-route,
// engine-document-opened, engine-nav-failed) are emitted by main and must not
// be spoofable through engine:bridge.
const ENGINE_BRIDGE_EVENT_TYPES = new Set([
  'bridge-ready', 'bridge-status', 'concordance-error', 'concordance-results',
  'filter-error', 'fingerprint-error', 'jump-error', 'jump-ready', 'preview-context',
  'row-action-accepted', 'row-action-result', 'row-changed', 'row-content-updated',
  'row-view-stale', 'row-write-result', 'rows-updated', 'segment-info',
  'structural-result', 'term-add-result', 'term-context', 'term-delete',
  'term-detail', 'term-edit-result', 'term-entry', 'term-pick-tb',
  'term-quick-result', 'tm-err', 'tm-hits',
]);

// A bridge event must come from a registered Engine WebContents (the main view
// or a controlled extra tab) and its frame URL must belong to a trusted Engine
// origin. Workspace, SSO popups and third-party pages fail both checks.
function isTrustedEngineEvent(event) {
  if (!event || !event.sender) return false;
  const sender = event.sender;
  const tabs = (typeof engineTabs !== 'undefined' && Array.isArray(engineTabs)) ? engineTabs : [];
  const activeEngine = typeof engine !== 'undefined' ? engine : null;
  const registered = tabs.some((tab) => tab.view && tab.view.webContents === sender)
    || !!(activeEngine && activeEngine.webContents === sender);
  if (!registered) return false;
  let frameUrl = '';
  try {
    const frame = event.senderFrame || null;
    if (frame) {
      const mainFrame = sender.mainFrame || null;
      if (mainFrame && frame !== mainFrame) return false;
      frameUrl = String(frame.url || '');
    }
    if (!frameUrl) frameUrl = String(sender.getURL() || '');
  } catch (_) { return false; }
  return isTrustedEngineUrl(frameUrl);
}

function loadBridgeBundle() {
  const payload = getI18nPayload('inject');
  const bundlePath = path.join(APP_DIR, 'bundle.js');
  let source = '';
  try {
    source = fs.readFileSync(bundlePath, 'utf8');
  } catch (err) {
    throw new Error('bridge bundle missing (run npm run build:bridge before starting): ' + (err && err.message));
  }
  if (!source.includes("__serapiBridge.start('bridge.js')")) {
    throw new Error('generated bridge bundle missing bridge start: ' + bundlePath);
  }
  return `window.__SERAPI_I18N = ${jsLiteral(payload)};\n${source}`;
}

let injectSequence = 0;
let currentInjectExpectation = null;
const INJECT_RETRY_DELAYS = [300, 1000, 3000];
function injectTimeout(promise, ms, code) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(code)), ms);
    Promise.resolve(promise).then((value) => { clearTimeout(timer); resolve(value); }, (err) => { clearTimeout(timer); reject(err); });
  });
}
// SERAPI_ENGINE_INVOKE is a smoke hook: report only a safe shape (ok/error
// code, value type/keys, serialized size). Never print the result content — an
// API such as listRows would otherwise put memoQ text directly into console.
function engineInvokeShape(result) {
  const value = result && result.value;
  let size = -1;
  try { size = JSON.stringify(result === undefined ? null : result).length; } catch (_) {}
  const rawError = result && result.error ? String(result.error) : '';
  const safeError = /^[a-z][a-z0-9-]{0,40}$/.test(rawError) ? rawError : (rawError ? 'error' : '');
  const keys = value && typeof value === 'object' && !Array.isArray(value)
    ? Object.keys(value).filter((key) => /^[A-Za-z][A-Za-z0-9_.-]{0,31}$/.test(key)).slice(0, 12)
    : [];
  return {
    ok: !!(result && result.ok),
    error: safeError,
    valueType: value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value,
    valueKeys: keys,
    size,
  };
}
async function injectBridge(targetView) {
  const target = targetView || engine;
  if (!target || target.__serapiInjected || target.__serapiInjecting) return;
  const url = target.webContents.getURL();
  if (!shouldInject(url)) return;
  target.__serapiInjecting = true;
  const navEpoch = Number(target.__serapiNavigationEpoch || 0);
  const injectId = "inj-" + (++injectSequence);
  const fail = async (errorCode) => {
    target.__serapiInjected = false; target.__serapiBridgeReady = false;
    if (target === engine) { engineInjected = false; engineBridgeReady = false; }
    // A bundle that already created window.__md may have live timers,
    // QWebChannel callbacks and partial module state. Never re-execute the
    // whole bundle on top of it; only failures before bootstrap are safe to
    // retry. Post-bootstrap failures stay failed until the user reloads.
    let bridgeBootstrapped = true;
    try { bridgeBootstrapped = !!(await injectTimeout(target.webContents.executeJavaScript('!!window.__md', true), 800, 'probe-timeout')); } catch (_) {}
    const attempts = Number(target.__serapiInjectRetries || 0);
    const retryInMs = !bridgeBootstrapped && attempts < INJECT_RETRY_DELAYS.length ? INJECT_RETRY_DELAYS[attempts] : 0;
    target.__serapiInjectRetries = attempts + 1;
    if (currentInjectExpectation && currentInjectExpectation.injectId === injectId) currentInjectExpectation = null;
    sendWorkspaceEvent({ type: 'bridge-status', data: { injectId, state: 'failed', errorCode, modules: [], buildId: '', retryInMs } });
    try { console.error('[serapi] engine bridge failed: ' + errorCode); } catch (_) {}
    if (retryInMs) {
      console.log('[serapi] bridge retry scheduled');
      setTimeout(() => { injectBridge(target).catch(() => {}); }, retryInMs);
    }
  };
  try {
    if (!bridgeBundle) bridgeBundle = loadBridgeBundle();
    const buildId = crypto.createHash('sha256').update(bridgeBundle).digest('hex').slice(0, 16);
    const boot = { injectId, buildId, protocolVersion: 1 };
    if (navEpoch !== Number(target.__serapiNavigationEpoch || 0)) throw new Error('handshake-navigation-changed');
    currentInjectExpectation = boot;
    await injectTimeout(target.webContents.executeJavaScript('window.__SERAPI_BOOTSTRAP = ' + JSON.stringify(boot) + '; window.__serapiBridgeReady = null;\n' + bridgeBundle, true), 12000, 'handshake-timeout');
    const ready = await injectTimeout(target.webContents.executeJavaScript('window.__serapiBridgeReady || null', true), 2000, 'handshake-timeout');
    if (!ready || String(ready.injectId) !== injectId || String(ready.buildId) !== buildId) throw new Error('handshake-mismatch');
    if (!ready.ok) throw new Error(String(ready.errorCode || 'bridge-not-ready'));
    if (navEpoch !== Number(target.__serapiNavigationEpoch || 0)) throw new Error('handshake-navigation-changed');
    target.__serapiInjected = true; target.__serapiBridgeReady = true; target.__serapiInjectRetries = 0;
    if (currentInjectExpectation && currentInjectExpectation.injectId === injectId) currentInjectExpectation.validated = true;
    if (target === engine) { engineInjected = true; engineBridgeReady = true; }
    sendWorkspaceEvent({ type: 'bridge-status', data: { injectId, state: 'ready', errorCode: '', modules: ready.modules || {}, buildId, adapterSchema: ready.adapterSchema || 1, retryInMs: 0 } });
    sendWorkspaceEvent({ type: 'bridge-ready', data: { injectId, buildId, protocolVersion: 1, adapterSchema: ready.adapterSchema || 1, modules: ready.modules || {}, t: Date.now() } });
    console.log('[serapi] engine bridge ready (handshake)');
    if (target === engine) maybeFinishSmoke();
    const smokeApi = process.env.SERAPI_ENGINE_INVOKE;
    if (smokeApi) {
      const result = await invokeEngineApi(smokeApi, []);
      console.log('[serapi] engine invoke', smokeApi, JSON.stringify(engineInvokeShape(result)));
    }
  } catch (err) {
    await fail(String(err && err.message || 'inject-failed').replace(/[^a-z0-9-]/gi, '').slice(0, 48) || 'inject-failed');
  } finally {
    target.__serapiInjecting = false;
  }
}

function sendWorkspaceEvent(payload) {
  if (!workspace || workspace.webContents.isDestroyed()) return;
  try { workspace.webContents.send('engine:event', payload); } catch (_) {}
}

function setEngineVisible(visible) {
  if (!win || win.isDestroyed() || !engine) return;
  visible = Boolean(visible);
  if (visible === engineVisible) return;
  engineVisible = visible;
  if (visible) {
    if (tabStrip) {
      try { win.addBrowserView(tabStrip); } catch (_) {}
      tabStrip.setBounds(tabStripBounds());
    }
    try { win.addBrowserView(engine); } catch (_) {}
    engine.setBounds(engineAreaBounds());
    engine.webContents.focus();
    if (engineViewStale) {
      engineViewStale = false;
      reloadEngineNow();
    }
    broadcastTabs();
  } else {
    // Do not remove: an attached offscreen BrowserView keeps its renderer and
    // injected bridge alive. removeBrowserView is what caused the cold-start
    // listRows failure on the packaged 2.0.0 build.
    engine.setBounds({ x: -10000, y: -10000, width: 1200, height: 800 });
    if (tabStrip) {
      tabStrip.setBounds({ x: -10000, y: -10000, width: 1, height: 1 });
      try { win.removeBrowserView(tabStrip); } catch (_) {}
    }
    workspace.webContents.focus();
  }
}

async function captureAndQuit(target) {
  try {
    const captureEngine = process.env.SERAPI_CAPTURE_ENGINE;
    const targetView = captureEngine ? engine : workspace;
    const targetPath = captureEngine ? captureEngine : target;
    if (targetView.webContents.isLoading()) {
      await new Promise((resolve) => targetView.webContents.once('did-finish-load', resolve));
    }
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (!captureEngine && process.env.SERAPI_CAPTURE_WRITE === '1') {
      try {
        const result = await workspace.webContents.executeJavaScript(`(async () => {
          const el = document.querySelector('#codePane .target-text');
          if (!el) return { ok: false, error: 'no-target' };
          el.textContent = el.textContent + 'X';
          el.dispatchEvent(new Event('input', { bubbles: true }));
          await saveCurrentSegment(false);
          return { ok: true };
        })()`, true);
        console.log('[serapi] capture write:', JSON.stringify(result));
        await new Promise((resolve) => setTimeout(resolve, 700));
      } catch (err) {
        console.error('[serapi] capture write failed:', err);
      }
    }
    if (process.env.SERAPI_CAPTURE_CONNECT_URL) {
      try {
        const connectUrl = JSON.stringify(String(process.env.SERAPI_CAPTURE_CONNECT_URL));
        await workspace.webContents.executeJavaScript(`(async () => {
          document.querySelector('[data-action="账号"]')?.click();
          const input = document.querySelector('#serverInput');
          if (input) input.value = ${connectUrl};
          document.querySelector('#connectBtn')?.click();
          return true;
        })()`, true);
        await new Promise((resolve) => setTimeout(resolve, 1800));
        console.log('[serapi] capture connect fired');
      } catch (err) {
        console.error('[serapi] capture connect failed:', err);
      }
    }
    if (!captureEngine && process.env.SERAPI_CAPTURE_SETTINGS === '1') {
      try {
        await workspace.webContents.executeJavaScript(
          "document.querySelector('[data-action=\"设置\"]')?.click(); true", true);
        await new Promise((resolve) => setTimeout(resolve, 350));
      } catch (err) {
        console.error('[serapi] capture settings failed:', err);
      }
    }
    if (!captureEngine && process.env.SERAPI_CAPTURE_SELECT === '1') {
      try {
        await workspace.webContents.executeJavaScript(`(() => {
          const el = document.querySelector('#codePane .source-text');
          if (!el || !el.firstChild) return '';
          const range = document.createRange();
          range.setStart(el.firstChild, 0);
          range.setEnd(el.firstChild, Math.min(3, el.firstChild.textContent.length));
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          document.dispatchEvent(new Event('selectionchange'));
          return selection.toString();
        })()`, true);
        await new Promise((resolve) => setTimeout(resolve, 800));
      } catch (err) {
        console.error('[serapi] capture selection failed:', err);
      }
    }
    const image = await targetView.webContents.capturePage();
    fs.writeFileSync(targetPath, image.toPNG());
    console.log('[serapi] capture:', targetPath, image.getSize());
  } catch (err) {
    console.error('[serapi] capture failed:', err);
  } finally {
    app.quit();
  }
}



function maybeFinishSmoke() {
  if (process.env.SERAPI_ENGINE_SMOKE !== '1') return;
  if (!engineLastLoadOk || !engineBridgeReady) return;
  if (global.__serapiSmokeDone) return;
  global.__serapiSmokeDone = true;
  console.log('[serapi] ENGINE_SMOKE: ready (login page loaded, bridge injected)');
  if (process.env.SERAPI_SMOKE_EXIT === '1') {
    setTimeout(() => app.quit(), 800);
  }
}

function startSidecar() {
  if (app.isPackaged) {
    const executable = getPackagedSidecarPath(process.resourcesPath, process.platform);
    if (!fs.existsSync(executable)) {
      console.error('[serapi] packaged sidecar not found:', executable);
      return;
    }
    sidecar = new SidecarClient({
      python: executable,
      args: [],
      cwd: path.dirname(executable),
      onLog: (line) => console.log(line),
    });
    sidecar.start();
    console.log('[serapi] sidecar: packaged');
  } else {
    const repoDir = path.join(__dirname, '..');
    const python = resolveDevelopmentPython({
      repoDir,
      platform: process.platform,
      env: process.env,
    });
    if (isExecutablePath(python) && !fs.existsSync(python)) {
      console.error('[serapi] sidecar python not found:', python);
      return;
    }
    sidecar = new SidecarClient({
      python,
      script: path.join(__dirname, 'sidecar.py'),
      cwd: repoDir,
      onLog: (line) => console.log(line),
    });
  }
  sidecar.call('ping', {}, 5000)
    .then((result) => {
      sidecarReady = true;
      console.log('[serapi] sidecar ping:', JSON.stringify(result));
      if (process.env.SERAPI_SIDECAR_SMOKE === '1') {
        sidecar.call('version', {}, 5000).then((v) => {
          console.log('[serapi] sidecar version:', JSON.stringify(v));
        }).catch((err) => console.error('[serapi] sidecar version failed:', err));
      }
    })
    .catch((err) => {
      sidecarReady = false;
      console.error('[serapi] sidecar ping failed:', err.message);
    });
}

function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  // macOS needs the app itself brought forward; on Windows/Linux the window
  // focus above is enough and stealing app focus would fight the OS.
  if (process.platform === 'darwin') {
    try { app.focus({ steal: true }); } catch (_err) {}
  }
}

function restoreEngineDocument() {
  if (!engine || engine.webContents.isDestroyed() || !lastEngineDocumentUrl) return false;
  if (engineDocumentRestore) return true;
  const current = String(engine.webContents.getURL() || '');
  // Compare the exact URL, not just "looks like a document". A QA screen can
  // share the /docs/ prefix but have a different route/hash; treating it as the
  // document leaves the bridge pointed at the QA page and /concordance returns
  // HTTP 400.
  if (current === lastEngineDocumentUrl) return false;
  const target = lastEngineDocumentUrl;
  const restorePromise = Promise.resolve(engine.webContents.loadURL(target))
    .catch(() => {})
    .then(() => {
      if (engineDocumentRestore === restorePromise) engineDocumentRestore = null;
    });
  engineDocumentRestore = restorePromise;
  return true;
}

function showWorkspace() {
  showWindow();
  restoreEngineDocument();
  setEngineVisible(false);
}

function showEngine() {
  showWindow();
  setEngineVisible(true);
}

function trayIcon() {
  // Windows keeps the original 32px tile, which matches its app icon.
  if (process.platform === 'win32') {
    return nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon-32.png'));
  }
  if (process.platform !== 'darwin') {
    return nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon-32.png'));
  }
  // A Template image is drawn in the menu bar's own colour and inverted in dark
  // mode, so the glyph stays legible on both. Electron treats `*Template` names
  // as template images and picks up the `@2x` variant next to them.
  const template = nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayTemplate.png'));
  if (!template.isEmpty()) return template;
  // Fallback: the coloured mark from icon-a.svg, at 22pt with a 2x rep.
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray-mac-22.png'));
  const hi = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray-mac-44.png'));
  if (!hi.isEmpty()) icon.addRepresentation({ scaleFactor: 2, buffer: hi.toPNG() });
  return icon;
}

let trayTimer = null;
function scheduleTray(delay = 900) {
  if (tray) return;
  clearTimeout(trayTimer);
  trayTimer = setTimeout(() => {
    if (!tray) createTray();
  }, delay);
}

function createTray() {
  try {
    if (tray) { try { tray.destroy(); } catch (_) {} tray = null; }
    const icon = trayIcon();
    if (!icon || icon.isEmpty()) {
      console.error('[serapi] tray icon is empty');
      return;
    }
    tray = new Tray(icon);
    tray.setToolTip('Serapi');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '显示工作区', click: showWorkspace },
      { label: '显示 memoQ 引擎', click: showEngine },
      { type: 'separator' },
      { label: '设置', click: () => {
        showWorkspace();
        workspace.webContents.executeJavaScript(
          'document.querySelector("[data-action=\"设置\"]")?.click(); true', true
        ).catch(() => {});
      } },
      { label: '检查更新', click: () => { checkForUpdates(true); } },
      { type: 'separator' },
      { label: '退出 Serapi', click: () => { isQuitting = true; app.quit(); } },
    ]));
    tray.on('click', () => {
      if (win && win.isVisible() && !win.isMinimized()) win.hide();
      else showWindow();
    });
    tray.on('double-click', showWindow);
  } catch (err) {
    console.error('[serapi] tray failed:', err);
  }
}

const WINDOW_THEMES = {
  paper: { bg: '#F1ECE3', symbol: '#28241E' },
  mist: { bg: '#E9F0F1', symbol: '#1D2928' },
  graphite: { bg: '#161B1A', symbol: '#FFFFFF' },
};
// Old PyQt/Electron configs used teal/blue/violet/warm/dark. The workspace maps
// them to modern themes, but the Windows caption overlay must map them too or
// Graphite keeps the paper (dark) symbol color and becomes unreadable.
const LEGACY_WINDOW_THEMES = {
  teal: 'paper', blue: 'mist', violet: 'mist', warm: 'paper', dark: 'graphite',
};

function applyWindowChrome() {
  if (!win || process.platform !== 'win32') return;
  let theme = 'paper';
  try {
    const cfg = readAppConfig();
    const configured = cfg && cfg.outer_theme;
    if (configured && WINDOW_THEMES[configured]) theme = configured;
    else if (configured && LEGACY_WINDOW_THEMES[configured]) theme = LEGACY_WINDOW_THEMES[configured];
  } catch (_) {}
  const colors = WINDOW_THEMES[theme] || WINDOW_THEMES.paper;
  // Windows draws caption glyphs from the native theme. Forcing dark/light
  // along with the app theme is what actually keeps minimize/maximize/close
  // readable when symbolColor is ignored by a given Windows build.
  try { nativeTheme.themeSource = theme === 'graphite' ? 'dark' : 'light'; } catch (_) {}
  try { win.setBackgroundColor(colors.bg); } catch (_) {}
  const applyOverlay = () => {
    try {
      // 透明 overlay 让工作区/自定义背景图透上来；只保留系统按钮图形。
      win.setTitleBarOverlay({ color: '#00000000', symbolColor: colors.symbol, height: CAPTION_HEIGHT });
    } catch (_) {}
  };
  applyOverlay();
  // Windows can repaint caption glyphs asynchronously after nativeTheme flips;
  // re-apply once so a light/dark switch never leaves the old symbol color.
  setTimeout(applyOverlay, 60);
}

function sendWindowState() {
  if (!win || !workspace || workspace.webContents.isDestroyed()) return;
  try {
    workspace.webContents.send('window:state', {
      maximized: win.isMaximized(),
      fullScreen: win.isFullScreen(),
      focused: win.isFocused(),
    });
  } catch (_) {}
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#F1ECE3',
    title: 'Serapi',
    icon: path.join(__dirname, 'assets', 'app.ico'),
    autoHideMenuBar: true,
    ...(process.platform === 'win32' ? {
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#00000000', symbolColor: '#28241E', height: CAPTION_HEIGHT },
    } : {}),
  });
  win.setMenuBarVisibility(false);
  createViews();
  if (ENGINE_SHOW_ON_START) setEngineVisible(true);
  win.on('close', (event) => {
    // Only hide to tray when a live tray icon exists; otherwise closing the
    // window would leave the process running with no way back.
    if (!isQuitting && tray && !tray.isDestroyed()) {
      event.preventDefault();
      win.hide();
    }
  });
  win.on('resize', resizeViews);
  ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'focus', 'blur']
    .forEach((eventName) => win.on(eventName, () => { sendWindowState(); resizeViews(); }));
  win.webContents.on('did-finish-load', () => {});
  win.once('ready-to-show', () => {
    applyWindowChrome();
    win.show();
    sendWindowState();
    // Windows notification-area registration is racy when done before the
    // first window has been presented; create it after the shell has a window
    // to associate with, and retry once if it was lost.
    scheduleTray(900);
    const target = process.env.SERAPI_CAPTURE;
    if (target) captureAndQuit(path.resolve(target));
  });
  // The workspace is shown first; the engine view remains detached until login.
  workspace.webContents.once('did-finish-load', () => {
    applyWindowChrome();
    if (!win.isVisible()) win.show();
    sendWindowState();
  });
  workspace.webContents.on('did-finish-load', reviveStaleEngineAfterWorkspaceReload);
}


// Cookie persistence belongs entirely to Chromium's persistent profile.
// The old JSON/registry snapshots are removed at startup: replaying stale CSRF
// cookies after a profile reset is what caused the recurring memoQ login 400.
function legacyCookieSnapshotCandidates() {
  const out = [];
  try { out.push(path.join(app.getPath('userData'), 'cookies.json')); } catch (_) {}
  try { out.push(path.join(app.getPath('documents'), 'Serapi', 'cookies.json')); } catch (_) {}
  try { out.push(path.join(os.homedir(), '.serapi', 'cookies.json')); } catch (_) {}
  if (process.platform === 'win32') {
    try { out.push(path.join(path.dirname(process.execPath), 'serapi-cookies.json')); } catch (_) {}
  }
  try { out.push(path.join(os.tmpdir(), 'serapi-cookies.json')); } catch (_) {}
  return out;
}

function cookieSnapshotCandidates() {
  return sessionDataDir ? [path.join(sessionDataDir, 'cookies.json')] : [];
}

function removeCookieSnapshots() {
  const seen = new Set();
  for (const candidate of [...cookieSnapshotCandidates(), ...legacyCookieSnapshotCandidates()]) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    try { fs.unlinkSync(candidate); } catch (_) {}
  }
  // Best-effort: old builds also stored a secured snapshot in HKCU when the
  // profile was unwritable. Native cookies are the only supported source now.
  try {
    const key = 'HKCU\\Software\\Serapi';
    if (process.platform === 'win32') {
      const { execFile } = require('node:child_process');
      execFile('reg', ['delete', key, '/v', 'CookieSnapshot', '/f'], { windowsHide: true }, () => {});
    }
  } catch (_) {}
}

// Drop the login jar without touching UI preferences (localStorage keeps theme,
// tag rules, TB detail prefs). Native cookies are authoritative; no snapshot is
// restored or written.
async function clearStaleLoginState(profile, reason) {
  console.log('[serapi] profile migration:', reason);
  try {
    await profile.clearStorageData({ storages: ['cookies', 'cachestorage', 'serviceworkers'] });
  } catch (err) {
    console.error('[serapi] profile migration: clearStorageData failed:', err && err.message);
  }
  try { await profile.clearCache(); } catch (_) {}
  removeCookieSnapshots();
  try { profile.cookies.flushStore().catch(() => {}); } catch (_) {}
  console.log('[serapi] profile migration: login state cleared');
}

// memoQ hands out its login as session cookies, which Chromium drops on a
// normal exit. Re-set them once with an expiry so the next launch is already
// logged in (the QtWebEngine ForcePersistentCookies equivalent).
let cookiePromoteTimer = null;
let cookiePromoteBusy = false;
let cookiePromotePending = false;

function trustedCookieHosts() {
  const urls = Array.from(trustedEngineOrigins());
  try {
    if (lastEngineDocumentUrl && isTrustedEngineUrl(lastEngineDocumentUrl)) urls.push(lastEngineDocumentUrl);
  } catch (_) {}
  return sessionCookies.cookieHostsFromUrls(urls);
}

function scheduleSessionCookiePromotion(profile, delayMs) {
  if (!profile || cookiePromoteTimer) return;
  const wait = Number.isFinite(delayMs) ? delayMs : 1200;
  cookiePromoteTimer = setTimeout(async () => {
    cookiePromoteTimer = null;
    if (cookiePromoteBusy) { cookiePromotePending = true; return; }
    cookiePromoteBusy = true;
    try {
      const all = await profile.cookies.get({});
      const pending = sessionCookies.sessionCookiesToPromote(all, trustedCookieHosts());
      if (!pending.length) return;
      const now = Math.floor(Date.now() / 1000);
      for (const item of pending) {
        try {
          await profile.cookies.set(sessionCookies.persistentPayload(
            item.cookie, item.url, now,
            sessionCookies.ttlDaysFromEnv(process.env[sessionCookies.TTL_ENV])
          ));
        } catch (err) {
          console.error('[serapi] session cookie promote failed:', String(err && err.message || err).slice(0, 120));
        }
      }
      try { await profile.cookies.flushStore(); } catch (_) {}
      console.log('[serapi] session cookies kept for the next launch:', pending.length);
    } catch (err) {
      console.error('[serapi] session cookie scan failed:', String(err && err.message || err).slice(0, 120));
    } finally {
      cookiePromoteBusy = false;
      // A cookie change that arrived during this pass was coalesced away by the
      // single timer; run one more pass so it is not dropped for good.
      if (cookiePromotePending) {
        cookiePromotePending = false;
        scheduleSessionCookiePromotion(profile, 400);
      }
    }
  }, wait);
}

ipcMain.handle('config:remember', (_event, params) => {
  console.log('[serapi] config:remember invoked', {
    hasUrl: !!(params && params.url),
    hasName: !!(params && params.name),
  });
  const raw = String((params && params.url) || '').trim();
  let parsed;
  try { parsed = new URL(raw); } catch (_) { return { ok: false, error: 'invalid-url' }; }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    console.log('[serapi] config fallback invalid url');
    return { ok: false, error: 'invalid-url' };
  }
  const name = String((params && params.name) || '').trim().slice(0, 120);
  const config = readAppConfig();
  const history = Array.isArray(config.server_history) ? config.server_history.filter(Boolean) : [];
  const filtered = history.filter((u) => u !== raw);
  filtered.unshift(raw);
  config.memoq_url = raw;
  config.server_history = filtered;
  config.server_names = config.server_names && typeof config.server_names === 'object' ? config.server_names : {};
  if (name) config.server_names[raw] = name;
  else delete config.server_names[raw];
  try {
    writeAppConfig(config);
    console.log('[serapi] config fallback saved');
    return { ok: true, config: publicAppConfig(config) };
  } catch (err) {
    console.error('[serapi] config fallback failed:', err && err.code, String(err && err.message || err).slice(0, 160));
    return { ok: false, error: 'save-failed', detail: String(err && err.message || err).slice(0, 160) };
  }
});

ipcMain.handle('config:update-ui', (_event, patch) => {
  const data = patch && typeof patch === 'object' ? patch : {};
  const config = readAppConfig();
  if ('outer_theme' in data) {
    if (!['paper', 'mist', 'graphite'].includes(data.outer_theme)) {
      return { ok: false, error: 'bad-outer-theme' };
    }
    config.outer_theme = data.outer_theme;
  }
  if ('editor_theme' in data) {
    if (!['follow', 'paper', 'mist', 'graphite'].includes(data.editor_theme)) {
      return { ok: false, error: 'bad-editor-theme' };
    }
    config.editor_theme = data.editor_theme;
  }
  if ('tag_palette' in data) {
    if (!['follow', 'neutral', 'jade', 'mist', 'plum', 'sand', 'rose'].includes(data.tag_palette)) {
      return { ok: false, error: 'bad-tag-palette' };
    }
    config.tag_palette = data.tag_palette;
  }
  if ('editor_line_style' in data) {
    if (!['zebra', 'focus'].includes(data.editor_line_style)) {
      return { ok: false, error: 'bad-line-style' };
    }
    config.editor_line_style = data.editor_line_style;
  }
  if ('tag_display' in data) {
    if (!['short', 'long'].includes(data.tag_display)) {
      return { ok: false, error: 'bad-tag-display' };
    }
    config.tag_display = data.tag_display;
  }
  if ('editor_font_size' in data) {
    const size = Number(data.editor_font_size);
    if (!Number.isFinite(size)) return { ok: false, error: 'bad-font-size' };
    config.editor_font_size = Math.max(12, Math.min(28, Math.round(size)));
  }
  try {
    writeAppConfig(config);
    applyWindowChrome();
    return { ok: true, config: publicAppConfig(config) };
  } catch (err) {
    return { ok: false, error: 'save-failed', detail: String(err && err.message || err).slice(0, 160) };
  }
});
ipcMain.handle('engine:show', () => { autoReturnArmed = false; setEngineVisible(true); return true; });
function reloadEngineNow() {
  if (!engine || engine.webContents.isDestroyed()) return false;
  engineInjected = false; engineBridgeReady = false;
  engine.__serapiInjected = false; engine.__serapiBridgeReady = false;
  engine.__serapiInjectRetries = 0;
  bridgeBundle = null;
  engine.webContents.reload();
  return true;
}
// A direct row write leaves the mounted Engine view stale (E381) without
// touching the page until the user next displays it. A workspace reload would
// otherwise ask the stale mounted view for readSegment detail and show old
// text over the fresh listRows snapshot. A workspace load is a safe moment to
// refresh that offscreen view so readSegment/listRows agree again.
function reviveStaleEngineAfterWorkspaceReload() {
  if (!engineViewStale) return false;
  engineViewStale = false;
  return reloadEngineNow();
}
ipcMain.handle('engine:reload', () => {
  engineViewStale = false;
  return reloadEngineNow();
});
ipcMain.handle('tabs:list', () => tabPayload());
ipcMain.handle('tabs:create', () => {
  const tab = addEngineTab(engine ? engine.webContents.getURL() : '', 'memoQ', false);
  activateEngineTab(tab.id);
  setEngineVisible(true);
  return tabPayload();
});
ipcMain.handle('tabs:activate', (_event, id) => {
  activateEngineTab(String(id || ''));
  setEngineVisible(true);
  return tabPayload();
});
ipcMain.handle('tabs:close', (_event, id) => {
  closeEngineTab(String(id || ''));
  return tabPayload();
});
ipcMain.handle('engine:auto-close', (_event, enabled) => { engineAutoClose = enabled !== false; return true; });
ipcMain.on('engine:bridge', (event, payload) => {
  if (!isTrustedEngineEvent(event)) return;
  try {
    const parsed = JSON.parse(String(payload));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    const type = String(parsed.type || '');
    if (!ENGINE_BRIDGE_EVENT_TYPES.has(type)) return;
    lastEngineEvent = { type, time: Date.now() };
    // The host owns bridge-ready/bridge-status: injectBridge verifies the
    // handshake out of band and emits those itself. A page-pushed copy must not
    // change workspace health or the smoke state.
    if (type === 'bridge-ready' || type === 'bridge-status') {
      if (process.env.SERAPI_DEBUG === '1') console.log('[serapi] engine bridge status push ignored');
      return;
    }
    if (type === 'row-view-stale') {
      engineViewStale = true;
      if (engineVisible) { engineViewStale = false; reloadEngineNow(); }
    }
    if (process.env.SERAPI_DEBUG === '1') console.log('[serapi] engine event:', type);
    // P2-06 defense in depth: never forward a real project/document pathname
    // to the workspace, even if an older bridge bundle still attaches it.
    if (parsed.data && typeof parsed.data === 'object') {
      delete parsed.data.url;
      if (typeof parsed.data.doc === 'string'
          && /^(\/|[a-z][a-z0-9+.-]*:\/\/)/i.test(parsed.data.doc)) delete parsed.data.doc;
    }
    if (workspace && !workspace.webContents.isDestroyed()) {
      workspace.webContents.send('engine:event', parsed);
    }
  } catch (_err) {
    console.error('[serapi] invalid engine bridge payload');
  }
});
ipcMain.handle('engine:hide', () => { restoreEngineDocument(); setEngineVisible(false); return true; });
ipcMain.handle('engine:load', (_event, rawUrl, options) => {
  const url = String(rawUrl || '').trim();
  let parsed;
  try { parsed = new URL(url); } catch (_e) { return { ok: false, error: 'invalid-url' }; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'http-only' };
  }
  if (parsed.username || parsed.password) return { ok: false, error: 'credentials-in-url' };
  autoReturnArmed = true;
  engineViewStale = false;
  // The configured server may have just changed (config.remember_server runs
  // in the sidecar); recompute trusted Engine origins on the next injection.
  trustedEngineOriginsCache = { at: 0, origins: new Set() };
  const active = activeEngineTab();
  if (active) active.url = url;
  engine.webContents.loadURL(url);
  if (!options || options.show !== false) setEngineVisible(true);
  broadcastTabs();
  return { ok: true, url, silent: !!(options && options.show === false) };
});
async function invokeEngineLint(payload) {
  if (EXTERNAL_ENGINE_DEBUG) return externalEngine.lint(Number(EXTERNAL_ENGINE_DEBUG), payload);
  if (!engine) return { ok: false, error: 'engine-not-ready' };
  let safe;
  try { safe = JSON.parse(JSON.stringify(payload || {})); } catch (_e) { return { ok: false, error: 'bad-payload' }; }
  if (JSON.stringify(safe).length > 1_500_000) return { ok: false, error: 'payload-too-large' };
  const expr = `(function () {
    try {
      // The production bundle captures module globals at inject time
      // (bridge-inject.js deletes them), so fall back to the registry.
      var lint = window.__mdLint;
      if (!lint && window.__serapiBridge && typeof window.__serapiBridge.require === 'function') {
        try { lint = window.__serapiBridge.require('lint.js'); } catch (e) {}
      }
      if (!lint || typeof lint.analyze !== 'function') {
        return { ok: false, error: 'missing-lint' };
      }
      return lint.analyze(${JSON.stringify(safe)});
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) };
    }
  })()`;
  try {
    const result = await engine.webContents.executeJavaScript(expr, true);
    return { ok: true, result };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
async function invokeEngineApi(name, args) {
  const method = String(name || '');
  if (!ENGINE_API_ALLOWED.has(method)) return { ok: false, error: 'method-not-allowed' };
  if (EXTERNAL_ENGINE_DEBUG) return externalEngine.invoke(Number(EXTERNAL_ENGINE_DEBUG), method, args);
  if (!engine) return { ok: false, error: 'engine-not-ready' };
  let argv = Array.isArray(args) ? args : [];
  try { argv = JSON.parse(JSON.stringify(argv)); } catch (_e) { return { ok: false, error: 'bad-args' }; }
  const expr = `(async () => {
    const api = window.__md && window.__md.api;
    const fn = api && api[${JSON.stringify(method)}];
    if (typeof fn !== 'function') return { ok: false, error: 'missing-api' };
    try { return { ok: true, value: await fn(...${JSON.stringify(argv)}) }; }
    catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  })()`;
  let timeoutId = 0;
  try {
    // A renderer navigation or a busy Engine page can leave executeJavaScript
    // pending forever. The workspace would then show "reading TM/TB" with no
    // timeout. Bound the bridge call; callers already treat {ok:false} as an
    // error and can retry on the next selection.
    const hitMethod = name === 'tmHitsReq' || name === 'tmHitsPoll' || name === 'invalidateHits';
    const result = await Promise.race([
      engine.webContents.executeJavaScript(expr, true),
      new Promise((resolve) => {
        timeoutId = setTimeout(() => resolve({ ok: false, error: 'engine-api-timeout' }), hitMethod ? 5000 : 12000);
      }),
    ]);
    return result || { ok: false, error: 'empty-result' };
  } catch (err) {
    return { ok: false, error: String(err) };
  } finally {
    clearTimeout(timeoutId);
  }
}
ipcMain.handle('engine:api', async (_event, name, args) => {
  // A QA page can be a separate Engine route. If the user hides Engine and
  // immediately opens concordance, wait for the restored document page instead
  // of posting /concordance against the QA route (Bad Request).
  if (name === 'concordanceReq' && !engineVisible) {
    if (!engineDocumentRestore) restoreEngineDocument();
    if (engineDocumentRestore) await engineDocumentRestore;
  }
  const result = await invokeEngineApi(name, args);
  const autoReturnRows = (name === 'listRows' || name === 'jumpToRows')
    && result && result.ok && result.value && result.value.ok
    && Array.isArray(result.value.rows) && result.value.rows.length;
  if (autoReturnArmed && autoReturnRows) {
    // Auto-return only once, when the first real document becomes available.
    // E385's remembered-row bootstrap uses jumpToRows instead of listRows, so
    // both row-bearing entry points must arm the same one-shot return.
    // A later refresh (status refresh, user browsing Engine) must not yank the
    // user out of the Engine view, and the setting is honored when it is off.
    autoReturnArmed = false;
    if (engineAutoClose) {
      setTimeout(() => {
        try { if (engineVisible) setEngineVisible(false); } catch (_) {}
      }, 350);
    }
  }
  if (process.env.SERAPI_DEBUG === '1') {
    const r = result && result.value;
    const shape = {
      ok: !!(result && result.ok),
      valueOk: !!(r && r.ok),
      rows: r && Array.isArray(r.rows) ? r.rows.length : -1,
      error: result && result.error ? redactResponseBody(String(result.error)).slice(0, 80) : '',
      valueType: typeof r,
      valueKeys: r && typeof r === 'object' ? Object.keys(r).slice(0, 8) : [],
      valueErr: r && r.err ? redactResponseBody(String(r.err)).slice(0, 80) : '',
    };
    console.log('[serapi] engine api', String(name || ''), JSON.stringify(shape));
  }
  return result;
});
ipcMain.handle('engine:lint', (_event, payload) => invokeEngineLint(payload));
ipcMain.on('i18n:catalog', (event) => {
  event.returnValue = getI18nPayload('electron');
});
// Methods the local workspace actually uses. Everything else the sidecar can
// do (legacy cookie file/DPAPI snapshots, dictionary mutation helpers, demo
// snapshot, ping/version) is not part of the renderer contract and is refused
// before it reaches the Python process (P1-04).
const RENDERER_SIDECAR_METHODS = new Set([
  'config.get', 'config.remember_server', 'config.forget_server', 'config.update',
  'workspace.normalize', 'workspace.normalize_segment', 'workspace.normalize_hits',
  'qa.config', 'dictionary.query', 'dictionary.personal.export',
  'dictionary.personal.replace', 'write.decide',
]);
ipcMain.handle('sidecar:call', async (event, method, params) => {
  const name = String(method || '');
  const owner = typeof workspace !== 'undefined' ? workspace : null;
  const ownerWc = owner && owner.webContents ? owner.webContents : null;
  const ownerDestroyed = ownerWc && typeof ownerWc.isDestroyed === 'function' ? ownerWc.isDestroyed() : false;
  if (!ownerWc || ownerDestroyed || !event || event.sender !== ownerWc) {
    return { ok: false, error: errorPayload('forbidden') };
  }
  if (!RENDERER_SIDECAR_METHODS.has(name)) {
    if (process.env.SERAPI_DEBUG === '1') console.log('[serapi] sidecar method refused:', name.slice(0, 80));
    return { ok: false, error: errorPayload('method-not-allowed') };
  }
  if (!sidecar) return { ok: false, error: errorPayload('sidecar-not-started') };
  try {
    const result = await sidecar.call(name, params || {});
    if (process.env.SERAPI_DEBUG === '1') console.log('[serapi] sidecar call', name, result && result.ok === false ? 'fail' : 'ok');
    return { ok: true, result };
  } catch (err) {
    if (process.env.SERAPI_DEBUG === '1') console.log('[serapi] sidecar call', name, 'error', String(err.message || err));
    return { ok: false, error: errorPayload(err) };
  }
});
ipcMain.on('perf:enabled', (event) => { event.returnValue = PERF_ENABLED ? 1 : 0; });
ipcMain.handle('perf:log', (_event, payload) => {
  if (!PERF_ENABLED) return { ok: false, error: 'perf-off' };
  let data;
  try {
    data = sanitizePerfPayload(payload);
    if (!data) return { ok: false, error: 'perf-bad-payload' };
    const size = JSON.stringify(data).length;
    if (size > 64 * 1024) return { ok: false, error: 'perf-too-large' };
    perfWrite({ type: 'workspace-perf', ...data });
    return { ok: true };
  } catch (_) {
    return { ok: false, error: 'perf-bad-payload' };
  }
});

ipcMain.handle('window:apply-chrome', () => {
  applyWindowChrome();
  return { ok: true };
});

ipcMain.handle('host:info', () => ({
  mode: 'electron-migration',
  version: app.getVersion(),
  perf: PERF_ENABLED,
  perfLogPath: PERF_ENABLED ? PERF_LOG_PATH : '',
  engineVisible,
  engineUrl: engine ? engine.webContents.getURL() : '',
  lastEngineEvent,
  build: (() => { try { return fs.statSync(app.getAppPath()).mtime.toISOString(); } catch (_) { return 'dev'; } })(),
  engineBridgeReady,
  sidecarReady,
}));
function versionParts(value) {
  return String(value || '').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
}

function compareVersions(a, b) {
  const pa = versionParts(a);
  const pb = versionParts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

function httpGetText(url, headers) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (err, value) => {
      if (settled) return;
      settled = true;
      if (err) reject(err); else resolve(value);
    };
    try {
      const req = electronNet.request({ method: 'GET', url });
      for (const [key, value] of Object.entries(headers || {})) req.setHeader(key, value);
      req.on('error', done);
      req.on('response', (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => done(null, {
          status: res.statusCode,
          text: data,
          headers: res.headers || {},
        }));
      });
      req.end();
    } catch (err) { done(err); }
  });
}

function decodeFeedText(value) {
  return String(value || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function fetchReleaseFeed() {
  // GitHub's API is rate-limited (60/h unauthenticated). The Atom feed has the
  // same release body and assets, and lets update checks survive HTTP 403.
  return httpGetText('https://github.com/Mameko230/serapi/releases.atom', {
    'User-Agent': 'Serapi-Electron/' + app.getVersion(),
    Accept: 'application/atom+xml',
  }).then(({ status, text }) => {
    if (status !== 200) throw new Error('HTTP ' + status);
    const entry = /<entry>([\s\S]*?)<\/entry>/i.exec(text);
    if (!entry) throw new Error('no-release-entry');
    const body = entry[1];
    const title = (/<title>([^<]+)<\/title>/i.exec(body) || [])[1] || '';
    const link = (/<link[^>]+href="([^"]+)"/i.exec(body) || [])[1] || '';
    const encoded = (/<content[^>]*>([\s\S]*?)<\/content>/i.exec(body) || [])[1] || '';
    const decoded = decodeFeedText(encoded);
    const plain = decoded
      .replace(/<h1[^>]*>/gi, '# ')
      .replace(/<h2[^>]*>/gi, '## ')
      .replace(/<h3[^>]*>/gi, '### ')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<\/(?:h\d|li|p)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const tag = String(title || '').trim();
    const version = tag.replace(/^v/i, '');
    const assets = [];
    const checksum = /(?:installer|portable):\s*([^\s]+\.exe)\s+([\d,]+)\s+bytes\s+SHA256\s+([0-9a-f]{64})/gi;
    let match = checksum.exec(plain);
    while (match) {
      assets.push({
        name: match[1],
        size: Number(String(match[2]).replace(/,/g, '')) || 0,
        digest: 'sha256:' + String(match[3]).toLowerCase(),
        browser_download_url: `https://github.com/Mameko230/serapi/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(match[1])}`,
      });
      match = checksum.exec(plain);
    }
    return {
      tag_name: tag,
      body: plain,
      html_url: link || 'https://github.com/Mameko230/serapi/releases/latest',
      draft: false,
      prerelease: false,
      assets,
    };
  });
}

function httpError(status, headers) {
  const err = new Error('HTTP ' + status);
  err.httpStatus = Number(status) || 0;
  const remaining = String((headers && (headers['x-ratelimit-remaining'] || headers['X-RateLimit-Remaining'])) || '');
  const reset = Number((headers && (headers['x-ratelimit-reset'] || headers['X-RateLimit-Reset'])) || 0);
  if (err.httpStatus === 403 && remaining === '0') {
    err.code = 'rate-limited';
    err.retryAt = reset > 0 ? reset * 1000 : Date.now() + 60 * 60 * 1000;
  }
  return err;
}

async function fetchReleaseApi() {
  const cached = readUpdateCache();
  const headers = {
    'User-Agent': 'Serapi-Electron/' + app.getVersion(),
    Accept: 'application/vnd.github+json',
  };
  if (cached && cached.apiEtag) headers['If-None-Match'] = String(cached.apiEtag);
  if (cached && cached.apiLastModified) headers['If-Modified-Since'] = String(cached.apiLastModified);
  const res = await httpGetText('https://api.github.com/repos/Mameko230/serapi/releases?per_page=20', headers);
  if (res.status === 304 && cached && cached.release) {
    releaseApiMeta = { etag: cached.apiEtag || '', lastModified: cached.apiLastModified || '' };
    return cached.release;
  }
  if (res.status !== 200) throw httpError(res.status, res.headers);
  releaseApiMeta = {
    etag: String((res.headers && res.headers.etag) || ''),
    lastModified: String((res.headers && res.headers['last-modified']) || ''),
  };
  const parsed = JSON.parse(res.text);
  if (!Array.isArray(parsed)) throw new Error('bad-release-list');
  const release = latestRelease(parsed);
  if (!release) throw new Error('no-release');
  return release;
}

function readUpdateCache() {
  try {
    const data = JSON.parse(fs.readFileSync(UPDATE_CACHE_PATH, 'utf8') || '{}');
    if (!data || typeof data !== 'object' || !data.release || !data.at) return null;
    return data;
  } catch (_) { return null; }
}

function writeUpdateCache(release, meta) {
  if (!release || !release.tag_name) return;
  try {
    const previous = readUpdateCache();
    const validators = meta || releaseApiMeta || {};
    const next = {
      at: Date.now(),
      release,
      apiEtag: validators.etag !== undefined ? String(validators.etag || '') : (previous && previous.apiEtag) || '',
      apiLastModified: validators.lastModified !== undefined ? String(validators.lastModified || '') : (previous && previous.apiLastModified) || '',
    };
    fs.mkdirSync(USER_DATA_DIR, { recursive: true });
    fs.writeFileSync(UPDATE_CACHE_PATH, JSON.stringify(next), 'utf8');
  } catch (_) {}
}

async function fetchLatestRelease(force) {
  const cached = readUpdateCache();
  const cacheFresh = cached && Date.now() - Number(cached.at || 0) < UPDATE_CACHE_TTL_MS
    && cached.release && cached.release.tag_name;
  let feedError = null;
  let feedRelease = null;
  try {
    feedRelease = await fetchReleaseFeed();
    // The Atom entry only carries the release body. Newer releases may have a
    // human-readable hash but no `installer:` line, so use the API asset digest
    // as a fallback instead of degrading to "no verifiable installer".
    if (updateInstaller(feedRelease)) {
      writeUpdateCache(feedRelease);
      return { release: feedRelease, source: 'atom' };
    }
  } catch (err) { feedError = err; }
  try {
    const release = await fetchReleaseApi();
    writeUpdateCache(release);
    return { release, source: 'api' };
  } catch (apiError) {
    if (feedRelease) {
      writeUpdateCache(feedRelease);
      return { release: feedRelease, source: 'atom' };
    }
    // The cache is a network-failure fallback only. Do not let it suppress a
    // newly published release during the TTL window.
    if (cacheFresh && !force) return { release: cached.release, source: 'cache' };
    const both = apiError && apiError.code === 'rate-limited'
      ? { message: 'rate-limited', code: 'rate-limited', retryAt: apiError.retryAt }
      : { message: `${feedError.message || feedError}; ${apiError.message || apiError}`.slice(0, 200) };
    both.feedError = String(feedError && (feedError.message || feedError) || '').slice(0, 120);
    throw Object.assign(new Error(both.message), both);
  }
}

function latestRelease(releases) {
  return (Array.isArray(releases) ? releases : [])
    .filter((release) => release && !release.draft && release.tag_name)
    .sort((a, b) => compareVersions(String(b.tag_name).replace(/^v/i, ''), String(a.tag_name).replace(/^v/i, '')))[0] || null;
}

// The exact installer triple resolved by main's most recent successful update
// check. downloadAndInstallUpdate only accepts this package: renderer-supplied
// URL/digest/version can no longer point at an arbitrary GitHub-hosted exe.
let officialInstaller = null;

function updateInstaller(release) {
  const assets = Array.isArray(release && release.assets) ? release.assets : [];
  const tagVersion = String(release && release.tag_name || '').replace(/^v/i, '');
  const asset = assets.find((item) => {
    const name = String(item && item.name || '');
    if (!/^Serapi-Setup-[\d.]+\.exe$/i.test(name)) return false;
    // The Setup filename carries its own version. A stale asset left on a
    // newer release (or an old `installer:` line in the Atom body) must not be
    // installed while the UI claims the newer version; only the Setup for this
    // release tag is installable.
    return !!tagVersion && name.slice('Serapi-Setup-'.length, -'.exe'.length) === tagVersion;
  });
  if (!asset) return null;
  const digest = String(asset.digest || '').trim().toLowerCase();
  return {
    name: String(asset.name || ''),
    url: String(asset.browser_download_url || ''),
    size: Number(asset.size) || 0,
    digest: /^sha256:[0-9a-f]{64}$/.test(digest) ? digest : '',
  };
}

function tomoshiInstalled() {
  try {
    const dir = path.join(app.getPath('home'), '.serapi', 'dictionaries', 'tomoshi');
    return fs.existsSync(path.join(dir, 'tomoshi.ifo')) || fs.existsSync(path.join(dir, 'tomoshi.dict.dz'));
  } catch (_) {
    return false;
  }
}

function releaseSummary(body) {
  const raw = String(body || '').trim();
  const marked = raw.match(/##\s*更新摘要\s*\n([\s\S]*?)(?=\n##\s|$)/i);
  const text = (marked ? marked[1] : raw)
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^[-*+]\s+/gm, '· ')
    .replace(/[*_`>]/g, '')
    .trim();
  return text.slice(0, 1800);
}

function updateMirrorUrls(url) {
  const configured = String(process.env.SERAPI_UPDATE_MIRRORS || '').split(',').map((x) => x.trim()).filter(Boolean);
  const defaults = ['https://ghproxy.net/', 'https://gh-proxy.com/'];
  const out = [];
  for (const prefix of configured.length ? configured : defaults) {
    const normalized = prefix.endsWith('/') ? prefix : prefix + '/';
    out.push(normalized + String(url || ''));
  }
  return Array.from(new Set(out));
}

function downloadUpdateFile(source, target, sender) {
  return new Promise((resolve, reject) => {
    let request = null;
    let settled = false;
    let received = 0;
    let lastSent = 0;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      try { if (request) request.abort(); } catch (_) {}
      if (err) reject(err); else resolve(value);
    };
    try {
      request = electronNet.request({ method: 'GET', url: source, redirect: 'follow' });
    } catch (err) { finish(err); return; }
    request.on('error', finish);
    request.on('response', (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        finish(new Error('HTTP ' + res.statusCode));
        return;
      }
      const total = Number(res.headers['content-length']) || 0;
      const out = fs.createWriteStream(target);
      const hash = crypto.createHash('sha256');
      out.on('error', finish);
      res.on('data', (chunk) => {
        received += chunk.length;
        hash.update(chunk);
        out.write(chunk);
        const now = Date.now();
        if (sender && !sender.isDestroyed() && now - lastSent > 250) {
          lastSent = now;
          sender.send('update:progress', {
            phase: 'download', source,
            received, total,
            percent: total ? Math.min(100, Math.round(received / total * 100)) : 0,
          });
        }
      });
      res.on('error', finish);
      res.on('end', () => {
        out.end(() => {
          if (sender && !sender.isDestroyed()) {
            sender.send('update:progress', {
              phase: 'download', source, received, total,
              percent: total ? 100 : 0,
            });
          }
          finish(null, hash.digest('hex'));
        });
      });
    });
    request.end();
  });
}

async function downloadAndInstallUpdate(sender, payload) {
  const version = String(payload && payload.version || '').replace(/[^0-9.]/g, '');
  const url = String(payload && payload.url || '');
  const expected = String(payload && payload.digest || '').toLowerCase().replace(/^sha256:/, '');
  const withTomoshi = !!(payload && payload.tomoshi);
  let parsed = null;
  try { parsed = new URL(url); } catch (_) {}
  const allowedHosts = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
  if (!version || !parsed || parsed.protocol !== 'https:' || !allowedHosts.has(parsed.hostname)) {
    return { ok: false, error: 'invalid-update' };
  }
  if (!/^[0-9a-f]{64}$/.test(expected)) return { ok: false, error: 'missing-digest' };
  // Only a Windows Setup is available: do not download ~140 MB just to reject
  // the platform afterwards. Non-Windows hosts open the Release page instead.
  if (process.platform !== 'win32') return { ok: false, error: 'unsupported-platform' };
  const official = officialInstaller;
  const officialDigest = String(official && official.digest || '').toLowerCase().replace(/^sha256:/, '');
  if (!official || !officialDigest
      || version !== String(official.version || '')
      || url !== String(official.url || '')
      || expected !== officialDigest) {
    return { ok: false, error: 'invalid-update' };
  }
  const stamp = `${process.pid}-${Date.now()}`;
  const baseName = `Serapi-Setup-${version}-${stamp}`;
  const dirs = [
    app.getPath('temp'),
    path.join(USER_DATA_DIR, 'updates'),
    app.getPath('downloads'),
  ];
  const targets = [];
  const seenDirs = new Set();
  for (const dir of dirs) {
    try {
      const key = path.resolve(dir);
      if (seenDirs.has(key)) continue;
      seenDirs.add(key);
      fs.mkdirSync(dir, { recursive: true });
      targets.push(path.join(dir, baseName + '.part'));
    } catch (_) {}
  }
  const sources = [url, ...updateMirrorUrls(url)];
  let lastError = '';
  let permissionOnly = true;
  if (!targets.length) return { ok: false, error: 'download-path-unavailable', code: 'permission' };
  for (const target of targets) {
    const finalTarget = target.replace(/\.part$/, '.exe');
    for (const source of sources) {
      try {
        if (sender && !sender.isDestroyed()) {
          sender.send('update:progress', { phase: 'source', source, percent: 0 });
        }
        const hash = await downloadUpdateFile(source, target, sender);
        if (!hash || hash !== expected) throw new Error('checksum-mismatch');
        fs.renameSync(target, finalTarget);
        if (sender && !sender.isDestroyed()) sender.send('update:progress', { phase: 'verified', percent: 100 });
        // Tomoshi is opt-in only: forward /tomoshi only when the update UI
        // checkbox was selected. A plain /S never installs any dictionary.
        const installerArgs = withTomoshi ? ['/S', '/tomoshi'] : ['/S'];
        const child = spawn(finalTarget, installerArgs, { detached: true, stdio: 'ignore', windowsHide: true });
        child.unref();
        if (sender && !sender.isDestroyed()) sender.send('update:progress', { phase: 'installing', percent: 100 });
        setTimeout(() => { try { app.quit(); } catch (_) {} }, 500);
        return { ok: true, installing: true };
      } catch (err) {
        lastError = String(err && err.message || err).slice(0, 160);
        if (!/EPERM|EACCES|permission|path-unavailable/i.test(lastError)) permissionOnly = false;
        try { if (fs.existsSync(target)) fs.unlinkSync(target); } catch (_) {}
        try { if (fs.existsSync(finalTarget)) fs.unlinkSync(finalTarget); } catch (_) {}
      }
    }
  }
  if (permissionOnly) return { ok: false, error: lastError || 'download-path-permission', code: 'permission' };
  return { ok: false, error: lastError || 'download-failed' };
}

async function checkForUpdates(showDialog, options) {
  try {
    const { release, source } = await fetchLatestRelease(!!(options && options.force));
    if (!release) throw new Error('no-release');
    const latest = String(release.tag_name).replace(/^v/i, '');
    const current = String(app.getVersion());
    const newer = compareVersions(latest, current) > 0;
    // The downloadable Setup is Windows-only; other platforms (macOS is paused)
    // fall back to opening the Release page rather than downloading an installer
    // they cannot run.
    const installer = process.platform === 'win32' ? updateInstaller(release) : null;
    const hasTomoshi = tomoshiInstalled();
    // Bind renderer-initiated downloads to this exact official package. A
    // later check that has no installable newer release clears the binding.
    officialInstaller = newer && installer && installer.url && installer.digest
      ? { version: latest, url: installer.url, digest: installer.digest }
      : null;
    const result = {
      ok: true, current, latest, newer,
      url: String(release.html_url || 'https://github.com/Mameko230/serapi/releases/latest'),
      installer,
      notes: releaseSummary(release.body),
      source,
      tomoshiInstalled: hasTomoshi,
    };
    if (showDialog) {
      const canInstall = newer && !!(installer && installer.url && installer.digest);
      const detail = !newer
        ? `当前版本 ${current} 已是最新（远端 ${latest}）。`
        : canInstall
          ? `当前版本 ${current}，最新版本 ${latest}。\n是否下载并安装？${!hasTomoshi ? '\n\n可选：同时安装 Tomoshi 完整日中词典（约 19 MB）；勾选后会在更新时静默安装。' : ''}`
          : `当前版本 ${current}，最新版本 ${latest}。\n此版本没有可校验的安装包，将打开 GitHub Release 页面。`;
      const dialogOptions = {
        type: 'info', title: 'Serapi 更新', message: newer ? '发现新版本' : '已是最新版本',
        detail, buttons: newer ? [canInstall ? '下载并安装' : '打开下载页', '稍后'] : ['确定'], defaultId: 0, cancelId: 1,
      };
      if (canInstall && !hasTomoshi) {
        dialogOptions.checkboxLabel = '同时安装 Tomoshi 完整日中词典（约 19 MB）';
        dialogOptions.checkboxChecked = false;
      }
      const answer = await dialog.showMessageBox(win, dialogOptions);
      if (newer && answer.response === 0) {
        if (canInstall) {
          // The tray dialog has no progress/toast surface of its own: wait for
          // the result and report failures here instead of resolving silently
          // (the renderer overlay handles its own error toast).
          let outcome = null;
          try {
            outcome = await downloadAndInstallUpdate(win && win.webContents, {
              version: latest, url: installer.url, digest: installer.digest,
              tomoshi: !!(answer.checkboxChecked && !hasTomoshi),
            });
          } catch (err) {
            outcome = { ok: false, error: String(err && err.message || err).slice(0, 160) };
          }
          if (!outcome || !outcome.ok) {
            await dialog.showMessageBox(win, {
              type: 'warning', title: 'Serapi 更新', message: '更新未启动',
              detail: `下载或校验安装包失败：${String(outcome && outcome.error || '未知错误').slice(0, 160)}`,
              buttons: ['确定'],
            });
          }
        } else if (result.url) {
          // Electron's shell.openExternal resolves undefined on success and
          // rejects on failure, so only the rejection means it did not open.
          let opened = true;
          try { await shell.openExternal(result.url); } catch (_) { opened = false; }
          if (!opened) {
            await dialog.showMessageBox(win, {
              type: 'warning', title: 'Serapi 更新', message: '无法打开下载页',
              detail: '请稍后重试，或手动访问 GitHub Release 页面。',
              buttons: ['确定'],
            });
          }
        }
      }
    }
    return result;
  } catch (err) {
    if (showDialog) {
      await dialog.showMessageBox(win, {
        type: 'warning', title: 'Serapi 更新', message: '检查更新失败',
        detail: String(err && err.message || err).slice(0, 160), buttons: ['确定'],
      });
    }
    return {
      ok: false,
      error: String(err && err.message || err).slice(0, 160),
      code: String(err && err.code || ''),
      status: Number(err && err.httpStatus) || 0,
      retryAt: Number(err && err.retryAt) || 0,
    };
  }
}

ipcMain.handle('host:check-update', (_event, options) => checkForUpdates(false, options || {}));
ipcMain.handle('host:download-update', (event, payload) => downloadAndInstallUpdate(event.sender, payload));
const BACKGROUND_IMAGE_PATH = path.join(USER_DATA_DIR, 'background-image');
const BACKGROUND_META_PATH = path.join(USER_DATA_DIR, 'background-meta.json');
// Older builds stored the window background as bg.png/bg.jpg/bg.jpeg in the
// same user-data dir. They are only an import source: once the user chooses a
// new image or clears the background they must not resurface on the next start.
const LEGACY_BACKGROUND_FILES = [['bg.png', 'image/png'], ['bg.jpg', 'image/jpeg'], ['bg.jpeg', 'image/jpeg']];

function removeLegacyBackgroundFiles() {
  let failed = false;
  for (const [name] of LEGACY_BACKGROUND_FILES) {
    try { fs.unlinkSync(path.join(USER_DATA_DIR, name)); }
    catch (err) { if (err && err.code !== 'ENOENT') failed = true; }
  }
  return !failed;
}

function readPersistedBackground() {
  try {
    if (!fs.existsSync(BACKGROUND_IMAGE_PATH)) {
      // Older builds stored the image as bg.png/bg.jpg in the same user-data
      // dir. Import it once so upgrades from those builds keep their background.
      for (const [name, mime] of LEGACY_BACKGROUND_FILES) {
        const legacy = path.join(USER_DATA_DIR, name);
        if (fs.existsSync(legacy) && fs.statSync(legacy).isFile()) {
          return { ok: true, dataUrl: `data:${mime};base64,${fs.readFileSync(legacy).toString('base64')}`, config: {} };
        }
      }
      return { ok: true, dataUrl: '', config: {} };
    }
    const meta = JSON.parse(fs.readFileSync(BACKGROUND_META_PATH, 'utf8') || '{}');
    const image = fs.readFileSync(BACKGROUND_IMAGE_PATH);
    const mime = /^image\/(png|jpeg|webp)$/.test(String(meta.mime || '')) ? meta.mime : 'image/png';
    return {
      ok: true,
      dataUrl: `data:${mime};base64,${image.toString('base64')}`,
      config: meta.config && typeof meta.config === 'object' ? meta.config : {},
    };
  } catch (_) {
    return { ok: true, dataUrl: '', config: {} };
  }
}

function writePersistedBackground(dataUrl, config) {
  const text = String(dataUrl || '');
  if (!text) {
    let failed = !removeLegacyBackgroundFiles();
    for (const target of [BACKGROUND_IMAGE_PATH, BACKGROUND_META_PATH]) {
      try { fs.unlinkSync(target); } catch (err) { if (err && err.code !== 'ENOENT') failed = true; }
    }
    // An explicit clear must be truthful: if a file could not be removed the
    // old background would come back on the next launch.
    return failed ? { ok: false, error: 'background-clear-failed' } : { ok: true };
  }
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(text);
  if (!match) return { ok: false, error: 'bad-background-data' };
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > 8 * 1024 * 1024) return { ok: false, error: 'background-too-large' };
  try {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true });
    fs.writeFileSync(BACKGROUND_IMAGE_PATH, bytes);
    fs.writeFileSync(BACKGROUND_META_PATH, JSON.stringify({
      mime: match[1],
      config: config && typeof config === 'object' ? config : {},
      updatedAt: new Date().toISOString(),
    }, null, 1), 'utf8');
    // The new image now owns the background; retire the legacy import files so
    // they cannot reappear if the new image is later cleared/removed.
    removeLegacyBackgroundFiles();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

ipcMain.handle('host:load-background', () => readPersistedBackground());
ipcMain.handle('host:save-background', (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  return writePersistedBackground(data.dataUrl, data.config);
});
ipcMain.handle('host:pick-background', async () => {
  try {
    const result = await dialog.showOpenDialog(win, {
      title: '选择窗口背景图片',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    if (result.canceled || !result.filePaths || !result.filePaths[0]) return { ok: false, canceled: true };
    const file = result.filePaths[0];
    const stat = fs.statSync(file);
    if (stat.size > 8 * 1024 * 1024) return { ok: false, error: '图片超过 8MB' };
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
    const data = fs.readFileSync(file).toString('base64');
    return { ok: true, dataUrl: 'data:' + mime + ';base64,' + data };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
});
let engineProjectInfoCache = { url: '', at: 0, data: null };

async function readEngineProjectInfo() {
  if (!engine) return { ok: false, error: 'engine-not-ready' };
  let pageUrl = '';
  try { pageUrl = String(engine.webContents.getURL() || ''); } catch (_) {}
  if (!pageUrl) return { ok: false, error: 'no-engine-url' };
  if (engineProjectInfoCache.url === pageUrl && Date.now() - engineProjectInfoCache.at < 10000) {
    return engineProjectInfoCache.data;
  }
  let parsed;
  try { parsed = new URL(pageUrl); } catch (_) { return { ok: false, error: 'bad-engine-url' }; }
  const match = parsed.pathname.match(/^(\/memoqweb\/editor)(\/projects\/[^/]+\/docs\/[^/]+)/);
  if (!match || !/^https?:$/.test(parsed.protocol)) return { ok: false, error: 'not-editor-page' };
  const apiUrl = parsed.origin + match[1] + '/api/translation' + match[2] + '/info';
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  try {
    const profile = profileForSession();
    const cookies = await profile.cookies.get({ url: parsed.origin });
    const csrf = (cookies || []).find((cookie) => cookie && cookie.name === 'X-CSRF-TOKEN');
    if (csrf && csrf.value) headers['X-CSRF-TOKEN'] = csrf.value;
    const response = await profile.fetch(apiUrl, { method: 'GET', headers });
    if (!response.ok) return { ok: false, error: 'info-http-' + response.status };
    const info = await response.json();
    const project = info && info.project || {};
    const documentInfo = info && info.document || {};
    const rawCounts = documentInfo.counts || {};
    const counts = {};
    for (const key of ['rows', 'words', 'characters']) {
      const value = Number(rawCounts[key]);
      if (Number.isFinite(value) && value >= 0) counts[key] = value;
    }
    const data = {
      ok: true,
      project: String(project.name || '').slice(0, 200),
      file: String(documentInfo.name || '').slice(0, 200),
      sourceLang: String((project.sourceLang && project.sourceLang.code) || '').slice(0, 40),
      targetLang: String((documentInfo.targetLang && documentInfo.targetLang.code) || '').slice(0, 40),
      counts,
    };
    engineProjectInfoCache = { url: pageUrl, at: Date.now(), data };
    return data;
  } catch (err) {
    return { ok: false, error: String(err && err.message || err).slice(0, 160) };
  }
}

ipcMain.handle('host:project-info', () => readEngineProjectInfo());

ipcMain.handle('host:open-external', async (_event, url) => {
  const text = String(url || '');
  if (!/^https?:\/\//i.test(text)) return false;
  try { await shell.openExternal(text); return true; } catch (_) { return false; }
});

let perfMetricsTimer = null;
function startPerfMetrics() {
  if (!PERF_ENABLED || perfMetricsTimer) return;
  const processIds = () => ({
    browser: process.pid,
    engine: engine && !engine.webContents.isDestroyed() ? engine.webContents.getOSProcessId() : 0,
    workspace: workspace && !workspace.webContents.isDestroyed() ? workspace.webContents.getOSProcessId() : 0,
  });
  perfWrite({
    type: 'perf-start',
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    platform: process.platform,
    arch: process.arch,
    cpus: os.cpus().length,
    totalMemMB: Math.round(os.totalmem() / 1048576),
    logPath: PERF_LOG_PATH,
    pids: processIds(),
  });
  perfMetricsTimer = setInterval(() => {
    try {
      const metrics = app.getAppMetrics().map((m) => ({
        type: m.type,
        pid: m.pid,
        cpu: Number(((m.cpu && m.cpu.percentCPUUsage) || 0).toFixed(1)),
        memMB: Math.round(((m.memory && m.memory.workingSetSize) || 0) / 1024),
      }));
      perfWrite({ type: 'app-metrics', pids: processIds(), metrics });
    } catch (_) {}
  }, 5000);
  if (perfMetricsTimer.unref) perfMetricsTimer.unref();
}

app.whenReady().then(async () => {
  if (process.platform === 'darwin' && app.dock) {
    try { app.dock.setIcon(path.join(__dirname, 'assets', 'icon-256.png')); } catch (_) {}
  }
  if (!SINGLE_INSTANCE_DISABLED && INSTANCE_PIPE && !(await acquireInstancePipe())) {
    app.quit();
    return;
  }
  // A dedicated, persisted profile is the Electron equivalent of the
  // QWebEngineProfile used by the current PyQt app. It will be shared by the
  // workspace and the memoQ engine View.
  const profile = session.fromPartition('persist:serapi');
  if (NET_LOG_PATH) attachNetLog(profile, path.resolve(NET_LOG_PATH));
  // A profile from an older Chromium major dies here, once, before any window
  // talks to memoQ: its stale cookie jar is exactly the 400 we chased.
  if (PROFILE_MIGRATION) await clearStaleLoginState(profile, PROFILE_MIGRATION);
  try { profile.cookies.on('changed', () => scheduleSessionCookiePromotion(profile)); } catch (_) {}
  // Keep the UA consistent with the actual Chromium build. A spoofed version
  // mismatch (UA 158 vs Chromium 156 client hints) makes memoQ reject login.
  // The OS token follows the real platform; SERAPI_UA overrides it for A/B runs.
  const uaOverride = String(process.env.SERAPI_UA || '').trim();
  if (uaOverride) {
    profile.setUserAgent(uaOverride);
    console.log('[serapi] engine UA from SERAPI_UA');
  } else {
    const systemVersion = (() => {
      try { return typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : ''; }
      catch (_) { return ''; }
    })();
    profile.setUserAgent(netTrust.buildUserAgent({
      platform: process.platform,
      chromeVersion: process.versions.chrome,
      macVersion: systemVersion,
    }));
  }
  installNetworkTrust(profile);
  removeCookieSnapshots();
  if (!ISOLATED_PROFILE) {
    const marker = readProfileMarker();
    if (!marker || PROFILE_MIGRATION || Number(marker.chromiumMajor || 0) !== CHROMIUM_MAJOR) {
      writeProfileMarker();
    }
  }
  startSidecar();
  createWindow();
  startPerfMetrics();
  // ready-to-show can be skipped when the window is presented by the
  // did-finish-load fallback; make one tray attempt unconditional.
  setTimeout(() => { if (!tray) createTray(); }, 2600);
  try {
    globalShortcut.register('CommandOrControl+Shift+W', async () => {
      let welcomeOpen = false;
      try {
        if (workspace && !workspace.webContents.isDestroyed()) {
          welcomeOpen = await workspace.webContents.executeJavaScript(
            "Boolean(document.querySelector('#welcome') && !document.querySelector('#welcome').hidden)", true);
        }
      } catch (_) {}
      if (welcomeOpen) {
        try {
          if (workspace && !workspace.webContents.isDestroyed()) {
            workspace.webContents.send('workspace:close-welcome');
          }
        } catch (_) {}
        setEngineVisible(false);
        return;
      }
      if (engineVisible) setEngineVisible(false);
      else { autoReturnArmed = false; setEngineVisible(true); }
    });
  } catch (err) {
    console.error('[serapi] global shortcut failed:', err);
  }
  app.on('activate', () => {
    // macOS single-instance is enforced by the OS: launching the app again
    // while it runs does not spawn a second process and does not fire
    // 'second-instance', it just activates this one. Closing the window only
    // hides it, so a reopen has to show it back or the app looks dead.
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showWindow();
  });
  const gracefulQuitMs = Number(process.env.SERAPI_GRACEFUL_QUIT_MS || 0);
  if (gracefulQuitMs > 0) setTimeout(() => { app.quit(); }, gracefulQuitMs);
});

app.on('window-all-closed', () => {
  // Keep the host alive in the tray; explicit Quit is the only exit.
});
app.on('second-instance', () => {
  showWorkspace();
});
app.on('will-quit', () => {
  if (instancePipeServer) { try { instancePipeServer.close(); } catch (_) {} instancePipeServer = null; }
  if (fallbackLocked) {
    try { fs.unlinkSync(FALLBACK_LOCK); } catch (_) {}
    fallbackLocked = false;
  }
  try { globalShortcut.unregisterAll(); } catch (_) {}
  if (tray) { try { tray.destroy(); } catch (_) {} tray = null; }
});
app.on('before-quit', (event) => {
  isQuitting = true;
  if (sidecar) sidecar.close();
  if (cookieFlushDone) return;
  cookieFlushDone = true;
  // Force Chromium's Network/Cookies store to disk before the process exits.
  try {
    event.preventDefault();
    session.fromPartition('persist:serapi').cookies.flushStore()
      .catch(() => {})
      .finally(() => { app.quit(); });
  } catch (_) {}
});
