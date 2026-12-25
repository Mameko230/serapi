// E378: column-aware copy + self-contained clipboard payload + destination-bound paste.
// Pure token pipeline tests plus a tiny fake DOM for line/column selection geometry.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WORKSPACE = path.join(__dirname, '..', 'electron', 'workspace');
const context = {
  window: {}, console, JSON, Object, Array, String, Number, Boolean, Map, Set, Math, Date,
  RegExp, encodeURIComponent, decodeURIComponent, parseInt, isNaN,
};
context.window = context;
vm.createContext(context);
for (const file of ['tag-core.js', 'row-core.js', 'clipboard-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'), context, { filename: file });
}
const T = context.SerapiTagCore;
const R = context.SerapiRowCore;
const Core = context.SerapiClipboardCore;

const symbol = (name, output, display, value) => ({
  type: 2, name, output, inlineTagType: 2, tagType: 2,
  display: { isSpecial: true, text: display },
  attributes: [{ type: 1, name: 'val', value: value === undefined ? display : value }],
});
const rawToken = (sym) => T.canonicalToken({ t: 'tag', name: sym.name, display: sym.display.text, raw: sym });
const isProjectNewline = (token) => !!token && token.name === 'mq:rxt'
  && String(token.display || '') === '<br>';
const escape = (value) => String(value == null ? '' : value)
  .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plainDeps = {
  document: {}, DOMParser: null, resolveTag: () => null,
  renderTag: (token) => `<span class="tag-pill" data-tag-id="render">${escape(token.display)}</span>`,
  escape, TagCore: T, isProjectNewline,
};
const api = Core.create(plainDeps);
const apiFresh = Core.create(plainDeps);
const plain = (value) => JSON.parse(JSON.stringify(value));

const rxtA = symbol('mq:rxt', '7', '${x}', '${x}');
const rxtC = symbol('mq:rxt', '11', '${z}', '${z}');
const ch = symbol('mq:ch', '2', 'br', '\r\n');
const brNewline = symbol('mq:rxt', '9', '<br>', '<br>');
const foreign = symbol('mq:other', '5', 'Q', 'Q');
const isNewlineForRuns = (name, label, token) => T.isNewline(
  token || { t: 'tag', name, display: label }, isProjectNewline);

// ---------------------------------------------------------------------------
// 1. Self-contained v2 payload: full token identity + text in custom MIME and
//    recoverable HTML metadata; no in-memory state between instances.
// ---------------------------------------------------------------------------
const copiedA = T.copyToken(rawToken(rxtA));
const copiedCh = T.copyToken(rawToken(ch));
const payloadTokens = [
  { t: 'text', v: 'A ' }, copiedA, { t: 'newline' },
  { t: 'text', v: 'B' }, copiedCh, { t: 'text', v: 'C' },
];
const payloadText = 'A #7 ${x}\nB\nC';
const payload = api.buildPayload(payloadTokens, payloadText);
assert.ok(payload.fragment.includes('"v":2'), 'fragment payload is explicitly versioned');
assert.ok(!payload.fragment.includes('\\u0000'), 'payload JSON stays text/identity only');
assert.ok(payload.html.includes('data-serapi-fragment='), 'HTML carries recoverable metadata');
assert.ok(payload.html.includes('serapi-fragment:v2:'), 'HTML comment metadata mirror exists');
assert.ok(!JSON.stringify(payload).includes('internalTagClipboard'));

const fromMime = apiFresh.readClipboardData({ fragment: payload.fragment, html: '', text: '' });
assert.strictEqual(fromMime.hasPayload, true);
assert.strictEqual(fromMime.source, 'mime');
assert.deepStrictEqual(Array.from(fromMime.tokens, (t) => t.t), ['text', 'tag', 'newline', 'text', 'tag', 'text']);
const mimeA = fromMime.tokens[1];
const mimeCh = fromMime.tokens[4];
assert.strictEqual(mimeA.name, 'mq:rxt');
assert.strictEqual(mimeA.display, '${x}');
assert.strictEqual(String(mimeA.nativeRef.symbol.output), '7');
assert.strictEqual(JSON.stringify(mimeA.nativeRef.symbol.attributes), JSON.stringify(rxtA.attributes));
assert.strictEqual(mimeCh.name, 'mq:ch');
assert.strictEqual(String(mimeCh.nativeRef.symbol.output), '2');
assert.strictEqual(T.isNewline(mimeCh, isProjectNewline), true);

// A different Core instance (fresh document/window = new app session) recovers
// the same identity from text/html alone; nothing relies on process memory.
const fromHtml = apiFresh.readClipboardData({ fragment: '', html: payload.html, text: '' });
assert.strictEqual(fromHtml.hasPayload, true);
assert.strictEqual(fromHtml.source, 'html');
assert.strictEqual(fromHtml.tokens[1].nativeRef.symbol.output, '7');
assert.strictEqual(fromHtml.tokens[4].nativeRef.symbol.output, '2');
assert.strictEqual(fromHtml.tokens[4].nativeRef.copyOfSource, true);
assert.deepStrictEqual(plain(apiFresh.tokensFromHtml(payload.html).map((t) => t.t)),
  plain(fromHtml.tokens.map((t) => t.t)));
// Comment mirror alone is also recoverable if a sanitizer strips the attribute.
const commentOnly = payload.html.replace(/ data-serapi-fragment="[^"]*"/, '');
assert.strictEqual(apiFresh.readClipboardData({ html: commentOnly, text: '' }).hasPayload, true,
  'HTML comment metadata mirror round-trips without the wrapper attribute');

// Legacy v1 MIME is still parsed (tokens only); garbage and other versions fail.
const legacy = api.parseFragmentPayload(JSON.stringify({ v: 1, tokens: [{ t: 'text', v: 'x' }] }));
assert.ok(legacy && legacy.tokens[0].v === 'x');
assert.strictEqual(api.parseFragmentPayload(JSON.stringify({ v: 99, tokens: [] })), null);
assert.strictEqual(api.parseFragmentPayload('{not json'), null);

// Generic external HTML / data-tag-id pills must NOT become Tags, and text/plain
// never contains serialized token data.
const foreignHtml = '<span class="tag-pill f3-tag" data-tag-id="tg-src-a">#7 ${x}</span> hello';
assert.strictEqual(api.parseHtmlPayload(foreignHtml), null);
assert.strictEqual(api.tokensFromHtml(foreignHtml).length, 0);
const generic = api.readClipboardData({ fragment: '', html: foreignHtml, text: '' });
assert.strictEqual(generic.hasPayload, false);
assert.strictEqual(generic.source, 'plain');
assert.strictEqual(generic.tokens.length, 0);
assert.ok(generic.text.includes('hello') && !generic.text.includes('data-tag-id'));
const genericWithPlain = api.readClipboardData({ html: foreignHtml, text: 'external text' });
assert.strictEqual(genericWithPlain.hasPayload, false);
assert.strictEqual(genericWithPlain.text, 'external text');
const sanitized = api.sanitizeHtml(foreignHtml);
assert.ok(!sanitized.includes('tag-pill') && !sanitized.includes('data-tag-id'),
  'foreign HTML is reduced to text; pill chrome is stripped');

// ---------------------------------------------------------------------------
// 2. Paste validation against the CURRENT destination source.
// ---------------------------------------------------------------------------
const dstRxt = rawToken(symbol('mq:rxt', '107', '${x}', '${x}'));
const dstCh = rawToken(symbol('mq:ch', '202', 'br', '\r\n'));
const destination = [
  { t: 'text', v: 'Hi ' }, dstRxt, { t: 'text', v: ' there ' }, dstCh, { t: 'text', v: 'end' },
];
const pastedOrdinary = T.copyToken(rawToken(symbol('mq:rxt', '7', '${x}', '${x}')));
const pastedCh = T.copyToken(rawToken(symbol('mq:ch', '99', 'br', '\r\n')));
const pastedForeign = T.copyToken(rawToken(foreign));
const prepared = api.preparePasteTokens([
  { t: 'text', v: 'A ' }, pastedOrdinary,
  { t: 'text', v: ' B ' }, pastedForeign,
  { t: 'text', v: ' C' }, pastedCh,
  { t: 'text', v: ' D' },
], destination);
assert.strictEqual(prepared.skipped, 1, 'exactly the unmatched ordinary Tag is skipped');
assert.strictEqual(prepared.ordinarySkipped, 1);
assert.strictEqual(prepared.newlineSkipped, 0);
assert.deepStrictEqual(Array.from(prepared.tokens, (t) => t.t),
  ['text', 'tag', 'text', 'tag', 'text']);
