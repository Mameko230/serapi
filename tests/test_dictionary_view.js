const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'dictionary-view.js'), 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const { parseEntry, splitSourceLabel } = context.window.SerapiDictionaryView;
assert.equal(typeof parseEntry, 'function');
assert.equal(typeof splitSourceLabel, 'function');

const common = parseEntry('見る\n（みる）①【他动2】看，观看');
assert.equal(common.primary, '見る');
assert.equal(common.reading, 'みる');
assert.deepEqual(Array.from(common.pos), ['他动2']);
assert.deepEqual(Array.from(common.items), [{ num: '1', text: '看，观看', note: false }]);

const tomoshi = parseEntry([
  '見る / 観る / 視る / 覧る / みる',
  'みる',
  '【一段・他动・助动】',
  '1. 看；观看；观察',
  '2. 检查；审视；评估；判断',
  '3. 照看；照料；看护；留意',
  '4. 经历；遭遇；体验',
  '5. 尝试；试着；试一试',
  '6. 看出；发现；看到',
].join('\n'));
assert.equal(tomoshi.primary, '見る');
assert.deepEqual(Array.from(tomoshi.variants), ['観る', '視る', '覧る']);
assert.equal(tomoshi.reading, 'みる');
assert.deepEqual(Array.from(tomoshi.pos), ['一段', '他动', '助动']);
assert.equal(tomoshi.items.length, 6);
assert.equal(tomoshi.items[5].text, '看出；发现；看到');

const kakeru = parseEntry([
  '掛ける / 懸ける / かける',
  'かける',
  '【一段・他动・后缀】',
  '1. 挂起；悬挂；吊起；升起',
  '2. 覆盖；铺盖；罩住；铺在……上面',
  '… 还有 13 个义项',
].join('\n'));
assert.equal(kakeru.primary, '掛ける');
assert.deepEqual(Array.from(kakeru.variants), ['懸ける']);
assert.equal(kakeru.items.length, 3);
assert.equal(kakeru.items[2].note, true);
assert.equal(kakeru.items[2].num, '');

const personal = parseEntry('用語　【ようご】\n・术语\n・专业用语');
assert.equal(personal.primary, '用語');
assert.equal(personal.reading, 'ようご');
assert.equal(personal.items.length, 2);
assert.equal(personal.items[0].text, '术语');

const generic = parseEntry('Unknown headword\nline one\nline two');
assert.equal(generic.primary, 'Unknown headword');
assert.equal(generic.reading, '');
assert.equal(generic.items.length, 2);
assert.equal(generic.items[1].text, 'line two');

assert.deepEqual(splitSourceLabel('用户词库 · Unlicense'), { name: '用户词库', license: 'Unlicense' });
assert.deepEqual(splitSourceLabel('Tomoshi 日中词典 · CC BY-SA 4.0'), { name: 'Tomoshi 日中词典', license: 'CC BY-SA 4.0' });
assert.deepEqual(splitSourceLabel('个人库'), { name: '个人库', license: '' });
assert.deepEqual(splitSourceLabel('Custom · My License'), { name: 'Custom · My License', license: '' });
assert.deepEqual(splitSourceLabel(''), { name: '本地词典', license: '' });

