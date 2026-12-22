// 能力探测契约：新版编辑器只读写当前段。全部合成 DOM，不联网。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = require('./_page_source');

function load(pathname, setup) {
  const context = {
    console, URL, JSON, Date, Promise, Object, Array, String, Number, Boolean, Math,
    setTimeout, setInterval: () => 0, clearInterval() {},
    location: { pathname, href: 'https://example.test' + pathname,
                origin: 'https://example.test', host: 'example.test' },
    document: {
      activeElement: null,
      querySelector() { return null; },
      querySelectorAll() { return []; },
      getElementById() { return null; },
      createElement() { return { innerHTML: '' }; },
      addEventListener() {},
    },
    WebTrans: { Core: {} },
    qt: { webChannelTransport: {} },
    QWebChannel: function (_transport, callback) {
      callback({ objects: { mdBridge: { push() {} } } });
    },
    fetch() { throw new Error('no fetch expected'); },
  };
  setup(context);
  context.window = context;
  vm.createContext(context);
  vm.runInContext(SRC, context, { filename: 'bridge.js' });
  return context;
}

const neu = load('/memoqweb/editor/projects/p/docs/d', () => {});
const nc = neu.__md.api.capabilities();
assert.strictEqual(nc.editor, 'new');
assert.strictEqual(nc.ok, true);
assert.strictEqual(nc.features.listRows, false);
// 命中/段信息走文档 API：路径匹配即可用，不要求结果面板已渲染。
assert.strictEqual(nc.features.tmHits, true);
assert.strictEqual(nc.features.segmentInfo, true);
assert.strictEqual(nc.features.filter, true);
// 新版语词检索走文档 concordance 接口。
assert.strictEqual(nc.features.concordance, true);
assert.strictEqual(nc.reasons.concordance, undefined);
assert.strictEqual(nc.features.findReplace, true);
assert.strictEqual(nc.features.terms, true);
// 新版术语编辑/添加走新版文档接口：能力开启。
assert.strictEqual(nc.features.termEdit, true);
assert.strictEqual(nc.features.termQuickAdd, true);
// 新版确认/拒绝走 HTTP 行接口，能力置真。
assert.strictEqual(nc.features.confirm, true);
assert.strictEqual(nc.features.reject, true);
assert.ok(nc.reasons.listRows);
assert.strictEqual(nc.reasons.filter, undefined);
assert.strictEqual(nc.fingerprint.ok, false);
assert.ok(nc.fingerprint.missing.indexOf('proseMirror') >= 0);
// 端点表与文档状态是写策略/能力判断的输入。
assert.strictEqual(nc.features.endpoints.rows, true);
assert.strictEqual(nc.features.endpoints.lock, true);
assert.strictEqual(nc.features.endpoints.splitJoin, true);
assert.ok(nc.features.document);
assert.strictEqual(nc.features.writePolicy.canWrite, true);
assert.strictEqual(nc.features.version, '');
assert.strictEqual(nc.adapter.id, 'memoq-webtrans-new');
assert.strictEqual(nc.adapter.schemaVersion, 1);
assert.strictEqual(nc.adapter.contract, 'capabilities-v1');
assert.strictEqual(nc.adapter.editorVersion, 'unknown');
assert.strictEqual(nc.adapter.contractVersion, 1);
assert.strictEqual(nc.adapter.protocolVersion, 1);
assert.strictEqual(nc.adapter.capabilitiesSource, 'probe');
assert.strictEqual(nc.adapter.schemaSupported, true);
assert.strictEqual(nc.adapter.minProtocolVersion, 1);
assert.strictEqual(nc.adapter.maxProtocolVersion, 1);
assert.ok(Array.isArray(nc.adapter.statusVocabulary) && nc.adapter.statusVocabulary.includes('confirmed'));
assert.strictEqual(nc.capabilityEvidence.listRows, nc.features.listRows ? 'probe' : 'unavailable');
assert.strictEqual(nc.capabilityEvidence.confirm, 'probe');
assert.strictEqual(nc.capabilityEvidence.endpoints, 'probe');

console.log('CAPABILITIES_TEST: PASS');
