// Tag rules editor: render/save/reset keep the existing schema and storage key.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-rules-editor.js'), 'utf8'), context);

const overlay = { hidden: true };
const fields = {
  '#ruleNewline': { value: '' }, '#rulePlaceholder': { value: '' }, '#ruleHidden': { value: '' },
  '#ruleColor': { value: '', style: {} }, '#ruleBold': { value: '' }, '#ruleItalic': { value: '' }, '#ruleUnderline': { value: '' },
  '#ruleKind': { value: 'newlineTags' }, '#tagRuleList': { innerHTML: '' }, '#tagRulesOverlay': overlay,
  '#ruleSuggest': null, '#rulePattern': { value: '', focus() {} }, '#ruleClose': { value: '' },
  '#ruleColorValue': { value: '#e11d48', style: {} }, '#ruleWildcard': { checked: false },
};
const document = {
  querySelector: (sel) => fields[sel] || null,
  querySelectorAll: () => [],
};
const rules = { newlineTags: ['mq:ch'], placeholderTags: [], hiddenTags: [], colorTags: [], boldTags: [], italicTags: [], underlineTags: [] };
const storage = { data: {}, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
const calls = [];
const api = context.window.SerapiTagRulesEditor.create({
  document,
  storage,
  esc: (s) => String(s),
  getTagRules: () => rules,
  setTagRules: (value) => { Object.keys(rules).forEach((k) => delete rules[k]); Object.assign(rules, value); calls.push('set'); },
  defaultTagRules: () => ({ newlineTags: ['mq:ch', '\\n'], placeholderTags: [], hiddenTags: [], colorTags: [], boldTags: [], italicTags: [], underlineTags: [] }),
  tagRulesKey: 'serapi:tagRules',
  getSegments: () => [{ no: 1 }],
  getState: () => ({ current: 0 }),
  renderEditor: () => calls.push('render'),
  refreshTagRuleProjection: () => calls.push('projection'),
  tagRuleStructureSignature: () => JSON.stringify(rules.newlineTags),
  persistenceCore: { serializeTagRules: (value) => JSON.stringify(value) },
  toast: (msg) => calls.push(msg),
});
api.open();
assert.strictEqual(overlay.hidden, false);
fields['#ruleNewline'].value = 'mq:ch\nmq:ph';
api.save();
assert.strictEqual(JSON.stringify(rules.newlineTags), JSON.stringify(['mq:ch', 'mq:ph']));
assert.ok(storage.data['serapi:tagRules']);
assert.ok(calls.includes('render'));
assert.strictEqual(overlay.hidden, true);
api.reset();
assert.deepStrictEqual(rules.newlineTags, ['mq:ch', '\\n']);
assert.ok(!storage.data['serapi:tagRules']);
calls.length = 0;
fields['#ruleKind'].value = 'colorTags';
fields['#rulePattern'].value = 'mq:rxt';
fields['#ruleColorValue'].value = '#123456';
api.add();
assert.strictEqual(rules.colorTags[0].pattern, 'mq:rxt', 'builder reads the Tag pattern');
assert.strictEqual(rules.colorTags[0].color, '#123456', 'builder reads its own color input, not the advanced textarea');
api.save();
assert.deepStrictEqual(calls.filter((call) => call === 'render'), [],
  'pure style rules do not rebuild the editor');
assert.strictEqual(calls.filter((call) => call === 'projection').length, 1,
  'pure style rules refresh the local pill projection once');
const html = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'index.html'), 'utf8');
assert.ok(html.includes('id="ruleColorValue" type="color"'), 'color picker has its own id');
assert.ok(html.includes('id="ruleColor" rows="4"'), 'advanced color rule textarea keeps the schema field id');
console.log('TAG_RULES_EDITOR_TEST: PASS');
