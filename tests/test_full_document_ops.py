# -*- coding: utf-8 -*-
"""2.0.5 全文操作守卫（只保留 docs / 架构 / 策略 / 账本）。

行为守卫已迁移到真实执行生产代码的测试；本文件不再 grep 测试源码，也不再 pin
实现 token / 旧路径名：
- `tests/test_status_filter.js`：五分类映射、memoQ 原生枚举、原生命中段号
  （0 基 rowId → 段号 +1）、扫描兜底不冒充 native、旧请求/清除后迟到结果丢弃、
  缺失行计数；
- `tests/test_new_editor_filter.js`：bridge `filterSet.status` 请求体、
  `rangesByRowIds` 行号换算、只读 `filterState`、旧分类迟到响应丢弃、`clearFilterReq`；
- `tests/test_filter_runtime.js`：真实 workspace 启动，点击分类只走原生
  `filterReq`/`filterState`、不做 `rowStatuses` 全文扫描、命中段号驱动列表、
  原生失败回退扫描并标注“回退全文扫描”、过滤中确认/拒绝只补单行、文本过滤命中
  未加载块与缓存复用、点选命中段绑定真实 rowId、清除恢复骨架/滚动；
- `tests/test_filter_run.js`：过滤态 `nextVisibleSegmentFrom` 只走命中段；
- `tests/test_rows_scan.js`：`scanRows` 分页读取整份文档且不替换/通知可见窗口；
- `tests/test_filter_native.js`：原生状态过滤 canUse/native/clear 与
  `filterNativeStatusActive`；
- `tests/test_api_fixtures.py`：`filter_status.json` 合成夹具（synthetic、rangesByRowIds）。

本文件只保留静态层无法行为化的部分：
- `docs/design/FULL_DOCUMENT_OPS.md` 的操作/策略/待真机契约（docs）；
- `index.html` 过滤按钮的 data-filter / aria-pressed 最小标记（UI 接线）；
- `electron/engine-api-allowlist.json` 的过滤与全文扫描白名单（安全策略）；
- LIMITATIONS / SMOKE / BUGS / FEATURE_GUARD_INDEX 账本登记（docs）；
- 三条暂时没有行为覆盖的接线（deferred，见文件末尾标注）。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def main():
    # ------------------------------------------------------------------
    # docs 契约：全文操作审计必须在、且每个操作都标注数据来源。
    # ------------------------------------------------------------------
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
    # 文档的“守卫位置”必须链接行为守卫（docs/process contract）。
    for behavior_test in ("tests/test_status_filter.js", "tests/test_new_editor_filter.js",
                          "tests/test_filter_runtime.js"):
        assert behavior_test in doc, \
            f"FULL_DOCUMENT_OPS.md 守卫位置必须链接行为测试：{behavior_test}"

    # ------------------------------------------------------------------
    # UI 接线：过滤按钮的分类键与无障碍按下状态（最小 markup 事实）。
    # 分类语义/标签：tests/test_status_filter.js；点击与 aria-pressed 状态切换：
    # tests/test_filter_runtime.js。旧分类（attention/review/done）不在这里
    # 做旧路径负向 pin，由上面两条行为守卫保证不再生效。
    # ------------------------------------------------------------------
    html = read("electron/workspace/index.html")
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
    assert "aria-pressed" in filters, "分类按钮必须保留无障碍按下状态"

    # ------------------------------------------------------------------
    # 安全策略：全文过滤 / 全文扫描 / 状态 API 必须在 allowlist 中。
    # ------------------------------------------------------------------
    allowlist = read("electron/engine-api-allowlist.json")
    for api in ('"filterReq"', '"clearFilterReq"', '"filterState"', '"scanRows"', '"rowStatuses"'):
        assert api in allowlist, f"全文过滤/扫描 API 未加入 allowlist：{api}"

    # ------------------------------------------------------------------
    # 账本：LIMITATIONS 不得再声称“过滤只作用于已加载段”。
    # ------------------------------------------------------------------
    limitations = read("docs/LIMITATIONS.md")
    assert "过滤只作用于已加载段" not in limitations, \
        "LIMITATIONS 仍声称过滤只覆盖已加载段"
    assert "行状态过滤只作用于已加载缓存窗" not in limitations, \
        "LIMITATIONS 仍保留旧的局部状态过滤限制"
    assert "FULL_DOCUMENT_OPS.md" in limitations, "LIMITATIONS 必须链接全文操作审计"
    assert "待真机验证" in limitations, "LIMITATIONS 必须标注待真机验证"

    # ------------------------------------------------------------------
    # 登记：SMOKE / BUGS / 功能守卫索引必须登记行为守卫与功能行。
    # ------------------------------------------------------------------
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

    # ------------------------------------------------------------------
    # Deferred：以下三条不变量目前没有行为覆盖，按 GUARD_STANDARD §6.3 先保留
    # 最小接线 pin，补上 owner 行为断言后再删除（不在本批次范围）。
    # ------------------------------------------------------------------
    app = read("electron/workspace/app.js")
    engine_sync = read("electron/workspace/engine-sync.js")
    filter_glue = read("electron/workspace/filter-glue.js")
    # 切文档必须清空全文过滤缓存：app 壳 + filter-glue 实现 + engine-sync 调用点。
    # Deferred：tests/test_engine_generation_guards.js 已 stub
    # resetDocumentFilterForDocumentChange 但尚未断言其被调用；
    # 补“切文档 → resetFilter 事件”行为断言后删除本 pin。
    assert "function resetDocumentFilterForDocumentChange" in app \
        and "function resetDocumentFilterForDocumentChange" in filter_glue \
        and "resetDocumentFilterForDocumentChange();" in engine_sync, \
        "切文档必须清空全文过滤缓存（deferred：待在 engine-sync 行为测试断言调用）"
    # 过滤状态下跳行到非命中段必须明确提示，不能把隐藏段当可见结果。
    # Deferred：tests/test_jump_dialog.js 目前只驱动 getFilterIsActive: false；
    # 补过滤态行为用例后删除本 pin。
    jump_dialog = read("electron/workspace/jump-dialog.js")
    assert "不在当前筛选结果中" in jump_dialog, \
        "过滤状态下跳行到非命中段必须明确提示（deferred：待 test_jump_dialog 补过滤态行为用例）"
    # 写回成功后把该行正文补进全文语料（只补单行，不重扫全文）。
    # 行为覆盖：tests/test_filter_runtime.js 覆盖了
    # noteFilterStatusChange() 的状态补丁路径（不重发原生过滤、不扫全文）；
    # Deferred：write-back.js → patchFilterCorpusRow(seg) 的正文语料补丁路径尚无
    # 行为断言（test_write_flow_guards.js / test_reject_transaction.js 仅 stub 该
    # 依赖），保留最小接线 pin，待 write-back 行为测试补齐后删除。
    write_back = read("electron/workspace/write-back.js")
    filter_run = read("electron/workspace/filter-run.js")
    assert "patchFilterCorpusRow(seg);" in write_back \
        and "function patchFilterCorpusRow(seg)" in filter_run \
        and "function patchFilterCorpusRow" in filter_glue, \
        "写回成功后必须把该行正文补进全文语料（deferred：待 write-back 行为断言）"

    print("FULL_DOCUMENT_OPS_TEST: PASS", len(required_ops), "ops")


if __name__ == "__main__":
    main()
