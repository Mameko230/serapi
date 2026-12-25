# -*- coding: utf-8 -*-
"""「回到当前段」浮动按钮箭头方向 / 点击揭示（离线行为守卫）。

真机反馈：无论目标段在视口上方还是下方，按钮恒显示 ↑，方向具有误导性。
修复：updateSegReturn 按当前段行与段列表视口的相对位置切换 ↑/↓；
虚拟窗口未渲染当前段行时，用列表里实际挂载的首末行 data-no 推断方向
（segWindowState.rows 是全量布局数组，曾导致兜底分支恒偏向 ↓）。

行为守卫（真实 segment-list.js 在 node VM 里执行，见下方 NODE_SCRIPT）：
- 当前段行已挂载：完全可见时隐藏按钮；在视口上方显示 ↑、下方显示 ↓；
  顶部/底部 4px 边界（`rect.bottom <= box.top + 4` / `rect.top < box.bottom - 4`）
  逐像素验证，保证"刚好 4px 不可见、超出 1px 可见"。
- 当前段行未挂载（虚拟窗口）：方向只取实际挂载的 .seg 首末行 data-no；
  当前段在挂载窗口之前/之后正确翻转，落在区间内但未挂载时保守不翻转，
  完全没有挂载行时保持原方向并显示按钮——不能读全量 segWindowState.rows。
- 点击 #segReturn：仍走 revealSegmentInList(seg.no, "center") 的最小滚动
  （4px 边距），已是视口内则不滚动；并继续安排 0/90/260ms 的揭示复检。
  这是对 #segReturn 点击处理的真实行为验证（非 TM 返回按钮）。

唯一保留的静态事实是接线：boot-glue 必须在启动时调用
initSegmentScrollLoader()，否则 #segReturn 的点击监听根本不会被绑定；
app.js 的壳函数必须把该调用转发给 segment-list owner module。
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

const listSource = fs.readFileSync(process.argv[2], 'utf8');

function makeHarness(options = {}) {
  const raf = [];
  const timers = [];
  let virtualRows = !!options.virtualRows;
  let segs = (options.segs || [{ no: 5 }]).map((seg) => Object.assign({ no: seg.no }, seg));
  const state = { current: 0, currentLine: 0 };
  let total = options.total || 100;
  let windowState = options.windowState || null;
  let userScrollAt = 0;
  let programmaticUntil = 0;
  const box = { top: 100, bottom: 400, left: 0, right: 300 };
  const rowRects = new Map();
  const list = {
    clientHeight: 300,
    scrollTop: 0,
    dataset: {},
    nodes: [],
    listeners: {},
    innerHTML: '',
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    querySelector(selector) {
      const match = /^\.seg\[data-no="(\d+)"\]$/.exec(selector);
      if (!match) return null;
      const no = Number(match[1]);
      const rect = rowRects.get(no);
      if (!rect) return null;
      return { dataset: { no: String(no) }, getBoundingClientRect: () => rect };
    },
    querySelectorAll(selector) { return selector === '.seg' ? this.nodes : []; },
    getBoundingClientRect: () => box,
  };
  const btn = {
    hidden: true,
    textContent: '↑ 回到当前段',
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { for (const fn of this.listeners.click || []) fn({}); },
  };
  const document = {
    querySelector(selector) {
      if (selector === '#segReturn') return btn;
      if (selector === '#segList') return list;
      return null;
    },
  };
  const context = {
    window: {}, console, Date, JSON, Array, String, Object, Number, Math, Promise, Set, Map,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    requestAnimationFrame: (cb) => { raf.push(cb); return raf.length; },
    cancelAnimationFrame: () => {},
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(listSource, context);
  const api = context.SerapiSegmentList.create({
    document, $: (selector) => document.querySelector(selector), esc: (value) => String(value),
    state, getSegments: () => segs, perfOn: false, perfAdd: () => {}, uiConfig: {},
    segRowEstimate: () => 64, segWindowThreshold: 500, segWindowOverscan: 0, segRowHeights: new Map(),
    statusClassOf: () => '', statusLabel: () => '', normalizeStatus: (value) => value,
    renderContext: () => {}, applySnapshot: () => {}, localEditState: null,
    saveDraft: () => {}, textProjection: null, loadVirtualBlock: () => {}, scheduleVirtualScroll: () => {},
    visibleSegments: () => segs, renderEditor: () => {}, selectSegment: () => {}, loadSegmentDetail: () => {},
    loadHitsForSegment: () => Promise.resolve(), getFilterMeta: () => null, getFilterBusy: () => false,
    getFilterIsActive: () => false, getWorkspaceSource: () => 'engine-listRows',
    getHits: () => [], setHits: () => {}, getHitsLoading: () => false, setHitsLoading: () => {},
    getHitsLoadingKey: () => '', setHitsLoadingKey: () => {}, getVirtualRowsEnabled: () => virtualRows,
    getSegWindowState: () => windowState, setSegWindowState: (value) => { windowState = value; },
    getVirtualTotal: () => total, getSegListUserScrollAt: () => userScrollAt, setSegListUserScrollAt: (value) => { userScrollAt = value; },
    getSegProgrammaticScrollUntil: () => programmaticUntil, setSegProgrammaticScrollUntil: (value) => { programmaticUntil = value; },
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = Number(value) || 0; },
  });
  return {
    api, btn, list, box, timers, raf, state, rowRects,
    setSegs(values) {
      segs.length = 0;
      for (const seg of values) segs.push(seg);
      state.current = 0;
    },
    setMounted(nos) {
      list.nodes = nos.map((no) => ({ dataset: { no: String(no) } }));
    },
    getWindowState: () => windowState,
    getProgrammaticUntil: () => programmaticUntil,
  };
}

// 1) Mounted current row: visibility uses the 4px viewport boundary and the
// arrow points at where the row actually is.
{
  const h = makeHarness();
  h.setMounted([5]);
  h.rowRects.set(5, { top: 150, bottom: 180, height: 30 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, true, 'a fully visible current row hides the return button');

  h.btn.textContent = '↓ 回到当前段';
  h.rowRects.set(5, { top: 40, bottom: 60, height: 20 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'a row above the viewport shows the return button');
  assert.strictEqual(h.btn.textContent, '↑ 回到当前段', 'a row above the viewport points up');

  h.btn.textContent = '↑ 回到当前段';
  h.rowRects.set(5, { top: 450, bottom: 480, height: 30 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'a row below the viewport shows the return button');
  assert.strictEqual(h.btn.textContent, '↓ 回到当前段', 'a row below the viewport points down');

  // 4px top boundary: bottom == box.top + 4 is still treated as "above" and
  // is not visible; one pixel more overlaps the viewport and hides the button.
  h.btn.textContent = '↓ 回到当前段';
  h.rowRects.set(5, { top: 84, bottom: 104, height: 20 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'a row ending exactly 4px above the viewport is not visible');
  assert.strictEqual(h.btn.textContent, '↑ 回到当前段', 'a row ending exactly at the 4px top boundary points up');

  h.rowRects.set(5, { top: 85, bottom: 105, height: 20 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, true, 'a row overlapping the viewport by 1px past the 4px margin is visible');

  // 4px bottom boundary: rect.top == box.bottom - 4 is not visible and points down.
  h.btn.textContent = '↑ 回到当前段';
  h.rowRects.set(5, { top: 396, bottom: 430, height: 34 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'a row starting exactly at the bottom 4px boundary is treated as below');
  assert.strictEqual(h.btn.textContent, '↓ 回到当前段', 'a row starting at the bottom 4px boundary points down');

  h.rowRects.set(5, { top: 395, bottom: 430, height: 35 });
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, true, 'a row overlapping the viewport by 1px at the bottom is visible');
}

// 2) Virtual window: the current row is not mounted. Direction must come from
// the actually mounted .seg rows, never from the full segWindowState.rows
// layout array (which would always look like "inside the viewport").
{
  const fullRows = Array.from({ length: 100 }, (_, i) => ({ no: i + 1 }));
  const h = makeHarness({
    virtualRows: true,
    segs: [{ no: 5 }],
    windowState: { rows: fullRows, start: 39, end: 50 },
  });
  h.setMounted(Array.from({ length: 11 }, (_, i) => 40 + i));

  h.btn.textContent = '↓ 回到当前段';
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'an unmounted current row keeps the return button visible');
  assert.strictEqual(h.btn.textContent, '↑ 回到当前段',
    'an unmounted row before the mounted window infers up from the mounted DOM rows, not the full layout');

  h.setSegs([{ no: 90 }]);
  h.btn.textContent = '↑ 回到当前段';
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.textContent, '↓ 回到当前段',
    'an unmounted row after the mounted window infers down from the mounted DOM rows');

  // Inside the mounted [firstNo, lastNo] range but not rendered: stay conservative.
  h.setSegs([{ no: 45 }]);
  h.btn.textContent = '↓ 回到当前段';
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.textContent, '↓ 回到当前段', 'an unmounted row inside the window does not flip up');
  h.btn.textContent = '↑ 回到当前段';
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.textContent, '↑ 回到当前段', 'an unmounted row inside the window does not flip down');

  h.setMounted([]);
  h.setSegs([{ no: 5 }]);
  h.btn.textContent = '↓ 回到当前段';
  h.api.updateSegReturn();
  assert.strictEqual(h.btn.hidden, false, 'with no mounted rows the button still shows');
  assert.strictEqual(h.btn.textContent, '↓ 回到当前段', 'with no mounted rows the direction is left unchanged');
}

// 3) Click still reveals the current segment by minimally scrolling the list
// (4px margin) and scheduling the reveal re-assert passes; no full-list repaint.
{
  const h = makeHarness({ segs: [{ no: 5 }, { no: 6 }] });
  h.setMounted([5, 6]);
  h.rowRects.set(5, { top: 150, bottom: 180, height: 30 });
  h.rowRects.set(6, { top: 440, bottom: 470, height: 30 });
  h.list.scrollTop = 200;
  h.api.initSegmentScrollLoader();
  h.btn.click();
  assert.strictEqual(h.list.scrollTop, 200, 'clicking with the current row already visible does not scroll');
  assert.strictEqual(h.timers.length, 3, 'click schedules the reveal re-assert passes');

  // Current row 6 is below the viewport: reveal scrolls it to the bottom margin.
  h.state.current = 1;
  h.timers.length = 0;
  h.btn.click();
  assert.strictEqual(h.list.scrollTop, 274,
    'clicking reveals the current row with the 4px bottom margin');
  assert.strictEqual(h.timers.length, 3, 'the reveal re-assert passes stay scheduled');
  assert.ok(h.getProgrammaticUntil() > Date.now(), 'the reveal marks its scroll as programmatic');

  // Current row above the viewport: reveal scrolls up to the top margin.
  h.rowRects.set(6, { top: 40, bottom: 70, height: 30 });
  h.list.scrollTop = 200;
  h.timers.length = 0;
  h.btn.click();
  assert.strictEqual(h.list.scrollTop, 136,
    'clicking reveals an above-viewport current row to the 4px top margin');
}

console.log('SEG_RETURN_DIRECTION_TEST: PASS');
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_segment_list_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("SEG_RETURN_DIRECTION_TEST: node not found; cannot run the segment-list behavior harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "seg_return_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS / "segment-list.js")],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "SEG_RETURN_DIRECTION_TEST: PASS" in proc.stdout else 1


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    code = run_segment_list_behavior()
    if code != 0:
        return code

    # Wiring only: boot-glue must install the #segReturn click/scroll listeners
    # (initSegmentScrollLoader) through the app shell into the segment-list owner;
    # the behavior those listeners drive is covered by the harness above.
    app = (WS / "app.js").read_text(encoding="utf-8")
    boot_glue = (WS / "boot-glue.js").read_text(encoding="utf-8")
    assert re.search(
        r"function initSegmentScrollLoader\(\)\s*\{\s*return segList\.initSegmentScrollLoader\(\);\s*\}",
        app,
    ), "app.js 必须把 initSegmentScrollLoader 转发给 segment-list owner"
    assert "initSegmentScrollLoader();" in boot_glue, \
        "boot-glue 必须在启动时调用 initSegmentScrollLoader 绑定「回到当前段」点击"
    print("SEG_RETURN_DIRECTION_TEST: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
