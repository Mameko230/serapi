// Settings view applies config to DOM toggles without writing config.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Array, String, Object, Boolean };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'settings-view.js'), 'utf8'), context);
const toggles = [];
function button(dataset, active) {
  const classes = new Set(active ? [] : []);
  return {
    dataset,
    classes,
    classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); toggles.push([dataset, name, value]); } },
  };
}
const outer = [button({ outer: 'dark' }, false), button({ outer: 'light' }, false)];
const editor = [button({ editor: 'serif' }, false)];
const doc = {
  querySelector(sel) {
    if (sel === '#fontValue') return { textContent: '' };
    if (sel === '#quickTermMemory') return { textContent: '' };
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '#outerTheme button') return outer;
    if (sel === '#editorTheme button') return editor;
    return [];
  },
};
let state = '';
const V = context.window.SerapiSettingsView.create({
  document: doc,
  uiConfig: { editor_font_size: 16, outer_theme: 'dark', editor_theme: 'serif', tag_palette: 'warm', text_tone: 'standard', ui_font_size: 'standard', tag_display: 'label', line_count_mode: 'all', editor_line_style: 'line', hit_order: 'tm', hit_insert_mode: 'caret' },
  currentProjectProfile: () => ({ settings: {} }),
  fillSettingsWordLimits() {},
  engineAutoCloseEnabled: () => false,
  tbDetailPrefs: {},
  readQuickTermMemory: () => null,
  getLastUpdateInfo: () => null,
  setUpdateState: (v) => { state = v; },
});
V.render();
assert.strictEqual(state, '尚未检查');
assert.ok(toggles.some(([d, c, v]) => d.outer === 'dark' && c === 'active' && v === true));

// Settings must read the live config; applyUiConfig replaces the config object.
let liveConfig = { editor_font_size: 20, outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', text_tone: 'standard', ui_font_size: 'comfortable', tag_display: 'short', line_count_mode: 'all', editor_line_style: 'focus', hit_order: 'tb', hit_insert_mode: 'replace' };
const liveOuter = [button({ outer: 'paper' }, false), button({ outer: 'graphite' }, false)];
const liveFont = { textContent: '' };
const liveDoc = {
  querySelector(sel) {
    if (sel === '#fontValue') return liveFont;
    return null;
  },
  querySelectorAll(sel) { return sel === '#outerTheme button' ? liveOuter : []; },
};
const liveView = context.window.SerapiSettingsView.create({
  document: liveDoc,
  getUiConfig: () => liveConfig,
  currentProjectProfile: () => ({ settings: {} }),
  fillSettingsWordLimits() {}, engineAutoCloseEnabled: () => false,
  tbDetailPrefs: {}, readQuickTermMemory: () => null,
  getLastUpdateInfo: () => null, setUpdateState() {},
});
liveView.render();
assert.strictEqual(liveFont.textContent, '20', 'getter config drives initial font value');
assert.ok(liveOuter[0].classes.has('active'), 'live config selects paper');
liveConfig = { ...liveConfig, editor_font_size: 24, outer_theme: 'graphite' };
liveView.render();
assert.strictEqual(liveFont.textContent, '24', 'font size follows replaced config');
assert.ok(liveOuter[1].classes.has('active'), 'theme follows replaced config');

// --- Line-count mode + dictionary card toggles reflect the config ---------
const countButtons = [button({ linecount: 'all' }, false), button({ linecount: 'over' }, false)];
const showDictToggle = { checked: false };
const dictPersonalToggle = { checked: false };
const filterKeepToggle = { checked: false };
const rememberDocumentToggle = { checked: false };
let rememberDocumentOn = true;
let cardConfig = {
  editor_font_size: 16, outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow',
  text_tone: 'standard', ui_font_size: 'standard', tag_display: 'label',
  line_count_mode: 'over', editor_line_style: 'line', hit_order: 'tm', hit_insert_mode: 'caret',
  show_dict_card: true,
};
const cardDoc = {
  querySelector(sel) {
    if (sel === '#showDictCard') return showDictToggle;
    if (sel === '#dictPersonalFirst') return dictPersonalToggle;
    if (sel === '#filterKeepOnStatusChange') return filterKeepToggle;
    if (sel === '#rememberDocumentSetting') return rememberDocumentToggle;
    if (sel === '#fontValue') return { textContent: '' };
    if (sel === '#quickTermMemory') return { textContent: '' };
    if (sel === '#engineAutoClose') return { checked: false };
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '#lineCountMode button') return countButtons;
    return [];
  },
};
const cardView = context.window.SerapiSettingsView.create({
  document: cardDoc,
  getUiConfig: () => cardConfig,
  rememberDocumentEnabled: () => rememberDocumentOn,
  currentProjectProfile: () => ({ settings: {} }),
  fillSettingsWordLimits() {}, engineAutoCloseEnabled: () => false,
  tbDetailPrefs: {}, readQuickTermMemory: () => null,
  getLastUpdateInfo: () => null, setUpdateState() {},
});
cardView.render();
assert.ok(countButtons[1].classes.has('active') && !countButtons[0].classes.has('active'),
  'the over-only line-count button is active for line_count_mode=over');
