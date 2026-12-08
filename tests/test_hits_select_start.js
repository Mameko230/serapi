// Selection starts the rowId-scoped hits request before segment detail resolves.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
assert.ok(app.includes('loadHitsForSegment(chosen, idx)'), 'selectSegment starts TM/TB hit loading');
const start = app.indexOf('function selectSegment(no, source)');
const block = app.slice(start, app.indexOf('/* ---- 全文过滤', start));
assert.ok(block.indexOf('loadHitsForSegment(chosen, idx)') < block.indexOf('renderEditor(chosen)'),
  'hits start immediately, not after readSegment/detail');
console.log('HITS_SELECT_START_TEST: PASS');
