# -*- coding: utf-8 -*-
"""E281: 编辑器滚动/光标视口稳定（离线；行为已迁移，本文件只留真接线）。

现象（真机复现）：
1. 编辑多行段时滚动条不跟随当前编辑行（Enter 建行后新行在视口外也不滚）。
2. 单纯删字视图向上蹿；长段靠后行退格，滚动条逐按上爬直到编辑行顶在视口顶。
3. 程序聚焦导致滚动条乱切。

根因：目标行在 .b-target-editor 覆盖层里，不在 .code-row 内，
closest('.code-row') 恒为 null，revealCodeRow 是死代码；editor-insert
三处 focus() 无 preventScroll；#codePane 未禁用原生 scroll anchoring；
同段重渲染替换 innerHTML 会把 scrollTop 归零。

行为守卫（真实模块，离线）：
- tests/test_editor_insert.js：insertText / insertHtml / insertLineBreak 都以
  `{preventScroll: true}` 聚焦编辑宿主（IME 阻断的插入不聚焦、不滚动）。
- tests/test_editor_render_guard.js：同段重渲染替换 innerHTML（原生 scrollTop 归零）
  后恢复原 scrollTop；切到别的段不继承旧偏移；app 的 revealCodeRow /
  stabilizeCaretViewport：行仍在视口内时恢复编辑前 scrollTop，离开视口才最小
  reveal，已脱离 DOM 的行不排队、不滚动。
- tests/test_editor_input.js：每次真实编辑恰好调用一次 stabilizeCaretViewport(lineEl)；
  锁定/IME 输入不调用。
- tests/test_target_caret.js：target-caret place() 在无 .code-row 祖先时回退 reveal
  .b-target-line；app.focusTargetLine() 同样回退 reveal 行元素，且聚焦带 preventScroll。
- 本文件下方 NODE_SCRIPT：真实 f9-insert.js 在无 .code-row 祖先时（覆盖层布局）
  reveal 必须回退收到目标元素本身；有 .code-row 祖先时 reveal 仍收到该 code-row。
  该行为断言替换了原先 deferred 的静态 pin。

保留的静态事实（GUARD_STANDARD §4.1）：
1. 接线：app.js 定义 stabilizeCaretViewport 并注入 editor-input 模块（行为见上）。
2. 结构性样式：.code-scroll 禁用原生 scroll anchoring，滚动语义只归
   stabilizeCaretViewport / revealCodeRow。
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
const vm = require('vm');

const f9Source = fs.readFileSync(process.argv[2], 'utf8');

function makeRange() {
  return {
    collapsed: true,
    commonAncestorContainer: null,
    cloneRange() { return makeRange(); },
    selectNodeContents() {},
    setStartAfter() {},
    setEnd() {},
    collapse() {},
    deleteContents() {},
    insertNode() {},
  };
}

function makeHarness(codeRowAncestor) {
  const events = { reveal: [], mark: [], saved: [], drafts: [], toasts: [], raf: [] };
  const statusNote = { textContent: '' };
  const line = { kind: 'target-line' };
  const codeRow = codeRowAncestor ? { kind: 'code-row' } : null;
  const target = {
    kind: 'target',
    children: [],
    focus() {},
    contains() { return true; },
    appendChild(node) { this.children.push(node); node.parentNode = this; },
    closest(selector) {
      if (selector === '.code-row') return codeRow;
      if (selector === '.b-target-line') return line;
      return null;
    },
  };
  const wrapper = {
    nodeType: 1,
    innerHTML: '',
    parentNode: null,
    setAttribute() {},
    removeAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
  };
  const selectionRange = makeRange();
  selectionRange.commonAncestorContainer = target;
  selectionRange.insertNode = (node) => { target.children.push(node); node.parentNode = target; };
  const selection = {
    rangeCount: 1,
    getRangeAt() { return selectionRange; },
    removeAllRanges() {},
    addRange() {},
  };
  const document = {
    querySelector: () => null,
    createElement: () => wrapper,
    createRange: () => makeRange(),
  };
  const seg = {
    no: 1, key: 'k1', locked: false, src: '', srcLines: [''],
    srcRuns: [], tgt: '', tgtLines: [''], tgtRuns: [[]],
    _dirty: false, _userEdited: false, _localEditSeq: 0,
  };
  const missingTag = {
    t: 'tag', name: 'mq:rxt', display: '${x}',
    nativeRef: { symbol: { output: '7', name: 'mq:rxt' } },
  };
  const context = {
    window: {}, console, Date, JSON, Object, Array, String, Number, Boolean, Math, Promise, Set, Map, Error,
    document,
    getSelection: () => selection,
    state: { current: 0 },
    requestAnimationFrame: (cb) => { events.raf.push(cb); return events.raf.length; },
  };
  context.window = context;
  context.serapiHost = { invokeEngineApi: async () => null };
  vm.createContext(context);
  vm.runInContext(f9Source, context, { filename: 'f9-insert.js' });
  const api = context.window.SerapiF9Insert.create({
    document,
    state: context.state,
    getSegments: () => [seg],
    getWorkspaceSource: () => 'engine-listRows',
    setSavedRange: (range) => events.saved.push(range),
    normalizeTargetEditorDom: () => {},
    buildTargetTokensFromDom: () => [],
    draftLinesFromDom: () => ['Tgt ${x}'],
    tokensToRuns: () => [],
    saveDraftSoon: (value) => events.drafts.push(value),
    activeTargetText: () => target,
    markTargetLine: (value) => events.mark.push(value),
    revealCodeRow: (value) => events.reveal.push(value),
    renderTagPill: (run) => `<span class="tag-pill">${run.label}</span>`,
    toast: (message) => events.toasts.push(String(message)),
    $: (selector) => (selector === '#statusNote' ? statusNote : { textContent: '' }),
    autosaveNote: () => null,
    sourceTokensFromRuns: () => [missingTag],
    sourceOccurrences: (tokens) => tokens,
    isProjectNewlineToken: () => false,
    canonicalizeTagTokens: (tokens) => tokens,
    tagSignature: (token) => 'sig:' + (token.nativeRef && token.nativeRef.symbol && token.nativeRef.symbol.output),
    tagVisualKey: (token) => 'vis:' + token.name,
    isNewlineTag: () => false,
    hasWritableNativeRef: () => true,
  });
  return { api, events, target, line, codeRow, wrapper, seg };
}

// Case 1: overlay target lines are not inside .code-row. The inserted pill must
// still reveal the target element itself through the fallback argument.
const overlay = makeHarness(false);
overlay.api.insertNextTag();
assert.strictEqual(overlay.events.raf.length, 1, 'F9 schedules one reveal frame');
overlay.events.raf[0]();
assert.deepStrictEqual(overlay.events.reveal, [overlay.target],
  'without a .code-row ancestor, the F9 reveal receives the target element itself');
assert.strictEqual(overlay.events.reveal[0], overlay.target,
  'the fallback is the live target, not null/undefined');
assert.ok(overlay.events.mark.includes(overlay.line), 'the target line is marked current');
assert.strictEqual(overlay.seg._dirty, true, 'F9 still marks the segment dirty');

// Case 2: target lines inside a .code-row (legacy layout) still reveal the
// enclosing code-row, not the inner target.
const legacy = makeHarness(true);
legacy.api.insertNextTag();
assert.strictEqual(legacy.events.raf.length, 1);
legacy.events.raf[0]();
assert.deepStrictEqual(legacy.events.reveal, [legacy.codeRow],
  'with a .code-row ancestor, the F9 reveal still receives that code-row');

console.log('F9_REVEAL_FALLBACK_TEST: PASS');
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_f9_reveal_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("E281_CARET_SCROLL_TEST: node not found; cannot run the F9 reveal harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "f9_reveal_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS / "f9-insert.js")],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "F9_REVEAL_FALLBACK_TEST: PASS" in proc.stdout else 1


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    code = run_f9_reveal_behavior()
    if code != 0:
        return code

    app = (WS / "app.js").read_text(encoding="utf-8")
    css = (WS / "styles.css").read_text(encoding="utf-8")

    # 接线（B）：app 定义 stabilizeCaretViewport 并把它注入 editor-input；输入路径
    # 是否真的每编辑调用一次由 tests/test_editor_input.js 行为断言。
    assert re.search(r"function stabilizeCaretViewport\(lineEl\)\s*\{", app), \
        "stabilizeCaretViewport 未定义"
    assert re.search(
        r"const editorInput = window\.SerapiEditorInput\.create\(\{[\s\S]*?\bstabilizeCaretViewport\b",
        app,
    ), "stabilizeCaretViewport 未注入输入处理"

    # 结构性样式事实（B，§4.1.6）：原生 scroll anchoring 关闭，滚动由 viewport 路径独占。
    assert "overflow-anchor: none" in css, "#codePane(.code-scroll) 未禁用 scroll anchoring"

    print("E281_CARET_SCROLL_TEST: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
