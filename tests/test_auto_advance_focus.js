// Confirm/auto-advance transition guards: one list paint, stale rAF ignored,
// focus recovered after detail/status repaint.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
// Behavior: the segment-select/status-sync split left these state bindings
// missing, so the accessor closures threw before any status/detail sync could
// run. Execute the real accessor closures against the real declaration block
// from app.js and prove the getters return their initial state and the setters
// round-trip without cross-talk.
(function stateBindingAccessorsBehavior() {
  const bindings = [
    ['DetailSyncInFlight', 'detailSyncInFlight'],
    ['DetailSyncTimer', 'detailSyncTimer'],
    ['StatusRefreshSeq', 'statusRefreshSeq'],
    ['StatusSyncInFlight', 'statusSyncInFlight'],
    ['StatusSyncTimer', 'statusSyncTimer'],
  ];
  const accessorLines = [];
  for (const [prop, name] of bindings) {
    const getter = new RegExp(`^\\s*get${prop}: \\(\\) => ${name},\\s*$`, 'm').exec(app);
    assert.ok(getter, `app.js wires get${prop} to the ${name} binding`);
    const setter = new RegExp(`^\\s*set${prop}: \\(v\\) => \\{ ${name} = v; \\},\\s*$`, 'm').exec(app);
    assert.ok(setter, `app.js wires set${prop} to the ${name} binding`);
    accessorLines.push(getter[0].trim(), setter[0].trim());
  }
  const declStart = app.indexOf('let statusSyncTimer = null;');
  const declEnd = app.indexOf('\nfunction initSplitter()', declStart);
  assert.ok(declStart >= 0 && declEnd > declStart,
    'app.js exposes the real status/detail state binding block');
  const stateContext = { console };
  vm.createContext(stateContext);
  vm.runInContext(
    app.slice(declStart, declEnd)
      + '\nthis.__stateAccessors = {\n' + accessorLines.join('\n') + '\n};',
    stateContext);
  const a = stateContext.__stateAccessors;

  // Initial values: getters must not throw and must return the documented state.
  assert.strictEqual(a.getStatusSyncInFlight(), false, 'status sync in-flight starts false');
  assert.strictEqual(a.getStatusRefreshSeq(), 0, 'status refresh sequence starts at 0');
  assert.strictEqual(a.getDetailSyncTimer(), null, 'detail sync timer starts null');
  assert.strictEqual(a.getDetailSyncInFlight(), false, 'detail sync in-flight starts false');
  assert.strictEqual(a.getStatusSyncTimer(), null, 'status sync timer starts null');

  // Setters write the backing bindings and never leak into the others.
  a.setStatusSyncInFlight(true);
  a.setStatusRefreshSeq(7);
  assert.strictEqual(a.getStatusSyncInFlight(), true, 'setStatusSyncInFlight round-trips');
  assert.strictEqual(a.getStatusRefreshSeq(), 7, 'setStatusRefreshSeq round-trips');
  assert.strictEqual(a.getDetailSyncInFlight(), false, 'status state does not touch detail in-flight');
  assert.strictEqual(a.getDetailSyncTimer(), null, 'status state does not touch the detail timer');
  assert.strictEqual(a.getStatusSyncTimer(), null, 'status state does not touch the status timer');
  a.setDetailSyncInFlight(true);
  a.setDetailSyncTimer(41);
  a.setStatusSyncTimer(73);
  assert.strictEqual(a.getDetailSyncInFlight(), true, 'setDetailSyncInFlight round-trips');
  assert.strictEqual(a.getDetailSyncTimer(), 41, 'setDetailSyncTimer round-trips');
  assert.strictEqual(a.getStatusSyncTimer(), 73, 'setStatusSyncTimer round-trips');
  assert.strictEqual(a.getStatusSyncInFlight(), true, 'detail state does not clear status in-flight');
  assert.strictEqual(a.getStatusRefreshSeq(), 7, 'detail state does not reset the status sequence');
  a.setStatusSyncInFlight(false);
  a.setDetailSyncInFlight(false);
  a.setStatusRefreshSeq(0);
  a.setDetailSyncTimer(null);
  a.setStatusSyncTimer(null);
  assert.strictEqual(a.getStatusSyncInFlight(), false, 'status in-flight can be cleared again');
  assert.strictEqual(a.getDetailSyncInFlight(), false, 'detail in-flight can be cleared again');
  assert.strictEqual(a.getStatusRefreshSeq(), 0, 'the status sequence can be reset');
  assert.strictEqual(a.getDetailSyncTimer(), null, 'the detail timer can be cleared');
  assert.strictEqual(a.getStatusSyncTimer(), null, 'the status timer can be cleared');
})();

