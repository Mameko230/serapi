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
// 4. Static wiring guards (the DOM handler itself is browser-only).
// ---------------------------------------------------------------------------
const targetSel = fs.readFileSync(path.join(WORKSPACE, 'target-selection.js'), 'utf8');
const editorInsert = fs.readFileSync(path.join(WORKSPACE, 'editor-insert.js'), 'utf8');
const app = fs.readFileSync(path.join(WORKSPACE, 'app.js'), 'utf8');
const clipboardSrc = fs.readFileSync(path.join(WORKSPACE, 'clipboard-core.js'), 'utf8');
assert.ok(targetSel.includes('document.addEventListener("copy"')
  && targetSel.includes('clipboardCore.copySelection(range, currentSourceTokens())'));
assert.ok(targetSel.includes('event.clipboardData.setData("text/plain", picked.text)')
  && targetSel.includes('if (picked.mode === "mixed")')
  && targetSel.includes('已按纯文本复制（不含 Tag）'));
assert.ok(!targetSel.includes('internalTagClipboard') && !targetSel.includes('window.addEventListener("blur"')
  && !targetSel.includes('Date.now() - cached'), 'no 30s memory cache and no clear-on-blur');
assert.ok(targetSel.includes('clipboardCore.preparePasteTokens(')
  && targetSel.includes('if (prepared.skipped > 0) toast(`跳过 ${prepared.skipped} 个当前原文没有的 Tag`)')
  && targetSel.includes('insertPlainTextAtTarget(payload.text)'),
  'paste validates through preparePasteTokens before inserting; plain fallback never guesses Tags');
assert.ok(targetSel.includes('event.clipboardData.setData("application/x-serapi-fragment", payload.fragment)')
  && targetSel.includes('event.clipboardData.setData("text/html", payload.html)')
  && targetSel.includes('event.clipboardData.setData("text/plain", payload.text)'));
assert.ok(!clipboardSrc.includes('selection.toString()') && !clipboardSrc.includes('innerHTML'),
  'copy extraction never uses selection.toString()/innerHTML');
for (const chrome of ['.line-no', 'b-target-line-numbers', 'line-limit', 'row-divider', 'target-gap']) {
  assert.ok(!clipboardSrc.includes(chrome), 'copy extraction never walks row chrome: ' + chrome);
}
assert.ok(clipboardSrc.includes('const SOURCE_LINE_SELECTOR = "#codePane .code-row .source-text"')
  && clipboardSrc.includes('const TARGET_LINE_SELECTOR = "#codePane .b-target-editor .target-text"'));
assert.ok(editorInsert.includes('function refreshLimitSnapshot(seg)')
  && editorInsert.includes('applyLimitSnapshot(seg, computeLimitSnapshot(seg))'),
  'programmatic paste/insert refreshes the right-side line/char stats');
assert.ok(editorInsert.includes('insertLineBreak(activeTargetText(), { focus: false })')
  && editorInsert.includes('placeCaretAtLineStart(state.currentLine)')
  && editorInsert.includes('if (options && options.focus === false) return;'),
  'multi-line paste places the caret synchronously on the new line and skips stale deferred focus');
assert.ok(app.includes('applyLimitSnapshot: (seg, snapshot) => editorRender.applyLimitSnapshot(seg, snapshot),')
  && app.includes('computeLimitSnapshot: (seg) => editorRender.computeLimitSnapshot(seg),'));
assert.ok(app.includes('isProjectNewlineToken,') && app.includes('sourceTokensFromRuns,'));

console.log('CLIPBOARD_E378_TEST: PASS');
