# -*- coding: utf-8 -*-
"""2.0.5 全文操作审计守卫（离线、纯扫描）。

要求（对应用户需求与 AGENTS.md 规则 3/4）：
- docs/design/FULL_DOCUMENT_OPS.md 必须覆盖状态过滤、原文/译文过滤、查找替换、相似句全文扫描、
  跳行、状态刷新、TM/TB、写回/确认，并逐项标注全文 API / 全量 scan / 视口块；
- 状态分类正常路径必须走 memoQ 原生 filterSet.status（全文 API），字段/枚举证据来自
  当前 memoQ 前端 bundle；原生不可用/失败才允许回退全文状态扫描，且必须显式标注；
- 段列表过滤必须由“整份文档命中段号”驱动，不能再退回“只过滤已加载块”或旧的
  startRows 重载路径；0 基 rowId → 1 基段号转换必须有测试；
- doc / smoke / bug / guard index 必须登记本次功能。

这个测试只做静态断言，不联网、不启动 Electron。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def main():
    doc = read("docs/design/FULL_DOCUMENT_OPS.md")
    required_ops = [
        "状态分类过滤", "原文/译文过滤", "查找替换", "相似句全文扫描",
        "跳行", "状态刷新", "TM/TB", "写回/确认",
    ]
    for op in required_ops:
        assert op in doc, f"FULL_DOCUMENT_OPS.md 缺少操作：{op}"
    for marker in ("全文 API", "全量 scan", "视口块"):
        assert marker in doc, f"FULL_DOCUMENT_OPS.md 缺少策略标记：{marker}"
    table_lines = [line for line in doc.splitlines() if line.startswith("| ") and "---" not in line]
    assert len(table_lines) >= 10, "FULL_DOCUMENT_OPS.md 审计表行数不足"
    for op in required_ops:
        row = next((line for line in table_lines if line.startswith("| " + op)), "")
        assert row, f"审计表缺少 {op} 的行"
        assert any(marker in row for marker in ("全文 API", "全量 scan", "视口块")), \
            f"{op} 行没有标注数据来源（全文 API / 全量 scan / 视口块）"
    assert "待真机验证" in doc and "filterSet" in doc, \
        "memoQ 原生 filterSet.status 与真实返回行必须标注待真机验证"
    for enum in ("trConfirmed", "r1Confirmed", "r2Confirmed", "rejected"):
        assert enum in doc, f"FULL_DOCUMENT_OPS.md 缺少原生状态枚举 {enum}"
    assert "rowId" in doc and "+1" in doc, "必须写明 rangesByRowIds 0 基 rowId → 段号 +1 换算"
    assert "回退" in doc, "必须写明原生 filter 不可用/失败时的显式回退"
    assert "scanRows" in doc and "rowStatuses" in doc and "windowRows" in doc, \
        "全量 scan / 状态扫描（回退）/ 视口块 API 必须写清楚"
    assert "序号守卫" in doc and "局部结果" in doc, "必须写明旧请求丢弃与不冒充全文"

    app = read("electron/workspace/app.js")
    jump_dialog = read("electron/workspace/jump-dialog.js")
    filter_native = read("electron/workspace/filter-native.js")
    filter_run = read("electron/workspace/filter-run.js")
    html = read("electron/workspace/index.html")
    full_filter = read("electron/workspace/full-filter.js")
    rows_api = read("bridge/rows_api.js")
    allowlist = read("electron/engine-api-allowlist.json")
    filter_api = read("bridge/filter_api.js")
    filter_workflow = read("bridge/filter_workflow.js")

    # 五个分类：恰好全部/确认/R1/R2/拒绝，旧分类不得残留。
    start = html.find('<div class="filters" id="filters"')
    end = html.find("</div>", start) if start >= 0 else -1
    filters = html[start:end] if start >= 0 and end > start else ""
    keys = []
    cursor = 0
    while True:
        pos = filters.find('data-filter="', cursor)
        if pos < 0:
            break
        quote = pos + len('data-filter="')
        close = filters.find('"', quote)
        keys.append(filters[quote:close])
        cursor = close
    assert keys == ["all", "unstarted", "edited", "confirmed", "r1", "r2", "rejected"], keys
    for gone in ("attention", "review", "done"):
        assert f'data-filter="{gone}"' not in html, f"旧分类 {gone} 仍在 UI 中"
    for label in ("全部", "未开始", "编辑", "确认", "R1", "R2", "拒绝"):
        assert f">{label}<" in filters, f"分类按钮缺少标签 {label}"
    assert "aria-pressed" in filters, "分类按钮必须保留无障碍按下状态"

    # 分类 → 现有归一化状态（扫描兜底）与 memoQ 原生 filterSet.status 枚举（正常路径）。
    for status in ("untranslated", "edited", "confirmed", "reviewer1", "reviewer2", "rejected"):
        assert f"'{status}'" in full_filter, f"full-filter.js 缺少状态映射 {status}"
    for native in ("notStarted", "edited", "trConfirmed", "r1Confirmed", "r2Confirmed", "rejected"):
        assert f"'{native}'" in full_filter, f"full-filter.js 缺少原生状态枚举 {native}"
    assert "categoryNativeStatuses" in full_filter and "statusNos" in full_filter, \
        "full-filter.js 必须支持原生命中段号"
    assert "superseded" in full_filter and "state.seq" in full_filter, \
        "full-filter.js 必须有请求序号守卫"
    assert "computeHits" in full_filter and "unknownStatus" in full_filter, \
        "full-filter.js 必须统计全文命中与状态未知（扫描兜底）"
    assert "loadNativeStatus" in full_filter, "full-filter.js 必须能加载原生状态过滤结果"

    # bridge：filterSet.status 构造、请求体形状、0 基 rowId → 1 基 rowNos、只读 filterState。
    assert "status" in filter_api and "filterSet.status" in filter_api, \
        "filter_api.js 必须支持 filterSet.status 数组"
    assert "rowNos" in filter_api and "+ 1" in filter_api, \
        "filter_api.js 必须写明 0 基 rowId → 1 基段号换算"
    assert "pending" in filter_workflow and "req" in filter_workflow and "rowNos" in filter_workflow, \
        "filter_workflow.js 必须返回 pending+req 并记录 rowIds/rowNos"
    assert "filterState" in filter_workflow and "filterState" in allowlist, \
        "只读 filterState API 必须实现并加入 allowlist"
    for api in ('"filterReq"', '"clearFilterReq"', '"filterState"'):
        assert api in allowlist, f"过滤 API 未加入 allowlist：{api}"

    # 工作区必须用原生状态 filter + 命中段号驱动，不能退回局部过滤/旧 reload 策略。
    filter_view = read("electron/workspace/filter-view.js")
    assert "statusFallback" in filter_view and "回退全文扫描" in filter_view, \
        "filter-view.js 必须保留显式扫描回退标注"
    for token in (
        "SerapiFullFilter", "filterRunState", "function loadFullStatusIndex",
        "function loadFullTextCorpus", "scanRows", "rowStatuses",
        "function runDocumentFilter", "function applyDocumentFilterResult",
        "filterHits", "filterIsActive", "function visibleSegments",
        "function clearAppliedFilter", "正在读取全文", "aria-busy",
        "requestNativeStatusFilter", "loadStatusFilterHits", '"filterState"',
        "filterNativeStatusHits", "function clearNativeStatusFilter",
    ):
        assert token in (app + filter_native + filter_run), f"app.js 缺少全文过滤接线：{token}"
    for gone in (
        "scheduleNativeFilter", "waitNativeFilterState", "loadAllFilteredRows",
        "state.filter === \"attention\"", "function syncNativeFilterInfo",
    ):
        assert gone not in app, f"app.js 不应再出现旧过滤路径：{gone}"
    assert "filterReq" in (app + filter_native) and '"filterState"' in (app + filter_native), \
        "状态分类必须调用原生 filterRef/filterState"
    status_loader = filter_native.find("async function loadStatusFilterHits")
    status_loader_end = filter_native.find("// 统一判定入口", status_loader)
    status_loader_body = filter_native[status_loader:status_loader_end] if status_loader >= 0 else ""
    assert "requestNativeStatusFilter" in status_loader_body, \
        "状态分类正常路径必须是原生 filter"
    assert status_loader_body.find("requestNativeStatusFilter") < status_loader_body.find("loadFullStatusIndex"), \
        "全文状态扫描只能是原生失败后的回退，不能是首选路径"
    assert "function resetDocumentFilterForDocumentChange" in app, \
        "切文档必须清空全文过滤缓存"
    assert "function noteFilterStatusChange" in app and "function patchFilterCorpusRow" in app, \
        "本机写回/状态变化只补单行过滤缓存"
    assert "function nextVisibleSegmentFrom" in filter_run, \
        "过滤状态下自动跳段只能走命中段"
    assert "不在当前筛选结果中" in (app + jump_dialog), \
        "过滤状态下跳行到非命中段必须明确提示"
    assert "never replaces the visible workspace window" in rows_api, \
        "scanRows 必须保持“不替换可见窗口”的新拉取策略"
    assert '"scanRows"' in allowlist and '"rowStatuses"' in allowlist, \
        "全文扫描/状态扫描 API 必须在 allowlist 中"

    # 文档账本：LIMITATIONS 不能再写“过滤只作用于已加载段”。
    limitations = read("docs/LIMITATIONS.md")
    assert "过滤只作用于已加载段" not in limitations, \
        "LIMITATIONS 仍声称过滤只覆盖已加载段"
    assert "行状态过滤只作用于已加载缓存窗" not in limitations, \
        "LIMITATIONS 仍保留旧的局部状态过滤限制"
    assert "FULL_DOCUMENT_OPS.md" in limitations, "LIMITATIONS 必须链接全文操作审计"
    assert "待真机验证" in limitations, "LIMITATIONS 必须标注待真机验证"

    # SMOKE / BUGS / 功能守卫索引必须登记。
    smoke = read("docs/SMOKE.md")
    for marker in ("E104", "E105", "状态分类", "全文"):
        assert marker in smoke, f"SMOKE.md 缺少 {marker}"
    bugs = read("docs/BUGS.md")
    assert "tests/test_status_filter.js" in bugs, "BUGS.md 必须登记状态过滤守卫"
    assert "tests/test_filter_runtime.js" in bugs, "BUGS.md 必须登记工作区运行时守卫"
    assert "状态分类" in bugs or "全文过滤" in bugs, "BUGS.md 缺少本次过滤条目"
    guard = read("docs/FEATURE_GUARD_INDEX.md")
    assert "tests/test_status_filter.js" in guard, "FEATURE_GUARD_INDEX 必须登记本次守卫"
    assert "tests/test_filter_runtime.js" in guard, "FEATURE_GUARD_INDEX 必须登记运行时守卫"
    assert "全文过滤" in guard or "状态分类" in guard, "FEATURE_GUARD_INDEX 缺少功能行"

    # 工作区运行时守卫必须真实跑过滤流程，而不是只做字符串断言。
    runtime = read("tests/test_filter_runtime.js")
    for token in ("FILTER_RUNTIME_TEST: PASS", "rowStatuses", "scanRows", "filterHits",
                  "setStatusCategory", '"#filterClear"', "refreshWorkspaceFromEngine",
                  "noteFilterStatusChange", "selectSegment",
                  "filterReq", "filterState", "nativeFail", "回退全文扫描"):
        assert token in runtime, f"运行时守卫缺少过滤流程断言：{token}"
    bridge_filter = read("tests/test_new_editor_filter.js")
    for token in ("filterSet.status", "rowNos", "filterState", "trConfirmed"):
        assert token in bridge_filter, f"bridge 过滤契约缺少原生状态断言：{token}"
    fixture = read("tests/fixtures/api/filter_status.json")
    assert "rangesByRowIds" in fixture and '"synthetic": true' in fixture, \
        "原生状态过滤必须有合成 fixture 并标注 synthetic"
    assert "FILTER_RUNTIME_TEST" in doc, "FULL_DOCUMENT_OPS.md 必须引用运行时守卫"

    print("FULL_DOCUMENT_OPS_TEST: PASS", len(required_ops), "ops")


if __name__ == "__main__":
    main()