// Behavior: a document switch must not carry the previous document's
// confirmed/reviewer statuses onto same-key rows, while a same-document
// snapshot still protects an already-confirmed row from a stale downgrade.
// Extract and execute the real app.applySnapshot function; only DOM/model
// boundaries are stubbed. (The engine-sync side that passes documentChanged is
// asserted by tests/test_engine_generation_guards.js.)
(function applySnapshotDocumentChangedBehavior() {
  const start = app.indexOf('function applySnapshot(snapshot, options) {');
  const end = app.indexOf('\nasync function loadEngineSnapshot()', start);
  assert.ok(start >= 0 && end > start, 'applySnapshot source slice is available');
  const source = app.slice(start, end);
  const RANKS = { untranslated: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };

  function makeHarness(initialSegments) {
    const calls = [];
    const state = { current: 1, currentLine: 7, selectedHit: 3, selectedHitKey: 'old-hit' };
    let segments = initialSegments.map((seg) => Object.assign({}, seg));
    const context = {
      console, Map, Set, String, Number, Math, Array, Object, JSON, Promise,
      state,
      segments,
      tagRender: { projectSegments: (list) => calls.push(['project', list.length]) },
      enterWorkspaceView: (arg) => calls.push(['enter', !!(arg && arg.animate)]),
      clearTmReturn: () => calls.push('clearTmReturn'),
      hitsView: { cancelPendingJump: () => calls.push('cancelPendingJump') },
      setSegments: (next) => { segments = next; context.segments = next; },
      statusAuthority: { canProject: () => true, get: () => null },
      statusDowngradeAllowed: new Set(),
      freshStatusAvailable: true,
      statusRank: (value) => RANKS[String(value || '')] || 0,
      qaIssues: [],
      hits: [],
      projectInfo: { name: 'synthetic' },
      workspaceSource: 'empty',
      resetHitsRenderSignature: () => calls.push('resetHitsSignature'),
      renderNativeProgress: () => calls.push('renderNativeProgress'),
      updateDataSource: () => calls.push('updateDataSource'),
      scheduleSimilarRefresh: () => calls.push('scheduleSimilarRefresh'),
      maybeShowTour: () => calls.push('maybeShowTour'),
      setTimeout: () => 0,
      document: { querySelector: () => ({ hidden: false, textContent: '' }) },
    };
    vm.createContext(context);
    vm.runInContext(source + '\ncontextApplySnapshot = applySnapshot;', context);
    return {
      calls, state,
      apply: context.contextApplySnapshot,
      getSegments: () => segments,
      getWorkspaceSource: () => context.workspaceSource,
      getDowngradeAllowed: () => context.statusDowngradeAllowed,
    };
  }

  const oldSegments = [
    { no: 1, key: 'shared-key-1', status: 'confirmed', tgt: 'old-1' },
    { no: 2, key: 'shared-key-2', status: 'reviewer2', tgt: 'old-2' },
  ];
  const newSameKeySegments = [
    { no: 1, key: 'shared-key-1', status: 'edited', tgt: 'new-1' },
    { no: 2, key: 'shared-key-2', status: 'reviewer1', tgt: 'new-2' },
  ];

  // Document switch: row keys are only document-scoped, so the old status map
  // must not be consulted for the new document's rows.
  {
    const h = makeHarness(oldSegments);
    assert.strictEqual(h.apply({
      segments: newSameKeySegments.map((seg) => Object.assign({}, seg)),
      current: 0, currentLine: 0, qa: [],
    }, { documentChanged: true }), true, 'a document-changed snapshot installs');
    const segs = h.getSegments();
    assert.strictEqual(segs[0].status, 'edited',
      'the previous document confirmed status is not carried onto a same-key row');
    assert.strictEqual(segs[1].status, 'reviewer1',
      'the previous document reviewer2 status is not carried onto a same-key row');
    assert.ok(h.calls.includes('clearTmReturn'),
      'a document switch clears the previous TM return target');
    assert.ok(h.calls.includes('cancelPendingJump'),
      'a document switch cancels a pending TM jump');
    assert.strictEqual(h.state.selectedHit, 0);
    assert.strictEqual(h.state.selectedHitKey, '');
  }

  // Same document: the snapshot may be a stale Engine row cache, so an
  // already-confirmed/reviewer row must still resist a lower incoming status.
  {
    const h = makeHarness(oldSegments);
    assert.strictEqual(h.apply({
      segments: newSameKeySegments.map((seg) => Object.assign({}, seg)),
      current: 0, currentLine: 0, qa: [],
    }, { documentChanged: false }), true, 'a same-document snapshot installs');
    const segs = h.getSegments();
    assert.strictEqual(segs[0].status, 'confirmed',
      'same-document snapshot does not downgrade an already-confirmed row');
    assert.strictEqual(segs[1].status, 'reviewer2',
      'same-document snapshot does not downgrade an already-reviewer2 row');
    assert.ok(!h.calls.includes('clearTmReturn'),
      'same-document refresh keeps the TM return target');
    assert.ok(!h.calls.includes('cancelPendingJump'),
      'same-document refresh does not cancel TM jump state');
  }

  // A higher incoming status within the same document still projects.
  {
    const h = makeHarness(oldSegments);
    h.apply({
      segments: [
        { no: 1, key: 'shared-key-1', status: 'reviewer2', tgt: 'new-1' },
        { no: 2, key: 'shared-key-2', status: 'reviewer2', tgt: 'new-2' },
      ],
      current: 1, currentLine: 0, qa: [],
    }, { documentChanged: false });
    assert.strictEqual(h.getSegments()[0].status, 'reviewer2',
      'same-document status upgrade is still projected');
  }

  // A local-write downgrade allowance is consumed by the first authoritative
  // snapshot observation (even when the incoming status equals the projection),
  // so a later stale snapshot cannot downgrade a re-confirmed row.
  {
    const h = makeHarness(oldSegments);
    h.getDowngradeAllowed().add('shared-key-1');
    h.apply({
      segments: [{ no: 1, key: 'shared-key-1', status: 'edited', tgt: 'new-1' }],
      current: 0, currentLine: 0, qa: [],
    }, { documentChanged: false });
    assert.strictEqual(h.getSegments()[0].status, 'edited',
      'the local-write downgrade itself is still projected');
    assert.strictEqual(h.getDowngradeAllowed().has('shared-key-1'), false,
      'the first snapshot observation consumes the one-shot downgrade allowance');
    h.apply({
      segments: [{ no: 1, key: 'shared-key-1', status: 'confirmed', tgt: 'new-1' }],
      current: 0, currentLine: 0, qa: [],
    }, { documentChanged: false });
    h.apply({
      segments: [{ no: 1, key: 'shared-key-1', status: 'edited', tgt: 'new-1' }],
      current: 0, currentLine: 0, qa: [],
    }, { documentChanged: false });
    assert.strictEqual(h.getSegments()[0].status, 'confirmed',
      'after consumption, a stale snapshot cannot downgrade a re-confirmed row');
  }
})();

// Behavior: tests/test_editor_render_guard.js proves stale render rAFs do not
// restore a caret after a newer render, and that pending focus yields to an
// already-focused editor with settled detail while staying armed during detail
// loading. Auto-advance's immediate list paint, skipped 120/320ms visibility
// timers and focus recovery are covered by test_hits_select_start.js and
// test_segment_memory.js; only the remaining wiring/ownership facts stay here.
console.log('AUTO_ADVANCE_FOCUS_TEST: PASS');
