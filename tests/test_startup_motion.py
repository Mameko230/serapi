# -*- coding: utf-8 -*-
"""E376: startup veil + short home/workspace and rail-tab motion guards.

Behavior (deferred to NODE_SCRIPT below, executing the real modules in a node VM):
- startup veil lifecycle/timings from boot-glue.js: cached dark/light tone,
  visible first paint, 650ms minimum (120ms reduced), 500/2800ms hard caps,
  820ms mask reveal (rAF), reduced/perf-lite 200ms fade, forced cap bypass,
  and missing-splash tolerance;
- reduced motion / perf-lite gates on the real startupReduced()/begin/finish path;
- theme-tone cache write + live veil dataset from ui-config.js, including a
  throwing localStorage that must not break the live theme update;
- home->workspace gating: tests/test_home_view.js already drives the real
  home-view.js (280ms exit, 420ms settle, reduced-motion and startup-booting
  instant paths); app applySnapshot's animated handoff is executed here;
- bootWorkspace ordering: the no-document branch opens the real home landing
  behind the veil, the document branch enters the workspace only after the
  snapshot is rendered and finishes the veil after entering (document-branch
  snapshot/preload order is also covered by tests/test_segment_memory.js);
- rail indicator uses transform only, follows resize, ResizeObserver and the
  initial rAF sync (click/keyboard transform is also covered by
  tests/test_chrome_layout.js).

Static pins kept here are structural markup/CSS/docs contracts (B/C,
GUARD_STANDARD §4.1.6) only: veil-before-app + status/brand-mark/tone tokens,
startup/motion selectors, keyframes and hard gates, and E376 docs anchors.
Exact copy, ms/px values and blur negations are visual evidence in SMOKE E376,
not static pins. All A behavior pins were migrated to the behavior harness or
the existing behavior tests named above.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

NODE_SCRIPT = r"""
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WS = process.argv[2];
const bootSource = fs.readFileSync(path.join(WS, 'boot-glue.js'), 'utf8');
const uiSource = fs.readFileSync(path.join(WS, 'ui-config.js'), 'utf8');
const chromeSource = fs.readFileSync(path.join(WS, 'chrome-layout.js'), 'utf8');
const appSource = fs.readFileSync(path.join(WS, 'app.js'), 'utf8');

function classSet() {
  const set = new Set();
  return {
    set,
    add(...names) { for (const name of names) set.add(name); },
    remove(...names) { for (const name of names) set.delete(name); },
    contains(name) { return set.has(name); },
    toggle(name, force) {
      const on = force === undefined ? !set.has(name) : !!force;
      if (on) set.add(name); else set.delete(name);
      return on;
    },
  };
}

function makeTimerBox() {
  const timers = new Map();
  let seq = 1;
  return {
    timers,
    add(fn, ms) { const id = seq++; timers.set(id, { fn, ms }); return id; },
    remove(id) { timers.delete(id); },
    list() { return [...timers.entries()].map(([id, timer]) => ({ id, ms: timer.ms, fn: timer.fn })); },
    take(predicate) {
      const found = this.list().find(predicate);
      if (!found) return null;
      timers.delete(found.id);
      return found;
    },
  };
}

// ---------------------------------------------------------------------------
// 1) Startup veil lifecycle/timings — real functions sliced from boot-glue.js.
// ---------------------------------------------------------------------------
function makeVeilHarness(options = {}) {
  const start = bootSource.indexOf('const STARTUP_TONE_KEY = "serapi:startup-tone";');
  const end = bootSource.indexOf('\nasync function bootWorkspace() {', start);
  assert.ok(start >= 0 && end > start, 'boot-glue.js exposes the real startup veil region');
  const region = bootSource.slice(start, end);
  const clock = { now: 0 };
  const body = classSet();
  const splash = classSet();
  const styleProps = new Map();
  const timerBox = makeTimerBox();
  const rafs = new Map();
  let rafSeq = 1;
  const splashEl = {
    hidden: true,
    dataset: { tone: 'light' },
    classList: splash,
    style: {
      setProperty(name, value) { styleProps.set(name, String(value)); },
      removeProperty(name) { styleProps.delete(name); },
      set opacity(value) { styleProps.set('opacity', String(value)); },
      get opacity() { return styleProps.get('opacity'); },
    },
  };
  const document = {
    body: { classList: body },
    querySelector(selector) { return selector === '#startupSplash' && !options.noSplash ? splashEl : null; },
  };
  const storage = {
    getItem(key) { return key === 'serapi:startup-tone' && options.storedTone ? options.storedTone : null; },
  };
  const context = {
    window: {}, console, Date, Math, String, Number, Object, Array,
    performance: { now: () => clock.now },
    localStorage: storage,
    document,
    matchMedia: (query) => ({ matches: !!options.reduced && String(query).includes('prefers-reduced-motion') }),
    setTimeout: (fn, ms) => timerBox.add(fn, ms),
    clearTimeout: (id) => timerBox.remove(id),
    requestAnimationFrame: (fn) => { const id = rafSeq++; rafs.set(id, fn); return id; },
  };
  context.window = context;
  if (options.perfLite) body.add('perf-lite');
  vm.createContext(context);
  vm.runInContext(region + '\nwindow.contextVeil = { beginStartupVeil, finishStartupVeil, endStartupVeil };', context);
  return {
    api: context.contextVeil, clock, body, splash, styleProps, timerBox, rafs, splashEl,
    runNextRaf(at) {
      const entry = rafs.entries().next().value;
      if (!entry) return false;
      rafs.delete(entry[0]);
      entry[1](at);
      return true;
    },
  };
}

