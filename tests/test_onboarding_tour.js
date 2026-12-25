// Onboarding tour extraction: steps/mode mapping and safe no-DOM boot.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = {
  window: {}, console, setTimeout, clearTimeout,
  JSON, Array, String, Object, Number, Math, RegExp,
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'onboarding-tour.js'), 'utf8'), context);

const stored = {};
const api = context.window.SerapiOnboardingTour.create({
  document: { querySelector: () => null },
  window: { innerWidth: 1200, innerHeight: 800, addEventListener() {} },
  storage: {
    getItem: (key) => (key in stored ? stored[key] : null),
    setItem: (key, value) => { stored[key] = String(value); },
  },
  getSegments: () => [{ no: 1 }],
  toast: () => {},
});

assert.strictEqual(api.steps().length, 14, 'detailed tour keeps 14 steps');
assert.strictEqual(api.mode(), 'detailed', 'detailed is the default');
assert.strictEqual(api.simpleIndexForChapter({ chapter: '01 · test' }), 0);
assert.strictEqual(api.simpleIndexForChapter({ chapter: '03 · test' }), 1);
assert.strictEqual(api.simpleIndexForChapter({ chapter: '05 · test' }), 2);
assert.strictEqual(api.simpleIndexForChapter({ chapter: '06 · test' }), 3);
assert.deepStrictEqual([0, 1, 2, 3].map(api.detailedIndexForSimple), [2, 6, 10, 13]);
api.switchMode();
assert.strictEqual(api.mode(), 'simple');
assert.strictEqual(api.steps().length, 4, 'simple tour keeps 4 steps');
assert.strictEqual(stored['serapi:onboardingTourMode'], 'simple');
api.init();
api.maybeShow();

// Full DOM/event behavior: Escape closes, arrows move back/forward, replay
// returns from settings, and the switch button toggles detailed/simple modes.
{
  const listeners = {};
  const made = new Map();
  const makeEl = (selector) => ({
    hidden: selector === '#tourLayer' || selector === '#settings',
    textContent: '', innerHTML: '', style: {},
    offsetWidth: 398, offsetHeight: 190,
    classList: {
      _set: new Set(),
      add(name) { this._set.add(name); },
      remove(name) { this._set.delete(name); },
      toggle(name, force) {
        if (force === undefined) {
          if (this._set.has(name)) this._set.delete(name); else this._set.add(name);
        } else if (force) this._set.add(name); else this._set.delete(name);
      },
      contains(name) { return this._set.has(name); },
    },
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    getBoundingClientRect: () => ({ left: 10, top: 10, width: 100, height: 40 }),
  });
  const getEl = (selector) => {
    if (!made.has(selector)) made.set(selector, makeEl(selector));
    return made.get(selector);
  };
  const fakeDocument = {
    querySelector(selector) {
      if (selector === '#welcome') return { hidden: true };
      return getEl(selector);
    },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
  };
  const fakeWindow = {
    innerWidth: 1200, innerHeight: 800,
    addEventListener() {},
  };
  const fakeStore = {};
  const tour = context.window.SerapiOnboardingTour.create({
    document: fakeDocument, window: fakeWindow,
    storage: {
      getItem: (key) => (key in fakeStore ? fakeStore[key] : null),
      setItem: (key, value) => { fakeStore[key] = String(value); },
    },
    getSegments: () => [{ no: 1 }],
    toast: () => {},
  });
  const key = (name) => (listeners.keydown || []).forEach((fn) => fn({ key: name, preventDefault() {} }));
  tour.init();
  tour.start(true);
  assert.strictEqual(getEl('#tourLayer').hidden, false, 'tour start opens the layer');
  assert.ok(getEl('#tourHole').style.width && getEl('#tourHole').style.left,
    'starting the tour positions the spotlight hole');
  assert.strictEqual(getEl('#tourStep').textContent, '1 / 14');
  key('ArrowRight');
  assert.strictEqual(tour.index(), 1, 'ArrowRight advances the tour');
  assert.strictEqual(getEl('#tourStep').textContent, '2 / 14');
  key('ArrowLeft');
  assert.strictEqual(tour.index(), 0, 'ArrowLeft goes back');
  key('Escape');
  assert.strictEqual(getEl('#tourLayer').hidden, true, 'Escape closes the tour');
  assert.strictEqual(fakeStore['serapi:onboardingTourSeen'], '1', 'closing marks the tour seen');
  getEl('#settings').hidden = false;
  getEl('#replayTour').listeners.click();
  assert.strictEqual(getEl('#settings').hidden, true, 'replay hides the settings panel');
  assert.strictEqual(getEl('#tourLayer').hidden, false, 'replay returns to the workspace tour');
  assert.strictEqual(tour.index(), 0, 'replay restarts at the first step');
  getEl('#tourSwitch').listeners.click({ stopPropagation() {} });
  assert.strictEqual(tour.mode(), 'simple');
  assert.strictEqual(getEl('#tourStep').textContent, '1 / 4');
  assert.ok(getEl('#tourMode').textContent.includes('简洁版'));
  getEl('#tourSwitch').listeners.click({ stopPropagation() {} });
  assert.strictEqual(tour.mode(), 'detailed');
  assert.ok(getEl('#tourStep').textContent.endsWith('/ 14'));
}
console.log('ONBOARDING_TOUR_TEST: PASS');
