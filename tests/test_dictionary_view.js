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
  for (const id of ['dictOverlay', 'dictModal', 'dictEntries', 'dictvReadingRow', 'dictvReading',
    'dictvForms', 'dictReading', 'dictTitle', 'dictSourceLabel', 'dictSourceNav', 'dictCount', 'dictSummary', 'dictMeaning',
    'dictClose', 'dictSearchForm', 'dictSearchInput', 'dictSearchSubmit', 'dictTerm',
    'dictSection', 'dictSectionNote', 'openDict']) {
    elements[id] = makeElement(id);
  }
  elements.dictSource = makeElement('dictSource');
  elements.dictOverlay.hidden = true;
  elements.dictvReadingRow.hidden = true;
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
    if (selector === '#dictSection .dict-source') return elements.dictSource;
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
  let uiConfig = options.uiConfig || { show_dict_card: true };
  let personalEntries = Array.isArray(options.personalEntries) ? options.personalEntries : [];
  const remembered = [];
  const editCalls = [];
  const readyCalls = [];
  const api = sandbox.window.SerapiDictionaryView.create({
    document, window,
    toast: (message) => toasts.push(String(message)),
    getUiConfig: () => uiConfig,
    getHost: () => host,
    currentLookupWord: () => lookupWord,
    localPersonalLookup: options.localPersonalLookup || (() => null),
    rememberAssetQuery: (word) => remembered.push(String(word)),
    getPersonalEntries: () => personalEntries,
    openAssetCapture: (entry) => editCalls.push(entry),
    ensurePersonalReady: options.ensurePersonalReady || (() => { readyCalls.push('ready'); return Promise.resolve(); }),
  });
  return {
    api, elements, selection, document, calls, toasts, sourceNode, remembered, editCalls, readyCalls,
    setUiConfig(next) { uiConfig = next; },
    setPersonalEntries(next) { personalEntries = Array.isArray(next) ? next : []; },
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

async function dictionaryLookupTests() {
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

  // dictLookupSeq: a slow first lookup must not overwrite the newer one after
  // the user searched again. The second response wins; the stale first reply is
  // dropped even though it resolves later.
  const pendingLookups = [];
  const raced = makeDictionaryHarness({
    dictTerm: 'OLD',
    respond: (word) => new Promise((resolve) => { pendingLookups.push({ word, resolve }); }),
  });
  const firstLookup = raced.api.openForWord('OLDWORD');
  await settle(2);
  const secondLookup = raced.api.openForWord('NEWWORD');
  await settle(2);
  assert.deepStrictEqual(pendingLookups.map(({ word }) => word), ['OLDWORD', 'NEWWORD'],
    'each openForWord sends its own dictionary query');
  pendingLookups[1].resolve({ ok: true, result: {
    ok: true, word: 'NEWWORD', candidates: [],
    hits: [{ name: 'Synthetic · CC0', entries: ['NEWWORD head\nNEWWORD meaning'] }],
  } });
  await secondLookup;
  assert.ok(raced.elements.dictEntries.innerHTML.includes('NEWWORD'),
    'the newer lookup renders its result');
  pendingLookups[0].resolve({ ok: true, result: {
    ok: true, word: 'OLDWORD', candidates: [],
    hits: [{ name: 'Synthetic · CC0', entries: ['OLDWORD head\nOLDWORD meaning'] }],
  } });
  await firstLookup;
  assert.ok(raced.elements.dictEntries.innerHTML.includes('NEWWORD'),
    'a late response from an older lookup must not replace the newer dictionary result');
  assert.ok(!raced.elements.dictEntries.innerHTML.includes('OLDWORD'),
    'the stale dictionary result must be discarded entirely');

  // dictLookupSeq: the inline dictionary card has the same sequence guard; a
  // late older word must not replace the card result for the current word.
  const cardLookups = [];
  const cardRace = makeDictionaryHarness({
    dictTerm: 'OLD',
    respond: (word) => new Promise((resolve) => { cardLookups.push({ word, resolve }); }),
  });
  const cardFirst = cardRace.api.lookupSelectedWord('旧词');
  await settle(2);
  const cardSecond = cardRace.api.lookupSelectedWord('新词');
  await settle(2);
  cardLookups[1].resolve({ ok: true, result: {
    ok: true, word: '新词', candidates: [],
    hits: [{ name: 'Synthetic · CC0', entries: ['新词\n新词释义'] }],
  } });
  await cardSecond;
  assert.strictEqual(cardRace.elements.dictTerm.textContent, '新词',
    'the inline card shows the newest looked-up word');
  cardLookups[0].resolve({ ok: true, result: {
    ok: true, word: '旧词', candidates: [],
    hits: [{ name: 'Synthetic · CC0', entries: ['旧词\n旧词释义'] }],
  } });
  await cardFirst;
  assert.strictEqual(cardRace.elements.dictTerm.textContent, '新词',
    'a late older lookup must not overwrite the inline dictionary card');
  assert.ok(String(cardRace.elements.dictMeaning.textContent).includes('新词'),
    'the newest inline card meaning stays rendered after the stale reply');

  // Inline card lookups remember the trimmed query for the assets history
  // (assetQuery history owner is fed by the dictionary lookup path).
  const memory = makeDictionaryHarness({ dictTerm: 'OLD' });
  await memory.api.lookupSelectedWord('  語彙  ');
  assert.deepStrictEqual(memory.remembered, ['語彙'],
    'a dictionary card lookup remembers the trimmed query exactly once');
  const recalledCalls = memory.calls.length;
  await memory.api.lookupSelectedWord('   ');
  assert.deepStrictEqual(memory.remembered, ['語彙'],
    'a blank lookup must not be remembered in the asset query history');
  assert.strictEqual(memory.calls.length, recalledCalls,
    'a blank lookup must not query the dictionary service');

  // The dictionary card is opt-in: when hidden, lookups must not run, must not
  // touch the asset history, and must not reveal the section.
  memory.setUiConfig({ show_dict_card: false });
  memory.elements.dictSection.hidden = true;
  await memory.api.lookupSelectedWord('隠し語');
  assert.deepStrictEqual(memory.remembered, ['語彙'],
    'a hidden dictionary card does not record asset queries');
  assert.strictEqual(memory.calls.length, recalledCalls,
    'a hidden dictionary card does not call dictionary.query');
  assert.strictEqual(memory.elements.dictSection.hidden, true,
    'a hidden dictionary card stays hidden after an ignored lookup');
}

// E396: personal-library hits come from the editable workspace copy, render
// their saved status as a pill (never inside the definition text), expose the
// reused capture dialog, and follow the personal-first setting.
async function personalDictionaryTests() {
  const personalEntry = {
    term: '年中行事', reading: 'ねんちゅうぎょうじ', status: '已验证',
    tags: '文化, 节日', example: '年中行事を楽しむ',
    translations: [{ text: '岁时节俗', note: '节日' }, { text: '年度例行活动', note: '' }],
  };
  const sidecarResult = async (word) => ({ ok: true, result: {
    ok: true, word, candidates: [word],
    hits: [
      { name: 'Tomoshi 日中词典 · CC BY-SA 4.0', entries: ['年中行事\n1. 普通词典释义'] },
      { name: '个人库', entries: ['年中行事　【ねんちゅうぎょうじ】\n・岁时节俗　[验证中]'] },
    ],
  } });

  // Default: personal first, saved status wins over the stale sidecar entry.
  const h = makeDictionaryHarness({
    personalEntries: [personalEntry], respond: sidecarResult,
    uiConfig: { show_dict_card: true, dict_personal_first: true },
  });
  await h.api.openForWord('年中行事');
  await settle();
  assert.strictEqual(h.readyCalls.length, 1, 'personal legacy merge runs before the dictionary query');
  const html = h.elements.dictEntries.innerHTML;
  assert.ok(html.includes('dictv-status-pill is-verified') && html.includes('已验证'),
    'the saved verified status renders as a verified pill');
  assert.ok(!html.includes('[验证中]') && !html.includes('is-pending'),
    'the stale sidecar status text/default is not rendered when the workspace entry has a saved status');
  assert.strictEqual((html.match(/dictv-status-pill/g) || []).length, 1,
    'the personal group is rebuilt once from the workspace library (no duplicate stale sidecar entry)');
  assert.ok(html.includes('data-dict-edit="年中行事"'), 'personal hits expose the edit action');
  assert.ok(html.includes('备注：节日') && html.includes('年中行事を楽しむ'),
    'personal notes and example fields render outside the status pill');
  assert.ok(html.indexOf('个人库') >= 0 && html.indexOf('Tomoshi') >= 0
    && html.indexOf('个人库') < html.indexOf('Tomoshi'),
  'personal-first places the personal group before normal dictionaries');
  assert.ok(html.indexOf('岁时节俗') > html.indexOf('dictv-sense-list'),
    'the definition text stays in the sense list, separate from the pill');

  // Clicking 编辑 opens the shared personal-entry capture dialog with the
  // workspace entry (the same dialog/save path used by 新增/个人资产).
  const editTarget = {
    closest(selector) { return /\[data-dict-edit\]/.test(selector) ? editTarget : null; },
    hasAttribute(name) { return name === 'data-dict-edit'; },
    getAttribute(name) { return name === 'data-dict-edit' ? '年中行事' : null; },
  };
  h.elements.dictEntries.fire('click', { target: editTarget });
  assert.strictEqual(h.editCalls.length, 1, 'clicking 编辑 opens the capture dialog');
  assert.strictEqual(h.editCalls[0], personalEntry, 'the capture dialog receives the editable personal entry');

  // After saving a new status, the open overlay refreshes and re-renders the pill.
  h.setPersonalEntries([Object.assign({}, personalEntry, { status: '废弃' })]);
  const callsBeforeRefresh = h.calls.length;
  await h.api.refreshAfterPersonalChange();
  await settle();
  assert.ok(h.calls.length > callsBeforeRefresh, 'refreshing after an edit re-queries the dictionary');
  const after = h.elements.dictEntries.innerHTML;
  assert.ok(after.includes('dictv-status-pill is-deprecated') && after.includes('废弃'),
    'the pill follows the edited status');
  assert.ok(!after.includes('is-verified'), 'the previous status pill is replaced');

  // Personal-first off: dictionaries come first; the inline card picks the
  // dictionary hit instead of short-circuiting to the local personal entry.
  const off = makeDictionaryHarness({
    personalEntries: [personalEntry], respond: sidecarResult,
    uiConfig: { show_dict_card: true, dict_personal_first: false },
    localPersonalLookup: () => ({ word: '年中行事', name: '个人词库（本机）', entry: '岁时节俗（本机快捷）' }),
  });
  await off.api.openForWord('年中行事');
  await settle();
  const offHtml = off.elements.dictEntries.innerHTML;
  assert.ok(offHtml.indexOf('Tomoshi') >= 0 && offHtml.indexOf('个人库') > offHtml.indexOf('Tomoshi'),
    'turning personal-first off orders normal dictionaries before the personal group');
  assert.strictEqual((offHtml.match(/dictv-status-pill/g) || []).length, 1,
    'the personal group is still rendered once at the end');
  await off.api.lookupSelectedWord('年中行事');
  await settle();
  assert.ok(off.elements.dictMeaning.textContent.includes('普通词典释义'),
    'the inline card shows the dictionary hit when personal-first is off');
  assert.ok(!off.elements.dictMeaning.textContent.includes('本机快捷'),
    'the local personal short-circuit is skipped when personal-first is off');
  assert.ok(off.elements.dictSectionNote.textContent.includes('词典优先'),
    'the dictionary card source note reflects the off setting');

  // Personal-first on: the exact local personal fast path stays available.
  const on = makeDictionaryHarness({
    personalEntries: [personalEntry],
    uiConfig: { show_dict_card: true, dict_personal_first: true },
    localPersonalLookup: () => ({ word: '年中行事', name: '个人词库（本机）', entry: '岁时节俗（本机快捷）' }),
  });
  await on.api.lookupSelectedWord('年中行事');
  assert.strictEqual(on.calls.length, 0, 'personal-first on keeps the local exact-match fast path');
  assert.ok(on.elements.dictMeaning.textContent.includes('岁时节俗（本机快捷）'));
  assert.ok(on.elements.dictSectionNote.textContent.includes('个人库优先'));

  // No dictionary hit: the personal group still appears, even with priority off.
  const noDict = makeDictionaryHarness({
    personalEntries: [personalEntry],
    respond: async (word) => ({ ok: true, result: { ok: true, word, candidates: [], hits: [] } }),
    uiConfig: { show_dict_card: true, dict_personal_first: false },
  });
  await noDict.api.openForWord('年中行事');
  await settle();
  assert.ok(noDict.elements.dictEntries.innerHTML.includes('岁时节俗'),
    'personal entries remain available when no normal dictionary matches');
  assert.ok(noDict.elements.dictEntries.innerHTML.includes('个人库'));

  // Sidecar failure: local personal results still render instead of an error.
  const failed = makeDictionaryHarness({
    personalEntries: [personalEntry],
    respond: async (word) => ({ ok: true, result: { ok: false, error: 'synthetic down', word } }),
  });
  await failed.api.openForWord('年中行事');
  await settle();
  assert.ok(failed.elements.dictEntries.innerHTML.includes('岁时节俗'),
    'personal results survive a dictionary service error');
  assert.ok(!failed.elements.dictEntries.innerHTML.includes('dictv-state-error'),
    'the error state is skipped when personal results are available');
}

// Real boot-glue.bootWorkspace() drives the real initDictionarySelection()
// block extracted from app.js. With no rows the empty-workspace early return
// is taken; dictionary selection must already be bound before that return
// (a return-first regression leaves the listener unbound and no lookup fires).
function makeBootBindingHarness() {
  const root = path.join(__dirname, '..');
  const appSource = fs.readFileSync(path.join(root, 'electron', 'workspace', 'app.js'), 'utf8');
  const bootSource = fs.readFileSync(path.join(root, 'electron', 'workspace', 'boot-glue.js'), 'utf8');
  const start = appSource.indexOf('let dictSelectionBound = false;');
  const end = appSource.indexOf('let workspaceEpoch = 0;', start);
  assert.ok(start >= 0 && end > start, 'app.js exposes the real dictionary selection binding block');
  const bindingBlock = appSource.slice(start, end);
  const timers = new Map();
  let nextTimer = 1;
  const docListeners = {};
  const calls = [];
  const lookups = [];
  const noop = () => {};
  const makeEl = () => {
    const listeners = {};
    return {
      listeners,
      addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
      fire(type, event) { for (const fn of listeners[type] || []) fn(event || { type, target: this }); },
    };
  };
  const codePane = makeEl();
  const bodyClasses = new Set();
  const document = {
    body: {
      classList: {
        add: (...names) => names.forEach((name) => bodyClasses.add(name)),
        remove: (...names) => names.forEach((name) => bodyClasses.delete(name)),
        contains: (name) => bodyClasses.has(name),
      },
    },
    querySelector(selector) { return selector === '#codePane' ? codePane : null; },
    querySelectorAll: () => [],
    addEventListener(type, handler) { (docListeners[type] = docListeners[type] || []).push(handler); },
    removeEventListener() {},
  };
  let selection = null;
  const sandbox = {
    console, Promise, Array, Object, String, Number, Math, JSON, Date, Map, Set, URL, URLSearchParams,
    document, __lookups: lookups,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    performance: { now: () => Date.now() },
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame() { return 1; },
    cancelAnimationFrame: noop,
  };
  sandbox.window = sandbox;
  sandbox.serapiHost = { platform: 'win32', sidecar: {} };
  sandbox.getSelection = () => selection;
  sandbox.location = { search: '', hash: '' };
  sandbox.segments = [];
  vm.createContext(sandbox);
  vm.runInContext([
    'var dictTimer = null;',
    'var lookupSelectedWord = function (word) { __lookups.push(String(word)); };',
    'var PERF_ON = false;',
    'var perfAdd = function () {};',
    bindingBlock,
    ';__initDictionarySelection = initDictionarySelection;',
  ].join('\n'), sandbox);
  const deps = new Proxy({
    document, window: sandbox, $: () => ({ textContent: '' }), $$: () => [],
    PERF_ON: false, perfAdd: noop, state: { current: 0 },
    loadWorkspaceSnapshot: async () => { calls.push('loadWorkspaceSnapshot'); },
    preloadRememberedRowForBoot: () => null,
    refreshTagProfile: async () => { calls.push('refreshTagProfile'); },
    initWelcome: async () => { calls.push('initWelcome'); return {}; },
    setHomeConfig: noop, initSettings: noop, initOverlays: noop, initEngineEvents: noop,
    loadBuildInfo: noop, maybeAutoUpdateCheck: noop,
    initHomeBindings: () => calls.push('initHomeBindings'),
    initHome: () => calls.push('initHome'),
    scheduleEngineRefresh: () => calls.push('scheduleEngineRefresh'),
    pollEngineForRealRows: () => calls.push('pollEngineForRealRows'),
    maybeRestoreSession: () => calls.push('maybeRestoreSession'),
    initDictionarySelection: () => sandbox.__initDictionarySelection(),
  }, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(target, property)) return target[property];
      return noop;
    },
  });
  // boot-glue constructs the settings view at module scope; the view module is
  // not under test here, so provide only the factory its controller expects.
  sandbox.SerapiSettingsView = { create: () => ({ render() {} }) };
  sandbox.SerapiHomeView = {
    create: () => ({
      initWelcome: async () => { calls.push('initWelcome'); return {}; },
      initHome: () => calls.push('initHome'),
      initHomeBindings: () => calls.push('initHomeBindings'),
      maybeRestoreSession: () => calls.push('maybeRestoreSession'),
      enterWorkspaceView() {},
      setHomeConfig() {},
      getHomeConfig: () => ({}),
      isEngineAuthRequired: () => false,
      handleRoute() {},
      handleEngineNavFailed() {},
      handleEngineDocumentOpened() {},
    }),
  };
  vm.runInContext(bootSource, sandbox);
  const api = sandbox.window.SerapiBootGlue.create(deps);
  return {
    api, timers, lookups, calls, codePane, docListeners,
    bound: () => vm.runInContext('dictSelectionBound', sandbox),
    initDictionarySelection: () => sandbox.__initDictionarySelection(),
    setSelection(value) { selection = value; },
    selectionHandlers: () => docListeners.selectionchange || [],
    runNextTimer(expectedMs) {
      const [id, timer] = timers.entries().next().value || [];
      assert.ok(timer, 'expected a pending dictionary lookup timer');
      timers.delete(id);
      assert.strictEqual(timer.ms, expectedMs);
      timer.fn();
    },
  };
}

