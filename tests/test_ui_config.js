// UI config: theme/palette/font tokens update body classes and editor tokens.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'ui-config.js'), 'utf8'), context);

const classes = new Set();
const body = { classList: { remove: (...n) => n.forEach((x) => classes.delete(x)), add: (n) => classes.add(n), toggle: (n, on) => { if (on) classes.add(n); else classes.delete(n); } } };
const editorClasses = new Set();
const editor = {
  classList: {
    remove: (...n) => n.forEach((x) => editorClasses.delete(x)),
    add: (n) => editorClasses.add(n),
    toggle: (n, on) => { if (on) editorClasses.add(n); else editorClasses.delete(n); },
  },
};
const editorBodyClasses = new Set();
const editorBody = {
  classList: {
    remove: (...n) => n.forEach((x) => editorBodyClasses.delete(x)),
    add: (n) => editorBodyClasses.add(n),
    toggle: (n, on) => { if (on) editorBodyClasses.add(n); else editorBodyClasses.delete(n); },
  },
};
const rootStyle = new Map();
const storedTone = new Map();
const splash = { dataset: { tone: 'light' } };
context.localStorage = {
  getItem: (key) => (storedTone.has(key) ? storedTone.get(key) : null),
  setItem: (key, value) => storedTone.set(key, String(value)),
};
const document = {
  body,
  documentElement: { style: { setProperty: (k, v) => rootStyle.set(k, v) } },
  querySelector: (sel) => (sel === '.editor' ? editor
    : sel === '.editor-body' ? editorBody
      : sel === '#startupSplash' ? splash : null),
};
const initialConfig = { outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, editor_line_style: 'zebra', tag_display: 'long', hit_order: 'tm', hit_insert_mode: 'caret', line_count_mode: 'all', text_tone: 'standard', ui_font_size: 'comfortable', show_dict_card: false };
let current = initialConfig;
// E343: app mutates the shared object in place; owner closures keep this ref.
const captured = initialConfig;
const appSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const setterMatch = /setUiConfigState: \(v\) => \{([^\n]+?)\},/.exec(appSource);
if (!setterMatch) throw new Error('app.js setUiConfigState setter not found');
const setterContext = { uiConfig: current };
vm.createContext(setterContext);
vm.runInContext('function setUiConfigState(v) {' + setterMatch[1] + '}', setterContext);
const setUiConfig = setterContext.setUiConfigState;
let cardVisibilityCalls = 0;
let filterRetentionDisabledCalls = 0;
const api = context.window.SerapiUiConfig.create({
  document,
  getUiConfig: () => current,
  setUiConfig,
  renderSettingsState: () => {}, applyWorkspaceCardVisibility: () => { cardVisibilityCalls += 1; },
  renderSegmentList: () => {}, renderEditor: () => {},
  getSegments: () => [], getState: () => ({ current: 0 }),
  getRowEstimate: () => 74, setRowEstimate: () => {}, clearRowHeights: () => {},
  onFilterRetentionDisabled: () => { filterRetentionDisabledCalls += 1; },
});
api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'jade', editor_font_size: 18, text_tone: 'strong' });
assert.strictEqual(current.outer_theme, 'graphite');
assert.strictEqual(current.tag_palette, 'jade');
assert.ok(classes.has('theme-graphite'));
assert.ok(classes.has('tag-palette-jade'));
assert.ok(classes.has('text-tone-strong'));
assert.strictEqual(rootStyle.get('--editor-fs'), '18px');
assert.strictEqual(rootStyle.get('--detail-content-size'), '16px');
assert.strictEqual(captured.hit_insert_mode, 'caret');
assert.strictEqual(captured.outer_theme, 'graphite');
assert.strictEqual(current, captured, 'uiConfig identity stays stable for target-selection/tag-render/segment-list snapshots');
assert.strictEqual(storedTone.get('serapi:startup-tone'), 'dark', 'graphite persists the dark startup tone for first paint');
assert.strictEqual(splash.dataset.tone, 'dark', 'a still-mounted startup veil follows the applied theme');
api.apply({ outer_theme: 'mist' });
assert.strictEqual(storedTone.get('serapi:startup-tone'), 'light', 'mist (like paper) uses the paper veil');
assert.strictEqual(splash.dataset.tone, 'light');

