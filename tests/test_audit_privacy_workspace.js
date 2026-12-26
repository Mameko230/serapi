// P2-03: workspace local-persistence privacy. Document row memory, project
// tag profiles and the project-scoped quick-term map must not persist plaintext
// document URLs / project GUIDs. Legacy plaintext entries stay readable and are
// migrated read-through; the old value is dropped only after the hashed write
// is verified.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Test-only substring check that never performs URL/host containment validation.
function textHas(text, part) { return String(text == null ? '' : text).split(String(part)).length > 1; }

const WS = path.join(__dirname, '..', 'electron', 'workspace');
const read = (name) => fs.readFileSync(path.join(WS, name), 'utf8');
const plain = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

const PROJECT_ORIGIN = 'https://memoq.example.test';
const PROJECT_GUID = 'project-guid-11111111';
const DOC_GUID = 'doc-guid-22222222';
const DOC_URL = PROJECT_ORIGIN + '/memoqweb/editor/projects/' + PROJECT_GUID + '/docs/' + DOC_GUID;
const DOC_URL_2 = PROJECT_ORIGIN + '/memoqweb/editor/projects/' + PROJECT_GUID + '/docs/doc-guid-33333333';
const PROJECT_KEY = PROJECT_ORIGIN + '|' + PROJECT_GUID;
const ROW_MEMORY_KEY = 'serapi:lastSegmentByDocument';
const REMEMBER_KEY = 'serapi:rememberLastDocument';
const TAG_PREFIX = 'serapi:tagProfile:';
const GLOBAL_TAG_KEY = 'serapi:tagProfile:global';
const QUICK_TERM_MAP_KEY = 'serapi:quickTermMemoryByProject';

function memoryStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  const control = { failWrites: false };
  return {
    control,
    get length() { return data.size; },
    key(index) { return Array.from(data.keys())[index] === undefined ? null : Array.from(data.keys())[index]; },
    getItem(key) { return data.has(String(key)) ? data.get(String(key)) : null; },
    setItem(key, value) {
      if (control.failWrites) throw new Error('synthetic quota failure');
      data.set(String(key), String(value));
    },
    removeItem(key) {
      if (control.failWrites) throw new Error('synthetic quota failure');
      data.delete(String(key));
    },
  };
}

// ---------------------------------------------------------------------------
// 1) Pure hashing helpers in persistence-core
// ---------------------------------------------------------------------------
const coreContext = {
  window: null, console, JSON, Object, Array, String, Number, Boolean, Date, URL, Math, Map, Set, RegExp,
};
coreContext.window = coreContext;
vm.createContext(coreContext);
vm.runInContext(read('persistence-core.js'), coreContext, { filename: 'persistence-core.js' });
const P = coreContext.window.SerapiPersistenceCore;

assert.strictEqual(typeof P.documentKeyHashForUrl, 'function',
  'persistence-core exposes a canonical-URL -> hash helper for row memory');
assert.strictEqual(typeof P.hashedKeyAlias, 'function',
  'persistence-core exposes a stable project-key alias helper');
assert.strictEqual(typeof P.clearLocalDocumentData, 'function',
  'persistence-core owns the local document trace cleanup');

const HASH = P.documentKeyHashForUrl(DOC_URL);
const HASH_2 = P.documentKeyHashForUrl(DOC_URL_2);
assert.ok(/^[0-9a-f]{16}$/.test(HASH), 'row-memory key is a 16-hex document hash');
assert.strictEqual(HASH, P.documentKeyHash(P.canonicalDocumentKey(DOC_URL)),
  'row memory reuses the canonical document hash used by drafts');
assert.strictEqual(HASH, P.documentKeyHashForUrl(DOC_URL + '/?utm=1#section'),
  'query/hash/trailing slash aliases map to the same memory key');
assert.notStrictEqual(HASH, HASH_2, 'different documents keep separate memory slots');
assert.strictEqual(P.documentKeyHashForUrl('not a url'), '',
  'non-URL values do not produce a row-memory hash');
assert.ok(!textHas(HASH, 'memoq.example.test') && !textHas(HASH, PROJECT_GUID) && !textHas(HASH, DOC_GUID),
  'the hashed key carries no readable URL or GUID');

