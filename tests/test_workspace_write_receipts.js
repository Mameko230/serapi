const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const workspaceDir = path.join(__dirname, '../electron/workspace');
const app = fs.readFileSync(path.join(workspaceDir, 'app.js'), 'utf8');
const workspaceCores = ['async-core.js', 'store-core.js', 'tag-core.js', 'row-core.js', 'editor-dom-core.js',
  'persistence-core.js', 'cache-core.js', 'error-core.js', 'run-lines.js']
  .map((fileName) => fs.readFileSync(path.join(workspaceDir, fileName), 'utf8'));
const rowOps = fs.readFileSync(path.join(__dirname, '../bridge/row_ops.js'), 'utf8');
const fixture = {
  synthetic: true,
  origin: 'https://example.test',
  route: '/memoqweb/editor/projects/project-example/docs/',
  sourceA: 'Exit',
  sourceB: 'Play',
};

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function row(key, source, target = '') {
  return { key, no: Number(key) + 1, src: source, tgt: target, tgtLines: [target],
    status: 'edited', _serverTgt: target };
}

function detailReply(seg, target) {
  return { ok: true, value: { tokens: [], detail: {
    key: seg.key, no: seg.no, src: seg.src, tgt: target, tgtLines: [target], status: 'edited',
  } } };
}

function harness(storage = new Map()) {
  const calls = [];
  const notices = [];
  const timers = new Map();
  const nodes = new Map();
  const target = { textContent: '' };
  let timerId = 0;
  let dispatch;
  let engineUrl;
  const host = {
    info: async () => ({ engineUrl }),
    onEngineEvent: (receive) => { dispatch = receive; },
    sidecar: { call: async (method, input) => {
      if (method === 'workspace.normalize') return host.normalize(input.rows);
      if (method === 'workspace.normalize_segment') {
        return { ok: true, result: { ok: true, segment: input.segment.detail } };
      }
      return host.decide(input);
    } },
    decide: async () => ({ ok: true, result: { ok: true, allowed: true } }),
    normalize: async (rows) => ({ ok: true, result: { segments: rows } }),
    async invokeEngineApi(method, args, expectedUrl) {
      calls.push({ method, args, expectedUrl });
      if (expectedUrl && expectedUrl !== engineUrl) return { ok: false, error: 'document-changed' };
      if (method === 'writeSegment') return host.write(args);
      if (method === 'confirmSegment') return host.confirm(args);
      if (method === 'readSegment') return host.read(args, expectedUrl);
      return { ok: true, value: {} };
    },
    read: async () => ({ ok: false }),
    write: async (args) => ({ ok: true, value: { ok: true, rowId: args[1] } }),
    confirm: async (args) => ({ ok: true, value: { ok: true, pending: true, rowId: args[1], requestId: args[2] } }),
  };
  const document = {
    addEventListener() {},
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, { textContent: '', addEventListener() {} });
      return nodes.get(selector);
    },
    querySelectorAll: (selector) => selector.startsWith('#codePane ') ? [target] : [],
  };
  const ctx = vm.createContext({
    URL, document, location: { hash: '' }, window: { serapiHost: host }, target, notices,
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    setTimeout(callback, delay) { timers.set(++timerId, { callback, delay }); return timerId; },
    clearTimeout: (id) => timers.delete(id),
  });
  const run = (code) => vm.runInContext(code, ctx);
  for (const source of workspaceCores) run(source);
  run(app.slice(0, app.lastIndexOf('document.querySelector("#tmCompareRestore")')));
  const loadDetail = run('loadSegmentDetail');
  run([
    'buildTargetTokensFromDom = () => [{t:"text", v:target.textContent}];',
    'hydrateTargetTagTokens = (tokens) => tokens;',
    'toast = (text) => notices.push(text);',
    'renderEditor = (seg) => { target.textContent = seg.tgt; };',
    'renderSegmentList = patchFilterCorpusRow = noteFilterStatusChange = () => {};',
    'refreshHitsAfterAction = scheduleStatusSync = traceStatusSources = () => {};',
    'enterWorkspaceView = updateDataSource = renderNativeProgress = () => {};',
    'scheduleSimilarRefresh = scheduleAmbientWork = loadSegmentDetail = () => {};',
    'applyTermHighlights = applyLimitSnapshot = scheduleLiveQaLint = computeLimitSnapshot = () => {};',
    'loadHitsForSegment = loadContextForSegment = async () => {};',
    'scheduleHitsPrefetch = prefetchNextSegmentDetail = () => {};',
    'resetDocumentFilterForDocumentChange = () => {};',
    'refreshNativeProgress = refreshVisibleStatuses = canUseFreshStatuses = async () => true;',
    'selectSegment = (no) => { state.current = segments.findIndex((seg) => seg.no === no); renderEditor(segments[state.current]); };',
    'initEngineEvents();',
  ].join('\n'));
  return {
    calls, notices, host, target, storage, run, loadDetail,
    open(doc, rows, origin = fixture.origin, suffix = '') {
      engineUrl = doc ? origin + fixture.route + doc + suffix : origin + '/memoqweb';
      Object.assign(ctx, { rows, engineUrl });
      run('workspaceSource = "engine-listRows"; currentDocumentUrl = engineUrl; setSegments(rows); state.current = 0; renderEditor(rows[0]);');
    },
    navigateEngine(url) { engineUrl = url; },
    refresh(preloaded) {
      ctx.preloaded = preloaded;
      return run('refreshWorkspaceFromEngine(true, preloaded)');
    },
    edit(seg, text, flush = true) {
      target.textContent = text;
      seg.tgt = text;
      seg.tgtLines = [text];
      seg._dirty = seg._userEdited = true;
      seg._localEditSeq = (seg._localEditSeq || 0) + 1;
      ctx.editing = seg;
      run('saveDraftSoon(editing);');
      if (flush) this.fireTimers(280);
    },
    restore(seg) { ctx.toRestore = seg; return run('restoreDraft(toRestore)'); },
    clear(seg) { ctx.toClear = seg; run('clearDraft(toClear)'); },
    save(confirm = false) { return run('saveCurrentSegment(' + confirm + ')'); },
    event(type, data) { dispatch({ type, data }); },
    fireTimers(delay) {
      for (const [id, timer] of [...timers]) {
        if (delay !== undefined && timer.delay !== delay) continue;
        timers.delete(id);
        timer.callback();
      }
    },
  };
}

