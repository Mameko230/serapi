// Inline assist T1/T2 controller: ghost lifecycle, Tab/Esc, IME, stale state and near correction.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: null, console, setTimeout, clearTimeout,
  Date, JSON, Array, String, Object, Number, Math,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-core.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-v2-core.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist-v3-core.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'inline-assist.js'), 'utf8'), context);

function element(tag) {
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    childNodes: [],
    parentElement: null,
    style: {},
    hidden: false,
    isConnected: true,
    offsetWidth: 44,
    offsetHeight: 24,
    _classes: new Set(),
    _attrs: {},
    appendChild(child) {
      this.childNodes.push(child);
      child.parentNode = this;
      child.parentElement = this;
      return child;
    },
    setAttribute(name, value) { this._attrs[name] = String(value); },
    contains(node) {
      if (node === this) return true;
      return this.childNodes.some((child) => child === node || (child.contains && child.contains(node)));
    },
  };
  el.classList = {
    contains: (name) => el._classes.has(name),
    add: (name) => el._classes.add(name),
  };
  return el;
}

function textNode(value, parent) {
  const node = { nodeType: 3, nodeValue: value, parentElement: parent || null };
  if (parent) parent.childNodes.push(node);
  return node;
}

const editor = element('div');
editor._classes.add('b-target-editor');
editor.closest = (selector) => selector === ".b-target-editor" ? editor : null;
const line = element('div');
line._classes.add('target-text');
line._classes.add('b-target-line');
line.closest = (selector) => {
  if (selector === ".b-target-line" || selector === ".target-text") return line;
  if (selector === ".b-target-editor") return editor;
  return null;
};
editor.appendChild(line);
const typed = textNode('质量', line);

const body = element('body');
const documentListeners = {};
const document = {
  body,
  activeElement: editor,
  addEventListener(type, fn) {
    (documentListeners[type] || (documentListeners[type] = [])).push(fn);
  },
  createElement(tag) { return element(tag); },
  createRange() {
    return {
      startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
      setStart(node, offset) { this.startContainer = node; this.startOffset = offset; },
      setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
      getBoundingClientRect() { return { left: 100, right: 104, top: 40, bottom: 58, width: 4, height: 18 }; },
    };
  },
};
const win = context.window;
const windowListeners = {};
win.addEventListener = (type, fn) => {
  (windowListeners[type] || (windowListeners[type] = [])).push(fn);
};
win.innerWidth = 1200;
win.innerHeight = 800;

let caretNode = typed;
let caretOffset = 2;
let collapsed = true;
let replacementRange = null;
function caretRange() {
  return {
    startContainer: caretNode,
    startOffset: caretOffset,
    collapsed,
    getBoundingClientRect() { return { left: 100, right: 104, top: 40, bottom: 58, width: 4, height: 18 }; },
  };
}
const selection = {
  get rangeCount() { return 1; },
  get isCollapsed() {
    if (replacementRange) {
      return replacementRange.startContainer === replacementRange.endContainer
        && replacementRange.startOffset === replacementRange.endOffset;
    }
    return collapsed;
  },
  getRangeAt() { return replacementRange || caretRange(); },
  removeAllRanges() { replacementRange = null; },
  addRange(range) { replacementRange = range; },
};
win.getSelection = () => selection;
function setCaret(node, offset, isCollapsed) {
  caretNode = node;
  caretOffset = offset;
  collapsed = isCollapsed !== false;
  replacementRange = null;
}

