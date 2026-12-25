// Confirm/auto-advance transition guards: one list paint, stale rAF ignored,
// focus recovered after detail/status repaint.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const editorRender = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8');
const engineSync = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
// Regression: the segment-select/status-sync split left these state bindings
// missing. The getters then threw before any status/detail sync could run.
for (const [name, initial] of [
  ['statusSyncInFlight', 'false'], ['statusRefreshSeq', '0'],
  ['detailSyncTimer', 'null'], ['detailSyncInFlight', 'false'],
]) {
  assert.ok(new RegExp(`\\blet\\s+${name}\\s*=\\s*${initial}\\s*;`).test(app),
    `${name} must be declared in app.js before the accessor closures run`);
}
assert.ok(app.includes('options && options.documentChanged')
  && app.includes('new Map() : new Map(segments.map((seg) => [String(seg.key), seg.status]))')
  && engineSync.includes('applySnapshot(normalized.result, { documentChanged: docChanged });'),
  'document switch must not carry the previous document status by colliding row keys');
assert.ok(editorRender.includes('renderSeq !== state.editorRenderSeq'), 'stale render rAFs must not move the caret');
// Auto-advance's immediate list paint, skipped 120/320ms visibility timers and
// focus recovery are behavior-tested by test_hits_select_start.js and
// test_segment_memory.js; only the remaining wiring/ownership facts stay here.
assert.ok(editorRender.includes('activeInside && !seg._detailLoading'),
  'late detail render must not move an already-focused caret back to line start');
console.log('AUTO_ADVANCE_FOCUS_TEST: PASS');