const drain = () => new Promise((done) => setImmediate(done));

test('delayed save leaves the newer editor revision and recoverable local draft', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA);
  workspace.open('doc-a', [seg]);
  workspace.edit(seg, 'A');
  const reply = deferred();
  workspace.host.write = () => reply.promise;
  const saving = workspace.save();
  await drain();
  assert.equal(workspace.calls.filter((call) => call.method === 'writeSegment').length, 1);
  workspace.edit(seg, 'B');
  reply.resolve({ ok: true, value: { ok: true, rowId: '0' } });
  await saving;
  assert.equal(workspace.target.textContent, 'B');
  assert.equal(seg._dirty, true);
  assert.ok(!workspace.notices.some((notice) => notice.endsWith('· 已保存')));
  assert.equal(workspace.calls.filter((call) => call.method === 'writeSegment').length, 1);
  const reopened = row('0', fixture.sourceA, 'A');
  workspace.open('doc-a', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'B');
  workspace.run('renderEditor(segments[state.current]);');
  workspace.host.write = async (args) => ({ ok: true, value: { ok: true, rowId: args[1] } });
  await workspace.save();
  assert.deepEqual(workspace.calls.filter((call) => call.method === 'writeSegment')
    .map((call) => call.args[0][0].v), ['A', 'B']);
  assert.equal(reopened._dirty, false);
  assert.equal(workspace.storage.size, 0);
});

test('a same-ID same-length row in a different document cannot read or clear the draft', () => {
  const workspace = harness();
  const rowA = row('0', fixture.sourceA);
  workspace.open('doc-a', [rowA]);
  workspace.edit(rowA, 'A draft');
  const rowB = row('0', fixture.sourceB);
  workspace.open('doc-b', [rowB]);
  assert.equal(workspace.restore(rowB), false);
  workspace.clear(rowB);
  const reopened = row('0', fixture.sourceA);
  workspace.open('doc-a', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'A draft');
});

test('a preloaded row window is reused only for the matching live Engine document', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA, 'First');
  const second = row('0', fixture.sourceB, 'Second');
  const docUrl = fixture.origin + fixture.route + 'doc-b';
  const preloaded = { docUrl, rows: [second], total: 1 };
  workspace.open('doc-a', [first]);
  assert.equal(await workspace.refresh(preloaded), false);
  assert.equal(workspace.target.textContent, 'First');

  const engineUrl = docUrl + '?mode=translation#row=1';
  workspace.navigateEngine(engineUrl);
  assert.equal(await workspace.refresh(preloaded), true);
  assert.equal(workspace.target.textContent, 'Second');
  assert.equal(workspace.run('currentDocumentUrl'), engineUrl);
  assert.ok(!workspace.calls.some((call) => call.method === 'listRows'));
});

