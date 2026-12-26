// Audit guard (editor-state-auditor, E416 family): Enter (insertLineBreak) with
// a non-collapsed selection that spans target lines used to ignore the
// selection, reset to the end of the anchor line and split there. The selected
// text stayed in place and an extra empty line was created. Like the fragment
// insert path, a cross-line selection must first go through target-edit's
// structural delete (delete = merge) and then split at the merged caret.
// Single-line selections, collapsed carets and locked rows keep their behavior.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = path.join(__dirname, '..', 'electron', 'workspace');

function createHarness(options) {
  const opts = options || {};
  const calls = { deleteRanges: [], renders: 0, focus: [], drafts: 0, commits: 0, marks: [] };
  const state = { current: 0, currentLine: 0 };

  class FakeRange {
    constructor() { this.startContainer = null; this.startOffset = 0; this.endContainer = null; this.endOffset = 0; }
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
      throw new Error('unexpected deleteContents shape');
    }
    extractContents() {
      const frag = { nodeType: 11, childNodes: [], parentNode: null };
      const end = this.endContainer;
      if (this.startContainer === end && end.nodeType === 1) {
        const removed = end.childNodes.splice(this.startOffset, end.childNodes.length - this.startOffset);
        for (const child of removed) { child.parentNode = frag; frag.childNodes.push(child); }
        this.endOffset = this.startOffset; this.endContainer = end;
        return frag;
      }
      if (this.startContainer.nodeType === 3 && this.startOffset <= this.startContainer.nodeValue.length) {
        const text = this.startContainer;
        const parent = text.parentNode;
        const value = text.nodeValue;
        const before = value.slice(0, this.startOffset);
        const after = value.slice(this.startOffset);
        text.nodeValue = before;
        const index = parent.childNodes.indexOf(text);
        const rest = parent.childNodes.splice(index + 1, parent.childNodes.length - index - 1);
        if (after) { const suffix = makeText(after); suffix.parentNode = frag; frag.childNodes.push(suffix); }
        for (const child of rest) { child.parentNode = frag; frag.childNodes.push(child); }
        this.endContainer = text; this.endOffset = this.startOffset;
        return frag;
      }
      throw new Error('unexpected extractContents shape');
    }
    insertNode(node) {
      const parts = node && node.nodeType === 11 ? node.childNodes.slice() : [node];
      const container = this.startContainer;
      if (container.nodeType === 3) {
        const parent = container.parentNode;
        const value = container.nodeValue;
        container.nodeValue = value.slice(0, this.startOffset);
        const tail = value.slice(this.startOffset);
        let at = parent.childNodes.indexOf(container) + 1;
        for (const part of parts) { part.parentNode = parent; parent.childNodes.splice(at, 0, part); at += 1; }
        if (tail) { const rest = makeText(tail); rest.parentNode = parent; parent.childNodes.splice(at, 0, rest); }
        return;
      }
      let at = Math.min(this.startOffset, container.childNodes.length);
      for (const part of parts) { part.parentNode = container; container.childNodes.splice(at, 0, part); at += 1; }
      this.startContainer = container; this.startOffset = at;
      this.endContainer = container; this.endOffset = at;
    }
  }

  function makeText(value) {
    return {
      nodeType: 3, nodeValue: String(value), parentNode: null,
      get parentElement() { return this.parentNode; },
      get textContent() { return this.nodeValue; },
      set textContent(v) { this.nodeValue = String(v); },
    };
  }
  let editor = null;
  function makeLine(index, text) {
    const line = {
      nodeType: 1, tagName: 'DIV', dataset: { line: String(index) },
      className: 'line-text target-text target-line b-target-line',
      childNodes: [], parentNode: null, focused: [],
      get firstChild() { return this.childNodes[0] || null; },
      get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
      get textContent() { return this.childNodes.map((c) => c.textContent || '').join(''); },
      closest(sel) {
        if (sel === '.b-target-line' || sel === '.target-text' || sel === '#codePane .target-text') return line;
        if (sel === '.b-target-editor') return editor;
        return null;
      },
      contains(node) { return node === line || line.childNodes.includes(node); },
      focus(options) { calls.focus.push(options || null); },
      removeChild(child) {
        const index = this.childNodes.indexOf(child);
        if (index >= 0) this.childNodes.splice(index, 1);
        child.parentNode = null;
        return child;
      },
    };
    if (text) { const t = makeText(text); t.parentNode = line; line.childNodes.push(t); }
    return line;
  }

  editor = {
    nodeType: 1, tagName: 'DIV', id: 'targetEditor', className: 'target-editor b-target-editor',
    childNodes: [], parentNode: null, dataset: {},
    get firstChild() { return this.childNodes[0] || null; },
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
    get textContent() { return this.childNodes.map((c) => c.textContent || '').join(''); },
    closest(sel) { return sel === '.b-target-editor' ? editor : null; },
    querySelectorAll(sel) { return sel === '.b-target-line' ? editor.childNodes.slice() : []; },
    querySelector() { return null; },
    focus() {},
  };
  const line0 = makeLine(0, 'Tgt A');
  const line1 = makeLine(1, 'B');
  line0.parentNode = editor; line1.parentNode = editor;
  editor.childNodes = [line0, line1];

  const selection = {
    ranges: [],
    _anchorNode: null,
    get rangeCount() { return this.ranges.length; },
    get isCollapsed() { return !this.ranges.length || this.ranges[0].collapsed; },
    get anchorNode() { return this._anchorNode || (this.ranges[0] ? this.ranges[0].startContainer : null); },
    get focusNode() { return this.ranges[0] ? this.ranges[0].endContainer : null; },
    getRangeAt(i) { return this.ranges[i]; },
    removeAllRanges() { this.ranges = []; this._anchorNode = null; },
    addRange(r) { this.ranges = [r]; this._anchorNode = null; },
  };

  const seg = {
    key: 'audit-enter', no: 1, locked: !!opts.locked,
    tgt: 'Tgt A B', tgtLines: ['Tgt A', 'B'],
    tgtRuns: [[{ t: 'text', v: 'Tgt A' }], [{ t: 'text', v: 'B' }]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };

  const document = {
    createRange: () => new FakeRange(),
    createElement(tag) {
      if (String(tag).toLowerCase() === 'template') {
        const tpl = {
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
            if (text) { const node = makeText(text); node.parentNode = fragment; fragment.childNodes.push(node); }
            this.content = fragment;
          },
        };
        return tpl;
      }
      if (String(tag).toLowerCase() !== 'div') return { nodeType: 1, childNodes: [] };
      return {
        nodeType: 1, childNodes: [],
        appendChild(fragment) {
          const parts = fragment && fragment.nodeType === 11 ? fragment.childNodes.slice() : [fragment];
          for (const part of parts) { part.parentNode = this; this.childNodes.push(part); }
          return fragment;
        },
        get textContent() { return this.childNodes.map((c) => c.textContent || '').join(''); },
      };
    },
    execCommand(command, ui, value) {
      if (command !== 'insertText') throw new Error('unexpected execCommand ' + command);
      if (!selection.rangeCount) return false;
      const r = selection.getRangeAt(0);
      if (!r.collapsed) {
        if (r.startContainer === r.endContainer && r.startContainer.nodeType === 3) {
          const v = String(r.startContainer.nodeValue || '');
          r.startContainer.nodeValue = v.slice(0, r.startOffset) + String(value == null ? '' : value) + v.slice(r.endOffset);
          return true;
        }
        throw new Error('fake execCommand insertText expects a collapsed caret or a single-text selection');
      }
      const node = r.startContainer;
      if (node.nodeType === 3) {
        const v = String(node.nodeValue || '');
        node.nodeValue = v.slice(0, r.startOffset) + String(value == null ? '' : value) + v.slice(r.startOffset);
        return true;
      }
      const textNode = makeText(String(value == null ? '' : value));
      textNode.parentNode = node;
      node.childNodes.splice(Math.min(r.startOffset, node.childNodes.length), 0, textNode);
      return true;
    },
    querySelector(sel) {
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
  context.savedTargetRange = null;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WS, 'editor-insert.js'), 'utf8'), context, { filename: 'editor-insert.js' });

  function lineTokens(el) {
    const tokens = [];
    for (const child of (el && el.childNodes) || []) {
      if (child.nodeType === 3) {
        const value = String(child.nodeValue || '');
        if (!value) continue;
        const last = tokens[tokens.length - 1];
        if (last && last.t === 'text') last.v += value;
        else tokens.push({ t: 'text', v: value });
      }
    }
    return tokens;
  }
  const projectLines = (holder) => {
    const runs = holder && Array.isArray(holder.tgtRuns) ? holder.tgtRuns : [];
    return runs.map((line, index) => ({
      index, runs: line,
      text: (line || []).filter((run) => run && run.t === 'text').map((run) => String(run.v || '')).join(''),
    }));
  };
  const targetElementForRange = (range) => {
    const node = range && (range.startContainer || range.endContainer);
    const el = node && node.nodeType === 3 ? node.parentNode : node;
    return el && el.closest ? el.closest('.target-text') : null;
  };
  const markTargetLine = (el) => {
    const line = el && el.closest ? el.closest('.b-target-line') : null;
    if (line) state.currentLine = Number(line.dataset.line) || 0;
    calls.marks.push(line ? line.dataset.line : null);
  };

  // Simulate the owner target-edit.deleteTargetRangePreservingLines outcome for
  // a selection starting in one line and ending in a later one (delete=merge).
  function structuralDelete(range) {
    calls.deleteRanges.push(range);
    if (!range || range.collapsed) return false;
    const startEl = range.startContainer.nodeType === 3 ? range.startContainer.parentNode : range.startContainer;
    const endEl = range.endContainer.nodeType === 3 ? range.endContainer.parentNode : range.endContainer;
    if (!startEl || !endEl || startEl === endEl) return false;
    const startText = startEl.childNodes[0];
    const beforeLen = range.startOffset;
    let merged = startText.nodeValue.slice(0, beforeLen);
    if (range.endContainer.nodeType === 3) {
      merged += range.endContainer.nodeValue.slice(range.endOffset);
    }
    startText.nodeValue = merged;
    const startIndex = editor.childNodes.indexOf(startEl);
    const endIndex = editor.childNodes.indexOf(endEl);
    editor.childNodes.splice(startIndex + 1, endIndex - startIndex);
    editor.childNodes.forEach((line, i) => { line.dataset.line = String(i); });
    const caret = new FakeRange();
    caret.setStart(startText, beforeLen);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    markTargetLine(startEl);
    // handle() runs from the dispatched input event in the real app.
    seg.tgtLines = editor.childNodes.map((line) => line.textContent);
    seg.tgt = seg.tgtLines.join(' ');
    seg.tgtRuns = seg.tgtLines.map((text) => (text ? [{ t: 'text', v: text }] : []));
    seg._dirty = true;
    seg._userEdited = true;
    seg._localEditSeq = (seg._localEditSeq || 0) + 1;
    return true;
  }

  const api = context.window.SerapiEditorInsert.create({
    document,
    state,
    getSegments: () => [seg],
    activeTargetText: () => targetElementForRange(selection.ranges[0]) || editor.childNodes[0],
    targetElementForRange,
    getSavedRange: () => null,
    rememberTargetSelection: () => {},
    draftLinesFromDom: () => editor.childNodes.map((line) => line.textContent),
    saveDraftSoon: () => { calls.drafts += 1; },
    $: () => ({ textContent: '' }),
    autosaveNote: () => null,
    schedulePunctuationView: () => {},
    tokensToRuns: (tokens) => {
      const lines = [[]];
      for (const token of tokens || []) {
        if (!token) continue;
        if (token.t === 'newline') { lines.push([]); continue; }
        lines[lines.length - 1].push(token.t === 'text' ? { t: 'text', v: String(token.v || '') } : token);
      }
      return lines;
    },
    buildTargetTokensFromDom: () => lineTokens(editor),
    targetTextElements: () => editor.childNodes.slice(),
    selectionCoversAllTargets: () => false,
    clearAllTargetText: () => {},
    renderTagPill: () => '',
    esc: (v) => String(v),
    runsFor: (target, side) => (side === 'tgt' && Array.isArray(target.tgtRuns) ? target.tgtRuns : []),
    targetLineTokens: lineTokens,
    projectLines,
    renderEditor: (target) => {
      calls.renders += 1;
      editor.childNodes = (target.tgtLines || ['']).map((text, i) => {
        const line = makeLine(i, text);
        line.parentNode = editor;
        return line;
      });
    },
    renderSegmentList: () => {},
    focusTargetLine: (lineIndex, atStart) => calls.focus.push([lineIndex, atStart]),
    revealCodeRow: () => {},
    commitPendingTarget: () => { calls.commits += 1; },
    isComposing: () => false,
    deleteTargetRange: structuralDelete,
  });

  function setSelection(range, anchorNode) {
    selection.removeAllRanges();
    selection.addRange(range);
    if (anchorNode) selection._anchorNode = anchorNode;
  }
  function selectRange(startNode, startOffset, endNode, endOffset, anchorNode) {
    const range = new FakeRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    setSelection(range, anchorNode);
    return range;
  }
  return {
    api, seg, state, editor, line0, line1, selection, calls, FakeRange,
    getLine: (i) => editor.childNodes[i],
    setSelection, selectRange,
  };
}

