// QA focus: warning-side jump, CSS Custom Highlight ranges, clear/fallback.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList(initial) {
  const set = new Set(String(initial || '').split(/\s+/).filter(Boolean));
  return {
    add(...names) { names.forEach((name) => set.add(name)); },
    remove(...names) { names.forEach((name) => set.delete(name)); },
    contains(name) { return set.has(name); },
    toggle(name, on) {
      const next = on === undefined ? !set.has(name) : !!on;
      if (next) set.add(name); else set.delete(name);
    },
    values() { return Array.from(set); },
  };
}

function matches(el, selector) {
  const parts = String(selector || '').split(',').map((part) => part.trim()).filter(Boolean);
  return parts.some((part) => {
    const classes = part.split('.').slice(1).filter(Boolean);
    return classes.length > 0 && classes.every((name) => el.classList.contains(name));
  });
}

function makeText(value) {
  return { nodeType: 3, nodeValue: String(value), parentElement: null };
}

function makeEl(tag, options) {
  const opts = options || {};
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: opts.className || '',
    classList: makeClassList(opts.className || ''),
    dataset: opts.dataset || {},
    children: [],
    parentElement: opts.parent || null,
    scrolled: null,
    append(child) {
      if (child.parentElement === undefined || child.parentElement === null) child.parentElement = this;
      this.children.push(child);
      return child;
    },
    closest(selector) {
      let node = el;
      while (node) {
        if (node.nodeType === 1 && matches(node, selector)) return node;
        node = node.parentElement;
      }
      return null;
    },
    querySelector(selector) {
      for (const child of this.children) {
        if (child.nodeType !== 1) continue;
        if (matches(child, selector)) return child;
        const nested = child.querySelector(selector);
        if (nested) return nested;
      }
      return null;
    },
    scrollIntoView(arg) { this.scrolled = arg; },
  };
  for (const child of opts.children || []) el.append(child);
  return el;
}

function textNode(parent, value) {
  const node = makeText(value);
  parent.append(node);
  return node;
}

const sourceRow = makeEl('div', { className: 'code-row', dataset: { line: '2' } });
const sourceText = makeEl('div', { className: 'line-text source-text' });
sourceRow.append(sourceText);
const srcA = textNode(sourceText, 'Alpha nee');
const pill = makeEl('span', { className: 'tag-pill' });
sourceText.append(pill);
const pillText = textNode(pill, 'needle');
const srcB = textNode(sourceText, 'dle beta');

const targetLine = makeEl('div', {
  className: 'line-text target-text target-line b-target-line', dataset: { line: '2' },
});
textNode(targetLine, 'target needle here');

const otherRow = makeEl('div', { className: 'code-row current', dataset: { line: '1' } });
const otherTarget = makeEl('div', { className: 'b-target-line current', dataset: { line: '1' } });
const statusNote = { textContent: '' };
const codePane = {
  querySelector(selector) {
    if (selector === '.code-row[data-line="2"]') return sourceRow;
    if (selector === '.b-target-line[data-line="2"]') return targetLine;
    if (selector === '.code-row[data-line="1"]') return otherRow;
    if (selector === '.b-target-line[data-line="1"]') return otherTarget;
    return null;
  },
};

const classes = new Set(['qa-focus-mode']);
const highlights = new Map();
const createdRanges = [];

function textNodesIn(root) {
  const out = [];
  const walk = (node) => {
    for (const child of node.children || []) {
      if (child.nodeType === 3) out.push(child);
      else walk(child);
    }
  };
  walk(root);
  return out;
}

const document = {
  body: {
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
    },
  },
  querySelector(selector) {
    if (selector === '#codePane') return codePane;
    if (selector === '#statusNote') return statusNote;
    return null;
  },
  querySelectorAll(selector) {
    if (String(selector).includes('qa-focus')) {
      return [sourceRow, targetLine, otherRow, otherTarget]
        .filter((el) => el.classList.contains('qa-focus') || el.classList.contains('qa-row'));
    }
    return [];
  },
  createTreeWalker(root, _what, filter) {
    const nodes = textNodesIn(root);
    let index = -1;
    return {
      get currentNode() { return index >= 0 ? nodes[index] : null; },
      nextNode() {
        while (index + 1 < nodes.length) {
          index += 1;
          const node = nodes[index];
          const verdict = filter && filter.acceptNode ? filter.acceptNode(node) : 1;
          if (verdict === 1) return true;
        }
        return false;
      },
    };
  },
  createRange() {
    const range = {
      startNode: null, startOffset: 0, endNode: null, endOffset: 0,
      setStart(node, offset) { this.startNode = node; this.startOffset = offset; },
      setEnd(node, offset) { this.endNode = node; this.endOffset = offset; },
    };
    createdRanges.push(range);
    return range;
  },
};

