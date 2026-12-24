// Workspace chrome: rail tabs and three-pane resize behavior.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

class FakeClassList {
  constructor() { this.set = new Set(); }
  add(name) { this.set.add(name); }
  remove(name) { this.set.delete(name); }
  toggle(name, force) {
    const on = force === undefined ? !this.set.has(name) : !!force;
    if (on) this.set.add(name); else this.set.delete(name);
    return on;
  }
  contains(name) { return this.set.has(name); }
}

class FakeElement {
  constructor(id) {
    this.id = id || "";
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
    this.tabIndex = 0;
    this.textContent = "0";
    this.classList = new FakeClassList();
    this.style = {
      props: {},
      setProperty: (name, value) => { this.style.props[name] = value; },
      getPropertyValue: (name) => this.style.props[name] || "",
    };
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  }
  fire(type, event) {
    const evt = event || {};
    if (!evt.preventDefault) evt.preventDefault = () => {};
    for (const fn of (this.listeners[type] || []).slice()) fn(evt);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  focus() { this.focused = true; }
  setPointerCapture() {}
  releasePointerCapture() {}
  querySelectorAll(selector) {
    if (selector === "[data-rail-tab][role='tab']") return this._tabs || [];
    return [];
  }
}

const ids = {};
const byId = (id) => (ids[id] ||= new FakeElement(id));
const rail = byId("rail");
rail.dataset.railTab = "reference";
const refTab = byId("railTabReference");
const qaTab = byId("railTabQa");
refTab.dataset.railTab = "reference";
qaTab.dataset.railTab = "qa";
refTab.setAttribute("role", "tab");
qaTab.setAttribute("role", "tab");
rail._tabs = [refTab, qaTab];
const referencePane = byId("referencePane");
const qaPane = byId("qaPane");
qaPane.hidden = true;
const qaCount = byId("qaCount");
const indicator = byId("railTabIndicator");
refTab.offsetLeft = 0;
refTab.offsetWidth = 28;
qaTab.offsetLeft = 45;
qaTab.offsetWidth = 57;
const workspace = byId("workspace");
workspace.clientWidth = 1872;
const leftHandle = byId("leftResizer");
const rightHandle = byId("rightResizer");

const storage = new Map();
const context = {
  console, JSON, Number, String, Math, Object, Array, Set, Map,
  innerWidth: 1920,
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
  },
  addEventListener() {},
  requestAnimationFrame: (fn) => { fn(); return 1; },
  document: {
    readyState: "complete",
    body: new FakeElement("body"),
    getElementById: byId,
    querySelector: (selector) => selector === ".workspace" ? workspace : null,
    addEventListener() {},
  },
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "electron", "workspace", "chrome-layout.js"), "utf8"), context);

assert(context.SerapiChromeLayout, "layout module exposes its handle");
assert.strictEqual(rail.dataset.railTab, "reference");
assert.strictEqual(referencePane.hidden, false);
assert.strictEqual(qaPane.hidden, true);
assert.strictEqual(indicator.style.transform, "translateX(0px) scaleX(28)", "initial indicator matches the reference tab");

qaTab.fire("click");
assert.strictEqual(rail.dataset.railTab, "qa");
assert.strictEqual(qaPane.hidden, false);
assert.strictEqual(referencePane.hidden, true);
assert.strictEqual(qaTab.attributes["aria-selected"], "true");
assert.strictEqual(refTab.attributes["aria-selected"], "false");
assert.strictEqual(indicator.style.transform, "translateX(45px) scaleX(57)", "indicator slides and scales to the QA tab (no width animation)");
qaTab.focus();
qaTab.fire("keydown", { key: "ArrowLeft" });
assert.strictEqual(rail.dataset.railTab, "reference");
assert.strictEqual(qaPane.hidden, true);
assert.strictEqual(indicator.style.transform, "translateX(0px) scaleX(28)", "keyboard tab switch also moves the indicator");

qaCount.textContent = "2";
context.SerapiChromeLayout.tabs.select("reference", false);
// No MutationObserver in this harness; direct render call can still use aria-label on next sync.

assert.strictEqual(workspace.style.props["--pane-left"], "306px");
assert.strictEqual(workspace.style.props["--pane-right"], "424px");

leftHandle.fire("pointerdown", { button: 0, pointerType: "mouse", pointerId: 1, clientX: 300 });
leftHandle.fire("pointermove", { pointerId: 1, clientX: 340 });
assert.strictEqual(context.SerapiChromeLayout.resizers.get().left, 346);
leftHandle.fire("pointerup", { pointerId: 1 });
assert.strictEqual(JSON.parse(storage.get("serapi:paneWidths:v1")).left, 346);

rightHandle.fire("pointerdown", { button: 0, pointerType: "mouse", pointerId: 2, clientX: 1000 });
rightHandle.fire("pointermove", { pointerId: 2, clientX: 960 });
assert.strictEqual(context.SerapiChromeLayout.resizers.get().right, 464);
rightHandle.fire("pointerup", { pointerId: 2 });

const beforeKey = context.SerapiChromeLayout.resizers.get().left;
leftHandle.fire("keydown", { key: "ArrowLeft" });
assert.strictEqual(context.SerapiChromeLayout.resizers.get().left, beforeKey - 16);

rightHandle.fire("dblclick");
assert.strictEqual(context.SerapiChromeLayout.resizers.get().right, 424);

context.innerWidth = 1100;
workspace.clientWidth = 1072;
context.SerapiChromeLayout.resizers.reset();
context.innerWidth = 1100;
const atMin = context.SerapiChromeLayout.resizers.get();
assert(atMin.left + atMin.right <= 1072 - 20 - 440, "center keeps readable minimum width");
assert(atMin.left >= 220 && atMin.right >= 330, "minimum pane widths are respected");

// Reset on wide screens returns canonical defaults.
context.innerWidth = 1920;
workspace.clientWidth = 1872;
context.SerapiChromeLayout.resizers.reset();
const reset = context.SerapiChromeLayout.resizers.get();
assert.strictEqual(reset.left, 306);
assert.strictEqual(reset.right, 424);

console.log("CHROME_LAYOUT_TEST: PASS");
