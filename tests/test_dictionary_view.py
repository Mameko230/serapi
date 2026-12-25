# -*- coding: utf-8 -*-
"""Full dictionary overlay contract: states, all entries, neutral sources, glass sync.

View internals (multi-entry rendering, sense counts, loading/empty/error states,
retry/candidate clicks) are behavior-tested in NODE_SCRIPT below: the real
dictionary-view.js runs in a node VM against a fake DOM and a fake sidecar.
The static section keeps only B markup/wiring, structural neutral-source/glass/
font tokens (GUARD_STANDARD §4.1.6), and the real-sidecar no-truncation
behavior at the end. Exact source-hue hex colors and blur radii are visual
evidence in SMOKE E372 and are not pinned.
"""
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT / "electron" / "workspace"
HTML = (WORKSPACE / "index.html").read_text(encoding="utf-8")
CSS = (WORKSPACE / "styles.css").read_text(encoding="utf-8")
VIEW = (WORKSPACE / "dictionary-view.js").read_text(encoding="utf-8")
APP = (WORKSPACE / "app.js").read_text(encoding="utf-8")
FILTER = (WORKSPACE / "filter-glue.js").read_text(encoding="utf-8")

NODE_SCRIPT = r"""
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync(process.argv[2], 'utf8');
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async (times = 4) => { for (let i = 0; i < times; i += 1) await tick(); };

function makeElement(id, tag = 'div') {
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
      const ev = Object.assign({ type, target: el, isComposing: false, preventDefault() {} }, event || {});
      for (const handler of (listeners.get(type) || []).slice()) handler(ev);
    },
    setAttribute(name, value) { attrs.set(name, String(value)); },
    getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
    hasAttribute(name) { return attrs.has(name); },
    removeAttribute(name) { attrs.delete(name); },
    closest() { return null; },
    contains(other) { return other === el; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    focus(opts) { el.focusCalls.push(opts || null); },
    setSelectionRange(start, end) { el.selectionRange = [start, end]; },
  };
  return el;
}

function makeHarness(respond) {
  const docListeners = new Map();
  const elements = {};
  for (const id of ['dictOverlay', 'dictModal', 'dictEntries', 'dictvReadingRow', 'dictvReading',
    'dictvForms', 'dictReading', 'dictTitle', 'dictSourceLabel', 'dictSourceNav', 'dictCount', 'dictSummary',
    'dictMeaning', 'dictClose', 'dictSearchForm', 'dictSearchInput', 'dictSearchSubmit',
    'dictTerm', 'dictSection', 'openDict']) {
    elements[id] = makeElement(id);
  }
  elements.dictOverlay.hidden = true;
  elements.dictvReadingRow.hidden = true;
  const app = makeElement('app');
  const body = makeElement('body', 'body');
  const document = {
    body, activeElement: body,
    getElementById: (id) => elements[id] || null,
    querySelector(selector) {
      if (selector === '.app') return app;
      if (selector === '#dictSection .dict-source') return makeElement('dictSource');
      if (selector && selector.startsWith('#') && elements[selector.slice(1)]) return elements[selector.slice(1)];
      return null;
    },
    querySelectorAll: () => [],
    addEventListener(type, handler) {
      const list = docListeners.get(type) || [];
      list.push(handler);
      docListeners.set(type, list);
    },
    removeEventListener() {},
  };
  const window = {
    getSelection: () => ({ isCollapsed: true, text: '', anchorNode: null, toString: () => '' }),
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (callback) => { callback(); return 1; },
  };
  const calls = [];
  const host = {
    sidecar: {
      call: async (name, params) => {
        calls.push([name, JSON.parse(JSON.stringify(params || {}))]);
        return respond(params.word, calls.length);
      },
    },
  };
  const sandbox = {
    window, document, console, Promise, setTimeout, clearTimeout, setImmediate,
    Array, Object, String, Number, Map, Set, Date, JSON,
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const api = sandbox.window.SerapiDictionaryView.create({
    document, window,
    toast: () => {}, getUiConfig: () => ({ show_dict_card: true }),
    getHost: () => host, currentLookupWord: () => '', localPersonalLookup: () => null,
    rememberAssetQuery: () => {},
  });
  return { api, elements, calls, document };
}

(async () => {
  // 1) Loading state then the real multi-entry/multi-source render: every entry
  // and every source reaches the DOM, with counts/senses mapped from parsed data.
  {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const entry1 = '掛ける / 懸ける\nかける\n【他动】\n1. 挂\n2. 打电话\n…还有 1 个义项';
    const entry2 = '掛ける\n1. 悬挂';
    const entry3 = '掛ける\n1. 另一释义';
    const h = makeHarness(async (word, callIndex) => {
      if (callIndex === 1) await gate;
      return {
        ok: true,
        result: {
          ok: true, word,
          hits: [
            { name: 'Tomoshi 日中词典 · CC BY-SA 4.0', entries: [entry1, entry2] },
            { name: '另一部词典', entries: [entry3] },
          ],
        },
      };
    });
    const pending = h.api.openForWord('かける');
    await Promise.resolve();
    const loading = h.elements.dictEntries.innerHTML;
    assert.ok(loading.includes('dictv-loading') && loading.includes('dictv-spinner'),
      'opening the full dictionary renders the loading state immediately');
    assert.ok(loading.includes('role="status"'), 'the loading state is announced');
    assert.strictEqual(h.elements.dictEntries.getAttribute('aria-busy'), 'true',
      'entries are aria-busy while the lookup is in flight');
    assert.strictEqual(h.elements.dictSearchInput.value, 'かける',
      'the search box is prefilled with the requested word');
    release();
    await pending;
    await settle(2);
    const html = h.elements.dictEntries.innerHTML;
    assert.strictEqual(h.elements.dictOverlay.hidden, false, 'the overlay is open after the lookup');
    assert.strictEqual(h.elements.dictEntries.getAttribute('aria-busy'), 'false',
      'aria-busy is cleared when the result renders');
    assert.strictEqual((html.match(/class="dictv-source-group"/g) || []).length, 2,
      'every matching source is rendered (never first-only)');
    assert.strictEqual((html.match(/class="dictv-entry"/g) || []).length, 3,
      'every entry of every source is rendered');
    assert.ok(html.includes('Tomoshi 日中词典') && html.includes('CC BY-SA 4.0'),
      'source name and license are rendered as text identity');
    assert.ok(html.includes('另一部词典'), 'the second source is rendered');
    assert.ok(html.includes('dictv-source-count') && html.includes('2 条词条'),
      'a multi-entry source shows its entry count');
    assert.ok(html.includes('2 个义项'), 'each entry shows its real sense count (notes excluded)');
    assert.ok(html.includes('dictv-sense-list'), 'the sense list container is rendered');
    assert.ok(html.includes('data-dict-long') && html.includes('data-dict-toggle'),
      'long entries carry the expandable control');
    assert.ok(html.includes('data-dict-entry'), 'entries carry the measurement hook');
    assert.strictEqual(h.elements.dictTitle.textContent, 'かける', 'the header shows the looked-up word');
    assert.strictEqual(h.elements.dictCount.textContent, '2', 'the header counts every source');
    assert.ok(h.elements.dictSummary.textContent.includes('2 个词库命中')
      && h.elements.dictSummary.textContent.includes('共 3 条词条'),
    'the summary counts sources and all entries: ' + h.elements.dictSummary.textContent);
    assert.ok(html.includes('…还有 1 个义项'), 'note items from the parser stay in the render');
  }

  // 2) Error state + retry click repeats the current word through openForWord.
  {
    let count = 0;
    const h = makeHarness(async (word) => {
      count += 1;
      if (count === 1) return { ok: true, result: { ok: false, error: 'synthetic dictionary down' } };
      return { ok: true, result: { ok: true, word, hits: [{ name: '本地词典', entries: ['捨てる\n1. 丢弃'] }] } };
    });
    await h.api.openForWord('捨てる');
    await settle(2);
    const errorHtml = h.elements.dictEntries.innerHTML;
    assert.ok(errorHtml.includes('dictv-state-error') && errorHtml.includes('data-dict-retry'),
      'an error renders the error state with a retry control');
    assert.strictEqual(h.elements.dictEntries.getAttribute('aria-busy'), 'false',
      'the error state clears aria-busy');
    assert.strictEqual(h.elements.dictCount.textContent, '—');
    assert.strictEqual(h.elements.dictSummary.textContent, '查询失败');
    const retryTarget = {
      closest() { return retryTarget; },
      hasAttribute(name) { return name === 'data-dict-retry'; },
      getAttribute() { return ''; },
    };
    h.elements.dictEntries.fire('click', { target: retryTarget });
    await settle(4);
    assert.deepStrictEqual(h.calls.map((call) => call[1].word), ['捨てる', '捨てる'],
      'clicking retry repeats the current word through openForWord');
    assert.ok(h.calls.every((call) => call[0] === 'dictionary.query'),
      'the retry uses the same dictionary.query path');
    assert.ok(h.elements.dictEntries.innerHTML.includes('丢弃'),
      'a successful retry renders the entry in place');
    assert.strictEqual(h.elements.dictEntries.getAttribute('aria-busy'), 'false');
  }

  // 3) Empty state + candidate click opens that candidate and keeps search in sync.
  {
    let count = 0;
    const h = makeHarness(async (word) => {
      count += 1;
      if (count === 1) {
        return { ok: true, result: { ok: true, word, hits: [], candidates: ['候補', '掛ける'] } };
      }
      return { ok: true, result: { ok: true, word, hits: [{ name: '本地词典', entries: ['候補\n1. 候选'] }] } };
    });
    await h.api.openForWord('かけ');
    await settle(2);
    const emptyHtml = h.elements.dictEntries.innerHTML;
    assert.ok(emptyHtml.includes('dictv-state-empty'), 'no hits renders the empty state');
    assert.ok(emptyHtml.includes('data-dict-candidate="候補"'), 'candidates are rendered as clickable controls');
    assert.strictEqual(h.elements.dictCount.textContent, '0');
    assert.strictEqual(h.elements.dictSummary.textContent, '未找到词条');
    const candidateTarget = {
      closest() { return candidateTarget; },
      hasAttribute(name) { return name === 'data-dict-candidate'; },
      getAttribute() { return '候補'; },
    };
    h.elements.dictEntries.fire('click', { target: candidateTarget });
    await settle(4);
    assert.deepStrictEqual(h.calls.map((call) => call[1].word), ['かけ', '候補'],
      'clicking a candidate opens that candidate word');
    assert.strictEqual(h.elements.dictSearchInput.value, '候補',
      'the search box follows the candidate word');
    assert.ok(h.elements.dictEntries.innerHTML.includes('候选'),
      'the candidate result renders through the same result path');
  }

  console.log('DICTIONARY_VIEW_BEHAVIOR_TEST: PASS');
})().catch((error) => { console.error(error.stack || error); process.exit(1); });
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_dictionary_view_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("DICTIONARY_VIEW_CONTRACT: node not found; cannot run the view behavior harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "dictionary_view_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WORKSPACE / "dictionary-view.js")],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "DICTIONARY_VIEW_BEHAVIOR_TEST: PASS" in proc.stdout else 1


def main():
    # B markup contract: overlay chrome and dynamic targets consumed by the
    # NODE_SCRIPT behavior harness / dictionary-view.js.
    for token in ("dictOverlay", "dictModal", "dictTitle", "dictvReadingRow", "dictSourceNav",
                  "dictEntries", "dictClose", "dictSummary", "dictSearchForm", "dictSearchInput"):
        assert token in HTML, f"missing full-dictionary target: {token}"
    assert 'id="dictOverlay" hidden' in HTML, "full dictionary is a closed overlay by default"
    assert HTML.count('id="dictReading"') == 1, "right-rail reading id must be unique"
    assert HTML.count('id="dictvReading"') == 1, "overlay reading id must be unique"
    assert HTML.count('id="dictvForms"') == 1, "overlay forms id must be unique"
    assert HTML.count('id="dictvReadingRow"') == 1, "overlay reading row id must be unique"
    assert 'role="dialog"' in HTML and 'aria-modal="true"' in HTML

    # Wiring only (B): "查看全部" forwards the click to the dictionary-view owner
    # (openFromCard behavior is covered by tests/test_dictionary_view.js; the
    # search box sync for openForWord and retry/candidate clicks by NODE_SCRIPT).
    assert "function openDictionaryAll(" in APP and "dictionaryViewController.openFromCard()" in APP
    assert "dictionaryViewController = window.SerapiDictionaryView.create({" in APP
    assert "openDictionaryAll" in FILTER
    assert '$("#openDict").addEventListener("click", () => openDictionaryAll());' in FILTER
    assert '$("#openDict").addEventListener("click", () => lookupCurrentWord());' not in FILTER

    # Behavior: view internals — multi-entry/all-source render, sense counts,
    # loading/empty/error/retry/candidate states and the query path — are driven
    # through the real dictionary-view.js in NODE_SCRIPT above.
    # The reduced-motion CSS gate is a structural visual fact (§4.1.6).
    assert "prefers-reduced-motion" in CSS, "dictionary long-entry motion must respect reduced motion"

    # No source numbering / no per-source hue: source identity is text (name +
    # license), asserted by the NODE_SCRIPT render above. The absent numbering
    # classes and hue tokens are stable removed-feature negatives; the old
    # per-source hex colors are visual and checked by SMOKE E372, not pinned.
    for token in ("nav-order", "source-order", "dictv-source-order"):
        assert token not in VIEW and token not in CSS, f"source numbering must stay removed: {token}"
    dict_section = CSS[CSS.index("/* module: dictionary-view"):]
    for token in ("--amber", ".jade", ".amber"):
        assert token not in dict_section, f"dictionary sources must not bind a hue: {token}"
    for token in (".dictv-entry-badges", ".dictv-status-pill", ".dictv-status-pill.is-verified",
                  ".dictv-edit-btn", ".dictv-entry-example"):
        assert token in dict_section, f"personal dictionary entry visual token missing: {token}"
    assert "id=\"dictPersonalFirst\"" in HTML, "dictionary personal-first setting control must exist"
    assert "id=\"dictSectionNote\"" in HTML, "dictionary card personal-priority note target must exist"
    assert re.search(r"#assetCaptureOverlay\s*\{\s*z-index:\s*8[2-9]", CSS), \
        "the reused personal-entry capture dialog must stack above the full dictionary overlay"

    # Structural visual contract (§4.1.6): dictionary glass follows the main
    # workspace modes (custom background, dark, edge-only, perf-lite) and reuses
    # the panel opacity tokens with a backdrop filter. Exact blur radii are
    # visual evidence in SMOKE E372 and are not pinned.
    for selector in (
        "body.has-window-bg #dictOverlay .dictv-modal",
        "body.dark.has-window-bg #dictOverlay .dictv-modal",
        "body.bg-edge-only #dictOverlay .dictv-modal",
        "body.perf-lite.has-window-bg #dictOverlay .dictv-modal",
        "body.dark #dictOverlay .dictv-modal",
    ):
        assert selector in dict_section, f"dictionary glass is not synced with workspace modes: {selector}"
    assert "backdrop-filter:" in dict_section, "dictionary modal keeps its glass backdrop"
    for token in ("--panel-alpha", "var(--panel-soft)", "var(--panel-dim)"):
        assert token in dict_section, f"dictionary glass is not synced with workspace panel tokens: {token}"
    # Font token presence (not a hardcoded family): the dict headword typography
    # goes through --font-dict-head; visual rendering is covered by SMOKE E372.
    assert "--font-dict-head" in CSS
    assert CSS.count("var(--font-dict-head)") >= 2

    # The sidecar must return every entry and every source for the full view.
    spec = importlib.util.spec_from_file_location("serapi_sidecar_dictv", ROOT / "electron" / "sidecar.py")
    sidecar_module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(sidecar_module)
    class FakeService:
        def query(self, word, max_candidates=3):
            return {
                "word": word,
                "candidates": ["かける"],
                "hits": [
                    {"name": "Tomoshi 日中词典 · CC BY-SA 4.0",
                     "entries": ["e%d" % i for i in range(5)]},
                    {"name": "另一部词典", "entries": ["x1", "x2"]},
                    {"name": "第三部词典", "entries": ["y1"]},
                    {"name": "第四部词典", "entries": ["z1"]},
                ],
            }
    original = sidecar_module._dictionary_service
    sidecar_module._dictionary_service = lambda: FakeService()
    try:
        reply = sidecar_module._dictionary_query({"word": "かける"})
    finally:
        sidecar_module._dictionary_service = original
    assert reply["ok"] is True
    assert len(reply["hits"]) == 4, "all matching dictionaries must reach the full view"
    assert len(reply["hits"][0]["entries"]) == 5, "all entries of かける must reach the full view"
    assert reply["hits"][1]["entries"] == ["x1", "x2"]

    # Behavior: view internals/query path through the real dictionary-view.js.
    code = run_dictionary_view_behavior()
    assert code == 0, f"dictionary view behavior harness failed (exit {code})"
    print("DICTIONARY_VIEW_CONTRACT: PASS")


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    main()
