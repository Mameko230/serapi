// Selection starts the rowId-scoped hits request before segment detail resolves.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const sel = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8');
const hitsDetail = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hits-detail.js'), 'utf8');
assert.ok(sel.includes('loadHitsForSegment(chosen, idx)'), 'selectSegment starts TM/TB hit loading');
const start = sel.indexOf('function selectSegment(no, source)');
const block = sel.slice(start, sel.indexOf('    return {', start));
assert.ok(block.indexOf('loadHitsForSegment(chosen, idx)') < block.indexOf('renderEditor(chosen)'),
  'hits start immediately, not after readSegment/detail');
assert.ok(sel.includes('chosen._hitsStartedOnSelect = true'), 'selection marks the early request');
assert.ok(block.includes('setHitsLoadingKey("");'), 'selection clears an abandoned loading key');
assert.ok(app.includes('promiseWithTimeout'), 'hit bridge calls are bounded');
assert.ok(app.includes('const __hitsT0 = PERF_ON ? performance.now() : 0;'), 'perf timing variable is declared');
assert.ok(app.includes('pending.catch'), 'foreground invalidate does not block the hit request');
const detail = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-detail.js'), 'utf8');
assert.ok(detail.includes('!seg._hitsStartedOnSelect'), 'detail refresh skips the duplicate hits request');
assert.ok(app.includes('if (!hitsLoading) renderHits();'), 'ambient work does not repaint the loading skeleton twice');
assert.ok(hitsDetail.includes('signature === hitDetailSignature'), 'unchanged hit detail is not rewritten');
assert.ok(detail.includes('if (!alreadyPainted) deps.renderEditor(seg)'), 'failed detail read does not repaint the provisional editor');
console.log('HITS_SELECT_START_TEST: PASS');
