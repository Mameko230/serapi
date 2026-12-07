// Bridge read path: a requested row must never resolve to a different row.
//
// The new editor mounts rows in a virtual grid, so an unrendered row has no
// ProseMirror view. readSegment used to fall back to activeView()/anyView() in
// that case and hand back another segment with ok:true, which the caller could
// not detect. The guard accepts the active view only when its identity matches
// the requested row; otherwise it reports row-not-mounted.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { readBridgeSource } = require(path.join(__dirname, '..', '..', 'tests', '_bridge_source'));
const source = readBridgeSource('segment_api.js');

function loadBridge() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.window.__mdSegmentApi;
}

function view(id, rowId) {
  return { id, state: { doc: { attrs: { rowId } } } };
}

function makeDeps(overrides) {
  const active = view('active', '4');
  const mounted = view('mounted', '59');
  const calls = { read: [] };
  const deps = Object.assign({
    detect: () => 'new',
    tryFocus: () => {},
    findViewByRow: (rowId) => (String(rowId) === '59' ? mounted : null),
    activeView: () => active,
    anyView: () => active,
    readView: (v) => { calls.read.push(v.id); return { ok: true, no: 60, rowId: '59' }; },
  }, overrides || {});
  return { deps, calls };
}

const api = loadBridge();

// --- requested row is mounted: its own view is read -------------------------
{
  const { deps, calls } = makeDeps();
  const r = api.create(deps).readSegment('59');
  assert.equal(r.ok, true, 'mounted row reads');
  assert.deepEqual(calls.read, ['mounted'], 'reads the requested row view, not the active one');
}

// --- not mounted, active view is another row: no silent fallback ------------
{
  const { deps, calls } = makeDeps({ findViewByRow: () => null });
  const r = api.create(deps).readSegment('59');
  assert.equal(r.ok, false, 'unmounted row must not return ok:true');
  assert.equal(r.err, 'row-not-mounted');
  assert.equal(r.pending, true);
  assert.equal(r.rowId, '59');
  assert.deepEqual(calls.read, [], 'never reads another row');
}

// --- not found by row, but the active view is that same row: allowed ---------
{
  const same = view('same', '59');
  const deps = {
    detect: () => 'new', tryFocus: () => {},
    findViewByRow: () => null, activeView: () => same, anyView: () => null,
    readView: (v) => ({ ok: true, no: 60, rowId: '59' }),
  };
  const r = api.create(deps).readSegment('59');
  assert.equal(r.ok, true, 'active view with the requested identity is readable');
}

// --- no rowId: the active-view fallback is kept ------------------------------
{
  const { deps, calls } = makeDeps({ findViewByRow: () => { throw new Error('must not be asked'); } });
  const r = api.create(deps).readSegment();
  assert.equal(r.ok, true, 'reading the active row still works');
  assert.deepEqual(calls.read, ['active']);
}

// --- nothing to read: clear error, not a false success ----------------------
{
  const { deps } = makeDeps({ findViewByRow: () => null, activeView: () => null, anyView: () => null });
  const r = api.create(deps).readSegment();
  assert.equal(r.ok, false);
  assert.match(r.err, /view 未找到/);
}

console.log('BRIDGE_CONTRACT: PASS');