test('a preloaded window is not installed if the Engine moves during normalization', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA, 'First');
  const second = row('0', fixture.sourceB, 'Second');
  const docUrl = fixture.origin + fixture.route + 'doc-b';
  const normalized = deferred();
  workspace.open('doc-a', [first]);
  workspace.navigateEngine(docUrl);
  workspace.host.normalize = () => normalized.promise;

  const switching = workspace.refresh({ docUrl, rows: [second], total: 1 });
  await drain();
  workspace.navigateEngine(fixture.origin + fixture.route + 'doc-c');
  normalized.resolve({ ok: true, result: { segments: [second] } });

  assert.equal(await switching, false);
  assert.equal(workspace.target.textContent, 'First');
  assert.equal(workspace.run('currentDocumentUrl'), fixture.origin + fixture.route + 'doc-a');
});

test('the workspace store retains editor defaults and publishes the protected draft row', () => {
  const workspace = harness();
  assert.equal(workspace.run('state.statusFilter'), 'all');
  assert.equal(workspace.run('Array.isArray(state.filterConditions)'), true);
  const original = row('0', fixture.sourceA);
  workspace.open('doc-a', [original]);
  workspace.edit(original, 'keep draft');
  workspace.run(`applySnapshot({segments: [{key: '0', no: 1, src: 'Exit', tgt: 'older snapshot'}]}, true);`);
  assert.equal(workspace.run('workspaceStore.get("segments") === segments'), true);
  assert.equal(workspace.run('workspaceStore.get("segments")[0].tgt'), 'keep draft');
  assert.equal(original._dirty, true);
});

test('returning to a row can reload detail while the previous request is still settling', async () => {
  for (const outcome of ['late success', 'late failure']) {
    const workspace = harness();
    const first = row('0', fixture.sourceA);
    const second = row('1', fixture.sourceB);
    const earlier = deferred();
    const newer = deferred();
    let firstReads = 0;
    workspace.open('doc-a', [first, second]);
    workspace.host.read = ([key]) => String(key) === first.key
      ? (++firstReads === 1 ? earlier.promise : newer.promise)
      : Promise.resolve(detailReply(second, 'second detail'));
    const oldRead = workspace.loadDetail(0);
    workspace.run('selectSegment(2);');
    await workspace.loadDetail(1);
    workspace.run('selectSegment(1);');
    const nextRead = workspace.loadDetail(0);
    assert.equal(firstReads, 2, 'a stale request must not mark the row as already loaded');

    if (outcome === 'late failure') earlier.reject(new Error('slow request failed'));
    else earlier.resolve(detailReply(first, 'outdated detail'));
    await oldRead;
    assert.equal(first.tgt, '');
    assert.equal(first._detailLoading, true, 'old request must not end the new loading state');
    newer.resolve(detailReply(first, 'current detail'));
    await nextRead;
    assert.equal(workspace.target.textContent, 'current detail');
    assert.equal(first._detailLoading, false);
    assert.equal(first._detailLoaded, true);
  }
});

test('a document switch never reuses foreground or prefetched detail for the same row ID', async () => {
  for (const prefetch of [false, true]) {
    const workspace = harness();
    const first = row('0', fixture.sourceA);
    const second = row('0', fixture.sourceB);
    const oldDetail = deferred();
    const rowsLoading = deferred();
    const docA = fixture.origin + fixture.route + 'doc-a';
    const docB = fixture.origin + fixture.route + 'doc-b';
    workspace.open('doc-a', [first]);
    workspace.host.read = (_args, url) => url === docA
      ? oldDetail.promise : Promise.resolve(detailReply(second, 'doc B detail'));
    if (prefetch) workspace.run('prefetchSegmentDetail(segments[state.current])');
    else workspace.loadDetail(0);
    await drain();
    assert.equal(workspace.calls.filter((call) => call.method === 'readSegment').length, 1);

    workspace.navigateEngine(docB);
    workspace.host.normalize = () => rowsLoading.promise;
    const switching = workspace.refresh({ docUrl: docB, rows: [second], total: 1 });
    await drain();
    oldDetail.resolve(detailReply(first, 'doc A detail'));
    await drain();
    rowsLoading.resolve({ ok: true, result: { segments: [second] } });
    assert.equal(await switching, true);
    await workspace.loadDetail(0);
    assert.equal(workspace.target.textContent, 'doc B detail');
    assert.ok(workspace.calls.some((call) => call.method === 'readSegment' && call.expectedUrl === docB));
  }
});

