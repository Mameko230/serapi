// E340: confirm polling accepts the same reviewer aliases that row_status maps.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
// Behavior: tests/test_new_editor_actions.js drives the real confirm polling
// with r1Confirmed/r2Confirmed readbacks and proves they count as confirmed
// (ack ok, mapped to reviewer1/reviewer2). This file keeps the row_status
// mapping behavior for the raw aliases.
const context = { window: {} };
context.window = context;
vm.createContext(context);
context.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? { query: () => null, queryAll: () => [] } : null };
vm.runInContext(fs.readFileSync(path.join(root, 'bridge', 'row_status.js'), 'utf8').replace(/^export /gm, ''), context);
for (const raw of ['r1Confirmed', 'reviewer1Confirmed', 'reviewer1', 'r1 confirmed']) {
  assert.strictEqual(context.__mdRowStatus.fromMeta({ status: raw }, true), 'reviewer1', raw);
}
for (const raw of ['r2Confirmed', 'reviewer2Confirmed', 'reviewer2', 'r2 confirmed']) {
  assert.strictEqual(context.__mdRowStatus.fromMeta({ status: raw }, true), 'reviewer2', raw);
}
console.log('STATUS_VOCABULARY_TEST: PASS');
