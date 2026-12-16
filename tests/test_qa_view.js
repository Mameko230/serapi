// QA item markup is pure enough to test without a browser.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-view.js'), 'utf8'), context);
const Q = context.window.SerapiQaView.create({
  document: { querySelector() { return null; } },
  $() { return { textContent: '', innerHTML: '' }; },
  $$() { return []; },
  state: { current: 0 },
  esc: (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  getSegments: () => [],
  selectQaIssues: () => [],
  getQuoteIssues: () => [],
  setQuoteIssues() {},
  quoteIssuesFromLines: () => [],
  activeRuleCount: () => 1,
  focusQA() {}, findQuoteOtherSide() {}, openQaSettings() {},
});
const html = Q.itemHtml({ severity: 'error', line: 2, rule: 'tags', msg: 'bad <tag>', quoteFind: 1 }, 0);
assert.ok(html.includes('qa-item error'));
assert.ok(html.includes('qa-line">3'));
assert.ok(html.includes('bad &lt;tag&gt;'));
assert.ok(html.includes('data-quote-find="0"'));
assert.ok(!Q.itemHtml({ severity: 'warn', line: 0, rule: 'x', msg: 'm' }, 0).includes('qa-quote-find'));
assert.ok(Q.itemHtml({ severity: 'error', line: 0, rule: 'digits', msg: 'm' }, 4, true)
  .includes('data-qa-ignore="4"'), 'QA issue can offer the local ignore-this-rule action');
assert.ok(!Q.itemHtml({ severity: 'error', line: 0, rule: 'digits', msg: 'm' }, 4).includes('data-qa-ignore'),
  'quote-only items do not show the lint-rule ignore action');
console.log('QA_VIEW_TEST: PASS');
