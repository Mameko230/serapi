// P2-06 (security/privacy audit 2026-12-26): bridge push events must not
// attach the real project/document pathname (GUIDs) by default.
// Offline, synthetic path/components only.
const assert = require('assert');
const vm = require('vm');
const SRC = require('./_page_source');

const DOC_PATH = '/memoqweb/editor/projects/synthetic-project-guid/docs/synthetic-document-guid';
const DOC_URL = 'https://example.test' + DOC_PATH + '?prj=synthetic-project-guid';

function loadBridge(source) {
  const pushes = [];
  const document = {
    activeElement: null, cookie: '', body: null,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementById() { return null; },
    createElement() { return { innerHTML: '' }; },
    addEventListener() {},
  };
  const context = {
    console, URL, JSON, Date, Promise, Object, Array, String, Number, Boolean, Math,
    parseInt, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, setInterval: () => 0, clearInterval() {},
    Event: function (type) { return { type }; },
    location: { pathname: DOC_PATH, href: DOC_URL, origin: 'https://example.test', host: 'example.test' },
    document,
    localStorage: { getItem: () => null },
    getSelection: () => null,
    WebTrans: { Core: {} },
    qt: { webChannelTransport: {} },
    QWebChannel: function (_transport, callback) {
      callback({ objects: { mdBridge: { push(text) { pushes.push(JSON.parse(text)); } } } });
    },
    fetch: () => Promise.reject(new Error('unexpected fetch in bridge privacy test')),
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'bridge.js' });
  return { context, pushes };
}

function lastPush(pushes, type) {
  for (let i = pushes.length - 1; i >= 0; i -= 1) {
    if (pushes[i] && pushes[i].type === type) return pushes[i];
  }
  return null;
}

function assertNoDocumentIdentity(pushes, label) {
  const serialized = JSON.stringify(pushes);
  assert.ok(!serialized.includes('synthetic-project-guid'), label + ': project GUID leaked: ' + serialized);
  assert.ok(!serialized.includes('synthetic-document-guid'), label + ': document GUID leaked: ' + serialized);
  assert.ok(!serialized.includes('/memoqweb/editor/projects/'), label + ': pathname leaked: ' + serialized);
}

