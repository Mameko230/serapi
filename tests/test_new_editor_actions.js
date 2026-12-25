// 新版确认/拒绝契约：必须走 HTTP 行接口并显式指定行号。
// 真机发现合成 Ctrl/Shift+Enter 会作用在 memoQ 内部“活动行”上，切行后可能操作错行，
// 所以新版改为 POST /rows/<rowId>/(confirm|reject)，body 带 AutoOptions。全部合成，不联网。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = require('./_page_source');

function makeEl(tag, attrs) {
  return {
    tagName: tag.toUpperCase(),
    attributes: Object.assign({}, attrs || {}),
    children: [],
    parentElement: null,
    className: String((attrs && attrs.class) || ''),
    textContent: '',
    isConnected: true,
    events: [],
    getAttribute(name) {
      return this.attributes[name] === undefined ? null : String(this.attributes[name]);
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll() { return []; },
    closest(sel) {
      let node = this;
      while (node) {
        if (node.tagName === sel.toUpperCase()) return node;
        node = node.parentElement;
      }
      return null;
    },
    dispatchEvent(ev) { this.events.push(ev); return true; },
    focus() {},
    addEventListener() {},
    appendChild(child) { child.parentElement = this; this.children.push(child); return child; },
  };
}

function load(options) {
  const opts = options || {};
  const pm = makeEl('div', { class: 'ProseMirror', contenteditable: 'true' });
  const rows = [];
  for (let i = 1; i <= 5; i++) {
    const roleRow = makeEl('div', { role: 'row', 'aria-rowindex': String(i) });
    const row = makeEl('div', { class: 'translation-row', 'data-row-id': String(i - 1) });
    row.closest = (sel) => (String(sel).indexOf('role="row"') >= 0 ? roleRow : null);
    rows.push(row);
  }
  const document = {
    activeElement: null,
    cookie: 'X-CSRF-TOKEN=token',
    querySelector(sel) {
      if (sel.indexOf('ProseMirror') >= 0) return pm;
      if (sel.indexOf('translation-row') >= 0) return rows[0];
      return null;
    },
    querySelectorAll(sel) {
      if (sel.indexOf('translation-row') >= 0) return rows;
      return [];
    },
    getElementById() { return null; },
    createElement: () => makeEl('div'),
    addEventListener() {},
  };
  const pushes = [];
  const fetches = [];
  const xhrs = [];
  function FakeXHR() {
    this.status = 0;
    this.responseText = '';
    this.method = '';
    this.url = '';
    this.headers = {};
  }
  FakeXHR.prototype.open = function (method, url) {
    this.method = method;
    this.url = url;
  };
  FakeXHR.prototype.setRequestHeader = function (name, value) {
    this.headers[name] = value;
  };
  FakeXHR.prototype.send = function (body) {
    xhrs.push(this);
    this.body = body;
    this.status = 200;
    this.responseText = JSON.stringify({
      type: 'edtr', id: 4, meta: { status: 'partiallyEdited' },
      source: { symbols: [{ type: 2, name: 'mq:rxt', tagType: 1, inlineTagType: 1,
        display: { isSpecial: true, text: '2' },
        attributes: [{ type: 1, name: 'val', value: '${a}' }] }] },
      target: { symbols: [{ type: 1, value: 65 }] },
    });
  };
  let lastBatchAction = '';
  const context = {
    console, URL, JSON, Date, Promise, Object, Array, String, Number, Boolean, Math,
    parseInt, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: opts.setTimeout || setTimeout, setInterval: () => 0, clearInterval() {},
    Event: function (type, opts) { return { type, bubbles: !!(opts && opts.bubbles) }; },
    KeyboardEvent: function (type, init) {
      Object.assign(this, { type, bubbles: !!(init && init.bubbles) }, init || {});
    },
    location: { pathname: '/memoqweb/editor/projects/p/docs/d',
                href: 'https://example.test/memoqweb/editor/projects/p/docs/d',
                origin: 'https://example.test', host: 'example.test' },
    document,
    localStorage: { getItem: () => null },
    getSelection: () => null,
    XMLHttpRequest: FakeXHR,
    qt: { webChannelTransport: {} },
    QWebChannel: function (_transport, callback) {
      callback({ objects: { mdBridge: { push(payload) { pushes.push(payload); } } } });
    },
    fetch(url, options) {
      const body = options && options.body ? JSON.parse(options.body) : null;
      fetches.push({ url, options, body });
      const action = /\/rows\/(\d+)\/(confirm|reject)$/.exec(url);
      if (action) {
        lastBatchAction = action[2];
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            row: { meta: { status: action[2] === 'reject' ? 'rejected' : 'reviewer1Confirmed' } },
          }),
        });
      }
      if (url.endsWith('/rows/confirm') || url.endsWith('/rows/reject')) {
        lastBatchAction = url.endsWith('/rows/confirm') ? 'confirm' : 'reject';
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({ jobId: 'job-2' }),
        });
      }
      if (url.endsWith('/rows')) {
        const queued = Array.isArray(context.__rowStatusQueue) && context.__rowStatusQueue.length
          ? context.__rowStatusQueue.shift() : null;
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve([{
            id: 4, meta: { status: queued || (lastBatchAction === 'reject' ? 'rejected' : 'reviewer1Confirmed') },
            source: { symbols: [{ type: 2, name: 'mq:rxt', tagType: 1, inlineTagType: 1,
              display: { isSpecial: true, text: '2' },
              attributes: [{ type: 1, name: 'val', value: '${a}' }] }] },
            target: { symbols: [{ type: 1, value: 65 }] },
          }]),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
    },
  };
  context.window = context;
  context.__pushes = pushes;
  context.__fetches = fetches;
  context.__xhrs = xhrs;
  context.__pm = pm;
  context.__document = document;
  vm.createContext(context);
  vm.runInContext(SRC, context, { filename: 'bridge.js' });
  return context;
}

