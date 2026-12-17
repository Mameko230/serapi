// TM compare/jump: a virtual placeholder must be loaded before selecting it.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
context.window = context;
context.requestAnimationFrame = (fn) => { fn(); return 1; };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'jump-dialog.js'), 'utf8'), context);
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const jumpDepsStart = app.indexOf('jumpDialogController = factory.create({');
const jumpDepsEnd = app.indexOf('\n  });', jumpDepsStart);
assert.ok(jumpDepsStart >= 0 && jumpDepsEnd > jumpDepsStart, 'jump dialog dependency block was not found');
const jumpDeps = app.slice(jumpDepsStart, jumpDepsEnd);
for (const dep of ['focusTargetLine', 'applySegmentWindow']) {
  assert.ok(new RegExp(`\\b${dep}\\s*[:,]`).test(jumpDeps),
    `jump dialog dependency ${dep} must be wired (lazy factory create is not covered by module-wiring-contract)`);
}
const segments = [{ no: 1 }, { no: 2, _virtual: true }];
const state = { current: 0 };
const events = [];
let loaded = 0;
const api = context.window.SerapiJumpDialog.create({
  document: { querySelector: () => null },
  window: context,
  getSegments: () => segments,
  getState: () => state,
  getDocumentRowTotal: () => 2,
  setDocumentRowTotal() {},
  getJumpBusy: () => false,
  setJumpBusy() {},
  getJumpLockTarget: () => 0,
  setJumpLockTarget() {},
  getJumpLockUntil: () => 0,
  setJumpLockUntil() {},
  bumpWorkspaceEpoch() {},
  setEngineRefreshQuietUntil() {},
  getFilterIsActive: () => false,
  getFilterHits: () => [],
  getVirtualRowsEnabled: () => true,
  enableVirtualRows() {},
  selectSegment: (no) => { state.current = Number(no) - 1; events.push(['select', no]); },
  renderSegmentList() {}, renderEditor() {}, loadSegmentDetail() {},
  revealSegmentInList() {},
  loadVirtualBlock: async (no) => { loaded += 1; segments[1] = { no: Number(no) }; return true; },
  applySegmentWindow: async () => {},
  applySnapshot() {}, updateDataSource() {}, refreshWorkspaceFromEngine: async () => {},
  focusTargetLine: (line) => events.push(['line', line]),
  toast: (msg) => events.push(['toast', msg]),
});
(async () => {
  assert.strictEqual(await api.ensureSelected(2, 0), true);
  assert.strictEqual(loaded, 1, 'virtual target triggers block load');
  assert.strictEqual(state.current, 1);
  assert.ok(events.some((e) => e[0] === 'select' && e[1] === 2));
  assert.ok(!events.some((e) => e[0] === 'toast'));
  console.log('TM_JUMP_VIRTUAL_TEST: PASS');
})().catch((err) => { console.error(err); process.exit(1); });
