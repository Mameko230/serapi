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
let lastOptions = null;
let progressBound = false;
const toasts = [];
const host = {
  checkUpdate: async (options) => {
    checked += 1;
    lastOptions = options;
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
const scheduled = [];
const context = {
  window: {}, console,
  setTimeout: (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; },
  clearTimeout() {},
  Date, JSON, Array, String, Object, Number, Math, RegExp,
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'update-center.js'), 'utf8'), context);
const api = context.window.SerapiUpdateCenter.create({
  document: { querySelector: (sel) => elements[sel] || null },
  window: { serapiHost: host, addEventListener() {} },
  storage,
  toast: (message) => toasts.push(String(message)),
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
  assert.strictEqual(lastOptions.force, false, 'automatic checks use the cached-capable path (force:false)');
  const skipped = api.skipCurrent();
  assert.strictEqual(skipped, '1.1.0');
  assert.strictEqual(storage.getItem('serapi:updateSkipped'), '1.1.0');
  assert.match(elements['#updateState'].textContent, /跳过/);
  await api.run(false);
  assert.match(elements['#updateState'].textContent, /跳过/);

  // Manual "check now" forces a fresh network check.
  await api.run(true);
  assert.strictEqual(lastOptions.force, true, 'manual checks force a fresh network check');
  assert.match(elements['#updateState'].textContent, /发现新版本 1\.1\.0/);

  // A rate-limited check shows when GitHub will allow checks again.
  const retryAt = new Date(2026, 0, 1, 4, 5, 0).getTime();
  host.checkUpdate = async () => ({ ok: false, code: 'rate-limited', retryAt });
  await api.run(false);
  const when = new Date(retryAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  assert.match(when, /\d{2}:\d{2}/);
  assert.strictEqual(elements['#updateState'].textContent,
    '检查失败：GitHub 接口限流，' + when + ' 后恢复',
    'rate-limit reset time from the host is shown to the user');
  host.checkUpdate = async () => ({ ok: false, code: 'rate-limited', retryAt: 0 });
  await api.run(false);
  assert.strictEqual(elements['#updateState'].textContent, '检查失败：GitHub 接口限流',
    'rate limiting without a reset time still reports the cause');
  host.checkUpdate = async () => ({ ok: false, status: 503 });
  await api.run(false);
  assert.strictEqual(elements['#updateState'].textContent, '检查失败：HTTP 503',
    'plain HTTP failures show the status code');
  assert.deepStrictEqual(toasts, [], 'automatic update-check failures update settings state without a bottom toast');

  // Launch auto-check: one delayed (2.5 s) unforced check, not a synchronous one.
  host.checkUpdate = async (options) => {
    checked += 1;
    lastOptions = options;
    return { ok: true, newer: false, current: '1.0.0', latest: '1.0.0', notes: '' };
  };
  const beforeAuto = checked;
  api.maybeAuto();
  assert.strictEqual(scheduled.length, 1, 'one auto-check timer is scheduled on launch');
  assert.strictEqual(scheduled[0].ms, 2500, 'the launch check is deferred so it cannot slow startup');
  assert.strictEqual(checked, beforeAuto, 'the launch check does not run synchronously');
  scheduled[0].fn();
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.strictEqual(checked, beforeAuto + 1, 'the launch timer runs one automatic check');
  assert.strictEqual(lastOptions.force, false, 'the launch auto-check is not forced');
  assert.match(elements['#updateState'].textContent, /已是最新版本/);
  assert.deepStrictEqual(toasts, [], 'an automatic up-to-date result must not toast the current version');
  console.log('UPDATE_CENTER_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
