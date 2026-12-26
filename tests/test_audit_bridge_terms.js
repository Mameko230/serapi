// Audit (bridge/memoQ adapter): term REST error classification.
// Offline only, synthetic ids/values, fake fetch. Covers:
// - entries/create HTTP 200 envelopes: SessionExpired / Value.Result!=0 are
//   failures, not silent successes (terms_add Ctrl+E + terms_api explicit TB);
// - termEntryReq REST read must check HTTP status instead of opening an empty
//   edit form from an error body;
// - termDeleteReq must not put raw response body text into the user error and
//   must honour the Success/Value.Result envelope.
const assert = require('assert');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const DOC_BASE = '/memoqweb/editor/api/editor/projects/synthetic-prj/docs/synthetic-doc';
const INFO = {
  project: { sourceLang: { code: 'jpn' } },
  document: { targetLang: { code: 'zho-CN' } },
};
const tick = () => new Promise((resolve) => setImmediate(resolve));

class FakeFormData {
  constructor() { this.pairs = []; }
  append(name, value) { this.pairs.push([String(name), String(value)]); }
}

function loadModule(name) {
  const ctx = {
    console, Promise, JSON, Object, Array, String, Number, Boolean, Math, Date,
    setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent,
    FormData: FakeFormData,
  };
  ctx.window = ctx;
  ctx.__md = {};
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource(name), ctx, { filename: name });
  return ctx;
}

async function waitEvent(events, predicate, label) {
  for (let i = 0; i < 200; i += 1) {
    const found = events.find(predicate);
    if (found) return found;
    await tick();
  }
  throw new Error('missing ' + label + ' in ' + JSON.stringify(events));
}

function okInfoResponse() {
  return Promise.resolve({
    ok: true, status: 200, json: () => Promise.resolve(INFO),
    text: () => Promise.resolve(JSON.stringify(INFO)),
  });
}

function createFetch(createResponse) {
  const calls = [];
  function fetch(url, options) {
    calls.push({ url: String(url), options: options || {} });
    if (String(url).endsWith('/info')) return okInfoResponse();
    if (String(url).endsWith('/entries/create')) return createResponse();
    throw new Error('unexpected url ' + url);
  }
  fetch.calls = calls;
  return fetch;
}

function termsAddDeps(fetchImpl, events) {
  return {
    detect: () => 'new',
    newTermRest: true,
    docBase: () => DOC_BASE,
    headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
    fetch: fetchImpl,
    fail: (kind, req, err) => events.push({ kind: kind, req: req, err: String(err), from: 'fail' }),
    push: (type, payload) => events.push({ kind: type, req: payload.req, data: payload, from: 'push' }),
  };
}

function termsApiDeps(fetchImpl, events) {
  return {
    post: (svc, body) => {
      if (svc === 'TranslationService/ListServerProjectTBs') {
        return Promise.resolve({
          status: 200,
          body: { Success: true, Value: [{ TBGuid: 'tb-synthetic-1', TBName: 'Synthetic TB', IsPrimary: true }] },
        });
      }
      return Promise.resolve({ status: 200, body: { Success: true, Value: { Result: 0 } } });
    },
    fetch: fetchImpl,
    headers: () => ({ 'X-Requested-With': 'XMLHttpRequest' }),
    docBase: () => DOC_BASE,
    newTermRest: true,
    detectEditor: () => 'new',
    termProjectGuidFor: () => 'synthetic-prj',
    documentLanguageCodes: () => ({ src: 'jpn', tgt: 'zho-CN' }),
    termProjectGuid: () => 'synthetic-prj',
    termCore: () => ({ docInstanceId: 'synthetic-doc-instance' }),
    newProjectGuidFromUrl: () => 'synthetic-prj',
    fail: (kind, req, err) => events.push({ kind: kind, req: req, err: String(err), from: 'fail' }),
    push: (type, payload) => events.push({ kind: type, req: payload.req, data: payload, from: 'push' }),
    model: { termMetaToGui: (meta) => meta },
  };
}

function createResponse(status, text) {
  return () => Promise.resolve({
    ok: status >= 200 && status < 300,
    status: status,
    url: 'https://example.test/resources/termbases/tb/entries/create?secret=hidden',
    text: () => Promise.resolve(text),
    json: () => Promise.resolve(text ? JSON.parse(text) : {}),
  });
}

