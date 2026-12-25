// Personal asset model: local storage, lookup, import normalization, export.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'assets-core.js'), 'utf8'), context);
const storage = {
  data: {},
  getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
  setItem(key, value) { this.data[key] = String(value); },
};
const core = context.window.SerapiAssetsCore.create({ storage, key: 'serapi:personal' });

assert.deepStrictEqual(core.entries(), []);
assert.strictEqual(core.save({ term: 'alpha', translation: 'A' }), true);
assert.strictEqual(core.save({ term: 'alpha', translation: 'A2', note: 'n' }), true);
assert.strictEqual(core.entries().length, 1);
assert.strictEqual(core.entries()[0].translations[0].text, 'A2');
assert.strictEqual(JSON.stringify(core.lookup('alpha')), JSON.stringify({ word: 'alpha', name: '个人词库（本机）', entry: 'A2' }));
assert.strictEqual(core.lookup('missing'), null);
assert.strictEqual(core.sanitize().length, 1);
assert.strictEqual(core.update('alpha', { translation: 'A3', note: 'n3' }), true);
assert.strictEqual(core.entries()[0].translations[0].text, 'A3');
assert.strictEqual(core.update('missing', { translation: 'x' }), false);
const merged = core.mergeImported([
  { term: 'beta', translations: [{ text: 'B' }] },
  { term: 'alpha', translations: [{ text: 'AX' }] },
]);
assert.ok(Array.isArray(merged));
assert.strictEqual(merged.length, 2);
assert.ok(merged.find((entry) => entry.term === 'alpha').translations.some((tr) => tr.text === 'AX'));
assert.strictEqual(core.remove('beta').length, 1);
assert.deepStrictEqual(core.entries().map((entry) => entry.term), ['alpha']);

const payload = core.exportPayload();
assert.strictEqual(payload.format, 'serapi-personal-assets');
assert.strictEqual(payload.entries.length, 1);
assert.strictEqual(payload.entries[0].term, 'alpha');

const imported = core.normalizeImported({
  entries: [
    { term: 'beta', translations: [{ text: 'B' }] },
    { term: 'beta', translations: [{ text: 'B2' }] },
    { term: '', translations: [{ text: 'ignored' }] },
  ],
});
assert.strictEqual(imported.length, 1);
assert.strictEqual(imported[0].term, 'beta');
assert.throws(() => core.normalizeImported({ nope: true }), /个人资产 JSON/);

(async () => {
  // E396: one-time legacy sidecar merge. The workspace copy is authoritative
  // for saved fields/status; legacy-only entries and translations are kept,
  // then the merged library is mirrored back through replace.
  const migrationStorage = {
    data: {},
    getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  const migrated = context.window.SerapiAssetsCore.create({ storage: migrationStorage, key: 'serapi:personal' });
  migrated.save({
    term: 'annual', translation: '岁时节俗', reading: 'ねんちゅうぎょうじ',
    tags: '文化', status: '已验证', example: '例',
  });
  migrated.save({ term: 'local', translation: '本机词条', status: '已验证' });
  const calls = [];
  const legacyEntries = [
    { term: 'annual', reading: 'ねんちゅうぎょうじ', tags: '旧标签', status: '验证中', example: '',
      translations: [{ text: '岁时节俗', note: '' }, { text: '旧译法', note: '旧备注' }] },
    { term: 'legacy-only', reading: '', tags: '', status: '验证中', example: '旧例句',
      translations: [{ text: '旧词条', note: '旧注' }] },
  ];
  const host = {
    sidecar: {
      call: async (name, params) => {
        calls.push([name, params]);
        if (name === 'dictionary.personal.export') return { ok: true, result: { ok: true, entries: legacyEntries } };
        if (name === 'dictionary.personal.replace') return { ok: true, result: { ok: true, count: params.entries.length } };
        return { ok: false };
      },
    },
  };
  assert.strictEqual(await migrated.ensureLegacyMerged(host), true, 'legacy migration runs once');
  assert.deepStrictEqual(calls.map((call) => call[0]), ['dictionary.personal.export', 'dictionary.personal.replace'],
    'migration exports legacy entries then mirrors the merged workspace library');
  const after = migrated.entries();
  assert.strictEqual(after.length, 3, 'legacy-only entries are merged without duplicating matching terms');
  const annual = after.find((entry) => entry.term === 'annual');
  assert.strictEqual(annual.status, '已验证', 'the user saved status wins over the stale sidecar status');
  assert.ok(annual.translations.some((tr) => tr.text === '旧译法'), 'legacy translations are preserved');
  const legacyOnly = after.find((entry) => entry.term === 'legacy-only');
  assert.ok(legacyOnly && legacyOnly.translations[0].text === '旧词条', 'legacy-only entries remain available');
  assert.ok(calls[1][1].entries.some((entry) => entry.term === 'legacy-only'),
    'the mirror payload contains the merged library');
  assert.strictEqual(calls[1][1].entries.find((entry) => entry.term === 'annual').status, '已验证',
    'the mirror payload carries the saved status');
  assert.strictEqual(migrationStorage.getItem('serapi:personal:legacyMerged'), '1',
    'the migration marker is persisted');
  const callsBeforeSecond = calls.length;
  assert.strictEqual(await migrated.ensureLegacyMerged(host), false, 'later lookups do not re-import stale sidecar entries');
  assert.strictEqual(calls.length, callsBeforeSecond, 'the migration marker short-circuits the sidecar calls');

  assert.strictEqual(await migrated.syncHost(null), false, 'sync without a host is a no-op');
  assert.strictEqual(await migrated.syncHost(host), true, 'explicit sync mirrors the current library');
  assert.strictEqual(calls[calls.length - 1][0], 'dictionary.personal.replace');

  const failingStorage = {
    data: {},
    getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  const failing = context.window.SerapiAssetsCore.create({ storage: failingStorage, key: 'serapi:personal' });
  const failingHost = { sidecar: { call: async () => { throw new Error('synthetic sidecar down'); } } };
  assert.strictEqual(await failing.ensureLegacyMerged(failingHost), false, 'a failing export does not merge anything');
  assert.strictEqual(failingStorage.getItem('serapi:personal:legacyMerged'), null,
    'a failed migration does not set the marker so it can retry later');
  console.log('ASSETS_CORE_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
