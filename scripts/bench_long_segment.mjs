#!/usr/bin/env node
// Reproducible 5000-code-unit single-segment Chromium benchmark.
// Start an isolated dev Electron first:
//   SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1 electron . --remote-debugging-port=9225 --no-sandbox
// Then run: node scripts/bench_long_segment.mjs --port 9225
// It injects only synthetic tests/fixtures/long-segment-5000.json and one synthetic TB hit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const portArg = process.argv.find((arg) => arg.startsWith('--port='));
const port = Number(portArg ? portArg.slice(7) : 9225);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'long-segment-5000.json'), 'utf8'));

async function targets() {
  return (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json());
}

async function attach(match) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const page = (await targets()).find((entry) => entry.type === 'page' && entry.url.includes(match));
    if (page) {
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
      let sequence = 0;
      const pending = new Map();
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.id && pending.has(message.id)) {
          pending.get(message.id)(message);
          pending.delete(message.id);
        }
      };
      const send = (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++sequence;
        pending.set(id, (message) => (message.error
          ? reject(new Error(method + ': ' + JSON.stringify(message.error)))
          : resolve(message.result)));
        ws.send(JSON.stringify({ id, method, params }));
      });
      const evaljs = async (expression, awaitPromise = false) => {
        const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
        if (result.exceptionDetails) throw new Error('page eval: ' + JSON.stringify(result.exceptionDetails).slice(0, 500));
        return result.result.value;
      };
      return { send, evaljs, close: () => ws.close() };
    }
    await sleep(250);
  }
  throw new Error('CDP target not found: ' + match);
}

function patchExpression() {
  return `(() => {
    const api = window.__md && window.__md.api;
    if (!api) throw new Error('fixture-api page is required');
    const src = ${JSON.stringify(fixture.src)}, tgt = ${JSON.stringify(fixture.tgt)}, rowId = ${JSON.stringify(fixture.rowId)};
    api.listRows = () => ({ ok: true, total: 1, source: 'new-api', rows: [{ rowNo: 1, rowId, src, tgt, status: 'partiallyEdited', tmRate: 0, locked: false }] });
    api.readSegment = (id) => ({ ok: true, rowId: String(id), rowNo: 1, locked: false, srcTokens: [{ t: 'text', v: src }], tokens: [{ t: 'text', v: tgt }] });
    return true;
  })()`;
}

function setCaretExpression(offset) {
  return `(() => {
    const root = document.querySelector('#codePane .target-editor'), target = document.querySelector('#codePane .target-text');
    if (!root || !target) throw new Error('target editor missing');
    root.focus();
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode(), remaining = ${offset}, chosen = null;
    while (node) { if (remaining <= node.nodeValue.length) { chosen = node; break; } remaining -= node.nodeValue.length; node = walker.nextNode(); }
    if (!chosen) throw new Error('caret offset outside target text');
    const range = document.createRange(); range.setStart(chosen, remaining); range.collapse(true);
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); return true;
  })()`;
}

