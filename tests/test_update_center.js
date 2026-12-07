// Update center extraction: state, check results, skip and progress wiring.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const elements = {
  '#updateState': { textContent: '' },
  '#homeUpdateState': { textContent: '' },
};
let checked = 0;
let progressBound = false;
const host = {
  checkUpdate: async () => {
    checked += 1;
    return { ok: true, newer: true, current: '1.0.0', latest: '1.1.0', notes: '', url: 'https://example.test', installer: null };
  },
  onUpdateProgress: () => { progressBound = true; },
};
const storage = {
  data: {},
  getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
  setItem(key, value) { this.data[key] = String(value); },
  removeItem(key) { delete this.data[key]; },
};
const context = { window: {}, console, setTimeout, clearTimeout, Date, JSON, Array, String, Object, Number, Math, RegExp };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'update-center.js'), 'utf8'), context);
const api = context.window.SerapiUpdateCenter.create({
  document: { querySelector: (sel) => elements[sel] || null },
  window: { serapiHost: host, addEventListener() {} },
  storage,
  toast: () => {},
  i18nText: (key, params, fallback) => fallback || key,
});

api.setState('hello');
assert.strictEqual(elements['#updateState'].textContent, 'hello');
assert.strictEqual(elements['#homeUpdateState'].textContent, 'hello');
api.init();
assert.strictEqual(progressBound, true);

return (async () => {
  await api.run(false);
  assert.strictEqual(api.getLast().newer, true);
  assert.match(elements['#updateState'].textContent, /1\.1\.0/);
  const skipped = api.skipCurrent();
  assert.strictEqual(skipped, '1.1.0');
  assert.strictEqual(storage.getItem('serapi:updateSkipped'), '1.1.0');
  assert.match(elements['#updateState'].textContent, /跳过/);
  await api.run(false);
  assert.match(elements['#updateState'].textContent, /跳过/);
  console.log('UPDATE_CENTER_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
