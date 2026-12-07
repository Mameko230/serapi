// Draft schema migration: v1 payloads load as v2, future versions are rejected.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String, Number, Date };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'), context);
const P = context.window.SerapiPersistenceCore;
const v1 = P.normalizeDraft({ lines: ['a', 2], tokens: [{ t: 'text', v: 'a' }], baseTgt: 'b', srcLen: 3, at: 7 });
assert.strictEqual(v1.v, 2);
assert.deepStrictEqual(JSON.parse(JSON.stringify(v1.lines)), ['a', '2']);
assert.strictEqual(v1.source, null);
assert.strictEqual(P.normalizeDraft({ v: 99, lines: ['x'] }), null);
assert.strictEqual(P.normalizeDraft({ lines: 'bad' }), null);
const serialized = JSON.parse(P.serializeDraft({ src: 'abc', tgt: 'old', _serverTgt: 'server' }, ['x'], []));
assert.strictEqual(serialized.v, 2);
assert.strictEqual(serialized.baseTgt, 'server');
assert.strictEqual(String(serialized.srcLen), '3');
assert.strictEqual(P.normalizeDraft(serialized).source, 'abc');
assert.strictEqual(P.normalizeDraft({ lines: ['x'], source: '' }).source, '');

const legacyRules = P.normalizeTagRules({ newlineTags: ['mq:ch'], colorTags: [] });
assert.strictEqual(JSON.stringify(legacyRules.newlineTags), JSON.stringify(['mq:ch']));
const wrapped = P.normalizeTagRules({ v: 2, rules: { newlineTags: ['br'] } });
assert.deepStrictEqual(JSON.parse(JSON.stringify(wrapped.newlineTags)), ['br']);
assert.strictEqual(P.normalizeTagRules({ v: 2, rules: {} }), null);
assert.strictEqual(JSON.parse(P.serializeTagRules({ newlineTags: ['br'] })).v, 2);
console.log('PERSISTENCE_CORE_TEST: PASS');