async function dictionaryBootBindingOrder() {
  const env = makeBootBindingHarness();
  await env.api.bootWorkspace();
  assert.strictEqual(env.bound(), true,
    'bootWorkspace must bind dictionary selection before the empty-workspace early return');
  assert.ok(env.calls.includes('initHome'),
    'the empty-workspace early-return branch actually ran during this boot');
  assert.strictEqual(env.selectionHandlers().length, 1,
    'an empty-workspace boot still installs the selection listener before returning');
  assert.strictEqual((env.codePane.listeners.dblclick || []).length, 1,
    'an empty-workspace boot still binds the deliberate double-click lookup');

  // Binding is idempotent: a second init must not duplicate listeners.
  env.initDictionarySelection();
  assert.strictEqual(env.selectionHandlers().length, 1,
    'initDictionarySelection must not add a second selectionchange listener');
  assert.strictEqual((env.codePane.listeners.dblclick || []).length, 1,
    'initDictionarySelection must not add a second dblclick listener');

  const select = (text, inside) => {
    env.setSelection({
      isCollapsed: !text,
      text,
      anchorNode: { nodeType: 3, parentElement: { closest: (selector) => (inside && selector === '#codePane' ? {} : null) } },
      toString() { return this.text; },
    });
    for (const handler of env.selectionHandlers().slice()) handler({ type: 'selectionchange' });
  };

  select('見る', true);
  assert.strictEqual(env.timers.size, 1, 'a short selection inside #codePane schedules one lookup');
  env.runNextTimer(220);
  assert.deepStrictEqual(env.lookups, ['見る'], 'the selected word is looked up after the debounce');

  // Rapidly changing the selection must only look up the newest word.
  select('古', true);
  select('新', true);
  assert.strictEqual(env.timers.size, 1, 'a newer selection replaces the pending lookup timer');
  env.runNextTimer(220);
  assert.deepStrictEqual(env.lookups, ['見る', '新'], 'only the latest selection is looked up');

  // Selections outside the source pane, collapsed selections and over-long
  // selections must not trigger a dictionary request.
  select('外', false);
  select('', false);
  select('長'.repeat(41), true);
  assert.strictEqual(env.timers.size, 0, 'outside/collapsed/over-long selections schedule no lookup');
  assert.deepStrictEqual(env.lookups, ['見る', '新'], 'ignored selections do not call the dictionary');

  // Double-click is the deliberate lookup gesture and runs immediately.
  env.setSelection({ isCollapsed: false, text: 'ダブル', toString() { return this.text; } });
  env.codePane.fire('dblclick');
  assert.deepStrictEqual(env.lookups, ['見る', '新', 'ダブル'],
    'double-clicking inside the pane looks the selected word up without waiting');
}

(async () => {
  await dictionaryLookupTests();
  await personalDictionaryTests();
  await dictionaryBootBindingOrder();
  console.log('DICTIONARY_VIEW_TEST: PASS');
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
