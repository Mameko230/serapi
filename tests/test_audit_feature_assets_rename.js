// Feature audit: renaming a personal entry onto another existing term must
// fail explicitly without mutating the library, and the edit dialog must not
// fall back to save() (which would merge into the colliding entry or create a
// duplicate primary key). Normal renames and legacy-only upserts still work.
// synthetic: true — synthetic terms and in-memory storage only.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const WORKSPACE = path.join(__dirname, '..', 'electron', 'workspace');

function makeStorage() {
  const data = {};
  return {
    data,
    writes: 0,
    failWrites: false,
    getItem(key) { return data[key] === undefined ? null : data[key]; },
    setItem(key, value) {
      if (this.failWrites) throw new Error('synthetic quota exceeded');
      this.writes += 1;
      data[key] = String(value);
    },
  };
}

function loadCore(storage) {
  const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'assets-core.js'), 'utf8'), context);
  return { context, core: context.window.SerapiAssetsCore.create({ storage, key: 'serapi:personal' }) };
}

function termSummary(core) {
  return JSON.parse(JSON.stringify(core.entries().map((entry) => ({
    term: entry.term,
    translations: (entry.translations || []).map((tr) => ({ text: tr.text, note: tr.note || '' })),
  }))));
}

// ---------------------------------------------------------------------------
// A. Real assets-core.js: collision is rejected before any mutation/write.
// ---------------------------------------------------------------------------
{
  const storage = makeStorage();
  const { core } = loadCore(storage);
  assert.strictEqual(core.save({ term: 'alpha', translation: 'A' }), true);
  assert.strictEqual(core.save({ term: 'beta', translation: 'B', note: 'B-note' }), true);
  const beforeRaw = storage.data['serapi:personal'];
  const beforeSummary = termSummary(core);
  const writesBefore = storage.writes;

  assert.strictEqual(core.update('alpha', {
    newTerm: 'beta', translation: 'A2', reading: 'read', tags: 't', status: '已验证', example: 'ex',
  }), false, 'a rename onto an existing term returns the explicit false failure');
  assert.strictEqual(storage.data['serapi:personal'], beforeRaw,
    'the persisted library is byte-identical after a rejected rename');
  assert.deepStrictEqual(termSummary(core), beforeSummary,
    'neither entry was mutated by the rejected rename');
  assert.strictEqual(storage.writes, writesBefore,
    'a rejected rename performs no storage write');
  assert.strictEqual(core.entries().length, 2, 'no duplicate term entry is created');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(core.entries().map((entry) => entry.term))), ['alpha', 'beta']);

  // Only the rename field is present: still rejected and unchanged.
  assert.strictEqual(core.update('alpha', { newTerm: 'beta' }), false);
  assert.deepStrictEqual(termSummary(core), beforeSummary);
  assert.strictEqual(storage.data['serapi:personal'], beforeRaw);

  // The conflict predicate reuses the exact term lookup of the store so the
  // dialog can reject the rename before calling update.
  assert.strictEqual(core.renameConflict('alpha', 'beta'), true,
    'renaming alpha onto the existing beta term is reported as a conflict');
  assert.strictEqual(core.renameConflict('alpha', 'alpha'), false,
    'keeping the same term is not a rename conflict');
  assert.strictEqual(core.renameConflict('alpha', 'gamma'), false,
    'renaming to an unused term is allowed');
  assert.strictEqual(core.renameConflict('legacy-only', 'beta'), true,
    'a legacy-only edit adopting an existing term is also a conflict');

  // Keeping the same term (newTerm === current term) is a normal update.
  assert.strictEqual(core.update('alpha', { newTerm: 'alpha', translation: 'A3', note: 'n3' }), true,
    'a normal same-term edit is not treated as a rename conflict');
  assert.strictEqual(core.entries().find((entry) => entry.term === 'alpha').translations[0].text, 'A3');

  // Normal rename to an unused term keeps working and still updates fields.
  assert.strictEqual(core.update('alpha', {
    newTerm: 'gamma', translation: 'A4', note: 'n4', reading: 'r', tags: 'tag', status: '已验证', example: 'e',
  }), true, 'renaming to an unused term succeeds');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(core.entries().map((entry) => entry.term))), ['gamma', 'beta'],
    'the renamed entry replaces the old term without adding a duplicate');
  const gamma = core.entries().find((entry) => entry.term === 'gamma');
  assert.strictEqual(gamma.translations[0].text, 'A4');
  assert.strictEqual(gamma.reading, 'r');
  assert.strictEqual(gamma.status, '已验证');
  const lookupGamma = core.lookup('gamma');
  assert.ok(lookupGamma && lookupGamma.word === 'gamma' && lookupGamma.name === '个人词库（本机）'
    && lookupGamma.entry === 'A4', 'the renamed entry is found under its new term');
  assert.strictEqual(core.lookup('alpha'), null, 'the old term is gone after a successful rename');

  // Collision lookup follows the existing store rule (exact term match):
  // case variants are distinct terms in this store and do not collide.
  assert.strictEqual(core.renameConflict('gamma', 'BETA'), false,
    'the existing exact-match store lookup treats BETA and beta as distinct terms');
  assert.strictEqual(core.update('gamma', { newTerm: 'BETA', translation: 'A5' }), true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(core.entries().map((entry) => entry.term))), ['BETA', 'beta']);
  assert.strictEqual(core.lookup('BETA').entry, 'A5');
  assert.strictEqual(core.lookup('beta').entry, 'B', 'the other case-variant entry is untouched');
}

