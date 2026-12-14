# ADR-0006: R2/确认行 watchdog 不得覆盖用户新编辑

- Status: superseded
- Owner: maintainer
- Date: 2026-12-08
- Supersedes: none
- Superseded-by: ADR-0009（2026-12-13）

## Context

确认（含 R2/reviewer2）后，memoQ 的原生 autosave 可能在确认回执之后把行状态短暂改回 `edited`。现有 `confirm watchdog` 会再次调用 `confirmSegment` 以保证状态收敛。

真机反馈：编辑一个已经 R2 确认的行（在译文中加入“了”），写回后内容被打回修改前状态。watchdog 保存了 `expectedText`/`localSeq`，但重新确认前没有比较 `expectedText`；旧快照或 autosave 可能已经把 DOM/状态带回旧内容，watchdog 再次确认时就把旧内容写回。

## Decision

- watchdog 只负责“确认状态收敛”，不负责改写用户内容。
- 重新确认前必须满足：
  1. 该行没有 `_userEdited`；
  2. 当前状态下不是 `reviewer2`；
  3. 当前 target 文本与 arm 时的 `expectedText` 一致；不一致立即取消 watchdog，保留草稿。
- 用户在 target 编辑器输入/保存/切段时，取消该行 watchdog；不得让旧 watchdog 在后台再确认。
- R2 行不自动补 confirm；R2 的状态调整由显式用户操作触发。

## Consequences

- 确认后的 late autosave 仍可由 watchdog 收敛普通 confirmed 行；
- R2 行和用户新编辑不再被后台重确认覆盖；
- 失去“R2 自动补确认”这一非必要优化；
- 若目标文本读取不到，watchdog 选择退出而不是冒险写回。

## Guards

- `tests/test_status_watchdog.js`（R2/edit/expectedText 决策）
- `tests/test_filter_runtime.js` / `tests/test_status_filter.js`
- `docs/SMOKE.md` E250
- `docs/P0_GUARD_INDEX.md` P0-05/P0-06
