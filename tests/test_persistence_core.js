// Draft schema migration: v1 payloads load as v2, future versions are rejected.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String, Number, Date, URL };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'), context);
const P = context.window.SerapiPersistenceCore;
const v1 = P.normalizeDraft({ lines: ['a', 2], tokens: [{ t: 'text', v: 'a' }], baseTgt: 'b', srcLen: 3, at: 7 });
assert.strictEqual(v1.v, 2);
assert.deepStrictEqual(JSON.parse(JSON.stringify(v1.lines)), ['a', '2']);
assert.strictEqual(P.normalizeDraft({ v: 99, lines: ['x'] }), null);
assert.strictEqual(P.normalizeDraft({ lines: 'bad' }), null);
const serialized = JSON.parse(P.serializeDraft({ src: 'abc', tgt: 'old', _serverTgt: 'server' }, ['x'], []));
assert.strictEqual(serialized.v, 2);
assert.strictEqual(serialized.baseTgt, 'server');
assert.strictEqual(String(serialized.srcLen), '3');
// E280: without a loaded server baseline the draft baseTgt would be the user's
// own first keystroke, which guarantees a false conflict on restore. Refuse to
// persist instead of writing a draft that can never be restored.
assert.strictEqual(P.serializeDraft({ src: 'abc', tgt: 'user' }, ['x'], []), null);
// E280: restore decision logic (mirrors app.js restoreDraft checks).
const seg = { src: 'abc', tgt: 'server' };
const action = (p) => p && JSON.parse(JSON.stringify(p)).action;
assert.strictEqual(action(P.planDraftRestore(seg, null)), 'noop');
assert.strictEqual(action(P.planDraftRestore(seg, { srcLen: '4', lines: ['x'], baseTgt: 'server' })), 'noop');
assert.strictEqual(action(P.planDraftRestore(seg, { srcLen: '3', lines: ['server'], baseTgt: 'server' })), 'noop');
assert.strictEqual(action(P.planDraftRestore(seg, { srcLen: '3', lines: ['local'], baseTgt: 'older' })), 'conflict');
// E293：lines 可能含旧版徽章污染，tokens 从来干净——有 tokens 时以 tokens 重建文本行。
const plan = P.planDraftRestore(seg, { srcLen: '3', lines: ['lo·badge', 'cal·badge'], tokens: [{ t: 'text', v: 'lo' }, { t: 'newline' }, { t: 'text', v: 'cal' }], baseTgt: 'server' });
assert.strictEqual(action(plan), 'restore');
assert.deepStrictEqual(JSON.parse(JSON.stringify(plan.lines)), ['lo', 'cal']);
assert.strictEqual(plan.joined, 'lo cal');
assert.deepStrictEqual(JSON.parse(JSON.stringify(plan.tokens)), [{ t: 'text', v: 'lo' }, { t: 'newline' }, { t: 'text', v: 'cal' }]);
// 无 tokens 的旧草稿保留 lines 原样（无法重建，维持旧语义）。
const legacyPlan = P.planDraftRestore(seg, { srcLen: '3', lines: ['local'], tokens: null, baseTgt: 'server' });
assert.strictEqual(action(legacyPlan), 'restore');
assert.deepStrictEqual(JSON.parse(JSON.stringify(legacyPlan.lines)), ['local']);
assert.strictEqual(legacyPlan.joined, 'local');
// Legacy v1 payloads normalized without baseTgt keep the old semantics: an
// unknown base against a non-empty server text is a conflict, never a silent
// overwrite of newer server content.
assert.strictEqual(action(P.planDraftRestore(seg, P.normalizeDraft({ lines: ['local'], srcLen: '3' }))), 'conflict');
const legacyRules = P.normalizeTagRules({ newlineTags: ['mq:ch'], colorTags: [] });
assert.strictEqual(JSON.stringify(legacyRules.newlineTags), JSON.stringify(['mq:ch']));
const wrapped = P.normalizeTagRules({ v: 2, rules: { newlineTags: ['br'] } });
assert.deepStrictEqual(JSON.parse(JSON.stringify(wrapped.newlineTags)), ['br']);
assert.strictEqual(P.normalizeTagRules({ v: 2, rules: {} }), null);
assert.strictEqual(JSON.parse(P.serializeTagRules({ newlineTags: ['br'] })).v, 2);
// E334: rowId is document-scoped. A draft key must include document identity,
// and legacy unscoped keys must not be produced for new saves.
const draftSeg = { key: '6', src: 'same length' };
const keyA = P.draftStorageKey(draftSeg, 'https://example.test/doc/a');
const keyB = P.draftStorageKey(draftSeg, 'https://example.test/doc/b');
assert.notStrictEqual(keyA, keyB, 'same rowId/srcLen in different documents never shares a draft key');
assert.strictEqual(keyA, P.draftStorageKey(draftSeg, 'https://example.test/doc/a'));
assert.ok(keyA.startsWith('serapi:draft:v3:'));
assert.notStrictEqual(keyA, 'serapi:draft:6:11');

