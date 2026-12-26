// Audit guard (editor-state-auditor): placeCaretInTarget must map the SAME
// offset space its callers measure. editor-render's preserveCaret uses
// caretTextOffset() = Range.toString().length, and app.js tmReturnCaretState
// does the same; both count Tag pill label text as text. placeCaretInTarget
// used to walk only non-pill text nodes (caretTextNodes), so a line with an
// inline Tag pill before the caret restored the caret to the line end (or
// shifted it right by the pill label length) after any legitimate repaint.
// It must also snap a measured offset that lands inside a pill to a pill
// boundary (not inside the non-editable label).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FILTER_REJECT = 2;
const FILTER_ACCEPT = 1;

function createHarness() {
  const selection = {
    rangeCount: 0,
    lastRange: null,
    removeAllRanges() { this.rangeCount = 0; },
    addRange(range) { this.lastRange = range; this.rangeCount = 1; },
  };
  function makeRange() {
    const range = {
      startContainer: null, startOffset: 0, endContainer: null, endOffset: 0,
      selectNodeContents(node) {
        this.root = node;
        this.startContainer = node; this.startOffset = 0;
        this.endContainer = node; this.endOffset = (node.childNodes || []).length;
      },
      setStart(node, offset) { this.startContainer = node; this.startOffset = offset; this.endContainer = node; this.endOffset = offset; },
      setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; },
      collapse(toStart) {
        if (toStart) { this.endContainer = this.startContainer; this.endOffset = this.startOffset; }
        else { this.startContainer = this.endContainer; this.startOffset = this.endOffset; }
      },
      cloneRange() { return Object.assign(makeRange(), this); },
      toString() {
        const root = this.root;
        let out = '';
        let stopped = false;
        const walk = (node) => {
          if (stopped) return;
          if (node.nodeType === 3) {
            if (node === this.endContainer) {
              out += String(node.nodeValue || '').slice(0, this.endOffset);
              stopped = true;
              return;
            }
            out += String(node.nodeValue || '');
            return;
          }
          for (const child of node.childNodes || []) {
            walk(child);
            if (stopped) return;
          }
        };
        walk(root);
        return out;
      },
    };
    return range;
  }
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math,
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT, FILTER_ACCEPT },
    setTimeout, clearTimeout,
    requestAnimationFrame: (cb) => { cb(); return 1; },
    markTargetLine: () => {},
    createTreeWalker(root, show, filter) {
      const all = [];
      const collect = (node) => {
        for (const child of node.childNodes || []) {
          if (child.nodeType === 3) all.push(child);
          else if (child.nodeType === 1) collect(child);
        }
      };
      collect(root);
      let index = 0;
      return {
        currentNode: null,
        nextNode() {
          while (index < all.length) {
            const node = all[index++];
            const accepted = !filter || !filter.acceptNode || filter.acceptNode(node) === FILTER_ACCEPT;
            if (accepted) { this.currentNode = node; return true; }
          }
          return false;
        },
      };
    },
    createRange: makeRange,
    getComputedStyle: () => ({ lineHeight: '20px', fontSize: '16px', paddingTop: '0px', paddingBottom: '0px' }),
  };
  context.window = context;
  context.getSelection = () => selection;
  context.document = { createRange: makeRange, createTreeWalker: context.createTreeWalker };
  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'target-caret.js'), 'utf8'),
    context,
    { filename: 'target-caret.js' },
  );

  // Target line DOM: text "ab" + Tag pill ("TAG" label) + text "cd".
  const pillText = { nodeType: 3, nodeValue: 'TAG' };
  const pill = {
    nodeType: 1, tagName: 'SPAN',
    childNodes: [pillText],
    classList: { contains: (name) => name === 'tag-pill' },
    closest(sel) { return sel === '.tag-pill' ? pill : null; },
    get textContent() { return pillText.nodeValue; },
  };
  const a = { nodeType: 3, nodeValue: 'ab' };
  const b = { nodeType: 3, nodeValue: 'cd' };
  const editor = {
    nodeType: 1,
    focus() {},
    closest() { return null; },
  };
  const line = {
    nodeType: 1, tagName: 'DIV', dataset: { line: '0' }, childNodes: [a, pill, b],
    isConnected: true,
    focus() {},
    closest(sel) {
      if (sel === '.b-target-line' || sel === '.target-text') return line;
      if (sel === '.b-target-editor') return editor;
      return null;
    },
    contains(node) { return node === line || node === a || node === b || node === pill || node === pillText; },
  };
  a.parentElement = line; b.parentElement = line; pillText.parentElement = pill; pill.parentElement = line;
  pillText.parentElement = pill;

  const api = context.window.SerapiTargetCaret.create({
    document: context.document,
    window: context.window,
    targetElementOf: (node) => (node ? { closest: () => null } : null),
    revealCodeRow: () => {},
    focusTargetLine: () => {},
  });

  function caretBeforeD() {
    selection.lastRange = null;
    selection.rangeCount = 1;
    const probe = makeRange();
    probe.root = line;
    probe.startContainer = b;
    probe.startOffset = 1;
    probe.endContainer = b;
    probe.endOffset = 1;
    return {
      rangeCount: 1,
      getRangeAt: () => probe,
      isCollapsed: true,
      anchorNode: b,
    };
  }
  return { context, selection, api, line, a, b, pill, pillText, editor, caretBeforeD, makeRange };
}

