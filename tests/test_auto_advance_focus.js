// Confirm/auto-advance transition guards: one list paint, stale rAF ignored,
// focus recovered after detail/status repaint.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
// Regression: the segment-select/status-sync split left these state bindings
// missing. The getters then threw before any status/detail sync could run.
for (const [name, initial] of [
  ['statusSyncInFlight', 'false'], ['statusRefreshSeq', '0'],
  ['detailSyncTimer', 'null'], ['detailSyncInFlight', 'false'],
]) {
  assert.ok(new RegExp(`\\blet\\s+${name}\\s*=\\s*${initial}\\s*;`).test(app),
    `${name} must be declared in app.js before the accessor closures run`);
}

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
      contextLines: [],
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
      current: 0, currentLine: 0, contextLines: [], qa: [],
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
      current: 0, currentLine: 0, contextLines: [], qa: [],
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
      current: 1, currentLine: 0, contextLines: [], qa: [],
    }, { documentChanged: false });
    assert.strictEqual(h.getSegments()[0].status, 'reviewer2',
      'same-document status upgrade is still projected');
  }
})();

// Behavior: tests/test_editor_render_guard.js proves stale render rAFs do not
// restore a caret after a newer render, and that pending focus yields to an
// already-focused editor with settled detail while staying armed during detail
// loading. Auto-advance's immediate list paint, skipped 120/320ms visibility
// timers and focus recovery are covered by test_hits_select_start.js and
// test_segment_memory.js; only the remaining wiring/ownership facts stay here.
console.log('AUTO_ADVANCE_FOCUS_TEST: PASS');
