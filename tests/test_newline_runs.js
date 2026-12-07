const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = require('./_bridge_source').readBridgeSource('rows_store.js');
const context = { window: {}, console };
vm.createContext(context);
vm.runInContext(source, context);
const store = context.window.__mdRowsStore;
assert(store && typeof store.entry === 'function', 'rows_store loaded');

const raw = {
  id: 0,
  meta: { status: 'manuallyConfirmed' },
  source: { symbols: [
    { type: 1, value: 65 },
    { type: 2, name: 'mq:ch', tagType: 2, inlineTagType: 2, display: { text: 'br' } },
    { type: 1, value: 66 },
  ] },
  target: { symbols: [{ type: 1, value: 67 }] },
};
const plainText = (seg) => (seg.symbols || []).filter((s) => s.type === 1).map((s) => String.fromCodePoint(s.value)).join('');
const rowStatus = () => 'confirmed';
const entry = store.entry(raw, plainText, rowStatus);
assert(entry, 'entry created');
assert.strictEqual(entry.src, 'AB');
assert(entry.srcRuns.some((run) => run.t === 'newline'), 'newline run preserved');
assert(!entry.srcRuns.some((run) => run.t === 'tag'), 'newline tag is not rendered as a tag pill');
assert.strictEqual(entry.tgt, 'C');
console.log('NEWLINE_RUNS_TEST: PASS');
