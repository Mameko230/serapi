// Keep the memoQ login across a restart.
//
// memoQ issues its session as cookies without an expiry (`CSRF-TOKEN`,
// `.mQWeb.AspNetCore.Cookies`, `X-CSRF-TOKEN`). Chromium treats those as
// session cookies and drops them on a normal exit, so the next launch asks for
// the password again. QtWebEngine solved this with ForcePersistentCookies; the
// Electron equivalent is to re-set each cookie once with an expiry, which
// Chromium then keeps in its own store.
//
// Kept free of `electron` imports so the contract test can run offline.

const DEFAULT_TTL_DAYS = 30;
// Shared computers and lost laptops are the reason this is a knob and not a
// constant buried in the code: `SERAPI_COOKIE_TTL_DAYS=7` shortens it, and the
// README documents the trade-off of turning a session login into a persistent
// one in the first place.
const TTL_ENV = 'SERAPI_COOKIE_TTL_DAYS';

function cookieUrl(cookie) {
  const domain = String(cookie.domain || '').replace(/^\./, '');
  if (!domain) return '';
  const scheme = cookie.secure ? 'https' : 'http';
  const path = String(cookie.path || '/');
  return `${scheme}://${domain}${path.startsWith('/') ? path : `/${path}`}`;
}

function isSessionCookie(cookie) {
  if (!cookie) return false;
  const expires = Number(cookie.expirationDate);
  // No expiry at all means "session". A zero or a past timestamp is a deletion
  // marker from the server, never something to write back as a live login.
  return !Number.isFinite(expires) || expires <= 0;
}

function ttlDaysFromEnv(value) {
  const days = Number(String(value == null ? '' : value).trim());
  return Number.isFinite(days) && days > 0 ? days : DEFAULT_TTL_DAYS;
}

function normalizeCookieHost(domain) {
  return String(domain || '').trim().replace(/^\./, '').replace(/^\[|\]$/g, '').toLowerCase();
}

// Allowed cookie domains come from the user's configured memoQ server URLs.
// Exact hosts are accepted (Electron reports `.host` for domain cookies, which
// normalizes to the same value). For memoQ's hosted `*.memoqworld.com` tenants
// the shared parent domain is also accepted, because memoQ may set its login
// cookie on `.memoqworld.com`.
function cookieHostsFromUrls(urls) {
  const hosts = new Set();
  for (const raw of (Array.isArray(urls) ? urls : [])) {
    try {
      const parsed = new URL(String(raw || ''));
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const host = normalizeCookieHost(parsed.hostname);
      if (!host) continue;
      hosts.add(host);
      if (host === 'memoqworld.com' || host.endsWith('.memoqworld.com')) hosts.add('memoqworld.com');
    } catch (_) {}
  }
  return Array.from(hosts);
}

function isTrustedCookieHost(domain, allowedHosts) {
  const host = normalizeCookieHost(domain);
  if (!host) return false;
  const list = allowedHosts instanceof Set
    ? Array.from(allowedHosts)
    : (Array.isArray(allowedHosts) ? allowedHosts : []);
  for (const allowed of list) {
    if (normalizeCookieHost(allowed) === host) return true;
  }
  return false;
}

// Returns the cookies that must be written back with an expiry. Values stay
// untouched; only the lifetime changes. Empty values are deletions and are
// skipped so a logout is not resurrected as a persistent cookie. Only cookies
// for memoQ's trusted hosts are promoted; third-party SSO/OAuth session
// cookies (login.microsoftonline.com, ...) are left session-scoped. Passing no
// allowlist fails closed.
function sessionCookiesToPromote(cookies, allowedHosts) {
  if (!Array.isArray(cookies)) return [];
  const out = [];
  for (const cookie of cookies) {
    if (!cookie || !cookie.name || !cookie.value) continue;
    if (!isSessionCookie(cookie)) continue;
    if (!isTrustedCookieHost(cookie.domain, allowedHosts)) continue;
    const url = cookieUrl(cookie);
    if (!url) continue;
    out.push({ cookie, url });
  }
  return out;
}

function persistentPayload(cookie, url, nowSeconds, ttlDays) {
  const now = Number.isFinite(nowSeconds) ? nowSeconds : Math.floor(Date.now() / 1000);
  const days = Number.isFinite(ttlDays) && ttlDays > 0 ? ttlDays : DEFAULT_TTL_DAYS;
  const payload = {
    url,
    name: String(cookie.name),
    value: String(cookie.value),
    path: String(cookie.path || '/'),
    secure: !!cookie.secure,
    httpOnly: !!cookie.httpOnly,
    expirationDate: now + days * 24 * 60 * 60,
  };
  // A host-only cookie must stay host-only: passing `domain` would widen it to
  // the whole site and create a second cookie next to the original instead of
  // replacing it (seen as duplicate CSRF-TOKEN entries). Electron exposes the
  // distinction as `hostOnly`, not as a leading dot in `domain`.
  if (cookie.hostOnly === false && cookie.domain) payload.domain = String(cookie.domain);
  if (cookie.sameSite && cookie.sameSite !== 'unspecified') payload.sameSite = cookie.sameSite;
  return payload;
}

module.exports = {
  DEFAULT_TTL_DAYS,
  TTL_ENV,
  ttlDaysFromEnv,
  isSessionCookie,
  cookieUrl,
  normalizeCookieHost,
  cookieHostsFromUrls,
  isTrustedCookieHost,
  sessionCookiesToPromote,
  persistentPayload,
};
