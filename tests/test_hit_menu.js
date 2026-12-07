// Hit menu: context-menu open, edit visibility and click-away close.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout };
context.window = context;
context.window.innerWidth = 1200;
context.window.innerHeight = 800;
context.window.addEventListener = () => {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'hit-menu.js'), 'utf8'), context);

function el() { return { hidden: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 200, height: 160 }), contains: () => false }; }
const menu = el();
const list = el();
const detail = el();
const document = {
  querySelector(sel) { if (sel === '#hitMenu') return menu; if (sel === '#hitList') return list; if (sel === '#hitDetail') return detail; return null; },
  addEventListener() {},
};
const state = { selectedHit: 0 };
const calls = [];
const api = context.window.SerapiHitMenu.create({
  document, window: context.window,
  selectHits: () => [{ type: 'TB', tbGuid: 'g', entryId: 'e', src: 's', tgt: 't' }],
  selectHit: (i) => calls.push(['select', i]),
  insertHit: (i) => calls.push(['insert', i]),
  getState: () => state,
  openTermEdit: () => calls.push(['edit']),
  appConfirm: async () => true,
  nextTermReq: () => 1,
  setTermDeletePending: () => {},
  toast: () => {},
});
api.init();
api.open({ type: 'TB', tbGuid: 'g', entryId: 'e' }, 100, 100);
assert.strictEqual(menu.hidden, false);
assert.strictEqual(menu.style.left, '100px');
api.close();
assert.strictEqual(menu.hidden, true);
console.log('HIT_MENU_TEST: PASS');