const boundOrdinary = prepared.tokens[1];
assert.strictEqual(boundOrdinary.name, 'mq:rxt');
assert.strictEqual(String(boundOrdinary.nativeRef.symbol.output), '107',
  'pasted Tag binds to the destination source identity, not the source segment copy');
const boundNewline = prepared.tokens[3];
assert.strictEqual(boundNewline.name, 'mq:ch');
assert.strictEqual(T.isNewline(boundNewline, isProjectNewline), true);
assert.strictEqual(String(boundNewline.nativeRef.symbol.output), '202',
  'newline Tag uses the destination source newline template');
assert.strictEqual(boundNewline.nativeRef.copyOfSource, true);
assert.strictEqual(prepared.tokens.map((t) => (t.t === 'text' ? t.v : '')).join(''), 'A  B  C D',
  'surrounding text still inserts when a Tag is skipped');
assert.ok(!prepared.tokens.some((t) => t.name === 'mq:other'),
  'foreign write-back fallback is NOT inserted unbound');

// Newline Tag without a destination source newline -> plain newline + count.
const destinationNoNewline = [{ t: 'text', v: 'Hi ' }, dstRxt];
const noNewline = api.preparePasteTokens([
  { t: 'text', v: 'A' }, pastedCh, { t: 'text', v: 'B' },
], destinationNoNewline);
assert.deepStrictEqual(plain(noNewline.tokens), [
  { t: 'text', v: 'A' }, { t: 'newline' }, { t: 'text', v: 'B' },
]);
assert.strictEqual(noNewline.skipped, 1);
assert.strictEqual(noNewline.newlineSkipped, 1);
assert.ok(!noNewline.tokens.some((t) => t.t === 'tag'), 'unbound newline Tag is not inserted');
assert.strictEqual(R.tokensToRuns(noNewline.tokens, isNewlineForRuns).length, 2,
  'plain fallback newline still spans two visual lines');

// Different newline kind is also unmatched (no guessing across kinds).
const dstBr = rawToken(symbol('mq:rxt', '9', '<br>', '<br>'));
const mismatch = api.preparePasteTokens([{ t: 'text', v: 'A' }, pastedCh, { t: 'text', v: 'B' }],
  [{ t: 'text', v: 'S' }, dstBr]);
assert.strictEqual(mismatch.tokens[1].t, 'newline');
assert.strictEqual(mismatch.tokens[1].token, undefined);
assert.strictEqual(mismatch.skipped, 1);
const matchedBr = api.preparePasteTokens([
  { t: 'text', v: 'A' }, T.copyToken(rawToken(symbol('mq:rxt', '19', '<br>', '<br>'))), { t: 'text', v: 'B' },
], [{ t: 'text', v: 'S' }, dstBr]);
assert.strictEqual(matchedBr.skipped, 0);
assert.strictEqual(String(matchedBr.tokens[1].nativeRef.symbol.output), '9');
assert.strictEqual(T.isNewline(matchedBr.tokens[1], isProjectNewline), true);

// Generic {t:"newline"} carries no Tag identity: never counted as skipped.
const plainNewline = api.preparePasteTokens([
  { t: 'text', v: 'A' }, { t: 'newline' }, { t: 'text', v: 'B' },
], destination);
assert.strictEqual(plainNewline.skipped, 0);
assert.strictEqual(plainNewline.tokens[1].t, 'newline');
assert.strictEqual(plainNewline.tokens[1].token, undefined);

// All tags skipped -> empty token stream, count preserved for the toast.
const allSkipped = api.preparePasteTokens([pastedForeign], destination);
assert.strictEqual(allSkipped.tokens.length, 0);
assert.strictEqual(allSkipped.skipped, 1);

// Plain-text-only fallback inserts no Tags at all.
const plainOnly = api.readClipboardData({ fragment: '', html: '', text: 'one\ntwo' });
assert.strictEqual(plainOnly.hasPayload, false);
assert.strictEqual(plainOnly.tokens.length, 0);
assert.strictEqual(plainOnly.text, 'one\ntwo');

// ---------------------------------------------------------------------------
// 3. Fake DOM: per-column line extraction, grid/other-column exclusion.
// ---------------------------------------------------------------------------
const { FakeDocument, FakeRange, FakeElement, div, pill, text } = require('./_clipboard_fake_dom_e378');
const registry = new Map();
const register = (id, token) => { registry.set(id, token); return token; };
const srcA = register('tg-src-a', rawToken(rxtA));
const srcC = register('tg-src-c', rawToken(rxtC));
const tgtA = register('tg-tgt-a', rawToken(rxtA));
const tgtC = register('tg-tgt-c', rawToken(rxtC));
const labelOf = (token) => '#' + token.nativeRef.symbol.output + ' ' + token.display;
const srcA_label = labelOf(srcA);
const srcC_label = labelOf(srcC);
const tgtA_label = labelOf(tgtA);
const tgtC_label = labelOf(tgtC);
const codePane = div('', [], { id: 'codePane' });
const sourceStack = div('b-source-stack');
const sourceTexts = [];
const row0Text0 = text('Alpha ');
const row0LastText = text(' tail');
const row1Text0 = text('Beta ');
const row2Text0 = text('Gamma ');
const row2LastText = text(' end');
function sourceRow(index, textNodes) {
  const sourceText = div('line-text source-text', textNodes);
  sourceTexts.push(sourceText);
  const row = div('code-row', [
    div('line-no', [text(String(index + 1).padStart(2, '0'))]),
    sourceText,
    div('row-divider'),
    div('line-no target-line-no', [text(String(index + 1).padStart(2, '0'))]),
    div('line-text target-gap', []),
    new FakeElement('SPAN', 'line-limit', {}),
  ], { 'data-line': String(index) });
  row.childNodes[5].appendChild(text('TARGET-COUNT-' + (index + 1)));
  return row;
}
sourceStack.appendChild(sourceRow(0, [row0Text0, pill(srcA_label, 'tg-src-a'), row0LastText]));
sourceStack.appendChild(sourceRow(1, [row1Text0]));
sourceStack.appendChild(sourceRow(2, [row2Text0, pill(srcC_label, 'tg-src-c'), row2LastText]));
const numberStack = div('b-target-line-numbers', [
  div('b-target-line-number', [text('01')]),
  div('b-target-line-number', [text('02')]),
  div('b-target-line-number', [text('03')]),
]);
const targetEditor = div('target-editor b-target-editor', [], { id: 'targetEditor' });
const tgt0Text0 = text('T-zero ');
const tgt0LastText = text(' x');
const tgt1Text0 = text('T-one');
const tgt2Text0 = text('T-two ');
const tgt2LastText = text(' y');
function targetLine(index, textNodes) {
  const line = div('line-text target-text target-line b-target-line', textNodes, { 'data-line': String(index) });
  targetEditor.appendChild(line);
  return line;
}
// Chrome leaves a trailing caret-helper <br> in editable lines; it is not content.
const targetLine0 = targetLine(0, [tgt0Text0, pill(tgtA_label, 'tg-tgt-a'), tgt0LastText, new FakeElement('BR')]);
const targetLine1 = targetLine(1, [tgt1Text0, new FakeElement('BR')]);
const targetLine2 = targetLine(2, [tgt2Text0, pill(tgtC_label, 'tg-tgt-c'), tgt2LastText, new FakeElement('BR')]);
codePane.appendChild(sourceStack);
codePane.appendChild(numberStack);
codePane.appendChild(targetEditor);
const fakeDoc = new FakeDocument();
fakeDoc.setRoot(codePane);
const domDeps = {
  document: fakeDoc, DOMParser: null,
  resolveTag: (id) => registry.get(String(id)) || null,
  renderTag: (token) => `<span class="tag-pill" data-tag-id="render">${escape(token.display)}</span>`,
  escape, TagCore: T, isProjectNewline,
};
const domApi = Core.create(domDeps);
const range = (startNode, startOffset, endNode, endOffset) => {
  const r = new FakeRange(fakeDoc);
  r.setStart(startNode, startOffset);
  r.setEnd(endNode, endOffset);
  return r;
};
const summaries = (tokens) => plain(tokens.map((token) => (
  token.t === 'text' ? ['text', token.v]
    : token.t === 'newline' ? ['newline']
      : ['tag', token.name, T.isNewline(token, isProjectNewline) ? 'newline' : 'tag',
        String(token.nativeRef && token.nativeRef.symbol && token.nativeRef.symbol.output || ''),
        token.nativeRef && token.nativeRef.copyOfSource === true ? 'copy' : '']
)));
// Source raw token stream: row0 [Alpha + ordinaryTag + tail] NEWLINE(ch)
// row1 [Beta] NEWLINE(<br> project newline) row2 [Gamma + ordinaryTag + end].
const sourceTokens = [
  { t: 'text', v: 'Alpha ' }, rawToken(rxtA), { t: 'text', v: ' tail' },
  rawToken(ch),
  { t: 'text', v: 'Beta ' },
  rawToken(brNewline),
  { t: 'text', v: 'Gamma ' }, rawToken(rxtC), { t: 'text', v: ' end' },
];
// seg.srcRuns newline shapes ({t:"newline", token} / native newline Tag run)
// preserve their identity through the source raw token projection.
const rawNewlineRuns = [{ t: 'text', v: 'A' }, { t: 'newline', token: rawToken(ch) }, { t: 'text', v: 'B' }];
const rawNewlineTokens = R.rawTokens(rawNewlineRuns);
assert.strictEqual(rawNewlineTokens[1].t, 'tag');
assert.strictEqual(rawNewlineTokens[1].name, 'mq:ch');
assert.strictEqual(String(rawNewlineTokens[1].nativeRef.symbol.output), '2');
const rawCustomRuns = [{ t: 'text', v: 'A' }, { t: 'tag', name: 'mq:rxt', token: rawToken(brNewline) }, { t: 'text', v: 'B' }];
assert.strictEqual(R.rawTokens(rawCustomRuns)[1].name, 'mq:rxt');
assert.strictEqual(T.isNewline(R.rawTokens(rawCustomRuns)[1], isProjectNewline), true);
// 3a. Single-column source selection across three rows, partial first/last.
const sourcePick = domApi.copySelection(range(row0Text0, 2, row2LastText, 2), sourceTokens);
assert.strictEqual(sourcePick.mode, 'source');
assert.deepStrictEqual(summaries(sourcePick.tokens), [
  ['text', 'pha '],
  ['tag', 'mq:rxt', 'tag', '7', 'copy'],
  ['text', ' tail'],
  ['tag', 'mq:ch', 'newline', '2', 'copy'],
  ['text', 'Beta '],
  ['tag', 'mq:rxt', 'newline', '9', 'copy'],
  ['text', 'Gamma '],
  ['tag', 'mq:rxt', 'tag', '11', 'copy'],
  ['text', ' e'],
]);
assert.strictEqual(sourcePick.text, ['pha ' + srcA_label + ' tail', 'Beta ', 'Gamma ' + srcC_label + ' e'].join('\n'));
for (const forbidden of ['Alpha', '01', '02', '03', 'TARGET-COUNT', 'T-zero', 'T-one', 'T-two', 'Beta']) {
  if (forbidden === 'Beta') continue; // middle source row is part of the selection
  assert.ok(!sourcePick.text.includes(forbidden), 'source copy excludes ' + forbidden);
}
assert.ok(!sourcePick.tokens.some((token) => token.t === 'text'
  && /01|02|03|TARGET-COUNT|T-zero|T-one|T-two/.test(token.v)));
