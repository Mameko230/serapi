// Audit regression for "save drafts and switch document" (2026-12-26 hardening).
// P0-03: a non-current dirty row has no editor DOM, so document-switch saved its
// draft with null tokens. Restoring that draft left the server tgtRuns in place
// and the editor projection showed the OLD server text instead of the draft
// (including lost Tag identity). Drives the real document-switch, autosave
// manager, persistence core, draft restore payload and tag projection modules.
// Synthetic row ids/text only.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DOC_URL = 'https://example.test/projects/p/docs/d';
const WS = path.join(__dirname, '..', 'electron', 'workspace');

const context = {
  window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise,
  setTimeout, clearTimeout, URL, Map, Set,
  document: { querySelector: () => null, addEventListener: () => {}, removeEventListener: () => {} },
};
context.window = context;
vm.createContext(context);
for (const file of ['run-lines.js', 'row-core.js', 'tag-render.js', 'persistence-core.js', 'local-edit-state.js', 'autosave-manager.js', 'document-switch.js']) {
  vm.runInContext(fs.readFileSync(path.join(WS, file), 'utf8'), context, { filename: file });
}

// Real tag owner instance (pure projection; no DOM rendering is exercised).
const tagRender = context.window.SerapiTagRender.create({
  document: context.document,
  esc: (value) => String(value == null ? '' : value),
  state: { currentLine: 0 },
  uiConfig: {},
  tagRuleFor: () => ({ kind: 'tag' }),
  tagDisplayValue: () => '',
  isNewlineTag: () => false,
});

const P = context.window.SerapiPersistenceCore;
const L = context.window.SerapiLocalEditState;

function deferred() {
  let resolve;
  const promise = new Promise((res) => { resolve = res; });
  return { promise, resolve };
}

