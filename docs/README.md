# Serapi 文档入口

> 这个文件回答：**现在该读哪份文档？** 不重复具体规则，只做入口和归档策略。

## 先看这四份

| 想知道 | 读 |
|---|---|
| 当前版本、main、测试数、最近改动 | [CONTEXT_STATE.md](../CONTEXT_STATE.md) |
| 架构红线、P0 语义 | [ARCHITECTURE.md](../ARCHITECTURE.md)、[P0_GUARD_INDEX.md](P0_GUARD_INDEX.md)、[MUST_DO.md](MUST_DO.md) |
| 怎么开发、分级、PR、模块 owner | [AGENTS.md](../AGENTS.md)、[PR_COLLABORATION.md](PR_COLLABORATION.md)、[MODULE_GOVERNANCE.md](MODULE_GOVERNANCE.md) |
| 怎么跑、怎么测、怎么打包 | [README.md](../README.md#开发环境)、[electron/README.md](../electron/README.md) |

## 按任务查

| 任务 | 文档 |
|---|---|
| 新建/修改 workspace 模块 | [MODULE_GOVERNANCE.md](MODULE_GOVERNANCE.md)、[MODULE_OWNERSHIP.md](MODULE_OWNERSHIP.md)、[module-owners.json](module-owners.json) |
| 接触 P0 写回/确认/状态/TM/TB 行关联 | [MUST_DO.md](MUST_DO.md)、[P0_GUARD_INDEX.md](P0_GUARD_INDEX.md)、[SMOKE.md](SMOKE.md) |
| 接 memoQ API | [BRIDGE_CONTRACT.md](BRIDGE_CONTRACT.md)、`tests/fixtures/api/`、[SMOKE.md](SMOKE.md) |
| 查当前 bug / 已知限制 | [BUGS.md](BUGS.md)、[LIMITATIONS.md](LIMITATIONS.md)、[SMOKE_RESULTS.md](SMOKE_RESULTS.md) |
| 查历史 bug / 老的冒烟结果 | [archive/bugs/README.md](archive/bugs/README.md)、[archive/smoke/README.md](archive/smoke/README.md) |
| 查某功能守卫 | [FEATURE_GUARD_INDEX.md](FEATURE_GUARD_INDEX.md) |
| 查 inline assist 计划和边界 | [INLINE_ASSIST_PLAN.md](INLINE_ASSIST_PLAN.md)、[ADR-0016](adr/0016-inline-assist-layer.md)、[INLINE_ASSIST_V2_PLAN.md](INLINE_ASSIST_V2_PLAN.md)、[INLINE_ASSIST_V2_EVAL.md](INLINE_ASSIST_V2_EVAL.md)、[ADR-0017](adr/0017-inline-assist-v2-contextual-suggestions.md) |
| 发 Windows 版 | [RELEASE_2.5.0.md](RELEASE_2.5.0.md)、[RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)、[RELEASE_WINDOWS_PRERELEASE.md](RELEASE_WINDOWS_PRERELEASE.md)、[RELEASE_EVIDENCE.example.json](RELEASE_EVIDENCE.example.json)、[历史 Release](archive/releases/README.md) |
| 待发版变更 | [UNRELEASED.md](UNRELEASED.md) |
| 更新策略/隐私 | [UPDATE_POLICY.md](UPDATE_POLICY.md)、[UPDATES.md](UPDATES.md) |
| 跨平台路径/打包 | [ELECTRON_PARITY.md](ELECTRON_PARITY.md)、[SIGNING_SIGNPATH.md](SIGNING_SIGNPATH.md) |

## 文档账本规则

1. **CHANGELOG 只收已发布版本**；未发版变化写 `UNRELEASED.md`。
2. **BUGS 只保留当前未闭环 + 最近版本**；更早历史移入 `docs/archive/bugs/`。
3. **SMOKE_RESULTS 只保留当前版本 + 当前待办**；历史结果移入 `docs/archive/smoke/`。
4. **RELEASE_$ver.md 是发布时快照**；发布后不再改正文，只允许修正安装包 checksum；上一版说明移入 `docs/archive/releases/`。
5. **入口文档必须与现实一致**：README、`electron/README.md`、`CONTEXT_STATE.md` 每轮发版/架构变更后同步。
6. **数据流向**：新增网络目的地、日志含正文、写入新本地文件时，按 [AGENTS.md](../AGENTS.md#数据流向) 声明；离开本机默认 C 类。
7. **归档不删除**：历史文档只移动路径，不移出仓库；入口文档不引用归档内部实现细节。

## 归档目录

```text
docs/archive/
  releases/     # 已发布版本的 RELEASE_$ver.md 快照
  bugs/         # 已闭环且超过保留窗口的 BUGS 条目
  smoke/        # 已过期的 SMOKE_RESULTS 记录
  feature-guard/# 历史功能守卫索引
  changelog/    # 历史 CHANGELOG
  1.x-pyqt/     # 1.x PyQt 历史交接（main 不再开发）
  legacy-entry/ # 已退役的 HANDOFF、模块化交接与迁移审查
```

2026-12-08 第一批归档已完成（2.3.1 窗口）；后续每发一版滚动迁移上一版说明/结果。2026-12-13 旧 HANDOFF、模块化交接与迁移审查已归入 `legacy-entry/`，不再作为入口。2026-12-16：2.3.3–2.3.6 Release 归入 `archive/releases/`；旧 `ROADMAP_2.0.4`、历史审计/调研文档归入 `archive/legacy-entry/`，根目录 `ROADMAP.md` 改为当前入口。2026-12-17：2.3.7、2.4.0 Release 归入 `archive/releases/`。2026-12-18：2.4.1 Release 归入 `archive/releases/`。迁移前先保证入口文档和当前账本已指向新的 Source-of-truth。

## 当前事实（2026-12-18）

- 版本：`2.5.0`（prerelease；latest 仍为 `2.4.1`）
- 主线：Electron + bridge + Python sidecar + workspace 本地 UI
- `main`：以 `git log -1` 为准；当前 `main` 基于 v2.5.0，离线守卫 `157/157`
- 门禁：`check_arch PASS`、`full 157/157`、Electron contracts `12/12`
- 文档治理：ADR 17 份；数据流向、验证矩阵、文档入口、账本归档已落地