// The selected lines produce exactly 3 lines: no phantom blank lines.
const sourceRuns = R.tokensToRuns(sourcePick.tokens, isNewlineForRuns);
assert.strictEqual(sourceRuns.length, 3);
assert.deepStrictEqual(plain(sourceRuns.map((line) => line.filter((run) => run.t === 'text').map((run) => run.v).join(''))),
  ['pha  tail', 'Beta ', 'Gamma  e']);
assert.strictEqual(sourcePick.tokens[sourcePick.tokens.length - 1].t, 'text',
  'trailing newline tokens are trimmed');
// Source copy -> paste into the same destination source: all Tags bind.
const sourcePaste = api.preparePasteTokens(sourcePick.tokens, sourceTokens);
assert.strictEqual(sourcePaste.skipped, 0);
assert.deepStrictEqual(summaries(sourcePaste.tokens).filter((item) => item[0] === 'tag'), [
  ['tag', 'mq:rxt', 'tag', '7', 'copy'],
  ['tag', 'mq:ch', 'newline', '2', 'copy'],
  ['tag', 'mq:rxt', 'newline', '9', 'copy'],
  ['tag', 'mq:rxt', 'tag', '11', 'copy'],
]);

// 3b. Single-column target selection across three target lines.
const targetPick = domApi.copySelection(range(tgt0Text0, 2, tgt2LastText, 2), sourceTokens);
assert.strictEqual(targetPick.mode, 'target');
assert.deepStrictEqual(summaries(targetPick.tokens), [
  ['text', 'zero '],
  ['tag', 'mq:rxt', 'tag', '7', 'copy'],
  ['text', ' x'],
  ['tag', 'mq:ch', 'newline', '2', 'copy'],
  ['text', 'T-one'],
  ['tag', 'mq:rxt', 'newline', '9', 'copy'],
  ['text', 'T-two '],
  ['tag', 'mq:rxt', 'tag', '11', 'copy'],
  ['text', ' y'],
]);
assert.strictEqual(targetPick.text,
  ['zero ' + tgtA_label + ' x', 'T-one', 'T-two ' + tgtC_label + ' y'].join('\n'));
for (const forbidden of ['Alpha', 'Beta', 'Gamma', '01', '02', '03', 'TARGET-COUNT', 'src-a']) {
  assert.ok(!JSON.stringify(targetPick.tokens).includes(forbidden), 'target copy excludes ' + forbidden);
}
assert.strictEqual(R.tokensToRuns(targetPick.tokens, isNewlineForRuns).length, 3);
assert.strictEqual(targetPick.tokens[targetPick.tokens.length - 1].t, 'text');
const targetPaste = api.preparePasteTokens(targetPick.tokens, sourceTokens);
assert.strictEqual(targetPaste.skipped, 0, 'target-copied Tags bind to the destination source');
assert.strictEqual(R.tokensToRuns(targetPaste.tokens, isNewlineForRuns).length, 3);
// Target copy with no source newline template falls back to generic newlines.
const targetNoTemplates = domApi.copySelection(range(tgt0Text0, 0, tgt2LastText, 2), []);
assert.strictEqual(targetNoTemplates.mode, 'target');
assert.strictEqual(targetNoTemplates.tokens.filter((token) => token.t === 'newline').length, 2);
assert.ok(!targetNoTemplates.tokens.some((token) => token.t === 'tag' && T.isNewline(token, isProjectNewline)),
  'generic newline is acceptable when target boundary identity is not stored');
// 3c. Trailing newline trim: selection ends at the start of the next source row.
const trailingPick = domApi.copySelection(range(row0Text0, 0, row1Text0, 0), sourceTokens);
assert.strictEqual(trailingPick.mode, 'source');
assert.strictEqual(R.tokensToRuns(trailingPick.tokens, isNewlineForRuns).length, 1);
assert.strictEqual(trailingPick.tokens[trailingPick.tokens.length - 1].t, 'text');
assert.strictEqual(trailingPick.text, 'Alpha ' + srcA_label + ' tail');
// 3d. Mixed source+target selection -> plain text only, no Tag tokens/HTML payload.
const mixedPick = domApi.copySelection(range(row0Text0, 0, tgt0Text0, 4), sourceTokens);
assert.strictEqual(mixedPick.mode, 'mixed');
assert.strictEqual(mixedPick.tokens.length, 0);
assert.ok(mixedPick.text.includes('Alpha ' + srcA_label + ' tail'));
assert.ok(mixedPick.text.includes('T-ze'));
assert.ok(mixedPick.text.includes('Beta ') && mixedPick.text.includes('Gamma '),
  'whole selection includes the source rows it spans');
assert.ok(!mixedPick.text.includes('01') && !mixedPick.text.includes('TARGET-COUNT')
  && !mixedPick.text.includes('T-one') && !mixedPick.text.includes('T-two'));
assert.strictEqual(mixedPick.text.split('\n').length, 4, 'mixed plain text has no phantom blank lines');
// 3e. Selection entirely inside one Tag pill copies the whole token, not its label text.
const pillSelection = domApi.copySelection(range(row0LastText, 0, row0LastText, 0), sourceTokens);
assert.strictEqual(pillSelection.mode, 'none');
const insidePill = domApi.copySelection(
  range(sourceTexts[0].childNodes[1].childNodes[0], 1, sourceTexts[0].childNodes[1].childNodes[0], 2),
  sourceTokens,
);
assert.strictEqual(insidePill.mode, 'source');
assert.strictEqual(insidePill.tokens.filter((token) => token.t === 'tag').length, 1,
  'a boundary inside a pill includes the whole Tag exactly once');
