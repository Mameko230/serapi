// E383: during confirm verification the row must show a pending badge instead
// of "草稿"; the badge is removed only after settlement and the row's source /
// target text never changes between pending and settled renders.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const WORKSPACE = path.join(ROOT, 'electron', 'workspace');
const context = { window: {}, console };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'segment-list.js'), 'utf8'), context);

const fallback = () => '';
const deps = new Proxy({}, {
  get(_target, prop) {
    if (prop === 'segRowEstimate') return () => 64;
    if (prop === 'segRowHeights') return new Map();
    if (prop === 'state') return { current: 0 };
    if (prop === 'getSegments') return () => [];
    if (prop === 'esc') return (value) => String(value == null ? '' : value)
      .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    if (prop === 'statusLabel') return (status) => ({ edited: '编辑', reviewer2: 'R2' }[status] || String(status || ''));
    if (prop === 'statusClassOf') return () => 'r2';
    if (prop === 'normalizeStatus') return (status) => String(status || 'edited');
    return fallback;
  },
});
const api = context.window.SerapiSegmentList.create(deps);

const base = {
  no: 3, status: 'reviewer2', src: '原文', tgt: '译文',
  srcRuns: [[{ t: 'text', v: '原文' }]], tgtRuns: [[{ t: 'text', v: '译文' }]],
  _dirty: true, _userEdited: true,
};
const pending = api.segmentRowHtml(Object.assign({}, base, { _confirmSettling: true }), false);
const settled = api.segmentRowHtml(Object.assign({}, base, { _dirty: false, _userEdited: false }), false);
const dirty = api.segmentRowHtml(Object.assign({}, base, { _confirmSettling: false }), false);

assert.ok(pending.includes('class="seg-verify"') && pending.includes('>待核验<'),
  'accepted confirm shows the pending-verification badge');
assert.ok(!pending.includes('seg-draft') && !pending.includes('>草稿<'),
  'pending-verification row must not show the draft badge');
assert.ok(pending.includes('badge r2') && pending.includes('>R2<'),
  'the server status badge stays visible while verification is pending');
assert.ok(settled.includes('badge r2') && !settled.includes('seg-verify') && !settled.includes('seg-draft'),
  'settled row has only its status badge (no lingering pending/draft badge)');
assert.ok(dirty.includes('class="seg-draft"') && dirty.includes('>草稿<') && !dirty.includes('seg-verify'),
  'a genuinely dirty row still shows the draft badge');
assert.ok(pending.includes('title="确认已提交，正在只读核验；通过前本地草稿仍保留"'),
  'pending badge title explains that the local draft is retained for regression recovery');

function targetText(html) {
  const match = /<div class="seg-tgt">([\s\S]*?)<\/div>/.exec(html);
  return match ? match[1] : null;
}
assert.ok(targetText(pending) && targetText(pending) === targetText(settled),
  'pending and settled renders keep identical target text');
assert.ok(/<div class="seg-src">([\s\S]*?)<\/div>/.exec(pending)[1]
  === /<div class="seg-src">([\s\S]*?)<\/div>/.exec(settled)[1],
  'pending and settled renders keep identical source text');

const css = fs.readFileSync(path.join(WORKSPACE, 'styles.css'), 'utf8');
assert.ok(css.includes('.seg-verify {') && css.includes('var(--jade)') && css.includes('var(--jade-soft)'),
  'pending badge uses the shared jade tokens');
const app = fs.readFileSync(path.join(WORKSPACE, 'app.js'), 'utf8');
// The editor status label mirrors pending verification. Execute the real app
// function with only statusLabel stubbed (no source-shape pin).
const targetStateSource = (() => {
  const start = app.indexOf('function targetStateText(seg) {');
  assert.ok(start >= 0, 'app.js defines targetStateText');
  const end = app.indexOf('\n}', start);
  assert.ok(end > start, 'targetStateText body is terminated');
  return app.slice(start, end + 2);
})();
const targetStateContext = { statusLabel: (status) => ({ edited: '编辑', reviewer2: 'R2' }[status] || String(status || '')) };
vm.createContext(targetStateContext);
vm.runInContext(targetStateSource + '\nthis.__targetStateText = targetStateText;', targetStateContext);
const targetStateText = targetStateContext.__targetStateText;
assert.strictEqual(targetStateText({ status: 'reviewer2', _confirmSettling: true }), 'R2 · 待核验',
  'the editor status label shows pending verification while confirm is settling');
assert.strictEqual(targetStateText({ status: 'reviewer2' }), 'R2',
  'a settled row drops the pending-verification suffix');
assert.strictEqual(targetStateText({ status: 'reviewer2', locked: true, _confirmSettling: true }), 'R2 · 锁定 · 待核验',
  'locked and pending-verification suffixes combine');
assert.strictEqual(targetStateText(null), '—');
const targetSel = fs.readFileSync(path.join(WORKSPACE, 'target-selection.js'), 'utf8');
assert.ok(targetSel.includes('document.addEventListener("cut"')
  && targetSel.includes('document.execCommand("delete")')
  && targetSel.includes('application/x-serapi-fragment'),
  'Cut shares the E378 payload and deletes through the native edit transaction');

console.log('CONFIRM_BADGE_E383_TEST: PASS');
