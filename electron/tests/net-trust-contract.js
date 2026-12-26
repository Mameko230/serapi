// Engine certificate policy + User-Agent. Runs offline on any platform: the
// pure helpers are exercised directly, the host wiring is read out of main.js.
//
// Policy under test: a certificate is denied unless its exact origin is listed
// in the app config, the log labels carry issuer/subject, and the UA never
// claims a platform it is not running on.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const netTrust = require('../net-trust');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const engineErrors = fs.readFileSync(path.join(root, 'engine-errors.js'), 'utf8');

// --- origin normalization --------------------------------------------------
assert.equal(netTrust.normalizeOrigin('https://MemoQ.Example.com/memoqweb?a=1'), 'https://memoq.example.com');
assert.equal(netTrust.normalizeOrigin('https://memoq.example.com:443/x'), 'https://memoq.example.com',
  'the default port is not part of the origin');
assert.equal(netTrust.normalizeOrigin('http://memoq.example.com:80/x'), 'http://memoq.example.com');
assert.equal(netTrust.normalizeOrigin('https://memoq.example.com:8443/x'), 'https://memoq.example.com:8443',
  'a non-default port stays');
assert.equal(netTrust.normalizeOrigin('https://[::1]:8443/a'), 'https://[::1]:8443');
assert.equal(netTrust.normalizeOrigin('file:///tmp/index.html'), '', 'only http(s) has an origin here');
assert.equal(netTrust.normalizeOrigin('nonsense'), '');
assert.equal(netTrust.normalizeOrigin(''), '');

// --- deny by default, exact match only -------------------------------------
assert.equal(netTrust.isTrustedOrigin([], 'https://memoq.example.com'), false);
assert.equal(netTrust.isTrustedOrigin(null, 'https://memoq.example.com'), false);
assert.equal(netTrust.isTrustedOrigin(['https://memoq.example.com'], 'https://memoq.example.com/memoqweb'), true,
  'a path in the loaded URL does not change its origin');
assert.equal(netTrust.isTrustedOrigin(['https://memoq.example.com:443'], 'https://memoq.example.com'), true,
  'an explicit default port matches the implicit one');
assert.equal(netTrust.isTrustedOrigin(['https://memoq.example.com'], 'https://sub.memoq.example.com'), false,
  'an entry never covers a subdomain');
assert.equal(netTrust.isTrustedOrigin(['https://memoq.example.com'], 'http://memoq.example.com'), false,
  'an entry never covers another scheme');
assert.equal(netTrust.isTrustedOrigin(['https://memoq.example.com'], 'https://memoq.example.com:8443'), false,
  'an entry never covers another port');
assert.equal(netTrust.isTrustedOrigin(['nonsense', 42, null], 'https://memoq.example.com'), false,
  'malformed entries are ignored');

// --- certificate labels ----------------------------------------------------
assert.deepEqual(
  netTrust.certLabel({ issuerName: 'CN=Corp Root CA,O=Example', subjectName: 'CN=memoq.example.com' }),
  { issuer: 'Corp Root CA', subject: 'memoq.example.com' },
);
assert.deepEqual(netTrust.certLabel(null), { issuer: '', subject: '' });

// --- certificate log tags (P2-10) -------------------------------------------
const tagA = netTrust.originTag('https://MemoQ.Example.com/memoqweb?x=1');
assert.match(tagA, /^[0-9a-f]{8}$/, 'originTag is a stable 8-char hex tag');
assert.equal(tagA, netTrust.originTag('https://memoq.example.com/other'), 'scheme/host case and path do not change the tag');
assert.notEqual(tagA, netTrust.originTag('https://memoq.example.com:8443/memoqweb'), 'another port gets another tag');
assert.notEqual(tagA, netTrust.originTag('http://memoq.example.com/memoqweb'), 'another scheme gets another tag');
assert.notEqual(tagA, netTrust.originTag('https://other.example.com/memoqweb'), 'another host gets another tag');
assert.equal(netTrust.originTag('file:///tmp/x'), '', 'non-http(s) has no origin tag');
assert.equal(netTrust.originTag('nonsense'), '');
assert.equal(netTrust.textTag('CN=Demo'), netTrust.textTag('CN=Demo'), 'textTag is stable');
assert.match(netTrust.textTag('CN=Demo'), /^[0-9a-f]{8}$/);
assert.notEqual(netTrust.textTag('CN=Demo'), netTrust.textTag('CN=Other'));
assert.equal(netTrust.textTag(''), '');

