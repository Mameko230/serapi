// TM detail: valid source, inline TM-source diff, TM target, structure note.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number, Intl, Uint16Array };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8'), context);
const V = context.window.SerapiHitsView.create({
  document: { querySelector: () => null, createElement: () => ({ innerHTML: '' }) },
  $: () => null,
  state: { selectedHit: 0 },
  selectHits: () => [], visibleHits: () => [], visibleHitRows: () => [],
  hitsRenderSignature: () => '', hitTagStats: () => ({ tags: 0, newlines: 0 }),
  hitDomKey: () => 'k', termBaseDisplayName: () => '', tmHitSameDocument: () => false,
  isNewlineTag: (name) => name === 'mq:ch',
  runsFor: () => [[{ t: 'text', v: 'old' }]],
  esc: (v) => String(v).replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  selectHit() {}, insertHit() {}, jumpToTmHit() {}, renderHitDetail() {},
  bindHitsEmptyActions() {}, scheduleTermHighlights() {}, requestTermBaseNames() {},
  isLoading: () => false, getError: () => '',
});
const seg = { src: 'Hello old', srcRuns: [[{ t: 'text', v: 'Hello old' }]] };
const hit = { type: 'TM', rate: 81, src: 'Hello new', srcTokens: [{ t: 'text', v: 'Hello new' }] };
const html = V.tmDetailHtml(hit, seg, '<span>Hello old</span>', '<span>译文</span>');
assert.ok(html.includes('当前原文'));
assert.ok(html.includes('TM 原文文本'));
assert.ok(html.includes('TM 译文文本'));
assert.ok(html.includes('tm-inline-add'));
assert.ok(html.includes('tm-inline-del') && html.includes('Hello'));
assert.ok(!html.includes('<span>Hello old</span>'), 'current rich HTML is replaced by real-text diff rows');
assert.ok(html.includes('<span>译文</span>'));

// ---------------------------------------------------------------------------
// Hits detail owner: TB detail reuse (+ project sourceLang on fallback) and
// token validation/fallback for TM previews (real hits-detail.js).
// ---------------------------------------------------------------------------
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-detail.js'), 'utf8'), context);