test('a cached document switch keeps an edit made while its rows are loading in the old draft slot', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA);
  const second = row('0', fixture.sourceB);
  const docUrl = fixture.origin + fixture.route + 'doc-b';
  const normalized = deferred();
  workspace.open('doc-a', [first]);
  workspace.edit(first, 'Earlier draft');
  workspace.navigateEngine(docUrl);
  workspace.host.normalize = () => normalized.promise;

  const switching = workspace.refresh({ docUrl, rows: [second], total: 1 });
  await drain();
  workspace.edit(first, 'Latest draft', false);
  normalized.resolve({ ok: true, result: { segments: [second] } });
  assert.equal(await switching, true);
  assert.equal(workspace.target.textContent, '');
  assert.equal(workspace.restore(second), false);

  const reopened = row('0', fixture.sourceA);
  workspace.open('doc-a', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'Latest draft');
  assert.ok(!workspace.calls.some((call) => call.method === 'writeSegment'));
});

test('pending confirmation followed by HTTP 403 never announces success', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA);
  workspace.open('doc-a', [seg]);
  workspace.edit(seg, 'A');
  const confirming = workspace.save(true);
  await drain();
  const args = workspace.calls.find((call) => call.method === 'confirmSegment')?.args;
  assert.ok(args);
  const pendingStatus = seg.status;
  const pendingNote = workspace.run('$("#statusNote").textContent');
  workspace.event('row-action-result', {
    action: 'confirm', rowId: '0', rowNo: 1, requestId: args[2], ok: false, err: 'HTTP 403',
  });
  await confirming;
  assert.equal(pendingStatus, 'edited');
  assert.match(pendingNote, /确认中|确认已提交/);
  assert.ok(!workspace.notices.some((toast) => /已确认|已保存并确认/.test(toast)));
  assert.match(workspace.run('$("#statusNote").textContent'), /译文已保存.*确认/);
  assert.ok(workspace.notices.some((toast) => toast.includes('403')));
  assert.equal(workspace.target.textContent, 'A');
});

test('origin isolates slots, while query/fragment do not split a known document', () => {
  const workspace = harness();
  const original = row(0, fixture.sourceA);
  workspace.open('doc-a', [original], fixture.origin, '?view=editor');
  workspace.edit(original, 'draft');
  const wrongServer = row(0, fixture.sourceA);
  workspace.open('doc-a', [wrongServer], 'https://other.example.test');
  assert.equal(workspace.restore(wrongServer), false);
  workspace.clear(wrongServer);
  const reopened = row(0, fixture.sourceA);
  workspace.open('doc-a', [reopened], fixture.origin, '#row=1');
  assert.equal(workspace.restore(reopened), true);
});

test('unscoped legacy draft is neither restored nor removed without document identity', () => {
  const legacy = JSON.stringify({ lines: ['old draft'], baseTgt: '', srcLen: 4 });
  const storage = new Map([['serapi:draft:0:4', legacy]]);
  const workspace = harness(storage);
  const original = row('0', fixture.sourceA);
  workspace.open('', [original]);
  assert.equal(workspace.restore(original), false);
  workspace.edit(original, 'in memory');
  assert.match(workspace.run('$("#autosaveNote").textContent'), /未存到本机/);
  workspace.clear(original);
  workspace.open('doc-a', [row('0', fixture.sourceA)]);
  assert.equal(workspace.run('restoreDraft(segments[state.current])'), false);
  assert.equal(storage.size, 1);
  assert.equal(storage.get('serapi:draft:0:4'), legacy);
});

test('scoped draft recovery requires a supported schema, exact source and matching baseline', () => {
  const workspace = harness();
  const original = row('0', fixture.sourceA, 'baseline');
  workspace.open('doc-a', [original]);
  workspace.edit(original, 'new draft');
  const [[key, serialized]] = workspace.storage;
  const saved = JSON.parse(serialized);
  assert.equal(saved.v, 2);
  assert.equal(saved.source, fixture.sourceA);
  assert.equal(saved.baseTgt, 'baseline');

  const legacyScoped = { lines: ['new draft'], source: fixture.sourceA, baseTgt: 'baseline' };
  for (const payload of [saved, legacyScoped]) {
    const raw = JSON.stringify(payload);
    workspace.storage.set(key, raw);
    const changedSource = row('0', fixture.sourceB, 'baseline');
    workspace.open('doc-a', [changedSource]);
    assert.equal(workspace.restore(changedSource), false);
    assert.equal(changedSource.tgt, 'baseline');
    const changedTarget = row('0', fixture.sourceA, 'server edit');
    workspace.open('doc-a', [changedTarget]);
    assert.equal(workspace.restore(changedTarget), false);
    assert.equal(changedTarget._draftConflict, true);
    assert.equal(changedTarget.tgt, 'server edit');
    const reopened = row('0', fixture.sourceA, 'baseline');
    workspace.open('doc-a', [reopened]);
    assert.equal(workspace.restore(reopened), true);
    assert.equal(reopened.tgt, 'new draft');
    assert.equal(workspace.storage.get(key), raw);
  }

  for (const payload of [{ ...saved, v: 99 }, { ...saved, source: undefined, srcLen: 4 }]) {
    const raw = JSON.stringify(payload);
    workspace.storage.set(key, raw);
    const reopened = row('0', fixture.sourceA, 'baseline');
    workspace.open('doc-a', [reopened]);
    assert.equal(workspace.restore(reopened), false);
    assert.equal(reopened.tgt, 'baseline');
    assert.equal(workspace.storage.get(key), raw);
  }
});

