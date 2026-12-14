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
const newlineRun = entry.srcRuns.find((run) => run.t === 'newline');
assert(newlineRun, 'newline run preserved');
assert(newlineRun.token && newlineRun.token.raw.name === 'mq:ch',
  'visual newline retains its native source token');
assert(!entry.srcRuns.some((run) => run.t === 'tag'), 'built-in newline is not rendered as a tag pill');
assert.strictEqual(entry.tgt, 'C');
const custom = store.entry({
  id: 1, meta: {}, source: { symbols: [{
    type: 2, name: 'mq:rxt', inlineTagType: 2, display: { text: '<br>' }, attributes: [],
  }] }, target: { symbols: [] },
}, plainText, rowStatus);
assert(custom.srcRuns.some((run) => run.t === 'tag' && run.token.name === 'mq:rxt'),
  'custom display=br stays a native Tag until the project classifies it');
console.log('NEWLINE_RUNS_TEST: PASS');