// ---------------------------------------------------------------------------
// B. Real asset-capture.js controller + real assets-core.js: the edit dialog
// must keep the conflict explicit and must not fall back to save() or claim
// success / close the dialog.
// ---------------------------------------------------------------------------
function makeCaptureHarness(storage) {
  const { context, core } = loadCore(storage);
  const overlay = { hidden: true };
  const heading = { textContent: '' };
  function field() { return { value: '', focus() {}, select() {} }; }
  const fields = {
    '#assetTerm': field(), '#assetReading': field(), '#assetNote': field(), '#assetTags': field(),
    '#assetStatus': field(), '#assetExample': field(), '#assetTranslation': field(),
  };
  const document = {
    activeElement: null,
    querySelector(sel) {
      if (sel === '#assetCaptureOverlay') return overlay;
      if (sel === '#assetCaptureOverlay h2') return heading;
      return fields[sel] || null;
    },
  };
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'asset-capture.js'), 'utf8'), context);
  const calls = { toasts: [], refresh: 0, sync: 0, dictionaryRefresh: 0 };
  const api = context.window.SerapiAssetCapture.create({
    document,
    window: { getSelection: () => ({ toString: () => '', isCollapsed: true }), serapiHost: null },
    getSegments: () => [{ src: 'source', tgt: 'target' }],
    getState: () => ({ current: 0 }),
    currentLookupWord: () => 'word',
    getAssetsCore: () => core,
    toast: (message) => calls.toasts.push(String(message)),
    refreshAssetsPanel: () => { calls.refresh += 1; },
    syncPersonalLibrary: () => { calls.sync += 1; return Promise.resolve(true); },
    refreshDictionary: () => { calls.dictionaryRefresh += 1; },
  });
  return { context, core, api, fields, overlay, calls };
}

(async () => {
  {
    const storage = makeStorage();
    const h = makeCaptureHarness(storage);
    h.core.save({ term: 'alpha', translation: 'A' });
    h.core.save({ term: 'beta', translation: 'B' });
    const beforeRaw = storage.data['serapi:personal'];
    const beforeSummary = termSummary(h.core);
    const entry = h.core.entries().find((item) => item.term === 'alpha');

    h.api.open(entry);
    assert.strictEqual(h.overlay.hidden, false, 'the edit dialog opened');
    h.fields['#assetTerm'].value = 'beta';
    h.fields['#assetTranslation'].value = 'A2';
    await h.api.save();

    assert.strictEqual(storage.data['serapi:personal'], beforeRaw,
      'the capture edit path leaves storage byte-identical on a rename collision');
    assert.deepStrictEqual(termSummary(h.core), beforeSummary,
      'the capture edit path mutates no personal entry on a rename collision');
    assert.strictEqual(h.overlay.hidden, false, 'the dialog stays open on a conflict so the name can be corrected');
    assert.ok(h.calls.toasts.some((message) => message.includes('已存在同名词条') && message.includes('未做修改')),
      'a conflict toast is shown: ' + JSON.stringify(h.calls.toasts));
    assert.ok(!h.calls.toasts.includes('个人词条已更新'),
      'a rejected rename must not report success');
    assert.strictEqual(h.calls.refresh + h.calls.sync + h.calls.dictionaryRefresh, 0,
      'a rejected rename performs no panel refresh, sidecar mirror or dictionary refresh');

    // Correcting the name to an unused term succeeds through the same dialog.
    h.fields['#assetTerm'].value = 'gamma';
    await h.api.save();
    assert.strictEqual(h.overlay.hidden, true, 'a successful rename closes the dialog');
    assert.ok(h.calls.toasts.includes('个人词条已更新'), 'a successful rename reports success');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(h.core.entries().map((item) => item.term))), ['gamma', 'beta',
    ], 'the successful rename replaces the old term with the new one');
    assert.strictEqual(h.core.lookup('gamma').entry, 'A2');
    assert.strictEqual(h.core.lookup('beta').entry, 'B', 'the other existing entry is untouched');
    assert.strictEqual(h.calls.refresh, 1);
    assert.strictEqual(h.calls.sync, 1);
    assert.strictEqual(h.calls.dictionaryRefresh, 1);

    // Legacy/sidecar-only target (not in the workspace library) still creates
    // the editable local copy through the same dialog.
    const refreshBefore = h.calls.refresh;
    h.api.open({ term: 'legacy-only', translations: [{ text: 'old' }], status: '验证中' });
    h.fields['#assetTranslation'].value = 'legacy translation';
    h.fields['#assetStatus'].value = '已验证';
    await h.api.save();
    const legacy = h.core.entries().find((item) => item.term === 'legacy-only');
    assert.ok(legacy, 'a legacy-only edit still creates the local editable copy');
    assert.strictEqual(legacy.translations[0].text, 'legacy translation');
    assert.strictEqual(h.overlay.hidden, true);
    assert.strictEqual(h.calls.refresh, refreshBefore + 1);

    // A storage write failure on an existing local entry must not fall back
    // to save() or report success / close the dialog.
    const failStorage = makeStorage();
    const f = makeCaptureHarness(failStorage);
    f.core.save({ term: 'alpha', translation: 'A' });
    const failEntry = f.core.entries()[0];
    const failRaw = failStorage.data['serapi:personal'];
    f.api.open(failEntry);
    f.fields['#assetTranslation'].value = 'BROKEN';
    failStorage.failWrites = true;
    await f.api.save();
    assert.strictEqual(failStorage.data['serapi:personal'], failRaw,
      'a storage write failure leaves the persisted library unchanged');
    assert.ok(f.calls.toasts.includes('个人词库更新失败'),
      'a write failure for an existing local entry reports a failure: ' + JSON.stringify(f.calls.toasts));
    assert.ok(!f.calls.toasts.includes('个人词条已更新'));
    assert.strictEqual(f.overlay.hidden, false, 'a write failure keeps the dialog open');
    failStorage.failWrites = false;
  }

  console.log('AUDIT_FEATURE_ASSETS_RENAME_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