(function readyAndEventPush() {
  const { context, pushes } = loadBridge(SRC);
  assertNoDocumentIdentity(pushes, 'initial bridge handshake');

  // ADR-0023 handshake must stay intact: bridge-ready explicitly carries
  // url:null and the handshake identity fields.
  const ready = lastPush(pushes, 'bridge-ready');
  assert.ok(ready, 'bridge-ready event is pushed');
  assert.strictEqual(ready.data.url, null, 'bridge-ready keeps explicit url:null');
  assert.ok(Object.prototype.hasOwnProperty.call(ready.data, 'url'), 'bridge-ready url field is present as null');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(ready.data, 'injectId'), true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(ready.data, 'buildId'), true);
  assert.strictEqual(ready.data.protocolVersion, 1);
  assert.strictEqual(ready.data.adapterSchema, 1);
  assert.strictEqual(context.window.__serapiBridgeReady.ok, true);
  assert.strictEqual(context.window.__md.ready, true);

  // Every ordinary push event (row-changed / rows-updated / hits / preview /
  // segment-info / write result ...) is default-free of url and pathname.
  const samples = [
    ['row-changed', { editor: 'new', key: 'new|synthetic-row-id' }],
    ['rows-updated', { source: 'rows-api', cached: 2 }],
    ['row-content-updated', { source: 'row-refresh', rows: [{ rowId: 'synthetic-row-id', rowNo: 1 }] }],
    ['jump-ready', { rowNo: 2, windowStart: 1, windowEnd: 2 }],
    ['tm-hits', { row: 1, rowId: 'synthetic-row-id', tm: [], tb: [], at: [] }],
    ['segment-info', { ok: true, rowNo: 1, contextId: '', comments: [] }],
    ['row-action-result', { ok: true, action: 'confirm', rowNo: 1, rowId: 'synthetic-row-id' }],
    ['row-view-stale', { rowNo: 1, rowId: 'synthetic-row-id' }],
    ['preview-context', { ok: true, token: '1:1', rows: [] }],
    ['synthetic-unknown-event', { some: 'payload' }],
  ];
  for (const [type, payload] of samples) {
    context.window.__md.push(type, payload);
    const evt = lastPush(pushes, type);
    assert.ok(evt, 'event pushed: ' + type);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(evt.data, 'url'), false,
      type + ': default push must not attach a url property: ' + JSON.stringify(evt.data));
    assert.strictEqual(evt.data.editor, 'new', type + ': editor identity is still added');
  }
  assertNoDocumentIdentity(pushes, 'ordinary events');

  // Explicit url:null is preserved verbatim (not replaced, not removed).
  context.window.__md.push('synthetic-explicit-null', { url: null, ok: true });
  const explicitNull = lastPush(pushes, 'synthetic-explicit-null');
  assert.ok(Object.prototype.hasOwnProperty.call(explicitNull.data, 'url'), 'explicit url field is present');
  assert.strictEqual(explicitNull.data.url, null, 'explicit url:null is preserved');
  assertNoDocumentIdentity(pushes, 'explicit null event');

  // A caller-supplied string url (e.g. an old bundle passing location.href) is
  // neutralised too; events must never carry the real pathname/GUIDs.
  context.window.__md.push('synthetic-explicit-url', { url: DOC_URL, ok: true });
  const explicitUrl = lastPush(pushes, 'synthetic-explicit-url');
  assert.strictEqual(explicitUrl.data.url, null, 'a string url is neutralised to null');
  assertNoDocumentIdentity(pushes, 'explicit string url event');

  // preview-context used to carry `doc: location.pathname`, which the
  // workspace never consumed. A pathname-shaped top-level doc is stripped.
  context.window.__md.push('preview-context', {
    ok: true, doc: DOC_PATH, token: '1:2', rows: [{ rowNo: 1 }],
  });
  const preview = lastPush(pushes, 'preview-context');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(preview.data, 'doc'), false,
    'preview-context pathname doc must be stripped: ' + JSON.stringify(preview.data));
  assertNoDocumentIdentity(pushes, 'preview-context with pathname doc');

  // A non-pathname display doc (e.g. TM document name) must not be over-stripped
  // by the generic sanitizer.
  context.window.__md.push('synthetic-display-doc', { doc: 'synthetic-display-name.docx' });
  const displayDoc = lastPush(pushes, 'synthetic-display-doc');
  assert.strictEqual(displayDoc.data.doc, 'synthetic-display-name.docx',
    'non-pathname display doc stays intact');

  // An absolute document URL in doc is pathname-bearing too and is stripped.
  context.window.__md.push('synthetic-absolute-doc', { doc: DOC_URL });
  const absoluteDoc = lastPush(pushes, 'synthetic-absolute-doc');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(absoluteDoc.data, 'doc'), false,
    'absolute URL doc must be stripped');
  assertNoDocumentIdentity(pushes, 'absolute URL doc event');
})();

(function failedHandshakeStatus() {
  // Force the bridge handshake failure branch and verify bridge-status still
  // carries url:null and no pathname/GUID.
  const patched = SRC.replace(
    'window.__serapiBridge = { require: function (id)',
    'window.__serapiBridge = { status: function () { return { loaded: 38, failed: [{ id: "synthetic.js" }], defined: 39 }; }, require: function (id)');
  assert.notStrictEqual(patched, SRC, 'test harness patched the bridge status provider');
  const { pushes, context } = loadBridge(patched);
  const status = lastPush(pushes, 'bridge-status');
  assert.ok(status, 'bridge-status event is pushed on failed handshake: ' + JSON.stringify(pushes));
  assert.strictEqual(status.data.url, null, 'bridge-status keeps explicit url:null');
  assert.ok(Object.prototype.hasOwnProperty.call(status.data, 'url'), 'bridge-status url field is present as null');
  assert.strictEqual(status.data.state, 'failed');
  assert.ok(['module-init-failed', 'core-api-missing'].includes(status.data.errorCode), status.data.errorCode);
  assert.strictEqual(context.window.__serapiBridgeReady.ok, false);
  assert.strictEqual(context.window.__md.ready, false);
  assertNoDocumentIdentity(pushes, 'bridge-status');
})();

console.log('AUDIT_BRIDGE_PRIVACY_TEST: PASS');
