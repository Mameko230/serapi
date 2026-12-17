// Font settings extraction: script-run split, language fallback and CSS tokens.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set, RegExp };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'font-settings.js'), 'utf8'), context);

const style = new Map();
const document = {
  documentElement: { style: { setProperty: (key, value) => style.set(key, value), removeProperty: (key) => style.delete(key) } },
  querySelector: () => null,
  querySelectorAll: () => [],
};
const storage = {
  data: { 'serapi:fontSettings': JSON.stringify({ ui: 'Microsoft YaHei UI', latin: 'Segoe UI', byLang: { ja: 'Meiryo' } }) },
  getItem(k) { return this.data[k] === undefined ? null : this.data[k]; },
  setItem(k, v) { this.data[k] = String(v); },
};
const api = context.window.SerapiFontSettings.create({
  document,
  storage,
  getProjectInfo: () => ({ sourceLang: 'ja-JP', targetLang: 'zh-CN' }),
  esc: (s) => String(s),
});
assert.strictEqual(api.fontScriptFallback('source'), 'cjk');
assert.strictEqual(api.fontScriptFallback('target'), 'cjk');
const runs = api.splitScriptRuns('日本語ABC', 'cjk');
assert.ok(runs.some((run) => run.script === 'cjk') && runs.some((run) => run.script === 'latin'));
// E309: fullwidth Latin letters/digits are Latin script, not part of the CJK
// halfwidth/fullwidth forms block. CJK punctuation and halfwidth katakana keep
// their existing CJK classification.
const fullwidthText = String.fromCodePoint(0xff30, 0xff33, 0xff11, 0xff12, 0xff13);
const fullwidthRuns = api.splitScriptRuns(fullwidthText, 'cjk');
assert.deepStrictEqual(Array.from(fullwidthRuns, (run) => run.script), ['latin']);
assert.strictEqual(fullwidthRuns[0].text, fullwidthText);
const fullwidthMixed = api.splitScriptRuns('中文' + String.fromCodePoint(0xff21, 0xff22), 'cjk');
assert.ok(fullwidthMixed.some((run) => run.script === 'latin' && run.text === String.fromCodePoint(0xff21, 0xff22)),
  'fullwidth Latin letters must form a Latin run next to CJK text');
assert.ok(fullwidthMixed.some((run) => run.script === 'cjk' && run.text === '中文'));
const halfwidthKana = api.splitScriptRuns(String.fromCodePoint(0xff71, 0xff72, 0xff73), 'latin');
assert.deepStrictEqual(Array.from(halfwidthKana, (run) => run.script), ['cjk']);
const fullwidthPunct = api.splitScriptRuns(String.fromCodePoint(0xff21, 0xff0e, 0xff22), 'cjk');
assert.deepStrictEqual(Array.from(fullwidthPunct, (run) => run.script), ['latin', 'cjk', 'latin']);
api.read();
api.apply();
assert.ok(style.has('--font-ui'));
assert.ok(style.has('--font-src'));
assert.ok(style.has('--font-tgt'));
assert.ok(style.has('--font-latin'));
console.log('FONT_SETTINGS_TEST: PASS');
