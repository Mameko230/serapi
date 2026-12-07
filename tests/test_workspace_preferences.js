// Workspace preferences: project-scoped quick term memory and engine auto-close.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
context.window.serapiHost = { setEngineAutoClose: async () => {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'workspace-preferences.js'), 'utf8'), context);

const storage = { data: { 'serapi:quickTermMemoryByProject': JSON.stringify({ p1: { guid: 'tb1', name: 'A' } }) }, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
const api = context.window.SerapiWorkspacePreferences.create({
  document: { querySelector: () => null }, window: context.window, storage,
  getTagProfileProjectKey: () => 'p1', renderSettingsState: () => {},
});
assert.strictEqual(api.quickTermProjectKey(), 'p1');
assert.deepStrictEqual(JSON.parse(JSON.stringify(api.readQuickTermMemory())), { guid: 'tb1', name: 'A' });
api.rememberQuickTerm('tb2', 'B');
assert.strictEqual(JSON.parse(storage.getItem('serapi:quickTermMemoryByProject')).p1.guid, 'tb2');
api.clearQuickTermMemory();
assert.strictEqual(api.readQuickTermMemory(), null);
api.applyEngineAutoClose(false);
assert.strictEqual(storage.getItem('serapi:engineAutoClose'), '0');
assert.strictEqual(api.engineAutoCloseEnabled(), false);
console.log('WORKSPACE_PREFERENCES_TEST: PASS');
