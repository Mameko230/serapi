# ADR-0019: 保存后拒绝的事务边界与确认 watchdog 生命周期

- Status: accepted
- Owner: maintainer
- Date: 2026-12-21
- Approved: 2026-12-21（用户批准保存后拒绝与 watchdog 条款）
- Supersedes: none
- Related: ADR-0009、ADR-0015、`serapi_shared/write_policy.py`、confirm-coordinator、write-back

## Context

### A. 已确认/R1/R2 段编辑后 Shift+Enter：状态 rejected 但正文未同步

当前 `Shift+Enter` 进 `rejectCurrentSegment()`；它在 `seg._dirty` 时先调用
`saveCurrentSegment(false)`，但 `saveCurrentSegment` 在所有失败/被策略阻止/Tag 校验失败/
返回不确定的路径都没有返回失败结果（实际是 `undefined`），调用者也不看结果就继续发送拒绝。
写回只传段号给 `rejectSegment`，桥接重新按当前活动行解析 rowId，可能与写回用的显式 rowId
不同；`await rejectSegment` 只等到桥接“已受理”，不等真正的服务端拒绝回执。

因此“保存没有成功/根本没写 → 仍然拒绝成功”是代码上的结构性缺口。用户最近一轮复测中
Ctrl+S、确认段 Shift+Enter、edited 段 Shift+Enter 都正常落正文；这段路径没有被最近 pull
改过，偶发原因不能由一次通过定位，但失败路径仍未设防。不能把“现在不复现”当作已修复。

### B. “先确认再拒绝”绕过产生的“确认状态未收敛”

确认成功后 `armConfirmWatchdog(seg, expectedText, localSeq)` 3 秒后只读轮询；只要状态等级
不到 confirmed 就报 `not-confirmed`，app 显示“确认状态未收敛”。watchdog 目前只在再次编辑
时清（`editor-input` 调 `clearConfirmWatchdog`）；后续的保存/拒绝不会作废它。用户随后
Shift+Enter 合法把同一行变成 rejected，旧确认事务仍看到“不到 confirmed”并误报。检测
没有和“确认之后又发生了更新的用户意图”对齐。

这两项触及写回、确认与状态语义（P0-02/P0-04/P0-05/P0-09），先写 ADR。

## Decision

### 1. 写回的结果要可判定，拒绝以保存成功为前提

1. `saveCurrentSegment` 保持现有用户可见保存/确认流程，但必须有显式结果：成功写回/确认、
   无需写（内容与服务端基线一致且不是脏行）、失败（含策略阻止、Tag/写回校验失败、HTTP/
   异常、不确定回执）。不得用 `undefined` 让调用者猜成功。
2. `rejectCurrentSegment` 开头固定目标行身份（段号 + 稳定 rowId/key），任何写回/拒绝只用
   这个 rowId；先确认最新用户编辑已被服务端成功写入（必要时走普通 save 路径并等待其
   结果），**保存失败/被策略阻止/未确认成功就绝不发送拒绝**，保留 dirty/草稿/编辑内容，
   提示真实原因。不是只信 `_dirty` 标志：DOM 当前内容与服务端基线不同或 `_userEdited`
   也必须走保存前置验证（复用现有写回判定，不另造第二套写回逻辑）。
3. 拒绝必须用**同一个显式 rowId**调用行接口（桥接拒绝入口补 rowId 覆盖参数，与确认同法）。
   异步 bridge 的“已受理”不是拒绝成功：事务要等匹配的 `row-action-result`（action=
   reject、rowId 为本次目标、真实服务端状态回传）或等价真实回执才把行状态置 rejected。
   不靠 rowNo 重新猜行，不把其他 action/旧 rowId 的回执当成本次结果。
4. 最终由服务端状态回读/回执决定 rejected；在真实回执前不乐观显示已拒绝、不提前清 dirty、
   不自动跳段。写成功但拒绝失败：原文已保存的事实要保留/提示（不再显示未保存），状态按
   服务端真实回执，保留可重试的拒绝入口，不冒充已拒绝。
5. **非阻塞提交态（Q12 A）**：用户按 Shift+Enter 后该行进入“保存并拒绝中…”的提交态，
   同一行暂不再接受写回/重复快捷键，其他行仍可操作；结果到达时若用户已经去了别的行，
   只结算原行不强行拉回；自动前进只在最终 rejected 且行仍是当前行时做。失败恢复可编辑、
   保留草稿并报原因，不阻塞全界面。没有自动写回，Q15–Q17 仍暂缓，ADR-0015 继续有效。
