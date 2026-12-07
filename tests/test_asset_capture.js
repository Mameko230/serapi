// Asset capture dialog: prefill, new-entry save, validation and edit path.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Set };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'asset-capture.js'), 'utf8'), context);

const overlay = { hidden: true };
const heading = { textContent: '' };
function field() { return { value: '', focus() {}, select() {} }; }
const fields = {
  '#assetTerm': field(), '#assetReading': field(), '#assetNote': field(), '#assetTags': field(),
  '#assetStatus': field(), '#assetExample': field(), '#assetTranslation': field(),
};
const document = {
  activeElement: null,
  querySelector(sel) {
    if (sel === '#assetCaptureOverlay') return overlay;
    if (sel === '#assetCaptureOverlay h2') return heading;
    return fields[sel] || null;
  },
};
const calls = [];
const core = {
  save(entry) { calls.push(['save', entry]); return true; },
  update(term, patch) { calls.push(['update', term, patch]); return true; },
};
const api = context.window.SerapiAssetCapture.create({
  document,
  window: { getSelection: () => ({ toString: () => 'selected', isCollapsed: false }), serapiHost: null },
  getSegments: () => [{ src: 'source', tgt: 'target' }],
  getState: () => ({ current: 0 }),
  currentLookupWord: () => 'word',
  getAssetsCore: () => core,
  toast: (msg) => calls.push(['toast', msg]),
  refreshAssetsPanel: () => calls.push(['refresh']),
});

api.open();
assert.strictEqual(overlay.hidden, false);
assert.strictEqual(fields['#assetTerm'].value, 'selected');
assert.strictEqual(fields['#assetTranslation'].value, 'target');
assert.strictEqual(fields['#assetExample'].value, 'source');
api.save();
assert.strictEqual(JSON.stringify(calls[0]), JSON.stringify(['save', {
  term: 'selected', translation: 'target', reading: '', note: '', tags: '', status: '验证中', example: 'source',
}]));
assert.ok(calls.some((c) => c[0] === 'refresh'));

// Missing translation must not save.
calls.length = 0;
fields['#assetTerm'].value = 'term';
fields['#assetTranslation'].value = '';
api.save();
assert.ok(!calls.some((c) => c[0] === 'save'));
assert.ok(calls.some((c) => c[0] === 'toast'));

// Edit path updates by original term.
calls.length = 0;
api.open({ term: 'old', translations: [{ text: 'oldT' }] });
assert.strictEqual(fields['#assetTerm'].value, 'old');
assert.strictEqual(fields['#assetTranslation'].value, 'oldT');
fields['#assetTerm'].value = 'new';
fields['#assetTranslation'].value = 'T';
api.save();
assert.strictEqual(calls[0][0], 'update');
assert.strictEqual(calls[0][1], 'old');
assert.strictEqual(calls[0][2].newTerm, 'new');
console.log('ASSET_CAPTURE_TEST: PASS');