// ---------------------------------------------------------------------------
// 1) Forward cross-line selection: structural delete first, then split at the
//    merged caret. "Tgt A\nB" with "t A".."B" selected becomes ["Tg",""].
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  const original = h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  assert.strictEqual(h.api.insertLineBreak(h.line0), undefined);
  assert.strictEqual(h.calls.deleteRanges.length, 1, 'forward cross-line Enter replaces through the structural delete owner once');
  assert.strictEqual(h.calls.deleteRanges[0], original, 'the structural delete receives the original selection range');
  assert.deepStrictEqual(h.seg.tgtLines, ['Tg', ''],
    'selection replaced then split at the merged caret (no residual selected text, no stale "B" line)');
  assert.strictEqual(h.seg.tgt, 'Tg ', 'joined model text matches the split lines');
  assert.strictEqual(h.state.currentLine, 1, 'caret line is the new second line');
  assert.strictEqual(h.calls.renders, 1, 'the split renders the editor');
  assert.ok(h.calls.focus.includes(1) || h.calls.focus.some((entry) => Array.isArray(entry) && entry[0] === 1),
    'focus lands on the new line after the split');
  assert.deepStrictEqual(h.editor.childNodes.map((line) => line.textContent), ['Tg', ''],
    'rendered DOM lines match the model');
}