let composing = false;
let epoch = 3;
let seg = { key: 'row-1', src: '请确认质量检测结果', locked: false };
let hits = [{ type: 'TB', src: '质量检测', tgt: '质量检测', tbGuid: 'synthetic-tb' }];
let priorRows = [];
let docGeneration = 1;
let mapReturnsEmpty = false;
const inserted = [];
const insertedTokens = [];
const toasts = [];
let remembered = 0;
let priorRunCalls = 0;
function mapTestTokens(_row, tokens) {
  if (mapReturnsEmpty) return { tokens: [], dropped: (tokens || []).filter((token) => token.t === 'tag').length };
  const out = [];
  let dropped = 0;
  for (const token of tokens || []) {
    if (token && token.t === 'text') out.push(token);
    else if (token && token.t === 'tag') {
      if (token.name === 'keep') out.push(token);
      else dropped += 1;
    }
  }
  return { tokens: out, dropped };
}
const api = win.SerapiInlineAssist.create({
  document,
  window: win,
  getCurrentSegment: () => seg,
  getSegments: () => [seg, ...priorRows],
  getDocumentGeneration: () => docGeneration,
  getHits: () => hits,
  getHitsEpoch: () => epoch,
  getRuns: (row, side) => {
    if (row !== seg) priorRunCalls += 1;
    if (row && row._testRuns) return row._testRuns[side] || [];
    return [[{ t: 'text', v: String(side === 'src' ? (row && row.src) || '' : (row && row.tgt) || '') }]];
  },
  mapTokensToSource: mapTestTokens,
  isComposing: () => composing,
  rememberTargetSelection: () => { remembered += 1; },
  insertTextAtTarget: (value) => { inserted.push(value); return true; },
  insertTokenFragmentAtTarget: (tokens) => { insertedTokens.push(tokens); return true; },
  toast: (message) => { toasts.push(message); },
});

function fire(type, event) {
  for (const fn of documentListeners[type] || []) fn(event || {});
}
function key(keyName, extra) {
  return Object.assign({
    key: keyName, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false,
    isComposing: false, prevented: false, stopped: false,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.stopped = true; },
  }, extra || {});
}
function ghost() { return body.childNodes.find((child) => child.id === "inlineAssistGhost") || null; }
function reset() {
  api.invalidate();
  inserted.length = 0;
  insertedTokens.length = 0;
  toasts.length = 0;
  priorRows = [];
  docGeneration = 1;
  mapReturnsEmpty = false;
  document.activeElement = editor;
  remembered = 0;
  priorRunCalls = 0;
  composing = false;
  epoch = 3;
  seg = { key: 'row-1', src: '请确认质量检测结果', locked: false };
  hits = [{ type: 'TB', src: '质量检测', tgt: '质量检测', tbGuid: 'synthetic-tb' }];
  typed.nodeValue = '质量';
  setCaret(typed, 2, true);
}
function show() {
  fire('input', { isComposing: false });
  return api.getCandidate();
}