6. 本项不新增确认中间步骤；Ctrl+S 仍只保存，Ctrl+Enter 仍确认；Shift+Enter 语义是
   “保存并拒绝”。写回/拒绝仍走 `write.decide`、Tag 校验、显式 rowId 与现有守卫，不绕过
   权限、跟踪修改、锁定、只读与写后校验。

### 2. 确认 watchdog 只对它之后最近的用户意图负责

1. 每次确认事务有独立身份（行 key + 本地编辑序号/尝试）；同一行出现任何更新的显式用户动作
   （再次编辑、保存、拒绝、再次确认）时，旧确认 watchdog 作废/替换，旧轮询的迟到回执不得
   再判失败或改状态。拒绝开始/成功也要让同行的旧确认事务失效。
2. 只有“没有更新的用户动作、服务端却始终不到 confirmed 或内容对不上”才保留告警。
   合法的 `confirmed → rejected` 是用户拒绝的结果，不是确认未收敛；不得报错、不得自动
   重新确认、不得把状态乐观改回 confirmed。
3. “内容保存失败/未同步”和“确认状态未收敛”分开提示；确认失败仍保留草稿/内容，不冒充
   成功。现有 E280 草稿提示与状态权限保护继续保留。

## Consequences

- 正面：Shift+Enter 不再可能“正文没保存但状态变拒绝”；拒绝与写回同一 rowId、以真实回执
  为准；确认后立刻拒绝/继续编辑不再误报；提交期间其他行不被全局锁死。
- 负面/成本：dirty 行的保存+拒绝是两次服务端动作，正常路径无法省掉；桥接/事件回执与
  watchdog 需增加事务关联与失败注入守卫；用户会看到“提交中”态。真正自动保存/合并写回
  不在本轮，延迟无法归零。
- 回滚：结果对象与显式 rowId/回执等待、watchdog 作废都是局部 owner 改动，可 revert
  相关 PR 恢复旧流程；无存储 schema 迁移。回滚不代表旧缺陷被修好，需记录真实状态。

## Guards

- 最小验证（先写会失败的测试再修）：
  - `tests/test_write_flow_guards.js` / `tests/test_new_editor_actions.js` 扩展：注入
    save 策略拒绝/写回失败/Tag 校验失败/不确定回执 → 断言拒绝请求零发送、dirty 与草稿
    保留、状态不变；保存成功 → 拒绝使用与写回相同的显式 rowId；bridge 受理但无
    `row-action-result` 时不得显示 rejected/清 dirty；匹配 reject 成功回执才结算；迟到/
    他行/旧 rowId 回执丢弃；提交态不重复提交、不阻塞其他行；失败保留可编辑与可重试。
  - `tests/test_editor_actions.js`：Shift+Enter 进 reject 事务，不直接本地置 rejected；
    与提交态/自动前进/跨段行为覆盖。
  - 确认 watchdog：`tests/test_confirm_coordinator.js`（或现有同名测试）新增“确认后拒绝/
    保存/编辑/再确认作废旧事务、无后续动作仍未 confirmed 才告警、迟到回执不误报、内容
    不一致仍告警”；必要时 `tests/test_engine_events.js` 的 reject ack/回执隔离测试。
- 既有守卫不得回退：`tests/test_direct_write.js`、`tests/test_write_flow_guards.js`、
  `tests/test_new_editor_actions.js`、`tests/test_e283_write_guards.py`、
  `tests/test_status_authority.js`、`tests/test_engine_events.js`、P0-02/P0-04/P0-05/P0-09。
- 台账：实现 PR 同 PR 更新 `docs/UNRELEASED.md`、`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`、
  `docs/SMOKE.md`（新增 E 编号）与 `docs/P0_GUARD_INDEX.md` 对应条目。
- 待真机：确认段/R1/R2/edited 行编辑后 Shift+Enter 在慢网/弱网/服务端拒绝处理中时的
  待定态、写成功拒绝失败、拒绝成功回读、同一 rowId、其他行可操作、告警文案；离线通过/
  最近一次复测通过都不写成已真机修复。全量门禁：`python scripts/check_arch.py`、
  `python tests/run_all.py --full`、`cd electron && npm test`。