const h = createHarness();
const { api, line, a, b, pill, pillText, selection } = h;
h.context.getSelection = () => Object.assign({}, h.caretBeforeD(), {
  removeAllRanges() { selection.lastRange = null; },
  addRange(range) { selection.lastRange = range; },
  rangeCount: 1,
  getRangeAt: h.caretBeforeD().getRangeAt,
});

// 1) Measure the offset the way editor-render/tmReturn do: Range.toString()
// includes the pill label, so the caret before "d" is at full-text offset 6.
const selected = h.caretBeforeD();
h.context.getSelection = () => ({
  rangeCount: 1,
  isCollapsed: true,
  anchorNode: b,
  getRangeAt: () => selected.getRangeAt(0),
  removeAllRanges() { selection.lastRange = null; },
  addRange(range) { selection.lastRange = range; },
});
const measured = api.offset(line);
assert.strictEqual(measured, 6,
  'full-text offset space counts the pill label: "ab"+"TAG"+"c" = 6');

// 2) Round-trip: placing the measured offset must land back before "d".
// Before the fix place() walked only non-pill text nodes (2 + 2 = 4 units),
// so offset 6 clamped to the line end ("cd", offset 2).
api.place(line, measured);
assert.ok(selection.lastRange, 'place installed a caret range');
assert.strictEqual(selection.lastRange.startContainer, b,
  'round-trip lands in the text node after the pill');
assert.strictEqual(selection.lastRange.startOffset, 1,
  'round-trip restores the caret before "d" (not after it / line end)');

// 3) Exact point after the pill -> start of the following text node.
api.place(line, 5);
assert.strictEqual(selection.lastRange.startContainer, b, 'offset after pill lands in following text');
assert.strictEqual(selection.lastRange.startOffset, 0, 'offset after pill lands at the boundary (cd,0)');

// 4) A measured point inside the non-editable pill label snaps to a pill
// boundary: before the pill when closer to its start, after it when closer to
// its end. It must never land inside the pill text node.
api.place(line, 3); // 1 char into "TAG" -> before pill
assert.ok(selection.lastRange.startContainer !== pillText, 'caret never lands inside the pill label');
assert.ok(selection.lastRange.startContainer === a || selection.lastRange.startContainer === line,
  'offset inside the pill snaps to the pill boundary before it');
if (selection.lastRange.startContainer === a) {
  assert.strictEqual(selection.lastRange.startOffset, 2, 'before-pill boundary is the end of the preceding text');
} else {
  assert.strictEqual(selection.lastRange.startOffset, 1, 'before-pill boundary is the pill child index');
}
api.place(line, 4); // 2 chars into "TAG" -> after pill
assert.ok(selection.lastRange.startContainer !== pillText, 'caret never lands inside the pill label');
assert.strictEqual(selection.lastRange.startContainer, b, 'after-pill snap continues into the next text node');
assert.strictEqual(selection.lastRange.startOffset, 0, 'after-pill boundary is the start of the following text');

