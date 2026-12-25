// Document-switch regression: native progress must be reset for the new
// document and a fresh rowMeta request must bypass the throttle.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, Date, JSON, Object, Array, String, Number, Math, Set, Map, Promise,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'page-meta.js'), 'utf8'), context);

let current = 'doc-A';
let file = 'fixture-a';
let chars = 111;
let langPair = 'ja → zh';
const renderCalls = [];
const refreshCalls = [];
let clearCalls = 0;
let applyCalls = 0;
let connectionCalls = 0;
const labels = {};
function element(name) {
  if (!labels[name]) labels[name] = { textContent: '', style: {}, querySelector: () => null, appendChild() {} };
  return labels[name];
}
const document = {
  querySelector(selector) { return selector.startsWith('.') ? element(selector) : null; },
};
const ctx = {
  currentDocumentUrl: current,
  documentGeneration: 0,
  projectInfo: { file: '', sourceLang: '', targetLang: '' },
  nativeProgress: null, nativeCounts: null,
  nativeProgressAt: 0, nativeProgressAttemptAt: 0,
  termBaseNameByGuid: {}, termBaseLookupPending: false, termBaseLookupDone: false,
};
const host = {
  async invokeEngineApi(name) {
    assert.strictEqual(name, 'pageMeta');
    return { ok: true, value: { ok: true, project: 'fixture-project', file, languages: [langPair] } };
  },
  async projectInfo() { return { ok: true, file, sourceLang: 'ja', targetLang: 'zh', counts: { characters: chars } }; },
};
const api = context.window.SerapiPageMeta.create({
  document, window: context.window, ctx,
  clearTmReturn: () => { clearCalls += 1; },
  applyFontSettings: () => { applyCalls += 1; },
  renderNativeProgress: () => { renderCalls.push({ progress: ctx.nativeProgress, at: ctx.nativeProgressAt }); },
  refreshNativeProgress: (force) => { refreshCalls.push(!!force); return Promise.resolve(true); },
  setConnectionState: () => { connectionCalls += 1; },
});
context.serapiHost = host;
ctx.ctx = undefined;

(async () => {
  await api.refreshPageMeta();
  assert.strictEqual(ctx.projectInfo.file, 'fixture-a');
  assert.strictEqual(labels['.col-label.source'].textContent, '原文 · 日本語 ',
    'source column label follows the project language metadata');
  assert.strictEqual(labels['.col-label.target'].textContent, '译文 · 中文 ',
    'target column label follows the project language metadata');
  assert.deepStrictEqual(refreshCalls, [false], 'same-document metadata refresh is not forced');

  // A→B switch: old doc was deep, new file differs. Show no old progress and
  // force a fresh request even if the previous rowMeta throttle is still hot.
  current = 'doc-B'; file = 'fixture-b'; chars = 222; ctx.currentDocumentUrl = current; ctx.documentGeneration = 1;
  langPair = 'en → zh';
  ctx.nativeProgress = { progress: { completed: 126253, all: 199076, unit: 'characters', percentage: 63 } };
  ctx.nativeCounts = { characters: 199076 };
  ctx.nativeProgressAt = 123456; ctx.nativeProgressAttemptAt = 123000;
  const rendersBefore = renderCalls.length;
  await api.refreshPageMeta();
  assert.strictEqual(ctx.projectInfo.file, 'fixture-b', 'new document metadata must be committed');
  assert.strictEqual(labels['.col-label.source'].textContent, '原文 · English ',
    'source column label updates when the new document language differs');
  assert.strictEqual(ctx.nativeProgress, null, 'old translated progress must be cleared');
  assert.strictEqual(ctx.nativeProgressAt, 0);
  assert.strictEqual(ctx.nativeProgressAttemptAt, 0);
  assert.ok(clearCalls >= 1);
  assert.strictEqual(refreshCalls[refreshCalls.length - 1], true, 'rowMeta refresh is forced after a document switch');
  assert.strictEqual(renderCalls.length, rendersBefore + 1, 'footer renders once with cleared progress');
  assert.strictEqual(renderCalls[renderCalls.length - 1].progress, null);
  assert.strictEqual(renderCalls[renderCalls.length - 1].at, 0);

  // Same file name, different document URL must still reset progress.
  current = 'doc-C'; ctx.currentDocumentUrl = current; ctx.documentGeneration = 2; chars = 333;
  ctx.nativeProgress = { progress: { completed: 9, all: 10, unit: 'characters', percentage: 90 } };
  ctx.nativeProgressAt = 55; ctx.nativeProgressAttemptAt = 44;
  await api.refreshPageMeta();
  assert.strictEqual(ctx.projectInfo.file, 'fixture-b');
  assert.strictEqual(ctx.nativeProgress, null, 'document identity (not only file name) clears progress');
  assert.strictEqual(refreshCalls[refreshCalls.length - 1], true);

  // A stale pageMeta response from the previous document must not execute the
  // state reset or commit its old metadata after the URL has changed.
  let release;
  const oldMeta = host.invokeEngineApi;
  host.invokeEngineApi = () => new Promise((resolve) => { release = resolve; });
  ctx.currentDocumentUrl = 'doc-D'; ctx.documentGeneration = 3; current = 'doc-D';
  const pending = api.refreshPageMeta();
  ctx.currentDocumentUrl = 'doc-E'; ctx.documentGeneration = 4;
  release({ ok: true, value: { ok: true, project: 'old', file: 'old-file', languages: [] } });
  await pending;
  assert.strictEqual(ctx.projectInfo.file, 'fixture-b', 'stale response must not change the new document metadata');
  host.invokeEngineApi = oldMeta;

  console.log('PAGE_META_PROGRESS_TEST: PASS');
})().catch((err) => { console.error(err && err.stack || err); process.exit(1); });
