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
console.log('ONBOARDING_TOUR_TEST: PASS');