// 5) Offsets beyond the end still clamp to the end of the last text node, and
// 0 still lands at the start (legacy behavior retained).
api.place(line, 99);
assert.strictEqual(selection.lastRange.startContainer, b, 'oversized offset clamps to the last text node');
assert.strictEqual(selection.lastRange.startOffset, 2, 'oversized offset clamps to the end of the line text');
api.place(line, 0);
assert.strictEqual(selection.lastRange.startContainer, a, 'zero offset lands on the first text node');
assert.strictEqual(selection.lastRange.startOffset, 0, 'zero offset lands at the start of the line text');

// 6) Pill-only line with a text walker: offset 0 is the line start, a positive
// offset past the pill stays attached to the pill instead of the next line.
{
  const pText = { nodeType: 3, nodeValue: 'ONLY' };
  const pPill = {
    nodeType: 1, childNodes: [pText],
    classList: { contains: (name) => name === 'tag-pill' },
    closest(sel) { return sel === '.tag-pill' ? pPill : null; },
    get textContent() { return 'ONLY'; },
  };
  const pillLine = {
    nodeType: 1, dataset: { line: '0' }, childNodes: [pPill], isConnected: true,
    focus() {},
    closest(sel) {
      if (sel === '.b-target-line' || sel === '.target-text') return pillLine;
      if (sel === '.b-target-editor') return h.editor;
      return null;
    },
    contains(node) { return node === pillLine || node === pPill || node === pText; },
  };
  pText.parentElement = pPill; pPill.parentElement = pillLine;
  api.place(pillLine, 0);
  assert.strictEqual(selection.lastRange.startContainer, pillLine, 'pill-only offset 0 starts before the pill');
  assert.strictEqual(selection.lastRange.startOffset, 0, 'pill-only offset 0 is the line-start boundary');
  api.place(pillLine, 20);
  assert.strictEqual(selection.lastRange.startContainer, pillLine, 'pill-only positive offset stays on the line');
  assert.strictEqual(selection.lastRange.startOffset, 1, 'pill-only positive offset goes after the pill');
}

// 7) Consecutive pills: a measured point inside the SECOND pill snaps to the
// boundary between the two pills, not back before the first one.
{
  const mkPill = (text) => {
    const t = { nodeType: 3, nodeValue: text };
    const p = {
      nodeType: 1, childNodes: [t],
      classList: { contains: (name) => name === 'tag-pill' },
      closest(sel) { return sel === '.tag-pill' ? p : null; },
      get textContent() { return t.nodeValue; },
    };
    t.parentElement = p;
    return p;
  };
  const ta = { nodeType: 3, nodeValue: 'ab' };
  const p1 = mkPill('TAG');
  const p2 = mkPill('XYZ');
  const tb = { nodeType: 3, nodeValue: 'cd' };
  const twoLine = {
    nodeType: 1, dataset: { line: '0' }, childNodes: [ta, p1, p2, tb], isConnected: true,
    focus() {},
    closest(sel) {
      if (sel === '.b-target-line' || sel === '.target-text') return twoLine;
      if (sel === '.b-target-editor') return h.editor;
      return null;
    },
    contains(node) {
      return node === twoLine || node === ta || node === tb || node === p1 || node === p2;
    },
  };
  ta.parentElement = twoLine; tb.parentElement = twoLine; p1.parentElement = twoLine; p2.parentElement = twoLine;
  api.place(twoLine, 6); // inside "XYZ", closer to its start -> before the second pill
  assert.strictEqual(selection.lastRange.startContainer, twoLine,
    'inside-second-pill snap stays on the line boundary');
  assert.strictEqual(selection.lastRange.startOffset, 2,
    'inside-second-pill snap is the boundary between the two pills');
  api.place(twoLine, 7); // inside "XYZ", closer to its end -> after the second pill
  assert.strictEqual(selection.lastRange.startContainer, tb, 'after-second-pill snap continues into the next text');
  assert.strictEqual(selection.lastRange.startOffset, 0, 'after-second-pill boundary is the following text start');
}
void pill;

console.log('AUDIT_EDITOR_CARET_OFFSET_TEST: PASS');
