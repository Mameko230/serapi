const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'electron', 'workspace', 'similar-patterns.js'), 'utf8');
const context = { window: null, console, Intl, Array, Object, String, Number, Set, Map, Uint16Array, Math, Uint8Array };
context.window = context;
vm.createContext(context);
vm.runInContext(src, context, { filename: 'similar-patterns.js' });
const P = context.window.SerapiPatterns;

const samples = [
  '〇〇の経験があるから、〇〇に活かせそうって、応援された！',
  '〇〇の経験があると、〇〇のヒントになりそうってアドバイスをもらった！',
  '〇〇の経験は、〇〇に活かせそうかもしれないって勧められた！',
];
const sigs = samples.map((s) => P.signature(s));
console.log('SIGS', JSON.stringify(sigs));
assert.ok(P.signatureSimilarity(sigs[0], sigs[1]) >= 0.6, 'first two patterns group');
assert.ok(P.signatureSimilarity(sigs[0], sigs[2]) >= 0.55, 'third pattern groups');

const unrelated = [
  '今日は雨が降っています。',
  '会議は明日の午後から始まります。',
  'このゲームはとても面白いですね。',
];
for (const text of unrelated) {
  assert.ok(P.signatureSimilarity(sigs[0], P.signature(text)) < 0.5, 'unrelated does not match: ' + text);
}

const corpus = samples.map((srcText, i) => ({ no: i + 1, src: srcText, tgt: '译文' + (i + 1) }));
const candidates = P.buildCandidates(corpus, 1, { maxLength: 3, threshold: 0.55, limit: 8 });
console.log('CANDIDATES', JSON.stringify(candidates.map((c) => ({ no: c.candidateNo, score: c.score, len: c.length }))));
assert.ok(candidates.length > 0, 'pattern candidates found');
assert.ok(candidates.some((c) => Number(c.candidateNo) === 2 || Number(c.candidateNo) === 3), 'second/third sample is found');
assert.ok(candidates.every((c) => c.score >= 0.5), 'no low-confidence broad matches');

// E402: the hidden-drawer badge still updates, but repeated selection changes
// must reuse signatures and pairwise comparisons instead of running the full
// O(rows * window-lengths) computation on every switch.
{
  const words = ['設定画面を開きます', '変更を保存します', 'エラーが発生しました',
    '翻訳を確認してください', 'ファイルを選択します', '次へ進みます', '別の文です', '確認が完了しました'];
  const corpusLarge = Array.from({ length: 2500 }, (_, i) => ({
    no: i + 1,
    src: `${words[i % words.length]} ${words[(i * 3 + 1) % words.length]} ${words[(i * 7 + 2) % words.length]}。`,
    tgt: `synthetic-${i}`,
  }));
  const cache = {};
  const first = P.buildCandidates(corpusLarge, 1250, { limit: 6, maxLength: 6, threshold: 0.68, cache });
  const firstTableCount = cache.tables.size;
  const started = performance.now();
  const next = P.buildCandidates(corpusLarge, 1251, { limit: 6, maxLength: 6, threshold: 0.68, cache });
  const elapsed = performance.now() - started;
  assert.ok(first.length > 0 && next.length > 0, 'the cached path still finds candidates');
  assert.ok(cache.tables.size - firstTableCount <= 1,
    'switching to the adjacent row should compute at most its one new signature table');
  assert.ok(elapsed < 500,
    `adjacent-row cached pattern search must stay sub-second; got ${elapsed.toFixed(1)}ms`);
  const changed = corpusLarge.map((seg, i) => i === 1251 ? { ...seg, src: '全く別の文です。' } : seg);
  const fresh = P.buildCandidates(changed, 1250, { limit: 6, maxLength: 6, threshold: 0.68 });
  const reused = P.buildCandidates(changed, 1250, { limit: 6, maxLength: 6, threshold: 0.68, cache });
  assert.deepStrictEqual(reused, fresh, 'a source-text change invalidates the signature cache');
}

console.log('SIMILAR_PATTERNS_TEST: PASS');
