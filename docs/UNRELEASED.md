# 未发版变更

> 基线：`v2.5.3`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（暂无。2.5.4 的 E383/E384 条目已折入 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.4.md`；2.5.3 的 E381/E382 条目见 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.3.md`；v2.5.2 的 E376–E380 条目见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.2.md`。）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.4 已发布，待发版条目已清空） | — | — | — |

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
