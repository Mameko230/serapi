# ADR-0028: 确认写回单通道与确认后静默核验（A+C）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-24
- Supersedes: none
- Amends: ADR-0009（§4 确认/watchdog）、ADR-0010（行写回路径）、ADR-0020（pending/终态回滚）

> 2026-12-24 更新：§B 的固定静默窗/双读时序已由 [ADR-0030](0030-confirm-verification-latency-and-cut-clipboard.md)（E383）修订为 ack 后立即单次只读读回；单写回、连续确认读回、回退保留草稿与零重确认不变。

## Context

v2.5.2 的 E377 只阻止了「滞后 `listRows` 把已确认行降级成编辑」。用户反馈（当前视频/网页端复核）显示：回退行在 memoQ 网页端**本身就是编辑态**，即确认没有真正落地，不是单纯前端显示问题。

受控 dev 对照（同一份 2.5.2、同一测试文档，只差 Engine 目标行是否挂载）确认了根因：

- 目标行**未挂载** Engine 视图：`writeSegment` 只发一次 rowId `PUT`；确认为 `proofread` 后 1 分半仍保持 R2，无后续写入。
- 目标行**已挂载** Engine 视图：`writeSegment` 先对 memoQ 活 ProseMirror `view.dispatch(...)`（`segment_api.js` 的 view 路径），随后又手动 `PUT /rows/{rowId}`；确认成功后约 **5 秒**，memoQ 原生 autosave 再发一次 `PUT /rows/{rowId}`，把服务端状态从 `proofread/reviewer2` 打回 `partiallyEdited/edited`。随后 Serapi 的只读刷新把「编辑」显示出来。

根因是**同一行有两个写入者**：memoQ 自己的编辑器 autosave 被 Serapi 的 `writeView` dispatch 唤醒，且它与 Serapi 的手动 PUT、confirm 没有事务边界。该分支取决于 Engine 虚拟网格当前挂载了哪些行，因此会随用户的 Engine 视口/使用习惯变化，只在部分环境复现。

同时，第一次 `row-action-result` 成功回执就立即清草稿/报成功，使约 5 秒后的真实回退既无提示也无恢复入口。

## Decision

### A. 写回只保留一个权威通道

1. 新版编辑器的**所有** `writeSegment`（保存与确认写回）统一走 rowId 级行 API `PUT /rows/{rowId}`，不再对 memoQ 活 ProseMirror 执行 `view.dispatch` 或任何编辑事务。
2. Engine 中已挂载的目标 view 只允许**只读**使用：权限/锁定 flags、源段 `mq:ch` output 编号等兼容信息；不得再向它写入。
3. 目标行不在行缓存窗时继续按 rowId 读取单行再 PUT；不得退回任意 active view，也不得激活/滚动 Engine 行。
4. 原有的锁定、只读、跟踪修改、WritePolicy 拒绝、Tag 既有身份/newline 复用、写后 Tag 校验与失败保留草稿语义保持不变。direct 结果统一标记 `direct:true`，写后校验沿用既有的 direct 缺失编号容忍规则。
5. Engine 已挂载视图的文字若因服务端 PUT 变旧，只允许通过只读刷新/重新读取解决，不得用伪造编辑事务来「刷新」。

### B. 确认事务增加确认后静默核验（settlement）

1. 确认成功回执（`row-action-result ok` + 映射状态）**不是最终成功**：只进入 `确认待核验` 状态，保留草稿/`dirty`/`userEdited`，不直接报成功，不清草稿。
2. `confirm-coordinator` 在确认回执后进入 settle phase：
   - 先等待超过实测 memoQ autosave 窗口的静默期（默认 6.5 s）；
   - 随后要求连续两次只读 `rowStatuses` 读回（间隔约 1 s）都 `>= 本次回执状态` 才最终成功：清草稿、清 dirty、报「已核验」；
   - 任一次读回低于回执状态（含 `partiallyEdited/edited`）即判定未落地/已回退：把真实服务端状态投影回左栏、保留草稿、清保护窗、提示确认未落地并可由用户回到该行重新确认；
   - 读回失败按 `verification-failed` 提示；**绝不自动重新确认或补写正文**（遵循 ADR-0009/0020）。
3. 用户新编辑、切段/显式保存/拒绝、文档代次变化都会使本次结算失效；不抢焦点、不把用户拉回旧行。首次回执后到结算前仍保留 `statusAuthority` 保护窗。
4. 结算终态由 `confirm-coordinator` 拥有；写回域只负责提交确认与在回执时启动结算；UI 回调只做状态/草稿投影与提示。

## Consequences

- 根除由 view 写回唤醒的原生 autosave 晚到覆盖：环境不再取决于 Engine 视口挂载了哪些行；每次保存只有一次服务端写入。
- 确认的「成功」以静默窗口后的连续服务端读回为准；成功提示比第一次回执晚约 7.5 s，自动前进/交互响应不变，但草稿会保留到终态。
- 若 memoQ 服务端仍自行回退（非本机双写引起），它会被明确显示为「确认未落地/已回退」并保留草稿，不再被单调保护掩盖成假成功。
- 风险：不再向 Engine 活编辑器 dispatch 后，已挂载行的文字可能依赖只读刷新/重新进入才更新；这是有意接受的边界（不牺牲确认正确性），后续可补只读刷新接口。若失败可单文件回滚 bridge 的 segment_api 改动与 coordinator settle 段。

## Guards

- `tests/test_direct_write.js`：目标 view 已挂载时也不得调用 `writeView`；只发一次 rowId PUT，结果 `direct:true`。
- `tests/test_newline_write_attrs.js` / `tests/test_new_editor_actions.js`：单通道 PUT 的 newline `mq:ch` output、Tag 身份与写后校验语义。
- `tests/test_confirm_coordinator.js`（或新 settlement 守卫）：ack→静默等待→两次一致读回→onSettled；任一次回落→onRegressed 且零重确认；新编辑/代次变化取消；pin 在结算前保持、终态清理。
- `tests/test_write_flow_guards.js`：结算未完成不清草稿、不报成功；最终成功才清；回退保留草稿并提示。
- `electron/tests/module-wiring-contract.js`、`tests/test_engine_generation_guards.js`、全量离线与 Electron contracts。
- SMOKE E381：真实 memoQ 长文档中分别覆盖 Engine 行挂载/未挂载两种条件；确认后静置 ≥15 s 状态稳定；回退路径必须显示未落地而不是静默改回编辑。
- 本 ADR 已获用户批准（2026-12-24，A+C 实施）；实现按上述守卫验收。