function setCaretAtEndExpression() {
  return `(() => {
    const root = document.querySelector('#codePane .target-editor'), target = document.querySelector('#codePane .target-text');
    if (!root || !target) throw new Error('target editor missing');
    root.focus();
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode(), last = node;
    while (node) { last = node; node = walker.nextNode(); }
    if (!last) throw new Error('target has no text node');
    const range = document.createRange(); range.setStart(last, last.nodeValue.length); range.collapse(true);
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); return true;
  })()`;
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

const engine = await attach('fixture-api.html');
await engine.evaljs(patchExpression());
if ((await engine.evaljs('typeof window.__mdLint')) !== 'object') {
  const lint = fs.readFileSync(path.join(ROOT, 'bridge', 'lint.js'), 'utf8').replace(/^\s*export\s+/gm, '');
  await engine.evaljs(lint);
}
engine.close();

let workspace = await attach('workspace/index.html');
await workspace.send('Page.reload', { ignoreCache: true });
workspace.close();
workspace = await attach('workspace/index.html');
let ready = null;
for (let attempt = 0; attempt < 120 && !ready; attempt += 1) {
  await sleep(200);
  try {
    ready = await workspace.evaljs(`(() => { const seg = segments[state.current] || {};
      return { rows: segments.length, no: seg.no, detail: !!seg._detailLoaded, loading: !!seg._loading, switching: engineSync.isDocumentSwitching() }; })()`);
    if (!(ready && ready.rows === 1 && ready.no === 1 && ready.detail && !ready.loading && !ready.switching)) ready = null;
  } catch (_) { ready = null; }
}
if (!ready) throw new Error('long-segment fixture did not become ready');
await workspace.send('Page.bringToFront');
await workspace.evaljs(`(() => {
  try { hitsManager.invalidate(); } catch (_) {}
  hitsLoading = false; hitsError = '';
  hits = [{ type: 'TB', rate: '术语', res: 'Synthetic terms', src: '攻撃力', tgt: '攻击力', tbName: 'Synthetic Terms', tbGuid: 'synthetic-guid', entryId: 'synthetic-entry', readOnly: false }];
  state.hitFilter = 'all'; renderHits(); applyTermHighlights({ force: true });
  window.__benchEvents = [];
  if (window.__benchObserver) window.__benchObserver.disconnect();
  window.__benchObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (entry.name === 'input' || entry.name === 'keydown') window.__benchEvents.push({ name: entry.name, duration: Math.round(entry.duration) });
  });
  window.__benchObserver.observe({ type: 'event', buffered: false, durationThreshold: 0 });
  return true;
})()`);
await sleep(150);

const events = (name) => workspace.evaljs(`window.__benchEvents.filter((entry) => entry.name === ${JSON.stringify(name)}).map((entry) => entry.duration)`);
const punct = await workspace.evaljs(`(() => { const out = []; for (let i = 0; i < 3; i += 1) {
  const t0 = performance.now(); getPunctuationViewController().render(); out.push(Number((performance.now() - t0).toFixed(2))); } return out; })()`);
const highlightCounts = await workspace.evaljs(`(() => { const src = CSS.highlights.get('serapi-term-src'), tgt = CSS.highlights.get('serapi-term-tgt');
  return { src: src ? src.size : 0, tgt: tgt ? tgt.size : 0 }; })()`);

await workspace.evaljs(setCaretAtEndExpression());
await workspace.evaljs('window.__benchEvents = []');
for (const ch of 'abcdefghijkl') { await workspace.send('Input.insertText', { text: ch }); await sleep(75); }
const inputEvents = await events('input');

await workspace.evaljs(setCaretExpression(2500));
await workspace.evaljs('window.__benchEvents = []');
for (const type of ['keyDown', 'keyUp']) await workspace.send('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
await sleep(100);
const arrowEvents = await events('keydown');
await workspace.evaljs('window.__benchEvents = []');
await workspace.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
await workspace.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
await sleep(100);
const selectAllEvents = await events('keydown');

const scroll = await workspace.evaljs(`new Promise((resolve) => {
  const pane = document.querySelector('#codePane'), max = Math.max(0, pane.scrollHeight - pane.clientHeight);
  let frame = 0, last = 0; const deltas = [];
  function step(now) {
    if (last) deltas.push(now - last); last = now;
    pane.scrollTop = max * Math.min(1, frame / 120); frame += 1;
    if (frame < 120) requestAnimationFrame(step);
    else { const sorted = deltas.slice().sort((a, b) => a - b);
      const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
      resolve({ avg: Number((deltas.reduce((sum, value) => sum + value, 0) / deltas.length).toFixed(1)),
        p50: Number(q(0.5).toFixed(1)), p95: Number(q(0.95).toFixed(1)), max: Number(Math.max(...deltas).toFixed(1)) }); }
  }
  requestAnimationFrame(step);
})`, true);

await workspace.evaljs(`(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector('#codePane .target-text'));
  const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); return true; })()`);
await workspace.evaljs('window.__benchEvents = []');
let plain = fixture.tgt.replace(/[。、，,\s]/g, '');
while (plain.length < 5000) plain += plain;
await workspace.send('Input.insertText', { text: plain.slice(0, 5000) });
await sleep(250);
const replaceEvents = await events('input');

console.log(JSON.stringify({
  fixture: { srcLength: fixture.src.length, tgtLength: fixture.tgt.length,
    termOccurrences: { src: (fixture.src.match(/攻撃力/g) || []).length, tgt: (fixture.tgt.match(/攻击力/g) || []).length } },
  termHighlightRanges: highlightCounts,
  punctuationRepaintMs: punct, punctuationRepaintMedianMs: median(punct),
  singleInputEventMs: inputEvents, singleInputMedianMs: median(inputEvents),
  arrowKeydownMs: arrowEvents, selectAllKeydownMs: selectAllEvents,
  scrollFrameMs: scroll, replaceAllInputMs: replaceEvents,
}, null, 2));
workspace.close();
