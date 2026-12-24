// Minimal fake DOM for tests/test_clipboard_e378.js: just enough Node/Range
// behavior (tree order, clipping, line spans) to exercise column-aware copy
// extraction without Electron. Not a general DOM implementation.
class FakeNode {
  constructor(nodeType) { this.nodeType = nodeType; this.childNodes = []; this.parentNode = null; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  appendChild(child) { child.parentNode = this; this.childNodes.push(child); return child; }
  contains(node) { let cur = node; while (cur) { if (cur === this) return true; cur = cur.parentNode; } return false; }
  get textContent() {
    if (this.nodeType === 3) return this.nodeValue;
    return this.childNodes.map((child) => child.textContent).join('');
  }
}
class FakeText extends FakeNode {
  constructor(value) { super(3); this.nodeValue = String(value); }
}
class FakeElement extends FakeNode {
  constructor(tagName, className, attrs) {
    super(1);
    this.tagName = String(tagName).toUpperCase();
    this.className = className || '';
    this.attrs = attrs || {};
  }
  get classList() {
    const list = this.className.split(/\s+/).filter(Boolean);
    return { contains: (name) => list.includes(name) };
  }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
  matches(selector) {
    if (selector.startsWith('#')) return this.attrs.id === selector.slice(1);
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }
  closest(selector) {
    let el = this;
    while (el && el.nodeType === 1) { if (el.matches(selector)) return el; el = el.parentElement; }
    return null;
  }
  cloneShallow() {
    const copy = new FakeElement(this.tagName, this.className, Object.assign({}, this.attrs));
    if (this.tagName === 'SPAN' && this.classList.contains('tag-pill')) {
      copy.appendChild(new FakeText(this.textContent));
    }
    return copy;
  }
}
function descendants(root) {
  const out = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 1) { out.push(child); walk(child); }
    }
  };
  walk(root);
  return out;
}
function queryAll(root, selector) {
  const parts = selector.trim().split(/\s+/);
  let found = descendants(root).filter((el) => el.matches(parts[parts.length - 1]));
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    found = found.filter((el) => {
      let ancestor = el.parentElement;
      while (ancestor) { if (ancestor.matches(parts[i])) return true; ancestor = ancestor.parentElement; }
      return false;
    });
  }
  return found;
}
class FakeDocument {
  constructor() { this._root = null; this._spans = new Map(); }
  setRoot(root) {
    this._root = root;
    this._spans = new Map();
    let cursor = 0;
    const visit = (node) => {
      if (node.nodeType === 3) {
        const length = node.nodeValue.length;
        this._spans.set(node, { start: cursor, end: cursor + length });
        cursor += length + 1;
        return;
      }
      const start = cursor;
      cursor += 1;
      for (const child of node.childNodes) visit(child);
      const end = cursor;
      cursor += 1;
      this._spans.set(node, { start, end });
    };
    visit(root);
  }
  spanOf(node) { return this._spans.get(node) || null; }
  boundaryPos(node, offset) {
    if (!node) return 0;
    if (node.nodeType === 3) {
      const span = this._spans.get(node);
      return span ? span.start + offset : 0;
    }
    const span = this._spans.get(node);
    if (!span) return 0;
    const kids = node.childNodes || [];
    if (offset <= 0) return kids.length ? this._spans.get(kids[0]).start : span.end;
    if (offset < kids.length) return this._spans.get(kids[offset]).start;
    return span.end;
  }
  commonAncestor(a, b) {
    const chain = (node) => { const list = []; let cur = node; while (cur) { list.push(cur); cur = cur.parentNode; } return list; };
    const left = new Set(chain(a));
    return chain(b).find((node) => left.has(node)) || null;
  }
  leavesUnder(root) {
    const out = [];
    const walk = (node) => {
      if (node.nodeType === 3) { out.push({ kind: 'text', node, span: this.spanOf(node) }); return; }
      if (node.nodeType !== 1) return;
      if (node.tagName === 'BR') { out.push({ kind: 'br', node, span: this.spanOf(node) }); return; }
      if (node.classList.contains('tag-pill')) { out.push({ kind: 'pill', node, span: this.spanOf(node) }); return; }
      for (const child of node.childNodes) walk(child);
    };
    walk(root);
    return out;
  }
  querySelector(selector) {
    if (selector === '#codePane') return this._root;
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) { return queryAll(this._root, selector); }
  createRange() { return new FakeRange(this); }
}
class FakeRange {
  constructor(doc) {
    this.doc = doc; this.startContainer = null; this.startOffset = 0;
    this.endContainer = null; this.endOffset = 0;
  }
  get collapsed() { return this.startContainer === this.endContainer && this.startOffset === this.endOffset; }
  setStart(node, offset) { this.startContainer = node; this.startOffset = offset; }
  setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; }
  _positions() {
    return {
      start: this.doc.boundaryPos(this.startContainer, this.startOffset),
      end: this.doc.boundaryPos(this.endContainer, this.endOffset),
    };
  }
  intersectsNode(node) {
    const span = this.doc.spanOf(node);
    if (!span) return false;
    const { start, end } = this._positions();
    return start < span.end && end > span.start;
  }
  cloneContents() {
    const { start, end } = this._positions();
    const root = this.doc.commonAncestor(this.startContainer, this.endContainer) || this.doc._root;
    const fragment = { nodeType: 11, childNodes: [] };
    for (const leaf of this.doc.leavesUnder(root)) {
      if (leaf.kind === 'text') {
        const begin = Math.max(0, start - leaf.span.start);
        const finish = Math.min(leaf.node.nodeValue.length, end - leaf.span.start);
        if (finish > begin) fragment.childNodes.push(new FakeText(leaf.node.nodeValue.slice(begin, finish)));
      } else if (start < leaf.span.end && end > leaf.span.start) {
        fragment.childNodes.push(leaf.node.cloneShallow());
      }
    }
    return fragment;
  }
}
function pill(label, tokenId) {
  const el = new FakeElement('SPAN', 'tag-pill f3-tag', { 'data-tag-id': tokenId, 'data-label': label });
  el.appendChild(new FakeText(label));
  return el;
}
function div(className, children, attrs) {
  const el = new FakeElement('DIV', className, attrs);
  for (const child of children || []) el.appendChild(child);
  return el;
}
function text(value) { return new FakeText(value); }

module.exports = { FakeDocument, FakeRange, FakeElement, FakeText, div, pill, text };
