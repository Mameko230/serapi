// E405: the existing QA foreign-Tag result must also mark the offending
// target pill in the editor. Runs the real lint -> qa-intelligence ->
// renderQA -> tag-projection chain; only DOM and host boundaries are faked.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readBridgeSource } = require('./_bridge_source');

const WS = path.join(__dirname, '..', 'electron', 'workspace');
const context = {
  window: {}, console, JSON, URL, Object, Array, String, Number, Boolean, Map, Set, Date, Math, Promise, WeakMap, RegExp,
  setTimeout, clearTimeout,
};
context.window = context;
context.localStorage = {
  getItem() { return null; },
  setItem() {},
  removeItem() {},
};
vm.createContext(context);
vm.runInContext(readBridgeSource('lint.js'), context, { filename: 'lint.js' });
for (const file of ['tag-core.js', 'async-core.js', 'tag-projection.js', 'qa-intelligence.js']) {
  vm.runInContext(fs.readFileSync(path.join(WS, file), 'utf8'), context, { filename: file });
}
const TagCore = context.SerapiTagCore;
const lint = context.__mdLint;
assert.ok(TagCore && TagCore.canonicalToken && TagCore.canonicalizeForQa, 'TagCore loaded');
assert.ok(lint && typeof lint.analyze === 'function', 'lint loaded');
assert.ok(context.SerapiAsyncCore && context.SerapiAsyncCore.createGate, 'async gate loaded');
assert.ok(context.SerapiTagProjection, 'tag projection loaded');

const text = (v) => ({ t: 'text', v });
const foreignRaw = {
  t: 'tag', name: 'mq:rxt', tagKind: 'inline-self-closed',
  display: { text: 'tag 警告' },
  attrs: {
    name: 'mq:rxt', type: 'inline-self-closed', displayText: 'tag 警告', output: '99',
    attributes: [{ name: 'val', type: 'text', value: '警告' }],
  },
};
const matchedRaw = {
  t: 'tag', name: 'mq:rxt', tagKind: 'inline-self-closed',
  display: { text: 'source item' },
  attrs: {
    name: 'mq:rxt', type: 'inline-self-closed', displayText: 'source item', output: '1',
    attributes: [{ name: 'val', type: 'text', value: 'source item' }],
  },
};
const foreignToken = TagCore.canonicalToken(foreignRaw);
const matchedToken = TagCore.canonicalToken(matchedRaw);

function makePill(id, label) {
  let htmlWrites = 0;
  const attrs = { 'data-tag-id': id, 'data-label': label };
  const styleValues = {};
  const pill = {
    className: 'tag-pill f3-tag tag-default',
    innerHTML: '',
    style: {
      setProperty(key, value) { styleValues[key] = value; },
      removeProperty(key) { delete styleValues[key]; },
    },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null; },
    setAttribute(name, value) { attrs[name] = String(value); },
    removeAttribute(name) { delete attrs[name]; },
    querySelector() { return null; },
    get classList() {
      const names = () => pill.className.split(/\s+/).filter(Boolean);
      return {
        contains: (name) => names().includes(name),
        add(name) { if (!names().includes(name)) pill.className = names().concat(name).join(' '); },
        remove(name) { pill.className = names().filter((item) => item !== name).join(' '); },
        toggle(name, on) { if (on) this.add(name); else this.remove(name); },
      };
    },
  };
  Object.defineProperty(pill, 'innerHTML', {
    get() { return pill._html || ''; },
    set(value) { htmlWrites += 1; pill._html = String(value); },
  });
  pill.htmlWrites = () => htmlWrites;
  pill.attrs = attrs;
  return pill;
}

const sourcePill = makePill('tg-source', 'source item');
const foreignPill = makePill('tg-foreign', 'tag 警告');
const matchedPill = makePill('tg-matched', 'source item');
const allPills = [sourcePill, foreignPill, matchedPill];
const targetPills = [foreignPill, matchedPill];
const tokensById = new Map([
  ['tg-source', matchedToken],
  ['tg-foreign', foreignToken],
  ['tg-matched', matchedToken],
]);

const document = {
  querySelectorAll(selector) {
    if (selector === '#codePane .tag-pill[data-tag-id]') return allPills;
    if (selector === '#codePane .b-target-line .tag-pill[data-tag-id]') return targetPills;
    return [];
  },
};
const tagProjection = context.SerapiTagProjection.create({
  document,
  resolveToken: (id) => tokensById.get(id) || null,
  ruleFor: () => ({ kind: 'normal' }),
  displayLabel: (run) => String(run.label || 'tag'),
  pillClass: () => 'tag-default',
  iconSrc: () => '',
  esc: (value) => String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
});

