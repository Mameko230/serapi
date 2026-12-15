// Status-only refreshes patch the row DOM instead of replacing the active row.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
context.window = context;
const row = {
  dataset: {},
  querySelector(sel) {
    if (sel === '.seg-meta .badge') return badge;
    return null;
  },
};
const badge = { textContent: '', className: '' };
context.document = { querySelector: (sel) => sel.includes('data-no="3"') ? row : null };
context.$ = () => null;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'status-sync.js'), 'utf8'), context);
let fullRenders = 0;
const api = context.window.SerapiStatusSync.create({
  window: context,
  ctx: {
    segments: [{ no: 3, key: 'k', status: 'edited' }],
    state: { current: 0 },
    filterIsActive: false,
    statusVerifyInFlight: new Set(),
  },
  statusAuthority: { canProject: () => true },
  statusRank: (s) => ({ edited: 1, confirmed: 2 }[s] || 0),
  noteFilterStatusChange() {},
  renderSegmentList() { fullRenders += 1; },
  targetStateText: () => '',
  statusLabel: (s) => s === 'confirmed' ? '已确认' : s,
  $: () => ({ textContent: '' }),
  segmentRowId: () => '0',
});
const seg = { no: 3, key: 'k', status: 'edited' };
assert.strictEqual(api.applyVerifiedStatus(seg, 'confirmed'), true);
assert.strictEqual(fullRenders, 0, 'status-only refresh must not repaint the whole list');
assert.strictEqual(row.dataset.status, 'confirmed');
assert.strictEqual(badge.textContent, '已确认');
assert.ok(badge.className.includes('confirmed'));
const hitsView = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8');
const virtualBlock = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'virtual-block.js'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const syncMod = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'engine-sync.js'), 'utf8');
assert.ok(hitsView.includes('btn.dataset.count === value'),
  'hit filter chips only rewrite when their count changes');
assert.ok(hitsView.includes('signature === lastSignature'),
  'unchanged hit signatures short-circuit before DOM updates');
assert.ok(virtualBlock.includes('deps.patchSegmentListRow(seg)') && !virtualBlock.includes('deps.renderSegmentList()'),
  'hover block loads patch visible virtual rows instead of repainting the list');
assert.ok(appSource.includes('row.className = next.className;') && !appSource.includes('row.replaceWith(next);'),
  'single-row patches keep the outer active node');
assert.ok(syncMod.includes('for (const seg of changed) patchSegmentListRow(seg);'), 
  'periodic virtual refresh patches only changed rows');
assert.ok(!appSource.includes('virtualHoverTimer')
  && !appSource.includes('list.addEventListener("pointerover"'),
  'segment-list hover must not launch background block loads or repaint');
assert.ok(virtualBlock.includes('!background && focusSeg')
  && virtualBlock.includes('!background && activeSeg'),
  'background block loads do not trigger detail/status repaints');
console.log('STABLE_REDRAW_TEST: PASS');