function Highlight(...ranges) { this.ranges = ranges; }

const context = {
  window: {}, console, JSON, Array, String, Object, Number, Map, Set,
  document, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  CSS: { highlights }, Highlight,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-focus.js'), 'utf8'), context);

const state = { current: 0, currentLine: -1 };
let focus = null;
let qaIssues = [];
let quoteIssues = [];
const V = context.window.SerapiQaFocus.create({
  document,
  $: (selector) => document.querySelector(selector),
  $$: (selector) => (String(selector).includes('current') ? [otherRow, otherTarget] : []),
  state,
  getSegments: () => [{ no: 4, tgtLines: ['a'] }],
  selectQaIssues: () => qaIssues,
  getQuoteIssues: () => quoteIssues,
  getFocus: () => focus,
  setFocus: (value) => { focus = value; },
});

function reset() {
  focus = null;
  state.current = 0;
  state.currentLine = -1;
  statusNote.textContent = '';
  qaIssues = [];
  quoteIssues = [];
  for (const el of [sourceRow, targetLine, otherRow, otherTarget]) {
    ['qa-focus', 'qa-row', 'current'].forEach((name) => el.classList.remove(name));
  }
  otherRow.classList.add('current');
  otherTarget.classList.add('current');
  highlights.clear();
  createdRanges.length = 0;
  sourceRow.scrolled = null;
  targetLine.scrolled = null;
}

// --- Focus state + source-side ranges -------------------------------------
reset();
qaIssues = [{ line: 2, rule: '术语', ruleKey: 'terms', match: 'needle', side: 'source' }];
V.focus(0);
assert.deepStrictEqual({ ...focus }, {
  no: 4, index: 0, line: 2, match: 'needle', side: 'source',
}, 'focus keeps the QA warning identity so apply can re-check the current row');
assert.strictEqual(state.currentLine, 2);
assert.ok(classes.has('qa-focus-mode'), 'QA focus enters the suppressed-ambient mode');
const sourceHighlight = highlights.get('qa-source-focus');
assert.ok(sourceHighlight instanceof Highlight, 'source-side QA match is registered as a CSS highlight');
assert.strictEqual(sourceHighlight.ranges.length, 2,
  'a match split across text nodes produces one range per intersecting text node');
assert.strictEqual(sourceHighlight.ranges[0].startNode, srcA);
assert.strictEqual(sourceHighlight.ranges[0].startOffset, 6);
assert.strictEqual(sourceHighlight.ranges[0].endOffset, 9);
assert.strictEqual(sourceHighlight.ranges[1].startNode, srcB);
assert.strictEqual(sourceHighlight.ranges[1].startOffset, 0);
assert.strictEqual(sourceHighlight.ranges[1].endOffset, 3);
assert.ok(!sourceHighlight.ranges.some((range) => range.startNode === pillText),
  'tag-pill text is excluded from match ranges so QA never highlights tag labels');
assert.ok(!highlights.has('qa-focus'), 'a source-side hit is not also registered as the target highlight');
assert.ok(sourceRow.classList.contains('current') && sourceRow.classList.contains('qa-focus'),
  'the source row becomes the focused line');
assert.ok(targetLine.classList.contains('current') && targetLine.classList.contains('qa-focus'),
  'the paired target line is focused too');
assert.ok(!otherRow.classList.contains('current'), 'the previous current row loses its marker');
assert.ok(!otherTarget.classList.contains('current'), 'the previous target line loses its marker');
assert.deepStrictEqual(statusNote.textContent, 'QA · 术语 · 第 4 段');
assert.strictEqual(sourceRow.scrolled, null, 'the target line is preferred for scrolling');
assert.strictEqual(targetLine.scrolled.block, 'center', 'focus scrolls the target line to the centre');
assert.strictEqual(targetLine.scrolled.behavior, 'smooth');
assert.ok(!classes.has('qa-focus') && classes.size >= 0);

// --- Target-side and non-ASCII/case-insensitive matching ------------------
reset();
qaIssues = [{ line: 2, rule: '数字', ruleKey: 'digits', match: 'TARGET NEEDLE', side: 'target' }];
V.focus(0);
const targetHighlight = highlights.get('qa-focus');
assert.ok(targetHighlight instanceof Highlight, 'target-side QA match uses the target highlight name');
assert.strictEqual(targetHighlight.ranges.length, 1,
  'target-side match ranges come from the target line text');
assert.strictEqual(targetHighlight.ranges[0].startOffset, 0);
assert.strictEqual(targetHighlight.ranges[0].endOffset, 'TARGET NEEDLE'.length);
assert.ok(!highlights.has('qa-source-focus'));

// --- Side inference: only terms/digits default to source ------------------
reset();
qaIssues = [
  { line: 2, rule: '数字', ruleKey: 'digits', match: 'needle', side: '' },
  { line: 2, rule: 'Tag', ruleKey: 'tags', match: 'needle', side: '' },
];
V.focus(0);
assert.strictEqual(focus.side, 'source', 'digits warnings default to the source side');
reset();
qaIssues = [{ line: 2, rule: 'Tag', ruleKey: 'tags', match: 'needle', side: '' }];
V.focus(0);
assert.strictEqual(focus.side, '', 'tag warnings keep the unspecified side until the fallback finds text');

// --- Cross-side fallback swaps highlight names ----------------------------
reset();
qaIssues = [{ line: 2, rule: '术语', ruleKey: 'terms', match: 'target needle', side: 'source' }];
V.focus(0);
assert.ok(!highlights.has('qa-source-focus'),
  'the requested source highlight is not registered when the source text has no match');
const fallbackToTarget = highlights.get('qa-focus');
assert.ok(fallbackToTarget instanceof Highlight,
  'a source-side warning whose match lives on the target falls back to the target highlight');
assert.strictEqual(fallbackToTarget.ranges[0].startNode, targetLine.children[0]);

reset();
focus = { no: 4, index: 0, line: 2, match: 'Alpha', side: 'target' };
V.apply();
assert.ok(!highlights.has('qa-focus'),
  'the requested target highlight is not registered when the target text has no match');
const fallbackToSource = highlights.get('qa-source-focus');
assert.ok(fallbackToSource instanceof Highlight,
  'a target-side warning whose match lives on the source falls back to the source highlight');
assert.strictEqual(fallbackToSource.ranges.length, 1);

// --- No match on either side: still focus the row, no highlight -----------
reset();
focus = { no: 4, index: 0, line: 2, match: 'nowhere', side: 'target' };
V.apply();
assert.ok(classes.has('qa-focus-mode'), 'the row is still focused when the warning text cannot be located');
assert.ok(sourceRow.classList.contains('qa-focus') && targetLine.classList.contains('qa-focus'));
assert.ok(!highlights.has('qa-focus') && !highlights.has('qa-source-focus'),
  'no highlight is registered when neither side contains the warning text');

// --- Guard: stale focus / missing line must only clear --------------------
reset();
focus = { no: 99, index: 0, line: 2, match: 'needle', side: 'source' };
V.apply();
assert.ok(!classes.has('qa-focus-mode'), 'focus from another segment must not paint this segment');
assert.ok(highlights.size === 0 && !sourceRow.classList.contains('qa-focus')
  && !sourceRow.classList.contains('current'), 'stale focus clears and adds nothing');

reset();
focus = { no: 4, index: 0, line: 9, match: 'needle', side: 'source' };
V.apply();
assert.ok(!classes.has('qa-focus-mode'), 'a missing line clears focus instead of throwing');
assert.ok(highlights.size === 0);

// --- Quote issues share the focus pipe ------------------------------------
reset();
quoteIssues = [{ line: 2, rule: '引号', ruleKey: 'quotes', match: 'target needle', side: 'target' }];
V.focus(0);
assert.strictEqual(focus.rule, undefined);
assert.strictEqual(focus.match, 'target needle');
assert.strictEqual(focus.side, 'target');
assert.strictEqual(statusNote.textContent, 'QA · 引号 · 第 4 段');
assert.ok(highlights.get('qa-focus') instanceof Highlight);
assert.strictEqual(V.focus(5), undefined, 'out-of-range focus is ignored');

// --- clearHighlight removes both highlight names and row markers ----------
V.clearHighlight();
assert.ok(!classes.has('qa-focus-mode'), 'clearHighlight leaves the QA focus mode');
assert.ok(!highlights.has('qa-focus') && !highlights.has('qa-source-focus'),
  'clearHighlight deletes both QA highlight registrations');
assert.ok(!sourceRow.classList.contains('qa-focus') && !sourceRow.classList.contains('qa-row'));
assert.ok(!targetLine.classList.contains('qa-focus') && !targetLine.classList.contains('qa-row'));

// rangesForMatch is the reusable pure-ish range builder: empty inputs are safe.
assert.strictEqual(V.rangesForMatch(null, 'needle').length, 0);
assert.strictEqual(V.rangesForMatch(sourceText, '').length, 0);

console.log('QA_FOCUS_TEST: PASS');
