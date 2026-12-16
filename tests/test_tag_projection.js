// Local visual projection preserves registry identity, DOM host and nativeRef.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-projection.js'), 'utf8'), context);

const token = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  nativeRef: { sourceIndex: 0, symbol: { type: 2, name: 'mq:rxt', output: '7' } },
};
const nativeBefore = JSON.stringify(token.nativeRef);
const depth = { outerHTML: '<span class="f3-depth"><i></i></span>' };
const classSet = new Set(['tag-pill', 'f3-tag', 'f3-close']);
const styleValues = {};
const attributes = { 'data-tag-id': 'tg-1' };
const pill = {
  className: 'tag-pill f3-tag f3-close', innerHTML: 'old', style: {
    setProperty(key, value) { styleValues[key] = value; },
    removeProperty(key) { delete styleValues[key]; },
  },
  classList: { contains: (name) => classSet.has(name) },
  getAttribute: (name) => attributes[name] || null,
  setAttribute(name, value) { attributes[name] = value; },
  querySelector: (selector) => selector === '.f3-depth' ? depth : null,
};
const document = { querySelectorAll: (selector) => selector === '#codePane .tag-pill[data-tag-id]' ? [pill] : [] };
const api = context.window.SerapiTagProjection.create({
  document,
  resolveToken: (id) => id === 'tg-1' ? token : null,
  ruleFor: () => ({ kind: 'color', color: 'var(--danger)' }),
  displayLabel: () => '#7 ${x}',
  pillClass: () => 'tag-color',
  iconSrc: () => '',
  esc: (value) => String(value),
});
assert.strictEqual(api.refresh(), 1);
assert.strictEqual(attributes['data-tag-id'], 'tg-1', 'registry id is unchanged');
assert.strictEqual(attributes['data-label'], '${x}', 'closing Tag keeps its full identity label');
assert.ok(pill.innerHTML.includes('${x}'));
assert.ok(pill.innerHTML.includes('f3-depth'), 'pair depth projection is retained');
assert.strictEqual(styleValues['--tag-accent'], 'var(--danger)');
assert.strictEqual(JSON.stringify(token.nativeRef), nativeBefore, 'visual refresh never mutates nativeRef');
assert.strictEqual(api.refresh(), 1, 'repeated projection uses the same DOM pill');

// Attributes set with setAttribute take raw strings: tag-render's HTML template
// escapes the text, and the HTML parser decodes it back to the same value. A
// second HTML escape in refresh would make the live DOM differ from initial render.
{
  const specialLabel = 'A & B <tag> "quoted"';
  const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[c]));
  const specialToken = { t: 'tag', name: 'mq:rxt', display: specialLabel, nativeRef: { sourceIndex: 0 } };
  const specialAttributes = { 'data-tag-id': 'tg-special' };
  const specialPill = {
    className: 'tag-pill f3-tag',
    innerHTML: 'old',
    style: { setProperty() {}, removeProperty() {} },
    classList: { contains: () => false },
    getAttribute: (name) => specialAttributes[name] || null,
    setAttribute(name, value) { specialAttributes[name] = value; },
    querySelector: () => null,
  };
  const specialApi = context.window.SerapiTagProjection.create({
    document: { querySelectorAll: () => [specialPill] },
    resolveToken: () => specialToken,
    ruleFor: () => ({ kind: 'normal' }),
    displayLabel: () => specialLabel,
    pillClass: () => 'f3-tag',
    iconSrc: () => '',
    esc,
  });
  assert.strictEqual(specialApi.refresh(), 1);
  assert.strictEqual(specialAttributes.title, specialLabel,
    'title keeps the raw label; setAttribute must not HTML-escape it again');
  assert.strictEqual(specialAttributes['data-label'], specialLabel,
    'data-label keeps the raw label; setAttribute must not HTML-escape it again');
  assert.ok(specialPill.innerHTML.includes(esc(specialLabel)),
    'the innerHTML body remains HTML-escaped in the template path');
}
console.log('TAG_PROJECTION_TEST: PASS');
