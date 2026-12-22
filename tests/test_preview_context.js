// 预览附加信息解析 + 换行 tag 定义复用（离线，纯 JS）。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

const ROOT = path.join(__dirname, '..');
const previewSrc = readBridgeSource('preview_context.js');
const tagIdentitySrc = readBridgeSource('tag_identity.js');
const segmentSrc = readBridgeSource('segment_view.js');
const segmentApiSrc = readBridgeSource('segment_api.js');
const rowsStoreSrc = readBridgeSource('rows_store.js');

function el(tag, options) {
  const o = options || {};
  return {
    tagName: tag,
    textContent: o.text || '',
    className: o.className || '',
    attrs: o.attrs || {},
    left: o.left || null,
    right: o.right || null,
    header: o.header || null,
    span: o.span || null,
    others: o.others || [],
    getAttribute(name) { return this.attrs[name] === undefined ? null : this.attrs[name]; },
    querySelector(sel) {
      if (sel === 'span[data-labIdx]') return this.span;
      if (sel === 'td.left') return this.left;
      if (sel === 'td.right') return this.right;
      if (sel === 'td.cellheader') return this.header;
      return null;
    },
    querySelectorAll(sel) { return (sel === 'tr.other' || sel === 'tr') ? this.others : []; },
  };
}

function row(label, value) {
  return el('tr', {
    left: el('td', { text: label, className: 'left' }),
    right: el('td', { text: value, className: 'right' }),
  });
}

function headerRow(text) {
  return el('tr', { header: el('td', { text: text, className: 'cellheader' }) });
}

const tables = [
  el('table', {
    span: el('span', { attrs: { 'data-labIdx': '0', sourcecell: '[A]1' } }),
    others: [headerRow('Sheet1!B1577'),
             row('話者・送信者 - Sheet1!D (注释)', 'Alice'),
             row('字数限制 - Sheet1!C (长度限制)', '8'),
             row('Source (原文)', 'source-secret'),
             row('Target (翻译 - zho-CN)', 'target-secret'),
             row('本文3_公式サイト!B (ID)', 'row-id-123')],
  }),
  el('table', {
    span: el('span', { attrs: { 'data-labIdx': '1', sourcecell: '[A]1' } }),
    others: [row('話者・送信者 - Sheet1!D (注释)', 'Bob'),
             row('字数限制 - Sheet1!C (长度限制)', '3')],
  }),
  // Excel blocks leave the speaker cell empty after the first row.
  el('table', {
    span: el('span', { attrs: { 'data-labIdx': '2', sourcecell: '[A]1' } }),
    others: [row('字数限制 - Sheet1!C (长度限制)', '4')],
  }),
];

// 长文档会拆成多个 preview htmlp；每个文件都有自己的 structuralId -> rowId 映射。
const secondFileTables = [
  el('table', {
    span: el('span', { attrs: { 'data-labIdx': '0', sourcecell: '[B]1' } }),
    others: [row('話者・送信者 - Sheet1!D (注释)', 'Carol')],
  }),
  el('table', {
    span: el('span', { attrs: { 'data-labIdx': '1', sourcecell: '[B]2' } }),
    // A genuinely blank speaker label must stay blank; it must not inherit Carol.
    others: [row('', '')],
  }),
];

const context = {
  window: null, console, JSON, Promise, Array, Object, String, Number,
  isFinite, URL, setTimeout, encodeURIComponent, decodeURIComponent,
  location: { pathname: '/memoqweb/editor/projects/p/docs/d' },
  DOMParser: function () {
    return { parseFromString(html) {
      return { querySelectorAll: () => (String(html).includes('SECOND_FILE') ? secondFileTables : tables) };
    } };
  },
};
context.window = context;
context.__md = {};
vm.createContext(context);
vm.runInContext(readBridgeSource('adapter_dom.js'), context, { filename: 'adapter_dom.js' });
context.__serapiBridge = { require: (id) => id === 'adapter_dom.js' ? context.__mdAdapterDom : null };
vm.runInContext(previewSrc, context, { filename: 'preview_context.js' });
vm.runInContext(tagIdentitySrc, context, { filename: 'tag_identity.js' });
vm.runInContext(segmentSrc, context, { filename: 'segment_view.js' });
vm.runInContext(rowsStoreSrc, context, { filename: 'rows_store.js' });
vm.runInContext(segmentApiSrc, context, { filename: 'segment_api.js' });

