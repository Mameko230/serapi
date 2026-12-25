# 未发版变更

> 基线：`v2.5.4`
> 最后更新：2026-12-25
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

E385：重新打开/恢复/切换文档时，首个数据窗口直接以记忆段为中心（`jumpToRows`），首个 snapshot 的 current 就是记忆段，恢复在任何列表/编辑器渲染之前完成，不再先显示前 100 段再跳。2.5.4 的 E383/E384 条目已折入 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.4.md`；2.5.3 的 E381/E382 条目见 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.3.md`；v2.5.2 的 E376–E380 条目见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.2.md`。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 修复（文档打开/恢复，P0-03 相邻） | E385 重开/切换文档首个窗口直接定位记忆段（根因修复，不靠遮罩延迟显示） | 待建 PR | lead | 离线 + fixture 2500 段 E2E；真实 memoQ/安装版待验证 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E383 确认核验提速 + 待核验徽标（ADR-0030；已折入 2.5.4）

- **问题**：真实 memoQ 测试文档一次确认约 9.1 s 才「已核验」；其中 ack 本身 1.28 s，ack 后还固定等 6.5 s 静默窗 + 两次 1 s 间隔读回。确认后左栏长期挂着「草稿」徽标。用户要求提速、去掉长时间草稿徽标，且不能影响状态判断或核验前后正文。
- **改动**：`bridge/row_ops.js` 仍要求连续两次 confirmed 整行读回，只把首次 poll 250→0 ms、第二次读回间隔 350→200 ms；`confirm-coordinator.js` 在 ack 后立即做一次只读 `rowStatuses`，≥ ack 等级即 `onSettled`，低于即 `onRegressed`，读空/异常 `verification-failed`，保护 pin 改为 5 s；删除 6500/1000 常量。`write-back.js` 在确认受理即置 `_confirmSettling`，`segment-list.js` 用「待核验」替代「草稿」并新增 `.seg-verify`；`targetStateText` 显示 `· 待核验`；结算/回退/失败/新编辑/新保存清除该标记。仍不自动重确认/补写；回退保留草稿。
- **守卫**：`tests/test_confirm_settlement.js`（立即单读结算/回退/空读/取消/零重确认）、`tests/test_new_editor_actions.js`（ack 仍两次连续整行读回 + 后置 refresh）、`tests/test_write_flow_guards.js`（受理即待核验、失败清徽标、结算前不清草稿）、`tests/test_confirm_badge_e383.js`（徽标替换、结算后移除、正文 HTML 不变）、`electron/tests/*`、SMOKE E383。
- **真机**：真实 memoQ dev 实测 1.31s（旧 9.115s，约 7.0×）；安装版 2.5.4 复测见 `docs/SMOKE_RESULTS.md` / `RELEASE_2.5.4.md`。

### E384 Ctrl+X 剪切接入 E378 剪贴板协议（ADR-0030；已折入 2.5.4）

- **问题**：`target-selection.js` 只有 `copy` 监听；Ctrl+X 走浏览器原生 cut，只写纯文本（选择 pill 时含前导换行），丢弃 E378 的 HTML metadata / 自定义 MIME。粘贴读不到 Tag payload，于是只粘贴出换行与 Tag 键值，原 Tag 不再出现。
- **改动**：新增 `cut` 监听，与 copy 共用 `copySelection` + `buildPayload`，写 `text/plain` / `text/html` / `application/x-serapi-fragment`。仅译文可编辑选区 `preventDefault` 后用 `execCommand("delete")` 走原生 input 事务；只读原文、跨列 mixed、锁定段按复制处理不删除（混合只写纯文本并提示未删除）；`execCommand` 失败时保留 payload 并提示已按复制处理。复制、粘贴绑定与跳过规则不变。`docs/design/UI_TAG_SPEC.md` §4.6 已同步。
- **守卫**：`tests/test_clipboard_e378.js` 保持通过；`tests/test_confirm_badge_e383.js` 校验 `cut` 接线/三格式/`execCommand("delete")`；SMOKE E384 覆盖单 pill、pill-only 行与多行剪切粘贴。
- **真机**：真实 memoQ dev row9 实测单 target pill `Ctrl+X→Ctrl+V` 1→0→1 pill、1 行、34→24→34 字，无额外换行/仅键值；source-only/mixed 不删除。记录见 `docs/SMOKE_RESULTS.md`。

### E385 重开/切换文档首个窗口直接定位记忆段（2026-12-25）

- **问题**：关闭文档后再打开，记忆了上次选中的段，但先显示前 100 段，约 1 秒后才跳到记忆段；这 1 秒内用户操作会打乱顺序。E307 只在“冷启动时已有首屏 snapshot”的 boot 路径隐藏首窗口并预取目标块，`engine-sync` 的 `docChanged`（home 自动恢复 / 任务选择器 / 引擎内切文档）仍先按 `listRows` 首窗口 `applySnapshot` 并渲染，再 `restoreRememberedRow`。
- **根因修复（非遮罩）**：`segment-select.rememberedRowForDocument(doc)` 提供该文档记忆 `{no,key}`；`engine-sync.jumpToRememberedRows(doc)` 在首个 snapshot 前调用既有 `jumpToRows(no)`，让 bridge 原子返回以记忆段为中心的窗口（验证 payload 含目标行），并把该窗口作为首 snapshot；`loadEngineSnapshot` 冷启动同样走 `readInitialRowsForDocument()`。规范化后把 `snapshot.current` 设为记忆段（no+key 同时校验）；`applySnapshot` 的初始 current 即记忆段；`enableVirtualRows` 扩脚手架时按段号保留当前行；`restoreRememberedRow` 在首次列表/编辑器渲染之前完成，且对暂态首窗/缺失目标块先用 E307 同款 key 校验预取（失败回落既有 pending restore）。若 `jumpToRows` 不可用/失败（旧适配器、残留过滤等），回退 `listRows` 原首窗路径，不丢记忆。
- **不变量**：单写回/确认/状态语义未改；不自动激活 Engine 行；不新增 localStorage key、内容缓存、网络目的地或遥测；优先沿用既有 bridge API。
- **守卫**：`tests/test_segment_memory.js`（暂态 total 先预取记忆块再恢复，不等待 150ms 重试）、`tests/test_engine_generation_guards.js`（docChanged：`jumpToRows` 先于 listRows；首 snapshot 是目标窗口且 current=记忆段；restore 先于首次列表/编辑器渲染；jump 失败回退；boot 读取路径）、`tests/test_workspace_perf_guards.js`（虚拟切换保持旧窗口不回归）、`tests/test_virtual_block_generation.js`、`tests/test_auto_advance_focus.js`、`electron/tests/*`、SMOKE E385。
- **实测**：fixture 2500 段、记忆第 1040 段重开：`t≈90ms` 首屏 DOM 仍隐藏（workspace-booting/opacity 0、启动幕布未退；`first=1` 但不可见），`t≈143ms` 已 `active=1040`、首行 1029 起目标窗口，幕布到 `t≈1560ms` 才退；首次可见时活动段已是 1040。详见 `docs/SMOKE_RESULTS.md`。
