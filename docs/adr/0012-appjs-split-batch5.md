# ADR-0012: app.js 拆分第五批——虚拟行/远端补丁/刷新/状态同步/选段

- Status: accepted
- Approved: 2026-12-15（用户在拆分计划问答中批准整个 app.js 六批拆分表；
  2026-12-15 23:03 指示「按表格顺序全部拆完」）
- Owner: maintainer
- Date: 2026-12-15
- Supersedes: none

## Context

app.js 达 7000+ 行（合同文件 600 行硬上限的既有超限文件只降不升策略）。
批次 1–4（PR #167–#170）已纯移动 hits 详情、选择/剪贴板/插入、Tag 渲染、
段列表渲染/虚拟窗口滑动四个块。剩余块中「虚拟行 scaffold/远端补丁/
刷新/状态同步/selectSegment」约 1150 行，与 P0 相邻（选段冲刷写回、
远端补丁触碰行状态），但拆分本身**不触碰行为**：纯移动 + 一行薄壳，
公开函数名与调用点零变化。

原盘点表已预估单块超 600 行硬上限，故本批拆两半：

- 5a：远端补丁（applyRemoteSegment 族）+ 引擎刷新路径
  （scheduleEngineRefresh / refreshWorkspaceFromEngineInner / Outer）。
- 5b：状态同步 glue（已有 status-sync.js 控制器，仅迁 glue）+
  selectSegment（选段/冲刷/自动前进 glue）。

## Decision

1. 纯移动零行为变化；一批一 PR（5a、5b 各一 PR），可单独 revert。
2. 共享可变状态沿用批次 4 建立的 get/set 访问器注入模式，模块内不悬空。
3. P0 语义（写回、确认、状态）零变化：selectSegment 的冲刷点、
   write.decide 链、E283 防顶闸原样保留在薄壳与注入依赖中。
4. 守卫随代码搬迁改指新文件；VM 运行时（test_filter_runtime.js）注册新模块。
5. 全部六批合并后统一全量冒烟（working files/smoke/smoke-p0.mjs），
   本批不单独做真机验证（纯移动，门禁等价性即最小验证）。

## Consequences

- app.js 预计再降约 1100 行（6595 → 约 5500）。
- 新模块 ≤600 行硬上限；若 5a/5b 现场盘点仍超限，继续对半拆，不动硬上限。
- 回滚：单 PR revert 即恢复薄壳前状态。

## Guards

- 离线守卫：随代码搬迁改指新文件的契约断言（workspace-contract /
  E282 hits pane / E283 写回权威闸 / E288 本地编辑态捕获恢复 /
  回到当前段方向 / engine refresh timing / stable redraw）；
  test_filter_runtime.js VM 运行时注册 engine-sync.js。
- 真机：纯移动零行为变化，门禁等价性即最小验证；统一真机冒烟
  （smoke-p0.mjs）留全部批次合并后的收尾，本批不单独做。
- 回滚：5a/5b 各为独立 PR，单独 revert 即恢复。

## Links

- 拆分计划问答：2026-12-15 会话（用户批准原盘点表）
- 前序：PR #167 / #168 / #169 / #170；ADR-0011（写回语义，本批不触碰）
