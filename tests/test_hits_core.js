// Pure hit helpers: identity, stable DOM key, filter/order, Tag stats.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-core.js'), 'utf8'), context);
const H = context.window.SerapiHitsCore;

const hits = [
  { type: 'TB', res: 'tb', src: 'a', tgt: 'b' },
  { type: 'TM', res: 'tm', doc: 'd', rowNo: 1, src: 'c', tgt: 'd' },
];
assert.strictEqual(H.visibleHits(hits, 'all', 'tm')[0].type, 'TM');
assert.strictEqual(H.visibleHits(hits, 'TB', 'tm').length, 1);
assert.strictEqual(H.hitIdentity(hits[1]), ['TM', 'tm', 'd', '1', 'c', 'd'].join('\u0001'));
assert.ok(H.hitDomKey(hits[1]));
assert.notStrictEqual(H.hitDomKey(hits[0]), H.hitDomKey(hits[1]));

// E282: AR (auto-replace suggestion) rows derive their target from the live
// segment translation, so every keystroke changes `tgt`. Their identity and
// DOM key must ignore target-only changes so the row is patched in place
// instead of rebuilt (the pane used to flicker on each edit). Source/row
// differences must still yield distinct rows, and non-AR hits keep `tgt` in
// their identity so a changed memory translation remains a separate row.
const arRow = { type: 'AR', res: 'ar', doc: 'd', rowNo: 2, src: 'alpha beta', tgt: 'alpha gamma' };
const arRetyped = { type: 'AR', res: 'ar', doc: 'd', rowNo: 2, src: 'alpha beta', tgt: 'alpha delta' };
assert.strictEqual(H.hitIdentity(arRetyped), H.hitIdentity(arRow),
  'AR identity must ignore a target-only difference (target is derived from the live translation)');
assert.strictEqual(H.hitDomKey(arRetyped), H.hitDomKey(arRow),
  'AR DOM key must stay stable while only the derived target text changes');
assert.notStrictEqual(
  H.hitIdentity({ ...arRow, src: 'alpha beta!' }),
  H.hitIdentity(arRow),
  'AR identity must still distinguish a different source match',
);
assert.notStrictEqual(
  H.hitDomKey({ ...arRow, res: 'ar-other' }),
  H.hitDomKey(arRow),
  'AR DOM key must still distinguish a different replacement resource',
);
const tmRetyped = { ...hits[1], tgt: 'other target' };
assert.notStrictEqual(H.hitIdentity(tmRetyped), H.hitIdentity(hits[1]),
  'non-AR hit identity must keep the target: a different memory translation is a different hit');
assert.notStrictEqual(H.hitDomKey(tmRetyped), H.hitDomKey(hits[1]),
  'non-AR DOM key must still change when the target translation changes');
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(H.hitTagStats({
    tgtTokens: [
      { t: 'text', v: 'x' },
      { t: 'tag', name: 'mq:rxt', display: '1' },
      { t: 'tag', name: 'mq:ch', display: 'br' },
      { t: 'newline' },
    ],
  }, (name, display) => name === 'mq:ch' || display === 'br'))),
  { tags: 1, newlines: 2 },
);
assert.strictEqual(H.hitTokenLabel({ display: { text: '${x}' } }), '${x}');
assert.strictEqual(H.hitTokenLabel({ label: 'label' }), 'label');

// E316 same-document TM jump: a memory's target may be an older translation.
// Source text drives the match; target exactness and the explicit rowNo only
// break ties. Do not fall through to an unrelated target-only match.
const jumpRows = [
  { no: 1, src: 'Alpha beta', tgt: 'Current old translation' },
  { no: 2, src: 'Alpha beta', tgt: 'Another translation' },
  { no: 3, src: 'Only target same', tgt: 'Different current target' },
];
const hitSrc = H.normalizeTmJumpText('  Alpha\u00a0 beta\u200b ');
assert.strictEqual(hitSrc, 'Alpha beta');
assert.strictEqual(H.tmJumpMatchScore(jumpRows[0], hitSrc, 'Memory target differs'), 2,
  'same source must still match when the target translation has changed');
assert.strictEqual(H.tmJumpPick(jumpRows, hitSrc, 'Memory target differs', 0).no, 1);
assert.strictEqual(H.tmJumpPick(jumpRows, hitSrc, 'Memory target differs', 2).no, 2,
  'explicit rowNo breaks a same-source tie');
assert.strictEqual(H.tmJumpPick(jumpRows, hitSrc, 'Another translation', 0).no, 2,
  'exact target outranks a source-only candidate');
assert.strictEqual(H.tmJumpPick(jumpRows, hitSrc, 'Different current target', 0).no, 1,
  'target-only equality must not match when a source text is present');
assert.strictEqual(H.tmJumpPick(jumpRows, '', 'Different current target', 0).no, 3,
  'target-only lookup remains available when the memory has no source text');
assert.deepStrictEqual(Array.from(H.tmJumpTextCandidates('Visible source', ' current focused source ', 'Visible source')),
  ['Visible source', 'current focused source'],
  'jump text candidates keep caller preference order (visible hit text before symbol plain text) and dedupe');
assert.strictEqual(H.tmJumpMatchScore({ src: 'Visible source', tgt: 'old' },
  H.tmJumpTextCandidates('Visible source', 'current focused source'), ['old', 'other']), 3,
  'candidate arrays may match by any supplied source/target variant');
const lineBreakRow = { no: 4, src: '第一行 第二行 第三行', tgt: 'old' };
assert.strictEqual(H.tmJumpMatchScore(lineBreakRow, '第一行第二行第三行', []), 0,
  'line-break spaces inserted by srcLines joining must not defeat the normal exact pass');
assert.strictEqual(H.tmJumpMatchScore(lineBreakRow, '第一行第二行第三行', [], true), 2,
  'the compact pass ignores whitespace differences from memoQ hit display line breaks');
assert.strictEqual(H.tmJumpPick([lineBreakRow], '第一行第二行第三行', [], 0, true).no, 4);
assert.strictEqual(H.tmJumpNeedsFullSearch(null, 2), true,
  'no loaded-window candidate requires the full-document search');
assert.strictEqual(H.tmJumpNeedsFullSearch({ no: 2 }, 2), true,
  'a loaded-window hit on the current row is not conclusive');
assert.strictEqual(H.tmJumpNeedsFullSearch({ no: 1 }, 2), false,
  'a loaded-window hit on another row already identifies the jump target');
assert.strictEqual(H.tmJumpNeedsFullSearch({ no: 5 }, 7, 1), true,
  'an explicit target row outside the loaded window requires a full search');
assert.strictEqual(H.tmJumpNeedsFullSearch({ no: 1 }, 7, 1), false,
  'a loaded-window match on the explicit target row is conclusive');
console.log('HITS_CORE_TEST: PASS');
