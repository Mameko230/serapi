// Engine networking policy shared by the host and the offline contract test.
//
// QtWebEngine brings a native certificate prompt with it; Electron does not. A
// memoQ server with a self-signed or private-CA certificate therefore fails
// before the login form is drawn (ERR_CERT_AUTHORITY_INVALID / -202) unless the
// host answers `certificate-error`. The policy is deny-by-default: only an
// origin listed in the app config's `trusted_origins` is accepted. Every
// decision logs the error, trusted flag, issuer and stable 8-char tags for the
// origin/subject — never the customer host name itself.

const crypto = require('node:crypto');
const DEFAULT_MAC_OS = '10_15_7';

function normalizeOrigin(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  let url;
  try {
    url = new URL(text);
  } catch (_) {
    return '';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host) return '';
  const shown = host.includes(':') ? `[${host}]` : host;
  const defaultPort = url.protocol === 'https:' ? 443 : 80;
  const port = url.port ? Number(url.port) : defaultPort;
  if (!port || Number.isNaN(port)) return '';
  return `${url.protocol}//${shown}${port === defaultPort ? '' : `:${port}`}`;
}

// Exact match only: a whitelist entry never covers a subdomain, another port or
// another scheme. Anything else has to be added on purpose.
function isTrustedOrigin(list, value) {
  const wanted = normalizeOrigin(value);
  if (!wanted || !Array.isArray(list)) return false;
  return list.some((entry) => normalizeOrigin(entry) === wanted);
}

function shortName(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const common = /(?:^|[,/])\s*CN=([^,/]+)/i.exec(text);
  return (common ? common[1] : text).trim().slice(0, 120);
}

function certLabel(certificate) {
  return {
    issuer: shortName(certificate && certificate.issuerName),
    subject: shortName(certificate && certificate.subjectName),
  };
}

// Stable 8-hex tag for a certificate origin/subject (sha256 prefix). The same
// host always yields the same tag, so diagnostics can still tell "same server"
// apart without writing the customer host name into logs.
function textTag(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 8);
}

function originTag(value) {
  const origin = normalizeOrigin(value);
  return origin ? textTag(origin) : '';
}

// memoQ picks its editor from the User-Agent, so the Chrome token has to match
// the real Chromium build. The OS part has to be truthful as well: claiming
// Windows on macOS is both wrong and a debugging trap.
function buildUserAgent({ platform, chromeVersion, macVersion } = {}) {
  const chrome = String(chromeVersion || '').trim() || '158.0.0.0';
  let os;
  if (platform === 'darwin') {
    // macOS version comes from process.getSystemVersion(), so the UA does not
    // claim 10_15_7 forever; UA strings use underscores (15_1_1, not 15.1.1).
    const version = String(macVersion || DEFAULT_MAC_OS).replace(/\./g, '_');
    os = `Macintosh; Intel Mac OS X ${version}`;
  } else if (platform === 'win32') {
    os = 'Windows NT 10.0; Win64; x64';
  } else {
    os = 'X11; Linux x86_64';
  }
  return `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36`;
}

module.exports = {
  normalizeOrigin,
  isTrustedOrigin,
  certLabel,
  textTag,
  originTag,
  buildUserAgent,
};