const ctx = load();
const api = ctx.__md.api;
const pm = ctx.__pm;
const cap = api.capabilities();
assert.strictEqual(cap.editor, 'new');
assert.strictEqual(cap.features.confirm, true);
assert.strictEqual(cap.features.reject, true);

const tick = () => new Promise((resolve) => setImmediate(resolve));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Slow partiallyEdited confirm job: the bridge keeps polling with backoff and,
// once the bounded poll budget is spent, reports a *pending* (not failed)
// action so the workspace can keep its optimistic row without a failure flap.
function makeFakeTimers() {
  const timers = [];
  const seenDelays = [];
  return {
    timers,
    seenDelays,
    setTimeout(fn, ms) {
      timers.push({ fn, ms: Number(ms) || 0 });
      return timers.length;
    },
    async flush(rounds) {
      for (let i = 0; i < (rounds || 12); i += 1) await new Promise((resolve) => setImmediate(resolve));
    },
    async drive(limit) {
      const max = limit || 500;
      await this.flush();
      let steps = 0;
      while (timers.length && steps < max) {
        const next = timers.shift();
        seenDelays.push(next.ms);
        next.fn();
        steps += 1;
        await this.flush();
      }
      return { steps, remaining: timers.length };
    },
  };
}

async function driveSlowConfirm(statusQueue) {
  const clock = makeFakeTimers();
  const ctx = load({ setTimeout: clock.setTimeout });
  ctx.__rowStatusQueue = statusQueue.slice();
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  const ret = ctx.__md.api.confirmSegment(5, '4', 'confirm:0:row-7:1');
  assert.strictEqual(ret.ok, true, 'slow confirm request is accepted');
  assert.strictEqual(ret.pending, true);
  const driven = await clock.drive();
  assert.strictEqual(driven.remaining, 0, 'the confirm poll loop always terminates within its bound');
  const pushes = ctx.__pushes.map((payload) => (typeof payload === 'string' ? JSON.parse(payload) : payload));
  const rowReads = ctx.__fetches.filter((f) => f.url.endsWith('/rows'));
  return { ctx, ret, pushes, rowReads, clock, driven };
}

