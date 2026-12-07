// Editor DOM readback: trailing caret BR is ignored, tag registry is used.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-dom-core.js'), 'utf8'), context);
const E = context.window.SerapiEditorDom;

function text(value) {
  return { nodeType: 3, nodeValue: value, parentElement: null };
}
function el(tagName, childNodes, classes) {
  return {
    nodeType: 1, tagName, childNodes: childNodes || [],
    classList: { contains: (name) => (classes || []).includes(name) },
    getAttribute(name) { return name === 'data-tag-id' ? this.tagId || null : null; },
  };
}
const pill = el('SPAN', [text('${x}')], ['tag-pill']);
pill.tagId = 'tg-1';
const line = el('DIV', [text('A'), pill, text('B'), el('BR')]);
const tokens = E.lineTokens(line, (id) => (id === 'tg-1'
  ? { t: 'tag', name: 'mq:rxt', display: '${x}', attrs: { displayText: '${x}' } }
  : null));
assert.strictEqual(tokens.length, 3, JSON.stringify(tokens));
assert.strictEqual(tokens[0].v, 'A');
assert.strictEqual(tokens[1].t, 'tag');
assert.strictEqual(tokens[2].v, 'B');
assert.ok(!tokens.some((t) => t.t === 'newline'), 'trailing caret BR is not a newline');
const middle = el('DIV', [text('A'), el('BR'), text('B')]);
assert.ok(E.lineTokens(middle, () => null).some((t) => t.t === 'newline'), 'middle BR stays newline');

const inputEl = { nodeType: 1, tagName: 'INPUT', closest: (sel) => (String(sel).includes('input') ? inputEl : null) };
const targetEl = { nodeType: 1, tagName: 'DIV', closest: () => null };
assert.strictEqual(E.isTextEntry(inputEl), true, 'form inputs are text entry');
assert.strictEqual(E.isTextEntry({ nodeType: 3, parentElement: inputEl }), true, 'input text nodes are text entry');
assert.strictEqual(E.isTextEntry(targetEl), false, 'target editor line is not a form text entry');
console.log('EDITOR_DOM_CORE_TEST: PASS');