assert.strictEqual(showDictToggle.checked, true, 'the visible dictionary card renders checked');
assert.strictEqual(dictPersonalToggle.checked, true,
  'a missing dict_personal_first defaults to personal-first ordering');
assert.strictEqual(filterKeepToggle.checked, true,
  'a missing filter_keep_on_status_change defaults to keeping filtered rows');
assert.strictEqual(rememberDocumentToggle.checked, true,
  'the settings remember-document toggle reflects the shared storage state');

cardConfig = { ...cardConfig, line_count_mode: 'all', show_dict_card: false, dict_personal_first: false,
  filter_keep_on_status_change: false };
cardView.render();
assert.ok(countButtons[0].classes.has('active') && !countButtons[1].classes.has('active'),
  'the all-rows line-count button is active for line_count_mode=all');
assert.strictEqual(showDictToggle.checked, false, 'the dictionary card toggle reflects the saved off state');
assert.strictEqual(dictPersonalToggle.checked, false,
  'the dictionary personal-first toggle reflects the saved off state');
assert.strictEqual(filterKeepToggle.checked, false,
  'the filter status-change retention toggle reflects the saved off state');
rememberDocumentOn = false;
cardView.render();
assert.strictEqual(rememberDocumentToggle.checked, false,
  'the settings remember-document toggle reflects the saved off state');

// Missing config keys keep the documented defaults: all rows, dictionary off
// (the dictionary card is opt-in).
cardConfig = {
  editor_font_size: 16, outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow',
  text_tone: 'standard', ui_font_size: 'standard', tag_display: 'label',
  editor_line_style: 'line', hit_order: 'tm', hit_insert_mode: 'caret',
};
cardView.render();
assert.ok(countButtons[0].classes.has('active') && !countButtons[1].classes.has('active'),
  'a missing line_count_mode defaults to showing all rows');
assert.strictEqual(showDictToggle.checked, false, 'a missing show_dict_card defaults the dictionary card off');
assert.strictEqual(dictPersonalToggle.checked, true,
  'a missing dict_personal_first defaults the dictionary to personal-first');
assert.strictEqual(filterKeepToggle.checked, true,
  'a missing filter_keep_on_status_change defaults the filter retention on');

// --- Settings version content comes from the real host build info ----------
const metaSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'page-meta.js'), 'utf8');
const metaRoot = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise };
metaRoot.window = metaRoot;
vm.createContext(metaRoot);
vm.runInContext(metaSource, metaRoot);
const metaEls = {
  '#buildInfo': { textContent: '', title: '' },
  '#settingsVersion': { textContent: '' },
};
let metaInfo = { version: '9.8.7', build: '2026-12-01T00:00:00.000Z', engineBridgeReady: true };
metaRoot.serapiHost = { info: async () => metaInfo };
const metaApi = metaRoot.window.SerapiPageMeta.create({
  document: { querySelector: (sel) => metaEls[sel] || null },
  window: metaRoot,
  ctx: {},
  setConnectionState() {}, applyFontSettings() {}, renderNativeProgress() {},
  refreshNativeProgress: async () => {}, clearTmReturn() {},
});