// Behavior: the full-dictionary search bar defaults from the editor selection,
// keeps working when the click collapses that selection, and Enter searches the
// imported dictionaries through the same openForWord/renderResult path.
const tick = () => new Promise((resolve) => setImmediate(resolve));
async function settle(times = 3) { for (let i = 0; i < (times || 1); i += 1) await tick(); }
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeDictionaryHarness(options = {}) {
  const listenerMap = new Map();
  const makeElement = (id, tag = 'div') => {
    const listeners = new Map();
    const attrs = new Map();
    const el = {
      id: id || '', tagName: String(tag).toUpperCase(), nodeType: 1, hidden: false,
      textContent: '', innerHTML: '', value: '', isConnected: true, offsetParent: {},
      style: {}, dataset: {}, focusCalls: [], selectionRange: null,
      addEventListener(type, handler) {
        const list = listeners.get(type) || [];
        list.push(handler);
        listeners.set(type, list);
      },
      removeEventListener(type, handler) {
        const list = listeners.get(type) || [];
        const index = list.indexOf(handler);
        if (index >= 0) list.splice(index, 1);
      },
      fire(type, event) {
        let prevented = false;
        const ev = Object.assign({
          type, target: el, isComposing: false,
          preventDefault() { prevented = true; },
        }, event || {});
        for (const handler of (listeners.get(type) || []).slice()) handler(ev);
        return { prevented, event: ev };
      },
      setAttribute(name, value) { attrs.set(name, String(value)); },
      getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
      hasAttribute(name) { return attrs.has(name); },
      removeAttribute(name) { attrs.delete(name); },
      closest() { return null; },
      contains(other) { return other === el; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      focus(opts) { el.focusCalls.push(opts || null); document.activeElement = el; },
      setSelectionRange(start, end) { el.selectionRange = [start, end]; },
    };
    return el;
  };
  const elements = {};
  for (const id of ['dictOverlay', 'dictModal', 'dictEntries', 'dictReadingRow', 'dictReading',
    'dictForms', 'dictTitle', 'dictSourceLabel', 'dictSourceNav', 'dictCount', 'dictSummary',
    'dictClose', 'dictSearchForm', 'dictSearchInput', 'dictSearchSubmit', 'dictTerm',
    'dictSection', 'openDict']) {
    elements[id] = makeElement(id);
  }
  elements.dictOverlay.hidden = true;
  elements.dictReadingRow.hidden = true;
  elements.dictTerm.textContent = options.dictTerm || '—';
  const app = makeElement('app');
  const codePane = makeElement('codePane');
  const sourceNode = {
    nodeType: 3,
    parentElement: { closest: (selector) => (selector === '#codePane' ? codePane : null) },
  };
  const body = makeElement('body', 'body');
  const selection = {
    isCollapsed: true, text: '', anchorNode: null,
    toString() { return this.text; },
  };
  const document = {
    body, activeElement: body, querySelector, querySelectorAll: () => [],
    addEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      list.push(handler);
      listenerMap.set(type, list);
    },
    removeEventListener(type, handler) {
      const list = listenerMap.get(type) || [];
      const index = list.indexOf(handler);
      if (index >= 0) list.splice(index, 1);
    },
    fire(type, event) { for (const handler of (listenerMap.get(type) || []).slice()) handler(event || { type }); },
  };
  document.getElementById = (id) => elements[id] || null;
  function querySelector(selector) {
    if (selector === '.app') return app;
    if (selector === '#dictSection .dict-source') return makeElement('dictSource');
    if (selector && selector.startsWith('#') && elements[selector.slice(1)]) return elements[selector.slice(1)];
    return null;
  }
  const window = {
    getSelection: () => selection,
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (callback) => { callback(); return 1; },
  };
  const calls = [];
  const toasts = [];
  let lookupWord = options.lookupWord || '';
  let respond = options.respond || null;
  const host = {
    sidecar: {
      call: async (name, params) => {
        calls.push([name, params]);
        if (respond) return respond(params.word, calls.length);
        return { ok: true, result: { ok: true, word: params.word, hits: [], candidates: [] } };
      },
    },
  };
  const sandbox = { window, document, console, Promise, setTimeout, clearTimeout, setImmediate,
    Array, Object, String, Number, Map, Set, Date, JSON };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const api = sandbox.window.SerapiDictionaryView.create({
    document, window,
    toast: (message) => toasts.push(String(message)),
    getUiConfig: () => ({ show_dict_card: true }),
    getHost: () => host,
    currentLookupWord: () => lookupWord,
    localPersonalLookup: () => null,
    rememberAssetQuery: () => {},
  });
  return {
    api, elements, selection, document, calls, toasts, sourceNode,
    setLookupWord(value) { lookupWord = value; },
    setRespond(value) { respond = value; },
    selectInEditor(text) {
      selection.isCollapsed = false;
      selection.text = text;
      selection.anchorNode = sourceNode;
      document.fire('selectionchange');
    },
    collapseSelection() {
      selection.isCollapsed = true;
      selection.text = '';
      selection.anchorNode = null;
    },
  };
}

