// Workspace preload: the only host API exposed to the local Web UI.
const { contextBridge, ipcRenderer } = require('electron');

let perfEnabled = false;
try { perfEnabled = ipcRenderer.sendSync('perf:enabled') === 1; } catch (_) {}

function lookup(messages, locale, key) {
  const catalog = messages[locale];
  return catalog && Object.prototype.hasOwnProperty.call(catalog, key) ? catalog[key] : null;
}

function formatText(text, params, onMissing) {
  // An unresolved placeholder must never reach the user: drop it instead of
  // printing "{host}". Missing parameters are the catalog's bug, not the user's.
  const values = params && typeof params === 'object' ? params : {};
  return String(text).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (match, name) => {
    if (Object.prototype.hasOwnProperty.call(values, name)) return String(values[name]);
    if (typeof onMissing === 'function') onMissing(name);
    return '';
  });
}

function translate(payload, key, params) {
  const name = String(key || '');
  if (!name || !payload) return '';
  const report = (missing) => console.warn(
    `i18n: "${name}" is missing parameter "${missing}"; placeholder dropped`,
  );
  const chain = [payload.locale, payload.fallback, payload.source];
  for (const loc of chain) {
    if (!loc) continue;
    const text = lookup(payload.messages || {}, loc, name);
    if (text !== null) return formatText(text, params, report);
  }
  return '';
}

// Sidecar error codes → `electron.error.<code>`, generic fallback. This mirrors
// electron/error-codes.js: a sandboxed preload cannot require local modules.
const ERROR_KEY_PREFIX = 'error.';
const ERROR_GENERIC_KEY = ERROR_KEY_PREFIX + 'generic';
const ERROR_CODE_RE = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

function errorCode(value) {
  const code = String(value == null ? '' : value).trim().toLowerCase();
  return code && code.length <= 64 && ERROR_CODE_RE.test(code) ? code : '';
}

function normalizeError(input) {
  if (typeof input === 'string') return { code: errorCode(input), params: {} };
  if (!input || typeof input !== 'object') return { code: '', params: {} };
  const source = input.sidecar && typeof input.sidecar === 'object' ? input.sidecar : input;
  const nested = source.error && typeof source.error === 'object' && !Array.isArray(source.error)
    ? source.error
    : null;
  const code = errorCode(nested
    ? (nested.code || nested.error)
    : (source.code || source.error || source.message));
  const params = (nested ? nested.params : source.params) || {};
  return { code, params: typeof params === 'object' ? params : {} };
}

function translateError(input) {
  const info = normalizeError(input);
  const own = info.code ? translate(i18nPayload, ERROR_KEY_PREFIX + info.code, info.params) : '';
  if (own) return own;
  const generic = translate(i18nPayload, ERROR_GENERIC_KEY, { code: info.code || 'unknown' });
  if (generic) return generic;
  // Mirror the main process: a catalog gap must not surface the raw sidecar
  // code in the UI. Sandboxed preloads cannot require ./i18n, so the two copies
  // are kept in sync by contract assertions instead.
  try {
    console.warn('[i18n] no error text for code:', String(info.code || 'unknown').slice(0, 80));
  } catch (_) {}
  return '';
}

function loadCatalog() {
  try {
    const payload = ipcRenderer.sendSync('i18n:catalog');
    return payload && typeof payload === 'object' ? payload : null;
  } catch (_) {
    return null;
  }
}

const i18nPayload = loadCatalog();

contextBridge.exposeInMainWorld('serapiHost', {
  perf: perfEnabled,
  perfLog: (payload) => ipcRenderer.invoke('perf:log', payload || {}),
  showEngine: () => ipcRenderer.invoke('engine:show'),
  reloadEngine: () => ipcRenderer.invoke('engine:reload'),
  hideEngine: () => ipcRenderer.invoke('engine:hide'),
  loadEngine: (url, options) => ipcRenderer.invoke('engine:load', String(url), { show: !(options && options.show === false) }),
  invokeEngineApi: (method, args) => ipcRenderer.invoke('engine:api', String(method), args || []),
  lintEngine: (payload) => ipcRenderer.invoke('engine:lint', payload || {}),
  sidecar: {
    call: (method, params) => ipcRenderer.invoke('sidecar:call', String(method), params || {}),
  },
  rememberServer: (url, name) => ipcRenderer.invoke('config:remember', { url, name }),
  applyWindowChrome: () => ipcRenderer.invoke('window:apply-chrome'),
  updateUiConfig: (patch) => ipcRenderer.invoke('config:update-ui', patch || {}),
  onEngineEvent: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('engine:event', listener);
    return () => ipcRenderer.removeListener('engine:event', listener);
  },
  platform: process.platform,
  info: () => ipcRenderer.invoke('host:info'),
  onWindowState: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('window:state', listener);
    return () => ipcRenderer.removeListener('window:state', listener);
  },
  checkUpdate: (options) => ipcRenderer.invoke('host:check-update', options || {}),
  downloadUpdate: (payload) => ipcRenderer.invoke('host:download-update', payload || {}),
  onUpdateProgress: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('update:progress', listener);
    return () => ipcRenderer.removeListener('update:progress', listener);
  },
  onCloseWelcome: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = () => handler();
    ipcRenderer.on('workspace:close-welcome', listener);
    return () => ipcRenderer.removeListener('workspace:close-welcome', listener);
  },
  projectInfo: () => ipcRenderer.invoke('host:project-info'),
  openExternal: (url) => ipcRenderer.invoke('host:open-external', String(url)),
  pickBackground: () => ipcRenderer.invoke('host:pick-background'),
  loadBackground: () => ipcRenderer.invoke('host:load-background'),
  saveBackground: (payload) => ipcRenderer.invoke('host:save-background', payload || {}),
  setEngineAutoClose: (enabled) => ipcRenderer.invoke('engine:auto-close', enabled !== false),
});

// Renderer-side i18n: catalog data plus t(); no copy lives in workspace/.
contextBridge.exposeInMainWorld('serapiI18n', {
  locale: i18nPayload ? i18nPayload.locale : 'zh-CN',
  messages: i18nPayload && i18nPayload.messages ? i18nPayload.messages : {},
  t: (key, params) => translate(i18nPayload, key, params),
  error: (input) => translateError(input),
});
