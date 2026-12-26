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

  // -------------------------------------------------------------------------
  // Context card + preview-row map + first-preview single retry.
  // Execute the real app.js functions (sliced from source, never copied).
  // -------------------------------------------------------------------------
  {
    const appSrc = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
    const workspaceSource = (name) => fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', name), 'utf8');
    function sliceBetween(startMarker, endMarker) {
      const start = appSrc.indexOf(startMarker);
      const end = appSrc.indexOf(endMarker, start);
      assert.ok(start >= 0 && end > start, 'app.js slice missing: ' + startMarker);
      return appSrc.slice(start, end);
    }
    const contextSlice = sliceBetween('function formatContextText(text) {', 'function applyWorkspaceCardVisibility() {');
    const previewInfoSlice = sliceBetween('function previewInfoLines(seg) {', 'function renderSegmentInfoExtras() {');
    const applyPreviewSlice = sliceBetween('function applyPreviewContext(rows, sourceMeta) {', 'const contextGate');
    const loadContextSlice = sliceBetween('async function loadContextForSegment(seg, index) {', 'function applySegmentInfo(data) {');

    const bySelector = new Map();
    function fakeEl() {
      const classes = new Set();
      return {
        textContent: '', innerHTML: '', hidden: false, title: '',
        classList: {
          add: (name) => classes.add(name),
          remove: (name) => classes.delete(name),
          contains: (name) => classes.has(name),
        },
      };
    }
    const pick = (selector) => {
      if (!bySelector.has(selector)) bySelector.set(selector, fakeEl());
      return bySelector.get(selector);
    };
    const timers = new Map();
    let timerSeq = 0;
    let infoExtrasCalls = 0;
    const vmContext = {
      console, JSON, Array, String, Object, Number, Map, Set, Math, Promise, Date,
      esc: (value) => String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
      segments: [], state: { current: 0 }, uiConfig: { show_context_card: true },
      previewRows: {}, previewContextDoc: '',
      currentDocumentUrl: 'https://example.test/memoqweb/editor/projects/p/docs/d',
      workspaceSource: 'engine-listRows',
      engineSync: { getDocumentKey: () => 'doc-1', getDocumentGeneration: () => 7 },
      renderSegmentInfoExtras: () => { infoExtrasCalls += 1; },
      $: pick,
      document: { querySelector: pick },
      setTimeout: (fn, ms) => {
        const id = ++timerSeq;
        timers.set(id, { fn, ms });
        return id;
      },
      clearTimeout: (id) => { timers.delete(id); },
    };
    vmContext.window = vmContext;
    vm.createContext(vmContext);
    vm.runInContext(workspaceSource('async-core.js'), vmContext);
    vmContext.contextGate = vmContext.window.SerapiAsyncCore.createGate();
    vm.runInContext(contextSlice + '\n' + previewInfoSlice + '\n' + applyPreviewSlice + '\n' + loadContextSlice, vmContext);
    const flush = async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); };

    // --- Same-speaker previous-row context --------------------------------
    const contextSegments = [
      { no: 1, key: '1', speaker: 'Alice', src: 'oldest-src', tgt: 'oldest-tgt', maxLen: 0, previewTextLines: [] },
      { no: 2, key: '2', speaker: 'Bob', src: 'bob-src', tgt: 'bob-tgt', maxLen: 0, previewTextLines: [] },
      { no: 3, key: '3', speaker: 'Alice', src: 'prev2-src', tgt: 'prev2-tgt', maxLen: 0, previewTextLines: [] },
      { no: 4, key: '4', speaker: 'Alice', src: 'prev1-src', tgt: 'prev1-tgt', maxLen: 0, previewTextLines: [] },
      { no: 5, key: '5', speaker: 'Alice', src: 'current-src', tgt: '', maxLen: 0, previewTextLines: [] },
      { no: 6, key: '6', speaker: 'Alice', src: 'after-src', tgt: 'after-tgt', maxLen: 0, previewTextLines: [] },
      { no: 7, key: '7', speaker: '', src: 'no-speaker-src', tgt: '', maxLen: 0, previewTextLines: [] },
    ];
    vmContext.segments = contextSegments;
    vmContext.state.current = 4;
    vmContext.uiConfig.show_context_card = true;
    vmContext.renderContext();
    const speakerChip = pick('#ctxSpeaker');
    const contextTrack = pick('#contextTrack');
    const contextPanel = pick('#contextPanel');
    assert.strictEqual(speakerChip.textContent, 'Alice');
    assert.strictEqual(speakerChip.title, '同角色前文');
    assert.strictEqual(contextPanel.hidden, false, 'context is visible when same-speaker rows exist');
    assert.strictEqual((contextTrack.innerHTML.match(/data-no=/g) || []).length, 2,
      'context shows at most two previous rows');
    assert.ok(contextTrack.innerHTML.includes('data-no="4"') && contextTrack.innerHTML.includes('data-no="3"'),
      'nearest previous same-speaker rows are shown');
    assert.ok(contextTrack.innerHTML.indexOf('data-no="4"') < contextTrack.innerHTML.indexOf('data-no="3"'),
      'the previous sentence comes before the one before it');
    assert.ok(!contextTrack.innerHTML.includes('data-no="1"'),
      'a third earlier same-speaker row is cut off by the two-row cap');
    assert.ok(!contextTrack.innerHTML.includes('data-no="2"'), 'a different speaker is never context');
    assert.ok(!contextTrack.innerHTML.includes('after-src') && !contextTrack.innerHTML.includes('data-no="6"'),
      'rows after the current segment are never shown as context');
    assert.ok(contextTrack.innerHTML.includes('上一句') && contextTrack.innerHTML.includes('上上句'));
    assert.ok(contextTrack.innerHTML.includes('prev1-src') && contextTrack.innerHTML.includes('prev1-tgt'),
      'context shows the previous source and translation');

    // Speaker translations list the same-speaker rows with a non-empty target.
    assert.strictEqual(pick('#ctxSpeakerTm').hidden, false);
    assert.strictEqual(pick('#ctxTmCount').textContent, '3 条');
    assert.ok(pick('#ctxTmList').innerHTML.includes('data-no="1"')
      && pick('#ctxTmList').innerHTML.includes('data-no="4"'));

    // A speaker with no same-speaker previous rows gets explicit empty states
    // rather than a silently vanishing context card.
    vmContext.state.current = 1; // Bob: no earlier Bob rows.
    vmContext.renderContext();
    assert.strictEqual(pick('#ctxSpeaker').textContent, 'Bob');
    assert.strictEqual(contextPanel.hidden, false, 'a known speaker keeps the context card visible');
    assert.ok(contextTrack.innerHTML.includes('暂无同角色前文'), 'missing previous context has an explicit empty state');
    assert.strictEqual(pick('#ctxSpeakerTm').hidden, false, 'speaker translation section stays visible');
    assert.strictEqual(pick('#ctxTmCount').textContent, '0 条');
    assert.ok(pick('#ctxTmList').innerHTML.includes('暂无该角色的既往译法'),
      'missing prior translations has an explicit empty state');
    vmContext.state.current = 4;

    // A row without a speaker hides the card.
    vmContext.state.current = 6;
    vmContext.renderContext();
    assert.strictEqual(pick('#ctxSpeaker').textContent, '—');
    assert.strictEqual(pick('#ctxSpeaker').title, 'memoQ 没有返回该段角色');
    assert.strictEqual(contextPanel.hidden, true, 'no speaker means no context card');
    assert.strictEqual(contextTrack.innerHTML, '');

    // Disabling the card prevents computing/showing any previous rows.
    vmContext.state.current = 4;
    vmContext.uiConfig.show_context_card = false;
    vmContext.renderContext();
    assert.strictEqual(contextPanel.hidden, true, 'disabled context card stays hidden');
    assert.strictEqual(contextTrack.innerHTML, '', 'disabled context card renders no previous rows');
    assert.strictEqual(pick('#ctxSpeaker').textContent, 'Alice', 'the speaker chip still reflects the row');
    vmContext.uiConfig.show_context_card = true;

    // Virtual scaffold rows cannot be used as previous context (they have no text).
    contextSegments[3]._virtual = true;
    vmContext.renderContext();
    assert.strictEqual((contextTrack.innerHTML.match(/data-no=/g) || []).length, 2,
      'a virtual previous row is skipped and the next real same-speaker row fills the slot');
    assert.ok(contextTrack.innerHTML.includes('data-no="3"') && contextTrack.innerHTML.includes('data-no="1"'),
      'skipping the virtual row falls back to earlier real rows');
    assert.ok(!contextTrack.innerHTML.includes('data-no="4"'));
    delete contextSegments[3]._virtual;

    // --- applyPreviewContext -> speaker propagation -> context render -------
    const newSegments = [
      { no: 1, key: '10', speaker: '', src: 'a', tgt: '', maxLen: 0, previewTextLines: [] },
      { no: 2, key: '11', speaker: '', src: 'b', tgt: '', maxLen: 0, previewTextLines: [] },
    ];
    vmContext.segments = newSegments;
    vmContext.state.current = 1;
    infoExtrasCalls = 0;
    vmContext.applyPreviewContext([
      { rowNo: 1, speaker: 'Carol', maxLen: 12, previewTextLines: [{ label: '字数限制', value: '12' }] },
      { rowNo: 2, speaker: 'Carol', maxLen: 9, previewTextLines: [{ label: '字数限制', value: '9' }] },
    ]);
    assert.strictEqual(newSegments[1].speaker, 'Carol', 'preview speaker is propagated to the current row');
    assert.strictEqual(newSegments[1].maxLen, 9);
    assert.strictEqual(newSegments[0].speaker, 'Carol', 'previous rows also receive their preview speaker');
    assert.ok(infoExtrasCalls >= 1, 'preview rows refresh the segment info extras');
    assert.strictEqual(vmContext.previewRows[1].maxLen, 12);
    assert.ok(contextTrack.innerHTML.includes('data-no="1"'),
      'applying the preview speaker re-renders the context card with newly-known rows');

    // --- Segment info reads the latest preview-row map after virtual replacement.
    const replaced = { no: 1, key: '1-replaced', speaker: 'Carol', maxLen: 0, previewTextLines: [] };
    const lines = vmContext.previewInfoLines(replaced);
    assert.strictEqual(lines.length, 1, 'the preview map wins over the replacement row copy');
    assert.strictEqual(lines[0].label, '字数限制');
    assert.strictEqual(lines[0].value, '12');
    // A stale copy on the replacement row must not shadow the latest map.
    replaced.previewTextLines = [{ label: 'stale', value: 'stale' }];
    const latest = vmContext.previewInfoLines(replaced);
    assert.strictEqual(latest.length, 1);
    assert.strictEqual(latest[0].value, '12', 'previewInfoLines uses the latest previewRows map');
    // Rows not present in the map fall back to the segment copy.
    const fallbackLines = vmContext.previewInfoLines({
      no: 999, previewTextLines: [{ label: '已有', value: 'ok' }],
    });
    assert.strictEqual(fallbackLines.length, 1);
    assert.strictEqual(fallbackLines[0].label, '已有');
    // Source/translation cells are excluded from the info panel; lines cap at 12.
    vmContext.previewRows[77] = {
      maxLen: 0,
      previewTextLines: [
        { label: 'Source (原文)', value: 'source-secret' },
        { label: 'Target (翻译)', value: 'target-secret' },
        ...Array.from({ length: 14 }, (_, i) => ({ label: '信息' + i, value: 'v' + i })),
      ],
    };
    const filtered = vmContext.previewInfoLines({ no: 77, previewTextLines: [] });
    assert.strictEqual(filtered.length, 12, 'preview lines are capped at 12');
    assert.ok(!filtered.some((line) => /source-secret|target-secret/.test(line.value)),
      'source/translation preview cells never reach segment info');

    // --- First preview request: single 700ms retry, no loop -----------------
    const requests = [];
    const responses = [];
    newSegments[0]._previewRetry = undefined;
    vmContext.previewRows = {};
    vmContext.previewContextDoc = '';
    vmContext.state.current = 0;
    vmContext.serapiHost = {
      invokeEngineApi: async (name, args) => {
        assert.strictEqual(name, 'previewContextReq');
        requests.push(args);
        return responses.shift() || { ok: true, value: { ok: true, rows: [] } };
      },
    };
    responses.push({ ok: true, value: { ok: true, rows: [] } });
    responses.push({
      ok: true,
      value: { ok: true, rows: [{ rowNo: 1, maxLen: 10, previewTextLines: [{ label: '字数限制', value: '10' }] }] },
    });
    await vmContext.loadContextForSegment(newSegments[0], 0);
    await flush();
    assert.strictEqual(requests.length, 1);
    assert.strictEqual(requests[0][0], true, 'the first request asks for a forced preview reload');
    assert.strictEqual(requests[0][1], '7:1');
    assert.strictEqual(timers.size, 1, 'a missing first preview schedules exactly one retry timer');
    assert.strictEqual([...timers.values()][0].ms, 700, 'the first-preview retry waits 700ms');
    assert.strictEqual(newSegments[0]._previewRetry, true, 'the retry flag is set before the timer fires');
    assert.deepStrictEqual(Object.keys(vmContext.previewRows), [], 'the empty first response cache holds no row yet');

    const retry = [...timers.values()][0];
    timers.clear();
    retry.fn();
    await flush();
    assert.strictEqual(requests.length, 2, 'the retry issues one more previewContextReq');
    assert.strictEqual(requests[1][0], false, 'the retry reuses the bridge cache instead of forcing');
    assert.strictEqual(requests[1][1], '7:2');
    assert.strictEqual(timers.size, 0, 'a fulfilled retry does not schedule another timer');
    assert.strictEqual(vmContext.previewRows[1].maxLen, 10, 'retry rows populate the preview map');
    assert.strictEqual(newSegments[0].maxLen, 10, 'retry rows update the segment metadata');
    assert.strictEqual(newSegments[0]._previewRetry, true);

    // Still empty on retry: no loop (the flag allows only the one retry).
    const secondSeg = { no: 2, key: '11b', speaker: '', maxLen: 0, previewTextLines: [] };
    vmContext.segments = [newSegments[0], secondSeg];
    vmContext.state.current = 1;
    responses.push({ ok: true, value: { ok: true, rows: [] } });
    responses.push({ ok: true, value: { ok: true, rows: [] } });
    const beforeLoop = requests.length;
    await vmContext.loadContextForSegment(secondSeg, 1);
    await flush();
    assert.strictEqual(requests.length, beforeLoop + 1);
    assert.strictEqual(timers.size, 1, 'first empty preview schedules the single retry');
    const loopRetry = [...timers.values()][0];
    timers.clear();
    loopRetry.fn();
    await flush();
    assert.strictEqual(requests.length, beforeLoop + 2, 'the retry runs once even when still empty');
    assert.strictEqual(timers.size, 0, 'a still-empty retry must not schedule an endless retry loop');
    assert.strictEqual(secondSeg._previewRetry, true);

    // A response that already carries the row must not schedule any retry.
    const readySeg = { no: 1, key: '12', speaker: '', maxLen: 0, previewTextLines: [] };
    vmContext.segments = [readySeg];
    vmContext.previewRows = {};
    vmContext.state.current = 0;
    responses.push({ ok: true, value: { ok: true, rows: [{ rowNo: 1, maxLen: 7 }] } });
    const readyBefore = requests.length;
    await vmContext.loadContextForSegment(readySeg, 0);
    await flush();
    assert.strictEqual(requests.length, readyBefore + 1);
    assert.strictEqual(timers.size, 0, 'a first preview that already has its row needs no retry');
    assert.strictEqual(readySeg._previewRetry, undefined);
    assert.strictEqual(vmContext.previewRows[1].maxLen, 7);

    // The retry must not run after the user has switched to another row.
    const guardSeg = { no: 1, key: '13', speaker: '', maxLen: 0, previewTextLines: [] };
    const otherSeg = { no: 2, key: '14', speaker: '', maxLen: 0, previewTextLines: [] };
    vmContext.segments = [guardSeg, otherSeg];
    vmContext.previewRows = {};
    vmContext.state.current = 0;
    responses.push({ ok: true, value: { ok: true, rows: [] } });
    const guardBefore = requests.length;
    await vmContext.loadContextForSegment(guardSeg, 0);
    await flush();
    assert.strictEqual(timers.size, 1, 'the guard scenario scheduled its retry');
    const guardTimer = [...timers.values()][0];
    timers.clear();
    vmContext.state.current = 1;
    guardTimer.fn();
    await flush();
    assert.strictEqual(requests.length, guardBefore + 1,
      'a retry timer for a row the user left must not issue another document request');
    assert.strictEqual(timers.size, 0);
  }

  console.log('PREVIEW_CONTEXT_TEST: PASS (offline only)');
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
