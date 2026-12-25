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

function entry(src, tgt, status, tmRate) {
  return {
    rowId: '10', rowNo: 11, src, tgt, status, tmRate: tmRate === undefined ? 0 : tmRate, locked: false,
    srcRuns: [[{ t: 'text', v: src }]], tgtRuns: [[{ t: 'text', v: tgt }]],
    srcTags: [], tgtTags: [],
  };
}

async function run(previous, raw, nextEntry) {
  const events = [];
  const state = { doc: '/doc', rows: previous ? { 11: previous } : {} };
  const deps = {
    state: () => state,
    path: () => '/doc',
    docBase: () => 'https://example.invalid/doc',
    headers: () => ({}),
    fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([raw]) }),
    entry: () => nextEntry || entry('new source', 'new target', 'confirmed'),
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
  assert.strictEqual(contentEvents[0].payload.rows[0].tmRate, 0,
    'row-content-updated carries the rows-store tmRate field, not the unused rate field');
  const updatedEvents = changed.filter((event) => event.type === 'rows-updated');
  assert.strictEqual(updatedEvents.length, 1);
  assert.strictEqual(Array.from(updatedEvents[0].payload.rowIds).join(','), '10');

  // E394: a refresh that only changes matchRate must reach the workspace too;
  // the old payload read entry.rate (undefined) and dropped rate-only diffs.
  const rateOnly = await run(
    entry('new source', 'new target', 'confirmed', 40), raw,
    entry('new source', 'new target', 'confirmed', 75),
  );
  const rateEvents = rateOnly.filter((event) => event.type === 'row-content-updated');
  assert.strictEqual(rateEvents.length, 1, 'a rate-only row refresh emits one content event');
  assert.strictEqual(rateEvents[0].payload.rows[0].tmRate, 75, 'the refreshed tmRate is forwarded');
  assert.strictEqual(rateEvents[0].payload.rows[0].rate, 75, 'the compatibility rate mirrors tmRate');
  assert.strictEqual(rateOnly.filter((event) => event.type === 'rows-updated').length, 1,
    'a rate-only refresh still notifies rows-updated');
  console.log('ROW_REFRESH_TEST: PASS');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
