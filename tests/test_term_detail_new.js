// 新版术语详情：必须走文档 REST entry，不得回退 QTermService（会 401）。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const source = readBridgeSource('terms_api.js');
const context = { console, Promise, URL, JSON, Date };
context.window = context;
vm.createContext(context);
vm.runInContext(source, context, { filename: 'terms_api.js' });

const pushed = [];
const failures = [];
const entry = {
  entryId: 7,
  readOnlyTb: false,
  languages: {
    jpn: {
      definition: '原文定义',
      terms: [{ term: '攻撃力', example: '攻撃力が上がった。' }],
      fields: [{ name: 'Subject', value: '游戏' }],
    },
    'zho-CN': {
      definition: '译文定义',
      terms: [{ term: '攻击力', example: '攻击力提升了。' }],
    },
  },
};

const api = context.__mdTermsApi.create({
  detectEditor: () => 'new',
  docBase: () => '/api/editor/projects/demo/docs/doc',
  headers: () => ({ 'X-CSRF-TOKEN': 'demo' }),
  fetch: async (url, options) => {
    assert.ok(url.includes('/resources/termbases/tb-1/entries/7'), url);
    assert.strictEqual(options.headers['X-CSRF-TOKEN'], 'demo');
    return { ok: true, status: 200, json: async () => entry };
  },
  push: (type, payload) => pushed.push({ type, payload }),
  fail: (type, req, err) => failures.push({ type, req, err }),
});

(async () => {
  api.termDetail('req-1', {
    tbGuid: 'tb-1', entryId: 7, sourceLang: 'jpn', targetLang: 'zho-CN',
  });
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
    if (pushed.length || failures.length) break;
  }
  assert.deepStrictEqual(failures, []);
  assert.strictEqual(pushed.length, 1);
  const payload = pushed[0].payload;
  assert.strictEqual(pushed[0].type, 'term-detail');
  assert.strictEqual(payload.sourceLang, 'jpn');
  assert.strictEqual(payload.targetLang, 'zho-CN');
  assert.strictEqual(payload.languages.length, 2);
  const jpn = payload.languages.find((item) => item.code === 'jpn');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(jpn.terms)), ['攻撃力']);
  assert.strictEqual(jpn.definition, '原文定义');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(jpn.examples)), ['攻撃力が上がった。']);
  console.log('TERM_DETAIL_NEW_TEST: PASS');
})().catch((err) => {
  console.error(err.stack || err);
  process.exit(1);
});
