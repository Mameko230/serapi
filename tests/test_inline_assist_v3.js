// ADR-0018 V3-lite controller guard: full-document session snapshot, later
// rows, on-demand verification before Tab, pure-text replace-tail and cancel.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: null, console, setTimeout, clearTimeout,
  Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
};
context.window = context;
vm.createContext(context);
for (const name of ['inline-assist-core.js', 'inline-assist-v2-core.js', 'inline-assist-v3-core.js',
  'inline-assist-v3.js', 'inline-assist.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8'), context);
}

function element(tag) {
  const el = {
    nodeType: 1, tagName: String(tag).toUpperCase(), childNodes: [], parentElement: null,
    style: {}, hidden: false, isConnected: true, offsetWidth: 44, offsetHeight: 24,
    _attrs: {}, _classes: new Set(),
    appendChild(child) {
      this.childNodes.push(child);
      child.parentNode = this;
      child.parentElement = this;
      return child;
    },
    setAttribute(name, value) { this._attrs[name] = String(value); },
    contains(node) {
      return node === this || this.childNodes.some((child) => child === node || (child.contains && child.contains(node)));
    },
  };
  el.classList = { contains: (name) => el._classes.has(name) };
  return el;
}
function textNode(value, parent) {
  const node = { nodeType: 3, nodeValue: value, parentElement: parent || null };
  if (parent) parent.childNodes.push(node);
  return node;
}

const editor = element('div');
editor._classes.add('b-target-editor');
editor.closest = (selector) => selector === '.b-target-editor' ? editor : null;
const line = element('div');
line._classes.add('target-text');
line._classes.add('b-target-line');
line.closest = (selector) => {
  if (selector === '.b-target-line' || selector === '.target-text') return line;
  if (selector === '.b-target-editor') return editor;
  return null;
};
editor.appendChild(line);
const typed = textNode('', line);
const body = element('body');
const docListeners = {};
const windowListeners = {};
let replacementRange = null;
function makeRange() {
  return {
    startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
    getBoundingClientRect() { return { left: 100, right: 104, top: 40, bottom: 58, width: 4, height: 18 }; },
  };
}
const document = {
  body, activeElement: editor,
  addEventListener(type, fn) { (docListeners[type] || (docListeners[type] = [])).push(fn); },
  createElement: (tag) => element(tag),
  createRange: () => makeRange(),
};
const win = context.window;
win.addEventListener = (type, fn) => { (windowListeners[type] || (windowListeners[type] = [])).push(fn); };
win.innerWidth = 1200;
win.innerHeight = 800;

let caretNode = typed;
let caretOffset = 0;
let collapsed = true;
function caretRange() {
  return {
    startContainer: caretNode, startOffset: caretOffset, collapsed,
    getBoundingClientRect() { return { left: 100, right: 104, top: 40, bottom: 58, width: 4, height: 18 }; },
  };
}
const selection = {
  get rangeCount() { return 1; },
  get isCollapsed() {
    if (replacementRange) return replacementRange.startContainer === replacementRange.endContainer
      && replacementRange.startOffset === replacementRange.endOffset;
    return collapsed;
  },
  getRangeAt() { return replacementRange || caretRange(); },
  removeAllRanges() { replacementRange = null; },
  addRange(range) { replacementRange = range; },
};
win.getSelection = () => selection;

function runs(value) { return [[{ t: 'text', v: value }]]; }
function snapshotRow(no, source, target, status) {
  return {
    no, key: String(no - 1), status: status || 'confirmed',
    srcRuns: runs(source), tgtRuns: runs(target),
  };
}
let fullRows = [];
let loadCalls = 0;
let verifyCalls = [];
let verifyMutator = null;
let verifyGate = null;
let docGeneration = 1;
let inserted = [];
let insertedTokens = [];
let toasts = [];
let remembered = 0;
let seg = {
  key: '199', no: 200, src: 'Open the settings window.', tgt: '', _serverTgt: '',
  locked: false, _testRuns: { src: runs('Open the settings window.'), tgt: [] },
};
function mapTokens(_row, tokens) {
  return { tokens: (tokens || []).filter((token) => token && token.t === 'text'), dropped: 0 };
}
const api = win.SerapiInlineAssist.create({
  document, window: win,
  getCurrentSegment: () => seg,
  getSegments: () => [seg],
  getDocumentGeneration: () => docGeneration,
  getHits: () => [],
  getHitsEpoch: () => 1,
  getRuns: (row, side) => row._testRuns ? (row._testRuns[side] || []) : runs(String(side === 'src' ? row.src || '' : row.tgt || '')),
  mapTokensToSource: mapTokens,
  isComposing: () => false,
  rememberTargetSelection: () => { remembered += 1; },
  insertTextAtTarget: (value) => { inserted.push(value); return true; },
  insertTokenFragmentAtTarget: (tokens) => { insertedTokens.push(tokens); return true; },
  toast: (message) => { toasts.push(message); },
  scanDocumentPage: async (start, count) => {
    loadCalls += 1;
    const rows = fullRows.slice(start, start + count);
    return { rows, done: start + rows.length >= fullRows.length };
  },
  verifyRow: async (rowNo, rowKey) => {
    verifyCalls.push([rowNo, rowKey]);
    const row = fullRows.find((item) => Number(item.no) === Number(rowNo));
    if (!row) return null;
    if (verifyGate) await verifyGate;
    if (verifyMutator) verifyMutator(row);
    return { ok: true, row: { rowNo: row.no, rowId: row.key, status: row.status, srcRuns: row.srcRuns, tgtRuns: row.tgtRuns } };
  },
});