// ---------------------------------------------------------------------------
// 2) Backwards cross-line selection: the anchor line is removed by the merge;
//    the split host must be re-resolved from the merged caret.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  // In the real keydown handler the anchor for a backwards selection is line1.
  h.api.insertLineBreak(h.line1);
  assert.strictEqual(h.calls.deleteRanges.length, 1, 'backwards cross-line Enter also replaces through the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['Tg', ''],
    'backwards selection splits the merged line instead of the removed anchor line');
  assert.strictEqual(h.state.currentLine, 1, 'backwards case caret lands on the new line');
  assert.strictEqual(h.calls.renders, 1);
}

// ---------------------------------------------------------------------------
// 3) Single-line non-collapsed selection: untouched path (native range delete
//    inside the text node, then split). Structural delete must NOT run.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 1, h.line0.childNodes[0], 3); // select "gt"
  h.api.insertLineBreak(h.line0);
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'single-line selection does not use the cross-line structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['T', ' A', 'B'],
    'single-line selection is replaced and split in place');
  assert.strictEqual(h.state.currentLine, 1);
  assert.strictEqual(h.calls.renders, 1);
}

// ---------------------------------------------------------------------------
// 4) Collapsed caret: untouched path (no structural delete; split at the caret).
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  const caret = new h.FakeRange();
  caret.setStart(h.line0.childNodes[0], 5); // end of "Tgt A"
  caret.collapse(true);
  h.setSelection(caret);
  h.api.insertLineBreak(h.line0);
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'collapsed caret never calls the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['Tgt A', '', 'B'],
    'collapsed Enter still inserts a blank line at the caret and keeps the following line');
  assert.strictEqual(h.state.currentLine, 1);
}