(async () => {
  reset();
  let candidate = show();
  assert.ok(candidate, 'an input prefix must produce a term candidate');
  assert.strictEqual(candidate.suffix, '检测');
  assert.strictEqual(api.isVisible(), true);
  const root = ghost();
  assert.ok(root, 'ghost DOM must exist');
  assert.strictEqual(root.parentNode, body, 'ghost must live outside the target contenteditable');
  assert.strictEqual(editor.contains(root), false);
  assert.strictEqual(root.hidden, false);
  assert.strictEqual(root.childNodes[0].textContent, '检测');
  assert.ok(root.childNodes[1].textContent.includes('Tab 接受'));
  assert.ok(root.childNodes[1].textContent.includes('Esc 关闭'));
  assert.strictEqual(seg._dirty, undefined, 'showing ghost must not dirty the model');
  assert.strictEqual(seg._userEdited, undefined);

  let e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, true, 'Tab is consumed only while ghost is visible');
  assert.deepStrictEqual(inserted, ['检测']);
  assert.strictEqual(remembered, 1);
  assert.strictEqual(api.isVisible(), false);
  assert.ok(root.hidden);

  let quiet = key('Tab');
  fire('keydown', quiet);
  assert.strictEqual(quiet.prevented, false, 'Tab stays untouched without a visible suggestion');
  assert.deepStrictEqual(inserted, ['检测']);

  // E336: an unplaceable ghost must not stay active behind a hidden root.
  reset();
  const layout = win.SerapiInlineAssistV3Core;
  const realOverlap = layout.overlapsEditorText;
  layout.overlapsEditorText = () => true;
  try {
    assert.strictEqual(show(), null, 'a ghost that must be hidden is not an active suggestion');
    assert.strictEqual(api.isVisible(), false);
    e = key('Tab');
    fire('keydown', e);
    assert.strictEqual(e.prevented, false, 'Tab is not consumed by a hidden ghost');
    assert.deepStrictEqual(inserted, [], 'hidden ghost never inserts text');
  } finally {
    layout.overlapsEditorText = realOverlap;
  }

  reset();
  show();
  let esc = key('Escape');
  fire('keydown', esc);
  assert.strictEqual(esc.prevented, true);
  assert.strictEqual(esc.stopped, true);
  assert.strictEqual(api.isVisible(), false);

  reset();
  show();
  setCaret(typed, 1, true);
  fire('selectionchange');
  assert.strictEqual(api.isVisible(), false, 'moving the caret must close the ghost');
  setCaret(typed, 2, true);

  reset();
  show();
  epoch = 4;
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, false, 'stale hit epoch must not be accepted');
  assert.deepStrictEqual(inserted, []);
  assert.strictEqual(api.isVisible(), false);

  reset();
  show();
  hits = [];
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, false, 'removed hits must not be accepted');
  assert.deepStrictEqual(inserted, []);
  assert.strictEqual(api.isVisible(), false);

  reset();
  composing = true;
  fire('input', { isComposing: false });
  assert.strictEqual(api.isVisible(), false, 'composition period must show no ghost');
  composing = false;
  fire('input', { isComposing: true });
  assert.strictEqual(api.isVisible(), false, 'final composing input must show no ghost');
  show();
  assert.strictEqual(api.isVisible(), true);
  fire('compositionstart');
  assert.strictEqual(api.isVisible(), false, 'compositionstart must hide the ghost');
  composing = true;
  fire('input', { isComposing: false });
  composing = false;
  fire('compositionend');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(api.getCandidate(), 'compositionend must evaluate after commit');

  reset();
  setCaret(typed, 2, false);
  show();
  assert.strictEqual(api.isVisible(), false, 'non-collapsed selection must not show a ghost');
  setCaret(typed, 2, true);

  reset();
  seg.locked = true;
  show();
  assert.strictEqual(api.isVisible(), false, 'locked row must not show a ghost');
  seg.locked = false;

  reset();
  const badNode = { nodeType: 3, nodeValue: '质量', parentElement: { closest: () => null } };
  setCaret(badNode, 2, true);
  show();
  assert.strictEqual(api.isVisible(), false, 'selection outside the target must not show a ghost');

  reset();
  seg.src = '没有源术语';
  show();
  assert.strictEqual(api.isVisible(), false, 'TB source term must occur in the current source');

  reset();
  show();
  api.invalidate();
  assert.strictEqual(api.isVisible(), false, 'render/hits invalidation closes the ghost');

  // T2: near correction shows the TB target and replaces only the current
  // fragment. The acceptance path installs a selection before insertTextAtTarget.
  reset();
  typed.nodeValue = '质量检查';
  setCaret(typed, 4, true);
  const near = show();
  assert.ok(near, 'a bounded near-form term must produce a correction candidate');
  assert.strictEqual(near.kind, 'term-correct');
  assert.strictEqual(near.targetText, '质量检测');
  assert.strictEqual(ghost().childNodes[0].textContent, '质量检测');
  assert.ok(ghost().childNodes[1].textContent.includes('近形纠错'));
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, true);
  assert.deepStrictEqual(inserted, ['质量检测']);
  assert.strictEqual(remembered, 1);
  assert.ok(replacementRange, 'near correction must select the fragment before inserting');
  assert.strictEqual(replacementRange.startContainer, typed);
  assert.strictEqual(replacementRange.startOffset, 0);
  assert.strictEqual(replacementRange.endOffset, 4);
  assert.strictEqual(api.isVisible(), false);

  reset();
  typed.nodeValue = '质量确保';
  setCaret(typed, 4, true);
  assert.strictEqual(show(), null, '4-char target beyond edit distance 1 must not correct');
  assert.strictEqual(api.isVisible(), false);

  // S2: sentence reuse is triggered by entering the target editor and reads
  // only loaded, saved rows from the current document. Display stays read-only.
  function sentenceRow(no, source, target, targetRuns) {
    const row = {
      key: 'sentence-row-' + no, no, src: source, tgt: target,
      _serverTgt: target, locked: false,
    };
    row._testRuns = {
      src: [[{ t: 'text', v: source }]],
      tgt: targetRuns || [[{ t: 'text', v: target }]],
    };
    return row;
  }
  function currentSentenceSeg(key, no, source) {
    const row = sentenceRow(no, source, '当前译文');
    row.key = key;
    return row;
  }
  function tick() { return new Promise((resolve) => setTimeout(resolve, 0)); }

  reset();
  hits = [];
  typed.nodeValue = '前句译文。';
  setCaret(typed, typed.nodeValue.length, true);
  seg = currentSentenceSeg('sentence-current', 5, '开头。重复句子。结尾。');
  priorRows = [
    sentenceRow(2, '开场。重复句子。收尾。', '旧译甲。旧译乙。结束。'),
    sentenceRow(3, '开场。重复句子。收尾。', '新译甲。较新目标。结束。'),
  ];
  const dirtySentenceRow = sentenceRow(4, '开场。重复句子。收尾。', '脏译甲。脏目标。结束。');
  dirtySentenceRow._dirty = true;
  priorRows.push(dirtySentenceRow);
  let sentence = api.evaluateSentence();
  assert.ok(sentence, 'a loaded saved row with the latest matching source sentence produces a candidate');
  assert.strictEqual(sentence.kind, 'sentence-reuse');
  assert.strictEqual(sentence.rowNo, 3);
  assert.strictEqual(sentence.targetText, '较新目标。');
  assert.strictEqual(ghost().childNodes[0].textContent, '较新目标。');
  assert.ok(ghost().childNodes[1].textContent.includes('句级复用'));
  assert.ok(!seg._dirty, 'showing a sentence ghost must not dirty the row');
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, true);
  assert.deepStrictEqual(inserted, [], 'sentence acceptance must not go through the plain-text path');
  assert.strictEqual(insertedTokens.length, 1);
  assert.strictEqual(JSON.stringify(insertedTokens[0]), JSON.stringify([{ t: 'text', v: '较新目标。' }]));
  assert.strictEqual(remembered, 1);
  assert.strictEqual(api.isVisible(), false);

  reset();
  hits = [];
  typed.nodeValue = '';
  setCaret(typed, 0, true);
  const keepTag = { t: 'tag', name: 'keep', display: 'K' };
  const missingTag = { t: 'tag', name: 'missing', display: 'M' };
  seg = currentSentenceSeg('sentence-tag-current', 4, '原句。');
  priorRows = [{
    key: 'sentence-tag-row', no: 1, src: '原句。', tgt: '新句。', _serverTgt: '新句。',
    _testRuns: {
      src: [[{ t: 'text', v: '原句。' }]],
      tgt: [[{ t: 'text', v: '新' }, { t: 'tag', token: keepTag }, { t: 'text', v: '句。' }, { t: 'tag', token: missingTag }]],
    },
  }];
  sentence = api.evaluateSentence();
  assert.ok(sentence);
  assert.strictEqual(sentence.droppedTags, 1);
  assert.ok(ghost().childNodes[1].textContent.includes('将跳过 1 个 Tag'));
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(insertedTokens.length, 1);
  assert.strictEqual(insertedTokens[0].length, 3);
  assert.strictEqual(insertedTokens[0][1], keepTag, 'mapped tags use the current source identity');
  assert.ok(toasts.some((message) => message.includes('跳过 1 个无法映射的 Tag')));
  assert.strictEqual(api.isVisible(), false);

  reset();
  hits = [];
  typed.nodeValue = '';
  setCaret(typed, 0, true);
  seg = currentSentenceSeg('sentence-empty-current', 4, '原句。');
  priorRows = [sentenceRow(1, '原句。', '译文。')];
  mapReturnsEmpty = true;
  assert.strictEqual(api.evaluateSentence(), null, 'an empty mapping result is not an acceptable suggestion');
  assert.strictEqual(api.isVisible(), false);
  mapReturnsEmpty = false;

  reset();
  hits = [];
  typed.nodeValue = '';
  setCaret(typed, 0, true);
  document.activeElement = editor;
  seg = currentSentenceSeg('entry-a', 4, '入口原句。');
  priorRows = [sentenceRow(1, '入口原句。', '入口译文。')];
  fire('focusin', { target: editor });
  await tick();
  assert.ok(api.getCandidate() && api.getCandidate().kind === 'sentence-reuse', 'focusin alone must evaluate a sentence candidate');
  assert.strictEqual(api.isVisible(), true);
  e = key('Escape');
  fire('keydown', e);
  assert.strictEqual(api.isVisible(), false);
  api.afterEditorRender();
  await tick();
  assert.strictEqual(api.isVisible(), false, 'a same-entry render must not re-show a dismissed sentence');
  seg = currentSentenceSeg('entry-b', 4, '入口原句。');
  api.afterEditorRender();
  await tick();
  assert.strictEqual(api.isVisible(), true, 'a new segment entry can show a new sentence candidate');
  fire('input', { isComposing: false });
  assert.strictEqual(api.isVisible(), false, 'typing interrupts sentence reuse for this entry');
  api.afterEditorRender();
  await tick();
  assert.strictEqual(api.isVisible(), false, 'an interrupted entry must not auto-pop again after input');
  fire('focusin', { target: editor });
  await tick();
  assert.strictEqual(api.isVisible(), true, 'leaving and re-entering the target can evaluate again');

  // v2: term provider keeps priority, now with source/reason metadata.
  reset();
  hits = [{ type: 'TB', src: '质量检测', tgt: '质量检测', tbName: '合成术语库' }];
  const enrichedTerm = show();
  assert.strictEqual(enrichedTerm.kind, 'term-prefix');
  assert.strictEqual(enrichedTerm.sourceLabel, '合成术语库');
  assert.strictEqual(enrichedTerm.reasonLabel, '前缀匹配');
  assert.ok(ghost().childNodes[1].textContent.includes('合成术语库'));

  // v2: full target sentence prefix may be continued on input. The whole
  // current target sentence (not just the last word) is the prefix.
  reset();
  hits = [];
  typed.nodeValue = '打开';
  setCaret(typed, 2, true);
  seg = currentSentenceSeg('v2-prefix', 5, '設定画面を開きます。');
  priorRows = [sentenceRow(3, '設定画面を開きます。', '打开设置界面。')];
  const continuation = show();
  assert.ok(continuation, 'typed sentence prefix must produce a sentence continuation');
  assert.strictEqual(continuation.kind, 'sentence-continuation');
  assert.strictEqual(continuation.targetText, '打开设置界面。');
  assert.strictEqual(continuation.suffix, '设置界面。');
  assert.ok(ghost().childNodes[1].textContent.includes('句级续写'));
  assert.ok(ghost().childNodes[1].textContent.includes('同文档 #3'));
  assert.ok(ghost().childNodes[1].textContent.includes('前缀匹配'));
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, true);
  assert.deepStrictEqual(inserted, ['设置界面。']);
  assert.strictEqual(insertedTokens.length, 0, 'plain-text continuation uses the normal text insert path');
  assert.strictEqual(api.isVisible(), false);

  // Typing re-evaluates the whole-sentence prefix; an unmatched prefix must
  // not fall back to a proactive full-sentence suggestion.
  reset();
  hits = [];
  typed.nodeValue = '打开';
  setCaret(typed, 2, true);
  seg = currentSentenceSeg('v2-reeval', 5, '設定画面を開きます。');
  priorRows = [sentenceRow(3, '設定画面を開きます。', '打开设置界面。')];
  assert.ok(show());
  const projectedRowsAtFirstInput = priorRunCalls;
  typed.nodeValue = '打开设置';
  setCaret(typed, 4, true);
  const shorter = show();
  assert.ok(shorter && shorter.kind === 'sentence-continuation');
  assert.strictEqual(shorter.suffix, '界面。');
  typed.nodeValue = '关闭';
  setCaret(typed, 2, true);
  assert.strictEqual(show(), null, 'unmatched typed text must not fall back to whole-sentence reuse');
  assert.strictEqual(api.isVisible(), false);
  typed.nodeValue = '打开';
  setCaret(typed, 2, true);
  assert.ok(show(), 'backspacing back to a matching prefix can show the continuation again');
  assert.strictEqual(priorRunCalls, projectedRowsAtFirstInput,
    'typing re-evaluates from the cached per-entry sentence index without re-projecting old rows');

  // v2: empty target with several source sentences is ambiguous; no guess.
  reset();
  hits = [];
  typed.nodeValue = '';
  setCaret(typed, 0, true);
  seg = currentSentenceSeg('v2-ambiguous', 10, '設定画面を開きます。変更を保存します。');
  priorRows = [
    sentenceRow(8, '設定画面を開きます。', '打开设置界面。'),
    sentenceRow(5, '変更を保存します。', '保存更改。'),
  ];
  assert.strictEqual(api.evaluateSentence(), null);
  assert.strictEqual(api.isVisible(), false);
  typed.nodeValue = '打开设置界面。';
  setCaret(typed, typed.nodeValue.length, true);
  assert.ok(api.evaluateSentence(), 'a completed prior sentence identifies the next source sentence');
  assert.strictEqual(api.getCandidate().rowNo, 5);

  // v2: an already returned TM hit with an exactly equal source can be a
  // sentence candidate; the TM name and match rate are provenance only.
  reset();
  hits = [{ type: 'TM', src: '設定画面を開きます。', tgt: '打开设置界面。', res: '合成TM-A', rate: '99%' }];
  typed.nodeValue = '';
  setCaret(typed, 0, true);
  seg = currentSentenceSeg('v2-tm', 7, '設定画面を開きます。');
  priorRows = [];
  const tmCandidate = api.evaluateSentence();
  assert.ok(tmCandidate);
  assert.strictEqual(tmCandidate.kind, 'tm-reuse');
  assert.strictEqual(tmCandidate.targetText, '打开设置界面。');
  assert.strictEqual(tmCandidate.sourceLabel, '合成TM-A');
  assert.ok(tmCandidate.reasonLabel.includes('完全一致') && tmCandidate.reasonLabel.includes('99%'));
  assert.ok(ghost().childNodes[1].textContent.includes('TM 精确命中'));
  e = key('Tab');
  fire('keydown', e);
  assert.strictEqual(e.prevented, true);
  assert.strictEqual(JSON.stringify(insertedTokens[0]), JSON.stringify([{ t: 'text', v: '打开设置界面。' }]));
  assert.strictEqual(api.isVisible(), false);

  // v2: a candidate carrying Tag tokens stays out of prefix continuation.
  reset();
  hits = [];
  typed.nodeValue = '打开';
  setCaret(typed, 2, true);
  seg = currentSentenceSeg('v2-tag-prefix', 6, '設定画面を開きます。');
  priorRows = [sentenceRow(3, '設定画面を開きます。', '打开设置界面。', [[
    { t: 'text', v: '打开' }, { t: 'tag', name: 'keep', display: 'K' }, { t: 'text', v: '设置界面。' },
  ]])];
  assert.strictEqual(show(), null, 'Tag-bearing candidates must not use plain-text prefix continuation');
  assert.strictEqual(api.isVisible(), false);

  console.log('INLINE_ASSIST_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
