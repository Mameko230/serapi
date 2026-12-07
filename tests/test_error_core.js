// One error shape for UI text/retry decisions.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, String, Number };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'error-core.js'), 'utf8'), context);
const E = context.window.SerapiErrorCore;
assert.strictEqual(E.normalize({ err: '网络超时' }, 'write-failed').message, '网络超时');
assert.strictEqual(E.normalize({ detail: 'HTTP 503' }).retryable, true);
assert.strictEqual(E.normalize({ code: 'write-blocked' }).code, 'write-blocked');
assert.strictEqual(E.normalize(null, 'fallback').code, 'fallback');
assert.strictEqual(E.text({ message: '' }, 'unknown'), 'unknown');
console.log('ERROR_CORE_TEST: PASS');
