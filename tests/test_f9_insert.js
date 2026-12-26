// F9 insert must reject locked segments before touching DOM/selection.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const messages = [];
const context = {
  window: { serapiHost: {} },
  console, JSON, Array, String, Object, Number,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'f9-insert.js'), 'utf8'), context);
const V = context.window.SerapiF9Insert.create({
  document: { querySelector() { return null; }, createRange() { throw new Error('must not create range'); } },
  state: { current: 0 },
  getSegments: () => [{ locked: true }],
  getWorkspaceSource: () => 'engine-listRows',
  setSavedRange() {},
  normalizeTargetEditorDom() {},
  buildTargetTokensFromDom: () => [],
  draftLinesFromDom: () => [],
  tokensToRuns: () => [],
  saveDraftSoon() {},
  activeTargetText: () => null,
  markTargetLine() {},
  revealCodeRow() {},
  renderTagPill: () => '',
  toast: (msg) => messages.push(msg),
  $: () => ({}),
  autosaveNote: () => null,
  runsFor: () => [],
  canonicalTagToken: (t) => t,
  canonicalizeTagTokens: (t) => t,
  tagSignature: () => 'sig',
  tagVisualKey: () => 'visual',
  isNewlineTag: () => false,
});
V.insertNextTag();
assert.ok(messages.some((m) => m.includes('锁定')));

// ---------------------------------------------------------------------------
// Behavior harness: real target-selection + f9-insert + editor-dom/render/input
// modules on a minimal fake DOM. Synthetic tokens only.
// ---------------------------------------------------------------------------
const WORKSPACE = path.join(__dirname, '..', 'electron', 'workspace');

class FakeClassList {
  constructor(el) { this.el = el; }
  _list() { return String(this.el.className || '').split(/\s+/).filter(Boolean); }
  _set(list) { this.el.className = Array.from(new Set(list)).join(' '); }
  contains(name) { return this._list().includes(name); }
  add(...names) { this._set(this._list().concat(names)); }
  remove(...names) { this._set(this._list().filter((name) => !names.includes(name))); }
  toggle(name, force) {
    const on = force === undefined ? !this.contains(name) : !!force;
    if (on) this.add(name); else this.remove(name);
    return on;
  }
}