// --- Legacy outer/editor theme values migrate to the paired palettes -------
// Old persisted values (teal/blue/violet/warm/dark, light/sepia/green) must
// keep working after the theme redesign instead of falling back to paper and
// losing the user's selection.
api.apply({ outer_theme: 'teal', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'paper', 'legacy teal maps to paper');
assert.ok(classes.has('theme-paper') && !classes.has('theme-teal'),
  'only the resolved paired theme class is applied');

api.apply({ outer_theme: 'blue', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'mist', 'legacy blue maps to mist');
api.apply({ outer_theme: 'violet', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'mist', 'legacy violet maps to mist');
api.apply({ outer_theme: 'warm', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'paper', 'legacy warm maps to paper');

// Legacy editor themes migrate too, and a "follow" editor resolves against the
// migrated outer theme (dark must still paint a dark editor).
api.apply({ outer_theme: 'dark', editor_theme: 'light', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'graphite', 'legacy dark outer maps to graphite');
assert.strictEqual(current.editor_theme, 'follow', 'legacy light editor maps to follow');
assert.ok(classes.has('dark'), 'migrated dark outer still paints the dark body');
assert.ok(editorClasses.has('editor-theme-graphite'), 'follow resolves the editor theme to the migrated outer');
assert.strictEqual(storedTone.get('serapi:startup-tone'), 'dark', 'legacy dark keeps the dark startup veil');

api.apply({ outer_theme: 'paper', editor_theme: 'sepia', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.editor_theme, 'follow', 'legacy sepia editor maps to follow');
assert.ok(editorClasses.has('editor-theme-paper') && !editorClasses.has('editor-theme-graphite'),
  'previous editor theme class is replaced');
api.apply({ outer_theme: 'paper', editor_theme: 'dark', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.editor_theme, 'graphite', 'legacy editor dark maps to graphite');
assert.ok(editorClasses.has('editor-theme-graphite'), 'detached editor theme applies even with a light outer theme');

// Unknown persisted values fall back to safe defaults instead of leaking
// arbitrary CSS class names into the document.
api.apply({ outer_theme: 'synthetic-neon', editor_theme: 'synthetic-neon', tag_palette: 'synthetic-neon', editor_font_size: 16 });
assert.strictEqual(current.outer_theme, 'paper', 'unknown outer theme falls back to paper');
assert.strictEqual(current.editor_theme, 'follow', 'unknown editor theme falls back to follow');
assert.strictEqual(current.tag_palette, 'follow', 'unknown tag palette falls back to follow');
assert.ok(!classes.has('theme-synthetic-neon') && !classes.has('tag-palette-synthetic-neon'));

// --- Line-count mode normalizes and survives unrelated config patches -------
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, line_count_mode: 'over' });
assert.strictEqual(current.line_count_mode, 'over', 'over-only line counts are persisted');
api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.line_count_mode, 'all', 'a config update without the mode returns to the all-rows default');
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, line_count_mode: 'bogus' });
assert.strictEqual(current.line_count_mode, 'all', 'unknown line-count modes fall back to all rows');

// --- Dictionary workspace card visibility ----------------------------------
cardVisibilityCalls = 0;
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.show_dict_card, false, 'dictionary card defaults off when the config omits it');
assert.strictEqual(current.filter_keep_on_status_change, true,
  'filter status-change retention defaults on when the config omits it');
assert.strictEqual(cardVisibilityCalls, 1, 'each applied config re-applies card visibility');

api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, show_context_card: false, show_dict_card: true });
assert.ok(!Object.prototype.hasOwnProperty.call(current, 'show_context_card'),
  'the removed context-card setting is ignored even in an old saved config');