const projectInfo = { sourceLang: 'en-US', targetLang: 'zh-CN' };
const engineCalls = [];
const pendingTbDetails = new Map();
let tbReqSeq = 0;
const pillCalls = [];
const selectedHits = [];
const hitDetail = context.window.SerapiHitsDetail.create({
  document: { querySelector: () => null },
  $: () => null,
  esc: (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  getState: () => ({ selectedHit: 0, current: 0 }),
  selectHits: () => selectedHits,
  getSegments: () => [],
  hitIdentity: (hit) => String(hit && (hit.entryId || hit.id) || ''),
  hitTagStats: () => ({ tags: 0, newlines: 0 }),
  hitTokenLabel: (token) => String(token && ((token.display && token.display.text) || token.display || token.name) || ''),
  termBaseDisplayName: () => 'Synthetic TB',
  getTbDetailPrefs: () => ({ languages: true, definitions: true, examples: true }),
  getTbDetailPending: () => pendingTbDetails,
  nextTbDetailReq: () => { tbReqSeq += 1; return 'tb-' + tbReqSeq; },
  getProjectInfo: () => projectInfo,
  invokeEngineApi: async (...args) => {
    engineCalls.push(args);
    return { ok: true, value: { ok: true } };
  },
  hitsView: V,
  sourceInlineHtml: () => '',
  renderTagPill: (run, rule, info, focusable) => {
    pillCalls.push({ run, rule, info, focusable });
    return `<pill>${run.label}</pill>`;
  },
  tagRuleFor: () => ({ kind: 'synthetic' }),
  f3PairInfo: () => new Map(),
  tagSignature: () => '',
  tagDisplayValue: () => '',
  isNewlineTag: (name) => name === 'mq:ch',
  sourceTokensFromRuns: () => [],
  isProjectNewlineToken: () => false,
});

// --- TB detail reuses the hit's embedded detail, no old endpoint call ------
const embeddedDetail = {
  sourceLang: 'en', targetLang: 'zh',
  languageDetails: [
    { code: 'en', terms: ['alpha'] },
    { code: 'zh', terms: ['阿尔法'] },
  ],
};
const hitWithDetail = {
  type: 'TB', tbGuid: 'tb-guid-1', entryId: 'entry-1', src: 'alpha', tgt: '阿尔法',
  detail: embeddedDetail,
};
hitDetail.requestTbDetail(hitWithDetail);
assert.strictEqual(hitWithDetail._tbDetail, embeddedDetail,
  'a TB hit that already carries detail reuses it as _tbDetail');
assert.strictEqual(hitWithDetail._tbDetailLoading, false,
  'reused detail is not marked as loading');
assert.strictEqual(engineCalls.length, 0,
  'no termDetailReq is sent when the hit payload already has TB detail');
assert.strictEqual(pendingTbDetails.size, 0, 'no pending TB-detail request is registered');
assert.strictEqual(hitDetail.requestTbDetail(hitWithDetail), undefined);

// --- Without embedded detail: old endpoint gets project source/target lang -
const hitNoDetail = { type: 'TB', tbGuid: 'tb-guid-2', entryId: 'entry-2', src: 'beta', tgt: '贝塔' };
hitDetail.requestTbDetail(hitNoDetail);
assert.strictEqual(engineCalls.length, 1, 'a TB hit without embedded detail requests the old endpoint');
assert.strictEqual(engineCalls[0][0], 'termDetailReq');
const reqArgs = engineCalls[0][1];
assert.strictEqual(reqArgs[0], 'tb-detail-tb-1', 'the detail request uses a fresh request token');
assert.strictEqual(reqArgs[1].tbGuid, 'tb-guid-2');
assert.strictEqual(reqArgs[1].entryId, 'entry-2');
assert.strictEqual(reqArgs[1].sourceLang, 'en-US', 'the fallback request uses the project sourceLang');
assert.strictEqual(reqArgs[1].targetLang, 'zh-CN', 'the fallback request uses the project targetLang');
assert.strictEqual(reqArgs[1].source, 'beta');
assert.strictEqual(reqArgs[1].target, '贝塔');
assert.strictEqual(hitNoDetail._tbDetailLoading, true);
assert.strictEqual(pendingTbDetails.get('tb-detail-tb-1'), hitNoDetail, 'the pending request maps back to the hit');

// In-flight request is single-flight; non-TB or incomplete hits do not request.
hitDetail.requestTbDetail(hitNoDetail);
assert.strictEqual(engineCalls.length, 1, 'a hit already loading TB detail is not requested twice');
hitDetail.requestTbDetail({ type: 'TM', tbGuid: 'x', entryId: 'y' });
hitDetail.requestTbDetail({ type: 'TB', src: 'a', tgt: 'b' });
assert.strictEqual(engineCalls.length, 1, 'non-TB or incomplete TB hits never call termDetailReq');

// --- TM token validation: matching token text renders tokens/tag pills -----
assert.strictEqual(hitDetail.detailBodyHtml('<x>\na'),
  '&lt;x&gt;<span class="tm-newline" title="换行">↵</span>a',
  'detailBodyHtml escapes HTML and renders newlines as a visible marker');

const matchedHit = {
  src: 'A [x] B',
  srcTokens: [
    { t: 'text', v: 'A ' }, { t: 'text', v: ' B' },
    { t: 'tag', name: 'mq:rxt', display: { text: '[x]' } },
  ],
};
assert.strictEqual(hitDetail.hitSourcePreview(matchedHit).includes('<pill>[x]</pill>'), true,
  'matching tokens strip the tag label from hit.src before comparing and keep the tag pill');
assert.ok(hitDetail.hitSourcePreview(matchedHit).includes('data-token-index="0"'),
  'validated tokens render the token structure');

// Split text tokens / whitespace differences still match; tag labels are stripped.
pillCalls.length = 0;
const splitHit = {
  src: 'Hello [rxt] world',
  srcTokens: [
    { t: 'text', v: 'Hello ' },
    { t: 'tag', name: 'mq:rxt', display: { text: '[rxt]' } },
    { t: 'text', v: 'world' },
  ],
};
assert.ok(hitDetail.hitSourcePreview(splitHit).includes('<pill>[rxt]</pill>'),
  'a tag label present only in the list display string is stripped before matching');
assert.strictEqual(pillCalls.length, 1, 'one tag token is rendered through the shared pill owner');
assert.strictEqual(pillCalls[0].run.t, 'tag');
assert.strictEqual(pillCalls[0].run.name, 'mq:rxt');
assert.strictEqual(pillCalls[0].run.label, '[rxt]');
assert.strictEqual(pillCalls[0].focusable, true);

// Mismatched token text: fall back to plain escaped source, no tag HTML leaks.
const mismatchedHit = {
  src: 'Hello world',
  srcTokens: [{ t: 'text', v: 'Wrong text' }, { t: 'tag', name: 'mq:rxt', display: { text: '[x]' } }],
};
const fallbackHtml = hitDetail.hitSourcePreview(mismatchedHit);
assert.strictEqual(fallbackHtml, 'Hello world',
  'tokens that do not match hit.src are discarded and the plain fallback is used');
assert.ok(!fallbackHtml.includes('tag-pill') && !fallbackHtml.includes('f3-token'),
  'a mismatched token stream never renders tag pills');

// Missing tokens also fall back to plain text; a null source stays empty.
assert.strictEqual(hitDetail.hitSourcePreview({ src: 'No tokens' }), 'No tokens');
assert.strictEqual(hitDetail.hitSourcePreview({ src: null, srcTokens: [] }), '');
assert.strictEqual(hitDetail.hitTargetPreview({ tgt: 'Only target', tgtTokens: [] }), 'Only target');

// A mismatched source containing newlines falls back with visible newline markers.
const newlineFallback = hitDetail.hitSourcePreview({
  src: 'line1\nline2',
  srcTokens: [{ t: 'text', v: 'other' }],
});
assert.ok(newlineFallback.includes('line1') && newlineFallback.includes('line2'));
assert.ok(newlineFallback.includes('tm-newline'), 'the fallback keeps newline rendering visible');
assert.ok(!newlineFallback.includes('\n'), 'raw newlines are not left in the rendered fragment');

// A validated token stream with a newline token renders the newline marker.
const newlineTokenHit = {
  src: 'ab',
  srcTokens: [{ t: 'text', v: 'a' }, { t: 'newline' }, { t: 'text', v: 'b' }],
};
const newlineTokenHtml = hitDetail.hitSourcePreview(newlineTokenHit);
assert.ok(newlineTokenHtml.includes('f3-newline') && newlineTokenHtml.includes('&#8629;'),
  'a validated newline token renders the token newline marker');

// Target side uses the same validation and fallback.
assert.strictEqual(hitDetail.hitTargetPreview({ tgt: 'Alpha' }), 'Alpha');
assert.ok(hitDetail.hitTargetPreview({
  tgt: 'Alpha [t] Beta',
  tgtTokens: [{ t: 'text', v: 'Alpha ' }, { t: 'tag', display: { text: '[t]' } }, { t: 'text', v: ' Beta' }],
}).includes('<pill>[t]</pill>'), 'the target side validates and renders tag tokens too');
assert.ok(pillCalls.some((call) => call.run.label === '[t]'));

console.log('HITS_DETAIL_TEST: PASS');
