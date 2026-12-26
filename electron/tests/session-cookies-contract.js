// Session-cookie persistence helpers + host wiring. Offline, any platform.
//
// memoQ's login cookies carry no expiry; Chromium drops them on exit. The host
// re-sets exactly those cookies once with a lifetime. These assertions pin the
// two properties that make that safe: values are never rewritten, and a cookie
// that already has a lifetime is left alone.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sc = require('../session-cookies');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');

// --- what counts as a session cookie ---------------------------------------
assert.equal(sc.isSessionCookie({ name: 'a', value: '1' }), true, 'no expiry means session');
assert.equal(sc.isSessionCookie({ name: 'a', value: '1', expirationDate: 0 }), true);
assert.equal(sc.isSessionCookie({ name: 'a', value: '1', expirationDate: 4102444800 }), false,
  'a cookie that already expires is left alone');
assert.equal(sc.isSessionCookie(null), false);

// --- url reconstruction ----------------------------------------------------
assert.equal(sc.cookieUrl({ domain: '.memoq.example.com', path: '/', secure: true }),
  'https://memoq.example.com/');
assert.equal(sc.cookieUrl({ domain: 'memoq.example.com', path: 'memoqweb', secure: false }),
  'http://memoq.example.com/memoqweb');
assert.equal(sc.cookieUrl({ domain: '', path: '/' }), '', 'no domain, no url');

// --- selection -------------------------------------------------------------
const jar = [
  { name: 'CSRF-TOKEN', value: 'x', domain: '.memoq.example.com', path: '/', secure: true },
  { name: '.mQWeb.AspNetCore.Cookies', value: 'y', domain: '.memoq.example.com', path: '/', secure: true, httpOnly: true },
  { name: 'old', value: '', domain: '.memoq.example.com', path: '/' },
  { name: 'kept', value: 'z', domain: '.memoq.example.com', path: '/', expirationDate: 4102444800 },
];
const jarWithDeletion = jar.concat([
  { name: 'gone', value: 'x', domain: '.memoq.example.com', path: '/', expirationDate: 1795999900 },
]);
const allowedHosts = sc.cookieHostsFromUrls(['https://memoq.example.com/memoqweb']);
const picked = sc.sessionCookiesToPromote(jarWithDeletion, allowedHosts);
assert.equal(picked.length, 2, 'empty values, expired cookies and persistent cookies are skipped');
assert.deepEqual(picked.map((item) => item.cookie.name), ['CSRF-TOKEN', '.mQWeb.AspNetCore.Cookies']);
assert.ok(picked.every((item) => item.url === 'https://memoq.example.com/'));
assert.deepEqual(sc.sessionCookiesToPromote(null), []);
assert.deepEqual(sc.sessionCookiesToPromote(jarWithDeletion), [],
  'no allowed-host list fails closed (legacy call cannot promote everything)');

// --- trusted-host scoping (P2-01) ------------------------------------------
const mixedJar = jarWithDeletion.concat([
  { name: 'SSO_SESSION', value: 'sso', domain: 'login.microsoftonline.com', path: '/', secure: true },
  { name: 'other', value: 'o', domain: '.example.org', path: '/' },
  { name: 'sub', value: 's', domain: 'evil.memoq.example.com', path: '/' },
]);
const trustedPicked = sc.sessionCookiesToPromote(mixedJar, allowedHosts);
assert.deepEqual(trustedPicked.map((item) => item.cookie.name), ['CSRF-TOKEN', '.mQWeb.AspNetCore.Cookies'],
  'third-party SSO/OAuth cookies and untrusted subdomains are never promoted');
assert.equal(trustedPicked.some((item) => item.cookie.domain !== '.memoq.example.com'), false);
assert.equal(sc.sessionCookiesToPromote(
  [{ name: 'SSO_SESSION', value: 'sso', domain: 'login.microsoftonline.com', path: '/', secure: true }],
  allowedHosts).length, 0, 'an SSO host outside the memoQ allowlist is left session-scoped');
assert.deepEqual(sc.cookieHostsFromUrls(['https://Tenant.MemoqWorld.com/memoqweb']).slice().sort(),
  ['memoqworld.com', 'tenant.memoqworld.com'],
  'memoQ hosted tenants also allow the shared .memoqworld.com parent cookie domain');