test('a detached draft timer persists its own row, not the newly selected editor', () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA);
  const second = row('1', fixture.sourceB);
  workspace.open('doc-a', [first, second]);
  workspace.edit(first, 'row one', false);
  workspace.run('selectSegment(2);');
  workspace.edit(second, 'row two');
  const reopened = row('0', fixture.sourceA);
  workspace.open('doc-a', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'row one');
});

test('detached drafts preserve Tag metadata and line boundaries from either row representation', () => {
  const tag = { t: 'tag', name: 'sample', display: '1', attrs: { type: 'inline-self-closed' } };
  const prefix = { t: 'text', v: 'alpha ' };
  const suffix = { t: 'text', v: 'beta' };
  const tokens = [prefix, tag, { t: 'newline' }, suffix];
  for (const runs of [tokens, [[prefix, { t: 'tag', token: tag }], [suffix]]]) {
    const workspace = harness();
    const first = row('0', fixture.sourceA);
    const second = row('1', fixture.sourceB);
    workspace.open('doc-a', [first, second]);
    workspace.edit(first, 'alpha 1 beta', false);
    first.tgtLines = ['alpha 1', 'beta'];
    first.tgtRuns = runs;
    workspace.run('selectSegment(2);');
    workspace.fireTimers(280);

    const [raw] = workspace.storage.values();
    assert.deepEqual(JSON.parse(raw).tokens, tokens);
    const reopened = row('0', fixture.sourceA);
    workspace.open('doc-a', [reopened]);
    assert.equal(workspace.restore(reopened), true);
    assert.deepEqual([...reopened.tgtLines], ['alpha 1', 'beta']);
    assert.deepEqual(structuredClone(reopened.tgtRuns[0][1].token), tag);
  }
});

test('late write of one row leaves another selected row and note alone', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA);
  const second = row('1', fixture.sourceB);
  workspace.open('doc-a', [first, second]);
  workspace.edit(first, 'first');
  const reply = deferred();
  workspace.host.write = () => reply.promise;
  const pending = workspace.save();
  await drain();
  workspace.run('selectSegment(2); $("#statusNote").textContent = "other row";');
  workspace.edit(second, 'second');
  reply.resolve({ ok: true, value: { ok: true, rowId: '0' } });
  await pending;
  assert.equal(first._dirty, false);
  assert.equal(second._dirty, true);
  assert.equal(workspace.target.textContent, 'second');
  assert.equal(workspace.run('$("#statusNote").textContent'), 'other row');
});

test('late write receipt cannot settle the same row ID in the new document', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA);
  workspace.open('doc-a', [first]);
  workspace.edit(first, 'first');
  const reply = deferred();
  workspace.host.write = () => reply.promise;
  const pending = workspace.save(true);
  await drain();
  const second = row('0', fixture.sourceB);
  workspace.open('doc-b', [second]);
  workspace.edit(second, 'second');
  reply.resolve({ ok: true, value: { ok: true, rowId: '0' } });
  await pending;
  assert.equal(workspace.target.textContent, 'second');
  assert.equal(second._dirty, true);
  assert.ok(!workspace.calls.some((call) => call.method === 'confirmSegment'));
  const reopened = row('0', fixture.sourceB);
  workspace.open('doc-b', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'second');
});

test('after native navigation, a queued write is refused in the Engine before reaching a new document', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA);
  workspace.open('doc-a', [seg]);
  workspace.edit(seg, 'draft');
  const policy = deferred();
  workspace.host.decide = () => policy.promise;
  let engineWrites = 0;
  workspace.host.write = async () => { ++engineWrites; };
  const pending = workspace.save();
  await drain();
  workspace.navigateEngine(fixture.origin + fixture.route + 'doc-b');
  policy.resolve({ ok: true, result: { ok: true, allowed: true } });
  await pending;
  assert.equal(engineWrites, 0);
  assert.equal(seg._dirty, true);
  assert.equal(workspace.target.textContent, 'draft');
});