function appFunctionSource(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `app function ${name} exists`);
  const brace = source.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced function ${name}`);
}

function makeApplyDraftPayload() {
  const app = fs.readFileSync(path.join(WS, 'app.js'), 'utf8');
  const cleared = [];
  const restoreContext = {
    console,
    tokensToRuns: (tokens) => tagRender.tokensToRuns(tokens),
    statusAuthority: { clear: (key) => cleared.push(key) },
  };
  vm.createContext(restoreContext);
  vm.runInContext(appFunctionSource(app, 'applyDraftPayload') + '\nthis.__applyDraftPayload = applyDraftPayload;', restoreContext);
  return { apply: restoreContext.__applyDraftPayload, cleared };
}

function makeSwitchHarness(segments, state) {
  const drafts = new Map();
  const savedCalls = [];
  const draftStore = {
    data: drafts,
    length: 0,
    key(i) { return Array.from(drafts.keys())[i]; },
    getItem(key) { return drafts.has(key) ? drafts.get(key) : null; },
    setItem(key, value) { drafts.set(key, String(value)); },
    removeItem(key) { drafts.delete(key); },
  };
  const note = { textContent: '' };
  const saveDraft = (seg, lines, tokens) => {
    const payload = P.serializeDraft(seg, lines, tokens);
    if (!payload) return false;
    draftStore.setItem(P.draftStorageKey(seg, DOC_URL), payload);
    return true;
  };
  const autosave = context.window.SerapiAutosaveManager.create({
    delay: 280,
    setTimeout,
    clearTimeout,
    readLines: () => ['current row text'],
    readTokens: () => [{ t: 'text', v: 'current row text' }],
    saveDraft,
    getDocumentUrl: () => DOC_URL,
    getNote: () => note,
  });
  const switchStorage = {
    data: {},
    getItem(key) { return this.data[key] || null; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  const api = context.window.SerapiDocumentSwitch.create({
    document: { querySelector: () => null },
    window: context.window,
    storage: switchStorage,
    saveDraftNow: (seg, lines, tokens) => {
      savedCalls.push({ key: String(seg.key), lines: lines === undefined ? null : lines.slice(), tokens: tokens === undefined ? 'undefined' : tokens });
      autosave.saveNow(seg, lines, tokens);
    },
    clearDraft: (seg) => draftStore.removeItem(P.draftStorageKey(seg, DOC_URL)),
    getSegments: () => segments,
    getState: () => state,
    getCurrentDocumentUrl: () => DOC_URL,
    getHomeConfig: () => ({ memoq_url: 'https://example.test' }),
    taskPicker: { tasks: [], loading: false, expanded: new Set(), seq: 0 },
    rememberTaskProject: () => {}, waitForEngineReady: async () => true,
    cachedWorkspaceRows: () => null, clearWorkspaceForUnavailableDocument: () => {},
    refreshWorkspaceFromEngine: async () => {}, closeTaskPicker: () => {},
    refreshWorkspaceForDocumentSwitch: async () => true,
    beginDocumentSwitch: () => true, endDocumentSwitch: () => {},
    openTaskPicker: async () => {}, toast: () => {},
  });
  return { api, draftStore, drafts, savedCalls, note };
}

async function switchSaveRestoresNonCurrentTagDraft() {
  const tagToken = { t: 'tag', name: 'x-tag', display: '1', attrs: { name: 'x-tag', output: '1', NumID: '2' } };
  const localRuns = [[
    { t: 'text', v: 'local ' },
    { t: 'tag', label: '1', name: 'x-tag', token: tagToken },
    { t: 'text', v: 'end' },
  ]];
  const currentRow = {
    no: 1, key: 'k1', src: 'current source', srcLines: ['current source'],
    srcRuns: [[{ t: 'text', v: 'current source' }]],
    tgt: 'current row text', tgtLines: ['current row text'], tgtRuns: [[{ t: 'text', v: 'current row text' }]],
    _serverTgt: 'server current', _dirty: true, _userEdited: true, status: 'edited',
  };
  const dirtyRow = {
    no: 2, key: 'k2', src: 'source text', srcLines: ['source text'],
    srcRuns: [[{ t: 'text', v: 'source text' }]],
    tgt: 'local end', tgtLines: ['local end'], tgtRuns: localRuns,
    _serverTgt: 'server old', _dirty: true, _userEdited: true, status: 'edited',
  };
  const segments = [currentRow, dirtyRow];
  const state = { current: 0, currentLine: 0 };
  const h = makeSwitchHarness(segments, state);

  // Remembered "save drafts" choice → perform() flushes all dirty rows.
  h.api.rememberChoice('save');
  await h.api.perform('save');
  assert.strictEqual(h.savedCalls.length, 2, 'both dirty rows are flushed before the task picker opens');
  assert.strictEqual(h.savedCalls[0].key, 'k1');
  assert.strictEqual(h.savedCalls[0].lines, null, 'the current row still uses the DOM-backed saveDraftNow(seg) form');
  assert.strictEqual(h.savedCalls[1].key, 'k2');
  assert.ok(Array.isArray(h.savedCalls[1].tokens), 'the non-current dirty row passes tokens rebuilt from its tgtRuns');
  assert.ok(h.savedCalls[1].tokens.some((token) => token && token.t === 'tag' && token.name === 'x-tag'),
    'the passed tokens keep the Tag identity');

  const draftKey = P.draftStorageKey(dirtyRow, DOC_URL);
  assert.ok(h.drafts.has(draftKey), 'the non-current draft is persisted under the document-scoped row key');
  const stored = JSON.parse(h.drafts.get(draftKey));
  assert.ok(Array.isArray(stored.tokens) && stored.tokens.some((token) => token && token.t === 'tag' && token.name === 'x-tag'),
    'the persisted draft envelope stores the Tag tokens (not tokens:null)');
  assert.deepStrictEqual(stored.lines, ['local end']);

  // Re-open the document: the fresh server row still carries the OLD server text
  // and runs. Restoring the draft must project the draft text/tags, not the old
  // server runs.
  const freshRow = {
    no: 2, key: 'k2', src: 'source text', srcLines: ['source text'],
    srcRuns: [[{ t: 'text', v: 'source text' }]],
    tgt: 'server old', tgtLines: ['server old'], tgtRuns: [[{ t: 'text', v: 'server old' }]],
    status: 'edited', _serverTgt: 'server old',
  };
  const data = P.normalizeDraft(JSON.parse(h.drafts.get(draftKey)));
  const plan = P.planDraftRestore(freshRow, data, tagRender.tokensToCleanText);
  assert.strictEqual(plan.action, 'restore', 'the draft is restorable against the unchanged server baseline');
  assert.ok(Array.isArray(plan.tokens) && plan.tokens.some((token) => token && token.t === 'tag' && token.name === 'x-tag'),
    'the restore plan still carries the Tag tokens');
  assert.strictEqual(plan.joined, 'local end');

  const restored = makeApplyDraftPayload();
  assert.strictEqual(restored.apply(freshRow, plan), true, 'the real applyDraftPayload accepts the plan');
  const projected = tagRender.cleanText(freshRow, 'tgt');
  assert.strictEqual(projected.joined, 'local end',
    'after restore the editor projection shows the draft text, not the stale server text');
  assert.deepStrictEqual(Array.from(projected.lines), ['local end']);
  const flatRuns = [];
  for (const line of tagRender.runsFor(freshRow, 'tgt')) {
    for (const run of line) flatRuns.push(run);
  }
  assert.ok(flatRuns.some((run) => run && run.t === 'tag' && run.name === 'x-tag'),
    'the restored tgtRuns still contain the Tag run');
  // The runs->tokens path used by document-switch is the canonical owner.
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(L.tokensFromRuns(freshRow.tgtRuns))),
    JSON.parse(JSON.stringify(plan.tokens)),
    'document-switch and local-edit-state agree on the runs<->tokens projection');
}

(async () => {
  await switchSaveRestoresNonCurrentTagDraft();
  console.log('AUDIT_WRITE_DRAFT_TOKENS_TEST: PASS (non-current Tag draft survives save-and-switch restore)');
})().catch((error) => {
  console.error(error && (error.stack || error));
  process.exitCode = 1;
});