function fire(type, event) { for (const fn of docListeners[type] || []) fn(event || {}); }
function key(name) {
  return {
    key: name, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, isComposing: false,
    prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; },
  };
}
function setCaret(node, offset, isCollapsed = true) { caretNode = node; caretOffset = offset; collapsed = isCollapsed; replacementRange = null; }
function resetDom(text, offset) { typed.nodeValue = text; typed.parentElement = line; setCaret(typed, offset === undefined ? text.length : offset); }
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
function ghost() { return body.childNodes.find((child) => child.id === 'inlineAssistGhost') || null; }
function resetState() {
  inserted = []; insertedTokens = []; toasts = []; remembered = 0; verifyCalls = []; verifyMutator = null;
  seg.locked = false; seg._testRuns.tgt = [];
  document.activeElement = editor;
}

(async () => {
  fullRows = [snapshotRow(3, 'Open the settings window.', '打开设置界面。')];
  resetState();
  resetDom('', 0);
  seg.src = 'Open the settings window.';
  // The first entry may show only legacy v2 (no loaded old rows) and starts the
  // background snapshot; after it settles, re-entry reads a row not loaded in
  // getSegments at all.
  let candidate = api.evaluateSentence();
  assert.strictEqual(candidate, null);
  await tick();
  assert.strictEqual(loadCalls, 1, 'full document is scanned once for the session snapshot');
  candidate = api.evaluateSentence();
  assert.ok(candidate, 'unloaded full-document old row becomes a candidate after snapshot');
  assert.strictEqual(candidate.kind, 'sentence-v3-reuse');
  assert.strictEqual(candidate.targetText, '打开设置界面。');
  assert.strictEqual(api.isVisible(), true);
  assert.strictEqual(editor.contains(ghost()), false, 'ghost lives outside the target editor');
  assert.strictEqual(ghost().parentNode, body);
  assert.strictEqual(seg._dirty, undefined, 'showing ghost never dirties the model');
  let e = key('Tab');
  fire('keydown', e);
  await tick();
  assert.strictEqual(e.prevented, true);
  assert.strictEqual(verifyCalls.length, 1, 'Tab verifies the candidate row before accepting');
  assert.deepStrictEqual(verifyCalls[0], [3, '2']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(insertedTokens)), [[{ t: 'text', v: '打开设置界面。' }]]);
  assert.strictEqual(api.isVisible(), false);

  // E336: after a slow verify, a changed caret/prefix invalidates the consumed Tab.
  resetState();
  resetDom('', 0);
  candidate = api.evaluateSentence();
  assert.ok(candidate && candidate.requiresVerify);
  let releaseVerify;
  verifyGate = new Promise((resolve) => { releaseVerify = resolve; });
  e = key('Tab');
  fire('keydown', e);
  await tick();
  assert.strictEqual(verifyCalls.length, 1);
  resetDom('newer text', 1);
  releaseVerify();
  verifyGate = null;
  await tick();
  assert.deepStrictEqual(insertedTokens, [], 'stale prefix/offset after verify must not insert');
  assert.strictEqual(api.isVisible(), false);

  // E336: same visible text but a changed Tag identity must fail verification.
  api.invalidate();
  fullRows = [{
    no: 3, key: '2', status: 'confirmed',
    srcRuns: runs('Keep tagged sentence.'),
    tgtRuns: [[{ t: 'text', v: '保留 Tag 的译文。' }, { t: 'tag', name: 'keep', display: 'X' }]],
  }];
  resetState();
  resetDom('', 0);
  await api.evaluateSentence();
  await tick();
  candidate = api.evaluateSentence();
  assert.ok(candidate && candidate.kind === 'sentence-v3-reuse');
  verifyMutator = (row) => {
    row.tgtRuns = [[{ t: 'text', v: '保留 Tag 的译文。' }, { t: 'tag', name: 'other', display: 'X' }]];
  };
  e = key('Tab');
  fire('keydown', e);
  await tick();
  assert.deepStrictEqual(insertedTokens, [], 'tag-only change with identical text must cancel insertion');
  verifyMutator = null;
  fullRows = [snapshotRow(3, 'Open the settings window.', '打开设置界面。')];
  api.invalidate();
  resetState();
  resetDom('', 0);
  api.evaluateSentence();
  await tick();

  // Prefix continuation and pure-text replace-tail. The trailing old sentence
  // is selected for replacement only on Tab; display never edits the DOM.
  resetState();
  resetDom('打开设旧的尾巴。', 3);
  candidate = api.evaluateSentence();
  assert.ok(candidate);
  assert.strictEqual(candidate.kind, 'sentence-v3-continuation');
  assert.strictEqual(candidate.suffix, '置界面。');
  assert.strictEqual(candidate.overwrite, true, 'non-empty plain tail turns continuation into replace-tail');
  assert.ok(ghost().childNodes[1].textContent.includes('Tab 替换句尾'));
  assert.strictEqual(typed.nodeValue, '打开设旧的尾巴。', 'ghost display does not alter text');
  e = key('Tab');
  fire('keydown', e);
  await tick();
  assert.strictEqual(verifyCalls.length, 1);
  assert.ok(replacementRange, 'replace-tail selects the old tail before ordinary insertion');
  assert.strictEqual(replacementRange.startContainer, typed);
  assert.strictEqual(replacementRange.startOffset, 3);
  assert.strictEqual(replacementRange.endOffset, typed.nodeValue.length);
  assert.deepStrictEqual(inserted, ['置界面。']);
  assert.strictEqual(remembered, 1);

  // When the existing tail already equals the missing suffix, no replacement
  // suggestion is offered.
  resetState();
  resetDom('打开设置界面。', 2);
  assert.strictEqual(api.evaluateSentence(), null);

  // Verification failure cancels Tab: never insert a stale snapshot value.
  resetState();
  resetDom('', 0);
  candidate = api.evaluateSentence();
  assert.ok(candidate);
  verifyMutator = (row) => { row.tgtRuns = runs('旧译文已被别人改掉。'); };
  e = key('Tab');
  fire('keydown', e);
  await tick();
  assert.strictEqual(verifyCalls.length, 1);
  assert.deepStrictEqual(insertedTokens, [], 'changed source row cancels acceptance');
  assert.deepStrictEqual(inserted, []);
  assert.ok(toasts.some((message) => message.includes('候选来源已变化')));
  assert.strictEqual(api.isVisible(), false);
  assert.strictEqual(api.getCandidate(), null);

  // Later rows are prefix-only and labelled with status; earlier rows at the
  // same tier win. Re-entry after invalidation reloads once, not on typing.
  verifyMutator = null;
  api.invalidate();
  fullRows = [
    snapshotRow(3, 'Open the settings window.', '前段译文打开设置。'),
    snapshotRow(250, 'Open the settings window.', '后段译文打开设置。', 'edited'),
  ];
  resetState();
  resetDom('', 0);
  api.evaluateSentence();
  await tick();
  const before = loadCalls;
  resetDom('', 0);
  candidate = api.evaluateSentence();
  assert.ok(candidate);
  assert.strictEqual(candidate.sourceLabel, '同文档 #3');
  // Force a later-only document to check prefix-only access.
  docGeneration += 1;
  fullRows = [snapshotRow(250, 'Open the settings window.', '后段译文打开设置。', 'edited')];
  resetDom('', 0);
  api.evaluateSentence();
  await tick();
  resetDom('', 0);
  assert.strictEqual(api.evaluateSentence(), null, 'later row never appears on an empty target');
  resetDom('后', 1);
  candidate = api.evaluateSentence();
  assert.ok(candidate);
  assert.strictEqual(candidate.later, true);
  assert.strictEqual(candidate.sourceLabel, '后续段 #250 · edited');
  const loadedNow = loadCalls;
  for (let i = 0; i < 4; i += 1) api.evaluateSentence();
  assert.strictEqual(loadCalls, loadedNow, 'typing/evaluation never triggers automatic rescan');
  assert.ok(before >= 1);

  // Document generation change invalidates the snapshot naturally.
  api.invalidate();
  docGeneration += 1;
  fullRows = [snapshotRow(3, 'Open the settings window.', '打开设置界面。')];
  resetState();
  resetDom('', 0);
  api.evaluateSentence();
  await tick();
  assert.ok(api.getCandidate() || true);
  assert.ok(loadCalls >= loadedNow + 1);

  // E339: a row that was empty during the scan can gain its first entry later.
  const freshSeg = { no: 99, key: '98', src: 'Fresh source.', tgt: '', _testRuns: { src: runs('Fresh source.'), tgt: [] } };
  assert.strictEqual(api.refreshRow(freshSeg), false, 'empty target has no verifiable entry');
  freshSeg.tgt = 'Fresh target.';
  freshSeg._testRuns.tgt = runs('Fresh target.');
  assert.strictEqual(api.refreshRow(freshSeg), true, 'successful write can add a previously missing row');
  freshSeg.tgt = ''; freshSeg._testRuns.tgt = [];
  assert.strictEqual(api.refreshRow(freshSeg), true, 'clearing target removes stale row entry');
  const loadsBeforeDocReset = loadCalls;
  api.invalidateDocument();
  resetDom('', 0);
  api.evaluateSentence();
  await tick();
  assert.ok(loadCalls > loadsBeforeDocReset, 'document invalidation drops the retained V3 snapshot immediately');

  console.log('INLINE_ASSIST_V3_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