test('HTTP acceptance advances without success; only a correlated result marks the original row', async () => {
  const workspace = harness();
  const first = row('0', fixture.sourceA);
  const second = row('1', fixture.sourceB);
  workspace.open('doc-a', [first, second]);
  workspace.edit(first, 'text');
  const pending = workspace.save(true);
  await drain();
  const { args } = workspace.calls.find((call) => call.method === 'confirmSegment');
  assert.equal(args[1], workspace.calls.find((call) => call.method === 'writeSegment').args[1]);
  assert.ok(args[2]);
  const receipt = { action: 'confirm', rowNo: 1, rowId: '0', requestId: args[2] };
  workspace.fireTimers(0);
  assert.equal(workspace.run('state.current'), 0);
  workspace.event('row-action-accepted', receipt);
  workspace.fireTimers(0);
  assert.equal(workspace.run('state.current'), 1);
  assert.equal(first.status, 'edited');
  workspace.edit(second, 'second draft');
  workspace.event('row-action-result', { ...receipt, ok: true, mappedStatus: 'reviewer1' });
  await pending;
  assert.equal(first.status, 'reviewer1');
  assert.equal(second.status, 'edited');
  assert.equal(workspace.target.textContent, 'second draft');
  assert.equal(second._dirty, true);
});

test('slow confirmation waits for two matching reads or reports an unknown result without resending', async () => {
  for (const verified of [true, false]) {
    const workspace = harness();
    const segment = row('0', fixture.sourceA, 'stored');
    workspace.open('doc-a', [segment]);
    const timers = [];
    const receipts = [];
    let submitted = 0;
    let reads = 0;
    let elapsed = 0;
    const bridge = vm.createContext({
      window: {},
      setTimeout(callback, delay) { timers.push({ callback, delay }); },
    });
    vm.runInContext(rowOps, bridge);
    const api = bridge.window.__mdRowOps.create({
      detect: () => 'new',
      docBase: () => fixture.origin + '/api/docs/doc-a',
      headers: () => ({}),
      batchRowActions: true,
      rowStatus: () => 'reviewer1',
      refreshRow() {},
      push(type, data) {
        receipts.push({ type, data });
        workspace.event(type, data);
      },
      async fetch(url, options) {
        assert.deepEqual(JSON.parse(options.body).rowIds, [0]);
        if (url.endsWith('/rows/confirm')) {
          submitted += 1;
          return { status: 200, json: async () => ({ jobId: 'synthetic-slow-job' }) };
        }
        assert.ok(url.endsWith('/rows'));
        reads += 1;
        if (reads === 13) return { status: 503 };
        const status = verified && reads >= 25 ? 'reviewer1Confirmed' : 'partiallyEdited';
        return { status: 200, json: async () => [{ id: reads === 25 ? 1 : 0, meta: { status } }] };
      },
    });
    workspace.host.confirm = async (args) => ({ ok: true, value: api.api_confirmSegment(...args) });
    const confirming = workspace.save(true);
    await drain();
    assert.equal(receipts[0]?.type, 'row-action-accepted');
    while (timers.length && reads < 40) {
      const timer = timers.shift();
      elapsed += timer.delay;
      timer.callback();
      await drain();
      if (reads < (verified ? 27 : 30)) {
        assert.equal(receipts.length, 1);
        assert.equal(segment.status, 'edited');
      }
    }
    const receipt = receipts[1];
    assert.equal(receipt?.type, 'row-action-result');
    assert.equal(receipt.data.requestId, receipts[0].data.requestId);
    assert.equal(receipt.data.rowId, '0');
    assert.equal(receipt.data.ok, verified);
    assert.equal(reads, verified ? 27 : 30);
    assert.ok(elapsed > 12000 && elapsed < workspace.run('CONFIRM_RECEIPT_TIMEOUT_MS'));
    await confirming;
    if (verified) {
      assert.equal(segment.status, 'reviewer1');
      assert.match(workspace.run('$("#statusNote").textContent'), /已确认/);
    } else {
      assert.equal(receipt.data.pending, true);
      assert.equal(segment.status, 'edited');
      assert.match(workspace.run('$("#statusNote").textContent'), /确认结果未知.*确认处理中/);
      workspace.fireTimers(600);
      await drain();
      assert.ok(!workspace.notices.some((notice) => /已确认|确认未生效/.test(notice)));
    }
    assert.equal(submitted, 1);
    assert.equal(workspace.calls.filter((call) => call.method === 'confirmSegment').length, 1);
    assert.ok(!workspace.calls.some((call) => call.method === 'writeSegment'));
  }
});

