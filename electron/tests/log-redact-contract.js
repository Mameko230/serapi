// Structural log redaction (P2-02): host/query dropped; project/document path
// values are masked by position for ANY value (human names, short ids, GUIDs);
// other GUIDs/long hex ids and dev-console source paths are masked too.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { redactRequestUrl, redactResponseBody, redactSourceUrl, redactPathname } = require('../log-redact');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

// --- structural project/doc masking for any identifier style ----------------
const guid = '11111111-2222-3333-4444-555555555555';
const docGuid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
assert.equal(
  redactRequestUrl(`https://memoq.invalid/memoqweb/editor/projects/${guid}/docs/${docGuid}/rows?token=secret-token`),
  'https://<host>/memoqweb/editor/projects/<project>/docs/<doc>/rows?<query>',
  'GUID project/doc segments use the structural placeholders, not <guid>');
assert.equal(
  redactRequestUrl('https://memoq.invalid/memoqweb/editor/projects/my-secret-project/docs/secret-doc-name/rows'),
  'https://<host>/memoqweb/editor/projects/<project>/docs/<doc>/rows',
  'readable project/document names are never kept');
assert.equal(
  redactRequestUrl('https://memoq.invalid/memoqweb/editor/projects/1234567890abcdef1234567890abcdef/docs/abcdef1234/rows'),
  'https://<host>/memoqweb/editor/projects/<project>/docs/<doc>/rows',
  'short ids after projects/docs are masked too');
assert.equal(
  redactRequestUrl('https://memoq.invalid/MemoQWeb/Editor/Projects/My Proj/Docs/My Doc?x=1'),
  'https://<host>/MemoQWeb/Editor/Projects/<project>/Docs/<doc>?<query>',
  'route keywords are matched case-insensitively and spaces are masked by position');
assert.equal(
  redactRequestUrl('https://memoq.invalid/memoqweb/editor/projects/MyProj/tasks?x=1'),
  'https://<host>/memoqweb/editor/projects/<project>/tasks?<query>',
  'a project id is masked even without a docs segment');
assert.equal(
  redactRequestUrl(`https://memoq.invalid/memoqweb/editor/rows/${guid}/0123456789abcdef01234567`),
  'https://<host>/memoqweb/editor/rows/<guid>/<id>',
  'GUID / long-hex identifiers outside projects/docs are still masked');
assert.equal(
  redactRequestUrl('https://user:pass@memoq.invalid/x?token=1#frag'),
  'https://<host>/x?<query>',
  'userinfo, host, query values and fragment never survive');
assert.equal(redactRequestUrl('not a url'), '<unparsable-url>');
assert.equal(redactRequestUrl(''), '<unparsable-url>');
assert.equal(redactPathname('/projects/Name/docs/Short/rows'), '/projects/<project>/docs/<doc>/rows');

// --- response body: absolute + relative URLs + embedded identifiers ---------
const body = JSON.stringify({
  error: 'bad request',
  request: `https://memoq.invalid/memoqweb/editor/projects/secret-project/docs/secret-doc?token=secret-token`,
  relative: '/memoqweb/editor/projects/AnotherSecret/docs/short-id/rows?x=1',
  admin: `https://memoq.invalid/admin/projects/${guid}?tab=1`,
  documentId: guid,
  hash: '0123456789abcdef0123456789abcdef',
  account: 'alice@example.test',
});
const redacted = redactResponseBody(body);
assert.ok(!redacted.includes('memoq.invalid'), 'the real host never enters the body log');
assert.ok(!redacted.includes('secret-project') && !redacted.includes('secret-doc'),
  'project/document names in absolute URLs are structurally masked');
assert.ok(!redacted.includes('AnotherSecret') && !redacted.includes('short-id'),
  'project/document names in relative URLs are structurally masked');
assert.ok(!redacted.includes('secret-token'), 'query values in the body are removed');
assert.ok(!redacted.includes(guid), 'document GUIDs echoed in the body are masked');
assert.ok(!redacted.includes('0123456789abcdef0123456789abcdef'), 'long hex ids echoed in the body are masked');
assert.ok(redacted.includes('https://<host>/memoqweb/editor/projects/<project>/docs/<doc>?<query>'),
  'absolute URL shape is preserved');
assert.ok(redacted.includes('/memoqweb/editor/projects/<project>/docs/<doc>/rows?<query>'),
  'relative URL shape is preserved and masked');
assert.ok(redacted.includes('projects/<project>?<query>'),
  'non-doc project URLs still get the structural project placeholder');
assert.ok(redacted.includes('<guid>') && redacted.includes('<id>'),
  'standalone GUID / long-hex identifiers are masked');
assert.ok(redacted.includes('bad request'), 'non-identifying diagnostic text remains usable');
assert.ok(redacted.length <= 400, 'the body stays truncated after redaction');
const apiPath = redactResponseBody('{"path":"/api/editor/projects/SecretProject/docs/SecretDoc?token=1"}');
assert.ok(!apiPath.includes('SecretProject') && !apiPath.includes('SecretDoc'),
  'relative /api/ project/document paths are structurally masked too');
assert.ok(apiPath.includes('/api/editor/projects/<project>/docs/<doc>?<query>'));

// Redact before truncating: a long prefix must not cut a URL/identifier in half
// and let its tail through raw.
const longBody = 'x'.repeat(420) + ' https://memoq.invalid/memoqweb/editor/projects/SecretProject/docs/SecretDoc';
const longRedacted = redactResponseBody(longBody);
assert.ok(longRedacted.length <= 400);
assert.ok(!longRedacted.includes('SecretProject') && !longRedacted.includes('SecretDoc'));

// --- SERAPI_DEBUG source URLs / paths ---------------------------------------
assert.equal(redactSourceUrl('file:///C:/Users/Alice/AppData/Serapi/electron/workspace/app.js?x=1'),
  'file://<workspace>/app.js', 'a file source keeps only the script basename, never the user path');
assert.equal(redactSourceUrl('file:///app/workspace/index.html'), 'file://<workspace>/index.html');
assert.equal(redactSourceUrl('https://memoq.invalid/memoqweb/editor/projects/SecretProj/docs/SecretDoc?token=1'),
  'https://<host>/memoqweb/editor/projects/<project>/docs/<doc>?<query>',
  'remote sources use the same structural URL redaction');
assert.equal(redactSourceUrl('devtools://devtools/bundled/inspector.html'), 'devtools:<redacted>');
assert.equal(redactSourceUrl('C:\\Users\\Alice\\app.js'), '<source>/app.js', 'plain paths are reduced to the basename');
assert.equal(redactSourceUrl(''), '');

// --- module wiring ---------------------------------------------------------
assert.ok(pkg.build.files.includes('log-redact.js'), 'log-redact.js is shipped in the app asar');
assert.match(main, /require\('\.\/log-redact'\)/, 'main uses the pure log-redact module');
assert.ok(!main.includes('function redactResponseBody('), 'main no longer carries a second redaction copy');
assert.ok(!main.includes('function redactRequestUrl('), 'main no longer carries a second URL redaction copy');

console.log('LOG_REDACT_CONTRACT: PASS');
