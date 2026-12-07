const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const source = readBridgeSource('rows_api.js');
const context = { window: {}, console };
vm.createContext(context);
vm.runInContext(source, context);
const api = context.window.__mdRowsApi;

function entry(src, tgt, status) {
  return {
    rowId: '10', rowNo: 11, src, tgt, status, rate: 0, locked: false,
    srcRuns: [[{ t: 'text', v: src }]], tgtRuns: [[{ t: 'text', v: tgt }]],
    srcTags: [], tgtTags: [],
  };
}

async function run(previous, raw) {
  const events = [];
  const state = { doc: '/doc', rows: previous ? { 11: previous } : {} };
  const deps = {
    state: () => state,
    path: () => '/doc',
    docBase: () => 'https://example.invalid/doc',
    headers: () => ({}),
    fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([raw]) }),
    entry: () => entry('new source', 'new target', 'confirmed'),
    rowStatus: () => 'confirmed',
    push: (type, payload) => events.push({ type, payload }),
  };
  assert.strictEqual(api.refresh(deps, '10'), true);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  return events;
}

(async () => {
  const raw = { id: 10, source: {}, target: {}, meta: { status: 'confirmed' } };
  const unchanged = entry('new source', 'new target', 'confirmed');
  const noEvent = await run(unchanged, raw);
  assert.strictEqual(noEvent.filter((event) => event.type === 'row-content-updated').length, 0,
    'identical row refresh must not emit a content event');

  const changed = await run(entry('old source', 'old target', 'edited'), raw);
  const contentEvents = changed.filter((event) => event.type === 'row-content-updated');
  assert.strictEqual(contentEvents.length, 1, 'changed row emits one content event');
  assert.strictEqual(contentEvents[0].payload.rows.length, 1);
  assert.strictEqual(contentEvents[0].payload.rows[0].rowId, '10');
  assert.strictEqual(contentEvents[0].payload.rows[0].src, 'new source');
  const updatedEvents = changed.filter((event) => event.type === 'rows-updated');
  assert.strictEqual(updatedEvents.length, 1);
  assert.strictEqual(Array.from(updatedEvents[0].payload.rowIds).join(','), '10');
  console.log('ROW_REFRESH_TEST: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