// ---------------------------------------------------------------------------
// 5) insertTokenFragmentAtTarget (multi-line fragment) over a cross-line
//    selection: the fragment must replace the selection, not bypass it.
//    a) first fragment line empty -> insertLineBreak's new structural path
//       performs the replacement, then the text lands on the new line.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  const ok = h.api.insertTokenFragment([{ t: 'newline' }, { t: 'text', v: 'A' }]);
  assert.strictEqual(ok, true, 'multi-line token fragment insert succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 1,
    'empty-first-line fragment replaces the cross-line selection through the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['Tg', 'A'],
    'selection replaced by newline + text at the merged caret');
  assert.deepStrictEqual(h.editor.childNodes.map((line) => line.textContent), ['Tg', 'A'],
    'rendered DOM matches the replaced model');
  assert.strictEqual(h.state.currentLine, 1);
}

//    b) first fragment line has content -> insertHtmlAtTarget's E416 path
//       replaces the selection, then the next lines split/insert normally.
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  const ok = h.api.insertTokenFragment([{ t: 'text', v: 'X' }, { t: 'newline' }, { t: 'text', v: 'Y' }]);
  assert.strictEqual(ok, true, 'multi-line token fragment with content insert succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 1,
    'content-first-line fragment replaces the cross-line selection once');
  assert.deepStrictEqual(h.seg.tgtLines, ['TgX', 'Y'],
    'selected text replaced with X newline Y at the junction');
  assert.deepStrictEqual(h.editor.childNodes.map((line) => line.textContent), ['TgX', 'Y']);
}

