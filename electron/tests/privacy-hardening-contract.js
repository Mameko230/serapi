// P2 hardening guards: workspace CSP (P2-04), diagnostic-env surface (P2-05),
// perf:log schema (P2-08), removed host:capture (P2-09), hashed certificate log
// tags (P2-10) and the SERAPI_NET_LOG body opt-in docs (P2-11).
// All behavior tests run real main.js slices with synthetic data; no network,
// no Electron runtime.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const repo = path.join(root, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
const netTrust = require('../net-trust');
const workspaceHtml = fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const contributing = fs.readFileSync(path.join(repo, 'CONTRIBUTING.md'), 'utf8');
const checklist = fs.readFileSync(path.join(repo, 'docs', 'AGENT_CHECKLIST.md'), 'utf8');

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
// P2-04: workspace CSP. All scripts/link assets are same-directory files, there
// are no inline scripts/handlers; inline style attributes need style-src
// 'unsafe-inline'; images use data:/blob:; fonts are local/data. No fetch/XHR/
// WebSocket/eval/iframe exists in the workspace sources, so connect-src 'none'
// and script-src 'self' (without unsafe-eval/unsafe-inline) are compatible.
// ---------------------------------------------------------------------------
function testWorkspaceCsp() {
  const meta = /<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i.exec(workspaceHtml);
  assert.ok(meta, 'index.html carries a Content-Security-Policy meta tag');
  const contentMatch = /\bcontent="([^"]*)"/i.exec(meta[0]) || /\bcontent='([^']*)'/i.exec(meta[0]);
  assert.ok(contentMatch, 'the CSP meta has a content attribute');
  const directives = new Map();
  for (const part of contentMatch[1].split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length) directives.set(tokens[0].toLowerCase(), tokens.slice(1));
  }
  const tokens = (name) => directives.get(name) || [];
  assert.ok(tokens('default-src').includes("'none'"), 'default-src is none');
  const script = tokens('script-src');
  assert.ok(script.includes("'self'"), 'script-src allows the local workspace scripts');
  assert.ok(!script.includes("'unsafe-eval'"), 'script-src forbids unsafe-eval');
  assert.ok(!script.includes("'unsafe-inline'"), 'script-src forbids inline scripts');
  assert.ok(!script.includes('*') && !script.some((t) => /^(?:https?:|data:|blob:)/i.test(t)),
    'script-src has no wildcard/remote/data origins');
  const style = tokens('style-src');
  assert.ok(style.includes("'self'") && style.includes("'unsafe-inline'"),
    'style-src allows local stylesheets and the existing inline style attributes');
  const img = tokens('img-src');
  assert.ok(img.includes("'self'") && img.includes('data:') && img.includes('blob:'),
    'img-src covers local icons, data: URLs and object URLs used by backgrounds/assets');
  const font = tokens('font-src');
  assert.ok(font.includes("'self'") && font.includes('data:'), 'font-src covers local and data fonts');
  assert.ok(tokens('connect-src').includes("'none'"), 'connect-src is none (workspace uses IPC only)');
  assert.ok(tokens('object-src').includes("'none'"), 'object-src is none');
  assert.ok(tokens('base-uri').includes("'none'"), 'base-uri is none');
  assert.ok(tokens('form-action').includes("'none'"), 'form-action is none');
  assert.ok(!contentMatch[1].includes('unsafe-eval'), 'the CSP never allows unsafe-eval');

  // Compatibility evidence from the current markup/sources.
  const metaAt = workspaceHtml.indexOf('http-equiv="Content-Security-Policy"');
  const firstScript = workspaceHtml.search(/<script\b/i);
  const firstLink = workspaceHtml.search(/<link\b/i);
  assert.ok(metaAt > 0 && metaAt < firstScript && metaAt < firstLink,
    'the CSP meta appears in <head> before any script or stylesheet link');
  assert.equal((workspaceHtml.match(/<script(?![^>]*\bsrc=)[^>]*>/gi) || []).length, 0,
    'there are no inline <script> blocks that script-src self would block');
  assert.equal((workspaceHtml.match(/\son[a-z]+\s*=/gi) || []).length, 0,
    'there are no inline event-handler attributes');
  const inlineStyleAttrs = (workspaceHtml.match(/\sstyle\s*=/gi) || []).length;
  assert.ok(inlineStyleAttrs > 0 && style.includes("'unsafe-inline'"),
    'existing inline style attributes are permitted by style-src unsafe-inline');
  const scriptSrcs = [...workspaceHtml.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]);
  assert.ok(scriptSrcs.length >= 80, 'the workspace still loads its external script graph');
  for (const src of scriptSrcs) {
    assert.ok(!/^(?:https?:|data:|javascript:)/i.test(src), `external script stays local: ${src}`);
    assert.ok(fs.existsSync(path.join(root, 'workspace', src)), `local script exists: ${src}`);
  }
  const hrefs = [...workspaceHtml.matchAll(/<link[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]);
  for (const href of hrefs) {
    assert.ok(!/^(?:https?:|data:|javascript:)/i.test(href), `stylesheet/icon stays local: ${href}`);
    assert.ok(fs.existsSync(path.join(root, 'workspace', href)), `local asset exists: ${href}`);
  }
  assert.equal((workspaceHtml.match(/<iframe\b/gi) || []).length, 0, 'no iframes in workspace');
  const jsDir = path.join(root, 'workspace');
  for (const file of fs.readdirSync(jsDir)) {
    if (!file.endsWith('.js')) continue;
    const source = fs.readFileSync(path.join(jsDir, file), 'utf8');
    assert.ok(!/\bnew\s+Worker\s*\(/.test(source), `no Web Worker in ${file}`);
    assert.ok(!/\beval\s*\(|new\s+Function\s*\(/.test(source), `no eval/new Function in ${file}`);
  }
}

// ---------------------------------------------------------------------------
// P2-05: diagnostics env.
// ---------------------------------------------------------------------------
function remoteDebugSwitches(isPackaged, env) {
  const switches = [];
  const sandbox = {
    process: { env, platform: 'linux', argv: [] },
    app: {
      isPackaged,
      commandLine: { appendSwitch(name, value) { switches.push([name, value]); } },
      disableHardwareAcceleration() {},
    },
    shouldDisableHardwareAcceleration: () => false,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('const remoteDebugPort =', "if (process.platform === 'win32') {"),
    context, { filename: 'main.js#remote-debug-gate' });
  return switches;
}

function testDiagnosticEnv() {
  // SERAPI_REMOTE_DEBUG: unpacked/dev only; loopback origins only.
  assert.deepEqual(remoteDebugSwitches(true, { SERAPI_REMOTE_DEBUG: '9333' }), [],
    'a packaged build ignores SERAPI_REMOTE_DEBUG');
  const dev = remoteDebugSwitches(false, { SERAPI_REMOTE_DEBUG: '9333' });
  assert.deepEqual(dev.map((s) => s[0]).sort(), ['remote-allow-origins', 'remote-debugging-port'],
    'an unpacked run opens the port and its allowlist');
  assert.equal(dev.find((s) => s[0] === 'remote-debugging-port')[1], '9333');
  const origins = String(dev.find((s) => s[0] === 'remote-allow-origins')[1]);
  assert.notEqual(origins, '*', 'the wildcard origin allowlist is gone');
  const originList = origins.split(',');
  assert.ok(originList.length >= 1 && originList.every((o) => /^http:\/\/(?:127\.0\.0\.1|localhost):9333$/.test(o)),
    'only loopback origins for the chosen port are allowed: ' + origins);
  assert.deepEqual(remoteDebugSwitches(false, { SERAPI_REMOTE_DEBUG: 'abc' }), [],
    'a non-numeric port does nothing');
  assert.ok(!main.includes("appendSwitch('remote-allow-origins', '*')"), 'no wildcard origin switch remains');

  // SERAPI_ENGINE_INVOKE: only a safe shape is printed, never result text.
  const shapeSandbox = { console: silentConsole(), JSON, String, Object, Array, Number };
  const shapeContext = vm.createContext(shapeSandbox);
  vm.runInContext(mainSlice('function engineInvokeShape(result) {', 'async function injectBridge(targetView) {'),
    shapeContext, { filename: 'main.js#engine-invoke-shape' });
  const secretValue = {
    ok: true,
    value: { rows: [{ src: 'SYNTHETIC_SECRET_SOURCE_TEXT', tgt: 'SYNTHETIC_SECRET_TARGET_TEXT' }], total: 1 },
  };
  const shape = shapeSandbox.engineInvokeShape(secretValue);
  const shapeJson = JSON.stringify(shape);
  assert.equal(shape.ok, true);
  assert.equal(shape.valueType, 'object');
  assert.deepEqual(Array.from(shape.valueKeys), ['rows', 'total']);
  assert.ok(shape.size > 0);
  assert.ok(!shapeJson.includes('SYNTHETIC_SECRET'), 'invoke shape never includes result content');
  assert.equal(shape.error, '');
  const errShape = shapeSandbox.engineInvokeShape({ ok: false, error: 'boom https://memoq.invalid/projects/secret' });
  assert.equal(errShape.error, 'error', 'free-form error text is reduced to a safe marker');
  assert.ok(!JSON.stringify(errShape).includes('memoq.invalid'));
  const codeShape = shapeSandbox.engineInvokeShape({ ok: false, error: 'engine-api-timeout' });
  assert.equal(codeShape.error, 'engine-api-timeout', 'known safe error codes survive');
  assert.ok(main.includes('JSON.stringify(engineInvokeShape(result))'));
  assert.ok(!main.includes('JSON.stringify(result).slice(0, 300)'), 'the old raw result log is gone');

  // SERAPI_DEBUG console source/messages are structurally redacted.
  assert.match(main, /redactSourceUrl\(source\)/, 'the console listener redacts its source URL');
  assert.match(main, /redactResponseBody\(String\(message \|\| ''\)\)/, 'the console message is structurally redacted');

  // Capture warnings + diagnostic env docs.
  assert.match(readme, /SERAPI_REMOTE_DEBUG[\s\S]{0,240}(?:unpacked\/dev|unpacked run|packaged builds ignore)/i,
    'README says remote debug is dev-only and ignored by packaged builds');
  const capture = readme.slice(readme.indexOf('## Capture'), readme.indexOf('## Diagnostic env safety'));
  assert.match(capture, /SERAPI_CAPTURE_WRITE/);
  assert.match(capture, /isolated profile/i, 'README warns capture needs an isolated profile');
  assert.match(capture, /synthetic test document/i, 'README warns capture needs a synthetic document');
  assert.match(capture, /write back/i, 'README warns capture can really write back');
  assert.match(capture, /screenshot/i, 'README warns screenshots can contain real data');
  const diag = readme.slice(readme.indexOf('## Diagnostic env safety'));
  assert.match(diag, /SERAPI_ENGINE_INVOKE[\s\S]{0,200}safe shape/i);
  assert.match(diag, /SERAPI_DEBUG[\s\S]{0,160}structural redaction/i);
}

// ---------------------------------------------------------------------------
// P2-08: perf:log only accepts the numeric/boolean aggregator protocol.
// ---------------------------------------------------------------------------
function testPerfLogSchema() {
  const cleanSecret = 'SYNTHETIC_PERF_SECRET';
  const payload = {
    at: 1700000000000,
    hidden: true,
    focused: false,
    buckets: {
      input: { count: 3, avg: 1.5, max: 4, slow: 0, meta: { lines: 2, composing: false, tags: 3 } },
      weird: {
        count: '3', avg: null, max: cleanSecret, slow: 1,
        meta: { text: cleanSecret, ok: true, n: 2, 'bad key': 1 },
      },
      'bad key': { count: 1 },
      ['x'.repeat(60)]: { count: 1 },
      constructor: { count: 2 },
    },
    longTasks: [{ start: 1, ms: 2, extra: cleanSecret }, { start: 1 }, 'x'],
    longFrames: [{ start: 1, ms: 2, text: cleanSecret }],
    text: cleanSecret,
    account: 'alice@example.test',
    body: { nested: cleanSecret },
  };
  const helperSandbox = { JSON, Object, Array, Number, Math, String, Boolean };
  const context = vm.createContext(helperSandbox);
  vm.runInContext(mainSlice('const PERF_NAME_RE =', 'let perfWriteWarned = false;'),
    context, { filename: 'main.js#perf-sanitize' });
  const clean = helperSandbox.sanitizePerfPayload(payload);
  assert.ok(clean, 'a valid-ish payload is sanitized, not rejected');
  assert.deepEqual(Object.keys(clean).sort(), ['at', 'buckets', 'focused', 'hidden', 'longFrames', 'longTasks'],
    'only the known top-level numeric/boolean fields survive');
  assert.equal(clean.at, 1700000000000, 'epoch-millisecond timestamps are preserved, not clamped away');
  assert.deepEqual(JSON.parse(JSON.stringify(clean.buckets.input)),
    { count: 3, avg: 1.5, max: 4, slow: 0, meta: { lines: 2, composing: false, tags: 3 } });
  assert.deepEqual(JSON.parse(JSON.stringify(clean.buckets.weird)), { slow: 1, meta: { ok: true, n: 2 } },
    'string meta values / non-finite numbers / unsafe meta keys are dropped');
  assert.equal(clean.buckets['bad key'], undefined);
  assert.equal(clean.buckets['x'.repeat(60)], undefined, 'over-long bucket names are dropped');
  assert.deepEqual(JSON.parse(JSON.stringify(clean.longTasks)), [{ start: 1, ms: 2 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(clean.longFrames)), [{ start: 1, ms: 2 }]);
  const cleanJson = JSON.stringify(clean);
  assert.ok(!cleanJson.includes(cleanSecret), 'no arbitrary string value reaches the sanitized object');
  assert.ok(!cleanJson.includes('alice@example.test'));
  assert.equal(helperSandbox.sanitizePerfPayload(null), null);
  assert.equal(helperSandbox.sanitizePerfPayload([]), null);
  assert.equal(helperSandbox.sanitizePerfPayload('text'), null);
  assert.deepEqual(JSON.parse(JSON.stringify(helperSandbox.sanitizePerfPayload({}))), {});

  // Handler behavior: only sanitized data reaches perfWrite; bad payloads fail.
  const writes = [];
  const handlers = {};
  const handlerSandbox = {
    console: silentConsole(),
    JSON, Object, Array, Number, Math, String, Boolean, Promise,
    PERF_ENABLED: true,
    perfWrite: (entry) => writes.push(entry),
    ipcMain: { handle(name, fn) { handlers[name] = fn; }, on() {} },
  };
  const handlerContext = vm.createContext(handlerSandbox);
  vm.runInContext(mainSlice('const PERF_NAME_RE =', 'let perfWriteWarned = false;'),
    handlerContext, { filename: 'main.js#perf-sanitize' });
  vm.runInContext(mainSlice("ipcMain.handle('perf:log'", "ipcMain.handle('window:apply-chrome'"),
    handlerContext, { filename: 'main.js#perf-log-ipc' });
  const result = handlers['perf:log'](null, payload);
  assert.deepEqual(result, { ok: true });
  assert.equal(writes.length, 1, 'the sanitized payload is written once');
  assert.equal(writes[0].type, 'workspace-perf');
  const logged = JSON.stringify(writes[0]);
  assert.ok(!logged.includes(cleanSecret), 'the perf log never receives body/account/string fields');
  assert.ok(!logged.includes('alice@example.test'));
  assert.equal(writes[0].text, undefined);
  assert.equal(writes[0].account, undefined);
  assert.deepEqual(handlers['perf:log'](null, null), { ok: false, error: 'perf-bad-payload' });
  assert.deepEqual(handlers['perf:log'](null, ['secret']), { ok: false, error: 'perf-bad-payload' });
  assert.equal(writes.length, 1, 'bad payloads are rejected before perfWrite');
  assert.match(main, /data = sanitizePerfPayload\(payload\);/);
}

// ---------------------------------------------------------------------------
// P2-09: unused host:capture IPC handler removed; preload exposes no capture.
// ---------------------------------------------------------------------------
function testCaptureHandlerRemoved() {
  assert.ok(!main.includes("ipcMain.handle('host:capture'"), 'the unused host:capture handler is gone');
  assert.ok(!main.includes('win.capturePage('), 'no arbitrary-path main-window PNG write remains');
  assert.ok(!/\bcapture\b/i.test(preload), 'preload exposes no capture API/handler');
  assert.ok(preload.includes("contextBridge.exposeInMainWorld('serapiHost'"));
}

// ---------------------------------------------------------------------------
// P2-10: certificate-error log never writes the raw customer hostname/subject.
// ---------------------------------------------------------------------------
function testCertificateLogTags() {
  const warns = [];
  let handler = null;
  const sandbox = {
    process: { env: {} },
    JSON, String,
    console: { warn: (...args) => warns.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')), log() {}, info() {}, error() {}, debug() {} },
    app: { on(name, fn) { if (name === 'certificate-error') handler = fn; } },
    readAppConfig: () => ({ trusted_origins: ['https://memoq.secret-customer.invalid'] }),
    netTrust,
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(mainSlice('function installNetworkTrust(profile) {', 'let i18nCache'),
    context, { filename: 'main.js#certificate-log' });
  const profile = {};
  sandbox.installNetworkTrust(profile);
  assert.equal(typeof handler, 'function', 'the certificate-error handler is registered');
  const answers = [];
  const event = { preventDefault() {} };
  handler(event, { session: profile },
    'https://memoq.secret-customer.invalid/memoqweb?x=1', -202,
    { issuerName: 'CN=Corp Root CA,O=Example', subjectName: 'CN=memoq.secret-customer.invalid' },
    (value) => answers.push(value));
  assert.deepEqual(answers, [true], 'a trusted origin is still accepted');
  assert.equal(warns.length, 1);
  const line = warns[0];
  assert.match(line, /\[serapi\] net: certificate-error/);
  assert.ok(!line.includes('memoq.secret-customer.invalid') && !line.includes('secret-customer'),
    'the raw customer host/subject never enters the log');
  const json = JSON.parse(line.slice(line.indexOf('{')));
  assert.match(json.originTag, /^[0-9a-f]{8}$/, 'the log carries an 8-char origin tag');
  assert.match(json.subjectTag, /^[0-9a-f]{8}$/, 'the certificate subject is also only a tag');
  assert.equal(json.trusted, true);
  assert.equal(json.error, '-202');
  assert.equal(json.issuer, 'Corp Root CA');
  assert.equal(json.origin, json.originTag, 'the legacy origin field also carries only the hash tag');
  assert.equal(json.subject, json.subjectTag, 'the legacy subject field also carries only the hash tag');
  assert.match(json.origin, /^[0-9a-f]{8}$/);
  assert.match(json.subject, /^[0-9a-f]{8}$/);

  // Untrusted host: denied, and still hash-only.
  handler(event, { session: profile }, 'https://other.secret.invalid/memoqweb', -202,
    { issuerName: 'CN=Other CA', subjectName: 'CN=other.secret.invalid' }, (value) => answers.push(value));
  assert.deepEqual(answers, [true, false], 'an untrusted origin is denied');
  assert.ok(!warns[1].includes('other.secret.invalid'), 'an untrusted customer host is not logged either');
  const other = JSON.parse(warns[1].slice(warns[1].indexOf('{')));
  assert.equal(other.trusted, false);
  assert.notEqual(other.originTag, json.originTag);
}

// ---------------------------------------------------------------------------
// P2-11: body off by default; docs explain the opt-in and its residual risk.
// ---------------------------------------------------------------------------
function testBodyOptInDocs() {
  assert.match(main, /SERAPI_NET_LOG_BODY/);
  assert.match(main, /if \(String\(process\.env\.SERAPI_NET_LOG_BODY \|\| ''\) !== '1'\) return;/,
    'the response-body logger is a no-op unless explicitly enabled');
  const netSection = readme.slice(readme.indexOf('Diagnosis without DevTools'), readme.indexOf('## Certificates'));
  assert.match(netSection, /SERAPI_NET_LOG_BODY=1/, 'README documents the explicit body opt-in');
  assert.match(netSection, /not logged by default/i, 'README says response bodies are off by default');
  assert.match(netSection, /inspect and re-redact|inspect.*before sharing/i,
    'README warns the opt-in body may still contain free text');
  assert.match(netSection, /projects\/<project>\/docs\/<doc>/, 'README describes structural redaction');
  assert.ok(!/可直接贴/.test(contributing), 'CONTRIBUTING no longer says logs can be pasted directly');
  assert.match(contributing, /SERAPI_NET_LOG_BODY=1/, 'CONTRIBUTING documents the body opt-in');
  assert.match(contributing, /默认不写响应体/, 'CONTRIBUTING says bodies are off by default');
  assert.match(contributing, /人工检查/, 'CONTRIBUTING requires manual review before sharing');
  assert.ok(!/可直接贴/.test(checklist), 'AGENT_CHECKLIST no longer says logs can be pasted directly');
  assert.match(checklist, /SERAPI_NET_LOG_BODY=1/, 'AGENT_CHECKLIST documents the body opt-in');
  assert.match(checklist, /默认只记状态与结构脱敏 URL|默认无 `#BODY`|不写响应体/, 'AGENT_CHECKLIST says body is off by default');
  const certSection = readme.slice(readme.indexOf('## Certificates'), readme.indexOf('## Capture'));
  assert.match(certSection, /originTag/, 'README documents the hashed origin tag');
  assert.match(certSection, /subjectTag/, 'README documents the hashed certificate subject tag');
  assert.match(certSection, /raw customer\s+hostname\/subject is never/i,
    'README says raw hostname/subject is not logged');
}

function run() {
  testWorkspaceCsp();
  testDiagnosticEnv();
  testPerfLogSchema();
  testCaptureHandlerRemoved();
  testCertificateLogTags();
  testBodyOptInDocs();
}

run();
console.log('PRIVACY_HARDENING_CONTRACT: PASS');
