# ADR-0015: 切段仅保留本地草稿，不自动写回 memoQ

- Status: accepted
- Owner: maintainer
- Date: 2026-12-16
- Approved: 2026-12-16（用户确认：ADR-0011 与 E298 冲突时以 E298 为准）
- Supersedes: ADR-0011
- Related: E298、E283、E288、E290

## Context

ADR-0011 于 2026-12-15 获批，原计划在离开脏段时自动调用
`saveCurrentSegment(false)` 写回 memoQ。之后 E298 的用户决定把草稿机制改为
“崩溃日志”语义：Ctrl+S / Ctrl+Enter 仍由用户显式写回；切段只保本地草稿，
绝不自动写回；进入有草稿的段时由三态对话框让用户显式恢复。

当前实现与 E298 一致：`selectSegment` 的离开路径只调用 `saveDraftNow(previous)`，
不调用写回。2026-12-16 用户再次确认：两份记录冲突时，以 E298 为准，切段不自动写回。
本 ADR 固化这一决定，并取代从未实施的 ADR-0011。

## Decision

1. 离开脏段（`selectSegment` 的冲刷点，含普通切段、跳转和相关自动路径）只把本地
   草稿落盘，不调用 `saveCurrentSegment`，不向 memoQ 发起自动写回或确认。
2. 写回只由用户显式动作触发（Ctrl+S、Ctrl+Enter、确认/拒绝等既有动作）；
   这些动作的 rowId 直写、写后校验和失败提示保持不变。
3. 草稿恢复继续遵循 E298：不自动恢复；可恢复差异进入三态对话框（恢复/丢弃/稍后）。
4. 切段不改变服务器行状态，也不产生隐式 PUT；不以“对齐原生 autosave”为由重新
   引入自动写回。切段失败或放弃写回不会丢失本地草稿。
5. ADR-0011 未实施且已被本 ADR 取代；后续不得将其作为待实现需求，若产品确需恢复
   自动写回，必须另写新的 accepted ADR。

## Consequences

- 普通导航不会意外写回或把行状态改成 edited；用户仍能通过本地草稿避免误丢失。
- 草稿不是服务端保存：退出应用前未显式写回的内容仍依赖本机草稿恢复，恢复须经用户
  显式确认；本决定不改变既有的草稿安全、隐私和存储 schema。
- 本次仅对齐决策与守卫，不改写回代码、IPC、Tag、sidecar 或存储格式。
- 回滚：不适用。不得静默恢复 ADR-0011；如改变语义须先获得新的用户批准。

## Guards

- `tests/test_segment_memory.js`：断言 `selectSegment` 的离开路径只调用
  `saveDraftNow(previous)`，不包含 `saveCurrentSegment` 自动写回路径。
- `tests/test_editor_actions.js`、`tests/test_new_editor_actions.js`：显式保存/确认/拒绝
  的 rowId 与失败语义。
- `tests/test_e283_write_guards.py`、`tests/test_e288_apply_snapshot_local_edits.py`、
  `tests/test_e290_reconcile.py`：既有写回权威、整快照与切段前收编保护。
- `docs/SMOKE.md` E298：三态草稿恢复与“切段只存本地草稿绝不写回”的真机步骤。
- 真机：编辑后直接切段，核对 memoQ 侧不产生 PUT/状态变化；重新进入该段出现三态
  草稿对话框，恢复/丢弃/稍后三种分支均不越权写回。