function veilLifecycleBehavior() {
  // Normal mode: cached dark tone is read synchronously; the veil never exits
  // before the 650ms minimum; the mask reveal is driven only by rAF (820ms).
  {
    const h = makeVeilHarness({ storedTone: 'dark' });
    h.api.beginStartupVeil();
    assert.strictEqual(h.splashEl.hidden, false, 'the veil is shown on boot');
    assert.strictEqual(h.splashEl.dataset.tone, 'dark', 'the cached dark theme is applied to the veil synchronously');
    assert.strictEqual(h.splashEl.dataset.tone, 'dark');
    assert.ok(h.body.contains('startup-booting'), 'begin marks the body as startup-booting');
    assert.ok(!h.splash.contains('is-leaving') && !h.splash.contains('is-fading'),
      'begin clears any stale exit classes');
    let forced = h.timerBox.list();
    assert.deepStrictEqual(forced.map((timer) => timer.ms), [2800],
      'the veil hard cap is 2800ms in normal motion mode');
    assert.strictEqual(h.rafs.size, 0, 'begin does not start the reveal animation');

    // An early finish must wait for the minimum visible time instead of exiting.
    h.clock.now = 100;
    h.api.finishStartupVeil();
    const pending = h.timerBox.list();
    assert.deepStrictEqual(pending.map((timer) => timer.ms), [550],
      'finishing at 100ms waits the remaining 550ms of the 650ms minimum');
    assert.ok(!h.splash.contains('is-leaving'), 'the veil stays fully visible before the minimum');
    assert.ok(h.body.contains('startup-booting'), 'startup-booting remains until the veil really exits');

    // Minimum reached: exit starts, body class released, rAF mask reveal queued.
    h.clock.now = 650;
    const minTimer = h.timerBox.take((timer) => timer.ms === 550);
    assert.ok(minTimer, 'the delayed minimum timer is pending');
    minTimer.fn();
    assert.ok(h.splash.contains('is-leaving'), 'the veil enters its leaving state at the minimum');
    assert.ok(!h.body.contains('startup-booting'), 'startup-booting is released when the exit begins');
    assert.strictEqual(h.rafs.size, 1, 'the 820ms mask reveal is driven by requestAnimationFrame');
    assert.ok(h.timerBox.list().length === 0, 'no extra timer is used for the normal mask reveal');

    // First frame: 50% through an 820ms reveal → hole 98.00%, still opaque.
    assert.strictEqual(h.runNextRaf(650 + 410), true);
    assert.strictEqual(h.styleProps.get('--startup-hole'), '98.00%',
      'the mask hole follows the 820ms cubic ease-out at the half-way frame');
    assert.ok(Number(h.styleProps.get('opacity')) > 0.9, 'the veil is still mostly opaque at the half-way frame');
    assert.strictEqual(h.rafs.size, 1, 'a second frame is requested before the animation ends');

    // Final frame: raw=1 → endStartupVeil hides the veil, clears the inline
    // reveal styles and clears the exit classes.
    assert.strictEqual(h.runNextRaf(650 + 820), true);
    assert.strictEqual(h.splashEl.hidden, true, 'endStartupVeil hides the veil at the final frame');
    assert.ok(!h.styleProps.has('--startup-hole') && !h.styleProps.has('opacity'),
      'endStartupVeil removes the inline mask/opacity styles');
    assert.ok(!h.splash.contains('is-leaving'), 'endStartupVeil clears the exit class');
    assert.ok(!h.body.contains('startup-booting'), 'endStartupVeil clears startup-booting');
    assert.strictEqual(h.rafs.size, 0, 'no more frames are queued after the animation ends');
  }

  // Reduced motion via matchMedia: 120ms minimum, 500ms cap, 200ms fade only.
  {
    const h = makeVeilHarness({ reduced: true });
    h.api.beginStartupVeil();
    assert.strictEqual(h.splashEl.dataset.tone, 'light', 'no cached dark tone means the paper (light) veil');
    assert.deepStrictEqual(h.timerBox.list().map((timer) => timer.ms), [500],
      'reduced motion uses the 500ms hard cap instead of 2800ms');
    h.clock.now = 20;
    h.api.finishStartupVeil();
    assert.deepStrictEqual(h.timerBox.list().map((timer) => timer.ms), [100],
      'reduced motion waits the remaining 100ms of its 120ms minimum');
    assert.ok(!h.splash.contains('is-fading'), 'no fade class is added before the minimum');
    h.clock.now = 120;
    const wait = h.timerBox.take((timer) => timer.ms === 100);
    wait.fn();
    assert.ok(h.splash.contains('is-leaving') && h.splash.contains('is-fading'),
      'reduced motion exits with the fading class');
    assert.strictEqual(h.rafs.size, 0, 'reduced motion never runs the rAF mask reveal');
    const fade = h.timerBox.take((timer) => timer.ms === 200);
    assert.ok(fade, 'reduced motion fades via a 200ms timer');
    fade.fn();
    assert.strictEqual(h.splashEl.hidden, true, 'the reduced-motion fade ends with the veil hidden');
    assert.ok(!h.body.contains('startup-booting'));
  }

  // perf-lite body class uses the reduced exit even without reduced-motion media.
  {
    const h = makeVeilHarness({ perfLite: true, reduced: false });
    h.api.beginStartupVeil();
    assert.deepStrictEqual(h.timerBox.list().map((timer) => timer.ms), [500],
      'body.perf-lite forces the 500ms reduced cap even when matchMedia is false');
    h.clock.now = 120;
    h.api.finishStartupVeil();
    assert.ok(h.splash.contains('is-leaving') && h.splash.contains('is-fading'),
      'perf-lite takes the reduced fading exit');
    assert.strictEqual(h.rafs.size, 0, 'perf-lite never drives the rAF mask reveal');
  }

  // The 2800ms forced cap bypasses the minimum wait even if the clock is at 0.
  {
    const h = makeVeilHarness();
    h.api.beginStartupVeil();
    const cap = h.timerBox.take((timer) => timer.ms === 2800);
    assert.ok(cap, 'the normal hard cap timer is pending');
    cap.fn();
    assert.ok(h.splash.contains('is-leaving'), 'a stalled boot is forced out at the hard cap');
    assert.ok(!h.body.contains('startup-booting'));
  }

  // No splash element: begin is a no-op and finish still clears body state.
  {
    const h = makeVeilHarness({ noSplash: true });
    h.body.add('startup-booting');
    assert.doesNotThrow(() => h.api.beginStartupVeil());
    assert.strictEqual(h.timerBox.list().length, 0, 'begin schedules nothing without a splash element');
    assert.doesNotThrow(() => h.api.finishStartupVeil());
    assert.ok(!h.body.contains('startup-booting'), 'finish clears startup-booting even without a splash');
  }
  console.log('STARTUP_VEIL_LIFECYCLE_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 2) Theme tone cache + live veil (real ui-config.js), guarded storage write.
// ---------------------------------------------------------------------------
function themeToneBehavior() {
  const stored = new Map();
  let storageThrows = false;
  const bodyClasses = classSet();
  const splash = { dataset: { tone: 'light' } };
  const rootStyle = new Map();
  const document = {
    body: { classList: bodyClasses },
    documentElement: { style: { setProperty: (name, value) => rootStyle.set(name, value) } },
    querySelector(selector) { return selector === '#startupSplash' ? splash : null; },
  };
  let current = {
    outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow', editor_font_size: 16,
    editor_line_style: 'zebra', tag_display: 'long', hit_order: 'tm', hit_insert_mode: 'caret',
    line_count_mode: 'all', text_tone: 'standard', ui_font_size: 'comfortable',
    show_context_card: true, show_dict_card: false,
  };
  const localStorage = {
    getItem: (key) => (stored.has(key) ? stored.get(key) : null),
    setItem: (key, value) => {
      if (storageThrows) throw new Error('synthetic quota error');
      stored.set(key, String(value));
    },
  };
  const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, localStorage, document };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(uiSource, context);
  const api = context.window.SerapiUiConfig.create({
    document,
    getUiConfig: () => current,
    setUiConfig: (next) => { current = next; },
    renderSettingsState: () => {}, applyWorkspaceCardVisibility: () => {},
    renderSegmentList: () => {}, renderEditor: () => {},
    getSegments: () => [], getState: () => ({ current: 0 }),
    getRowEstimate: () => 74, setRowEstimate: () => {}, clearRowHeights: () => {},
  });

  api.apply({ outer_theme: 'graphite' });
  assert.strictEqual(stored.get('serapi:startup-tone'), 'dark',
    'graphite persists the dark startup tone for the next first paint');
  assert.strictEqual(splash.dataset.tone, 'dark',
    'a still-mounted startup veil follows the applied dark theme immediately');
  api.apply({ outer_theme: 'paper' });
  assert.strictEqual(stored.get('serapi:startup-tone'), 'light', 'paper persists the light startup tone');
  assert.strictEqual(splash.dataset.tone, 'light', 'the live veil returns to the light tone');
  api.apply({ outer_theme: 'mist' });
  assert.strictEqual(stored.get('serapi:startup-tone'), 'light', 'mist uses the paper (light) veil');

  // A denied localStorage write must not block the live veil/theme update.
  storageThrows = true;
  assert.doesNotThrow(() => api.apply({ outer_theme: 'graphite' }),
    'a throwing localStorage write is guarded and never breaks apply');
  assert.strictEqual(splash.dataset.tone, 'dark',
    'the live startup veil still updates when the tone cache write fails');
  assert.ok(bodyClasses.contains('dark'), 'the live theme class is still applied when storage fails');
  storageThrows = false;
  console.log('THEME_TONE_CACHE_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 3) Rail indicator: transform only; resize / ResizeObserver / rAF recovery.
// ---------------------------------------------------------------------------
function railIndicatorBehavior() {
  const windowListeners = new Map();
  let resizeObserver = null;
  let rafCallback = null;
  function makeTab(name, left, width) {
    const attrs = {};
    const listeners = new Map();
    return {
      dataset: { railTab: name }, offsetLeft: left, offsetWidth: width, attrs, parentElement: null,
      setAttribute(key, value) { attrs[key] = String(value); },
      getAttribute(key) { return attrs[key]; },
      addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
      fire(type, event) { for (const fn of (listeners.get(type) || []).slice()) fn(event || {}); },
      focus() {},
    };
  }
  const refTab = makeTab('reference', 0, 0);
  const qaTab = makeTab('qa', 0, 0);
  const rail = {
    dataset: { railTab: 'reference' },
    listeners: new Map(),
    querySelectorAll(selector) { return selector === "[data-rail-tab][role='tab']" ? [refTab, qaTab] : []; },
    addEventListener(type, fn) { (this.listeners.get(type) || this.listeners.set(type, []).get(type)).push(fn); },
    fire(type, event) { for (const fn of (this.listeners.get(type) || []).slice()) fn(event || {}); },
  };
  refTab.parentElement = rail;
  const referencePane = { hidden: false };
  const qaPane = { hidden: true };
  const qaCount = { textContent: '0' };
  const indicator = { style: { _transform: undefined, get transform() { return this._transform; }, set transform(value) { this._transform = String(value); } } };
  const ids = { rail, referencePane, qaPane, qaCount, railTabIndicator: indicator };
  function FakeResizeObserver(cb) {
    resizeObserver = cb;
    this.observe = (el) => { this.el = el; };
  }
  const document = {
    readyState: 'complete',
    body: { classList: classSet() },
    getElementById: (id) => ids[id] || null,
    querySelector: () => null,
    addEventListener() {},
  };
  const context = {
    window: {}, console, JSON, Number, String, Math, Object, Array, Set, Map, ResizeObserver: FakeResizeObserver,
    document,
    localStorage: { getItem: () => null, setItem() {} },
    innerWidth: 1920,
    addEventListener(type, fn) { (windowListeners.get(type) || windowListeners.set(type, []).get(type)).push(fn); },
    requestAnimationFrame: (fn) => { rafCallback = fn; return 1; },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(chromeSource, context);
  assert.strictEqual(indicator.style.transform, 'translateX(0px) scaleX(0)',
    'the initial select syncs the indicator transform (rail has zero offsets while hidden)');
  assert.strictEqual(indicator.style.width, undefined, 'the indicator never writes a layout width');
  assert.ok(rafCallback, 'the initial rAF re-sync callback is queued');
  assert.ok(resizeObserver, 'a ResizeObserver is registered for the rail becoming visible');

  // Rail becomes visible: offsets change, initial rAF recovers the indicator.
  refTab.offsetLeft = 306; refTab.offsetWidth = 120;
  rafCallback();
  assert.strictEqual(indicator.style.transform, 'translateX(306px) scaleX(120)',
    'the initial rAF sync recovers the indicator after the home-mode rail becomes visible');

  // Click switches the active tab: transform follows the QA tab.
  qaTab.offsetLeft = 500; qaTab.offsetWidth = 90;
  qaTab.fire('click', {});
  assert.strictEqual(rail.dataset.railTab, 'qa');
  assert.strictEqual(indicator.style.transform, 'translateX(500px) scaleX(90)',
    'clicking a tab moves/scales the indicator via transform');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(indicator.style, 'width'), false,
    'no width property is ever created on the indicator style');

  // Window resize re-syncs the active (QA) tab at its new offset/width.
  qaTab.offsetLeft = 520; qaTab.offsetWidth = 100;
  for (const fn of (windowListeners.get('resize') || []).slice()) fn();
  assert.strictEqual(indicator.style.transform, 'translateX(520px) scaleX(100)',
    'the resize listener re-syncs the indicator to the new tab geometry');

  // ResizeObserver callback (rail/tab size change) also re-syncs the active tab.
  qaTab.offsetLeft = 540; qaTab.offsetWidth = 110;
  resizeObserver();
  assert.strictEqual(indicator.style.transform, 'translateX(540px) scaleX(110)',
    'the ResizeObserver re-syncs the indicator when rail geometry changes');
  console.log('RAIL_INDICATOR_BEHAVIOR_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 4) Snapshot handoff calls the animated enterWorkspaceView; boot branch does not.
// ---------------------------------------------------------------------------
function snapshotHandoffBehavior() {
  const start = appSource.indexOf('function applySnapshot(snapshot, options) {');
  const end = appSource.indexOf('\nasync function loadEngineSnapshot() {', start);
  assert.ok(start >= 0 && end > start, 'app.js exposes the real applySnapshot source');
  const calls = [];
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Map, Set,
    tagRender: { projectSegments() {} },
    enterWorkspaceView: (options) => calls.push({ options, args: arguments.length }),
    document: { querySelector: () => ({ hidden: false }) },
    clearTmReturn() {}, hitsView: { cancelPendingJump() {} },
    statusAuthority: { canProject: () => true, get: () => null },
    statusRank: () => 0,
    resetHitsRenderSignature() {}, renderNativeProgress() {}, updateDataSource() {},
    scheduleSimilarRefresh() {}, setTimeout: () => 0, maybeShowTour() {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext([
    'var segments = [];',
    'var state = { current: 0, currentLine: 0 };',
    'var statusDowngradeAllowed = new Set();',
    'var freshStatusAvailable = null;',
    'var contextLines = [];',
    'var qaIssues = [];',
    'var hits = [];',
    'var projectInfo = {};',
    'var workspaceSource = "";',
    'function setSegments(next) { segments = next; }',
    appSource.slice(start, end),
    'window.contextApplySnapshot = applySnapshot;',
  ].join('\n'), context);
  const snapshot = {
    segments: [{ no: 1, key: 'k1', status: 'edited', tgt: 'x', tgtLines: ['x'] }],
    current: 0, source: 'engine-listRows',
  };
  const result = context.window.contextApplySnapshot(snapshot);
  assert.strictEqual(result, true, 'a non-empty snapshot is applied');
  assert.strictEqual(calls.length, 1, 'a real snapshot handoff enters the workspace once');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls[0].options)), { animate: true },
    'the snapshot handoff is the animated workspace transition');
  assert.strictEqual(context.segments[0], snapshot.segments[0], 'the snapshot rows are installed');

  // An empty snapshot must not trigger any workspace transition.
  assert.strictEqual(context.window.contextApplySnapshot({ segments: [], current: 0 }), false,
    'an empty snapshot is rejected');
  assert.strictEqual(calls.length, 1, 'an empty snapshot never enters the workspace view');
  console.log('SNAPSHOT_HANDOFF_BEHAVIOR_TEST: PASS');
}

// ---------------------------------------------------------------------------
// 5) Real bootWorkspace: veil opens first, no-doc home branch, doc branch order.
// ---------------------------------------------------------------------------
function makeBootHarness(segments) {
  const events = [];
  const bodyClasses = classSet();
  const splashClasses = classSet();
  const styleProps = new Map();
  const clock = { now: 0 };
  const timerBox = makeTimerBox();
  const rafs = new Map();
  let rafSeq = 1;
  const body = {
    classList: {
      add(...names) { for (const name of names) { bodyClasses.add(name); events.push(['body-add', name]); } },
      remove(...names) { for (const name of names) { bodyClasses.remove(name); events.push(['body-remove', name]); } },
      toggle(name, force) {
        const on = force === undefined ? !bodyClasses.contains(name) : !!force;
        if (on) bodyClasses.add(name); else bodyClasses.remove(name);
        return on;
      },
      contains(name) { return bodyClasses.contains(name); },
    },
  };
  const splashEl = {
    hidden: true,
    dataset: { tone: 'light' },
    classList: {
      add(name) { splashClasses.add(name); events.push(['splash-add', name]); },
      remove(...names) { for (const name of names) splashClasses.remove(name); },
      contains(name) { return splashClasses.contains(name); },
    },
    style: {
      setProperty(name, value) { styleProps.set(name, String(value)); },
      removeProperty(name) { styleProps.delete(name); },
      set opacity(value) { styleProps.set('opacity', String(value)); },
      get opacity() { return styleProps.get('opacity'); },
    },
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map, Error,
    performance: { now: () => clock.now },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { hash: '' },
    matchMedia: () => ({ matches: false }),
    document: {
      body,
      addEventListener() {},
      querySelector: (selector) => (selector === '#startupSplash' ? splashEl : null),
      getElementById: () => null,
      createElement: () => ({}),
    },
    requestAnimationFrame: (fn) => { const id = rafSeq++; rafs.set(id, fn); return id; },
    setTimeout: (fn, ms) => {
      // finishStartupVeil schedules the remaining 650ms minimum wait; recording
      // the call makes the "finish after home/workspace rendered" ordering
      // observable even though the actual exit is deferred behind the minimum.
      if (ms === 650) events.push(['veilMinTimer', bodyClasses.contains('startup-booting')]);
      return timerBox.add(fn, ms);
    },
    clearTimeout: (id) => timerBox.remove(id),
    setInterval: () => 0,
  };
  context.window = context;
  // boot-glue builds the settings view at module scope; the view itself is not
  // under test here, so provide the minimal factory its controller expects.
  context.SerapiSettingsView = { create: () => ({ render() {} }) };
  // The real home controller is not under test here (tests/test_home_view.js
  // owns its behavior); record the boot-ordering calls boot-glue makes on it.
  context.SerapiHomeView = {
    create: () => ({
      initHome(config) { events.push(['initHome', bodyClasses.contains('startup-booting'), !splashEl.hidden]); },
      initHomeBindings() { events.push(['initHomeBindings', bodyClasses.contains('startup-booting'), !splashEl.hidden]); },
      initWelcome: async () => {
        events.push(['initWelcome', bodyClasses.contains('startup-booting'), !splashEl.hidden]);
        return {};
      },
      setHomeConfig() {}, maybeRestoreSession() {},
      enterWorkspaceView(...args) {
        events.push(['enterWorkspaceView', args.length, args[0] === undefined ? null : args[0],
          bodyClasses.contains('startup-booting')]);
      },
    }),
  };
  context.segments = segments;
  context.state = { current: 0, currentLine: 0 };

  const log = (name) => () => events.push([name]);
  const deps = {
    document: context.document, window: context, $: () => ({ textContent: '' }), $$: () => [],
    PERF_ON: false, perfAdd: () => {},
    state: context.state, esc: (value) => String(value), i18nText: (key, params, fallback) => fallback || key,
    toast() {}, toastError() {},
    initSplitter: log('initSplitter'),
    initSegmentScrollLoader: log('initSegmentScrollLoader'),
    initEditorActions: log('initEditorActions'),
    initDictionarySelection: log('initDictionarySelection'),
    loadWorkspaceSnapshot: async () => {
      events.push(['snapshot', bodyClasses.contains('startup-booting'), !splashEl.hidden]);
    },
    preloadRememberedRowForBoot: () => { events.push(['preload']); return null; },
    refreshTagProfile: async () => {
      events.push(['refreshTagProfile', bodyClasses.contains('startup-booting'), !splashEl.hidden]);
    },
    initWelcome: async () => {
      events.push(['initWelcome', bodyClasses.contains('startup-booting'), !splashEl.hidden]);
      return {};
    },
    setHomeConfig: log('setHomeConfig'), initOverlays: log('initOverlays'), initEngineEvents: log('initEngineEvents'),
    loadBuildInfo: log('loadBuildInfo'), initHomeBindings: log('initHomeBindings'),
    initHome: () => { events.push(['initHome', bodyClasses.contains('startup-booting'), !splashEl.hidden]); },
    scheduleEngineRefresh: log('scheduleEngineRefresh'), pollEngineForRealRows: log('pollEngineForRealRows'),
    maybeRestoreSession: log('maybeRestoreSession'),
    renderSegmentList: log('renderSegmentList'), renderContext: log('renderContext'),
    revealSegmentInList: log('revealSegmentInList'),
    renderEditor: (seg) => {
      events.push(['renderEditor', seg && seg.no, bodyClasses.contains('startup-booting'), !splashEl.hidden]);
    },
    renderQA: log('renderQA'), renderHits: log('renderHits'),
    resetHeaderPlaceholder: log('resetHeaderPlaceholder'), scheduleStatusSync: log('scheduleStatusSync'),
    getWorkspaceSource: () => 'engine-listRows', refreshPageMeta: log('refreshPageMeta'),
    restoreRememberedRow: async () => { events.push(['restore']); return false; },
    enterWorkspaceView: (...args) => {
      events.push(['enterWorkspaceView', args.length, args[0] === undefined ? null : args[0],
        bodyClasses.contains('startup-booting')]);
    },
    loadSegmentDetail: (index) => events.push(['loadSegmentDetail', index]),
  };
  const depsProxy = new Proxy(deps, {
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => { events.push(['unknownDep', String(property)]); };
    },
  });
  vm.createContext(context);
  vm.runInContext(bootSource, context);
  const boot = context.window.SerapiBootGlue.create(depsProxy);
  const indexOf = (name) => events.findIndex((event) => event[0] === name);
  return {
    boot, events, bodyClasses, splashClasses, styleProps, clock, timerBox, rafs, splashEl, indexOf,
    finishVeil() {
      const timer = timerBox.take((entry) => entry.ms === 650);
      assert.ok(timer, 'the veil minimum timer (650ms) is pending after boot');
      clock.now = 650;
      timer.fn();
      assert.ok(splashClasses.contains('is-leaving'), 'the veil starts its exit after the boot minimum');
      const rafEntry = rafs.entries().next().value;
      assert.ok(rafEntry, 'the boot veil exit queues its rAF reveal');
      rafs.delete(rafEntry[0]);
      rafEntry[1](650 + 820);
      assert.strictEqual(splashEl.hidden, true, 'the boot veil ends hidden after its reveal');
    },
  };
}

async function bootWorkspaceBehavior() {
  // No-document branch: the real home landing is initialized behind the veil
  // and only then is the veil finished; no workspace editor/render is entered.
  {
    const h = makeBootHarness([]);
    await h.boot.bootWorkspace();
    const snapshot = h.events.find((event) => event[0] === 'snapshot');
    assert.deepStrictEqual(snapshot, ['snapshot', true, true],
      'the startup veil is visible and startup-booting before the snapshot load');
    assert.deepStrictEqual(h.events.find((event) => event[0] === 'initWelcome'),
      ['initWelcome', true, true], 'the veil stays up while the config/home is initialized');
    assert.deepStrictEqual(h.events.find((event) => event[0] === 'initHome'),
      ['initHome', true, true], 'the real home landing initializes while the veil is still visible');
    assert.strictEqual(h.indexOf('initHomeBindings') < h.indexOf('initHome'), true,
      'home bindings are installed before initHome');
    assert.ok(h.bodyClasses.contains('startup-booting'),
      'the veil keeps startup-booting during the initial home landing until its minimum wait ends');
    assert.ok(h.timerBox.list().some((timer) => timer.ms === 650),
      'finishStartupVeil schedules the remaining 650ms minimum instead of exiting before home painted');
    assert.ok(h.indexOf('initHome') < h.indexOf('veilMinTimer'),
      'finishStartupVeil is called only after initHome ran the real home landing');
    assert.strictEqual(h.indexOf('renderEditor'), -1, 'the no-document branch never renders the workspace editor');
    assert.strictEqual(h.indexOf('enterWorkspaceView'), -1, 'the no-document branch never enters the workspace view');
    assert.ok(!h.events.some((event) => event[0] === 'unknownDep'),
      'every dependency touched by the boot sequence is provided: ' + JSON.stringify(h.events.filter((e) => e[0] === 'unknownDep')));
    h.finishVeil();
    const removeStartup = h.events.findIndex((event) => event[0] === 'body-remove' && event[1] === 'startup-booting');
    const leaving = h.events.findIndex((event) => event[0] === 'splash-add' && event[1] === 'is-leaving');
    assert.ok(removeStartup >= 0 && leaving > removeStartup,
      'finishStartupVeil releases startup-booting before adding the leaving class');
    assert.ok(h.indexOf('initHome') < removeStartup,
      'the veil finishes only after the home landing is initialized');
  }

  // Document branch: workspace is rendered and entered before the veil finishes;
  // boot calls enterWorkspaceView() with no animate option (instant path).
  {
    const h = makeBootHarness([{ no: 1, key: 'k1', status: 'edited' }]);
    await h.boot.bootWorkspace();
    assert.deepStrictEqual(h.events.find((event) => event[0] === 'renderEditor'),
      ['renderEditor', 1, true, true], 'the first editor render happens behind the visible startup veil');
    const entered = h.events.find((event) => event[0] === 'enterWorkspaceView');
    assert.deepStrictEqual(entered, ['enterWorkspaceView', 1, null, true],
      'boot enters the workspace with an undefined option (instant path, no animate) while the startup veil is still up');
    const removeBooting = h.events.findIndex((event) => event[0] === 'body-remove' && event[1] === 'workspace-booting');
    assert.ok(removeBooting > h.indexOf('enterWorkspaceView'),
      'workspace-booting is released only after entering the workspace');
    assert.ok(h.bodyClasses.contains('startup-booting'),
      'the startup veil is still up while the workspace waits out the boot minimum');
    assert.ok(h.timerBox.list().some((timer) => timer.ms === 650),
      'finishStartupVeil schedules the remaining 650ms minimum after workspace entry');
    assert.ok(h.indexOf('enterWorkspaceView') < h.indexOf('veilMinTimer'),
      'finishStartupVeil is called only after enterWorkspaceView ran');
    assert.strictEqual(h.indexOf('renderEditor') < h.indexOf('enterWorkspaceView'), true,
      'the workspace editor is rendered before entering the workspace view');
    assert.ok(h.indexOf('renderHits') < h.indexOf('enterWorkspaceView'), true,
      'the hit pane renders before entering the workspace');
    assert.ok(!h.events.some((event) => event[0] === 'unknownDep'),
      'every dependency touched by the document boot is provided: ' + JSON.stringify(h.events.filter((e) => e[0] === 'unknownDep')));
    h.finishVeil();
    const removeStartup = h.events.findIndex((event) => event[0] === 'body-remove' && event[1] === 'startup-booting');
    const leaving = h.events.findIndex((event) => event[0] === 'splash-add' && event[1] === 'is-leaving');
    assert.strictEqual(removeBooting < removeStartup, true,
      'boot removes workspace-booting before finishing the startup veil');
    assert.ok(leaving > removeStartup && h.indexOf('enterWorkspaceView') < removeStartup,
      'the veil finishes (leaving) only after entering the already-rendered workspace');
  }
  console.log('BOOT_WORKSPACE_ORDER_TEST: PASS');
}

(async () => {
  veilLifecycleBehavior();
  themeToneBehavior();
  railIndicatorBehavior();
  snapshotHandoffBehavior();
  await bootWorkspaceBehavior();
  console.log('STARTUP_MOTION_BEHAVIOR_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exit(1); });
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_startup_motion_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("STARTUP_MOTION_TEST: node not found; cannot run the startup behavior harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "startup_motion_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS)],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "STARTUP_MOTION_BEHAVIOR_TEST: PASS" in proc.stdout else 1


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def test_startup_veil_is_real_markup_not_a_late_shell():
    # E376 structural/visual contract (§4.1(6)): the brand veil is real markup
    # that precedes the app shell, is visible before JS runs and exposes status
    # semantics plus the brand mark and default tone. Tone lifecycle is executed
    # in themeToneBehavior above; copy/colors are visual evidence in SMOKE E376.
    html = read("electron/workspace/index.html")
    assert html.count('id="startupSplash"') == 1, "exactly one startup veil"
    assert html.index('id="startupSplash"') < html.index('<div class="app">'), (
        "veil must precede the app shell so first paint is branded, not an empty shell"
    )
    veil = html[html.index('id="startupSplash"') - 80: html.index('id="startupSplash"') + 900]
    assert 'data-tone="light"' in veil, "default first-paint tone is the paper veil"
    assert " hidden" not in veil.split(">")[0], "veil is visible before JS runs"
    assert 'role="status"' in veil and "aria-live" in veil
    assert 'src="icon-a.svg"' in veil, "the veil carries the brand mark image"
    assert 'id="railTabIndicator"' in html, "rail tabs own one sliding indicator"


def test_startup_and_short_motion_css_contract():
    # E376 structural/visual motion contract (§4.1(6)): veil/settle selectors
    # and keyframes exist, the startup section carries its reduced-motion gate,
    # motion uses only opacity/transform (no layout width or blur animation;
    # MOTION.md), and the rail indicator slides via a transform transition.
    # Lifecycle/timings, tones and indicator behavior run in NODE_SCRIPT above;
    # exact durations/px offsets/blur values are visual evidence in SMOKE E376.
    css = read("electron/workspace/styles.css")
    chrome_css = read("electron/workspace/chrome-layout.css")
    for needle in (
        "/* module: startup-veil",
        '.startup-veil[data-tone="dark"]',
        ".startup-veil.is-leaving",
        "mask-image: radial-gradient(",
        ".startup-booting .home-screen",
        ".home-screen.is-leaving",
        "body.view-entering-workspace .workspace",
        "@keyframes workspace-settle",
        ".startup-veil.is-fading",
    ):
        assert needle in css, f"styles.css missing startup/motion contract: {needle}"
    home_leave = re.search(r"\.home-screen\.is-leaving\s*\{([^}]*)\}", css)
    assert home_leave and "opacity: 0" in home_leave.group(1) and "transform: translateY(" in home_leave.group(1), (
        "home exit must actually fade and translate, not merely hide"
    )
    settle = re.search(
        r"@keyframes workspace-settle\s*\{\s*from\s*\{([^}]*)\}\s*to\s*\{([^}]*)\}\s*\}", css, re.S)
    assert settle and "opacity: 0" in settle.group(1) and "transform: translateY(" in settle.group(1), (
        "workspace settle starts from a faded, translated state"
    )
    assert "filter" not in home_leave.group(1) and "filter" not in settle.group(0), (
        "home/workspace settle animates only opacity/transform, never a blur filter (MOTION.md)"
    )
    assert "prefers-reduced-motion: reduce" in css.split("/* module: startup-veil")[1], (
        "startup/motion section carries its reduced-motion fallback"
    )
    assert not re.search(r"transition:\s*width", css) and not re.search(r"transition:\s*width", chrome_css), (
        "E376 motion must not animate layout width"
    )
    indicator = re.search(r"\.rail-tab-indicator\s*\{([^}]*)\}", chrome_css)
    assert indicator and "transform" in indicator.group(1) and "var(--ease-out)" in indicator.group(1), (
        "rail indicator slides via a transform transition, not layout"
    )
    pane = re.search(r"\.rail-section:not\(\[hidden\]\)\s*\{([^}]*)\}", chrome_css)
    assert pane and "rail-pane-in" in pane.group(1) and "var(--ease-out)" in pane.group(1), (
        "incoming rail pane uses the rail-pane-in entrance"
    )
    pane_in = re.search(
        r"@keyframes rail-pane-in\s*\{\s*from\s*\{([^}]*)\}\s*to\s*\{([^}]*)\}\s*\}", chrome_css, re.S)
    assert pane_in and "opacity" in pane_in.group(1) and "translateY(" in pane_in.group(1), (
        "rail pane entrance fades and translates in (exact px/duration are visual, SMOKE E376)"
    )


def test_docs_cover_e376_and_motion_exception():
    # Docs closure with stable anchors only (E376 item, mask-image exception,
    # indicator id, guard/ledger entries). Exact timings and Chinese copy are
    # design/visual content and are not pinned as static strings.
    motion = read("docs/design/MOTION.md")
    for anchor in ("mask-image", "E376", "scaleX"):
        assert anchor in motion, f"MOTION.md missing E376 contract: {anchor}"
    chrome_doc = read("docs/design/WORKSPACE_CHROME.md")
    assert "rail-tab-indicator" in chrome_doc and "E376" in chrome_doc
    smoke = read("docs/SMOKE.md")
    assert "E376" in smoke, "SMOKE.md must carry the startup/motion smoke item"
    bugs = read("docs/BUGS.md")
    assert "E376" in bugs
    guard = read("docs/FEATURE_GUARD_INDEX.md")
    assert "E376" in guard and "test_startup_motion.py" in guard
    unreleased = read("docs/UNRELEASED.md")
    assert "E376" in unreleased


def test_startup_motion_behavior():
    # Lifecycle/timings, theme-tone cache, rail indicator resize/observer,
    # snapshot handoff animation and the real bootWorkspace branches are all
    # exercised in NODE_SCRIPT against the real owner modules.
    code = run_startup_motion_behavior()
    assert code == 0, f"startup motion behavior harness failed (exit {code})"


def main():
    test_startup_veil_is_real_markup_not_a_late_shell()
    test_startup_and_short_motion_css_contract()
    test_startup_motion_behavior()
    test_docs_cover_e376_and_motion_exception()
    print("STARTUP_MOTION_TEST: PASS")
    return 0


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    sys.exit(main())
