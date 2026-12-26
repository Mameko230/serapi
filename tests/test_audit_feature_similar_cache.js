// Feature audit guard (E402 cache): the persistent similar-pattern cache must
// never change results after target-only edits, in-place source edits, row
// insertion/removal, reordering or object replacement. synthetic: true.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = {
  window: null, console, Intl, Array, Object, String, Number, Set, Map, Uint16Array, Math, Uint8Array,
};
context.window = context;
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'similar-patterns.js'), 'utf8'),
  context,
);
const P = context.window.SerapiPatterns;
const OPTIONS = { limit: 8, maxLength: 6, threshold: 0.68 };

const phrases = [
  '設定画面を開きます。', '設定画面を開きます', '変更を保存します。', 'エラーが発生しました。',
  '翻訳を確認してください。', '別の文です。', '全く別の内容になりました。', 'ファイルを選択します。',
];
function makeCorpus() {
  const corpus = [];
  for (let i = 0; i < 36; i += 1) {
    corpus.push({
      no: i + 1,
      src: `${phrases[i % phrases.length]} ${phrases[(i * 3 + 1) % phrases.length]}`,
      tgt: i % 5 === 0 ? '' : `译文-${i}`,
      key: `k-${i + 1}`,
    });
  }
  return corpus;
}
const plain = (value) => JSON.parse(JSON.stringify(value));
function expectSameAsFresh(corpus, currentNo, label, cache) {
  const cached = plain(P.buildCandidates(corpus, currentNo, { ...OPTIONS, cache }));
  const fresh = plain(P.buildCandidates(corpus, currentNo, OPTIONS));
  assert.deepStrictEqual(cached, fresh, label);
  return cached;
}

const cache = {};
let corpus = makeCorpus();
const first = expectSameAsFresh(corpus, 20, 'cold cache equals uncached computation', cache);
assert.ok(first.length > 0, 'fixture yields at least one candidate');
assert.ok(cache.tables && cache.tables.size > 0, 'the cache stores similarity tables');

// Adjacent row switch reuses the same cache object and stays correct.
expectSameAsFresh(corpus, 21, 'adjacent-row cached result equals uncached', cache);
expectSameAsFresh(corpus, 20, 'switching back reuses cached tables correctly', cache);

// Target-only change on a candidate row: signatures are unchanged, but the
// candidate eligibility/output depends on tgt so the result must follow it.
{
  const idx = corpus.findIndex((seg, i) => i !== 19 && corpus[i].tgt === '');
  assert.ok(idx >= 0, 'a candidate row with an empty target exists in the fixture');
  corpus[idx].tgt = '新译文';
  expectSameAsFresh(corpus, 20, 'cached result follows a target-only change', cache);
}

// In-place source mutation of a non-current row (same object identity): the
// cached signature must be invalidated by comparing stored sources.
{
  const idx = 30;
  corpus[idx].src = '全く別の文になりました。';
  expectSameAsFresh(corpus, 20, 'cached result follows an in-place source edit', cache);
}

// Object replacement with identical values must not reuse stale identity.
{
  corpus[12] = { ...corpus[12] };
  expectSameAsFresh(corpus, 20, 'replaced row objects recompute the cache', cache);
}

// Insert a new row (list length changes; current row shifts index but keeps no).
{
  corpus.splice(5, 0, { no: 2.5, src: '設定画面を開きます。', tgt: '插入译文', key: 'inserted' });
  corpus = corpus.slice().sort((a, b) => Number(a.no) - Number(b.no));
  const grows = expectSameAsFresh(corpus, 20, 'inserting a row invalidates the cached signatures', cache);
  assert.ok(grows.length > 0, 'candidates still resolve after insertion');
}

// Remove a row.
{
  const removed = corpus.findIndex((seg) => seg.no === 31);
  corpus.splice(removed, 1);
  expectSameAsFresh(corpus, 20, 'removing a row invalidates the cached signatures', cache);
}

// Reorder the input array (sorting by `no` must still give the same order as
// the uncached path and the cache must not alias positions from the old order).
{
  corpus.reverse();
  expectSameAsFresh(corpus, 20, 'reordering the corpus keeps cached and fresh results identical', cache);
}

// Shrink to a single row: switching current without candidates clears the
// returned candidates but a later real corpus still computes correctly.
{
  const single = [{ no: 1, src: '設定画面を開きます。', tgt: '译文', key: 'one' }];
  assert.deepStrictEqual(plain(P.buildCandidates(single, 1, { ...OPTIONS, cache })), [],
    'a corpus with only the current row has no candidates');
  expectSameAsFresh(makeCorpus(), 20, 'the cache recovers after a smaller corpus', cache);
}

console.log('AUDIT_FEATURE_SIMILAR_CACHE_TEST: PASS');
