// Term-add HTTP failures must retain a diagnostic trail and never surface an
// empty error message. Behavior: drive the real bridge endpoints (Ctrl+E
// entries/create and Ctrl+Q terms/quick-add) with a fake 500-empty-body fetch
// and assert both the pushed error text and the redacted console diagnostic.
// Synthetic fixtures only.
const assert = require('assert');
const vm = require('vm');
const SRC = require('./_page_source');

const TB = '11111111-1111-1111-1111-111111111111';
const PRJ = '33333333-3333-3333-3333-333333333333';
const DOC = '44444444-4444-4444-4444-444444444444';
const BASE = 'https://example.test/memoqweb/editor/projects/' + PRJ + '/docs/' + DOC;
const tick = () => new Promise((resolve) => setImmediate(resolve));

function makePage(fetchImpl) {
  const pushed = [];
  const diagnostics = [];
  const document = {
    cookie: 'X-CSRF-TOKEN=test',
    activeElement: null,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementById() { return null; },
    createElement() { return { innerHTML: '' }; },
    addEventListener() {},
  };
  const context = {
    console: {
      error(...args) { diagnostics.push(args.map(String).join(' ')); },
      log() {}, warn() {},
    },
    URL, JSON, Date, Promise, Object, Array, String, Number, Boolean, Math,
    FormData, setTimeout, setInterval: () => 0, clearInterval() {},
    location: {
      pathname: '/memoqweb/editor/projects/' + PRJ + '/docs/' + DOC,
      href: BASE, origin: 'https://example.test', host: 'example.test',
    },
    localStorage: { getItem() { return null; } },
    document,
    qt: { webChannelTransport: {} },
    QWebChannel: function (_transport, callback) {
      callback({ objects: { mdBridge: { push(text) { pushed.push(JSON.parse(text)); } } } });
    },
    fetch: fetchImpl,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(SRC, context, { filename: 'bridge.js' });
  return { context, pushed, diagnostics };
}

async function waitFor(pushed, type) {
  for (let i = 0; i < 120; i += 1) {
    const found = pushed.find((item) => item.type === type);
    if (found) return found;
    await tick();
  }
  throw new Error('missing ' + type + ' in ' + JSON.stringify(pushed));
}

function baseFetch(requests, targetSuffix, failure) {
  return function fetch(url) {
    requests.push(String(url));
    if (String(url).indexOf('/translation/') >= 0 && String(url).endsWith('/info')) {
      return Promise.resolve({
        ok: true, status: 200,
        json: () => Promise.resolve({
          project: { sourceLang: { code: 'jpn' } },
          document: { targetLang: { code: 'zho-CN' } },
        }),
        text: () => Promise.resolve(''),
      });
    }
    if (String(url).indexOf(targetSuffix) >= 0) return Promise.resolve(failure);
    throw new Error('unexpected url ' + url);
  };
}

async function quickAddWith(failure) {
  const requests = [];
  const page = makePage(baseFetch(requests, '/terms/quick-add', failure));
  page.context.__md.api.termQuickAddReq(1, { source: '原文A', target: '译文B' });
  const result = await waitFor(page.pushed, 'term-quick-err');
  return { result, requests, log: page.diagnostics.join('\n') };
}

(async () => {
  // Ctrl+E explicit termbase add: empty HTTP 500 body from entries/create.
  {
    const requests = [];
    const failure = {
      ok: false, status: 500,
      url: 'https://example.test/resources/termbases/' + TB + '/entries/create?token=secret-value',
      text: () => Promise.resolve(''),
    };
    const page = makePage(baseFetch(requests, '/entries/create', failure));
    page.context.__md.api.termAddReq(1, {
      source: 'synthetic source term', target: 'synthetic target term', tbGuid: TB,
    });
    const result = await waitFor(page.pushed, 'term-add-result');
    assert.strictEqual(result.data.ok, undefined, 'the failure result must not claim success');
    assert.strictEqual(result.data.err, 'HTTP 500 · 空响应体',
      'an empty error body is distinguished from a server message');
    assert.ok(requests.some((url) => url.endsWith('/entries/create')),
      'Ctrl+E keeps using the entries/create endpoint');
    const log = page.diagnostics.join('\n');
    assert.ok(log.includes('[serapi:term-add]') && log.includes('entries/create') && log.includes('HTTP 500'),
      'term-add failure logs a searchable endpoint/status trail: ' + log);
    assert.ok(!log.includes('secret-value'), 'the diagnostic log strips the query string');
  }

  // Ctrl+Q quick add: empty HTTP 500 body from terms/quick-add.
  {
    const { result, requests, log } = await quickAddWith({
      ok: false, status: 500,
      url: 'https://example.test/terms/quick-add?token=secret-value',
      text: () => Promise.resolve(''),
    });
    assert.strictEqual(result.data.err, 'HTTP 500 · 空响应体',
      'quick-add distinguishes an empty 500 body from a server message');
    assert.ok(requests.some((url) => url.indexOf('/terms/quick-add') >= 0),
      'Ctrl+Q keeps using the terms/quick-add endpoint');
    assert.ok(log.includes('[serapi:term-add]') && log.includes('terms/quick-add') && log.includes('HTTP 500'),
      'quick-add failure logs a searchable endpoint/status trail: ' + log);
    assert.ok(!log.includes('secret-value'), 'the quick-add diagnostic log strips the query string');
  }

  // A server-provided error message must win over the HTTP fallback.
  {
    const { result, log } = await quickAddWith({
      ok: false, status: 500, url: 'https://example.test/terms/quick-add',
      text: () => Promise.resolve(JSON.stringify({ ErrorMessage: 'synthetic server exploded' })),
    });
    assert.strictEqual(result.data.err, 'synthetic server exploded',
      'quick-add keeps the explicit server error message');
    assert.ok(log.includes('terms/quick-add HTTP 500'));
  }

  // An empty 409 (no server message) is still recognized as a duplicate.
  {
    const { result } = await quickAddWith({
      ok: false, status: 409, url: 'https://example.test/terms/quick-add',
      text: () => Promise.resolve(''),
    });
    assert.strictEqual(result.data.err, '术语已存在',
      'an empty duplicate response maps to the stable duplicate message');
  }

  // Non-empty non-JSON/HTML error bodies are not called "empty".
  {
    const { result } = await quickAddWith({
      ok: false, status: 502, url: 'https://example.test/terms/quick-add',
      text: () => Promise.resolve('<html>synthetic bad gateway</html>'),
    });
    assert.strictEqual(result.data.err, 'HTTP 502',
      'a non-empty non-JSON error body does not get the empty-body suffix');
  }

  // HTTP 200 + business failure still surfaces the server message.
  {
    const { result } = await quickAddWith({
      ok: true, status: 200, url: 'https://example.test/terms/quick-add',
      text: () => Promise.resolve(JSON.stringify({
        Success: false, ErrorMessage: 'synthetic business rejection',
      })),
    });
    assert.strictEqual(result.data.err, 'synthetic business rejection',
      'responseFailure business errors are preserved after the empty-body handling');
  }

  console.log('TERM_ADD_DIAGNOSTICS_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exit(1); });
