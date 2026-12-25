// Local visual projection preserves registry identity, DOM host and nativeRef.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-projection.js'), 'utf8'), context);

const token = {
  t: 'tag', name: 'mq:rxt', display: '${x}',
  nativeRef: { sourceIndex: 0, symbol: { type: 2, name: 'mq:rxt', output: '7' } },
};
const nativeBefore = JSON.stringify(token.nativeRef);
const depth = { outerHTML: '<span class="f3-depth"><i></i></span>' };
const classSet = new Set(['tag-pill', 'f3-tag', 'f3-close']);
const styleValues = {};
const attributes = { 'data-tag-id': 'tg-1' };
const pill = {
  className: 'tag-pill f3-tag f3-close', innerHTML: 'old', style: {
    setProperty(key, value) { styleValues[key] = value; },
    removeProperty(key) { delete styleValues[key]; },
  },
  classList: { contains: (name) => classSet.has(name) },
  getAttribute: (name) => attributes[name] || null,
  setAttribute(name, value) { attributes[name] = value; },
  querySelector: (selector) => selector === '.f3-depth' ? depth : null,
};
const document = { querySelectorAll: (selector) => selector === '#codePane .tag-pill[data-tag-id]' ? [pill] : [] };
const api = context.window.SerapiTagProjection.create({
  document,
  resolveToken: (id) => id === 'tg-1' ? token : null,
  ruleFor: () => ({ kind: 'color', color: 'var(--danger)' }),
  displayLabel: () => '#7 ${x}',
  pillClass: () => 'tag-color',
  iconSrc: () => '',
  esc: (value) => String(value),
});
assert.strictEqual(api.refresh(), 1);
assert.strictEqual(attributes['data-tag-id'], 'tg-1', 'registry id is unchanged');
assert.strictEqual(attributes['data-label'], '${x}', 'closing Tag keeps its full identity label');
assert.ok(pill.innerHTML.includes('${x}'));
assert.ok(pill.innerHTML.includes('f3-depth'), 'pair depth projection is retained');
assert.strictEqual(styleValues['--tag-accent'], 'var(--danger)');
assert.strictEqual(JSON.stringify(token.nativeRef), nativeBefore, 'visual refresh never mutates nativeRef');
assert.strictEqual(api.refresh(), 1, 'repeated projection uses the same DOM pill');