// --- Real applyLimitSnapshot: all-rows vs over-only line counting -----------
function makeEditorRenderHarness(rowSpecs) {
  const makeClasses = () => {
    const set = new Set();
    return {
      _set: set,
      add: (n) => set.add(n),
      remove: (...names) => names.forEach((n) => set.delete(n)),
      toggle: (n, on) => { if (on) set.add(n); else set.delete(n); },
      contains: (n) => set.has(n),
    };
  };
  const rows = rowSpecs.map((sourceOnly) => {
    const rowClasses = makeClasses();
    if (sourceOnly) rowClasses.add('source-only');
    const badgeClasses = makeClasses();
    const badge = {
      textContent: '', title: '', classList: badgeClasses,
      removeAttribute(name) { if (name === 'title') badge.title = ''; },
    };
    return {
      classList: rowClasses,
      _badge: badge,
      querySelector(sel) { return sel === '.line-limit' ? badge : null; },
    };
  });
  const pane = { querySelectorAll: (sel) => (sel === '.code-row' ? rows : []) };
  const stat = { textContent: '' };
  const chip = { textContent: '', classList: makeClasses() };
  const hint = { textContent: '', classList: makeClasses() };
  const els = { '#codePane': pane, '#editorStat': stat, '#limitChip': chip, '#editorLimitHint': hint };
  const document = { querySelector: (sel) => els[sel] || null };
  const harness = { mode: 'all', limits: {}, rows, stat, chip, hint };
  const renderContext = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, Map, Set, Promise };
  renderContext.window = renderContext;
  vm.createContext(renderContext);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8'), renderContext);
  harness.api = renderContext.window.SerapiEditorRender.create({
    document,
    getUiConfig: () => ({ line_count_mode: harness.mode }),
    getLimitSettings: () => harness.limits,
    projectLines: (seg, side) => (side === 'tgt' ? seg.tgtLines : seg.srcLines),
    weightedLength: () => 0,
  });
  return harness;
}

function showAllCountsBehavior() {
  // 'all' mode: every target row shows its weighted count; a source-only row
  // never gets a target count badge.
  const all = makeEditorRenderHarness([false, false, true]);
  all.mode = 'all';
  all.limits = { lineLimit: 10 };
  const seg = { key: 'seg-fixture', tgtLines: ['abcdefghijk', 'short'], srcLines: ['12345', '12345'] };
  const snapshot = all.api.computeLimitSnapshot(seg);
  assert.strictEqual(snapshot.lineCount, 2);
  assert.deepStrictEqual([...snapshot.overLines], [0]);
  all.api.applyLimitSnapshot(seg, snapshot);
  assert.strictEqual(all.rows[0]._badge.textContent, '11/10 +1', 'over-limit row shows count/limit and excess');
  assert.ok(all.rows[0]._badge.classList.contains('over'), 'over-limit row is marked over');
  assert.ok(all.rows[0]._badge.title.includes('已超限'), 'over-limit row explains the violation in its title');
  assert.strictEqual(all.rows[1]._badge.textContent, '5', 'all-rows mode shows the ordinary line count');
  assert.ok(!all.rows[1]._badge.classList.contains('over'), 'ordinary line is not marked over');
  assert.strictEqual(all.rows[2]._badge.textContent, '', 'source-only alignment row never gets a target count');
  assert.ok(all.stat.textContent.includes('1 行超限'), 'editor stat counts the over-limit row: ' + all.stat.textContent);
  assert.ok(all.hint.textContent.includes('本段 2 行'),
    'the inline limit hint counts only the target rows (the source-only row is excluded): ' + all.hint.textContent);
  assert.ok(all.hint.textContent.includes('1 行超限'),
    'the inline limit hint reports the over-limit row: ' + all.hint.textContent);
  assert.ok(all.hint.classList.contains('over'),
    'the inline limit hint is marked .over when a line exceeds the limit');

  // 'over' mode: ordinary lines lose their count/title, but genuinely
  // over-limit rows keep the full warning (simplification must not hide them).
  all.mode = 'over';
  all.api.applyLimitSnapshot(seg, snapshot);
  assert.strictEqual(all.rows[0]._badge.textContent, '11/10 +1', 'over-only mode keeps real over-limit rows');
  assert.ok(all.rows[0]._badge.classList.contains('over'));
  assert.strictEqual(all.rows[1]._badge.textContent, '', 'over-only mode hides ordinary line counts');
  assert.strictEqual(all.rows[1]._badge.title, '', 'hidden counts also drop their explanatory title');
  assert.ok(!all.rows[1]._badge.classList.contains('over'));
  assert.strictEqual(all.rows[2]._badge.textContent, '', 'source-only row stays blank in over-only mode');
  assert.ok(all.stat.textContent.includes('1 行超限'), 'the editor stat still reports the real over-limit count');
  assert.ok(all.hint.textContent.includes('1 行超限'),
    'over-only mode keeps the same over-limit inline hint: ' + all.hint.textContent);
  assert.ok(all.hint.classList.contains('over'),
    'over-only mode keeps the inline hint marked .over');

  // Whole-row overflow: over-only mode still shows the row whose total
  // exceeds the row limit (and marks it row-over), while ordinary rows hide.
  const rowOver = makeEditorRenderHarness([false, false]);
  rowOver.mode = 'over';
  rowOver.limits = { rowLimit: 9 };
  const seg2 = { key: 'seg-row-over', tgtLines: ['12345', '67890'], srcLines: ['', ''] };
  const snapshot2 = rowOver.api.computeLimitSnapshot(seg2);
  assert.strictEqual(snapshot2.rowOver, true);
  rowOver.api.applyLimitSnapshot(seg2, snapshot2);
  assert.strictEqual(rowOver.rows[0]._badge.textContent, '', 'over-only hides non-overflow rows');
  assert.strictEqual(rowOver.rows[1]._badge.textContent, '5', 'the whole-row overflow row stays visible');
  assert.ok(rowOver.rows[1]._badge.classList.contains('row-over'), 'the overflow row is marked row-over');
  assert.ok(rowOver.rows[1]._badge.title.includes('整段超限'), 'the overflow title explains the whole-row limit');
  assert.ok(rowOver.stat.textContent.includes('1 行超限'), 'whole-row overflow is counted once: ' + rowOver.stat.textContent);
  assert.ok(rowOver.hint.textContent.includes('整段≤9'),
    'the inline limit hint names the whole-row limit that overflowed: ' + rowOver.hint.textContent);

  rowOver.mode = 'all';
  rowOver.api.applyLimitSnapshot(seg2, snapshot2);
  assert.strictEqual(rowOver.rows[0]._badge.textContent, '5', 'all-rows mode shows every target row');
  assert.strictEqual(rowOver.rows[1]._badge.textContent, '5');
  assert.ok(rowOver.rows[1]._badge.classList.contains('row-over'), 'whole-row overflow stays marked in all-rows mode');
  assert.ok(rowOver.rows[0]._badge.title.includes('全角1/半角0.5'), 'the count title documents the weighted rule');

  // Without an over-limit row the inline hint describes the active limits and
  // must not be marked as a violation; with no limits it says so explicitly.
  const clean = makeEditorRenderHarness([false]);
  clean.limits = { lineLimit: 10 };
  const cleanSeg = { key: 'seg-clean', tgtLines: ['short'], srcLines: ['s'] };
  const cleanSnapshot = clean.api.computeLimitSnapshot(cleanSeg);
  assert.deepStrictEqual([...cleanSnapshot.overLines], [], 'the clean fixture has no over-limit row');
  clean.api.applyLimitSnapshot(cleanSeg, cleanSnapshot);
  assert.ok(!clean.hint.classList.contains('over'),
    'a within-limit row does not mark the inline hint .over');
  assert.ok(clean.hint.textContent.includes('本段 1 行'),
    'the inline hint reports the target line count: ' + clean.hint.textContent);
  assert.ok(clean.hint.textContent.includes('每行≤10'),
    'the inline hint names the active per-line limit: ' + clean.hint.textContent);
  clean.limits = {};
  clean.api.applyLimitSnapshot(cleanSeg, cleanSnapshot);
  assert.ok(!clean.hint.classList.contains('over'),
    'clearing the limits leaves the inline hint unmarked');
  assert.ok(clean.hint.textContent.includes('未设限制'),
    'with no configured limits the inline hint says no limit is set: ' + clean.hint.textContent);
}