const insidePillTag = insidePill.tokens.find((token) => token.t === 'tag');
assert.strictEqual(insidePillTag.name, 'mq:rxt');
assert.strictEqual(String(insidePillTag.nativeRef.symbol.output), '7');

// ---------------------------------------------------------------------------
// 4. Behavior: real target-selection copy/cut/paste listeners on the fake DOM.
//    The fake document records the listeners the module registers; events are
//    dispatched through those listeners with a fake Selection/clipboardData.
//    (Chrome exclusion / column picking behavior is asserted in §3 above.)
// ---------------------------------------------------------------------------
const docListeners = {};
const paneListeners = {};
fakeDoc.addEventListener = (type, handler) => {
  (docListeners[type] = docListeners[type] || []).push(handler);
};
codePane.addEventListener = (type, handler) => {
  (paneListeners[type] = paneListeners[type] || []).push(handler);
};
const selection = {
  ranges: [],
  get rangeCount() { return this.ranges.length; },
  get isCollapsed() { return !this.ranges.length || this.ranges[0].collapsed; },
  get anchorNode() { return this.ranges[0] ? this.ranges[0].startContainer : null; },
  getRangeAt(index) { return this.ranges[index]; },
  removeAllRanges() { this.ranges = []; },
  addRange(value) { this.ranges = [value]; },
};
fakeDoc.getSelection = () => selection;
fakeDoc.activeElement = null;
context.document = fakeDoc;
context.getSelection = () => selection;

let execMode = 'ok';
fakeDoc.execCommand = (command) => {
  eventCalls.exec.push(String(command));
  if (execMode === 'throw') throw new Error('execCommand failed');
  return execMode !== 'fail';
};
const eventCalls = {
  insertTokens: [], insertText: [], insertHtml: [], lineBreaks: [], toasts: [],
  exec: [], drafts: [], saved: [], punctuation: 0,
};
const eventSeg = { locked: false };
const eventState = { current: 0, currentLine: 0 };
const statusNote = { textContent: '' };
const targetState = { textContent: '' };
const targetLines = () => targetEditor.childNodes.filter((node) => node.nodeType === 1);

vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'target-selection.js'), 'utf8'), context,
  { filename: 'target-selection.js' });
context.window.SerapiTargetSelection.create({
  document: fakeDoc,
  $: (selector) => (selector === '#codePane' ? codePane
    : (selector === '#statusNote' ? statusNote : (selector === '#targetState' ? targetState : { textContent: '' }))),
  $$: (selector) => fakeDoc.querySelectorAll(selector),
  esc: escape,
  state: eventState,
  getSegments: () => [eventSeg],
  perfOn: false,
  perfAdd: () => {},
  uiConfig: {},
  targetEditorLines: () => targetLines(),
  normalizeTargetEditorRoot: () => {},
  syncTargetEditorLayout: () => {},
  getSavedRange: () => null,
  setSavedRange: () => {},
  statusAuthority: { clear: () => {} },
  saveDraftSoon: (seg) => eventCalls.drafts.push(seg),
  localEditState: { tokensFromRuns: () => [] },
  renderEditor: () => {},
  autosaveNote: () => null,
  schedulePunctuationView: () => { eventCalls.punctuation += 1; },
  toast: (message) => eventCalls.toasts.push(String(message)),
  tokensToRuns: (tokens) => R.tokensToRuns(tokens, isNewlineForRuns),
  runsFor: () => [],
  TagCore: T,
  domTagToken: (id) => registry.get(String(id)) || null,
  hitTokenLabel: (token) => String((token && (token.displayText || token.display)) || ''),
  renderTagPill: () => '',
  mapHitTokensToSource: () => ({ tokens: [], dropped: 0 }),
  insertTextAtTarget: (value) => { eventCalls.insertText.push(String(value)); return true; },
  insertHtmlAtTarget: (html) => { eventCalls.insertHtml.push(String(html)); return true; },
  insertTokenFragmentAtTarget: (tokens) => { eventCalls.insertTokens.push(plain(tokens)); return true; },
  insertTargetLineBreak: (target) => { eventCalls.lineBreaks.push(target); return true; },
  sourceTokensFromRuns: () => sourceTokens,
  isProjectNewlineToken: isProjectNewline,
});

function resetEvents() {
  for (const key of ['insertTokens', 'insertText', 'insertHtml', 'lineBreaks', 'toasts', 'exec', 'drafts', 'saved']) {
    eventCalls[key].length = 0;
  }
  eventCalls.punctuation = 0;
  eventSeg.locked = false;
  execMode = 'ok';
  selection.ranges = [];
  statusNote.textContent = '';
  targetState.textContent = '';
}
function clipboardEvent(type, options) {
  const store = new Map();
  const event = {
    type,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    clipboardData: {
      setData(mime, value) { store.set(String(mime), String(value)); },
      getData(mime) { return store.has(String(mime)) ? store.get(String(mime)) : ''; },
    },
  };
  Object.assign(event, options || {});
  event._mimes = () => Array.from(store.keys());
  event._data = () => {
    const out = {};
    for (const [mime, value] of store) out[mime] = value;
    return out;
  };
  return event;
}
function viewClipboard(entries) {
  return { getData: (mime) => (Object.prototype.hasOwnProperty.call(entries, mime) ? entries[mime] : '') };
}
function fireDocEvent(type, event) {
  for (const handler of docListeners[type] || []) handler(event);
  return event;
}
function firePaneEvent(type, event) {
  for (const handler of paneListeners[type] || []) handler(event);
  return event;
}
function copyRange(r) {
  resetEvents();
  selection.ranges = [r];
  return fireDocEvent('copy', clipboardEvent('copy'));
}
function cutRange(r) {
  resetEvents();
  selection.ranges = [r];
  return fireDocEvent('cut', clipboardEvent('cut'));
}
function pasteIntoTarget(entries, options) {
  const opts = options || {};
  resetEvents();
  const event = clipboardEvent('paste', {
    target: opts.target || targetLine0,
    clipboardData: viewClipboard(entries),
  });
  if (opts.range) selection.ranges = [opts.range];
  if (opts.locked) eventSeg.locked = true;
  firePaneEvent('paste', event);
  return event;
}
const collapsedCaret = () => range(tgt0Text0, 2, tgt0Text0, 2);

// 4a. Copy: source/target single-column selections write plain + HTML + MIME;
//     tokens round-trip in a fresh Core instance (self-contained payload).
const sourceCopyRange = range(row0Text0, 2, row2LastText, 2);
const sourceCopyEvent = copyRange(sourceCopyRange);
assert.strictEqual(sourceCopyEvent.defaultPrevented, true, 'copy listener owns a non-empty column selection');
assert.deepStrictEqual(sourceCopyEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment'],
  'copy writes plain text + recoverable HTML + custom MIME');
const sourceCopy = sourceCopyEvent._data();
assert.strictEqual(sourceCopy['text/plain'], sourcePick.text, 'text/plain is the column-picked plain text');
const copiedSource = apiFresh.readClipboardData({
  fragment: sourceCopy['application/x-serapi-fragment'], html: '', text: '',
});
assert.strictEqual(copiedSource.hasPayload, true, 'copied fragment is a self-contained payload');
assert.deepStrictEqual(summaries(copiedSource.tokens), summaries(sourcePick.tokens),
  'the copied fragment round-trips the source selection tokens in a fresh core instance');
const copiedSourceHtml = apiFresh.readClipboardData({ fragment: '', html: sourceCopy['text/html'], text: '' });
assert.strictEqual(copiedSourceHtml.source, 'html');
assert.deepStrictEqual(summaries(copiedSourceHtml.tokens), summaries(sourcePick.tokens),
  'the copied HTML metadata round-trips the same tokens');
for (const leaked of ['01', 'TARGET-COUNT', 'T-zero', 'T-one', 'T-two']) {
  assert.ok(!sourceCopy['text/plain'].includes(leaked), 'payload text excludes row chrome: ' + leaked);
  assert.ok(!sourceCopy['text/html'].includes(leaked), 'payload HTML excludes row chrome: ' + leaked);
}