const ALIAS = P.hashedKeyAlias(PROJECT_KEY);
assert.ok(/^h:[0-9a-f]{16}$/.test(ALIAS), 'project keys persist under an h:<hash> alias');
assert.strictEqual(ALIAS, P.hashedKeyAlias(ALIAS), 'the project-key alias is idempotent');
assert.notStrictEqual(ALIAS, P.hashedKeyAlias(PROJECT_ORIGIN + '|other-project-guid'),
  'same origin with another project GUID has another alias');
assert.ok(!textHas(ALIAS, 'memoq') && !textHas(ALIAS, '11111111'),
  'the alias carries no origin or project GUID');
assert.strictEqual(P.hashedKeyAlias(''), '', 'an unknown project has no storage alias');

// ---------------------------------------------------------------------------
// 2) segment-select: serapi:lastSegmentByDocument keyed by document hash
// ---------------------------------------------------------------------------
function makeSegmentHarness(options) {
  const opts = options || {};
  const ctx = {
    window: {}, console, JSON, Number, String, Object, Array, Math, Date, Promise, URL,
    setTimeout: () => 0, clearTimeout: () => {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('persistence-core.js'), ctx, { filename: 'persistence-core.js' });
  vm.runInContext(read('segment-select.js'), ctx, { filename: 'segment-select.js' });

  const makeSegment = (no, overrides) => Object.assign({
    no, key: 'k' + no, src: '', tgt: '', tgtLines: [''], _virtual: false, _loading: false,
    _detailLoaded: false, _detailLoading: false, locked: false,
  }, overrides || {});
  const segments = opts.segments || [makeSegment(1), makeSegment(2), makeSegment(3)];
  const state = { current: 0, currentLine: 0, selectedHit: 0, selectedHitKey: '' };
  const storage = memoryStorage({});
  if (opts.remember === true) storage.setItem(REMEMBER_KEY, '1');
  if (opts.remember === false) storage.setItem(REMEMBER_KEY, '0');
  if (opts.memory) storage.setItem(ROW_MEMORY_KEY, JSON.stringify(opts.memory));
  const calls = [];
  const noop = () => {};
  let docUrl = opts.docUrl || DOC_URL;
  let total = opts.total === undefined ? segments.length : opts.total;
  const document = {
    activeElement: { id: 'body' }, body: { id: 'body' },
    addEventListener() {}, removeEventListener() {},
  };
  const api = ctx.window.SerapiSegmentSelect.create({
    window: ctx.window, document, storage, $: () => ({ textContent: '' }), state,
    PERF_ON: false, perfAdd: noop, statusAuthority: {},
    statusVerifyTimers: new Map(), statusVerifyInFlight: new Set(),
    statusDowngradeAllowed: new Set(), statusRank: () => 0, noteFilterStatusChange: noop,
    renderSegmentList: noop, targetStateText: () => '', statusLabel: () => '',
    canUseFreshStatuses: () => false, legacySyncRowStatuses: noop,
    editorInput: { reconcile: noop }, saveDraftNow: noop, rowSwitch: { begin: noop },
    clearQaFocusHighlight: noop, resetHitsRenderSignature: noop, focusTargetLine: noop,
    loadHitsForSegment: async () => {}, renderEditor: noop, renderQA: noop,
    scheduleLiveQaLint: noop, scheduleAmbientWork: noop, scheduleSegmentListRender: noop,
    scrollSegmentListTo: noop, updateSegReturn: noop, ensureSegmentVisible: noop,
    loadSegmentDetail: (index) => calls.push(['detail', index]),
    loadContextForSegment: noop, scheduleSimilarRefresh: noop, clearPaneSelections: noop,
    getSegments: () => segments, getSegLoadMoreInFlight: () => false,
    getDetailSyncInFlight: () => false, setDetailSyncInFlight: noop,
    getDetailSyncTimer: () => 0, setDetailSyncTimer: noop,
    getFilterIsActive: () => false, getFilterHits: () => [],
    getDocumentRowTotal: () => total,
    getCurrentDocumentUrl: () => docUrl, loadVirtualBlock: async () => false,
    preloadRememberedBlock: async () => false,
    isDocumentSwitching: () => false, getDocumentGeneration: () => 0,
    getFreshStatusAvailable: () => false, setFreshStatusAvailable: noop,
    getHits: () => [], setHits: noop, getHitsAutoRefreshTimer: () => 0,
    setHitsAutoRefreshTimer: noop, getHitsLoading: () => false, setHitsLoading: noop,
    getHitsLoadingKey: () => '', setHitsLoadingKey: noop, getJumpBusy: () => false,
    getJumpLockTarget: () => 0, setJumpLockTarget: noop, getJumpLockUntil: () => 0,
    setJumpLockUntil: noop, getQaFocus: () => null, setQaFocus: noop,
    getQaIssues: () => [], setQaIssues: noop, getSimilarDetailOpen: () => false,
    setSimilarDetailOpen: noop, getStatusRefreshSeq: () => 0, setStatusRefreshSeq: noop,
    getStatusSyncInFlight: () => false, setStatusSyncInFlight: noop,
    getStatusSyncTimer: () => 0, setStatusSyncTimer: noop,
    getWorkspaceSource: () => 'engine-listRows',
  });
  return {
    api, segments, state, storage, calls,
    setDocUrl(value) { docUrl = String(value || ''); },
    setTotal(value) { total = Number(value); },
    memory() {
      const raw = storage.getItem(ROW_MEMORY_KEY);
      return raw ? JSON.parse(raw) : null;
    },
  };
}

(async () => {
  {
    // Default opt-out: selecting a row with no explicit remember preference
    // must not write any per-document memory.
    const h = makeSegmentHarness();
    h.api.selectSegment(2);
    assert.strictEqual(h.storage.getItem(ROW_MEMORY_KEY), null,
      'row memory is not written unless "remember last document" was explicitly enabled');
    assert.strictEqual(h.api.rememberedRowForDocument(DOC_URL), null);
  }

  {
    const h = makeSegmentHarness({ remember: true });
    h.api.selectSegment(2);
    const raw = h.storage.getItem(ROW_MEMORY_KEY);
    assert.ok(raw, 'opting in records the selected row');
    assert.ok(!textHas(raw, PROJECT_ORIGIN) && !textHas(raw, PROJECT_GUID) && !textHas(raw, DOC_GUID),
      'persisted row memory contains no full URL or project/document GUID');
    const map = JSON.parse(raw);
    assert.deepStrictEqual(Object.keys(map), [HASH],
      'the row-memory map is keyed by the canonical document hash');
    assert.deepStrictEqual(map[HASH], { no: 2, key: 'k2' });
    assert.deepStrictEqual(plain(h.api.rememberedRowForDocument(DOC_URL)), { no: 2, key: 'k2' });

    // Restore still works from the hashed on-disk map in a fresh session.
    const h2 = makeSegmentHarness({ remember: true, memory: map });
    assert.strictEqual(await h2.api.restoreRememberedRow(), true,
      'a hashed row-memory entry restores the remembered row');
    assert.strictEqual(h2.state.current, 1);

    // A canonical alias of the same document hits the same entry.
    const h3 = makeSegmentHarness({ remember: true, memory: map, docUrl: DOC_URL + '/?x=1#y' });
    assert.strictEqual(await h3.api.restoreRememberedRow(), true,
      'canonical URL aliases share the hashed memory key');
  }

  {
    // Legacy plaintext URL keys are migrated on read; the row still restores.
    const legacy = { [DOC_URL]: { no: 2, key: 'k2' } };
    const h = makeSegmentHarness({ remember: true, memory: legacy });
    assert.deepStrictEqual(plain(h.api.rememberedRowForDocument(DOC_URL)), { no: 2, key: 'k2' });
    const raw = h.storage.getItem(ROW_MEMORY_KEY);
    assert.ok(!textHas(raw, PROJECT_ORIGIN) && !textHas(raw, DOC_GUID),
      'reading legacy row memory rewrites it without the plaintext URL');
    assert.deepStrictEqual(JSON.parse(raw)[HASH], { no: 2, key: 'k2' },
      'the legacy entry survives under the hashed key');
    assert.ok(!Object.prototype.hasOwnProperty.call(JSON.parse(raw), DOC_URL),
      'the old plaintext key is removed after the hashed map is written');

    const h2 = makeSegmentHarness({ remember: true, memory: legacy });
    assert.strictEqual(await h2.api.restoreRememberedRow(), true,
      'a legacy plaintext row memory still restores the remembered row');
    assert.strictEqual(h2.state.current, 1);
    assert.ok(!textHas(h2.storage.getItem(ROW_MEMORY_KEY), PROJECT_ORIGIN));
  }

  {
    // A failed migration write must not lose memory: keep reading the legacy
    // entry and leave the old plaintext value in place until a write succeeds.
    const legacy = { [DOC_URL]: { no: 2, key: 'k2' } };
    const h = makeSegmentHarness({ remember: true, memory: legacy });
    h.storage.control.failWrites = true;
    assert.deepStrictEqual(plain(h.api.rememberedRowForDocument(DOC_URL)), { no: 2, key: 'k2' },
      'legacy memory is still readable while the migration write fails');
    assert.ok(textHas(h.storage.getItem(ROW_MEMORY_KEY), DOC_URL),
      'the old plaintext value stays when the hashed write failed');
    assert.strictEqual(await h.api.restoreRememberedRow(), true,
      'restore still uses legacy memory when migration cannot be written');
    h.storage.control.failWrites = false;
    assert.deepStrictEqual(plain(h.api.rememberedRowForDocument(DOC_URL)), { no: 2, key: 'k2' });
    assert.ok(!textHas(h.storage.getItem(ROW_MEMORY_KEY), PROJECT_ORIGIN),
      'a later successful read completes the migration');
  }

  {
    // Multiple documents keep separate hashed slots, and an identity mismatch
    // clears only through the same hash lookup.
    const h = makeSegmentHarness({ remember: true });
    h.api.selectSegment(2);
    h.setDocUrl(DOC_URL_2);
    h.state.current = 0;
    h.api.selectSegment(3);
    const map = h.memory();
    assert.deepStrictEqual(map[HASH], { no: 2, key: 'k2' });
    assert.deepStrictEqual(map[HASH_2], { no: 3, key: 'k3' });
    assert.strictEqual(Object.keys(map).length, 2, 'each document gets one hashed row-memory slot');
    h.setDocUrl(DOC_URL);
    h.state.current = 0;
    assert.strictEqual(await h.api.restoreRememberedRow(), true);
    assert.strictEqual(h.state.current, 1, 'restoring one document does not use another document memory');

    const bad = makeSegmentHarness({
      remember: true, memory: { [DOC_URL]: { no: 2, key: 'old-key' } },
    });
    assert.strictEqual(await bad.api.restoreRememberedRow(), false);
    assert.strictEqual(bad.memory(), null,
      'an identity mismatch clears the hashed row memory (legacy input migrated first)');
  }

  // -------------------------------------------------------------------------
  // 3) tag-profile: storage key and stored projectKey are hashed aliases
  // -------------------------------------------------------------------------
  vm.runInContext(read('tag-profile.js'), coreContext, { filename: 'tag-profile.js' });
  const T = coreContext.window.SerapiTagProfile;
  assert.strictEqual(typeof T.projectProfileAlias, 'function',
    'tag-profile exposes the hashed project alias for conflict tests');
  assert.strictEqual(T.projectKeyFromUrl(DOC_URL), PROJECT_KEY,
    'the UI/logical project key still contains the readable origin|project identity');
  const PROFILE_ALIAS = T.projectProfileAlias(PROJECT_KEY);
  assert.strictEqual(PROFILE_ALIAS, ALIAS, 'tag-profile reuses persistence-core project alias');

  {
    const storage = memoryStorage();
    const profile = T.normalizeProfile({
      projectKey: PROJECT_KEY,
      rules: [{ id: 'project:rxt', category: 'color', pattern: 'mq:rxt', display: '${x}', color: '#123456' }],
      settings: { lineLimit: 120, weighted: true },
    }, PROJECT_KEY);
    assert.strictEqual(T.saveProjectProfile(storage, profile), true);
    const keys = [];
    for (let i = 0; i < storage.length; i += 1) keys.push(storage.key(i));
    assert.deepStrictEqual(keys, [TAG_PREFIX + PROFILE_ALIAS],
      'the project tag profile is stored under the hashed alias only');
    const raw = storage.getItem(TAG_PREFIX + PROFILE_ALIAS);
    assert.ok(!textHas(raw, PROJECT_ORIGIN) && !textHas(raw, PROJECT_GUID) && !textHas(raw, PROJECT_KEY),
      'the stored tag profile body contains no readable origin, project GUID or projectKey');
    assert.strictEqual(JSON.parse(raw).projectKey, PROFILE_ALIAS,
      'the stored body projectKey is the hashed alias');
    const loaded = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(loaded.rules.length, 1);
    assert.strictEqual(loaded.rules[0].pattern, 'mq:rxt');
    assert.strictEqual(loaded.settings.lineLimit, 120, 'settings survive the hashed round-trip');
    assert.strictEqual(loaded.projectKey, PROJECT_KEY,
      'the in-memory profile keeps the logical project key for the UI');
    assert.strictEqual(T.loadProjectProfile(storage, PROJECT_ORIGIN + '|another').rules.length, 0,
      'another project does not read this profile');
    assert.strictEqual(T.removeProjectProfile(storage, PROJECT_KEY), true);
    assert.strictEqual(storage.getItem(TAG_PREFIX + PROFILE_ALIAS), null);
  }

  {
    // Legacy plaintext profile: readable + lazily migrated; old key survives a
    // failed migration write and is removed only after the hashed write.
    const legacyKey = TAG_PREFIX + PROJECT_KEY;
    const legacyBody = JSON.stringify({
      version: 1, projectKey: PROJECT_KEY,
      rules: [{ id: 'project:legacy', category: 'color', pattern: 'mq:legacy', color: '#654321' }],
      deleted: ['global:old'], settings: { lineLimit: 77 }, updatedAt: 5,
    });
    const storage = memoryStorage({ [legacyKey]: legacyBody });
    storage.control.failWrites = true;
    const readOnly = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(readOnly.rules.length, 1,
      'a legacy plaintext tag profile stays readable when migration cannot write');
    assert.strictEqual(readOnly.projectKey, PROJECT_KEY);
    assert.ok(storage.getItem(legacyKey) !== null, 'the legacy key is untouched after a failed write');
    assert.strictEqual(storage.getItem(TAG_PREFIX + PROFILE_ALIAS), null);

    storage.control.failWrites = false;
    const migrated = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(migrated.rules[0].id, 'project:legacy');
    assert.strictEqual(migrated.settings.lineLimit, 77);
    assert.strictEqual(storage.getItem(legacyKey), null,
      'the plaintext legacy profile key is removed after the hashed copy is written');
    const newRaw = storage.getItem(TAG_PREFIX + PROFILE_ALIAS);
    assert.ok(newRaw, 'the legacy profile is migrated to the hashed key');
    assert.ok(!textHas(newRaw, PROJECT_ORIGIN) && !textHas(newRaw, PROJECT_GUID),
      'the migrated body no longer exposes the real origin or project GUID');
    assert.deepStrictEqual(JSON.parse(newRaw).deleted, ['global:old']);
    assert.strictEqual(JSON.parse(newRaw).projectKey, PROFILE_ALIAS);
  }

  {
    // If both copies exist, the verified hashed profile wins and the leftover
    // plaintext duplicate is dropped so no real project identity stays behind.
    const legacyKey = TAG_PREFIX + PROJECT_KEY;
    const hashedBody = JSON.stringify({
      version: 1, projectKey: PROFILE_ALIAS,
      rules: [{ id: 'project:hashed', category: 'color', pattern: 'mq:hashed', color: '#111111' }],
      deleted: [], settings: { lineLimit: 10 }, updatedAt: 9,
    });
    const storage = memoryStorage({
      [legacyKey]: JSON.stringify({
        version: 1, projectKey: PROJECT_KEY,
        rules: [{ id: 'project:legacy-old', category: 'color', pattern: 'mq:old', color: '#000000' }],
        deleted: [], settings: { lineLimit: 1 }, updatedAt: 2,
      }),
      [TAG_PREFIX + PROFILE_ALIAS]: hashedBody,
    });
    const loaded = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(loaded.rules[0].id, 'project:hashed', 'the hashed profile wins over the legacy copy');
    assert.strictEqual(storage.getItem(legacyKey), null,
      'the plaintext duplicate is removed once the hashed profile exists');
    assert.strictEqual(storage.getItem(TAG_PREFIX + PROFILE_ALIAS), hashedBody,
      'the hashed profile is left untouched');
  }

  {
    // A corrupt hashed target must not cause the legacy plaintext profile to
    // be dropped; boot migration rewrites the hashed copy from legacy first.
    const legacyKey = TAG_PREFIX + PROJECT_KEY;
    const legacyBody = JSON.stringify({
      version: 1, projectKey: PROJECT_KEY,
      rules: [{ id: 'project:legacy', category: 'color', pattern: 'mq:legacy', color: '#654321' }],
      deleted: [], settings: { lineLimit: 33 }, updatedAt: 3,
    });
    const storage = memoryStorage({
      [legacyKey]: legacyBody,
      [TAG_PREFIX + PROFILE_ALIAS]: '{not-json',
    });
    const migration = P.migrateLocalPrivacyStorage(storage);
    assert.strictEqual(migration.errors, 0, 'corrupt-target recovery reports no error');
    assert.strictEqual(storage.getItem(legacyKey), null,
      'the legacy key is removed only after the corrupt target is replaced and verified');
    const recovered = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(recovered.rules[0].id, 'project:legacy',
      'the legacy profile content is preserved through the rewritten hashed target');
    assert.strictEqual(recovered.settings.lineLimit, 33);
  }

  {
    // Conflict discovery / cleanup still work over hashed profiles.
    const storage = memoryStorage();
    const global = T.loadGlobalProfile(storage);
    const globalRule = T.normalizeProfile({
      projectKey: T.GLOBAL_PROFILE_KEY,
      rules: [{ id: 'global:later', category: 'newline', pattern: 'mq:rxt', display: '<br>', source: 'global' }],
    }, T.GLOBAL_PROFILE_KEY).rules[0];
    global.rules.push(globalRule);
    T.saveGlobalProfile(storage, global);
    const p1 = T.normalizeProfile({ projectKey: PROJECT_KEY, rules: [
      { id: 'project:old', category: 'newline', pattern: 'mq:rxt', display: '<br>' },
      { id: 'project:keep', category: 'newline', pattern: 'mq:keep' },
    ] }, PROJECT_KEY);
    assert.strictEqual(T.saveProjectProfile(storage, p1), true);
    let conflicts = T.findGlobalRuleConflicts(storage, globalRule);
    assert.strictEqual(conflicts.length, 1, 'same-semantic stale project rules are still detected');
    assert.strictEqual(conflicts[0].profileKey, PROFILE_ALIAS,
      'conflict metadata uses the hashed alias instead of the real project GUID');
    assert.strictEqual(conflicts[0].storageKey, TAG_PREFIX + PROFILE_ALIAS);
    assert.strictEqual(T.removeGlobalRuleConflicts(storage, globalRule), 1);
    assert.strictEqual(T.findGlobalRuleConflicts(storage, globalRule).length, 0);
    const after = T.loadProjectProfile(storage, PROJECT_KEY);
    assert.strictEqual(after.rules.length, 1);
    assert.strictEqual(after.rules[0].id, 'project:keep');
    const raw = storage.getItem(TAG_PREFIX + PROFILE_ALIAS);
    assert.ok(raw && !textHas(raw, PROJECT_ORIGIN) && !textHas(raw, PROJECT_GUID),
      'cleanup rewrites the hashed profile without leaking the real project identity');
  }

  // -------------------------------------------------------------------------
  // 4) workspace-preferences: quick-term map keys are hashed too
  // -------------------------------------------------------------------------
  function makePreferences(storage, projectKey) {
    const ctx = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, URL };
    ctx.window = ctx;
    ctx.window.serapiHost = { setEngineAutoClose: async () => {} };
    vm.createContext(ctx);
    vm.runInContext(read('persistence-core.js'), ctx, { filename: 'persistence-core.js' });
    vm.runInContext(read('workspace-preferences.js'), ctx, { filename: 'workspace-preferences.js' });
    const api = ctx.window.SerapiWorkspacePreferences.create({
      document: { querySelector: () => null }, window: ctx.window, storage,
      getTagProfileProjectKey: () => projectKey, renderSettingsState: () => {},
    });
    return { api, P: ctx.window.SerapiPersistenceCore };
  }

  {
    const storage = memoryStorage({
      [QUICK_TERM_MAP_KEY]: JSON.stringify({ [PROJECT_KEY]: { guid: 'tb-guid-1', name: '术语库A' } }),
    });
    const { api } = makePreferences(storage, PROJECT_KEY);
    assert.strictEqual(api.quickTermProjectKey(), PROJECT_KEY,
      'the logical project key stays unchanged for callers');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(api.readQuickTermMemory())),
      { guid: 'tb-guid-1', name: '术语库A' },
      'a legacy plaintext-keyed quick-term entry is still readable');
    let raw = storage.getItem(QUICK_TERM_MAP_KEY);
    assert.ok(!textHas(raw, PROJECT_ORIGIN) && !textHas(raw, PROJECT_GUID) && !textHas(raw, PROJECT_KEY),
      'reading migrates the quick-term map keys away from the plaintext project key');
    assert.strictEqual(JSON.parse(raw)[ALIAS].guid, 'tb-guid-1');

    api.rememberQuickTerm('tb-guid-2', '术语库B');
    raw = storage.getItem(QUICK_TERM_MAP_KEY);
    assert.ok(!textHas(raw, PROJECT_ORIGIN) && !textHas(raw, PROJECT_GUID),
      'remembering a termbase does not reintroduce a plaintext project key');
    assert.strictEqual(JSON.parse(raw)[ALIAS].guid, 'tb-guid-2');
    assert.strictEqual(Object.keys(JSON.parse(raw)).length, 1,
      'only the hashed project key remains after migration');
    api.clearQuickTermMemory();
    assert.strictEqual(api.readQuickTermMemory(), null);
    const cleared = JSON.parse(storage.getItem(QUICK_TERM_MAP_KEY));
    assert.ok(!Object.prototype.hasOwnProperty.call(cleared, ALIAS));
    assert.ok(!textHas(storage.getItem(QUICK_TERM_MAP_KEY), PROJECT_ORIGIN));
  }

  {
    // Write failure must not hide the legacy entry; the next successful read
    // migrates it.
    const storage = memoryStorage({
      [QUICK_TERM_MAP_KEY]: JSON.stringify({ [PROJECT_KEY]: { guid: 'tb-guid-1', name: 'A' } }),
    });
    storage.control.failWrites = true;
    const { api } = makePreferences(storage, PROJECT_KEY);
    assert.strictEqual(api.readQuickTermMemory().guid, 'tb-guid-1',
      'quick-term memory is readable while migration writes fail');
    assert.ok(textHas(storage.getItem(QUICK_TERM_MAP_KEY), PROJECT_KEY),
      'the legacy quick-term map stays untouched after a failed migration write');
    storage.control.failWrites = false;
    assert.strictEqual(api.readQuickTermMemory().guid, 'tb-guid-1');
    assert.ok(!textHas(storage.getItem(QUICK_TERM_MAP_KEY), PROJECT_KEY),
      'a later read migrates the quick-term map');
  }

  {
    const storage = memoryStorage();
    const { api } = makePreferences(storage, '');
    assert.strictEqual(api.quickTermProjectKey(), 'default');
    api.rememberQuickTerm('tb-default', 'D');
    const map = JSON.parse(storage.getItem(QUICK_TERM_MAP_KEY));
    assert.deepStrictEqual(Object.keys(map), [P.hashedKeyAlias('default')],
      'even the default quick-term scope uses the alias form');
  }

  console.log('AUDIT_PRIVACY_WORKSPACE_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
