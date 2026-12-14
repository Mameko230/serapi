// F9 repeatedly selects the first unused source occurrence, including 4/7.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String, Number, Map, Set };
context.window = context;
vm.createContext(context);
for (const file of ['tag-core.js', 'f9-insert.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', file), 'utf8'), context);
}
const T = context.SerapiTagCore;
const source = Array.from({ length: 7 }, (_, index) => T.canonicalToken({
  t: 'tag', name: 'mq:rxt', display: '${x}',
  raw: {
    type: 2, name: 'mq:rxt', output: String(index + 1), inlineTagType: 2,
    display: { text: '${x}' }, attributes: [{ name: 'val', type: 1, value: '${x}' }],
  },
}));
const occurrences = T.sourceOccurrences(source);
const target = [];
for (let index = 0; index < 7; index += 1) {
  const selected = context.SerapiF9Insert.selectNext(occurrences, target, {
    canonicalize: T.canonicalize,
    signature: T.signature,
    visualKey: T.visualKey,
    hasWritableNativeRef: T.hasWritableNativeRef,
    isNewline: () => false,
  });
  assert(selected && selected.missing, 'F9 finds occurrence ' + (index + 1));
  assert.strictEqual(selected.missing.nativeRef.occurrence, index);
  target.push(selected.missing);
}
const exhausted = context.SerapiF9Insert.selectNext(occurrences, target, {
  canonicalize: T.canonicalize,
  signature: T.signature,
  visualKey: T.visualKey,
  hasWritableNativeRef: T.hasWritableNativeRef,
  isNewline: () => false,
});
assert.strictEqual(exhausted.missing, null);

const weak = T.sourceOccurrences([T.canonicalToken({
  t: 'tag', name: 'mq:rxt', display: '${x}',
  raw: {
    type: 2, name: 'mq:rxt', inlineTagType: 2,
    display: { text: '${x}' }, attributes: [{ name: 'val', type: 1, value: '${x}' }],
  },
})]);
const weakSelection = context.SerapiF9Insert.selectNext(weak, [], {
  canonicalize: T.canonicalize,
  signature: T.signature,
  visualKey: T.visualKey,
  hasWritableNativeRef: T.hasWritableNativeRef,
  isNewline: () => false,
});
assert(weakSelection.missing, 'weak source remains visible to F9 selection');
assert.strictEqual(weakSelection.writable, false, 'weak native identity blocks F9 insertion');
console.log('F9_OCCURRENCE_TEST: PASS');
