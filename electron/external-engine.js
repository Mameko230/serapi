// External browser engine (prototype): talk to a QtWebEngine/Chrome page over CDP.
const http = require('node:http');
const WebSocket = require('ws');

function fetchJson(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (err) { reject(err); } });
    }).on('error', reject);
  });
}

async function findPage(port) {
  const targets = await fetchJson(port, '/json');
  const pages = (Array.isArray(targets) ? targets : []).filter((target) => target.type === 'page' && /^https?:/.test(target.url || ''));
  return pages.find((target) => /\/editor\/|Translation\.aspx|webtrans/i.test(target.url)) || pages[0] || null;
}

async function evaluate(port, expression) {
  const page = await findPage(port);
  if (!page) return { ok: false, error: 'external-engine-no-page' };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  return new Promise((resolve) => {
    const timer = setTimeout(() => { try { ws.close(); } catch (_) {} resolve({ ok: false, error: 'external-engine-timeout' }); }, 15000);
    ws.on('open', () => {
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
    });
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch (_) { return; }
      if (msg.id !== 1) return;
      clearTimeout(timer);
      try { ws.close(); } catch (_) {}
      if (msg.error) { resolve({ ok: false, error: String(msg.error.message || msg.error) }); return; }
      const result = msg.result && msg.result.result;
      if (!result) { resolve({ ok: false, error: 'external-engine-empty' }); return; }
      if (result.exceptionDetails) { resolve({ ok: false, error: String(result.exceptionDetails.text || 'external-engine-exception') }); return; }
      resolve({ ok: true, value: result.value });
    });
    ws.on('error', (err) => { clearTimeout(timer); resolve({ ok: false, error: String(err && err.message || err) }); });
  });
}

async function invoke(port, method, args, documentUrl) {
  const routeGuard = documentUrl
    ? 'if (location.href !== ' + JSON.stringify(documentUrl) + ') return { ok: false, error: "document-changed" };'
    : '';
  const expression = `(async () => {
    try {
      ${routeGuard}
      const api = window.__md && window.__md.api;
      const fn = api && api[${JSON.stringify(method)}];
      if (typeof fn !== 'function') return { ok: false, error: 'missing-api' };
      return { ok: true, value: await fn(...${JSON.stringify(Array.isArray(args) ? args : [])}) };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  })()`;
  const result = await evaluate(port, expression);
  if (!result.ok) return result;
  return result.value || { ok: false, error: 'external-engine-empty' };
}

async function lint(port, payload) {
  const expression = `(function () {
    try {
      if (!window.__mdLint || typeof window.__mdLint.analyze !== 'function') return { ok: false, error: 'missing-lint' };
      return window.__mdLint.analyze(${JSON.stringify(payload)});
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  })()`;
  const result = await evaluate(port, expression);
  if (!result.ok) return result;
  return { ok: true, result: result.value };
}

module.exports = { invoke, lint, findPage };