class FakeNode {
  constructor(nodeType, doc) {
    this.nodeType = nodeType;
    this.ownerDocument = doc;
    this.parentNode = null;
    this.childNodes = [];
  }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get firstChild() { return this.childNodes[0] || null; }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  insertBefore(child, ref) {
    if (!ref) return this.appendChild(child);
    if (child.parentNode) child.parentNode.removeChild(child);
    const idx = this.childNodes.indexOf(ref);
    child.parentNode = this;
    if (idx < 0) this.childNodes.push(child);
    else this.childNodes.splice(idx, 0, child);
    return child;
  }
  removeChild(child) {
    const idx = this.childNodes.indexOf(child);
    if (idx >= 0) this.childNodes.splice(idx, 1);
    child.parentNode = null;
    return child;
  }
  replaceChild(newChild, oldChild) {
    const idx = this.childNodes.indexOf(oldChild);
    if (idx < 0) return oldChild;
    if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
    newChild.parentNode = this;
    oldChild.parentNode = null;
    this.childNodes[idx] = newChild;
    return oldChild;
  }
  contains(node) {
    for (let n = node; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
}

class FakeText extends FakeNode {
  constructor(value, doc) { super(3, doc); this.nodeValue = String(value); }
  get textContent() { return this.nodeValue; }
  set textContent(v) { this.nodeValue = String(v); }
}

function matchesSimpleSelector(el, selector) {
  if (!el || el.nodeType !== 1) return false;
  const sel = String(selector || '').trim();
  if (!sel) return false;
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  return el.tagName === sel.toUpperCase();
}

class FakeElement extends FakeNode {
  constructor(tag, doc, options) {
    super(1, doc);
    const opts = options || {};
    this.tagName = String(tag || 'DIV').toUpperCase();
    this.id = opts.id || '';
    this.className = opts.className || '';
    this.dataset = Object.assign({}, opts.dataset || {});
    this.style = {};
    this.attributes = {};
    this._innerHTML = '';
    this.classList = new FakeClassList(this);
    this.rect = opts.rect || { left: 0, top: 0, width: 300, height: 40, bottom: 40, right: 300 };
    this.listeners = {};
    if (opts.text !== undefined && opts.text !== null) this.appendChild(new FakeText(opts.text, doc));
  }
  get children() { return this.childNodes.filter((node) => node.nodeType === 1); }
  get textContent() { return this.childNodes.map((node) => node.textContent || '').join(''); }
  set textContent(value) {
    this.childNodes = [];
    if (value !== '' && value !== null && value !== undefined) {
      this.appendChild(new FakeText(value, this.ownerDocument));
    }
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(value) {
    const html = String(value == null ? '' : value);
    this._innerHTML = html;
    this.childNodes = [];
    // The only markup the tested production paths write into a bare element:
    // tag pills inside the F9 wrapper and rebuilt target line numbers.
    const numberRe = /<div class="b-target-line-number" data-line="(\d+)">([^<]*)<\/div>/g;
    let m;
    let numbers = 0;
    while ((m = numberRe.exec(html))) {
      numbers += 1;
      this.appendChild(new FakeElement('div', this.ownerDocument, {
        className: 'b-target-line-number', dataset: { line: m[1] }, text: m[2],
      }));
    }
    if (!numbers && html.includes('class="tag-pill"')) {
      const labelMatch = /data-label="([^"]*)"/.exec(html);
      const pill = new FakeElement('span', this.ownerDocument, {
        className: 'tag-pill', dataset: { label: labelMatch ? labelMatch[1] : '' },
      });
      pill.setAttribute('data-tag-id', 'tg');
      this.appendChild(pill);
    }
  }
  setAttribute(name, value) {
    const key = String(name);
    const val = String(value);
    this.attributes[key] = val;
    if (key === 'class') this.className = val;
    else if (key === 'id') this.id = val;
    else if (key.startsWith('data-')) {
      const prop = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[prop] = val;
    }
  }
  getAttribute(name) {
    const key = String(name);
    if (key === 'class') return this.className;
    if (key === 'id') return this.id;
    if (key in this.attributes) return this.attributes[key];
    if (key.startsWith('data-')) {
      const prop = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      return this.dataset[prop] === undefined ? null : String(this.dataset[prop]);
    }
    return null;
  }
  removeAttribute(name) {
    const key = String(name);
    delete this.attributes[key];
    if (key.startsWith('data-')) {
      const prop = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      delete this.dataset[prop];
    }
  }
  querySelectorAll(selector) {
    const out = [];
    const visit = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType !== 1) continue;
        if (String(selector).split(',').some((part) => matchesSimpleSelector(child, part))) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) {
    for (let node = this; node; node = node.parentNode) {
      if (node.nodeType === 1 && String(selector).split(',').some((part) => matchesSimpleSelector(node, part))) {
        return node;
      }
    }
    return null;
  }
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  addEventListener(type, handler) { (this.listeners[type] = this.listeners[type] || []).push(handler); }
  getBoundingClientRect() { return this.rect; }
}

class FakeRange {
  constructor(doc) {
    this.doc = doc;
    this.startContainer = null;
    this.startOffset = 0;
    this.endContainer = null;
    this.endOffset = 0;
    this.collapsed = true;
  }
  get commonAncestorContainer() { return this.startContainer; }
  setStart(node, offset) { this.startContainer = node; this.startOffset = offset; this._collapse(); }
  setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; this._collapse(); }
  _collapse() {
    this.collapsed = this.startContainer === this.endContainer && this.startOffset === this.endOffset;
  }
  setStartAfter(node) {
    const parent = node.parentNode;
    const idx = parent.childNodes.indexOf(node);
    this.startContainer = parent;
    this.startOffset = idx + 1;
    this.endContainer = parent;
    this.endOffset = idx + 1;
    this.collapsed = true;
  }
  selectNodeContents(node) {
    this.startContainer = node;
    this.startOffset = 0;
    this.endContainer = node;
    this.endOffset = node.childNodes.length;
    this._collapse();
  }
  collapse(toStart) {
    if (toStart) { this.endContainer = this.startContainer; this.endOffset = this.startOffset; }
    else { this.startContainer = this.endContainer; this.startOffset = this.endOffset; }
    this.collapsed = true;
  }
  cloneRange() {
    const copy = new FakeRange(this.doc);
    copy.startContainer = this.startContainer;
    copy.startOffset = this.startOffset;
    copy.endContainer = this.endContainer;
    copy.endOffset = this.endOffset;
    copy.collapsed = this.collapsed;
    return copy;
  }
  deleteContents() { /* selections under test are collapsed carets */ }
  insertNode(node) {
    const container = this.startContainer;
    if (container.nodeType === 3) {
      const parent = container.parentNode;
      const idx = parent.childNodes.indexOf(container) + 1;
      parent.insertBefore(node, parent.childNodes[idx] || null);
      this.startContainer = parent;
      this.startOffset = idx + 1;
      this.endContainer = parent;
      this.endOffset = idx + 1;
      this.collapsed = true;
      return;
    }
    const ref = container.childNodes[this.startOffset] || null;
    container.insertBefore(node, ref);
    this.startOffset += 1;
    this.endOffset = this.startOffset;
    this.collapsed = true;
  }
}