// Attributes set with setAttribute take raw strings: tag-render's HTML template
// escapes the text, and the HTML parser decodes it back to the same value. A
// second HTML escape in refresh would make the live DOM differ from initial render.
{
  const specialLabel = 'A & B <tag> "quoted"';
  const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[c]));
  const specialToken = { t: 'tag', name: 'mq:rxt', display: specialLabel, nativeRef: { sourceIndex: 0 } };
  const specialAttributes = { 'data-tag-id': 'tg-special' };
  const specialPill = {
    className: 'tag-pill f3-tag',
    innerHTML: 'old',
    style: { setProperty() {}, removeProperty() {} },
    classList: { contains: () => false },
    getAttribute: (name) => specialAttributes[name] || null,
    setAttribute(name, value) { specialAttributes[name] = value; },
    querySelector: () => null,
  };
  const specialApi = context.window.SerapiTagProjection.create({
    document: { querySelectorAll: () => [specialPill] },
    resolveToken: () => specialToken,
    ruleFor: () => ({ kind: 'normal' }),
    displayLabel: () => specialLabel,
    pillClass: () => 'f3-tag',
    iconSrc: () => '',
    esc,
  });
  assert.strictEqual(specialApi.refresh(), 1);
  assert.strictEqual(specialAttributes.title, specialLabel,
    'title keeps the raw label; setAttribute must not HTML-escape it again');
  assert.strictEqual(specialAttributes['data-label'], specialLabel,
    'data-label keeps the raw label; setAttribute must not HTML-escape it again');
  assert.ok(specialPill.innerHTML.includes(esc(specialLabel)),
    'the innerHTML body remains HTML-escaped in the template path');
}
// --- F3 pair markers + mapped style pills (real tag-render.js) ---------------
// The contract used to pin `data-pair-id=` / `is-pair-active` / `f3-mapped` as
// source strings. Render the real pills and drive the real pair-highlight
// listeners instead: paired pills share a non-empty pair id, standalone pills
// get their own id, style rules add f3-mapped, and hover/focus/click toggle the
// active pair on the live DOM.
{
  const WS = path.join(__dirname, '..', 'electron', 'workspace');
  const renderContext = {
    console, URL, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp, Date, Math, Promise, WeakMap,
  };
  renderContext.window = renderContext;
  vm.createContext(renderContext);
  vm.runInContext(fs.readFileSync(path.join(WS, 'tag-core.js'), 'utf8'), renderContext, { filename: 'tag-core.js' });
  renderContext.canonicalTagToken = renderContext.window.SerapiTagCore.canonicalToken;
  renderContext.splitScriptRuns = (text) => [{ text: String(text), script: 'cjk' }];
  renderContext.fontScriptFallback = () => 'cjk';
  vm.runInContext(fs.readFileSync(path.join(WS, 'tag-render.js'), 'utf8'), renderContext, { filename: 'tag-render.js' });

  const escHtml = (value) => String(value).replace(/[&<>"]/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[ch]));
  const listeners = new Map();
  let renderedPills = [];
  const renderDocument = {
    addEventListener(type, handler) {
      const list = listeners.get(type) || [];
      list.push(handler);
      listeners.set(type, list);
    },
    querySelectorAll(selector) { return selector === '.f3-tag' ? renderedPills : []; },
  };
  const ruleFor = (token) => {
    const name = token && token.name;
    if (name === 'mq:color') return { kind: 'color', color: '#123456' };
    if (name === 'mq:bold') return { kind: 'bold' };
    if (name === 'mq:italic') return { kind: 'italic' };
    if (name === 'mq:underline') return { kind: 'underline' };
    if (name === 'mq:ph') return { kind: 'placeholder' };
    return { kind: 'normal' };
  };
  const tagRender = renderContext.window.SerapiTagRender.create({
    document: renderDocument,
    esc: escHtml,
    state: {},
    uiConfig: { tag_display: 'long' },
    tagRuleFor: ruleFor,
    tagDisplayValue: (token) => String(((token && token.display && token.display.text) || (token && token.display) || '')),
    isNewlineTag: () => false,
  });

  const openToken = { t: 'tag', name: 'size', display: { text: '[size]' }, tagKind: 'open' };
  const closeToken = { t: 'tag', name: 'size', display: { text: '[/size]' }, tagKind: 'close' };
  const soloToken = { t: 'tag', name: 'hours', display: { text: '{hours}' } };
  const pairInfo = tagRender.f3PairInfo([openToken, soloToken, closeToken], 'src');
  const pairIdOf = (html) => {
    const match = /data-pair-id="([^"]*)"/.exec(html);
    return match ? match[1] : null;
  };
  const openHtml = tagRender.renderTagPill({ t: 'tag', token: openToken }, ruleFor(openToken), pairInfo.get(openToken), false);
  const closeHtml = tagRender.renderTagPill({ t: 'tag', token: closeToken }, ruleFor(closeToken), pairInfo.get(closeToken), false);
  const soloHtml = tagRender.renderTagPill({ t: 'tag', token: soloToken }, ruleFor(soloToken), pairInfo.get(soloToken), false);
  const pairId = pairIdOf(openHtml);
  assert.ok(pairId, 'paired Tag pills carry a non-empty data-pair-id');
  assert.strictEqual(pairIdOf(closeHtml), pairId, 'open and close pills share one rendered data-pair-id');
  assert.notStrictEqual(pairIdOf(soloHtml), pairId, 'a standalone pill gets its own pair id, never the pair id');
  assert.ok(!/\bf3-mapped\b/.test(soloHtml), 'unmapped pills do not get the f3-mapped marker');

  const mappedRules = [['mq:color', 'color'], ['mq:bold', 'bold'], ['mq:italic', 'italic'], ['mq:underline', 'underline']];
  for (const [name, kind] of mappedRules) {
    const token = { t: 'tag', name, display: { text: '{' + kind + '}' } };
    const html = tagRender.renderTagPill({ t: 'tag', token }, ruleFor(token), null, false);
    assert.ok(/\bf3-mapped\b/.test(html), `${name} (${kind}) render adds the f3-mapped style marker`);
  }
  const placeholder = { t: 'tag', name: 'mq:ph', display: { text: '${x}' } };
  assert.ok(!/\bf3-mapped\b/.test(tagRender.renderTagPill({ t: 'tag', token: placeholder }, ruleFor(placeholder), null, false)),
    'placeholder pills stay unmapped');

  function fakePill(pairValue) {
    const classes = new Set(['tag-pill', 'f3-tag']);
    const el = {
      dataset: { pairId: pairValue },
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
        contains: (name) => classes.has(name),
      },
      contains: () => false,
      closest(selector) { return selector === '.f3-tag' ? el : null; },
    };
    return el;
  }
  const pairA1 = fakePill(pairId);
  const pairA2 = fakePill(pairId);
  const pairB = fakePill(pairIdOf(soloHtml));
  const standalone = fakePill('');
  renderedPills = [pairA1, pairA2, pairB, standalone];
  const active = (pill) => pill.classList.contains('is-pair-active');
  const anyActive = () => renderedPills.filter(active);

  tagRender.f3ApplyActivePair(pairId, null);
  assert.deepStrictEqual(anyActive().map((pill) => pill.dataset.pairId), [pairId, pairId],
    'painting a pair activates every pill with that pair id and nothing else');
  tagRender.f3ApplyActivePair('', null);
  assert.deepStrictEqual(anyActive(), [], 'clearing the pair removes is-pair-active from every pill');
  tagRender.f3ApplyActivePair('', standalone);
  assert.deepStrictEqual(anyActive(), [standalone], 'a standalone hover activates only that pill');
  tagRender.f3ApplyActivePair('', null);

  const fire = (type, event) => {
    for (const handler of listeners.get(type) || []) handler(event);
  };
  const eventFor = (target, extra) => Object.assign({
    target, relatedTarget: null, preventDefault() {}, stopPropagation() {},
  }, extra || {});
  assert.ok((listeners.get('pointerover') || []).length >= 1
    && (listeners.get('click') || []).length >= 1, 'pair highlight binds hover/focus/click listeners');

  fire('pointerover', eventFor(pairA1));
  assert.deepStrictEqual(anyActive(), [pairA1, pairA2], 'hovering one pill activates its whole pair');
  fire('pointerout', eventFor(pairA1, { relatedTarget: {} }));
  assert.deepStrictEqual(anyActive(), [], 'leaving the pill clears the pair highlight');

  fire('focusin', eventFor(pairB));
  assert.deepStrictEqual(anyActive(), [pairB], 'keyboard focus activates the focused pill pair');
  fire('focusout', eventFor(pairB));
  assert.deepStrictEqual(anyActive(), [], 'focus leaving clears the pair highlight');

  fire('click', eventFor(pairA1));
  assert.deepStrictEqual(anyActive(), [pairA1, pairA2], 'clicking a paired pill pins its pair active');
  fire('pointerover', eventFor(pairB));
  fire('pointerout', eventFor(pairB, { relatedTarget: {} }));
  assert.deepStrictEqual(anyActive(), [pairA1, pairA2], 'hover on another pill cannot override a pinned pair');
  fire('click', eventFor(pairA2));
  assert.deepStrictEqual(anyActive(), [], 'clicking a pinned pill again releases the pin');

  fire('click', eventFor(standalone));
  assert.deepStrictEqual(anyActive(), [standalone], 'clicking a standalone pill highlights only itself');
  fire('pointerout', eventFor(standalone, { relatedTarget: {} }));
  assert.deepStrictEqual(anyActive(), [], 'leaving a standalone pill clears its own highlight');

  fire('click', eventFor(pairA1));
  assert.deepStrictEqual(anyActive(), [pairA1, pairA2], 'clicking a paired pill pins the pair again');
  fire('click', eventFor({ closest: () => null }));
  assert.deepStrictEqual(anyActive(), [], 'clicking outside releases a pinned pair highlight');
}