assert.strictEqual(current.show_dict_card, true, 'showing the dictionary card is stored');
assert.strictEqual(current.dict_personal_first, true,
  'dictionary personal-first defaults on when the config omits it');
assert.strictEqual(cardVisibilityCalls, 2, 'toggled card visibility is applied immediately');

api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.ok(!Object.prototype.hasOwnProperty.call(current, 'show_context_card'),
  'unrelated config updates never restore the removed context-card setting');
assert.strictEqual(current.show_dict_card, true, 'unrelated config updates preserve the visible dictionary card');
assert.strictEqual(current.dict_personal_first, true,
  'unrelated config updates preserve the default dictionary personal-first order');
assert.strictEqual(cardVisibilityCalls, 3, 'card visibility is re-applied for every config change');

api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, dict_personal_first: false });
assert.strictEqual(current.dict_personal_first, false, 'turning dictionary personal-first off is stored');
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.dict_personal_first, false,
  'unrelated config updates preserve the explicit dictionary order');

// --- Filter status-change retention setting --------------------------------
filterRetentionDisabledCalls = 0;
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, filter_keep_on_status_change: false });
assert.strictEqual(current.filter_keep_on_status_change, false,
  'turning filter status-change retention off is stored');
assert.strictEqual(filterRetentionDisabledCalls, 1,
  'turning retention off re-applies the active filter once');
api.apply({ outer_theme: 'graphite', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16 });
assert.strictEqual(current.filter_keep_on_status_change, false,
  'unrelated config updates preserve the explicit retention off state');
assert.strictEqual(filterRetentionDisabledCalls, 1,
  'non-transition updates do not re-apply the filter again');
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, filter_keep_on_status_change: true });
assert.strictEqual(current.filter_keep_on_status_change, true,
  'turning filter status-change retention back on is stored');
assert.strictEqual(filterRetentionDisabledCalls, 1,
  'turning retention back on does not trigger the disable re-apply path');
api.apply({ outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16, filter_keep_on_status_change: false });
assert.strictEqual(filterRetentionDisabledCalls, 2,
  'the next on-to-off transition re-applies the active filter');

// --- saveUiConfig: persist through sidecar + repaint the native caption -----
// Extracted verbatim from boot-glue.js so the real save/repaint order is what
// is exercised here; only the host boundary is stubbed.
function makeSaveUiConfigHarness() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'boot-glue.js'), 'utf8');
  const start = source.indexOf('async function saveUiConfig(patch) {');
  const end = source.indexOf('let onboardingTourController = null;', start);
  assert.ok(start >= 0 && end > start, 'boot-glue exposes the real saveUiConfig block');
  const events = [];
  const applied = [];
  const calls = [];
  let host = null;
  const sandbox = {
    window: {}, console, Promise, JSON, Array, String, Object, Number, Math,
    uiConfig: { outer_theme: 'paper', editor_theme: 'follow', line_count_mode: 'all', show_dict_card: false },
    applyUiConfig: (cfg) => { applied.push(JSON.parse(JSON.stringify(cfg))); events.push('apply'); },
  };
  sandbox.window = sandbox;
  Object.defineProperty(sandbox, 'serapiHost', { get: () => host, set: (value) => { host = value; } });
  vm.createContext(sandbox);
  vm.runInContext(source.slice(start, end), sandbox);
  return {
    events, applied, calls,
    async run(nextHost, patch) {
      events.length = 0; applied.length = 0; calls.length = 0; host = nextHost;
      await sandbox.saveUiConfig(patch);
    },
  };
}

