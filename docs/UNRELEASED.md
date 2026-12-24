# 未发版变更

> 基线：`v2.5.1`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.1.md，含 #254–#314 / E326–E374） | — | — | — |
| 待发版 | Bug 修复（B 类，P0-05 相邻） | E377：虚拟列表周期 `listRows` 补丁加状态单调守卫，旧行缓存不得把已确认/已审校行降回已编辑；低状态改走既有只读双源校验 | #320 / ea02553 | status-fixer | 离线守卫通过，待真机（SMOKE E377） |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### PR #320：E377 虚拟列表周期补丁状态单调保护

- 现象（v2.5.1 用户报告，P0-05 相邻）：确认当前行后，先前已确认的行偶发变回“已编辑”/“确认不上”，长文档（虚拟列表）中更明显。
- 根因：`engine-sync.js` 的虚拟列表周期补丁分支（`getVirtualRowsEnabled() && !docChanged && getVirtualTotal() === getDocumentRowTotal()`）直接执行 `seg.status = row.status`，缺少 `applySnapshot` / status-sync 的单调规则。确认保护窗到期后，迟到的 `listRows` 行缓存 `edited` 投影可把先前 confirmed/reviewer 行降级；非虚拟路径的 `applySnapshot` 已有保护，故只在长文档虚拟列表命中。
- 修复：虚拟列表周期补丁复用同一规则——当前 rank ≥ confirmed、incoming rank 更低、且 `statusDowngradeAllowed` 未放行本机写回时，不再直接降级；改为调用既有 `scheduleStatusVerification` 只读双源校验（`rowStatuses` + `listRows`，必要时 `refreshRowCacheByRow` 重读）。`statusDowngradeAllowed` 放行语义与 `getFreshStatusAvailable() === false` 的旧适配器语义保持不变；`srcRuns/tgtRuns/locked/maxLen` 等正文更新照常应用。
- 改动文件：`electron/workspace/engine-sync.js`（owner `workspace-engine-sync`，守卫）；`electron/workspace/app.js` 仅补两行组合根接线（`scheduleStatusVerification`、`getFreshStatusAvailable`，4270→4272 行，预算 4318）；`tests/test_engine_generation_guards.js` 扩展虚拟列表 harness 与 E377 用例。
- 守卫：`node tests/test_engine_generation_guards.js`（修复前 FAIL：row1 confirmed→edited；修复后 PASS）；`node electron/tests/module-wiring-contract.js`；`docs/SMOKE.md` E377 待真机。
- 数据流向：仅本机 memoQ Engine 行状态读取（`listRows`/`rowStatuses`/`refreshRowCacheByRow`，均为既有只读接口），不新增网络目的地、本地持久化、日志字段或遥测；测试使用合成行数据。