let qaIssues = [];
let renderCalls = 0;
const segments = [{ key: 'row-10', no: 10, _detailLoaded: true }];
context.serapiHost = {
  lintEngine: async (payload) => ({ ok: true, result: lint.analyze(payload) }),
  sidecar: {
    call: async (name) => {
      if (name === 'qa.config') return { ok: true, result: { rules: { tags: true }, options: {} } };
      return { ok: true, result: {} };
    },
  },
};
const qa = context.SerapiQaIntelligence.create({
  window: context,
  document,
  state: { current: 0 },
  TagCore,
  getSegments: () => segments,
  selectQaIssues: () => qaIssues,
  setQaIssues: (value) => { qaIssues = value; },
  getHits: () => [],
  isHitsPending: () => false,
  getTagProfileUi: () => ({ getTagProfileSettings: () => ({}) }),
  getWorkspaceSource: () => 'engine-listRows',
  getCurrentDocumentUrl: () => 'https://example.test/doc',
  sourceTokensFromRuns: () => [matchedRaw, text('ABC')],
  buildTargetTokensFromDom: () => [foreignRaw, text('ABC'), matchedRaw],
  isProjectNewlineToken: () => false,
  renderQA: () => {
    renderCalls += 1;
    tagProjection.applyQaIssues(qaIssues);
  },
  toast: () => {},
  loadSegmentDetail: () => {},
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  qa.scheduleLiveQaLint(segments[0], 0);
  await wait(40);
  assert.strictEqual(renderCalls, 1, 'the lint result reaches renderQA once');
  assert.strictEqual(qaIssues.length, 1, JSON.stringify(qaIssues));
  const warning = qaIssues[0];
  assert.strictEqual(warning.ruleKey, 'tags');
  assert.ok(warning.msg.includes('原文不存在'), warning.msg);
  assert.strictEqual(warning.tagForeign, true, 'the lint foreign flag survives QA mapping');
  assert.strictEqual(warning.tagCanonical, foreignToken.canonicalKey,
    'the QA warning carries the canonical identity of the foreign target Tag');
  assert.ok(foreignPill.classList.contains('tag-foreign'),
    'the foreign target pill gets a visible warning class');
  assert.strictEqual(foreignPill.attrs['data-tag-warning'], 'foreign');
  assert.ok(foreignPill.attrs.title.includes('原文不存在'), foreignPill.attrs.title);
  assert.ok(foreignPill.attrs.title.includes('tag 警告'), 'the explanation names the offending Tag');
  assert.ok(foreignPill.attrs['aria-label'].includes('原文不存在'),
    'the warning is exposed to assistive tech, not color alone');
  assert.ok(foreignPill.innerHTML.includes('tag 警告'), 'the Tag content is still rendered');
  assert.strictEqual(foreignPill.attrs['data-tag-id'], 'tg-foreign',
    'warning styling never mutates registry identity');
  assert.ok(!matchedPill.classList.contains('tag-foreign'),
    'a target Tag present in the source stays normal');
  assert.ok(!sourcePill.classList.contains('tag-foreign'),
    'source Tags never receive target warnings');
  assert.ok(!sourcePill.attrs['data-tag-warning'] && !matchedPill.attrs['data-tag-warning']);

  // A style-rule projection rebuilds classes/HTML but must retain the warning.
  tagProjection.refresh();
  assert.ok(foreignPill.classList.contains('tag-foreign'), 'rule projection keeps the warning class');
  assert.ok(foreignPill.attrs.title.includes('原文不存在'), 'rule projection keeps the explanation');

  // Identical QA results do not rebuild pill HTML; QA fires this repeatedly.
  const writesBefore = allPills.map((pill) => pill.htmlWrites());
  tagProjection.applyQaIssues(qaIssues);
  assert.deepStrictEqual(allPills.map((pill) => pill.htmlWrites()), writesBefore,
    'a repeated identical QA result is a no-op for pill DOM');

  // Only the explicit foreign flag may warn; a mere extra copy of a Tag kind
  // present in the source is a count mismatch, not this inline foreign hint.
  tagProjection.applyQaIssues([{
    ruleKey: 'tags', side: 'target', group: 'tags-extra', tagForeign: false,
    tagCanonical: foreignToken.canonicalKey, msg: '多出 tag',
  }]);
  assert.ok(!foreignPill.classList.contains('tag-foreign'), 'non-foreign extra count is not marked');
  assert.ok(!foreignPill.attrs['data-tag-warning']);
  assert.strictEqual(foreignPill.attrs.title, 'tag 警告', 'clearing the warning restores the plain title');
  assert.ok(!('aria-label' in foreignPill.attrs), 'clearing removes the temporary warning aria-label');

  // Re-applying and then clearing (e.g. lint disabled, ignored, segment switch)
  // are reversible and leave unrelated pills alone.
  tagProjection.applyQaIssues(qaIssues);
  assert.ok(foreignPill.classList.contains('tag-foreign'));
  tagProjection.applyQaIssues([]);
  assert.ok(!foreignPill.classList.contains('tag-foreign'));
  assert.ok(!matchingAttr(foreignPill, 'data-tag-warning'));
  assert.ok(!matchingAttr(sourcePill, 'data-tag-warning'));
  assert.ok(!matchingAttr(matchedPill, 'data-tag-warning'));
  console.log('FOREIGN_TAG_HINT_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

function matchingAttr(pill, name) {
  return Object.prototype.hasOwnProperty.call(pill.attrs, name);
}