async function entriesCreateBusinessRejectionViaTermsAdd() {
  // (a) HTTP 200 + Success:true + Value.Result!=0 -> must NOT claim success.
  {
    const events = [];
    const fetchImpl = createFetch(createResponse(200, JSON.stringify({
      Success: true, Value: { Result: 7, ErrorMessage: 'synthetic business rejection' },
    })));
    const ctx = loadModule('terms_add.js');
    ctx.__mdTermsAdd.create(termsAddDeps(fetchImpl, events))
      .termAddReq(1, { source: 'synthetic source term', target: 'synthetic target term', tbGuid: 'tb-synthetic-1' });
    const ev = await waitEvent(events, (e) => e.kind === 'term-add-result', 'term-add-result');
    assert.ok(ev.err && /synthetic business rejection/.test(ev.err),
      'Value.Result!=0 must surface the server error, not success: ' + JSON.stringify(ev));
    assert.ok(!events.some((e) => e.kind === 'term-add-result' && e.data && e.data.ok),
      'no success push for a rejected create');
  }
  // (b) HTTP 200 + SessionExpired -> stable session-expired error.
  {
    const events = [];
    const fetchImpl = createFetch(createResponse(200, JSON.stringify({ SessionExpired: true })));
    const ctx = loadModule('terms_add.js');
    ctx.__mdTermsAdd.create(termsAddDeps(fetchImpl, events))
      .termAddReq(2, { source: 'synthetic source term', target: 'synthetic target term', tbGuid: 'tb-synthetic-1' });
    const ev = await waitEvent(events, (e) => e.kind === 'term-add-result', 'term-add-result');
    assert.ok(ev.err && /会话过期/.test(ev.err), 'SessionExpired must fail: ' + JSON.stringify(ev));
    assert.ok(!events.some((e) => e.kind === 'term-add-result' && e.data && e.data.ok));
  }
  // (c) Plain success envelope still succeeds.
  {
    const events = [];
    const fetchImpl = createFetch(createResponse(200, JSON.stringify({ Success: true, Value: { Result: 0 } })));
    const ctx = loadModule('terms_add.js');
    ctx.__mdTermsAdd.create(termsAddDeps(fetchImpl, events))
      .termAddReq(3, { source: 'synthetic source term', target: 'synthetic target term', tbGuid: 'tb-synthetic-1' });
    const ev = await waitEvent(events, (e) => e.kind === 'term-add-result', 'term-add-result');
    assert.ok(ev.data && ev.data.ok === true, 'success envelope still pushes ok: ' + JSON.stringify(ev));
  }
}

async function entriesCreateBusinessRejectionViaTermsApi() {
  // Ctrl+Q with an explicit tbGuid goes through terms_api.termQuickAdd ->
  // termCreateNew; that duplicate entries/create path must apply the same
  // envelope checks as terms_add (no second silent-success path).
  for (const [label, body, matcher] of [
    ['Result!=0', { Success: true, Value: { Result: 5, ErrorMessage: 'synthetic explicit-tb rejection' } }, /synthetic explicit-tb rejection/],
    ['SessionExpired', { SessionExpired: true }, /会话过期/],
  ]) {
    const events = [];
    const fetchImpl = createFetch(createResponse(200, JSON.stringify(body)));
    const ctx = loadModule('terms_api.js');
    const api = ctx.__mdTermsApi.create(termsApiDeps(fetchImpl, events));
    const started = api.termQuickAdd(11, {
      source: 'synthetic source term', target: 'synthetic target term', tbGuid: 'tb-synthetic-1',
    });
    assert.strictEqual(started.ok, true);
    const ev = await waitEvent(events,
      (e) => e.kind === 'term-quick-err' || e.kind === 'term-quick-result', 'quick-add terminal event');
    assert.strictEqual(ev.kind, 'term-quick-err', label + ' must fail: ' + JSON.stringify(ev));
    assert.ok(matcher.test(String(ev.err)), label + ' error text: ' + JSON.stringify(ev));
    assert.ok(!events.some((e) => e.kind === 'term-quick-result' && e.data && e.data.ok));
  }
}

