// Workspace preferences: project-scoped quick term memory with a one-time
// legacy migration, and engine auto-close.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'workspace-preferences.js'), 'utf8');
const CORE_SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8');
const MAP_KEY = 'serapi:quickTermMemoryByProject';
const LEGACY_KEY = 'serapi:quickTermMemory';

const coreContext = { window: {}, console, JSON, Object, Array, String, Number, Boolean, Math, URL };
coreContext.window = coreContext;
vm.createContext(coreContext);
vm.runInContext(CORE_SOURCE, coreContext);
const P = coreContext.window.SerapiPersistenceCore;
const alias = (projectKey) => P.hashedKeyAlias(projectKey);

function makeStorage(initial) {
  const data = Object.assign({}, initial || {});
  const writes = [];
  const removes = [];
  return {
    data, writes, removes,
    getItem(key) { return data[key] === undefined ? null : data[key]; },
    setItem(key, value) { writes.push([String(key), String(value)]); data[key] = String(value); },
    removeItem(key) { removes.push(String(key)); delete data[key]; },
  };
}

function makeApi(storage, projectKey) {
  const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, URL };
  context.window = context;
  context.window.serapiHost = { setEngineAutoClose: async () => {} };
  vm.createContext(context);
  vm.runInContext(CORE_SOURCE, context);
  vm.runInContext(SOURCE, context);
  const api = context.window.SerapiWorkspacePreferences.create({
    document: { querySelector: () => null }, window: context.window, storage,
    getTagProfileProjectKey: () => projectKey, renderSettingsState: () => {},
  });
  return api;
}

// A legacy global selection must never be written again, only removed.
const assertNoLegacyWrite = (storage, label) => {
  assert.ok(!storage.writes.some(([key]) => key === LEGACY_KEY),
    `${label}: the legacy global key ${LEGACY_KEY} is never written again`);
};

// --- Existing project entry: read/remember/clear stay project-scoped --------
{
  const storage = makeStorage({
    [MAP_KEY]: JSON.stringify({ p1: { guid: 'tb1', name: 'A' } }),
    [LEGACY_KEY]: JSON.stringify({ guid: 'legacy-tb', name: 'Legacy' }),
  });
  const api = makeApi(storage, 'p1');
  assert.strictEqual(api.quickTermProjectKey(), 'p1');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(api.readQuickTermMemory())), { guid: 'tb1', name: 'A' },
    'the current project entry wins over the legacy global selection');
  api.rememberQuickTerm('tb2', 'B');
  assert.strictEqual(JSON.parse(storage.getItem(MAP_KEY))[alias('p1')].guid, 'tb2');
  assert.ok(!storage.getItem(MAP_KEY).includes('"p1"'),
    'the project map key is hashed instead of persisting the plaintext project key');
  assert.strictEqual(storage.getItem(LEGACY_KEY), null,
    'remembering removes the legacy global selection');
  assertNoLegacyWrite(storage, 'remember');
  api.clearQuickTermMemory();
  assert.strictEqual(api.readQuickTermMemory(), null, 'clearing forgets the project termbase');
  assert.ok(storage.removes.includes(LEGACY_KEY),
    'clearing also removes any legacy global selection');
  assertNoLegacyWrite(storage, 'clear');
}

// --- Fresh install with only the legacy global selection: migrate once -----
{
  const legacy = { guid: 'legacy-tb', name: 'Legacy' };
  const storage = makeStorage({ [LEGACY_KEY]: JSON.stringify(legacy) });
  const api = makeApi(storage, 'p1');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(api.readQuickTermMemory())), legacy,
    'a known project adopts the legacy global selection on first read');
  assert.deepStrictEqual(JSON.parse(storage.getItem(MAP_KEY))[alias('p1')], legacy,
    'the migrated selection is stored under the hashed current-project alias');
  assert.ok(!storage.getItem(MAP_KEY).includes('"p1"'), 'the quick-term map key is hashed');
  assert.strictEqual(storage.getItem(LEGACY_KEY), null,
    'the legacy global key is removed after the migration');
  assertNoLegacyWrite(storage, 'migration');
  assert.deepStrictEqual(storage.writes.map(([key]) => key), [MAP_KEY],
    'the migration writes only the project map, exactly once');

  // A second read must be idempotent: same entry, no additional migration.
  const writesAfterMigration = storage.writes.length;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(api.readQuickTermMemory())), legacy,
    'the migrated entry is returned on every later read');
  assert.strictEqual(storage.writes.length, writesAfterMigration,
    'a second read does not migrate or write again');

  // An unrelated project never sees the migrated entry and gets no legacy leak.
  const other = makeApi(storage, 'p2');
  assert.strictEqual(other.readQuickTermMemory(), null,
    'another project does not inherit the migrated termbase');
  assert.strictEqual(storage.getItem(LEGACY_KEY), null,
    'reading another project never resurrects the legacy global key');
  assert.strictEqual(JSON.parse(storage.getItem(MAP_KEY))[alias('p2')], undefined,
    'reading another project does not seed a p2 entry');

  // Remembering a project termbase removes a re-appeared legacy key and never
  // writes it back or touches the other project's entry.
  storage.data[LEGACY_KEY] = JSON.stringify({ guid: 'stale-legacy', name: 'Stale' });
  const writesBeforeRemember = storage.writes.length;
  api.rememberQuickTerm('tb3', 'C');
  assert.strictEqual(storage.getItem(LEGACY_KEY), null,
    'remembering again removes a stale legacy global key');
  assert.ok(!storage.writes.slice(writesBeforeRemember).some(([key]) => key === LEGACY_KEY),
    'remember never writes the legacy global key');
  const map = JSON.parse(storage.getItem(MAP_KEY));
  assert.strictEqual(map[alias('p1')].guid, 'tb3');
  assert.strictEqual(map[alias('p2')], undefined, 'remembering p1 does not leak its termbase into p2');
}

// --- Unknown project key: the legacy global entry must not leak into default -
{
  const legacyRaw = JSON.stringify({ guid: 'legacy-tb', name: 'Legacy' });
  const storage = makeStorage({ [LEGACY_KEY]: legacyRaw });
  const api = makeApi(storage, '');
  assert.strictEqual(api.quickTermProjectKey(), 'default',
    'a missing project key falls back to the default scope');
  assert.strictEqual(api.readQuickTermMemory(), null,
    'the legacy selection is not migrated before the project key is known');
  assert.strictEqual(storage.getItem(LEGACY_KEY), legacyRaw,
    'the legacy entry is left untouched while the project key is unknown');
  assert.strictEqual(storage.getItem(MAP_KEY), null,
    'no project map entry is fabricated for the default scope');
  assert.deepStrictEqual(storage.writes, [],
    'an unknown project performs no storage write');
}

// --- Engine auto-close preference ------------------------------------------
{
  const storage = makeStorage();
  const api = makeApi(storage, 'p1');
  assert.strictEqual(api.engineAutoCloseEnabled(), true,
    'engine auto-close defaults to enabled before any preference is saved');
  api.applyEngineAutoClose(false);
  assert.strictEqual(storage.getItem('serapi:engineAutoClose'), '0');
  assert.strictEqual(api.engineAutoCloseEnabled(), false);
  api.applyEngineAutoClose(true);
  assert.strictEqual(storage.getItem('serapi:engineAutoClose'), '1');
  assert.strictEqual(api.engineAutoCloseEnabled(), true);
}

console.log('WORKSPACE_PREFERENCES_TEST: PASS');