// ---------------------------------------------------------------------------
// 6) Locked segment: rejected before any selection/DOM/model work.
// ---------------------------------------------------------------------------
{
  const h = createHarness({ locked: true });
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  const before = h.editor.textContent;
  assert.strictEqual(h.api.insertLineBreak(h.line0), false, 'locked row rejects Enter');
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'locked row never calls the structural delete');
  assert.strictEqual(h.editor.textContent, before, 'locked row DOM text untouched');
  assert.strictEqual(h.seg.tgt, 'Tgt A B', 'locked row model untouched');
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._localEditSeq, 0);
  assert.strictEqual(h.calls.renders, 0, 'locked row does not render');
  assert.strictEqual(h.calls.commits, 0, 'locked row does not commit pending input');
}

// ---------------------------------------------------------------------------
// 7) Plain-text insertion (insertText; insertPlainTextAtTarget's primitive):
//    forward cross-line selection is structurally replaced before execCommand.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  assert.strictEqual(h.api.insertText('Z'), true, 'plain-text insertion succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 1,
    'forward plain-text insert replaces a cross-line selection through the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['TgZ'], 'selected text replaced by Z at the merged caret');
  assert.deepStrictEqual(h.editor.childNodes.map((line) => line.textContent), ['TgZ'],
    'DOM merged into the single replaced line');
}

// ---------------------------------------------------------------------------
// 8) Backwards cross-line selection: anchorNode is in the later line. The old
//    `el.contains(sel.anchorNode)` gate fell through and inserted at the end of
//    the first line instead of replacing the selection. Range-based routing
//    must still run the structural delete.
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1, h.line1.childNodes[0]);
  assert.strictEqual(h.api.insertText('Z'), true, 'backwards plain-text insertion succeeds');
  assert.strictEqual(h.calls.deleteRanges.length, 1,
    'backwards cross-line selection is still replaced through the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['TgZ'],
    'backwards selection does not append at the first line end (no residual text)');
  assert.deepStrictEqual(h.editor.childNodes.map((line) => line.textContent), ['TgZ']);
}

// ---------------------------------------------------------------------------
// 9) Single-line non-collapsed selection: untouched native execCommand path
//    (no structural delete; selection replaced inside the same text node).
// ---------------------------------------------------------------------------
{
  const h = createHarness();
  h.selectRange(h.line0.childNodes[0], 1, h.line0.childNodes[0], 3); // "gt"
  assert.strictEqual(h.api.insertText('Z'), true);
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'single-line selection does not use the structural delete');
  assert.deepStrictEqual(h.seg.tgtLines, ['TZ A', 'B'], 'single-line selection replaced in place, other line kept');
}

// ---------------------------------------------------------------------------
// 10) Locked row: insertText rejects before any structural/DOM work.
// ---------------------------------------------------------------------------
{
  const h = createHarness({ locked: true });
  h.selectRange(h.line0.childNodes[0], 2, h.line1.childNodes[0], 1);
  assert.strictEqual(h.api.insertText('Z'), false, 'locked row rejects plain-text insertion');
  assert.strictEqual(h.calls.deleteRanges.length, 0, 'locked row never calls the structural delete');
  assert.strictEqual(h.editor.textContent, 'Tgt A' + 'B', 'locked row DOM text untouched');
  assert.strictEqual(h.seg._dirty, false);
  assert.strictEqual(h.seg._localEditSeq, 0);
}

console.log('AUDIT_EDITOR_LINEBREAK_TEST: PASS');