// --- User-Agent ------------------------------------------------------------
const macUa = netTrust.buildUserAgent({ platform: 'darwin', chromeVersion: '138.0.7204.251' });
assert.match(macUa, /Macintosh; Intel Mac OS X/);
assert.doesNotMatch(macUa, /Windows/, 'macOS must not claim Windows');
assert.match(macUa, /Chrome\/138\.0\.7204\.251 /, 'the Chrome token matches the real Chromium build');

const winUa = netTrust.buildUserAgent({ platform: 'win32', chromeVersion: '138.0.7204.251' });
assert.match(winUa, /Windows NT 10\.0; Win64; x64/, 'Windows keeps its validated token');
assert.doesNotMatch(winUa, /Macintosh/);

const linuxUa = netTrust.buildUserAgent({ platform: 'linux', chromeVersion: '138.0.7204.251' });
assert.match(linuxUa, /X11; Linux x86_64/);
assert.doesNotMatch(linuxUa, /Windows|Macintosh/);

assert.match(
  netTrust.buildUserAgent({ platform: 'darwin', chromeVersion: '138.0.0.0', macVersion: '15.1.1' }),
  /Mac OS X 15_1_1/,
  'the macOS version comes from the system, not a frozen 10_15_7',
);
assert.match(netTrust.buildUserAgent({ platform: 'darwin' }), /Chrome\/\d+\.\d+\.\d+\.\d+ /,
  'a missing Chromium version still yields a versioned UA');

// --- host wiring -----------------------------------------------------------
const handlerBody = (name) => {
  const after = main.split(`app.on('${name}'`)[1] || '';
  return after.split("app.on('")[0];
};
const certBody = handlerBody('certificate-error');
assert.ok(certBody.length > 0, "main registers a 'certificate-error' handler");
assert.match(certBody, /netTrust\.isTrustedOrigin\(readAppConfig\(\)\.trusted_origins/, 
  'acceptance reads the origin whitelist from the app config');
assert.match(certBody, /contents\.session !== profile/, 'only the engine profile is subject to this policy');
assert.match(certBody, /issuer/, 'the log names the certificate issuer');
assert.match(certBody, /const originTag = netTrust\.originTag\(url\)/,
  'the log carries only a stable origin tag, never the customer host');
assert.match(certBody, /const subjectTag = netTrust\.textTag\(label\.subject\)/,
  'the certificate subject (often the host name) is also logged as a hash tag');
assert.match(certBody, /origin: originTag, originTag/, 'origin/originTag both carry the hash, not the host');
assert.match(certBody, /subject: subjectTag, subjectTag/, 'subject/subjectTag both carry the hash, not the host');
assert.doesNotMatch(certBody, /\borigin\s*[,:]\s*origin\b/, 'no raw normalized origin is logged');
assert.doesNotMatch(certBody, /\bsubject\s*:\s*label\.subject\b/, 'no raw certificate subject is logged');
assert.match(certBody, /callback\(trusted\)/, 'the decision is a single explicit boolean');
assert.doesNotMatch(certBody, /callback\(true\)/, 'no unconditional accept path');
assert.match(main, /installNetworkTrust\(profile\)/, 'the handler is installed for the shared profile');
assert.match(main, /SERAPI_UA/, 'the engine User-Agent can still be overridden per run');
assert.match(main, /netTrust\.buildUserAgent\(\{/, 'the default UA is built per platform');
assert.match(main, /macVersion: systemVersion/, 'main passes the real system version into the UA');
assert.match(main, /process\.getSystemVersion/, 'the macOS version comes from process.getSystemVersion()');
// The user-facing hint has to name the file, the override and the key, or the
// message says "untrusted" and gives no way out.
assert.match(engineErrors, /~\/\.serapi\/app\.json/, 'the hint names the config file');
assert.match(engineErrors, /SERAPI_CONFIG_PATH/, 'the hint names the path override');
assert.match(engineErrors, /trusted_origins/, 'the hint names the config key');

console.log('NET_TRUST_CONTRACT: PASS');