async function termEntryRESTChecksHttpStatus() {
  const events = [];
  const fetchImpl = (url) => {
    if (String(url).endsWith('/info')) return okInfoResponse();
    if (String(url).indexOf('/resources/termbases/') >= 0) {
      return Promise.resolve({
        ok: false, status: 404,
        json: () => Promise.resolve({ Success: false, ErrorMessage: 'synthetic missing entry' }),
      });
    }
    throw new Error('unexpected url ' + url);
  };
  const deps = {
    detect: () => 'new',
    newTermRest: true,
    docBase: () => DOC_BASE,
    headers: () => ({}),
    fetch: fetchImpl,
    fail: (kind, req, err) => events.push({ kind: kind, req: req, err: String(err), from: 'fail' }),
    push: (type, payload) => events.push({ kind: type, req: payload.req, data: payload, from: 'push' }),
    projectGuid: () => 'synthetic-prj',
    langCodes: () => ({ src: 'jpn', tgt: 'zho-CN' }),
    language: () => null,
    primaryTerm: () => null,
    metaValue: () => '',
  };
  const ctx = loadModule('terms_add.js');
  ctx.__mdTermsAdd.create(deps).termEntryReq(21, { tbGuid: 'tb-synthetic-1', entryId: 'entry-1' });
  const ev = await waitEvent(events,
    (e) => e.kind === 'term-entry' && (e.err || (e.data && (e.data.source || e.data.target))), 'term-entry event');
  assert.ok(ev.err, 'a 404 JSON body must not be pushed as a successful empty term-entry: ' + JSON.stringify(ev));
  assert.ok(/HTTP 404/.test(ev.err), ev.err);
  assert.ok(!events.some((e) => e.kind === 'term-entry' && e.data && !e.data.err && e.data.source === ''),
    'no empty editor payload from an error response');
}

async function termDeleteClassification() {
  const cases = [
    {
      label: '500 html body',
      status: 500, text: '<html>synthetic raw body token=hidden</html>',
      expectErr: (err) => err === 'HTTP 500' && !/synthetic raw|token=hidden|<html>/i.test(err),
    },
    {
      label: '500 empty body',
      status: 500, text: '',
      expectErr: (err) => err === 'HTTP 500 · 空响应体',
    },
    {
      label: '200 Success:false envelope',
      status: 200, text: JSON.stringify({ Success: false, ErrorMessage: 'synthetic delete denial' }),
      expectErr: (err) => err === 'synthetic delete denial',
    },
    {
      label: '200 Value.Result!=0 envelope',
      status: 200, text: JSON.stringify({ Success: true, Value: { Result: 9, ErrorMessage: 'synthetic delete result' } }),
      expectErr: (err) => err === 'synthetic delete result',
    },
  ];
  let reqSeq = 30;
  for (const c of cases) {
    reqSeq += 1;
    const events = [];
    const fetchImpl = (url, options) => {
      if (String(url).indexOf('/resources/termbases/') >= 0) {
        return Promise.resolve({
          ok: c.status >= 200 && c.status < 300,
          status: c.status,
          text: () => Promise.resolve(c.text),
        });
      }
      throw new Error('unexpected url ' + url);
    };
    const deps = {
      detect: () => 'new',
      docBase: () => DOC_BASE,
      headers: () => ({}),
      fetch: fetchImpl,
      fail: (kind, req, err) => events.push({ kind: kind, req: req, err: String(err) }),
      push: (type, payload) => events.push({ kind: type, req: payload.req, data: payload }),
    };
    const ctx = loadModule('terms_add.js');
    ctx.__mdTermsAdd.create(deps).termDeleteReq(reqSeq, { tbGuid: 'tb-synthetic-1', entryId: 'entry-1' });
    const ev = await waitEvent(events, (e) => e.req === reqSeq, 'term-delete event');
    assert.ok(!events.some((e) => e.req === reqSeq && e.data && e.data.ok),
      c.label + ': must not report success');
    assert.strictEqual(ev.kind, 'term-delete', c.label + ': ' + JSON.stringify(ev));
    assert.ok(c.expectErr(ev.err), c.label + ': unexpected error text ' + JSON.stringify(ev.err));
  }

  // 204 No Content is still a successful delete.
  const events = [];
  reqSeq += 1;
  const ctx = loadModule('terms_add.js');
  ctx.__mdTermsAdd.create({
    detect: () => 'new',
    docBase: () => DOC_BASE,
    headers: () => ({}),
    fetch: () => Promise.resolve({ ok: true, status: 204, text: () => Promise.resolve('') }),
    fail: (kind, req, err) => events.push({ kind: kind, req: req, err: String(err) }),
    push: (type, payload) => events.push({ kind: type, req: payload.req, data: payload }),
  }).termDeleteReq(reqSeq, { tbGuid: 'tb-synthetic-1', entryId: 'entry-1' });
  const okEv = await waitEvent(events, (e) => e.req === reqSeq, 'term-delete 204 event');
  assert.strictEqual(okEv.kind, 'term-delete');
  assert.ok(okEv.data && okEv.data.ok === true, JSON.stringify(okEv));
}

(async () => {
  await entriesCreateBusinessRejectionViaTermsAdd();
  await entriesCreateBusinessRejectionViaTermsApi();
  await termEntryRESTChecksHttpStatus();
  await termDeleteClassification();
  console.log('AUDIT_BRIDGE_TERMS_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
