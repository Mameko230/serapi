// ADR-0022 adapter boundary: positions may only become IDs in legacy dense
// adapter; opaque adapters require a server-supplied rowId catalog.
const assert = require('assert');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const c = {};
c.window = c;
c.__md = { api: { capabilities: () => ({ adapter: { rowIdentity: { schema: 'opaque-rowid-v1', mode: 'dense-positional' } } }) } };
vm.createContext(c);
vm.runInContext(readBridgeSource('rows_api.js') + '\n;window.__testRowsApi = { idsForPositions, rowIdentityMode };', c, { filename: 'rows_api.js' });
const A = c.__testRowsApi;

assert.deepStrictEqual(Array.from(A.idsForPositions({}, {}, 2, 5)), [2, 3, 4]);
c.window.__md.api.capabilities = () => ({ adapter: { rowIdentity: { schema: 'opaque-rowid-v1', mode: 'server-catalog' } } });
assert.strictEqual(A.idsForPositions({}, {}, 0, 2), null, 'opaque adapter must fail closed without catalog');
assert.deepStrictEqual(Array.from(A.idsForPositions({}, { rowIdCatalog: ['007', 'row-a:β', 'z'] }, 0, 2)),
  ['007', 'row-a:β']);
console.log('OPAQUE_ROW_IDENTITY_TEST: PASS');
