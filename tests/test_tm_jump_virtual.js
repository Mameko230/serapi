// TM compare/jump: a virtual placeholder must be loaded before selecting it,
// the non-virtual window fallback and line focus must run, and a filtered-out
// target must warn instead of jumping to a hidden row.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const jumpSource = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'jump-dialog.js'), 'utf8');

function makeJumpHarness(options = {}) {
  const segments = (options.segments || [{ no: 1 }, { no: 2, _virtual: true }]).map((seg) => ({ ...seg }));
  const state = { current: 0 };
  const events = [];
  const calls = { load: [], applyWindow: [], focus: [], host: [] };
  const nodes = options.nodes || {};
  const timers = new Map();
  let timerSeq = 1;
  let total = options.total === undefined ? segments.length : options.total;
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Map, Set,
    setTimeout(fn, ms) { const id = timerSeq++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame(cb) { cb(); return 1; },
    document: { querySelector: (sel) => nodes[sel] || null },
  };
  context.window = context;
  context.serapiHost = {
    invokeEngineApi: async (name, args) => {
      calls.host.push([name, args]);
      if (options.invokeEngineApi) return options.invokeEngineApi(name, args);
      throw new Error('unexpected engine API ' + name);
    },
    sidecar: {
      call: async (name, args) => {
        if (options.sidecarCall) return options.sidecarCall(name, args);
        throw new Error('unexpected sidecar ' + name);
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(jumpSource, context);
  const api = context.window.SerapiJumpDialog.create({
    document: context.document,
    window: context,
    getSegments: () => segments,
    getState: () => state,
    getDocumentRowTotal: () => total,
    setDocumentRowTotal: (value) => { total = Number(value) || 0; },
    getJumpBusy: () => false,
    setJumpBusy: (value) => events.push(['busy', !!value]),
    getJumpLockTarget: () => 0,
    setJumpLockTarget: (value) => events.push(['lockTarget', value]),
    getJumpLockUntil: () => 0,
    setJumpLockUntil: (value) => events.push(['lockUntil', value]),
    bumpWorkspaceEpoch: () => events.push(['epoch']),
    setEngineRefreshQuietUntil: () => {},
    getFilterIsActive: () => !!options.filterActive,
    getFilterHits: () => options.filterHits || [],
    getVirtualRowsEnabled: () => options.virtualRows !== false,
    enableVirtualRows: () => events.push(['enableVirtual']),
    selectSegment: (no) => {
      state.current = segments.findIndex((seg) => Number(seg.no) === Number(no));
      events.push(['select', Number(no)]);
    },
    renderSegmentList() {}, renderEditor() {}, loadSegmentDetail() {},
    revealSegmentInList: (no) => events.push(['reveal', no]),
    loadVirtualBlock: async (no) => {
      calls.load.push(Number(no));
      if (options.onLoadVirtualBlock) return options.onLoadVirtualBlock(no);
      if (segments[1]) segments[1] = { no: Number(no) };
      return true;
    },
    applySegmentWindow: async (from, to) => {
      calls.applyWindow.push([from, to]);
      if (options.onApplyWindow) return options.onApplyWindow(from, to);
      return undefined;
    },
    applySnapshot: (snapshot) => { events.push(['applySnapshot', snapshot]); return true; },
    updateDataSource() {},
    refreshWorkspaceFromEngine: async () => true,
    focusTargetLine: (line, isStart) => {
      calls.focus.push([line, isStart]);
      events.push(['line', line]);
    },
    toast: (message) => events.push(['toast', message]),
  });
  return { api, segments, state, events, calls, timers, context };
}

// Wiring only: jump-dialog is created lazily inside app.js, so
// module-wiring-contract does not cover these two required dependencies. Their
// behavior is exercised below through the real jump-dialog module.
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const jumpDepsStart = app.indexOf('jumpDialogController = factory.create({');
const jumpDepsEnd = app.indexOf('\n  });', jumpDepsStart);
assert.ok(jumpDepsStart >= 0 && jumpDepsEnd > jumpDepsStart, 'jump dialog dependency block was not found');
const jumpDeps = app.slice(jumpDepsStart, jumpDepsEnd);
for (const dep of ['focusTargetLine', 'applySegmentWindow']) {
  assert.ok(new RegExp(`\\b${dep}\\s*[:,]`).test(jumpDeps),
    `jump dialog dependency ${dep} must be wired (lazy factory create is not covered by module-wiring-contract)`);
}

(async () => {
  // 1) Virtual target: the block loads, the row is selected, and a line-less
  // jump focuses the target line start; a line jump focuses that line.
  {
    const h = makeJumpHarness();
    assert.strictEqual(await h.api.ensureSelected(2, 0), true);
    assert.deepStrictEqual(h.calls.load, [2], 'virtual target triggers block load');
    assert.strictEqual(h.state.current, 1);
    assert.ok(h.events.some((event) => event[0] === 'select' && event[1] === 2));
    assert.ok(!h.events.some((event) => event[0] === 'toast'));
    assert.deepStrictEqual(h.calls.focus, [[0, true]],
      'ensureSelected without a line focuses the target line start via focusTargetLine');
    assert.strictEqual(await h.api.ensureSelected(2, 3), true);
    assert.deepStrictEqual(h.calls.focus, [[0, true], [3, false]],
      'a TM line target calls focusTargetLine(line, false)');
    assert.deepStrictEqual(h.calls.load, [2], 'an already-loaded target does not reload its block');
  }

  // 2) Non-virtual rows (virtual mode off) fall back to applySegmentWindow with
  // the zero-based window [target-1, target], never calling loadVirtualBlock.
  {
    const h = makeJumpHarness({
      virtualRows: false,
      segments: [{ no: 1 }],
      onApplyWindow: (from, to) => { h.segments.push({ no: Number(to), key: 'k' + to }); },
    });
    assert.strictEqual(await h.api.ensureSelected(2, 1), true);
    assert.deepStrictEqual(h.calls.applyWindow, [[1, 2]],
      'a non-virtual missing target asks applySegmentWindow(targetNo - 1, targetNo)');
    assert.deepStrictEqual(h.calls.load, [], 'loadVirtualBlock is not used when virtual rows are disabled');
    assert.deepStrictEqual(h.calls.focus, [[1, false]], 'the loaded target still receives line focus');
    assert.strictEqual(h.state.current, 1);
  }

  // 3) Filter mode: a target outside the current filter hits must warn and not
  // jump; no engine jump is attempted and the hidden row is never selected.
  {
    const input = { value: '5', focus() {}, select() {} };
    const h = makeJumpHarness({
      virtualRows: false,
      segments: [{ no: 1 }, { no: 5, key: 'k5' }],
      total: 5,
      filterActive: true,
      filterHits: [1, 2],
      nodes: { '#jumpInput': input },
    });
    await h.api.perform();
    const warning = h.events.find((event) => event[0] === 'toast' && /不在当前筛选结果中/.test(event[1]));
    assert.ok(warning, 'a filtered-out jump target must tell the user it is not in the current filter');
    assert.ok(!h.events.some((event) => event[0] === 'select'),
      'a filtered-out target must not be selected as if it were visible');
    assert.deepStrictEqual(h.calls.host, [],
      'the filter warning returns before any Engine jump request');
    assert.deepStrictEqual(h.events.filter((event) => event[0] === 'busy').map((event) => event[1]), [true, false],
      'the jump busy flag is always released after the warning');
  }

  // 4) Positive control: a target inside the filter hits still jumps normally.
  {
    const input = { value: '5', focus() {}, select() {} };
    const normalized = { segments: [{ no: 5, key: 'k5' }], current: 0 };
    const h = makeJumpHarness({
      virtualRows: false,
      segments: [{ no: 1 }, { no: 5, key: 'k5' }],
      total: 5,
      filterActive: true,
      filterHits: [1, 5],
      nodes: { '#jumpInput': input },
      invokeEngineApi: async (name) => {
        assert.strictEqual(name, 'jumpToRows');
        return { ok: true, value: { ok: true, total: 5, rows: [{ rowNo: 5, key: 'k5' }] } };
      },
      sidecarCall: async (name) => {
        assert.strictEqual(name, 'workspace.normalize');
        return { ok: true, result: normalized };
      },
    });
    await h.api.perform();
    assert.ok(h.events.some((event) => event[0] === 'applySnapshot' && event[1] === normalized),
      'a filtered-in target installs the jump snapshot');
    assert.ok(h.events.some((event) => event[0] === 'select' && event[1] === 5),
      'a filtered-in target is selected');
    assert.ok(h.events.some((event) => event[0] === 'toast' && /已定位到第 5 段/.test(event[1])));
    assert.ok(!h.events.some((event) => event[0] === 'toast' && /不在当前筛选结果中/.test(event[1])),
      'a filtered-in target never gets the filter warning');
  }

  console.log('TM_JUMP_VIRTUAL_TEST: PASS');
})().catch((err) => { console.error(err); process.exit(1); });
