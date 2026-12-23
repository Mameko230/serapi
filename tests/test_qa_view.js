// QA unified list: one count source, no confidence bucket, rule cards.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nextQuery = () => null;
const context = { window: {}, console, JSON, Array, String, Object, Number, Map, Set, document: { querySelector: () => null } };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'qa-view.js'), 'utf8'), context);

const els = {
  '#qaCount': { textContent: '' },
  '#qaSeverity': { textContent: '', innerHTML: '' },
  '#qaList': { innerHTML: '' },
  '#railQualityCount': { textContent: '' },
};
context.document.querySelector = (selector) => els[selector] || null;
let qaIssues = [];
let quoteIssues = [];
const Q = context.window.SerapiQaView.create({
  document: { querySelector() { return null; } },
  $(selector) { return els[selector] || { textContent: '', innerHTML: '' }; },
  $$() { return []; },
  state: { current: 0 },
  esc: (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  getSegments: () => [{ no: 9, tgtLines: [] }],
  selectQaIssues: () => qaIssues,
  getQuoteIssues: () => quoteIssues,
  setQuoteIssues(v) { quoteIssues = v; },
  quoteIssuesFromLines: () => quoteIssues,
  activeRuleCount: () => 1,
  focusQA() {}, findQuoteOtherSide() {}, openQaSettings() {}, ignoreQaRule() {},
});

const row = Q.rowHtml({ severity: 'error', line: 2, rule: 'tags', msg: 'bad <tag>', quoteFind: 1 }, 0);
assert.ok(row.includes('qa-item error'));
assert.ok(row.includes('qa-line">第 3 行'), 'line number moves before the reason');
assert.ok(row.includes('bad &lt;tag&gt;'));
assert.ok(row.includes('data-quote-find="0"'));
assert.ok(!row.includes('qa-ignore'), 'row has no repeated per-item ignore control');
assert.ok(!Q.rowHtml({ severity: 'warn', line: 0, rule: 'x', msg: 'm' }, 0).includes('qa-quote-find'));

const issues = [
  { severity: 'warn', rule: '术语', ruleKey: 'terms', line: 4, msg: '术语未采用：奖励 → 报酬', confidence: 'medium' },
  { severity: 'error', rule: '数字', ruleKey: 'digits', line: 2, msg: '原文数字 “0010” 在译文中缺少 1 处', confidence: 'high' },
  { severity: 'error', rule: 'Tag', ruleKey: 'tags', line: 0, msg: '缺少 tag <sprite=2>', confidence: 'high' },
  { severity: 'error', rule: '数字', ruleKey: 'digits', line: 3, msg: '译文多出数字 “2” 1 处', confidence: 'high' },
  { severity: 'warn', rule: '术语', ruleKey: 'terms', line: 1, msg: '术语未采用：exp → 经验', confidence: 'medium' },
];
const entries = issues.map((q, idx) => ({ q, idx }));
const cards = Q.groupEntries(entries, issues.length);
assert.ok(!cards.includes('待确认') && !cards.includes('confidence'), 'confidence is not an UI bucket');
assert.strictEqual((cards.match(/qa-group-card/g) || []).length, 3, 'one card per rule, including single/multiple groups');
assert.ok(cards.indexOf('qa-group-card error" data-qa-group="digits"') < cards.indexOf('qa-group-card warn" data-qa-group="terms"'),
  'errors are ordered before reminders');
assert.ok(cards.includes('qa-group-title">数字') && cards.includes('qa-group-count">2 处'));
assert.strictEqual((cards.match(/data-qa-group-ignore=/g) || []).length, 3, 'one ignore control per lint rule group');
assert.strictEqual((cards.match(/data-qa-ignore=/g) || []).length, 0, 'no per-row ignore buttons');
assert.ok(!/qa-item[^>]*>.*?(数字|术语|Tag)/.test(cards), 'child rows do not repeat rule labels');
assert.ok(cards.includes('第 3 行') && cards.includes('第 4 行') && cards.includes('缺少 tag &lt;sprite=2&gt;'));

// Render: badge, header, and list all derive from the same flat issue array.
qaIssues = issues;
Q.render();
assert.strictEqual(els['#qaCount'].textContent, '5', 'tab badge counts every visible lint issue');
assert.strictEqual(els['#railQualityCount'].textContent, '5');
assert.ok(els['#qaSeverity'].innerHTML.includes('3 错误') && els['#qaSeverity'].innerHTML.includes('2 提醒'),
  'summary counts include terms as reminders, not hidden tips');
assert.ok(els['#qaList'].innerHTML.includes('qa-group-card error') && els['#qaList'].innerHTML.includes('qa-group-card warn'));
assert.ok(!els['#qaList'].innerHTML.includes('qa-tips') && !els['#qaList'].innerHTML.includes('待确认'));

// Quote-only warnings participate in the same count/group, but offer no rule ignore.
quoteIssues = [{ severity: 'warn', rule: '引号', line: 0, msg: '段末有开引号', quoteFind: false }];
qaIssues = issues.slice(0, 1);
Q.render();
assert.strictEqual(els['#qaCount'].textContent, '2', 'quote issues count in the same badge');
assert.ok(els['#qaList'].innerHTML.includes('data-qa-group="引号"'));
assert.ok(!/qa-group-card warn" data-qa-group="引号"[\s\S]*?data-qa-group-ignore/.test(els['#qaList'].innerHTML));

qaIssues = [];
quoteIssues = [];
Q.render();
assert.strictEqual(els['#qaCount'].textContent, '0');
assert.ok(els['#qaSeverity'].textContent.includes('无问题'));
console.log('QA_VIEW_TEST: PASS');
