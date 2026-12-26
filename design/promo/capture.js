// Capture the Serapi promo screenshots from a running workspace.
//
//  1. Start Serapi (installed or dev) with the smoke-test document open and a
//     Chromium remote-debugging port, e.g.
//       Serapi.exe --remote-debugging-port=9228 --remote-allow-origins=http://127.0.0.1:9228
//     Use a disposable profile: the script replaces the workspace state (memory only).
//  2. node design/promo/capture.js
//  3. python design/promo/compose.py
//
// The script reloads the workspace page, applies the synthetic demo state from
// state.js (built from the test document text; all names/metadata are synthetic),
// and writes raw/hero-raw.png and raw/qa-raw.png. It never saves to memoQ.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const WebSocket = require(path.join(ROOT, 'electron', 'node_modules', 'ws'));
const port = Number(process.env.SERAPI_CDP_PORT || process.argv[2] || 9228);
const rawDir = path.join(__dirname, 'raw');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getJson(route) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: route }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (err) { reject(err); } });
    }).on('error', reject);
  });
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

let seq = 0;
function call(ws, method, params) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const onMessage = (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id !== id) return;
      ws.off('message', onMessage);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    };
    ws.on('message', onMessage);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(ws, expression) {
  const res = await call(ws, 'Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true, userGesture: true,
  });
  if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 600));
  return res.result ? res.result.value : undefined;
}

async function screenshot(ws, out) {
  const res = await call(ws, 'Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
  console.log('shot:', path.basename(out), fs.statSync(out).size, 'bytes');
}

(async () => {
  const targets = await getJson('/json');
  const page = targets.find((t) => t.type === 'page' && /workspace\/index\.html/.test(t.url));
  if (!page) throw new Error('workspace target not found; start the app with --remote-debugging-port');

  const ws = await connect(page.webSocketDebuggerUrl);
  await call(ws, 'Runtime.enable', {});
  await call(ws, 'Page.enable', {});

  // Fresh boot of the real test document, then the synthetic demo state.
  await call(ws, 'Page.reload', { ignoreCache: true });
  await wait(5000);
  const state = fs.readFileSync(path.join(__dirname, 'state.js'), 'utf8');
  const report = await evaluate(ws, state);
  console.log('state:', report);
  if (!report || !/"segments":10\b/.test(report)) {
    throw new Error('demo state did not apply; is the smoke-test document loaded (segments 11 and 17 needed)?');
  }

  fs.mkdirSync(rawDir, { recursive: true });
  await screenshot(ws, path.join(rawDir, 'hero-raw.png')); // Reference tab (state.js ends there)

  await evaluate(ws, `(async () => {
    document.querySelector('#railTabQa').click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return 'qa';
  })()`);
  await screenshot(ws, path.join(rawDir, 'qa-raw.png'));

  console.log('done. Reload the workspace (Ctrl+R) to leave the demo state.');
  ws.close();
})().catch((err) => {
  console.error('CAPTURE_ERROR', err.message);
  process.exit(1);
});
