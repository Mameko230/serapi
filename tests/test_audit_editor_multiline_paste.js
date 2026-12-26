// Audit guard (editor-state-auditor): insertHtmlAtTarget used to treat ANY
// range whose commonAncestorContainer is the editor root as a root-level caret
// request and jump to the end of the last target line. A real multi-line
// selection has the same common ancestor, so pasting/inserting a fragment over
// it left the selected text in place and appended the fragment at the end of
// the last line (["Tgt A","B"] + select "t A".."B" + insert "Z" => ["Tgt A","BZ"]
// instead of ["TgZ"]). The fix routes non-collapsed cross-line ranges through
// the structural delete owner before inserting at the junction caret.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');

function createHarness(options) {
  const opts = options || {};
  const calls = { deleteRanges: [], saved: [], drafts: [], renders: [] };

  class FakeRange {
    constructor() {
      this.startContainer = null; this.startOffset = 0;
      this.endContainer = null; this.endOffset = 0;
    }
    get collapsed() { return this.startContainer === this.endContainer && this.startOffset === this.endOffset; }
    get commonAncestorContainer() {
      const chain = [];
      for (let n = this.startContainer; n; n = n.parentNode) chain.push(n);
      for (let n = this.endContainer; n; n = n.parentNode) if (chain.includes(n)) return n;
      return null;
    }
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; }
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; }
    selectNodeContents(node) { this.startContainer = node; this.startOffset = 0; this.endContainer = node; this.endOffset = node.childNodes.length; }
    collapse(toStart) {
      if (toStart) { this.endContainer = this.startContainer; this.endOffset = this.startOffset; }
      else { this.startContainer = this.endContainer; this.startOffset = this.endOffset; }
    }
    cloneRange() {
      const copy = new FakeRange();
      copy.startContainer = this.startContainer; copy.startOffset = this.startOffset;
      copy.endContainer = this.endContainer; copy.endOffset = this.endOffset;
      return copy;
    }
    setStartAfter(node) {
      const parent = node.parentNode;
      const index = parent.childNodes.indexOf(node);
      this.startContainer = parent; this.startOffset = index + 1;
      this.endContainer = parent; this.endOffset = index + 1;
    }
    deleteContents() {
      if (this.collapsed) return;
      if (this.startContainer === this.endContainer && this.startContainer.nodeType === 3) {
        const value = this.startContainer.nodeValue;
        this.startContainer.nodeValue = value.slice(0, this.startOffset) + value.slice(this.endOffset);
        this.endContainer = this.startContainer; this.endOffset = this.startOffset;
        return;
      }
      throw new Error('unexpected non-collapsed same-line deleteContents shape');
    }
    insertNode(node) {
      const parts = node.nodeType === 11 ? node.childNodes.slice() : [node];
      const container = this.startContainer;
      if (container.nodeType === 3) {
        const parent = container.parentNode;
        const value = container.nodeValue;
        container.nodeValue = value.slice(0, this.startOffset);
        const tail = value.slice(this.startOffset);
        let at = parent.childNodes.indexOf(container) + 1;
        for (const part of parts) {
          part.parentNode = parent;
          parent.childNodes.splice(at, 0, part);
          at += 1;
        }
        if (tail) {
          const rest = makeText(tail);
          rest.parentNode = parent;
          parent.childNodes.splice(at, 0, rest);
        }
        const last = parts[parts.length - 1];
        this.startContainer = parent;
        this.startOffset = parent.childNodes.indexOf(last) + 1;
        this.endContainer = parent; this.endOffset = this.startOffset;
        return;
      }
      let at = Math.min(this.startOffset, container.childNodes.length);
      for (const part of parts) {
        part.parentNode = container;
        container.childNodes.splice(at, 0, part);
        at += 1;
      }
      this.startOffset = at; this.endOffset = at;
      this.startContainer = container; this.endContainer = container;
    }
  }

  function makeText(value) {
    return {
      nodeType: 3, nodeValue: String(value), parentNode: null,
      get parentElement() { return this.parentNode; },
      get textContent() { return this.nodeValue; },
      set textContent(v) { this.nodeValue = String(v); },
      get firstChild() { return null; },
    };
  }
  function makeLine(index, text) {
    const line = {
      nodeType: 1, tagName: 'DIV', dataset: { line: String(index) },
      className: 'line-text target-text target-line b-target-line',
      childNodes: [], parentNode: null,
      get firstChild() { return this.childNodes[0] || null; },
      get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
      get textContent() { return this.childNodes.map((c) => c.textContent || '').join(''); },
      closest(sel) {
        if (sel === '.b-target-line' || sel === '.target-text' || sel === '#codePane .target-text') return line;
        if (sel === '.b-target-editor') return editor;
        return null;
      },
      contains(node) { return node === line || line.childNodes.includes(node); },
      focus() {},
    };
    if (text) { const t = makeText(text); t.parentNode = line; line.childNodes.push(t); }
    return line;
  }

  const line0 = makeLine(0, 'Tgt A');
  const line1 = makeLine(1, 'B');
  const editor = {
    nodeType: 1, tagName: 'DIV', id: 'targetEditor',
    className: 'target-editor b-target-editor',
    childNodes: [line0, line1], parentNode: null, dataset: {},
    get firstChild() { return this.childNodes[0] || null; },
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
    get textContent() { return this.childNodes.map((c) => c.textContent || '').join(''); },
    closest(sel) { return sel === '.b-target-editor' ? editor : null; },
    querySelectorAll(sel) { return sel === '.b-target-line' ? editor.childNodes.filter((n) => n.dataset && n.dataset.line !== undefined) : []; },
    focus() {},
  };
  line0.parentNode = editor; line1.parentNode = editor;

  const selection = {
    ranges: [],
    get rangeCount() { return this.ranges.length; },
    get isCollapsed() { return !this.ranges.length || this.ranges[0].collapsed; },
    get anchorNode() { return this.ranges[0] ? this.ranges[0].startContainer : null; },
    get focusNode() { return this.ranges[0] ? this.ranges[0].endContainer : null; },
    getRangeAt(i) { return this.ranges[i]; },
    removeAllRanges() { this.ranges = []; },
    addRange(r) { this.ranges = [r]; },
  };

  const seg = {
    key: 'audit-paste', locked: !!opts.locked,
    tgt: 'Tgt A B', tgtLines: ['Tgt A', 'B'], tgtRuns: [[{ t: 'text', v: 'Tgt A' }], [{ t: 'text', v: 'B' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };

  const document = {
    createRange: () => new FakeRange(),
    createElement(tag) {
      if (String(tag).toLowerCase() !== 'template') return { nodeType: 1, childNodes: [] };
      const template = {
        _html: '', content: null,
        get innerHTML() { return this._html; },
        set innerHTML(value) {
          this._html = String(value == null ? '' : value);
          const fragment = {
            nodeType: 11, childNodes: [], parentNode: null,
            get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
          };
          // Test-only synthetic fragment text: drop markup tokens without a
          // sanitizer regex (this fake template never creates real HTML).
          const text = String(this._html).split('<').map((part, index) => {
            if (index === 0) return part;
            const gt = part.indexOf('>');
            return gt >= 0 ? part.slice(gt + 1) : '';
          }).join('');
          if (text) { const t = makeText(text); t.parentNode = fragment; fragment.childNodes.push(t); }
          this.content = fragment;
        },
      };
      return template;
    },
    querySelector(sel) {
      if (sel === '#codePane #targetEditor') return editor;
      const m = /^#codePane \.b-target-line\[data-line="(\d+)"\]$/.exec(String(sel));
      if (m) return editor.childNodes.find((line) => String(line.dataset.line) === m[1]) || null;
      return null;
    },
  };

  const context = { window: {}, console, JSON, Array, String, Object, Number, Math, Date, Error };
  context.window = context;
  context.document = document;
  context.getSelection = () => selection;
  context.requestAnimationFrame = (cb) => { cb(); return 1; };
  // app.js declares `let savedTargetRange` as a shared workspace global.
  context.savedTargetRange = null;
  vm.createContext(context);
  context.InputEvent = class { constructor(type, init) { this.type = type; this.init = init; } };
  vm.runInContext(fs.readFileSync(path.join(WS, 'editor-insert.js'), 'utf8'), context, { filename: 'editor-insert.js' });

  function structuralDelete(range) {
    calls.deleteRanges.push(range);
    // Simulate the target-edit delete=merge outcome for this selection
    // (line0 text before the selection start + merged tail): "Tgt A" -> "Tg".
    line0.childNodes[0].nodeValue = 'Tg';
    editor.childNodes = [line0];
    line1.parentNode = null;
    const caret = new FakeRange();
    caret.setStart(line0, 1);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    return true;
  }

  const api = context.window.SerapiEditorInsert.create({
    document,
    state: { current: 0, currentLine: 0 },
    getSegments: () => [seg],
    activeTargetText: () => line0,
    targetElementForRange: () => null,
    getSavedRange: () => null,
    rememberTargetSelection: () => calls.saved.push(1),
    draftLinesFromDom: () => editor.childNodes.map((line) => line.textContent),
    saveDraftSoon: () => calls.drafts.push(1),
    $: () => ({ textContent: '' }),
    autosaveNote: () => null,
    schedulePunctuationView: () => {},
    tokensToRuns: (tokens) => [tokens],
    buildTargetTokensFromDom: () => editor.childNodes.map((line) => ({ t: 'text', v: line.textContent })),
    targetTextElements: () => editor.childNodes,
    selectionCoversAllTargets: () => false,
    clearAllTargetText: () => {},
    renderTagPill: () => '',
    esc: (v) => String(v),
    runsFor: () => [[]],
    targetLineTokens: () => [],
    projectLines: () => [{ text: '' }],
    renderEditor: () => calls.renders.push(1),
    renderSegmentList: () => {},
    focusTargetLine: () => {},
    revealCodeRow: () => {},
    commitPendingTarget: () => {},
    isComposing: () => false,
    deleteTargetRange: structuralDelete,
  });
  return { api, seg, selection, editor, line0, line1, calls, FakeRange };
}

// ---------------------------------------------------------------------------
// 1) Cross-line non-collapsed selection: structural delete first, then insert
//    at the merged junction (NOT at the end of the last line).
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  const range = new h.FakeRange();
  range.setStart(h.line0.childNodes[0], 2); // "Tg|t A"
  range.setEnd(h.line1.childNodes[0], 1);   // "B|"
  h.selection.addRange(range);
  const original = range;
  assert.strictEqual(h.api.insertHtml('Z'), true, 'cross-line selection insert succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 1, 'cross-line selection goes through the structural delete owner once');
  assert.strictEqual(h.calls.deleteRanges[0], original, 'the structural delete receives the original selection range');
  assert.strictEqual(h.editor.childNodes.length, 1, 'the spanned line is merged away (delete = merge)');
  assert.strictEqual(h.editor.textContent, 'TgZ',
    'the selected text is replaced at the junction; fragment is not appended to the old last line');
  assert.strictEqual(h.seg.tgt, 'TgZ', 'model text rebuilt from the replaced DOM');
  assert.deepStrictEqual(h.seg.tgtLines, ['TgZ']);
  assert.strictEqual(h.seg._dirty, true);
  assert.strictEqual(h.seg._localEditSeq, 1);
  const caret = h.selection.getRangeAt(0);
  assert.strictEqual(caret.collapsed, true, 'caret ends collapsed after the inserted fragment');
  assert.strictEqual(caret.startContainer, h.line0, 'caret sits on the merged first line');
  assert.strictEqual(caret.startOffset, 2, 'caret sits right after the inserted text');
}

// ---------------------------------------------------------------------------
// 2) Ordinary single-line selection: untouched path (no structural delete,
//    native range delete+insert inside the text node).
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  const range = new h.FakeRange();
  range.setStart(h.line0.childNodes[0], 1); // "T|gt A"
  range.setEnd(h.line0.childNodes[0], 3);   // "Tgt| A"
  h.selection.addRange(range);
  assert.strictEqual(h.api.insertHtml('Z'), true, 'single-line selection insert succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'single-line selection does not use the cross-line structural delete');
  assert.strictEqual(h.line0.textContent, 'TZ A', 'single-line selection is replaced in place');
  assert.strictEqual(h.editor.childNodes.length, 2, 'single-line selection keeps both line blocks');
  assert.deepStrictEqual(h.seg.tgtLines, ['TZ A', 'B']);
  assert.strictEqual(h.seg.tgt, 'TZ A B');
}

// ---------------------------------------------------------------------------
// 3) Locked segment: insertHtml keeps rejecting before any DOM/structural work.
// ---------------------------------------------------------------------------
{
  const h = createHarness({ locked: true });
  const range = new h.FakeRange();
  range.setStart(h.line0.childNodes[0], 2);
  range.setEnd(h.line1.childNodes[0], 1);
  h.selection.addRange(range);
  const before = h.editor.textContent;
  assert.strictEqual(h.api.insertHtml('Z'), false, 'locked row rejects fragment insertion');
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'locked row never calls the structural delete');
  assert.strictEqual(h.editor.textContent, before, 'locked row DOM text untouched');
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._localEditSeq, 0);
}

console.log('AUDIT_EDITOR_MULTILINE_PASTE_TEST: PASS');
