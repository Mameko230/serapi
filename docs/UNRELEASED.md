# 未发版变更

> 基线：`v2.5.0`
> 最后更新：2026-12-18
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.0 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.0.md，含 #222–#250 / E310–E325） | — | — | — |
| 待发版 | P0 修复（C 类） | E326/E327（ADR-0019）：保存后拒绝事务、显式 rowId/真实回执、确认 watchdog 作废 | 本分支 | agent | 离线守卫通过，待真机 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。

### 本分支：E326/E327 保存后拒绝事务与确认 watchdog 生命周期（ADR-0019）

- 背景：用户报告编辑已确认/R1/R2/edited 段后 Shift+Enter 偶发“状态 rejected 但正文未同步”；随后用“先确认再拒绝”时又报“确认状态未收敛”。近期复测不再复现，但代码上 save 失败无返回值、拒绝不看失败、只按段号重解析 rowId、只等受理不等真实回执、watchdog 只被编辑清，仍是明确的失败路径缺陷。
- 实现：`write-back` 的 `saveCurrentSegment` 增加显式结果；`rejectCurrentSegment` 改为保存成功才拒绝、固定目标行身份、显式 rowId + requestId、等匹配真实 `row-action-result` 才投影 rejected/清 dirty/自动前进；提交中防重复，较新编辑保留，拒绝失败不冒充成功，拒绝走 WritePolicy。`engine-events` 把匹配拒绝回执交由 reject 事务处理；`bridge/row_ops` 拒绝入口接受显式 rowId/requestId 并回传；save/reject 开始作废同行旧确认 watchdog。`app.js` 只留一行接线，行数 4484→4447（净减）。
- 守卫：`tests/test_reject_transaction.js`、`tests/test_new_editor_actions.js`、`tests/test_write_flow_guards.js`、`tests/test_editor_actions.js`、`tests/test_engine_events.js`、`tests/test_confirm_coordinator.js`、`electron/tests/workspace-contract.js`；`docs/SMOKE.md` E326/E327 待真机；`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`、`docs/P0_GUARD_INDEX.md` 已登记。
- 数据流向：仍只用本机 memoQ 页行接口与 sidecar WritePolicy；不新增网络目的地/持久化/遥测；日志与 fixture 不含真实正文/GUID。
- 范围外：实时自动写回（Q15–Q17）、远端 row revision 同步、自动低频全文重扫均不在本轮；ADR-0015 继续有效。