test('confirmation receipt may arrive before IPC ack and never clears a newer draft', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA);
  workspace.open('doc-a', [seg, row('1', fixture.sourceB)]);
  workspace.edit(seg, 'A');
  const ipc = deferred();
  workspace.host.confirm = () => ipc.promise;
  const pending = workspace.save(true);
  await drain();
  workspace.edit(seg, 'B');
  const { args } = workspace.calls.find((call) => call.method === 'confirmSegment');
  workspace.event('row-action-result', {
    action: 'confirm', rowNo: 1, rowId: '0', requestId: args[2], ok: true, status: 'confirmed',
  });
  ipc.resolve({ ok: true, value: { ok: true, pending: true, rowId: '0', requestId: args[2] } });
  await pending;
  workspace.fireTimers(0);
  workspace.fireTimers(600);
  assert.equal(workspace.target.textContent, 'B');
  assert.equal(seg._dirty, true);
  assert.equal(workspace.run('state.current'), 0);
  assert.match(workspace.run('$("#statusNote").textContent'), /上一版.*当前修改未写回/);
  assert.equal(workspace.calls.filter((call) => call.method === 'confirmSegment').length, 1);
  const reopened = row('0', fixture.sourceA, 'A');
  workspace.open('doc-a', [reopened]);
  assert.equal(workspace.restore(reopened), true);
  assert.equal(reopened.tgt, 'B');
});

test('lost receipt times out; late older and mismatched-row results cannot settle a retry', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA, 'already stored');
  workspace.open('doc-a', [seg]);
  const first = workspace.save(true);
  await drain();
  const firstId = workspace.calls.find((call) => call.method === 'confirmSegment').args[2];
  workspace.fireTimers(30000);
  await first;
  assert.equal(seg.status, 'edited');
  assert.match(workspace.run('$("#statusNote").textContent'), /未提交译文写回.*确认结果未知/);
  const retry = workspace.save(true);
  await drain();
  const retryId = workspace.calls.filter((call) => call.method === 'confirmSegment').at(-1).args[2];
  assert.notEqual(firstId, retryId);
  const receipt = { action: 'confirm', rowNo: 1, rowId: '0', ok: true, status: 'confirmed' };
  workspace.event('row-action-result', { ...receipt, requestId: firstId });
  workspace.event('row-action-result', { ...receipt, requestId: retryId, rowId: '1' });
  await drain();
  assert.equal(seg.status, 'edited');
  workspace.event('row-action-result', { ...receipt, requestId: retryId });
  await retry;
  assert.equal(seg.status, 'confirmed');
  assert.ok(!workspace.calls.some((call) => call.method === 'writeSegment'));
});

test('confirmation for a document no longer open does not target the matching row in the new one', async () => {
  const workspace = harness();
  const seg = row('0', fixture.sourceA, 'stored');
  workspace.open('doc-a', [seg]);
  const pending = workspace.save(true);
  await drain();
  const requestId = workspace.calls.find((call) => call.method === 'confirmSegment').args[2];
  const other = row('0', fixture.sourceB);
  workspace.open('doc-b', [other]);
  workspace.edit(other, 'other draft');
  workspace.event('row-action-result', {
    action: 'confirm', rowNo: 1, rowId: '0', requestId, ok: true, status: 'confirmed',
  });
  await pending;
  assert.equal(other.status, 'edited');
  assert.equal(workspace.target.textContent, 'other draft');
  assert.equal(other._dirty, true);
  assert.equal(workspace.storage.size, 1);
});

test('a pending or mismatched translation receipt preserves the draft and does not start confirmation', async () => {
  for (const value of [{ ok: true, pending: true, rowId: '0' }, { ok: true, rowId: '1' }]) {
    const workspace = harness();
    const seg = row('0', fixture.sourceA);
    workspace.open('doc-a', [seg]);
    workspace.edit(seg, 'draft');
    workspace.host.write = async () => ({ ok: true, value });
    await workspace.save(true);
    assert.equal(seg._dirty, true);
    assert.equal(workspace.target.textContent, 'draft');
    assert.equal(workspace.storage.size, 1);
    assert.ok(!workspace.calls.some((call) => call.method === 'confirmSegment'));
    assert.match(workspace.run('$("#statusNote").textContent'), /未能核实/);
  }
});