async function saveUiConfigBehavior() {
  const h = makeSaveUiConfigHarness();
  const chrome = (label) => async () => { h.events.push('chrome'); h.calls.push(label); return { ok: true }; };

  // No host at all: apply locally, nothing to persist or repaint.
  await h.run(null, { line_count_mode: 'over' });
  assert.strictEqual(h.applied.length, 1, 'without a host the config is still applied locally');
  assert.strictEqual(h.applied[0].line_count_mode, 'over');
  assert.deepStrictEqual(h.events, ['apply'], 'without a host there is no caption repaint');

  // Legacy host without sidecar: apply, then repaint the native caption.
  const noSidecar = { applyWindowChrome: chrome('no-sidecar') };
  await h.run(noSidecar, { outer_theme: 'graphite', show_dict_card: true });
  assert.strictEqual(h.applied[0].outer_theme, 'graphite');
  assert.strictEqual(h.applied[0].show_dict_card, true, 'the toggle patch reaches the local config');
  assert.deepStrictEqual(h.events, ['apply', 'chrome'],
    'a host without sidecar still repaints the caption after applying the theme');

  // Sidecar success: sidecar config.update -> apply returned config -> repaint.
  const sidecarCalls = [];
  const successHost = {
    sidecar: {
      call: async (name, patch) => {
        sidecarCalls.push([name, JSON.parse(JSON.stringify(patch))]);
        h.events.push('sidecar');
        return { ok: true, result: { ok: true, config: {
          outer_theme: 'graphite', editor_theme: 'follow', line_count_mode: 'over',
          show_dict_card: true,
        } } };
      },
    },
    updateUiConfig: async () => { h.events.push('fallback'); return { ok: true, config: { outer_theme: 'mist' } }; },
    applyWindowChrome: chrome('sidecar'),
  };
  await h.run(successHost, { outer_theme: 'graphite', line_count_mode: 'over', show_dict_card: true });
  assert.deepStrictEqual(sidecarCalls, [['config.update', {
    outer_theme: 'graphite', line_count_mode: 'over', show_dict_card: true,
  }]], 'the exact UI patch is persisted through the sidecar config owner');
  assert.strictEqual(h.applied.length, 2, 'the canonical sidecar config is applied after the optimistic patch');
  assert.strictEqual(h.applied[1].show_dict_card, true, 'the returned config preserves the card toggle');
  assert.ok(!Object.prototype.hasOwnProperty.call(h.applied[1], 'show_context_card'),
    'the removed context-card setting is not part of the applied UI config');
  assert.deepStrictEqual(h.events, ['apply', 'sidecar', 'apply', 'chrome'],
    'the caption is repainted only after the sidecar config write resolves');

  // Sidecar failure: use the host fallback and still repaint.
  const fallbackHost = {
    sidecar: { call: async () => { h.events.push('sidecar'); return { ok: true, result: { ok: false } }; } },
    updateUiConfig: async () => { h.events.push('fallback'); return { ok: true, config: { outer_theme: 'mist', line_count_mode: 'all', show_dict_card: false } }; },
    applyWindowChrome: chrome('fallback'),
  };
  await h.run(fallbackHost, { outer_theme: 'mist' });
  assert.deepStrictEqual(h.events, ['apply', 'sidecar', 'fallback', 'apply', 'chrome'],
    'sidecar failure falls back to host.updateUiConfig before repainting the caption');
  assert.strictEqual(h.applied[h.applied.length - 1].outer_theme, 'mist');

  // Sidecar throws: the local config stays applied and the caption is repainted.
  const throwingHost = {
    sidecar: { call: async () => { h.events.push('sidecar'); throw new Error('synthetic sidecar down'); } },
    applyWindowChrome: chrome('throwing'),
  };
  await h.run(throwingHost, { outer_theme: 'graphite' });
  assert.deepStrictEqual(h.events, ['apply', 'sidecar', 'chrome'],
    'a sidecar exception still repaints the caption for the applied local theme');

  // Repaint rejection is swallowed; a later config save is not blocked.
  const rejectingHost = {
    applyWindowChrome: async () => { h.events.push('chrome'); throw new Error('synthetic repaint failure'); },
  };
  await h.run(rejectingHost, { outer_theme: 'graphite' });
  assert.deepStrictEqual(h.events, ['apply', 'chrome'], 'repaint failure is swallowed after the config was applied');
}

saveUiConfigBehavior().then(() => {
  console.log('UI_CONFIG_TEST: PASS');
}).catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