const targetCopyRange = range(tgt0Text0, 2, tgt2LastText, 2);
const targetCopyPick = domApi.copySelection(targetCopyRange, sourceTokens);
assert.strictEqual(targetCopyPick.mode, 'target');
const targetCopyEvent = copyRange(targetCopyRange);
assert.strictEqual(targetCopyEvent.defaultPrevented, true);
assert.deepStrictEqual(targetCopyEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment']);
const targetCopy = targetCopyEvent._data();
assert.strictEqual(targetCopy['text/plain'], targetPick.text, 'target copy text matches the target-column pick');
assert.deepStrictEqual(
  summaries(apiFresh.readClipboardData({
    fragment: targetCopy['application/x-serapi-fragment'], html: '', text: '',
  }).tokens),
  summaries(targetPick.tokens),
  'target column copy keeps target Tag identity through the handler');

// 4b. Mixed-pane copy: plain text only + explicit hint, never Tag identity/HTML.
const mixedCopyEvent = copyRange(range(row0Text0, 0, tgt0Text0, 4));
assert.strictEqual(mixedCopyEvent.defaultPrevented, true);
assert.deepStrictEqual(mixedCopyEvent._mimes(), ['text/plain'], 'mixed-pane copy writes plain text only');
assert.strictEqual(mixedCopyEvent._data()['text/plain'], mixedPick.text);
assert.ok(eventCalls.toasts.some((message) => message.includes('已按纯文本复制（不含 Tag）')),
  'mixed copy tells the user Tags were dropped');

// Collapsed selection is not intercepted (browser default behavior).
const collapsedCopy = copyRange(range(row0Text0, 0, row0Text0, 0));
assert.strictEqual(collapsedCopy.defaultPrevented, false, 'a collapsed selection is not intercepted');
assert.deepStrictEqual(collapsedCopy._mimes(), []);

// 4c. Paste: self-contained payload is validated/bound via preparePasteTokens
//     against the CURRENT destination source before insertion.
const targetPasteEvent = pasteIntoTarget(targetCopy, { range: collapsedCaret() });
assert.strictEqual(targetPasteEvent.defaultPrevented, true, 'paste into the target column is owned by the handler');
assert.strictEqual(eventCalls.insertTokens.length, 1, 'a self-contained payload inserts one prepared token stream');
assert.deepStrictEqual(eventCalls.insertText, [], 'payload paste never falls back to plain text');
assert.strictEqual(eventCalls.lineBreaks.length, 0, 'payload paste does not insert plain line breaks');
assert.deepStrictEqual(summaries(eventCalls.insertTokens[0]), summaries(targetPaste.tokens),
  'paste validates/binds through preparePasteTokens against the current source');
assert.ok(eventCalls.insertTokens[0].filter((token) => token.t === 'tag')
  .every((token) => token.nativeRef.copyOfSource === true),
  'every pasted Tag is bound to the destination source identity');
assert.deepStrictEqual(eventCalls.toasts, []);

// A payload whose Tags are all missing from the current source is skipped, not
// inserted unbound, and the user is told exactly how many were skipped.
const foreignPayload = api.buildPayload([pastedForeign], 'Q');
const foreignPasteEvent = pasteIntoTarget({
  'application/x-serapi-fragment': foreignPayload.fragment,
  'text/plain': foreignPayload.text,
}, { range: collapsedCaret() });
assert.strictEqual(foreignPasteEvent.defaultPrevented, true);
assert.strictEqual(eventCalls.insertTokens.length, 0, 'unmatched Tags are never inserted unbound');
assert.deepStrictEqual(eventCalls.insertText, []);
assert.deepStrictEqual(eventCalls.toasts, ['跳过 1 个当前原文没有的 Tag']);

// Matched Tags still insert; only the unmatched one is skipped.
const partlyForeign = api.buildPayload([
  copiedA, { t: 'text', v: ' and ' }, pastedForeign, { t: 'text', v: ' tail' },
]);
const partialPasteEvent = pasteIntoTarget({
  'application/x-serapi-fragment': partlyForeign.fragment,
  'text/plain': partlyForeign.text,
}, { range: collapsedCaret() });
assert.strictEqual(partialPasteEvent.defaultPrevented, true);
assert.strictEqual(eventCalls.insertTokens.length, 1);
assert.deepStrictEqual(summaries(eventCalls.insertTokens[0]),
  [['tag', 'mq:rxt', 'tag', '7', 'copy'], ['text', ' and  tail']]);
assert.deepStrictEqual(eventCalls.toasts, ['跳过 1 个当前原文没有的 Tag']);

// Plain-text only: readable text is inserted, no Tag tokens are guessed.
const plainPasteEvent = pasteIntoTarget({ 'text/plain': 'external\nline' }, { range: collapsedCaret() });
assert.strictEqual(plainPasteEvent.defaultPrevented, true);
assert.strictEqual(eventCalls.insertTokens.length, 0, 'plain text paste never invents Tag tokens');
assert.deepStrictEqual(eventCalls.insertText, ['external', 'line']);
assert.strictEqual(eventCalls.lineBreaks.length, 1);
assert.strictEqual(eventCalls.lineBreaks[0], targetLine0, 'the plain line break targets the active target line');
assert.strictEqual(statusNote.textContent, '草稿 · 已粘贴纯文本');
assert.deepStrictEqual(eventCalls.toasts, []);

// Foreign HTML pills are reduced to plain text, never turned into Tags.
const htmlOnlyEvent = pasteIntoTarget({ 'text/html': foreignHtml }, { range: collapsedCaret() });
assert.strictEqual(htmlOnlyEvent.defaultPrevented, true);
assert.strictEqual(eventCalls.insertTokens.length, 0, 'foreign HTML pills never become Tag identity');
assert.deepStrictEqual(eventCalls.insertText, ['#7 ${x} hello']);

// Locked segment: paste is swallowed and inserts nothing.
const lockedPasteEvent = pasteIntoTarget(targetCopy, { range: collapsedCaret(), locked: true });
assert.strictEqual(lockedPasteEvent.defaultPrevented, true);
assert.strictEqual(eventCalls.insertTokens.length + eventCalls.insertText.length, 0,
  'locked segments reject paste');

// Paste outside the target column is left to the browser.
resetEvents();
const outsidePaste = clipboardEvent('paste', {
  target: sourceTexts[0], clipboardData: viewClipboard({ 'text/plain': 'x' }),
});
firePaneEvent('paste', outsidePaste);
assert.strictEqual(outsidePaste.defaultPrevented, false, 'paste outside the target column is left to the browser');
assert.strictEqual(eventCalls.insertTokens.length + eventCalls.insertText.length, 0);

// 4d. Cut (E384): same self-contained payload; only an editable target
//     selection is deleted through the native edit transaction.
const cutRangeValue = range(tgt0Text0, 0, tgt0LastText, 2);
const cutPick = domApi.copySelection(cutRangeValue, sourceTokens);
assert.strictEqual(cutPick.mode, 'target');
const targetCutEvent = cutRange(cutRangeValue);
assert.strictEqual(targetCutEvent.defaultPrevented, true, 'cut prevents the browser default so the payload survives');
assert.deepStrictEqual(targetCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment']);
const targetCut = targetCutEvent._data();
assert.strictEqual(targetCut['text/plain'], cutPick.text);
assert.deepStrictEqual(summaries(apiFresh.readClipboardData({
  fragment: targetCut['application/x-serapi-fragment'], html: '', text: '',
}).tokens), summaries(cutPick.tokens));
assert.deepStrictEqual(eventCalls.exec, ['delete'], 'cut deletes through the native edit transaction once');
assert.deepStrictEqual(eventCalls.toasts, []);

// Read-only source column: Cut behaves as Copy with the Tag payload.
const sourceCutEvent = cutRange(range(row0Text0, 2, row2LastText, 2));
assert.strictEqual(sourceCutEvent.defaultPrevented, true);
assert.deepStrictEqual(sourceCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment']);
assert.strictEqual(sourceCutEvent._data()['text/plain'], sourcePick.text, 'source cut keeps the same payload as copy');
assert.deepStrictEqual(eventCalls.exec, [], 'read-only source column is never deleted by cut');
assert.ok(eventCalls.toasts.some((message) => message.includes('原文只读，已复制所选内容')));

// Mixed-pane cut: plain text only and NOTHING is deleted.
const mixedCutEvent = cutRange(range(row0Text0, 0, tgt0Text0, 4));
assert.strictEqual(mixedCutEvent.defaultPrevented, true);
assert.deepStrictEqual(mixedCutEvent._mimes(), ['text/plain']);
assert.strictEqual(mixedCutEvent._data()['text/plain'], mixedPick.text);
assert.deepStrictEqual(eventCalls.exec, []);
assert.ok(eventCalls.toasts.some((message) => message.includes('已按纯文本剪切（不含 Tag，未删除内容）')));

// Locked target: payload is copied but the segment is never deleted.
resetEvents();
eventSeg.locked = true;
selection.ranges = [cutRangeValue];
const lockedCutEvent = fireDocEvent('cut', clipboardEvent('cut'));
assert.strictEqual(lockedCutEvent.defaultPrevented, true);
assert.deepStrictEqual(lockedCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment'],
  'locked cut still copies the payload');
assert.deepStrictEqual(eventCalls.exec, [], 'locked segment is never deleted');
assert.ok(eventCalls.toasts.some((message) => message.includes('当前段已锁定，已复制所选内容，未剪切')));

// execCommand false/throw: payload is preserved and the user is told cut fell back to copy.
for (const mode of ['fail', 'throw']) {
  resetEvents();
  execMode = mode;
  selection.ranges = [cutRangeValue];
  const failedCutEvent = fireDocEvent('cut', clipboardEvent('cut'));
  assert.strictEqual(failedCutEvent.defaultPrevented, true);
  assert.deepStrictEqual(failedCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment'],
    'payload survives execCommand ' + mode);
  assert.deepStrictEqual(eventCalls.exec, ['delete']);
  assert.ok(eventCalls.toasts.some((message) => message.includes('剪切未生效，已按复制处理')),
    'execCommand ' + mode + ' tells the user cut fell back to copy');
}

// mode=target alone must not delete a range that starts outside the editable target.
const numberText = numberStack.childNodes[0].childNodes[0];
const gutterRange = range(numberText, 0, tgt0Text0, 4);
const gutterPick = domApi.copySelection(gutterRange, sourceTokens);
assert.strictEqual(gutterPick.mode, 'target', 'precondition: copySelection classifies the gutter range as target');
const gutterCutEvent = cutRange(gutterRange);
assert.strictEqual(gutterCutEvent.defaultPrevented, true);
assert.deepStrictEqual(gutterCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment'],
  'a range that only partially overlaps editable target content still copies its payload');
assert.deepStrictEqual(eventCalls.exec, [], 'cut never deletes a range that starts outside the editable target');
assert.ok(eventCalls.toasts.some((message) => message.includes('选区不在可编辑译文内，已按复制处理')));

// A non-editable target host is copy-only even though the picked column is target.
resetEvents();
targetEditor.attrs.contenteditable = 'false';
selection.ranges = [cutRangeValue];
const frozenCutEvent = fireDocEvent('cut', clipboardEvent('cut'));
delete targetEditor.attrs.contenteditable;
assert.strictEqual(frozenCutEvent.defaultPrevented, true);
assert.deepStrictEqual(frozenCutEvent._mimes(), ['text/plain', 'text/html', 'application/x-serapi-fragment']);
assert.deepStrictEqual(eventCalls.exec, [], 'contenteditable=false target is never deleted by cut');
assert.ok(eventCalls.toasts.some((message) => message.includes('选区不在可编辑译文内，已按复制处理')));

// ---------------------------------------------------------------------------
// 5. Behavior: real editor-insert.js programmatic insert (E378/E281).
//    - multi-line token fragment: focus:false skips the stale deferred focus,
//      the caret moves synchronously to the new line, and line/char stats
//      refresh from the same token projection as renderEditor.
// ---------------------------------------------------------------------------
function makeEditorInsertHarness() {
  const focusLog = [];
  class InsClassList {
    constructor(el) { this.el = el; }
    values() { return String(this.el.className || '').split(/\s+/).filter(Boolean); }
    contains(name) { return this.values().includes(name); }
    add(...names) { this.el.className = Array.from(new Set(this.values().concat(names))).join(' '); }
    remove(...names) { this.el.className = this.values().filter((name) => !names.includes(name)).join(' '); }
    toggle(name, force) {
      const on = force === undefined ? !this.contains(name) : !!force;
      if (on) this.add(name); else this.remove(name);
      return on;
    }
  }
  class InsNode {
    constructor(nodeType, doc) {
      this.nodeType = nodeType;
      this.ownerDocument = doc;
      this.parentNode = null;
      this.childNodes = [];
    }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    appendChild(child) {
      if (child.nodeType === 11) {
        for (const part of child.childNodes.slice()) this.appendChild(part);
        return child;
      }
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode) child.parentNode.removeChild(child);
      const index = this.childNodes.indexOf(ref);
      child.parentNode = this;
      if (index < 0) this.childNodes.push(child);
      else this.childNodes.splice(index, 0, child);
      return child;
    }
    removeChild(child) {
      const index = this.childNodes.indexOf(child);
      if (index >= 0) this.childNodes.splice(index, 1);
      child.parentNode = null;
      return child;
    }
    contains(node) {
      for (let current = node; current; current = current.parentNode) {
        if (current === this) return true;
      }
      return false;
    }
  }
  class InsText extends InsNode {
    constructor(value, doc) { super(3, doc); this.nodeValue = String(value); }
    get textContent() { return this.nodeValue; }
    set textContent(value) { this.nodeValue = String(value); }
  }
  class InsElement extends InsNode {
    constructor(tag, doc, options) {
      super(1, doc);
      const opts = options || {};
      this.tagName = String(tag || 'DIV').toUpperCase();
      this.id = opts.id || '';
      this.className = opts.className || '';
      this.dataset = Object.assign({}, opts.dataset || {});
      this.attributes = Object.assign({}, opts.attributes || {});
      this.classList = new InsClassList(this);
      this._innerHTML = '';
    }
    get children() { return this.childNodes.filter((node) => node.nodeType === 1); }
    get textContent() { return this.childNodes.map((node) => node.textContent || '').join(''); }
    set textContent(value) {
      this.childNodes = [];
      if (value !== '' && value != null) this.appendChild(new InsText(value, this.ownerDocument));
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(value) { this._innerHTML = String(value == null ? '' : value); }
    setAttribute(name, value) { this.attributes[String(name)] = String(value); }
    getAttribute(name) {
      const key = String(name);
      return Object.prototype.hasOwnProperty.call(this.attributes, key) ? this.attributes[key] : null;
    }
    matchesSimple(selector) {
      const sel = String(selector || '').trim();
      if (sel.startsWith('.')) return this.classList.contains(sel.slice(1));
      if (sel.startsWith('#')) return this.id === sel.slice(1);
      return this.tagName === sel.toUpperCase();
    }
    closest(selector) {
      for (let node = this; node; node = node.parentNode) {
        if (node.nodeType === 1
            && String(selector).split(',').some((part) => node.matchesSimple(part))) return node;
      }
      return null;
    }
    querySelectorAll(selector) {
      const out = [];
      const visit = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType !== 1) continue;
          if (String(selector).split(',').some((part) => child.matchesSimple(part))) out.push(child);
          visit(child);
        }
      };
      visit(this);
      return out;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    focus(options) {
      focusLog.push({ element: this, options: options === undefined ? null : options });
      if (this.ownerDocument) this.ownerDocument.activeElement = this;
    }
  }
  class InsRange {
    constructor(doc) {
      this.doc = doc;
      this.startContainer = null;
      this.startOffset = 0;
      this.endContainer = null;
      this.endOffset = 0;
      this.collapsed = true;
    }
    get commonAncestorContainer() {
      if (this.startContainer === this.endContainer) return this.startContainer;
      const chain = [];
      for (let node = this.startContainer; node; node = node.parentNode) chain.push(node);
      for (let node = this.endContainer; node; node = node.parentNode) {
        if (chain.includes(node)) return node;
      }
      return this.doc._root || null;
    }
    setStart(node, offset) { this.startContainer = node; this.startOffset = offset; this._collapse(); }
    setEnd(node, offset) { this.endContainer = node; this.endOffset = offset; this._collapse(); }
    _collapse() {
      this.collapsed = this.startContainer === this.endContainer && this.startOffset === this.endOffset;
    }
    selectNodeContents(node) {
      this.startContainer = node;
      this.startOffset = 0;
      this.endContainer = node;
      this.endOffset = node.childNodes.length;
      this._collapse();
    }
    collapse(toStart) {
      if (toStart) { this.endContainer = this.startContainer; this.endOffset = this.startOffset; }
      else { this.startContainer = this.endContainer; this.startOffset = this.endOffset; }
      this.collapsed = true;
    }
    setStartAfter(node) {
      const parent = node.parentNode;
      const index = parent.childNodes.indexOf(node);
      this.startContainer = parent;
      this.startOffset = index + 1;
      this.endContainer = parent;
      this.endOffset = index + 1;
      this.collapsed = true;
    }
    cloneRange() {
      const copy = new InsRange(this.doc);
      copy.startContainer = this.startContainer;
      copy.startOffset = this.startOffset;
      copy.endContainer = this.endContainer;
      copy.endOffset = this.endOffset;
      copy.collapsed = this.collapsed;
      return copy;
    }
    _parts(node) { return node.nodeType === 11 ? node.childNodes.slice() : [node]; }
    deleteContents() {
      if (this.collapsed) return;
      if (this.startContainer === this.endContainer) {
        if (this.startContainer.nodeType === 3) {
          const value = this.startContainer.nodeValue;
          this.startContainer.nodeValue = value.slice(0, this.startOffset) + value.slice(this.endOffset);
        } else {
          this.startContainer.childNodes.splice(this.startOffset, this.endOffset - this.startOffset);
        }
      }
      this.collapse(true);
    }
    extractContents() {
      const fragment = new InsNode(11, this.doc);
      if (this.startContainer === this.endContainer && this.startContainer.nodeType === 1) {
        const removed = this.startContainer.childNodes.splice(this.startOffset, this.endOffset - this.startOffset);
        for (const child of removed) {
          child.parentNode = fragment;
          fragment.childNodes.push(child);
        }
        return fragment;
      }
      if (this.startContainer === this.endContainer && this.startContainer.nodeType === 3) {
        const value = this.startContainer.nodeValue;
        const middle = value.slice(this.startOffset, this.endOffset);
        this.startContainer.nodeValue = value.slice(0, this.startOffset);
        if (middle) {
          const part = new InsText(middle, this.doc);
          part.parentNode = fragment;
          fragment.childNodes.push(part);
        }
        return fragment;
      }
      return fragment;
    }
    insertNode(node) {
      const parts = this._parts(node);
      const container = this.startContainer;
      if (container.nodeType === 3) {
        const parent = container.parentNode;
        const value = container.nodeValue;
        container.nodeValue = value.slice(0, this.startOffset);
        const tail = value.slice(this.startOffset);
        let at = parent.childNodes.indexOf(container) + 1;
        for (const part of parts) {
          if (part.parentNode) part.parentNode.removeChild(part);
          part.parentNode = parent;
          parent.childNodes.splice(at, 0, part);
          at += 1;
        }
        if (tail) {
          const rest = new InsText(tail, this.doc);
          rest.parentNode = parent;
          parent.childNodes.splice(at, 0, rest);
        }
        const last = parts[parts.length - 1];
        if (last) {
          this.startContainer = parent;
          this.startOffset = parent.childNodes.indexOf(last) + 1;
          this.endContainer = parent;
          this.endOffset = this.startOffset;
        }
        this.collapsed = true;
        return;
      }
      const ref = container.childNodes[this.startOffset] || null;
      let at = ref ? container.childNodes.indexOf(ref) : container.childNodes.length;
      for (const part of parts) {
        if (part.parentNode) part.parentNode.removeChild(part);
        part.parentNode = container;
        container.childNodes.splice(at, 0, part);
        at += 1;
      }
      this.startOffset = at;
      this.endOffset = at;
      this.collapsed = true;
    }
  }
  class InsSelection {
    constructor() { this.ranges = []; }
    get rangeCount() { return this.ranges.length; }
    get isCollapsed() { return !this.ranges.length || this.ranges[0].collapsed; }
    get anchorNode() { return this.ranges[0] ? this.ranges[0].startContainer : null; }
    getRangeAt(index) { return this.ranges[index]; }
    removeAllRanges() { this.ranges = []; }
    addRange(range) { this.ranges = [range]; }
  }

  const selection = new InsSelection();
  const rafQueue = [];
  const doc = {
    _selection: selection,
    _root: null,
    activeElement: null,
    createTextNode(value) { return new InsText(value, doc); },
    createRange() { return new InsRange(doc); },
    getSelection() { return selection; },
    createElement(tag) {
      if (String(tag).toLowerCase() === 'template') {
        const template = {
          tagName: 'TEMPLATE',
          _html: '',
          content: new InsNode(11, doc),
          get innerHTML() { return this._html; },
          set innerHTML(value) {
            this._html = String(value == null ? '' : value);
            const fragment = new InsNode(11, doc);
            const text = this._html.replace(/<[^>]*>/g, '');
            if (text) {
              const textNode = new InsText(text, doc);
              textNode.parentNode = fragment;
              fragment.childNodes.push(textNode);
            }
            this.content = fragment;
          },
        };
        return template;
      }
      return new InsElement(tag, doc);
    },
    querySelector(selector) { return queryOne(selector); },
    querySelectorAll(selector) { return queryAll(selector); },
  };
  const codePane = new InsElement('div', doc, { id: 'codePane', className: 'editor' });
  const editor = new InsElement('div', doc, { id: 'targetEditor', className: 'target-editor b-target-editor' });
  codePane.appendChild(editor);
  doc._root = codePane;
  const targetLinesIns = () => editor.children.filter((child) => child.classList.contains('target-text'));
  function queryOne(selector) {
    const sel = String(selector);
    if (sel === '#codePane') return codePane;
    if (sel === '#codePane #targetEditor' || sel === '#targetEditor') return editor;
    if (sel === '#codePane .b-target-editor' || sel === '.b-target-editor') return editor;
    const match = /^#codePane \.b-target-line\[data-line="(-?\d+)"\]$/.exec(sel);
    if (match) return targetLinesIns().find((line) => String(line.dataset.line) === match[1]) || null;
    if (sel === '#codePane .b-target-line' || sel === '#codePane .target-text') return targetLinesIns()[0] || null;
    return null;
  }
  function queryAll(selector) {
    const sel = String(selector);
    if (sel === '#codePane .b-target-line' || sel === '#codePane .b-target-editor .target-text'
        || sel === '#codePane .target-text') return targetLinesIns();
    return [];
  }

  const context = {
    window: {}, console, JSON, Object, Array, String, Number, Boolean, Math, Set, Map, Error,
    document: doc,
    getSelection: () => selection,
    requestAnimationFrame: (callback) => { rafQueue.push(callback); return rafQueue.length; },
  };
  context.window = context;
  vm.createContext(context);
  // app.js declares `let savedTargetRange = null` as a shared workspace global
  // (workspace-panels/target-caret assign it); editor-insert.js reads it
  // directly, so the harness declares the same binding with its initial value.
  vm.runInContext('let savedTargetRange = null;\n'
    + fs.readFileSync(path.join(WORKSPACE, 'editor-insert.js'), 'utf8'), context,
  { filename: 'editor-insert.js' });

  const seg = {
    no: 1, key: 'k1', locked: false, tgt: 'Tgt ', tgtLines: ['Tgt '],
    tgtRuns: [[{ t: 'text', v: 'Tgt ' }]], _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const state = { current: 0, currentLine: 0 };
  const calls = { applied: [], computed: [], focusTargetLine: [], saves: [], drafts: [], rendered: [], commits: [] };
  const insertStatusNote = { textContent: '' };
  const insertTargetState = { textContent: '' };

  const tokensToRuns = (tokens) => {
    const lines = [[]];
    for (const token of tokens || []) {
      if (!token) continue;
      if (token.t === 'newline' || (token.t === 'tag' && token.name === 'mq:ch')) { lines.push([]); continue; }
      lines[lines.length - 1].push(token.t === 'text' ? { t: 'text', v: String(token.v || '') } : token);
    }
    return lines;
  };
  const renderEditor = (target) => {
    calls.rendered.push(target);
    for (const child of editor.childNodes.slice()) editor.removeChild(child);
    (target.tgtLines || ['']).forEach((value, index) => {
      const line = new InsElement('div', doc, {
        className: 'line-text target-text target-line b-target-line',
        dataset: { line: String(index) },
      });
      if (value) line.appendChild(new InsText(value, doc));
      editor.appendChild(line);
    });
  };
  const flatTokens = (el) => {
    const value = el && el.textContent ? el.textContent : '';
    return value ? [{ t: 'text', v: value }] : [];
  };
  const projectLines = (holder) => {
    const runs = holder && Array.isArray(holder.tgtRuns) ? holder.tgtRuns : [];
    return runs.map((line, index) => ({
      index,
      runs: line,
      text: (line || []).filter((run) => run && run.t === 'text').map((run) => String(run.v || '')).join(''),
    }));
  };
  const buildTargetTokensFromDom = () => {
    const tokens = [];
    targetLinesIns().forEach((line, index) => {
      if (index > 0) tokens.push({ t: 'newline' });
      const value = line.textContent;
      if (value) tokens.push({ t: 'text', v: value });
    });
    return tokens;
  };
  const draftLinesFromDom = () => targetLinesIns().map((line) => line.textContent);
  const activeTargetText = () => {
    if (selection.rangeCount) {
      const start = selection.getRangeAt(0).startContainer;
      const el = start && start.nodeType === 3 ? start.parentElement : start;
      const target = el && el.closest ? el.closest('.target-text') : null;
      if (target) return target;
    }
    const lines = targetLinesIns();
    return lines[Math.min(Math.max(0, state.currentLine), lines.length - 1)] || null;
  };
  const computeLimitSnapshot = (target) => {
    const snapshot = {
      lines: (target.tgtLines || []).length,
      chars: (target.tgtLines || []).join('').length,
    };
    calls.computed.push(snapshot);
    return snapshot;
  };

  renderEditor(seg);
  const initialLine = targetLinesIns()[0];
  const initialRange = new InsRange(doc);
  initialRange.setStart(initialLine.firstChild, initialLine.firstChild.nodeValue.length);
  initialRange.setEnd(initialLine.firstChild, initialLine.firstChild.nodeValue.length);
  selection.ranges = [initialRange];

  const api = context.window.SerapiEditorInsert.create({
    document: doc,
    state,
    getSegments: () => [seg],
    activeTargetText,
    targetElementForRange: () => null,
    getSavedRange: () => null,
    rememberTargetSelection: () => {},
    draftLinesFromDom,
    saveDraftSoon: (target) => calls.saves.push(target),
    $: (selector) => (selector === '#statusNote' ? insertStatusNote
      : (selector === '#targetState' ? insertTargetState : { textContent: '' })),
    autosaveNote: () => null,
    schedulePunctuationView: () => {},
    tokensToRuns,
    buildTargetTokensFromDom,
    targetTextElements: () => targetLinesIns(),
    selectionCoversAllTargets: () => false,
    clearAllTargetText: () => {},
    renderTagPill: () => '',
    esc: escape,
    runsFor: (target, side) => (side === 'tgt' && Array.isArray(target.tgtRuns) ? target.tgtRuns : []),
    targetLineTokens: flatTokens,
    projectLines,
    renderEditor,
    renderSegmentList: () => {},
    focusTargetLine: (lineIndex, reveal) => calls.focusTargetLine.push([lineIndex, reveal]),
    revealCodeRow: () => {},
    commitPendingTarget: () => calls.commits.push(true),
    isComposing: () => false,
    applyLimitSnapshot: (target, snapshot) => calls.applied.push([target, snapshot]),
    computeLimitSnapshot,
  });
  return {
    api, seg, state, calls, selection, doc, editor, targetLinesIns, focusLog,
    statusNote: insertStatusNote,
    flushRaf() {
      while (rafQueue.length) rafQueue.shift()();
    },
  };
}

const insertHarness = makeEditorInsertHarness();
const pastedTokens = insertHarness.api.insertTokenFragment([
  { t: 'text', v: 'one' }, { t: 'newline' }, { t: 'text', v: 'two' },
]);
assert.strictEqual(pastedTokens, true, 'multi-line token fragment insert succeeds');
assert.deepStrictEqual(insertHarness.seg.tgtLines, ['Tgt one', 'two'],
  'each pasted line lands on its own target line in order');
assert.strictEqual(insertHarness.seg.tgtRuns.length, 2);
assert.strictEqual(insertHarness.seg.tgt, 'Tgt one two');
assert.strictEqual(insertHarness.seg._dirty, true);
assert.strictEqual(insertHarness.seg._userEdited, true);
assert.strictEqual(insertHarness.seg._localEditSeq, 3,
  'two inserted lines + the structural line break each bump the local edit sequence');
const insertedLines = insertHarness.targetLinesIns();
assert.strictEqual(insertedLines.length, 2);
assert.strictEqual(insertedLines[0].textContent, 'Tgt one');
assert.strictEqual(insertedLines[1].textContent, 'two');
const insertedCaret = insertHarness.selection.getRangeAt(0);
assert.strictEqual(insertHarness.selection.rangeCount, 1);
assert.strictEqual(insertedCaret.collapsed, true);
assert.strictEqual(insertedCaret.startContainer, insertedLines[1],
  'the caret is placed synchronously on the newly created line');
assert.strictEqual(insertedCaret.startOffset, 1,
  'the caret sits after the text inserted on the new line');
assert.ok(insertHarness.focusLog.length >= 2
  && insertHarness.focusLog.every((entry) => entry.options && entry.options.preventScroll === true),
  'programmatic focus never scrolls: ' + JSON.stringify(insertHarness.focusLog.map((entry) => entry.options)));
assert.ok(insertHarness.calls.applied.length >= 1, 'programmatic paste refreshes the line/char stats');
assert.strictEqual(insertHarness.calls.applied.length, insertHarness.calls.computed.length);
for (const [target] of insertHarness.calls.applied) {
  assert.strictEqual(target, insertHarness.seg, 'limit snapshots are applied to the active segment');
}
assert.strictEqual(insertHarness.calls.applied[0][1].lines, 1,
  'stats refresh also runs after the first inserted line');
const lastSnapshot = insertHarness.calls.applied[insertHarness.calls.applied.length - 1][1];
assert.deepStrictEqual(lastSnapshot, { lines: 2, chars: 'Tgt onetwo'.length },
  'the final snapshot reflects the full two-line target');
assert.deepStrictEqual(insertHarness.calls.focusTargetLine, [],
  'multi-line paste must not schedule the stale deferred focus (focus:false)');
insertHarness.flushRaf();
assert.deepStrictEqual(insertHarness.calls.focusTargetLine, [],
  'after the queued frame runs, focus:false must have skipped the stale deferred focus');

// Contrast: a normal Enter line break still defers focusTargetLine to the next frame.
insertHarness.api.insertLineBreak(insertedLines[1]);
assert.deepStrictEqual(insertHarness.calls.focusTargetLine, [], 'focus is deferred until the animation frame');
insertHarness.flushRaf();
assert.deepStrictEqual(insertHarness.calls.focusTargetLine, [[2, true]],
  'a normal line break still focuses the new line in the next frame');

// ---------------------------------------------------------------------------
// 6. Static wiring / negative policy pins that behavior cannot express.
//    Copy/cut/paste handler behavior is in §4 above; insert behavior in §5.
//    §1 already proves a payload is self-contained across a fresh Core
//    instance (nothing relies on process memory). The negatives keep the
//    removed 30s cache / clear-on-blur and the forbidden selection.toString()/
//    innerHTML extraction fallbacks from coming back; the app deps are B wiring.
// ---------------------------------------------------------------------------
const targetSel = fs.readFileSync(path.join(WORKSPACE, 'target-selection.js'), 'utf8');
const app = fs.readFileSync(path.join(WORKSPACE, 'app.js'), 'utf8');
const clipboardSrc = fs.readFileSync(path.join(WORKSPACE, 'clipboard-core.js'), 'utf8');
assert.ok(!targetSel.includes('internalTagClipboard'), 'the removed 30s clipboard cache must not return');
assert.ok(!targetSel.includes('window.addEventListener("blur"'), 'clipboard selection is never cleared on blur');
assert.ok(!clipboardSrc.includes('selection.toString()') && !clipboardSrc.includes('innerHTML'),
  'copy extraction never uses selection.toString()/innerHTML');
assert.ok(app.includes('applyLimitSnapshot: (seg, snapshot) => editorRender.applyLimitSnapshot(seg, snapshot),')
  && app.includes('computeLimitSnapshot: (seg) => editorRender.computeLimitSnapshot(seg),'),
  'app wires editor-insert limit snapshot callbacks to editorRender');
assert.ok(app.includes('isProjectNewlineToken,') && app.includes('sourceTokensFromRuns,'),
  'app supplies newline classification and source token projection to target-selection');

console.log('CLIPBOARD_E378_TEST: PASS');
