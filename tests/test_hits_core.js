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
console.log('HITS_CORE_TEST: PASS');
