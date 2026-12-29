// Bridge jumpToRows wait contract: windowStart=0 is a valid first-window start.
// The old truthy check made every jump to rows 1..33 wait for the 8s timeout
// even though the /rows request had already completed.
const assert = require('assert');
const vm = require('vm');
const SRC = require('./_page_source');

function makeEl(tag, attrs) {
  const el = {
    tagName: tag.toUpperCase(),
    attributes: Object.assign({}, attrs || {}),
    children: [],
    parentElement: null,
    className: String((attrs && attrs.class) || ''),
    textContent: '',
    clientHeight: Number((attrs && attrs.clientHeight) || 0),
    scrollHeight: Number((attrs && attrs.scrollHeight) || 0),
    scrollTop: 0,
    getAttribute(name) {
      return this.attributes[name] === undefined ? null : String(this.attributes[name]);
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    querySelector(sel) {
      const list = this.querySelectorAll(sel);
      return list.length ? list[0] : null;
    },
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (matches(child, sel)) out.push(child);
          visit(child);
        }
      };
      visit(this);
      return out;
    },
    closest(sel) {
      let node = this;
      while (node) {
        if (matches(node, sel)) return node;
        node = node.parentElement;
      }
      return null;
    },
    appendChild(child) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    },
    focus() {},
    dispatchEvent() { return true; },
    addEventListener() {},
  };
  return el;
}

function matches(el, sel) {
  if (sel === '*') return true;
  let m;
  if ((m = sel.match(/^([a-zA-Z]+)\.([\w-]+)$/))) {
    return el.tagName === m[1].toUpperCase()
      && String(el.className).split(/\s+/).includes(m[2]);
  }
  if (sel.charAt(0) === '.') return String(el.className).split(/\s+/).includes(sel.slice(1));
  if ((m = sel.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/))) {
    const value = el.getAttribute(m[1]);
    if (value === null) return false;
    return m[2] === undefined ? true : value === m[2];
  }
  return el.tagName === sel.toUpperCase();
}

function load() {
  const intervals = [];
  let nextInterval = 1;
  const pushes = [];
  const fetches = [];
  const state = { fail: false };
  const document = {
    activeElement: null,
    cookie: 'X-CSRF-TOKEN=token%2Babc',
    _flat: [],
    _byId: {},
    querySelector(sel) {
      for (const el of this._flat) if (matches(el, sel)) return el;
      return null;
    },
    querySelectorAll(sel) {
      return this._flat.filter((el) => matches(el, sel));
    },
    getElementById(id) { return this._byId[id] || null; },
    createElement() { return makeEl('div'); },
    addEventListener() {},
  };
  const table = makeEl('div', {
    class: 'translation-rows', role: 'table',
    'data-testid': 'translation-grid-rows', 'aria-rowcount': '2500',
    clientHeight: '500', scrollHeight: '142500',
  });
  document._flat = [table];
  const context = {
    console, URL, JSON, Date, Promise, Object, Array, String, Number, Boolean, Math,
    parseInt, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout, setInterval(fn) { const id = nextInterval++; intervals.push({ id, fn }); return id; },
    clearInterval(id) {
      const index = intervals.findIndex((entry) => entry.id === id);
      if (index >= 0) intervals.splice(index, 1);
    },
    Event: function (type, opts) { return { type, bubbles: !!(opts && opts.bubbles) }; },
    location: { pathname: '/memoqweb/editor/projects/p/docs/d',
                href: 'https://example.test/memoqweb/editor/projects/p/docs/d',
                origin: 'https://example.test', host: 'example.test' },
    document,
    localStorage: { getItem: () => null },
    getSelection: () => null,
    WebTrans: { Core: {} },
    qt: { webChannelTransport: {} },
    QWebChannel: function (_transport, callback) {
      callback({ objects: { mdBridge: { push(payload) { pushes.push(payload); } } } });
    },
    fetch(url, opts) {
      fetches.push({ url, opts });
      if (state.fail) return Promise.resolve({ ok: false, status: 500 });
      const body = JSON.parse(opts.body);
      const rows = body.rowIds.map((id) => ({
        type: 'row', id, meta: { matchRate: 0, status: 'notStarted' },
        source: { symbols: [{ type: 1, value: 65 }] }, target: { symbols: [] },
      }));
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(rows) });
    },
  };
  context.window = context;
  context.__pushes = pushes;
  context.__fetches = fetches;
  context.__state = state;
  vm.createContext(context);
  vm.runInContext(SRC, context, { filename: 'bridge.js' });
  return { context, intervals, pushes, fetches, state, api: context.__md.api };
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms || 0));

async function jumpAndResolve(h, rowNo, { flushMs = 10, timeoutMs = 200 } = {}) {
  const before = new Set(h.intervals.map((entry) => entry.id));
  const pending = h.api.jumpToRows(rowNo);
  await pause(flushMs);
  const fresh = h.intervals.filter((entry) => !before.has(entry.id));
  for (const entry of fresh) entry.fn();
  return Promise.race([
    pending,
    pause(timeoutMs).then(() => ({ timeout: true })),
  ]);
}

(async () => {
  // Row 3 -> startAt=0; the old truthy windowStart check never resolved until
  // the 8s (80 * 100ms) timeout. The fixed waiter resolves on the first poll.
  {
    const h = load();
    await pause(20);
    const result = await jumpAndResolve(h, 3);
    assert.ok(!result.timeout, 'jump to row 3 must not wait for the 8s timeout');
    assert.strictEqual(result.ok, true, JSON.stringify(result));
    assert.strictEqual(result.windowStart, 0, 'first window start is zero');
    assert.strictEqual(result.windowEnd, 99);
    assert.strictEqual(result.total, 2500);
    assert.ok(result.rows.some((row) => Number(row.rowNo) === 3),
      'the returned window contains the near-start target row');
  }

  // Deep target keeps its non-zero window start and resolves normally.
  {
    const h = load();
    await pause(20);
    const result = await jumpAndResolve(h, 1300);
    assert.ok(!result.timeout, 'jump to row 1300 must resolve');
    assert.strictEqual(result.ok, true, JSON.stringify(result));
    assert.strictEqual(result.windowStart, 1266);
    assert.ok(result.rows.some((row) => Number(row.rowNo) === 1300));
  }

  // A failed jump reports the error instead of succeeding with the previous
  // window state.
  {
    const h = load();
    await pause(20);
    const first = await jumpAndResolve(h, 1300);
    assert.strictEqual(first.ok, true);
    h.state.fail = true;
    const failed = await jumpAndResolve(h, 5);
    assert.ok(!failed.timeout, 'failed jump resolves through the error path');
    assert.strictEqual(failed.ok, false, JSON.stringify(failed));
    assert.ok(String(failed.err || '').includes('HTTP 500'), String(failed.err));
  }

  console.log('ROWS_JUMP_WAIT_TEST: PASS');
})().catch((err) => {
  console.error(err.stack || err);
  process.exit(1);
});