class FakeSelection {
  constructor() { this.ranges = []; }
  get rangeCount() { return this.ranges.length; }
  get isCollapsed() { return !this.ranges.length || this.ranges[0].collapsed; }
  get anchorNode() { return this.ranges[0] ? this.ranges[0].startContainer : null; }
  getRangeAt(index) { return this.ranges[index]; }
  removeAllRanges() { this.ranges = []; }
  addRange(range) { this.ranges = [range]; }
}

function makeFakeDocument() {
  const doc = {
    _selection: new FakeSelection(),
    activeElement: null,
    listeners: {},
    addEventListener(type, handler) { (this.listeners[type] = this.listeners[type] || []).push(handler); },
    createElement(tag) { return new FakeElement(tag, doc); },
    createTextNode(value) { return new FakeText(value, doc); },
    createRange() { return new FakeRange(doc); },
    getSelection() { return doc._selection; },
    querySelector(selector) { return typeof doc._querySelector === 'function' ? doc._querySelector(selector) : null; },
    querySelectorAll(selector) { return typeof doc._querySelectorAll === 'function' ? doc._querySelectorAll(selector) : []; },
  };
  doc.body = { className: '' };
  doc.body.classList = new FakeClassList(doc.body);
  return doc;
}

function sourceTag(name, output, display, value) {
  return {
    t: 'tag', name, display,
    raw: {
      type: 2, name, output, inlineTagType: 2,
      display: { text: display },
      attributes: [{ name: 'val', type: 1, value: value === undefined ? display : value }],
    },
  };
}