test('returned Tag identities must match before clearing a draft or confirming the row', async () => {
  const symbol = { type: 2, name: 'sample', inlineTagType: 2, display: { text: '1' } };
  for (const { targetSymbols, direct, matches } of [
    { targetSymbols: [{ ...symbol, name: '.rxt' }], direct: false, matches: false },
    { targetSymbols: [], direct: true, matches: false },
    { targetSymbols: [symbol], direct: false, matches: true },
  ]) {
    const workspace = harness();
    const seg = row('0', fixture.sourceA);
    workspace.open('doc-a', [seg]);
    workspace.edit(seg, 'draft');
    workspace.run(`buildTargetTokensFromDom = () => [
      { t: "text", v: target.textContent },
      { t: "tag", name: "sample", display: "1", attrs: { type: "inline-self-closed" } },
    ];`);
    workspace.host.write = async () => ({ ok: true, value: { ok: true, rowId: '0', direct, targetSymbols } });

    const saving = workspace.save(!matches);
    await drain();
    assert.equal(workspace.calls.filter((call) => call.method === 'writeSegment').length, 1);
    assert.ok(!workspace.calls.some((call) => call.method === 'confirmSegment'),
      'a mismatched Tag receipt must not confirm the row');
    await saving;
    assert.equal(workspace.target.textContent, 'draft');
    assert.equal(seg._dirty, !matches);
    assert.equal(workspace.storage.size, matches ? 0 : 1);
    if (matches) {
      assert.ok(workspace.notices.some((note) => note.includes('已保存')));
    } else {
      assert.ok(workspace.notices.some((note) => /Tag 与服务端返回不一致.*草稿已保留/.test(note)));
      assert.ok(!workspace.notices.some((note) => /已保存|已确认/.test(note)));
    }
  }
});

test('the host executes scoped API calls only in the exact Engine page', async () => {
  const main = fs.readFileSync(path.join(__dirname, '../electron/main.js'), 'utf8');
  const block = main.slice(main.indexOf('async function invokeEngineApi('),
    main.indexOf("ipcMain.handle('engine:api'"));
  const urlA = fixture.origin + fixture.route + 'doc-a';
  const urlB = fixture.origin + fixture.route + 'doc-b';
  let writes = 0;
  let page = urlB;
  const engine = { webContents: { executeJavaScript: (script) => vm.runInNewContext(script, {
    location: { href: page }, window: { __md: { api: { writeSegment: () => { ++writes; } } } },
  }) } };
  const context = vm.createContext({
    engine, EXTERNAL_ENGINE_DEBUG: false, ENGINE_API_ALLOWED: new Set(['writeSegment']), urlA,
  });
  vm.runInContext(block, context);
  const write = () => vm.runInContext('invokeEngineApi("writeSegment", [[], "0"], urlA)', context);
  assert.equal((await write()).error, 'document-changed');
  assert.equal(writes, 0);
  page = urlA;
  assert.equal((await write()).ok, true);
  assert.equal(writes, 1);
});

test('native autosave recovery requires the same server text and a new verified receipt', async () => {
  for (const matches of [false, true]) {
    const workspace = harness();
    const seg = row('0', fixture.sourceA, 'saved target');
    workspace.open('doc-a', [seg]);
    const invoke = workspace.host.invokeEngineApi.bind(workspace.host);
    workspace.host.invokeEngineApi = (method, args, url) => {
      if (method === 'rowStatuses') {
        assert.equal(args[0][0], '0');
        return Promise.resolve({ ok: true, value: { rows: [{ rowId: '0', status: 'edited' }] } });
      }
      if (method === 'windowRows') {
        const tgt = matches ? 'saved target' : 'other server version';
        return Promise.resolve({ ok: true, value: { rows: [{ rowId: '0', tgt, status: 'edited' }] } });
      }
      return invoke(method, args, url);
    };
    const pending = workspace.save(true);
    await drain();
    const call = workspace.calls.find((entry) => entry.method === 'confirmSegment');
    const firstId = call.args[2];
    const receipt = { action: 'confirm', rowNo: 1, rowId: '0' };
    workspace.event('row-action-result', { ...receipt, requestId: firstId, ok: true, status: 'confirmed' });
    await pending;
    seg.status = 'edited';
    workspace.fireTimers(600);
    await drain();
    const confirmations = workspace.calls.filter((entry) => entry.method === 'confirmSegment');
    assert.equal(confirmations.length, matches ? 2 : 1);
    assert.equal(seg.status, 'edited');
    if (matches) {
      const requestId = confirmations[1].args[2];
      assert.notEqual(requestId, firstId);
      workspace.event('row-action-result', { ...receipt, requestId, ok: true, status: 'confirmed' });
      await drain();
      assert.equal(seg.status, 'confirmed');
    }
    assert.ok(!workspace.calls.some((entry) => entry.method === 'writeSegment'));
  }
});

test.after(() => console.log('PASS-test_workspace_write_receipts'));
