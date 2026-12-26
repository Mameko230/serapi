// Structural redaction for diagnostic logs (SERAPI_NET_LOG / SERAPI_DEBUG).
//
// Pure Node helpers (no Electron imports) so the same behaviour is unit-tested
// offline. Host names, ports, userinfo, query strings and fragments are always
// dropped. Project/document identifiers are replaced by position, not by
// shape: any value in `/projects/<x>/docs/<y>` becomes `<project>`/`<doc>` even
// when the server uses a readable name or a short id instead of a GUID. Other
// GUIDs and long hex ids become `<guid>`/`<id>`.

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LONG_HEX_RE = /^[0-9a-f]{16,}$/i;
const BODY_LIMIT = 400;

function redactPathname(pathname) {
  const segments = String(pathname || '').split('/');
  const out = [];
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    const previous = i > 0 ? String(segments[i - 1] || '').toLowerCase() : '';
    // Structural: the value after `projects` / `docs` is always an identifier,
    // whatever characters (or short id / human name) the route uses.
    if (previous === 'projects') { out.push('<project>'); continue; }
    if (previous === 'docs') { out.push('<doc>'); continue; }
    if (GUID_RE.test(segment)) { out.push('<guid>'); continue; }
    if (LONG_HEX_RE.test(segment)) { out.push('<id>'); continue; }
    out.push(segment);
  }
  return out.join('/');
}

// `https://host/memoqweb/editor/projects/<project>/docs/<doc>/rows?x=1`
// → `https://<host>/memoqweb/editor/projects/<project>/docs/<doc>/rows?<query>`
function redactRequestUrl(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '<unparsable-url>';
    const path = redactPathname(parsed.pathname);
    return `${parsed.protocol}//<host>${path}${parsed.search ? '?<query>' : ''}`;
  } catch (_) { return '<unparsable-url>'; }
}

function redactRelativePath(raw) {
  try {
    const parsed = new URL(String(raw || ''), 'https://placeholder.invalid');
    if (parsed.origin !== 'https://placeholder.invalid') return redactRequestUrl(parsed.href);
    return redactPathname(parsed.pathname) + (parsed.search ? '?<query>' : '');
  } catch (_) { return '<unparsable-url>'; }
}

// Error response bodies can echo the request URL, document GUIDs/names, ids and
// query strings. Redact first, then truncate: slicing a long body first can cut
// a URL or identifier in half so the patterns below no longer recognise it.
function redactResponseBody(raw) {
  let text = String(raw || '').replace(/\s+/g, ' ');
  text = text.replace(/(?:https?:\/\/|\/(?:memoqweb|api)\/)[^\s"'<>]+/gi, (match) => {
    const trailing = (match.match(/[),.;]+$/) || [''])[0];
    const clean = trailing ? match.slice(0, -trailing.length) : match;
    const redacted = /^https?:\/\//i.test(clean) ? redactRequestUrl(clean) : redactRelativePath(clean);
    return redacted + trailing;
  });
  text = text.replace(/\?[^\s"'<>]+/g, '?<query>');
  text = text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<guid>');
  text = text.replace(/\b[0-9a-f]{16,}\b/gi, '<id>');
  return text.slice(0, BODY_LIMIT);
}

// Console/DevTools `source` values are workspace file URLs or absolute paths.
// Keep only the script basename (and never the user-profile path); remote
// sources go through the same URL redaction as request logs.
function redactSourceUrl(raw) {
  const text = String(raw || '');
  if (!text) return '';
  // A bare Windows path (`C:\...\app.js`) must not be parsed as a `c:` URL.
  if (/^[A-Za-z]:[\\/]/.test(text)) {
    const base = text.split(/[\\/]/).filter(Boolean).pop() || '';
    return base ? `<source>/${base.slice(0, 80)}` : '<source>';
  }
  try {
    const parsed = new URL(text);
    if (parsed.protocol === 'file:') {
      const parts = decodeURIComponent(parsed.pathname).split('/').filter(Boolean);
      const base = String(parts[parts.length - 1] || '').slice(0, 80);
      return base ? `file://<workspace>/${base}` : 'file://<workspace>';
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return redactRequestUrl(parsed.href);
    return `${parsed.protocol}<redacted>`;
  } catch (_) {
    const base = text.split(/[\\/]/).filter(Boolean).pop() || '';
    return base ? `<source>/${base.slice(0, 80)}` : '<source>';
  }
}

module.exports = { redactRequestUrl, redactResponseBody, redactSourceUrl, redactPathname };