(async () => {
  // 1) 确认第 5 行：rowNo=5 → rowId=4，走原生批量 rows/confirm，再轮询行状态。
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  let ret = api.confirmSegment(5);
  assert.strictEqual(ret.ok, true);
  assert.strictEqual(ret.pending, true);
  assert.strictEqual(ret.rowNo, 5);
  assert.strictEqual(String(ret.rowId), '4');
  await delay(900);
  const confirmReq = ctx.__fetches.find(
    (f) => f.url.endsWith('/rows/confirm'));
  assert.ok(confirmReq, ctx.__fetches.map((f) => f.url));
  assert.deepStrictEqual(confirmReq.body,
    { rowIds: ['4'], saveToTranslationMemory: true, autoOptions: {} });
  const acceptPush = ctx.__pushes.map((p) => JSON.parse(p))
    .find((p) => p.type === 'row-action-accepted');
  assert.ok(acceptPush, ctx.__pushes);
  assert.strictEqual(acceptPush.data.action, 'confirm');
  assert.strictEqual(acceptPush.data.rowNo, 5);
  const confirmPush = ctx.__pushes.map((p) => JSON.parse(p))
    .find((p) => p.type === 'row-action-result');
  assert.ok(confirmPush, ctx.__pushes);
  assert.strictEqual(confirmPush.data.ok, true);
  assert.strictEqual(confirmPush.data.action, 'confirm');
  assert.strictEqual(confirmPush.data.rowNo, 5);
  assert.strictEqual(confirmPush.data.status, 'reviewer1Confirmed');
  assert.strictEqual(confirmPush.data.mappedStatus, 'reviewer1');
  const confirmRowPolls = ctx.__fetches.filter((f) => f.url.endsWith('/rows'));
  // First two are the consecutive confirmed readbacks required before the ack;
  // the third is refreshRow(rowId) fired after the second confirmed readback.
  assert.strictEqual(confirmRowPolls.length, 3,
    'confirm ack still requires two consecutive confirmed row readbacks (E383 shortens delays, never the count)');
  assert.ok(confirmRowPolls.every((f) => f.body && f.body.scope === 'entireRow'),
    'both confirm readbacks are full-row reads of the target row');

  // E340: row_status canonical reviewer aliases (r1Confirmed/r2Confirmed) must
  // count as confirmed in the confirm polling allowlist, just like the
  // long-form reviewerNConfirmed spellings.
  for (const [alias, mapped] of [['r1Confirmed', 'reviewer1'], ['r2Confirmed', 'reviewer2']]) {
    ctx.__fetches.length = 0;
    ctx.__pushes.length = 0;
    ctx.__rowStatusQueue = [alias, alias];
    ret = api.confirmSegment(5);
    assert.strictEqual(ret.ok, true);
    await delay(900);
    const aliasAck = ctx.__pushes.map((p) => JSON.parse(p))
      .find((p) => p.type === 'row-action-result' && p.data && p.data.action === 'confirm');
    assert.ok(aliasAck && aliasAck.data.ok === true,
      `confirm ack accepts the ${alias} alias as a confirmed readback`);
    assert.strictEqual(aliasAck.data.mappedStatus, mapped,
      `${alias} maps to the canonical ${mapped} status`);
  }
  ctx.__rowStatusQueue = [];

  // E383: “two consecutive confirmed reads” must be truly consecutive. A
  // confirmed→edited→confirmed sequence must reset the streak and keep
  // polling until a further confirmed readback (4 reads + refreshRow = 5).
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  ctx.__rowStatusQueue = ['reviewer1Confirmed', 'partiallyEdited', 'reviewer1Confirmed', 'reviewer1Confirmed'];
  ret = api.confirmSegment(5);
  assert.strictEqual(ret.ok, true);
  await delay(1200);
  const nonConsecutivePolls = ctx.__fetches.filter((f) => f.url.endsWith('/rows'));
  assert.strictEqual(nonConsecutivePolls.length, 5,
    'a non-confirmed read resets confirmedSeen; ack waits for two truly consecutive confirmed reads');
  assert.ok(ctx.__pushes.map((p) => JSON.parse(p)).some((p) => p.type === 'row-action-result'
    && p.data && p.data.action === 'confirm' && p.data.ok === true),
  'confirm ack is emitted only after the consecutive streak is re-established');
  ctx.__rowStatusQueue = [];

  // 2) 拒绝第 3 行：rowNo=3 → rowId=2，走逐行 rows/<id>/reject，并从服务端复核。
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  ret = api.rejectSegment(3);
  assert.strictEqual(ret.ok, true);
  assert.strictEqual(String(ret.rowId), '2');
  await delay(300);
  const rejectReq = ctx.__fetches.find((f) => f.url.endsWith('/rows/2/reject'));
  assert.ok(rejectReq, ctx.__fetches.map((f) => f.url));
  const rejectPush = ctx.__pushes.map((p) => JSON.parse(p))
    .find((p) => p.type === 'row-action-result');
  assert.strictEqual(rejectPush.data.ok, true);
  assert.strictEqual(rejectPush.data.action, 'reject');
  assert.strictEqual(rejectPush.data.status, 'rejected');
  assert.strictEqual(rejectPush.data.mappedStatus, 'rejected');

  // 2b) 拒绝必须接受写回时的显式 rowId 覆盖，并回传请求 token 供事务关联。
  //     这里故意让 rowNo=5（默认解析会是 rowId=4）但显式写 rowId=2。
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  ret = api.rejectSegment(5, '2', 77);
  assert.strictEqual(ret.ok, true);
  assert.strictEqual(String(ret.rowId), '2');
  await delay(300);
  const explicitRejectReq = ctx.__fetches.find((f) => f.url.endsWith('/rows/2/reject'));
  assert.ok(explicitRejectReq, ctx.__fetches.map((f) => f.url));
  assert.ok(!ctx.__fetches.some((f) => f.url.endsWith('/rows/4/reject')),
    'explicit rowId must not be re-resolved from rowNo');
  const explicitRejectPush = ctx.__pushes.map((p) => JSON.parse(p))
    .find((p) => p.type === 'row-action-result' && p.data && p.data.action === 'reject');
  assert.ok(explicitRejectPush, ctx.__pushes);
  assert.strictEqual(explicitRejectPush.data.rowId, '2');
  assert.strictEqual(String(explicitRejectPush.data.requestId), '77');

  // 3) 结构操作走显式 rowId，不走整段 PUT。
  ctx.__fetches.length = 0;
  ctx.__pushes.length = 0;
  const lockRet = api.lockRow(2, true, 9);
  assert.strictEqual(lockRet.ok, true);
  assert.strictEqual(lockRet.rowId, '1');
  await tick();
  const lockReq = ctx.__fetches.find((f) => f.url.endsWith('/rows/1/lock'));
  assert.ok(lockReq, ctx.__fetches.map((f) => f.url));
  assert.deepStrictEqual(lockReq.body, { lockValue: true });
  const structural = ctx.__pushes.map((p) => JSON.parse(p))
    .find((p) => p.type === 'structural-result');
  assert.ok(structural, ctx.__pushes);
  assert.strictEqual(structural.data.ok, true);
  assert.strictEqual(structural.data.req, 9);

  // 3) 已真机确认：新版页面不响应 JS 合成的 Ctrl/Shift+Enter，产品路径必须走 HTTP。
  pm.events.length = 0;
  ctx.__fetches.length = 0;
  api.confirmSegment(1);
  await delay(450);
  assert.ok(ctx.__fetches.some((f) => f.url.endsWith('/rows/confirm')),
    ctx.__fetches.map((f) => f.url));
  assert.strictEqual(pm.events.length, 0, pm.events);

  // 4) 新版原生查找替换：合成 Ctrl+F 打开 memoQ 自己面板。
  pm.events.length = 0;
  const findRet = api.openFindReplace();
  assert.strictEqual(findRet.ok, true);
  assert.ok(pm.events.length >= 2, pm.events.length);
  assert.ok(pm.events.every((e) => e.key === 'f' && e.ctrlKey === true), pm.events);

  // 5) 过滤正则模式：isRegex 只随开关传给服务端。
  ctx.__fetches.length = 0;
  api.filterReq('target', '', '-', true);
  await tick();
  const freq = ctx.__fetches.find((f) => f.url.endsWith('/filter'));
  assert.ok(freq, ctx.__fetches.map((f) => f.url));
  assert.strictEqual(freq.body.filterSet.content.target.isRegex, true);
  assert.ok(!('isRegex' in (freq.body.filterSet.content.source || {})), freq.body);
  ctx.__fetches.length = 0;
  api.filterReq('source', '/', '', false);
  await tick();
  const freq2 = ctx.__fetches.find((f) => f.url.endsWith('/filter'));
  assert.ok(freq2 && !('isRegex' in freq2.body.filterSet.content.source), freq2);

  // 6) 按行号刷新缓存：rowNo=2 → rowId=1（未渲染行按 rowNo-1 兜底）。
  ctx.__fetches.length = 0;
  api.refreshRowCacheByRow(2);
  await tick();
  const refreshReq = ctx.__fetches.find(
    (f) => f.url.endsWith('/projects/p/docs/d/rows'));
  assert.ok(refreshReq, ctx.__fetches.map((f) => f.url));
  assert.strictEqual(String(JSON.parse(refreshReq.options.body).rowIds), '1');

  // 7) 新版写回必须先 PUT /rows/<id> 落库，成功后才让 SaveCoordinator 回调。
  const host = makeEl('div');
  pm.parentElement = host;
  pm.closest = (sel) => (String(sel).indexOf('ProseMirror') >= 0 ? pm : null);
  ctx.__document.activeElement = pm;
  const schema = {
    marks: {},
    text: (text) => ({ isText: true, text }),
    nodes: { tag: { create: (attrs) => ({ type: { name: 'tag' }, attrs }) } },
  };
  const doc = {
    attrs: { rowId: 4, segmentType: 'target', locked: false },
    forEach() {},
    content: { size: 0 },
    textBetween: () => '',
  };
  const view = {
    dom: pm, state: { schema, doc, tr: { replaceWith: () => ({}) } },
    dispatch() {},
  };
  const fiber = {
    memoizedState: { memoizedState: view, next: null },
    return: null, stateNode: null, memoizedProps: {},
  };
  Object.defineProperty(host, '__reactFiber$test', { value: fiber, enumerable: true });
  ctx.__document.querySelectorAll = (sel) =>
    (String(sel).indexOf('ProseMirror') >= 0 ? [pm] : []);
  api.startRows(5);
  await tick();
  ctx.__xhrs.length = 0;
  ctx.__pushes.length = 0;
  const written = api.writeSegment([
    { t: 'text', v: 'AB' },
    { t: 'tag', name: 'mq:rxt',
      attrs: { tagType: 1, inlineTagType: 1, name: 'mq:rxt', displayText: '2',
               attributes: [{ type: 1, name: 'val', value: '${a}' }],
               display: { isSpecial: true, text: '2' } },
      nativeRef: { sourceIndex: 0, occurrence: 0, symbol: {
        type: 2, name: 'mq:rxt', tagType: 1, inlineTagType: 1,
        display: { isSpecial: true, text: '2' },
        attributes: [{ type: 1, name: 'val', value: '${a}' }],
      } } },
  ], 4);
  assert.strictEqual(written.ok, true, JSON.stringify(written));
  assert.ok(Array.isArray(written.targetSymbols), 'write returns server target symbols for Tag verification');
  assert.strictEqual(ctx.__xhrs.length, 1);
  const xhr = ctx.__xhrs[0];
  assert.strictEqual(xhr.method, 'PUT');
  assert.ok(xhr.url.endsWith('/rows/4'), xhr.url);
  const sent = JSON.parse(xhr.body);
  assert.strictEqual(sent.side, 'target');
  assert.deepStrictEqual(sent.symbols.filter((s) => s.type === 1).map((s) => s.value),
                         [65, 66]);
  assert.ok(sent.symbols.some((s) => s.type === 2 && s.name === 'mq:rxt'), sent.symbols);
  const jsonPushes = ctx.__pushes.map((p) => (typeof p === 'string' ? JSON.parse(p) : p));
  assert.ok(jsonPushes.some((p) => p.type === 'row-write-result'), ctx.__pushes);
  const wr = jsonPushes.find((p) => p.type === 'row-write-result').data;
  assert.strictEqual(wr.rowNo, 5);
  assert.strictEqual(wr.mappedStatus, 'edited');

  // 8) Slow partiallyEdited confirm job: keep polling with backoff, then report
  //    pending at the bound — never a false failure or false success ack.
  {
    const slow = await driveSlowConfirm(Array.from({ length: 40 }, () => 'partiallyEdited'));
    const resultPush = slow.pushes.find((p) => p.type === 'row-action-result');
    assert.ok(resultPush, 'a bounded slow confirm still reports its outcome');
    assert.strictEqual(resultPush.data.ok, false);
    assert.strictEqual(resultPush.data.pending, true,
      'a still-partiallyEdited confirm at the polling bound is pending, not failed');
    assert.strictEqual(resultPush.data.action, 'confirm');
    assert.strictEqual(resultPush.data.rowNo, 5);
    assert.strictEqual(String(resultPush.data.rowId), '4');
    assert.strictEqual(resultPush.data.status, 'partiallyEdited');
    assert.strictEqual(String(resultPush.data.requestId), 'confirm:0:row-7:1');
    assert.ok(String(resultPush.data.err).includes('确认处理中'), JSON.stringify(resultPush.data));
    assert.ok(!slow.pushes.some((p) => p.type === 'row-action-result' && p.data && p.data.ok),
      'a slow confirm never emits a success ack while the row stays partiallyEdited');
    assert.strictEqual(slow.rowReads.length, 30,
      'the poll loop is bounded to 30 row readbacks before reporting pending');
    assert.strictEqual(slow.rowReads.filter((f) => !f.body || f.body.scope !== 'entireRow').length, 0,
      'every confirm poll is a full-row read of the target row');
    assert.ok(slow.clock.seenDelays.includes(300) && slow.clock.seenDelays.includes(600),
      'slow polling backs off from 300ms to 600ms: ' + JSON.stringify(slow.clock.seenDelays));
    const simulatedWait = slow.clock.seenDelays.reduce((sum, ms) => sum + ms, 0);
    assert.ok(simulatedWait > 0 && simulatedWait <= 20000,
      'the bounded polling worst case stays under a 20s simulated wait: ' + simulatedWait);
  }
  // 9) Slow but eventually-confirming job: the same loop converges to success
  //    and never also emits the pending result.
  {
    const slowSettled = await driveSlowConfirm(
      Array(10).fill('partiallyEdited').concat(['reviewer1Confirmed', 'reviewer1Confirmed']));
    const ack = slowSettled.pushes.find((p) => (
      p.type === 'row-action-result' && p.data && p.data.action === 'confirm'
    ));
    assert.ok(ack, JSON.stringify(slowSettled.pushes));
    assert.strictEqual(ack.data.ok, true,
      'a slow job that eventually reaches confirmed reports success');
    assert.strictEqual(ack.data.mappedStatus, 'reviewer1');
    assert.ok(!slowSettled.pushes.some((p) => (
      p.type === 'row-action-result' && p.data && p.data.pending
    )), 'a job that settles late must not also emit a pending result');
    assert.ok(slowSettled.clock.seenDelays.includes(600),
      'polling backed off to 600ms while the job was slow');
  }

  console.log('NEW_EDITOR_ACTIONS_TEST: PASS (offline only)');
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
