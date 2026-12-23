// TM detail: valid source, inline TM-source diff, TM target, structure note.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Number, Intl, Uint16Array };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-view.js'), 'utf8'), context);
const V = context.window.SerapiHitsView.create({
  document: { querySelector: () => null, createElement: () => ({ innerHTML: '' }) },
  $: () => null,
  state: { selectedHit: 0 },
  selectHits: () => [], visibleHits: () => [], visibleHitRows: () => [],
  hitsRenderSignature: () => '', hitTagStats: () => ({ tags: 0, newlines: 0 }),
  hitDomKey: () => 'k', termBaseDisplayName: () => '', tmHitSameDocument: () => false,
  isNewlineTag: (name) => name === 'mq:ch',
  runsFor: () => [[{ t: 'text', v: 'old' }]],
  esc: (v) => String(v).replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  selectHit() {}, insertHit() {}, jumpToTmHit() {}, renderHitDetail() {},
  bindHitsEmptyActions() {}, scheduleTermHighlights() {}, requestTermBaseNames() {},
  isLoading: () => false, getError: () => '',
});
const seg = { src: 'Hello old', srcRuns: [[{ t: 'text', v: 'Hello old' }]] };
const hit = { type: 'TM', rate: 81, src: 'Hello new', srcTokens: [{ t: 'text', v: 'Hello new' }] };
const html = V.tmDetailHtml(hit, seg, '<span>Hello old</span>', '<span>译文</span>');
assert.ok(html.includes('当前原文'));
assert.ok(html.includes('TM 原文文本'));
assert.ok(html.includes('TM 译文文本'));
assert.ok(html.includes('tm-inline-add'));
assert.ok(html.includes('tm-inline-del') && html.includes('Hello'));
assert.ok(!html.includes('<span>Hello old</span>'), 'current rich HTML is replaced by real-text diff rows');
assert.ok(html.includes('<span>译文</span>'));
console.log('HITS_DETAIL_TEST: PASS');