function makeF9Harness() {
  const context = {
    window: {}, console, Date, JSON, Object, Array, String, Number, Boolean, Math, Promise, Set, Map, Error,
    setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent,
  };
  context.window = context;
  vm.createContext(context);
  const doc = makeFakeDocument();
  context.document = doc;
  context.window.serapiHost = { invokeEngineApi: async () => null };
  context.getSelection = () => doc.getSelection();
  const codePane = new FakeElement('div', doc, { id: 'codePane', className: 'editor' });
  const editor = new FakeElement('div', doc, { id: 'targetEditor', className: 'target-editor b-target-editor' });
  const line0 = new FakeElement('div', doc, {
    className: 'line-text target-text target-line b-target-line current',
    dataset: { line: '0' }, text: 'Tgt ',
  });
  editor.appendChild(line0);
  codePane.appendChild(editor);
  const targetLines = () => editor.childNodes.filter((node) => (
    node.nodeType === 1 && node.classList.contains('target-text')
  ));
  doc._querySelector = (selector) => {
    const sel = String(selector);
    if (sel === '#codePane') return codePane;
    if (sel === '#codePane #targetEditor' || sel === '#targetEditor') return editor;
    if (sel === '#codePane .b-target-editor' || sel === '.b-target-editor') return editor;
    const lineMatch = /^#codePane \.b-target-line\[data-line="-?\d+"\]$/.exec(sel);
    if (lineMatch) {
      const wanted = /data-line="(-?\d+)"/.exec(sel)[1];
      return targetLines().find((line) => String(line.dataset.line) === wanted) || null;
    }
    if (sel === '#codePane .b-target-line' || sel === '#codePane .target-text') return targetLines()[0] || null;
    return null;
  };
  doc._querySelectorAll = (selector) => {
    const sel = String(selector);
    if (sel === '#codePane .b-target-editor .target-text' || sel === '#codePane .target-text'
        || sel === '#codePane .b-target-line') return targetLines();
    return [];
  };

  context.window.SerapiClipboardCore = {
    create: () => ({
      copySelection: () => ({ mode: 'none', tokens: [], text: '' }),
      tokensFromHtml: () => [],
      sanitizeHtml: () => '',
      readClipboardData: () => ({ hasPayload: false, tokens: [], text: '' }),
      preparePasteTokens: (tokens) => ({ tokens: tokens || [], skipped: 0 }),
      buildPayload: () => ({ html: '', text: '', fragment: '' }),
    }),
  };
  for (const file of ['tag-core.js', 'row-core.js', 'target-selection.js', 'f9-insert.js']) {
    vm.runInContext(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'), context, { filename: file });
  }
  const TagCore = context.window.SerapiTagCore;
  const RowCore = context.window.SerapiRowCore;

  const xTag = sourceTag('mq:rxt', '7', '${x}');
  const chTag = {
    t: 'tag', name: 'mq:ch', display: 'br',
    raw: {
      type: 2, name: 'mq:ch', output: '2', inlineTagType: 2,
      display: { text: 'br' },
      attributes: [{ name: 'val', type: 1, value: '\r\n' }],
    },
  };
  const yTag = sourceTag('mq:rxt', '9', '${y}');
  const seg = {
    no: 1, key: 'k1', locked: false, src: 'A ${x} B ${y} end', srcLines: ['A ${x} B ${y} end'],
    srcRuns: [
      { t: 'text', v: 'A ' },
      { t: 'tag', name: 'mq:rxt', token: xTag },
      { t: 'text', v: ' ' },
      { t: 'tag', name: 'mq:ch', token: chTag },
      { t: 'text', v: 'B ' },
      { t: 'tag', name: 'mq:rxt', token: yTag },
      { t: 'text', v: ' end' },
    ],
    tgt: '', tgtLines: [''], tgtRuns: [[]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const state = { current: 0, currentLine: 0 };
  const calls = { mark: [], reveal: [], saved: [], drafts: [], toasts: [], pills: [], sync: [], raf: [] };
  let savedRange = null;
  let customLines = null;
  let targetTokens = [];
  context.requestAnimationFrame = (cb) => { calls.raf.push(cb); return calls.raf.length; };
  const statusNote = { textContent: '' };
  const targetSel = context.window.SerapiTargetSelection.create({
    document: doc,
    $: (selector) => (selector === '#codePane' ? codePane
      : (selector === '#statusNote' ? statusNote : { textContent: '' })),
    $$: (selector) => doc.querySelectorAll(selector),
    esc: (value) => String(value == null ? '' : value),
    state,
    getSegments: () => [seg],
    perfOn: false,
    perfAdd: () => {},
    uiConfig: {},
    targetEditorLines: () => (customLines || targetLines()),
    normalizeTargetEditorRoot: () => {},
    syncTargetEditorLayout: () => { calls.sync.push(true); },
    getSavedRange: () => savedRange,
    setSavedRange: (range) => { savedRange = range; calls.saved.push(range); },
    statusAuthority: { clear: () => {} },
    saveDraftSoon: (target) => calls.drafts.push(target),
    localEditState: { tokensFromRuns: () => [] },
    renderEditor: () => {},
    autosaveNote: () => null,
    schedulePunctuationView: () => {},
    toast: (message) => calls.toasts.push(String(message)),
    tokensToRuns: () => [],
    runsFor: () => [],
    TagCore,
    domTagToken: () => null,
    hitTokenLabel: (token) => String((token && (token.display || token.label)) || ''),
    renderTagPill: () => '',
    mapHitTokensToSource: () => ({ tokens: [], dropped: 0 }),
    insertTextAtTarget: () => false,
    insertHtmlAtTarget: () => false,
    insertTokenFragmentAtTarget: () => false,
    insertTargetLineBreak: () => false,
    sourceTokensFromRuns: (target) => RowCore.rawTokens(target && target.srcRuns),
    isProjectNewlineToken: (token) => !!token && token.name === 'mq:ch',
  });
  const f9 = context.window.SerapiF9Insert.create({
    document: doc,
    state,
    getSegments: () => [seg],
    getWorkspaceSource: () => 'engine-listRows',
    setSavedRange: (range) => { savedRange = range; calls.saved.push(range); },
    normalizeTargetEditorDom: () => {},
    buildTargetTokensFromDom: () => targetTokens.slice(),
    draftLinesFromDom: () => ['Tgt ' + targetTokens.map((token) => token.display || token.name).join(' ')],
    tokensToRuns: () => [],
    saveDraftSoon: (target) => calls.drafts.push(target),
    activeTargetText: () => targetSel.activeTargetText(),
    markTargetLine: (line) => calls.mark.push(line),
    revealCodeRow: (line) => calls.reveal.push(line),
    renderTagPill: (run) => {
      calls.pills.push(run);
      targetTokens.push(run.token);
      return `<span class="tag-pill" data-tag-id="tg-${run.name}" data-label="${run.label}">${run.label}</span>`;
    },
    toast: (message) => calls.toasts.push(String(message)),
    $: (selector) => (selector === '#statusNote' ? statusNote : { textContent: '' }),
    autosaveNote: () => null,
    sourceTokensFromRuns: (target) => RowCore.rawTokens(target && target.srcRuns),
    sourceOccurrences: TagCore.sourceOccurrences,
    isProjectNewlineToken: (token) => !!token && token.name === 'mq:ch',
    canonicalizeTagTokens: TagCore.canonicalize,
    tagSignature: TagCore.signature,
    tagVisualKey: TagCore.visualKey,
    isNewlineTag: (name, display, token) => name === 'mq:ch' || (!!token && token.name === 'mq:ch'),
    hasWritableNativeRef: TagCore.hasWritableNativeRef,
  });

  // Collapsed caret at the end of the first target line's text.
  const caret = new FakeRange(doc);
  caret.setStart(line0.firstChild, line0.firstChild.nodeValue.length);
  caret.setEnd(line0.firstChild, line0.firstChild.nodeValue.length);
  doc.getSelection().addRange(caret);

  return {
    context, doc, editor, line0, seg, state, calls, statusNote, targetSel, f9,
    lines: targetLines,
    addLine(index, text) {
      const line = new FakeElement('div', doc, {
        className: 'line-text target-text target-line b-target-line',
        dataset: { line: String(index) }, text: text || '',
      });
      editor.appendChild(line);
      return line;
    },
    clearLines() { for (const line of targetLines()) editor.removeChild(line); },
    setTargetLines(list) { customLines = list; },
    clearSelection() { doc.getSelection().removeAllRanges(); doc.activeElement = null; savedRange = null; },
    activeTargetText: () => targetSel.activeTargetText(),
    getSavedRange: () => savedRange,
    targetTokens: () => targetTokens.slice(),
  };
}

function testF9RestoresOneMissingTagInsideTargetLine() {
  const h = makeF9Harness();
  h.f9.insertNextTag();

  assert.strictEqual(h.calls.pills.length, 1, 'F9 inserts exactly one missing Tag per press');
  const first = h.calls.pills[0];
  assert.strictEqual(first.label, '${x}', 'the first missing source Tag is chosen');
  assert.strictEqual(String(first.token && first.token.nativeRef && first.token.nativeRef.symbol.output), '7',
    'the inserted Tag keeps the source native identity');
  assert.strictEqual(first.token.name, 'mq:rxt');
  assert.ok(!first.label.includes('br'), 'a real newline Tag is never inserted as a pill');

  const firstLine = h.lines()[0];
  const pill = firstLine.children.find((child) => child.classList.contains('tag-pill'));
  assert.ok(pill, 'the inserted pill lives inside the target line, not beside it');
  assert.strictEqual(pill.parentNode, firstLine);
  assert.strictEqual(h.editor.children.includes(pill), false, 'the pill is not a direct child of the editor root');
  assert.strictEqual(firstLine.childNodes.filter((node) => node.nodeType === 1 && node.tagName === 'SPAN').length, 1,
    'the transient data-f9-insert wrapper was replaced by the pill');
  assert.strictEqual(firstLine.childNodes[0].nodeValue, 'Tgt ', 'existing target text is preserved');

  const selection = h.doc.getSelection();
  assert.strictEqual(selection.rangeCount, 1, 'F9 restores a single collapsed caret');
  const caret = selection.getRangeAt(0);
  assert.strictEqual(caret.collapsed, true);
  assert.strictEqual(caret.startContainer, firstLine, 'caret is placed in the target line');
  assert.strictEqual(caret.startOffset, firstLine.childNodes.indexOf(pill) + 1,
    'caret sits immediately after the inserted pill');
  const saved = h.getSavedRange();
  assert.ok(saved, 'F9 stores the caret range for later hit insertion');
  assert.strictEqual(saved.startContainer, firstLine);
  assert.strictEqual(saved.startOffset, firstLine.childNodes.indexOf(pill) + 1);

  assert.strictEqual(h.seg._dirty, true, 'F9 marks the segment dirty');
  assert.strictEqual(h.seg._userEdited, true, 'F9 marks the segment user-edited');
  assert.strictEqual(h.seg._localEditSeq, 1, 'F9 bumps the local edit sequence');
  assert.strictEqual(h.seg.tgtLines.length, 1, 'the real newline was skipped, so no second target line appears');
  assert.ok(h.seg.tgt.includes('${x}'), 'the target model receives the inserted Tag');
  assert.strictEqual(h.calls.drafts.length, 1, 'F9 persists the draft immediately');
  assert.strictEqual(h.calls.mark[0], firstLine, 'F9 marks the target line as current');
  assert.strictEqual(h.calls.raf.length, 1, 'F9 schedules the code-row reveal');
  assert.ok(/还剩\s*1/.test(h.statusNote.textContent),
    'the remaining count reports one more missing Tag: ' + h.statusNote.textContent);

  // Second press: the already-inserted ${x} must be consumed from the target,
  // the newline Tag skipped again, and the next missing ${y} inserted.
  h.f9.insertNextTag();
  assert.strictEqual(h.calls.pills.length, 2, 'a second press inserts the next missing Tag only');
  const second = h.calls.pills[1];
  assert.strictEqual(second.label, '${y}', 'the second missing source Tag is chosen');
  assert.strictEqual(String(second.token.nativeRef.symbol.output), '9');
  assert.ok(!h.calls.pills.some((run) => run.name === 'mq:ch' || run.label === 'br'),
    'no newline Tag is ever rendered as an insertable pill');
  const pills = firstLine.children.filter((child) => child.classList.contains('tag-pill'));
  assert.strictEqual(pills.length, 2, 'both restored pills stay inside the same target line');
  assert.strictEqual(pills[0].dataset.label, '${x}', 'the first pill predates the second');
  assert.strictEqual(pills[1].dataset.label, '${y}');
  const caret2 = h.doc.getSelection().getRangeAt(0);
  assert.strictEqual(caret2.startContainer, firstLine);
  assert.strictEqual(caret2.startOffset, firstLine.childNodes.indexOf(pills[1]) + 1,
    'caret moves immediately after the newly inserted pill');
  assert.strictEqual(h.seg._localEditSeq, 2, 'each F9 insertion bumps the edit sequence');
  assert.ok(/还剩\s*0/.test(h.statusNote.textContent),
    'no missing Tag remains after both were restored: ' + h.statusNote.textContent);

  // Third press: everything is present; nothing is inserted and the user is told.
  h.f9.insertNextTag();
  assert.strictEqual(h.calls.pills.length, 2, 'F9 must not duplicate an already restored Tag');
  assert.strictEqual(firstLine.children.filter((child) => child.classList.contains('tag-pill')).length, 2);
  assert.ok(h.calls.toasts.some((message) => message.includes('没有缺少')), JSON.stringify(h.calls.toasts));
}

function testF9RecoversNearestOrRecreatedTargetLine() {
  const h = makeF9Harness();
  const extra = h.addLine(1, 'second');
  h.clearSelection();

  h.state.currentLine = 5;
  assert.strictEqual(h.activeTargetText(), extra,
    'focus on a source-only row beyond the last target line clamps to the nearest target line');
  h.state.currentLine = -3;
  assert.strictEqual(h.activeTargetText(), h.lines()[0],
    'a negative active line recovers the first target line instead of rejecting F9');

  // Native delete removed every target line block: recover by creating one
  // empty editable line inside the existing editor and measuring it.
  const syncBefore = h.calls.sync.length;
  h.clearLines();
  h.state.currentLine = 4;
  const created = h.activeTargetText();
  assert.ok(created, 'F9 still has a target when all line blocks were removed');
  assert.strictEqual(h.editor.children.includes(created), true,
    'the recreated target line is appended inside #targetEditor');
  assert.strictEqual(created.dataset.line, '0', 'the recreated line is line 0');
  assert.ok(created.classList.contains('target-text'), 'the recreated line is an editable target');
  assert.ok(created.classList.contains('b-target-line'), 'the recreated line is a target line block');
  assert.strictEqual(created.getAttribute('spellcheck'), 'false');
  assert.ok(h.calls.sync.length > syncBefore, 'the recreated line is measured via syncTargetEditorLayout');
}

// Clearing a target line removes the line blocks / leaves a root-level <br>
// (Chrome caret helper) and stale line numbers. The next real input pass must
// normalize the root BR away and rebuild target line numbers from live lines.
function testClearTargetLineRemovesRootBrAndRefreshesNumbers() {
  const context = {
    window: {}, console, JSON, Object, Array, String, Number, Boolean, Math, Date, Promise, Set, Map, RegExp, Error,
    setTimeout, clearTimeout, performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
  };
  context.window = context;
  vm.createContext(context);
  const doc = makeFakeDocument();
  context.document = doc;
  const line0 = new FakeElement('div', doc, {
    className: 'line-text target-text target-line b-target-line current',
    dataset: { line: '0' }, text: 'kept',
    rect: { left: 100, top: 10, width: 300, height: 50, bottom: 60, right: 400 },
  });
  const line1 = new FakeElement('div', doc, {
    className: 'line-text target-text target-line b-target-line',
    dataset: { line: '1' },
    rect: { left: 100, top: 60, width: 300, height: 50, bottom: 110, right: 400 },
  });
  line1.appendChild(new FakeElement('br', doc)); // trailing caret helper in the cleared line
  const editor = new FakeElement('div', doc, { id: 'targetEditor', className: 'target-editor b-target-editor' });
  editor.appendChild(line0);
  editor.appendChild(line1);
  editor.appendChild(new FakeElement('br', doc)); // stray root <br> left by the native clear
  const numberStack = new FakeElement('div', doc, { className: 'b-target-line-numbers' });
  numberStack.innerHTML = '<div class="b-target-line-number" data-line="0">01</div>'
    + '<div class="b-target-line-number" data-line="1">02</div>'
    + '<div class="b-target-line-number" data-line="2">03</div>';
  const sourceStack = new FakeElement('div', doc, { className: 'b-source-stack' });
  const rows = [0, 1].map((i) => new FakeElement('div', doc, {
    className: 'code-row', dataset: { line: String(i) },
    rect: { left: 0, top: i * 60, width: 600, height: 60, bottom: (i + 1) * 60, right: 600 },
  }));
  const gaps = [0, 1].map((i) => new FakeElement('div', doc, {
    className: 'line-text target-gap', dataset: { targetGap: '' },
    rect: { left: 100, top: 10 + i * 60, width: 300, height: 40, bottom: 50 + i * 60, right: 400 },
  }));
  const numberCol = new FakeElement('div', doc, {
    className: 'line-no target-line-no',
    rect: { left: 60, top: 10, width: 30, height: 40, bottom: 50, right: 90 },
  });
  const pane = new FakeElement('div', doc, {
    id: 'codePane', rect: { left: 0, top: 0, width: 600, height: 500, bottom: 500, right: 600 },
  });
  pane.scrollLeft = 0;
  pane.scrollTop = 0;
  pane.querySelector = (selector) => {
    if (selector === '.b-target-editor') return editor;
    if (selector === '.b-target-line-numbers') return numberStack;
    if (selector === '.target-line-no') return numberCol;
    if (selector === '.b-source-stack') return sourceStack;
    return null;
  };
  pane.querySelectorAll = (selector) => {
    if (selector === '.target-gap[data-target-gap]') return gaps;
    if (selector === '.code-row') return rows;
    return [];
  };
  const targetLines = () => editor.children.filter((child) => child.classList.contains('target-text'));
  doc._querySelector = (selector) => {
    const sel = String(selector);
    if (sel === '#codePane') return pane;
    if (sel === '#codePane .b-target-editor' || sel === '#codePane #targetEditor'
        || sel === '#targetEditor') return editor;
    return null;
  };
  doc._querySelectorAll = (selector) => {
    const sel = String(selector);
    if (sel === '#codePane .b-target-editor .target-text' || sel === '#codePane .target-text'
        || sel === '#codePane .b-target-line') return targetLines();
    return [];
  };

  for (const file of ['editor-dom-core.js', 'editor-render.js', 'editor-input.js']) {
    vm.runInContext(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'), context, { filename: file });
  }
  const editorRender = context.window.SerapiEditorRender.create({
    document: doc, window: context, state: { current: 0, currentLine: 0 },
    $: (selector) => (selector === '#codePane' ? pane : { textContent: '' }),
    $$: (selector) => doc.querySelectorAll(selector),
    esc: (value) => String(value == null ? '' : value),
  });
  const statusNote = { textContent: '' };
  const targetState = { textContent: '' };
  const saveDraftCalls = [];
  const noop = () => {};
  const editorInput = context.window.SerapiEditorInput.create({
    document: doc,
    state: { current: 0, currentLine: 0 },
    $: (selector) => (selector === '#statusNote' ? statusNote
      : (selector === '#targetState' ? targetState : { textContent: '' })),
    targetElementOf: (node) => (node && node.closest ? node.closest('.target-text') : null),
    targetEditorLines: () => targetLines(),
    normalizeTargetEditorDom: () => editorRender.normalizeTargetEditorDom(),
    buildTargetTokensFromDom: () => context.window.SerapiEditorDom.buildTokens(() => null),
    canonicalizeTagTokens: (tokens) => tokens,
    // Audit (editor-state-auditor): handle() now writes per-line wrapped runs;
    // this harness only has single-line text DOM, so one line of tokens.
    tokensToRuns: (tokens) => [tokens],
    cleanTargetLines: () => context.window.SerapiEditorDom.cleanLines(),
    syncTargetEditorLayout: () => editorRender.syncTargetEditorLayout(),
    stabilizeCaretViewport: noop,
    applyLimitSnapshot: noop,
    computeLimitSnapshot: () => ({}),
    schedulePunctuationView: noop,
    scheduleTermHighlights: noop,
    saveDraftSoon: (target) => saveDraftCalls.push(target),
    scheduleLiveQaLint: noop,
    clearQaFocus: noop,
    deletePendingRowStatus: noop,
    clearConfirmWatchdog: noop,
    perfOn: false,
    perfAdd: noop,
  });
  const seg = {
    no: 1, key: 'k1', locked: false, tgt: 'kept', tgtLines: ['kept'],
    tgtRuns: [[{ t: 'text', v: 'kept' }]], _dirty: false, _userEdited: false, _localEditSeq: 0,
  };

  const directRootBr = () => editor.children.filter((child) => child.tagName === 'BR').length;
  assert.strictEqual(directRootBr(), 1, 'precondition: a stray root <br> exists after the native clear');
  assert.strictEqual(numberStack.children.length, 3, 'precondition: stale target numbers list three lines');

  editorInput.handle(null, line1, seg);

  assert.strictEqual(directRootBr(), 0, 'clearing a target line removes the root <br> from the editor');
  assert.strictEqual(targetLines().length, 2, 'the two target line blocks remain');
  assert.strictEqual(numberStack.children.length, 2,
    'target line numbers are rebuilt from the live lines (stale third number gone)');
  assert.ok(numberStack.innerHTML.includes('data-line="0"') && numberStack.innerHTML.includes('data-line="1"'));
  assert.ok(!numberStack.innerHTML.includes('data-line="2"'), 'stale line number is dropped');
  assert.strictEqual(numberStack.children[0].textContent, '01');
  assert.strictEqual(numberStack.children[1].textContent, '02');
  assert.strictEqual(seg._dirty, true, 'clearing the line marks the model dirty');
  assert.strictEqual(seg._userEdited, true);
  assert.strictEqual(seg._localEditSeq, 1);
  assert.deepStrictEqual(seg.tgtLines, ['kept', ''], 'the cleared line is projected as an empty target line');
  assert.strictEqual(seg.tgt, 'kept ');
  assert.ok(seg.tgtRuns.some((line) => Array.isArray(line)
      && line.some((run) => run && run.t === 'text' && run.v === 'kept')),
    'the model runs keep the remaining text');
  assert.strictEqual(saveDraftCalls.length, 1, 'the cleared-line input persists the draft');
  assert.ok(statusNote.textContent.includes('草稿'), statusNote.textContent);
}

(async () => {
  testF9RestoresOneMissingTagInsideTargetLine();
  testF9RecoversNearestOrRecreatedTargetLine();
  testClearTargetLineRemovesRootBrAndRefreshesNumbers();
  console.log('F9_INSERT_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