// --- segment-list inline tag labels fall back to row tag values ---------------
// Real segment-list inline projection: when a tag run has no label/display, the
// row's known tag list supplies label, then name, then the run's name. This
// guards the `known.label || known.name` fallback against generic "tag" labels.
{
  const WS = path.join(__dirname, '..', 'electron', 'workspace');
  const listContext = { console, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp, Promise };
  listContext.window = listContext;
  listContext.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
  vm.createContext(listContext);
  vm.runInContext(fs.readFileSync(path.join(WS, 'segment-list.js'), 'utf8'), listContext, { filename: 'segment-list.js' });
  const stub = () => {};
  const esc = (value) => String(value).replace(/[&<>"]/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[ch]));
  const listApi = listContext.window.SerapiSegmentList.create({
    document: listContext.document,
    $: () => ({ addEventListener: stub }),
    esc,
    state: { current: 0 },
    getSegments: () => [],
    perfOn: false,
    perfAdd: stub,
    uiConfig: {},
    segRowEstimate: () => 60,
    segWindowThreshold: 300,
    segWindowOverscan: 100,
    segRowHeights: [],
    statusClassOf: () => '',
    statusLabel: () => '',
    normalizeStatus: (status) => status,
    renderContext: stub,
    applySnapshot: stub,
    localEditState: { capture: () => [], restore: stub },
    saveDraft: stub,
    textProjection: null,
    loadVirtualBlock: stub,
    scheduleVirtualScroll: stub,
    visibleSegments: () => [],
    renderEditor: stub,
    selectSegment: stub,
    loadSegmentDetail: stub,
    loadHitsForSegment: stub,
    getFilterMeta: () => null,
    getFilterBusy: () => false,
    getFilterIsActive: () => false,
    getWorkspaceSource: () => '',
    getHits: () => [],
    setHits: stub,
    getHitsLoading: () => false,
    setHitsLoading: stub,
    getHitsLoadingKey: () => '',
    setHitsLoadingKey: stub,
    getVirtualRowsEnabled: () => false,
    getSegWindowState: () => null,
    setSegWindowState: stub,
    getVirtualTotal: () => 0,
    getSegListUserScrollAt: () => 0,
    setSegListUserScrollAt: stub,
    getSegProgrammaticScrollUntil: () => 0,
    setSegProgrammaticScrollUntil: stub,
    getVirtualPriorityUntil: () => 0,
    setVirtualPriorityUntil: stub,
    getDocumentRowTotal: () => 0,
    setDocumentRowTotal: stub,
  });
  const runsWith = (tagRun) => [[{ t: 'text', v: 'A ' }, tagRun, { t: 'text', v: ' B' }]];

  const knownNameHtml = listApi.sourceInlineHtml({
    srcRuns: runsWith({ t: 'tag', name: 'run:name' }),
    srcTags: [{ name: 'mq:rxt' }],
  }, 'seg-tag', true);
  assert.ok(knownNameHtml.includes('title="mq:rxt"') && knownNameHtml.includes('>mq:rxt<'),
    'a tag run without label/display falls back to the known row tag name');
  assert.ok(!knownNameHtml.includes('>tag<'), 'the generic "tag" placeholder is not used when a known name exists');

  const knownLabelHtml = listApi.sourceInlineHtml({
    srcRuns: runsWith({ t: 'tag', name: 'mq:rxt' }),
    srcTags: [{ label: '姓名字段', name: 'mq:rxt' }],
  }, 'seg-tag', true);
  assert.ok(knownLabelHtml.includes('>姓名字段<'),
    'the known row tag label wins over its name and the run name');

  const runLabelHtml = listApi.sourceInlineHtml({
    srcRuns: runsWith({ t: 'tag', label: 'run-label', name: 'mq:rxt' }),
    srcTags: [{ label: 'known-label', name: 'mq:rxt' }],
  }, 'seg-tag', true);
  assert.ok(runLabelHtml.includes('>run-label<'), 'the run label still wins over the known row tag');

  const runNameOnlyHtml = listApi.sourceInlineHtml({
    srcRuns: runsWith({ t: 'tag', name: 'mq:run' }),
    srcTags: [],
  }, 'seg-tag', true);
  assert.ok(runNameOnlyHtml.includes('>mq:run<'), 'without row tags the run name is the label');

  const targetHtml = listApi.targetInlineHtml({
    tgtRuns: runsWith({ t: 'tag', name: 'mq:tgt' }),
    tgtTags: [{ name: 'mq:known-target' }],
  }, 'seg-tag', false);
  assert.ok(targetHtml.includes('>mq:known-target<'), 'target inline rows use the same known.name fallback');

  const plainHtml = listApi.sourceInlineHtml({
    src: 'A [mq:rxt] B',
    srcTags: [{ name: 'mq:rxt' }],
  }, 'seg-tag', true);
  assert.ok(plainHtml.includes('title="mq:rxt"') && plainHtml.includes('>mq:rxt<'),
    'plain-text bracket tags fall back to the known row tag name too');
}

console.log('TAG_PROJECTION_TEST: PASS');
