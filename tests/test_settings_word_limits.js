// Word-limit settings: read/fill/preview and project save wiring.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, setTimeout, clearTimeout };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'settings-word-limits.js'), 'utf8'), context);

function input(value) { return { value: String(value), checked: false }; }
const els = {
  '#settingsLineLimit': input('20'), '#settingsRowLimit': input('80'), '#settingsMaxLines': input('2'),
  '#settingsLimitPreview': { textContent: '' }, '#wordLimitSaveState': { textContent: '', classList: { add() {} } },
};
function button(mode) { return { dataset: { compareMode: mode }, classList: { values: new Set(), toggle(name, on) { if (on) this.values.add(name); else this.values.delete(name); } } }; }
const buttons = [button('off'), button('lines'), button('maxline')];
buttons[0].classList.values.add('active');
const document = {
  querySelector(sel) { return els[sel] || null; },
  querySelectorAll(sel) {
    if (sel === '#settingsCompareMode button') return buttons;
    if (sel === '#settingsCompareMode .active') return buttons.filter((b) => b.classList.values.has('active'));
    return [];
  },
};
const profile = { settings: {} };
const calls = [];
const deps = {
  document,
  storage: { getItem: () => null, setItem: () => {} },
  currentProjectProfile: () => profile,
  tagProfile: { saveProjectProfile: (storage, value) => calls.push(['saveProfile', value]) },
  refreshTagProfile: async () => calls.push(['refresh']),
  fillProjectQaForm: (value) => calls.push(['fillQa', value]),
  getSegments: () => [{ no: 1 }],
  getState: () => ({ current: 0 }),
  loadSegmentDetail: async () => calls.push(['detail']),
  limitNumber: (value) => Number(value) || 0,
  getProfileSettings: () => ({}),
};
const api = context.window.SerapiSettingsWordLimits.create(deps);
assert.strictEqual(api.read().lineLimit, 20);
assert.strictEqual(api.read().compareSourceLines, false);
api.fill({ lineLimit: 10, rowLimit: 50, maxLines: 1, compareSourceLines: true });
assert.strictEqual(els['#settingsLineLimit'].value, 10);
assert.ok(buttons[1].classList.values.has('active'));
api.preview();
assert.match(els['#settingsLimitPreview'].textContent, /10/);

const done = api.save().then(() => {
  assert.strictEqual(profile.settings.lineLimit, 10);
  assert.ok(calls.some((c) => c[0] === 'saveProfile'));
  assert.ok(calls.some((c) => c[0] === 'refresh'));
  assert.ok(calls.some((c) => c[0] === 'detail'));
  console.log('SETTINGS_WORD_LIMITS_TEST: PASS');
});
done.catch((err) => { console.error(err); process.exitCode = 1; });
