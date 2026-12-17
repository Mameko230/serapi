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
const inserted = [];
let remembered = 0;
const api = win.SerapiInlineAssist.create({
  document,
  window: win,
  getCurrentSegment: () => seg,
  getHits: () => hits,
  getHitsEpoch: () => epoch,
  isComposing: () => composing,
  rememberTargetSelection: () => { remembered += 1; },
  insertTextAtTarget: (value) => { inserted.push(value); return true; },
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
  api.hide();
  inserted.length = 0;
  remembered = 0;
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

  console.log('INLINE_ASSIST_TEST: PASS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