assert.equal(sc.sessionCookiesToPromote(
  [{ name: '.mQWeb.AspNetCore.Cookies', value: 'v', domain: '.memoqworld.com', path: '/', secure: true }],
  sc.cookieHostsFromUrls(['https://tenant.memoqworld.com/memoqweb'])).length, 1,
  'a memoQ hosted tenant keeps its parent-domain login cookie');
assert.deepEqual(sc.cookieHostsFromUrls(['https://memoq.example.com/memoqweb', 'not-a-url', 'file:///x']),
  ['memoq.example.com'], 'only http(s) origins contribute cookie hosts');
assert.equal(sc.isTrustedCookieHost('.memoq.example.com', allowedHosts), true);
assert.equal(sc.isTrustedCookieHost('memoq.example.com', allowedHosts), true);
assert.equal(sc.isTrustedCookieHost('example.com', allowedHosts), false,
  'a broader parent domain is not implicitly trusted');
assert.equal(sc.isTrustedCookieHost('memoq.example.com.evil.test', allowedHosts), false);

// --- payload ---------------------------------------------------------------
const now = 1796000000;
const payload = sc.persistentPayload(jar[1], 'https://memoq.example.com/', now);
assert.equal(payload.expirationDate, now + sc.DEFAULT_TTL_DAYS * 24 * 60 * 60);
assert.equal(payload.value, 'y', 'the value is copied, never rewritten');
assert.equal(payload.domain, undefined, 'a host-only cookie is not widened to the whole site');
assert.equal(
  sc.persistentPayload({ name: 'a', value: '1', domain: '.memoq.example.com', hostOnly: false }, 'https://memoq.example.com/', now).domain,
  '.memoq.example.com',
  'a domain cookie keeps its scope',
);
assert.equal(payload.path, '/');
assert.equal(payload.secure, true);
assert.equal(payload.httpOnly, true);
assert.equal(payload.sameSite, undefined, 'unspecified sameSite is not invented');
assert.equal(sc.persistentPayload({ name: 'a', value: '1', sameSite: 'lax' }, 'https://h/', now).sameSite, 'lax');
assert.equal(
  sc.persistentPayload({ name: 'a', value: '1' }, 'https://h/', now, 1).expirationDate,
  now + 24 * 60 * 60,
  'the ttl is honoured',
);

// --- ttl knob --------------------------------------------------------------
assert.equal(sc.ttlDaysFromEnv('7'), 7);
assert.equal(sc.ttlDaysFromEnv('0'), sc.DEFAULT_TTL_DAYS, 'zero falls back to the default');
assert.equal(sc.ttlDaysFromEnv(''), sc.DEFAULT_TTL_DAYS);
assert.equal(sc.ttlDaysFromEnv(undefined), sc.DEFAULT_TTL_DAYS);
assert.equal(sc.ttlDaysFromEnv('nope'), sc.DEFAULT_TTL_DAYS);

// --- host wiring -----------------------------------------------------------
assert.match(main, /require\('\.\/session-cookies'\)/, 'main uses the helper');
assert.match(main, /profile\.cookies\.on\('changed'/, 'cookie changes trigger a promotion pass');
assert.match(main, /scheduleSessionCookiePromotion\(engine\.webContents\.session/, 
  'a finished engine load triggers a promotion pass');
assert.match(main, /cookies\.flushStore\(\)/, 'promoted cookies are flushed to disk');
assert.match(main, /if \(!pending\.length\) return;/, 'no write happens when nothing needs promoting');
assert.match(main, /ttlDaysFromEnv\(process\.env\[sessionCookies\.TTL_ENV\]\)/,
  'the TTL comes from SERAPI_COOKIE_TTL_DAYS');
assert.match(main, /cookiePromotePending/, 'a change that lands mid-pass is run again instead of dropped');
assert.match(main, /sessionCookiesToPromote\(all, trustedCookieHosts\(\)\)/,
  'the host passes the trusted memoQ cookie-host allowlist into the promoter');
assert.match(main, /function trustedCookieHosts\(\)/, 'trusted cookie hosts are derived on the host');
assert.match(main, /cookieHostsFromUrls\(urls\)/, 'hosts come from the configured server URLs');

console.log('SESSION_COOKIES_CONTRACT: PASS');
