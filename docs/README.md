# Serapi 文档入口

> 这个文件回答：**现在该读哪份文档？** 只做入口、当前事实和归档策略，不重复具体规则。

## 文档总览

> 不必一次全读；按 `AGENTS.md` 的任务触发路由取用。详细触发条件以 `AGENTS.md` 为准。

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
| 多 agent 分工、任务卡、预算/停止、操作影响审批 | [AGENT_PROTOCOL.md](AGENT_PROTOCOL.md) |
| 接触 P0 写回/确认/状态/TM/TB 行关联 | [MUST_DO.md](MUST_DO.md)、[P0_GUARD_INDEX.md](P0_GUARD_INDEX.md)、[SMOKE.md](SMOKE.md) |
| 接 memoQ API | [BRIDGE_CONTRACT.md](design/BRIDGE_CONTRACT.md)、`tests/fixtures/api/`、[SMOKE.md](SMOKE.md) |
| 查当前 bug / 已知限制 | [BUGS.md](BUGS.md)、[LIMITATIONS.md](LIMITATIONS.md)、[SMOKE_RESULTS.md](SMOKE_RESULTS.md) |
| 查某功能守卫 | [FEATURE_GUARD_INDEX.md](FEATURE_GUARD_INDEX.md) |
| 设计/新增/迁移守卫 | [GUARD_STANDARD.md](GUARD_STANDARD.md)、[P0_GUARD_INDEX.md](P0_GUARD_INDEX.md)、[FEATURE_GUARD_INDEX.md](FEATURE_GUARD_INDEX.md)、[BUGS.md](BUGS.md)、[SMOKE.md](SMOKE.md)；迁移计数/映射/保留理由见 [守卫迁移收口账本](design/GUARD_MIGRATION_2026-12-25.md) |
| 查 inline assist 当前边界 | [ADR-0018](adr/0018-inline-assist-v3-lite-document-alignment.md)、[ADR-0016](adr/0016-inline-assist-layer.md)、[ADR-0017](adr/0017-inline-assist-v2-contextual-suggestions.md)；历史计划在 `archive/inline-assist/` |
| 性能方案、实测与已知瓶颈 | [PERFORMANCE.md](design/PERFORMANCE.md) |
| UI / Tag / i18n / 开发规范 | [WORKSPACE_CHROME.md](design/WORKSPACE_CHROME.md)、[UI_TAG_SPEC.md](design/UI_TAG_SPEC.md)、[TAG_PROFILE_DESIGN.md](design/TAG_PROFILE_DESIGN.md)、[i18n.md](design/i18n.md)、[MOTION.md](design/MOTION.md)、[DEV_PITFALLS_AND_TASTE.md](design/DEV_PITFALLS_AND_TASTE.md) |
| 发 Windows 版 | [RELEASE_2.6.2.md](release/RELEASE_2.6.2.md)、[RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)、[RELEASE_WINDOWS_PRERELEASE.md](RELEASE_WINDOWS_PRERELEASE.md)、[RELEASE_EVIDENCE.example.json](RELEASE_EVIDENCE.example.json)、[历史 Release](archive/releases/README.md) |
| 待发版变更 | [UNRELEASED.md](UNRELEASED.md) |
| 更新策略/隐私 | [UPDATE_POLICY.md](release/UPDATE_POLICY.md) |
| 安全与隐私审计、残余风险 | [SECURITY_PRIVACY_AUDIT_2026-12-26.md](design/SECURITY_PRIVACY_AUDIT_2026-12-26.md) |
| 跨平台路径/打包/签名 | [ELECTRON_PARITY.md](design/ELECTRON_PARITY.md)、[SIGNING_SIGNPATH.md](release/SIGNING_SIGNPATH.md) |
| 查历史 bug / 老的冒烟结果 / 旧设计计划 | [archive/bugs/README.md](archive/bugs/README.md)、[archive/smoke/README.md](archive/smoke/README.md)、`archive/` 下方各子目录 |

## 目录分层（2026-12-21）

根目录保留 **按路径被 AGENTS、脚本或测试直接引用的活文档**（如 `BUGS.md`、`UNRELEASED.md`、`SMOKE.md`、`P0_GUARD_INDEX.md`、`FEATURE_GUARD_INDEX.md`、`GUARD_STANDARD.md`、`MODULE_GOVERNANCE.md`、`FONT_AUDIT.md`，以及 `module-owners.json`、`release-evidence.json`、`RELEASE_CHECKLIST.md` 等发布契约）；移动它们需同步改代码/测试，故本轮不搬。

没有代码/测试硬引用的文档按用途归入子目录：

```text
docs/
  README.md                 # 唯一导航入口（本文件）
  adr/                      # ADR 决策
  design/                   # 设计规范、开发坑位与性能/评测记录
  release/                  # 发布窗口说明、更新/签名/分发资料
  archive/
    inline-assist/          # V1/V2 计划与评测（V3 已实现，历史归档）
    performance/            # 已并入 DESIGN/PERFORMANCE 的旧专项原件
    design-iterations/      # 已退役的设计原型与对比图
    releases/ bugs/ smoke/ feature-guard/ changelog/ 1.x-pyqt/ legacy-entry/
```

