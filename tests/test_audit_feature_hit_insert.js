// Feature audit: inserting a selected TM target fragment whose tokens all map
// to nothing must report that mapping failure instead of claiming the caret
// is not in the target editor. synthetic: true — all hits/tokens are offline.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hit-insert.js'), 'utf8');
const context = { window: {}, console, JSON, Array, String, Object, Number };
vm.createContext(context);
vm.runInContext(source, context);

function makeHarness(options) {
  const opts = options || {};
  const calls = { fragment: [], wholeText: [], caretText: [], wholeTokens: [], caretTokens: [], toasts: [], noted: [] };
  const hit = opts.hit;
  const api = context.window.SerapiHitInsert.create({
    document: { querySelector: () => null },
    selectHits: () => [hit],
    getSegments: () => (opts.noSegments ? [] : [{ key: 'k1', no: 1, src: 'synthetic source', tgt: 'synthetic target' }]),
    state: { current: 0 },
    toast: (message) => calls.toasts.push(String(message)),
    selectedTokensFromRoot: () => opts.selected || null,
    mapFragmentTokensToSource: () => opts.mapped || { tokens: [], dropped: 0 },
    insertTokenFragmentAtTarget: (tokens) => {
      calls.fragment.push(tokens);
      if (!Array.isArray(tokens) || !tokens.length) return false;
      if (opts.failFragment) return false;
      return true;
    },
    hitTagStats: () => ({ tags: 1, newlines: 0 }),
    wholeInsertMode: () => opts.mode || 'caret',
    insertWholeTokensAtTarget: (tokens) => { calls.wholeTokens.push(tokens); return true; },
    insertTokensAtTarget: (tokens) => { calls.caretTokens.push(tokens); return true; },
    insertWholeTextAtTarget: (text) => { calls.wholeText.push(text); return true; },
    insertTextAtTarget: (text) => { calls.caretText.push(text); return true; },
    stripHitTagMarkers: (value) => value,
    onHitInserted: (seg, h) => calls.noted.push([seg, h]),
  });
  return { api, calls };
}

const unmatchedTag = { t: 'tag', name: 'mq:rxt', display: '${z}' };
const tmHit = { type: 'TM', tgt: 'A ${z} end', tgtTokens: [unmatchedTag] };

// A selected TM fragment whose only tokens cannot be mapped to the current
// source: there is nothing to insert, and the editor focus is not the problem.
{
  const h = makeHarness({
    hit: tmHit,
    selected: [unmatchedTag],
    mapped: { tokens: [], dropped: 1 },
  });
  h.api.insertHit(0);
  assert.strictEqual(h.calls.fragment.length, 0,
    'an empty mapped fragment must not call the token-fragment insert path');
  assert.ok(!h.calls.toasts.some((message) => message.includes('请先点进译文行')),
    'an empty mapped fragment must not be reported as a missing target focus: ' + JSON.stringify(h.calls.toasts));
  assert.ok(h.calls.toasts.some((message) => message.includes('Tag') && message.includes('不对应')),
    'the toast explains that the selected Tag has no source counterpart: ' + JSON.stringify(h.calls.toasts));
  assert.strictEqual(h.calls.wholeText.length + h.calls.caretText.length
    + h.calls.wholeTokens.length + h.calls.caretTokens.length, 0,
  'a failed selected fragment must not fall back to inserting other hit content');
  assert.strictEqual(h.calls.noted.length, 0, 'a failed fragment insert does not notify a TM insertion');
}

// A genuinely missing target focus still uses the focus message.
{
  const token = { t: 'text', v: 'mapped' };
  const h = makeHarness({
    hit: tmHit,
    selected: [unmatchedTag],
    mapped: { tokens: [token], dropped: 0 },
    failFragment: true,
  });
  h.api.insertHit(0);
  assert.deepStrictEqual(h.calls.fragment.length, 1, 'mapped tokens reach the fragment insertion path');
  assert.ok(h.calls.toasts.some((message) => message.includes('请先点进译文行')),
    'a false return from the target insert still reports the focus problem: ' + JSON.stringify(h.calls.toasts));
  assert.strictEqual(h.calls.noted.length, 0, 'a rejected fragment insert does not notify a TM insertion');
}

// Control: a selected fragment with mapped tokens inserts that fragment and
// reports the skipped Tag count.
{
  const token = { t: 'text', v: 'kept' };
  const h = makeHarness({
    hit: tmHit,
    selected: [unmatchedTag, token],
    mapped: { tokens: [token], dropped: 1 },
  });
  h.api.insertHit(0);
  assert.deepStrictEqual(h.calls.fragment, [[token]], 'only the mapped fragment token is inserted');
  assert.ok(h.calls.toasts.some((message) => message.includes('已插入 TM 片段') && message.includes('跳过 1')),
    'a partially mapped fragment reports the skipped Tag: ' + JSON.stringify(h.calls.toasts));
  assert.strictEqual(h.calls.noted.length, 1, 'a successful fragment insert still notifies the TM hook');
}

console.log('AUDIT_FEATURE_HIT_INSERT_TEST: PASS');