const pushes = [];
const fetchMock = async (url) => {
  if (url.includes('/preview/meta')) {
    return { ok: true, json: async () => [{
      files: [
        { name: 'doc0.htmlp', rowIdsByStructuralIds: { '0': [0], '1': [1], '2': [2] } },
        { name: 'doc1.htmlp', rowIdsByStructuralIds: { '0': [20], '1': [21] } },
      ],
    }] };
  }
  if (url.includes('/preview/html/')) {
    return { ok: true, text: async () => (url.includes('doc1') ? '<html>SECOND_FILE</html>' : '<html></html>') };
  }
  throw new Error('unexpected ' + url);
};

const api = context.window.__mdPreviewContext.create({
  fetch: fetchMock,
  headers: () => ({}),
  docBase: () => '/memoqweb/editor/api/editor/projects/p/docs/d',
  push: (type, data) => pushes.push({ type, data }),
});

(async () => {
  const started = api.previewContextReq();
  assert.strictEqual(started.ok, true);
  await new Promise((r) => setTimeout(r, 20));
  const evt = pushes.find((p) => p.type === 'preview-context');
  assert.ok(evt, pushes);
  assert.strictEqual(evt.data.ok, true);
  const rows = evt.data.rows;
  assert.strictEqual(rows.length, 5, 'both preview files are parsed');
  assert.strictEqual(rows[0].rowNo, 1);
  assert.strictEqual(rows[0].speaker, 'Alice');
  assert.strictEqual(rows[0].maxLen, 8);
  assert.ok(rows[0].extras.some((e) => e.kind === 'speaker' && e.value === 'Alice'));
  assert.ok(rows[0].extras.some((e) => e.label === '表格位置' && e.value === 'Sheet1!B1577'),
    'single-cell cellheader is retained as table metadata');
  assert.strictEqual(rows[1].speaker, 'Bob');
  assert.strictEqual(rows[1].maxLen, 3);
  assert.strictEqual(rows[2].speaker, '', 'blank speaker cell means no speaker, not inherited');
  assert.ok(!rows[2].speakerInherited, 'no speaker inheritance');
  assert.strictEqual(rows[2].maxLen, 4);
  assert.strictEqual(rows[3].rowNo, 21, 'second preview file uses its own rowId map');
  assert.strictEqual(rows[3].speaker, 'Carol');
  assert.strictEqual(rows[4].rowNo, 22);
  assert.strictEqual(rows[4].speaker, '', 'blank label/value row does not inherit Carol');
  assert.ok(Array.isArray(rows[0].previewTextLines) && rows[0].previewTextLines.length > 0,
    'raw preview label/value lines are preserved');
  assert.ok(rows[0].previewTextLines.some((line) => line.label && line.value),
    'raw preview line has an explicit label and value');
  assert.ok(rows[0].previewTextLines.some((line) => /\(ID\)/.test(line.label) && line.value === 'row-id-123'),
    'ID table line remains available');
  assert.ok(!rows[0].previewTextLines.some((line) => /source-secret|target-secret/.test(line.value)),
    'source/translation table values are not passed to the workspace');
  assert.ok(!rows[0].previewTextLines.some((line) => /原文|翻译|source|target/i.test(line.label)),
    'source/translation table labels are excluded');

  // 换行 tag 写回必须复用原文 tag 的 name/attributes（数字编号不强制）。
  const view = context.window.__mdSegmentView.create({ tagIdentity: context.window.__mdTagIdentity });
  const srcNl = { type: 2, tagType: 1, inlineTagType: 2, name: 'mq:ch',
                  display: { isSpecial: true, text: 'br' },
                  attributes: [{ type: 1, name: 'val', value: '\n' }] };
  const out = view.newTokenSymbols([{ t: 'newline' }], srcNl);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].name, 'mq:ch');
  assert.deepStrictEqual(out[0].attributes, srcNl.attributes);
  const fallback = view.newTokenSymbols([{ t: 'newline' }]);
  assert.strictEqual(fallback[0].attributes[0].value, '\r\n');

  // view 写入换行时必须复用原文 mq:ch 的完整 PM attrs（含 output 编号），
  // 不能造一颗 output 为空的默认 tag，否则 memoQ 会重新编号成 2。
  const createdTags = [];
  const schema = {
    marks: {},
    text: (text) => ({ isText: true, text }),
    nodes: { tag: { create: (attrs) => { createdTags.push(attrs); return { type: { name: 'tag' }, attrs }; } } },
  };
  const doc = {
    attrs: { rowId: 0, segmentType: 'target', locked: false },
    forEach() {},
    content: { size: 0 },
    textBetween: () => '',
  };
  const writeView = { state: { schema, doc, tr: { replaceWith: () => ({}) } }, dispatch() {} };
  const srcNewlineAttrs = {
    type: 'inline-closed', name: 'mq:ch', output: '1', isSpecial: true, displayText: 'br',
    attributes: [{ type: 1, name: 'val', value: '\r\n' }],
  };
  const wroteNewline = view.newWriteSegment(writeView,
    [{ t: 'text', v: 'A' }, { t: 'newline' }, { t: 'text', v: 'B' }],
    [srcNewlineAttrs]);
  assert.strictEqual(wroteNewline.ok, true, wroteNewline);
  assert.strictEqual(createdTags.length, 1, createdTags);
  assert.strictEqual(createdTags[0].output, '1', createdTags[0]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(createdTags[0].attributes)), {
    val: { type: 1, name: 'val', value: '\r\n' },
  }, 'PM receives name-keyed attributes independently of the row API array');

  // 行缓存保留原始 source tag；写回优先用它，避免 ProseMirror attrs 丢 tagType。
  const rawTag = { type: 2, tagType: 1, inlineTagType: 2, name: 'mq:ch',
                   display: { isSpecial: true, text: 'br' },
                   attributes: [{ type: 1, name: 'val', value: '\n' }] };
  const entry = context.window.__mdRowsStore.entry(
    { id: 0, source: { symbols: [{ type: 1, value: 65 }, rawTag] },
      target: {}, meta: {} }, (s) => '', () => 'edited');
  assert.strictEqual(entry.srcTags.length, 1);
  assert.strictEqual(entry.srcTags[0].tagType, 1);

  context.XMLHttpRequest = function () {};
  let put = null;
  const viewObj = { state: { doc: {
    attrs: { locked: false, rowId: 0, segmentType: 'target' },
    content: { size: 1 },
  } } };
  const segApi = context.window.__mdSegmentApi.create({
    detect: () => 'new',
    tryFocus: () => {},
    findViewByRow: () => viewObj,
    activeView: () => viewObj,
    anyView: () => viewObj,
    readView: () => ({ srcTokens: [] }),
    oldRead: () => ({}),
    editFlags: () => ({ tracking: false, readOnly: false }),
    writeView: () => ({ ok: true }),
    refreshRow: () => {},
    putRow: (rid, body) => {
      put = body;
      return { id: 0, target: {}, meta: { status: 'edited' } };
    },
    tokenSymbols: view.newTokenSymbols,
    rowStatus: () => 'edited',
    symbolsText: () => '',
    symbolsPlain: () => '',
    rowsState: () => ({ rows: { 1: entry } }),
    oldWrite: () => ({}),
    push: () => {},
  });
  const wrote = segApi.writeSegment([{ t: 'newline' }], 0);
  assert.strictEqual(wrote.ok, true, wrote);
  assert.ok(put && put.symbols && put.symbols.length === 1, put);
  assert.strictEqual(put.symbols[0].tagType, 1);
  assert.deepStrictEqual(put.symbols[0].attributes, rawTag.attributes);

  console.log('PREVIEW_CONTEXT_TEST: PASS (offline only)');
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