已并入/废弃的重复入口不保留第二份正文：`CTRL_ENTER_PERFORMANCE.md` 有效结论并入 [PERFORMANCE.md](design/PERFORMANCE.md)，原件归档说明历史来源；旧 `docs/archive/inline-assist/INLINE_ASSIST_PLAN.md` 等入口改由归档目录保管。

## 文档账本规则

1. **CHANGELOG 只收已发布版本**；未发版变化写 `UNRELEASED.md`。
2. **BUGS 只保留当前未闭环 + 最近版本**；更早历史移入 `docs/archive/bugs/`。
3. **SMOKE_RESULTS 只保留当前版本 + 当前待办**；历史结果移入 `docs/archive/smoke/`。
4. **`docs/release/RELEASE_$ver.md` 只是人读发布档案，不是 Release body 的输入**；最终正文由 `scripts/release_notes.py` 从 `docs/release-evidence.json` 与构建产物生成。发布后档案正文不追改；上一版档案移入 `docs/archive/releases/`。
5. **入口文档必须与现实一致**：README、`electron/README.md`、`CONTEXT_STATE.md` 每轮发版/架构变更后同步。
6. **数据流向**：新增网络目的地、日志含正文、写入新本地文件时，按 [PR_COLLABORATION.md](PR_COLLABORATION.md#12-数据流向) §12 声明；离开本机默认 C 类。
7. **归档不删除**：历史文档只移动路径，不移出仓库；入口文档不引用归档内部实现细节。
8. **新文档先归位**：专题说明放 `design/`/`release/`，已完成的计划放 `archive/`；不要继续往根目录堆新文件，路径契约文件除外。
9. **现役事实与历史记录分开**：现役规则/流程/状态文档不手抄 contract/test/ADR/行数等易变数字，用命令或单一事实源；历史账本（`CHANGELOG`、`SMOKE_RESULTS`、归档发布档案）中的当时数字只作历史证据，不随现状回写；历史文件移动时只修路径/归档映射。

## 归档记录

2026-12-08 第一批归档已完成（2.3.1 窗口）；后续每发一版滚动迁移上一版说明/结果。2026-12-13 旧 HANDOFF、模块化交接与迁移审查已归入 `legacy-entry/`，不再作为入口。2026-12-16：2.3.3–2.3.6 Release 归入 `archive/releases/`；旧 `ROADMAP_2.0.4`、历史审计/调研文档归入 `archive/legacy-entry/`，根目录 ROADMAP 入口已删除，待办统一在 `docs/BACKLOG.md`。2026-12-17：2.3.7、2.4.0 Release 归入 `archive/releases/`。2026-12-18：2.4.1 Release 归入 `archive/releases/`。迁移前先保证入口文档和当前账本已指向新的 Source-of-truth。

2026-12-21（Q1–Q4 确认后的保守整理）：20 个无代码/测试硬引用的根文档移入 `design/`、`release/`、`archive/inline-assist/`、`archive/performance/`；旧设计原型目录与预览 HTML 移入 `archive/design-iterations/`；`CTRL_ENTER_PERFORMANCE.md` 有效结论并入 [PERFORMANCE.md](design/PERFORMANCE.md)；本入口与 `CONTEXT_STATE.md` 刷新为当前事实。只移动文档并修内链，不改代码/测试路径契约。

## 当前事实（2026-12-30）

- 版本：`2.6.2`（latest）
- 主线：Electron + bridge + Python sidecar + workspace 本地 UI
- 分支：`main`（以 `git branch --show-current` 与 `git log -1` 为准）；v2.6.2 发布准备包含 E472/E473/E474/E475 与 ADR-0034
- 门禁（2026-12-30）：`check_arch PASS`、`full 222/222`、Electron contracts `17/17`；PR 元数据由既有 PR CI 的 governance 检查读取事件正文校验
- ADR：34 份（含 ADR-0032 单一语义路径与结构性不变式、ADR-0033 本地数据最小化/隐私默认值/诊断边界、ADR-0034 确认 watchdog 终态与保存快照结算保护）；P0/写回语义见 2026-12-27 v2.5.7 安装版真机证据 + 既有安装版/打包版真机历史 + 2026-12-30 v2.6.2 安装版 P0 复测（E472 拒绝后回读、E474 确认终态与保存后草稿清理）；真实网络回执丢失与 detail 乱序未在安装版注入，E473/E475 仍以离线/dev 证据为主；见 SMOKE_RESULTS 与 release-evidence
- 已发版：v2.6.2（2026-12-30，latest）；2.6.2 说明见 [release/RELEASE_2.6.2.md](release/RELEASE_2.6.2.md)；2.6.1 见 [archive/releases/RELEASE_2.6.1.md](archive/releases/RELEASE_2.6.1.md)；2.6.0 见 [archive/releases/RELEASE_2.6.0.md](archive/releases/RELEASE_2.6.0.md)；2.5.8 见 [archive/releases/RELEASE_2.5.8.md](archive/releases/RELEASE_2.5.8.md)；2.5.7 见 [archive/releases/RELEASE_2.5.7.md](archive/releases/RELEASE_2.5.7.md)
- 活跃性能结论与残余项见 [PERFORMANCE.md](design/PERFORMANCE.md) 与 [SMOKE.md](SMOKE.md)；当前待发版以 [UNRELEASED.md](UNRELEASED.md) 为准
