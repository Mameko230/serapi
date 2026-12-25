// E300: pill bodies cap long labels (long mode 32 / short mode 8 Unicode
// characters) while title/data-label keep the full label. Closing Tags keep
// their full visible identity per UI_TAG_SPEC, and Tokens/writeback never change.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LONG = 'LONG-TAG-' + 'x'.repeat(120);
const truncate = (text, max) => {
  const chars = Array.from(String(text));
  return chars.length <= max ? String(text) : chars.slice(0, max - 1).join('') + '…';
};

function loadTagRender(uiConfig) {
  const document = {
    addEventListener() {},
    querySelectorAll() { return []; },
  };
  const context = { window: {}, console, WeakMap, Map, Set, Array, String, Object, Number, Math, JSON, RegExp };
  context.window = context;
  context.document = document;
  context.canonicalTagToken = (value) => value;
  context.fontScriptFallback = () => 'cjk';
  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-render.js'), 'utf8'),
    context,
  );
  const api = context.window.SerapiTagRender.create({
    document,
    esc: (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'),
    state: {},
    uiConfig,
    tagRuleFor: () => ({ kind: 'normal' }),
    tagDisplayValue: () => '',
    isNewlineTag: () => false,
  });
  return api;
}

const uiConfig = { tag_display: 'long' };
const tagRender = loadTagRender(uiConfig);
assert.strictEqual(tagRender.weightedLength('a中 '), 2,
  'width projection owner keeps ASCII=0.5 / full-width=1 semantics');
const token = {
  t: 'tag',
  name: 'mq:rxt',
  display: LONG,
  attrs: { attributes: [{ name: 'displaytext', value: LONG }] },
};
const run = { t: 'tag', token, name: 'mq:rxt', label: LONG };
const rule = { kind: 'normal' };

assert.strictEqual(tagRender.tagDisplayLabel(run, rule, { full: true }), LONG,
  'full label is available for hover/accessibility');
assert.strictEqual(tagRender.tagDisplayLabel(run, rule), truncate(LONG, 32),
  'long mode caps the visible label at 32 Unicode characters');
uiConfig.tag_display = 'short';
assert.strictEqual(tagRender.tagDisplayLabel(run, rule), truncate(LONG, 8),
  'short mode caps the visible label at 8 Unicode characters');
assert.strictEqual(tagRender.tagDisplayLabel(run, rule, { full: true }), LONG,
  'full label is independent of the short display mode');
uiConfig.tag_display = 'long';

const html = tagRender.renderTagPill(run, rule);
assert.ok(html.includes(`title="${LONG}"`), 'title carries the full label');
assert.ok(html.includes(`data-label="${LONG}"`), 'tooltip data-label carries the full label');
assert.ok(html.endsWith(`<span class="f3-dot" aria-hidden="true"></span>${truncate(LONG, 32)}</span>`),
  'pill body uses the capped visible label');

const closeHtml = tagRender.renderTagPill(run, rule, { id: '', depth: 0, close: true, standalone: false });
assert.ok(closeHtml.endsWith(`<span class="f3-dot" aria-hidden="true"></span>${LONG}</span>`),
  'closing Tag keeps its full visible identity');
assert.ok(!closeHtml.includes('…'), 'closing Tag is never shortened');
assert.strictEqual(tagRender.tagValueOf(token), LONG.slice(0, 48),
  'legacy rule-label value helper keeps its existing 48-char contract');

// Local projection refresh uses the same visible/full split and never changes
// the token registry identity.
const projectionContext = { window: {}, console };
projectionContext.window = projectionContext;
vm.createContext(projectionContext);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-projection.js'), 'utf8'),
  projectionContext,
);
const attributes = { 'data-tag-id': 'tg-limit' };
const pill = {
  className: 'tag-pill f3-tag tag-default',
  innerHTML: '',
  style: { setProperty() {}, removeProperty() {} },
  classList: { contains: () => false },
  getAttribute: (name) => attributes[name] || null,
  setAttribute(name, value) { attributes[name] = value; },
  querySelector: () => null,
};
const visible = '#7 ' + truncate(LONG, 29);
const full = '#7 ' + LONG;
const projection = projectionContext.window.SerapiTagProjection.create({
  document: { querySelectorAll: (selector) => (selector === '#codePane .tag-pill[data-tag-id]' ? [pill] : []) },
  resolveToken: () => token,
  ruleFor: () => rule,
  displayLabel: (value, currentRule, options) => (options && options.full ? full : visible),
  pillClass: () => 'tag-default',
  iconSrc: () => '',
  esc: (value) => String(value),
});
assert.strictEqual(projection.refresh(), 1);
assert.strictEqual(attributes['data-label'], full, 'projection tooltip keeps the full label');
assert.ok(pill.innerHTML.endsWith(visible), 'projection body uses the visible cap');
assert.strictEqual(attributes['data-tag-id'], 'tg-limit', 'projection never changes registry identity');

// Behavior: execute the real app.js tagDisplayLabel shell with a spy
// tag-render. The full/visible option must reach the owner; dropping it would
// silently fall back to the capped label for tooltips.
(function appTagDisplayLabelForwarding() {
  const appSource = fs.readFileSync(
    path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
  const start = appSource.indexOf('function tagDisplayLabel(run, rule, options) {');
  const end = appSource.indexOf('\n', start);
  assert.ok(start >= 0 && end > start, 'app.js exposes the real tagDisplayLabel shell');
  const shell = appSource.slice(start, end);
  const seen = [];
  const shellContext = { tagRender: { tagDisplayLabel: (...args) => { seen.push(args); return 'projected-label'; } } };
  vm.createContext(shellContext);
  vm.runInContext(shell + '\ncontextDisplayLabel = tagDisplayLabel;', shellContext);
  const run = { t: 'tag', label: LONG };
  const rule = { kind: 'normal' };
  const fullOptions = { full: true };
  const result = shellContext.contextDisplayLabel(run, rule, fullOptions);
  assert.strictEqual(result, 'projected-label', 'the shell returns the owner result');
  assert.strictEqual(seen.length, 1, 'the shell calls the tag-render owner once');
  assert.strictEqual(seen[0][0], run, 'the shell forwards the run identity');
  assert.strictEqual(seen[0][1], rule, 'the shell forwards the rule');
  assert.strictEqual(seen[0][2], fullOptions, 'the shell forwards the full/visible options object by reference');
  const visibleCall = shellContext.contextDisplayLabel(run, rule);
  assert.strictEqual(seen[1][2], undefined, 'an omitted option stays omitted for the default capped label');
})();

console.log('TAG_LABEL_LIMIT_TEST: PASS');