// ADR-0021: canonical doc identity aliases share keys; v2 drafts migrate safely.
assert.strictEqual(P.canonicalDocumentKey('https://example.test/doc/a/?q=1#x'), P.canonicalDocumentKey('https://example.test/doc/a'));
assert.strictEqual(P.canonicalDocumentKey('not a url'), '');
assert.strictEqual(P.draftStorageKey(draftSeg, 'not a url'), '');
const mem = { data: {}, get length() { return Object.keys(this.data).length; }, key(i) { return Object.keys(this.data)[i] || null; }, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
mem.setItem('serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a/?q=1') + ':6:11', 'legacy-draft');
const migrated = P.resolveDraftStorageKey(draftSeg, 'https://example.test/doc/a', mem);
assert.strictEqual(migrated, P.draftStorageKey(draftSeg, 'https://example.test/doc/a'));
assert.strictEqual(mem.getItem(migrated), 'legacy-draft');
assert.strictEqual(mem.getItem('serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a/?q=1') + ':6:11'), null);
mem.setItem('serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/other') + ':6:11', 'other-doc');
assert.strictEqual(P.resolveDraftStorageKey(draftSeg, 'https://example.test/doc/a', mem), migrated);
assert.strictEqual(mem.getItem('serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/other') + ':6:11'), 'other-doc');

// E472: the standalone drafts filter enumerates persisted drafts for this
// document even when their segments have not been loaded/detail-read yet.
const draftMem = { data: {}, get length() { return Object.keys(this.data).length; }, key(i) { return Object.keys(this.data)[i] || null; }, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
const eightSegments = Array.from({ length: 8 }, (_, i) => ({ no: i + 1, key: i < 2 ? String(i) : null }));
draftMem.setItem(P.draftStorageKey({ key: '1', src: 'a' }, 'https://example.test/doc/a'), 'loaded-row');
draftMem.setItem(P.draftStorageKey({ key: '7', src: 'b' }, 'https://example.test/doc/a'), 'unloaded-dense-row');
draftMem.setItem(P.draftStorageKey({ key: '6', src: 'other' }, 'https://example.test/doc/other'), 'other-doc');
draftMem.setItem('serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a') + ':2:3', 'legacy');
assert.deepStrictEqual(Array.from(P.draftRowNumbers(eightSegments, 'https://example.test/doc/a', draftMem)),
  [2, 3, 8], 'drafts filter must see loaded, unloaded dense, and legacy rows of this document only');
assert.deepStrictEqual(Array.from(P.draftRowNumbers(eightSegments, 'not a url', draftMem)), []);
// E474: clearing a saved row must remove every draft alias for that document
// and row, including historical URL aliases and old srcLen keys. Other rows,
// other documents, and unscoped ambiguous drafts must remain untouched.
const cleanupMem = { data: {}, get length() { return Object.keys(this.data).length; }, key(i) { return Object.keys(this.data)[i] || null; }, getItem(k) { return this.data[k] === undefined ? null : this.data[k]; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
const row = { key: '6', src: 'same source' };
const currentV3 = P.draftStorageKey(row, 'https://example.test/doc/a');
const oldLenV3 = 'serapi:draft:v3:' + P.documentKeyHashForUrl('https://example.test/doc/a') + ':6:2';
const legacyA = 'serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a?view=old') + ':6:13';
const legacyB = 'serapi:draft:v2:' + encodeURIComponent('https://example.test/doc/a#legacy') + ':6:13';
const otherRow = P.draftStorageKey({ key: '7', src: 'same source' }, 'https://example.test/doc/a');
const otherDoc = P.draftStorageKey(row, 'https://example.test/doc/b');
const unscoped = 'serapi:draft:6:13';
for (const key of [currentV3, oldLenV3, legacyA, legacyB, otherRow, otherDoc, unscoped]) {
  cleanupMem.setItem(key, 'synthetic-draft');
}
assert.strictEqual(P.removeDraftStorage(row, 'https://example.test/doc/a', cleanupMem), 4,
  'successful save/discard clears every current-document current-row alias');
assert.strictEqual(cleanupMem.getItem(currentV3), null);
assert.strictEqual(cleanupMem.getItem(oldLenV3), null);
assert.strictEqual(cleanupMem.getItem(legacyA), null);
assert.strictEqual(cleanupMem.getItem(legacyB), null);
assert.strictEqual(cleanupMem.getItem(otherRow), 'synthetic-draft', 'another row is untouched');
assert.strictEqual(cleanupMem.getItem(otherDoc), 'synthetic-draft', 'another document is untouched');
assert.strictEqual(cleanupMem.getItem(unscoped), 'synthetic-draft', 'ambiguous unscoped drafts stay untouched');
assert.strictEqual(P.removeDraftStorage(row, 'https://example.test/doc/a', cleanupMem), 0,
  'repeating cleanup is idempotent');
console.log('PERSISTENCE_CORE_TEST: PASS');