(async () => {
  // Selection default: even if the click collapsed the selection and the card
  // still shows an older word, the search input and query use the selected text
  // (including when the dictionary returns no entry).
  const h = makeDictionaryHarness({ dictTerm: 'OLD', lookupWord: 'OLD' });
  h.selectInEditor('ABC');
  h.collapseSelection();
  assert.strictEqual(h.api.openFromCard(), true, 'a remembered editor selection can open the full dictionary');
  await settle();
  assert.strictEqual(h.elements.dictSearchInput.value, 'ABC',
    'search input defaults to the editor selection that opened the full dictionary');
  assert.deepStrictEqual(plain(h.calls[0]), ['dictionary.query', { word: 'ABC' }],
    'the selected text is searched through the existing dictionary.query path even with no hits');
  assert.strictEqual(h.elements.dictOverlay.hidden, false);
  assert.ok(h.elements.dictEntries.innerHTML.includes('ABC'), 'the no-hit state is rendered for the selected text');
  assert.ok(!h.elements.dictEntries.innerHTML.includes('OLD'), 'the stale card word does not override the selection');
  assert.deepStrictEqual(h.elements.dictSearchInput.selectionRange, [3, 3],
    'the search input is focused with the caret at the end for quick editing');

  // Enter after editing reuses the same query/render path; a real hit is shown.
  h.setRespond((word) => ({ ok: true, result: {
    ok: true, word, candidates: [], hits: [{ name: 'Tomoshi 日中词典 · CC BY-SA 4.0',
      entries: ['食べる / 食べる\n（たべる）【他动2】\n1. 吃'] }],
  } }));
  h.elements.dictSearchInput.value = '  食べる  ';
  const enter = h.elements.dictSearchInput.fire('keydown', { key: 'Enter' });
  assert.strictEqual(enter.prevented, true, 'Enter is handled by the search bar, not the page');
  await settle();
  assert.deepStrictEqual(plain(h.calls[1]), ['dictionary.query', { word: '食べる' }],
    'Enter searches the trimmed text typed into the search bar');
  assert.strictEqual(h.elements.dictSearchInput.value, '食べる', 'the input is normalized after searching');
  assert.ok(h.elements.dictEntries.innerHTML.includes('dictv-source-group'),
    'results reuse the existing grouped renderer');
  assert.ok(h.elements.dictEntries.innerHTML.includes('食べる'), 'the hit entry is rendered');
  assert.strictEqual(h.elements.dictCount.textContent, '1');
  assert.strictEqual(h.document.activeElement, h.elements.dictSearchInput,
    'searching from the input keeps focus there so the user can tweak and press Enter again');

  // IME composition Enter must not trigger a query.
  const callsBeforeIme = h.calls.length;
  h.elements.dictSearchInput.value = '食べ';
  h.elements.dictSearchInput.fire('keydown', { key: 'Enter', isComposing: true });
  await settle(2);
  assert.strictEqual(h.calls.length, callsBeforeIme, 'Enter while composing does not search');

  // Empty Enter gives feedback without querying or clearing the typed text.
  h.elements.dictSearchInput.value = '   ';
  h.elements.dictSearchInput.fire('keydown', { key: 'Enter' });
  await settle(2);
  assert.strictEqual(h.calls.length, callsBeforeIme, 'empty search does not call the dictionary service');
  assert.ok(h.toasts.some((message) => message.includes('请输入要查询的词')), 'empty search gives feedback');

  // The submit button uses the same form submit path.
  h.elements.dictSearchInput.value = '候補';
  h.elements.dictSearchForm.fire('submit');
  await settle();
  assert.deepStrictEqual(plain(h.calls[h.calls.length - 1]), ['dictionary.query', { word: '候補' }],
    'the search button/form submission uses the same dictionary search path');

  // Without any selection, preserve the old card-word behavior.
  const fallback = makeDictionaryHarness({ dictTerm: 'CARDWORD', lookupWord: '' });
  assert.strictEqual(fallback.api.openFromCard(), true);
  await settle();
  assert.strictEqual(fallback.elements.dictSearchInput.value, 'CARDWORD',
    'the card word remains the fallback when nothing is selected');
  assert.deepStrictEqual(plain(fallback.calls[0]), ['dictionary.query', { word: 'CARDWORD' }]);

  // Public openForWord (retry/candidate path) also keeps the search box in sync.
  const reopened = makeDictionaryHarness({ dictTerm: 'OLD' });
  await reopened.api.openForWord('候補');
  assert.strictEqual(reopened.elements.dictSearchInput.value, '候補',
    'retry/candidate openings update the search input through openForWord');
})();

console.log('DICTIONARY_VIEW_TEST: PASS');
