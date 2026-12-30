// E474: a successful save/discard clears every draft alias of the current
// document row through the real app clearDraft wiring and persistence owner.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const coreSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const start = appSource.indexOf('function clearDraft(seg) {');
const end = appSource.indexOf('\n// E298：草稿', start);
assert.ok(start >= 0 && end > start, 'app.js exposes the real clearDraft function');

const data = {};
const storage = {
  get length() { return Object.keys(data).length; },
  key(index) { return Object.keys(data)[index] || null; },
  getItem(key) { return data[key] === undefined ? null : data[key]; },
  setItem(key, value) { data[key] = String(value); },
  removeItem(key) { delete data[key]; },
};
const context = { window: {}, console, JSON, Object, Array, String, Number, Date, URL, localStorage: storage };
context.window = context;
vm.createContext(context);
vm.runInContext(coreSource, context);
const P = context.window.SerapiPersistenceCore;

const doc = 'https://example.test/doc/a';
const seg = { key: '6', no: 7, src: 'same source' };
const keys = {
  current: P.draftStorageKey(seg, doc),
  oldLen: 'serapi:draft:v3:' + P.documentKeyHashForUrl(doc) + ':6:2',
  legacyQuery: 'serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a?view=old') + ':6:13',
  legacyHash: 'serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a#legacy') + ':6:13',
  otherRow: P.draftStorageKey({ key: '7', src: 'same source' }, doc),
  otherDoc: P.draftStorageKey(seg, 'https://example.test/doc/b'),
  unscoped: 'serapi:draft:6:13',
};
for (const [name, key] of Object.entries(keys)) storage.setItem(key, 'synthetic:' + name);

const cancels = [];
context.autosaveManager = { cancel(target) { cancels.push(target); } };
context.currentDocumentUrl = doc;
vm.runInContext(appSource.slice(start, end) + '\nwindow.__clearDraft = clearDraft;', context);
context.window.__clearDraft(seg);

assert.strictEqual(cancels.length, 1, 'the current debounce timer is still cancelled');
assert.strictEqual(cancels[0], seg);
assert.strictEqual(storage.getItem(keys.current), null, 'current v3 draft is removed');
assert.strictEqual(storage.getItem(keys.oldLen), null, 'v3 draft with an older srcLen is removed');
assert.strictEqual(storage.getItem(keys.legacyQuery), null, 'v2 draft with a historical query URL alias is removed');
assert.strictEqual(storage.getItem(keys.legacyHash), null, 'v2 draft with a historical hash URL alias is removed');
assert.strictEqual(storage.getItem(keys.otherRow), 'synthetic:otherRow', 'another row keeps its draft');
assert.strictEqual(storage.getItem(keys.otherDoc), 'synthetic:otherDoc', 'another document keeps its draft');
assert.strictEqual(storage.getItem(keys.unscoped), 'synthetic:unscoped', 'ambiguous unscoped drafts stay untouched');
const next = P.resolveDraftStorageKey(seg, doc, storage);
assert.strictEqual(storage.getItem(next), null, 'a removed historical alias cannot be lazily migrated back');
console.log('DRAFT_CLEANUP_TEST: PASS');