(async () => {
  await metaApi.loadBuildInfo();
  assert.strictEqual(metaEls['#settingsVersion'].textContent, 'v9.8.7',
    'the settings about row shows the real host version with a v prefix');
  assert.ok(metaEls['#buildInfo'].textContent.startsWith('Serapi 9.8.7'),
    'build info is populated from the same host info');
  await metaApi.loadBuildInfo();
  assert.strictEqual(metaEls['#settingsVersion'].textContent, 'v9.8.7');
  metaInfo = { engineBridgeReady: true };
  const withVersion = metaEls['#settingsVersion'].textContent;
  await metaApi.loadBuildInfo();
  assert.strictEqual(metaEls['#settingsVersion'].textContent, withVersion,
    'host info without a version leaves the previous version label intact');
  metaRoot.serapiHost = {};
  await metaApi.loadBuildInfo();
  assert.strictEqual(metaEls['#settingsVersion'].textContent, withVersion,
    'a host without info is ignored and does not clear the version label');
  metaEls['#settingsVersion'] = null;
  metaRoot.serapiHost = { info: async () => ({ version: '1.0.0', build: '2026-12-01T00:00:00.000Z' }) };
  await metaApi.loadBuildInfo();
  showAllCountsBehavior();
  console.log('SETTINGS_VIEW_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
